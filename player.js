/**
 * PlaylistBridge — player.js (v4.0)
 * ─────────────────────────────────────────────────────────────────────────────
 * Full-screen expandable music player.
 * Design: YouTube Music mobile style.
 *
 * Public API (exposed on window):
 *   Player.init(tracks[])  — start playback with a track array
 *   Player.close()         — stop and hide the player
 *
 *   window.PlayerBridge.init() — auto-init from .track-card DOM nodes
 *
 * Track object shape:
 *   { query, title, artist, image, videoId? }
 * ─────────────────────────────────────────────────────────────────────────────
 */

const Player = (() => {

    /* ─────────────────────────────────────────────
       STATE
    ───────────────────────────────────────────── */
    let ytPlayer      = null;   // YT.Player instance
    let playlist      = [];     // [{ query, title, artist, image, videoId, status }]
    let currentIndex  = -1;
    let isReady       = false;  // YT API ready
    let isShuffle     = false;
    let isExpanded    = false;
    let isVideoMode   = false;
    let isPlaying     = false;
    let progressTimer = null;
    let readyTimer;
    function playbackState(state, message = '') {
        setTrackLoading(state === 'loading');
        document.body.dataset.playback = state;
        $('playerStatus').textContent = message;
    }
    function unavailable() {
        const song = playlist[currentIndex] || playlist[0];
        close();
        const status = $('localStatus');
        const link = document.createElement('a');
        link.href = 'https://www.youtube.com/results?search_query=' +
            encodeURIComponent(song?.query || song?.title || '');
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Search YouTube';
        status.replaceChildren('Playback unavailable. ', link);
        setTimeout(() => { if (link.isConnected) status.replaceChildren(); }, 10000);
    }
    const cache       = Object.create(null);     // query → videoId in-memory cache


    /* ─────────────────────────────────────────────
       DOM HELPERS
    ───────────────────────────────────────────── */
    const $  = id => document.getElementById(id);

    // Mini bar refs
    const bar           = () => $('pb-player-bar');
    const btnPlay       = () => $('pb-btn-play');
    const btnPrev       = () => $('pb-btn-prev');
    const btnNext       = () => $('pb-btn-next');
    const btnShuffle    = () => $('pb-btn-shuffle');
    const btnClose      = () => $('pb-btn-close');
    const progressEl    = () => $('pb-progress');
    const progressBar   = () => $('pb-progress-bar');
    const timeEl        = () => $('pb-time');
    const loadingEl     = () => $('pb-loading');

    // Expanded refs
    const expanded      = () => $('pb-expanded');
    const btnCollapse   = () => $('pb-btn-collapse');
    const btnPlayExp    = () => $('pb-btn-play-exp');
    const btnPrevExp    = () => $('pb-btn-prev-exp');
    const btnNextExp    = () => $('pb-btn-next-exp');
    const btnShuffleExp = () => $('pb-btn-shuffle-exp');
    const progressExp   = () => $('pb-progress-exp');
    const progressExpBar= () => $('pb-progress-exp-bar');
    const timeExpEl     = () => $('pb-time-exp');
    const queueEl       = () => $('pb-queue');
    const btnAudio      = () => $('pb-btn-audio');
    const btnVideo      = () => $('pb-btn-video');



    /* ─────────────────────────────────────────────
       YOUTUBE IFRAME API
    ───────────────────────────────────────────── */
    function loadYTApi() {
        // Already loaded?
        if (window.YT && window.YT.Player) {
            onYTReady();
            return;
        }
        // Script already injected (loading in progress)?
        if (document.querySelector('script[src*="youtube.com/iframe_api"]')) {
            // onYouTubeIframeAPIReady will fire on its own
            return;
        }
        const tag = document.createElement('script');
        tag.onerror = () => {
            tag.remove();
            if (playlist.length && !isReady) unavailable();
        };
        tag.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(tag);
    }

    // Called by YouTube's API once it's ready
    window.onYouTubeIframeAPIReady = function () {
        if (!playlist.length || ytPlayer) return;
        ytPlayer = new YT.Player('pb-yt-iframe', {
            height: '202',
            width: '360',
            playerVars: {
                autoplay: 1,
                controls: 1,
                playsinline: 1,
                origin: location.origin,
                rel: 0,
                fs: 0,
            },
            events: {
                onReady:       onYTPlayerReady,
                onStateChange: onStateChange,
                onError:       onYTError,
            }
        });
    };

    function onYTPlayerReady(e) {
        if (!playlist.length || (e?.target && e.target !== ytPlayer)) return;
        clearTimeout(readyTimer);
        isReady = true;
        // If init was called before API was ready, play now
        if (currentIndex === -1 && playlist.length) {
            playSong(0);
        } else if (currentIndex >= 0) {
            playSong(currentIndex);
        }
    }

    function onYTReady() {
        // YT.Player already exists, just recreate in the visible player mount
        window.onYouTubeIframeAPIReady();
    }

    let activeTrack,session,lastPosition
    function flushListen(skip){
        if(session?.seconds>=1)window.recordListen?.({...session,skip})
    }
    function finishListen(skip){
        flushListen(skip);session=null;lastPosition=null;activeTrack=null
    }
    window.stopLogging=()=>{session=null;lastPosition=null}
    addEventListener('pagehide',()=>flushListen(false))
    setInterval(()=>{
        if(!activeTrack||!window.canLog?.()||ytPlayer?.getPlayerState?.()!==1||ytPlayer.getVideoData?.().video_id!==activeTrack.videoId){lastPosition=null;return}
        const pos=ytPlayer.getCurrentTime(),delta=pos-lastPosition
        const valid=lastPosition!==null&&delta>0&&delta<2.5
        lastPosition=pos
        if(!valid)return
        session??={id:crypto.randomUUID(),track:activeTrack,playlistId:activeTrack.playlistId||null,playlist:activeTrack.playlist||'',time:Date.now(),seconds:0}
        const old=session.seconds
        session.seconds+=delta;session.position=pos;session.length=ytPlayer.getDuration()||0
        if(old<1||Math.floor(old/10)!==Math.floor(session.seconds/10))flushListen(false)
    },1000)
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) ytPlayer?.pauseVideo?.();
        else if (document.body.dataset.playback === 'waiting') playbackState('waiting', 'Press play to start');
    });
    function onStateChange(e) {
        if (!playlist.length || (e.target && e.target !== ytPlayer)) return;
        if(document.hidden && e.data===YT.PlayerState.PLAYING){ ytPlayer?.pauseVideo?.(); return; }
        const S = YT.PlayerState;
        lastPosition=null;
        if(e.data===S.ENDED)finishListen(false);
        else if(e.data!==S.PLAYING)flushListen(false);
        if (e.data === S.PLAYING && activeTrack) {
            playbackState('playing');
            isPlaying = true;
            setPlayBtn(true);
            startProgressTimer();
            setArtBreathing(true);
        }
        if (e.data === S.PAUSED && activeTrack) {
            playbackState('paused');
            isPlaying = false;
            setPlayBtn(false);
            stopProgressTimer();
            setArtBreathing(false);
        }
        if (e.data === S.ENDED) {
            isPlaying = false;
            setArtBreathing(false);
            playNext();
        }
        if (e.data === S.BUFFERING && activeTrack) {
            playbackState('buffering', 'Buffering…');
        }
    }

    function onYTError(e) {
        if (!playlist.length || (e.target && e.target !== ytPlayer)) return;
        finishListen(false);
        console.warn('YT player error:', e.data, 'for track index', currentIndex);
        if (currentIndex >= 0) {
            playlist[currentIndex].status = 'error';
        }
        renderQueue();
        playNext();
    }


    /* ─────────────────────────────────────────────
       VIDEO ID RESOLUTION
    ───────────────────────────────────────────── */
    async function getVideoId(query) {
        if (!query) return null;

        // 1. In-memory cache
        if (cache[query]) return cache[query];

        // 3. Network search
        try {
            const res  = await fetch('/.netlify/functions/ytsearch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query }),
            });
            if(res.status===503) return "unavailable";
            const data = await res.json();
            if (/^[\w-]{11}$/.test(data.videoId||'')) {
                cache[query] = data.videoId;
                return data.videoId;
            }
        } catch (err) {
            console.warn('Video search unavailable');

        }
        return null;
    }


    /* ─────────────────────────────────────────────
       PLAYBACK
    ───────────────────────────────────────────── */
    async function playSong(index) {
        if (index < 0 || index >= playlist.length) return;
        if (!isReady) {
            currentIndex = index;
            updateNowPlaying(playlist[index]);
            renderQueue();
            return;
        }

        if (activeTrack) ytPlayer?.pauseVideo?.();
        finishListen(true);
        stopProgressTimer();
        playbackState('loading', 'Finding video…');
        setPlayBtn(false);
        currentIndex = index;
        const track = playlist[index];

        // Update UI immediately with known metadata
        updateNowPlaying(track);
        renderQueue();

        // Resolve video ID if needed
        let videoId = track.videoId;
        if (!videoId) {
            videoId = await getVideoId(track.query);
            if(playlist[index]!==track||currentIndex!==index)return;
            if (videoId==="unavailable") {
                unavailable();
                return;
            }
            if (!videoId) {
                playlist[index].status = 'error';
                renderQueue();
                playNext();
                return;
            }
            playlist[index].videoId = videoId;
            playlist[index].status  = 'loaded';
        }

        if (!/^[\w-]{11}$/.test(videoId)) return unavailable();
        if (document.hidden) {
            playbackState('waiting','Return to play');
            return;
        }
        if (isReady && ytPlayer && ytPlayer.loadVideoById) {
            document.body.classList.add('has-video');
            playbackState('ready');
            activeTrack=track;
            ytPlayer.loadVideoById(videoId,track.start||0);
            track.start=0;
        }

        // Prefetch next
        prefetchNext(index + 1);
    }

    async function prefetchNext(index) {
        if (index >= playlist.length) return;
        const track = playlist[index];
        if (track.videoId || track.status === 'error') return;
        try {
            const id = await getVideoId(track.query);
            if (id && id!=="unavailable" && playlist[index]===track) {
                playlist[index].videoId = id;
                playlist[index].status  = 'loaded';
            }
        } catch (_) {}
    }

    function playNext() {
        let next = currentIndex + 1;
        if (isShuffle) {
            const avail = playlist
                .map((_, i) => i)
                .filter(i => i !== currentIndex && playlist[i].status !== 'error');
            if (!avail.length) return playlist[currentIndex]?.status === "error" ? unavailable() : close();
            next = avail[Math.floor(Math.random() * avail.length)];
        }
        if (next < playlist.length) {
            playSong(next);
        } else if (playlist[currentIndex]?.status === 'error') {
            unavailable();
        } else {
            close();
        }
    }

    function playPrev() {
        if (currentIndex > 0) playSong(currentIndex - 1);
    }

    function togglePlayPause() {
        if (!ytPlayer) return;
        if (document.body.dataset.playback === 'waiting') return playSong(currentIndex);
        if (!activeTrack) return;
        try {
            const state = ytPlayer.getPlayerState();
            if (state === YT.PlayerState.PLAYING) {
                ytPlayer.pauseVideo();
            } else {
                ytPlayer.playVideo();
            }
        } catch (e) {
            console.warn('togglePlayPause error:', e);
        }
    }

    function stopPlayer() {
        try { if (ytPlayer) ytPlayer.stopVideo(); } catch (_) {}
        isPlaying = false;
        setPlayBtn(false);
        stopProgressTimer();
        setArtBreathing(false);
    }


    /* ─────────────────────────────────────────────
       PROGRESS & SEEK
    ───────────────────────────────────────────── */
    function startProgressTimer() {
        stopProgressTimer();
        progressTimer = setInterval(tickProgress, 500);
    }

    function stopProgressTimer() {
        if (progressTimer) {
            clearInterval(progressTimer);
            progressTimer = null;
        }
    }

    function tickProgress() {
        if (!ytPlayer || !ytPlayer.getDuration) return;

        let cur, dur;
        try {
            cur = ytPlayer.getCurrentTime() || 0;
            dur = ytPlayer.getDuration()    || 0;
        } catch (_) { return; }

        if (!dur) return;

        const pct = (cur / dur) * 100;
        const str = `${fmt(cur)} / ${fmt(dur)}`;
        for (const control of [progressEl(),progressExp()]) {
            control?.setAttribute('aria-valuenow', Math.round(pct));
            control?.setAttribute('aria-valuetext', str);
        }

        if (progressBar())    progressBar().style.width    = pct + '%';
        if (progressExpBar()) progressExpBar().style.width = pct + '%';

        // Thumb dot position on expanded bar
        const thumb = document.querySelector('.pb-progress-exp-thumb');
        if (thumb) {
            thumb.style.left = pct + '%';
        }

        if (timeEl())    timeEl().textContent    = str;
        if (timeExpEl()) timeExpEl().textContent = str;
    }

    function fmt(s) {
        s = Math.max(0, s);
        const m = Math.floor(s / 60);
        const sec = Math.floor(s % 60).toString().padStart(2, '0');
        return `${m}:${sec}`;
    }

    function seekTo(e, el) {
        if (!ytPlayer || !ytPlayer.getDuration) return;
        try {
            const rect   = el.getBoundingClientRect();
            const pct    = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            const target = ytPlayer.getDuration() * pct;
            ytPlayer.seekTo(target, true);
        } catch (_) {}
    }


    /* ─────────────────────────────────────────────
       UI HELPERS
    ───────────────────────────────────────────── */
    const PLAY_ICON  = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>`;
    const PAUSE_ICON = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>`;

    function setPlayBtn(playing) {
        const icon = playing ? PAUSE_ICON : PLAY_ICON;
        const btns = [btnPlay(), btnPlayExp()];
        btns.forEach(b => {
            if (!b) return;
            b.innerHTML = icon;
            b.setAttribute('aria-label', playing ? 'Pause' : 'Play');
            if (b.classList.contains('pb-exp-ctrl-main')) {
                b.classList.toggle('pb-paused-icon', playing);
            }
        });
    }

    function setTrackLoading(on) {
        if (loadingEl()) loadingEl().style.display = on ? 'flex' : 'none';
        if (btnPlay())   btnPlay().style.display   = on ? 'none' : 'flex';
    }

    function setArtBreathing(on) {
        const wrap = $('pb-exp-art-wrap');
        if (wrap) wrap.classList.toggle('pb-playing', on);
    }

    function updateNowPlaying(track) {
        const title  = track.title  || track.query || '—';
        const artist = track.artist || '';
        const image  = track.image  || '';

        // Clear the previous track's position while the provider resolves.
        for (const bar of [progressBar(), progressExpBar()]) {
            if (bar) bar.style.width = '0%';
        }
        for (const slider of [progressEl(), progressExp()]) {
            slider?.setAttribute('aria-valuenow', '0');
            slider?.setAttribute('aria-valuetext', 'Waiting for playback');
        }
        for (const clock of [timeEl(), timeExpEl()]) {
            if (clock) clock.textContent = '0:00 / 0:00';
        }
        const thumb = document.querySelector('.pb-progress-exp-thumb');
        if (thumb) thumb.style.left = '0%';

        // Mini bar
        const t = $('pb-now-title');  if (t) t.textContent = title;
        const a = $('pb-now-artist'); if (a) a.textContent = artist;
        const th = $('pb-now-thumb');
        if (th) {
            if (image) {
                th.onerror = () => th.style.display = 'none';
                th.src = image;
                th.style.display = 'block';
            } else {
                th.style.display = 'none';
            }
        }

        // Expanded info
        const et = $('pb-exp-title');  if (et) et.textContent = title;
        const ea = $('pb-exp-artist'); if (ea) ea.textContent = artist;

        // Expanded art
        const art = $('pb-exp-art');
        if (art) {
            if (image) {
                art.classList.remove('arrived');
                art.onload = () => art.classList.add('arrived');
                art.onerror = () => art.style.display = 'none';
                art.src = image;
                art.style.display = 'block';
            } else {
                art.style.display = 'none';
            }
        }

        document.dispatchEvent(new CustomEvent("pb-track", {detail: track}));
    }


    /* ─────────────────────────────────────────────
       VIDEO / AUDIO MODE
    ───────────────────────────────────────────── */
    function updateExpandedView() {
        document.body.classList.toggle("large-video",isExpanded && isVideoMode);
        // Toggle pill buttons
        if (btnAudio()) {
            btnAudio().classList.toggle('pb-mode-active', !isVideoMode);
            btnAudio().setAttribute('aria-pressed', String(!isVideoMode));
        }
        if (btnVideo()) {
            btnVideo().classList.toggle('pb-mode-active', isVideoMode);
            btnVideo().setAttribute('aria-pressed', String(isVideoMode));
        }
    }


    /* ─────────────────────────────────────────────
       QUEUE RENDER
    ───────────────────────────────────────────── */
    function renderQueue() {
        const el = queueEl();
        if (!el) return;

        el.innerHTML = '';
        playlist.forEach((track, i) => {
            const isActive = i === currentIndex;
            const isError  = track.status === 'error';

            const item = document.createElement('div');
            item.className = 'pb-queue-item'
                + (isActive ? ' pb-queue-active' : '')
                + (isError  ? ' pb-queue-error'  : '');
            item.setAttribute('role', 'listitem');

            item.innerHTML =
                `<span class="pb-queue-num">${i + 1}</span>
                 <span class="pb-queue-title">${UI.escapeHTML(track.title || track.query || '—')}</span>
                 ${isError ? '<span class="pb-queue-skip">skipped</span>' : ''}`;

            if (track.artist) {
                const artist = document.createElement('small');
                artist.textContent = track.artist;
                item.querySelector('.pb-queue-title').append(artist);
            }
            if (!isError) {
                item.tabIndex = 0;
                item.onkeydown = e => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        item.click();
                        el.children[i]?.focus();
                    }
                };
                item.addEventListener('click' , () => playSong(i));
            }

            el.appendChild(item);
        });

        // Scroll active item into view
        requestAnimationFrame(() => {
            const active = el.querySelector('.pb-queue-active');
            if (active) {
                el.scrollTop = active.offsetTop - el.offsetTop;
            }
        });
    }


    /* ─────────────────────────────────────────────
       EXPAND / COLLAPSE
    ───────────────────────────────────────────── */
    function expand() {
        isExpanded = true;
        const exp = expanded();
        if (!exp) return;
        for (const sibling of document.querySelectorAll('main,footer,#navbar,#library,#pb-player-bar')) sibling.inert = true;
        document.body.classList.add('immersive');
        exp.inert = false;
        exp.scrollTop = 0;
        exp.classList.add('pb-expanded-open');
        $('pb-btn-collapse').focus({preventScroll:true});
        exp.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';

        // Slight delay to let the slide-in settle before rendering queue
        setTimeout(() => {
            renderQueue();
            updateExpandedView();
        }, 60);
    }

    function collapse() {
        isExpanded = false;
        const exp = expanded();
        if (!exp) return;
        for (const sibling of document.querySelectorAll('main,footer,#navbar,#library,#pb-player-bar')) sibling.inert = false;
        document.body.classList.remove('immersive');
        exp.inert = true;
        exp.classList.remove('pb-expanded-open');
        document.querySelector('.pb-expand-hint')?.focus({preventScroll:true});
        exp.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        document.body.classList.remove("large-video");
    }


    /* ─────────────────────────────────────────────
       SHUFFLE
    ───────────────────────────────────────────── */
    function toggleShuffle() {
        isShuffle = !isShuffle;
        [btnShuffle(), btnShuffleExp()].forEach(b => {
            if (!b) return;
            b.classList.toggle('pb-active', isShuffle);
            b.setAttribute('aria-pressed', String(isShuffle));
        });
    }


    /* ─────────────────────────────────────────────
       INIT — Wire DOM, start playback
    ───────────────────────────────────────────── */
    function init(tracks) {
        if (!tracks || !tracks.length) return;
        if (activeTrack) ytPlayer?.pauseVideo?.();
        finishListen(true);

        // Build playlist
        playlist = tracks.map(t => ({
            ...t,
            videoId: t.videoId || null,
            status:  t.videoId ? 'loaded' : 'pending',
        }));
        currentIndex = -1;
        isShuffle    = false;
        for (const button of [btnShuffle(),btnShuffleExp()]) {
            button.classList.remove('pb-active');
            button.setAttribute('aria-pressed','false');
        }
        isVideoMode  = false;

        playbackState('loading', 'Connecting to YouTube…');
        updateNowPlaying(playlist[0]);
        clearTimeout(readyTimer);
        if (!isReady) readyTimer = setTimeout(unavailable, 15000);

        // Show bar
        const b = bar();
        if (!b) { console.error('pb-player-bar not found'); return; }
        b.style.display = 'flex';
        document.body.classList.add('player-open');

        // Collapse expanded if open
        if (isExpanded) collapse();

        // Wire mini bar controls (idempotent — replace old listeners)
        wireMiniBar();
        wireExpandedControls();

        // Load YT API / start playback
        if (ytPlayer && isReady) {
            playSong(0);
        } else {
            currentIndex = -1; // will be set to 0 in onYTPlayerReady
            loadYTApi();
        }

        renderQueue();
    }

    function wireMiniBar() {
        // Clicking the bar body (not buttons) → expand
        bar().onclick = (e) => {
            const isButton = e.target.closest(
                '.pb-ctrl, .pb-volume, #pb-volume, #pb-progress'
            );
            if (!isButton) expand();
        };

        setBtn(btnPlay,    togglePlayPause);
        setBtn(btnPrev,    playPrev);
        setBtn(btnNext,    playNext);
        setBtn(btnClose,   close);
        setBtn(btnShuffle, toggleShuffle);

        const prog = progressEl();
        if (prog) prog.onclick = e => seekTo(e, prog);

        const vol = $('pb-volume');
        if (vol) {
            vol.oninput = () => {
                try { if (ytPlayer) ytPlayer.setVolume(parseInt(vol.value, 10)); }
                catch (_) {}
            };
        }
    }

    function wireExpandedControls() {
        setBtn(btnCollapse,   collapse);
        setBtn(btnPlayExp,    togglePlayPause);
        setBtn(btnPrevExp,    playPrev);
        setBtn(btnNextExp,    playNext);
        setBtn(btnShuffleExp, toggleShuffle);

        const pExp = progressExp();
        if (pExp) {
            pExp.onclick = e => seekTo(e, pExp);
            progressEl().onkeydown = pExp.onkeydown = e => {
                if (!ytPlayer?.getDuration || !['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
                e.preventDefault();
                const duration = ytPlayer.getDuration();
                const next = ytPlayer.getCurrentTime() + (e.key==='ArrowLeft' ? -5 : 5);
                if (duration) ytPlayer.seekTo(e.key==='Home'?0:e.key==='End'?duration:Math.max(0,Math.min(duration,next)),true);
            };
        }

        if (btnAudio()) {
            btnAudio().onclick = () => {
                isVideoMode = false;
                updateExpandedView();
            };
        }
        if (btnVideo()) {
            btnVideo().onclick = () => {
                isVideoMode = true;
                updateExpandedView();
            };
        }
    }

    /** Helper: assign onclick, replacing any prior listener */
    function setBtn(getter, handler) {
        const el = getter();
        if (!el) return;
        el.onclick = (e) => {
            e.stopPropagation(); // prevent bar expand trigger
            handler();
        };
    }


    /* ─────────────────────────────────────────────
       CLOSE
    ───────────────────────────────────────────── */
    function close() {
        clearTimeout(readyTimer);
        finishListen(false);
        stopPlayer();
        if (isExpanded) collapse();
        playbackState('idle');
        document.body.classList.remove('has-video');


        const b = bar();
        if (b) b.style.display = 'none';
        document.body.classList.remove('player-open');
        document.body.style.overflow = '';

        // Destroy YT player instance so next init is clean
        try { if (ytPlayer) ytPlayer.destroy(); } catch (_) {}
        ytPlayer     = null;
        isReady      = false;
        playlist     = [];
        currentIndex = -1;
        isShuffle    = false;
        isVideoMode  = false;

        // Reset the visible iframe mount
        const mount = document.createElement('div');
        mount.id = 'pb-yt-iframe';
        $('provider').replaceChildren(mount);
    }


    /* ─────────────────────────────────────────────
       PUBLIC
    ───────────────────────────────────────────── */
    return { init, close };

})();


/* ─────────────────────────────────────────────────────────────────────────
   PLAYERBRIDGES — auto-init from .track-card DOM nodes
   Called by script.js after it renders cards:
     window.PlayerBridge.init()
─────────────────────────────────────────────────────────────────────────── */
function initPlayerFromCards() {
    const cards = document.querySelectorAll('.track-card');
    if (!cards.length) return;

    Player.init(
        Array.from(cards).map(card => ({
            query:  card.dataset.query  || '',
            title:  card.querySelector('.track-title')?.textContent.trim()  || '',
            artist: card.querySelector('.track-artist')?.textContent.trim() || '',
            image:  card.querySelector('.track-thumb')?.src                 || '',
        }))
    );

}

window.PlayerBridge = { init: initPlayerFromCards };
