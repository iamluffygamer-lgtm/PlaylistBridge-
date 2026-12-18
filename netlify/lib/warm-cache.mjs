// Immutable public payloads only. Callers must verify visibility and revision first.
export function boundedCache(max, ttl) {
  const entries = new Map();
  return async (key, load) => {
    const hit = entries.get(key);
    if (hit?.until > Date.now()) return hit.promise;
    if (entries.size >= max) entries.delete(entries.keys().next().value);
    const entry = {
      until: Date.now() + ttl,
      promise: Promise.resolve().then(load),
    };
    entries.set(key, entry);
    try {
      return await entry.promise;
    } catch (e) {
      if (entries.get(key) === entry) entries.delete(key);
      throw e;
    }
  };
}
// Serialize local contenders only. Firestore still checks every concurrent instance.
export function serialize() {
  const jobs = new Map();
  return async (key, job) => {
    const prior = jobs.get(key);
    const next = (prior || Promise.resolve()).catch(() => {}).then(job);
    jobs.set(key, next);
    try {
      return await next;
    } finally {
      if (jobs.get(key) === next) jobs.delete(key);
    }
  };
}
