"""Local provider double, mobile discovery and request accounting."""
from pathlib import Path
exec(Path('tests/browser.py').read_text().split('with sync_playwright()')[0])
calls=[]
def fixture(r):
 if '/.netlify/functions/itunes' not in r.request.url:return route(r)
 calls.append(r.request.post_data_json)
 if fail:return r.fulfill(status=503)
 r.fulfill(json={'results':[dict(trackName='Tune '+str(i),artistName='Credit '+str(i%10),primaryGenreName=['Jazz','Pop'][i%2],trackId=i+1) for i in range(90)]})
fail=False
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 c=b.new_context(service_workers='block',viewport={'width':390,'height':844})
 p=c.new_page()
 p.set_default_timeout(12000)
 p.route('**/*',fixture)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url)
 def open_mix(name,n):
  before=len(calls)
  click(name)
  p.wait_for_function("n=>document.querySelectorAll('#library article.song').length===n",arg=n)
  print(name,len(calls)-before,'requests',flush=True)
 def titles():return p.locator('#library article .title').all_text_contents()
 assert not calls
 click('Discover')
 open_mix('Discover Daily',20)
 original=titles()
 assert len(calls)==1
 assert p.locator('#library').evaluate('el=>el.scrollWidth<=el.clientWidth')
 p.reload()
 click('Discover')
 open_mix('Discover Daily',20)
 assert titles()==original and len(calls)==1
 open_mix('Refresh selection',20)
 assert not set(original)&set(titles())
 open_mix('Discover Weekly',35)
 open_mix('Refresh selection',35)
 open_mix('Song of the Day',1)
 first=titles()
 open_mix('Replace song',1)
 assert first!=titles()
 open_mix('Quick discovery',1)
 box=p.locator('section[tabindex="0"]')
 first=titles()
 box.focus()
 p.keyboard.press('ArrowRight')
 p.wait_for_function("s=>document.querySelector('#library article .title').textContent!==s",arg=first[0])
 click('Not interested')
 click('Discovery history')
 p.locator('input[aria-label="Search discoveries"]').fill('Rejected')
 p.locator('#library summary').filter(has_text='Rejected').first.wait_for()
 fail=True
 open_mix('Discover Daily',20)
 open_mix('Refresh selection',20)
 p.get_by_text('Search unavailable',exact=False).first.wait_for()
 c.set_offline(True)
 open_mix('Discover Weekly',35)
 assert not errors,errors
 print('PASS mobile, calendar cache, feedback, failure, offline',calls)
 c.set_offline(False)
 fail=False
 click('Discovery settings')
 p.get_by_label("Daily songs",exact=True).select_option('10')
 p.get_by_label("Continue radio",exact=True).check()
 click('Apply settings')
 p.wait_for_function("""async()=> (await (await import('/storage.js')).get('settings','prefs')).daySize===10""")
 p.reload()
 click('Discover')
 click('Discovery settings')
 assert p.get_by_label("Daily songs",exact=True).input_value()=='10'
 assert p.get_by_label("Continue radio",exact=True).is_checked()
 click('Discover')
 open_mix('Song of the Day',1)
 p.evaluate("""()=>{window.YT={PlayerState:{PLAYING:1,PAUSED:2,BUFFERING:3,ENDED:0},Player:function(id,{events}){
 this.getPlayerState=()=>3;this.getVideoData=()=>({video_id:'12345678901'});this.getCurrentTime=()=>0;this.getDuration=()=>100;this.loadVideoById=()=>{};this.stopVideo=()=>{}
 setTimeout(events.onReady,1)
 }}}""")
 p.route('**/.netlify/functions/ytsearch',lambda r:r.fulfill(json={'videoId':'12345678901'}))
 before=len(calls)
 click('Start radio')
 p.wait_for_function('document.querySelectorAll(".pb-queue-item").length===11')
 assert len(set(p.locator('.pb-queue-title').all_text_contents()))==11
 print('radio append requests',len(calls)-before)
 p.evaluate('Player.close()')
 p2=attach(c)
 p2.get_by_role('button',name='My Library',exact=True).first.click()
 p2.get_by_role('button',name='Privacy & storage',exact=True).first.click()
 p2.get_by_label('Private listening',exact=False).check()
 p.wait_for_function('!window.canLog()')
 snapshot="async()=> (await (await import('/storage.js')).get('settings','discovery-v1')).rev"
 rev=p.evaluate(snapshot)
 open_mix('Discover Daily',20)
 open_mix('Refresh selection',10)
 assert p.evaluate(snapshot)==rev
 assert not errors,errors
 print('PASS preference persistence, queue append, cross-tab privacy, no private archive writes')
