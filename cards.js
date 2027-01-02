/* Chooses today's practice card from a sibling site's sets/index.json. Pure and deterministic. */
(function (root) {
  "use strict";

  function dayNumber(date) {
    const p = date.split("-");
    return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
  }

  // isDone(id), optional: true when this device has finished that set. Read-aloud sets are rounds read in order,
  // so the first unfinished one is offered; once all are finished they rotate like the others.
  function pickCard(index, date, fallbackMode, isDone) {
    const list = Array.isArray(index) ? index : [];
    const dailyId = "daily-" + date;
    if (list.some((e) => e && e.id === dailyId && e.mode === "self")) {
      return { kind: "daily", setId: dailyId };
    }
    const pool = list
      .filter((e) => e && e.mode === fallbackMode && e.mode !== "placement" &&
        (fallbackMode !== "practice" || String(e.id).indexOf("class-") === 0))
      .sort((a, b) => {
        const ca = String(a.created || ""), cb = String(b.created || "");
        if (ca !== cb) return ca < cb ? -1 : 1;
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      });
    if (!pool.length) return { kind: "none" };
    if (fallbackMode === "read-aloud" && typeof isDone === "function") {
      const next = pool.find((e) => !isDone(e.id));
      if (next) return { kind: "fallback", setId: next.id, seed: date };
    }
    const n = pool.length;
    const i = ((dayNumber(date) % n) + n) % n;
    return { kind: "fallback", setId: pool[i].id, seed: date };
  }

  function pianoCard() { return { kind: "daily" }; }

  const api = { dayNumber, pickCard, pianoCard };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PortalCards = api;
})(typeof window !== "undefined" ? window : globalThis);
