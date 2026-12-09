# DEPLOY — Vercel (demo) → Google Cloud Run (บริษัท)

## ⚠️ ก่อนใช้ Vercel
Handoff เดิม (`costume-vote/SPEC.md` §3) **เคยตัด Vercel ออก** เพราะแพลน Hobby (ฟรี) ระบุให้ใช้ส่วนตัว/ไม่ใช่เชิงพาณิชย์เท่านั้น
งานภายในบริษัทอาจเข้าข่ายใช้ไม่ได้ — ทางเลือก:
1. ใช้ Vercel **Pro** (หรือ Pro trial) ของทีม สำหรับช่วง demo
2. ใช้ Hobby เฉพาะ demo สั้นๆ ไม่มีข้อมูลจริง แล้วลบทิ้ง (ให้หัวหน้า/IT รับทราบ)
3. ข้าม Vercel ไป deploy `party-challenge-demo` บน Cloud Run เลย (ขั้นตอนด้านล่าง ใช้เวลา ~5 นาที)

> ✅ **ตัดสินใจแล้ว (2026-11-12): ข้อ 2** — Vercel Hobby สำหรับ demo สั้นๆ ข้อมูลตัวอย่างเท่านั้น **ห้ามใส่ env Slack/Sheet/Firebase จริง** แล้วลบ project หลังจบ demo
> ลบ: Vercel → Project → Settings → General → Delete Project

โค้ดออกแบบให้ deploy ได้ทั้ง 2 ที่โดยไม่ต้องแก้ (`output: 'standalone'` + state อยู่ใน Firestore ไม่ใช่ memory)

## A. Vercel (demo — ทำเองจากเบราว์เซอร์ ~5 นาที)
> Claude ใน session นี้ deploy ให้ไม่ได้: ต่อ `api.vercel.com` ไม่ได้ (network policy) และไม่มี Vercel token

**ก่อนเริ่ม:** มีบัญชี Vercel (สมัครด้วย GitHub ได้) และบัญชี GitHub นั้นต้องเข้าถึง repo `gorawit-ui/LuckyDraw-and-Voting-system` ได้

1. เข้า https://vercel.com → **Log in with GitHub**
2. กด **Add New… → Project**
3. ในหัวข้อ *Import Git Repository* หา `LuckyDraw-and-Voting-system` → กด **Import**
   - ถ้าไม่เห็น repo: กด *Adjust GitHub App Permissions* → เลือก repo นี้ → Save แล้วกลับมาหน้าเดิม
4. หน้า *Configure Project* — ปล่อยค่าตามนี้
   - Project Name: เช่น `party-challenge-demo` (จะได้ลิงก์ `party-challenge-demo.vercel.app`)
   - Framework Preset: **Next.js** (ตรวจเจอเอง)
   - Root Directory: `./` · Build/Output/Install: ค่าเริ่มต้น
   - **Environment Variables: ไม่ต้องใส่** (เดโมใช้ข้อมูลตัวอย่าง ห้ามใส่ค่า Slack/Sheet จริง ตาม D7)
5. กด **Deploy** → รอ ~1–2 นาที → ได้ลิงก์ `https://<project>.vercel.app`
6. **ต่อที่เก็บข้อมูลกลาง (ต้องทำ ไม่งั้นมือถือแต่ละเครื่องเห็นห้องไม่ตรงกัน)** — ฟรี
   1. ใน Project กดแท็บ **Storage** → **Create Database** (หรือ *Browse Marketplace*) → เลือก **Upstash → Upstash for Redis** → Continue
   2. Plan: **Free** · Region: ใกล้ที่สุด (เช่น Singapore) · ตั้งชื่อ เช่น `party-challenge-demo-kv` → Create
   3. หน้า *Connect Project* เลือก project นี้ ติ๊กทุก Environment → **Connect** (Vercel ใส่ env `KV_REST_API_URL` / `KV_REST_API_TOKEN` ให้เอง)
   4. แท็บ **Deployments** → ⋯ ที่ deploy ล่าสุด → **Redeploy** (env ใหม่มีผลหลัง deploy ใหม่)
   - ตรวจ: เปิด `https://<project>.vercel.app/api/store/gacha` ต้องเห็น `"backend":"redis"`
   - เก็บแค่ข้อมูลเดโม (ชื่อเล่น/ผลจับคู่) และหมดอายุเองใน 7 วัน
7. ลองเปิด: `/` · `/lucky/wheel` · `/lucky/gacha/host` · `/vote/admin` แล้วส่งลิงก์ให้ทีม — มือถือสแกน QR บนหน้า host ได้เลย
8. **จบเดโมแล้วลบ:** Storage → database นั้น → Settings → **Delete** แล้ว Project → **Settings → General** → เลื่อนล่างสุด **Delete Project**

**หมายเหตุ**
- branch ที่ deploy = branch หลักของ repo (ตอนนี้คือ `claude/lucid-ride-0x80b4` เพราะเป็น branch เดียว) ทุก push ใหม่จะ deploy อัตโนมัติ
- ถ้าภายหลังมี `main` แล้วอยากเดโม branch อื่น: Settings → Git → Production Branch หรือเปิดลิงก์ Preview ของ branch นั้นในแท็บ Deployments
- ข้อมูลกาชาปอง/โหวตอยู่ที่ server (`/api/store/*` → Upstash Redis) ทุกเครื่องเห็นชุดเดียวกัน · ล้างกลับเป็นตัวอย่างได้ที่ `/vote/admin` (ล้างข้อมูล demo) หรือเปิดห้องกาชาใหม่
- ตัวตนในเดโม (ชื่อที่เลือกตอน login / PIN host / ชื่อที่เข้าห้อง) จำไว้ในเบราว์เซอร์ของเครื่องนั้น — ปิดแท็บแล้วสแกนใหม่ยังเป็นคนเดิม
- ถ้า build ไม่ผ่าน: ดู log ในแท็บ Deployments → ตรวจ Node.js Version ใน Settings → General เป็น 20.x ขึ้นไป

## B. Google Cloud — Cloud Run + Firestore (ตัวจริง)
โค้ดพร้อมแล้ว: ตั้ง `STORE_BACKEND=firestore` เมื่อไหร่ server จะเก็บข้อมูลใน Firestore แทน Redis/memory (`lib/shared/kv-firestore.ts`) หน้าเว็บไม่ต้องแก้

### B1. ขอจาก IT (พี่ทิม)
- สร้าง project ใหม่ ID `party-challenge` (ชื่อที่แสดง `Party-challenge`) ผูก Billing บริษัท
- ให้สิทธิ์ **Editor** ใน project นี้กับบัญชีบริษัทของคนที่ดูแล (ต้องมีสิทธิ์นี้ถึงจะเปิด API เองได้)
- ตั้ง Budget alert (เช่น $5/เดือน) — ปกติบิลใกล้ 0 เพราะ Cloud Run ปิดเองเมื่อไม่มีคนใช้

### B2. ตั้งค่าครั้งแรก (ทำเอง ~5 นาที ใน Cloud Shell)
```bash
git clone https://github.com/gorawit-ui/LuckyDraw-and-Voting-system && cd LuckyDraw-and-Voting-system
PROJECT=tdfb-gm-party-challenge bash scripts/gcloud-setup.sh
```
สคริปต์ทำ: เปิด API (Cloud Run, Cloud Build, Artifact Registry, Firestore, Secret Manager) · สร้าง Firestore Native `asia-southeast1` · สร้าง service account `party-challenge-web` (role Cloud Datastore User, ไม่มีไฟล์ key) · เปิดลบข้อมูลเก่าอัตโนมัติ (field `expireAt` = 90 วันหลังแก้ล่าสุด)

### B3. Deploy (ทุกครั้งที่แก้โค้ด)
```bash
bash scripts/deploy-cloudrun.sh
```
- ได้ลิงก์ `https://party-challenge-xxxx.asia-southeast1.run.app` — เปิด `/checkin/host` ถ้า**ไม่มี**แถบเตือนเรื่อง Firestore = ต่อสำเร็จ
- `--min-instances=0` + `--cpu-throttling` → ไม่มีคนใช้ไม่เสียเงิน · วันงานใช้ `MIN=1` กันเปิดหน้าแรกช้า แล้ว deploy กลับเป็น 0
- ถ้า `--allow-unauthenticated` ถูกบล็อก (นโยบายองค์กร "Domain restricted sharing") ให้ IT อนุญาตเฉพาะ service นี้ ไม่งั้นมือถือพนักงานเปิดไม่ได้
- Firestore: เว็บเข้าผ่าน server เท่านั้น → Security Rules ปล่อยค่าเริ่มต้น "ปฏิเสธทั้งหมด" ได้เลย
- ข้อมูล: 1 store = 1 document ใน `pc_state` (event, gacha, vote, wheel) · ใหญ่เกิน ~0.9 MB (รูปผู้ประกวด) แบ่งเก็บใน `pc_state/{name}/parts`
- ค่าอ่าน Firestore: server จำ rev ไว้ 0.3 วินาที → จำนวนครั้งอ่านขึ้นกับจำนวน instance ไม่ใช่จำนวนมือถือ (ราว 3–7 ครั้ง/วินาที/instance ระหว่างมีคนเปิด)
- ภายหลัง: Secrets (Slack, Sheet logger) → Secret Manager แล้ว `--set-secrets` + ให้ service account role Secret Manager Secret Accessor
- Artifact Registry: ตั้ง cleanup policy เก็บ 2–3 image ล่าสุด (repo `cloud-run-source-deploy`)

### B4. Sign in with Slack
1. Slack App (สร้างจาก manifest): Redirect URL = `<ลิงก์เว็บ>/api/auth/callback/slack` · user scopes `openid profile email` · Client ID + Team ID ใส่ใน `scripts/deploy.env` (ไม่ใช่ความลับ)
2. เก็บความลับใน Secret Manager (Cloud Shell) แล้วให้ service account อ่านได้ — ชื่อต้องตรงนี้:
```bash
read -rsp "Slack Client Secret: " V && printf %s "$V" | gcloud secrets create slack-client-secret --data-file=- ; unset V
openssl rand -base64 32 | tr -d '\n' | gcloud secrets create auth-secret --data-file=-
for s in slack-client-secret auth-secret; do gcloud secrets add-iam-policy-binding $s --member=serviceAccount:party-challenge-web@$PROJECT.iam.gserviceaccount.com --role=roles/secretmanager.secretAccessor; done
```
3. deploy ใหม่ (`bash scripts/deploy-cloudrun.sh`) — สคริปต์เปิด Slack login เองเมื่อเจอ secret ทั้งสองตัว
- เปิดแล้ว: ลงทะเบียนเองต้อง login Slack (เช็ก team ID บริษัท) · บัญชีเดียวลงทะเบียนได้ครั้งเดียว · เปิดจากเครื่องใหม่เป็นคนเดิมอัตโนมัติ · รายชื่อมีคอลัมน์อีเมล → เลือกชื่ออัตโนมัติและห้ามเลือกชื่อคนอื่น (ไม่มีอีเมล = เลือกชื่อตัวเองเอง)
- host ยังใช้ PIN · กรรมการดูจากคอลัมน์กรรมการในรายชื่อ (ไม่ใช้ Slack user group)
- Bot Token (`xoxb-…`) ยังไม่ใช้ในรอบนี้

### ทดสอบ Firestore ในเครื่อง (ไม่บังคับ)
ใช้ Firestore emulator แล้วตั้ง `FIRESTORE_EMULATOR_HOST=localhost:8080 GOOGLE_CLOUD_PROJECT=demo-party npm run dev` — มี env นี้แล้วจะใช้ Firestore อัตโนมัติ

## A2. ทดสอบมือถือในวง Wi-Fi เดียวกัน (ไม่ต้องขึ้น Vercel)
```bash
npm run dev
```
- เปิดหน้า host บนคอม **ผ่าน IP ของเครื่อง** เช่น `http://192.168.1.20:3000/lucky/gacha/host` (ดู IP: macOS `ipconfig getifaddr en0` · Windows `ipconfig`)
  ถ้าเปิดด้วย `localhost` QR จะชี้ไป `localhost` ซึ่งมือถือเข้าไม่ได้ (หน้า host จะขึ้นแถบเตือน)
- มือถือต้องต่อ Wi-Fi วงเดียวกัน · Wi-Fi บริษัท/โรงแรมบางที่กันเครื่องคุยกันเอง (client isolation) → ใช้ hotspot มือถือแทน หรือขึ้น Vercel
- ไม่ต้องตั้ง Redis: เครื่องที่รัน `npm run dev` เก็บข้อมูลไว้ในหน่วยความจำ (หายเมื่อปิด server)

## C. ทดสอบข้ามแพลตฟอร์ม (ก่อนวันงาน)
| อุปกรณ์ | เบราว์เซอร์ |
|---|---|
| Windows | Chrome, Edge |
| macOS | Safari, Chrome |
| iPhone | Safari (iOS 16+) |
| Android | Chrome |
| โปรเจกเตอร์ | 1920×1080 เต็มจอ (F11 / ⌃⌘F) |
