"""Loopback only. Browser contexts share no cookies or IndexedDB."""
from pathlib import Path
exec(Path('tests/sharing.py').read_text().split('try:\n    assert server.stdout')[0])
try:
 assert server.stdout.readline().strip()=='ready'
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=shutil.which('chromium'))
  p=owner=visit(b,'/sessions.html')
  see("Create room")
  sent=[]
  p.on('request',lambda r:sent.append((r.url,r.post_data)) if '/api/' in r.url else None)
  p.evaluate("""async()=>{
  const {write}=await import('/storage.js')
  await write([['playlists',{id:'local',title:'SECRET playlist',tracks:[{title:'Private song',artist:'Private artist'}]}]])
  sessionStorage.setItem('pbSessionSeed',JSON.stringify([{title:'Seed',artist:'Example',private:'SECRET',profile:'SECRET'}]))
  }""")
  p.reload()
  p.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text}})")
  click('Create room')
  p.get_by_label('Room name or battle theme').fill('Listening test')
  p.get_by_label('Queue permission').select_option('Approval')
  click('Start room')
  click('Copy invitation')
  invite=p.evaluate('copied')
  assert '#room1.' in invite
  def interrupt(route):
   result=route.fetch()
   assert result.status==200
   route.abort()
  p.route('**/api/sessions/*/rotate',interrupt,times=1)
  click('Rotate invitation')
  p.get_by_text('Connection interrupted',exact=False).first.wait_for()
  click('Copy invitation')
  rotated=p.evaluate('copied')
  assert rotated!=invite
  invite=rotated
  print('PASS committed rotation recovered after lost response')
  assert all('SECRET' not in str(body) and 'Private' not in str(body) and '?' not in path for path,body in sent)
  assert p.locator('#library').evaluate('n=>n.scrollWidth<=n.clientWidth')
  p=guest=visit(b,invite[len(url):])
  see('Listening test')
  assert '#' not in p.url and not p.get_by_text('Host controls').count()
  p.get_by_label('Optional nickname').fill('Guest')
  click('Join room')
  p.get_by_label('Song title').fill('Together')
  p.get_by_label('Artist credit').fill('Artist')
  click('Select typed song');click('Suggest songs')
  p.get_by_text('Suggestion · Together',exact=False).first.wait_for()
  assert not p.get_by_text('Host controls').count()
  p=owner
  click('Refresh room');click('Approve')
  p.get_by_text('2 · Together',exact=False).first.wait_for()
  click('Play next')
  p.context.add_init_script('''window.YT={Player:function(id,{events}){
    const f=document.createElement('iframe');f.id=id;document.getElementById(id).replaceWith(f)
    this.loadVideoById=(value,pos)=>window.sessionPlayed=[value,pos]
    this.getPlayerState=()=>2;this.stopVideo=()=>{};this.pauseVideo=()=>window.localPause=true
    setTimeout(events.onReady,10)
  }}''')
  p.context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url+'/') else r.abort())
  p.context.route('**/.netlify/functions/ytsearch',lambda r:r.fulfill(json={'videoId':'12345678901'}))
  with p.expect_popup() as opened:click('Join listening')
  tab=opened.value
  tab.wait_for_function("window.sessionPlayed?.[0]==='12345678901'",timeout=7000)
  assert tab.evaluate("()=>{let r=document.querySelector('iframe#pb-yt-iframe').getBoundingClientRect();return r.width>=200&&r.height>=200&&r.bottom<=innerHeight}")
  click('Follow host')
  click('Pause locally')
  see('Locally paused. Follow is off.')
  tab.wait_for_function('window.localPause===true',timeout=5000)
  tab.close()
  print('PASS explicit visible session player and pause double')
  click('Leave following')
  see('Following off. Local playback is independent.')
  p=guest
  p.reload()
  p.get_by_role('button',name='Reconnect as participant',exact=False).click()
  click('Vote');click('Undo vote')
  click('Vote')
  assert not p.evaluate("async()=> (await (await import('/storage.js')).all('playlists')).length")
  p.context.set_offline(True)
  p.get_by_text('Stale',exact=False).first.wait_for()
  p.context.set_offline(False)
  p.get_by_text('Connected',exact=False).first.wait_for()
  p=owner
  click('Refresh room')
  p.get_by_text('1 votes',exact=False).first.wait_for()
  p.locator('summary').filter(has_text='Host controls').click()
  click('End room')
  see('Session recap')
  p=guest
  click('Refresh room')
  see('Session recap')
  click('Save playlist');see('Independent playlist saved locally.')
  with p.expect_download() as d:click('Export playlist')
  assert len(json.loads(d.value.path().read_text())['playlists'][0]['tracks'])==2
  assert p.evaluate("async()=> (await (await import('/storage.js')).all('playlists')).length")==1
  assert owner.evaluate("async()=> (await (await import('/storage.js')).all('playlists'))[0].title")=='SECRET playlist'
  assert not errors,errors
  print('PASS Sessions two mobile devices, seed privacy, approval, reconnect, votes, offline recovery, local libraries and export')
  b.close()
finally:
 server.terminate()
 server.wait(timeout=10)
