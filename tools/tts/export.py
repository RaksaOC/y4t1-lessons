"""Step 1: list every paragraph the Listen button reads, exactly as tts.js cuts it.

Opens each subject page in headless Chrome (the installed browser, through Playwright),
waits for the formulas to render, and calls StudyHubTTS.recordList(). Writes
.tts-audio/units.json: {page: [{id, text, words}]}.

    python tools/tts/export.py            # all pages
    python tools/tts/export.py rs ml      # some pages
"""
import functools, http.server, json, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PUBLIC, OUT = ROOT / "public", ROOT / ".tts-audio"
PAGES = ["quantum", "ir", "ml", "devops", "rs", "aero", "prog", "reg", "sit"]


def main():
    pages = sys.argv[1:] or PAGES
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Quiet, directory=str(PUBLIC))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}/"
    OUT.mkdir(exist_ok=True)
    path = OUT / "units.json"
    data = json.loads(path.read_text()) if path.exists() else {}
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        for page_name in pages:
            pg = ctx.new_page()
            pg.goto(base + page_name + ".html", wait_until="load")
            pg.wait_for_function("window.StudyHubTTS && (!window.MathJax || (MathJax.startup && MathJax.startup.promise))", timeout=30000)
            pg.evaluate("async () => { if (window.MathJax && MathJax.startup) await MathJax.startup.promise; }")
            pg.wait_for_timeout(800)
            units = pg.evaluate("StudyHubTTS.recordList()")
            data[page_name] = units
            words = sum(u["words"] for u in units)
            print(f"{page_name}: {len(units)} paragraphs, {words} words", flush=True)
            pg.close()
        browser.close()
    srv.shutdown()
    path.write_text(json.dumps(data, ensure_ascii=False))


if __name__ == "__main__":
    main()
