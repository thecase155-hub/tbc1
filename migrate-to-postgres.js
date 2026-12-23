// ย้ายข้อมูลจาก school.db (SQLite) ไป PostgreSQL หรือ MySQL/MariaDB ทั้งหมด (บัญชี หมวดหมู่ การแจ้งปัญหา รายชื่อ ฯลฯ)
// ใช้:  $env:DATABASE_URL="postgres://..." หรือ "mysql://root@127.0.0.1:3306/tbc" ; node migrate-to-postgres.js
if(!process.env.DATABASE_URL){console.error('ตั้งค่า DATABASE_URL ก่อน');process.exit(1)}
const{DatabaseSync}=require('node:sqlite'),D=require('./db');
const T=[['users','id,name,email,pass,role,grade,room,no,created'],['cats','id,parent,name,icon,target,sort'],
 ['reports','id,user_id,anon,target,grade,room,cat,sub,title,detail,place,status,note,resolver,resolved_at,created'],
 ['subs','endpoint,data,user_id'],['roster','id,grade,room,no,name,code,scores'],['settings','k,v']];
(async()=>{const src=new DatabaseSync('school.db');if(D.init)await D.init();await D.exec(D.ddl);
 for(const[t,cols]of T){const c=cols.split(','),rows=src.prepare(`SELECT ${cols} FROM ${t}`).all();
  for(const r of rows)await D.run(`INSERT INTO ${t}(${cols}) VALUES(${c.map(()=>'?').join()}) ON CONFLICT DO NOTHING`,...c.map(k=>r[k]));
  if(D.PG&&c.includes('id'))await D.exec(`SELECT setval(pg_get_serial_sequence('${t}','id'),GREATEST(COALESCE((SELECT MAX(id) FROM ${t}),1),1))`);
  console.log(`${t}: ${rows.length} แถว`)}
 console.log('ย้ายเสร็จแล้ว — รัน npm start โดยตั้ง DATABASE_URL เดิมไว้');process.exit(0)})().catch(e=>{console.error('ย้ายไม่สำเร็จ:',e.message);process.exit(1)});
