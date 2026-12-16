import { consentText } from "./contributions.js";
export const canRecord = (p) => !!p.initialized && !p.private && !p.noHistory;
export const switches = [
  ["contribute", consentText],
  ["private", "Private listening · pause recording and search caching"],
  ["noHistory", "Disable listening history"],
  ["off", "Disable personalized discovery"],
];
