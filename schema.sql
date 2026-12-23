-- หมายเหตุ: ไฟล์นี้คือโครงสร้างแบบ SQLite เพื่อเป็นเอกสารอ้างอิง ส่วน PostgreSQL ระบบสร้างตารางเทียบเท่าให้เองจาก db.js (SERIAL/BIGINT)
-- TBC School : โครงสร้างฐานข้อมูล (SQLite)  ไฟล์ข้อมูลจริง = school.db (สร้างอัตโนมัติเมื่อรัน server.js)
-- ไฟล์นี้ใช้เป็นเอกสารอ้างอิง/สร้างฐานข้อมูลเปล่าด้วย:  sqlite3 school.db < schema.sql

-- บัญชีผู้ใช้ (รหัสผ่านเก็บเป็น bcrypt hash ไม่เก็บรหัสจริง)
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, pass TEXT,
  role TEXT DEFAULT 'student',          -- student | teacher | advisor | admin | dev
  grade INTEGER, room INTEGER, no INTEGER,  -- ชั้น/ห้อง/เลขที่ (นักเรียน) หรือห้องที่ปรึกษา (advisor)
  created INTEGER);                     -- เวลา (มิลลิวินาที)
-- หมวดหมู่ปัญหา 2 ระดับ (parent = หมวดหลัก)
CREATE TABLE IF NOT EXISTS cats(
  id INTEGER PRIMARY KEY, parent INTEGER, name TEXT, icon TEXT DEFAULT 'other',
  target TEXT DEFAULT 'admin',          -- admin = ส่งผู้บริหาร | advisor = ส่งครูที่ปรึกษา
  sort INTEGER DEFAULT 0);
-- การแจ้งปัญหา
CREATE TABLE IF NOT EXISTS reports(
  id INTEGER PRIMARY KEY, user_id INTEGER,   -- ผู้แจ้ง (users.id)
  anon INTEGER DEFAULT 0,                    -- 1 = ไม่ระบุตัวตนต่อผู้รับ
  target TEXT, grade INTEGER, room INTEGER,  -- ส่งถึง admin หรือ advisor ของชั้น/ห้องนั้น
  cat INTEGER, sub INTEGER,                  -- cats.id หมวดหลัก / หมวดย่อย
  title TEXT, detail TEXT, place TEXT,
  status TEXT DEFAULT 'new',                 -- new | working | resolved
  note TEXT, resolver INTEGER, resolved_at INTEGER, created INTEGER);
-- อุปกรณ์ที่เปิดแจ้งเตือน (Web Push)
CREATE TABLE IF NOT EXISTS subs(endpoint TEXT PRIMARY KEY, data TEXT, user_id INTEGER);
-- รายชื่อนักเรียน/คะแนนรายวิชา ที่ครูที่ปรึกษาอัปโหลด (scores = JSON {"วิชา":คะแนน})
CREATE TABLE IF NOT EXISTS roster(id INTEGER PRIMARY KEY, grade INTEGER, room INTEGER, no INTEGER, name TEXT, code TEXT, scores TEXT);
-- ข้อความตั้งค่าแอป (school, banner)
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT);

-- ดัชนีเพื่อให้ค้นหาเร็ว
CREATE INDEX IF NOT EXISTS ix_users_role ON users(role,grade,room);
CREATE INDEX IF NOT EXISTS ix_rep_user ON reports(user_id,created);
CREATE INDEX IF NOT EXISTS ix_rep_inbox ON reports(target,grade,room,created);
CREATE INDEX IF NOT EXISTS ix_rep_status ON reports(status);
CREATE INDEX IF NOT EXISTS ix_subs_user ON subs(user_id);
CREATE INDEX IF NOT EXISTS ix_roster_room ON roster(grade,room,no);
