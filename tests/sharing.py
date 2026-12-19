"""Two independent devices against real handlers on a disposable emulator."""
from playwright.sync_api import sync_playwright
import json, subprocess, os, shutil
url=os.environ['PB_ORIGIN']
assert url.startswith('http://127.0.0.1:')
server=subprocess.Popen(['node','tests/local-api.mjs'],stdout=subprocess.PIPE,text=True)
errors=[]
def visit(browser,path='/'):
    p=browser.new_page(viewport={'width':375,'height':812},service_workers='block')
    p.set_default_timeout(9000)
    p.on('dialog',lambda d:d.accept())
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url+'/') else r.abort())
    p.goto(url+path)
    return p
def click(s):
    p.get_by_role('button',name=s,exact=True).first.click()
def see(s):
    p.get_by_text(s,exact=True).first.wait_for()
def keys():
    return p.evaluate("async()=> (await import('/storage.js')).all('shareKeys')")
try:
    assert server.stdout.readline().strip()=='ready'
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=shutil.which('chromium'))
        p=owner=visit(b)
        click('My Library')
        p.evaluate("""async()=>{
        const {write,uid}=await import('/storage.js'),{folderRecord}=await import('/folders.js'),{track}=await import('/music.js')
        const f=folderRecord("Shared crate")
        const list=(title,folderId)=>({id:uid(),title,description:'private notes',folderId,cover:'Ember',created:1,time:1,rev:uid(),tracks:[track({title:'Synthetic',artist:'Band'})]})
        const one=list('Morning',f.id),two=list('Evening',f.id)
        f.playlistIds=[two.id,one.id]
        await write([['folders',f],['playlists',one],['playlists',two],['playlists',list('Unrelated',null)]])
        }""")
        p.reload();click('My Library');click('Folders');click('Shared crate');click('Share folder')
        see('Cloud sharing ready')
        assert not keys() and p.get_by_role('button',name='Publish snapshot').is_disabled()
        p.get_by_label('Visibility').select_option('unlisted')
        with p.expect_request('**/api/share/folder') as sent:click('Publish snapshot')
        assert 'private notes' not in sent.value.post_data and 'Unrelated' not in sent.value.post_data
        see('Open shared page')
        rec=keys()[0]
        path='/f/'+rec['id']
        click('QR code & social card');see('Download QR')
        assert p.locator('canvas').count()>=2
        with p.expect_download() as dl:click('Export management backup')
        backup=dl.value.path()
        assert rec['token'] in backup.read_text()
        p=recipient=visit(b,path)
        see('Evening')
        assert not p.evaluate('document.documentElement.scrollWidth>innerWidth')
        assert rec['token'] not in p.content() and 'Unrelated' not in p.content()
        click('Open playlist');see('Band - Synthetic')
        with p.expect_download() as dl:click('Export collection')
        assert rec['token'] not in dl.value.path().read_text()
        click('Import entire collection');click('Save locally');see('Saved to My Library on this device.')
        assert not keys()
        p.add_init_script("""window.YT={Player:function(id,{events}){
           const iframe=document.createElement('iframe');iframe.id=id;document.getElementById(id).replaceWith(iframe)
           this.loadVideoById=value=>window.played=value;this.getPlayerState=()=>2;this.stopVideo=()=>{}
           setTimeout(events.onReady,10)
        }}""")
        p.route("**/.netlify/functions/ytsearch",lambda r:r.fulfill(json={"videoId":"12345678901"}))
        click("Shuffle")
        p.wait_for_function("window.played==='12345678901'")
        assert p.evaluate("()=>{const b=document.querySelector('iframe#pb-yt-iframe').getBoundingClientRect();return b.width>=200&&b.height>=200&&b.x>=0&&b.bottom<=innerHeight}")
        print("PASS shared playback handoff and visible mobile iframe with a player double")
        p.goto(url);click('My Library');click('Morning');click('My Library');click('My Shares')
        p.locator('input[type=file]').set_input_files(backup);see('Open shared page')
        click('Rotate key');p.wait_for_function("async t=>(await (await import('/storage.js')).all('shareKeys'))[0].token!==t",arg=rec['token'])
        p=owner;click('My Library');click('My Shares');see('Management key invalid or rotated.')
        p=recipient
        click('Edit public details');see('Cloud sharing ready')
        p.get_by_label('Public title').fill('Updated crate')
        p.get_by_label('Visibility').select_option('public')
        p.get_by_text("Public tags and creator label",exact=True).click()
        p.get_by_label("Creator label (optional)").fill("Test publisher")
        p.get_by_label("Jazz",exact=True).check()
        click('Update shared collection');see('Updated crate')
        assert keys()[0]['id']==rec['id']
        page=visit(b,path);page.get_by_role('heading',name='Updated crate').wait_for()
        page.get_by_text("Self-selected label · Test publisher",exact=False).wait_for()
        page.route("**/.netlify/functions/itunes",lambda r:r.fulfill(json={"results":[{"trackName":"New recording","artistName":"Band","trackId":123}]}))
        page.get_by_role("button",name="Open playlist",exact=True).first.click()
        page.get_by_text("Playlist radio",exact=True).click()
        page.get_by_role("button",name="Generate or refine").click()
        page.get_by_text("Band - New recording",exact=True).wait_for()
        with page.expect_download():page.get_by_role("button",name="Export mix").click()
        page.get_by_role("button",name="Save mix").click()
        page.get_by_role("button",name="Save locally").click()
        page.get_by_text("Saved to My Library on this device.").wait_for()
        page.goto(url+'/community.html');page.get_by_role('heading',name='Updated crate').wait_for()
        assert not page.evaluate('document.documentElement.scrollWidth>innerWidth')
        page.get_by_role("button",name="Bookmark",exact=True).first.click()
        page.locator('button[aria-pressed=true]').first.wait_for()
        page.reload()
        page.get_by_label("Explore",exact=True).select_option("Bookmark")
        page.get_by_role("heading",name="Updated crate").wait_for()
        page.evaluate("""async()=>{
          const {write}=await import('/storage.js')
          await write([['settings',{id:'prefs',initialized:true,genres:['Jazz']}]])
        }""")
        page.get_by_label("Explore",exact=True).select_option("For you")
        page.get_by_text("Matches Jazz",exact=True).wait_for()
        page.evaluate("""async()=>{
          const {write}=await import('/storage.js')
          await write([['settings',{id:'prefs',initialized:true,genres:['Jazz'],off:true}]])
        }""")
        page.get_by_label("Explore",exact=True).select_option("Recent")
        page.get_by_text("Matches Jazz",exact=True).wait_for(state="hidden")
        page.get_by_label("Explore",exact=True).select_option("For you")
        page.get_by_text("No matches.",exact=False).wait_for()
        page.get_by_label("Explore",exact=True).select_option("Recent")
        page.get_by_role("heading",name="Updated crate").wait_for()
        page.get_by_label("Title, creator or tag",exact=True).fill("missing fixture")
        page.get_by_text("No matches.",exact=False).wait_for()
        click('Revoke sharing');see('Revoked share')
        response=page.goto(url+path);assert response.status==410 and 'Evening' not in page.content()
        click('Delete shared content');see('No shares on this device. Open a playlist or folder to share it.')
        p=visit(b)
        p.route("**/.netlify/functions/itunes",lambda r:r.fulfill(json={"results":[{"trackName":"Provider title","artistName":"Provider artist","trackId":99}]}))
        p.click("[data-platform=spotify]");p.fill("#songInput","1. Original label\n2. Second label");p.click("#generateBtn")
        p.wait_for_selector(".track-card[data-local]")
        click("Save to Library");p.get_by_placeholder("Playlist name").fill("Personal mix")
        p.get_by_placeholder("Folder",exact=True).fill("New home");click("Save")
        click("Share playlist");see("Cloud sharing ready")
        p.get_by_label("Visibility").select_option("public")
        interrupted=[]
        def interrupt(r):
            assert "Original label" in r.request.post_data and "Provider title" not in r.request.post_data
            result=r.fetch()
            assert result.status==201
            interrupted.append(result.json()['data']['id'])
            r.abort()
        p.route("**/api/share/playlist",interrupt)
        click("Publish snapshot")
        see("Publication not confirmed. Open My Shares to retry the same request.")
        p.unroute("**/api/share/playlist")
        click("My Shares");click("Retry publication");see("Open shared page")
        assert len(interrupted)==2 and len(set(interrupted))==1 and keys()[0]['id']==interrupted[0]
        click("My Library");click("Personal mix");click("Edit details")
        p.get_by_placeholder("Playlist name").fill("Renamed mix");click("Save");see("Renamed mix")
        click("My Library");click("My Shares");see("Your local collection has changed since it was published.")
        click("Update from local");see("Cloud sharing ready");click("Update shared collection")
        see("Open shared page");assert keys()[0]['revision']==2
        click("My Library");p.get_by_label("Select Renamed mix",exact=True).check();click("Share selected");see("Cloud sharing ready")
        print("PASS UI create, input-only labels, interrupted response recovery, local changes and update")
        assert not errors,errors
        print('PASS two-device sharing, privacy, QR/card, mobile, import, capability restore and rotation, same URL update, public discovery, revoke and delete')
        b.close()
finally:
    server.terminate()
    server.wait(timeout=10)
