/**
 * กฎของระบบโหวต — ฟังก์ชันล้วน (pure) ใช้ทั้ง mock และ API บน server ในอนาคต
 * กฎ (SPEC §1, §3 "กฎความปลอดภัย"):
 *  1) เปิดโหวตอยู่และยังไม่หมดเวลา  2) ยังไม่เคยโหวต  3) ไม่ใช่ผู้ประกวดที่อนุมัติแล้ว
 *  4) น้ำหนัก 10 (กรรมการ) / 1 คิดจากข้อมูลบน server ไม่เชื่อค่าจากหน้าเว็บ
 *  5) กรรมการโหวตผู้ประกวดที่มีสมาชิกแผนกเดียวกับตัวเองไม่ได้ (ทีมข้ามแผนก = ทุกแผนกของสมาชิก) · พนักงานโหวตใครก็ได้
 *  6) คะแนนเท่ากัน → host เปิดโหวตรอบตัดสินเฉพาะคนที่เท่ากัน ทุกคนคนละ 1 คะแนน (รวมกรรมการ)
 */
import type { Contestant, Runoff, User, Vote, VoteEvent, VoteState } from './types';

/** รางวัล Fashion Walk มี 6 อันดับ — ประกาศ/ตัดสินคะแนนเท่ากันแค่ 6 อันดับแรก */
export const PRIZES = 6;
/** กดปิดโหวตแล้วนับถอยหลังกี่ ms ก่อนปิดจริง (โชว์บนทีวี/มือถือ/หลังบ้าน) */
export const CLOSE_MS = 30_000;
/** จำนวนอันดับที่จะประกาศ */
export const prizeCount = (e: VoteEvent) => Math.min(PRIZES, approved(e).length);

export const weightOf = (u: Pick<User, 'isManager'>): 10 | 1 => (u.isManager ? 10 : 1);

export const approved = (e: VoteEvent) => e.contestants.filter((c) => c.status === 'approved');
export const pending = (e: VoteEvent) => e.contestants.filter((c) => c.status === 'pending');

export const isContestant = (e: VoteEvent, userId: string) =>
  e.contestants.some((c) => c.status === 'approved' && c.slackId === userId);

/** โหวตรอบตัดสินที่กำลังเปิด (ถ้ามี) */
export const currentRunoff = (e: VoteEvent): Runoff | null => (e.status === 'runoff' ? e.runoffs?.[e.runoffs.length - 1] ?? null : null);
/** โหวตของฉันในรอบที่กำลังเปิด (รอบหลัก หรือรอบตัดสิน) */
export const myVote = (e: VoteEvent, userId: string) =>
  (currentRunoff(e)?.votes ?? e.votes).find((v) => v.voterId === userId) ?? null;
/** ผู้ประกวดที่โหวตได้ในรอบนี้ (รอบตัดสิน = เฉพาะคนที่คะแนนเท่ากัน) */
export const ballot = (e: VoteEvent) => {
  const r = currentRunoff(e);
  return r ? approved(e).filter((c) => r.ids.includes(c.id)) : approved(e);
};

export const myApplication = (e: VoteEvent, userId: string) => e.contestants.find((c) => c.slackId === userId) ?? null;

/** ผู้มีสิทธิ์โหวต = ทุกคน ยกเว้นผู้ประกวดที่อนุมัติแล้ว */
export const eligibleVoters = (s: VoteState, e: VoteEvent) => s.users.filter((u) => !isContestant(e, u.id));

export const isOpen = (e: VoteEvent, now: number) => (e.status === 'voting' || e.status === 'runoff') && (e.endsAt == null || now < e.endsAt);

/** แผนกเดียวกันไหม (ไม่สนตัวพิมพ์/ช่องว่าง) */
export const sameDept = (a: string, b: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
/** แผนกของผู้ประกวด = แผนกของสมาชิกทุกคนจากรายชื่อพนักงาน (ไม่มีสมาชิก = ช่องแผนกที่กรอก) */
export function deptsOf(s: Pick<VoteState, 'people'>, c: Contestant): string[] {
  const fromPeople = (c.members ?? []).map((id) => s.people.find((p) => p.id === id)?.team ?? '').filter(Boolean);
  const list = fromPeople.length ? fromPeople : c.team.split('+').map((x) => x.trim()).filter(Boolean);
  return list.filter((d, i) => list.findIndex((x) => sameDept(x, d)) === i);
}
/** สมาชิกพร้อมแผนก: "เบนซ์ (SCM), มิ้นท์ (Growth)" */
export const memberList = (s: Pick<VoteState, 'people'>, c: Contestant) =>
  (c.members ?? []).map((id) => s.people.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p);
export const membersLabel = (s: Pick<VoteState, 'people'>, c: Contestant) =>
  memberList(s, c).map((p) => (p.team ? `${p.nick || p.full} (${p.team})` : p.nick || p.full)).join(', ');
export const teamLabel = (s: Pick<VoteState, 'people'>, c: Contestant) => deptsOf(s, c).join(' + ') || c.team;
/** กรรมการโหวตทีมตัวเองไม่ได้ */
export const ownTeamBlocked = (s: Pick<VoteState, 'people'>, u: Pick<User, 'isManager' | 'dept'>, c: Contestant) =>
  u.isManager && deptsOf(s, c).some((d) => sameDept(d, u.dept));

export type VoteError = 'not-open' | 'already-voted' | 'is-contestant' | 'no-contestant' | 'no-user' | 'own-team';
export const VOTE_ERROR_TH: Record<VoteError, string> = {
  'not-open': 'ตอนนี้ยังไม่เปิดโหวต หรือหมดเวลาแล้ว',
  'already-voted': 'คุณลงคะแนนไปแล้ว',
  'is-contestant': 'ผู้ประกวดลงคะแนนไม่ได้',
  'no-contestant': 'ไม่พบผู้ประกวดคนนี้',
  'no-user': 'ไม่พบบัญชีผู้ใช้',
  'own-team': 'กรรมการโหวตผู้ประกวดแผนกเดียวกับตัวเองไม่ได้ — เลือกคนอื่นนะ',
};

/** ตรวจและสร้างโหวต (เทียบเท่า transaction บน server) */
export function castVote(s: VoteState, e: VoteEvent, voterId: string, contestantId: string, now: number):
  { ok: true; vote: Vote } | { ok: false; error: VoteError } {
  const u = s.users.find((x) => x.id === voterId);
  if (!u) return { ok: false, error: 'no-user' };
  if (!isOpen(e, now)) return { ok: false, error: 'not-open' };
  if (myVote(e, voterId)) return { ok: false, error: 'already-voted' };
  if (isContestant(e, voterId)) return { ok: false, error: 'is-contestant' };
  const c = ballot(e).find((x) => x.id === contestantId);
  if (!c) return { ok: false, error: 'no-contestant' };
  if (ownTeamBlocked(s, u, c)) return { ok: false, error: 'own-team' };
  return { ok: true, vote: { voterId, contestantId, weight: currentRunoff(e) ? 1 : weightOf(u), at: now } };
}

export type Row = { c: Contestant; points: number; votes: number; rank: number };

/** ตัดสินคะแนนเท่ากันด้วยรอบตัดสินล่าสุดที่มีทั้งคู่ (คะแนนรอบตัดสินมากกว่า = อันดับดีกว่า) */
function runoffCmp(e: VoteEvent, a: string, b: string) {
  const rs = e.runoffs ?? [];
  for (let i = rs.length - 1; i >= 0; i--) {
    const r = rs[i];
    if (!r.ids.includes(a) || !r.ids.includes(b) || (e.status === 'runoff' && i === rs.length - 1)) continue;
    const n = (id: string) => r.votes.filter((v) => v.contestantId === id).length;
    return n(b) - n(a);
  }
  return 0;
}
const coreCmp = (e: VoteEvent, a: Row, b: Row) => b.points - a.points || runoffCmp(e, a.c.id, b.c.id);

/** อันดับ: คะแนน → รอบตัดสิน → จำนวนโหวต → ชื่อ */
export function tally(e: VoteEvent): Row[] {
  const rows = approved(e).map((c) => {
    const vs = e.votes.filter((v) => v.contestantId === c.id);
    return { c, points: vs.reduce((a, v) => a + v.weight, 0), votes: vs.length, rank: 0 };
  });
  rows.sort((a, b) => coreCmp(e, a, b) || b.votes - a.votes || a.c.name.localeCompare(b.c.name, 'th'));
  rows.forEach((r, i) => (r.rank = i + 1));
  return rows;
}

/** กลุ่มที่คะแนนเท่ากันและยังไม่ได้ตัดสิน (เรียงจากอันดับดีสุด) — เฉพาะที่กระทบ 6 อันดับที่มีรางวัล */
export function tieGroups(e: VoteEvent): Row[][] {
  const rows = tally(e), out: Row[][] = [];
  for (let i = 0; i < rows.length && i < PRIZES;) {
    let j = i + 1;
    while (j < rows.length && coreCmp(e, rows[i], rows[j]) === 0) j++;
    if (j - i > 1 && rows[i].points > 0) out.push(rows.slice(i, j));
    i = j;
  }
  return out;
}

/** ผลรอบตัดสินที่กำลังเปิด: คะแนน (คนละ 1) ของแต่ละคน */
export const runoffCounts = (r: Runoff) => Object.fromEntries(r.ids.map((id) => [id, r.votes.filter((v) => v.contestantId === id).length]));

export function stats(s: VoteState, e: VoteEvent) {
  const managerIds = new Set(s.users.filter((u) => u.isManager).map((u) => u.id));
  const r = currentRunoff(e);
  return {
    contestants: approved(e).length,
    voted: (r?.votes ?? e.votes).length,
    eligible: eligibleVoters(s, e).length,
    managersVoted: e.votes.filter((v) => managerIds.has(v.voterId)).length,
    managers: managerIds.size,
    points: e.votes.reduce((a, v) => a + v.weight, 0),
  };
}


const csvCell = (v: unknown) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
export function buildCsv(s: VoteState, e: VoteEvent) {
  const user = (id: string) => s.users.find((u) => u.id === id);
  const cont = (id: string) => e.contestants.find((c) => c.id === id);
  // "แผนกเดียวกัน" = log ของพนักงานที่โหวตแผนกตัวเอง (พนักงานโหวตได้ · กรรมการถูกบล็อกที่ server)
  const row = (round: string) => (v: Vote) => {
    const u = user(v.voterId), c = cont(v.contestantId);
    const depts = c ? deptsOf(s, c) : [];
    return [round, new Date(v.at).toLocaleString('th-TH'), u?.name ?? v.voterId, u?.dept ?? '', u?.isManager ? 'ใช่' : '', c?.name ?? v.contestantId,
      depts.join(' + '), u && depts.some((d) => sameDept(d, u.dept)) ? 'ใช่' : '', v.weight];
  };
  const log = [['รอบ', 'เวลา', 'ผู้โหวต', 'แผนกผู้โหวต', 'กรรมการ', 'โหวตให้', 'แผนกผู้ประกวด', 'แผนกเดียวกัน', 'น้ำหนัก'],
    ...e.votes.slice().sort((a, b) => a.at - b.at).map(row('หลัก')),
    ...(e.runoffs ?? []).flatMap((r, i) => r.votes.slice().sort((a, b) => a.at - b.at).map(row(`ตัดสิน ${i + 1}`)))];
  const rank = [['อันดับ', 'ผู้ประกวด', 'ประเภท', 'แผนก', 'สมาชิก', 'คะแนน', 'จำนวนโหวต'],
    ...tally(e).map((r) => [r.rank, r.c.name, r.c.kind === 'team' ? 'ทีม' : 'เดี่ยว', teamLabel(s, r.c), membersLabel(s, r.c), r.points, r.votes])];
  return [`งาน: ${e.name}`, '', 'ตารางอันดับ', ...rank.map((r) => r.map(csvCell).join(',')), '', 'บันทึกการโหวต', ...log.map((r) => r.map(csvCell).join(','))].join('\n');
}

export const fmtCountdown = (ms: number) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
