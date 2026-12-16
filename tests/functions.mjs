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
const previous=process.env.YOUTUBE_API_KEY
try{
 delete process.env.YOUTUBE_API_KEY
 assert.equal((await youtube(video)).statusCode,503)
 process.env.YOUTUBE_API_KEY="fixture"
 globalThis.fetch=async url=>{
 const u=new URL(url)
 assert.equal(u.hostname,"www.googleapis.com")
 assert.equal(u.searchParams.get("videoEmbeddable"),"true")
 return Response.json({items:[{id:{videoId:"12345678901"}}]})
 }
 assert.equal(JSON.parse((await youtube(video)).body).videoId,"12345678901")
}finally{
 globalThis.fetch=orig
 if(previous===undefined)delete process.env.YOUTUBE_API_KEY
 else process.env.YOUTUBE_API_KEY=previous
}
console.log("PASS video search missing key and simulated official lookup")
