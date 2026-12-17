"""Network-isolated Chromium with a synthetic Apple provider."""
from pathlib import Path
exec(Path('tests/browser.py').read_text().split('with sync_playwright()')[0])
terms=[]
def fixture(r):
 if r.request.url.endswith('/.netlify/functions/itunes'):
  terms.append(r.request.post_data_json['song'])
  return r.fulfill(json={'results':[dict(trackName='Synthetic '+str(i),artistName='Artist '+str(i%20),trackId=i+1,primaryGenreName='Pop') for i in range(100)]})
 if '/api/' in r.request.url:raise AssertionError("unexpected API call")
 return route(r)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 c=b.new_context(service_workers='block',viewport={'width':390,'height':844})
 p=c.new_page();p.set_default_timeout(6000);p.on('pageerror',lambda e:errors.append(str(e)))
 p.route('**/*',fixture);p.goto(url)
 click('My Library');click('Mood Studio')
 def toggle(title):
  p.locator('summary').filter(has_text=title).first.click()
 def songs(n):
  p.wait_for_function('n=>document.querySelectorAll("#library article.song").length===n',arg=n)
  return p.locator('#library article .title').all_text_contents()
 prompt=p.get_by_placeholder('Describe your playlist')
 prompt.fill('10 happy songs for my private friend Xenia')
 prompt.press("Enter")
 click('Generate playlist')
 first=songs(10)
 assert not terms and len(set(first))==10
 assert p.locator('#library').evaluate('el=>el.scrollWidth<=el.clientWidth')
 click('Lock')
 click('Replace')
 p.wait_for_function('s=>document.querySelectorAll("#library article .title")[1].textContent!==s',arg=first[1])
 assert songs(10)[0]==first[0]
 click('Undo change')
 assert songs(10)==first
 click('Unlock')
 click('Remove');songs(9)
 click('Undo change');songs(10)
 print('PASS keyboard interpretation, mobile, lock, replace, remove, undo',flush=True)
 toggle('Save these settings')
 p.get_by_placeholder("Preset name").fill('Morning')
 click('Save preset')
 toggle('Saved presets')
 p.get_by_label('Generation history retention').select_option('7')
 click('Apply retention')
 p.wait_for_function('async()=> (await (await import("/storage.js")).get("settings","mood-v1"))?.days===7')
 toggle('Optional online')
 p.get_by_label("Apple suggestions").check()
 click('100');click('Generate playlist')
 songs(100)
 assert terms==['pop'],terms
 snapshot='async()=> (await import("/storage.js")).get("settings","mood-v1")'
 p.wait_for_function('async()=> (await (await import("/storage.js")).get("settings","mood-v1")).history.length===1')
 record=p.evaluate(snapshot)
 assert len(record['presets'])==1 and 'Xenia' not in str(record)
 click('Save or add to playlist')
 p.get_by_placeholder("Playlist name").fill('Studio saved')
 click('Save')
 p.get_by_text('Studio saved',exact=True).first.wait_for()
 click('My Library');click('Mood Studio');toggle('Saved presets')
 click('Reopen preview');songs(100)
 print('PASS 100 results, search privacy, preset, history and library save',flush=True)
 p2=attach(c)
 p2.get_by_role('button',name='My Library',exact=True).first.click()
 p2.get_by_role('button',name='Privacy & storage',exact=True).first.click()
 p2.get_by_label('Private listening',exact=False).check()
 p.wait_for_function('!window.canLog()')
 prompt.fill("10 calm then energetic songs");click("Interpret");click("Generate playlist")
 songs(10)
 assert p.evaluate(snapshot)==record
 before=songs(10)
 click('Regenerate stage 1')
 after=songs(10)
 assert after[5:]==before[5:] and after[:5]!=before[:5]
 # Failure and strict-constraint conflicts preserve the preview.
 p.get_by_label("Required language",exact=True).select_option("mr")
 p.get_by_label("Voice",exact=True).evaluate("e=>{e.value='instrumental';e.dispatchEvent(new Event('input',{bubbles:true}))}")
 click("Generate playlist")
 assert songs(10)==after
 assert "retained" in p.locator("#library [role=status]").inner_text()
 prompt.fill("10 happy songs")
 click("Interpret")
 toggle("Optional online")
 p.get_by_label("Apple suggestions").check()
 c.set_offline(True)
 click("Generate playlist")
 assert songs(10)==after
 assert "retained" in p.locator("#library [role=status]").inner_text()
 c.set_offline(False)
 assert p.evaluate(snapshot)==record
 # Explicit edits remain available with private listening enabled.
 if not p.get_by_role('button',name='Duplicate',exact=True).first.is_visible(): toggle('Saved presets')
 click('Duplicate')
 p.wait_for_function('async()=> (await (await import("/storage.js")).get("settings","mood-v1")).presets.length===2')
 click('Delete preset')
 p.wait_for_function('async()=> (await (await import("/storage.js")).get("settings","mood-v1")).presets.length===1')
 click('Clear generation history')
 p.wait_for_function('async()=> (await (await import("/storage.js")).get("settings","mood-v1")).history.length===0')
 print("PASS duplicate, delete and clear")
 assert not errors,errors
 print("PASS sparse result and offline preservation")
 print("PASS cross-tab privacy and journey preview")
 p.evaluate("""async()=> {
 const {get,write}=await import('/storage.js')
 const data=await get('settings','mood-v1')
 data.history=[{time:Date.now()-8*86400000},...Array.from({length:22},()=>({time:Date.now()}))]
 await write([['settings',data]])
 await (await import('/studio.js')).pruneStudio()
 }""")
 remaining=p.evaluate(snapshot)['history']
 assert len(remaining)==20 and remaining[0]['time']>remaining[-1]['time']-86400000
 print("PASS expiration and 20-preview retention cap")
