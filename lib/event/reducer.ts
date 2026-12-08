/**
 * กติกาการลงทะเบียนเข้างาน — รันที่ server เท่านั้น (app/api/store/[name])
 * ลงทะเบียนครั้งเดียว: หยิบการ์ด Lucky Number → สแกน QR → หาชื่อ → ใส่เลข (กรรมการใส่รหัสจาก host) → ยืนยัน
 * host ใน demo ยืนยันตัวด้วย PIN ของงาน · Phase 4 เพิ่ม Sign in with Slack (ผูก Slack ID กับรายชื่อ)
 */
import { fail, ok, type Out } from '@/lib/shared/result';
import { cleanName, displayName, isLucky, isStale, LUCKY_MAX, LUCKY_MIN, luckyTaken, nameTaken, parseRoster, personTaken } from './logic';
import { SAMPLE_ROSTER } from './sample-roster';
import type { Attendee, EventState } from './types';

export type HostAuth = { eventId: string; pin: string } | null;
export type EventCtx = { now: number; host?: HostAuth };
type Action = (s: EventState, args: unknown[], ctx: EventCtx) => Out | Promise<Out>;

const rnd = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
export const uid = (p = 'a_') => p + rnd(36 ** 6).toString(36).padStart(6, '0');
const code = (digits: number) => String(10 ** (digits - 1) + rnd(9 * 10 ** (digits - 1)));
const sampleRoster = () => SAMPLE_ROSTER.map(([full, nick, team, com], i) => ({ id: `p_${String(i + 1).padStart(3, '0')}`, full, nick, team, committee: !!com }));

export const eventSeed = (): EventState => ({
  v: 1, id: `EVT-${code(4)}`, hostPin: code(4), committeeCode: code(6), roster: sampleRoster(), attendees: [], createdAt: Date.now(),
});

/** host = รู้ PIN ของงานนี้ (ใช้ร่วมกันทุกเกม) */
export const isHostOf = (s: Pick<EventState, 'id' | 'hostPin'>, host: HostAuth | undefined) => !!host && host.eventId === s.id && host.pin === s.hostPin;
const hostData = (s: EventState) => ({ eventId: s.id, pin: s.hostPin, code: s.committeeCode });
const hostOnly = (fn: (s: EventState, args: unknown[], ctx: EventCtx) => Out | Promise<Out>): Action => (s, args, ctx) =>
  isHostOf(s, ctx.host) ? (s.touchedAt = ctx.now, fn(s, args, ctx)) : fail('เฉพาะ host ของงานนี้ — ใส่ PIN ของงานก่อน');
const str = (x: unknown) => (typeof x === 'string' ? x : '');

const luckyError = (s: EventState, n: unknown) =>
  !isLucky(n) ? `Lucky Number ต้องเป็นเลข ${LUCKY_MIN}–${LUCKY_MAX}`
    : luckyTaken(s, n) ? `เลข ${n} มีคนใช้แล้ว — เช็กเลขบนการ์ดอีกครั้ง ถ้าถูกแล้วแจ้ง host` : null;

/** สร้างคนลงทะเบียนจาก (personId ในรายชื่อ) หรือ (ชื่อที่พิมพ์เอง: ไม่มีรายชื่อ / host ลงแทน) */
function makeAttendee(s: EventState, personId: unknown, typed: unknown, lucky: unknown, by: Attendee['by'], now: number, committeeCode?: unknown): Attendee | string {
  const le = luckyError(s, lucky);
  if (le) return le;
  const pid = str(personId);
  if (pid) {
    const p = s.roster.find((x) => x.id === pid);
    if (!p) return 'ไม่พบชื่อนี้ในรายชื่อ ลองค้นหาใหม่';
    if (personTaken(s, p.id)) return `${displayName(p)} ลงทะเบียนไปแล้ว — ถ้าไม่ใช่คุณ แจ้ง host`;
    // กรรมการ (+10) ต้องมีรหัสจาก host กันคนอื่นสวมชื่อ · host ลงแทนได้โดยไม่ต้องใช้รหัส
    if (p.committee && by === 'self' && str(committeeCode).trim() !== s.committeeCode) return 'รหัสกรรมการไม่ถูกต้อง — ขอรหัสจาก host';
    return { id: uid(), personId: p.id, nick: p.nick, full: p.full, team: p.team, committee: p.committee, lucky: lucky as number, by, at: now };
  }
  if (by === 'self' && s.roster.length) return 'เลือกชื่อจากรายการค้นหา — ไม่เจอชื่อแจ้ง host ที่โต๊ะลงทะเบียน';
  const nick = cleanName(str(typed));
  if (!nick) return 'ใส่ชื่อก่อน';
  if (nameTaken(s, nick)) return `มี "${nick}" ลงทะเบียนแล้ว — ใส่ทีมต่อท้าย เช่น ${nick} (Sales)`;
  return { id: uid(), personId: null, nick, full: '', team: '', committee: false, lucky: lucky as number, by, at: now };
}

export const eventActions: Record<string, Action> = {
  /** เริ่มงานใหม่: รหัสงาน/PIN/รหัสกรรมการใหม่ ล้างการลงทะเบียน (รายชื่อพนักงานยังอยู่) */
  startEvent(s, _a, ctx) {
    if (s.attendees.length && !isHostOf(s, ctx.host) && !isStale(s, ctx.now))
      return fail('งานนี้ยังใช้อยู่ (มีคนลงทะเบียนแล้ว) — ใช้ PIN ของงานเข้าเป็น host ก่อน หรือรอให้งานเงียบเกิน 6 ชม.');
    let id = `EVT-${code(4)}`;
    while (id === s.id) id = `EVT-${code(4)}`;
    Object.assign(s, { id, hostPin: code(4), committeeCode: code(6), attendees: [], createdAt: ctx.now, touchedAt: ctx.now });
    return ok('เริ่มงานใหม่แล้ว', hostData(s));
  },
  claimHost(s, [p], ctx) {
    if (str(p).trim() !== s.hostPin) return fail('PIN ไม่ถูกต้อง — ดู PIN บนแถบบนสุดของหน้า host เครื่องอื่น');
    s.touchedAt = ctx.now;
    return ok('เข้าเป็น host แล้ว', hostData(s));
  },
  newCommitteeCode: hostOnly((s) => { s.committeeCode = code(6); return ok('ออกรหัสกรรมการใหม่แล้ว', hostData(s)); }),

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
  checkIn(s, [personId, typed, lucky, committeeCode], ctx) {
    const a = makeAttendee(s, personId, typed, lucky, 'self', ctx.now, committeeCode);
    if (typeof a === 'string') return fail(a);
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
export const eventView = (s: EventState): EventState => ({ ...s, hostPin: '', committeeCode: '' });
