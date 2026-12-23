const ST={new:['ใหม่','#ef4444'],working:['กำลังดำเนินการ','#f59e0b'],resolved:['แก้ไขแล้ว','#10b981']};
const ROLE={student:'นักเรียน',teacher:'ครู/บุคลากร',advisor:'ครูที่ปรึกษา',admin:'ผู้บริหาร',dev:'ผู้พัฒนา'};
const ICONS=['safety','bully','building','drugs','health','study','family','friend','other'];
const $=s=>document.querySelector(s),ls=(k,v)=>v===undefined?JSON.parse(localStorage.getItem(k)||'null'):localStorage.setItem(k,JSON.stringify(v));
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const logout=()=>{['me','reports','q'].forEach(k=>localStorage.removeItem(k));location.replace('/login.html')};
let me=ls('me');if(!me||!me.token)logout();
let cfg=ls('cfg')||{school:'TBC',banner:'',cats:[]},reports=ls('reports')||[],tab='home',scope='inbox',sf='all',dv='users';
const isMgr=()=>['advisor','admin','dev'].includes(me.role);
const cat=id=>cfg.cats.find(c=>c.id==id)||{name:'?',icon:'other'};
const canManage=r=>me.role=='dev'||(me.role=='admin'&&r.target=='admin')||(me.role=='advisor'&&r.target=='advisor'&&r.grade==me.grade&&r.room==me.room);
const api=async(p,b,m)=>{const r=await fetch('/api/'+p,{method:m||(b?'POST':'GET'),headers:{'Content-Type':'application/json',Authorization:'Bearer '+me.token},body:b?JSON.stringify(b):undefined});
 const j=await r.json().catch(()=>({}));if(r.status==401)logout();if(!r.ok)throw Object.assign(new Error(j.error||'เกิดข้อผิดพลาด'),{status:r.status});return j};
const openSheet=h=>{$('#sheet').innerHTML=h;$('#modal').classList.add('on')},closeSheet=()=>$('#modal').classList.remove('on');
$('#modal').onclick=e=>{if(e.target.id=='modal')closeSheet()};
const on=(sel,ev,fn,root=document)=>root.querySelectorAll(sel).forEach(el=>el['on'+ev]=()=>fn(el));
const dl=(name,blob)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()};
// ---------- โครงหน้า ----------
function render(){$('#school').textContent=cfg.school;$('#banner').innerHTML=cfg.banner?`<div class="bn">📢 ${esc(cfg.banner)}</div>`:'';
 const tabs=[['home','รายการ','list']];if(isMgr())tabs.push(['roster','ห้องเรียน','roster']);if(me.role=='dev')tabs.push(['dev','ผู้พัฒนา','settings']);
 if(!tabs.some(t=>t[0]==tab))tab='home';
 $('#nav').innerHTML=tabs.length>1?tabs.map(t=>`<button data-t="${t[0]}" class="${tab==t[0]?'on':''}"><img class="i" src="/images/icons/${t[2]}.png" alt="">${t[1]}</button>`).join(''):'';
 $('#nav').style.display=tabs.length>1?'flex':'none';document.body.classList.toggle('hasnav',tabs.length>1);
 on('#nav button','click',b=>{tab=b.dataset.t;render()});
 ({home:viewHome,roster:viewRoster,dev:viewDev})[tab]()}
// ---------- รายการแจ้งเหตุ ----------
const card=r=>{const c=cat(r.cat),sc=r.sub?cat(r.sub):null,[sn,col]=r.pending?['รอส่ง','#6b7280']:ST[r.status||'new'];
 return `<div class="alert ${r.pending?'pending':''}" data-id="${r.id}"><img src="/images/categories/${c.icon}.png" alt=""><div style="flex:1;min-width:0"><h3>${esc(r.title)}</h3><p>${esc(c.name)}${sc?' › '+esc(sc.name):''}</p>
 <small>${r.target=='advisor'?`ครูที่ปรึกษา ม.${r.grade}/${r.room}`:'ผู้บริหาร'} · ${r.mine?'คุณ':esc(r.author)} · ${new Date(r.created).toLocaleString('th-TH')}</small></div><span class="bd" style="background:${col}">${sn}</span></div>`};
function viewHome(){const q=(ls('q')||[]).map(a=>({...a,pending:1,mine:1,id:'p'+a.created}));
 let list=reports.filter(r=>!isMgr()||(scope=='mine'?r.mine:!r.mine));const newN=reports.filter(r=>!r.mine&&r.status=='new').length;
 if(!isMgr()||scope=='mine')list=[...q,...list];
 const shown=list.filter(r=>sf=='all'||r.status==sf||(r.pending&&sf=='new'));
 $('#view').innerHTML=`${isMgr()?`<div class="seg"><button data-s="inbox" class="${scope=='inbox'?'on':''}">ที่ได้รับ${newN?` (${newN} ใหม่)`:''}</button><button data-s="mine" class="${scope=='mine'?'on':''}">ที่ฉันแจ้ง</button></div>`:''}
 <div class="chips">${['all','new','working','resolved'].map(k=>`<button class="chip ${sf==k?'on':''}" data-f="${k}">${k=='all'?'ทั้งหมด':ST[k][0]}</button>`).join('')}</div>
 ${shown.length?shown.map(card).join(''):'<div class="empty">ยังไม่มีรายการ</div>'}`;
 on('[data-s]','click',b=>{scope=b.dataset.s;render()});on('[data-f]','click',b=>{sf=b.dataset.f;render()});
 on('.alert','click',el=>{if(!String(el.dataset.id).startsWith('p'))detail(el.dataset.id)})}
function detail(id){const r=reports.find(x=>x.id==id);if(!r)return;const c=cat(r.cat),sc=r.sub?cat(r.sub):null,m=canManage(r),[sn,col]=ST[r.status||'new'];
 openSheet(`<h2 style="margin:0 0 4px">${esc(r.title)}</h2><p class="mut"><span class="bd" style="background:${col}">${sn}</span> ${esc(c.name)}${sc?' › '+esc(sc.name):''}</p>
 <p style="white-space:pre-wrap">${r.detail?esc(r.detail):'<i class="mut">ไม่มีรายละเอียด</i>'}</p>${r.place?`<p>📍 ${esc(r.place)}</p>`:''}
 <p class="mut">ถึง: ${r.target=='advisor'?`ครูที่ปรึกษา ม.${r.grade}/${r.room}`:'ผู้บริหาร'}<br>ผู้แจ้ง: ${r.mine?'คุณ'+(r.anon?' (ไม่ระบุตัวตนต่อผู้รับ)':''):esc(r.author)}<br>${new Date(r.created).toLocaleString('th-TH')}</p>
 ${r.note&&!m?`<div class="note"><b>ผลการดำเนินการ:</b> ${esc(r.note)}</div>`:''}
 ${m?`<textarea id="note" rows="2" placeholder="บันทึกการดำเนินการ (ผู้แจ้งจะเห็นข้อความนี้)">${esc(r.note)}</textarea>
 <button class="btn" data-st="working" style="background:#f59e0b">กำลังดำเนินการ</button><button class="btn" data-st="resolved" style="background:#10b981"><img class="i" src="/images/icons/check.png" alt="">แจ้งว่าแก้ไขแล้ว</button>`:''}
 <button class="btn ghost" id="x">ปิด</button><div class="err" id="derr"></div>`);
 $('#x').onclick=closeSheet;
 on('[data-st]','click',b=>api(`reports/${r.id}/status`,{status:b.dataset.st,note:$('#note').value}).then(()=>{closeSheet();loadReports()}).catch(e=>$('#derr').textContent=e.message),$('#sheet'))}
// ---------- แจ้งเหตุใหม่ ----------
async function openReport(){let adv;try{adv=await api('advisors');ls('adv',adv)}catch{adv=ls('adv')||[]}
 const f={target:'admin',grade:'',room:'',cat:null,sub:null,title:'',detail:'',place:'',anon:false};
 const keep=()=>{if($('#title')){f.title=$('#title').value;f.detail=$('#detail').value;f.anon=$('#anon').checked;if($('#place'))f.place=$('#place').value}};
 const draw=()=>{const tops=cfg.cats.filter(c=>!c.parent&&c.target==f.target),subs=f.cat?cfg.cats.filter(c=>c.parent==f.cat):[],
  grades=[...new Set(adv.map(a=>a.grade))],rooms=adv.filter(a=>a.grade==f.grade);
  $('#sheet').innerHTML=`<h2 style="margin:0 0 8px">แจ้งเหตุ</h2>
  <div class="seg two"><button data-t="admin" class="${f.target=='admin'?'on':''}"><img src="/images/categories/building.png" alt=""><span>แจ้งผู้บริหาร<small>ปัญหาในโรงเรียน</small></span></button>
  <button data-t="advisor" class="${f.target=='advisor'?'on':''}"><img src="/images/categories/friend.png" alt=""><span>แจ้งครูที่ปรึกษา<small>เรื่องในห้องเรียน</small></span></button></div>
  ${f.target=='advisor'?(adv.length?`<div class="row"><select id="g"><option value="">ระดับชั้น</option>${grades.map(g=>`<option value="${g}" ${g==f.grade?'selected':''}>ม.${g}</option>`).join('')}</select>
  <select id="r"><option value="">ห้อง / ครูที่ปรึกษา</option>${rooms.map(a=>`<option value="${a.room}" ${a.room==f.room?'selected':''}>ห้อง ${a.room} – ${esc(a.name)}</option>`).join('')}</select></div>`:'<p class="mut">ยังไม่มีครูที่ปรึกษาในระบบ</p>'):''}
  <div class="grid">${tops.map(c=>`<button class="pick ${c.id==f.cat?'on':''}" data-c="${c.id}"><img src="/images/categories/${c.icon}.png" alt="">${esc(c.name)}</button>`).join('')}</div>
  ${subs.length?`<div class="chips">${subs.map(c=>`<button class="chip ${c.id==f.sub?'on':''}" data-sub="${c.id}" style="padding:6px 12px">${esc(c.name)}</button>`).join('')}</div>`:''}
  <input id="title" maxlength="120" placeholder="เรื่องที่แจ้ง (สั้นๆ)" value="${esc(f.title)}"><textarea id="detail" rows="3" placeholder="รายละเอียด">${esc(f.detail)}</textarea>
  ${f.target=='admin'?`<input id="place" placeholder="สถานที่เกิดเหตุ (ถ้ามี)" value="${esc(f.place)}">`:''}
  <label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="anon" style="width:auto;margin:0" ${f.anon?'checked':''}> ไม่ระบุตัวตนต่อผู้รับ (ผู้พัฒนาระบบยังตรวจสอบได้)</label>
  <button class="btn" id="send"><img class="i" src="/images/icons/send.png" alt="">ส่งแจ้งเหตุ</button><button class="btn ghost" id="x">ยกเลิก</button><div class="err" id="serr"></div>`;
  const s=$('#sheet');on('[data-t]','click',b=>{keep();f.target=b.dataset.t;f.cat=f.sub=null;draw()},s);on('[data-c]','click',b=>{keep();f.cat=+b.dataset.c;f.sub=null;draw()},s);
  on('[data-sub]','click',b=>{keep();f.sub=+b.dataset.sub;draw()},s);
  if($('#g'))$('#g').onchange=e=>{keep();f.grade=e.target.value;f.room='';draw()};if($('#r'))$('#r').onchange=e=>{f.room=e.target.value};
  $('#x').onclick=closeSheet;
  $('#send').onclick=()=>{keep();const err=m=>$('#serr').textContent=m;
   if(f.target=='advisor'&&!(f.grade&&f.room))return err('เลือกห้องของครูที่ปรึกษา');if(!f.cat)return err('เลือกหมวดหมู่');if(!f.title.trim())return err('ใส่หัวข้อเรื่อง');
   ls('q',[...(ls('q')||[]),{target:f.target,grade:f.grade,room:f.room,cat:f.cat,sub:f.sub,title:f.title.trim(),detail:f.detail.trim(),place:f.place.trim(),anon:f.anon?1:0,created:Date.now()}]);
   closeSheet();render();flush();navigator.serviceWorker&&navigator.serviceWorker.ready.then(r=>r.sync&&r.sync.register('tbc-send')).catch(()=>{})}};
 openSheet('');draw()}
$('#fab').onclick=openReport;
let busy=0;async function flush(){if(busy||!navigator.onLine)return;busy=1;
 for(const a of ls('q')||[]){try{await api('reports',a)}catch(e){if(!e.status)break;if(e.status!=400)break;alert('ส่งไม่สำเร็จ: '+e.message)}
  ls('q',(ls('q')||[]).filter(x=>x.created!=a.created))}
 busy=0;loadReports()}
async function loadReports(){try{reports=await api('reports');ls('reports',reports)}catch{}if(!$('#modal').classList.contains('on'))render()}
async function loadConfig(){try{cfg=await api('config');ls('cfg',cfg)}catch{}}
// ---------- รายชื่อนักเรียน/คะแนน + สร้างบัญชีนักเรียนอัตโนมัติ ----------
let RO={g:'',r:'',rows:[],rooms:[]};
const saveTable=(aoa,fn,sheet)=>{if(window.XLSX){const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(aoa),sheet);XLSX.writeFile(wb,fn+'.xlsx')}
 else dl(fn+'.csv',new Blob(['\ufeff'+aoa.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n')],{type:'text/csv'}))};
async function viewRoster(){const adv=me.role=='advisor';
 if(adv){RO.g=me.grade;RO.r=me.room}else{try{RO.rooms=await api('rooms')}catch{}if(!RO.g&&RO.rooms[0]){RO.g=RO.rooms[0].grade;RO.r=RO.rooms[0].room}}
 if(me.role=='dev'&&!RO.g){RO.g=1;RO.r=1}
 if(!RO.g){$('#view').innerHTML=`<div class="empty">${adv?'ยังไม่ได้กำหนดห้องที่ปรึกษา ติดต่อผู้พัฒนา':'ยังไม่มีข้อมูลห้องเรียน'}</div>`;return}
 const up=adv||me.role=='dev';
 $('#view').innerHTML=`<div class="card2"><h3>รายชื่อนักเรียน ม.${RO.g}/${RO.r}</h3>
 ${adv?'':me.role=='dev'?`<div class="row"><select id="dg">${[1,2,3,4,5,6].map(i=>`<option value="${i}" ${i==RO.g?'selected':''}>ม.${i}</option>`).join('')}</select><select id="dr">${Array.from({length:15},(_,i)=>i+1).map(i=>`<option value="${i}" ${i==RO.r?'selected':''}>ห้อง ${i}</option>`).join('')}</select></div>`:`<select id="rm">${RO.rooms.map(x=>`<option value="${x.grade}-${x.room}" ${x.grade==RO.g&&x.room==RO.r?'selected':''}>ม.${x.grade}/${x.room}</option>`).join('')}</select>`}
 <p class="mut">${up?'อัปโหลดไฟล์ .xlsx หรือ .csv แถวแรกเป็นหัวตาราง: <b>เลขที่ | ชื่อ-สกุล</b> (หรือ คำนำหน้า | ชื่อ | นามสกุล) <b>| รหัสนักเรียน</b> | ชื่อวิชาต่างๆ (คะแนน) — ระบบ<b>สร้างบัญชีให้นักเรียนทุกคนอัตโนมัติ</b> (ชื่อผู้ใช้ = รหัสนักเรียน) พร้อมไฟล์รหัสผ่านเริ่มต้นให้ไปแจก':'ดูรายชื่อและคะแนนของห้องที่เลือก'}</p>
 <div class="row" style="flex-wrap:wrap">${up?`<label class="btn sm"><img class="i" src="/images/icons/upload.png" alt="">อัปโหลดรายชื่อ<input type="file" id="file" accept=".csv,.xlsx,.xls"></label>`:''}
 <button class="btn ghost sm" id="tpl">ไฟล์ตัวอย่าง</button><button class="btn ghost sm" id="exp">ส่งออกเป็นไฟล์</button></div><div class="err" id="rerr"></div></div><div class="tbl" id="tbl"></div>`;
 if($('#dg'))$('#dg').onchange=$('#dr').onchange=()=>{RO.g=$('#dg').value;RO.r=$('#dr').value;viewRoster()};
 if($('#rm'))$('#rm').onchange=e=>{[RO.g,RO.r]=e.target.value.split('-');viewRoster()};
 $('#tpl').onclick=()=>dl('ตัวอย่างรายชื่อ.csv',new Blob(['\ufeffเลขที่,ชื่อ-สกุล,รหัสนักเรียน,คณิตศาสตร์,วิทยาศาสตร์,ภาษาไทย\n1,สมชาย ใจดี,10001,80,75,90\n2,สมหญิง รักเรียน,10002,92,88,85\n'],{type:'text/csv'}));
 $('#exp').onclick=exportRoster;
 if($('#file'))$('#file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;$('#rerr').textContent='กำลังนำเข้าและสร้างบัญชี...';try{await uploadRoster(f)}catch(x){$('#rerr').textContent=x.message}};
 try{RO.rows=await api(`roster?grade=${RO.g}&room=${RO.r}`)}catch{RO.rows=[]}drawRoster(up)}
const subjects=()=>[...new Set(RO.rows.flatMap(r=>Object.keys(r.scores)))];
function drawRoster(up){const S=subjects(),avg=r=>{const v=S.map(k=>r.scores[k]).filter(x=>typeof x=='number');return v.length?(v.reduce((a,b)=>a+b,0)/v.length).toFixed(1):'-'};
 $('#tbl').innerHTML=RO.rows.length?`<table><tr><th>เลขที่</th><th>ชื่อ-สกุล</th><th>ชื่อผู้ใช้</th>${S.map(k=>`<th>${esc(k)}</th>`).join('')}<th>เฉลี่ย</th>${up?'<th></th>':''}</tr>
 ${RO.rows.map(r=>`<tr><td>${r.no}</td><td>${esc(r.name)}</td><td>${esc(r.login)}</td>${S.map(k=>`<td>${r.scores[k]??'-'}</td>`).join('')}<td><b>${avg(r)}</b></td>${up?`<td><button class="btn ghost sm rs" data-no="${r.no}" style="margin:0;padding:5px 10px">รีเซ็ตรหัส</button></td>`:''}</tr>`).join('')}</table>`:'<div class="empty">ยังไม่มีรายชื่อ — อัปโหลดไฟล์รายชื่อได้เลย</div>';
 on('.rs','click',b=>confirm('สร้างรหัสผ่านใหม่ให้นักเรียนคนนี้? (รหัสเดิมจะใช้ไม่ได้)')&&api('roster/reset',{grade:RO.g,room:RO.r,no:b.dataset.no}).then(r=>
  openSheet(`<h2 style="margin:0 0 6px">รหัสผ่านใหม่</h2><p>${esc(r.name)}</p><div class="note">ชื่อผู้ใช้: <b>${esc(r.login)}</b><br>รหัสผ่าน: <b style="font-size:22px;letter-spacing:2px">${esc(r.password)}</b></div><p class="mut">แสดงครั้งเดียว แจ้งนักเรียนแล้วแนะนำให้เปลี่ยนรหัสผ่านเอง</p><button class="btn ghost" id="x">ปิด</button>`)||($('#x').onclick=closeSheet)).catch(e=>alert(e.message)),$('#tbl'))}
// อ่านแถวจากไฟล์ (แถวแรก = หัวตาราง) รองรับ "ชื่อ-สกุล" ช่องเดียว หรือ "คำนำหน้า/ชื่อ/นามสกุล" แยกช่อง
function parseRoster(rows){const H=(rows[0]||[]).map(x=>String(x).trim()),ix=re=>H.findIndex(h=>re.test(h));
 const iNo=ix(/^เลขที่|^no\.?$|number/i),iCode=ix(/รหัส|code|^id$/i),iPre=ix(/คำนำหน้า|prefix|^title$/i);
 let iFull=ix(/ชื่อ\s*[-–]?\s*(นามสกุล|สกุล)|full\s*name/i),iFirst=-1,iLast=-1;
 if(iFull<0){iFirst=ix(/^(ชื่อ|ชื่อจริง|first\s*name|name)$/i);iLast=ix(/^(นามสกุล|สกุล|last\s*name|surname)$/i);if(iFirst<0)iFirst=ix(/ชื่อ|name/i)}
 if(iFull<0&&iFirst<0)throw new Error('ไม่พบคอลัมน์ "ชื่อ" ในแถวแรกของไฟล์');
 const used=new Set([iNo,iCode,iPre,iFull,iFirst,iLast]),sub=H.map((h,i)=>i).filter(i=>H[i]&&!used.has(i)&&!/ลำดับ|ห้อง|ชั้น|^#$/.test(H[i]));
 const nm=r=>iFull>=0?String(r[iFull]).trim():(String(iPre>=0?r[iPre]:'').trim()+String(r[iFirst]).trim()+(iLast>=0?' '+String(r[iLast]).trim():'')).trim();
 const out=rows.slice(1).filter(r=>nm(r)).map((r,n)=>({no:iNo>=0?+r[iNo]||n+1:n+1,name:nm(r),code:iCode>=0?String(r[iCode]).trim():'',
  scores:Object.fromEntries(sub.map(i=>[H[i],r[i]===''||isNaN(+r[i])?null:+r[i]]))}));
 if(!out.length)throw new Error('ไม่พบรายชื่อนักเรียนในไฟล์');return out}
async function uploadRoster(f){if(!window.XLSX)throw new Error('โหลดตัวอ่านไฟล์ไม่สำเร็จ (ต้องออนไลน์) ลองใหม่อีกครั้ง');
 const wb=/\.csv$/i.test(f.name)?XLSX.read(await f.text(),{type:'string'}):XLSX.read(await f.arrayBuffer()),
 out=parseRoster(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:''}));
 const res=await api('roster',{grade:RO.g,room:RO.r,rows:out});await viewRoster();showAccounts(res)}
function showAccounts(res){const c=res.created||[];
 openSheet(`<h2 style="margin:0 0 6px">นำเข้าสำเร็จ ${res.ok} คน</h2><p class="mut">สร้างบัญชีใหม่ <b>${c.length}</b> คน · มีบัญชีอยู่แล้ว <b>${(res.existing||[]).length}</b> คน (อัปเดตชื่อ/ห้อง ไม่เปลี่ยนรหัสผ่าน)</p>
 ${c.length?`<div class="note"><b>รหัสผ่านเริ่มต้นแสดงครั้งเดียวเท่านั้น</b> — ดาวน์โหลดไฟล์ไปแจกนักเรียนตอนนี้ (ถ้าลืมกดปุ่ม "รีเซ็ตรหัส" ในตารางได้)</div>
 <button class="btn" id="dlp"><img class="i" src="/images/icons/download.png" alt="">ดาวน์โหลดไฟล์ชื่อผู้ใช้/รหัสผ่าน</button>
 <div class="tbl" style="max-height:40vh"><table><tr><th>เลขที่</th><th>ชื่อ</th><th>ชื่อผู้ใช้</th><th>รหัสผ่าน</th></tr>${c.map(a=>`<tr><td>${a.no}</td><td>${esc(a.name)}</td><td>${esc(a.login)}</td><td><b>${esc(a.password)}</b></td></tr>`).join('')}</table></div>`:''}
 <button class="btn ghost" id="x">ปิด</button>`);
 $('#x').onclick=closeSheet;if($('#dlp'))$('#dlp').onclick=()=>saveTable([['เลขที่','ชื่อ-สกุล','ชื่อผู้ใช้','รหัสผ่านเริ่มต้น'],...c.map(a=>[a.no,a.name,a.login,a.password])],`บัญชีนักเรียน_ม${RO.g}-${RO.r}`,'บัญชี')}
function exportRoster(){const S=subjects();saveTable([['เลขที่','ชื่อ-สกุล','ชื่อผู้ใช้',...S],...RO.rows.map(r=>[r.no,r.name,r.login,...S.map(k=>r.scores[k]??'')])],`ม${RO.g}-${RO.r}_รายชื่อ`,`ม${RO.g}-${RO.r}`)}
// ---------- บัญชีของฉัน / เปลี่ยนรหัสผ่าน ----------
function openAccount(){openSheet(`<h2 style="margin:0 0 4px">บัญชีของฉัน</h2><p class="mut">${esc(me.name)} · ${ROLE[me.role]}${me.grade?` · ม.${me.grade}/${me.room}${me.no?' เลขที่ '+me.no:''}`:''}<br>ชื่อผู้ใช้: <b>${esc(String(me.email).replace(/@student\.tbc$/,''))}</b></p>
 <input id="op" type="password" placeholder="รหัสผ่านเดิม" autocomplete="current-password"><input id="np" type="password" placeholder="รหัสผ่านใหม่ (6 ตัวขึ้นไป)" autocomplete="new-password">
 <button class="btn" id="spw">เปลี่ยนรหัสผ่าน</button><button class="btn ghost" id="x">ปิด</button><div class="err" id="perr"></div>`);
 $('#x').onclick=closeSheet;$('#spw').onclick=()=>api('password',{old:$('#op').value,pass:$('#np').value}).then(()=>{$('#perr').style.color='#10b981';$('#perr').textContent='เปลี่ยนรหัสผ่านแล้ว'}).catch(e=>{$('#perr').style.color='';$('#perr').textContent=e.message})}
$('#pw').onclick=openAccount;
// ---------- ผู้พัฒนา ----------
async function viewDev(){$('#view').innerHTML=`<div class="seg">${[['users','ผู้ใช้/สิทธิ์'],['cats','หมวดหมู่'],['set','ข้อความ/ประกาศ'],['db','ฐานข้อมูล']].map(t=>`<button data-d="${t[0]}" class="${dv==t[0]?'on':''}">${t[1]}</button>`).join('')}</div><div id="dv"></div>`;
 on('[data-d]','click',b=>{dv=b.dataset.d;viewDev()});const box=$('#dv'),note=m=>alert(m);
 if(dv=='users'){let us=[];try{us=await api('admin/users')}catch{}
  box.innerHTML=`<div class="tbl"><table><tr><th>ผู้ใช้</th><th>สิทธิ์</th><th>ชั้น</th><th>ห้อง</th><th></th></tr>${us.map(u=>`<tr data-id="${u.id}"><td>${esc(u.name)}<br><small>${esc(u.email)}${u.no?' · เลขที่ '+u.no:''}</small></td>
  <td><select class="ur">${Object.entries(ROLE).map(([k,v])=>`<option value="${k}" ${u.role==k?'selected':''}>${v}</option>`).join('')}</select></td>
  <td><input class="ug" type="number" min="1" max="6" value="${u.grade??''}"></td><td><input class="uo" type="number" min="1" value="${u.room??''}"></td><td><button class="btn sm sv">บันทึก</button></td></tr>`).join('')}</table></div>
  <p class="mut">ครูที่ปรึกษา: ตั้งสิทธิ์ "ครูที่ปรึกษา" แล้วใส่ชั้น/ห้องที่ดูแล</p>`;
  on('.sv','click',b=>{const tr=b.closest('tr');api('admin/users/'+tr.dataset.id,{role:tr.querySelector('.ur').value,grade:tr.querySelector('.ug').value,room:tr.querySelector('.uo').value}).then(()=>{b.textContent='✓ แล้ว'}).catch(e=>note(e.message))},box)}
 if(dv=='cats'){const tops=cfg.cats.filter(c=>!c.parent),opt=(sel)=>ICONS.map(i=>`<option ${i==sel?'selected':''}>${i}</option>`).join(''),
  row=(c,sub)=>`<div class="crow ${sub?'sub':''}" data-id="${c.id}"><input class="cn" value="${esc(c.name)}">${sub?'':`<select class="ci">${opt(c.icon)}</select><select class="ct"><option value="admin" ${c.target=='admin'?'selected':''}>ผู้บริหาร</option><option value="advisor" ${c.target=='advisor'?'selected':''}>ครูที่ปรึกษา</option></select>`}<button class="cs">บันทึก</button><button class="cd">ลบ</button>${sub?'':'<button class="ca">+ย่อย</button>'}</div>`;
  box.innerHTML=`<div class="card2"><h3>เพิ่มหมวดหลัก</h3><div class="crow"><input id="nn" placeholder="ชื่อหมวด"><select id="ni">${opt('other')}</select><select id="nt"><option value="admin">ผู้บริหาร</option><option value="advisor">ครูที่ปรึกษา</option></select><button id="na">เพิ่ม</button></div></div>
  ${tops.map(c=>`<div class="card2">${row(c)}${cfg.cats.filter(x=>x.parent==c.id).map(x=>row(x,1)).join('')}</div>`).join('')}`;
  const done=()=>loadConfig().then(viewDev);
  $('#na').onclick=()=>$('#nn').value&&api('admin/cats',{name:$('#nn').value,icon:$('#ni').value,target:$('#nt').value}).then(done);
  on('.cs','click',b=>{const r=b.closest('.crow'),c=cat(r.dataset.id);api('admin/cats',{id:r.dataset.id,name:r.querySelector('.cn').value,icon:r.querySelector('.ci')?r.querySelector('.ci').value:c.icon,target:r.querySelector('.ct')?r.querySelector('.ct').value:c.target}).then(done)},box);
  on('.cd','click',b=>confirm('ลบหมวดนี้ (และหมวดย่อย)?')&&api('admin/cats/'+b.closest('.crow').dataset.id,null,'DELETE').then(done),box);
  on('.ca','click',b=>{const n=prompt('ชื่อหมวดย่อย');if(n)api('admin/cats',{name:n,parent:b.closest('.crow').dataset.id}).then(done)},box)}
 if(dv=='db'){let st={users:[],reports:[],roster:0,size:0,backups:0};try{st=await api('admin/stats')}catch{}
  const n=(arr,k)=>arr.reduce((t,x)=>t+x.n,0),by=(arr,k,v)=>(arr.find(x=>x[k]==v)||{n:0}).n;
  box.innerHTML=`<div class="card2"><h3>สถานะฐานข้อมูล (${({postgres:'PostgreSQL',mysql:'MySQL/MariaDB'})[st.db]||'SQLite'})</h3><p>บัญชีทั้งหมด <b>${n(st.users)}</b> (นักเรียน ${by(st.users,'role','student')} · ครู ${by(st.users,'role','teacher')+by(st.users,'role','advisor')} · ผู้บริหาร ${by(st.users,'role','admin')})</p>
  <p>การแจ้งปัญหา <b>${n(st.reports)}</b> (ใหม่ ${by(st.reports,'status','new')} · กำลังดำเนินการ ${by(st.reports,'status','working')} · แก้ไขแล้ว ${by(st.reports,'status','resolved')})</p>
  <p>รายชื่อนักเรียนในระบบ <b>${st.roster}</b> คน · ขนาดไฟล์ <b>${(st.size/1024).toFixed(0)} KB</b> · สำรองอัตโนมัติ ${st.backups} ไฟล์ (โฟลเดอร์ backups/)</p></div>
  <div class="card2"><h3>ดาวน์โหลด</h3><button class="btn sm" data-x="backup|${st.db=='sqlite'?'school-backup.db':'tbc-backup.sql'}"><img class="i" src="/images/icons/download.png" alt="">สำรองฐานข้อมูล (${st.db=='sqlite'?'.db':'.sql'})</button>
  <button class="btn ghost sm" data-x="export/users|accounts.csv">ส่งออกบัญชีผู้ใช้ (CSV)</button> <button class="btn ghost sm" data-x="export/reports|reports.csv">ส่งออกการแจ้งปัญหา (CSV)</button>
  <p class="mut">ไฟล์ CSV เปิดด้วย Excel ได้ ไม่มีรหัสผ่านอยู่ในไฟล์ · ไฟล์ .db เปิดด้วย DB Browser for SQLite · ไฟล์ .sql นำเข้าด้วย phpMyAdmin (Import) ลงฐานข้อมูลเปล่า</p></div>`;
  on('[data-x]','click',b=>{const[p,nm]=b.dataset.x.split('|');fetch('/api/admin/'+p,{headers:{Authorization:'Bearer '+me.token}}).then(r=>r.ok?r.blob():Promise.reject()).then(bl=>dl(nm,bl)).catch(()=>note('ดาวน์โหลดไม่สำเร็จ'))},box)}
 if(dv=='set'){box.innerHTML=`<div class="card2"><h3>ข้อความในแอป</h3><input id="sn" placeholder="ชื่อโรงเรียน" value="${esc(cfg.school)}"><input id="bn" placeholder="ประกาศบนหน้าแอป (เว้นว่างเพื่อซ่อน)" value="${esc(cfg.banner)}">
  <button class="btn" id="ss">บันทึก (ผู้ใช้ทุกคนเห็นทันที)</button></div>
  <div class="card2"><h3>ส่งการแจ้งเตือนถึงทุกคน</h3><input id="bt" placeholder="หัวข้อ"><textarea id="bb" rows="2" placeholder="ข้อความ"></textarea><button class="btn" id="sb">ส่งแจ้งเตือน</button></div>`;
  $('#ss').onclick=()=>api('admin/settings',{school:$('#sn').value,banner:$('#bn').value}).then(()=>note('บันทึกแล้ว'));
  $('#sb').onclick=()=>$('#bt').value&&confirm('ส่งถึงทุกคนที่เปิดแจ้งเตือน?')&&api('admin/broadcast',{title:$('#bt').value,body:$('#bb').value}).then(()=>note('ส่งแล้ว'))}}
// ---------- พุช / ออฟไลน์ / เรียลไทม์ ----------
const u8=b=>{const p='='.repeat((4-b.length%4)%4),r=atob((b+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from([...r].map(c=>c.charCodeAt(0)))};
async function subscribe(){if(!('PushManager'in window))return alert('อุปกรณ์นี้ไม่รองรับการแจ้งเตือนแบบพุช');
 if(await Notification.requestPermission()!='granted')return alert('กรุณาอนุญาตการแจ้งเตือน');
 const r=await navigator.serviceWorker.ready,{key}=await api('vapid'),s=await r.pushManager.getSubscription()||await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(key)});
 await api('subscribe',s.toJSON());alert('เปิดการแจ้งเตือนแล้ว')}
$('#bell').onclick=()=>subscribe().catch(e=>alert(e.message));$('#out').onclick=logout;
function net(){$('#offline').style.display=navigator.onLine?'none':'block';if(navigator.onLine)flush()}
addEventListener('online',net);addEventListener('offline',net);
function stream(){const es=new EventSource('/api/stream?t='+encodeURIComponent(me.token));
 es.onmessage=async e=>{const d=JSON.parse(e.data);if(d.type=='config'){await refreshMe();await loadConfig()}loadReports()};es.onerror=()=>{es.close();setTimeout(stream,5000)}}
async function refreshMe(){try{me={...me,...await api('me')};ls('me',me)}catch{}}
if('serviceWorker'in navigator){navigator.serviceWorker.register('/sw.js');navigator.serviceWorker.addEventListener('message',e=>e.data=='flush'&&flush())}
$('#main').hidden=false;render();(async()=>{await refreshMe();await loadConfig();render();net();loadReports();stream();
 if(/@student\.tbc$/.test(me.email||'')&&!ls('pwnudge'+me.id)){ls('pwnudge'+me.id,1);openAccount()}})();
