// The player window receives exactly one requested track. No room identifier or key.
export function mountPlayer(player, track) {
  const parent = window.opener;
  if (!parent) return;
  const report = (status) => parent.postMessage({ status }, location.origin);
  let started = false;
  addEventListener("message", (e) => {
    if (e.origin !== location.origin || e.source !== parent) return;
    if (e.data?.pause) {
      started = true;
      player.pauseSession();
      return;
    }
    if (started || !e.data?.song) return;
    if (document.hidden) {
      report("Player tab hidden. Open a visible player and try again.");
      return;
    }
    started = true;
    const { title, artist, recordingVersion } = e.data.song;
    const t = track({ title, artist, recordingVersion });
    const query = [artist, title, recordingVersion].filter(Boolean).join(" ");
    player.init(
      [
        {
          ...t,
          query,
          start: Math.max(0, Math.min(86400, Number(e.data.start) || 0)),
        },
      ],
      null,
      report,
    );
  });
  report("ready");
}
export function follower(update) {
  let tab,
    request,
    following = false;
  function pause() {
    request = null;
    if (tab && !tab.closed) tab.postMessage({ pause: true }, location.origin);
  }
  function receive(e) {
    if (
      e.origin !== location.origin ||
      e.source !== tab ||
      typeof e.data?.status !== "string"
    )
      return;
    if (e.data.status === "ready") {
      if (request) {
        tab.postMessage(request, location.origin);
        request = null;
      }
    } else {
      if (e.data.status === "Paused") following = false;
      update(e.data.status);
    }
  }
  addEventListener("message", receive);
  return {
    get following() {
      return following;
    },
    follow() {
      following = true;
      update("Following host cues. Confirm each playback change.");
    },
    play(song, start) {
      pause();
      tab = window.open("/#session-player", "_blank");
      if (!tab) throw Error("Allow a new visible player tab.");
      request = {
        song: {
          title: song.title,
          artist: song.artist,
          recordingVersion: song.recordingVersion,
        },
        start,
      };
      following = true;
      update(
        "Opening player. Check the version and use its controls if blocked.",
      );
    },
    pause() {
      following = false;
      pause();
      update("Locally paused. Follow is off.");
    },
    leave() {
      request = null;
      following = false;
      update("Following off. Local playback is independent.");
    },
    dispose() {
      following = false;
      request = null;
      removeEventListener("message", receive);
    },
  };
}
