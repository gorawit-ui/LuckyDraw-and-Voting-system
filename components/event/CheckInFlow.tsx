'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import LuckyCard from '@/components/gacha/LuckyCard';
import LuckyPad from '@/components/gacha/LuckyPad';
import PersonPicker from '@/components/gacha/PersonPicker';
import MemberPicker from '@/components/vote/MemberPicker';
import Modal from '@/components/vote/Modal';
import { LOGIN_ERRORS, useAuth } from '@/lib/auth/client';
import { cleanName, isLucky, LUCKY_MAX, LUCKY_MIN, luckyTaken } from '@/lib/event/logic';
import { eventApi, meSession } from '@/lib/event/store';
import type { EventState, Person } from '@/lib/event/types';
import { MASCOT, ZONE } from '@/lib/site';
import { useVote } from '@/lib/vote/mock-store';

/**
 * ลงทะเบียนเข้างาน (ครั้งเดียว ใช้ทุกเกม — PRODUCT.md D11)
 * 1) หาชื่อ → 2) ใส่ Lucky Number จากการ์ด → ยืนยัน [แก้ไข]/[OK] (กรรมการดูจากรายชื่อหลังบ้าน)
 */
export default function CheckInFlow({ event, removed, show, title = 'ลงทะเบียนเข้างาน' }: {
  event: EventState; removed?: boolean; show: (m: string) => void; title?: string;
}) {
  // Sign in with Slack (เปิดเมื่อ server ตั้งค่าไว้): ยังไม่ login = ต้อง login ก่อน · ลงทะเบียนไว้แล้ว (เปลี่ยนเครื่อง) = เป็นคนเดิมทันที
  const { info: auth, logout: onLogout, reload: reloadAuth } = useAuth();
  const [loginError, setLoginError] = useState<string | null>(null);
  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get('login_error');
    if (e) { setLoginError(e); window.history.replaceState(null, '', window.location.pathname); }
  }, []);
  useEffect(() => {
    if (!auth?.enabled || auth.failed || !auth.user) return;
    // เปิด Slack login: ตัวตนในเครื่อง = บัญชีที่ login เท่านั้น (เครื่องใช้ร่วมกัน/สลับบัญชี ไม่ค้างเป็นคนเดิม)
    if (auth.attendeeId && auth.eventId === event.id) meSession.set({ eventId: event.id, attendeeId: auth.attendeeId });
    else meSession.set(null);
  }, [auth, event.id]);
  const roster = event.roster;
  const [person, setPerson] = useState<Person | null>(null);
  const [typed, setTyped] = useState('');
  const [step, setStep] = useState<1 | 2>(1);
  const [num, setNum] = useState('');
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [walk, setWalk] = useState(false);
  const [asTeam, setAsTeam] = useState(false);
  const [mates, setMates] = useState<string[]>([]);
  const [dupMsg, setDupMsg] = useState<string | null>(null);
  // ติ๊กลงประกวดได้เฉพาะตอน Fashion Vote ยังรับสมัคร
  const vote = useVote().event;
  const walkOpen = !!vote && vote.status === 'registration' && !vote.regClosed;
  const taken = useMemo(() => new Set(event.attendees.map((m) => m.personId).filter((x): x is string => !!x)), [event.attendees]);
  const useRoster = roster.length > 0;
  // คนที่ลงประกวดไว้แล้ว (เดี่ยว/ในทีมใคร) เลือกเป็นเพื่อนร่วมทีมไม่ได้
  const walkBusy = useMemo(() => new Set(event.attendees.flatMap((a) => (a.walk ? [a.personId ?? '', ...(a.walkTeam ?? [])] : []))), [event.attendees]);
  const matePeople = useMemo(() => roster.filter((p) => p.id !== person?.id && !walkBusy.has(p.id)), [roster, person, walkBusy]);
  const teamMates = walk && asTeam ? mates.filter((m) => matePeople.some((p) => p.id === m)) : [];
  const sending = useRef(false);
  // คนอื่นเลือกชื่อนี้ไปก่อน (ระหว่างที่เรายังกรอกเลข) → ให้เลือกใหม่ (ไม่นับตอนที่เรากำลังส่งเอง)
  useEffect(() => {
    if (person && taken.has(person.id) && !sending.current) { setPerson(null); setStep(1); show('มีคนเลือกชื่อนี้ไปแล้ว — ถ้าเป็นชื่อคุณ แจ้ง host'); }
  }, [person, taken, show]);

  // login Slack แล้ว: อีเมลตรงกับรายชื่อ → เลือกชื่อให้เอง · ไม่มีรายชื่อ → ใส่ชื่อจาก Slack ให้แก้ได้
  useEffect(() => {
    if (!auth?.user || person) return;
    const mine = auth.personId ? roster.find((p) => p.id === auth.personId && !taken.has(p.id)) : null;
    if (mine) setPerson(mine);
    else if (!useRoster && !typed) setTyped(cleanName(auth.user.name));
  }, [auth, roster, taken, person, useRoster, typed]);
  const lucky = Number(num);
  const ready2 = isLucky(lucky);
  const dup = ready2 && luckyTaken(event, lucky);
  // เลขซ้ำ: เด้งแจ้งทันทีที่กดครบ ไม่รอให้กดตกลง
  useEffect(() => { if (dup) setDupMsg(`เลข ${lucky} มีคนใช้แล้ว — เช็กเลขบนการ์ดในมืออีกครั้ง ถ้าถูกแล้วแจ้ง host`); }, [dup, lucky]);
  if (auth === null) return <div className="card-pop p-4 text-center"><div className="spinner-border" role="status" aria-label="กำลังโหลด" /></div>;
  if (auth?.enabled && !auth.user) {
    return (
      <div className="card-pop p-3 p-md-4 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={MASCOT('gacha')} alt="" width={720} height={720} style={{ width: 110, height: 'auto' }} />
        <h2 className="h3 mb-1">{title}</h2>
        <p className="small mb-3">เข้าสู่ระบบด้วยบัญชี Slack ของบริษัทก่อน แล้วค่อยหยิบ Lucky Number มาใส่</p>
        {loginError && <div className="alert alert-warning border-2 border-dark small">{LOGIN_ERRORS[loginError] ?? 'เข้าสู่ระบบไม่สำเร็จ — ลองใหม่อีกครั้ง'}</div>}
        {auth.failed && <div className="alert alert-danger border-2 border-dark small">โหลดสถานะเข้าสู่ระบบไม่สำเร็จ — เช็กสัญญาณแล้ว <button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={reloadAuth}>ลองใหม่</button></div>}
        <a className="btn btn-pop btn-lg w-100" href={`/api/auth/slack?next=${encodeURIComponent(typeof window === 'undefined' ? '/checkin' : window.location.pathname)}`}><i className="bi bi-slack me-2" />Sign in with Slack</a>
        <p className="small mt-3 mb-0">งาน {event.id}</p>
      </div>
    );
  }
  const committee = !!person?.committee;
  const who = person ? { nick: person.nick, full: person.full, team: person.team } : { nick: cleanName(typed), full: '', team: '' };
  const hasName = useRoster ? !!person : !!who.nick;
  const submit = async () => {
    setBusy(true); sending.current = true;
    const r = await eventApi.checkIn(person?.id ?? null, typed, lucky, walkOpen && walk, teamMates);
    sending.current = false; setBusy(false); setAsk(false);
    if (!r.ok) { if (/เลข|รหัส/.test(r.error)) { setDupMsg(r.error); setStep(2); } else { show(r.error); setStep(1); } }
  };

  return (
    <div className="card-pop p-3 p-md-4">
      <div className="step-dots" aria-hidden><span className="on" /><span className={step === 2 ? 'on' : ''} /></div>
      {removed && <div className="alert alert-warning border-2 border-dark small">host ยกเลิกการลงทะเบียนของคุณ หรือเริ่มงานใหม่แล้ว — ลงทะเบียนใหม่ได้</div>}
      {step === 1 ? (
        <>
          <div className="text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={MASCOT('gacha')} alt="" width={720} height={720} style={{ width: 110, height: 'auto' }} />
          </div>
          <h2 className="h3 text-center mb-1">{title}</h2>
          <p className="text-center small mb-3">ทำครั้งเดียว ใช้ได้ทุกเกม: {ZONE.gacha} · {ZONE.wheel} · Fashion Vote</p>
          <h3 className="h5"><i className="bi bi-hand-index-thumb-fill me-1" />1. พิมพ์ชื่อของคุณในช่องด้านล่าง</h3>
          {useRoster
            ? <PersonPicker roster={roster} taken={taken} value={person} onChange={setPerson} autoFocus />
            : <>
                <label htmlFor="g-name" className="form-label fw-bold">ชื่อของคุณ</label>
                <input id="g-name" className="form-control form-control-lg mb-1" placeholder="เบนซ์ (GM)" value={typed} maxLength={60}
                  onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoFocus />
                <div className="form-text">ใส่ชื่อเล่นและทีม เช่น <b>เบนซ์ (GM)</b> กันชื่อชนกัน</div>
              </>}
          {walkOpen && (
            <label className={`walk-tick mt-3 ${walk ? 'is-on' : ''}`} htmlFor="g-walk">
              <input id="g-walk" type="checkbox" className="form-check-input" checked={walk} onChange={(e) => setWalk(e.target.checked)} />
              <span className="walk-crown" aria-hidden>👑</span>
              <span><b>ลงประกวด Fashion Walk</b><br /><span className="small">ขึ้นรายชื่อผู้ประกวดทันที · เลือกเดี่ยวหรือทีมได้</span></span>
            </label>
          )}
          {walkOpen && walk && (
            <div className="walk-mode mt-2">
              <div className="btn-group w-100" role="group" aria-label="รูปแบบการประกวด">
                <button type="button" className={`btn btn-pop btn-sm ${asTeam ? 'btn-pop-cream' : ''}`} aria-pressed={!asTeam} onClick={() => setAsTeam(false)}>👑 เดี่ยว</button>
                <button type="button" className={`btn btn-pop btn-sm ${asTeam ? '' : 'btn-pop-cream'}`} aria-pressed={asTeam} disabled={!useRoster} onClick={() => setAsTeam(true)}>👯 ทีม (2–4 คน)</button>
              </div>
              {asTeam && (
                <div className="mt-2">
                  <label className="form-label fw-bold small mb-1" htmlFor="m-mates">เลือกเพื่อนร่วมทีม (อีก 1–3 คน) — คนที่ลงประกวดไปแล้วจะไม่แสดง</label>
                  <MemberPicker id="m-mates" people={matePeople} value={mates} onChange={(ids) => setMates(ids.slice(0, 3))} max={3} />
                  {mates.length === 0 && <div className="form-text">ยังไม่เลือกเพื่อน = ลงประกวดเดี่ยว · ทั้งทีมใช้ใบสมัครเดียว (ของคุณ) เพื่อนไม่ต้องติ๊กซ้ำ</div>}
                </div>
              )}
            </div>
          )}
          <button type="button" className="btn btn-pop btn-lg w-100 mt-3" disabled={!hasName} onClick={() => setStep(2)}>
            ถัดไป <i className="bi bi-arrow-right" />
          </button>
        </>
      ) : (
        <>
          <h2 className="h3 text-center mb-1">2. ใส่ Lucky Number</h2>
          <p className="text-center small mb-3">เลขบนการ์ดที่หยิบจากหน้าห้อง ({LUCKY_MIN}–{LUCKY_MAX})</p>
          <LuckyPad value={num} onChange={setNum} />
          {dup && <div className="alert alert-danger border-2 border-dark fw-bold mt-3 mb-0" role="alert"><i className="bi bi-exclamation-triangle-fill me-1" />เลข {lucky} มีคนใช้แล้ว</div>}
          <div className="d-flex gap-2 mt-3">
            <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => setStep(1)}><i className="bi bi-arrow-left" /> ชื่อ</button>
            <button type="button" className="btn btn-pop btn-lg flex-grow-1" disabled={!ready2 || dup} onClick={() => setAsk(true)}>ตกลง</button>
          </div>
        </>
      )}
      <p className="small text-center mt-3 mb-0">งาน {event.id}{auth?.user && <> · <i className="bi bi-slack" /> {auth.user.name} {onLogout && <button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={() => void onLogout()}>ไม่ใช่คุณ?</button>}</>}</p>
      <Modal open={!!dupMsg} onClose={() => setDupMsg(null)} title="เลขนี้มีคนใช้แล้ว"
        footer={<button type="button" className="btn btn-pop btn-lg" onClick={() => { setDupMsg(null); setNum(''); }}>แก้เลข</button>}>
        <div className="text-center"><div className="display-1" aria-hidden>⚠️</div><p className="fs-5 fw-bold mb-0">{dupMsg}</p></div>
      </Modal>
      <Modal open={ask} onClose={() => setAsk(false)} title="เช็กข้อมูลครั้งสุดท้าย"
        footer={<>
          <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => { setAsk(false); if (walk) setStep(1); }}><i className="bi bi-pencil me-1" />แก้ไข</button>
          <button type="button" className="btn btn-pop btn-pop-green btn-lg" disabled={busy} onClick={() => void submit()}>{walkOpen && walk ? (teamMates.length ? 'OK ลงทะเบียน + ประกวดทีม' : 'OK ลงทะเบียน + ประกวด') : 'OK ลงทะเบียน'}</button>
        </>}>
        {isLucky(lucky) && <LuckyCard m={{ ...who, lucky }} walk={walkOpen && walk} caption={committee ? '🏅 กรรมการ (โหวต +10)' : undefined} />}
        {walkOpen && walk && (
          <div className="alert alert-warning border-2 border-dark mt-3 mb-0">
            <div className="fw-bold fs-5"><span aria-hidden>{teamMates.length ? '👯' : '👑'}</span> ต้องการเข้าร่วมการประกวด Fashion Walk {teamMates.length ? 'เป็นทีม' : ''} ใช่ไหม?</div>
            {teamMates.length > 0 && <div className="small fw-semibold">ทีม {teamMates.length + 1} คน: {[who.nick, ...teamMates.map((m) => roster.find((p) => p.id === m)?.nick ?? '')].filter(Boolean).join(' · ')}</div>}
            <div className="small">ผู้ประกวดลงคะแนนโหวตไม่ได้ · ไม่ประกวดแล้ว กด &quot;แก้ไข&quot; แล้วเอาติ๊กออก</div>
          </div>
        )}
        <p className="small mt-3 mb-0">ชื่อและเลขต้องตรงกับการ์ดในมือ — กด OK แล้วแก้เองไม่ได้ (แจ้ง host ให้แก้แทน)</p>
      </Modal>
    </div>
  );
}
