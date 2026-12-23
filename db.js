// db.js – เลือกฐานข้อมูลอัตโนมัติจาก DATABASE_URL
//   ไม่ตั้ง                         = SQLite (ไฟล์ school.db)
//   postgres://user:pass@host/db    = PostgreSQL
//   mysql://root@127.0.0.1:3306/tbc = MySQL / MariaDB (เช่น XAMPP) — สร้างฐานข้อมูลให้อัตโนมัติถ้ายังไม่มี
const URL_=process.env.DATABASE_URL||'',PG=/^postgres/i.test(URL_),MY=/^mysql/i.test(URL_),P=a=>a.map(x=>x===undefined||(typeof x=='number'&&isNaN(x))?null:x);
let m,ddl;
if(PG){
 const{Pool,types}=require('pg');types.setTypeParser(20,Number);
 const pool=new Pool({connectionString:URL_,ssl:process.env.PGSSL=='1'?{rejectUnauthorized:false}:undefined,max:10});
 const q=s=>{let i=0;return s.replace(/\?/g,()=>'$'+(++i))};
 const mk=c=>({run:async(s,...a)=>({changes:(await c.query(q(s),P(a))).rowCount}),all:async(s,...a)=>(await c.query(q(s),P(a))).rows,get:async(s,...a)=>(await c.query(q(s),P(a))).rows[0],exec:s=>c.query(s)});
 m={...mk(pool),tx:async f=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await f(mk(c));await c.query('COMMIT');return r}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}}};
 m.ins=async(s,...a)=>(await m.get(s+' RETURNING id',...a)).id;
}else if(MY){
 const mysql=require('mysql2/promise'),u=new URL(URL_),dbn=decodeURIComponent(u.pathname.slice(1))||'tbc';
 const cfg={host:u.hostname,port:+u.port||3306,user:decodeURIComponent(u.username)||'root',password:decodeURIComponent(u.password),charset:'utf8mb4'};
 let pool;const px={query:(...a)=>pool.query(...a)};
 // แปลงไวยากรณ์ upsert แบบ PostgreSQL/SQLite -> MySQL
 const tr=s=>/ON CONFLICT DO NOTHING/i.test(s)?s.replace(/^\s*INSERT/i,'INSERT IGNORE').replace(/\s*ON CONFLICT DO NOTHING/i,''):s.replace(/ON CONFLICT\s*\([^)]*\)\s*DO UPDATE SET/i,'ON DUPLICATE KEY UPDATE').replace(/excluded\.(\w+)/g,'VALUES($1)');
 const mk=c=>({run:async(s,...a)=>({changes:(await c.query(tr(s),P(a)))[0].affectedRows}),all:async(s,...a)=>(await c.query(tr(s),P(a)))[0],get:async(s,...a)=>(await c.query(tr(s),P(a)))[0][0],
  exec:async s=>{for(const x of s.split(';'))if(x.trim())await c.query(x)}});
 m={...mk(px),
  init:async()=>{const c=await mysql.createConnection(cfg);await c.query(`CREATE DATABASE IF NOT EXISTS \`${dbn.replace(/`/g,'')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);await c.end();
   pool=mysql.createPool({...cfg,database:dbn,connectionLimit:10});pool.pool.on('connection',c=>c.query("SET time_zone='+07:00'"))},
  tx:async f=>{const c=await pool.getConnection();try{await c.beginTransaction();const r=await f(mk(c));await c.commit();return r}catch(e){await c.rollback();throw e}finally{c.release()}},
  ins:async(s,...a)=>(await pool.query(tr(s),P(a)))[0].insertId};
}else{
 const{DatabaseSync}=require('node:sqlite'),d=new DatabaseSync('school.db');d.exec('PRAGMA journal_mode=WAL');
 const x={run:async(s,...a)=>d.prepare(s).run(...P(a)),all:async(s,...a)=>d.prepare(s).all(...P(a)),get:async(s,...a)=>d.prepare(s).get(...P(a)),exec:async s=>d.exec(s)};
 m={...x,raw:d,tx:async f=>{d.exec('BEGIN');try{const r=await f(x);d.exec('COMMIT');return r}catch(e){try{d.exec('ROLLBACK')}catch{}throw e}}};
 m.ins=async(s,...a)=>(await x.get(s+' RETURNING id',...a)).id;
}
if(MY)ddl=`CREATE TABLE IF NOT EXISTS users(id INT AUTO_INCREMENT PRIMARY KEY,name VARCHAR(120),email VARCHAR(190) UNIQUE,pass VARCHAR(100),role VARCHAR(20) DEFAULT 'student',grade INT,room INT,no INT,created BIGINT,INDEX ix_users_role(role,grade,room)) DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS cats(id INT AUTO_INCREMENT PRIMARY KEY,parent INT,name VARCHAR(120),icon VARCHAR(30) DEFAULT 'other',target VARCHAR(10) DEFAULT 'admin',sort INT DEFAULT 0) DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS reports(id INT AUTO_INCREMENT PRIMARY KEY,user_id INT,anon INT DEFAULT 0,target VARCHAR(10),grade INT,room INT,cat INT,sub INT,title VARCHAR(255),detail TEXT,place VARCHAR(255),status VARCHAR(12) DEFAULT 'new',note TEXT,resolver INT,resolved_at BIGINT,created BIGINT,INDEX ix_rep_user(user_id,created),INDEX ix_rep_inbox(target,grade,room,created),INDEX ix_rep_status(status)) DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS subs(endpoint VARCHAR(512) PRIMARY KEY,data TEXT,user_id INT,INDEX ix_subs_user(user_id)) DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS roster(id INT AUTO_INCREMENT PRIMARY KEY,grade INT,room INT,no INT,name VARCHAR(120),code VARCHAR(40),scores TEXT,INDEX ix_roster_room(grade,room,no)) DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS settings(k VARCHAR(50) PRIMARY KEY,v TEXT) DEFAULT CHARSET=utf8mb4;`;
else{const ID=PG?'SERIAL PRIMARY KEY':'INTEGER PRIMARY KEY',BIG=PG?'BIGINT':'INTEGER';
 ddl=`CREATE TABLE IF NOT EXISTS users(id ${ID},name TEXT,email TEXT UNIQUE,pass TEXT,role TEXT DEFAULT 'student',grade INTEGER,room INTEGER,no INTEGER,created ${BIG});
CREATE TABLE IF NOT EXISTS cats(id ${ID},parent INTEGER,name TEXT,icon TEXT DEFAULT 'other',target TEXT DEFAULT 'admin',sort INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS reports(id ${ID},user_id INTEGER,anon INTEGER DEFAULT 0,target TEXT,grade INTEGER,room INTEGER,cat INTEGER,sub INTEGER,title TEXT,detail TEXT,place TEXT,status TEXT DEFAULT 'new',note TEXT,resolver INTEGER,resolved_at ${BIG},created ${BIG});
CREATE TABLE IF NOT EXISTS subs(endpoint TEXT PRIMARY KEY,data TEXT,user_id INTEGER);
CREATE TABLE IF NOT EXISTS roster(id ${ID},grade INTEGER,room INTEGER,no INTEGER,name TEXT,code TEXT,scores TEXT);
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY,v TEXT);
CREATE INDEX IF NOT EXISTS ix_users_role ON users(role,grade,room);
CREATE INDEX IF NOT EXISTS ix_rep_user ON reports(user_id,created);
CREATE INDEX IF NOT EXISTS ix_rep_inbox ON reports(target,grade,room,created);
CREATE INDEX IF NOT EXISTS ix_rep_status ON reports(status);
CREATE INDEX IF NOT EXISTS ix_subs_user ON subs(user_id);
CREATE INDEX IF NOT EXISTS ix_roster_room ON roster(grade,room,no);`}
module.exports={...m,PG,MY,SRV:PG||MY,NAME:PG?'postgres':MY?'mysql':'sqlite',ddl};
