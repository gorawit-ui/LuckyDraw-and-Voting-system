/** กฎของตู้กาชาปอง — ฟังก์ชันล้วน ใช้ทั้ง server, หน้าเว็บ และหน้าตรวจผล */
import { displayName } from '@/lib/event/logic';
import type { Member, Room } from './types';

export { cleanName, displayName, isLucky, LUCKY_MAX, LUCKY_MIN, nameKey, searchRoster } from '@/lib/event/logic';

export const MIN_MEMBERS = 3;
/** ค่าคงที่ที่ใส่ในสูตรสุ่ม — ความสุ่มมาจากการ์ดที่แต่ละคนหยิบเอง (ใครได้เลขไหน) */
export const DRAW_SEED = 'lucky-number-v1';

/** ป้ายที่ใช้สุ่มและตรวจผล: "เลข ชื่อ" เช่น "8 เบนซ์ (GM)" — เลขไม่ซ้ำ ป้ายจึงไม่ซ้ำ */
export const labelOf = (m: Member) => `${m.lucky} ${displayName(m)}`;
export const parseLabel = (label: string) => {
  const m = /^(\d+)\s+(.*)$/.exec(label);
  return m ? { lucky: Number(m[1]), name: m[2] } : { lucky: null, name: label };
};

/** เวลาแอนิเมชันที่ทุกเครื่องเล่นพร้อมกัน (ตู้สั่น 1.5 → แคปซูลตก 1 → โยก 1.4 → แตก) */
export const ANIM = { shake: 1500, drop: 1000, wobble: 1400, crack: 600 };
export const ANIM_TOTAL = ANIM.shake + ANIM.drop + ANIM.wobble + ANIM.crack;
/** เผื่อเวลาให้ทุกเครื่องได้รับสถานะก่อนเริ่ม (ถาม server ทุก ~1 วิ) */
export const REVEAL_DELAY = 2500;

export type AnimPhase = 'waiting' | 'shake' | 'drop' | 'wobble' | 'crack' | 'done';
export function animPhase(revealAt: number | null, now: number): AnimPhase {
  if (revealAt == null) return 'waiting';
  const t = now - revealAt;
  if (t < 0) return 'waiting';
  if (t < ANIM.shake) return 'shake';
  if (t < ANIM.shake + ANIM.drop) return 'drop';
  if (t < ANIM.shake + ANIM.drop + ANIM.wobble) return 'wobble';
  if (t < ANIM_TOTAL) return 'crack';
  return 'done';
}

/** คนที่ฉัน "จับได้ชื่อ" = ฉันได้ของขวัญของคนนี้ */
export function giftFrom(room: Room, me: Member): Member | null {
  const g = room.pairs?.find((p) => p[1] === labelOf(me))?.[0];
  return g ? room.members.find((m) => labelOf(m) === g) ?? null : null;
}
/** ตารางผล เรียงตามเลขของตัวเอง: [ฉัน, ได้ของขวัญจาก] */
export function resultRows(room: Room): [Member, Member][] {
  const rows: [Member, Member][] = [];
  for (const m of [...room.members].sort((a, b) => a.lucky - b.lucky)) {
    const g = giftFrom(room, m);
    if (g) rows.push([m, g]);
  }
  return rows;
}

/** ลิงก์สั้นสำหรับ QR บนจอเวที — หน้าตรวจผลดึงรายชื่อจากห้อง */
export const verifyRoomUrl = (origin: string, roomId: string) => `${origin}/lucky/verify?room=${encodeURIComponent(roomId)}&from=qr`;
/** ลิงก์แบบมีข้อมูลครบในตัว (ใช้ได้แม้ไม่มีห้องในระบบแล้ว) — สำหรับแชร์ใน Slack/อีเมล */
export const verifyUrl = (origin: string, labels: string[]) => `${origin}/lucky/verify?${new URLSearchParams({ n: labels.join('\n') }).toString()}`;
