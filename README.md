# ระบบทะเบียนทรัพย์สิน IT (IT Asset Management)

ระบบเว็บสำหรับแผนก IT ใช้สำหรับ:

- เก็บทะเบียนทรัพย์สิน IT
- ให้พนักงานจองและยืมอุปกรณ์จาก catalog
- ตรวจนับทรัพย์สินประจำเดือนด้วยการสแกน QR และออกเอกสารให้แต่ละแผนก

**สถานะปัจจุบัน (2026-11-30):** ขั้น 0 (โครงโปรเจกต์) เสร็จแล้ว งานถัดไปคือ **ขั้น 0.5**

---

## 1. เอกสารในโปรเจกต์

| ไฟล์                                                               | เนื้อหา                                                    |
| ----------------------------------------------------------------- | -------------------------------------------------------- |
| `README.md` (ไฟล์นี้)                                                | จุดเริ่มต้น: เตรียมเครื่องจากศูนย์, วิธีส่งงานต่อให้ Claude, ความคืบหน้า |
| `docs/superpowers/specs/2026-11-29-it-asset-management-design.md` | เอกสารออกแบบที่อนุมัติแล้ว: ระบบต้องทำอะไร และทำไม              |
| `docs/superpowers/plans/2026-11-29-it-asset-management-plan.md`   | แผนการสร้างทีละขั้น (ขั้น 0 ถึง 9)                              |

## 2. สรุปการตัดสินใจหลัก

- **Tech stack:** Next.js (TypeScript) + PostgreSQL + Prisma, UI ใช้ Tailwind + shadcn/ui
- **Server จริง:** Windows Server 2022 ภายในองค์กร รัน Node เป็น Windows Service หลัง IIS พร้อม HTTPS ไม่ใช้ Docker
- **ระหว่างพัฒนา:** ใช้เครื่องพัฒนาเป็น test server (ขั้น 0.5) แล้วค่อยติดตั้งบน server จริง
- **Login:** รอบแรกใช้บัญชี local พร้อมหน้า User Management ส่วน AD ทำ phase หลัง โดยออกแบบให้เสียบเพิ่มได้
  - login ผิดเกิน 5 ครั้ง ต้องรอ 5 นาที
- **บทบาท:** Admin (IT) และ User ส่วนการ Block เป็นสถานะของบัญชี ไม่ใช่บทบาท
- **การยืม:**
  - User เลือกเครื่องเองจาก catalog ได้หลายชิ้นในคำขอเดียว
  - จองล่วงหน้าได้ และฐานข้อมูลกันไม่ให้จองซ้อนวัน
  - ออกใบยืม-คืนเป็น PDF
- **ตรวจนับ:** มีเฉพาะ Admin สแกน QR ด้วยมือถือ แล้วออกเอกสารรายแผนกว่าครบหรือไม่ครบ
- **แจ้งเตือน:** ตอนนี้แจ้งในเว็บอย่างเดียว ออกแบบไว้ให้เพิ่มอีเมลภายหลัง
- **ประวัติข้อมูล:** ลบแบบ soft delete และบันทึก audit log ทุกการแก้ไข

---

## 3. เตรียมเครื่องใหม่ตั้งแต่ศูนย์

ติดตั้งตามลำดับนี้ เลือกทำตามระบบปฏิบัติการของเครื่องที่ใช้

### 3.1 Windows 10/11

เปิด **PowerShell** แล้วรันทีละบรรทัด (ใช้ `winget` ที่มากับ Windows):

```powershell
winget install --id Git.Git -e
```

```powershell
winget install --id OpenJS.NodeJS.LTS -e
```

```powershell
winget install --id PostgreSQL.PostgreSQL.17 -e
```

```powershell
winget install --id Microsoft.VisualStudioCode -e
```

```powershell
winget install --id FiloSottile.mkcert -e
```

- ระหว่างติดตั้ง PostgreSQL ให้ตั้งรหัสผ่านของผู้ใช้ `postgres` และ**จดไว้** ใช้ port 5432 ตามค่าเริ่มต้น
- ติดตั้งเสร็จแล้ว **ปิดและเปิด PowerShell ใหม่** เพื่อให้คำสั่งใหม่ใช้งานได้

### 3.2 macOS

1. ติดตั้ง Homebrew ตามคำแนะนำที่ https://brew.sh
2. ติดตั้งเครื่องมือ:

```bash
brew install git node mkcert
```

3. ติดตั้ง PostgreSQL ด้วย **Postgres.app** (https://postgresapp.com) แล้วกด Initialize
4. ติดตั้ง VS Code จาก https://code.visualstudio.com

### 3.3 ตั้งชื่อผู้ใช้ของ Git (ทำครั้งเดียว)

```bash
git config --global user.name "ชื่อของคุณ"
```

```bash
git config --global user.email "อีเมลที่ใช้กับ GitHub"
```

### 3.4 ติดตั้ง Claude

ติดตั้ง Claude desktop app (ใช้แท็บ Code) หรือ Claude Code ตามคู่มือที่ https://claude.com/claude-code

### 3.5 ตรวจว่าเครื่องพร้อม

รันทีละคำสั่ง ถ้าทุกคำสั่งแสดงเลขเวอร์ชันได้ ถือว่าเครื่องพร้อม:

```bash
git --version
```

```bash
node --version
```

```bash
npm --version
```

```bash
psql --version
```

```bash
mkcert -version
```

- **Windows:** ถ้า `psql` ไม่เจอ ให้เพิ่ม `C:\Program Files\PostgreSQL\17\bin` เข้าไปใน PATH
- **macOS:** ถ้า `psql` ไม่เจอ ให้ทำตามขั้นตอน "Configure your $PATH" ของ Postgres.app

### 3.6 ดึงโปรเจกต์ลงเครื่อง

```bash
git clone https://github.com/powerboy2010/AI-Project-asset.git
```

```bash
cd AI-Project-asset
```

---

## 4. เริ่ม session ใหม่กับ Claude

1. เปิด Claude แล้วเลือกโฟลเดอร์ `AI-Project-asset` เป็นโฟลเดอร์ของ session
2. คัดลอกข้อความนี้ไปส่งเป็นข้อความแรก:

```text
นี่คือโปรเจกต์ระบบทะเบียนทรัพย์สิน IT ที่ออกแบบและวางแผนไว้แล้ว
อ่าน README.md, เอกสารออกแบบใน docs/superpowers/specs/ และแผนใน docs/superpowers/plans/ ให้ครบก่อน
จากนั้นเริ่มทำขั้นถัดไปที่ยังไม่ได้ติ๊กในหัวข้อ "ความคืบหน้า" ของ README.md
ทำทีละขั้น ทดสอบให้ผ่าน แล้วอัปเดต README.md, commit และ push เมื่อจบแต่ละขั้น
เครื่องนี้เป็น [Windows / macOS] และติดตั้งเครื่องมือตามหัวข้อ 3 ของ README.md แล้ว
```

3. แก้ `[Windows / macOS]` ให้ตรงกับเครื่องที่ใช้

---

## 4.1 ตั้งค่าโปรเจกต์ครั้งแรก (หลัง clone)

1. ติดตั้ง package (จะสร้าง Prisma Client ให้อัตโนมัติ):

```bash
npm install
```

```bash
npx playwright install chromium
```

2. สร้างไฟล์ตั้งค่าจากตัวอย่าง (ไฟล์ `.env*` ไม่ถูก commit):
   - คัดลอก `.env.example` เป็น `.env` และ `.env.test.example` เป็น `.env.test`
   - แก้ `CHANGE_ME` ใน `DATABASE_URL` ของทั้งสองไฟล์เป็นรหัสผ่านของผู้ใช้ `postgres`
   - ใน `.env` ตั้ง `AUTH_SECRET` เป็นค่าสุ่ม: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
3. สร้างฐานข้อมูล (ถามรหัสผ่าน `postgres` ทุกคำสั่ง):

```bash
psql -U postgres -h localhost -c "CREATE DATABASE asset_dev"
```

```bash
psql -U postgres -h localhost -c "CREATE DATABASE asset_test"
```

## 4.2 คำสั่งที่ใช้บ่อย

| คำสั่ง | ใช้ทำอะไร |
|---|---|
| `npm run dev` | เปิดเว็บโหมดพัฒนาที่ http://localhost:3000 |
| `npm test` | รัน unit test และ integration test ที่ต่อ DB `asset_test` (อ่านจาก `.env.test`) |
| `npm run test:unit` | รันเฉพาะ unit test (ไม่ต้องมี DB) |
| `npm run test:e2e` | รัน E2E ด้วย Playwright ทั้งขนาดจอ desktop และมือถือ |
| `npm run lint` / `npm run typecheck` | ตรวจโค้ด |
| `npm run format` | จัดรูปแบบโค้ดด้วย Prettier |
| `npm run build` | build แบบ standalone สำหรับติดตั้งบน server |

### โครงสร้างโค้ด

- `src/app/(app)/` หน้าที่อยู่ภายใต้ layout หลัก (sidebar ตามบทบาท)
- `src/components/layout/` sidebar, เมนูมือถือ; `src/components/ui/` component ของ shadcn/ui
- `src/lib/` โค้ดฝั่ง logic: `db.ts` (Prisma), `navigation.ts` (เมนูตามบทบาท), `storage.ts` (path ใน `STORAGE_DIR`)
- `src/messages/th.ts` ข้อความภาษาไทยทั้งหมด
- `prisma/schema.prisma` schema ฐานข้อมูล; `tests/db/` integration test ที่ต่อ DB; `e2e/` E2E test

---

## 5. ความคืบหน้า

ติ๊กเมื่อแต่ละขั้นเสร็จและ test ผ่านแล้ว รายละเอียดของแต่ละขั้นอยู่ในแผนการสร้าง

- [x] ออกแบบระบบ (design doc อนุมัติแล้ว)
- [x] วางแผนการสร้าง
- [x] เตรียมเครื่องพัฒนา (หัวข้อ 3)
- [x] ขั้น 0: โครงโปรเจกต์ Next.js + เครื่องมือ test
- [ ] ขั้น 0.5: ตั้งเครื่องพัฒนาเป็น test server (PostgreSQL, HTTPS ให้มือถือเข้าได้, ข้อมูลทดสอบ)
- [ ] ขั้น 1: ฐานข้อมูลหลัก
- [ ] ขั้น 2: Login, การรอ 5 นาทีเมื่อ login ผิด, การ Block, User Management
- [ ] ขั้น 3: ข้อมูลอ้างอิงและทะเบียนทรัพย์สิน
- [ ] ขั้น 4: Excel, ป้าย QR, ระบบสร้าง PDF ภาษาไทย
- [ ] ขั้น 5: Catalog, การจองแบบกันจองซ้อน, ใบยืม-คืน
- [ ] ขั้น 6: แจ้งเตือนในเว็บ
- [ ] ขั้น 7: ตรวจนับประจำเดือนและเอกสารรายแผนก
- [ ] ขั้น 8: Dashboard
- [ ] ขั้น 9: ติดตั้งบน Windows Server 2022

**Phase ถัดไป (ยังไม่ทำ):** Login ด้วย AD, อีเมลแจ้งเตือน
