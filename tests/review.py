"""Isolated visual review. A synthetic sleeve and labeled video fixture replace external media."""
from pathlib import Path
exec(Path('tests/browser.py').read_text().split('with sync_playwright()')[0])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 for w,h in [(1440,900),(390,844),(360,800),(768,1024),(1280,800)]:
  for mode in ('dark','light'):
   p=attach(b.new_context(viewport=dict(width=w,height=h),color_scheme=mode,service_workers='block'))
   def capture(name):
    p.wait_for_timeout(500)
    print(w,mode,name,errors,p.evaluate("document.documentElement.scrollWidth"),flush=True)
    p.screenshot(path=f'screenshots/review/{w}-{mode}-{name}.jpg',quality=92)
    assert not errors and p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    if name!='home':
     assert p.evaluate("""()=>{
       const video=document.querySelector('iframe#pb-yt-iframe').getBoundingClientRect();
       return video.width>=200 && video.height>=200 && video.bottom<=innerHeight && video.left>=0 && video.right<=innerWidth
     }""")
   assert not p.evaluate('document.activeElement.id') and not p.locator('#deck').is_visible()
   capture('home')
   p.evaluate("""()=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=640;
    const c=canvas.getContext('2d'), gradient=c.createLinearGradient(0,0,0,640);
    ['#23304f','#ac7499','#ff995c','#241f43'].forEach((color,i)=>gradient.addColorStop(i/3,color));
    c.fillStyle=gradient;c.fillRect(0,0,640,640);
    c.fillStyle='#ffdfad';c.beginPath();c.arc(383,273,105,0,7);c.fill();
    for(let i=0;i<7;i++){
     c.fillStyle=['#bd6371','#8b536c','#573f62','#3c3456','#282c46','#191c31','#11142a'][i];
     c.beginPath();c.moveTo(0,640);
     for(let x=0;x<=640;x++)c.lineTo(x,306+47*i+50*Math.sin(x/141+i*1.6)+11*Math.cos(x/38+i)+3*Math.sin(x/9));
     c.lineTo(640,640);c.fill()
    }
    for(let i=0;i<90000;i++){c.fillStyle=i%2?'#fff1':'#0001';c.fillRect(Math.random()*640,Math.random()*640,1,1)}
    const image=canvas.toDataURL();
    window.YT={PlayerState:{PLAYING:1,PAUSED:2,BUFFERING:3,ENDED:0},Player:class{
     constructor(id,{events}){
      this.events=events;this.frame=document.createElement('iframe');this.frame.id=id;
      this.frame.srcdoc='<body style="color:white;margin:0;display:grid;place-items:end start;font:13px system-ui;background:center/cover url('+image+')"><span style="padding:12px">YouTube · playback fixture</span></body>';
      document.getElementById(id).replaceWith(this.frame);
      setTimeout(events.onReady,25)
     }
     loadVideoById(){this.playVideo()}
     playVideo(){this.events.onStateChange({data:this.state=1})}
     pauseVideo(){this.events.onStateChange({data:this.state=2})}
     getPlayerState(){return this.state}
     getCurrentTime(){return 72}
     getDuration(){return 237}
     seekTo(t){window.seek=t}
     destroy(){this.frame.remove()}
    }};
    Player.init(['Sunset Lover','Kerala','Awake'].map((title,i)=>({title,artist:['Petit Biscuit','Bonobo','Tycho'][i],image:i?'':image,videoId:'abcdefghijk'})));
   }""")
   p.wait_for_timeout(1300)
   capture('active')
   p.click('.pb-expand-hint')
   capture('playing')
   if w<=680:
    p.click('#showQueue')
    assert p.locator('#pb-queue').is_visible()
    p.click('#showQueue')
   p.press('#pb-progress-exp','ArrowRight')
   assert p.evaluate('window.seek===77')
   p.click('#pb-btn-next-exp')
   assert p.inner_text('#pb-exp-title')=='Kerala' and p.inner_text('#pb-exp-artist')=='Bonobo'
   assert not p.locator('#pb-exp-art').is_visible()
   p.keyboard.press('Escape')
   p.click('#pb-btn-play')
   assert p.evaluate("document.body.dataset.playback==='paused'")
   p.click('#pb-btn-close')
   assert not p.locator('#deck').is_visible()
   p.route('**/.netlify/functions/ytsearch',lambda r:r.fulfill(status=503,json={}))
   p.evaluate("Player.init([{title:'Missing video',query:'Missing video'}])")
   p.wait_for_selector('#localStatus a')
   assert not p.locator('#deck').is_visible()
   p.route('**/.netlify/functions/itunes',lambda r:r.fulfill(json={'results':[]}))
   metadata=p.evaluate("fetchMetadataAndRender('Awake – Tycho')")
   assert metadata['title']=='Awake' and metadata['artist']=='Tycho'
   assert not errors
   p.context.close()
