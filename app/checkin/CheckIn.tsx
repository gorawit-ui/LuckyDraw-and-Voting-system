'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import ConnBanner from '@/components/ConnBanner';
import CheckInFlow from '@/components/event/CheckInFlow';
import LuckyCard from '@/components/gacha/LuckyCard';
import Toast from '@/components/vote/Toast';
import { eventApi, useEvent } from '@/lib/event/store';
import { useToast } from '@/lib/vote/hooks';

/** หน้าที่ QR หน้าห้องชี้มา: ลงทะเบียนครั้งเดียว แล้วไปเล่นเกมไหนก็ได้ */
export default function CheckIn() {
  const { ready, state, attendee, removed, conn } = useEvent();
  const [toast, show] = useToast();
  const [moveOpen, setMoveOpen] = useState(false);
  const [code, setCode] = useState('');
  const tried = useRef(false);
  const claim = async (c: string) => { const r = await eventApi.claimMove(c); show(r.ok ? r.msg ?? '' : r.error); if (r.ok) setMoveOpen(false); };
  // QR ย้ายเครื่องจาก host: /checkin?move=123456 → เป็นคนเดิมทันที
  useEffect(() => {
    if (!ready || tried.current) return;
    const c = new URLSearchParams(window.location.search).get('move');
    if (!c) return;
    tried.current = true;
    window.history.replaceState(null, '', '/checkin');
    void claim(c);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ready || !state) return <main className="container py-5 text-center text-cream"><div className="spinner-border" /></main>;
  return (
    <main className="container py-3 py-md-4" style={{ maxWidth: 560 }}>
      <ConnBanner conn={conn} />
      <h1 className="display-pop text-center mb-3" style={{ fontSize: 'clamp(1.8rem, 7vw, 2.8rem)' }}>🎟️ ลงทะเบียน</h1>
      {!attendee ? <>
        <CheckInFlow event={state} removed={removed} show={show} />
        <div className="card-pop p-3 mt-3 small">
          {!moveOpen ? (
            <button type="button" className="btn btn-link text-dark p-0 small" onClick={() => setMoveOpen(true)}>
              <i className="bi bi-phone me-1" />เคยลงทะเบียนแล้วแต่เปลี่ยนเครื่อง? มีรหัสย้ายเครื่องจาก host
            </button>
          ) : (
            <form className="d-flex gap-2" onSubmit={(e) => { e.preventDefault(); void claim(code); }}>
              <input className="form-control text-center fw-bold" inputMode="numeric" placeholder="รหัส 6 หลักจาก host" aria-label="รหัสย้ายเครื่อง"
                value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} autoFocus />
              <button type="submit" className="btn btn-pop text-nowrap" disabled={code.length !== 6}>ย้ายมาเครื่องนี้</button>
            </form>
          )}
        </div>
      </> : (
        <div className="card-pop p-3 p-md-4 text-center">
          <h2 className="h3">ลงทะเบียนแล้ว เก็บการ์ดไว้ให้ดีนะ!</h2>
          <LuckyCard m={attendee} walk={!!attendee.walk} caption={attendee.committee ? '🏅 กรรมการ (โหวต +10)' : 'บัตรของคุณ — ใช้ได้ทุกเกมในงานนี้'} />
          <div className="d-grid gap-2 mt-3">
            <Link href="/lucky/gacha" className="btn btn-pop btn-lg"><i className="bi bi-gift me-1" />จับของขวัญพนักงาน</Link>
            <Link href="/vote" className="btn btn-pop btn-pop-cream btn-lg"><i className="bi bi-heart-fill me-1" />Fashion Vote</Link>
          </div>
          <p className="small mt-3 mb-0">ลุ้นจับของขวัญบริษัทได้เลย — ชื่อคุณอยู่บนวงล้อแล้ว · งาน {state.id}</p>
        </div>
      )}
      <Toast msg={toast} />
    </main>
  );
}
