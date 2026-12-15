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
import { giftsBySize, giftsLeft, selectedGift, SPIN_MS, wheelPhase, wheelPool } from '@/lib/wheel/logic';
import { useWheel, wheelApi } from '@/lib/wheel/store';
import type { WheelState } from '@/lib/wheel/types';

const SHEET_LABEL: Record<string, [string, string]> = {
  none: ['ยังไม่ส่ง', 'text-bg-light'], sent: ['ส่งเข้าชีทแล้ว', 'text-bg-success'],
  local: ['ยังไม่ตั้งค่าชีท', 'text-bg-warning'], failed: ['ส่งไม่สำเร็จ', 'text-bg-danger'],
};
const loadSound = () => { try { return localStorage.getItem('oc_wheel_sound') !== 'false'; } catch { return true; } };

/**
 * วงล้อคู่ — หน้า host (ถือ iPad เดินทั่วห้อง) · PRODUCT.md D11 + ฟีดแบ็ก 2026-12-08
 * host แตะเลือกของขวัญก่อน → กดหมุน → วงชื่อ (คนที่ลงทะเบียน, server สุ่ม) หยุดที่ใคร คนนั้นได้ของชิ้นนั้น
 * จอเวที (/lucky/wheel/stage) แสดงตาม
 */
export default function WheelGame() {
  return <HostGate title="จับของขวัญบริษัท (host)"><Inner /></HostGate>;
}

function Inner() {
  const { ready, state, event, conn } = useWheel();
  const [toast, show] = useToast();
  const [sound, setSound] = useState(true);
  const [busy, setBusy] = useState(false);
  const now = useNow(200);
  useEffect(() => setSound(loadSound()), []);
  const run = useCallback(async (p: Promise<Result>) => { const r = await p; if (r.ok) { if (r.msg) show(r.msg); } else show(r.error); return r; }, [show]);

  const spin = state?.spin ?? null;
  const phase = wheelPhase(spin, now);
  const win = spin ? state?.wins.find((w) => w.id === spin.winId) ?? null : null;
  const chosen = state ? selectedGift(state) : null;
  /** รับของแล้ว → ส่งผลเข้าชีท (เครื่อง host เครื่องเดียวที่ส่ง) แล้วเคลียร์ไปชิ้นต่อไป */
  const confirmWin = useCallback(async () => {
    const w = win;
    const r = await run(wheelApi.next());
    if (r.ok && w && w.sheet === 'none') void wheelApi.sendSheet(w).then((x) => { if (!x.ok) show(x.error); });
  }, [win, run, show]);
  const primary = useCallback(async () => {
    if (!state || busy) return;
    setBusy(true);
    if (phase === 'idle' && chosen) await run(wheelApi.spin());
    else if (phase === 'done') await confirmWin();
    setBusy(false);
  }, [state, phase, busy, chosen, run, confirmWin]);

  /** แตะที่วงล้อ = หมุน (เฉพาะตอนพร้อม) · ยังไม่เลือกของ = บอกให้เลือกก่อน */
  const tapWheel = useCallback(() => {
    if (!state || busy || phase !== 'idle') return;
    if (!chosen) return show('เลือกของขวัญก่อน แล้วแตะวงล้อเพื่อหมุน');
    void primary();
  }, [state, busy, phase, chosen, primary, show]);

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
  const usingEvent = !!event?.attendees.length;
  const status =
    phase === 'idle' ? (!pool.length ? 'ไม่มีรายชื่อเหลือ' : !left.length ? 'ของรางวัลหมดแล้ว' : !chosen ? `แตะเลือกของขวัญก่อน · ลุ้น ${pool.length} คน` : 'พร้อมหมุน')
    : phase === 'spinning' ? 'กำลังหมุน…' : 'ยินดีด้วย! 🎉';

  return (
    <main className="wheel-page container-xxl py-3 py-md-4">
      <ConnBanner conn={conn} host />
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <h1 className="display-pop mb-0 me-auto d-flex align-items-center gap-2" style={{ fontSize: 'clamp(1.8rem, 5vw, 3rem)' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={MASCOT(phase === 'done' ? 'winner' : phase === 'spinning' ? 'nervous' : 'wheel')} alt="" width={720} height={720} className="wheel-mascot" />
          จับของขวัญบริษัท
        </h1>
        <span className="chip-pop" role="status" aria-live="polite">{status}</span>
        <button type="button" className="btn btn-pop btn-pop-cream btn-sm" aria-pressed={sound} title="เสียงเข็ม"
          onClick={() => { const v = !sound; setSound(v); try { localStorage.setItem('oc_wheel_sound', String(v)); } catch { /* */ } if (v) playTick(); }}>
          <i className={`bi ${sound ? 'bi-volume-up-fill' : 'bi-volume-mute-fill'}`} /><span className="visually-hidden">เสียง</span>
        </button>
        <Link href="/lucky/wheel/stage" target="_blank" className="btn btn-sm btn-pop"><i className="bi bi-easel me-1" />เปิดจอเวที</Link>
      </div>

      <div className="row g-3 g-lg-4">
        <div className="col-12 col-md-6 order-md-2">
          <section className="card-pop wheel-card h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h4 mb-0"><i className="bi bi-gift-fill me-2" />1 · เลือกของขวัญ</h2>
              <span className="chip-pop">เหลือ {left.length} ชิ้น</span>
            </div>
            {phase !== 'idle' && spin ? (
              <div className="win-banner py-4">
                {phase === 'done' && win ? <>
                  <div className="who">{win.name}</div>
                  <div className="fw-bold my-2">ได้รับ</div>
                  <div className="gift">🎁 {win.giftName}</div>
                </> : <>
                  <div className="fw-bold mb-2">กำลังลุ้น</div>
                  <div className="gift">🎁 {spin.giftName}</div>
                </>}
              </div>
            ) : (
              <>
                <div className={`gift-chosen ${chosen ? 'is-on' : ''}`} aria-live="polite">
                  {chosen ? <>รอบนี้ลุ้น <b>🎁 {chosen.name}</b></> : <><i className="bi bi-hand-index-thumb me-1" />แตะของที่จะลุ้นรอบนี้</>}
                </div>
                <GiftGrid gifts={state.gifts} active selectedId={chosen?.id ?? null}
                  onPick={(g) => void run(wheelApi.select(g.id === chosen?.id ? null : g.id))} />
              </>
            )}
          </section>
        </div>
        <div className="col-12 col-md-6 order-md-1">
          <section className="card-pop wheel-card h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h4 mb-0"><i className="bi bi-person-fill me-2" />2 · หมุนหาผู้โชคดี</h2>
              <span className="chip-pop">ลุ้น {pool.length} คน</span>
            </div>
            <SyncWheel label="วงล้อผู้โชคดี" sound={sound} onTap={phase === 'idle' ? tapWheel : undefined} idleItems={pool.map((x) => x.label)}
              target={spin ? { id: spin.id, items: spin.pool.map((x) => x.label), index: spin.index, endAt: spin.startAt + SPIN_MS } : null}
              onLanded={() => { burst(170); setTimeout(() => burst(90), 420); }} />
            {phase === 'idle' && <p className="text-center small fw-bold mt-2 mb-0"><i className="bi bi-hand-index-thumb me-1" />{chosen ? 'แตะที่วงล้อเพื่อหมุนได้เลย' : 'เลือกของขวัญแล้วแตะวงล้อเพื่อหมุน'}</p>}
            <div className="wheel-result" aria-live="polite">
              <div className="small fw-semibold opacity-75">ผู้โชคดี</div>
              <div className={`wheel-result-val ${phase === 'done' && win ? 'is-on' : ''}`}>{phase === 'done' && win ? win.name : '— — —'}</div>
            </div>
          </section>
        </div>
      </div>

      <div className="d-flex flex-wrap justify-content-center gap-3 my-4">
        {phase !== 'done' && (
          <button type="button" className="btn btn-pop btn-lg wheel-cta" onClick={() => void primary()} disabled={phase !== 'idle' || busy || !chosen || !pool.length}>
            <i className="bi bi-play-fill me-1" />{phase === 'spinning' ? 'กำลังหมุน…' : chosen ? 'หมุนเลย ลุ้นกัน' : 'เลือกของขวัญก่อน'}
          </button>
        )}
        {phase === 'done' && win && <>
          <button type="button" className="btn btn-pop btn-pop-cream btn-lg" disabled={busy}
            onClick={() => { if (confirm(`${win.name} ไม่อยู่? ข้ามแล้วหมุนใหม่ (ของชิ้นเดิม)`)) void run(wheelApi.skip()); }}>
            <i className="bi bi-person-x me-1" />ไม่อยู่ — ข้าม
          </button>
          <button type="button" className="btn btn-pop btn-pop-green btn-lg wheel-cta" onClick={() => void primary()} disabled={busy}>
            <i className="bi bi-check2-circle me-1" />รับของแล้ว · ชิ้นต่อไป
          </button>
        </>}
      </div>
      <p className="text-center text-cream small fw-semibold mb-4">
        {usingEvent || state.extraNames?.length
          ? <>ชื่อบนวงล้อ = คนที่ลงทะเบียน ({event?.attendees.length ?? 0} คน){state.extraNames?.length ? ` + เพิ่มเอง ${state.extraNames.length} ชื่อ` : ''} · ได้รางวัลแล้วออกจากวง</>
          : <>ยังไม่มีใครลงทะเบียน — ใช้ชื่อตัวอย่าง (เพิ่ม/แก้ชื่อเองได้ในตั้งค่าด้านล่าง)</>}
        <span className="d-none d-md-inline"> · Space / Enter / รีโมต = ปุ่มหลัก</span>
      </p>

      <Results state={state} run={run} show={show} />
      <Settings state={state} usingEvent={usingEvent} run={run} disabled={phase === 'spinning'} />
      <Toast msg={toast} />
    </main>
  );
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
        <h2 className="h4 mb-0 me-auto"><i className="bi bi-journal-check me-2" />ผลจับของขวัญบริษัท</h2>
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
  const by = giftsBySize(state.gifts);
  const bigNames = by.big.map((g) => g.name).join('\n'), smallNames = by.small.map((g) => g.name).join('\n');
  const [bigText, setBigText] = useState(bigNames);
  const [smallText, setSmallText] = useState(smallNames);
  const [names, setNames] = useState((state.extraNames ?? []).join('\n'));
  const savedNames = (state.extraNames ?? []).join('\n');
  useEffect(() => setNames(savedNames), [savedNames]);
  const [ask, setAsk] = useState(false);
  useEffect(() => { setBigText(bigNames); setSmallText(smallNames); }, [state.wins.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <details className="card-pop p-3 p-md-4 mb-5 wheel-settings">
      <summary className="h5 mb-0"><i className="bi bi-pencil-square me-2" />ตั้งค่า: ของรางวัล · เพิ่ม/แก้รายชื่อ</summary>
      <fieldset disabled={disabled} className="mt-3">
        <div className="row g-3">
          <div className="col-md-6">
            <div className="row g-2">
              <div className="col-6">
                <label htmlFor="in-gifts-big" className="form-label fw-bold"><i className="bi bi-box-seam-fill me-1" />ชิ้นใหญ่ ({bigText.split('\n').filter((x) => x.trim()).length})</label>
                <textarea id="in-gifts-big" className="form-control mb-2" rows={9} value={bigText} onChange={(e) => setBigText(e.target.value)} placeholder="บรรทัดละชิ้น" />
              </div>
              <div className="col-6">
                <label htmlFor="in-gifts-small" className="form-label fw-bold"><i className="bi bi-gift-fill me-1" />ชิ้นเล็ก ({smallText.split('\n').filter((x) => x.trim()).length})</label>
                <textarea id="in-gifts-small" className="form-control mb-2" rows={9} value={smallText} onChange={(e) => setSmallText(e.target.value)} placeholder="บรรทัดละชิ้น" />
              </div>
            </div>
            <button type="button" className="btn btn-pop" onClick={() => void run(wheelApi.setGifts(bigText, smallText))}><i className="bi bi-save me-1" />บันทึกของรางวัล</button>
            <div className="form-text">พิมพ์ของที่ยังเหลือ บรรทัดละชิ้น แยกช่องชิ้นใหญ่/ชิ้นเล็ก · ของที่มีคนได้แล้วจะเก็บไว้ในผล ไม่หาย</div>
          </div>
          <div className="col-md-6">
            <label htmlFor="in-names" className="form-label fw-bold">เพิ่มชื่อเอง บรรทัดละคน ({names.split('\n').filter((x) => x.trim()).length})</label>
            <textarea id="in-names" className="form-control mb-2" rows={9} value={names} onChange={(e) => setNames(e.target.value)}
              placeholder={usingEvent ? 'เช่น คุณสมศรี (แขกรับเชิญ)' : state.manualNames.slice(0, 6).join('\n') + '\n…'} />
            <button type="button" className="btn btn-pop" onClick={() => void run(wheelApi.setExtraNames(names))}><i className="bi bi-save me-1" />บันทึกรายชื่อ</button>
            <div className="form-text">ขึ้นบนวงล้อรวมกับคนที่ลงทะเบียน{usingEvent ? '' : ' (ยังไม่มีใครลงทะเบียน + ไม่ได้เพิ่มชื่อ = ใช้ชื่อตัวอย่าง)'} · ลบบรรทัด = เอาออกจากวง · คนที่ได้ของแล้วยังอยู่ในผล</div>
          </div>
        </div>
        <div className="d-flex flex-wrap gap-2 mt-3">
          {state.skipped.length > 0 && <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => void run(wheelApi.unskipAll())}>คืนสิทธิ์คนที่ถูกข้าม ({state.skipped.length})</button>}
          <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => setAsk(true)}><i className="bi bi-trash3 me-1" />ล้างผลทั้งหมด</button>
        </div>
      </fieldset>
      <Modal open={ask} onClose={() => setAsk(false)} title="ล้างผลจับของขวัญบริษัท?"
        footer={<><button type="button" className="btn btn-pop btn-pop-cream" onClick={() => setAsk(false)}>ยกเลิก</button>
          <button type="button" className="btn btn-pop btn-pop-red" onClick={() => { setAsk(false); void run(wheelApi.resetResults()); }}>ล้างผล</button></>}>
        คืนของทุกชิ้นและคืนสิทธิ์ทุกคน (ดาวน์โหลด CSV ไว้ก่อน)
      </Modal>
    </details>
  );
}
