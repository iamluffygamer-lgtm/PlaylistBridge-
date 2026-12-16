import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
let cached;
export function configuration(e = process.env) {
  const {
    PB_ENV: mode,
    PB_PROJECT: projectId,
    PB_ORIGIN: origin,
    FIRESTORE_EMULATOR_HOST: host,
    PB_RATE_SECRET: secret,
  } = e;
  const local = mode === "local";
  const limit = Number(e.PB_MAX_TRACKS || 2500),
    budget = Number(e.PB_BUDGET_BYTES || 52428800);
  if (
    e.PB_CLOUD !== "true" ||
    e.CONTEXT === "production" ||
    !secret ||
    secret.length < 32 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 25000 ||
    !Number.isSafeInteger(budget) ||
    budget < 1
  )
    throw Error("Disabled");
  if (local) {
    if (
      projectId !== "demo-playlistbridge" ||
      !/^127\.0\.0\.1:\d{1,5}$/.test(host) ||
      !/^http:\/\/(127\.0\.0\.1|localhost):\d{1,5}$/.test(origin) ||
      e.PB_ADMIN_JSON
    )
      throw Error("Local configuration");
  } else if (
    mode !== "staging" ||
    host ||
    !/^playlistbridge-stg-[a-z0-9-]{1,11}$/.test(projectId) ||
    !/^https:\/\/[a-z0-9.-]+$/.test(origin) ||
    origin === "https://playlistbridge.netlify.app" ||
    !e.PB_ADMIN_JSON
  )
    throw Error("Staging configuration");
  return {
    origin,
    projectId,
    local,
    secret,
    limit,
    budget,
    publish: e.PB_PUBLISH === "true",
  };
}
export function database(config) {
  const { projectId, local } = config;
  const key = JSON.stringify([projectId, process.env.FIRESTORE_EMULATOR_HOST]);
  if (cached) {
    if (cached.key !== key) throw Error("Restart required");
    return cached.db;
  }
  const options = { projectId };
  if (!local) {
    const account = JSON.parse(process.env.PB_ADMIN_JSON);
    if (
      account.project_id !== projectId ||
      !account.client_email?.endsWith(
        "@" + projectId + ".iam.gserviceaccount.com",
      )
    )
      throw Error("Wrong project");
    options.credential = cert(account);
  }
  const db = getFirestore(initializeApp(options, "sharing"));
  cached = { key, db };
  return db;
}
