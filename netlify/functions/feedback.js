import {guard} from '../lib/guard.mjs'
export async function handler(event) {
  if(event.httpMethod!=="OPTIONS"){const denied=guard(event,10);if(denied)return denied}

  try {

    const {rating,feedback}=JSON.parse(event.body);
    if(!/^[1-5] Stars$/.test(rating)||typeof feedback!=='string'||feedback.length>3000)return {statusCode:400,body:'Invalid feedback'};
    const body={rating,feedback:/^[=+@-]/.test(feedback.trim())?"'"+feedback:feedback};

    const response = await fetch("https://script.google.com/macros/s/AKfycbxrvZVI0uc3PmPYlHZoSRnGLjJyqxACuJAH8Ndn16W5csZTVk97-O1kgKiYia5AjjFRRA/exec", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    if(!response.ok)throw Error('Relay error')
    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*"
      },
      body: JSON.stringify({ success: true })
    };

  } catch (error) {

    return {
      statusCode: 500,
      body: JSON.stringify({
        error: "Feedback submission failed"
      })
    };

  }
}

