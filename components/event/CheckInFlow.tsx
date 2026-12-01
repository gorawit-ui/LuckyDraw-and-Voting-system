'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import LuckyCard from '@/components/gacha/LuckyCard';
import LuckyPad from '@/components/gacha/LuckyPad';
import PersonPicker from '@/components/gacha/PersonPicker';
import Modal from '@/components/vote/Modal';
import { cleanName, isLucky, LUCKY_MAX, LUCKY_MIN } from '@/lib/event/logic';
import { eventApi } from '@/lib/event/store';
import type { EventState, Person } from '@/lib/event/types';
import { MASCOT } from '@/lib/site';

/**
 * ลงทะเบียนเข้างาน (ครั้งเดียว ใช้ทุกเกม — PRODUCT.md D11)
 * 1) หาชื่อ → 2) ใส่ Lucky Number จากการ์ด (+ รหัสกรรมการ ถ้าเป็นกรรมการ) → ยืนยัน [แก้ไข]/[OK]
 */
export default function CheckInFlow({ event, removed, show, title = 'ลงทะเบียนเข้างาน' }: {
  event: EventState; removed?: boolean; show: (m: string) => void; title?: string;
}) {
  const roster = event.roster;
  const [person, setPerson] = useState<Person | null>(null);
  const [typed, setTyped] = useState('');
  const [step, setStep] = useState<1 | 2>(1);
  const [num, setNum] = useState('');
  const [code, setCode] = useState('');
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const taken = useMemo(() => new Set(event.attendees.map((m) => m.personId).filter((x): x is string => !!x)), [event.attendees]);
  const useRoster = roster.length > 0;
  const sending = useRef(false);
  // คนอื่นเลือกชื่อนี้ไปก่อน (ระหว่างที่เรายังกรอกเลข) → ให้เลือกใหม่ (ไม่นับตอนที่เรากำลังส่งเอง)
  useEffect(() => {
    if (person && taken.has(person.id) && !sending.current) { setPerson(null); setStep(1); show('มีคนเลือกชื่อนี้ไปแล้ว — ถ้าเป็นชื่อคุณ แจ้ง host'); }
  }, [person, taken, show]);

  const committee = !!person?.committee;
  const who = person ? { nick: person.nick, full: person.full, team: person.team } : { nick: cleanName(typed), full: '', team: '' };
  const hasName = useRoster ? !!person : !!who.nick;
  const lucky = Number(num);
  const ready2 = isLucky(lucky) && (!committee || code.trim().length >= 4);
  const submit = async () => {
    setBusy(true); sending.current = true;
    const r = await eventApi.checkIn(person?.id ?? null, typed, lucky, code);
    sending.current = false; setBusy(false); setAsk(false);
    if (!r.ok) { show(r.error); setStep(/เลข|รหัส/.test(r.error) ? 2 : 1); }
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
          <p className="text-center small mb-3">ทำครั้งเดียว ใช้ได้ทุกเกม: จับฉลากของขวัญ · วงล้อ · Fashion Vote</p>
          <h3 className="h5">1. หาชื่อของคุณ</h3>
          {useRoster
            ? <PersonPicker roster={roster} taken={taken} value={person} onChange={setPerson} autoFocus />
            : <>
                <label htmlFor="g-name" className="form-label fw-bold">ชื่อของคุณ</label>
                <input id="g-name" className="form-control form-control-lg mb-1" placeholder="เบนซ์ (GM)" value={typed} maxLength={60}
                  onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoFocus />
                <div className="form-text">ใส่ชื่อเล่นและทีม เช่น <b>เบนซ์ (GM)</b> กันชื่อชนกัน</div>
              </>}
          <button type="button" className="btn btn-pop btn-lg w-100 mt-3" disabled={!hasName} onClick={() => setStep(2)}>
            ถัดไป <i className="bi bi-arrow-right" />
          </button>
        </>
      ) : (
        <>
          <h2 className="h3 text-center mb-1">2. ใส่ Lucky Number</h2>
          <p className="text-center small mb-3">เลขบนการ์ดที่หยิบจากหน้าห้อง ({LUCKY_MIN}–{LUCKY_MAX})</p>
          <LuckyPad value={num} onChange={setNum} />
          {committee && (
            <div className="mt-3">
              <label htmlFor="c-code" className="form-label fw-bold"><i className="bi bi-award me-1" />รหัสกรรมการ (ขอจาก host)</label>
              <input id="c-code" className="form-control form-control-lg text-center fw-bold" inputMode="numeric" autoComplete="one-time-code"
                placeholder="6 หลัก" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
              <div className="form-text">ชื่อนี้เป็นกรรมการ (โหวต +10) จึงต้องยืนยันด้วยรหัส</div>
            </div>
          )}
          <div className="d-flex gap-2 mt-3">
            <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => setStep(1)}><i className="bi bi-arrow-left" /> ชื่อ</button>
            <button type="button" className="btn btn-pop btn-lg flex-grow-1" disabled={!ready2} onClick={() => setAsk(true)}>ตกลง</button>
          </div>
        </>
      )}
      <p className="small text-center mt-3 mb-0">งาน {event.id}</p>
      <Modal open={ask} onClose={() => setAsk(false)} title="เช็กข้อมูลครั้งสุดท้าย"
        footer={<>
          <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => setAsk(false)}><i className="bi bi-pencil me-1" />แก้ไข</button>
          <button type="button" className="btn btn-pop btn-pop-green btn-lg" disabled={busy} onClick={() => void submit()}>OK ลงทะเบียน</button>
        </>}>
        {isLucky(lucky) && <LuckyCard m={{ ...who, lucky }} caption={committee ? '🏅 กรรมการ (โหวต +10)' : undefined} />}
        <p className="small mt-3 mb-0">ชื่อและเลขต้องตรงกับการ์ดในมือ — กด OK แล้วแก้เองไม่ได้ (แจ้ง host ให้แก้แทน)</p>
      </Modal>
    </div>
  );
}
