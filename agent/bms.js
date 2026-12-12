// BookMyShow listing reader. Event codes are per language+format; IV may be its own event (see EVENTS).
// parse(): showtime page text -> [{theatre,time,screen}]. ivMatch(): keeps BMS shows whose theatre+screen
// is an Infinity Vision screen on District's list (iv_screens.json, refreshed by local_run every check).
const fs=require('fs');const path=require('path');
const EVENTS=['ET00526289']; // English 3D; shortcut: add the IV-specific event code once confirmed on the live movie page
const url=(ev,date='20261217')=>`https://in.bookmyshow.com/movies/chen/avengers-doomsday-chennai/buytickets/${ev}/${date}`;
const TIME=/^\d\d:\d\d [AP]M$/;
function parse(text){const L=text.split('\n').map(s=>s.trim()).filter(Boolean),out=[];let th;
 for(let i=0;i<L.length;i++){if(/cancel/i.test(L[i+1]||'')&&!TIME.test(L[i]))th=L[i];
  if(th&&TIME.test(L[i])){const tags=[];for(let j=i+1;j<L.length&&!TIME.test(L[j])&&!/cancel/i.test(L[j+1]||'');j++)tags.push(L[j]);
   out.push({theatre:th,time:L[i],screen:tags.join(' ')});}}
 return out;}
const words=s=>new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>2&&!['chennai','cinemas','cinema','the','mall','road','multiplex'].includes(w)));
const same=(a,b)=>{const A=words(a),B=words(b);let n=0;for(const w of A)if(B.has(w))n++;return n>=Math.min(2,A.size,B.size);};
const norm=s=>s.toUpperCase().replace(/[^A-Z0-9]/g,'');
function ivMatch(shows,ivScreens){return shows.filter(s=>ivScreens.some(v=>same(v.theatre,s.theatre)&&(norm(s.screen).includes(norm(v.screen))||norm(v.screen).includes(norm(s.screen))&&s.screen)));}
const IV=path.join(__dirname,'iv_screens.json');
const ivScreens=()=>fs.existsSync(IV)?JSON.parse(fs.readFileSync(IV)):[];
module.exports={EVENTS,url,parse,ivMatch,ivScreens,same};
if(require.main===module){const assert=require('assert');
 const t='Sort By\nAGS Cinemas: Villivakkam\nNon-cancellable\n01:15 PM\n4K\n4K DOLBY 7.1\n06:00 AM\n4K\nATMOS 4K DOLBY\nPVR: Ampa Mall, Nelson Manickam Road\nCancellation available\n01:05 PM\nENG\n';
 const s=parse(t);assert.equal(s.length,3);assert.deepEqual(s[1],{theatre:'AGS Cinemas: Villivakkam',time:'06:00 AM',screen:'4K ATMOS 4K DOLBY'});
 const iv=[{theatre:'AGS Cinemas, Villivakkam, Chennai',screen:'ATMOS 4K DOLBY'}];
 assert.deepEqual(ivMatch(s,iv).map(x=>x.time),['06:00 AM']);           // same theatre, IV screen only
 assert(!same('AGS Cinemas, Villivakkam, Chennai','AGS Cinemas: T. Nagar'));
 console.log('bms ok');}
