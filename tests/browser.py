"""Run from repository root with Python Playwright and Chromium."""
import json, threading, shutil, os, tempfile
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
errors=[]
def route(r):
 if not r.request.url.startswith(url): return r.abort()
 if '/.netlify/functions/itunes' in r.request.url:
  x=r.request.post_data_json
  return r.fulfill(json={'results':[dict(trackName='Track '+str(i) if x.get('limit') else x['song'],artistName='Example',trackId=i+1,trackTimeMillis=180000) for i in range(55 if x.get('limit') else 1)]})
 if '/.netlify/functions/' in r.request.url:return r.fulfill(json={})
 return r.continue_()
def attach(c):
 p=c.new_page();p.set_default_timeout(5000);p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept());p.route('**/*',route);p.goto(url);return p
def click(s):p.get_by_role('button',name=s,exact=True).first.click()
def see(s):p.get_by_text(s,exact=True).first.wait_for()
with sync_playwright() as pw:
 args=dict(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
 b=pw.chromium.launch(**args)
 c=b.new_context(viewport=dict(width=375,height=800),service_workers='block')
 p=attach(c)
 try:
  p.evaluate("""()=>{window.writes=0;window.firebaseDb={};window.firebaseAddDoc=window.firebaseSetDoc=()=>writes++;window.firebaseCollection=()=>({})}""")
  p.click('[data-platform=spotify]');p.fill('#songInput','1. One\n2. Two\n3. Three');p.click('#generateBtn')
  p.wait_for_selector('.track-card[data-local]')
  assert p.locator('.track-card').count()==3 and p.evaluate('writes')==0
  assert 'spotify' in p.locator('.track-open').first.get_attribute('href')
  p.locator('.heart').first.click()
  p.wait_for_selector('.heart[aria-pressed=true]')
  click('Save to Library');p.get_by_placeholder('Playlist name').fill('Test mix');p.get_by_label('Cover',exact=True).select_option('Lagoon');click('Save');see('Test mix')
  p.locator('.song .actions > summary').first.click();click('↓');see('Undo');click('Undo');see('Redo');click('Redo');see('Undo')
  assert p.locator('.song .title').first.inner_text()=='▶ Two'
  assert p.eval_on_selector('#library','e=>e.scrollWidth<=e.clientWidth')
  print('PASS convert, zero public writes, Spotify, like, save, cover, order, undo/redo, mobile editor')
  p.reload();click('My Library');click('Test mix');p.locator('summary',has_text='Recommendations').click();click('Smart Extend');see('Add all 5');click('Add all 5');see('8 tracks · 24 min known')
  p.locator('summary',has_text='Recommendations').click();click('Smart Shuffle');see('Play shuffled mix')
  p.evaluate("()=>{window.testInit=Player.init;Player.init=queue=>window.shuffled=queue.length}")
  click('Play shuffled mix');assert p.evaluate("shuffled")>8
  p.evaluate("()=>{Player.init=window.testInit}")
  print('PASS Smart Shuffle interaction and mixed queue')
  click('Privacy & storage')
  with p.expect_download() as d:click('Full backup')
  path=d.value.path();data=json.loads(path.read_text());assert len(data['likes'])==1 and len(data['playlists'][0]['tracks'])==8
  print('PASS reload, Smart Extend preview and acceptance, backup')
  q=attach(c);q.click('#openLibrary')
  click('My Library');click('Test mix');p.locator('#library summary',has_text='More').click();click('Delete');p.locator('#library summary',has_text='Manage').click();see('Trash');q.get_by_text('Your music. Your rules.',exact=True).wait_for();click('Trash');click('Restore');see('Test mix');q.close()
  click('Liked Songs');p.locator('#library summary',has_text='Organize').click()
  with p.expect_download() as single:click('Export')
  single_path=single.value.path()
  assert p.evaluate("""async text=>(await (await import('/portable.js')).parse(new Blob([text]))).lists[0].tracks.length""",single_path.read_text())==1
  print('PASS Liked Songs .pbplaylist round trip')
  p.locator('#library .heart').first.click();see('No songs yet. Search for music or like a track from Home.')
  print('PASS cross-tab, trash recovery, unlike')
  p=attach(b.new_context(service_workers='block'));click('My Library');p.get_by_text('Manage',exact=True).first.click();click('Import');p.locator('#library input[type=file]').set_input_files(path);click('Import selected');click('Test mix');see('8 tracks · 24 min known')
  print('PASS isolated browser restore')
  print(p.evaluate("""async()=>{
   const {all,write,get}=await import('/storage.js'),{parse,pack}=await import('/portable.js'),{key,track,profile,rank}=await import('/music.js')
   const check=(v,s)=>{if(!v)throw Error(s)}
   const original=(await all('playlists'))[0]
   const t=original.tracks[0]
   check(key(t)===key({...t,title:'  TWO '})&&key(t)!==key({...t,title:'Two (Live)'}),'normalization')
   let model=profile([],[],[t],[],{})
   check(rank([t],model,[],{}).length===1&&rank([t],model,[],{hidden:['example']}).length===0,'rank')
   for(const text of ['{','{"__proto__":{}}',pack([original]).replace('"version":2','"version":9'),pack([original]).replace('"image":""','"image":"javascript:alert(1)"')]){
    let rejected=false;try{await parse(new Blob([text]))}catch{rejected=true}check(rejected,'malicious import')
   }
   try{await write([['playlists',null],['playlists',{}]])}catch{}
   check(!!await get('playlists',original.id),'rollback')
   const result={}
   for(const n of [100,1000,10000]){
    const p={...original,id:'00000000-0000-4000-8000-000000000001',tracks:Array.from({length:n},(_,i)=>track({...t,title:'Track '+i}))}
    let start=performance.now();await write([['playlists',p]]);let saved=performance.now()
    let read=await get('playlists','00000000-0000-4000-8000-000000000001');let end=performance.now()
    let parsed=await parse(new Blob([pack([read])]))
    check(parsed.lists[0].tracks.length===n,'size')
    result[n]=[saved-start,end-saved,performance.now()-end].map(v=>+v.toFixed(1))
   }
   await write([['playlists','00000000-0000-4000-8000-000000000001']])
   return result
  }"""))
  print('PASS duplicate key, ranking, hide, invalid imports, rollback, benchmark [write, read, encode + validate] ms')
  click('Privacy & storage');click('Delete all personal data in this browser');p.wait_for_timeout(500);click('My Library');see('Your music. Your rules.')
  print('PASS data deletion')
  assert not errors,errors
 except:
  print('ERRORS',errors,p.locator('#library').inner_text()[:400],p.locator('#localStatus').inner_text());raise
 b.close()
