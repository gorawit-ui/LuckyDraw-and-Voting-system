'use client';
import { useState } from 'react';
import ConnBanner from '@/components/ConnBanner';
import Toast from '@/components/vote/Toast';
import { eventApi, useEvent } from '@/lib/event/store';
import type { Result } from '@/lib/shared/result';
import { useToast } from '@/lib/vote/hooks';

/**
 * ประตู host — PIN ของงานใช้ร่วมกันทุกหน้า host (ลงทะเบียน · กาชาปอง · วงล้อ · โหวต)
 * เข้าหน้าไหนก่อนก็ได้ ใส่ PIN ครั้งเดียว · Phase 4 แทนด้วย Sign in with Slack + สิทธิ์ host
 */
export default function HostGate({ title, children }: { title: string; children: React.ReactNode }) {
  const { ready, state, isHost, hostPin, conn } = useEvent();
  const [toast, show] = useToast();
  const [p, setP] = useState('');
  const run = async (x: Promise<Result>) => { const r = await x; show(r.ok ? r.msg ?? '' : r.error); };
  if (!ready || !state) return <main className="container py-5 text-center text-cream"><div className="spinner-border" /></main>;
  if (isHost) return <>
    {/* PIN ติดหัวจอทุกหน้า host — ทีมงานหาเจอตลอด (ฟีดแบ็ก 2026-12-08) */}
    <div className="host-pin-bar" role="note">
      <i className="bi bi-key-fill" aria-hidden />
      <span>PIN host <b className="host-pin">{hostPin ?? '••••'}</b></span>
      <span className="d-none d-sm-inline opacity-75">ใช้เข้าหลังบ้านทุกเกม · งาน {state.id}</span>
    </div>
    {children}
  </>;
  return (
    <main className="container py-4" style={{ maxWidth: 620 }}>
      <ConnBanner conn={conn} host />
      <div className="card-pop p-4">
        <h1 className="h3"><i className="bi bi-shield-lock me-2" />{title}</h1>
        <p>งาน <b>{state.id}</b> · ลงทะเบียนแล้ว {state.attendees.length} คน</p>
        <form className="d-flex gap-2 mb-3" onSubmit={(e) => { e.preventDefault(); void run(eventApi.claimHost(p)); }}>
          <input className="form-control" inputMode="numeric" placeholder="PIN ของงาน (4 หลัก)" aria-label="PIN ของงาน" value={p} onChange={(e) => setP(e.target.value)} />
          <button type="submit" className="btn btn-pop text-nowrap">เข้าเป็น host</button>
        </form>
        <button type="button" className="btn btn-pop btn-pop-green w-100" disabled={state.attendees.length > 0}
          onClick={() => void run(eventApi.startEvent())}>
          <i className="bi bi-plus-circle me-1" />เริ่มงานใหม่ (ได้ PIN ใหม่)
        </button>
        <p className="small mt-3 mb-0">
          <i className="bi bi-info-circle me-1" />PIN เดียวใช้ได้ทุกหน้า host ดูได้บนหน้า host ของเครื่องที่เริ่มงาน
          {state.attendees.length > 0 && ' · มีคนลงทะเบียนแล้ว จึงเริ่มงานใหม่ได้เฉพาะ host'}
          {' '}· ของจริงจะเข้าด้วย Slack
        </p>
      </div>
      <Toast msg={toast} />
    </main>
  );
}
