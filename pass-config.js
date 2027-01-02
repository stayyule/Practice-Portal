/* Practice pass tuning values. launchDate is the first day the pass counts (Monday 2026-12-28, confirmed by the parent). */
(function (root) {
  "use strict";
  const cfg = { dayPass: 10, selfBonus: 5, allThreeBonus: 5, weekBonus: 20, weekCap: 120, needSubjects: 2, launchDate: "2026-12-28" };
  if (typeof module !== "undefined" && module.exports) module.exports = cfg;
  else root.PassConfig = cfg;
})(typeof window !== "undefined" ? window : globalThis);
