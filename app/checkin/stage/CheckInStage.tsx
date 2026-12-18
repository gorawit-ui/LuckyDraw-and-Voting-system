'use client';
import QrCode, { absUrl } from '@/components/QrCode';
import { displayName } from '@/lib/event/logic';
import { useEvent } from '@/lib/event/store';
import { MASCOT } from '@/lib/site';

/**
 * จอเวทีลงทะเบียน — เปิดบนทีวีตอนคนทยอยเข้างาน (ไม่มี PIN/ปุ่ม host เปิดทิ้งไว้ได้)
 * QR ใหญ่ + ขั้นตอน + จำนวนคนสด + ชื่อคนที่เพิ่งลงทะเบียน (เห็นว่าลงสำเร็จ)
 */
const RECENT = 12;

export default function CheckInStage() {
  const { ready, state } = useEvent();
  if (!ready || !state) return <main className="stage-root stage-lucky" />;
  const url = absUrl('/checkin?from=qr');
  const recent = [...state.attendees].sort((a, b) => b.at - a.at).slice(0, RECENT);
  return (
    <main className="stage-root stage-lucky">
      <div className="stage-inner">
        <div className="stage-title">ลงทะเบียนเข้างาน · ใช้ได้ทุกเกม</div>
        <section className="row align-items-center g-4">
          <div className="col-lg-5 text-center">
            <div className="checkin-qr"><QrCode text={url} size={420} className="mx-auto" /></div>
            <p className="stage-sub mt-3 mb-0 text-break">{url.replace(/^https?:\/\//, '')}</p>
          </div>
          <div className="col-lg-7">
            <ol className="checkin-steps">
              <li><b>หยิบการ์ด</b> Lucky Number 1 ใบ</li>
              <li><b>สแกน QR</b> ด้วยกล้องมือถือ</li>
              <li><b>หาชื่อ</b> ตัวเองในรายชื่อ</li>
              <li><b>ใส่เลข</b> บนการ์ด แล้วกด OK</li>
            </ol>
            <div className="d-flex align-items-end gap-3 mt-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={MASCOT('hero')} alt="" width={720} height={720} style={{ width: 'clamp(90px, 9vw, 150px)', height: 'auto' }} />
              <div>
                <div className="stage-label mb-0">ลงทะเบียนแล้ว</div>
                <div className="stage-count"><span>{state.attendees.length}</span><small> คน</small></div>
              </div>
            </div>
          </div>
        </section>
        {recent.length > 0 && (
          <section className="text-center mt-3">
            <div className="stage-label">เพิ่งลงทะเบียน</div>
            <div className="stage-names checkin-recent">
              {recent.map((a) => <span key={a.id}>({a.lucky}) {displayName(a)}</span>)}
            </div>
          </section>
        )}
      </div>
      <div className="stage-controls">
        <button type="button" className="btn btn-pop btn-pop-cream" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())} title="เต็มจอ">
          <i className="bi bi-arrows-fullscreen" />
        </button>
      </div>
    </main>
  );
}
