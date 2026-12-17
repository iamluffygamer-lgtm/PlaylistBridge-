"""Synthetic IndexedDB + module worker, including an offline shell reload."""
from pathlib import Path
exec(Path('tests/browser.py').read_text().split('with sync_playwright()')[0])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 c=b.new_context()
 p=attach(c)
 click('My Library')
 p.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}")
 c.set_offline(True)
 p.reload(wait_until="domcontentloaded")
 click("My Library");click("Music Identity")
 p.get_by_text("No recorded plays in this period.",exact=False).wait_for()
 click("My Library")
 for n in [1000,10000,50000]:
  print(n,p.evaluate("""async n=>{
   const {write}=await import('/storage.js')
   const {profileFor,invalidateIdentity}=await import('/music-identity.js')
   const now=Date.now()
   await write([['listeningHistory',null]])
   for(let i=0;i<n;i+=1000){
     await write(Array.from({length:1000},(_,j)=>['listeningHistory',{id:String(i+j),time:now-(i+j)*600000,seconds:60,track:{title:'Song '+((i+j)%3000),artist:'Artist '+((i+j)%500),genre:'Pop',language:'en'}}]))
   }
   const signal=new AbortController().signal
   const times=[]
   for(let k=0;k<3;k++){
     invalidateIdentity()
     const start=performance.now()
     const data=await profileFor('yearly',undefined,signal)
     times.push(performance.now()-start)
     if(data.total!==n)throw Error('partial analysis')
     if(await profileFor('yearly',undefined,signal)!==data)throw Error('cache miss')
   }
   return times
  }""",n),flush=True)
 assert not errors,errors
 print('PASS offline module worker, cache hits and synthetic history sizes')
