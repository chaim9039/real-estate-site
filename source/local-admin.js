/* ניהול מקומי: מחליף את שירותי Claude בכתיבה ישירה לתיקיית האתר במחשב. עובד ב-Chrome וב-Edge. */
(()=>{
let dir=null;const me=document.currentScript.textContent;
if(!location.hash)location.hash='admin';
const box=document.createElement('dialog');box.style.cssText='margin:auto;max-width:480px;padding:28px;border:3px solid #0d6763;font:18px/1.6 OS,Arial,sans-serif;text-align:right;color:#14211f;background:#fff';box.addEventListener('cancel',e=>e.preventDefault());
const show=(title,text,btn,go)=>{box.innerHTML='<h2 style="margin:0 0 10px;font-size:26px"></h2><p style="margin:0 0 18px;white-space:pre-line"></p>'+(btn?'<button type="button" style="font:inherit;font-weight:700;padding:10px 22px;border:0;background:#ffa000;color:#14211f;cursor:pointer"></button>':'');box.children[0].textContent=title;box.children[1].textContent=text;if(btn){box.children[2].textContent=btn;box.children[2].onclick=go}if(!box.isConnected)document.body.append(box);if(!box.open)box.showModal()};
const idb=(m,f)=>new Promise((ok,no)=>{const r=indexedDB.open('winnett-local',1);r.onupgradeneeded=()=>r.result.createObjectStore('h');r.onerror=()=>no(r.error);r.onsuccess=()=>{try{const q=f(r.result.transaction('h',m).objectStore('h'));q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)}catch(x){no(x)}}});
const write=async(d,name,data)=>{const w=await(await d.getFileHandle(name,{create:true})).createWritable();await w.write(data);await w.close()};
const text=async(d,name)=>(await(await d.getFileHandle(name)).getFile()).text();
const right=async d=>{try{await d.getFileHandle('index.html');await d.getFileHandle('admin.html');await d.getDirectoryHandle('media');return true}catch{return false}};
const ask=()=>new Promise(async done=>{
if(!self.showDirectoryPicker)return show('צריך Chrome או Edge','עמוד הניהול המקומי שומר ישירות לתיקייה במחשב, והדפדפן הזה לא תומך בזה. פתחו את admin.html ב-Chrome או ב-Edge במחשב.');
let old=null;try{old=await idb('readonly',s=>s.get('dir'))}catch{}
const T='ניהול האתר במחשב',M='השינויים כאן נשמרים רק בתיקייה במחשב. הם לא משנים את האתר שבאינטרנט.\n\n';
const pick=async()=>{try{let d=old;if(d){if(await d.requestPermission({mode:'readwrite'})!=='granted'||!await right(d)){old=null;return show(T,M+'בחרו את תיקיית winnett-site ואשרו לדפדפן לשמור בה.','בחירת התיקייה',pick)}}
else{d=await showDirectoryPicker({id:'winnett',mode:'readwrite'});if(!await right(d))return show('זו לא התיקייה הנכונה','בחרו את התיקייה שבתוכה נמצאים index.html, admin.html ו-media.','בחירת התיקייה',pick)}
dir=d;try{await idb('readwrite',s=>s.put(d,'dir'))}catch{}box.close();done(true)}catch(x){if(x.name!=='AbortError')old=null}};
show(T,M+(old?'לחצו כדי להמשיך לעבוד עם אותה תיקייה.':'בחרו את תיקיית winnett-site, זאת שבה נמצא הקובץ הזה, ואשרו לדפדפן לשמור בה.'),old?'המשך':'בחירת התיקייה',pick)});
const api={
user:{canEdit:ask},
assets:{upload:async b=>{const x={'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'}[b.type]||'jpg',id='up-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5)+'.'+x;await write(await dir.getDirectoryHandle('media'),id,b);return{id}}},
artifact:{publish:async out=>{
const n=new Date(),p=v=>String(v).padStart(2,'0'),stamp=`${n.getFullYear()}-${p(n.getMonth()+1)}-${p(n.getDate())}_${p(n.getHours())}-${p(n.getMinutes())}-${p(n.getSeconds())}`;
await write(await dir.getDirectoryHandle('backup',{create:true}),`index_${stamp}.html`,await text(dir,'index.html'));
await write(dir,'index.html',out);
const tag='<'+'script id="app">';await write(dir,'admin.html',out.replace(tag,()=>'<'+'script id="local">'+me+'</'+'script>'+tag));
try{const s=await dir.getDirectoryHandle('source'),j=out.split('id="data">')[1].split('</'+'script>')[0];await write(s,'data.json',JSON.stringify(JSON.parse(j),null,2))}catch{}
show('נשמר','index.html במחשב עודכן. הגרסה הקודמת נשמרה בתיקייה backup.\n\nהאתר שבאינטרנט לא השתנה.','המשך עריכה',()=>location.reload())}}};
window.claude={use:async n=>api[n]};
})();
