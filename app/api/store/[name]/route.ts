/**
 * API กลางของ demo: ทุกเครื่องอ่าน/เขียน state ชุดเดียวกัน (งาน, กาชาปอง, โหวต, วงล้อ)
 *   GET  /api/store/gacha?rev=12  → 204 ถ้ายังไม่มีอะไรเปลี่ยน (รวม store ที่อ่านประกอบ), ไม่งั้นได้ { rev, state }
 *   POST /api/store/gacha { action, args, ctx } → รันกติกาที่ server แล้วบันทึกแบบกันชนกัน (compare-and-set)
 * rev ที่ส่งให้หน้าเว็บ = rev ของ store นี้ + rev ของ store ที่อ่านประกอบ (เปลี่ยนเมื่ออันใดอันหนึ่งเปลี่ยน)
 * ที่เก็บข้อมูลเลือกใน kv(): Firestore บน Google Cloud (STORE_BACKEND=firestore) · Redis บน Vercel · memory ในเครื่อง · Phase 4 เหลือเปลี่ยน ctx เป็น Slack session
 */
import { NextResponse } from 'next/server';
import { authEnabled, userOf } from '@/lib/auth/session';
import { kv } from '@/lib/shared/kv';
import { stores, type Deps, type StoreDef } from '@/lib/shared/registry';
import { fail } from '@/lib/shared/result';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Params = { params: Promise<{ name: string }> };
const NO_STORE = { 'Cache-Control': 'no-store' };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

async function loadOne(name: string): Promise<{ rev: number; state: Record<string, unknown> }> {
  const def = stores[name];
  for (let i = 0; i < 5; i++) {
    const snap = await kv().get(name);
    const seed = def.seed();
    const saved = snap ? JSON.parse(snap.json) : null;
    if (saved && saved.v === seed.v) return { rev: snap!.rev, state: saved };
    // ยังไม่มีข้อมูล / โครงสร้างเปลี่ยนเวอร์ชัน → บันทึกข้อมูลตัวอย่างไว้ก่อน (ไม่งั้นรหัสงานสุ่มใหม่ทุกครั้งที่อ่าน)
    const rev = snap?.rev ?? 0;
    if (await kv().cas(name, rev, JSON.stringify(def.persist ? def.persist(seed as never) : seed))) return { rev: rev + 1, state: seed };
  }
  throw new Error(`cannot initialise store ${name}`);
}
async function loadDeps(def: StoreDef) {
  const deps: Deps = {};
  let rev = 0;
  for (const d of def.deps ?? []) {
    const r = await loadOne(d);
    (deps as Record<string, unknown>)[d] = r.state;
    rev += r.rev;
  }
  return { deps, rev };
}
const shown = (def: StoreDef, state: unknown, deps: Deps) => {
  def.hydrate?.(state as never, deps);
  return def.view(state as never, deps);
};

export async function GET(req: Request, { params }: Params) {
  const { name } = await params;
  const def = stores[name];
  if (!def) return json({ error: 'unknown store' }, 404);
  try {
    const since = new URL(req.url).searchParams.get('rev');
    if (since !== null && Number(since) > 0) {
      let cur = await kv().rev(name);
      for (const d of def.deps ?? []) cur += await kv().rev(d);
      if (Number(since) === cur) return new NextResponse(null, { status: 204, headers: { ...NO_STORE, 'x-now': String(Date.now()) } });
    }
    const [{ rev, state }, { deps, rev: depRev }] = await Promise.all([loadOne(name), loadDeps(def)]);
    return json({ rev: rev + depRev, state: shown(def, state, deps), now: Date.now(), backend: kv().kind });
  } catch (e) {
    console.error('[store] GET', name, e);
    return json({ error: 'storage-unavailable' }, 503);
  }
}

export async function POST(req: Request, { params }: Params) {
  const { name } = await params;
  const def = stores[name];
  if (!def) return json({ error: 'unknown store' }, 404);
  const body = (await req.json().catch(() => null)) as { action?: string; args?: unknown[]; ctx?: Record<string, unknown> } | null;
  const action = body?.action ?? '';
  // ตัวตน Slack มาจากคุกกี้ที่เซ็นไว้เท่านั้น — ทับค่าที่เครื่องลูกส่งมา (กันสวมรอย)
  const user = userOf(req);
  const rawCtx = { ...(body?.ctx ?? {}), auth: user ? { sub: user.sub, email: user.email, name: user.name, picture: user.picture } : null, authRequired: authEnabled() };

  try {
    for (let attempt = 0; attempt < 15; attempt++) {
      const [{ rev, state }, { deps, rev: depRev }] = await Promise.all([loadOne(name), loadDeps(def)]);
      const now = Date.now();
      def.hydrate?.(state as never, deps);
      let result;
      if (action === 'factoryReset') {
        // ของจริง (Firestore) ห้ามล้างแบบไม่ต้องเป็น host — ใช้ "จบงาน · ล้างข้อมูล" ที่หน้า host ลงทะเบียนแทน
        if (kv().kind === 'firestore') return json({ result: fail('ใช้ได้เฉพาะ demo — จบงานที่หน้า host ลงทะเบียน') }, 403);
        // demo: ล้างกลับเป็นข้อมูลตัวอย่าง (ไม่ต้องเป็น host — ใช้ตอนทดสอบ)
        Object.keys(state).forEach((k) => delete state[k]);
        Object.assign(state, def.seed());
        def.hydrate?.(state as never, deps);
        result = { ok: true as const, msg: 'ล้างข้อมูล demo แล้ว' };
      } else {
        const fn = Object.hasOwn(def.actions, action) ? def.actions[action] : null;
        if (!fn) return json({ result: fail('ไม่รู้จักคำสั่งนี้') }, 400);
        result = await fn(state as never, Array.isArray(body?.args) ? body.args : [], def.ctx(rawCtx, now, deps) as never);
      }
      if (!result.ok) return json({ result, now: Date.now() });
      const out = JSON.stringify(def.persist ? def.persist(state as never) : state);
      if (out.length > 4_000_000) return json({ result: fail('ข้อมูลใหญ่เกินไป (รูปเยอะ) — ลบรูปบางส่วนหรือรีเซ็ต demo') });
      if (await kv().cas(name, rev, out)) {
        const fresh = JSON.parse(out);
        return json({ result, rev: rev + 1 + depRev, state: shown(def, fresh, deps), now: Date.now(), backend: kv().kind });
      }
      await new Promise((r) => setTimeout(r, 15 + Math.random() * 40 * Math.min(attempt + 1, 5))); // มีคนเขียนก่อน → อ่านใหม่แล้วลองอีกรอบ
    }
    return json({ result: fail('มีคนกดพร้อมกันเยอะ ลองอีกครั้ง') }, 409);
  } catch (e) {
    console.error('[store] POST', name, action, e);
    return json({ result: fail('เชื่อมต่อที่เก็บข้อมูลไม่ได้ ลองอีกครั้ง') }, 503);
  }
}
