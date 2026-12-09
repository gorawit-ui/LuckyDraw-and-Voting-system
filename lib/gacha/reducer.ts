/**
 * กติกาตู้กาชาปอง — รันที่ server เท่านั้น (app/api/store/[name]) · 1 รอบต่องาน
 * สมาชิก = ทุกคนที่ลงทะเบียนเข้างาน (lib/event) · ล็อก = ถ่ายรายชื่อไว้ใช้สุ่ม · host = PIN ของงาน
 * สุ่มด้วย lib/fair-draw.ts ครั้งเดียว จากป้าย "เลข ชื่อ" ของทุกคน — หน้าตรวจผลคำนวณซ้ำได้ผลเดียวกัน
 */
import { timerAction } from '@/lib/shared/timer';
import type { EventState } from '@/lib/event/types';
import { drawCircle } from '@/lib/fair-draw';
import type { Deps } from '@/lib/shared/registry';
import { fail, ok, type Out } from '@/lib/shared/result';
import { DRAW_SEED, labelOf, MIN_MEMBERS, REVEAL_DELAY } from './logic';
import type { GachaState, Room } from './types';

export type GachaCtx = { now: number; isHost: boolean; event: EventState };
type Action = (s: GachaState, args: unknown[], ctx: GachaCtx) => Out | Promise<Out>;

const rnd = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const roomId = () => `ROOM-${1000 + rnd(9000)}`;
const newRoom = (eventId: string, now: number, prev?: string): Room => {
  let id = roomId();
  while (id === prev) id = roomId();
  return { id, eventId, status: 'open', members: [], pairs: null, revealAt: null, sheet: 'none', createdAt: now };
};

export const gachaSeed = (): GachaState => ({ v: 3, room: null, history: [] });

/** ห้องของงานปัจจุบัน (ยังไม่มี/เป็นของงานเก่า → รอบใหม่ที่เปิดรับอยู่) · ตอนเปิดรับ สมาชิก = คนที่ลงทะเบียน */
export function gachaHydrate(s: GachaState, deps: Deps) {
  const ev = deps.event;
  if (!ev) return;
  if (!s.room || s.room.eventId !== ev.id) s.room = { ...newRoom(ev.id, ev.createdAt), id: `ROOM-${ev.id.slice(4)}` };
  if (s.room.status === 'open') s.room.members = ev.attendees.map(({ slackId: _s, ...a }) => a).sort((a, b) => a.lucky - b.lucky);
}
/** ไม่ต้องบันทึกรายชื่อตอนเปิดรับ (คำนวณจากการลงทะเบียนได้) */
export const gachaPersist = (s: GachaState): GachaState =>
  s.room?.status === 'open' ? { ...s, room: { ...s.room, members: [] } } : s;

const hostOnly = (fn: (room: Room, s: GachaState, args: unknown[], ctx: GachaCtx) => Out | Promise<Out>): Action => (s, args, ctx) =>
  !s.room ? fail('ยังไม่มีรอบ') : ctx.isHost ? fn(s.room, s, args, ctx) : fail('เฉพาะ host ของงานนี้ — ใส่ PIN ของงานก่อน');

export const gachaActions: Record<string, Action> = {
  /** เริ่มรอบใหม่ในงานเดิม (หลังสุ่มรอบก่อนแล้ว) */
  newRound: hostOnly((room, s, _a, ctx) => {
    if (room.status !== 'drawn') return fail('รอบนี้ยังไม่ได้สุ่ม');
    s.history.unshift({ id: room.id, at: room.createdAt, count: room.members.length });
    s.history = s.history.slice(0, 20);
    s.room = newRoom(ctx.event.id, ctx.now, room.id); s.timer = null;
    return ok('เริ่มรอบใหม่แล้ว');
  }),
  lock: hostOnly((room, _s, _a, ctx) => {
    if (room.status !== 'open') return fail('ล็อกอยู่แล้ว');
    if (ctx.event.attendees.length < MIN_MEMBERS) return fail(`ต้องมีคนลงทะเบียนอย่างน้อย ${MIN_MEMBERS} คน`);
    room.members = [...ctx.event.attendees].sort((a, b) => a.lucky - b.lucky);
    room.status = 'locked'; return ok('ล็อกรายชื่อแล้ว — คนที่มาลงทะเบียนหลังจากนี้ไม่ได้ร่วมรอบนี้');
  }),
  unlock: hostOnly((room) => {
    if (room.status !== 'locked') return fail('ปลดล็อกได้เฉพาะก่อนสุ่ม');
    room.status = 'open'; room.members = []; return ok('ปลดล็อกแล้ว');
  }),
  /** สุ่มครั้งเดียว: คำนวณจากป้าย "เลข ชื่อ" ของทุกคนที่ล็อกไว้ แล้วตั้งเวลาเปิดผลพร้อมกันทุกเครื่อง */
  draw: hostOnly(async (room, _s, _a, ctx) => {
    if (room.status !== 'locked') return fail(room.status === 'drawn' ? 'สุ่มไปแล้ว — กติกาคือสุ่มครั้งเดียว' : 'ล็อกรายชื่อก่อน');
    room.pairs = await drawCircle(room.members.map(labelOf), DRAW_SEED);
    room.status = 'drawn'; room.revealAt = ctx.now + REVEAL_DELAY;
    return ok('สุ่มแล้ว! ทุกเครื่องกำลังเปิดแคปซูลพร้อมกัน');
  }),
  /** นับถอยหลังบนจอทีวี: [op, นาที] op = start | pause | resume | clear */
  timer: hostOnly((_room, s, [op, min], ctx) => {
    const t = timerAction(s.timer, String(op), min, ctx.now);
    if (typeof t === 'string') return fail(t);
    s.timer = t;
    return ok();
  }),
  setSheet: hostOnly((room, _s, [state]) => {
    if (!['sent', 'local', 'failed'].includes(String(state))) return fail('bad');
    room.sheet = state as Room['sheet']; return ok();
  }),
};

/** ตัด Slack ID ออกจากสมาชิกก่อนส่งให้หน้าเว็บ (ใครก็เรียก GET ได้) */
export const gachaView = (s: GachaState): GachaState =>
  s.room ? { ...s, room: { ...s.room, members: s.room.members.map(({ slackId: _s, ...a }) => a) } } : s;
