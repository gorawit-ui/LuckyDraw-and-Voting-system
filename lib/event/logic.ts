/** กฎของการลงทะเบียนเข้างาน — ฟังก์ชันล้วน ใช้ทั้ง server และหน้าเว็บ */
import type { Attendee, EventState, Person } from './types';

/** การ์ด Lucky Number ที่แจกหน้าห้อง: เลข 1–100 */
export const LUCKY_MIN = 1;
export const LUCKY_MAX = 100;

/** เทียบชื่อแบบไม่สนตัวพิมพ์/ช่องว่างซ้ำ */
export const nameKey = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('th');
export const cleanName = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').slice(0, 60);

/** ชื่อที่โชว์: ชื่อเล่น (ทีม) — ถ้าไม่มีชื่อเล่นใช้ชื่อ-สกุล */
export const displayName = (p: { nick: string; full: string; team: string }) => {
  const n = p.nick || p.full;
  return p.team ? `${n} (${p.team})` : n;
};
/** ตัวตนที่ใช้ข้ามเกม (โหวต ฯลฯ): ผูกกับรายชื่อพนักงานถ้ามี — Phase 4 จะผูก Slack user ID ที่ระดับเดียวกัน */
export const userIdOf = (a: Pick<Attendee, 'id' | 'personId'>) => a.personId ?? a.id;

/** งานที่เงียบเกินนี้ (ไม่มีลงทะเบียน/host ใช้งาน) ถือว่าจบแล้ว — ใครก็เริ่มงานใหม่ได้ ไม่ต้องใช้ PIN */
export const STALE_MS = 6 * 60 * 60 * 1000;
export const lastActivity = (s: Pick<EventState, 'createdAt' | 'touchedAt' | 'attendees'>) =>
  Math.max(s.createdAt || 0, s.touchedAt || 0, ...s.attendees.map((a) => a.at || 0));
export const isStale = (s: Pick<EventState, 'createdAt' | 'touchedAt' | 'attendees'>, now: number) => now - lastActivity(s) > STALE_MS;

export const isLucky = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= LUCKY_MIN && (n as number) <= LUCKY_MAX;
export const luckyTaken = (s: Pick<EventState, 'attendees'>, n: number) => s.attendees.some((m) => m.lucky === n);
export const personTaken = (s: Pick<EventState, 'attendees'>, personId: string) => s.attendees.some((m) => m.personId === personId);
export const nameTaken = (s: Pick<EventState, 'attendees'>, nick: string) =>
  s.attendees.some((m) => nameKey(displayName(m)) === nameKey(nick));

/** ค้นหาจากชื่อ-สกุล ชื่อเล่น หรือทีม */
export function searchRoster(roster: Person[], q: string, exclude: Set<string>, limit = 8) {
  const k = nameKey(q);
  if (!k) return [];
  return roster.filter((p) => !exclude.has(p.id) && [p.full, p.nick, p.team, `${p.nick} ${p.team}`].some((x) => nameKey(x).includes(k))).slice(0, limit);
}

const YES = /^(y|yes|1|true|x|✓|✔|กรรมการ|ใช่)$/i;
/** แปลงรายชื่อที่วางจาก Excel/Google Sheet: ชื่อ-สกุล | ชื่อเล่น | แผนก | กรรมการ (คั่นด้วย Tab หรือ ,) */
export function parseRoster(text: string): Omit<Person, 'id'>[] {
  const out: Omit<Person, 'id'>[] = [];
  const seen = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const cols = line.split(/\t|,|\|/).map((c) => cleanName(c));
    if (!cols.some(Boolean)) continue;
    const [full = '', nick = '', team = '', com = '', mail = ''] = cols;
    if (/^(ชื่อ|name|full)/i.test(full) && /(เล่น|nick)/i.test(nick)) continue; // แถวหัวตาราง
    const key = nameKey(`${full}|${nick}|${team}`);
    if (seen.has(key)) continue;
    seen.add(key);
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) ? mail.toLowerCase() : undefined;
    out.push(email ? { full, nick, team, committee: YES.test(com), email } : { full, nick, team, committee: YES.test(com) });
  }
  return out.slice(0, 1000);
}
