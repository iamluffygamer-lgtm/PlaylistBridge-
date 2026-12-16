"""Exercise real v2 IndexedDB upgrade in an ephemeral, network-isolated browser."""
from pathlib import Path
exec(Path('tests/browser.py').read_text().split('with sync_playwright()')[0])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 p=b.new_page(service_workers="block")
 p.set_default_timeout(5000)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('dialog',lambda d:d.accept('Empty') if d.type=='prompt' else d.accept())
 p.route('**/*',route)
 p.goto(url+'/robots.txt')
 p.evaluate("""()=>new Promise((ok,no)=>{
 const r=indexedDB.open('PlaylistBridgeDB',2)
 r.onupgradeneeded=()=>{
 const s=r.result.createObjectStore('playlists',{keyPath:'id'})
 const h=r.result.createObjectStore('listeningHistory',{keyPath:'id'})
 const track={id:crypto.randomUUID(),title:'A',artist:'B',duration:60,time:1}
 for(const title of ['First','Second'])s.put({id:crypto.randomUUID(),title,description:'',folder:'Legacy',cover:'Auto',tracks:[track],created:1,time:1,rev:crypto.randomUUID()})
 h.put({id:crypto.randomUUID(),playlist:'First',track,time:1,seconds:5,position:5,length:60})
 }
 r.onsuccess=()=>{r.result.close();ok()}
 r.onerror=()=>no(r.error)
 })""")
 p.goto(url)
 def read(store):return p.evaluate("async n=>(await import('/storage.js')).all(n)",store)
 click('My Library');click('Folders');click('Legacy')
 f=read('folders')[0]
 assert len(f['playlistIds'])==2 and read('playlists')[0]['tracks'][0]['canonicalId']
 assert not read('listeningHistory')[0].get('playlistId')
 click('↓');see('Folders')
 assert read('folders')[0]['playlistIds']==f['playlistIds'][::-1]
 click('Legacy');p.get_by_placeholder('Folder name').fill('Renamed')
 p.get_by_label('Folder artwork').set_input_files('favicon-32x32.png')
 click('Save folder');click('Renamed')
 assert read('folders')[0]['cover'].startswith('data:image/jpeg;base64,')
 print('PASS custom folder artwork conversion')
 assert read('folders')[0]['id']==f['id']
 with p.expect_download() as download:click('Export folder')
 path=download.value.path()
 click('Duplicate folder');click('Renamed copy')
 assert len(read('playlists'))==4
 click('Delete folder · trash playlists');see('Folders')
 assert len(read('trash'))==2
 click('Renamed');click('Delete folder · keep playlists');see('Folders')
 assert not read('folders') and len(read('playlists'))==2
 click('+ Folder');p.get_by_placeholder('Folder name').fill('Empty');click('Save folder');see('Folders')
 assert read('folders')[0]['playlistIds']==[]
 click('My Library');p.locator('summary',has_text='Manage').click();click('Import');p.locator('#library input[type=file]').set_input_files(path)
 p.get_by_label('Same name').select_option('Overwrite');click('Import selected');p.get_by_label('Select First',exact=True).wait_for()
 assert next(x for x in read('folders') if x['name']=='Renamed')['playlistIds']==f['playlistIds'][::-1]
 p.get_by_label('Select First',exact=True).check();click('Move to folder')
 p.wait_for_function("async()=> (await (await import('/storage.js')).all('folders')).every(f=>f.playlistIds.length===1)")
 click('First')
 p.evaluate("""async()=>{const p=(await (await import('/storage.js')).all('playlists')).find(p=>p.title==='First')
 await recordListen({id:crypto.randomUUID(),playlistId:p.id,track:p.tracks[0],time:Date.now(),seconds:5,position:5,length:60})}""")
 click('Edit details');p.get_by_placeholder('Playlist name').fill('Changed');click('Save');see('Changed')
 click('History');click('Changed')
 print('PASS migration, empty folders, order, rename, duplicate, both deletions, folder transfer, move, stable history')
 click('Privacy & storage')
 c=p.get_by_label('Allow automatic updates',exact=False)
 assert not c.is_checked()
 c.check()
 p.wait_for_function("async()=> (await (await import('/storage.js')).get('settings','prefs')).contribute")
 p.reload();click('My Library');click('Privacy & storage');assert c.is_checked()
 c.uncheck()
 p.wait_for_function("async()=> (await (await import('/storage.js')).get('settings','prefs')).contribute===false")
 print(p.evaluate("""async()=>{
 const {parse,pack,plan}=await import('/portable.js'),{all}=await import('/storage.js')
 const p={title:'X',description:'',folder:'Old',created:1,time:1,cover:'Auto',tracks:[{title:'Test'}]}
 const d=await parse(new Blob([JSON.stringify({format:'pbplaylist',version:1,exported:1,playlists:[p]})]))
 if(d.folders[0].playlistIds[0]!==d.lists[0].id)throw Error('legacy')
 const text=pack(await all('playlists'),[],await all('listeningHistory'),{contribute:true},false,await all('folders'))
 if(text.includes('contribute'))throw Error('consent leak')
 const data=await parse(new Blob([text]))
 const ops=plan(data,[],'Replace','Skip')
 if(!ops.some(([n,v])=>n==='listeningHistory'&&v?.playlistId===data.lists.find(x=>x.title==='Changed').id))throw Error('history remap')
 const bad=JSON.parse(text);bad.folders[0].playlistIds.push(crypto.randomUUID())
 try{await parse(new Blob([JSON.stringify(bad)]))}catch{return 'PASS consent, withdrawal, legacy import, replace plan, dangling reference rejection'}
 throw Error('malformed accepted')
 }"""))
 assert not errors,errors
 q=b.new_page(service_workers="block")
 q.route("**/*",route)
 q.goto(url+"/robots.txt")
 q.evaluate("""()=>new Promise((ok,no)=>{
 const r=indexedDB.open("PlaylistBridgeDB",3)
 r.onupgradeneeded=()=>{
 const f=r.result.createObjectStore("folders",{keyPath:"id"})
 f.put({id:crypto.randomUUID(),name:"Version three",playlistIds:[],cover:"Auto",description:"",rev:crypto.randomUUID(),created:1,time:1})
 }
 r.onsuccess=()=>{r.result.close();ok()}
 r.onerror=()=>no(r.error)
 })""")
 q.goto(url);q.click("#openLibrary");q.get_by_role("button",name="Folders",exact=True).click()
 q.get_by_role("button",name="Version three").wait_for()
 assert q.evaluate("async()=> (await (await import('/storage.js')).all('shareKeys')).length===0")
 print("PASS v3 to v5 preserves existing folder and adds empty key store")
 b.close()
