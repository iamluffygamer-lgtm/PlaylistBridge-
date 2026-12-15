import {guard} from '../lib/guard.mjs'

export async function handler(event) {
  if(event.httpMethod!=="OPTIONS"){const denied=guard(event);if(denied)return denied}

  try {

    const body = JSON.parse(event.body);
    const url = body.url;
    if(typeof url!=='string'||url.length>2048||!/^https:\/\/(music|itunes)\.apple\.com\//.test(url))return {statusCode:400,body:'Bad URL'};

    const res = await fetch(
      `https://api.song.link/v1-alpha.1/links?url=${encodeURIComponent(url)}`
    );

    const data = await res.json();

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
        error: "Odesli lookup failed"
      })
    };

  }
}
