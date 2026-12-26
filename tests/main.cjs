// בדיקה כוללת: הרשאות, עמודים, ניהול, העלאות, פרסום וסטטיסטיקה
const {chromium}=require('playwright-core'),{spawn}=require('child_process'),fs=require('fs'),path=require('path'),http=require('http'),crypto=require('crypto');
const {cf,W,tmp,env,siteConfig,kill}=require('./env.cjs'),P=path.join(tmp,'state-main'),shots=tmp;
let n=0,bad=0;const ok=(t,c,x='')=>{n++;if(!c){bad++;console.log('FAIL',t,x)}};
const kids=[];const stop=()=>kids.forEach(kill);
const dev=(role,port,vars,P0=P)=>{const k=spawn(process.execPath,[W,'dev','-c',role==='site'?siteConfig:path.join(cf,'wrangler.admin.jsonc'),'--ip','127.0.0.1','--port',port,'--inspector-port',port+100,'--persist-to',P0,...Object.entries(vars).flatMap(([a,b])=>['--var',`${a}:${b}`])],{cwd:cf,env});k.log='';for(const o of[k.stdout,k.stderr])o.on('data',d=>k.log+=d);kids.push(k);return k};
const up=async(u,k)=>{for(let i=0;i<90;i++){try{return await fetch(u)}catch{await new Promise(r=>setTimeout(r,400))}}throw Error('no start '+u+k.log.slice(-800))};
(async()=>{
await Promise.all([P,P+'g'].map(async P=>{for(const f of['schema.sql','dist/seed.sql'])await require('util').promisify(require('child_process').execFile)(process.execPath,[W,'d1','execute','winnett','--local','-c',siteConfig,'--persist-to',P,'--file',path.join(cf,f)],{cwd:cf,env})}));
// fake identity provider for the token tests
const mkKey=()=>crypto.generateKeyPairSync('rsa',{modulusLength:2048}),K=mkKey(),K2=mkKey();
const idp=http.createServer((q,r)=>r.end(JSON.stringify({keys:[{kid:'a',alg:'RS256',...K.publicKey.export({format:'jwk'})}]}))).listen(8790);
const A='http://127.0.0.1:8788',V='http://127.0.0.1:8787',G='http://127.0.0.1:8789',T='http://127.0.0.1:8790';
const kg=dev('admin',8789,{TEAM_DOMAIN:T,POLICY_AUD:'aud1'},P+'g'),ks=dev('site',8787,{SITE_URL:V});await up(V,ks);const ka=dev('admin',8788,{DEV_EMAIL:'dev@example.com',SITE_URL:V});await Promise.all([up(A,ka),up(G,kg)]);
// ---- access
const now=Math.floor(Date.now()/1000),jwt=(c={},h={},key=K.privateKey)=>{const e=x=>Buffer.from(JSON.stringify(x)).toString('base64url'),b=e({alg:'RS256',kid:'a',...h})+'.'+e({iss:T,aud:['aud1'],exp:now+600,email:'a@b.c',...c});return b+'.'+crypto.sign('sha256',Buffer.from(b),key).toString('base64url')};
const g=async(t,p='/')=>(await fetch(G+p,{headers:t?{'cf-access-jwt-assertion':t}:{}})).status;
for(const p of['/','/media/city.jpg','/api/stats','/index.html'])ok('no token '+p,await g(null,p)===403);
ok('valid token',await g(jwt())===200);ok('wrong key',await g(jwt({},{},K2.privateKey))===403);ok('expired',await g(jwt({exp:now-5}))===403);ok('wrong aud',await g(jwt({aud:['x']}))===403);ok('wrong issuer',await g(jwt({iss:'http://evil'}))===403);ok('alg none',await g(jwt({},{alg:'none'}))===403);ok('garbage',await g('a.b.c')===403);
ok('no publish without token',(await fetch(G+'/api/publish',{method:'POST',body:'{}'})).status===403);
ok('cross-site publish blocked',(await fetch(A+'/api/publish',{method:'POST',headers:{origin:'http://evil','x-vinet':'1'},body:'{}'})).status===403);
for(const[m,p]of[['POST','/api/publish'],['PUT','/api/media/up-abcdefgh.jpg/0'],['PUT','/media/city.jpg']])ok('public site cannot write '+p,[404,405].includes((await fetch(V+p,{method:m,body:'x'})).status));
ok('admin page not on public site',(await fetch(V+'/admin.html')).status===404);
// ---- pages
const get=async p=>{const r=await fetch(V+p,{redirect:'manual'});return{s:r.status,t:await r.text(),h:r.headers}};
let r=await get('/apt/amxypd998');ok('apt page',r.s===200&&r.t.includes('og:title" content="דירת 3 חדרים למכירה, האלון"')&&r.t.includes('900,000 ₪'),r.t.slice(0,900));ok('og image absolute',r.t.includes(`og:image" content="${V}/media/apartment-1.jpg"`));ok('noindex while under construction',r.t.includes('noindex'));
ok('demo not leaked',!r.t.includes('"demo"')&&(await get('/apt/d1')).s===404);ok('unknown 404',(await get('/nope')).s===404);ok('bad encoding',(await get('/apt/%E0%A4%A')).s<500);ok('no admin address on site',(await get('/admin')).s===404&&!r.t.includes('8788'));ok('slash redirect',(await get('/city/')).s===301);
for(const p of['about','city','haredi','new','contact','access','privacy'])ok(p,(await get('/'+p)).s===200);
// ---- browser
const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36',MU='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605 Mobile/15E Safari/604';
const br=await chromium.launch({channel:'msedge',headless:true});
const mk=async(o={})=>{const c=await br.newContext({userAgent:UA,viewport:{width:1300,height:900},reducedMotion:'reduce',...o}),p=await c.newPage();p.er=[];p.on('pageerror',e=>p.er.push(e.message));p.on('console',m=>m.type()==='error'&&p.er.push(m.text()));return p};
const axe=async(p,l)=>{await p.evaluate(fs.readFileSync(require.resolve('axe-core'),'utf8'));const v=await p.evaluate(async()=>(await axe.run()).violations.map(x=>x.id+' '+x.nodes[0].target));ok('axe '+l,!v.length,v.join('; '))};
let p=await mk();await p.goto(V+'/');await p.click('#soonx');ok('path links',await p.locator('nav a').nth(2).getAttribute('href')==='/city');
await p.locator('nav a').nth(2).click();ok('to city',p.url()===V+'/city'&&(await p.innerText('h1')).includes('קריית מלאכי'));await p.goBack();ok('back',(await p.innerText('h1'))==='דירות בקריית מלאכי');
await p.click('.hero .bk');ok('scroll link',p.url()===V+'/#apts');await p.locator('.card a').nth(5).click();ok('apt click',p.url()===V+'/apt/amxypd998',p.url());
await p.evaluate(()=>document.addEventListener('click',e=>{if(e.target.closest('a[href^="https://wa.me"],a[href^="tel:"]'))e.preventDefault()}));
await p.locator('.ad a[href^="https://wa.me"]').click();await p.locator('.ad a[href^="tel:"]').click();
ok('no admin link',await p.locator('a',{hasText:'ניהול'}).count()===0);await p.waitForTimeout(400);await p.reload();ok('direct reload',(await p.innerText('h1'))==='האלון');
await p.goto(V+'/privacy');ok('privacy text',(await p.innerText('main')).includes('Cloudflare'));await axe(p,'privacy');ok('site errors',!p.er.length,p.er.join('|'));
let m=await mk({userAgent:MU,viewport:{width:360,height:740}});await m.goto(V+'/haredi?utm_source=whatsapp');await m.click('#soonx');await m.waitForTimeout(300);
let q=await mk();await q.goto(V+'/?nocount=1');ok('nocount param removed',q.url()===V+'/');await q.waitForTimeout(200);
await fetch(V+'/api/hit',{method:'POST',headers:{origin:V,'user-agent':'Googlebot'},body:'{"t":"visit","k":"home"}'});await fetch(V+'/api/hit',{method:'POST',headers:{origin:V,'user-agent':UA},body:'{"t":"view","k":"apt-fake"}'});
// ---- admin
let a=await mk({userAgent:MU,viewport:{width:360,height:740}});await a.goto(A+'/');await a.click('[data-tab=stats]');await a.waitForSelector('.tiles');
const st=await(await fetch(A+'/api/stats')).json();ok('visits',st.today===3&&st.all===3,JSON.stringify(st));const pg=Object.fromEntries(st.pages.map(x=>[x.k,x]));ok('apt stats',pg['apt-amxypd998']?.wa===1&&pg['apt-amxypd998'].tel===1&&pg['apt-amxypd998'].view===1,JSON.stringify(st.pages));ok('fake key ignored',!pg['apt-fake']);ok('source+device',JSON.stringify(st.src).includes('whatsapp')&&st.dev.length===2,JSON.stringify([st.src,st.dev]));
ok('stats mobile fit',await a.evaluate(()=>document.documentElement.scrollWidth)<=360);await axe(a,'stats');await a.screenshot({path:shots+'/stats-m.png',fullPage:true});
await a.click('[data-sa="1"]');await a.waitForSelector('#sl');ok('all time',(await a.innerText('main')).includes('לפי חודשים'));
// image + video upload, publish
await a.click('[data-tab=apts]');await a.selectOption('#a-status','rent');for(const[k,v]of Object.entries({hood:'שכונה',street:'רחוב <הבדיקה>',rooms:'3',price:'2800'}))await a.fill('#a-'+k,v);
await a.setInputFiles('#a-main',cf+'/../media/city.jpg');await a.waitForSelector('[data-rm=main]');await a.click('#aptf button.b');
await a.click('[data-tab=pages]');await a.setInputFiles('#v-new-file',cf+'/../media/channel14.mp4');await a.click('[data-vid=new] button.b');await a.waitForSelector('[data-rv=new]',{timeout:20000});
let b2=await mk();await b2.goto(A+'/');
await a.click('#pub');await a.waitForFunction(()=>document.querySelector('#foot').innerText.includes('השינויים פורסמו'));
await a.click('[data-tab=gen]');await a.fill('#g-soont','כותרת <חדשה>');await a.fill('#g-soonx','שורה 1\nשורה 2');await a.click('[data-gg="1"]');ok('draft kept after google button',await a.inputValue('#g-soont')==='כותרת <חדשה>');await axe(a,'details');await a.locator('[data-gg="1"]').screenshot({path:shots+'/gg.png'});await a.screenshot({path:shots+'/gen-cf.png',fullPage:true});await a.click('#gnf button.b');await a.click('#pub');await a.waitForFunction(()=>document.querySelector('#foot').innerText.includes('השינויים פורסמו'));
{const z=await get('/');ok('google on with notice on',!z.t.includes('noindex')&&z.t.includes('"soon":true'));const w=await mk();await w.goto(V+'/');ok('edited notice',(await w.innerText('#soont'))==='כותרת <חדשה>'&&(await w.innerText('#soonp')).includes('שורה 2'))}
await a.selectOption('#g-soon','');await a.click('#gnf button.b');await a.click('#pub');await a.waitForFunction(()=>document.querySelector('#foot').innerText.includes('השינויים פורסמו'));ok('second publish in a row',true);
await b2.click('[data-tab=gen]');await b2.fill('#g-h1','ישן');await b2.click('#gnf button.b');await b2.click('#pub');await b2.waitForFunction(()=>document.querySelector('#foot').innerText.includes('מישהו אחר עדכן'));ok('conflict detected',true);
ok('admin errors',!a.er.length,a.er.join('|'));
r=await get('/');const D=JSON.parse(r.t.split('id="data">')[1].split('</script>')[0]),ap=D.apts[0],vid=D.vids.new.id;ok('published live',ap.status==='rent'&&D.info.soon===false&&!r.t.includes('noindex')&&r.t.includes('rel="canonical"'));
r=await get('/apt/'+ap.id);ok('preview escaped + small image',r.t.includes('&#60;הבדיקה&#62;')&&r.t.includes(ap.main.id.replace('.jpg','-s.jpg')));
let x=await fetch(V+'/media/'+ap.main.id.replace('.jpg','-s.jpg'));const sz=(await x.arrayBuffer()).byteLength;ok('small image',x.status===200&&sz<250000&&sz>5000,sz);
const orig=fs.readFileSync(cf+'/../media/channel14.mp4');x=await fetch(V+'/media/'+vid);ok('video intact',Buffer.from(await x.arrayBuffer()).equals(orig));
for(const[h,s,e]of[['bytes=0-1',0,2],['bytes=1000000-',1000000,orig.length],['bytes=-500',orig.length-500,orig.length]]){x=await fetch(V+'/media/'+vid,{headers:{range:h}});ok('range '+h,x.status===206&&Buffer.from(await x.arrayBuffer()).equals(orig.subarray(s,e))&&x.headers.get('content-range')===`bytes ${s}-${e-1}/${orig.length}`)}
// a file spanning two stored parts
const big=crypto.randomBytes(3000000),H={origin:A,'x-vinet':'1'};for(let i=0;i<2;i++)await fetch(A+'/api/media/up-bigfile1.mp4/'+i,{method:'PUT',headers:H,body:big.subarray(i*2097152,(i+1)*2097152)});await fetch(A+'/api/media/up-bigfile1.mp4',{method:'PUT',headers:H,body:JSON.stringify({type:'video/mp4',size:big.length})});
x=await fetch(V+'/media/up-bigfile1.mp4',{headers:{range:'bytes=2097000-2097400'}});ok('range across parts',Buffer.from(await x.arrayBuffer()).equals(big.subarray(2097000,2097401)));
ok('html upload refused',(await fetch(A+'/api/media/up-abcdefgh.html',{method:'PUT',headers:H,body:'{}'})).status===400);
ok('sitemap',(await get('/sitemap.xml')).t.includes('/apt/'+ap.id));
let f=await mk();await f.goto(V+'/');ok('no notice after switch off',!await f.locator('#soon').isVisible());await f.goto(V+'/new');ok('uploaded video plays',await f.evaluate(async()=>{const v=document.querySelector('video[aria-label]');v.muted=true;await v.play();return v.duration>5}));await axe(f,'new');
// rate limit
let c=0;await Promise.all(Array.from({length:80},()=>fetch(V+'/api/hit',{method:'POST',headers:{origin:V,'user-agent':UA},body:'{"t":"view","k":"city"}'})));const cy=(await(await fetch(A+'/api/stats')).json()).pages.find(z=>z.k==='city').view;ok('rate limited',cy<=61,cy);
let d=await mk();await d.goto(A+'/');await d.click('[data-tab=stats]');await d.waitForSelector('.tiles');await d.screenshot({path:shots+'/stats-d.png',fullPage:true});
await br.close();idp.close();console.log(`${n-bad}/${n} passed`)})().catch(e=>{console.error('ERR',e.message.slice(0,1500));kids.forEach(k=>console.error(k.log.slice(-500)))}).finally(()=>{stop();process.exit(bad?1:0)});
