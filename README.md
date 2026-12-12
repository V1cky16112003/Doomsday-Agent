# Doomsday Agent (runs on your PC)
Watches District for new **English, Infinity Vision** Avengers: Doomsday shows on **17 Dec in Chennai** starting **12:00-01:15 AM or 05:45-07:15 AM**.
When one opens it alerts your phone, opens it in your Chrome, picks **8 seats split across two nearby rows** (4+4, else 5+3 or 6+2; back rows first), accepts the theatre terms, skips food and **stops at payment**. Then it pushes and calls you. You pay.

It also watches the theatres' X pages (`agent/social.json`, every 15 min) and pushes new posts about bookings opening.

## Setup (Windows, once)
Needs Node.js 18+ and Google Chrome.
```
cd /d "G:\Claude Code terminal"
git clone -b claude/affectionate-tesla-hgxazg https://github.com/V1cky16112003/Doomsday-Agent.git "Doomsday Agent"
cd "Doomsday Agent"
npm i playwright
node agent\local_run.js --login
```
Log in to District and X in the Chrome window that opens, then close it.

### Alerts
- **Push:** install the **ntfy** app and subscribe to your topic. Set it with `set NTFY_TOPIC=pick-a-long-random-name` or `"ntfy_topic"` in `agent/secrets.json`.
- **Phone call (optional):** copy `agent/secrets.example.json` to `agent/secrets.json` (git-ignored) and fill in your Twilio details. Test it with `node agent\alert.js --test-call`.

## Run
PC must stay awake (sleep off).

**Easiest: the control panel.** Double-click `agent\panel.cmd`. It opens http://localhost:4567 with **Start** / **Stop** buttons, the status and the live `run.log`. Keep its window open while you use the page; the agent keeps running if you close it.

**Or by hand:** `agent\run_forever.cmd` keeps the agent running and restarts it if it crashes (log: `agent\run.log`). It stops for good once a booking reaches payment (`agent\booked.flag`).

## Other commands
```
node agent\local_run.js --list        # list IV shows on the 17 Dec page and which are in the time window
node agent\local_run.js --test <movie-url> ["<theatre>" "<time>"]
```
`--test` dry-runs the grab on any other movie and stops at login/payment (don't pay). `set SEATS=6` first to try a different seat count.

## Files
| File | What it does |
|---|---|
| `agent/local_run.js` | The watcher and booking runner |
| `agent/seat_pick.js` | Chooses the seats |
| `agent/social.js`, `social.json` | X page watcher and its list of accounts |
| `agent/alert.js` | ntfy push and Twilio call |
| `agent/panel.js`, `panel.cmd` | Start/stop web panel |
| `agent/run_forever.cmd` | Keep-alive loop |
