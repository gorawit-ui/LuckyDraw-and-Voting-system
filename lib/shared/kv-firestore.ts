/**
 * ที่เก็บ state บน Google Cloud: Firestore (Native mode)
 * - 1 store = 1 document ใน collection `pc_state` (เช่น pc_state/event, pc_state/vote)
 *   { rev, json, parts, updatedAt, expireAt }
 * - Firestore เก็บได้ไม่เกิน ~1 MB ต่อ document → ถ้า state ใหญ่กว่า (รูปผู้ประกวดเยอะ) แบ่งเก็บใน
 *   pc_state/{name}/parts/{0..n} แล้วต่อกลับตอนอ่าน
 * - compare-and-set ด้วย transaction: เขียนได้เฉพาะเมื่อ rev ยังเป็นค่าเดิม (สองคนกดพร้อมกันไม่ทับกัน)
 * - มือถือทุกเครื่องถาม rev ทุก ~1 วินาที → แต่ละ instance จำ rev ไว้สั้นๆ (REV_TTL_MS) ให้ค่าอ่าน Firestore
 *   ขึ้นกับจำนวน instance ไม่ใช่จำนวนคน
 * สิทธิ์: บน Cloud Run ใช้ service account ของ service (role Cloud Datastore User) ไม่ต้องมีไฟล์ key
 * ทดสอบในเครื่อง: ตั้ง FIRESTORE_EMULATOR_HOST=localhost:8080 + GOOGLE_CLOUD_PROJECT=demo-party
 */
import type { Firestore } from '@google-cloud/firestore';
import type { Backend, Snap } from './kv';

const COLLECTION = process.env.FIRESTORE_COLLECTION || 'pc_state';
const INLINE_MAX = 900_000; // byte — เผื่อที่ให้ field อื่นใน document 1 MB
const PART_MAX = 900_000;
const REV_TTL_MS = 300;
/** ข้อมูลที่ไม่มีใครแตะเกินนี้ ให้ Firestore ลบเอง (ต้องเปิด TTL policy ที่ field expireAt — ดู docs/DEPLOY.md) */
const KEEP_DAYS = Number(process.env.STORE_KEEP_DAYS || 90);

type Head = { rev?: number; json?: string; parts?: number };

let dbp: Promise<Firestore> | null = null;
function db(): Promise<Firestore> {
  return (dbp ??= import('@google-cloud/firestore').then(({ Firestore }) => {
    const projectId = process.env.FIRESTORE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || undefined;
    const databaseId = process.env.FIRESTORE_DATABASE_ID || undefined; // ไม่ตั้ง = (default)
    return new Firestore({ projectId, databaseId, ignoreUndefinedProperties: true });
  }));
}

/** getDb เปลี่ยนได้เฉพาะตอนทดสอบ (ใส่ Firestore จำลอง) */
export function firestoreBackend(getDb: () => Promise<Firestore> = db): Backend {
  const revCache = new Map<string, { rev: number; at: number }>();
  const inflight = new Map<string, Promise<number>>();
  const dataCache = new Map<string, Snap>(); // json ชุดล่าสุดที่เห็น — ใช้ซ้ำเมื่อ rev ไม่เปลี่ยน (ไม่ต้องอ่าน parts ใหม่)

  const ref = async (n: string) => (await getDb()).collection(COLLECTION).doc(n);
  const remember = (n: string, rev: number) => revCache.set(n, { rev, at: Date.now() });

  /** state ที่แบ่งหลายชิ้น: อ่านหัว + ทุกชิ้นใน transaction เดียว (กันได้ชิ้นจากคนละรอบการเขียน) */
  async function readSplit(n: string): Promise<Snap | null> {
    const store = await getDb();
    const doc = await ref(n);
    return store.runTransaction(async (tx) => {
      const h = (await tx.get(doc)).data() as Head | undefined;
      if (!h) return null;
      const count = Number(h.parts ?? 0);
      const refs = Array.from({ length: count }, (_, i) => doc.collection('parts').doc(String(i)));
      const parts = count ? await tx.getAll(...refs) : [];
      const json = count ? Buffer.concat(parts.map((p) => p.get('data') as Buffer)).toString('utf8') : h.json ?? '';
      return json ? { rev: Number(h.rev ?? 0), json } : null;
    }, { readOnly: true });
  }

  return {
    kind: 'firestore',
    async rev(n) {
      const c = revCache.get(n);
      if (c && Date.now() - c.at < REV_TTL_MS) return c.rev;
      let p = inflight.get(n);
      if (!p) {
        p = ref(n).then((d) => d.get()).then((s) => {
          const rev = Number((s.data() as Head | undefined)?.rev ?? 0);
          remember(n, rev);
          return rev;
        }).finally(() => inflight.delete(n));
        inflight.set(n, p);
      }
      return p;
    },
    async get(n) {
      const s = await (await ref(n)).get();
      const h = s.data() as Head | undefined;
      if (!h) return null;
      const rev = Number(h.rev ?? 0);
      remember(n, rev);
      const hit = dataCache.get(n);
      if (hit && hit.rev === rev) return hit;
      const snap = h.parts ? await readSplit(n) : h.json ? { rev, json: h.json } : null;
      if (snap) dataCache.set(n, snap);
      return snap;
    },
    async cas(n, prev, json) {
      const store = await getDb();
      const doc = await ref(n);
      const bytes = Buffer.from(json, 'utf8');
      const chunks: Buffer[] = [];
      if (bytes.length > INLINE_MAX) for (let i = 0; i < bytes.length; i += PART_MAX) chunks.push(bytes.subarray(i, i + PART_MAX));
      const now = new Date();
      const expireAt = new Date(now.getTime() + KEEP_DAYS * 86_400_000);
      const ok = await store.runTransaction(async (tx) => {
        const s = await tx.get(doc);
        const h = s.data() as Head | undefined;
        if (Number(h?.rev ?? 0) !== prev) return false;
        const oldParts = Number(h?.parts ?? 0);
        chunks.forEach((c, i) => tx.set(doc.collection('parts').doc(String(i)), { data: c, expireAt }));
        for (let i = chunks.length; i < oldParts; i++) tx.delete(doc.collection('parts').doc(String(i)));
        tx.set(doc, chunks.length
          ? { rev: prev + 1, parts: chunks.length, json: null, updatedAt: now, expireAt }
          : { rev: prev + 1, parts: 0, json, updatedAt: now, expireAt });
        return true;
      });
      if (ok) {
        remember(n, prev + 1);
        dataCache.set(n, { rev: prev + 1, json });
      } else {
        revCache.delete(n);
      }
      return ok;
    },
  };
}
