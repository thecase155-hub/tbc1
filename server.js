// TBC School – ระบบแจ้งเหตุโรงเรียน : Express + (SQLite | PostgreSQL) + Web Push + SSE
const express=require('express'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken'),webpush=require('web-push'),fs=require('fs'),path=require('path'),D=require('./db'),crypto=require('crypto');
const{run,get,all,tx,ins,PG,MY,SRV}=D,PORT=process.env.PORT||3000,SECRET=process.env.JWT_SECRET||'เปลี่ยนค่านี้ก่อนใช้งานจริง';
const h=f=>(q,s,n)=>Promise.resolve(f(q,s,n)).catch(e=>{console.error(e);if(!s.headersSent)s.status(500).json({error:'เกิดข้อผิดพลาดของเซิร์ฟเวอร์'})});
const setting=async k=>((await get('SELECT v FROM settings WHERE k=?',k))||{}).v||'';
// บัญชีนักเรียนที่สร้างอัตโนมัติ: ชื่อผู้ใช้ = รหัสนักเรียน (ถ้าไม่มี = m<ชั้น>-<ห้อง>-<เลขที่>) อีเมลภายใน = <ชื่อผู้ใช้>@student.tbc
const ALPHA='ABCDEFGHJKMNPQRSTUVWXYZ23456789',genPass=()=>Array.from({length:6},()=>ALPHA[crypto.randomInt(ALPHA.length)]).join('');
const loginId=(g,r,x)=>String(x.code||'').trim().toLowerCase().replace(/[^a-z0-9._-]/g,'')||`m${g}-${r}-${String(+x.no||0).padStart(2,'0')}`;
const SEED=[['admin','safety','ความปลอดภัย',['อาวุธ/ภัยคุกคาม','คนแปลกหน้าเข้าโรงเรียน','อุบัติเหตุในโรงเรียน']],
['admin','bully','การกลั่นแกล้ง/ความรุนแรง',['ทะเลาะวิวาท','กลั่นแกล้งรังแก','ล่วงละเมิด/คุกคาม']],
['admin','building','อาคารสถานที่',['ห้องน้ำ','ไฟฟ้า/น้ำประปา','อุปกรณ์/ห้องเรียนชำรุด']],
['admin','drugs','ยาเสพติด/สิ่งผิดกฎหมาย',['บุหรี่/บุหรี่ไฟฟ้า','ยาเสพติด','การพนัน']],
['admin','health','สุขภาพ/อนามัย',['โรงอาหาร','โรคระบาด','บาดเจ็บ/เจ็บป่วย']],
['admin','study','การเรียนการสอน',['การสอน/ครู','ตารางเรียน/สอบ','ทุน/ค่าธรรมเนียม']],
['admin','other','อื่นๆ',[]],
['advisor','friend','ปัญหาเพื่อนในห้อง',['ทะเลาะกัน','ถูกแกล้ง','ถูกแยกออกจากกลุ่ม']],
['advisor','study','ปัญหาการเรียน',['ไม่เข้าใจบทเรียน','งานเยอะ/ส่งงาน','ผลการเรียน']],
['advisor','health','สุขภาพ/การขาดเรียน',['ป่วย/ลาป่วย','ขาดเรียน','บาดเจ็บ']],
['advisor','family','ครอบครัว/ส่วนตัว',['ปัญหาครอบครัว','ปัญหาการเงิน','ความเครียด/ต้องการคุย']],
['advisor','other','อื่นๆ',[]]];
const CI='INSERT INTO cats(parent,name,icon,target,sort) VALUES(?,?,?,?,?)';
const backup=()=>{if(SRV)return;try{fs.mkdirSync('backups',{recursive:true});const f='backups/school-'+new Date().toISOString().slice(0,10)+'.db';
 if(!fs.existsSync(f))D.raw.exec(`VACUUM INTO '${f}'`);fs.readdirSync('backups').sort().slice(0,-14).forEach(x=>fs.unlinkSync('backups/'+x))}catch(e){console.log('สำรองข้อมูลไม่สำเร็จ:',e.message)}};
let V;
async function init(){
 if(D.init)await D.init();
 await D.exec(D.ddl);
 if(!(await get('SELECT 1 x FROM cats'))){let o=0;for(const[t,ic,n,subs]of SEED){const id=await ins(CI,null,n,ic,t,o++);for(const[i,s]of subs.entries())await run(CI,id,s,ic,t,i)}}
 if(!(await get("SELECT 1 x FROM users WHERE role='dev'"))){const e=(process.env.DEV_EMAIL||'dev@school.local').toLowerCase(),p=process.env.DEV_PASSWORD||'dev12345';
  await run('INSERT INTO users(name,email,pass,role,created) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING','ผู้พัฒนา',e,bcrypt.hashSync(p,10),'dev',Date.now());
  console.log(`\n>>> สร้างบัญชีผู้พัฒนา: ${e} / ${p}  (ตั้งรหัสเองด้วยตัวแปร DEV_PASSWORD ก่อนรันครั้งแรก)\n`)}
 if(!fs.existsSync('vapid.json'))fs.writeFileSync('vapid.json',JSON.stringify(webpush.generateVAPIDKeys()));
 V=JSON.parse(fs.readFileSync('vapid.json'));webpush.setVapidDetails('mailto:admin@school.local',V.publicKey,V.privateKey);
 backup();setInterval(backup,6*3600e3);
 app.listen(PORT,()=>console.log(`TBC School พร้อมใช้งานที่ http://localhost:${PORT}  (ฐานข้อมูล: ${PG?'PostgreSQL':MY?'MySQL/MariaDB':'SQLite school.db'})`));
}
// ---- ผู้ใช้/สิทธิ์ ----
const USER='id,name,email,role,grade,room,no',load=id=>get(`SELECT ${USER} FROM users WHERE id=?`,id);
const auth=h(async(q,s,n)=>{let u=null;try{u=await load(jwt.verify((q.headers.authorization||'').slice(7)||q.query.t,SECRET).id)}catch{}
 if(!u)return s.status(401).json({error:'กรุณาเข้าสู่ระบบ'});q.user=u;n()});
const need=(...r)=>(q,s,n)=>r.includes(q.user.role)?n():s.status(403).json({error:'ไม่มีสิทธิ์'});
const out=u=>({token:jwt.sign({id:u.id},SECRET,{expiresIn:'30d'}),...u}),dev=[auth,need('dev')];
const app=express();app.use(express.json({limit:'1mb'}));app.use(express.static('public'));
// ---- เรียลไทม์ + พุช ----
const sse=new Map();
const emit=(ids,d)=>ids.forEach(i=>(sse.get(i)||[]).forEach(c=>c.write(`data: ${JSON.stringify(d)}\n\n`)));
const emitAll=d=>sse.forEach(set=>set.forEach(c=>c.write(`data: ${JSON.stringify(d)}\n\n`)));
const push=async(ids,p)=>{ids=[...new Set(ids)];if(!ids.length)return;
 for(const row of await all(`SELECT * FROM subs WHERE user_id IN (${ids.map(()=>'?').join()})`,...ids))
  try{await webpush.sendNotification(JSON.parse(row.data),JSON.stringify(p))}catch(e){if([404,410].includes(e.statusCode))await run('DELETE FROM subs WHERE endpoint=?',row.endpoint)}};
const changed=s=>{emitAll({type:'config'});s.json({ok:1})};
app.get('/api/stream',auth,(q,s)=>{s.set({'Content-Type':'text/event-stream','Cache-Control':'no-cache',Connection:'keep-alive'});s.flushHeaders();
 const id=q.user.id;if(!sse.has(id))sse.set(id,new Set());sse.get(id).add(s);const ka=setInterval(()=>s.write(': ka\n\n'),25000);
 q.on('close',()=>{clearInterval(ka);sse.get(id).delete(s)})});
app.get('/api/vapid',(q,s)=>s.json({key:V.publicKey}));
app.post('/api/subscribe',auth,h(async(q,s)=>{await run('INSERT INTO subs(endpoint,data,user_id) VALUES(?,?,?) ON CONFLICT(endpoint) DO UPDATE SET data=excluded.data,user_id=excluded.user_id',q.body.endpoint,JSON.stringify(q.body),q.user.id);s.json({ok:1})}));
// ---- สมัคร/เข้าสู่ระบบ (สมัครเองได้เฉพาะนักเรียน/ครู; ครูที่ปรึกษา-ผู้บริหารให้ผู้พัฒนากำหนด) ----
app.post('/api/register',h(async(q,s)=>{const{name,email,password,role,grade,room,no}=q.body||{},st=role!='teacher';
 if(!name||!email||!password||password.length<6)return s.status(400).json({error:'กรอกข้อมูลให้ครบ (รหัสผ่านอย่างน้อย 6 ตัว)'});
 if(/@student\.tbc$/i.test(String(email)))return s.status(400).json({error:'อีเมลนี้ใช้ไม่ได้'});
 if(st&&!(+grade>=1&&+grade<=6&&+room>=1))return s.status(400).json({error:'เลือกระดับชั้นและห้อง'});
 try{const id=await ins('INSERT INTO users(name,email,pass,role,grade,room,no,created) VALUES(?,?,?,?,?,?,?,?)',name.trim(),email.toLowerCase().trim(),bcrypt.hashSync(password,10),st?'student':'teacher',st?+grade:null,st?+room:null,st&&no?+no:null,Date.now());
  s.json(out(await load(id)))}catch(e){if(/unique|duplicate/i.test(e.message))return s.status(409).json({error:'อีเมลนี้ถูกใช้แล้ว'});throw e}}));
app.post('/api/login',h(async(q,s)=>{let em=String(q.body.email||'').toLowerCase().trim();if(em&&!em.includes('@'))em+='@student.tbc';
 const u=await get('SELECT * FROM users WHERE email=?',em);
 if(!u||!bcrypt.compareSync(q.body.password||'',u.pass))return s.status(401).json({error:'อีเมลหรือรหัสผ่านไม่ถูกต้อง'});s.json(out(await load(u.id)))}));
app.get('/api/me',auth,(q,s)=>s.json(q.user));
app.get('/api/config',h(async(q,s)=>s.json({school:(await setting('school'))||'โรงเรียนของเรา',banner:await setting('banner'),cats:await all('SELECT id,parent,name,icon,target FROM cats ORDER BY sort,id')})));
app.get('/api/advisors',auth,h(async(q,s)=>s.json(await all("SELECT name,grade,room FROM users WHERE role='advisor' AND grade IS NOT NULL ORDER BY grade,room"))));
// ---- รายงานเหตุ ----
const RSEL='SELECT r.*,u.name uname,u.grade ugrade,u.room uroom,u.no uno FROM reports r LEFT JOIN users u ON u.id=r.user_id';
const fmt=(r,v)=>{const mine=r.user_id==v.id,show=!r.anon||mine||v.role=='dev',{uname,ugrade,uroom,uno,user_id,resolver,...x}=r;
 return{...x,mine,author:show?uname+(ugrade?` ม.${ugrade}/${uroom}${uno?' เลขที่ '+uno:''}`:'')+(r.anon&&!mine?' [ไม่ระบุตัวตน]':''):'ไม่ระบุตัวตน'}};
const recips=r=>r.target=='admin'?all("SELECT id,role FROM users WHERE role IN ('admin','dev')"):all("SELECT id,role FROM users WHERE role='dev' OR (role='advisor' AND grade=? AND room=?)",r.grade,r.room);
const canManage=(u,r)=>u.role=='dev'||(u.role=='admin'&&r.target=='admin')||(u.role=='advisor'&&r.target=='advisor'&&r.grade==u.grade&&r.room==u.room);
app.get('/api/reports',auth,h(async(q,s)=>{const u=q.user;let w='r.user_id=?',a=[u.id];
 if(u.role=='dev'){w='1=1';a=[]}else if(u.role=='admin')w="(r.user_id=? OR r.target='admin')";
 else if(u.role=='advisor'){w="(r.user_id=? OR (r.target='advisor' AND r.grade=? AND r.room=?))";a=[u.id,u.grade,u.room]}
 s.json((await all(`${RSEL} WHERE ${w} ORDER BY r.created DESC LIMIT 300`,...a)).map(r=>fmt(r,u)))}));
app.post('/api/reports',auth,h(async(q,s)=>{const b=q.body||{},u=q.user,target=b.target=='advisor'?'advisor':'admin';
 if(!b.title||!b.cat)return s.status(400).json({error:'เลือกหมวดหมู่และใส่หัวข้อ'});
 let g=null,rm=null;if(target=='advisor'){g=+b.grade;rm=+b.room;if(!(g>0&&rm>0)||!(await get("SELECT 1 x FROM users WHERE role='advisor' AND grade=? AND room=?",g,rm)))return s.status(400).json({error:'ไม่พบครูที่ปรึกษาห้องนี้'})}
 const id=await ins('INSERT INTO reports(user_id,anon,target,grade,room,cat,sub,title,detail,place,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)',u.id,b.anon?1:0,target,g,rm,+b.cat,b.sub?+b.sub:null,String(b.title).slice(0,120),String(b.detail||'').slice(0,2000),String(b.place||'').slice(0,120),Math.min(+b.created||Date.now(),Date.now()));
 const r=await get(`${RSEL} WHERE r.id=?`,id),ids=await recips(r);emit([...ids.map(x=>x.id),u.id],{type:'refresh'});
 push(ids.filter(x=>x.role!='dev').map(x=>x.id),{title:`🚨 ${((await get('SELECT name FROM cats WHERE id=?',r.cat))||{}).name||'แจ้งเหตุ'}: ${r.title}`,body:r.target=='advisor'?`ถึงครูที่ปรึกษา ม.${g}/${rm}`:'ถึงผู้บริหาร',id}).catch(()=>{});
 s.json(fmt(r,u))}));
app.post('/api/reports/:id/status',auth,h(async(q,s)=>{const r=await get('SELECT * FROM reports WHERE id=?',+q.params.id);
 if(!r)return s.status(404).json({error:'ไม่พบรายการ'});if(!canManage(q.user,r))return s.status(403).json({error:'ไม่มีสิทธิ์'});
 const st=q.body.status;if(!['new','working','resolved'].includes(st))return s.status(400).json({error:'สถานะไม่ถูกต้อง'});
 await run('UPDATE reports SET status=?,note=?,resolver=?,resolved_at=? WHERE id=?',st,String(q.body.note||'').slice(0,1000),q.user.id,st=='resolved'?Date.now():null,r.id);
 emit([...(await recips(r)).map(x=>x.id),r.user_id],{type:'refresh'});
 push([r.user_id],{title:st=='resolved'?'✅ เรื่องที่คุณแจ้งได้รับการแก้ไขแล้ว':'🔧 กำลังดำเนินการเรื่องที่คุณแจ้ง',body:r.title,id:r.id}).catch(()=>{});
 s.json(fmt(await get(`${RSEL} WHERE r.id=?`,r.id),q.user))}));
// ---- รายชื่อนักเรียน/คะแนน (ครูที่ปรึกษาอัปโหลด) ----
const roomOf=q=>q.user.role=='advisor'?[q.user.grade,q.user.room]:[+q.query.grade||+(q.body||{}).grade,+q.query.room||+(q.body||{}).room];
app.get('/api/rooms',auth,need('advisor','admin','dev'),h(async(q,s)=>s.json(q.user.role=='advisor'?[{grade:q.user.grade,room:q.user.room}]:await all("SELECT grade,room FROM roster UNION SELECT grade,room FROM users WHERE role='advisor' AND grade IS NOT NULL ORDER BY grade,room"))));
app.get('/api/roster',auth,need('advisor','admin','dev'),h(async(q,s)=>{const[g,r]=roomOf(q);s.json((await all('SELECT no,name,code,scores FROM roster WHERE grade=? AND room=? ORDER BY no',g,r)).map(x=>({...x,login:loginId(g,r,x),scores:JSON.parse(x.scores||'{}')})))}));
app.post('/api/roster',auth,need('advisor','dev'),h(async(q,s)=>{const[g,r]=roomOf(q),rows=(q.body.rows||[]).filter(x=>x&&String(x.name||'').trim()).slice(0,100);
 if(!(g>0&&r>0))return s.status(400).json({error:'ยังไม่ได้กำหนดห้อง'});if(!rows.length)return s.status(400).json({error:'ไม่พบรายชื่อนักเรียน'});
 // สร้าง/อัปเดตบัญชีนักเรียนทุกคนในไฟล์ (คนที่มีบัญชีแล้วไม่เปลี่ยนรหัสผ่าน)
 const seen=new Set(),A=rows.map(x=>{x.no=+x.no||0;x.code=String(x.code||'').trim().slice(0,30);let id=loginId(g,r,x);if(seen.has(id)){x.code='';id=loginId(g,r,x)}seen.add(id);
  return{x,id,email:id+'@student.tbc',name:String(x.name).trim().slice(0,100)}});
 const ex=new Map((await all(`SELECT id,email FROM users WHERE email IN (${A.map(()=>'?').join()})`,...A.map(a=>a.email))).map(u=>[u.email,u.id]));
 for(const a of A)if(!ex.has(a.email)){a.pass=genPass();a.hash=await bcrypt.hash(a.pass,8)}
 await tx(async t=>{await t.run('DELETE FROM roster WHERE grade=? AND room=?',g,r);
  for(const a of A){await t.run('INSERT INTO roster(grade,room,no,name,code,scores) VALUES(?,?,?,?,?,?)',g,r,a.x.no,a.name,a.x.code,JSON.stringify(a.x.scores||{}));
   if(ex.has(a.email))await t.run('UPDATE users SET name=?,grade=?,room=?,no=? WHERE id=?',a.name,g,r,a.x.no||null,ex.get(a.email));
   else await t.run("INSERT INTO users(name,email,pass,role,grade,room,no,created) VALUES(?,?,?,'student',?,?,?,?)",a.name,a.email,a.hash,g,r,a.x.no||null,Date.now())}});
 s.json({ok:A.length,created:A.filter(a=>a.pass).map(a=>({no:a.x.no,name:a.name,login:a.id,password:a.pass})),existing:A.filter(a=>!a.pass).map(a=>({no:a.x.no,name:a.name,login:a.id}))})}));
// รีเซ็ตรหัสผ่านนักเรียน (ถ้ายังไม่มีบัญชีจะสร้างให้)
app.post('/api/roster/reset',auth,need('advisor','dev'),h(async(q,s)=>{const[g,r]=roomOf(q),no=+(q.body||{}).no;
 const x=await get('SELECT no,name,code FROM roster WHERE grade=? AND room=? AND no=?',g,r,no);if(!x)return s.status(404).json({error:'ไม่พบนักเรียน'});
 const id=loginId(g,r,x),email=id+'@student.tbc',pass=genPass(),hash=await bcrypt.hash(pass,8),u=await get('SELECT id FROM users WHERE email=?',email);
 if(u)await run('UPDATE users SET pass=? WHERE id=?',hash,u.id);else await run("INSERT INTO users(name,email,pass,role,grade,room,no,created) VALUES(?,?,?,'student',?,?,?,?)",x.name,email,hash,g,r,x.no||null,Date.now());
 s.json({name:x.name,login:id,password:pass,created:!u})}));
// เปลี่ยนรหัสผ่านของตัวเอง
app.post('/api/password',auth,h(async(q,s)=>{const{old,pass}=q.body||{};if(!pass||String(pass).length<6)return s.status(400).json({error:'รหัสผ่านใหม่อย่างน้อย 6 ตัว'});
 const u=await get('SELECT pass FROM users WHERE id=?',q.user.id);if(!bcrypt.compareSync(String(old||''),u.pass))return s.status(400).json({error:'รหัสผ่านเดิมไม่ถูกต้อง'});
 await run('UPDATE users SET pass=? WHERE id=?',bcrypt.hashSync(String(pass),10),q.user.id);s.json({ok:1})}));
// ---- ผู้พัฒนา: จัดการผู้ใช้ / หมวดหมู่ / ข้อความหน้าแอป ----
app.get('/api/admin/users',...dev,h(async(q,s)=>s.json(await all(`SELECT ${USER} FROM users ORDER BY role,grade,room,no,name LIMIT 1000`))));
app.post('/api/admin/users/:id',...dev,h(async(q,s)=>{const b=q.body,id=+q.params.id;
 if(!['student','teacher','advisor','admin','dev'].includes(b.role))return s.status(400).json({error:'สิทธิ์ไม่ถูกต้อง'});
 if(id==q.user.id&&b.role!='dev')return s.status(400).json({error:'ห้ามลดสิทธิ์ตัวเอง'});
 await run('UPDATE users SET role=?,grade=?,room=? WHERE id=?',b.role,b.grade?+b.grade:null,b.room?+b.room:null,id);emit([id],{type:'config'});s.json({ok:1})}));
app.post('/api/admin/cats',...dev,h(async(q,s)=>{const b=q.body||{},t=b.target=='advisor'?'advisor':'admin';if(!b.name)return s.status(400).json({error:'ใส่ชื่อ'});
 if(b.id){await run('UPDATE cats SET name=?,icon=?,target=?,sort=? WHERE id=?',b.name,b.icon||'other',t,+b.sort||0,+b.id);await run('UPDATE cats SET target=?,icon=? WHERE parent=?',t,b.icon||'other',+b.id)}
 else{const p=b.parent?await get('SELECT * FROM cats WHERE id=?',+b.parent):null;await run(CI,p?p.id:null,b.name,p?p.icon:b.icon||'other',p?p.target:t,+b.sort||0)}
 changed(s)}));
app.delete('/api/admin/cats/:id',...dev,h(async(q,s)=>{await run('DELETE FROM cats WHERE id=? OR parent=?',+q.params.id,+q.params.id);changed(s)}));
app.post('/api/admin/settings',...dev,h(async(q,s)=>{for(const k of['school','banner'])if(k in q.body)await run('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v',k,String(q.body[k]).slice(0,300));changed(s)}));
app.post('/api/admin/broadcast',...dev,h(async(q,s)=>{push((await all('SELECT DISTINCT user_id AS id FROM subs')).map(x=>x.id),{title:String(q.body.title||'ประกาศ').slice(0,80),body:String(q.body.body||'').slice(0,200),id:'b'+Date.now()}).catch(()=>{});s.json({ok:1})}));
// ---- ฐานข้อมูล: สถิติ / สำรอง / ส่งออก CSV (ผู้พัฒนาเท่านั้น; ไม่ส่งออกรหัสผ่าน) ----
app.get('/api/admin/stats',...dev,h(async(q,s)=>s.json({db:D.NAME,users:await all('SELECT role,COUNT(*) AS n FROM users GROUP BY role'),reports:await all('SELECT status,COUNT(*) AS n FROM reports GROUP BY status'),
 roster:(await get('SELECT COUNT(*) AS n FROM roster')).n,size:PG?(await get('SELECT pg_database_size(current_database()) AS n')).n:MY?Number((await get('SELECT SUM(data_length+index_length) AS n FROM information_schema.tables WHERE table_schema=DATABASE()')).n):fs.statSync('school.db').size,backups:!SRV&&fs.existsSync('backups')?fs.readdirSync('backups').length:0})));
app.get('/api/admin/backup',...dev,h(async(q,s)=>{const day=new Date().toISOString().slice(0,10);
 if(!SRV){const f=path.resolve(`tmp-backup-${Date.now()}.db`);D.raw.exec(`VACUUM INTO '${f.replace(/'/g,"''")}'`);return s.download(f,`school-backup-${day}.db`,()=>fs.unlink(f,()=>{}))}
 // ฐานข้อมูลแบบเซิร์ฟเวอร์: สร้างไฟล์ .sql (โครงสร้าง + ข้อมูลทั้งหมด) นำเข้าได้ด้วย phpMyAdmin > Import / psql
 const lit=v=>v==null?'NULL':typeof v=='number'?String(v):`'${String(v).replace(MY?/[\\']/g:/'/g,c=>c=="'"?"''":"\\\\")}'`;
 let o=`-- TBC School backup ${new Date().toISOString()}\n${MY?'SET NAMES utf8mb4;\n':''}${D.ddl}\n`;
 for(const t of['users','cats','reports','subs','roster','settings'])for(const r of await all(`SELECT * FROM ${t}`)){const c=Object.keys(r);o+=`INSERT INTO ${t}(${c.join(',')}) VALUES(${c.map(k=>lit(r[k])).join(',')});\n`}
 if(PG)for(const t of['users','cats','reports','roster'])o+=`SELECT setval(pg_get_serial_sequence('${t}','id'),GREATEST((SELECT COALESCE(MAX(id),1) FROM ${t}),1));\n`;
 s.set({'Content-Type':'application/sql; charset=utf-8','Content-Disposition':`attachment; filename="tbc-backup-${day}.sql"`});s.send(o)}));
const CC=(...p)=>MY?`CONCAT(${p.join(',')})`:p.join('||');
const TS=c=>MY?`DATE_FORMAT(FROM_UNIXTIME(${c}/1000),'%Y-%m-%d %H:%i:%s')`:PG?`to_char(to_timestamp(${c}/1000.0) AT TIME ZONE 'Asia/Bangkok','YYYY-MM-DD HH24:MI:SS')`:`datetime(${c}/1000,'unixepoch','+7 hours')`;
const EXPORTS={users:`SELECT id,name AS ชื่อ,email AS อีเมล,role AS สิทธิ์,grade AS ชั้น,room AS ห้อง,no AS เลขที่,${TS('created')} AS สมัครเมื่อ FROM users ORDER BY id`,
 reports:`SELECT r.id,${TS('r.created')} AS เวลา,u.name AS ผู้แจ้ง,CASE r.anon WHEN 1 THEN 'ใช่' ELSE '' END AS ไม่ระบุตัวตน,CASE r.target WHEN 'admin' THEN 'ผู้บริหาร' ELSE ${CC("'ครูที่ปรึกษา ม.'",'r.grade',"'/'",'r.room')} END AS ส่งถึง,c.name AS หมวด,sc.name AS หมวดย่อย,r.title AS หัวข้อ,r.detail AS รายละเอียด,r.place AS สถานที่,r.status AS สถานะ,r.note AS บันทึกการแก้ไข,${TS('r.resolved_at')} AS แก้ไขเมื่อ FROM reports r LEFT JOIN users u ON u.id=r.user_id LEFT JOIN cats c ON c.id=r.cat LEFT JOIN cats sc ON sc.id=r.sub ORDER BY r.id`};
app.get('/api/admin/export/:t',...dev,h(async(q,s)=>{const sql=EXPORTS[q.params.t];if(!sql)return s.status(404).json({error:'ไม่พบ'});
 const rows=await all(sql),cols=rows[0]?Object.keys(rows[0]):[],cell=v=>`"${String(v??'').replace(/"/g,'""')}"`;
 s.set({'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="${q.params.t}-${new Date().toISOString().slice(0,10)}.csv"`});
 s.send('\ufeff'+[cols,...rows.map(r=>cols.map(c=>r[c]))].map(r=>r.map(cell).join(',')).join('\n'))}));
init().catch(e=>{console.error('เริ่มระบบไม่สำเร็จ:',e.message);process.exit(1)});
