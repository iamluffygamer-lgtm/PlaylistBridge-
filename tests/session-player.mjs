import assert from "node:assert/strict";
import { follower, mountPlayer } from "../session-player.js";
const listeners = new Set();
globalThis.addEventListener = (type, f) => listeners.add(f);
globalThis.removeEventListener = (type, f) => listeners.delete(f);
globalThis.location = { origin: "http://127.0.0.1" };
globalThis.document = { hidden: false };
const emit = (source, data) => {
  for (const f of listeners) f({ source, origin: location.origin, data });
};
let started = 0,
  paused = 0,
  last;
const tab = { postMessage: (data) => emit(parent, data) },
  parent = { postMessage: (data) => emit(tab, data) };
globalThis.window = { open: () => tab, opener: parent };
const control = follower((s) => (last = s));
control.follow();
assert.equal(started, 0);
control.play(
  {
    title: "Track",
    artist: "Band",
    recordingVersion: "live",
    token: "private",
  },
  32,
);
mountPlayer(
  {
    init([song], radio, report) {
      started++;
      assert.equal(song.start, 32);
      assert.equal(song.token, undefined);
      report("Buffering");
      report("Unavailable");
    },
    pauseSession() {
      paused++;
    },
  },
  (t) => t,
);
assert.equal(started, 1);
assert.equal(last, "Unavailable");
control.pause();
assert.equal(paused, 1);
assert(!control.following);
emit(tab, { status: "ready" });
control.follow();
control.leave();
assert.equal(started, 1);
assert(!control.following);
control.dispose();
console.log("PASS player double, manual start, failure, pause, opt-out");
