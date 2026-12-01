'use client';
import GiftGrid from '@/components/wheel/GiftGrid';
import SyncWheel from '@/components/wheel/SyncWheel';
import { burst } from '@/lib/fx';
import { MASCOT } from '@/lib/site';
import { useNow } from '@/lib/vote/hooks';
import { GIFT_MS, giftsLeft, SPIN_MS, wheelPhase, wheelPool } from '@/lib/wheel/logic';
import { useWheel } from '@/lib/wheel/store';
import { useEffect, useRef } from 'react';

/** จอโปรเจกเตอร์ของวงล้อ — แสดงตาม iPad ของ host แบบเรียลไทม์ (อ่านอย่างเดียว ไม่ต้องใส่ PIN) */
export default function WheelStage() {
  const { ready, state, event } = useWheel();
  const now = useNow(200);
  const spin = state?.spin ?? null;
  const phase = wheelPhase(spin, now);
  const win = spin?.winId ? state?.wins.find((w) => w.id === spin.winId) ?? null : null;
  const fired = useRef<string | null>(null);
  useEffect(() => {
    if (phase === 'done' && win && state?.mode === 'pick' && fired.current !== win.id) { fired.current = win.id; burst(200); setTimeout(() => burst(120), 450); }
  }, [phase, win, state?.mode]);

  if (!ready || !state) return <main className="stage-root stage-lucky" />;
  const pool = wheelPool(state, event);
  const left = giftsLeft(state);
  const p = spin ? spin.pool[spin.index] : null;

  return (
    <main className="stage-root stage-lucky">
      <div className="stage-inner" style={{ maxWidth: 1700 }}>
        <div className="stage-title">วงล้อของขวัญบริษัท · ลุ้น {pool.length} คน · ของเหลือ {left.length} ชิ้น</div>
        <div className="row g-4 align-items-center">
          <div className="col-lg-6">
            <div className="stage-wheel">
              <SyncWheel label="วงล้อผู้โชคดี" idleItems={pool.map((x) => x.label)}
                target={spin ? { id: spin.id, items: spin.pool.map((x) => x.label), index: spin.index, endAt: spin.startAt + SPIN_MS } : null}
                onLanded={() => burst(90)} />
            </div>
          </div>
          <div className="col-lg-6">
            {phase === 'idle' && (
              <div className="text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={MASCOT('wheel')} alt="" width={720} height={720} style={{ width: 'clamp(140px, 16vw, 240px)', height: 'auto' }} />
                <div className="stage-label mt-2">ใครจะเป็นผู้โชคดีคนต่อไป?</div>
                {state.wins.length > 0 && <p className="stage-sub mt-3 mb-0">ล่าสุด: {state.wins[state.wins.length - 1].name} — {state.wins[state.wins.length - 1].giftName}</p>}
              </div>
            )}
            {phase === 'spinning' && <div className="stage-label text-center">กำลังหมุน… 🥁</div>}
            {(phase === 'name' || phase === 'gift') && p && (
              <div className="stage-win">
                <div className="fw-bold">ผู้โชคดี</div>
                <div className="who">{p.label}</div>
                {state.mode === 'pick'
                  ? <><div className="fw-bold my-3">กำลังเลือกของรางวัล…</div><GiftGrid gifts={state.gifts} active={false} big /></>
                  : <div className="mt-3" style={{ maxWidth: 420, margin: '0 auto' }}>
                      <SyncWheel label="วงล้อของรางวัล" idleItems={left.map((g) => g.name)} free={phase === 'name'}
                        target={spin?.giftPool && spin.giftIndex != null && spin.giftAt != null
                          ? { id: spin.id + ':g', items: spin.giftPool.map((g) => g.name), index: spin.giftIndex, endAt: spin.giftAt + GIFT_MS } : null}
                        onLanded={() => { burst(200); setTimeout(() => burst(120), 450); }} />
                    </div>}
              </div>
            )}
            {phase === 'done' && win && (
              <div className="stage-win">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={MASCOT('winner')} alt="" width={720} height={720} style={{ width: 'clamp(100px, 10vw, 160px)', height: 'auto' }} />
                <div className="who">{win.name}</div>
                <div className="fw-bold my-2 fs-4">ได้รับ</div>
                <div className="gift">🎁 {win.giftName}</div>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="stage-controls">
        <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())} title="เต็มจอ">
          <i className="bi bi-arrows-fullscreen" />
        </button>
      </div>
    </main>
  );
}
