/**
 * กติกาวงล้อคู่ — รันที่ server เท่านั้น (app/api/store/[name]) · host (iPad) เท่านั้นที่สั่งได้ · จอเวทีอ่านอย่างเดียว
 * สุ่มชื่อที่ server ด้วย crypto (เครื่องที่กดเลือกผลไม่ได้) · 1 คนได้ไม่เกิน 1 ชิ้น
 */
import type { EventState } from '@/lib/event/types';
import type { Deps } from '@/lib/shared/registry';
import { fail, ok, type Out } from '@/lib/shared/result';
import { DEFAULT_GIFTS, DEFAULT_NAMES } from './defaults';
import { giftsLeft, SPIN_LEAD, SPIN_MS, wheelPool } from './logic';
import type { Spin, WheelState } from './types';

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
const giftsOf = (names: string[]) => names.map((name) => ({ id: uid('g_'), name: name.slice(0, 80), winnerId: null }));

export const wheelSeed = (): WheelState => ({
  v: 1, eventId: '', mode: 'pick', gifts: giftsOf(DEFAULT_GIFTS), manualNames: DEFAULT_NAMES, skipped: [], wins: [], spin: null,
});

/** เริ่มงานใหม่ (รหัสงานเปลี่ยน) → ล้างผลและคืนของทุกชิ้น รายการของรางวัลยังอยู่ */
export function wheelHydrate(s: WheelState, deps: Deps) {
  const ev = deps.event;
  if (ev && s.eventId !== ev.id) {
    s.eventId = ev.id; s.wins = []; s.skipped = []; s.spin = null;
    s.gifts = s.gifts.map((g) => ({ ...g, winnerId: null }));
  }
}

const hostOnly = (fn: Action): Action => (s, args, ctx) => (ctx.isHost ? fn(s, args, ctx) : fail('เฉพาะ host ของงานนี้ — ใส่ PIN ของงานก่อน'));
const award = (s: WheelState, spin: Spin, giftId: string, now: number): Out => {
  const g = s.gifts.find((x) => x.id === giftId && !x.winnerId);
  if (!g) return fail('ของชิ้นนี้มีคนได้ไปแล้ว — เลือกชิ้นอื่น');
  const p = spin.pool[spin.index];
  const win = { id: uid('w_'), round: s.wins.length + 1, who: p.who, name: p.label, giftId: g.id, giftName: g.name, at: now, sheet: 'none' as const };
  g.winnerId = win.id; s.wins.push(win); spin.winId = win.id;
  return ok(`${p.label} ได้ ${g.name}`);
};

export const wheelActions: Record<string, Action> = {
  /** หมุนวงชื่อ: server สุ่มผู้โชคดี แล้วทุกเครื่องหมุนพร้อมกันไปหยุดที่คนนั้น */
  spin: hostOnly((s, _a, ctx) => {
    if (s.spin && !s.spin.winId) return fail('รอบนี้ยังไม่จบ — ให้ผู้โชคดีเลือกของ หรือกดข้าม');
    const pool = wheelPool(s, ctx.event);
    if (!pool.length) return fail('ไม่มีรายชื่อเหลือให้หมุนแล้ว');
    if (!giftsLeft(s).length) return fail('ของรางวัลหมดแล้ว');
    s.spin = { id: uid('s_'), pool, index: rnd(pool.length), startAt: ctx.now + SPIN_LEAD, giftPool: null, giftIndex: null, giftAt: null, winId: null };
    return ok();
  }),
  /** โหมดเลือกเอง: ผู้โชคดีแตะของบน iPad */
  pick: hostOnly((s, [giftId], ctx) => {
    const sp = s.spin;
    if (!sp || sp.winId) return fail('ยังไม่ได้หมุนชื่อ');
    if (ctx.now < sp.startAt + SPIN_MS - 300) return fail('รอวงล้อหยุดก่อน');
    return award(s, sp, str(giftId), ctx.now);
  }),
  /** โหมดสุ่มของ: หยุดวงของรางวัล (สุ่ม ณ ตอนกด) */
  stopGift: hostOnly((s, _a, ctx) => {
    const sp = s.spin;
    if (!sp || sp.winId) return fail('ยังไม่ได้หมุนชื่อ');
    if (ctx.now < sp.startAt + SPIN_MS - 300) return fail('รอวงล้อชื่อหยุดก่อน');
    const left = giftsLeft(s);
    sp.giftPool = left.map((g) => ({ id: g.id, name: g.name }));
    sp.giftIndex = rnd(left.length);
    sp.giftAt = ctx.now + SPIN_LEAD;
    return award(s, sp, left[sp.giftIndex].id, ctx.now);
  }),
  /** ผู้โชคดีไม่อยู่ → ข้าม (หมดสิทธิ์รอบนี้ คืนสิทธิ์ได้ในตั้งค่า) */
  skip: hostOnly((s) => {
    const sp = s.spin;
    if (!sp || sp.winId) return fail('ไม่มีคนให้ข้าม');
    const p = sp.pool[sp.index];
    s.skipped.push(p.who); s.spin = null;
    return ok(`ข้าม ${p.label} แล้ว — หมุนใหม่ได้เลย`);
  }),
  next: hostOnly((s) => { s.spin = null; return ok(); }),
  /** ยกเลิกผลล่าสุด (กดพลาด) — คืนของและคืนสิทธิ์ */
  undoLast: hostOnly((s) => {
    const w = s.wins.pop();
    if (!w) return fail('ยังไม่มีผล');
    const g = s.gifts.find((x) => x.id === w.giftId);
    if (g) g.winnerId = null;
    if (s.spin?.winId === w.id) s.spin = null;
    return ok(`ยกเลิกผล ${w.name} — ${w.giftName} แล้ว`);
  }),
  setSheet: hostOnly((s, [winId, state]) => {
    const w = s.wins.find((x) => x.id === winId);
    if (!w || !['sent', 'local', 'failed'].includes(str(state))) return fail('bad');
    w.sheet = state as typeof w.sheet; return ok();
  }),

  // ----- ตั้งค่า -----
  setMode: hostOnly((s, [m]) => {
    if (s.spin && !s.spin.winId) return fail('รอให้รอบนี้จบก่อน');
    s.mode = m === 'random' ? 'random' : 'pick';
    return ok(s.mode === 'pick' ? 'โหมด: ผู้โชคดีเลือกของเอง' : 'โหมด: สุ่มของด้วยวงล้อ');
  }),
  /** แทนรายการของรางวัล — ของที่มีคนได้แล้วเก็บไว้ (ชื่อเดิม) */
  setGifts: hostOnly((s, [text]) => {
    if (s.spin && !s.spin.winId) return fail('รอให้รอบนี้จบก่อน');
    const names = lines(text);
    if (!names.length) return fail('ใส่ของรางวัลอย่างน้อย 1 ชิ้น');
    s.gifts = [...s.gifts.filter((g) => g.winnerId), ...giftsOf(names)];
    return ok(`บันทึกของรางวัล ${names.length} ชิ้น (ที่มีคนได้แล้วเก็บไว้ ${s.gifts.length - names.length} ชิ้น)`);
  }),
  setManualNames: hostOnly((s, [text]) => { s.manualNames = lines(text); return ok('บันทึกรายชื่อสำรองแล้ว'); }),
  unskipAll: hostOnly((s) => { const n = s.skipped.length; s.skipped = []; return ok(`คืนสิทธิ์ ${n} คน`); }),
  /** เริ่มใหม่: ล้างผลทั้งหมด คืนของทุกชิ้น */
  resetResults: hostOnly((s) => {
    s.wins = []; s.skipped = []; s.spin = null; s.gifts = s.gifts.map((g) => ({ ...g, winnerId: null }));
    return ok('ล้างผลวงล้อแล้ว');
  }),
};
