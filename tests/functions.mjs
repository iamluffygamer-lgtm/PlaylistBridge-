import assert from 'node:assert/strict'
import {guard} from '../netlify/lib/guard.mjs'
import {handler as metadata} from '../netlify/functions/itunes.js'
import {handler as links} from '../netlify/functions/odesli.js'
import share from '../netlify/functions/share.js'
const event={httpMethod:'POST',body:'{}',headers:{}}
assert.equal(guard({...event,httpMethod:'GET'}).statusCode,405)
assert.equal(guard({...event,body:'x'.repeat(18000)}).statusCode,413)
assert.equal((await metadata(event)).statusCode,400)
assert.equal((await links(event)).statusCode,400)
process.env.PB_ENV='local';process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
const orig=globalThis.fetch
try {
 globalThis.fetch=async url=>{
  if(String(url).includes('127.0.0.1:8080'))return Response.json({fields:{title:{stringValue:'<sample>'}}})
  const u=new URL(url)
  assert.equal(u.hostname,'itunes.apple.com')
  assert.equal(u.searchParams.get('limit'),'100')
  assert.equal(u.searchParams.get('term'),'Artist & band')
  return Response.json({results:[]})
 }
 const response=await metadata({...event,body:JSON.stringify({song:'Artist & band',limit:100})})
 assert.equal(response.statusCode,200)
 const html=await share.handler({path:'/p/abcdef12'})
 assert.ok(html.body.includes('/?id=abcdef12')&&html.body.includes('&lt;sample&gt;'))
}finally{globalThis.fetch=orig}
for(let i=0;i<91;i++)guard(event)
assert.equal(guard(event).statusCode,429)
console.log('PASS method, body size, metadata query, link input, OG escaping, legacy redirect and rate guard')
const {handler:youtube}=await import("../netlify/functions/ytsearch.js")
const video={httpMethod:"POST",headers:{"x-nf-client-connection-ip":"video-test"},body:JSON.stringify({query:"Synthetic"})}
try {
 const requests=[]
 globalThis.fetch=async url=>{
   requests.push(new URL(url))
   return Response.json([{videoId:"12345678901",title:"Synthetic",lengthSeconds:60}])
 }
 assert.equal((await youtube({...video,body:'{}'})).statusCode,400)
 assert.equal(JSON.parse((await youtube(video)).body).source,"invidious")
 assert.equal(requests.length,1)
 assert.equal(requests[0].hostname,"inv.nadeko.net")
 assert.equal(requests[0].searchParams.get("q"),"Synthetic official audio")
 requests.length=0
 globalThis.fetch=async url=>{
   requests.push(new URL(url))
   if(requests.length===1)throw Error("Offline")
   if(requests.length===2)return Response.json([{videoId:"invalid"}])
   if(requests.length===3)return new Response("",{status:503})
   return new Response('var ytInitialData = {"videoId": "abc12345_-X"}')
 }
 assert.deepEqual(JSON.parse((await youtube(video)).body),{videoId:"abc12345_-X",source:"scrape"})
 assert.equal(requests.length,4)
 assert.equal(requests[3].hostname,"www.youtube.com")
 assert.equal(requests[3].searchParams.get("search_query"),"Synthetic official audio")
 globalThis.fetch=async()=>new Response('var ytInitialData = {}')
 assert.equal((await youtube(video)).statusCode,404)
 globalThis.fetch=async()=>new Response("",{status:503})
 assert.equal((await youtube(video)).statusCode,503)
}finally{globalThis.fetch=orig}
console.log("PASS keyless Invidious lookup, YouTube HTML fallback, empty results and outages")
