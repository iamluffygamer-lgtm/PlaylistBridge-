"""Network isolated browser against actual Admin handlers in the demo project."""
from pathlib import Path
exec(Path('tests/sharing.py').read_text().split('\ntry:\n    assert server.stdout')[0])
try:
    assert server.stdout.readline().strip()=='ready'
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium'))
        p=visit(b)
        requests=[]
        p.on("request",lambda r:requests.append(r.post_data_json) if r.url.endswith('/intelligence/contribute') else None)
        p.route("**/.netlify/functions/itunes",lambda r:r.fulfill(json={"results":[{"trackName":"Provider title","artistName":"Provider artist","trackId":99}]}))
        p.click("[data-platform=spotify]");p.fill("#songInput","1. Atlas - Lantern\n2. Vale - Waves");p.click("#generateBtn")
        p.wait_for_selector(".track-card[data-local]")
        click("Save to Library");p.get_by_placeholder("Playlist name").fill("Sad private words")
        p.get_by_placeholder("Description").fill("private note")
        click("Save");p.locator("#library summary",has_text="More").click();click("Contribute")
        see("Atlas — Lantern")
        if os.getenv("PB_CAPTURE"):
            for w,h in [(390,844),(1440,900),(768,1024),(360,800),(1280,800)]:
                p.set_viewport_size(dict(width=w,height=h))
                p.screenshot(path=f"screenshots/before/{w}-dark-consent.jpg")
            p.set_viewport_size(dict(width=375,height=812))
        assert not requests
        click("Contribute now");see("active")
        assert len(requests)==1
        text=json.dumps(requests)
        assert all(x not in text for x in ["private","Provider","apple","history","taste","folder","token"])
        click("Withdraw observation");see("withdrawn")
        click("Privacy & storage")
        p.get_by_label("Allow automatic updates",exact=False).check()
        p.wait_for_function("async()=> (await (await import('/storage.js')).get('settings','prefs')).notice===2")
        assert len(requests)==1
        click("My Library");click("Sad private words");p.locator("#library summary",has_text="More").click();click("Contribute")
        p.get_by_label("Update this contribution on edits",exact=False).check()
        click("Contribute now")
        see("Duplicate suppressed")
        for command in ["drain","rank","diagnostics"]:subprocess.run(["node","scripts/intelligence.mjs",command],check=True,stdout=subprocess.DEVNULL)
        click("Discover");click("Community discovery");see("▶ Demo 0")
        p.get_by_label("Select Demo 0",exact=True).check()
        click("Create from selection")
        assert p.get_by_placeholder("Playlist name").input_value()=="Community picks"
        assert not errors,errors
        print("PASS local opt-in, preview, private fields excluded, withdrawal, duplicate suppression, discovery and local selection")
        click("My Library");click("Sad private words");click("Playlist Radio")
        click("Graph Explorer")
        p.get_by_placeholder("Exact song title").fill("Demo 500")
        p.get_by_placeholder("Exact artist").fill("Act 500")
        click("Search graph");see("No supported connections · stale")
        subprocess.run(["node","scripts/intelligence.mjs","graph"],check=True)
        click("Search graph");see("Expand Demo 501")
        click("Zoom in");click("Expand Demo 501");see("Expand Demo 500")
        p.get_by_placeholder("Destination title").fill("Demo 500")
        p.get_by_placeholder("Destination artist").fill("Act 500")
        click("Music Journey");see("Demo 501 → Demo 500")
        p.get_by_label("Graph confidence").select_option("0.6")
        see("No supported connections · insufficient")
        assert not errors,errors
        print("PASS mobile graph search, expansion, journey and confidence filter")
        p.get_by_label("Graph confidence").select_option("0")
        see("Expand Demo 500")
        p.get_by_label("Destination playlist",exact=True).select_option(index=1)
        click("Add");see("▶ Demo 500")
        queries=[]
        p.on("request",lambda r:queries.append(r.post_data_json) if r.url.endswith("/recommendations/extend") else None)
        for mode in ["Playlist Radio","Smart Extend","Smart Shuffle","Radio"]:
            click("My Library");click("Sad private words")
            if mode.startswith("Smart"):p.locator("summary",has_text="Recommendations").click()
            if mode=="Radio":
                p.locator("article.song").filter(has_text="Demo 500").locator(".actions > summary").click()
                p.locator("article.song").filter(has_text="Demo 500").get_by_role("button",name="Radio",exact=True).click()
            else:click(mode)
            click("Similar Songs");see("▶ Demo 501")
            assert 1<=len(queries[-1]["ids"])<=4
            assert set(queries[-1])=={"ids","confidence","limit"}
        assert not errors,errors
        print("PASS graph result added locally, bounded private payload, both radios, Smart Extend and Smart Shuffle")
        b.close()
finally:
    server.terminate()
    server.wait(timeout=10)
