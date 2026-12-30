// Chooses n seats from District's seat labels (page order: back row first, so the last 3 rows face the screen).
// Order: all n in one row, then 4+4/5+3/6+2, then 3+3+2, then 2+2+2+2; groups in distinct rows within a band of 3 rows,
// same class. The 3 rows nearest the screen are never used. Returns labels, or null.
const parse=l=>{const m=l.match(/class (.*?), row (\w+), column (\d+)/);return m&&{l,cls:m[1],row:m[2],col:+m[3],free:/^available/i.test(l)}};
const PATTERNS=n=>n===8?[[8],[4,4],[5,3],[6,2],[3,3,2],[2,2,2,2]]:[[n],[Math.ceil(n/2),Math.floor(n/2)]];
const perms=a=>a.length<2?[a]:[...new Set(a.flatMap((x,i)=>perms([...a.slice(0,i),...a.slice(i+1)]).map(p=>[x,...p].join())))].map(s=>s.split(',').map(Number));
function choose(labels,n){
 const rows=new Map();for(const s of labels.map(parse).filter(Boolean)){if(!rows.has(s.row))rows.set(s.row,[]);rows.get(s.row).push(s);}
 const R=[...rows.values()].map(r=>r.sort((a,b)=>a.col-b.col));
 const runs=(r,k)=>{const f=r.filter(s=>s.free),o=[];for(let i=0;i+k<=f.length;i++)if(f[i+k-1].col-f[i].col===k-1)o.push(f.slice(i,i+k));return o;};
 const mid=g=>(g[0].col+g[g.length-1].col)/2;
 // user: strictly never the 3 rows nearest the screen (last 3 in page order; the screen is drawn below the map)
 for(const usable of [Math.max(R.length-3,0)]) for(const pat of PATTERNS(n)){
  let best=null;
  for(const order of perms(pat))for(let i=0;i<usable;i++){
   // pick distinct rows i=r0<r1<... within i..i+2, one group per row
   const rec=(gi,lastRow,acc)=>{if(gi===order.length){const ms=acc.map(mid),d=Math.max(...ms)-Math.min(...ms);
     if(acc.every(g=>g[0].cls===acc[0][0].cls)&&(order.length===1||d<=4)&&(!best||d<best.d))best={d,seats:acc.flat()};return;}
    for(let r=gi?lastRow+1:i;r<=Math.min(i+2,usable-1);r++){if(!gi&&r!==i)break;for(const g of runs(R[r],order[gi]))rec(gi+1,r,[...acc,g]);}};
   rec(0,-1,[]);if(best&&order.length===1)break;}
  if(best)return best.seats.map(s=>s.l);}
 return null;}
// Seat maps differ per theatre: sort seats so rows farthest from the screen come first (choose() treats the last 3 rows as
// nearest the screen). seats: [{l,y}], screenY: centre of the screen graphic, or null = District's default (screen below).
function byScreen(seats,screenY){const s=screenY==null?Math.max(...seats.map(x=>x.y))+1e6:screenY;
 return [...seats].sort((a,b)=>Math.abs(s-b.y)-Math.abs(s-a.y)).map(x=>x.l);}
module.exports={choose,byScreen};
if(require.main===module){const assert=require('assert');
 const mk=(spec,cls={})=>Object.entries(spec).flatMap(([r,s])=>[...s].map((c,i)=>`${c==='o'?'available ':'unavailable'} seat, class ${cls[r]||'GOLD'}, row ${r}, column ${i+1}, price 150`));
 const ids=x=>x&&x.map(l=>{const s=parse(l);return s.row+s.col}).join(',');
 const F='oooooooo',X='xxxxxxxx';
 assert.equal(ids(choose(mk({A:F,B:F,C:F,D:F,E:F,F:F}),8)),'A1,A2,A3,A4,A5,A6,A7,A8');               // 8 together, back row
 assert.equal(ids(choose(mk({A:'oooooxxx',B:'oooxxxxx',C:F,D:F,E:F}),8)),'A1,A2,A3,A4,A5,B1,B2,B3'); // 5+3 beats front-row 8
 assert.equal(ids(choose(mk({A:'ooooxxxx',B:X,C:'ooooxxxx',D:X,E:X,F:X}),8)),'A1,A2,A3,A4,C1,C2,C3,C4'); // 4+4, one row between
 assert.equal(ids(choose(mk({A:'oooxxxxx',B:'oooxxxxx',C:'ooxxxxxx',D:X,E:X,F:X}),8)),'A1,A2,A3,B1,B2,B3,C1,C2'); // 3+3+2
 assert.equal(choose(mk({A:X,B:X,C:X,D:F,E:F,F:F}),8),null);                                      // never the front 3 rows
 assert.equal(choose(mk({A:'oooo',B:'oooo',C:X,D:X,E:X},{A:'DIAMOND'}),8),null);                     // never mix classes
 assert.equal(choose(mk({A:'ooooxxxxxxxxxxxx',B:'xxxxxxxxxxxxoooo',C:X,D:X,E:X}),8),null);           // too far apart
 assert.equal(choose(mk({A:'ooooxxxx',B:X,C:X,D:'ooooxxxx',E:X,F:X,G:X}),8),null);                   // rows 3 apart
 // byScreen: front rows must end up last whatever the layout
 const lay=(rows,yOf)=>rows.flatMap((r,i)=>mk({[r]:F})).map(l=>({l,y:yOf(parse(l).row)}));
 const rowsOf=ls=>[...new Set(ls.map(l=>parse(l).row))].join('');
 const R6='ABCDEF',y=r=>R6.indexOf(r)*30;
 assert.equal(rowsOf(byScreen(lay([...R6],y),400)),'ABCDEF');              // screen below the map: F nearest
 assert.equal(rowsOf(byScreen(lay([...R6],y),-100)),'FEDCBA');             // screen drawn above: A nearest
 assert.equal(rowsOf(byScreen(lay([...R6],y),null)),'ABCDEF');             // no screen found: District default (below)
 assert.equal(rowsOf(byScreen(lay([...R6].reverse(),y),400)),'ABCDEF');    // DOM order does not matter, position does
 const gap=r=>R6.indexOf(r)*30+(R6.indexOf(r)>2?80:0);                     // aisle gap between C and D
 assert.equal(rowsOf(byScreen(lay([...R6],gap),600)),'ABCDEF');
 // end to end: with the screen above, A-C are front rows and must never be chosen
 assert.equal(rowsOf(choose(byScreen(lay([...R6],y),-100),8)),'F');
 assert.equal(choose(byScreen(lay(['A','B','C'],y),-100),8),null);        // only front rows exist: pick nothing
 // the 18 Dec Seven Screens case: only rows N and O (nearest the screen) have seats -> nothing
 const ss=[...'ABCDEFGHIJKLMNO'].flatMap(r=>mk({[r]:'NO'.includes(r)?F:X})).map(l=>({l,y:'ABCDEFGHIJKLMNO'.indexOf(parse(l).row)*27}));
 assert.equal(choose(byScreen(ss,500),8),null);
 console.log('seat_pick ok');}
