'use client';
import Link from 'next/link';
import { Fragment } from 'react';
import { usePathname } from 'next/navigation';
import { useEvent } from '@/lib/event/store';
import { checkinLinks, hostLinks, site, zones, type ZoneLink } from '@/lib/site';

const HEAD = { guest: 'ผู้ร่วมงาน (มือถือ)', stage: 'จอเวที (ทีวี/โปรเจกเตอร์)' } as const;
const Item = ({ l }: { l: ZoneLink }) => (
  <li><Link href={l.href} className="dropdown-item"><i className={`bi ${l.icon} me-2`} />{l.label}</Link></li>
);

export default function SiteNavbar() {
  const path = usePathname();
  // เข้ามาจากสแกน QR = มุมมองพนักงาน (เมนูมือถือเท่านั้น) · เข้าด้วยลิงก์เว็บ หรือใส่ PIN host แล้ว = เห็นครบ
  const { showAll: isHost } = useEvent();
  const groups = isHost ? (['guest', 'stage'] as const) : (['guest'] as const);
  return (
    <nav className="navbar navbar-expand-lg navbar-pop sticky-top" data-bs-theme="dark">
      <div className="container">
        <Link href="/" className="navbar-brand d-flex align-items-center gap-2">
          <span className="pixel-badge py-1 px-2" style={{ fontSize: '.7rem' }}>GO</span>
          <span className="fw-bolder" style={{ fontFamily: 'var(--font-display)' }}>{site.name}</span>
        </Link>
        <button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav"
          aria-controls="mainNav" aria-expanded="false" aria-label="เปิดเมนู">
          <span className="navbar-toggler-icon" style={{ filter: 'invert(1)' }} />
        </button>
        <div className="collapse navbar-collapse" id="mainNav">
          <ul className="navbar-nav ms-auto gap-lg-1 mt-2 mt-lg-0">
            <li className="nav-item">
              <Link href="/" className={`nav-link ${path === '/' ? 'active' : ''}`}>
                <i className="bi bi-house-heart-fill me-1" />หน้าแรก
              </Link>
            </li>
            {[{ key: 'checkin', href: '/checkin', title: 'ลงทะเบียน', emoji: '🎟️', links: checkinLinks }, ...zones].map((z) => (
              <li key={z.key} className="nav-item dropdown">
                <a href="#" className={`nav-link dropdown-toggle ${path === z.href || z.links.some((l) => l.group !== 'host' && path === l.href) ? 'active' : ''}`}
                  role="button" data-bs-toggle="dropdown" aria-expanded="false">
                  <span className="me-1">{z.emoji}</span>{z.title}
                </a>
                <ul className="dropdown-menu dropdown-menu-end">
                  {groups.map((g, i) => (
                    <Fragment key={g}>
                      {i > 0 && <li><hr className="dropdown-divider" /></li>}
                      <li><h6 className="dropdown-header">{isHost ? HEAD[g] : 'เมนูผู้ร่วมงาน'}</h6></li>
                      {z.links.filter((l) => l.group === g).map((l) => <Item key={l.href} l={l} />)}
                    </Fragment>
                  ))}
                </ul>
              </li>
            ))}
            {/* หลังบ้าน host ทุกเกมรวมไว้เมนูเดียว (ฟีดแบ็ก 2026-12-08) */}
            {isHost && <li className="nav-item dropdown">
              <a href="#" className={`nav-link dropdown-toggle ${hostLinks.some((l) => path === l.href) ? 'active' : ''}`}
                role="button" data-bs-toggle="dropdown" aria-expanded="false">
                <i className="bi bi-shield-lock-fill me-1" />หลังบ้าน host
              </a>
              <ul className="dropdown-menu dropdown-menu-end">
                <li><h6 className="dropdown-header">ใช้ PIN ของงานเดียวกันทุกหน้า</h6></li>
                {hostLinks.map((l, i) => <Item key={l.href} l={{ ...l, label: `${i + 1}. ${l.label}` }} />)}
              </ul>
            </li>}
          </ul>
        </div>
      </div>
    </nav>
  );
}
