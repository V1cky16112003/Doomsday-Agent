// Windows/local runner: your real Chrome (visible), your logins. Every 60 s reads District's 17 Dec Chennai page (English),
// and when an English Infinity Vision show starting 12:00-01:15 AM or 05:45-07:15 AM is listed and bookable, opens it, picks 8 seats (seat_pick.js),
// clicks Proceed, gets past terms/food and STOPS at payment for you, then pushes + calls you.
// Usage: node agent\local_run.js [--login] [--list] [--test <movie-url> [<theatre> <time>]]
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');const {choose,byScreen}=require('./seat_pick');
const {notify}=require('./alert');const social=require('./social');
const SEATS=+process.env.SEATS||8;
const URL='https://www.district.in/movies/avengers-doomsday-movie-tickets-in-chennai-MV176735?frmtid=Mm5dpqTqJz&fromdate=2026-12-17'; // frmtid pins English (checked 12 Dec);
const PROFILE=path.join(__dirname,'..','chrome-profile');const DONE=path.join(__dirname,'attempted.json');
// user's windows: 12-1 AM and 6-7 AM, plus up to 15 min drift (12:00-01:15 AM, 05:45-07:15 AM)
const early=t=>/^(12:\d\d|01:(0\d|1[0-5])|05:(4[5-9]|5\d)|06:\d\d|07:(0\d|1[0-5])) AM$/.test(t);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function english(p){
 const lang=async()=>{const t=await p.innerText('body');return t.slice(t.indexOf('Filters')+7).trim().split('\n')[0].trim();};
 const l=await lang();if(l!=='English') throw new Error('English filter not confirmed, got '+l);}
async function loadAll(p){let h=0;for(let i=0;i<10;i++){const n=await p.evaluate(()=>{scrollTo(0,document.body.scrollHeight);return document.body.scrollHeight});if(n===h)break;h=n;await sleep(700);}}
// One li per theatre (name = first line); one li[class*=timeblock] per show; greyed-out (not bookable) shows have class greyCol.
const parseDom=p=>p.$$eval('li[class*="movieSessions"]',cards=>cards.flatMap(c=>{const theatre=c.innerText.trim().split('\n')[0].trim();
 return [...c.querySelectorAll('li[class*="timeblock"]')].map(b=>{const L=b.innerText.trim().split('\n').map(x=>x.trim());
  return {theatre,time:L[0],screen:L[1]||'',iv:/INFINITY VISION/.test(b.innerText),open:!b.querySelector('.greyCol')};});}));
async function grab(p,theatre,time){ // p is on the movie page (English)
 p._want=theatre;
 const T0=Date.now(),lap=m=>console.log('  +'+((Date.now()-T0)/1000).toFixed(1)+'s',m);p._lap=lap;
 // exact theatre card (first line = name), then its IV show with exactly this start time
 let chip=null;
 const q=x=>x.replace(/[\u2018\u2019`]/g,"'").trim();
 for(const c of await p.locator('li[class*="movieSessions"]').all()){if(q((await c.innerText()).trim().split('\n')[0])!==q(theatre))continue;
  for(const b of await c.locator('li[class*="timeblock"]').all()){const t=(await b.innerText()).trim();if(t.split('\n')[0].trim()===time&&/INFINITY VISION/.test(t)){chip=b;break;}}if(chip)break;}
 if(!chip)return {ok:false,soldout:true,msg:'show not found on page'};
 await chip.locator('[class*="time"]').first().click();
 const r=await Promise.race([p.waitForSelector('[aria-label*="seat, class"]',{timeout:30000,state:'attached'}).then(()=>'map',()=>'timeout'),
  p.getByText('No tickets are available for this show').waitFor({timeout:30000}).then(()=>'none',()=>'timeout')]);
 if(r==='timeout')return {ok:false,soldout:true,msg:'seat map did not open (housefull?), retry next cycle'};
 p._lap&&p._lap('seat map: '+r);
 if(r==='none')return {ok:false,soldout:true,msg:'no tickets available (greyed out)'};
 return pickSeats(p);}
async function pickSeats(p){
 // District restores seats left selected by an earlier attempt: unselect them first.
 await sleep(1500);const old=p.locator('[aria-label^="selected"][aria-label*="column"]');
 for(let i=0;i<20&&await old.count();i++){await old.first().evaluate(e=>e.click());await sleep(300);}
 // Layouts differ per theatre: seat_pick.byScreen orders rows by distance from the screen graphic (tested there).
 const {seats,screenY}=await p.$$eval('[aria-label*="seat, class"]',els=>{
  const scr=[...document.querySelectorAll('[class*="creen" i],[aria-label*="screen" i]')].filter(e=>!/seat/i.test(e.getAttribute('aria-label')||'')).map(e=>e.getBoundingClientRect()).filter(r=>r.width>150).pop();
  return {seats:els.map(e=>({l:e.getAttribute('aria-label'),y:e.getBoundingClientRect().top})),screenY:scr?scr.top+scr.height/2:null};});
 const labels=byScreen(seats,screenY);
 const pick=choose(labels,SEATS);if(!pick) return {ok:false,msg:`no ${SEATS} seats in nearby rows`};
 // District may auto-select the neighbouring seat too: skip those, then check the selection before Proceed.
 const id=l=>l.match(/row (\w+), column (\d+)/).slice(1).join('');
 for(const l of pick){const seat=p.locator(`[aria-label="${l}"]`);if(await seat.count()) await seat.evaluate(e=>e.click());await sleep(400);}
 const got=(await p.$$eval('[aria-label^="selected"][aria-label*="column"]',els=>els.map(e=>e.getAttribute('aria-label')))).map(id);
 if(got.length!==SEATS||!pick.every(l=>got.includes(id(l)))) return {ok:false,msg:`wrong seats selected (${got.join(',')})`};
 p._lap&&p._lap('seats selected');if(process.argv.includes('--test'))await p.screenshot({path:path.join(PROFILE,'test-seatmap.png'),fullPage:true});await p.getByRole('button',{name:'Proceed',exact:true}).evaluate(e=>e.click());
 // Theatre terms, then the food upsell; not every theatre shows them. These are the last clicks: never touch the payment page.
 for(const name of ['Confirm and proceed','Skip']){const b=p.getByRole('button',{name,exact:true}).first();
  if(await b.waitFor({timeout:6000}).then(()=>true,()=>false)) await b.click();}
 p._lap&&p._lap('past terms/food');await sleep(4000);
 const login=await p.getByText(/Enter your mobile number|Login to continue|Continue with Google/i).first().isVisible().catch(()=>false);
 const body=await p.innerText('body').catch(()=>'');const want=(p._want||'').split(',')[0];
 if(want&&!body.includes(want))return {ok:false,msg:'review page shows a different theatre, not '+want};
 return {ok:true,login,msg:'seats '+pick.map(id).join(',')};}
// Theatres the user asked to watch before District lists them: push once when one first appears (any screen).
const WATCH=[/XB\s*Mall/i];const watchSeen=new Set();
async function shows(p){await p.goto(URL,{timeout:45000});await sleep(3000);await english(p);await loadAll(p);
 await p.getByText('MS INFINITY VISION 3D',{exact:true}).first().click({timeout:5000}).catch(()=>{}); // user-preferred IV filter (client-side)
 await sleep(1500);await loadAll(p);
 const all=(await parseDom(p)).filter(s=>s.iv&&/^\d\d:\d\d [AP]M$/.test(s.time));if(all.length<5)throw new Error('parse looks broken: '+all.length);
 saveScreens(all);
 const names=await p.$$eval('li[class*="movieSessions"]',cs=>cs.map(c=>c.innerText.trim().split('\n')[0]));
 for(const re of WATCH){const n=names.find(x=>re.test(x));if(n&&!watchSeen.has(n)){watchSeen.add(n);await notify('New theatre on District: '+n,'Now listed for Doomsday 17 Dec. The agent watches its IV shows automatically.',{url:URL});}}
 return all;}
// Saved IV screen list (theatre + screen), refreshed on every check.
function saveScreens(all){const f=path.join(__dirname,'iv_screens.json');const m=new Map((fs.existsSync(f)?JSON.parse(fs.readFileSync(f)):[]).map(v=>[v.theatre+'|'+v.screen,v]));
 for(const s of all)m.set(s.theatre+'|'+s.screen,{theatre:s.theatre,screen:s.screen,seen:new Date().toISOString().slice(0,10)});fs.writeFileSync(f,JSON.stringify([...m.values()],null,1));}
(async()=>{if(process.argv.includes('--login')){const exe=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',process.env.LOCALAPPDATA+'/Google/Chrome/Application/chrome.exe'].find(f=>fs.existsSync(f));
  require('child_process').spawn(exe,['--user-data-dir='+PROFILE,'https://www.district.in/movies/','https://x.com/login'],{detached:true,stdio:'ignore'}).unref();
  console.log('Log in to District and X in the Chrome window, then close it.');return;}
 // If Chrome already has this profile open, a new launch just adds a tab to it: exit and let run_forever retry later.
 const busy=require('child_process').execSync('powershell -NoProfile -c "(Get-CimInstance Win32_Process -Filter \\"name=\'chrome.exe\'\\" | ?{$_.CommandLine -like \'*chrome-profile*\'}).Count"').toString().trim();
 if(+busy>0){console.log(new Date().toLocaleTimeString(),'profile already open in Chrome; not launching');process.exit(3);}
 const ctx=await chromium.launchPersistentContext(PROFILE,{channel:'chrome',headless:false,viewport:null});
 const p=ctx.pages()[0]||await ctx.newPage();for(const x of ctx.pages().slice(1))await x.close().catch(()=>{}); // drop tabs Chrome restored
 const a=process.argv;
 // Chrome closed or crashed: exit so run_forever.cmd starts a fresh one (not in --test, which leaves the window open for you)
 if(!a.includes('--test'))ctx.on('close',()=>{console.log(new Date().toLocaleTimeString(),'browser closed, restarting');process.exit(2);});
 if(a.includes('--list')){const all=await shows(p);console.log(all.length,'IV shows; in window:');for(const s of all.filter(s=>early(s.time)))console.log(' ',s.theatre,'@',s.time,s.screen,s.open?'OPEN':'greyed');await ctx.close();return;}
 if(a.includes('--test')){const [url,theatre,time]=a.slice(a.indexOf('--test')+1);await p.goto(url);await sleep(5000);await english(p).catch(()=>{});await loadAll(p);
  let r;if(theatre&&time) r=await grab(p,theatre,time);
  else{await p.getByText(/^\d\d:\d\d [AP]M$/).nth(2).click();
   await p.waitForSelector('[aria-label*="seat, class"]',{timeout:30000,state:'attached'});r=await pickSeats(p);}
  await p.screenshot({path:path.join(PROFILE,'test-result.png')});await notify('TEST - Doomsday seats held',`${theatre||''} ${time||''}: ${r.msg}${r.login?' (login wall)':''}. Check the Chrome window. This is a test, do NOT pay.`,{urgent:true,call:r.ok,url:p.url()});return;}
 const done=new Set(fs.existsSync(DONE)?JSON.parse(fs.readFileSync(DONE)):[]);let fails=0;
 await notify('Doomsday agent','District watcher started on your PC');
 for(;;){const t0=Date.now();try{
  const todo=(await shows(p)).filter(s=>early(s.time)&&s.open&&!done.has(s.theatre+' @ '+s.time));fails=0;
  for(const s of todo){const key=s.theatre+' @ '+s.time;
   console.log(new Date().toLocaleTimeString(),'GRAB',key);if(p.url()!==URL)await shows(p);
   const r=await grab(p,s.theatre,s.time).catch(e=>({ok:false,msg:e.message.slice(0,100)}));
   if(r.ok){const why=r.login?' LOGIN NEEDED in the Chrome window first.':'';
    await notify('GO PAY NOW - Doomsday 8 seats HELD',`District: ${key} ${s.screen}, ${r.msg}.${why} Pay in the Chrome window on your PC within ~10 min.`,{urgent:true,call:true,url:p.url()});
    fs.writeFileSync(path.join(__dirname,'booked.flag'),key);console.log('Stopped at checkout. Pay in the Chrome window.');return;}
   if(r.soldout){console.log('  ',key,r.msg);await p.goto(URL);continue;}
   done.add(key);fs.writeFileSync(DONE,JSON.stringify([...done]));
   console.log('  failed:',r.msg);await notify('Doomsday grab failed',`${key}: ${r.msg}. Trying next show.`);}
  console.log(new Date().toLocaleTimeString(),'watching, no new matching show');
  {const hm=new Date().getHours()*60+new Date().getMinutes();if(!(hm>=23*60+50||hm<15))await social.check(ctx,2);} // social tab, between District checks; paused in the fast window
 }catch(e){console.log('err',e.message.slice(0,120));if(++fails===5)await notify('Doomsday watcher problem','5 checks in a row failed: '+e.message.slice(0,150)+' (captcha/login/site block?)',{urgent:true});}
  // 15 s checks 11:50 PM-12:15 AM (EGA opens 6 AM show at 11:59 PM, 50 seats); 60 s otherwise
  const hm=new Date().getHours()*60+new Date().getMinutes(),fast=hm>=23*60+50||hm<15;
  await sleep(Math.max(5000,(fast?15000:60000)-(Date.now()-t0)));}})();
