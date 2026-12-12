# Doomsday Agent (run on your PC)
Watches District for new **English, Infinity Vision** Avengers: Doomsday shows at **12 AM-6:59 AM** on 17 Dec in Chennai.
When one appears it alerts your phone, opens it in your Chrome, picks **8 seats split across two nearby rows** (4+4, else 5+3 or 6+2; back rows first), accepts the theatre terms, skips food and stops at payment. You pay.

## Setup (Windows, once)
Needs Node.js 18+ and Google Chrome.
```
cd /d "G:\Claude Code terminal"
git clone -b claude/affectionate-tesla-hgxazg https://github.com/V1cky16112003/Doomsday-Agent.git "Doomsday Agent"
cd "Doomsday Agent"
npm init -y && npm i playwright
node agent\local_run.js --login
```
Log in to District in the Chrome window that opens, then close it.

## Run (leave it running; PC must stay awake, sleep off)
```
set NTFY_TOPIC=pick-a-long-random-name
node agent\local_run.js
```
Install the **ntfy** app on your phone and subscribe to the same topic name to get alerts.

## Test run (any other movie; stops at login/payment, don't pay)
```
node agent\local_run.js --test https://www.district.in/movies/train-movie-tickets-in-chennai-MV168832
```
Add a theatre and time to test one exact show: `--test <url> "Vettri Theatres RGB Laser" "10:50 PM"` (`set SEATS=6` first to try a different number of seats)
