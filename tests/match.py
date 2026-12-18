"""Two isolated mobile contexts with synthetic tastes and loopback-only requests."""
from pathlib import Path
exec(Path('tests/browser.py').read_text().split('with sync_playwright()')[0])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 def mobile():
  c=b.new_context(viewport=dict(width=375,height=800))
  c.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.copied=s}})")
  return c
 a=mobile()
 p=attach(a)
 click('My Library');click('Music Match')
 sent=[]
 p.on('request',lambda r:sent.append(r.url))

 p.get_by_placeholder('Artists separated by commas').fill('CanarySender, Brass, Keys')
 p.get_by_label('Artist names',exact=True).check()
 p.get_by_label('Starter category').select_option(index=1)
 click('Preview my profile');click('Copy invitation')
 with p.expect_download() as data:
  click('Export .pbmatch')
 profile=data.value.path().read_bytes()
 link=p.evaluate('copied')
 assert '#match1=' in link and not any('Canary' in u or '#match' in u or '/api/' in u for u in sent)
 c=mobile()
 p=c.new_page();p.set_default_timeout(5000)
 p.on('pageerror',lambda e:errors.append(str(e)))
 calls=[]
 def audit(r):
  calls.append((r.request.method,r.request.url,r.request.post_data))
  route(r)
 p.route('**/*',audit);p.goto(link)
 p.locator('#people details').wait_for()
 assert '#' not in p.url and 'CanarySender' in p.locator('#people').inner_text()
 p.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}")
 c.set_offline(True)
 p.get_by_placeholder('Artists separated by commas').fill('CanaryRecipient, Brass, Keys')
 p.get_by_label('Artist names',exact=True).check()
 p.get_by_label('Starter category').select_option(index=1)
 click('Preview my profile');click('Compare locally')
 assert not p.evaluate('window.copied')
 for size,w,h in [('Portrait',1080,1920),('Landscape',1200,630),('Square',1080,1080)]:
  p.get_by_label('Card size').select_option(size)
  assert p.locator('canvas').evaluate('c=>[c.width,c.height]')==[w,h]
  print(size,p.locator('canvas').evaluate('async c=>{let t=performance.now();await new Promise(ok=>c.toBlob(ok));return performance.now()-t}'))
 click('Generate mix')
 assert 'Could not complete' not in p.locator('#notice').inner_text()
 print('card render ms',p.evaluate('''()=>{const size=document.querySelector('[aria-label="Card size"]');const start=performance.now();for(let i=0;i<15;i++){size.selectedIndex=i%3;size.dispatchEvent(new Event("change",{bubbles:true}))}return (performance.now()-start)/15}'''))
 assert p.locator('#library').evaluate('e=>e.scrollWidth<=e.clientWidth')
 click('Copy reciprocal invitation')
 assert p.evaluate('copied')!=link
 click('Save comparison and profiles');click('Open snapshot')
 p.evaluate("async()=>{const {write}=await import('/storage.js');await write([['listeningHistory',null]])}")
 p.reload();p.locator('#people input').wait_for()
 assert p.get_by_text('Open snapshot').count()==0
 def upload(name,content):
  p.locator('#people input').set_input_files(dict(name=name,mimeType='application/octet-stream',buffer=content))
 upload('<bad>.pbmatch',profile)
 p.get_by_text('Choose a .pbmatch',exact=False).wait_for()
 upload('bad.pbmatch',b'{"v":2}')
 see('Unsupported Match Profile version')
 upload('ok.pbmatch',profile)
 p.locator('#people details').wait_for()
 upload('copy.pbmatch',profile)
 p.get_by_text('Already included',exact=False).wait_for()
 other={'v':1,'period':'selected','artists':['Brass','Keys','Synth']}
 upload('other.pbmatch',json.dumps(other).encode())
 click('Compare locally')
 click('Save comparison and profiles')
 click('Delete snapshot')
 p.locator('#people details').first.wait_for(state='detached')
 p.evaluate('''async()=>{const {write}=await import('/storage.js');await write(Array.from({length:6},(_,i)=>['listeningHistory',{id:String(i),time:Date.now()-i*1000,seconds:10,track:{title:'Track '+i,artist:'Band '+i,language:'en'},private:i===5}]))}''')
 p.get_by_label('Profile source').select_option('30')
 p.get_by_label('Artist names',exact=True).check()
 p.get_by_label('Recordings with credits',exact=False).check()
 p.get_by_label('Aura hues',exact=False).check()
 click('Preview my profile')
 p.locator('#mine pre').wait_for(state='attached')
 assert 'Track 0' in p.locator('#mine pre').text_content() and 'Track 5' not in p.locator('#mine pre').text_content()
 match=json.loads(p.locator('#mine pre').text_content())
 match['palette']=[0,120,240]
 upload('friend.pbmatch',json.dumps(match).encode())
 click('Compare locally')
 assert p.locator('#results canvas').count()==4
 p.get_by_label('Card type').select_option('Combined Aura')
 p.get_by_label('Mix mode').select_option('Shared recordings')
 click('Generate mix')
 click('Lock');click('Regenerate');click('Unlock')
 click('Save mix')
 see('Saved locally. Open My Library to edit or Share playlist.')
 assert p.evaluate("async()=>{const {all}=await import('/storage.js');return (await all('playlists'))[0].tracks.length}")==5
 assert not errors,errors
 assert all(m=='GET' and not body and u.startswith(url+'/') and '?' not in u and '#' not in u and '/api/' not in u and '/.netlify/' not in u and 'Canary' not in u for m,u,body in calls),calls
 print('PASS mobile, offline, reciprocal, local-only, cards, snapshots')
 b.close()
