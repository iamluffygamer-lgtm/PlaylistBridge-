exports.handler = async (event) => {
    // 1. Extract the playlist ID from the URL (e.g., /p/cdd1433d)
    const path = event.path; // looks like "/p/cdd1433d" or "/p/cdd1433d/my-mix"
    const pathParts = path.split('/');
    const playlistId = pathParts[2];
    if(pathParts[1]==='f'||/^s_[a-zA-Z0-9_-]{32}$/.test(playlistId))return (await import('../lib/landing.mjs')).page(event,playlistId);

    if(!/^[a-zA-Z0-9_-]{1,100}$/.test(playlistId||''))return {statusCode:400,body:'Invalid link'}; 

    // Default fallbacks if the database fetch fails
    let playlistTitle = "Shared Playlist";
    let songCountText = "";

    // 2. Fetch data directly from Firebase's public REST API
    const production=process.env.CONTEXT==="production"&&process.env.URL==="https://playlistbridge.netlify.app";
    const host=process.env.FIRESTORE_EMULATOR_HOST;
    const local=process.env.PB_ENV==="local"&&/^127\.0\.0\.1:\d+$/.test(host);
    if (production||local) {
        try {
            const root=local?"http://"+host+"/v1/projects/demo-playlistbridge":"https://firestore.googleapis.com/v1/projects/playlistbridge-142f6";
            const firebaseUrl = `${root}/databases/(default)/documents/playlists/${playlistId}`;
            const response = await fetch(firebaseUrl,{signal:AbortSignal.timeout(4000)});
            const data = await response.json();

            if (data && data.fields) {
                // Check if you saved a title
                if (data.fields.title?.stringValue) {
                    playlistTitle = data.fields.title.stringValue;
                }
                // Count the songs
                if (data.fields.songs?.arrayValue?.values) {
                    const count = data.fields.songs.arrayValue.values.length;
                    songCountText = ` (${count} songs)`;
                }
            }
        } catch (error) {
            console.error("Firebase fetch failed:", error);
        }
    }

    // 3. Build the dynamic image URL (Using Vercel's free OG generator)
        // 3. Build the dynamic image URL 
    const ogText = encodeURIComponent(`${playlistTitle}${songCountText}`);
    
    // Grab a clean, white music icon from a public icon API
    const customIcon = encodeURIComponent("https://api.iconify.design/mdi:music-circle.svg?color=white");
    
    // Inject our custom icon using the &images= parameter
    const ogImageUrl = `https://og-image.vercel.app/${ogText}.png?theme=dark&md=1&fontSize=100px&images=${customIcon}`;
    
    const appUrl = production?"https://playlistbridge.netlify.app":"";

    // 4. Return the HTML with Meta Tags, then immediately redirect the user
    playlistTitle=String(playlistTitle).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
    const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <title>${playlistTitle} | PlaylistBridge</title>
        
        <meta property="og:title" content="${playlistTitle} | PlaylistBridge">
        <meta property="og:description" content="Listen to this custom playlist instantly! PlaylistBridge converts plain text and AI-generated song lists into playable Spotify and YouTube Music links for free.">

        <meta property="og:image" content="${ogImageUrl}">
        <meta property="og:url" content="${appUrl}/p/${playlistId}">
        <meta property="og:type" content="website">
        
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:title" content="${playlistTitle} | PlaylistBridge">
        <meta name="twitter:description" content="Listen to this playlist instantly on Spotify or YouTube Music.">
        <meta name="twitter:image" content="${ogImageUrl}">

        <script>
            // Teleport the user to the homepage and pass the ID to your script.js
            window.location.replace("/?id=${playlistId}");
        </script>
    </head>
    <body style="background: #121212; color: #fff; text-align: center; font-family: sans-serif; padding-top: 20vh;">
        <h2>Loading playlist...</h2>
    </body>
    </html>
    `;

    return {
        statusCode: 200,
        headers: { "Content-Type": "text/html" },
        body: html
    };
};
