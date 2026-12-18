'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import ConnBanner from '@/components/ConnBanner';
import HostGate from '@/components/event/HostGate';
import PersonPicker from '@/components/gacha/PersonPicker';
import QrCode, { absUrl } from '@/components/QrCode';
import Modal from '@/components/vote/Modal';
import Toast from '@/components/vote/Toast';
import { displayName, isLucky, LUCKY_MAX, LUCKY_MIN } from '@/lib/event/logic';
import type { Attendee } from '@/lib/event/types';
import { eventApi, useEvent } from '@/lib/event/store';
import type { EventState, Person } from '@/lib/event/types';
import type { Result } from '@/lib/shared/result';
import { useNow, useToast } from '@/lib/vote/hooks';
import NotArrived from '@/components/event/NotArrived';
import { userIdOf } from '@/lib/event/logic';
import { useVote } from '@/lib/vote/mock-store';

type Run = (r: Result | Promise<Result>) => Promise<Result>;

/** หลังบ้านการลงทะเบียน: PIN · QR · ใครมาแล้ว · ลงแทน · รายชื่อพนักงาน */
export default function CheckInHost() {
  return <HostGate title="host ลงทะเบียนเข้างาน"><Inner /></HostGate>;
}

function Inner() {
  const { state, hostPin, conn } = useEvent();
  const [toast, show] = useToast();
  const [ask, setAsk] = useState(false);
  const [edit, setEdit] = useState<string | null>(null);
  const run: Run = async (p) => { const r = await p; show(r.ok ? r.msg ?? '' : r.error); return r; };
  const walkers = useWalkers();
  if (!state) return null;
  const url = absUrl('/checkin?from=qr');
  const people = [...state.attendees].sort((a, b) => a.lucky - b.lucky);
  return (
    <main className="container-xxl py-3 py-md-4">
      <ConnBanner conn={conn} host />
      <header className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <h1 className="display-pop mb-0 me-auto" style={{ fontSize: 'clamp(1.6rem, 5vw, 2.6rem)' }}>🎟️ ลงทะเบียน · {state.id}</h1>
        <span className="chip-pop" title="ใช้เข้าหน้า host ทุกเกมบนเครื่องอื่น"><i className="bi bi-key-fill" />PIN {hostPin}</span>
      </header>
      <div className="row g-3">
        <div className="col-lg-8">
          <div className="card-pop p-3 p-md-4 mb-3">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <h2 className="h4 mb-0 me-auto"><i className="bi bi-people-fill me-2" />ลงทะเบียนแล้ว <span className="badge text-bg-dark fs-6">{people.length} คน</span></h2>
              {state.roster.length > 0 && <button type="button" className="btn btn-sm btn-pop btn-pop-cream" onClick={() => void run(eventApi.demoFill(12))}><i className="bi bi-robot me-1" />เติมคนตัวอย่าง (demo)</button>}
            </div>
            <div className="d-flex flex-wrap gap-2 member-chips">
              {people.map((m) => (
                <button type="button" key={m.id} className="chip-pop chip-btn" title={`${m.full ? m.full + ' · ' : ''}แตะเพื่อย้ายเครื่อง / แก้ไข / ยกเลิก`} onClick={() => setEdit(m.id)}>
                  {m.by === 'host' && <i className="bi bi-person-fill-add small" title="ทีม GM ลงแทน" />}
                  {m.committee && <i className="bi bi-award-fill small" title="กรรมการ" />}
                  {walkers(m) && <span title="ผู้ประกวด Fashion Walk" aria-label="ผู้ประกวด">👑</span>}
                  <b>({m.lucky})</b> {displayName(m)}
                  <i className="bi bi-three-dots-vertical small opacity-50" aria-hidden />
                </button>
              ))}
              {!people.length && <span className="opacity-75">ยังไม่มีใครลงทะเบียน — ให้ทุกคนหยิบการ์ด Lucky Number แล้วสแกน QR</span>}
            </div>
            {people.length > 0 && <p className="small mb-0 mt-2"><i className="bi bi-hand-index me-1" />แตะชื่อเพื่อ <b>ย้ายไปเครื่องใหม่</b> · แก้ชื่อ/เลข · 👑 ลงประกวด · ยกเลิกการลงทะเบียน
              {people.some(walkers) && <> · <b>👑 ผู้ประกวด {people.filter(walkers).length} คน</b></>}</p>}
          </div>
          <NotArrived className="mb-3" open />
          <HostAdd event={state} run={run} />
          <RosterAdmin roster={state.roster} run={run} />
        </div>
        <div className="col-lg-4">
          <div className="card-pop p-3 p-md-4 text-center mb-3">
            <h2 className="h5">QR หน้าห้อง</h2>
            <QrCode text={url} size={200} className="mx-auto" />
            <p className="small mt-2 text-break mb-1">{url}</p>
            <p className="small fw-semibold mb-2">หยิบการ์ด → สแกน → หาชื่อ → ใส่ Lucky Number</p>
            <Link href="/checkin/stage" target="_blank" className="btn btn-pop btn-sm w-100"><i className="bi bi-tv me-1" />เปิดจอ QR บนทีวี</Link>
          </div>
          <div className="card-pop p-3 p-md-4">
            <h2 className="h5">เกมในงานนี้</h2>
            <div className="d-grid gap-2">
              <Link href="/lucky/wheel" className="btn btn-pop"><i className="bi bi-bullseye me-1" />จับของขวัญบริษัท (iPad)</Link>
              <Link href="/lucky/gacha/host" className="btn btn-pop"><i className="bi bi-gift me-1" />host จับของขวัญพนักงาน</Link>
              <Link href="/vote/admin" className="btn btn-pop"><i className="bi bi-heart-fill me-1" />หลังบ้าน Fashion Vote</Link>
            </div>
          </div>
          {/* จบงาน: ล้างข้อมูลของงานนี้ทุกเกมในปุ่มเดียว (ฟีดแบ็ก 2026-12-08) */}
          <div className="card-pop p-3 p-md-4 mt-3 end-event-card">
            <h2 className="h5"><i className="bi bi-flag-fill me-1" />จบงาน</h2>
            <p className="small mb-2">จบงานแล้ว? ดาวน์โหลด CSV ผลแต่ละเกมเก็บไว้ก่อน แล้วกดปุ่มนี้เพื่อล้างข้อมูลทั้งหมด พร้อมเริ่มงานครั้งต่อไป</p>
            <button type="button" className="btn btn-pop btn-pop-red w-100" onClick={() => setAsk(true)}>
              <i className="bi bi-arrow-counterclockwise me-1" />จบงาน · ล้างข้อมูลเริ่มงานใหม่
            </button>
          </div>
        </div>
      </div>
      <Modal open={ask} onClose={() => setAsk(false)} title="จบงานและล้างข้อมูล?"
        footer={<><button type="button" className="btn btn-pop btn-pop-cream" onClick={() => setAsk(false)}>ยกเลิก</button>
          <button type="button" className="btn btn-pop btn-pop-red" onClick={() => { setAsk(false); void run(eventApi.startEvent()); }}>ล้างข้อมูล เริ่มงานใหม่</button></>}>
        <p className="mb-2"><b>จะถูกล้าง:</b> รายชื่อพนักงาน · การลงทะเบียนทั้งหมด · ผลจับของขวัญพนักงาน · ผลจับของขวัญบริษัท · ผู้ประกวดและคะแนน Fashion Vote</p>
        <p className="mb-2"><b>ยังอยู่:</b> รายการของขวัญ (จับของขวัญบริษัท) · ชื่องานโหวต</p>
        <p className="mb-0 small">ได้รหัสงานและ PIN ใหม่ · ย้อนกลับไม่ได้ — ดาวน์โหลด CSV ก่อนถ้ายังไม่ได้เก็บ</p>
      </Modal>
      <ManagePerson event={state} id={edit} onClose={() => setEdit(null)} run={run} contestant={walkers} />
      <Toast msg={toast} />
    </main>
  );
}

/** ทีม GM ลงชื่อแทน: คนที่ส่งของขวัญมาแต่ไม่ได้มา / ไม่ถนัดมือถือ / ไม่มีชื่อในรายชื่อ */
function HostAdd({ event, run }: { event: EventState; run: Run }) {
  const roster = event.roster;
  const [person, setPerson] = useState<Person | null>(null);
  const [typed, setTyped] = useState('');
  const [manual, setManual] = useState(roster.length === 0);
  const [num, setNum] = useState('');
  const [resetKey, setResetKey] = useState(0);
  const taken = useMemo(() => new Set(event.attendees.map((m) => m.personId).filter((x): x is string => !!x)), [event.attendees]);
  const used = new Set(event.attendees.map((m) => m.lucky));
  const n = Number(num);
  const pickFree = () => {
    const free = Array.from({ length: LUCKY_MAX }, (_, i) => LUCKY_MAX - i).filter((x) => !used.has(x));
    if (free.length) setNum(String(free[0]));
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(eventApi.hostCheckIn(manual ? null : person?.id ?? null, typed, isLucky(n) ? n : null)).then((r) => {
      if (r.ok) { setPerson(null); setTyped(''); setNum(''); setResetKey((k) => k + 1); }
    });
  };
  return (
    <form className="card-pop p-3 p-md-4 mb-3" onSubmit={submit}>
      <h2 className="h5"><i className="bi bi-person-plus me-2" />ลงแทน <span className="fw-normal small">(ส่งของขวัญมาแต่ไม่ได้มา · ไม่ถนัดมือถือ)</span></h2>
      <div className="row g-2 align-items-start">
        <div className="col-md-8">
          {manual
            ? <input className="form-control form-control-lg" placeholder="พิมพ์ชื่อ เช่น ป้าแดง (Admin)" value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={60} />
            : <PersonPicker key={resetKey} roster={roster} taken={taken} value={person} onChange={setPerson} id="h-search" />}
          {roster.length > 0 && (
            <button type="button" className="btn btn-sm btn-link text-dark px-0" onClick={() => { setManual(!manual); setPerson(null); }}>
              {manual ? 'เลือกจากรายชื่อพนักงาน' : 'ไม่มีในรายชื่อ? พิมพ์ชื่อเอง'}
            </button>
          )}
        </div>
        <div className="col-6 col-md-2">
          <input className="form-control form-control-lg text-center fw-bold" inputMode="numeric" placeholder="เลข" aria-label={`Lucky Number ${LUCKY_MIN}–${LUCKY_MAX}`}
            value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, '').slice(0, 3))} />
          <button type="button" className="btn btn-sm btn-link text-dark px-0" onClick={pickFree}>ใช้เลขว่าง</button>
        </div>
        <div className="col-6 col-md-2">
          <button type="submit" className="btn btn-pop btn-lg w-100" disabled={!(manual ? typed.trim() : person) || !isLucky(n)}>เพิ่ม</button>
        </div>
      </div>
      <div className="form-text">หยิบการ์ดให้เขา 1 ใบแล้วใส่เลขนั้น (เก็บการ์ดไว้กับของขวัญ) หรือกด &quot;ใช้เลขว่าง&quot; · กรรมการที่ลงแทนไม่ต้องใช้รหัส</div>
    </form>
  );
}

/** หลังบ้าน: รายชื่อพนักงาน (วางจาก Excel/Google Sheet) — ใช้ทั้งงาน */
function RosterAdmin({ roster, run }: { roster: Person[]; run: Run }) {
  const [text, setText] = useState('');
  const [openBox, setOpenBox] = useState(false);
  const committee = roster.filter((p) => p.committee);
  return (
    <div className="card-pop p-3 p-md-4">
      <div className="d-flex flex-wrap align-items-center gap-2">
        <h2 className="h5 mb-0 me-auto"><i className="bi bi-person-lines-fill me-2" />รายชื่อพนักงาน <span className="badge text-bg-dark">{roster.length} คน</span>
          {' '}<span className="badge text-bg-warning border border-dark">กรรมการ {committee.length}</span></h2>
        <button type="button" className="btn btn-sm btn-pop btn-pop-cream" onClick={() => setOpenBox(!openBox)}>{openBox ? 'ปิด' : 'แก้รายชื่อ'}</button>
      </div>
      {!roster.length && <p className="small mt-2 mb-0">ยังไม่มีรายชื่อ — ผู้ลงทะเบียนจะพิมพ์ชื่อเองแทนการค้นหา (ไม่มีกรรมการ)</p>}
      {committee.length > 0 && <p className="small mt-2 mb-0">กรรมการ: {committee.map((p) => displayName(p)).join(' · ')}</p>}
      {openBox && (
        <div className="mt-3">
          <label htmlFor="roster" className="form-label small fw-bold">วางจาก Excel / Google Sheet: <u>ชื่อ-สกุล · ชื่อเล่น · แผนก · กรรมการ · อีเมล</u> (แถวละคน คอลัมน์กรรมการใส่ ✓ หรือ Y · อีเมลไม่บังคับ ใส่ไว้เพื่อจับคู่กับบัญชี Slack)</label>
          <textarea id="roster" className="form-control mb-2" rows={6} placeholder={'ธนพล ใจดี\tเบนซ์\tGM\tY\nปิยะพร แสงทอง\tป๊อป\tMarketing'} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="d-flex flex-wrap gap-2">
            <button type="button" className="btn btn-pop" disabled={!text.trim()} onClick={() => void run(eventApi.setRoster(text)).then((r) => r.ok && (setText(''), setOpenBox(false)))}>
              <i className="bi bi-save me-1" />บันทึก (แทนรายชื่อเดิม)
            </button>
            <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => void run(eventApi.useSampleRoster())}>ใช้รายชื่อตัวอย่าง</button>
            <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => { if (confirm('ล้างรายชื่อพนักงาน? ผู้ลงทะเบียนจะต้องพิมพ์ชื่อเอง')) void run(eventApi.clearRoster()); }}>ล้างรายชื่อ</button>
          </div>
          <p className="small mt-2 mb-0"><i className="bi bi-info-circle me-1" />demo: ใช้ชื่อสมมติเท่านั้น (ทุกคนที่มีลิงก์เห็นรายชื่อนี้) · ของจริงจะอยู่หลัง Slack login</p>
        </div>
      )}
    </div>
  );
}

/** จัดการคนที่ลงทะเบียนแล้ว: ย้ายไปเครื่องใหม่ (QR/รหัส) · แก้ชื่อหรือเลข · ยกเลิก */
/** ใครเป็นผู้ประกวด Fashion Walk (ติ๊กตอนลงทะเบียน หรืออยู่ในรายชื่อผู้ประกวดของงานโหวต) */
function useWalkers() {
  const ev = useVote().event;
  const ids = useMemo(() => new Set((ev?.contestants ?? []).filter((c) => c.status === 'approved').flatMap((c) => [c.slackId, ...(c.members ?? [])]).filter(Boolean)), [ev]);
  return (a: Attendee) => !!a.walk || ids.has(userIdOf(a));
}

function ManagePerson({ event, id, onClose, run, contestant }: { event: EventState; id: string | null; onClose: () => void; run: Run; contestant: (a: Attendee) => boolean }) {
  const m = event.attendees.find((a) => a.id === id) ?? null;
  const [move, setMove] = useState<{ code: string; exp: number } | null>(null);
  const [tab, setTab] = useState<'move' | 'edit'>('move');
  const [person, setPerson] = useState<Person | null>(null);
  const [typed, setTyped] = useState('');
  const [num, setNum] = useState('');
  const now = useNow(1000);
  const [lastId, setLastId] = useState<string | null>(null);
  if (id !== lastId) { setLastId(id); setMove(null); setTab('move'); setPerson(null); setTyped(''); setNum(m ? String(m.lucky) : ''); }
  const taken = useMemo(() => new Set(event.attendees.filter((a) => a.id !== id).map((a) => a.personId).filter((x): x is string => !!x)), [event.attendees, id]);
  if (!m) return null;
  const n = Number(num);
  const left = move ? Math.max(0, Math.ceil((move.exp - now) / 1000)) : 0;
  const makeCode = async () => {
    const r = await eventApi.hostMoveCode(m.id);
    if (r.ok && r.data?.moveCode) setMove({ code: r.data.moveCode, exp: Number(r.data.exp) });
    else await run(r);
  };
  const save = async () => {
    const r = await run(eventApi.hostEdit(m.id, person?.id ?? null, person ? '' : typed, n));
    if (r.ok) onClose();
  };
  return (
    <Modal open={!!id} onClose={onClose} title={`(${m.lucky}) ${displayName(m)}`}>
      <div className="btn-group w-100 mb-3" role="tablist">
        <button type="button" className={`btn btn-pop ${tab === 'move' ? '' : 'btn-pop-cream'}`} onClick={() => setTab('move')}><i className="bi bi-phone me-1" />ย้ายไปเครื่องใหม่</button>
        <button type="button" className={`btn btn-pop ${tab === 'edit' ? '' : 'btn-pop-cream'}`} onClick={() => setTab('edit')}><i className="bi bi-pencil me-1" />แก้ชื่อ/เลข</button>
      </div>
      {tab === 'move' ? (
        <div className="text-center">
          <p className="small mb-2">เปลี่ยนมือถือ / ลบประวัติเบราว์เซอร์ / เปิดเครื่องอื่น → ให้เครื่องใหม่สแกน QR นี้ เป็นคนเดิมทันที ข้อมูลทุกเกมอยู่ครบ ไม่ต้องลงทะเบียนใหม่</p>
          {!move || left <= 0 ? (
            <button type="button" className="btn btn-pop btn-lg" onClick={() => void makeCode()}><i className="bi bi-qr-code me-1" />{move ? 'รหัสหมดอายุ · สร้างใหม่' : 'สร้าง QR ย้ายเครื่อง'}</button>
          ) : (
            <>
              <QrCode text={absUrl(`/checkin?move=${move.code}&from=qr`)} size={200} className="mx-auto" />
              <div className="move-code mt-2" aria-label="รหัสย้ายเครื่อง">{move.code}</div>
              <p className="small mb-0">สแกนไม่ได้? เปิด <b>{absUrl('/checkin')}</b> แล้วกด &quot;มีรหัสย้ายเครื่อง&quot; · ใช้ได้ครั้งเดียว · เหลือ {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>
            </>
          )}
        </div>
      ) : (
        <div>
          <label className="form-label fw-bold" htmlFor="e-search">ชื่อ (เว้นว่าง = ชื่อเดิม)</label>
          {event.roster.length
            ? <PersonPicker roster={event.roster} taken={taken} value={person} onChange={setPerson} id="e-search" />
            : <input className="form-control" placeholder={displayName(m)} value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={60} />}
          <label className="form-label fw-bold mt-3" htmlFor="e-num">Lucky Number</label>
          <input id="e-num" className="form-control form-control-lg text-center fw-bold" inputMode="numeric" value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, '').slice(0, 3))} />
          <div className="form-text">แก้ให้ตรงกับการ์ดในมือ · ถ้าจับของขวัญพนักงานล็อกรายชื่อไปแล้ว ผลรอบนั้นยังใช้ชื่อ/เลขเดิม</div>
          <button type="button" className="btn btn-pop btn-pop-green w-100 mt-3" disabled={!isLucky(n)} onClick={() => void save()}>บันทึก</button>
        </div>
      )}
      <hr />
      <button type="button" className={`btn btn-sm btn-pop w-100 mb-2 ${m.walk ? 'btn-pop-cream' : ''}`} onClick={() => void run(eventApi.hostSetWalk(m.id, !m.walk))}>
        <span className="me-1" aria-hidden>👑</span>{m.walk ? 'เอาออกจากผู้ประกวด Fashion Walk' : 'ลงประกวด Fashion Walk (เดี่ยว)'}
      </button>
      {!m.walk && contestant(m) && <p className="small mb-2">คนนี้อยู่ในรายชื่อผู้ประกวดแล้ว (สมัครจากหน้าโหวต/ทีม) — จัดการที่หลังบ้าน Fashion Vote</p>}
      <button type="button" className="btn btn-sm btn-pop btn-pop-red w-100"
        onClick={() => { if (confirm(`ยกเลิกการลงทะเบียน ${displayName(m)}? (ลงทะเบียนใหม่ได้)`)) void run(eventApi.hostRemove(m.id)).then((r) => r.ok && onClose()); }}>
        <i className="bi bi-x-circle me-1" />ยกเลิกการลงทะเบียน
      </button>
    </Modal>
  );
}
