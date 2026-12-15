/**
 * กติกาการลงทะเบียนเข้างาน — รันที่ server เท่านั้น (app/api/store/[name])
 * ลงทะเบียนครั้งเดียว: หยิบการ์ด Lucky Number → สแกน QR → หาชื่อ → ใส่เลข (กรรมการใส่รหัสจาก host) → ยืนยัน
 * host ใน demo ยืนยันตัวด้วย PIN ของงาน · Phase 4 เพิ่ม Sign in with Slack (ผูก Slack ID กับรายชื่อ)
 */
import { fail, ok, type Out } from '@/lib/shared/result';
import { cleanName, displayName, isLucky, isStale, LUCKY_MAX, LUCKY_MIN, luckyTaken, nameKey, nameTaken, parseRoster, personTaken } from './logic';
import { SAMPLE_ROSTER } from './sample-roster';
import type { Attendee, EventState } from './types';

export type HostAuth = { eventId: string; pin: string } | null;
export type SlackUser = { sub: string; email: string; name: string; picture?: string };
export type EventCtx = { now: number; host?: HostAuth; /** บัญชี Slack ที่ login (server อ่านจากคุกกี้เอง) */ auth?: SlackUser | null; /** เปิดใช้ Slack login = ลงทะเบียนเองต้อง login ก่อน */ authRequired?: boolean };
type Action = (s: EventState, args: unknown[], ctx: EventCtx) => Out | Promise<Out>;

const rnd = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
export const uid = (p = 'a_') => p + rnd(36 ** 6).toString(36).padStart(6, '0');
const code = (digits: number) => String(10 ** (digits - 1) + rnd(9 * 10 ** (digits - 1)));
const sampleRoster = () => SAMPLE_ROSTER.map(([full, nick, team, com], i) => ({ id: `p_${String(i + 1).padStart(3, '0')}`, full, nick, team, committee: !!com }));

export const eventSeed = (): EventState => ({
  v: 1, id: `EVT-${code(4)}`, hostPin: code(4), roster: [], attendees: [], createdAt: Date.now(),
});

/** host = รู้ PIN ของงานนี้ (ใช้ร่วมกันทุกเกม) */
export const isHostOf = (s: Pick<EventState, 'id' | 'hostPin'>, host: HostAuth | undefined) => !!host && host.eventId === s.id && host.pin === s.hostPin;
const hostData = (s: EventState) => ({ eventId: s.id, pin: s.hostPin });
const hostOnly = (fn: (s: EventState, args: unknown[], ctx: EventCtx) => Out | Promise<Out>): Action => (s, args, ctx) =>
  isHostOf(s, ctx.host) ? (s.touchedAt = ctx.now, fn(s, args, ctx)) : fail('เฉพาะ host ของงานนี้ — ใส่ PIN ของงานก่อน');
const str = (x: unknown) => (typeof x === 'string' ? x : '');

const luckyError = (s: EventState, n: unknown, except?: string) =>
  !isLucky(n) ? `Lucky Number ต้องเป็นเลข ${LUCKY_MIN}–${LUCKY_MAX}`
    : s.attendees.some((m) => m.lucky === n && m.id !== except) ? `เลข ${n} มีคนใช้แล้ว — เช็กเลขบนการ์ดอีกครั้ง ถ้าถูกแล้วแจ้ง host` : null;
/** คนในรายชื่อที่ลงประกวดไว้แล้ว (เดี่ยวหรืออยู่ในทีมใคร) → ชื่อเจ้าของใบสมัคร · ไม่มี = null */
const walkClash = (s: EventState, personId: string): string | null => {
  const o = s.attendees.find((x) => x.walk && (x.personId === personId || x.walkTeam?.includes(personId)));
  return o ? displayName(o) : null;
};
export const MOVE_MS = 10 * 60 * 1000;

/** สร้างคนลงทะเบียนจาก (personId ในรายชื่อ) หรือ (ชื่อที่พิมพ์เอง: ไม่มีรายชื่อ / host ลงแทน) */
function makeAttendee(s: EventState, personId: unknown, typed: unknown, lucky: unknown, by: Attendee['by'], now: number, auth?: SlackUser | null): Attendee | string {
  const le = luckyError(s, lucky);
  if (le) return le;
  const pid = str(personId);
  if (pid) {
    const p = s.roster.find((x) => x.id === pid);
    if (!p) return 'ไม่พบชื่อนี้ในรายชื่อ ลองค้นหาใหม่';
    if (personTaken(s, p.id)) return `${displayName(p)} ลงทะเบียนไปแล้ว — ถ้าไม่ใช่คุณ แจ้ง host`;
    // รายชื่อมีอีเมล → ต้องตรงกับบัญชี Slack ที่ login (กันเลือกชื่อคนอื่น) · ไม่มีอีเมล → เลือกชื่อตัวเองได้
    if (by === 'self' && auth && p.email && p.email !== auth.email) return `${displayName(p)} ไม่ใช่บัญชี Slack ของคุณ — เลือกชื่อตัวเอง`;
    // กรรมการ (+10) ดูจากคอลัมน์กรรมการในรายชื่อหลังบ้าน (ตัดรหัสกรรมการออกแล้ว — เว็บจริงยืนยันตัวด้วย Slack)
    return { id: uid(), personId: p.id, nick: p.nick, full: p.full, team: p.team, committee: p.committee, lucky: lucky as number, by, at: now, ...(by === 'self' && auth ? { slackId: auth.sub, ...(auth.picture?.startsWith('https://') ? { photo: auth.picture } : {}) } : {}) };
  }
  if (by === 'self' && s.roster.length) return 'เลือกชื่อจากรายการค้นหา — ไม่เจอชื่อแจ้ง host ที่โต๊ะลงทะเบียน';
  const nick = cleanName(str(typed));
  if (!nick) return 'ใส่ชื่อก่อน';
  if (nameTaken(s, nick)) return `มี "${nick}" ลงทะเบียนแล้ว — ใส่ทีมต่อท้าย เช่น ${nick} (Sales)`;
  return { id: uid(), personId: null, nick, full: '', team: '', committee: false, lucky: lucky as number, by, at: now, ...(by === 'self' && auth ? { slackId: auth.sub, ...(auth.picture?.startsWith('https://') ? { photo: auth.picture } : {}) } : {}) };
}

export const eventActions: Record<string, Action> = {
  /** เริ่มงานใหม่: รหัสงาน/PIN ใหม่ ล้างการลงทะเบียน + รายชื่อพนักงาน (ห้องว่างจริง ไม่มีรายชื่อค้าง — ผู้ใช้ 2026-12-09) */
  startEvent(s, _a, ctx) {
    if ((s.attendees.length || s.roster.length) && !isHostOf(s, ctx.host) && !isStale(s, ctx.now))
      return fail('งานนี้ยังใช้อยู่ (มีรายชื่อหรือมีคนลงทะเบียนแล้ว) — ใช้ PIN ของงานเข้าเป็น host ก่อน หรือรอให้งานเงียบเกิน 6 ชม.');
    let id = `EVT-${code(4)}`;
    while (id === s.id) id = `EVT-${code(4)}`;
    Object.assign(s, { id, hostPin: code(4), roster: [], moves: [], attendees: [], createdAt: ctx.now, touchedAt: ctx.now });
    return ok('เริ่มงานใหม่แล้ว', hostData(s));
  },
  claimHost(s, [p], ctx) {
    if (str(p).trim() !== s.hostPin) return fail('PIN ไม่ถูกต้อง — ดู PIN บนแถบบนสุดของหน้า host เครื่องอื่น');
    s.touchedAt = ctx.now;
    return ok('เข้าเป็น host แล้ว', hostData(s));
  },

  // ----- รายชื่อพนักงาน -----
  setRoster: hostOnly((s, [text]) => {
    const list = parseRoster(str(text));
    if (!list.length) return fail('ไม่พบรายชื่อ — วางจาก Excel/Sheet: ชื่อ-สกุล, ชื่อเล่น, แผนก, กรรมการ');
    s.roster = list.map((p) => ({ ...p, id: uid('p_') }));
    return ok(`บันทึกรายชื่อพนักงาน ${list.length} คน (กรรมการ ${list.filter((p) => p.committee).length} คน)`);
  }),
  useSampleRoster: hostOnly((s) => { s.roster = sampleRoster(); return ok(`ใช้รายชื่อตัวอย่าง ${s.roster.length} คน`); }),
  clearRoster: hostOnly((s) => { s.roster = []; return ok('ล้างรายชื่อแล้ว — ผู้ลงทะเบียนจะพิมพ์ชื่อเอง'); }),

  // ----- ลงทะเบียน -----
  checkIn(s, [personId, typed, lucky, walk, team], ctx) {
    if (ctx.authRequired && !ctx.auth) return fail('ต้อง Sign in with Slack ก่อนลงทะเบียน');
    // บัญชี Slack นี้ลงทะเบียนไปแล้ว (เช่น เปลี่ยนเครื่อง) → เป็นคนเดิม ไม่สร้างซ้ำ
    const had = ctx.auth && s.attendees.find((m) => m.slackId === ctx.auth!.sub);
    if (had) return ok('คุณลงทะเบียนไว้แล้ว', { eventId: s.id, attendeeId: had.id });
    const a = makeAttendee(s, personId, typed, lucky, 'self', ctx.now, ctx.auth);
    if (typeof a === 'string') return fail(a);
    if (walk === true) {
      const mates = [...new Set(Array.isArray(team) ? team.filter((x): x is string => typeof x === 'string') : [])].filter((x) => x !== a.personId);
      if (mates.length > 3) return fail('ทีมประกวดมีได้ 2–4 คน (รวมคุณ)');
      for (const id of mates) {
        const p = s.roster.find((x) => x.id === id);
        if (!p) return fail('ไม่พบชื่อเพื่อนร่วมทีมในรายชื่อ — เลือกใหม่');
        const clash = walkClash(s, id);
        if (clash) return fail(`${displayName(p)} ลงประกวดกับ ${clash} ไว้แล้ว — เลือกคนอื่น`);
      }
      const me = a.personId ? walkClash(s, a.personId) : null;
      if (me) return fail(`คุณอยู่ในทีมประกวดของ ${me} แล้ว`);
      a.walk = true;
      if (mates.length) a.walkTeam = mates;
    }
    s.attendees.push(a);
    return ok('ลงทะเบียนแล้ว!', { eventId: s.id, attendeeId: a.id });
  },
  /** ทีม GM ลงชื่อแทน (ส่งของขวัญมาแต่ไม่ได้มา / ไม่ถนัดมือถือ / ไม่มีชื่อในรายชื่อ) */
  hostCheckIn: hostOnly((s, [personId, typed, lucky], ctx) => {
    const a = makeAttendee(s, personId, typed, lucky, 'host', ctx.now);
    if (typeof a === 'string') return fail(a);
    s.attendees.push(a);
    return ok(`ลงทะเบียนแทน (${a.lucky}) ${displayName(a)} แล้ว`);
  }),
  hostRemove: hostOnly((s, [id]) => {
    const a = s.attendees.find((x) => x.id === id);
    if (!a) return fail('ไม่พบรายชื่อนี้');
    s.attendees = s.attendees.filter((x) => x !== a);
    return ok(`ยกเลิกการลงทะเบียน ${displayName(a)} แล้ว`);
  }),
  /** แก้ชื่อ/เลขของคนที่ลงทะเบียนแล้ว (เลือกชื่อผิด · กดเลขผิด) — ตัวตนในเกมผูกกับชื่อในรายชื่อ */
  hostEdit: hostOnly((s, [id, personId, typed, lucky]) => {
    const a = s.attendees.find((x) => x.id === id);
    if (!a) return fail('ไม่พบรายชื่อนี้');
    const le = luckyError(s, lucky, a.id);
    if (le) return fail(le);
    const pid = str(personId);
    if (pid) {
      const p = s.roster.find((x) => x.id === pid);
      if (!p) return fail('ไม่พบชื่อนี้ในรายชื่อ');
      if (s.attendees.some((m) => m.personId === p.id && m.id !== a.id)) return fail(`${displayName(p)} ลงทะเบียนอยู่แล้ว`);
      Object.assign(a, { personId: p.id, nick: p.nick, full: p.full, team: p.team, committee: p.committee });
    } else if (str(typed).trim()) {
      const nick = cleanName(str(typed));
      if (s.attendees.some((m) => m.id !== a.id && nameKey(displayName(m)) === nameKey(nick))) return fail(`มี "${nick}" ลงทะเบียนแล้ว`);
      Object.assign(a, { personId: null, nick, full: '', team: '', committee: false });
    }
    a.lucky = lucky as number;
    return ok(`แก้เป็น (${a.lucky}) ${displayName(a)} แล้ว`);
  }),
  /** host ติ๊ก/เอาติ๊ก "ลงประกวด Fashion Walk" ให้ (รับรหัสคนลงทะเบียน หรือรหัสในรายชื่อ) */
  hostSetWalk: hostOnly((s, [id, on]) => {
    const a = s.attendees.find((x) => x.id === id || (!!x.personId && x.personId === id));
    if (!a) return fail('ไม่พบรายชื่อนี้ (ต้องลงทะเบียนเข้างานก่อน)');
    if (on === true && a.personId) { const c = walkClash(s, a.personId); if (c && !(a.walk)) return fail(`${displayName(a)} อยู่ในใบสมัครของ ${c} แล้ว`); }
    a.walk = on === true;
    if (!a.walk) delete a.walkTeam;
    return ok(on === true ? `👑 ${displayName(a)} ลงประกวด Fashion Walk แล้ว` : `ยกเลิกการประกวดของ ${displayName(a)} แล้ว`);
  }),
  /** ย้ายเครื่อง: host ออกรหัส 6 หลัก (QR) → เครื่องใหม่ใส่รหัส → เป็นคนเดิมทันที ไม่ต้องลงทะเบียนใหม่ */
  hostMoveCode: hostOnly((s, [id], ctx) => {
    const a = s.attendees.find((x) => x.id === id);
    if (!a) return fail('ไม่พบรายชื่อนี้');
    const live = (s.moves ?? []).filter((m) => m.exp > ctx.now && m.attendeeId !== a.id);
    let c = code(6);
    while (live.some((m) => m.code === c)) c = code(6);
    s.moves = [...live, { code: c, attendeeId: a.id, exp: ctx.now + MOVE_MS }];
    return ok(`รหัสย้ายเครื่องของ ${displayName(a)} พร้อมแล้ว`, { moveCode: c, exp: String(ctx.now + MOVE_MS) });
  }),
  claimMove(s, [c], ctx) {
    const m = (s.moves ?? []).find((x) => x.code === str(c).trim() && x.exp > ctx.now);
    const a = m && s.attendees.find((x) => x.id === m.attendeeId);
    if (!m || !a) return fail('รหัสย้ายเครื่องไม่ถูกต้องหรือหมดอายุ — ขอรหัสใหม่จาก host');
    s.moves = (s.moves ?? []).filter((x) => x !== m && x.exp > ctx.now);
    return ok(`ย้ายมาเครื่องนี้แล้ว — คุณคือ (${a.lucky}) ${displayName(a)}`, { eventId: s.id, attendeeId: a.id });
  },
  /** demo: ลงทะเบียนคนจากรายชื่อพร้อมเลขที่ยังว่าง */
  demoFill: hostOnly((s, [count], ctx) => {
    const want = Math.min(Math.max(Number(count) || 12, 1), 100);
    const pool = s.roster.filter((p) => !personTaken(s, p.id)).slice(0, want);
    let n = 0;
    for (const p of pool) {
      const free = Array.from({ length: LUCKY_MAX }, (_, i) => i + 1).filter((x) => !luckyTaken(s, x));
      if (!free.length) break;
      s.attendees.push({ id: uid(), personId: p.id, nick: p.nick, full: p.full, team: p.team, committee: p.committee, lucky: free[rnd(free.length)], by: 'host', at: ctx.now });
      n++;
    }
    return n ? ok(`ลงทะเบียนคนตัวอย่าง ${n} คน`) : fail('ไม่มีรายชื่อเหลือให้เติม');
  }),
};

/** สิ่งที่ทุกเครื่องเห็น — ไม่ส่ง PIN/รหัสกรรมการออกไป */
export const eventView = (s: EventState): EventState => {
  const { committeeCode: _old, ...rest } = s as EventState & { committeeCode?: string }; // ข้อมูลเก่าก่อนตัดรหัสกรรมการ
  // ไม่ส่งอีเมลในรายชื่อ และ Slack ID ของคนลงทะเบียนออกไปที่เครื่องอื่น
  return { ...rest, hostPin: '', moves: [], roster: rest.roster.map(({ email: _e, ...p }) => p), attendees: rest.attendees.map(({ slackId: _s, ...a }) => a) };
};
