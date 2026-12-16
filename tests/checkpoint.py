# Reuse isolated static server and lookup fixtures
from pathlib import Path
import sys
exec(Path('tests/browser.py').read_text().split('with sync_playwright()')[0])
phase=sys.argv[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 sizes=[(390,844),(1440,900),(768,1024),(360,800),(1280,800)]
 for w,h in ([(844,390)] if phase=='verify' else sizes):
  for mode in (['dark'] if phase=='before' else ['dark','light']):
   c=b.new_context(viewport=dict(width=w,height=h),color_scheme=mode,service_workers='block')
   p=attach(c)
   def snap(name):
    p.wait_for_timeout(350)
    assert not errors and p.evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('#library').scrollWidth<=innerWidth")
    print(w,mode,name,p.evaluate('document.documentElement.scrollWidth'),errors,flush=True)
    if phase!='verify':p.screenshot(path=f'screenshots/{phase}/{w}-{mode}-{name}.jpg',quality=87)
   snap('home')
   if phase!='before':
    p.click('#appearance');snap('appearance')
    p.select_option('#theme','Dark' if mode=='light' else 'Light')
    assert p.evaluate("document.documentElement.classList.contains('paper')") == (mode=='dark')
    p.select_option('#theme','System')
    p.check('#opaque');p.keyboard.press('Escape')
    assert p.evaluate("document.activeElement.id==='appearance'")
    p.reload();assert p.evaluate("document.documentElement.classList.contains('opaque')")
    p.click('#appearance');p.uncheck('#opaque');p.keyboard.press('Escape')
    with p.expect_file_chooser() as chooser:p.click('#importList')
    chooser.value.set_files(dict(name='songs.txt',mimeType='text/plain',buffer=b'Sunset Lover'))
    p.wait_for_function("document.querySelector('#songInput').value==='Sunset Lover'")
    p.click('#clearBtn')
   p.evaluate('''()=>{window.shifts=0;window.blocks=0;
    new PerformanceObserver(r=>{for(const e of r.getEntries()) if(!e.hadRecentInput)shifts+=e.value}).observe({type:'layout-shift',buffered:true});
    new PerformanceObserver(r=>blocks+=r.getEntries().length).observe({type:'longtask',buffered:true})}''')
   p.click('[data-platform=spotify]');p.fill('#songInput','1. Sunset Lover\n2. Kerala\n3. Awake');p.click('#generateBtn')
   p.wait_for_selector('.track-card[data-local]');p.locator('#resultsSection').scroll_into_view_if_needed();snap('results')
   click('Save to Library');p.get_by_placeholder('Playlist name').fill('Coastal drive');p.get_by_label('Cover',exact=True).select_option('Lagoon');snap('create');click('Save');see('Coastal drive');p.wait_for_function("!document.querySelector('#localStatus').textContent");snap('detail')
   click('My Library');see('Coastal drive');snap('library')
   if phase=='before':
    for action,name in [('Folders','folders'),('My Library',None),('Import','import'),('Privacy & storage','privacy'),('Discover','discover'),('My Library',None),('Coastal drive',None),('+ Search','search')]:
     click(action)
     if name:snap(name)
    p.reload();p.click('#openCommunityBtn');snap('community');p.reload()
   p.evaluate("""()=>{window.YT={Player:class{constructor(id,o){
     const frame=document.createElement('iframe');frame.id=id;
     frame.srcdoc='<body style="display:grid;place-items:center;background:#192322;color:white;font:14px system-ui">YouTube embed · test fixture</body>';
     document.getElementById(id).replaceWith(frame);setTimeout(o.events.onReady,10)} loadVideoById(){} getDuration(){return 180} getCurrentTime(){return 20} seekTo(x){window.seek=x} }}; Player.init(['Sunset Lover','Kerala','Awake'].map((title,i)=>({title,artist:['Petit Biscuit','Bonobo','Tycho'][i],image:'/android-chrome-512x512.png',videoId:'abcdefghijk'})))}""")
   if phase!='before':
    snap('mini')
    p.locator('.pb-expand-hint').click()
   else:p.evaluate("document.querySelector('#pb-player-bar').click()")
   p.wait_for_timeout(1000);snap('player')
   if phase!='before':
    print("metrics",p.evaluate("""()=>[performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,performance.getEntriesByName('palette').map(x=>x.duration),performance.memory.usedJSHeapSize]"""),flush=True)
    if phase=='verify':
     print('frame interval, shift sum, long tasks',p.evaluate('''async()=>{
       let start=performance.now();
       for(let i=0;i<60;i++)await new Promise(requestAnimationFrame);
       return [(performance.now()-start)/60,shifts,blocks]
     }'''),flush=True)
     assert p.evaluate("""()=>{const a=document.querySelector('#pb-expanded').getBoundingClientRect(),b=document.querySelector('iframe#pb-yt-iframe').getBoundingClientRect();return (a.bottom<=b.top||a.right<=b.left)&&b.bottom<=innerHeight&&b.width>=200&&b.height>=200}""")
     p.click('#nowLike button')
     p.wait_for_selector('#nowLike [aria-pressed=true]')
     p.click('#pb-btn-shuffle-exp')
     assert p.get_attribute('#pb-btn-shuffle-exp','aria-pressed')=='true'
     p.click('#pb-btn-shuffle-exp')
    p.press('#pb-progress-exp','ArrowRight');assert p.evaluate('window.seek===25')
    p.click('#pb-btn-next-exp');p.wait_for_function("document.querySelector('#pb-exp-title').textContent==='Kerala'")
    p.keyboard.press('Escape');assert p.evaluate("document.querySelector('#pb-expanded').inert")
   c.close()
