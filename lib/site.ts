// ข้อมูลกลางของเว็บ — เมนู/การ์ดหน้าแรกอ่านจากที่นี่ที่เดียว
/** มาสคอต: น้องจี๊ด (ตัวกลมสีเขียว) — ภาพทั้งหมดอยู่ใน public/brand ดู docs/brand/ASSETS.md */
export const MASCOT = (pose: 'hero' | 'wheel' | 'gacha' | 'judge' | 'runway' | 'nervous' | 'winner' | 'sad') => `/brand/mascot/${pose}.webp`;
export const STICKER = (name: string) => `/brand/stickers/${name}.webp`;

/**
 * ข้อมูลแบรนด์ — ตั้งใจให้กลางๆ ใช้ซ้ำได้ทุกงาน (ปาร์ตี้ ปีใหม่ งานเลี้ยง กิจกรรมทีม) ห้ามใส่ชื่องานเฉพาะในโค้ด
 * ชื่องานจริงของแต่ละครั้งตั้งในหลังบ้าน (เช่นชื่อ "งาน" ใน Fashion Vote)
 * logo: ภาพโลโก้ (null = ใช้ตัวหนังสือ CSS แทน) — ภาพจาก docs/CHATGPT-PROMPTS.md Prompt 7b
 */
export const site = {
  name: 'PARTY CHALLENGE',
  nameLines: ['PARTY', 'CHALLENGE'],
  nameTh: 'รวมเกมสำหรับทุกงานกิจกรรม',
  tagline: 'สุ่ม · ลุ้น · โหวต — ครบทุกเกมของงานนี้ในที่เดียว',
  logo: '/brand/logo.webp' as string | null,
};

export type ZoneLink = { href: string; label: string; icon: string; note?: string; mascot?: string };
export type Zone = {
  key: 'lucky' | 'vote';
  href: string;
  title: string;
  subtitle: string;
  emoji: string;
  image: string;
  packClass: string;
  tag: string;
  links: ZoneLink[];
  prototype: string;
};

export const zones: Zone[] = [
  {
    key: 'lucky',
    href: '/lucky',
    title: 'Lucky Zone',
    subtitle: 'ลงทะเบียนครั้งเดียว · วงล้อของขวัญบริษัท + จับฉลากแลกของขวัญ',
    emoji: '🎡',
    image: '/brand/zones/lucky.webp',
    packClass: 'pack-lucky',
    tag: '2 เกม',
    links: [
      { href: '/checkin', label: 'ลงทะเบียนเข้างาน', icon: 'bi-ticket-perforated', note: 'สแกนครั้งเดียว ใช้ทุกเกม' },
      { href: '/lucky/wheel', label: 'วงล้อของขวัญบริษัท', icon: 'bi-bullseye', note: 'host ถือ iPad · ผู้โชคดีเลือกของเอง', mascot: '/brand/mascot/wheel.webp' },
      { href: '/lucky/wheel/stage', label: 'วงล้อ · จอเวที', icon: 'bi-easel' },
      { href: '/lucky/gacha', label: 'ตู้กาชาปอง', icon: 'bi-gift', note: 'มือถือทุกคน · จับฉลากของขวัญด้วย Lucky Number', mascot: '/brand/mascot/gacha.webp' },
      { href: '/lucky/gacha/host', label: 'กาชาปอง · host', icon: 'bi-sliders' },
      { href: '/checkin/host', label: 'host ลงทะเบียน / ลงแทน', icon: 'bi-person-lines-fill' },
      { href: '/lucky/gacha/stage', label: 'กาชาปอง · จอเวที', icon: 'bi-easel' },
      { href: '/lucky/verify', label: 'ตรวจผลด้วยตัวเอง', icon: 'bi-shield-check' },
    ],
    prototype: '/prototypes/lucky-wheel-gacha.html',
  },
  {
    key: 'vote',
    href: '/vote',
    title: 'Fashion Vote',
    subtitle: 'โหวตประกวดชุด Fashion Walk แบบเรียลไทม์ ลุ้นประกาศผลทีละอันดับ',
    emoji: '👑',
    image: '/brand/zones/vote.webp',
    packClass: 'pack-vote',
    tag: 'LIVE',
    links: [
      { href: '/vote', label: 'โหวต / สมัครประกวด', icon: 'bi-phone', note: 'มือถือ (ลงทะเบียนเข้างานก่อน)' },
      { href: '/vote/stage', label: 'จอเวที', icon: 'bi-easel', note: 'โปรเจกเตอร์' },
      { href: '/vote/admin', label: 'หลังบ้าน Host', icon: 'bi-sliders', note: 'host เท่านั้น' },
      { href: '/checkin/host', label: 'host ลงทะเบียน / กรรมการ', icon: 'bi-person-lines-fill' },
    ],
    prototype: '/prototypes/costume-vote.html',
  },
];
