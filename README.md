# Doomsday Agent
Watches BookMyShow, District and theatre social accounts for Avengers: Doomsday Infinity Vision bookings (Chennai, 17 Dec special show). Alerts your phone and tries to carry 8 seats to the payment page, where you pay.

**Run on your own computer.** Cloud sandboxes can't reach these sites.

```
cd agent && pip install -r requirements.txt && python -m playwright install chromium
python agent.py --login     # one-time: log in to BMS, District, X, Instagram in the opened window
python agent.py             # leave running; keep the laptop awake and plugged in
```
Edit `agent/config.yaml` first: theatre list, movie URLs once live, ntfy topic, optional Twilio call.
