import {guard} from '../lib/guard.mjs'
export async function handler(event) {
  if(event.httpMethod!=="OPTIONS"){const denied=guard(event);if(denied)return denied}

  try {

    const body = JSON.parse(event.body);
    const song = body.song;
    if(typeof song!=='string'||!song.trim()||song.length>512)return {statusCode:400,body:'Invalid term'};
    const limit=body.limit===100?100:1;

    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(song)}&entity=song&limit=${limit}`,{signal:AbortSignal.timeout(8000)}
    );

    if(!res.ok)return {statusCode:503,body:"Search unavailable"};const data = await res.json();

    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    };

  } catch (error) {

    return {
      statusCode: 500,
      body: JSON.stringify({
        error: "Metadata fetch failed"
      })
    };

  }
}

