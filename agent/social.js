// Social watcher: runs in a second tab of the agent's Chrome (same logged-in profile). Each call checks the next
// few accounts from social.json in rotation and sends a normal ntfy push for new posts about Doomsday bookings
// opening, the 12 AM / early show, or the Tamil Nadu government order. Seen post links persist in social_seen.json.
const fs=require('fs');const path=require('path');const {notify}=require('./alert');
const CFG=path.join(__dirname,'social.json'),SEEN=path.join(__dirname,'social_seen.json');
const seen=new Set(fs.existsSync(SEEN)?JSON.parse(fs.readFileSync(SEEN)):[]);
const MOVIE=/doomsday|avengers/i;
const TOPIC=/book(ing)?s? (are )?(now )?open|advance booking|tickets? (are )?(now )?(live|open)|12 ?(:00)? ?am|midnight|early morning|fdfs|first day first show|special show|4 ?am|6 ?am|\bgo\b|g\.o\.|government|govt|permission|tn gov/i;
const relevant=t=>(MOVIE.test(t)&&TOPIC.test(t))||/(government|govt|g\.o\.).{0,60}(special|early|morning|midnight) show/i.test(t);
let EVERY=15*60000,tab,warned=new Set();const last=new Map(); // handle -> last check time
const targets=()=>{const c=JSON.parse(fs.readFileSync(CFG));EVERY=(c.every_minutes||15)*60000;return [...(c.x||[]).map(h=>['x',h]),...(c.instagram||[]).map(h=>['instagram',h])];};
async function posts(site,h){
 if(site==='x'){await tab.goto('https://x.com/'+h,{timeout:20000});
  await tab.waitForSelector('article',{timeout:12000}).catch(()=>{});
  if(/\/login|\/i\/flow/.test(tab.url())||await tab.getByText('Sign in to X').first().isVisible().catch(()=>false))return 'login';
  return tab.$$eval('article',as=>as.map(a=>({url:(a.querySelector('a[href*="/status/"]')||{}).href,text:a.innerText})).filter(x=>x.url));}
 await tab.goto(`https://www.instagram.com/${h}/`,{timeout:20000});
 await tab.waitForSelector('a[href*="/p/"],a[href*="/reel/"]',{timeout:12000}).catch(()=>{});
 if(/accounts\/login/.test(tab.url()))return 'login';
 // grid images carry the caption in their alt text; good enough to flag, the push links to the post
 return tab.$$eval('a[href*="/p/"],a[href*="/reel/"]',as=>as.slice(0,12).map(a=>({url:a.href,text:[...a.querySelectorAll('img')].map(i=>i.alt).join(' ')})));}
async function check(ctx,n=2){
 if(!fs.existsSync(CFG))return;const T=targets();if(!T.length)return;
 if(!tab||tab.isClosed())tab=await ctx.newPage();
 // each page at most once per EVERY; at most n pages per call so District checks are not delayed
 const due=T.filter(([site,h])=>Date.now()-(last.get(site+h)||0)>=EVERY).slice(0,n);
 for(const [site,h] of due){last.set(site+h,Date.now());
  try{const r=await posts(site,h);
   if(r==='login'){if(!warned.has(site)){warned.add(site);await notify('Social watcher: login needed',`Log in to ${site} in the agent Chrome window (run: node agent\\local_run.js --login).`);}continue;}
   if(!r.length){if(!warned.has(h)){warned.add(h);console.log('social: nothing read from',site,h,'(wrong handle?)');}continue;}
   const first=!r.some(p=>seen.has(p.url))&&![...seen].some(u=>u.includes(h));// first visit: record without alerting on old posts
   for(const p of r){if(seen.has(p.url))continue;seen.add(p.url);
    if(!first&&relevant(p.text))await notify(`${site==='x'?'X':'Instagram'} @${h}: Doomsday update`,p.text.replace(/\s+/g,' ').slice(0,300),{url:p.url});}
   fs.writeFileSync(SEEN,JSON.stringify([...seen].slice(-3000)));
  }catch(e){console.log('social err',site,h,e.message.slice(0,80));}}}
module.exports={check,relevant};
if(require.main===module){const assert=require('assert');
 assert(relevant('Avengers Doomsday bookings are now open for 12 AM shows!'));
 assert(relevant('Doomsday FDFS at 6am - tickets live'));
 assert(relevant('TN government grants permission for special show at 4am for Avengers: Doomsday'));
 assert(!relevant('Avengers Doomsday trailer reaction'));
 assert(!relevant('Bookings open for Makkal Kaavalan'));
 console.log('social ok');}
