/**
 * กติกาวงล้อคู่ — รันที่ server เท่านั้น (app/api/store/[name]) · host (iPad) เท่านั้นที่สั่งได้ · จอเวทีอ่านอย่างเดียว
 * สุ่มชื่อที่ server ด้วย crypto (เครื่องที่กดเลือกผลไม่ได้) · 1 คนได้ไม่เกิน 1 ชิ้น
 */
import type { EventState } from '@/lib/event/types';
import type { Deps } from '@/lib/shared/registry';
import { fail, ok, type Out } from '@/lib/shared/result';
import { DEFAULT_GIFTS_BIG, DEFAULT_GIFTS_SMALL, DEFAULT_NAMES } from './defaults';
import { SPIN_LEAD, SPIN_MS, wheelPool } from './logic';
import type { GiftSize, Spin, WheelState } from './types';

export type WheelCtx = { now: number; isHost: boolean; event: EventState };
type Action = (s: WheelState, args: unknown[], ctx: WheelCtx) => Out | Promise<Out>;

const rnd = (n: number) => {
  const buf = new Uint32Array(1), limit = Math.floor(2 ** 32 / n) * n;
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % n;
};
const uid = (p: string) => p + rnd(36 ** 6).toString(36).padStart(6, '0');
const str = (x: unknown) => (typeof x === 'string' ? x : '');
const lines = (x: unknown) => str(x).split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 300);
const giftsOf = (names: string[], size: GiftSize) => names.map((name) => ({ id: uid('g_'), name: name.slice(0, 80), winnerId: null, size }));

export const wheelSeed = (): WheelState => ({
  v: 2, eventId: '', gifts: [...giftsOf(DEFAULT_GIFTS_BIG, 'big'), ...giftsOf(DEFAULT_GIFTS_SMALL, 'small')], selected: null, manualNames: DEFAULT_NAMES, skipped: [], wins: [], spin: null,
});

/** เริ่มงานใหม่ (รหัสงานเปลี่ยน) → ล้างผลและคืนของทุกชิ้น รายการของรางวัลยังอยู่ */
export function wheelHydrate(s: WheelState, deps: Deps) {
  const ev = deps.event;
  if (ev && s.eventId !== ev.id) {
    s.eventId = ev.id; s.wins = []; s.skipped = []; s.spin = null; s.selected = null;
    s.gifts = s.gifts.map((g) => ({ ...g, winnerId: null }));
  }
}

const hostOnly = (fn: Action): Action => (s, args, ctx) => (ctx.isHost ? fn(s, args, ctx) : fail('เฉพาะ host ของงานนี้ — ใส่ PIN ของงานก่อน'));
const spinning = (s: WheelState, now: number) => !!s.spin && now < s.spin.startAt + SPIN_MS;
/** ถอนผลหนึ่งรายการ: คืนของ (กลับเป็นของที่เลือกไว้) */
const revoke = (s: WheelState, winId: string) => {
  const i = s.wins.findIndex((w) => w.id === winId);
  if (i < 0) return null;
  const [w] = s.wins.splice(i, 1);
  s.wins.forEach((x, k) => { x.round = k + 1; });
  const g = s.gifts.find((x) => x.id === w.giftId);
  if (g) g.winnerId = null;
  if (s.spin?.winId === w.id) s.spin = null;
  return w;
};

export const wheelActions: Record<string, Action> = {
  /** host แตะเลือกของที่จะลุ้นรอบถัดไป (null = ยกเลิกที่เลือก) */
  select: hostOnly((s, [giftId], ctx) => {
    if (spinning(s, ctx.now)) return fail('รอวงล้อหยุดก่อน');
    if (giftId == null) { s.selected = null; return ok(); }
    const g = s.gifts.find((x) => x.id === giftId && !x.winnerId);
    if (!g) return fail('ของชิ้นนี้มีคนได้ไปแล้ว — เลือกชิ้นอื่น');
    s.selected = g.id; s.spin = null;
    return ok();
  }),
  /** หมุน: server สุ่มผู้โชคดีจากวงชื่อ แล้วมอบของที่เลือกไว้ทันที (ทุกเครื่องเปิดเผยพร้อมกันเมื่อวงหยุด) */
  spin: hostOnly((s, _a, ctx) => {
    if (spinning(s, ctx.now)) return fail('กำลังหมุนอยู่');
    const g = s.gifts.find((x) => x.id === s.selected && !x.winnerId);
    if (!g) return fail('เลือกของขวัญก่อน แล้วค่อยกดหมุน');
    const pool = wheelPool(s, ctx.event);
    if (!pool.length) return fail('ไม่มีรายชื่อเหลือให้หมุนแล้ว');
    const index = rnd(pool.length), p = pool[index];
    const win = { id: uid('w_'), round: s.wins.length + 1, who: p.who, name: p.label, giftId: g.id, giftName: g.name, at: ctx.now, sheet: 'none' as const };
    g.winnerId = win.id; s.wins.push(win); s.selected = null;
    const spin: Spin = { id: uid('s_'), pool, index, startAt: ctx.now + SPIN_LEAD, giftId: g.id, giftName: g.name, winId: win.id };
    s.spin = spin;
    return ok();
  }),
  /** ผู้โชคดีไม่อยู่ → ข้าม: ยกเลิกผลรอบนี้ คนนั้นหมดสิทธิ์ (คืนได้ในตั้งค่า) · ของชิ้นเดิมกลับมาให้หมุนใหม่ */
  skip: hostOnly((s, _a, ctx) => {
    const sp = s.spin;
    if (!sp || spinning(s, ctx.now)) return fail('ไม่มีคนให้ข้าม');
    const w = revoke(s, sp.winId);
    if (!w) { s.spin = null; return fail('ไม่พบผลรอบนี้'); }
    s.skipped.push(w.who); s.selected = w.giftId;
    return ok(`ข้าม ${w.name} แล้ว — กดหมุนใหม่ได้เลย (${w.giftName})`);
  }),
  /** รับของแล้ว → เคลียร์วง ไปเลือกของชิ้นต่อไป */
  next: hostOnly((s, _a, ctx) => { if (spinning(s, ctx.now)) return fail('รอวงล้อหยุดก่อน'); s.spin = null; return ok(); }),
  /** ยกเลิกผลล่าสุด (กดพลาด) — คืนของและคืนสิทธิ์ */
  undoLast: hostOnly((s, _a, ctx) => {
    if (spinning(s, ctx.now)) return fail('รอวงล้อหยุดก่อน');
    const last = s.wins[s.wins.length - 1];
    const w = last && revoke(s, last.id);
    if (!w) return fail('ยังไม่มีผล');
    return ok(`ยกเลิกผล ${w.name} — ${w.giftName} แล้ว`);
  }),
  setSheet: hostOnly((s, [winId, state]) => {
    const w = s.wins.find((x) => x.id === winId);
    if (!w || !['sent', 'local', 'failed'].includes(str(state))) return fail('bad');
    w.sheet = state as typeof w.sheet; return ok();
  }),

  // ----- ตั้งค่า -----
  /** แทนรายการของรางวัลที่ยังเหลือ แยกชิ้นใหญ่ [bigText] / ชิ้นเล็ก [smallText] — ของที่มีคนได้แล้วเก็บไว้ (ชื่อเดิม) */
  setGifts: hostOnly((s, [bigText, smallText], ctx) => {
    if (spinning(s, ctx.now)) return fail('รอวงล้อหยุดก่อน');
    const big = lines(bigText), small = lines(smallText);
    if (!big.length && !small.length) return fail('ใส่ของรางวัลอย่างน้อย 1 ชิ้น');
    const kept = s.gifts.filter((g) => g.winnerId);
    s.gifts = [...kept, ...giftsOf(big, 'big'), ...giftsOf(small, 'small')];
    s.selected = null;
    return ok(`บันทึกของรางวัล ชิ้นใหญ่ ${big.length} · ชิ้นเล็ก ${small.length} (ที่มีคนได้แล้วเก็บไว้ ${kept.length} ชิ้น)`);
  }),
  setManualNames: hostOnly((s, [text]) => { s.manualNames = lines(text); return ok('บันทึกรายชื่อสำรองแล้ว'); }),
  /** host เพิ่ม/แก้ชื่อบนวงล้อเอง (ไม่ซ้ำ) — คนที่ได้ของไปแล้วยังอยู่ในผล */
  setExtraNames: hostOnly((s, [text], ctx) => {
    if (spinning(s, ctx.now)) return fail('รอวงล้อหยุดก่อน');
    const list = [...new Set(lines(text).map((n) => n.slice(0, 60)))];
    s.extraNames = list;
    return ok(list.length ? `บันทึกชื่อที่เพิ่มเอง ${list.length} ชื่อ` : 'ล้างชื่อที่เพิ่มเองแล้ว');
  }),
  unskipAll: hostOnly((s) => { const n = s.skipped.length; s.skipped = []; return ok(`คืนสิทธิ์ ${n} คน`); }),
  /** เริ่มใหม่: ล้างผลทั้งหมด คืนของทุกชิ้น */
  resetResults: hostOnly((s, _a, ctx) => {
    if (spinning(s, ctx.now)) return fail('รอวงล้อหยุดก่อน');
    s.wins = []; s.skipped = []; s.spin = null; s.selected = null; s.gifts = s.gifts.map((g) => ({ ...g, winnerId: null }));
    return ok('ล้างผลวงล้อแล้ว');
  }),
};
