// Deliberately restricted to one batch on the local emulator.
import { configuration, database } from "../netlify/lib/environment.mjs";
import { cleanupSessions } from "../netlify/lib/sessions.mjs";
const cfg = configuration();
if (!cfg.local) throw Error("Emulator required");
console.log("Expired rooms removed", await cleanupSessions(database(cfg)));
