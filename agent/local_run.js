// Windows/local runner: your real Chrome (visible), your logins. Watches District (English, Infinity Vision),
// alerts your phone via ntfy, and when a new 12 AM-6:59 AM show appears, opens it, picks 8 adjacent seats,
// clicks Proceed and STOPS at payment for you. Usage: node agent\local_run.js [--login] [--test <movie-url>]
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const NTFY=process.env.NTFY_TOPIC||'';const SEATS=8;
const URL='https://www.district.in/movies/avengers-doomsday-movie-tickets-in-chennai-MV176735';
const PROFILE=path.join(__dirname,'..','chrome-profile');const STATE=path.join(__dirname,'..','iv_state.json');
const early=t=>/^(12:\d\d|0[0-6]:\d\d) AM$/.test(t);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function notify(title,msg){console.log(`[ALERT] ${title}: ${msg}`);if(!NTFY)return;
 try{await fetch(`https://ntfy.sh/${NTFY}`,{method:'POST',body:msg,headers:{Title:title,Priority:'urgent'}})}catch(e){console.log('ntfy fail',e.message)}}
async function english(p){if(await p.getByText('Choose preferred language').isVisible().catch(()=>false)){
 await p.locator('label:has-text("English")').first().click();await p.getByRole('button',{name:/Proceed/}).click();await sleep(3000);}}
function parse(t){const out=[];const segs=t.split(/ (?:Non-cancellable|Allows cancellation) /);let prev=segs[0];
 for(let i=1;i<segs.length;i++){let name=prev.split(/(?:available for this show|INFINITY VISION 3D|INFINITY VISION|3D|2D|full) /).pop();
  name=name.replace(/ [\d.]+ km away/,'').trim().slice(0,70);const body=segs[i];prev=body;
  for(const m of body.matchAll(/(\d\d:\d\d [AP]M) [^:]*?INFINITY VISION/g)) out.push(`${name} @ ${m[1]}`);}return [...new Set(out)];}
async function grab(p,theatre,time){ // p is on the movie page (English)
 const card=p.locator('li,div').filter({hasText:theatre.slice(0,25)}).filter({hasText:time}).last();
 await card.getByText(time,{exact:true}).first().click();
 await p.waitForSelector('[aria-label*="seat, class"]',{timeout:30000,state:'attached'});
 const labels=await p.$$eval('[aria-label*="seat, class"]',els=>els.map(e=>e.getAttribute('aria-label')));
 const rows={};labels.filter(l=>/^available/i.test(l)).forEach(l=>{const m=l.match(/row (\w+), column (\d+)/);(rows[m[1]]=rows[m[1]]||[]).push({l,col:+m[2]})});
 let pick=null;for(const r of Object.keys(rows).reverse()){const s=rows[r].sort((a,b)=>a.col-b.col);
  for(let i=0;i+SEATS-1<s.length;i++) if(s[i+SEATS-1].col-s[i].col===SEATS-1){pick=s.slice(i,i+SEATS);break} if(pick)break;}
 if(!pick) return 'no 8 adjacent seats';
 for(const s of pick){await p.locator(`[aria-label="${s.l}"]`).evaluate(e=>e.click());await sleep(200);}
 await p.getByRole('button',{name:'Proceed',exact:true}).evaluate(e=>e.click());await sleep(4000);
 return 'seats '+pick.map(s=>s.l.match(/row (\w+), column (\d+)/).slice(1).join('')).join(',');}
(async()=>{const ctx=await chromium.launchPersistentContext(PROFILE,{channel:'chrome',headless:false,viewport:null});
 const p=ctx.pages()[0]||await ctx.newPage();const a=process.argv;
 if(a.includes('--login')){await p.goto('https://www.district.in/movies/');console.log('Log in to District in the Chrome window, then close it.');return;}
 if(a.includes('--test')){await p.goto(a[a.indexOf('--test')+1]);await sleep(5000);await english(p);
  const t=p.getByText(/^\d\d:\d\d [AP]M$/);await t.nth(2).click();await p.waitForSelector('[aria-label*="seat, class"]',{state:'attached'});
  await notify('Test','seat map open - picking seats');
  const labels=await p.$$eval('[aria-label^="available"]',els=>els.slice(0,0));console.log('Test: pick seats manually check, or rerun grab logic');return;}
 let base=fs.existsSync(STATE)?JSON.parse(fs.readFileSync(STATE)):null;await notify('Doomsday agent','started on your PC');
 for(;;){try{await p.goto(URL,{timeout:45000});await sleep(4000);await english(p);
  const cur=parse((await p.innerText('body')).replace(/\s+/g,' '));if(cur.length<5)throw new Error('parse '+cur.length);
  if(!base){base=cur;fs.writeFileSync(STATE,JSON.stringify(cur));}
  const fresh=cur.filter(k=>!base.includes(k)&&early(k.split(' @ ')[1]));
  if(fresh.length){fs.writeFileSync(STATE,JSON.stringify(cur));base=cur;await notify('DOOMSDAY EARLY SHOW LIVE',fresh.join('; '));
   const [theatre,time]=fresh[0].split(' @ ');const r=await grab(p,theatre,time);
   await notify('GO PAY NOW',`${theatre} ${time}: ${r}. Finish login/payment in the Chrome window.`);
   console.log('Stopped at checkout. Pay in the Chrome window.');return;}
  console.log(new Date().toLocaleTimeString(),'watching',cur.length,'IV shows');}catch(e){console.log('err',e.message.slice(0,120))}
  await sleep(30000);}})();
