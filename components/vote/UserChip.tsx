'use client';
import type { User } from '@/lib/vote/types';

/** ตัวตนจากการลงทะเบียนเข้างาน (ไม่มีปุ่มสลับบัญชี — 1 เครื่อง 1 คน · Phase 4 ใช้ Slack) */
export default function UserChip({ user }: { user: User }) {
  return (
    <span className="chip-pop"><i className="bi bi-person-circle" />{user.name}
      {user.dept && <span className="opacity-75 fw-normal">· {user.dept}</span>}
      {user.isManager && <span className="badge text-bg-warning border border-dark ms-1">กรรมการ</span>}
    </span>
  );
}
