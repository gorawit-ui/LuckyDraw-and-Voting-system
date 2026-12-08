'use client';
import GiftGrid from '@/components/wheel/GiftGrid';
import SyncWheel from '@/components/wheel/SyncWheel';
import { burst } from '@/lib/fx';
import { MASCOT } from '@/lib/site';
import { useNow } from '@/lib/vote/hooks';
import { giftsLeft, selectedGift, SPIN_MS, wheelPhase, wheelPool } from '@/lib/wheel/logic';
import { useWheel } from '@/lib/wheel/store';

/** จอโปรเจกเตอร์ของวงล้อ — แสดงตาม iPad ของ host แบบเรียลไทม์ (อ่านอย่างเดียว ไม่ต้องใส่ PIN) */
export default function WheelStage() {
  const { ready, state, event } = useWheel();
  const now = useNow(200);
  const spin = state?.spin ?? null;
  const phase = wheelPhase(spin, now);
  const win = spin ? state?.wins.find((w) => w.id === spin.winId) ?? null : null;

  if (!ready || !state) return <main className="stage-root stage-lucky" />;
  const pool = wheelPool(state, event);
  const left = giftsLeft(state);
  const chosen = selectedGift(state);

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
              <div className="stage-win">
                {chosen ? <>
                  <div className="fw-bold fs-3">รอบนี้ลุ้น</div>
                  <div className="gift my-2">🎁 {chosen.name}</div>
                  <div className="fw-bold fs-4">ใครจะได้ไป?</div>
                </> : <>
                  <div className="fw-bold fs-3 mb-3">กำลังเลือกของขวัญชิ้นต่อไป…</div>
                  <GiftGrid gifts={state.gifts} active={false} big />
                </>}
                {state.wins.length > 0 && <p className="stage-sub mt-3 mb-0">ล่าสุด: {state.wins[state.wins.length - 1].name} — {state.wins[state.wins.length - 1].giftName}</p>}
              </div>
            )}
            {phase === 'spinning' && spin && (
              <div className="stage-win">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={MASCOT('nervous')} alt="" width={720} height={720} style={{ width: 'clamp(100px, 10vw, 160px)', height: 'auto' }} />
                <div className="fw-bold fs-3">กำลังลุ้น… 🥁</div>
                <div className="gift mt-2">🎁 {spin.giftName}</div>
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
