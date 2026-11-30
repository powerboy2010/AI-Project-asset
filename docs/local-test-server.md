# ใช้เครื่องพัฒนาเป็น test server

คู่มือนี้ทำให้เครื่องพัฒนา (Windows หรือ macOS) ทำหน้าที่เหมือน server จริง:

- build แบบ production
- เปิดผ่าน **HTTPS** เพราะมือถือต้องใช้ HTTPS ถึงจะเปิดกล้องสแกน QR ได้
- ให้มือถือที่ต่อ Wi‑Fi วงเดียวกันเข้าใช้ได้

```
มือถือ / PC  --https:3443-->  proxy (scripts/https-proxy.mjs)  --http:127.0.0.1:3001-->  Next.js standalone
```

ลำดับนี้เหมือนตอนติดตั้งจริงในขั้น 9 ซึ่ง IIS จะทำหน้าที่ proxy แทน

---

## 1. ตั้งค่าครั้งแรก (ทำครั้งเดียวต่อเครื่อง)

### 1.1 ฐานข้อมูล

ต้องตั้ง `.env` ตาม README หัวข้อ 4.1 ก่อน แล้วรัน:

```bash
npm run db:create
```

คำสั่งนี้สร้าง `asset_dev`, `asset_test`, `asset_staging` ตัวที่มีอยู่แล้วจะข้ามไป

จากนั้นคัดลอก `.env.staging.example` เป็น `.env.staging`:
- ใส่รหัสผ่าน postgres
- ใส่ `AUTH_SECRET` ใหม่ เป็นค่าสุ่มคนละค่ากับใน `.env`

### 1.2 ให้เครื่องเชื่อถือ certificate ของ mkcert

ติดตั้ง root CA ของ mkcert ลงเครื่อง ทำครั้งเดียว:

```bash
mkcert -install
```

- **Windows:** จะมีหน้าต่าง Security Warning ถามว่าจะติดตั้ง certificate หรือไม่ ให้กด **Yes**
- **macOS:** จะถามรหัสผ่านของเครื่อง

จากนั้นสร้าง certificate ของโปรเจกต์:

```bash
npm run cert
```

- certificate ใช้ได้กับ `localhost` และ IP ของเครื่องในวง Wi‑Fi
- ไฟล์อยู่ใน `certs/` ซึ่งไม่ถูก commit
- **ถ้า IP ของเครื่องเปลี่ยน ต้องรัน `npm run cert` ใหม่**

### 1.3 เปิด Firewall ให้มือถือเข้าได้

**Windows:** เปิด PowerShell แบบ **Run as Administrator** แล้วรัน:

```powershell
New-NetFirewallRule -DisplayName "IT Asset test server" -Direction Inbound -Protocol TCP -LocalPort 3000,3443 -Action Allow -Profile Private
```

- กฎนี้เปิดเฉพาะ port 3000 (โหมดพัฒนา) และ 3443 (staging)
- ใช้ได้เฉพาะเครือข่ายแบบ **Private** เช่น Wi‑Fi ที่บ้านหรือที่ทำงาน ไม่เปิดเมื่อต่อ Wi‑Fi สาธารณะ
- ตรวจว่า Wi‑Fi ตั้งเป็น Private ได้ที่ Settings → Network & internet → Wi‑Fi → ชื่อ Wi‑Fi → Network profile type

**macOS:** System Settings → Network → Firewall → Options → อนุญาต `node` รับการเชื่อมต่อ

### 1.4 ให้มือถือเชื่อถือ certificate

ดูตำแหน่งไฟล์ root CA:

```bash
mkcert -CAROOT
```

ส่งไฟล์ **`rootCA.pem`** ในโฟลเดอร์นั้นไปที่มือถือ เช่นทางอีเมลหรือ LINE ถึงตัวเอง

> ⚠️ ห้ามส่งไฟล์ `rootCA-key.pem` ให้ใคร ไฟล์นี้เป็นกุญแจลับ ถ้าหลุดไป คนอื่นจะสร้าง certificate ปลอมที่เครื่องนี้และมือถือเชื่อถือได้

**iPhone / iPad**

1. เปิดไฟล์ `rootCA.pem` แล้วเลือกติดตั้ง profile
2. ไปที่ Settings → General → VPN & Device Management → เลือก profile ของ mkcert → Install
3. ไปที่ Settings → General → About → **Certificate Trust Settings** → เปิดสวิตช์ของ mkcert

**Android**

1. ไปที่ Settings → Security (หรือ Security & privacy) → More security settings → Encryption & credentials → **Install a certificate** → **CA certificate**
2. ยืนยันคำเตือน แล้วเลือกไฟล์ `rootCA.pem`
3. ชื่อเมนูอาจต่างกันตามยี่ห้อ ถ้าหาไม่เจอ ให้ค้นคำว่า "certificate" ในช่องค้นหาของ Settings

> ⚠️ ถ้าเลิกใช้แล้ว ควรลบ certificate นี้ออกจากมือถือ ที่เมนูเดิม (Trusted credentials / Certificate Trust Settings)

---

## 2. ใช้งานประจำวัน

### เริ่ม test server

build ใหม่แล้วเปิด server:

```bash
npm run staging
```

ถ้า build แล้วและไม่ได้แก้โค้ด ใช้คำสั่งนี้ซึ่งเร็วกว่า:

```bash
npm run staging:start
```

หน้าจอจะแสดง URL ให้ เช่น:

```
https://localhost:3443
https://192.168.1.161:3443   <- open this on the phone
```

- เปิด URL ที่มี IP บนมือถือที่ต่อ Wi‑Fi วงเดียวกัน
- **หยุด server:** กด `Ctrl+C` ใน terminal

### โหมดพัฒนาผ่าน HTTPS

ใช้เมื่อต้องการทดสอบบนมือถือระหว่างแก้โค้ด หน้าเว็บจะ reload เองเมื่อโค้ดเปลี่ยน:

```bash
npm run dev:https
```

แล้วเปิด `https://<IP ของเครื่อง>:3000`

### ทดสอบกล้อง

1. เปิด `https://<IP>:3443/camera-test` บนมือถือ
2. กด **เปิดกล้อง** แล้วกดอนุญาต
3. ถ้าเห็นภาพจากกล้องหลังและข้อความ "กล้องทำงานปกติ" แปลว่าพร้อมใช้สแกน QR

### ดู IP ของเครื่อง

- **Windows:** `ipconfig` แล้วดูบรรทัด IPv4 Address ของ Wi‑Fi
- **macOS:** `ipconfig getifaddr en0`

---

## 3. ล้างและสร้างข้อมูลทดสอบใหม่

> ⚠️ คำสั่งในหัวข้อนี้ **ลบข้อมูลทั้งหมด** ในฐานข้อมูลนั้น แล้วสร้างใหม่พร้อมข้อมูลตัวอย่าง
> script อนุญาตเฉพาะ `asset_dev`, `asset_test`, `asset_staging` บน localhost เท่านั้น เพื่อกันการลบฐานข้อมูลจริงโดยไม่ตั้งใจ

| คำสั่ง | ล้างฐานข้อมูล |
|---|---|
| `npm run db:reset` | `asset_dev` (จาก `.env`) |
| `npm run db:reset:staging` | `asset_staging` (จาก `.env.staging`) |

- ข้อมูลตัวอย่าง (เมื่อ `SEED_DEMO_DATA="true"`): แผนก 10, สถานที่ 8, ยี่ห้อ 10, ทรัพย์สิน 200 ชิ้นหลายประเภทและสถานะ ส่วนคำขอยืมและรอบตรวจนับตัวอย่างจะเพิ่มในขั้น 5 และ 7
- Prisma ไม่ยอมให้ AI agent รันคำสั่งล้างฐานข้อมูลเองถ้าผู้ใช้ไม่ยืนยัน ให้รันคำสั่งเหล่านี้เองใน terminal

---

## 4. แก้ปัญหา

| อาการ | วิธีแก้ |
|---|---|
| มือถือขึ้นคำเตือน certificate ไม่ปลอดภัย | ทำข้อ 1.4 ให้ครบ (iPhone ต้องเปิดสวิตช์ใน Certificate Trust Settings ด้วย) หรือ IP เปลี่ยน ให้รัน `npm run cert` ใหม่ แล้ว restart server |
| มือถือเปิดหน้าเว็บไม่ได้เลย (timeout) | ตรวจ firewall (ข้อ 1.3), ตรวจว่า Wi‑Fi เป็น Private, และมือถือต่อ Wi‑Fi วงเดียวกัน (บาง Wi‑Fi สำหรับแขกจะไม่ให้อุปกรณ์มองเห็นกัน) |
| กล้องไม่เปิด / "ไม่ได้เปิดผ่าน HTTPS" | ต้องเปิดด้วย `https://` และไม่มีคำเตือน certificate |
| `Port 3443 already in use` | มี server เก่าค้างอยู่ ให้ปิด terminal เดิม หรือดูว่าโปรแกรมไหนใช้ port อยู่ด้วย `Get-NetTCPConnection -LocalPort 3443,3001` (Windows) แล้วหยุดโปรแกรมนั้น |
| `DATABASE_URL must point to asset_staging` | ตรวจไฟล์ `.env.staging` |

---

## 5. ข้อจำกัด

ส่วนที่เป็นของ Windows Server ได้แก่ IIS, NSSM (Windows Service), Task Scheduler และ certificate จาก CA ขององค์กร ยังไม่ได้ทดสอบในขั้นนี้ จะทดสอบครั้งแรกในขั้น 9
