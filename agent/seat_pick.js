// Chooses n seats from District's seat labels (page order: back row first, so the last 3 rows face the screen).
// Order: all n in one row, then 4+4/5+3/6+2, then 3+3+2, then 2+2+2+2; groups in distinct rows within a band of 3 rows,
// same class. Every pattern is tried without the front 3 rows first, then with them. Returns labels, or null.
const parse=l=>{const m=l.match(/class (.*?), row (\w+), column (\d+)/);return m&&{l,cls:m[1],row:m[2],col:+m[3],free:/^available/i.test(l)}};
const PATTERNS=n=>n===8?[[8],[4,4],[5,3],[6,2],[3,3,2],[2,2,2,2]]:[[n],[Math.ceil(n/2),Math.floor(n/2)]];
const perms=a=>a.length<2?[a]:[...new Set(a.flatMap((x,i)=>perms([...a.slice(0,i),...a.slice(i+1)]).map(p=>[x,...p].join())))].map(s=>s.split(',').map(Number));
function choose(labels,n){
 const rows=new Map();for(const s of labels.map(parse).filter(Boolean)){if(!rows.has(s.row))rows.set(s.row,[]);rows.get(s.row).push(s);}
 const R=[...rows.values()].map(r=>r.sort((a,b)=>a.col-b.col));
 const runs=(r,k)=>{const f=r.filter(s=>s.free),o=[];for(let i=0;i+k<=f.length;i++)if(f[i+k-1].col-f[i].col===k-1)o.push(f.slice(i,i+k));return o;};
 const mid=g=>(g[0].col+g[g.length-1].col)/2;
 for(const usable of [Math.max(R.length-3,0),R.length])for(const pat of PATTERNS(n)){
  let best=null;
  for(const order of perms(pat))for(let i=0;i<usable;i++){
   // pick distinct rows i=r0<r1<... within i..i+2, one group per row
   const rec=(gi,lastRow,acc)=>{if(gi===order.length){const ms=acc.map(mid),d=Math.max(...ms)-Math.min(...ms);
     if(acc.every(g=>g[0].cls===acc[0][0].cls)&&(order.length===1||d<=4)&&(!best||d<best.d))best={d,seats:acc.flat()};return;}
    for(let r=gi?lastRow+1:i;r<=Math.min(i+2,usable-1);r++){if(!gi&&r!==i)break;for(const g of runs(R[r],order[gi]))rec(gi+1,r,[...acc,g]);}};
   rec(0,-1,[]);if(best&&order.length===1)break;}
  if(best)return best.seats.map(s=>s.l);}
 return null;}
module.exports={choose};
if(require.main===module){const assert=require('assert');
 const mk=(spec,cls={})=>Object.entries(spec).flatMap(([r,s])=>[...s].map((c,i)=>`${c==='o'?'available ':'unavailable'} seat, class ${cls[r]||'GOLD'}, row ${r}, column ${i+1}, price 150`));
 const ids=x=>x&&x.map(l=>{const s=parse(l);return s.row+s.col}).join(',');
 const F='oooooooo',X='xxxxxxxx';
 assert.equal(ids(choose(mk({A:F,B:F,C:F,D:F,E:F,F:F}),8)),'A1,A2,A3,A4,A5,A6,A7,A8');               // 8 together, back row
 assert.equal(ids(choose(mk({A:'oooooxxx',B:'oooxxxxx',C:F,D:F,E:F}),8)),'A1,A2,A3,A4,A5,B1,B2,B3'); // 5+3 beats front-row 8
 assert.equal(ids(choose(mk({A:'ooooxxxx',B:X,C:'ooooxxxx',D:X,E:X,F:X}),8)),'A1,A2,A3,A4,C1,C2,C3,C4'); // 4+4, one row between
 assert.equal(ids(choose(mk({A:'oooxxxxx',B:'oooxxxxx',C:'ooxxxxxx',D:X,E:X,F:X}),8)),'A1,A2,A3,B1,B2,B3,C1,C2'); // 3+3+2
 assert.equal(ids(choose(mk({A:X,B:X,C:X,D:F}),8)),'D1,D2,D3,D4,D5,D6,D7,D8');                     // front rows as last resort
 assert.equal(choose(mk({A:'oooo',B:'oooo',C:X,D:X,E:X},{A:'DIAMOND'}),8),null);                     // never mix classes
 assert.equal(choose(mk({A:'ooooxxxxxxxxxxxx',B:'xxxxxxxxxxxxoooo',C:X,D:X,E:X}),8),null);           // too far apart
 assert.equal(choose(mk({A:'ooooxxxx',B:X,C:X,D:'ooooxxxx',E:X,F:X,G:X}),8),null);                   // rows 3 apart
 console.log('seat_pick ok');}
