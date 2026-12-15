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
import { approved, castVote, CLOSE_MS, currentRunoff, deptsOf, isOpen, prizeCount, tieGroups, VOTE_ERROR_TH } from './logic';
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
    id: userIdOf(a), name: a.nick || a.full, dept: a.team, isManager: a.committee, isHost: false, ...(a.photo ? { photo: a.photo } : {}),
  }));
  s.people = [...(ev?.roster ?? []).map(({ email: _e, ...p }) => p),
    ...(ev?.attendees ?? []).filter((a) => !a.personId).map((a) => ({ id: a.id, full: a.full, nick: a.nick, team: a.team, committee: a.committee }))];
  syncWalkers(s, ev?.attendees ?? []);
  const photo = new Map(s.users.filter((u) => u.photo).map((u) => [u.id, u.photo!]));
  for (const e of s.events) for (const c of e.contestants) {
    const ph = (c.members ?? []).map((m) => photo.get(m)).filter((x): x is string => !!x);
    if (ph.length) c.photos = ph; else delete c.photos;
  }
}

/** ติ๊ก "ลงประกวด Fashion Walk" ตอนลงทะเบียน = ผู้ประกวดเดี่ยวที่อนุมัติแล้ว (รหัสคงที่ cw_<คน> ทุกเครื่องได้ค่าเดียวกัน)
 *  ซิงก์เฉพาะช่วงรับสมัคร — เปิดโหวตแล้วรายชื่อล็อก */
function syncWalkers(s: VoteState, attendees: NonNullable<Deps['event']>['attendees']) {
  const e = active(s);
  if (!e || e.status !== 'registration') return;
  e.contestants = e.contestants.filter((c) => c.src !== 'walk');
  for (const a of attendees.filter((x) => x.walk)) {
    const id = userIdOf(a);
    if (e.contestants.some((c) => c.slackId === id)) continue;
    const members = [...new Set([id, ...(a.walkTeam ?? []).filter((m) => s.people.some((p) => p.id === m))])];
    const team = members.length > 1;
    e.contestants.push({ id: `cw_${id}`, name: team ? nameOf(s, members) : a.nick || a.full, team: team ? teamOf(s, members) : a.team, title: '', photo: null,
      emoji: team ? '👯' : '👑', hue: hueOf(id), status: 'approved', slackId: id, kind: team ? 'team' : 'solo', members, src: 'walk', createdAt: a.at });
  }
}
const hueOf = (id: string) => [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
export const votePersist = (s: VoteState): VoteState => ({ ...s, users: [], people: [],
  events: s.events.map((e) => ({ ...e, contestants: e.contestants.map(({ photos: _p, ...c }) => c) })) });

/** สมาชิกที่ส่งมา → เฉพาะรหัสที่มีในรายชื่อ ไม่ซ้ำ (สูงสุด 30 คน) */
const membersOf = (s: VoteState, x: unknown, first?: string | null) => {
  const ids = [first, ...(Array.isArray(x) ? x : [])].filter((id): id is string => typeof id === 'string' && s.people.some((p) => p.id === id));
  return [...new Set(ids)].slice(0, 30);
};
const teamOf = (s: VoteState, members: string[]) => deptsOf(s, { members, team: '' } as Contestant).join(' + ');
/** ชื่อที่ประกาศ = ชื่อเล่นจากรายชื่อ (ทีม = ชื่อเล่นสมาชิกต่อกัน) */
const nameOf = (s: VoteState, members: string[]) =>
  members.map((id) => s.people.find((p) => p.id === id)).map((p) => p?.nick || p?.full || '').filter(Boolean).join(' · ').slice(0, 80);

const active = (s: VoteState) => s.events.find((e) => e.id === s.activeEventId) ?? s.events[0];
const str = (x: unknown, max = 200) => (typeof x === 'string' ? x : '').slice(0, max);
const hostOnly = (fn: (s: VoteState, e: VoteEvent, args: unknown[], ctx: VoteCtx) => Out): Action => (s, args, ctx) =>
  ctx.isHost ? fn(s, active(s), args, ctx) : fail('เฉพาะ host ของงานนี้ — ใส่ PIN ของงานก่อน');
const closeRound = (e: VoteEvent) => { e.status = 'closed'; e.endsAt = null; e.revealStep = 0; };

export const voteActions: Record<string, Action> = {
  // ----- ผู้ใช้ทั่วไป -----
  /** สมัครเองจากมือถือ: เดี่ยว = ตัวเอง · ทีม = ตัวเอง + เพื่อนจากรายชื่อ — อนุมัติทันที (ชื่อ/แผนกดึงจากรายชื่อ) */
  register(s, [input], ctx) {
    const e = active(s);
    const i = (input ?? {}) as Record<string, unknown>;
    const me = ctx.me;
    if (!me || !s.users.some((u) => u.id === me)) return fail('ลงทะเบียนเข้างานก่อนนะ');
    if (e.status !== 'registration' || e.regClosed) return fail('ปิดรับสมัครแล้ว');
    if (e.contestants.some((c) => c.slackId === me || c.members?.includes(me))) return fail('คุณสมัครไว้แล้ว (หรืออยู่ในทีมประกวดแล้ว)');
    const kind = i.kind === 'team' ? 'team' : 'solo';
    const members = kind === 'team' ? membersOf(s, i.members, me) : membersOf(s, [], me);
    if (!members.length) return fail('ไม่พบชื่อคุณในรายชื่อ — แจ้ง host');
    const busy = members.find((m) => e.contestants.some((c) => c.members?.includes(m)));
    if (busy) return fail(`${nameOf(s, [busy])} ลงประกวดกับทีมอื่นไว้แล้ว — เลือกคนอื่น`);
    if (kind === 'team' && members.length < 2) return fail('เพิ่มเพื่อนในทีมอย่างน้อย 1 คน');
    e.contestants.push({
      id: uid('c_'), name: nameOf(s, members), team: teamOf(s, members), title: '', kind, members,
      photo: null, emoji: kind === 'team' ? '👯' : '👑', hue: Math.floor(Math.random() * 360), status: 'approved', slackId: me, createdAt: ctx.now,
    });
    return ok('👑 ลงประกวด Fashion Walk แล้ว!');
  },
  withdraw(s, _a, ctx) {
    const e = active(s);
    const c = e.contestants.find((x) => x.slackId === ctx.me);
    if (!c) return fail('คุณยังไม่ได้สมัคร');
    if (e.status !== 'registration') return fail('เปิดโหวตแล้ว ถอนไม่ได้');
    if (c.src === 'walk') return fail('สมัครไว้ตอนลงทะเบียน — แจ้ง host ให้ยกเลิก');
    e.contestants = e.contestants.filter((x) => x !== c);
    return ok('ถอนการสมัครแล้ว');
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
  /** เปิดโหวต (ไม่จับเวลา) — ปิดด้วยปุ่ม "ปิดโหวต" ที่นับถอยหลัง 30 วินาที */
  openVoting: hostOnly((_s, e) => {
    if (e.status !== 'registration') return fail('เปิดโหวตได้จากสถานะ "เปิดรับสมัคร" เท่านั้น');
    if (!approved(e).length) return fail('ต้องมีผู้ประกวดอย่างน้อย 1 คน');
    e.status = 'voting'; e.regClosed = true; e.endsAt = null; return ok('เปิดโหวตแล้ว');
  }),
  /** ปิด/เปิดรับสมัคร — ปิดแล้วจอทีวีเลิกโชว์ประกาศรับสมัคร มือถือเลิกโชว์ฟอร์ม */
  setRegistration: hostOnly((_s, e, [open]) => {
    if (e.status !== 'registration') return fail('เปิดโหวตแล้ว ปิดรับสมัครอัตโนมัติ');
    e.regClosed = !open; return ok(open ? 'เปิดรับสมัครแล้ว' : 'ปิดรับสมัครแล้ว — จอทีวีโชว์ผู้ประกวดแทน');
  }),
  /** ปิดโหวต: ครั้งแรก = นับถอยหลัง 30 วินาที (ทุกจอเห็น) · กดอีกครั้งระหว่างนับ = ปิดทันที */
  closeVoting: hostOnly((_s, e, [now0], ctx) => {
    if (e.status !== 'voting' && e.status !== 'runoff') return fail('ไม่ได้อยู่ในช่วงโหวต');
    const runoff = e.status === 'runoff';
    if (!e.endsAt && now0 !== 'now') { e.endsAt = ctx.now + CLOSE_MS; return ok(`นับถอยหลัง ${CLOSE_MS / 1000} วินาที แล้วปิดโหวต`); }
    closeRound(e); return ok(runoff ? 'ปิดโหวตรอบตัดสินแล้ว' : 'ปิดโหวตแล้ว');
  }),
  /** ยกเลิกนับถอยหลัง → โหวตต่อ */
  cancelClose: hostOnly((_s, e, _a, ctx) => {
    if ((e.status !== 'voting' && e.status !== 'runoff') || !e.endsAt || ctx.now >= e.endsAt) return fail('ไม่ได้นับถอยหลังอยู่');
    e.endsAt = null; return ok('ยกเลิกนับถอยหลัง เปิดโหวตต่อ');
  }),
  /** คะแนนเท่ากัน → โหวตรอบตัดสินเฉพาะกลุ่มนี้ [ids, นาที] */
  startRunoff: hostOnly((_s, e, [ids], ctx) => {
    if (e.status !== 'closed' || e.revealStep > 0) return fail('เปิดรอบตัดสินได้หลังปิดโหวต และก่อนเริ่มประกาศผล');
    const want = Array.isArray(ids) ? ids.map(String) : [];
    const group = tieGroups(e).find((g) => g.length === want.length && g.every((r) => want.includes(r.c.id)));
    if (!group) return fail('กลุ่มนี้ไม่ได้คะแนนเท่ากันแล้ว — โหลดหน้าใหม่');
    e.runoffs = [...(e.runoffs ?? []), { id: uid('r_'), ids: group.map((r) => r.c.id), votes: [], at: ctx.now }];
    e.status = 'runoff'; e.endsAt = null;
    return ok(`เปิดโหวตรอบตัดสิน ${group.length} คน — ทุกคนคนละ 1 คะแนน`);
  }),
  reopen: hostOnly((_s, e) => {
    if (e.status !== 'closed') return fail('เปิดต่อได้หลังปิดโหวตเท่านั้น');
    if (e.runoffs?.length) return fail('มีโหวตรอบตัดสินแล้ว เปิดรอบหลักต่อไม่ได้');
    e.status = 'voting'; e.endsAt = null; e.revealStep = 0; return ok('เปิดโหวตต่อแล้ว');
  }),
  revealNext: hostOnly((_s, e) => {
    if (e.status !== 'closed' && e.status !== 'revealed') return fail('ต้องปิดโหวตก่อน');
    const n = prizeCount(e);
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
    if (!isOpen(e, ctx.now)) return fail('ต้องเปิดโหวตก่อน (กด "เปิดโหวต" แล้วจึงจำลอง)');
    const r0 = currentRunoff(e);
    const cs = r0 ? approved(e).filter((c) => r0.ids.includes(c.id)) : approved(e);
    if (!cs.length) return fail('ยังไม่มีผู้ประกวด');
    const bias = cs.map(() => 0.5 + Math.random() * 2);
    const pickOne = () => {
      let x = Math.random() * bias.reduce((a, b) => a + b, 0);
      for (let i = 0; i < cs.length; i++) { x -= bias[i]; if (x <= 0) return cs[i]; }
      return cs[cs.length - 1];
    };
    const bucket = r0?.votes ?? e.votes;
    let n = 0;
    for (const u of s.users) {
      if (u.id === ctx.me || Math.random() < 0.15) continue;
      const first = pickOne();
      const r = [first, ...cs].map((c) => castVote(s, e, u.id, c.id, ctx.now)).find((x) => x.ok);
      if (r?.ok) { bucket.push(r.vote); n++; }
    }
    // ห้องที่ยังไม่มีคนลงทะเบียน (หรือมีน้อย) → เติม "ผู้โหวตสมมติ" ให้เห็นผลบนกระดานคะแนน (ไม่เข้ารายชื่อพนักงาน)
    const want = Math.max(0, 20 - n);
    for (let i = 1; i <= want; i++) {
      const voterId = `demo_${i}`;
      if (bucket.some((v) => v.voterId === voterId)) continue;
      bucket.push({ voterId, contestantId: pickOne().id, weight: i % 7 === 0 && !r0 ? 10 : 1, at: ctx.now });
      n++;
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
    if (e.contestants.find((x) => x.id === id)?.src === 'walk') return fail('คนนี้ติ๊กลงประกวดตอนลงทะเบียน — ยกเลิกที่หน้าลงทะเบียน (host)');
    e.contestants = e.contestants.filter((x) => x.id !== id); return ok('ลบแล้ว');
  }),
  /** host เพิ่มผู้ประกวดจากรายชื่อ (เดี่ยว 1 คน / ทีมหลายคน) — ชื่อ/แผนกดึงจากรายชื่อ */
  addContestant: hostOnly((s, e, [input], ctx) => {
    const i = (input ?? {}) as Record<string, unknown>;
    if (e.status !== 'registration') return fail('รายชื่อล็อกแล้วหลังเปิดโหวต');
    const kind = i.kind === 'team' ? 'team' : 'solo';
    const members = membersOf(s, i.members).slice(0, kind === 'solo' ? 1 : 30);
    if (!members.length) return fail('เลือกชื่อจากรายชื่อก่อน');
    if (kind === 'team' && members.length < 2) return fail('ทีมต้องมีอย่างน้อย 2 คน');
    const slackId = kind === 'solo' ? members[0] : null;
    if (slackId && e.contestants.some((c) => c.slackId === slackId && c.kind !== 'team')) return fail('คนนี้มีชื่อในรายการแล้ว');
    e.contestants.push({ id: uid('c_'), name: nameOf(s, members), team: teamOf(s, members), title: '', photo: null, slackId, kind, members,
      emoji: kind === 'team' ? '👯' : '👑', hue: Math.floor(Math.random() * 360), status: 'approved', createdAt: ctx.now });
    return ok(`เพิ่ม ${nameOf(s, members)} แล้ว`);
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
