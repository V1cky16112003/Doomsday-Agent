// Cloud watcher (English only, Infinity Vision only). Polls District Chennai Doomsday page and exits
// (waking Claude to alert the user) when a NEW 12 AM-6:59 AM Infinity Vision show appears.
const {chromium}=require('playwright');const fs=require('fs');
const URL='https://www.district.in/movies/avengers-doomsday-movie-tickets-in-chennai-MV176735';
const STATE=process.argv[2]||'iv_state.json';
const early=t=>/^(12:\d\d|0[0-6]:\d\d) AM$/.test(t);
function parse(t){const out=[];const segs=t.split(/ (?:Non-cancellable|Allows cancellation) /);let prev=segs[0];
 for(let i=1;i<segs.length;i++){let name=prev.split(/(?:available for this show|INFINITY VISION 3D|INFINITY VISION|3D|2D|full) /).pop();
  name=name.replace(/ [\d.]+ km away/,'').trim().slice(0,70);const body=segs[i];prev=body;
  for(const m of body.matchAll(/(\d\d:\d\d [AP]M) [^:]*?INFINITY VISION/g)) out.push(`${name} @ ${m[1]}`);}
 return [...new Set(out)];}
async function englishPage(p){await p.goto(URL,{timeout:45000});await p.waitForTimeout(5000);
 if(await p.getByText('Choose preferred language').isVisible()){
  await p.locator('label:has-text("English"), [role=radio]:has-text("English")').first().click({timeout:5000});
  await p.getByRole('button',{name:/Proceed|Apply/}).click({timeout:5000});await p.waitForTimeout(4000);}
 const chip=await p.locator('button:has-text("English")').count();
 if(!chip) throw new Error('English filter not confirmed');}
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});
 let base=fs.existsSync(STATE)?JSON.parse(fs.readFileSync(STATE)):null;
 for(;;){try{await englishPage(p);const cur=parse((await p.innerText('body')).replace(/\s+/g,' '));
  if(cur.length<5) throw new Error('parse looks broken: '+cur.length);
  if(!base){base=cur;fs.writeFileSync(STATE,JSON.stringify(cur));console.log('baseline',cur.length,'early:',cur.filter(k=>early(k.split(' @ ')[1])).join('; '));}
  const fresh=cur.filter(k=>!base.includes(k)&&early(k.split(' @ ')[1]));
  if(fresh.length){fs.writeFileSync(STATE,JSON.stringify(cur));console.log('NEW EARLY IV ENGLISH SHOWS:',fresh.join('; '));await fetch('https://ntfy.sh/'+(process.env.NTFY_TOPIC||'doomsday-b54c43cdeeeb'),{method:'POST',headers:{Title:'NEW early IV Doomsday show',Priority:'urgent',Click:URL},body:fresh.join('; ')}).catch(e=>console.log('ntfy failed',e.message));await b.close();process.exit(0);}
  console.log(new Date().toISOString(),'ok',cur.length,'IV shows, no new early show');
 }catch(e){console.log('err',e.message.slice(0,120));}
 await new Promise(r=>setTimeout(r,60000));}})();
