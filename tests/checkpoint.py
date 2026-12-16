# Reuse isolated static server and lookup fixtures
from pathlib import Path
import sys
exec(Path('tests/browser.py').read_text().split('with sync_playwright()')[0])
phase=sys.argv[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 for w,h in [(390,844),(1440,900),(768,1024),(360,800),(1280,800)]:
  for mode in (['dark'] if phase=='before' else ['dark','light']):
   c=b.new_context(viewport=dict(width=w,height=h),color_scheme=mode,service_workers='block')
   p=attach(c)
   def snap(name):
    p.wait_for_timeout(350)
    print(w,mode,name,p.evaluate('document.documentElement.scrollWidth'),errors,flush=True)
    p.screenshot(path=f'screenshots/{phase}/{w}-{mode}-{name}.jpg',quality=87)
   snap('home')
   p.click('[data-platform=spotify]');p.fill('#songInput','1. Sunset Lover\n2. Kerala\n3. Awake');p.click('#generateBtn')
   p.wait_for_selector('.track-card[data-local]');p.locator('#resultsSection').scroll_into_view_if_needed();snap('results')
   click('Save to Library');p.get_by_placeholder('Playlist name').fill('Coastal drive');p.get_by_label('Cover',exact=True).select_option('Lagoon');snap('create');click('Save');see('Coastal drive');snap('detail')
   click('My Library');see('Coastal drive');snap('library')
   if phase=='before':
    for action,name in [('Folders','folders'),('My Library',None),('Import','import'),('Privacy & storage','privacy'),('Discover','discover'),('My Library',None),('Coastal drive',None),('+ Search','search')]:
     click(action)
     if name:snap(name)
    p.reload();p.click('#openCommunityBtn');snap('community');p.reload()
   p.evaluate("""()=>{window.YT={Player:class{constructor(id,o){setTimeout(o.events.onReady,10)} loadVideoById(){} }}; Player.init(['Sunset Lover','Kerala','Awake'].map((title,i)=>({title,artist:['Petit Biscuit','Bonobo','Tycho'][i],image:'/android-chrome-512x512.png',videoId:'abcdefghijk'})))}""")
   p.evaluate("document.querySelector('#pb-player-bar').click()");p.wait_for_timeout(450);snap('player')
   c.close()
