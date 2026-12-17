import { analyticsSnapshot } from "./storage.js";
import { analyze } from "./dna.js";
self.onmessage = async ({ data: { kind, now, anchor } }) => {
  try {
    const snapshot = await analyticsSnapshot();
    self.postMessage(analyze(snapshot, kind, now, anchor));
  } catch {
    self.postMessage(null);
  }
};
