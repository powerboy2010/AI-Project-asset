# แผนการสร้าง: ระบบทะเบียนทรัพย์สิน IT

อ้างอิง design: `docs/superpowers/specs/2026-11-29-it-asset-management-design.md` (อนุมัติ 2026-11-29)

หลักการ:

- ทำทีละขั้น และจบแต่ละขั้นด้วยของที่ทดสอบได้จริง
- ทุกขั้นมี test ของ logic สำคัญ ได้แก่ สิทธิ์, การจองซ้อน, การหน่วง login, และผลตรวจนับ
- พัฒนาและทดสอบบนเครื่องพัฒนาของผู้ใช้ (macOS หรือ Windows) ซึ่งทำหน้าที่เป็น test server (ขั้น 0.5) แล้วค่อยติดตั้งบน Windows Server 2022 ในขั้นสุดท้าย
- โค้ดต้องทำงานได้ทั้ง macOS และ Windows ห้ามเขียน path ตายตัว ทุก path อ่านจาก env (`STORAGE_DIR`) และต่อด้วย `path.join` ไม่ใช้คำสั่ง shell ที่มีเฉพาะระบบใดระบบหนึ่งใน npm scripts

---

## ขั้น 0 — โครงโปรเจกต์

1. สร้างโปรเจกต์
   - Next.js (App Router, TypeScript, `output: "standalone"`)
   - ติดตั้ง Tailwind, shadcn/ui, ESLint, Prettier
2. ตั้งค่า Prisma และ PostgreSQL
   - ตั้งค่า Prisma ต่อกับ PostgreSQL
   - ทำ `.env.example` มีค่า `DATABASE_URL`, `AUTH_SECRET`, `STORAGE_DIR`
3. ตั้ง test
   - Vitest สำหรับ unit test และ integration test ที่ต่อ DB test จริง
   - Playwright สำหรับ E2E
4. Layout หลัก
   - sidebar ตามบทบาท และหน้าจอรองรับมือถือ
   - ข้อความภาษาไทยรวมไว้ในไฟล์เดียว (`messages/th.ts`)

**เสร็จเมื่อ:** `npm run dev` เปิดหน้าเปล่าได้ และ `npm test` ผ่าน

## ขั้น 0.5 — ตั้งเครื่องพัฒนาเป็น test server (ผู้ใช้เลือกวิธี A)

> เดิมวางแผนบน Mac ภายหลังผู้ใช้ย้ายไปทำงานบนเครื่องใหม่ หลักการเหมือนเดิมทุกข้อ ทั้ง macOS และ Windows ใช้ได้ (ถ้าเป็น Windows ต้องอนุญาต Node ใน Windows Defender Firewall แทน macOS Firewall)

1. ติดตั้ง PostgreSQL ตามคู่มือใน `README.md` (macOS ใช้ Postgres.app, Windows ใช้ตัวติดตั้งของ EDB) ให้เป็นเวอร์ชันหลักเดียวกับที่จะใช้บน Windows Server แล้วสร้าง DB 3 ตัว: `asset_dev` สำหรับพัฒนา, `asset_test` สำหรับ test อัตโนมัติ, `asset_staging` สำหรับจำลอง server
2. คำสั่งสำหรับโหมดจำลอง server
   - `npm run staging`: `next build` แล้ว `next start -H 0.0.0.0` ต่อกับ `asset_staging` และใช้ `.env.staging`
   - ทำให้เหมือน production ที่สุด ได้แก่ build แบบ standalone และ `NODE_ENV=production`
3. HTTPS ในเครื่องด้วย mkcert
   - สร้าง certificate สำหรับ `localhost` และ IP ของ Mac ในวง Wi‑Fi
   - รันผ่าน HTTPS (`next start` ต่อ proxy เล็ก ๆ เช่น `local-ssl-proxy` หรือ `next dev --experimental-https` ตอนพัฒนา)
   - คู่มือติดตั้ง root CA ของ mkcert บนมือถือ iOS/Android เพื่อให้มือถือเชื่อถือ certificate
4. ข้อมูลทดสอบ
   - `npm run db:reset`: ล้าง DB ของโหมดนั้นแล้วสร้างใหม่ + seed
   - seed ตัวอย่างสมจริง: Admin 2 คน, User 10 คน, ทรัพย์สินราว 200 ชิ้นหลายประเภทและแผนก, รูปตัวอย่าง, คำขอยืมสถานะต่าง ๆ, รอบตรวจนับ 1 รอบ
5. คู่มือ `docs/local-test-server.md`
   - ติดตั้ง, เริ่มและหยุด server, ดู IP เครื่อง, เข้าจากมือถือ, reset ข้อมูล
   - macOS Firewall: อนุญาต Node รับการเชื่อมต่อ
6. ข้อจำกัดที่ต้องรู้: ส่วนของ Windows (IIS, NSSM, PowerShell, Task Scheduler) ทดสอบบน Mac ไม่ได้ จะทดสอบครั้งแรกในขั้น 9

**เสร็จเมื่อ:** มือถือที่ต่อ Wi‑Fi เดียวกันเปิด `https://<IP ของ Mac>:<port>` ได้โดยไม่มีคำเตือน certificate, เปิดกล้องในหน้าเว็บได้, และ `npm run db:reset` ได้ข้อมูลตัวอย่างครบ

> หมายเหตุ: ขั้นที่ 0.5 ทำได้เมื่อมีหน้าเว็บจากขั้น 0 แล้ว ส่วน seed ข้อมูลเต็มจะเพิ่มทีละส่วนตามขั้น 1–7

## ขั้น 1 — ฐานข้อมูลหลัก

1. Prisma schema
   - `User`: username, ชื่อ, อีเมล, แผนก, role, status, `authSource`, passwordHash, failedCount, lockedUntil, deletedAt
   - ข้อมูลอ้างอิง: `AssetType`, `Brand`, `Department`, `Location`, `AssetStatus` (มี `systemMeaning`: IN_USE / BROKEN / SPARE / REJECT)
   - `Asset`: ฟิลด์ครบตาม design + remark + loanable + deletedAt
   - `AssetMac`, `AssetPhoto`
   - `AuditLog`: actor, action, entity, entityId, before, after, at
2. Partial unique index (เฉพาะแถวที่ `deletedAt IS NULL`) บน Asset IT No., Serial No. และ Asset Account No. เขียนเป็น SQL migration
3. Seed
   - ค่า Status ตั้งต้น 4 ค่า
   - ประเภทอุปกรณ์ตัวอย่าง
   - Admin คนแรก อ่านค่าจาก env

**เสร็จเมื่อ:** migrate และ seed ผ่านบน DB ใหม่ และ test ยืนยันว่าเลขซ้ำถูกปฏิเสธ แต่นำเลขของรายการที่ลบไปแล้วมาใช้ใหม่ได้

## ขั้น 2 — Login, สิทธิ์, User Management

1. ชั้นยืนยันตัวตน
   - interface `AuthProvider`
   - `LocalProvider` ใช้ argon2
   - Auth.js Credentials provider + session เก็บใน DB
2. การหน่วง login
   - login ผิดติดกัน 5 ครั้ง → ตั้ง `lockedUntil` = ตอนนี้ + 5 นาที
   - ระหว่างถูกหน่วง ระบบไม่ตรวจรหัสผ่าน
   - login สำเร็จหรือหมดเวลา → รีเซ็ตตัวนับ
   - ใช้ข้อความ error เดียวกันทุกกรณี
3. Middleware และ helper
   - เช็กทุก request ว่า session ยังใช้ได้, ผู้ใช้ไม่ถูก Block และไม่ถูกลบ
   - helper `requireRole("ADMIN")` ใช้ใน server action และ route
4. หน้า User Management (Admin)
   - รายชื่อ, ค้นหา, เพิ่ม, แก้ไข, ลบ (soft delete)
   - ตั้งหรือรีเซ็ตรหัสผ่าน, เปลี่ยน role, Block/Unblock, ปลดการหน่วง login
5. หน้าเปลี่ยนรหัสผ่านของตัวเอง
6. Audit log เหตุการณ์ login และทุกการแก้ไขผู้ใช้

**Test:**

- ผิด 5 ครั้งแล้วถูกหน่วง
- ครั้งที่ 6 ถูกปฏิเสธแม้รหัสถูก
- หลัง 5 นาทีเข้าได้
- ผู้ที่ถูก Block ระหว่างที่ session ยังเปิดอยู่จะถูกเด้งออกใน request ถัดไป
- User เข้าหน้า Admin ไม่ได้

## ขั้น 3 — ข้อมูลอ้างอิงและทะเบียนทรัพย์สิน

1. หน้า CRUD ข้อมูลอ้างอิง 5 ชนิด
   - ห้ามลบค่าที่ยังมีทรัพย์สินใช้อยู่
   - ค่า Status แก้ได้แค่ชื่อที่แสดง
2. ตารางทรัพย์สิน (TanStack Table, ทำงานฝั่ง server)
   - แบ่งหน้า, เรียงลำดับ, กรองทุกฟิลด์, ค้นหาข้อความรวมถึง remark
3. ฟอร์มเพิ่มและแก้ไข
   - validate ด้วย Zod
   - MAC ได้หลายค่าและ validate รูปแบบ
   - ผู้บันทึกและวันที่ ระบบใส่ให้อัตโนมัติ
4. รูปภาพ
   - อัปโหลดหลายรูป ย่อขนาดด้วย `sharp` แล้วเก็บใน `STORAGE_DIR`
   - ส่งรูปผ่าน route ที่ตรวจสิทธิ์
5. หน้ารายละเอียดทรัพย์สิน
   - ข้อมูลทั้งหมด, รูป, ประวัติการแก้ไข (จาก AuditLog), ช่องว่างไว้สำหรับประวัติการยืมจากขั้น 5
6. Soft delete และ audit log ทุกการเปลี่ยนแปลง ทำผ่าน service layer เดียว (`assetService`) เพื่อไม่ให้มีทางแก้ข้อมูลที่ข้ามการบันทึก

**Test:** CRUD, ข้อมูลซ้ำ, audit log บันทึกค่าเดิมและค่าใหม่ถูกต้อง, User ทั่วไปเรียก action ของ Admin ไม่ได้

## ขั้น 4 — Excel และป้าย QR

1. Export Excel ของตารางทรัพย์สิน (ตามตัวกรองปัจจุบัน) ด้วย `exceljs`
2. Import Excel
   - ดาวน์โหลด template ได้
   - อัปโหลดแล้วแสดงผลตรวจทุกแถว (ผ่าน, ผิด, ซ้ำ, อ้างค่าที่ยังไม่มี)
   - เลือกได้ว่าจะสร้างค่าอ้างอิงใหม่หรือข้ามแถว แล้วยืนยันบันทึกใน transaction เดียว
3. ป้าย QR
   - เลือกทรัพย์สินหลายชิ้นแล้วสร้าง PDF ป้าย (QR + Asset IT No. + ประเภท)
   - ใช้ระบบ PDF จากขั้น 4.4
4. ระบบ PDF กลาง
   - service สร้าง PDF จาก HTML ด้วย Playwright/Chromium
   - ฝังฟอนต์ Sarabun
   - ทดสอบว่าภาษาไทยตัดบรรทัดถูก

**Test:** import ไฟล์ที่มีแถวผิดปน, export แล้ว import กลับได้ค่าเหมือนเดิม

## ขั้น 5 — Catalog, การจอง, ยืม-คืน

1. Schema และ constraint
   - `LoanRequest`: เลขที่, ผู้ขอ, เหตุผล, startDate, endDate, status
   - `LoanItem`: assetId, status ต่อชิ้น, วันส่งมอบ, วันคืน, สภาพตอนคืน
   - Exclusion constraint (SQL migration, `btree_gist`): ห้าม `LoanItem` ของ asset เดียวกันมี `daterange` ซ้อนกัน เฉพาะสถานะ รออนุมัติ / อนุมัติ / ส่งมอบแล้ว
2. หน้าจัดการ Catalog (Admin)
   - เพิ่มหรือเอาเครื่องออกจาก catalog
   - แก้คำอธิบาย สเปก หมายเหตุการใช้ และจำนวนวันยืมสูงสุด
3. หน้า Catalog (User)
   - การ์ดของแต่ละเครื่อง กรองตามประเภท
   - เลือกช่วงวันแล้วแสดงเฉพาะเครื่องที่ว่าง ไม่แสดงเครื่องที่เป็น Broken/Reject
   - ใส่ตะกร้าได้หลายชิ้น แล้วส่งคำขอ
4. หน้าคำขอของฉัน (User): ดูสถานะ และยกเลิกคำขอที่ยังไม่ส่งมอบ
5. หน้าจัดการคำขอ (Admin)
   - อนุมัติหรือปฏิเสธทีละชิ้น
   - บันทึกส่งมอบ
   - บันทึกรับคืนพร้อมสภาพ ถ้าเสียเปลี่ยนเป็น Broken ได้ทันที
   - ไฮไลต์รายการที่เกินกำหนด
6. ปฏิทินการจองต่อเครื่อง
7. เอกสาร PDF
   - ใบยืมและใบคืน พร้อมช่องลงนาม
   - เลขที่เอกสารรันต่อเนื่องรายปี
8. แสดงประวัติการยืมในหน้ารายละเอียดทรัพย์สิน

**Test (สำคัญที่สุดของระบบ):**

- จองซ้อนวันถูกปฏิเสธ
- ส่งคำขอพร้อมกัน 2 คำขอ ผ่านแค่ 1
- ปฏิเสธหรือยกเลิกแล้ว วันที่ถูกปล่อยให้จองได้
- จองเกินจำนวนวันสูงสุดไม่ได้
- จองเครื่อง Broken ไม่ได้

## ขั้น 6 — การแจ้งเตือนในเว็บ

1. ตาราง `NotificationEvent` และ `Notification` (ต่อผู้รับ, มีสถานะอ่านแล้ว)
2. interface `NotificationChannel` + `InAppChannel`
3. ผูกกับเหตุการณ์
   - มีคำขอใหม่ → แจ้ง Admin ทุกคน
   - อนุมัติหรือปฏิเสธ → แจ้งผู้ขอ
   - ใกล้หรือเกินกำหนดคืน → ตรวจตอนผู้ใช้เปิดหน้าเว็บ ไม่ใช้งานตั้งเวลา
4. ไอคอนกระดิ่ง + หน้ารายการแจ้งเตือน

**เสร็จเมื่อ:** เพิ่ม `EmailChannel` ภายหลังได้โดยแก้แค่การลงทะเบียน channel

## ขั้น 7 — ตรวจนับประจำเดือน

1. Schema
   - `StocktakeRound`: ชื่อ, แผนกที่ครอบคลุม, เปิดโดย, เปิดเมื่อ, ปิดเมื่อ
   - `StocktakeItem`: snapshot ของ Location, Status และแผนก ณ วันเปิดรอบ, ผลตรวจ, ผู้ตรวจ, เวลา
2. เปิดรอบ
   - เลือกทุกแผนกหรือบางแผนก
   - สร้าง snapshot ไม่รวม Reject และระบุชิ้นที่อยู่ระหว่างยืมไว้
3. หน้าสแกนบนมือถือ
   - เปิดกล้องด้วย `@zxing/browser` หรือพิมพ์เลขเอง
   - แสดงข้อมูลเครื่อง แล้วกด "พบ" พร้อมแก้ Location/Status ได้ทันที (แก้ผ่าน `assetService` เพื่อให้เข้า audit log)
   - แสดงความคืบหน้าของรอบ
   - ถ้าสแกนเจอเครื่องที่ไม่อยู่ในรอบ ระบบเตือนและบันทึกเป็น "พบนอกรายการ"
4. ปิดรอบ
   - คำนวณผลเป็น พบ / ไม่พบ / ย้ายที่ / สถานะเปลี่ยน / อยู่ระหว่างยืม โดยเทียบกับ snapshot
   - Export Excel
5. เอกสารตรวจนับรายแผนก (PDF)
   - ตารางผลรายชิ้น และสรุปจำนวน ครบ/ไม่ครบ
   - ช่องลงนามผู้ตรวจและหัวหน้าแผนก
   - ออกได้ทีละแผนกหรือรวมทุกแผนก

**Test:** การคำนวณผลทุกกรณี, ของที่ถูกยืมไม่ถูกนับว่าไม่พบ, ปิดรอบแล้วแก้ผลไม่ได้

## ขั้น 8 — Dashboard

- การ์ดสรุปจำนวน และกราฟแยกตามประเภท สถานะ และแผนก (ไม่นับ Reject เป็นค่าเริ่มต้น)
- คำขอที่รออนุมัติ, รายการที่ยืมอยู่และที่เกินกำหนด
- ความคืบหน้าของรอบตรวจนับที่เปิดอยู่

## ขั้น 9 — ติดตั้งบน Windows Server 2022

1. คู่มือติดตั้ง (`docs/deploy-windows.md`)
   - Node.js LTS, PostgreSQL (สร้าง DB และ user แยกสำหรับระบบ)
   - Playwright Chromium สำหรับสร้าง PDF
2. Script `deploy.ps1`
   - build standalone, คัดลอกไฟล์, `prisma migrate deploy`, restart service
3. รัน Node เป็น Windows Service ด้วย NSSM
4. IIS
   - URL Rewrite + ARR เป็น reverse proxy
   - ผูก HTTPS certificate จาก CA ภายใน
   - จำกัดการเข้าถึงเฉพาะเครือข่ายภายใน
5. Task Scheduler
   - `pg_dump` รายวัน + สำรองโฟลเดอร์ `STORAGE_DIR`
   - เก็บย้อนหลังตามที่กำหนด
6. ทดสอบบน server จริง
   - login, จอง, PDF ภาษาไทย
   - สแกน QR จากมือถือผ่าน HTTPS
   - restore backup

**เสร็จเมื่อ:** ใช้งานครบทุกฟังก์ชันจากมือถือและ PC ในเครือข่ายภายใน และทดสอบ restore backup สำเร็จ

---

## Phase ถัดไป (ไม่อยู่ในแผนนี้)

- Login ด้วย AD (`LdapProvider`)
- อีเมลแจ้งเตือน (`EmailChannel`) + งานตั้งเวลาเตือนเกินกำหนด
