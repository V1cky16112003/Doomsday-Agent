// Start/stop panel for the agent. Run: node agent\panel.js  then open http://localhost:4567
const http=require('http');const {spawn,execFileSync}=require('child_process');const fs=require('fs');const path=require('path');
const DIR=__dirname,PORT=4567;
// finds the runner however it was started (this panel, scheduled task, or by hand)
const PS=`Get-CimInstance Win32_Process | ? { $_.CommandLine -match 'run_forever\\.cmd|local_run\\.js' -and $_.CommandLine -notmatch 'Get-CimInstance' } | % { $_.ProcessId }`;
const pids=()=>execFileSync('powershell',['-NoProfile','-Command',PS],{encoding:'utf8'}).split(/\s+/).filter(Boolean);
const tail=()=>{try{return fs.readFileSync(path.join(DIR,'run.log'),'utf8').split('\n').slice(-40).join('\n');}catch{return '(no run.log yet)';}};
function start(){if(pids().length)return;spawn('cmd',['/c','run_forever.cmd'],{cwd:DIR,detached:true,stdio:'ignore',windowsHide:true}).unref();}
function stop(){for(const p of pids())try{execFileSync('taskkill',['/PID',p,'/T','/F'],{stdio:'ignore'});}catch{}}
const page=`<!doctype html><html lang="en"><meta charset="utf-8"><title>Doomsday Agent</title>
<style>body{font:16px system-ui;background:#111;color:#eee;max-width:900px;margin:2rem auto;padding:0 1rem}
button{font-size:1.2rem;padding:.7rem 2rem;margin-right:.5rem;border:0;border-radius:8px;cursor:pointer}
#go{background:#2a7}#halt{background:#c33;color:#fff}#s{font-weight:bold}pre{background:#000;padding:1rem;overflow:auto;height:60vh;font-size:12px}</style>
<h1>Doomsday Agent</h1><p>Status: <span id="s" role="status">…</span></p>
<button id="go" onclick="act('start')">Start</button><button id="halt" onclick="act('stop')">Stop</button>
<h2>run.log</h2><pre id="log"></pre>
<script>async function load(){const r=await (await fetch('/status')).json();s.textContent=r.running?'RUNNING (pid '+r.pids.join(', ')+')':'STOPPED';
s.style.color=r.running?'#4d8':'#f66';log.textContent=r.log;log.scrollTop=1e9;}
async function act(a){await fetch('/'+a,{method:'POST'});setTimeout(load,1500);}load();setInterval(load,3000);</script>`;
http.createServer((q,r)=>{
 try{
  if(q.method==='POST'&&q.url==='/start')start();
  else if(q.method==='POST'&&q.url==='/stop')stop();
  else if(q.url==='/status'){const p=pids();r.setHeader('content-type','application/json');return r.end(JSON.stringify({running:p.length>0,pids:p,log:tail()}));}
  else if(q.url==='/'){r.setHeader('content-type','text/html');return r.end(page);}
  else{r.statusCode=404;return r.end();}
  r.end('ok');
 }catch(e){r.statusCode=500;r.end(String(e));}
}).listen(PORT,'127.0.0.1',()=>console.log('Panel: http://localhost:'+PORT)); // localhost only: anyone on the LAN could otherwise start/stop it
