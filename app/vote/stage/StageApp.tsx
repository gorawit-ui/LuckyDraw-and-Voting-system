'use client';
import { useEffect, useRef } from 'react';
import ContestantArt from '@/components/vote/ContestantArt';
import { burst } from '@/lib/fx';
import { MASCOT } from '@/lib/site';
import { useNow } from '@/lib/vote/hooks';
import { approved, ballot, currentRunoff, fmtCountdown, isOpen, prizeCount, stats, tally, teamLabel } from '@/lib/vote/logic';
import { useVote, voteApi } from '@/lib/vote/mock-store';

/**
 * จอเวที (โปรเจกเตอร์) — ระหว่างโหวตโชว์แค่จำนวนคนโหวต + เวลา (ไม่โชว์คะแนน)
 * ปิดแล้ว host กดเปิดผลทีละอันดับจากหน้าหลังบ้าน (/vote/admin) — จอนี้แสดงอย่างเดียว ไม่มีปุ่มควบคุม (ฟีดแบ็ก 2026-12-08)
 * ปิดรับสมัครแล้ว: เลิกโชว์ประกาศรับสมัคร โชว์ผู้ประกวดแทน · คะแนนเท่ากัน: โชว์รอบตัดสิน
 */
export default function StageApp() {
  const { ready, state, event } = useVote();
  const now = useNow(250);
  const lastStep = useRef<number | null>(null);

  useEffect(() => {
    if ((event?.status === 'voting' || event?.status === 'runoff') && event.endsAt && now >= event.endsAt) void voteApi.autoCloseIfExpired();
  }, [now, event]);

  // F = เต็มจอ (ไม่มีคีย์ควบคุมผล — host กดจากหลังบ้าน)
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'f') toggleFull(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);

  // พลุเมื่อเปิดอันดับ (ใหญ่สุดตอนอันดับ 1) — ยิงเฉพาะตอนค่าเปลี่ยน ไม่ยิงตอนโหลดหน้า
  const n = event ? prizeCount(event) : 0;
  useEffect(() => {
    if (!event) return;
    const prev = lastStep.current;
    lastStep.current = event.revealStep;
    if (prev === null || event.revealStep <= prev) return;
    if (event.revealStep >= n) { burst(220); setTimeout(() => burst(160), 450); setTimeout(() => burst(120), 900); }
    else burst(50);
  }, [event, n]);

  if (!ready || !state || !event) return <main className="stage-root" />;
  const st = stats(state, event);
  const rows = tally(event).slice(0, n); // ประกาศแค่ 6 อันดับที่มีรางวัล
  const shown = (rank: number) => rank > n - event.revealStep;
  const allShown = event.revealStep >= n && n > 0;
  const remain = event.endsAt ? Math.max(0, event.endsAt - now) : 0;
  // ไม่จับเวลา: โชว์นาฬิกาเฉพาะตอน host กดปิดโหวต (นับถอยหลัง 30 วิ)
  const timer = event.endsAt
    ? <div className="stage-closing"><div className="stage-label">ปิดโหวตใน</div><div className="stage-timer is-hurry">{isOpen(event, now) ? fmtCountdown(remain) : '0:00'}</div><p className="stage-sub">ใครยังไม่โหวต รีบกดเลย!</p></div>
    : null;

  return (
    <main className="stage-root">
      <div className="stage-inner">
        <div className="stage-title">{event.name}</div>

        {event.status === 'registration' && event.regClosed && (
          <section className="text-center">
            <h1 className="stage-big">FASHION WALK</h1>
            <div className="stage-label mb-3">พบกับผู้เข้าประกวด {approved(event).length} {approved(event).length === 1 ? 'คน' : 'ราย'}</div>
            <div className="stage-thumbs is-lineup">
              {approved(event).map((c) => (
                <figure key={c.id}><ContestantArt c={c} /><figcaption>{c.name}<small>{teamLabel(state, c)}</small></figcaption></figure>
              ))}
            </div>
            <p className="stage-sub mt-3">เตรียมโหวตชุดที่ชอบ เปิดโหวตเร็วๆ นี้!</p>
          </section>
        )}

        {event.status === 'registration' && !event.regClosed && (
          <section className="text-center">
            <h1 className="stage-big">FASHION WALK</h1>
            <p className="stage-sub">สแกน QR ลงทะเบียน → เปิด Fashion Vote → รอโหวต</p>
            <div className="stage-thumbs">
              {approved(event).map((c) => (
                <figure key={c.id}><ContestantArt c={c} /><figcaption>{c.name}</figcaption></figure>
              ))}
            </div>
          </section>
        )}

        {event.status === 'runoff' && currentRunoff(event) && (
          <section className="text-center">
            <h1 className="stage-big">รอบตัดสิน!</h1>
            <div className="stage-label mb-3">คะแนนเท่ากัน — โหวตใหม่เฉพาะชุดเหล่านี้ ทุกคนคนละ 1 คะแนน</div>
            <div className="stage-thumbs is-lineup">
              {ballot(event).map((c) => (
                <figure key={c.id}><ContestantArt c={c} /><figcaption>{c.name}<small>{teamLabel(state, c)}</small></figcaption></figure>
              ))}
            </div>
            <div className="stage-count mt-3"><span>{st.voted}</span><small> / {st.eligible} คนโหวตแล้ว</small></div>
            {timer}
          </section>
        )}

        {event.status === 'voting' && (
          <section className="text-center">
            <div className="stage-label">โหวตแล้ว</div>
            <div className="stage-count"><span>{st.voted}</span><small> / {st.eligible} คน</small></div>
            <div className="stage-progress"><div style={{ width: `${st.eligible ? (st.voted / st.eligible) * 100 : 0}%` }} /></div>
            {timer ?? <p className="stage-sub mt-3">เปิดโหวตแล้ว! เลือกชุดที่ชอบที่สุดบนมือถือ</p>}
          </section>
        )}

        {(event.status === 'closed' || event.status === 'revealed') && (
          <section>
            {allShown && rows[0] ? (
              <div className="stage-winner">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={MASCOT('winner')} alt="" className="stage-winner-mascot" width={720} height={720} />
                <ContestantArt c={rows[0].c} className="stage-winner-art" />
                <div className="stage-winner-text">
                  <div className="stage-label">🏆 อันดับ 1</div>
                  <div className="stage-winner-name">{rows[0].c.name}</div>
                  <div className="stage-winner-team">{teamLabel(state, rows[0].c)}</div>
                  <div className="stage-sub">{rows[0].points} คะแนน · ขอเสียงปรบมือ!</div>
                </div>
              </div>
            ) : (
              <div className="text-center stage-label mb-3">{event.revealStep === 0 ? `ปิดโหวตแล้ว · ประกาศ ${n} อันดับ` : 'ลุ้นได้ แต่อย่าเพิ่งกลั้นหายใจ'}</div>
            )}
            <ol className={`stage-ranks ${allShown ? 'is-final' : ''}`}>
              {(allShown ? rows.slice(1) : rows).map((r) => (
                <li key={r.c.id} className={`stage-rank ${shown(r.rank) ? 'is-shown' : ''} ${r.rank <= 3 ? `is-top is-r${r.rank}` : ''}`}>
                  <span className="no">{r.rank}</span>
                  <div className="flip">
                    <div className="face back">อันดับ {r.rank}</div>
                    <div className="face front">
                      <ContestantArt c={r.c} className="c-art-xs" />
                      <span className="nm"><b>{r.c.name}</b><small>{teamLabel(state, r.c)}</small></span>
                      <span className="pts">{r.points}<small>คะแนน</small></span>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      <div className="stage-controls">
        <button type="button" className="btn btn-pop btn-pop-cream" onClick={toggleFull} title="เต็มจอ (F)"><i className="bi bi-arrows-fullscreen" /></button>
      </div>
    </main>
  );
}

function toggleFull() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.();
}
