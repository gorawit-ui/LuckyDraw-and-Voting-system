'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import ConnBanner from '@/components/ConnBanner';
import HostGate from '@/components/event/HostGate';
import Modal from '@/components/vote/Modal';
import Toast from '@/components/vote/Toast';
import GiftGrid from '@/components/wheel/GiftGrid';
import SyncWheel from '@/components/wheel/SyncWheel';
import { burst, playTick } from '@/lib/fx';
import type { Result } from '@/lib/shared/result';
import { MASCOT } from '@/lib/site';
import { useNow, useToast } from '@/lib/vote/hooks';
import { GIFT_MS, giftsLeft, SPIN_MS, wheelPhase, wheelPool } from '@/lib/wheel/logic';
import { useWheel, wheelApi } from '@/lib/wheel/store';
import type { Gift, WheelState } from '@/lib/wheel/types';

const SHEET_LABEL: Record<string, [string, string]> = {
  none: ['ยังไม่ส่ง', 'text-bg-light'], sent: ['ส่งเข้าชีทแล้ว', 'text-bg-success'],
  local: ['ยังไม่ตั้งค่าชีท', 'text-bg-warning'], failed: ['ส่งไม่สำเร็จ', 'text-bg-danger'],
};
const loadSound = () => { try { return localStorage.getItem('oc_wheel_sound') !== 'false'; } catch { return true; } };

/**
 * วงล้อคู่ — หน้า host (ถือ iPad เดินทั่วห้อง) · PRODUCT.md D11
 * วงชื่อ = คนที่ลงทะเบียน (server สุ่ม) → ผู้โชคดีแตะเลือกของเองบน iPad · จอเวที (/lucky/wheel/stage) แสดงตาม
 */
export default function WheelGame() {
  return <HostGate title="วงล้อของขวัญบริษัท (host)"><Inner /></HostGate>;
}

function Inner() {
  const { ready, state, event, conn } = useWheel();
  const [toast, show] = useToast();
  const [sound, setSound] = useState(true);
  const [ask, setAsk] = useState<Gift | null>(null);
  const [busy, setBusy] = useState(false);
  const now = useNow(200);
  useEffect(() => setSound(loadSound()), []);
  const run = useCallback(async (p: Promise<Result>) => { const r = await p; if (r.ok) { if (r.msg) show(r.msg); } else show(r.error); return r; }, [show]);

  const spin = state?.spin ?? null;
  const phase = wheelPhase(spin, now);
  const primary = useCallback(async () => {
    if (!state || busy) return;
    setBusy(true);
    if (phase === 'idle') await run(wheelApi.spin());
    else if (phase === 'name' && state.mode === 'random') await award(wheelApi.stopGift());
    else if (phase === 'done') await run(wheelApi.next());
    setBusy(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, phase, busy]);
  /** ได้ของแล้ว → ส่งเข้าชีท (เครื่อง host เครื่องเดียวที่ส่ง) */
  const award = async (p: Promise<Result>) => {
    const r = await run(p);
    if (r.ok) setTimeout(() => { const w = latestWin(); if (w) void wheelApi.sendSheet(w).then((x) => { if (!x.ok) show(x.error); }); }, 50);
    return r;
  };
  const latestWin = () => stateRef.current?.wins[stateRef.current.wins.length - 1] ?? null;
  const stateRef = useStateRef(state);

  // รีโมตพรีเซนต์ / คีย์บอร์ด: Space · Enter · → · PageDown = ปุ่มหลัก
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('textarea,input,button,summary,a,select')) return;
      if ([' ', 'Enter', 'ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); void primary(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [primary]);

  if (!ready || !state) return <main className="container py-5 text-center text-cream"><div className="spinner-border" /></main>;
  const pool = wheelPool(state, event);
  const left = giftsLeft(state);
  const p = spin ? spin.pool[spin.index] : null;
  const win = spin?.winId ? state.wins.find((w) => w.id === spin.winId) ?? null : null;
  const usingEvent = !!event?.attendees.length;
  const status =
    phase === 'idle' ? (!pool.length ? 'ไม่มีรายชื่อเหลือ' : !left.length ? 'ของรางวัลหมดแล้ว' : `พร้อมหมุน · ลุ้น ${pool.length} คน · ของ ${left.length} ชิ้น`)
    : phase === 'spinning' ? 'กำลังหมุน…'
    : phase === 'name' ? (state.mode === 'pick' ? 'ให้ผู้โชคดีแตะเลือกของรางวัล' : 'กดหยุดวงล้อของรางวัล')
    : phase === 'gift' ? 'กำลังหน่วง…' : 'ยินดีด้วย! 🎉';

  return (
    <main className="wheel-page container-xxl py-3 py-md-4">
      <ConnBanner conn={conn} host />
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <h1 className="display-pop mb-0 me-auto d-flex align-items-center gap-2" style={{ fontSize: 'clamp(1.8rem, 5vw, 3rem)' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={MASCOT(phase === 'done' ? 'winner' : phase === 'name' || phase === 'gift' ? 'nervous' : 'wheel')} alt="" width={720} height={720} className="wheel-mascot" />
          วงล้อของขวัญบริษัท
        </h1>
        <span className="chip-pop" role="status" aria-live="polite">{status}</span>
        <button type="button" className="btn btn-pop btn-pop-cream btn-sm" aria-pressed={sound} title="เสียงเข็ม"
          onClick={() => { const v = !sound; setSound(v); try { localStorage.setItem('oc_wheel_sound', String(v)); } catch { /* */ } if (v) playTick(); }}>
          <i className={`bi ${sound ? 'bi-volume-up-fill' : 'bi-volume-mute-fill'}`} /><span className="visually-hidden">เสียง</span>
        </button>
        <Link href="/lucky/wheel/stage" target="_blank" className="btn btn-sm btn-pop"><i className="bi bi-easel me-1" />เปิดจอเวที</Link>
      </div>

      <div className="row g-3 g-lg-4">
        <div className="col-12 col-md-6">
          <section className="card-pop wheel-card h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h4 mb-0"><i className="bi bi-person-fill me-2" />ผู้โชคดี</h2>
              <span className="chip-pop">ลุ้น {pool.length} คน</span>
            </div>
            <SyncWheel label="วงล้อผู้โชคดี" sound={sound} idleItems={pool.map((x) => x.label)}
              target={spin ? { id: spin.id, items: spin.pool.map((x) => x.label), index: spin.index, endAt: spin.startAt + SPIN_MS } : null}
              onLanded={() => burst(80)} />
            <div className="wheel-result" aria-live="polite">
              <div className="small fw-semibold opacity-75">ผู้โชคดี</div>
              <div className={`wheel-result-val ${p && phase !== 'spinning' ? 'is-on' : ''}`}>{p && phase !== 'spinning' ? p.label : '— — —'}</div>
            </div>
          </section>
        </div>
        <div className="col-12 col-md-6">
          <section className="card-pop wheel-card h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h4 mb-0"><i className="bi bi-gift-fill me-2" />ของรางวัล</h2>
              <span className="chip-pop">เหลือ {left.length} ชิ้น</span>
            </div>
            {state.mode === 'random' ? (
              <>
                <SyncWheel label="วงล้อของรางวัล" sound={sound} idleItems={left.map((g) => g.name)} free={phase === 'name'}
                  target={spin?.giftPool && spin.giftIndex != null && spin.giftAt != null
                    ? { id: spin.id + ':g', items: spin.giftPool.map((g) => g.name), index: spin.giftIndex, endAt: spin.giftAt + GIFT_MS } : null}
                  onLanded={() => { burst(170); setTimeout(() => burst(90), 420); }} />
                <div className="wheel-result"><div className="small fw-semibold opacity-75">ของรางวัลที่ได้</div>
                  <div className={`wheel-result-val ${phase === 'done' && win ? 'is-on' : ''}`}>{phase === 'done' && win ? win.giftName : '— — —'}</div></div>
              </>
            ) : phase === 'done' && win ? (
              <div className="win-banner py-4">
                <div className="who">{win.name}</div>
                <div className="fw-bold my-2">ได้รับ</div>
                <div className="gift">🎁 {win.giftName}</div>
              </div>
            ) : (
              <>
                {phase === 'name' && p && <p className="fw-bold mb-2"><i className="bi bi-hand-index-thumb me-1" />{p.label} — แตะของที่อยากได้ได้เลย</p>}
                <GiftGrid gifts={state.gifts} active={phase === 'name'} onPick={(g) => setAsk(g)} />
              </>
            )}
          </section>
        </div>
      </div>

      <div className="d-flex flex-wrap justify-content-center gap-3 my-4">
        {(phase === 'idle' || phase === 'spinning') && (
          <button type="button" className="btn btn-pop btn-lg wheel-cta" onClick={() => void primary()} disabled={phase !== 'idle' || busy || !pool.length || !left.length}>
            <i className="bi bi-play-fill me-1" />{phase === 'spinning' ? 'กำลังหมุน…' : 'หมุนเลย ลุ้นกัน'}
          </button>
        )}
        {phase === 'name' && state.mode === 'random' && (
          <button type="button" className="btn btn-pop btn-pop-red btn-lg wheel-cta" onClick={() => void primary()} disabled={busy}>
            <i className="bi bi-stop-fill me-1" />หยุดเลย ตรงนี้แหละ
          </button>
        )}
        {phase === 'name' && (
          <button type="button" className="btn btn-pop btn-pop-cream btn-lg" onClick={() => { if (confirm(`${p?.label} ไม่อยู่? ข้ามแล้วหมุนใหม่`)) void run(wheelApi.skip()); }}>
            <i className="bi bi-person-x me-1" />ไม่อยู่ — ข้าม
          </button>
        )}
        {phase === 'done' && (
          <button type="button" className="btn btn-pop btn-pop-green btn-lg wheel-cta" onClick={() => void primary()} disabled={busy}>
            <i className="bi bi-arrow-repeat me-1" />หมุนคนต่อไป
          </button>
        )}
      </div>
      <p className="text-center text-cream small fw-semibold mb-4">
        {usingEvent ? <>ชื่อบนวงล้อ = คนที่ลงทะเบียนเข้างาน ({event!.attendees.length} คน) · ได้รางวัลแล้วออกจากวง</> : <>ยังไม่มีใครลงทะเบียน — ใช้รายชื่อสำรองในตั้งค่า</>}
        <span className="d-none d-md-inline"> · Space / Enter / รีโมต = ปุ่มหลัก</span>
      </p>

      <Results state={state} run={run} show={show} />
      <Settings state={state} usingEvent={usingEvent} run={run} disabled={phase !== 'idle'} />

      <Modal open={!!ask} onClose={() => setAsk(null)} title="ยืนยันของรางวัล"
        footer={<>
          <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => setAsk(null)}>เลือกใหม่</button>
          <button type="button" className="btn btn-pop btn-pop-green btn-lg" disabled={busy}
            onClick={() => { const g = ask; setAsk(null); if (g) { setBusy(true); void award(wheelApi.pick(g.id)).finally(() => setBusy(false)); } }}>เอาชิ้นนี้!</button>
        </>}>
        <p className="mb-1">{p?.label}</p>
        <p className="h3 mb-0">🎁 {ask?.name}</p>
      </Modal>
      <Toast msg={toast} />
    </main>
  );
}

function useStateRef<T>(v: T) {
  const [ref] = useState(() => ({ current: v }));
  ref.current = v;
  return ref;
}

function Results({ state, run, show }: { state: WheelState; run: (p: Promise<Result>) => Promise<Result>; show: (m: string) => void }) {
  const wins = [...state.wins].reverse();
  const unsent = state.wins.filter((w) => w.sheet === 'failed' || w.sheet === 'none');
  const csv = () => {
    if (!state.wins.length) return show('ยังไม่มีข้อมูลให้ดาวน์โหลด');
    const rows = [['รอบที่', 'เวลา', 'ผู้โชคดี', 'ของรางวัล'], ...state.wins.map((w) => [w.round, new Date(w.at).toLocaleString('th-TH'), w.name, w.giftName])];
    const text = '﻿' + rows.map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'lucky-wheel.csv'; a.click();
  };
  return (
    <section className="card-pop p-3 p-md-4 mb-4">
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <h2 className="h4 mb-0 me-auto"><i className="bi bi-journal-check me-2" />ผลวงล้อ</h2>
        <span className="chip-pop">{state.wins.length ? `${state.wins.length} รายการ` : 'ยังไม่มีรายการ'}</span>
        {unsent.length > 0 && <button type="button" className="btn btn-pop btn-sm" onClick={() => unsent.forEach((w) => void wheelApi.sendSheet(w))}><i className="bi bi-arrow-repeat me-1" />ส่งเข้าชีทอีกครั้ง ({unsent.length})</button>}
        <button type="button" className="btn btn-pop btn-pop-cream btn-sm" onClick={csv}><i className="bi bi-download me-1" />CSV</button>
        <button type="button" className="btn btn-pop btn-pop-cream btn-sm" disabled={!state.wins.length}
          onClick={() => { const w = state.wins[state.wins.length - 1]; if (w && confirm(`ยกเลิกผลล่าสุด: ${w.name} — ${w.giftName}?\n(คืนของและคืนสิทธิ์)`)) void run(wheelApi.undoLast()); }}>
          <i className="bi bi-arrow-counterclockwise me-1" />ยกเลิกผลล่าสุด
        </button>
      </div>
      {wins.length ? (
        <div className="table-responsive">
          <table className="table table-sm align-middle mb-0 log-table">
            <thead><tr><th>#</th><th>เวลา</th><th>ผู้โชคดี</th><th>ของรางวัล</th><th>ชีท</th></tr></thead>
            <tbody>
              {wins.map((w) => (
                <tr key={w.id}>
                  <td className="fw-bold">{w.round}</td>
                  <td className="text-nowrap">{new Date(w.at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</td>
                  <td>{w.name}</td><td>{w.giftName}</td>
                  <td><span className={`badge rounded-pill border border-dark ${SHEET_LABEL[w.sheet][1]}`}>{SHEET_LABEL[w.sheet][0]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="mb-0 opacity-75">ผลจะบันทึกที่ server ทันทีที่ได้ของ — เน็ตหลุดก็ไม่หาย</p>}
    </section>
  );
}

function Settings({ state, usingEvent, run, disabled }: { state: WheelState; usingEvent: boolean; run: (p: Promise<Result>) => Promise<Result>; disabled: boolean }) {
  const leftNames = giftsLeft(state).map((g) => g.name).join('\n');
  const [gifts, setGifts] = useState(leftNames);
  const [names, setNames] = useState(state.manualNames.join('\n'));
  const [ask, setAsk] = useState(false);
  useEffect(() => setGifts(leftNames), [state.wins.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <details className="card-pop p-3 p-md-4 mb-5 wheel-settings">
      <summary className="h5 mb-0"><i className="bi bi-pencil-square me-2" />ตั้งค่า: ของรางวัล · โหมด · รายชื่อ</summary>
      <fieldset disabled={disabled} className="mt-3">
        <div className="mb-3">
          <div className="fw-bold mb-1">วิธีได้ของรางวัล</div>
          <div className="btn-group" role="group">
            <button type="button" className={`btn btn-pop ${state.mode === 'pick' ? '' : 'btn-pop-cream'}`} aria-pressed={state.mode === 'pick'} onClick={() => void run(wheelApi.setMode('pick'))}>ผู้โชคดีเลือกเอง (iPad)</button>
            <button type="button" className={`btn btn-pop ${state.mode === 'random' ? '' : 'btn-pop-cream'}`} aria-pressed={state.mode === 'random'} onClick={() => void run(wheelApi.setMode('random'))}>สุ่มด้วยวงล้อ</button>
          </div>
        </div>
        <div className="row g-3">
          <div className="col-md-6">
            <label htmlFor="in-gifts" className="form-label fw-bold">ของรางวัลที่ยังเหลือ บรรทัดละชิ้น ({gifts.split('\n').filter((x) => x.trim()).length})</label>
            <textarea id="in-gifts" className="form-control mb-2" rows={9} value={gifts} onChange={(e) => setGifts(e.target.value)} />
            <button type="button" className="btn btn-pop" onClick={() => void run(wheelApi.setGifts(gifts))}><i className="bi bi-save me-1" />บันทึกของรางวัล</button>
            <div className="form-text">ของที่มีคนได้แล้วจะเก็บไว้ในผล ไม่หาย</div>
          </div>
          <div className="col-md-6">
            <label htmlFor="in-names" className="form-label fw-bold">รายชื่อสำรอง (ใช้เมื่อยังไม่มีใครลงทะเบียน)</label>
            <textarea id="in-names" className="form-control mb-2" rows={9} value={names} onChange={(e) => setNames(e.target.value)} disabled={usingEvent} />
            <button type="button" className="btn btn-pop btn-pop-cream" disabled={usingEvent} onClick={() => void run(wheelApi.setManualNames(names))}>บันทึกรายชื่อสำรอง</button>
            <div className="form-text">{usingEvent ? 'ตอนนี้ใช้รายชื่อคนที่ลงทะเบียนเข้างาน' : 'ใส่ชื่อบรรทัดละคน'}</div>
          </div>
        </div>
        <div className="d-flex flex-wrap gap-2 mt-3">
          {state.skipped.length > 0 && <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => void run(wheelApi.unskipAll())}>คืนสิทธิ์คนที่ถูกข้าม ({state.skipped.length})</button>}
          <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => setAsk(true)}><i className="bi bi-trash3 me-1" />ล้างผลวงล้อทั้งหมด</button>
        </div>
      </fieldset>
      <Modal open={ask} onClose={() => setAsk(false)} title="ล้างผลวงล้อ?"
        footer={<><button type="button" className="btn btn-pop btn-pop-cream" onClick={() => setAsk(false)}>ยกเลิก</button>
          <button type="button" className="btn btn-pop btn-pop-red" onClick={() => { setAsk(false); void run(wheelApi.resetResults()); }}>ล้างผล</button></>}>
        คืนของทุกชิ้นและคืนสิทธิ์ทุกคน (ดาวน์โหลด CSV ไว้ก่อน)
      </Modal>
    </details>
  );
}
