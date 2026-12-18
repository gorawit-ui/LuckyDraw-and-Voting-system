'use client';
import { CountdownControl } from '@/components/gacha/Countdown';
import type { Timer } from '@/lib/shared/timer';
import Link from 'next/link';
import NotArrived from '@/components/event/NotArrived';
import { useState } from 'react';
import CapsuleAnim from '@/components/gacha/CapsuleAnim';
import ConnBanner from '@/components/ConnBanner';
import HostGate from '@/components/event/HostGate';
import QrCode, { absUrl } from '@/components/QrCode';
import Modal from '@/components/vote/Modal';
import Toast from '@/components/vote/Toast';
import type { Result } from '@/lib/mock/create-store';
import { animPhase, displayName, labelOf, MIN_MEMBERS, resultRows, verifyUrl } from '@/lib/gacha/logic';
import { gachaApi, useGacha } from '@/lib/gacha/mock-store';
import type { Room } from '@/lib/gacha/types';
import { useNow, useToast } from '@/lib/vote/hooks';

const STEPS: [Room['status'], string][] = [['open', 'รอคนลงทะเบียน'], ['locked', 'ล็อกรายชื่อ + สุ่ม'], ['drawn', 'สุ่มแล้ว']];

export default function GachaHost() {
  return <HostGate title="host จับของขวัญพนักงาน"><Inner /></HostGate>;
}

function Inner() {
  const { ready, room, timer, hostPin, conn } = useGacha();
  const [toast, show] = useToast();
  const run = async (p: Result | Promise<Result>) => { const r = await p; if (r.ok) { if (r.msg) show(r.msg); } else show(r.error); return r; };
  if (!ready || !room) return <main className="container py-5 text-center text-cream"><div className="spinner-border" /></main>;
  return (
    <main className="container-xxl py-3 py-md-4">
      <ConnBanner conn={conn} host />
      <header className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <h1 className="display-pop mb-0 me-auto" style={{ fontSize: 'clamp(1.6rem, 5vw, 2.6rem)' }}>🎁 จับของขวัญพนักงาน · {room.id}</h1>
        <span className="chip-pop" title="PIN ของงาน ใช้เข้าหน้า host ทุกเกม"><i className="bi bi-key-fill" />PIN {hostPin}</span>
        <Link href="/checkin/host" className="btn btn-sm btn-pop btn-pop-cream"><i className="bi bi-person-lines-fill me-1" />ลงทะเบียน / ลงแทน</Link>
        <Link href="/lucky/gacha/stage" target="_blank" className="btn btn-sm btn-pop"><i className="bi bi-easel me-1" />เปิดจอเวที</Link>
      </header>
      <div className="card-pop p-3 mb-3">
        <ol className="stepper">
          {STEPS.map(([s, label], i) => {
            const idx = STEPS.findIndex(([x]) => x === room.status);
            return <li key={s} className={idx > i ? 'done' : idx === i ? 'now' : ''}><span>{i + 1}</span>{label}</li>;
          })}
        </ol>
      </div>
      {room.status === 'drawn' ? <Drawn room={room} run={run} timer={timer} /> : <Setup room={room} run={run} />}
      <Toast msg={toast} />
    </main>
  );
}

type Run = (r: Result | Promise<Result>) => Promise<Result>;

// ---------- เปิดรับ / ล็อก ----------
function Setup({ room, run }: { room: Room; run: Run }) {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const open = room.status === 'open';
  const joinUrl = absUrl('/checkin?from=qr');
  const members = [...room.members].sort((a, b) => a.lucky - b.lucky);
  const doDraw = async () => { setBusy(true); const r = await run(gachaApi.draw()); setBusy(false); setAsk(false); if (r.ok) setTimeout(() => void gachaApi.sendSheet().then((x) => { if (!x.ok) void run(x); }), 300); };
  return (
    <div className="row g-3">
      <div className="col-lg-8">
        <div className="card-pop p-3 p-md-4 mb-3">
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            <h2 className="h4 mb-0 me-auto"><i className="bi bi-people-fill me-2" />{open ? 'ร่วมจับของขวัญ (ทุกคนที่ลงทะเบียน)' : 'รายชื่อที่ล็อกไว้'} <span className="badge text-bg-dark fs-6">{room.members.length} คน</span></h2>
          </div>
          <div className="d-flex flex-wrap gap-2 mb-1 member-chips">
            {members.map((m) => (
              <span key={m.id} className="chip-pop" title={m.full || undefined}>
                {m.by === 'host' && <i className="bi bi-pencil-fill small" title="ทีม GM ลงแทน" />}<b>({m.lucky})</b> {displayName(m)}
              </span>
            ))}
            {!room.members.length && <span className="opacity-75">ยังไม่มีคนลงทะเบียน — ให้ทุกคนหยิบการ์ด Lucky Number แล้วสแกน QR</span>}
          </div>
          {open && <p className="small mt-2 mb-0"><i className="bi bi-info-circle me-1" />ลงแทนคนที่ส่งของขวัญมาแต่ไม่ได้มา ได้ที่ <Link href="/checkin/host">หน้าลงทะเบียน</Link></p>}
        </div>
        {open && <NotArrived />}
      </div>
      <div className="col-lg-4">
        {open ? (
          <div className="card-pop p-3 p-md-4 text-center">
            <h2 className="h5">QR ลงทะเบียน (ลงแล้ว = อยู่ในรอบจับของขวัญ)</h2>
            <QrCode text={joinUrl} size={200} className="mx-auto" />
            <p className="small mt-2 text-break">{joinUrl}</p>
            <p className="small fw-semibold">ล็อกแล้ว คนที่มาลงทะเบียนทีหลังจะไม่ได้ร่วมรอบนี้</p>
            <button type="button" className="btn btn-pop btn-lg w-100" disabled={room.members.length < MIN_MEMBERS} onClick={() => run(gachaApi.lock())}>
              <i className="bi bi-lock-fill me-1" />ล็อกรายชื่อต่อหน้าทุกคน
            </button>
            {room.members.length < MIN_MEMBERS && <div className="small mt-2">ต้องมีอย่างน้อย {MIN_MEMBERS} คน</div>}
          </div>
        ) : (
          <div className="card-pop p-3 p-md-4">
            <h2 className="h5"><i className="bi bi-lock-fill me-2" />ล็อกแล้ว {room.members.length} คน</h2>
            <p className="small">ให้ทุกคนดูชื่อตัวเองบนจอเวทีว่าครบไหม ถ้าขาดใคร ปลดล็อกแล้วเพิ่มแทนได้ · ผลมาจาก Lucky Number ที่ทุกคนหยิบเอง ไม่มีใครเลือกผลได้</p>
            <button type="button" className="btn btn-pop btn-pop-green btn-lg w-100 mb-2" onClick={() => setAsk(true)}>
              <i className="bi bi-stars me-1" />สุ่มเลย!
            </button>
            <button type="button" className="btn btn-sm btn-pop btn-pop-cream w-100" onClick={() => run(gachaApi.unlock())}><i className="bi bi-unlock me-1" />ปลดล็อก (แก้รายชื่อ)</button>
          </div>
        )}
      </div>
      <Modal open={ask} onClose={() => setAsk(false)} title="สุ่มครั้งเดียว ไม่สุ่มใหม่"
        footer={<><button type="button" className="btn btn-pop btn-pop-cream" onClick={() => setAsk(false)}>ยังก่อน</button>
          <button type="button" className="btn btn-pop btn-pop-green" disabled={busy} onClick={doDraw}><i className="bi bi-stars me-1" />ยืนยัน สุ่มเลย</button></>}>
        <p>รายชื่อ <b>{room.members.length} คน</b> พร้อม Lucky Number</p>
        <p className="mb-0 small">กดแล้วทุกเครื่องจะเปิดแคปซูลพร้อมกัน (รวมถึงหน้านี้) — ไม่มีใครเห็นผลก่อน</p>
      </Modal>
    </div>
  );
}

// ---------- สุ่มแล้ว ----------
function Drawn({ room, run, timer }: { room: Room; run: Run; timer: Timer | null }) {
  const now = useNow(100);
  const phase = animPhase(room.revealAt, now);
  const [ask, setAsk] = useState(false);
  const rows = resultRows(room);
  const csv = () => {
    const data = [['Lucky Number', 'ชื่อคุณ', 'ทีม', 'ชื่อ-สกุล', 'ได้รับของขวัญจาก (เลข)', 'ได้รับของขวัญจาก', 'ทีม', 'ชื่อ-สกุล'],
      ...rows.map(([m, g]) => [m.lucky, m.nick || m.full, m.team, m.full, g.lucky, g.nick || g.full, g.team, g.full])];
    const text = '﻿' + [`ห้อง ${room.id}`, '', ...data.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = `lucky-draw-${room.id}.csv`; a.click();
  };
  if (phase !== 'done') {
    return (
      <div className="card-pop p-4 text-center mx-auto" style={{ maxWidth: 520 }}>
        <h2 className="h3">{phase === 'waiting' ? 'เตรียมใจไว้ แคปซูลกำลังมา' : 'กำลังเปิดแคปซูลพร้อมกันทุกเครื่อง…'}</h2>
        <CapsuleAnim phase={phase} />
        <p className="mb-0 small">host เห็นผลพร้อมทุกคน ไม่มีตารางผลล่วงหน้า</p>
      </div>
    );
  }
  const sheetLabel = { none: 'ยังไม่ส่ง', sent: 'ส่งเข้าชีทแล้ว', local: 'ยังไม่ตั้งค่าชีท (ใช้ CSV)', failed: 'ส่งไม่สำเร็จ' }[room.sheet];
  return (
    <div className="row g-3">
      <div className="col-lg-8">
        <div className="card-pop p-3 p-md-4">
          <h2 className="h4"><i className="bi bi-table me-2" />ผลจับของขวัญพนักงาน</h2>
          <div className="table-responsive">
            <table className="table table-sm result-table mb-0">
              <thead><tr><th>ชื่อคุณ</th><th>ได้รับของขวัญจาก</th></tr></thead>
              <tbody>
                {rows.map(([m, g]) => (
                  <tr key={m.id}>
                    <td><span className="num">({m.lucky})</span> {displayName(m)}</td>
                    <td><i className="bi bi-gift me-1" /><span className="num">({g.lucky})</span> {displayName(g)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <div className="col-lg-4">
        <CountdownControl timer={timer} run={run} />
        <div className="card-pop p-3 p-md-4 mb-3">
          <h2 className="h5">ตรวจผล / เก็บผล</h2>
          <div className="d-grid gap-2">
            <Link href="/lucky/verify" className="btn btn-pop"><i className="bi bi-shield-check me-1" />ตรวจผลด้วยตัวเอง</Link>
            <button type="button" className="btn btn-pop btn-pop-cream" onClick={csv}><i className="bi bi-download me-1" />ดาวน์โหลด CSV</button>
            <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => navigator.clipboard?.writeText(verifyUrl(window.location.origin, room.members.map(labelOf)))
              .then(() => run({ ok: true, msg: 'คัดลอกลิงก์ตรวจผลแล้ว (มีรายชื่อ+เลขในลิงก์ แชร์ใน Slack ได้)' }), () => run({ ok: false, error: 'คัดลอกไม่ได้' }))}>
              <i className="bi bi-link-45deg me-1" />คัดลอกลิงก์ตรวจผล (แชร์ใน Slack)
            </button>
          </div>
        </div>
        <div className="card-pop p-3 p-md-4">
          <div className="d-flex align-items-center gap-2 mb-2"><span className="me-auto"><i className="bi bi-table me-1" />Google Sheet: <b>{sheetLabel}</b></span>
            {room.sheet !== 'sent' && <button type="button" className="btn btn-sm btn-pop" onClick={() => void run(gachaApi.sendSheet())}>ส่งอีกครั้ง</button>}</div>
          <button type="button" className="btn btn-pop btn-pop-cream w-100" onClick={() => setAsk(true)}><i className="bi bi-plus-circle me-1" />เริ่มรอบใหม่</button>
        </div>
      </div>
      <Modal open={ask} onClose={() => setAsk(false)} title="เริ่มรอบจับของขวัญพนักงานใหม่?"
        footer={<><button type="button" className="btn btn-pop btn-pop-cream" onClick={() => setAsk(false)}>ยกเลิก</button>
          <button type="button" className="btn btn-pop" onClick={() => { setAsk(false); void run(gachaApi.newRound()); }}>เริ่มรอบใหม่</button></>}>
        ผลรอบนี้จะหายจากจอ (ดาวน์โหลด CSV ไว้ก่อน ถ้ายังไม่ได้ส่งเข้าชีท) · การลงทะเบียนยังอยู่ ทุกคนอยู่ในรอบใหม่อัตโนมัติ
      </Modal>
    </div>
  );
}
