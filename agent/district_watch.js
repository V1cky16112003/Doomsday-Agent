// Cloud watcher: polls District Chennai Doomsday page; exits (waking Claude) when a midnight
// Infinity Vision show appears or the set of bookable IV shows changes.
const {chromium}=require('playwright');const fs=require('fs');
const URL='https://www.district.in/movies/avengers-doomsday-movie-tickets-in-chennai-MV176735';
const STATE=process.argv[2]||'iv_state.json';
function parse(t){const out={};const segs=t.split(/ (?:Non-cancellable|Allows cancellation) /);
 for(let i=1;i<segs.length;i++){const name=segs[i-1].split(/(?:available for this show|INFINITY VISION 3D|INFINITY VISION|3D|full) /).pop().trim().slice(0,70);
  for(const m of segs[i].matchAll(/(\d\d:\d\d [AP]M) [^:]*?INFINITY VISION(?: 3D)?( No tickets)?/g))
   out[`${name} @ ${m[1]}`]=m[2]?'sold':'avail';}return out;}
(async()=>{const b=await chromium.launch();const p=await b.newPage();
 let prev=fs.existsSync(STATE)?JSON.parse(fs.readFileSync(STATE)):null;
 for(;;){try{await p.goto(URL,{timeout:45000});await p.waitForTimeout(4000);
  const cur=parse((await p.innerText('body')).replace(/\s+/g,' '));
  const midnight=Object.keys(cur).filter(k=>/@ 12:\d\d AM/.test(k));
  if(!prev){prev=cur;fs.writeFileSync(STATE,JSON.stringify(cur));}
  const changes=Object.keys(cur).filter(k=>prev[k]!==cur[k]);
  if(midnight.length||changes.length){fs.writeFileSync(STATE,JSON.stringify(cur));
   console.log('MIDNIGHT:',midnight.join('; '));console.log('CHANGES:',changes.map(k=>`${k} ${prev[k]||'new'}->${cur[k]}`).join('; '));
   await b.close();process.exit(0);}
  console.log(new Date().toISOString(),'no change',Object.keys(cur).length,'IV shows');
 }catch(e){console.log('err',e.message.slice(0,100));}
 await new Promise(r=>setTimeout(r,60000));}})();
