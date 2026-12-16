# roomtest — เว็บจองห้องประชุม

เว็บจองห้องประชุม 4 ห้อง หน้าเว็บไฟล์เดียว `index.html` + API บน Vercel Functions + ฐานข้อมูล Neon Postgres
ข้อมูลการจองแชร์กันทุกเครื่อง

## โครงสร้าง
- `index.html` หน้าเว็บ (HTML + CSS + JS ธรรมดา)
- `api/` Vercel Functions: `register`, `login`, `logout`, `me`, `bookings` (GET / POST / DELETE)
- `api/_lib.js` เชื่อมฐานข้อมูล, hash รหัสผ่าน (scrypt), session (HttpOnly cookie)
- `db/schema.sql` โครงสร้างตาราง

## ตั้งค่า
ตั้ง Environment Variable `DATABASE_URL` (connection string ของ Neon) ใน Vercel → Project Settings → Environment Variables
แล้ว redeploy

## ความปลอดภัย
- รหัสผ่านเก็บเป็น scrypt hash + salt ไม่เก็บข้อความตรง
- session token เก็บใน HttpOnly cookie และเก็บเป็น SHA-256 ในฐานข้อมูล
- กฎทั้งหมด (ห้ามจองซ้ำ, ห้ามจองย้อนหลัง, ยกเลิกได้เฉพาะของตัวเอง) ตรวจที่ฝั่งเซิร์ฟเวอร์
- เวลา "ย้อนหลัง" คิดตามเวลาประเทศไทย (UTC+7)

สเปกเดิมดูที่ [SPEC.md](SPEC.md)
