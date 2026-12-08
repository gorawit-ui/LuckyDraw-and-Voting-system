/**
 * กติกา Fashion Vote — รันที่ server เท่านั้น (app/api/store/[name])
 * ผู้มีสิทธิ์โหวต = คนที่ลงทะเบียนเข้างาน (lib/event) · กรรมการ +10 · host = PIN ของงาน
 * demo: เครื่องส่งรหัสคนที่ลงทะเบียนมากับคำขอ (Phase 4: ตัวตนจาก Slack login)
 * กรรมการโหวตผู้ประกวดแผนกเดียวกับตัวเองไม่ได้ (แผนก = แผนกของสมาชิกทุกคนในรายชื่อพนักงาน) · พนักงานโหวตใครก็ได้ (log ไว้ใน CSV)
 * คะแนนเท่ากัน → host เปิดโหวตรอบตัดสินเฉพาะคนที่เท่ากัน (ทุกคนคนละ 1 คะแนน) — ฟีดแบ็ก 2026-12-08
 */
import { fail, ok, type Out } from '@/lib/shared/result';
import { userIdOf } from '@/lib/event/logic';
import type { Deps } from '@/lib/shared/registry';
import { approved, castVote, currentRunoff, deptsOf, isOpen, tieGroups, VOTE_ERROR_TH } from './logic';
import { seedState, uid } from './seed';
import type { Contestant, VoteEvent, VoteState } from './types';

export type VoteCtx = { now: number; me?: string | null; isHost: boolean };
type Action = (s: VoteState, args: unknown[], ctx: VoteCtx) => Out;

export const voteSeed = seedState;

/** ผู้ใช้ = คนที่ลงทะเบียนเข้างาน · people = รายชื่อพนักงาน + คนที่ host ลงแทน (คำนวณสดทุกครั้ง) */
export function voteHydrate(s: VoteState, deps: Deps) {
  const ev = deps.event;
  // host จบงาน/เริ่มงานใหม่ (รหัสงานเปลี่ยน) → ล้างผู้ประกวดและคะแนนของงานเก่า (ชื่องาน/เวลาโหวตยังอยู่)
  if (ev && s.partyId !== ev.id) {
    if (s.partyId) for (const e of s.events) Object.assign(e, { contestants: [], votes: [], runoffs: [], regClosed: false, status: 'registration', endsAt: null, revealStep: 0 });
    s.partyId = ev.id;
  }
  s.users = (ev?.attendees ?? []).map((a) => ({
    id: userIdOf(a), name: a.nick || a.full, dept: a.team, isManager: a.committee, isHost: false,
  }));
  s.people = [...(ev?.roster ?? []),
    ...(ev?.attendees ?? []).filter((a) => !a.personId).map((a) => ({ id: a.id, full: a.full, nick: a.nick, team: a.team, committee: a.committee }))];
}
export const votePersist = (s: VoteState): VoteState => ({ ...s, users: [], people: [] });

/** สมาชิกที่ส่งมา → เฉพาะรหัสที่มีในรายชื่อ ไม่ซ้ำ (สูงสุด 30 คน) */
const membersOf = (s: VoteState, x: unknown, first?: string | null) => {
  const ids = [first, ...(Array.isArray(x) ? x : [])].filter((id): id is string => typeof id === 'string' && s.people.some((p) => p.id === id));
  return [...new Set(ids)].slice(0, 30);
};
const teamOf = (s: VoteState, members: string[], typed: unknown) =>
  members.length ? deptsOf(s, { members, team: '' } as Contestant).join(' + ') : str(typed).trim().slice(0, 60);

const active = (s: VoteState) => s.events.find((e) => e.id === s.activeEventId) ?? s.events[0];
const str = (x: unknown, max = 200) => (typeof x === 'string' ? x : '').slice(0, max);
const photoOf = (x: unknown) => (typeof x === 'string' && x.startsWith('data:image/') && x.length < 400_000 ? x : null);
const hostOnly = (fn: (s: VoteState, e: VoteEvent, args: unknown[], ctx: VoteCtx) => Out): Action => (s, args, ctx) =>
  ctx.isHost ? fn(s, active(s), args, ctx) : fail('เฉพาะ host ของงานนี้ — ใส่ PIN ของงานก่อน');
const closeRound = (e: VoteEvent) => { e.status = 'closed'; e.endsAt = null; e.revealStep = 0; };

export const voteActions: Record<string, Action> = {
  // ----- ผู้ใช้ทั่วไป -----
  register(s, [input], ctx) {
    const e = active(s);
    const i = (input ?? {}) as Record<string, unknown>;
    const me = ctx.me;
    if (!me || !s.users.some((u) => u.id === me)) return fail('ลงทะเบียนเข้างานก่อนนะ');
    if (e.status !== 'registration' || e.regClosed) return fail('ปิดรับสมัครแล้ว');
    if (e.contestants.some((c) => c.slackId === me)) return fail('คุณสมัครไว้แล้ว');
    const name = str(i.name).trim().slice(0, 60), title = str(i.title).trim().slice(0, 80);
    if (!name || !title) return fail('กรอกชื่อและชื่อชุดก่อนนะ');
    const kind = i.kind === 'team' ? 'team' : 'solo';
    const members = kind === 'team' ? membersOf(s, i.members, me) : membersOf(s, [], me);
    if (kind === 'team' && members.length < 2) return fail('เพิ่มเพื่อนในทีมอย่างน้อย 1 คน');
    e.contestants.push({
      id: uid('c_'), name, team: teamOf(s, members, i.team), title, kind, members,
      photo: photoOf(i.photo), emoji: '✨', hue: Math.floor(Math.random() * 360), status: 'pending', slackId: me, createdAt: ctx.now,
    });
    return ok('ส่งใบสมัครแล้ว รอ host อนุมัติ');
  },
  withdraw(s, _a, ctx) {
    const e = active(s);
    const c = e.contestants.find((x) => x.slackId === ctx.me && x.status === 'pending');
    if (!c) return fail('ไม่มีใบสมัครที่รออนุมัติ');
    e.contestants = e.contestants.filter((x) => x !== c);
    return ok('ถอนใบสมัครแล้ว');
  },
  vote(s, [cid], ctx) {
    const e = active(s);
    if (!ctx.me) return fail('ลงทะเบียนเข้างานก่อนนะ');
    const r = castVote(s, e, ctx.me, str(cid), ctx.now);
    if (!r.ok) return fail(VOTE_ERROR_TH[r.error]);
    (currentRunoff(e)?.votes ?? e.votes).push(r.vote);
    return ok('รับคะแนนแล้ว ขอบคุณที่ร่วมโหวต!');
  },
  /** เรียกได้ทุกเครื่องที่เปิดหน้า host/จอเวทีอยู่ — ปิดเองเมื่อหมดเวลา (idempotent) */
  autoCloseIfExpired(s, _a, ctx) {
    const e = active(s);
    if ((e.status !== 'voting' && e.status !== 'runoff') || isOpen(e, ctx.now)) return fail('noop');
    closeRound(e); return ok('หมดเวลา ปิดโหวตอัตโนมัติ');
  },

  // ----- Host: สถานะงาน -----
  setDuration: hostOnly((_s, e, [min]) => {
    const m = Number(min);
    if (!Number.isFinite(m) || m < 1 || m > 120) return fail('ตั้งเวลาได้ 1–120 นาที');
    e.durationMin = Math.round(m); return ok();
  }),
  openVoting: hostOnly((_s, e, [min], ctx) => {
    if (e.status !== 'registration') return fail('เปิดโหวตได้จากสถานะ "เปิดรับสมัคร" เท่านั้น');
    if (!approved(e).length) return fail('ต้องมีผู้ประกวดที่อนุมัติแล้วอย่างน้อย 1 คน');
    const m = Number(min);
    if (Number.isFinite(m) && m >= 1 && m <= 120) e.durationMin = Math.round(m);
    e.status = 'voting'; e.regClosed = true; e.endsAt = ctx.now + e.durationMin * 60_000; return ok('เปิดโหวตแล้ว');
  }),
  /** ปิด/เปิดรับสมัคร — ปิดแล้วจอทีวีเลิกโชว์ประกาศรับสมัคร มือถือเลิกโชว์ฟอร์ม */
  setRegistration: hostOnly((_s, e, [open]) => {
    if (e.status !== 'registration') return fail('เปิดโหวตแล้ว ปิดรับสมัครอัตโนมัติ');
    e.regClosed = !open; return ok(open ? 'เปิดรับสมัครแล้ว' : 'ปิดรับสมัครแล้ว — จอทีวีโชว์ผู้ประกวดแทน');
  }),
  addMinute: hostOnly((_s, e) => {
    if ((e.status !== 'voting' && e.status !== 'runoff') || !e.endsAt) return fail('ยังไม่ได้เปิดโหวต');
    e.endsAt += 60_000; return ok('เพิ่ม 1 นาที');
  }),
  closeVoting: hostOnly((_s, e) => {
    if (e.status !== 'voting' && e.status !== 'runoff') return fail('ไม่ได้อยู่ในช่วงโหวต');
    const runoff = e.status === 'runoff';
    closeRound(e); return ok(runoff ? 'ปิดโหวตรอบตัดสินแล้ว' : 'ปิดโหวตแล้ว');
  }),
  /** คะแนนเท่ากัน → โหวตรอบตัดสินเฉพาะกลุ่มนี้ [ids, นาที] */
  startRunoff: hostOnly((_s, e, [ids, min], ctx) => {
    if (e.status !== 'closed' || e.revealStep > 0) return fail('เปิดรอบตัดสินได้หลังปิดโหวต และก่อนเริ่มประกาศผล');
    const want = Array.isArray(ids) ? ids.map(String) : [];
    const group = tieGroups(e).find((g) => g.length === want.length && g.every((r) => want.includes(r.c.id)));
    if (!group) return fail('กลุ่มนี้ไม่ได้คะแนนเท่ากันแล้ว — โหลดหน้าใหม่');
    const m = Number(min);
    const minutes = Number.isFinite(m) && m >= 1 && m <= 30 ? Math.round(m) : 2;
    e.runoffs = [...(e.runoffs ?? []), { id: uid('r_'), ids: group.map((r) => r.c.id), votes: [], at: ctx.now }];
    e.status = 'runoff'; e.endsAt = ctx.now + minutes * 60_000;
    return ok(`เปิดโหวตรอบตัดสิน ${group.length} คน (${minutes} นาที) — ทุกคนคนละ 1 คะแนน`);
  }),
  reopen: hostOnly((_s, e, _a, ctx) => {
    if (e.status !== 'closed') return fail('เปิดต่อได้หลังปิดโหวตเท่านั้น');
    if (e.runoffs?.length) return fail('มีโหวตรอบตัดสินแล้ว เปิดรอบหลักต่อไม่ได้');
    e.status = 'voting'; e.endsAt = ctx.now + 120_000; e.revealStep = 0; return ok('เปิดโหวตต่ออีก 2 นาที');
  }),
  revealNext: hostOnly((_s, e) => {
    if (e.status !== 'closed' && e.status !== 'revealed') return fail('ต้องปิดโหวตก่อน');
    const n = approved(e).length;
    if (e.revealStep >= n) return fail('เปิดครบแล้ว');
    e.revealStep += 1; if (e.revealStep >= n) e.status = 'revealed'; return ok();
  }),
  revealPrev: hostOnly((_s, e) => {
    if (e.revealStep <= 0) return fail('ยังไม่ได้เปิดอันดับไหน');
    e.revealStep -= 1; e.status = 'closed'; return ok();
  }),
  resetReveal: hostOnly((_s, e) => {
    if (e.status !== 'closed' && e.status !== 'revealed') return fail('ยังไม่ได้ปิดโหวต');
    e.status = 'closed'; e.revealStep = 0; return ok('รีเซ็ตการประกาศผลแล้ว');
  }),
  resetRound: hostOnly((_s, e) => {
    e.votes = []; e.runoffs = []; e.regClosed = false; e.status = 'registration'; e.endsAt = null; e.revealStep = 0; return ok('ล้างคะแนนรอบนี้แล้ว (เก็บผู้ประกวดไว้)');
  }),
  resetAll: hostOnly((_s, e) => {
    e.votes = []; e.runoffs = []; e.regClosed = false; e.contestants = []; e.status = 'registration'; e.endsAt = null; e.revealStep = 0; return ok('ล้างทั้งหมดแล้ว');
  }),
  /** demo only: สุ่มโหวตแทนคนที่ยังไม่โหวต */
  simulate: hostOnly((s, e, _a, ctx) => {
    if (!isOpen(e, ctx.now)) return fail('ต้องเปิดโหวตก่อน');
    const r0 = currentRunoff(e);
    const cs = r0 ? approved(e).filter((c) => r0.ids.includes(c.id)) : approved(e);
    const bias = cs.map(() => 0.5 + Math.random() * 2);
    let n = 0;
    for (const u of s.users) {
      if (u.id === ctx.me || Math.random() < 0.15) continue;
      let x = Math.random() * bias.reduce((a, b) => a + b, 0), pick = cs[cs.length - 1];
      for (let i = 0; i < cs.length; i++) { x -= bias[i]; if (x <= 0) { pick = cs[i]; break; } }
      let r = castVote(s, e, u.id, pick.id, ctx.now);
      if (!r.ok && r.error === 'own-team') r = castVote(s, e, u.id, cs.find((c) => castVote(s, e, u.id, c.id, ctx.now).ok)?.id ?? '', ctx.now);
      if (r.ok) { (r0?.votes ?? e.votes).push(r.vote); n++; }
    }
    return ok(`จำลองโหวต ${n} คน`);
  }),

  // ----- Host: ผู้ประกวด -----
  approve: hostOnly((_s, e, [id]) => {
    const c = e.contestants.find((x) => x.id === id);
    if (!c) return fail('ไม่พบใบสมัคร');
    if (e.status !== 'registration') return fail('รายชื่อล็อกแล้วหลังเปิดโหวต');
    c.status = 'approved'; return ok(`อนุมัติ ${c.name} แล้ว`);
  }),
  removeContestant: hostOnly((_s, e, [id]) => {
    if (e.status !== 'registration') return fail('รายชื่อล็อกแล้วหลังเปิดโหวต');
    e.contestants = e.contestants.filter((x) => x.id !== id); return ok('ลบแล้ว');
  }),
  addContestant: hostOnly((s, e, [input], ctx) => {
    const i = (input ?? {}) as Record<string, unknown>;
    if (e.status !== 'registration') return fail('รายชื่อล็อกแล้วหลังเปิดโหวต');
    const name = str(i.name).trim().slice(0, 60), title = str(i.title).trim().slice(0, 80);
    if (!name || !title) return fail('กรอกชื่อและชื่อชุดก่อน');
    const kind = i.kind === 'team' ? 'team' : 'solo';
    const members = membersOf(s, i.members);
    const slackId = kind === 'solo' ? members[0] ?? (str(i.slackId, 40) || null) : null;
    if (slackId && e.contestants.some((c) => c.slackId === slackId)) return fail('คนนี้มีชื่อในรายการแล้ว');
    const c: Contestant = { id: uid('c_'), name, team: teamOf(s, members, i.team), title, photo: photoOf(i.photo), slackId, kind, members,
      emoji: '⭐', hue: Math.floor(Math.random() * 360), status: 'approved', createdAt: ctx.now };
    e.contestants.push(c);
    return ok('เพิ่มผู้ประกวดแล้ว');
  }),

  // ----- ผู้ใช้และสิทธิ์: มาจากการลงทะเบียน (แก้กรรมการที่รายชื่อพนักงานในหน้าลงทะเบียน) -----

  // ----- Host: งานทั้งหมด -----
  createEvent: hostOnly((s, _e, [name], ctx) => {
    const n = str(name).trim().slice(0, 80);
    if (!n) return fail('ตั้งชื่องานก่อน');
    const e: VoteEvent = { id: uid('ev_'), name: n, status: 'registration', durationMin: 5, endsAt: null, revealStep: 0, createdAt: ctx.now, contestants: [], votes: [] };
    s.events.unshift(e); s.activeEventId = e.id; return ok('สร้างงานใหม่และตั้งเป็นงานปัจจุบันแล้ว');
  }),
  setActive: hostOnly((s, _e, [id]) => {
    if (!s.events.some((e) => e.id === id)) return fail('ไม่พบงาน');
    s.activeEventId = id as string; return ok('สลับงานแล้ว');
  }),
  deleteEvent: hostOnly((s, _e, [id]) => {
    if (s.activeEventId === id) return fail('ลบงานที่ใช้อยู่ไม่ได้ — สลับไปงานอื่นก่อน');
    s.events = s.events.filter((e) => e.id !== id); return ok('ลบงานแล้ว');
  }),
};
