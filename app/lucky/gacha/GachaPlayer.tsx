'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import ConnBanner from '@/components/ConnBanner';
import CheckInFlow from '@/components/event/CheckInFlow';
import CapsuleAnim from '@/components/gacha/CapsuleAnim';
import LuckyCard from '@/components/gacha/LuckyCard';
import Toast from '@/components/vote/Toast';
import { useEvent } from '@/lib/event/store';
import { burst } from '@/lib/fx';
import { animPhase, giftFrom } from '@/lib/gacha/logic';
import { useGacha } from '@/lib/gacha/mock-store';
import { MASCOT } from '@/lib/site';
import { useNow, useToast } from '@/lib/vote/hooks';

/**
 * มือถือพนักงาน (PRODUCT.md D10/D11): ลงทะเบียนเข้างาน (ครั้งเดียว) = อยู่ในห้องจับฉลากแล้ว → ตู้เขย่ารอ
 * → ทุกเครื่องเปิดแคปซูลพร้อมกัน → "คุณได้ของขวัญจากเพื่อนคนนี้"
 */
export default function GachaPlayer() {
  const { ready, room, member, me, lateForRound, conn } = useGacha();
  const ev = useEvent();
  const [toast, show] = useToast();
  const now = useNow(100);
  const phase = animPhase(room?.revealAt ?? null, now);
  const fired = useRef(false);
  useEffect(() => {
    if (phase === 'done' && member && !fired.current) { fired.current = true; burst(160); setTimeout(() => burst(100), 400); }
    if (phase === 'waiting') fired.current = false;
  }, [phase, member]);

  if (!ready || !ev.state) return <main className="container py-5 text-center text-cream"><div className="spinner-border" /></main>;
  const from = room && member ? giftFrom(room, member) : null;
  const inRoom = !!room && !!me && room.status === 'open';

  return (
    <main className="container py-3 py-md-4" style={{ maxWidth: 560 }}>
      <ConnBanner conn={conn} />
      <h1 className="display-pop text-center mb-3" style={{ fontSize: 'clamp(1.8rem, 7vw, 2.8rem)' }}>🎁 จับของขวัญพนักงาน</h1>

      {!me && room?.status !== 'drawn' && <CheckInFlow event={ev.state} removed={ev.removed} show={show} title="ลงทะเบียนเพื่อร่วมจับของขวัญพนักงาน" />}

      {me && (inRoom || (member && room?.status === 'locked')) && (
        <div className="card-pop p-3 p-md-4 text-center">
          <h2 className="h3 mb-1">{room!.status === 'open' ? 'อยู่ในห้องแล้ว รอลุ้นกัน!' : 'ล็อกรายชื่อแล้ว ใกล้สุ่มแล้ว!'}</h2>
          <p className="fw-semibold mb-3">ร่วมจับของขวัญ {room!.members.length} คน · เก็บการ์ดไว้ให้ดีนะ</p>
          <LuckyCard m={me} caption="บัตรของคุณ" />
          <div className="gacha-anim-sm"><CapsuleAnim phase="waiting" idle /></div>
          <p className="small mt-3 mb-0">รอบ {room!.id} · สุ่มครั้งเดียว ทุกเครื่องเปิดผลพร้อมกัน</p>
        </div>
      )}

      {lateForRound && !member && (
        <Card mascot="sad" title="ไม่ทันรอบจับของขวัญพนักงาน" text="คุณลงทะเบียนเข้างานแล้ว (ยังโหวตและลุ้นจับของขวัญบริษัทได้) แต่รอบนี้ล็อกรายชื่อไปแล้ว ติดต่อทีม GM ที่โต๊ะ">
          <Link href="/vote" className="btn btn-pop">ไป Fashion Vote</Link>
        </Card>
      )}

      {room && room.status === 'drawn' && member && (
        <div className="card-pop p-3 p-md-4 text-center">
          <h2 className="h3">{phase === 'done' ? 'แต่นแต๊น! จับได้…' : phase === 'waiting' ? 'เตรียมใจไว้ แคปซูลกำลังมา' : 'กำลังหมุน…'}</h2>
          {phase !== 'done' && <CapsuleAnim phase={phase} />}
          {phase === 'done' && from ? (
            <div className="gacha-result">
              <LuckyCard m={from} callout={<><span>🎁 คุณได้ของขวัญ</span> <span>จากเพื่อนคนนี้</span><br /><span>เดินไปรับของ</span><span>จากเพื่อนได้เลย!</span></>} />
              <p className="small mt-3 mb-2">คุณคือ ({member.lucky}) {member.nick || member.full} · ผลทั้งหมดอยู่บนจอเวที</p>
              <Link href="/lucky/verify" className="btn btn-sm btn-pop btn-pop-cream"><i className="bi bi-shield-check me-1" />ตรวจผลด้วยตัวเอง</Link>
            </div>
          ) : phase !== 'done' && <p className="fw-bold mb-0">ทุกเครื่องเปิดผลพร้อมกัน รวมถึง host</p>}
        </div>
      )}

      {room && room.status === 'drawn' && !member && !lateForRound && (
        <Card mascot="judge" title="รอบนี้สุ่มแล้ว" text="ผลทั้งหมดอยู่บนจอเวที ตรวจผลด้วยตัวเองได้">
          <Link href="/lucky/verify" className="btn btn-pop"><i className="bi bi-shield-check me-1" />ตรวจผลด้วยตัวเอง</Link>
        </Card>
      )}
      <Toast msg={toast} />
    </main>
  );
}

function Card({ mascot, title, text, children }: { mascot: Parameters<typeof MASCOT>[0]; title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="card-pop p-4 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={MASCOT(mascot)} alt="" width={720} height={720} style={{ width: 140, height: 'auto' }} />
      <h2 className="h3 mt-2">{title}</h2>
      <p>{text}</p>
      {children}
    </div>
  );
}
