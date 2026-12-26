// ביקורות לקוחות: שליחה, תור, אישור, תמונות ופרסום
const {cf,W,tmp,env,siteConfig,kill}=require('./env.cjs'),path=require('path'),fs=require('fs');
const {chromium}=require('playwright-core'),{spawn,execFileSync}=require('child_process');
const P=path.join(tmp,'state-reviews');
let n=0,bad=0;const ok=(t,c,x='')=>{n++;if(!c){bad++;console.log('FAIL',t,x)}};const kids=[];
const stop=()=>kids.forEach(kill);
const dev=(role,port,vars)=>{const k=spawn(process.execPath,[W,'dev','-c',role==='site'?siteConfig:path.join(cf,'wrangler.admin.jsonc'),'--ip','127.0.0.1','--port',port,'--inspector-port',port+100,'--persist-to',P,...Object.entries(vars).flatMap(([a,b])=>['--var',`${a}:${b}`])],{cwd:cf,env});k.log='';for(const o of[k.stdout,k.stderr])o.on('data',d=>k.log+=d);kids.push(k);return k};
const up=async(u,k)=>{for(let i=0;i<90;i++){try{return await fetch(u)}catch{await new Promise(r=>setTimeout(r,400))}}throw Error('no start '+k.log.slice(-800))};
const sql=(...a)=>execFileSync(process.execPath,[W,'d1','execute','winnett','--local','-c',siteConfig,'--persist-to',P,...a],{cwd:cf,env}).toString();
const V='http://127.0.0.1:8587',A='http://127.0.0.1:8588';
(async()=>{
sql('--file',path.join(cf,'schema.sql'));sql('--file',path.join(cf,'schema.sql'));sql('--file',path.join(cf,'dist/seed.sql'));
const ks=dev('site',8587,{SITE_URL:V});await up(V,ks);const ka=dev('admin',8588,{DEV_EMAIL:'dev@example.com',SITE_URL:V});await up(A,ka);
const br=await chromium.launch({channel:'msedge',headless:true});
const mk=async(w=1300,h=900)=>{const c=await br.newContext({viewport:{width:w,height:h},reducedMotion:'reduce'}),p=await c.newPage();p.er=[];p.on('pageerror',e=>p.er.push(e.message));p.on('console',m=>m.type()==='error'&&p.er.push(m.text()));return p};
const axe=async(p,l)=>{await p.evaluate(fs.readFileSync(require.resolve('axe-core'),'utf8'));const v=await p.evaluate(async()=>(await axe.run()).violations.map(x=>x.id+' '+x.nodes[0].target));ok('axe '+l,!v.length,v.join('; '))};
const shot=(p,f,o={})=>p.screenshot({path:path.join(tmp,f+'.png'),...o});
// customer, phone
let m=await mk(375,760);await m.goto(V+'/#recs');await m.click('#soonx');await m.waitForTimeout(500);
ok('recs anchor',await m.evaluate(()=>{const r=document.getElementById('recs').getBoundingClientRect();return r.top<760&&r.bottom>0}));await shot(m,'1-empty-mobile');
await m.click('[data-rv-open]');await shot(m,'2-form-mobile');await axe(m,'form mobile');ok('no overflow',await m.evaluate(()=>document.querySelector('.dp').scrollWidth<=document.querySelector('.dp').clientWidth));
await m.click('#rvf button.b');ok('required blocks',await m.locator('#rvf').count()===1);
await m.fill('#rv-name','משפחת כהן');await m.fill('#rv-text','ישראל ליווה אותנו עד המפתח.\n<img src=x onerror=alert(1)> תודה "רבה"');await m.click('#rvf button.b');ok('consent required',await m.locator('#rvf').count()===1);
await m.click('[data-close]');await m.click('[data-rv-open]');ok('text kept on reopen',(await m.inputValue('#rv-name'))==='משפחת כהן');
await m.check('#rv-ok');await m.click('#rvf button.b');await m.waitForSelector('#dlg [role=status]');await shot(m,'3-thanks-mobile');ok('site errors',!m.er.length,m.er.join('|'));
ok('pending not public',!(await(await fetch(V+'/')).text()).includes('משפחת כהן'));
// API
const post=(b,h={})=>fetch(V+'/api/review',{method:'POST',headers:{origin:V,...h},body:typeof b==='string'?b:JSON.stringify(b)}).then(r=>r.status);
const good={name:'ספאם',text:'טקסט ארוך מספיק לבדיקה',ok:true};
ok('foreign origin',await post(good,{origin:'http://evil'})===403);
ok('no consent',await post({...good,ok:false})===400);ok('long',await post({...good,text:'א'.repeat(601)})===400);ok('honeypot',await post({...good,site:'x'})===200);
const fill="WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM c WHERE i<300) INSERT INTO reviews SELECT 'wfill'||(10000+i),'x','x','2026-12-25' FROM c";sql('--command',fill);ok('queue cap',await post(good)===503);sql('--command',"DELETE FROM reviews WHERE id LIKE 'wfill%'");
const st=[];for(let i=0;i<8;i++)st.push(await post('{'));ok('rate limited',st.includes(429),st.join());
ok('admin delete needs header',(await fetch(A+'/api/reviews/wabcdefgh12',{method:'DELETE',headers:{origin:A}})).status===403);
ok('no list on public site',(await fetch(V+'/api/reviews')).status===404);
sql('--command',"INSERT INTO reviews VALUES ('wspamspam01','ספאם','הודעת פרסומת לא קשורה','2026-12-25T10:00:00.000Z')");
// admin
let a=await mk();await a.goto(A+'/');await a.waitForFunction(()=>document.querySelector('[data-tab=recs]')?.textContent.includes('(2)'),{timeout:8000}).catch(()=>ok('tab count',false));
await a.click('[data-tab=recs]');await a.waitForSelector('[data-ra]');await a.waitForTimeout(400);ok('honeypot not stored',await a.locator('[data-ra]').count()===2);await shot(a,'4-admin',{fullPage:true});await axe(a,'admin recs');
await a.fill('#r-text','כתיבה באמצע');
await a.click('[data-rx=wspamspam01]');await a.click('[data-rx=wspamspam01]');await a.waitForFunction(()=>!document.querySelector('[data-rx=wspamspam01]'));
await a.locator('[data-ra]').click();ok('typed text survives',(await a.inputValue('#r-text'))==='כתיבה באמצע');
ok('approved leaves queue',await a.locator('[data-ra]').count()===0);
await a.click('#undo');await a.click('#undo');ok('undo returns to queue',await a.locator('[data-ra]').count()===1);
await a.locator('[data-ra]').click();await a.click('[data-re="0"]');ok('words locked',await a.evaluate(()=>['r-text','r-name','r-year'].every(i=>document.getElementById(i).readOnly)));await a.click('[data-newr]');
// Ariel's letter
await a.fill('#r-text','תודה על הסבלנות ועל היחס החם');await a.fill('#r-name','משפחת לוי');await a.fill('#r-year','2025');
await a.setInputFiles('#r-imgs',[cf+'/../media/city.jpg',cf+'/../media/campus.jpg']);await a.waitForSelector('[data-ri2="1"]',{timeout:30000});ok('fields kept after upload',(await a.inputValue('#r-name'))==='משפחת לוי');
await a.click('#rcf button.b');await shot(a,'5-admin-approved',{fullPage:true});
ok('still not public before publish',!(await(await fetch(V+'/')).text()).includes('משפחת'));
await a.click('#pub');await a.waitForFunction(()=>document.getElementById('foot').textContent.includes('פורסמו'));ok('admin errors',!a.er.length,a.er.join('|'));
ok('queue emptied',(await(await fetch(A+'/api/reviews')).json()).reviews.length===0);
await a.reload();await a.click('[data-tab=recs]');await a.waitForTimeout(500);ok('after reload',await a.locator('[data-ra]').count()===0&&await a.locator('[data-re]').count()===2);
// public result
for(const[w,h,l]of[[1300,900,'desk'],[375,760,'mobile']]){const p=await mk(w,h);await p.goto(V+'/#recs');await p.click('#soonx');await p.locator('#recs').scrollIntoViewIfNeeded();await p.waitForTimeout(700);await p.locator('#recs').screenshot({path:path.join(tmp,`6-recs-${l}.png`)});
ok('escaped '+l,(await p.locator('#recs').innerText()).includes('<img src=x'));await p.locator('[data-rec]').click();await p.waitForTimeout(500);ok('images '+l,await p.evaluate(()=>[...document.querySelectorAll('#dlg img')].length===2&&document.querySelector('#dlg img').naturalWidth>0));await shot(p,'7-letter-'+l);await axe(p,'letter '+l);await p.click('[data-close]');ok('public errors '+l,!p.er.length,p.er.join('|'))}
await br.close();
})().catch(x=>{bad++;console.log('CRASH',x.message)}).finally(()=>{stop();console.log(n+' checks, '+bad+' failed');process.exit(bad?1:0)});
