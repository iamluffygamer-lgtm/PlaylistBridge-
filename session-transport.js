import { patchView, unpackView } from "./session-wire.js";

// A transport belongs to one page. Coalesce only identical reads for the same
// capability and revision. Mutations are never retried by this adapter.
export function transport(messages = {}, send = fetch) {
  const running = new Map();
  async function execute({
    id,
    op,
    token,
    body = {},
    next,
    key,
    rev,
    signal,
    base,
  }) {
    const stop = AbortSignal.any([signal, AbortSignal.timeout(12000)]);
    async function post(action, payload, compact = true) {
      const initial = action === op && payload === body;
      const response = await send("/api/sessions/" + id + "/" + action, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
          "Idempotency-Key": initial ? key : crypto.randomUUID(),
          ...(initial && next && { "X-Session-Next": next }),
          ...(rev && { "If-Match": String(rev) }),
          ...(compact && { "X-Session-Wire": "2" }),
          ...(compact &&
            initial &&
            base?.played?.length && {
              "X-Session-Played": String(base.played.length),
            }),
        },
        body: JSON.stringify(payload),
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: stop,
      });
      const { data, error } = await response.json();
      if (!response.ok)
        throw Object.assign(
          Error(
            messages[error] ||
              "Request rejected. Check permissions and refresh.",
          ),
          { status: response.status },
        );
      stop.throwIfAborted();
      if (!data || typeof data !== "object") throw Error("Missing response");
      return data;
    }
    let data = await post(op, body);
    if (data.delta) {
      const merged = patchView(base, data);
      if (merged) return merged;
      data = await post("state", {}, false);
    }
    if (
      data.unchanged &&
      (!base || base.rev !== data.rev || base.expires !== data.expires)
    )
      data = await post("state", {}, false);
    try {
      return await unpackView(
        data,
        (rev, start) => post("history", { rev, start }),
        base,
      );
    } catch (e) {
      if (stop.aborted || (e.status && e.status !== 409)) throw e;
      return post("state", {}, false);
    }
  }
  return (options) => {
    if (options.op !== "state") return execute(options);
    const id = JSON.stringify([options.id, options.token, options.body?.rev]);
    const hit = running.get(id);
    if (hit && hit.signal === options.signal) return hit.job;
    const job = execute(options).finally(() => {
      if (running.get(id)?.job === job) running.delete(id);
    });
    running.set(id, { job, signal: options.signal });
    return job;
  };
}

export function delayFor({ state, hidden, idle, failures, inactive }) {
  if (
    !state ||
    !state.poll ||
    hidden ||
    state.closed ||
    state.paused ||
    inactive ||
    idle >= 6
  )
    return 0;
  return (
    1000 *
    state.poll *
    Math.min(8, 2 ** failures) *
    Math.min(4, 2 ** Math.floor(idle / 2))
  );
}
// Only an overlapping timer is skipped. Each tab must reauthorize for itself.
export function coordinate(id, job, skip, locks = navigator.locks) {
  if (!locks) return job();
  return locks.request(
    "pb-session-poll-" + id,
    { ifAvailable: true },
    (lock) => (lock ? job() : skip()),
  );
}
