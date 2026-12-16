import { createHash } from "node:crypto";
import { contribution, issue } from "./publishing.mjs";

// Only a contract. There is intentionally no deployed ingestion function.
export function proposal(input) {
  if (
    input?.consent !== true ||
    input.version !== 1 ||
    Object.keys(input).sort().join() !== "associations,consent,version" ||
    !Array.isArray(input.associations) ||
    input.associations.length < 1 ||
    input.associations.length > 100
  )
    throw Error("Invalid proposal");
  const items = new Map();
  for (const raw of input.associations) {
    const { apple, category, confidence } = contribution(raw);
    const reference = "apple:" + apple;
    const key = reference + "/" + category;
    items.set(key, {
      reference,
      category,
      confidence: Math.max(items.get(key)?.confidence || 0, confidence),
    });
  }
  const associations = [...items.keys()].sort().map((k) => items.get(k));
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([1, associations]))
    .digest("hex");
  return { version: 1, associations, fingerprint };
}
export function withdrawalReceipt(payload) {
  const { fingerprint } = proposal(payload);
  const { id, token, digest } = issue();
  return {
    privateReceipt: { id, withdrawalToken: token },
    serverRecord: { id, fingerprint, withdrawalDigest: digest, version: 1 },
  };
}
