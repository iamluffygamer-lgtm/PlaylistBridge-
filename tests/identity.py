"""Loopback-only user flows with synthetic events and a real module worker."""
from pathlib import Path
exec(Path('tests/browser.py').read_text().split('with sync_playwright()')[0])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 c=b.new_context(service_workers='block',viewport={'width':390,'height':844})
 p=attach(c)
 calls=[]
 p.on("request",lambda r:calls.append(r.url) if "/api/" in r.url or "/.netlify/functions/" in r.url else None)
 click("My Library");click("Music Identity")
 p.get_by_text("No recorded plays in this period.",exact=False).wait_for()
 p.evaluate("""async()=>{
 const {write}=await import('/storage.js')
 const track={title:"SECRET SONG",artist:"SECRET ARTIST",genre:"Folk",language:"en"}
 const rows=Array.from({length:12},(_,i)=>["listeningHistory",{id:crypto.randomUUID(),time:Date.now()-i*1000,track,seconds:15,length:400,position:15,completed:i===0}])
 rows.push(["listeningHistory",{id:crypto.randomUUID(),time:Date.now()-10*86400000,track,seconds:10}])
 rows.push(["playlists",{id:"p",title:"SECRET PLAYLIST",tracks:[track],time:1}])
 await write(rows)
 }""")
 click("Recalculate")
 see("13 recorded plays · 0h 3m 10s")
 p.get_by_label("Analysis period").select_option("weekly")
 p.get_by_text("12 recorded plays ·",exact=False).wait_for()
 p.get_by_label("Rewind archive").select_option(index=1)
 p.get_by_text("1 recorded play ·",exact=False).wait_for()
 p.get_by_label("Rewind archive").select_option(index=0)
 p.locator('summary').filter(has_text="Preview or share").click()
 assert p.locator('#library').evaluate("el=>el.scrollWidth<=el.clientWidth")
 p.evaluate("""()=>{window.strings=[];const fn=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text,...args){strings.push(text);return fn.call(this,text,...args)}}""")
 p.evaluate("""()=>{window.files=[];navigator.canShare=()=>true;navigator.share=async({files})=>{window.files.push(files[0].type)}}""")
 for name in ["Music DNA","Music Aura","Listening Personality","Weekly Rewind"]:
  p.get_by_label("Card type").select_option(name)
  for size,w,h in [('Square',1080,1080),('Portrait',1080,1920),('Landscape',1200,630)]:
   p.get_by_label("Card size").select_option(size)
   assert p.locator('.identity-card').evaluate("el=>[el.width,el.height]")==[w,h]
 assert 'SECRET' not in str(p.evaluate('strings'))
 p.get_by_label("Plays",exact=True).uncheck()
 assert '12 plays' not in p.locator('.identity-card').get_attribute('aria-label')
 assert p.evaluate('window.files')==[]
 click("Share image")
 assert p.evaluate('window.files')==['image/png']
 with p.expect_download() as download:click("Download PNG")
 assert download.value.path().read_bytes().startswith(b'\x89PNG')
 for dim in [768,1280]:
  p.set_viewport_size({'width':dim,'height':900})
  assert p.locator('#library').evaluate("el=>el.scrollWidth<=el.clientWidth")
 for period in ["monthly","yearly"]:
  p.get_by_label("Analysis period").select_option(period)
  p.locator('summary').filter(has_text="Preview or share").click()
  assert p.get_by_label("Card type").input_value()==period.title()+" Rewind"
  for size,w,h in [('Square',1080,1080),('Portrait',1080,1920),('Landscape',1200,630)]:
   p.get_by_label("Card size").select_option(size)
   assert p.locator('.identity-card').evaluate("el=>[el.width,el.height]")==[w,h]
 print("PASS worker, rewind archive, card controls, local PNG, redaction and responsive widths",flush=True)
 p2=attach(c)
 def other(name):p2.get_by_role("button",name=name,exact=True).first.click()
 other('My Library');other('Privacy & storage')
 p2.get_by_label("Private listening",exact=False).check()
 p.wait_for_function("!window.canLog()")
 p.evaluate("""async()=>window.recordListen({id:crypto.randomUUID(),time:Date.now(),seconds:30,track:{title:"PRIVATE"}})""")
 assert p.evaluate("""async()=>(await (await import('/storage.js')).all('listeningHistory')).length""")==13
 p.get_by_text("Recording is paused",exact=False).wait_for()
 other("History");other("Clear history")
 p.get_by_text("No recorded plays in this period.",exact=False).wait_for()
 assert not p.locator('.identity-card').count()
 other("Privacy & storage")
 p2.get_by_label("Disable listening history",exact=False).check()
 p2.get_by_label("Private listening",exact=False).uncheck()
 p.wait_for_function("async()=>{const v=await (await import('/storage.js')).get('settings','prefs');return !v.private&&v.noHistory&&!canLog()}")
 p.evaluate("""async()=>window.recordListen({id:crypto.randomUUID(),time:Date.now(),seconds:10,track:{title:"PAUSED"}})""")
 assert not p.evaluate("""async()=>(await (await import('/storage.js')).all('listeningHistory')).length""")
 assert not errors,errors
 assert not calls,calls
 print("PASS cross-tab privacy, erase, cache invalidation and zero provider calls")
