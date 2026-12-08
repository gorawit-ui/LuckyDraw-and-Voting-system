'use client';
import ConnBanner from '@/components/ConnBanner';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import ContestantArt from '@/components/vote/ContestantArt';
import Modal from '@/components/vote/Modal';
import HostGate from '@/components/event/HostGate';
import Toast from '@/components/vote/Toast';
import { useNow, useToast } from '@/lib/vote/hooks';
import { approved, buildCsv, currentRunoff, fmtCountdown, isOpen, memberList, pending, prizeCount, PRIZES, runoffCounts, stats, tally, teamLabel, tieGroups } from '@/lib/vote/logic';
import NotArrived from '@/components/event/NotArrived';
import { eventApi } from '@/lib/event/store';
import MemberPicker from '@/components/vote/MemberPicker';
import { useVote, voteApi, type Result } from '@/lib/vote/mock-store';
import { STATUS_LABEL, type Contestant, type EventStatus, type VoteEvent, type VoteState } from '@/lib/vote/types';

type Tab = 'overview' | 'contestants' | 'users' | 'events';
const TABS: [Tab, string, string][] = [
  ['overview', 'ภาพรวม', 'bi-speedometer2'], ['contestants', 'ผู้ประกวด', 'bi-person-badge'],
  ['users', 'ผู้มีสิทธิ์โหวต', 'bi-shield-lock'], ['events', 'งานทั้งหมด', 'bi-calendar-event'],
];

export default function AdminApp() {
  return <HostGate title="หลังบ้าน Fashion Vote"><Inner /></HostGate>;
}

function Inner() {
  const { ready, state, event, conn } = useVote();
  const [tab, setTab] = useState<Tab>('overview');
  const [toast, show] = useToast();
  const run = async (p: Result | Promise<Result>) => { const r = await p; if (r.ok) { if (r.msg) show(r.msg); } else show(r.error); return r; };

  // หมดเวลา → ปิดอัตโนมัติ (หน้า host ที่เปิดอยู่ทำหน้าที่นี้ใน mock; ของจริงทำที่ server)
  const now = useNow(1000);
  useEffect(() => {
    if ((event?.status === 'voting' || event?.status === 'runoff') && event.endsAt && now >= event.endsAt) void voteApi.autoCloseIfExpired().then((r) => { if (r.ok) show(r.msg ?? ''); });
  }, [now, event, show]);

  if (!ready || !state || !event) return <main className="container py-5 text-center text-cream"><div className="spinner-border" /></main>;

  return (
    <main className="container-xxl py-3 py-md-4">
      <ConnBanner conn={conn} host />
      <header className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <div className="me-auto">
          <span className={`status-pill status-${event.status}`}>{STATUS_LABEL[event.status]}</span>
          <h1 className="display-pop mt-2 mb-0" style={{ fontSize: 'clamp(1.6rem, 5vw, 2.6rem)' }}>{event.name}</h1>
        </div>
        <Link href="/vote/stage" target="_blank" className="btn btn-sm btn-pop"><i className="bi bi-easel me-1" />เปิดจอเวที</Link>
        <Link href="/checkin/host" className="btn btn-sm btn-pop btn-pop-cream"><i className="bi bi-person-lines-fill me-1" />ลงทะเบียน / กรรมการ</Link>
      </header>
      <ul className="nav nav-pills admin-tabs mb-3 gap-2 flex-nowrap overflow-auto" role="tablist">
        {TABS.map(([k, label, icon]) => (
          <li key={k} className="nav-item" role="presentation">
            <button type="button" role="tab" aria-selected={tab === k} className={`nav-link text-nowrap ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>
              <i className={`bi ${icon} me-1`} />{label}
              {k === 'contestants' && pending(event).length > 0 && <span className="badge text-bg-danger ms-1">{pending(event).length}</span>}
            </button>
          </li>
        ))}
      </ul>
      <NotArrived className="mb-3" />
      {tab === 'overview' && <Overview state={state} event={event} now={now} run={run} show={show} />}
      {tab === 'contestants' && <Contestants state={state} event={event} run={run} show={show} />}
      {tab === 'users' && <Users state={state} />}
      {tab === 'events' && <Events state={state} run={run} />}
      <Toast msg={toast} />
    </main>
  );
}

// =============================== ภาพรวม ===============================
const STEPS: EventStatus[] = ['registration', 'voting', 'closed', 'revealed'];
const stepOf = (s: EventStatus) => STEPS.indexOf(s === 'runoff' ? 'closed' : s);

function Overview({ state, event: e, now, run, show }: { state: VoteState; event: VoteEvent; now: number; run: (r: Result | Promise<Result>) => Promise<Result>; show: (m: string) => void }) {
  const st = stats(state, e);
  const rows = tally(e);
  const top = rows[0]?.points || 1;
  const [ask, setAsk] = useState<null | 'reset'>(null);
  const [csv, setCsv] = useState(false);
  const open = isOpen(e, now);
  const nameOf = (id: string) => state.users.find((u) => u.id === id)?.name ?? id;
  const csvText = useMemo(() => (csv ? buildCsv(state, e) : ''), [csv, state, e]);

  return (
    <div className="row g-3">
      <div className="col-12">
        <div className="card-pop p-3 p-md-4">
          <ol className="stepper">
            {STEPS.map((s, i) => (
              <li key={s} className={stepOf(e.status) > i ? 'done' : stepOf(e.status) === i ? 'now' : ''}><span>{i + 1}</span>{STATUS_LABEL[s]}</li>
            ))}
          </ol>
          <div className="d-flex flex-wrap align-items-end gap-2 mt-3">
            {e.status === 'registration' && (
              <>
                <button type="button" className="btn btn-pop btn-pop-green btn-lg" disabled={!approved(e).length}
                  onClick={() => run(voteApi.openVoting())}>
                  <i className="bi bi-play-fill me-1" />เปิดโหวต
                </button>
                {!approved(e).length && <span className="small fw-semibold">ต้องมีผู้ประกวดอย่างน้อย 1 คนก่อน</span>}
                <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => run(voteApi.setRegistration(!!e.regClosed))}>
                  <i className={`bi ${e.regClosed ? 'bi-door-open' : 'bi-door-closed'} me-1`} />{e.regClosed ? 'เปิดรับสมัครอีกครั้ง' : 'ปิดรับสมัคร (ทีวีโชว์ผู้ประกวด)'}
                </button>
              </>
            )}
            {(e.status === 'voting' || e.status === 'runoff') && (
              <>
                {e.status === 'runoff' && <span className="chip-pop"><i className="bi bi-lightning-charge-fill" />รอบตัดสิน · คนละ 1 คะแนน</span>}
                {e.endsAt
                  ? <>
                      <div className="countdown is-hurry me-1" aria-live="polite">{open ? fmtCountdown(e.endsAt - now) : '0:00'}</div>
                      <span className="fw-bold me-2">กำลังนับถอยหลังปิดโหวต (ทีวี/มือถือเห็นด้วย)</span>
                      <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => run(voteApi.cancelClose())}><i className="bi bi-x-lg me-1" />ยกเลิก โหวตต่อ</button>
                      <button type="button" className="btn btn-pop btn-pop-red" onClick={() => run(voteApi.closeVoting(true))}><i className="bi bi-stop-fill me-1" />ปิดทันที</button>
                    </>
                  : <>
                      <span className="chip-pop"><i className="bi bi-broadcast" />เปิดโหวตอยู่ (ไม่จับเวลา)</span>
                      <button type="button" className="btn btn-pop btn-pop-red btn-lg" onClick={() => run(voteApi.closeVoting())}>
                        <i className="bi bi-stopwatch me-1" />ปิดโหวต (นับถอยหลัง 30 วิ)
                      </button>
                    </>}
                <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => run(voteApi.simulate())} title="ใช้ทดสอบเท่านั้น">
                  <i className="bi bi-robot me-1" />จำลองโหวต (demo)
                </button>
              </>
            )}
            {e.status === 'closed' && e.revealStep === 0 && !e.runoffs?.length && (
              <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => run(voteApi.reopen())}><i className="bi bi-arrow-repeat me-1" />เปิดโหวตต่อ</button>
            )}
            <div className="ms-auto d-flex gap-2">
              <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => setCsv(true)}><i className="bi bi-filetype-csv me-1" />CSV</button>
              <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => setAsk('reset')} title="รีเซ็ต"><i className="bi bi-arrow-counterclockwise" /> รีเซ็ต</button>
            </div>
          </div>
        </div>
      </div>

      {[
        ['ผู้ประกวด', st.contestants, 'bi-person-badge'],
        ['โหวตแล้ว', `${st.voted} / ${st.eligible}`, 'bi-check2-square'],
        ['กรรมการโหวตแล้ว', `${st.managersVoted} / ${st.managers}`, 'bi-star-fill'],
        ['คะแนนรวม', st.points, 'bi-trophy'],
      ].map(([label, val, icon]) => (
        <div key={label as string} className="col-6 col-lg-3">
          <div className="card-pop p-3 h-100 stat-tile"><div className="small fw-bold"><i className={`bi ${icon} me-1`} />{label}</div><div className="stat-val">{val}</div></div>
        </div>
      ))}

      {e.status === 'runoff' && <RunoffLive state={state} event={e} />}
      {(e.status === 'closed' || e.status === 'revealed') && <Reveal state={state} event={e} run={run} />}

      {(e.status === 'closed' || e.status === 'revealed') && rows[0] && (
        <div className="col-12">
          <div className="card-pop p-3 d-flex align-items-center gap-3 winner-box">
            <ContestantArt c={rows[0].c} className="c-art-xs" />
            <div><div className="small fw-bold">🏆 ผู้ชนะ (host เห็นก่อน — จอเวทียังไม่โชว์จนกว่าจะเปิดผล)</div>
              <div className="fs-4 fw-bold">{rows[0].c.name} <small className="fw-semibold">({teamLabel(state, rows[0].c)})</small></div><div>{rows[0].points} คะแนน · {rows[0].votes} โหวต</div></div>
          </div>
        </div>
      )}

      <div className="col-lg-7">
        <div className="card-pop p-3 p-md-4 h-100">
          <h2 className="h5"><i className="bi bi-bar-chart-fill me-2" />คะแนนสด</h2>
          {rows.length ? rows.map((r) => (
            <div key={r.c.id} className="d-flex align-items-center gap-2 mb-2">
              <span className="rank-no">{r.rank}</span>
              <ContestantArt c={r.c} className="c-art-xs" />
              <div className="flex-grow-1 min-w-0">
                <div className="d-flex justify-content-between"><span className="fw-bold text-truncate">{r.rank <= PRIZES ? '🏅 ' : ''}{r.c.name} <small className="fw-semibold">· {teamLabel(state, r.c)}</small></span><span className="fw-bold ms-2 text-nowrap">{r.points} คะแนน</span></div>
                <div className="progress border border-dark" style={{ height: 12 }} role="progressbar" aria-valuenow={r.points} aria-valuemin={0} aria-valuemax={top}>
                  <div className="progress-bar bg-warning" style={{ width: `${(r.points / top) * 100}%` }} />
                </div>
                <div className="small">{r.votes} โหวต</div>
              </div>
            </div>
          )) : <p className="mb-0">ยังไม่มีผู้ประกวด</p>}
        </div>
      </div>
      <div className="col-lg-5">
        <div className="card-pop p-3 p-md-4 h-100">
          <h2 className="h5"><i className="bi bi-list-check me-2" />ใครโหวตใคร ({e.votes.length})</h2>
          <div className="table-responsive" style={{ maxHeight: 420 }}>
            <table className="table table-sm align-middle mb-0" style={{ ['--bs-table-bg' as string]: 'transparent' }}>
              <thead><tr><th>เวลา</th><th>ผู้โหวต</th><th>โหวตให้</th><th className="text-end">+</th></tr></thead>
              <tbody>
                {e.votes.slice().reverse().map((v) => (
                  <tr key={v.voterId}>
                    <td className="text-nowrap small">{new Date(v.at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td>
                    <td>{nameOf(v.voterId)}</td>
                    <td>{e.contestants.find((c) => c.id === v.contestantId)?.name}</td>
                    <td className="text-end fw-bold">{v.weight}</td>
                  </tr>
                ))}
                {!e.votes.length && <tr><td colSpan={4} className="opacity-75">ยังไม่มีโหวต</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Modal open={ask === 'reset'} onClose={() => setAsk(null)} title="รีเซ็ตงานนี้"
        footer={<button type="button" className="btn btn-pop btn-pop-cream" onClick={() => setAsk(null)}>ยกเลิก</button>}>
        <div className="d-grid gap-2">
          <button type="button" className="btn btn-pop" onClick={() => { setAsk(null); run(voteApi.resetRound()); }}>
            <b>ล้างคะแนนรอบนี้</b><br /><span className="small fw-normal">เก็บผู้ประกวดไว้ กลับไปสถานะเปิดรับสมัคร</span>
          </button>
          <button type="button" className="btn btn-pop btn-pop-red" onClick={() => { setAsk(null); run(voteApi.resetAll()); }}>
            <b>ล้างทั้งหมด</b><br /><span className="small fw-normal">ลบทั้งผู้ประกวดและคะแนน</span>
          </button>
        </div>
      </Modal>
      <Modal open={csv} onClose={() => setCsv(false)} title="ผลโหวตแบบ CSV" size="lg"
        footer={<>
          <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => {
            const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csvText], { type: 'text/csv' }));
            a.download = 'fashion-vote.csv'; a.click();
          }}><i className="bi bi-download me-1" />ดาวน์โหลด</button>
          <button type="button" className="btn btn-pop" onClick={() => navigator.clipboard?.writeText(csvText).then(() => show('คัดลอกแล้ว'), () => show('คัดลอกไม่ได้ ให้เลือกข้อความเอง'))}>
            <i className="bi bi-clipboard me-1" />คัดลอก
          </button></>}>
        <p className="small">วางใน Google Sheets / Excel ได้เลย (ตารางอันดับ + บันทึกทุกโหวต)</p>
        <textarea className="form-control font-monospace small" rows={12} readOnly value={csvText} />
      </Modal>
    </div>
  );
}

// =============================== ประกาศผล (host กดจากที่นี่ จอทีวีแสดงตาม) ===============================
function Reveal({ state, event: e, run }: { state: VoteState; event: VoteEvent; run: (r: Result | Promise<Result>) => Promise<Result> }) {
  const rows = tally(e);
  const ties = e.revealStep === 0 ? tieGroups(e) : [];
  const n = prizeCount(e), step = e.revealStep, all = step >= n && n > 0;
  // รีโมตพรีเซนต์ / คีย์บอร์ด: Space · → · PageDown = เปิดอันดับถัดไป · ← = ย้อน
  useEffect(() => {
    const k = (ev: KeyboardEvent) => {
      if ((ev.target as HTMLElement).closest('input,textarea,select,button,a')) return;
      if ([' ', 'ArrowRight', 'PageDown'].includes(ev.key)) { ev.preventDefault(); void run(voteApi.revealNext()); }
      if (['ArrowLeft', 'PageUp'].includes(ev.key)) { ev.preventDefault(); void run(voteApi.revealPrev()); }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [run]);
  const rankOf = (r: { rank: number }) => r.rank;
  return (
    <div className="col-12">
      {ties.length > 0 && (
        <div className="card-pop p-3 p-md-4 mb-3 tie-box">
          <h2 className="h5"><i className="bi bi-exclamation-diamond-fill me-2" />คะแนนเท่ากัน — เปิดโหวตรอบตัดสินก่อนประกาศผล</h2>
          <p className="small mb-2">เฉพาะที่กระทบ {PRIZES} อันดับที่มีรางวัล · โหวตใหม่เฉพาะคนที่คะแนนเท่ากัน ทุกคน (รวมกรรมการ) คนละ 1 คะแนน · เปิดแล้วไม่จับเวลา กด &quot;ปิดโหวต&quot; เพื่อนับถอยหลัง 30 วิ</p>
          {ties.map((g) => (
            <div key={g.map((r) => r.c.id).join()} className="d-flex flex-wrap align-items-center gap-2 py-2 border-top border-2">
              <span className="chip-pop">อันดับ {rankOf(g[0])}–{rankOf(g[g.length - 1])} · {g[0].points} คะแนนเท่ากัน</span>
              <span className="fw-bold me-auto">{g.map((r) => r.c.name).join(' · ')}</span>
              <button type="button" className="btn btn-pop btn-pop-red" onClick={() => run(voteApi.startRunoff(g.map((r) => r.c.id)))}>
                <i className="bi bi-lightning-charge-fill me-1" />เปิดโหวตรอบตัดสิน
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="card-pop p-3 p-md-4 reveal-box">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <h2 className="h5 mb-0 me-auto"><i className="bi bi-megaphone-fill me-2" />ประกาศผลบนจอทีวี</h2>
          <span className="chip-pop">เปิดแล้ว {step}/{n} อันดับ</span>
        </div>
        <div className="d-flex flex-wrap gap-2 mt-3">
          <button type="button" className="btn btn-pop btn-pop-cream btn-lg" disabled={step === 0} onClick={() => run(voteApi.revealPrev())}><i className="bi bi-arrow-left me-1" />ย้อน</button>
          {!all
            ? <button type="button" className="btn btn-pop btn-lg flex-grow-1" onClick={() => run(voteApi.revealNext())}>
                <i className="bi bi-megaphone me-1" />{step === 0 ? 'เริ่มประกาศผล · ' : ''}เปิดอันดับ {n - step}{n - step === 1 ? ' (ผู้ชนะ!)' : ''}
              </button>
            : <span className="fw-bold align-self-center flex-grow-1 text-center">🏆 ประกาศครบแล้ว</span>}
          {step > 0 && <button type="button" className="btn btn-pop btn-pop-cream btn-lg" onClick={() => run(voteApi.resetReveal())}><i className="bi bi-arrow-counterclockwise me-1" />เริ่มประกาศใหม่</button>}
        </div>
        <p className="small mt-2 mb-0">ประกาศ {n} อันดับ (รางวัล {PRIZES} รางวัล) เปิดจากอันดับ {n} ขึ้นไปทีละอันดับ · รีโมตพรีเซนต์ / Space / → = เปิดอันดับถัดไป · ← = ย้อน{ties.length > 0 && ' · ยังมีคะแนนเท่ากัน ถ้าประกาศเลย ระบบเรียงตามจำนวนโหวตแล้วตามชื่อ'}</p>
      </div>
    </div>
  );
}

function RunoffLive({ state, event: e }: { state: VoteState; event: VoteEvent }) {
  const r = currentRunoff(e);
  if (!r) return null;
  const counts = runoffCounts(r);
  return (
    <div className="col-12">
      <div className="card-pop p-3 p-md-4 tie-box">
        <h2 className="h5"><i className="bi bi-lightning-charge-fill me-2" />รอบตัดสินสด ({r.votes.length} โหวต)</h2>
        {e.contestants.filter((c) => r.ids.includes(c.id)).map((c) => (
          <div key={c.id} className="d-flex align-items-center gap-2 py-1">
            <ContestantArt c={c} className="c-art-xs" />
            <span className="fw-bold me-auto">{c.name} <small className="fw-semibold">({teamLabel(state, c)})</small></span>
            <span className="fw-bold">{counts[c.id]} คะแนน</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// =============================== ผู้ประกวด ===============================
function Contestants({ state, event: e, run, show }: { state: VoteState; event: VoteEvent; run: (r: Result | Promise<Result>) => Promise<Result>; show: (m: string) => void }) {
  const locked = e.status !== 'registration';
  const [kind, setKind] = useState<'solo' | 'team'>('solo');
  const [members, setMembers] = useState<string[]>([]);
  const add = (x: React.FormEvent) => {
    x.preventDefault();
    if (kind === 'team' && members.length < 2) { show('ทีมต้องมีสมาชิกอย่างน้อย 2 คน (ใช้คิดแผนก — กรรมการแผนกเดียวกันโหวตไม่ได้)'); return; }
    void run(voteApi.addContestant({ kind, members })).then((r) => r.ok && setMembers([]));
  };
  const taken = new Set(e.contestants.flatMap((c) => (c.kind === 'team' ? [] : c.members ?? [])));
  const remove = (c: Contestant) => run(c.src === 'walk' && c.slackId ? eventApi.hostSetWalk(c.slackId, false) : voteApi.removeContestant(c.id));
  const list = approved(e);
  return (
    <div className="row g-3">
      {locked && <div className="col-12"><div className="alert alert-warning border-2 border-dark mb-0"><i className="bi bi-lock-fill me-1" />รายชื่อล็อกแล้วหลังเปิดโหวต</div></div>}
      <div className="col-lg-7">
        {pending(e).length > 0 && (
          <div className="card-pop p-3 p-md-4 mb-3">
            <h2 className="h5"><i className="bi bi-hourglass-split me-2" />รออนุมัติ ({pending(e).length})</h2>
            {pending(e).map((c) => (
              <div key={c.id} className="d-flex align-items-center gap-2 py-2 border-bottom border-2">
                <ContestantArt c={c} className="c-art-xs" />
                <div className="me-auto"><div className="fw-bold">{c.name}</div><div className="small">{teamLabel(state, c)}</div></div>
                <button type="button" className="btn btn-sm btn-pop btn-pop-green" disabled={locked} onClick={() => run(voteApi.approve(c.id))}>อนุมัติ</button>
                <button type="button" className="btn btn-sm btn-pop btn-pop-cream" disabled={locked} onClick={() => run(voteApi.removeContestant(c.id))}>ปฏิเสธ</button>
              </div>
            ))}
          </div>
        )}
        <div className="card-pop p-3 p-md-4">
          <h2 className="h5"><span className="me-2" aria-hidden>👑</span>ผู้ประกวด Fashion Walk ({list.length})</h2>
          <p className="small mb-2">ติ๊ก &quot;ลงประกวด&quot; ตอนลงทะเบียน = ขึ้นรายชื่อทันที (อนุมัติอัตโนมัติ) · สมัครจากหน้าโหวต / host เพิ่มเอง ก็ขึ้นทันที</p>
          {list.map((c) => {
            const ms = memberList(state, c);
            const depts = [...new Set(ms.map((p) => p.team).filter(Boolean))];
            return (
              <div key={c.id} className="d-flex align-items-start gap-2 py-2 border-bottom border-2">
                <ContestantArt c={c} className="c-art-xs" />
                <div className="me-auto min-w-0">
                  <div className="fw-bold">{c.kind === 'team' ? '👯 ' : '👑 '}{c.name}</div>
                  {c.kind === 'team'
                    ? <>
                        <div className="small fw-semibold">ทีมนี้ {ms.length} คน{depts.length ? `: ${depts.join(', ')}` : ''}</div>
                        <div className="small">{ms.map((p) => `${p.nick || p.full}${p.team ? ` (${p.team})` : ''}`).join(' · ')}</div>
                      </>
                    : <div className="small">{teamLabel(state, c) || '—'} · เดี่ยว{c.slackId ? ' · โหวตไม่ได้' : ''}</div>}
                  {c.src === 'walk' && <span className="badge text-bg-light border border-dark">ติ๊กตอนลงทะเบียน</span>}
                </div>
                <button type="button" className="btn btn-sm btn-pop btn-pop-cream" disabled={locked} onClick={() => void remove(c)} aria-label={`ลบ ${c.name}`}><i className="bi bi-trash3" /></button>
              </div>
            );
          })}
          {!list.length && <p className="mb-0 opacity-75">ยังไม่มีผู้ประกวด</p>}
        </div>
      </div>
      <div className="col-lg-5">
        <form className="card-pop p-3 p-md-4" onSubmit={add}>
          <h2 className="h5"><i className="bi bi-person-plus-fill me-2" />เพิ่มผู้ประกวดเอง</h2>
          <fieldset disabled={locked}>
            <div className="btn-group w-100 mb-2" role="group" aria-label="ประเภท">
              {(['solo', 'team'] as const).map((k) => (
                <button key={k} type="button" className={`btn btn-sm btn-pop ${kind === k ? '' : 'btn-pop-cream'}`} aria-pressed={kind === k}
                  onClick={() => { setKind(k); if (k === 'solo') setMembers(members.slice(0, 1)); }}>{k === 'solo' ? 'เดี่ยว' : 'ทีม'}</button>
              ))}
            </div>
            <label className="form-label fw-bold small" htmlFor="a-members">{kind === 'team' ? 'สมาชิกทีม (ค้นจากรายชื่อพนักงาน — ข้ามแผนกได้)' : 'ผู้ประกวด (ค้นจากรายชื่อพนักงาน)'}</label>
            <div className="mb-3">
              <MemberPicker id="a-members" people={state.people.filter((p) => kind === 'team' || !taken.has(p.id))} value={members} onChange={setMembers} max={kind === 'solo' ? 1 : 30} />
            </div>
            <p className="small">ชื่อที่ประกาศ = ชื่อเล่นจากรายชื่อ · แผนกขึ้นอัตโนมัติ</p>
            <button type="submit" className="btn btn-pop w-100" disabled={!members.length}><i className="bi bi-plus-lg me-1" />เพิ่ม</button>
          </fieldset>
        </form>
      </div>
    </div>
  );
}

// =============================== ผู้มีสิทธิ์โหวต ===============================
/** มาจากการลงทะเบียนเข้างาน · กรรมการกำหนดในรายชื่อพนักงาน (หน้าลงทะเบียน) */
function Users({ state }: { state: VoteState }) {
  const [q, setQ] = useState('');
  const list = state.users.filter((u) => !q || (u.name + u.dept).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="card-pop p-3 p-md-4">
      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <h2 className="h5 mb-0 me-auto"><i className="bi bi-shield-lock me-2" />ผู้มีสิทธิ์โหวต = คนที่ลงทะเบียนแล้ว ({state.users.length})</h2>
        <input className="form-control" style={{ maxWidth: 260 }} placeholder="ค้นหา" value={q} onChange={(x) => setQ(x.target.value)} />
      </div>
      <p className="small">กรรมการได้ 10 คะแนน คนอื่น 1 คะแนน · น้ำหนักคิด ณ ตอนกดโหวต · แก้รายชื่อกรรมการที่ <Link href="/checkin/host">หน้าลงทะเบียน</Link> (คอลัมน์กรรมการในรายชื่อพนักงาน)
        · <b>กรรมการโหวตผู้ประกวดแผนกเดียวกับตัวเองไม่ได้</b> (ทีมข้ามแผนก = ทุกแผนกของสมาชิก) · พนักงานโหวตใครก็ได้ — ดูได้ที่คอลัมน์ &quot;แผนกเดียวกัน&quot; ใน CSV</p>
      <div className="table-responsive">
        <table className="table align-middle mb-0" style={{ ['--bs-table-bg' as string]: 'transparent' }}>
          <thead><tr><th>ชื่อ</th><th>แผนก</th><th className="text-center">กรรมการ (10)</th></tr></thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id}>
                <td className="fw-bold">{u.name}</td><td>{u.dept}</td>
                <td className="text-center">{u.isManager ? <span className="badge text-bg-warning border border-dark">กรรมการ</span> : '—'}</td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={3} className="opacity-75">ยังไม่มีใครลงทะเบียน</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// =============================== งานทั้งหมด ===============================
function Events({ state, run }: { state: VoteState; run: (r: Result | Promise<Result>) => Promise<Result> }) {
  const [name, setName] = useState('');
  const [view, setView] = useState<VoteEvent | null>(null);
  return (
    <div className="row g-3">
      <div className="col-lg-4">
        <form className="card-pop p-3 p-md-4" onSubmit={(x) => { x.preventDefault(); void run(voteApi.createEvent(name)).then((r) => r.ok && setName('')); }}>
          <h2 className="h5"><i className="bi bi-calendar-plus me-2" />สร้างงานใหม่</h2>
          <input className="form-control mb-2" placeholder="เช่น ประกวดชุดไทย" value={name} onChange={(x) => setName(x.target.value)} required />
          <button type="submit" className="btn btn-pop w-100">สร้างและใช้งาน</button>
        </form>
        <button type="button" className="btn btn-sm btn-link text-cream mt-2" onClick={() => { if (confirm('ล้างข้อมูล demo ทั้งหมดกลับเป็นตัวอย่าง?')) void run(voteApi.factoryReset()); }}>
          ล้างข้อมูล demo ทั้งหมด
        </button>
      </div>
      <div className="col-lg-8">
        <div className="card-pop p-3 p-md-4">
          <h2 className="h5"><i className="bi bi-calendar-event me-2" />งานทั้งหมด ({state.events.length})</h2>
          {state.events.map((ev) => {
            const w = tally(ev)[0];
            const isActive = ev.id === state.activeEventId;
            return (
              <div key={ev.id} className="d-flex flex-wrap align-items-center gap-2 py-2 border-bottom border-2">
                <div className="me-auto">
                  <div className="fw-bold">{ev.name} {isActive && <span className="badge text-bg-success border border-dark">งานปัจจุบัน</span>}</div>
                  <div className="small">{new Date(ev.createdAt).toLocaleDateString('th-TH')} · {STATUS_LABEL[ev.status]} · {approved(ev).length} ผู้ประกวด · {ev.votes.length} โหวต
                    {(ev.status === 'closed' || ev.status === 'revealed') && w && <> · 🏆 {w.c.name}</>}</div>
                </div>
                <button type="button" className="btn btn-sm btn-pop btn-pop-cream" onClick={() => setView(ev)}>ดูผล</button>
                {!isActive && <button type="button" className="btn btn-sm btn-pop" onClick={() => run(voteApi.setActive(ev.id))}>ใช้งานนี้</button>}
                {!isActive && <button type="button" className="btn btn-sm btn-pop btn-pop-cream" aria-label={`ลบ ${ev.name}`}
                  onClick={() => { if (confirm(`ลบงาน "${ev.name}"?`)) run(voteApi.deleteEvent(ev.id)); }}><i className="bi bi-trash3" /></button>}
              </div>
            );
          })}
        </div>
      </div>
      <Modal open={!!view} onClose={() => setView(null)} title={view?.name ?? ''} size="lg">
        {view && (
          <table className="table align-middle mb-0" style={{ ['--bs-table-bg' as string]: 'transparent' }}>
            <thead><tr><th>#</th><th>ผู้ประกวด</th><th>แผนก</th><th className="text-end">คะแนน</th><th className="text-end">โหวต</th></tr></thead>
            <tbody>{tally(view).map((r) => (
              <tr key={r.c.id}><td className="fw-bold">{r.rank === 1 ? '🏆' : r.rank}</td><td>{r.c.name}</td><td>{r.c.team}</td><td className="text-end fw-bold">{r.points}</td><td className="text-end">{r.votes}</td></tr>
            ))}</tbody>
          </table>
        )}
      </Modal>
    </div>
  );
}
