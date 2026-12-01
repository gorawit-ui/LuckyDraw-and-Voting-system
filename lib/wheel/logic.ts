/** กฎ/เวลาของวงล้อคู่ — ใช้ทั้ง server (reducer) และหน้าเว็บ (iPad + จอเวที) */
import { displayName } from '@/lib/event/logic';
import type { EventState } from '@/lib/event/types';
import type { Spin, WheelState } from './types';

/** เวลาที่ทุกเครื่องใช้หมุน (ms) */
export const SPIN_LEAD = 700; // เผื่อให้ทุกเครื่องได้รับคำสั่งก่อนเริ่ม
export const SPIN_MS = 5200;
export const GIFT_MS = 3600;

/** คนที่ยังมีสิทธิ์ลุ้น: ลงทะเบียนแล้ว · ยังไม่ได้รางวัล · ไม่ได้ถูกข้าม (ยังไม่มีใครลงทะเบียน = ใช้รายชื่อพิมพ์เอง) */
export function wheelPool(s: WheelState, ev: EventState | null | undefined) {
  const won = new Set(s.wins.map((w) => w.who));
  const skip = new Set(s.skipped);
  const all = ev?.attendees.length
    ? [...ev.attendees].sort((a, b) => a.lucky - b.lucky).map((a) => ({ who: a.id, label: `(${a.lucky}) ${displayName(a)}` }))
    : s.manualNames.map((n, i) => ({ who: `n:${i}:${n}`, label: n }));
  return all.filter((p) => !won.has(p.who) && !skip.has(p.who));
}
export const giftsLeft = (s: WheelState) => s.gifts.filter((g) => !g.winnerId);

export type WheelPhase = 'idle' | 'spinning' | 'name' | 'gift' | 'done';
/** สถานะตามเวลา — ทุกเครื่องคำนวณได้ตรงกันจาก spin + นาฬิกา server */
export function wheelPhase(spin: Spin | null, now: number): WheelPhase {
  if (!spin) return 'idle';
  if (now < spin.startAt + SPIN_MS) return 'spinning';
  if (!spin.winId) return 'name';
  if (spin.giftAt != null && now < spin.giftAt + GIFT_MS) return 'gift';
  return 'done';
}
