// Admission estimates, not billing telemetry. One reservation per creation.
export function reserveRoom(previous, settings, limits, now, bytes, check) {
  const count = previous?.count || 0;
  const polls =
    settings.capacity * Math.ceil((settings.minutes * 60) / limits.poll);
  const mutations = limits.operations + limits.joins * 2;
  const requests = 1 + polls + mutations + limits.joins;
  const reads = 2 * requests + 2;
  const writes = 4 + polls + limits.joins + 2 * mutations;
  // Treat pre-upgrade counters as fully reserved until the next window.
  check(!count || previous?.estimate, 507, "ROOM_BUDGET");
  const estimate = {};
  for (const [k, v] of Object.entries({
    requests,
    polls,
    mutations,
    reads,
    writes,
    cleanup: 1 + settings.capacity * settings.minutes + 1,
    transfer: requests * 14000,
  })) {
    estimate[k] = (previous?.estimate?.[k] || 0) + v;
  }
  const remaining = {
    reads: limits.readBudget - estimate.reads,
    writes: limits.writeBudget - estimate.writes,
    rooms: Math.min(limits.daily, Math.floor(bytes / 524288)) - count - 1,
  };
  const active = (previous?.active || []).filter((t) => t > now);
  active.push(now + settings.minutes * 60000);
  check(
    Object.values(remaining).every((n) => n >= 0),
    507,
    "ROOM_BUDGET",
  );
  const slow =
    Math.max(
      estimate.reads / limits.readBudget,
      estimate.writes / limits.writeBudget,
    ) >=
    limits.slowAt / 100;
  return {
    count: count + 1,
    active,
    estimate,
    remaining,
    slow,
    expiresAt: new Date(now + 172800000),
  };
}
