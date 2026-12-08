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

/** ชื่อเกมใน Lucky Zone (ใช้ทุกที่ที่โชว์ผู้ใช้) — เดิมเรียก "ตู้กาชาปอง" / "วงล้อ" */
export const ZONE = { gacha: 'จับของขวัญพนักงาน', wheel: 'จับของขวัญบริษัท' } as const;

/** group: guest = มือถือผู้ร่วมงาน · stage = จอทีวี/โปรเจกเตอร์ · host = หลังบ้าน (เมนูรวม hostLinks) */
export type ZoneLink = { href: string; label: string; icon: string; note?: string; mascot?: string; group: 'guest' | 'stage' | 'host' };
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
    subtitle: `ลงทะเบียนครั้งเดียว · ${ZONE.wheel} (วงล้อ) + ${ZONE.gacha} (แลกของขวัญ)`,
    emoji: '🎡',
    image: '/brand/zones/lucky.webp',
    packClass: 'pack-lucky',
    tag: '2 เกม',
    links: [
      { group: 'guest', href: '/lucky/gacha', label: ZONE.gacha, icon: 'bi-gift', note: 'มือถือทุกคน · จับของขวัญที่เพื่อนเอามาด้วย Lucky Number', mascot: '/brand/mascot/gacha.webp' },
      { group: 'guest', href: '/lucky/verify', label: 'ตรวจผลด้วยตัวเอง', icon: 'bi-shield-check' },
      { group: 'stage', href: '/lucky/wheel/stage', label: `${ZONE.wheel} · จอเวที`, icon: 'bi-easel' },
      { group: 'stage', href: '/lucky/gacha/stage', label: `${ZONE.gacha} · จอเวที`, icon: 'bi-easel' },
      { group: 'host', href: '/lucky/wheel', label: ZONE.wheel, icon: 'bi-bullseye', note: 'host ถือ iPad · เลือกของแล้วหมุน', mascot: '/brand/mascot/wheel.webp' },
      { group: 'host', href: '/lucky/gacha/host', label: `${ZONE.gacha} · host`, icon: 'bi-sliders' },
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
      { group: 'guest', href: '/vote', label: 'โหวต / สมัครประกวด', icon: 'bi-phone', note: 'มือถือ (ลงทะเบียนเข้างานก่อน)' },
      { group: 'stage', href: '/vote/stage', label: 'Fashion Vote · จอเวที', icon: 'bi-easel', note: 'โปรเจกเตอร์' },
      { group: 'host', href: '/vote/admin', label: 'Fashion Vote · หลังบ้าน', icon: 'bi-sliders', note: 'host เท่านั้น' },
    ],
    prototype: '/prototypes/costume-vote.html',
  },
];

/** เมนูลงทะเบียน (ใช้ร่วมทุกเกม — อยู่ซ้ายสุด เพราะทุกคนต้องทำก่อน) */
export const checkinLinks: ZoneLink[] = [
  { group: 'guest', href: '/checkin', label: 'ลงทะเบียนเข้างาน', icon: 'bi-ticket-perforated', note: 'สแกนครั้งเดียว ใช้ทุกเกม' },
  { group: 'stage', href: '/checkin/stage', label: 'QR ลงทะเบียน · จอเวที', icon: 'bi-qr-code' },
];

/** เมนูหลังบ้าน host รวมที่เดียว เรียงตามลำดับใช้งานในงาน */
export const hostLinks: ZoneLink[] = [
  { group: 'host', href: '/checkin/host', label: 'ลงทะเบียน · รายชื่อ · ย้ายเครื่อง · จบงาน', icon: 'bi-person-lines-fill' },
  ...zones.flatMap((z) => z.links.filter((l) => l.group === 'host')),
];
