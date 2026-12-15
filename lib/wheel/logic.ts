/** กฎ/เวลาของวงล้อคู่ — ใช้ทั้ง server (reducer) และหน้าเว็บ (iPad + จอเวที) */
import { displayName } from '@/lib/event/logic';
import type { EventState } from '@/lib/event/types';
import type { Spin, WheelState } from './types';

/** เวลาที่ทุกเครื่องใช้หมุน (ms) */
export const SPIN_LEAD = 700; // เผื่อให้ทุกเครื่องได้รับคำสั่งก่อนเริ่ม
export const SPIN_MS = 5200;

/** คนที่ยังมีสิทธิ์ลุ้น: ลงทะเบียนแล้ว + ชื่อที่ host เพิ่มเอง · ยังไม่ได้รางวัล · ไม่ได้ถูกข้าม
 *  (ยังไม่มีใครลงทะเบียนและไม่ได้เพิ่มชื่อ = ใช้ชื่อตัวอย่าง) */
export function wheelPool(s: WheelState, ev: EventState | null | undefined) {
  const won = new Set(s.wins.map((w) => w.who));
  const skip = new Set(s.skipped);
  const extra = (s.extraNames ?? []).map((n) => ({ who: `x:${n}`, label: n }));
  const all = ev?.attendees.length || extra.length
    ? [...[...(ev?.attendees ?? [])].sort((a, b) => a.lucky - b.lucky).map((a) => ({ who: a.id, label: `(${a.lucky}) ${displayName(a)}` })), ...extra]
    : s.manualNames.map((n, i) => ({ who: `n:${i}:${n}`, label: n }));
  return all.filter((p) => !won.has(p.who) && !skip.has(p.who));
}
export const giftsLeft = (s: WheelState) => s.gifts.filter((g) => !g.winnerId);
/** แยกของที่เหลือเป็นชิ้นใหญ่/ชิ้นเล็ก (ไม่มี size = ชิ้นเล็ก) */
export const giftsBySize = <G extends { winnerId: string | null; size?: 'big' | 'small' }>(gs: G[]) => ({
  big: gs.filter((g) => !g.winnerId && g.size === 'big'),
  small: gs.filter((g) => !g.winnerId && g.size !== 'big'),
});

export const selectedGift = (s: WheelState) => s.gifts.find((g) => g.id === s.selected && !g.winnerId) ?? null;

export type WheelPhase = 'idle' | 'spinning' | 'done';
/** สถานะตามเวลา — ทุกเครื่องคำนวณได้ตรงกันจาก spin + นาฬิกา server */
export function wheelPhase(spin: Spin | null, now: number): WheelPhase {
  if (!spin) return 'idle';
  return now < spin.startAt + SPIN_MS ? 'spinning' : 'done';
}
