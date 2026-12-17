from pathlib import Path
exec(Path('tests/browser.py').read_text().split('with sync_playwright()')[0])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
 c=b.new_context(service_workers='block')
 c.add_init_script("""if(!localStorage.seed){localStorage.pb_last_playlist=JSON.stringify({songs:['Old - Track'],timestamp:Date.now()});localStorage.seed='1'}""")
 p=attach(c);click('My Library');see('Listen Again');click('← Home')
 p.evaluate("""()=>{window.YT={PlayerState:{PLAYING:1,PAUSED:2,BUFFERING:3,ENDED:0},Player:function(id,{events}){
 window.events=events;window.state=3;window.sec=0
 this.getPlayerState=()=>state;this.getVideoData=()=>({video_id:'12345678901'});this.getCurrentTime=()=>sec;this.getDuration=()=>100;this.loadVideoById=()=>{};this.stopVideo=()=>{}
 setTimeout(events.onReady,1)
 }}
 window.startTest=()=>Player.init([{title:'Recording',artist:'Band',query:'Band Recording',videoId:'12345678901'}])
 startTest();window.records=async()=> (await import('/storage.js')).all('listeningHistory')
 }""")
 p.wait_for_timeout(1300);assert not p.evaluate('records()')
 p.evaluate("""()=>{state=1;events.onStateChange({data:1});window.tick=setInterval(()=>sec+=.5,500)}""")
 p.wait_for_timeout(3800)
 p.evaluate("state=2;events.onStateChange({data:2})")
 p.wait_for_timeout(150);r=p.evaluate('records()')[0];assert 1<=r['seconds']<=5 and not r['skip']
 p.evaluate("state=0;events.onStateChange({data:0})")
 p.wait_for_function("async()=> (await records())[0]?.completed===true")
 r=p.evaluate('records()')[0]
 assert r['seconds'] < r['length']
 print("PASS ended event preserved without replacing measured seconds")
 click('My Library');click('Privacy & storage');p.get_by_label('Private listening',exact=False).check()
 p.wait_for_function('!window.canLog()')
 p.evaluate("startTest();state=1;events.onStateChange({data:1})");p.wait_for_timeout(3000)
 assert p.evaluate('records()')==[r]
 print('PASS legacy migration, buffering excluded, playback, pause, private mode')
 p=attach(b.new_context(service_workers='block'));click('Discover');see('Jazz')
 p.route('**/.netlify/functions/itunes',lambda r:r.fulfill(status=503,body='Unavailable'))
 click('Jazz');see('No verified matches available. Try a different artist or refresh later.')
 print('PASS cold start, provider failure')
 p.unroute('**/.netlify/functions/itunes')
 click('← Home')
 p.evaluate("""()=>{window.firebaseDb={};window.firebaseDoc=()=>({});window.firebaseGetDoc=async()=>({exists:()=>true,data:()=>({songs:['First','Second'],platform:'spotify'})});window.firebaseUpdateDoc=async()=>{};window.firebaseIncrement=()=>1
 window.writes=0;window.firebaseAddDoc=window.firebaseSetDoc=()=>writes++;window.firebaseCollection=()=>({});window.firebaseServerTimestamp=()=>1;
 history.replaceState({},'','/?id=abcdef12');dispatchEvent(new Event('firebase-ready'));window.confirm=()=>false}""")
 p.wait_for_selector('.track-card[data-local]')
 assert p.locator('.track-card').count()==2
 p.evaluate("document.querySelector('#publishBtn').click();document.querySelector('#shareBtn').click()")
 assert p.evaluate('writes')==0
 p.evaluate("window.confirm=()=>true;document.querySelector('#publishBtn').click()");assert p.evaluate('writes')==1
 print('PASS public link hydration, consent cancellation and one explicit publish using Firestore doubles')
 print(p.evaluate("""async()=>{
 const {plan}=await import('/portable.js'),{write,all}=await import('/storage.js')
 const item={id:'one',title:'X',tracks:[]},d={lists:[{...item,id:'two'}],history:[],likes:[]}
 if(plan(d,[item],'Merge','Skip').length||plan(d,[item],'Merge','Overwrite')[0][1].id!=='one'||plan(d,[item],'Merge','Keep both')[0][1].title!=='X (2)')throw Error('conflict')
 await write([['playlists',item]])
 const put=IDBObjectStore.prototype.put
 IDBObjectStore.prototype.put=()=>{throw new DOMException('Full','QuotaExceededError')}
 let failed=false
 try{await write([['playlists',null],['playlists',item]])}catch(e){failed=e.name==='QuotaExceededError'}
 IDBObjectStore.prototype.put=put
 if(!failed||(await all('playlists')).length!==1)throw Error('quota rollback')
 return 'PASS conflict modes and simulated quota rollback'
 }"""))
 c=b.new_context();p=attach(c)
 p.evaluate("""async()=>{await caches.open('pb-shell-v1');await caches.open('other-app');await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}""")
 p.wait_for_function('async()=> (await caches.keys()).includes("pb-shell-v3-8")&&!(await caches.keys()).includes("pb-shell-v1")')
 assert p.evaluate("async()=> (await caches.keys()).includes('other-app')")
 c.set_offline(True);p.reload(wait_until='domcontentloaded');click('My Library');see('Your music. Your rules.')
 print('PASS service worker activation, scoped cache cleanup, offline shell')
 assert not errors,errors
 b.close()
