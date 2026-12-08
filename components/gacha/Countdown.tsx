'use client';
import { useEffect, useRef, useState } from 'react';
import { burst, playTick } from '@/lib/fx';
import { gachaApi } from '@/lib/gacha/mock-store';
import type { Result } from '@/lib/shared/result';
import { fmtClock, MAX_TIMER_MIN, timerLeft, timerRunning, type Timer } from '@/lib/shared/timer';
import { useNow } from '@/lib/vote/hooks';

/** host: ตั้งเวลานับถอยหลังให้จอทีวี (เวลาเดินไปแลกของขวัญ) — ใส่นาทีเองได้ */
export function CountdownControl({ timer, run }: { timer: Timer | null; run: (p: Promise<Result>) => unknown }) {
  const now = useNow(250);
  const [min, setMin] = useState('5');
  const left = timerLeft(timer, now);
  const running = timerRunning(timer);
  return (
    <div className="card-pop p-3 p-md-4 mb-3">
      <h2 className="h5"><i className="bi bi-stopwatch me-2" />นับถอยหลังบนจอทีวี</h2>
      <p className="small mb-2">ให้เวลาทุกคนเดินไปแลกของขวัญ — จอทีวีแสดงเวลาตัวใหญ่</p>
      {timer ? (
        <>
          <div className={`countdown-mini ${left === 0 ? 'is-over' : ''}`} aria-live="off">{left === 0 ? 'หมดเวลา' : fmtClock(left)}</div>
          <div className="d-flex flex-wrap gap-2 mt-2">
            {left > 0 && (running
              ? <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => void run(gachaApi.timer('pause'))}><i className="bi bi-pause-fill me-1" />หยุดชั่วคราว</button>
              : <button type="button" className="btn btn-pop btn-pop-green" onClick={() => void run(gachaApi.timer('resume'))}><i className="bi bi-play-fill me-1" />เดินต่อ</button>)}
            <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => void run(gachaApi.timer('clear'))}><i className="bi bi-x-lg me-1" />ปิดเวลา</button>
          </div>
        </>
      ) : null}
      <form className="d-flex gap-2 mt-3 align-items-center" onSubmit={(e) => { e.preventDefault(); void run(gachaApi.timer('start', Number(min))); }}>
        <label htmlFor="cd-min" className="text-nowrap fw-semibold">เวลา</label>
        <input id="cd-min" type="number" inputMode="decimal" min={0.5} max={MAX_TIMER_MIN} step={0.5} className="form-control" style={{ maxWidth: 90 }}
          value={min} onChange={(e) => setMin(e.target.value)} />
        <span className="fw-semibold">นาที</span>
        <button type="submit" className="btn btn-pop ms-auto text-nowrap"><i className="bi bi-play-circle me-1" />{timer ? 'เริ่มใหม่' : 'เริ่มนับ'}</button>
      </form>
    </div>
  );
}

/** จอทีวี: เวลาที่เหลือตัวใหญ่ · หมดเวลาแล้วมีพลุ + เสียง */
export function CountdownStage({ timer }: { timer: Timer | null }) {
  const now = useNow(200);
  const left = timerLeft(timer, now);
  const done = useRef<string | null>(null);
  const key = timer ? `${timer.total}:${timer.endsAt ?? timer.left}` : null;
  useEffect(() => {
    if (!timer || left > 0 || !timerRunning(timer) || done.current === key) return;
    done.current = key;
    burst(160); [0, 250, 500].forEach((d) => setTimeout(playTick, d));
  }, [left, timer, key]);
  if (!timer) return null;
  const pct = timer.total ? Math.min(100, (left / timer.total) * 100) : 0;
  return (
    <div className={`countdown-stage ${left === 0 ? 'is-over' : left <= 30_000 ? 'is-low' : ''}`} role="timer">
      <div className="countdown-label">{left === 0 ? 'หมดเวลาแลกของขวัญ! กลับเข้าที่ได้เลย' : timerRunning(timer) ? 'เวลาเดินไปแลกของขวัญ' : 'หยุดเวลาชั่วคราว'}</div>
      {left > 0 && <div className="countdown-time">{fmtClock(left)}</div>}
      <div className="countdown-bar"><span style={{ width: `${pct}%` }} /></div>
    </div>
  );
}
