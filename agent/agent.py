"""Doomsday booking watcher. Runs on YOUR machine with a persistent, logged-in Chromium profile.
Stops at the payment page; you pay. No captcha bypass, no queue jumping."""
import asyncio, re, sys, time, yaml, pathlib
from playwright.async_api import async_playwright
from notify import notify

ROOT = pathlib.Path(__file__).parent
CFG = yaml.safe_load((ROOT / "config.yaml").read_text())
PROFILE = ROOT / ".browser-profile"
seen = set()

def matches(text, words): t = text.lower(); return any(w in t for w in words)

async def scan_booking(page, url, site):
    await page.goto(url, wait_until="domcontentloaded", timeout=30000)
    await page.wait_for_timeout(1500)
    body = (await page.inner_text("body")).lower()
    if not matches(body, CFG["movie_keywords"]): return None
    has_format = matches(body, CFG["format_keywords"])
    bookable = re.search(r"book tickets|book now|select seats", body)
    if has_format and bookable:
        return f"{site}: Infinity Vision booking appears OPEN at {url}"
    return None

async def try_grab(page, url):
    """Best effort: open show, pick qty 8, auto-pick seats, continue to payment. Selectors are guesses
    -- the agent alerts you first so you can take over the visible window if any step stalls."""
    await page.goto(url)
    for label in CFG["target_times"] or [""]:
        loc = page.get_by_text(label, exact=False).first if label else None
        if loc and await loc.count(): await loc.click(); break
    await page.wait_for_timeout(2000)
    q = page.get_by_text(str(CFG["seats"]), exact=True).first
    if await q.count(): await q.click()
    for t in ["Select Seats", "Continue", "Proceed"]:
        b = page.get_by_role("button", name=re.compile(t, re.I)).first
        if await b.count(): await b.click(); break
    await page.wait_for_timeout(2500)
    # BMS/District usually auto-select a contiguous block after qty is chosen; click Pay/Proceed.
    for t in ["Pay", "Proceed", "Book", "Continue"]:
        b = page.get_by_role("button", name=re.compile(t, re.I)).first
        if await b.count(): await b.click(); break
    await page.wait_for_timeout(3000)
    return page.url

async def booking_loop(ctx):
    page = await ctx.new_page()
    targets = [(u, "BookMyShow") for u in CFG["bookmyshow_urls"]] + [(u, "District") for u in CFG["district_urls"]]
    if not targets:
        targets = [(f"https://in.bookmyshow.com/explore/movies-{CFG['city']}", "BookMyShow"),
                   (f"https://www.district.in/movies/{CFG['city']}", "District")]
    while True:
        for url, site in targets:
            try:
                hit = await scan_booking(page, url, site)
                if hit and url not in seen:
                    seen.add(url)
                    notify(CFG, "DOOMSDAY BOOKING OPEN", hit, urgent=True, url=url)
                    grab = await ctx.new_page()
                    final = await try_grab(grab, url)
                    notify(CFG, "Reached checkout? Take over NOW", final, urgent=True, url=final)
            except Exception as e:
                print(time.strftime("%H:%M:%S"), site, "error:", e)
        await asyncio.sleep(CFG["poll_seconds"])

async def social_loop(ctx):
    page = await ctx.new_page()
    kw = re.compile(r"doomsday|avengers|booking|bookings|tickets|open", re.I)
    while True:
        for t in CFG["theatres"]:
            for url in filter(None, [t.get("x_handle") and f"https://x.com/{t['x_handle']}",
                                     t.get("instagram") and f"https://www.instagram.com/{t['instagram']}/"]):
                try:
                    await page.goto(url, wait_until="domcontentloaded", timeout=30000)
                    await page.wait_for_timeout(3000)
                    posts = await page.locator("article").all_inner_texts()
                    for p in posts[:5]:
                        key = hash(p)
                        if key not in seen and kw.search(p) and re.search(r"doomsday|avengers", p, re.I):
                            seen.add(key)
                            notify(CFG, f"Update from {t['name']}", p[:300], urgent=True, url=url)
                except Exception as e:
                    print("social", url, e)
        await asyncio.sleep(CFG["social_poll_seconds"])

async def main():
    async with async_playwright() as pw:
        ctx = await pw.chromium.launch_persistent_context(str(PROFILE), headless=False)
        if "--login" in sys.argv:
            for u in ["https://in.bookmyshow.com", "https://www.district.in", "https://x.com/login", "https://www.instagram.com"]:
                await (await ctx.new_page()).goto(u)
            input("Log in to every tab, then press Enter...")
            return await ctx.close()
        notify(CFG, "Doomsday agent started", "Monitoring booking + social")
        await asyncio.gather(booking_loop(ctx), social_loop(ctx))

asyncio.run(main())
