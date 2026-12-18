import { serialize } from "./warm-cache.mjs";
import { reserveRoom } from "./session-budget.mjs";
const ordered = serialize();

// The handler supplies a transition. Admission and persistence always use the
// same transaction. No operation survives outside the callback on a retry.
export function runRoom({ db, id, read, limits, bytes, check }, transition) {
  const ref = db.collection("temporarySessions").doc(id);
  const execute = () =>
    db.runTransaction(
      async (tx) => {
        const doc = await tx.get(ref);
        const now = Date.now();
        return transition({
          now,
          room: doc.exists ? JSON.parse(doc.get("room")) : null,
          async admit(settings) {
            const budget = db.doc(
              "sessionBudgets/" + Math.floor(now / 86400000),
            );
            const reservation = reserveRoom(
              (await tx.get(budget)).data(),
              settings,
              limits,
              now,
              bytes,
              check,
            );
            tx.set(budget, reservation);
            return reservation.slow;
          },
          save(value) {
            const room = JSON.stringify(value);
            check(Buffer.byteLength(room) <= 524288, 507, "ROOM_BUDGET");
            tx.set(ref, { room, expiresAt: new Date(value.expires) });
          },
        });
      },
      read ? { readOnly: true } : { maxAttempts: 5 },
    );
  return read ? execute() : ordered(id, execute);
}
