'use client';
import Link from 'next/link';
import ConnBanner from '@/components/ConnBanner';
import CheckInFlow from '@/components/event/CheckInFlow';
import LuckyCard from '@/components/gacha/LuckyCard';
import Toast from '@/components/vote/Toast';
import { useEvent } from '@/lib/event/store';
import { useToast } from '@/lib/vote/hooks';

/** หน้าที่ QR หน้าห้องชี้มา: ลงทะเบียนครั้งเดียว แล้วไปเล่นเกมไหนก็ได้ */
export default function CheckIn() {
  const { ready, state, attendee, removed, conn } = useEvent();
  const [toast, show] = useToast();
  if (!ready || !state) return <main className="container py-5 text-center text-cream"><div className="spinner-border" /></main>;
  return (
    <main className="container py-3 py-md-4" style={{ maxWidth: 560 }}>
      <ConnBanner conn={conn} />
      <h1 className="display-pop text-center mb-3" style={{ fontSize: 'clamp(1.8rem, 7vw, 2.8rem)' }}>🎟️ ลงทะเบียน</h1>
      {!attendee ? <CheckInFlow event={state} removed={removed} show={show} /> : (
        <div className="card-pop p-3 p-md-4 text-center">
          <h2 className="h3">ลงทะเบียนแล้ว เก็บการ์ดไว้ให้ดีนะ!</h2>
          <LuckyCard m={attendee} caption={attendee.committee ? '🏅 กรรมการ (โหวต +10)' : 'บัตรของคุณ — ใช้ได้ทุกเกมในงานนี้'} />
          <div className="d-grid gap-2 mt-3">
            <Link href="/lucky/gacha" className="btn btn-pop btn-lg"><i className="bi bi-gift me-1" />จับฉลากของขวัญ</Link>
            <Link href="/vote" className="btn btn-pop btn-pop-cream btn-lg"><i className="bi bi-heart-fill me-1" />Fashion Vote</Link>
          </div>
          <p className="small mt-3 mb-0">ลุ้นวงล้อของขวัญบริษัทได้เลย — ชื่อคุณอยู่บนวงล้อแล้ว · งาน {state.id}</p>
        </div>
      )}
      <Toast msg={toast} />
    </main>
  );
}
