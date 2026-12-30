import requests

def notify(cfg, title, msg, urgent=False, url=None):
    n = cfg.get("notify", {})
    print(f"[ALERT] {title}: {msg}")
    if n.get("ntfy_topic"):
        h = {"Title": title, "Priority": "urgent" if urgent else "default"}
        if url: h["Click"] = url
        try: requests.post(f"https://ntfy.sh/{n['ntfy_topic']}", data=msg.encode(), headers=h, timeout=10)
        except Exception as e: print("ntfy failed", e)
    if urgent and n.get("twilio_sid") and n.get("call_to"):
        try:
            requests.post(
                f"https://api.twilio.com/2010-04-01/Accounts/{n['twilio_sid']}/Calls.json",
                auth=(n["twilio_sid"], n["twilio_token"]),
                data={"To": n["call_to"], "From": n["twilio_from"],
                      "Twiml": f"<Response><Say>{title}. {msg}</Say></Response>"}, timeout=15)
        except Exception as e: print("call failed", e)
