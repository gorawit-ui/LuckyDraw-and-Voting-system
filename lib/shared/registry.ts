/**
 * รายการ store ที่ API /api/store/[name] รู้จัก (ฝั่ง server)
 * event = ข้อมูลกลาง (รายชื่อ + การลงทะเบียน + host) · gacha/vote/wheel อ่าน event แบบอ่านอย่างเดียว (deps)
 */
import { eventActions, eventSeed, eventView, isHostOf, type HostAuth, type SlackUser } from '@/lib/event/reducer';
import { userIdOf } from '@/lib/event/logic';
import type { EventState } from '@/lib/event/types';
import { gachaActions, gachaHydrate, gachaPersist, gachaSeed, gachaView, type GachaCtx } from '@/lib/gacha/reducer';
import { voteActions, voteHydrate, votePersist, voteSeed, type VoteCtx } from '@/lib/vote/reducer';
import { wheelActions, wheelHydrate, wheelSeed, type WheelCtx } from '@/lib/wheel/reducer';
import type { Out } from './result';

type Ctx = { now: number } & Record<string, unknown>;
export type Deps = { event?: EventState };
export type StoreDef = {
  seed: () => { v: number };
  actions: Record<string, (s: never, args: unknown[], ctx: never) => Out | Promise<Out>>;
  /** store อื่นที่ต้องอ่านประกอบ (อ่านอย่างเดียว) */
  deps?: (keyof Deps)[];
  ctx: (raw: Record<string, unknown>, now: number, deps: Deps) => Ctx;
  /** เติมข้อมูลที่คำนวณจาก deps ก่อนรัน action/ส่งให้หน้าเว็บ */
  hydrate?: (s: never, deps: Deps) => void;
  /** ตัดข้อมูลที่คำนวณได้ออกก่อนบันทึก */
  persist?: (s: never) => unknown;
  view: (s: never, deps: Deps) => unknown;
};

const obj = (x: unknown) => (x && typeof x === 'object' ? (x as Record<string, unknown>) : null);
const hostOf = (raw: Record<string, unknown>): HostAuth => {
  const h = obj(raw.host);
  return h && typeof h.eventId === 'string' && typeof h.pin === 'string' ? { eventId: h.eventId, pin: h.pin } : null;
};
const isHost = (raw: Record<string, unknown>, deps: Deps) => !!deps.event && isHostOf(deps.event, hostOf(raw));
const slackOf = (raw: Record<string, unknown>): SlackUser | null => {
  const a = obj(raw.auth);
  return a && typeof a.sub === 'string' && typeof a.email === 'string' ? { sub: a.sub, email: a.email, name: typeof a.name === 'string' ? a.name : '', picture: typeof a.picture === 'string' ? a.picture : '' } : null;
};
const meOf = (raw: Record<string, unknown>) => (typeof raw.me === 'string' ? raw.me : null);

export const stores: Record<string, StoreDef> = {
  event: {
    seed: eventSeed, actions: eventActions, view: eventView,
    ctx: (raw, now) => ({ now, host: hostOf(raw), auth: slackOf(raw), authRequired: raw.authRequired === true }),
  },
  gacha: {
    seed: gachaSeed, actions: gachaActions, deps: ['event'], hydrate: gachaHydrate, persist: gachaPersist, view: gachaView,
    ctx: (raw, now, deps): GachaCtx => ({ now, isHost: isHost(raw, deps), event: deps.event! }),
  },
  vote: {
    seed: voteSeed, actions: voteActions, deps: ['event'], hydrate: voteHydrate, persist: votePersist, view: (s) => s,
    // เปิด Slack login: ตัวตนผู้โหวตมาจากบัญชีที่ login (cookie) เท่านั้น ไม่เชื่อ ctx.me จากเครื่อง
    ctx: (raw, now, deps): VoteCtx => {
      let me = meOf(raw);
      if (raw.authRequired === true) {
        const sub = slackOf(raw)?.sub;
        const a = sub ? deps.event?.attendees.find((x) => x.slackId === sub) : null;
        me = a ? userIdOf(a) : null;
      }
      return { now, me, isHost: isHost(raw, deps) };
    },
  },
  wheel: {
    seed: wheelSeed, actions: wheelActions, deps: ['event'], hydrate: wheelHydrate, view: (s) => s,
    ctx: (raw, now, deps): WheelCtx => ({ now, isHost: isHost(raw, deps), event: deps.event! }),
  },
};
