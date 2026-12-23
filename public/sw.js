const V='sch-v1',SHELL=['/','/app.js','/style.css','/login.html','/register.html','/manifest.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!=V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
// เครือข่ายก่อน (อัปเดตเว็บแล้วผู้ใช้ได้ของใหม่ทันที) ออฟไลน์ใช้ของที่แคชไว้ — ไม่แคชข้อมูล /api เพื่อความเป็นส่วนตัว
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
 e.respondWith(fetch(r).then(x=>{if(x.ok){const c=x.clone();caches.open(V).then(k=>k.put(r,c))}return x}).catch(()=>caches.match(r)))});
self.addEventListener('push',e=>{const d=e.data?e.data.json():{title:'TBC',body:''};
 e.waitUntil(self.registration.showNotification(d.title,{body:d.body,icon:'/images/app/icon-192.png',badge:'/images/icons/bell.png',vibrate:[300,100,300,100,300],tag:'tbc-'+d.id,requireInteraction:true,data:d}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window'}).then(l=>l.length?l[0].focus():clients.openWindow('/')))});
self.addEventListener('sync',e=>{if(e.tag==='tbc-send')e.waitUntil(clients.matchAll().then(l=>l.forEach(c=>c.postMessage('flush'))))});
