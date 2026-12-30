const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://www.district.in/movies/train-movie-tickets-in-chennai-MV168832',{timeout:45000});await p.waitForTimeout(5000);
if(await p.getByText('Choose preferred language').isVisible()){await p.getByRole('button',{name:/Proceed/}).click().catch(()=>{});await p.waitForTimeout(3000);}
await p.getByText(/^\d\d:\d\d [AP]M$/).nth(2).click();
await p.waitForSelector('[aria-label*="seat, class"]',{timeout:30000,state:'attached'});
const labels=await p.$$eval('[aria-label*="seat, class"]',els=>els.map(e=>e.getAttribute('aria-label')));
const kinds={};labels.forEach(l=>{const k=l.split(',')[0];kinds[k]=(kinds[k]||0)+1});console.log(kinds);
const avail=labels.filter(l=>/^available/i.test(l)).map(l=>{const m=l.match(/row (\w+), column (\d+)/);return {l,row:m[1],col:+m[2]}});
const rows={};avail.forEach(s=>(rows[s.row]=rows[s.row]||[]).push(s));
let pick=null;for(const r of Object.keys(rows).reverse()){const s=rows[r].sort((a,b)=>a.col-b.col);
 for(let i=0;i+7<s.length;i++){if(s[i+7].col-s[i].col===7){pick=s.slice(i,i+8);break}}if(pick)break;}
console.log('pick',pick&&pick.map(s=>s.row+s.col).join(','));
for(const s of pick){await p.locator(`[aria-label="${s.l}"]`).evaluate(e=>e.click());await p.waitForTimeout(250);}
await p.waitForTimeout(1500);await p.screenshot({path:'s7.png'});
const btns=await p.$$eval('button',bs=>bs.map(b=>b.textContent.trim()).filter(Boolean));console.log('buttons',btns);
const go=p.getByRole('button',{name:'Proceed',exact:true});
if(await go.count()){await go.evaluate(e=>e.click());await p.waitForTimeout(6000);}
await p.screenshot({path:'s8.png'});console.log('after',p.url());
console.log((await p.innerText('body')).replace(/\s+/g,' ').slice(0,600));await b.close()})();
