// ntfy push (+ Twilio call when urgent) for all Node agents. Secrets live in agent/secrets.json (gitignored):
// {"twilio_sid":"AC..","twilio_token":"..","twilio_from":"+1..","call_to":"+91.."}
const fs=require('fs');const path=require('path');
const S=(()=>{try{return JSON.parse(fs.readFileSync(path.join(__dirname,'secrets.json')))}catch{return {}}})();
const TOPIC=process.env.NTFY_TOPIC||S.ntfy_topic||'doomsday-b54c43cdeeeb';
const ascii=s=>s.replace(/[^\x20-\x7e]/g,'');
async function notify(title,msg,{urgent=false,call=false,url}={}){console.log(`[ALERT] ${title}: ${msg}`);
 const h={Title:ascii(title),Priority:urgent?'urgent':'default'};if(url)h.Click=url;
 const jobs=[fetch('https://ntfy.sh/'+TOPIC,{method:'POST',body:msg,headers:h}).catch(e=>console.log('ntfy fail',e.message))];
 if(call&&S.twilio_sid&&S.call_to){const x=s=>s.replace(/[<&>]/g,' ');
  jobs.push(fetch(`https://api.twilio.com/2010-04-01/Accounts/${S.twilio_sid}/Calls.json`,{method:'POST',
   headers:{Authorization:'Basic '+Buffer.from(S.twilio_sid+':'+S.twilio_token).toString('base64')},
   body:new URLSearchParams({To:S.call_to,From:S.twilio_from,Twiml:`<Response><Say loop="3">${x(title)}. ${x(msg)}</Say></Response>`})})
   .then(r=>console.log('call',r.status)).catch(e=>console.log('call fail',e.message)));}
 else if(call)console.log('call skipped: no Twilio details in agent/secrets.json');
 await Promise.all(jobs);}
module.exports={notify};
