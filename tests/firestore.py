"""Start a disposable local Firestore emulator. No production URL or SDK configuration."""
import json, os, subprocess, time, socket
from pathlib import Path
from urllib.request import Request, build_opener, ProxyHandler
from urllib.error import HTTPError

jar = sorted((Path.home()/'.cache/firebase/emulators').glob('cloud-firestore-emulator-*.jar'))[-1]
with socket.socket() as sock:
    sock.bind(('127.0.0.1',0))
    port=sock.getsockname()[1]
project='demo-playlistbridge'
base=f'http://127.0.0.1:{port}/v1/projects/{project}/databases/(default)/documents/'
http=build_opener(ProxyHandler({}))
def request(path, code, fields=None, seed=False, method=None):
    req=Request(base+path,method=method or ('GET' if fields is None else 'PATCH'))
    if seed:
        req.add_header('Authorization','Bearer owner')
    if fields is not None:
        req.add_header('Content-Type','application/json')
        req.data=json.dumps({'fields':{k:{'stringValue':v} for k,v in fields.items()}}).encode()
    try:
        with http.open(req,timeout=5) as res:
            status=res.status
    except HTTPError as error:
        status=error.code
    assert status==code,(path,status,code)

proc=subprocess.Popen([os.environ.get('JAVA','java'),'-jar',str(jar),'--host','127.0.0.1','--port',str(port),'--project_id',project,'--rules','firestore.proposed.rules'],stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
try:
    for i in range(100):
        if proc.poll() is not None: raise RuntimeError('Emulator startup failed. Check Java version and rules.')
        try:
            request('playlists/legacy',200,{'title':'Old link'},True)
            break
        except OSError:
            time.sleep(.2)
    request('playlists/legacy',200)
    request('playlists/invalid',403,{'title':'Bad'})
    for visibility,state,code in [('public','active',200),('unlisted','active',403),('public','revoked',403)]:
        path='sharedCollections/'+visibility+state
        request(path,200,dict(visibility=visibility,state=state),True)
        request(path,code)
    for col in ['sharedCollections','shareManagers','canonicalSongs','songs','artists','songAliases','contributionReceipts','contributionFingerprints','aggregationJobs','songCategoryStats','moodRankings','intelligenceMetrics','dataQualityIssues','contributions','moodScores','songEdges','rateBuckets','shareAudit','shareOperations','shareReports','cloudBudget','sharedCollections/publicactive/parts']:
        request(col+'/test',403,{'title':'x'})
        if col!='sharedCollections':request(col+'/test',403)
    print('PASS Firestore emulator legacy reads, malformed create, visibility, revocation and private collections')
    for collection in ["songNeighbors","artistNeighbors","graphSnapshots","graphAggregationJobs","contributions"]:
        request(collection+"/private",403)
        request(collection+"/private",403,{"fake":"edge"})
    request("shareManagers/test",200,{"digest":"synthetic"},True)
    request("shareManagers/test",403)
    request("shareManagers/test",403,method="DELETE")
    request("sharedCollections/publicactive",403,method="DELETE")
    request("sharedCollections/publicactive",403,{"opens":"1"})
    request("sharedCollections",403)
    print("PASS manager read, direct deletion, counter mutation and unrestricted listing denied")
    if os.environ.get("PB_TEST_COMMUNITY") or os.environ.get("PB_TEST_LOAD") or os.environ.get("PB_TEST_SESSIONS") or os.environ.get('PB_TEST_API') or os.environ.get('PB_TEST_INTEL'):
        import secrets
        env=dict(os.environ,PB_ENV='local',PB_ORIGIN='http://127.0.0.1:8888',PB_PROJECT=project,PB_ADMIN_JSON='',PB_CLOUD='true',PB_PUBLISH='true',PB_RATE_SECRET=secrets.token_hex(32),FIRESTORE_EMULATOR_HOST=f'127.0.0.1:{port}')
        if os.environ.get("PB_TEST_COMMUNITY"):
            subprocess.run(["node","tests/community-emulator.mjs"],env=env,check=True,timeout=90)
        if os.environ.get("PB_TEST_LOAD"):
            subprocess.run(["node","tests/infra-load.mjs"],env=dict(env,PB_LOAD="disposable",PB_SESSIONS="true",PB_WIRE="2"),check=True,timeout=900)
            os.sys.exit(0)
        if os.environ.get("PB_TEST_SESSIONS"):
            request("temporarySessions/test",403)
            request("temporarySessions/test",403,{"room":"bad"})
            local=dict(env,PB_SESSIONS="true")
            subprocess.run(["node","tests/sessions.mjs"],env=local,check=True,timeout=120)
            subprocess.run([os.sys.executable,"tests/sessions.py"],env=local,check=True,timeout=100)
            subprocess.run(["node","tests/infra-emulator.mjs"],env=local,check=True,timeout=90)
        if os.environ.get("PB_TEST_API"):
            subprocess.run(['node','tests/cloud.mjs'],env=env,check=True,timeout=90)
        if os.environ.get("PB_TEST_INTEL"):
            env.update({"PB_INTEL_"+feature:"true" for feature in ["PROCESS","INGEST","WORKER","RANK","RECOMMEND","DIAGNOSTICS"]})
            subprocess.run(["node","tests/intelligence.mjs"],env=env,check=True,timeout=150)
            if os.environ.get("PB_TEST_INTEL_UI"):
                env.update({"PB_GRAPH_"+k:"true" for k in ["PROCESS","SONGS","RECOMMEND","ARTISTS","EXPLORER","JOURNEY","GEMS"]})
                subprocess.run([os.sys.executable,"tests/intelligence-ui.py"],env=env,check=True,timeout=90)
        if os.environ.get('PB_TEST_UI'):
            subprocess.run([os.sys.executable,'tests/sharing.py'],env=env,check=True,timeout=120)
finally:
    proc.terminate()
    proc.wait(timeout=15)
