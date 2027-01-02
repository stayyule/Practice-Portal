/* Practice pass rules: pure logic over a Log object (see site-src/shared/practice-log.js).
   Dates are "YYYY-MM-DD" strings; all date maths uses calendar fields (UTC fields of a
   date-only value), never millisecond day arithmetic. Stat week runs Saturday to Friday. */
(function (root) {
  "use strict";

  function defaultCfg() {
    if (typeof module !== "undefined" && module.exports) return require("./pass-config.js");
    return root.PassConfig;
  }

  // ---- dates ----
  function pad(n) { return String(n).padStart(2, "0"); }
  function parse(date) {
    const p = date.split("-");
    return { y: +p[0], m: +p[1], d: +p[2] };
  }
  function fmt(dt) {
    return dt.getUTCFullYear() + "-" + pad(dt.getUTCMonth() + 1) + "-" + pad(dt.getUTCDate());
  }
  function addDays(date, n) {
    const p = parse(date);
    return fmt(new Date(Date.UTC(p.y, p.m - 1, p.d + n)));
  }
  function dow(date) { // 0 = Sunday
    const p = parse(date);
    return new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  }
  function weekStart(date) {
    return addDays(date, -((dow(date) + 1) % 7)); // Sat -> 0, Sun -> 1, ... Fri -> 6
  }
  function weekDays(start) {
    const out = [];
    for (let i = 0; i < 7; i++) out.push(addDays(start, i));
    return out;
  }

  // ---- days ----
  function dayPassed(log, date, cfg) {
    cfg = cfg || defaultCfg();
    const d = log.days && log.days[date];
    return !!d && Object.keys(d).filter((k) => d[k]).length >= cfg.needSubjects;
  }
  // Only Monday to Friday earn game time (weekends are for redeeming it); nothing before the launch day.
  function isScoringDay(date, cfg) {
    cfg = cfg || defaultCfg();
    const w = dow(date);
    return date >= cfg.launchDate && w >= 1 && w <= 5;
  }
  function dayEarned(log, date, cfg) {
    cfg = cfg || defaultCfg();
    if (!isScoringDay(date, cfg) || !dayPassed(log, date, cfg)) return 0;
    let total = cfg.dayPass;
    const d = log.days[date];
    const own = Object.keys(d).map((k) => d[k]).filter((e) => e && e.source !== "class");
    if (own.length > 0 && own.every((e) => e.self === true)) total += cfg.selfBonus;
    if (Object.keys(d).filter((k) => d[k]).length >= 3) total += cfg.allThreeBonus;
    return total;
  }

  // ---- weeks ----
  function weekEarned(log, start, cfg) {
    cfg = cfg || defaultCfg();
    const days = weekDays(start);
    let total = 0;
    days.forEach((d) => { total += dayEarned(log, d, cfg); });
    const range = days.filter((d) => isScoringDay(d, cfg));
    if (range.length > 0 && range.every((d) => dayPassed(log, d, cfg))) total += cfg.weekBonus;
    return Math.min(total, cfg.weekCap);
  }
  function redeemableWeek(date) {
    const w = dow(date);
    if (w === 6 || w === 0) return addDays(weekStart(date), -7);
    return null;
  }
  function balance(log, date, cfg) {
    cfg = cfg || defaultCfg();
    const week = redeemableWeek(date);
    if (week === null) return 0;
    let used = 0;
    (log.redemptions || []).forEach((r) => {
      if (r && r.week === week && Number.isFinite(r.used) && r.used > 0) used += r.used;
    });
    return Math.max(0, weekEarned(log, week, cfg) - used);
  }
  function weekSoFar(log, date, cfg) {
    return weekEarned(log, weekStart(date), cfg || defaultCfg());
  }
  function streak(log, date, cfg) {
    cfg = cfg || defaultCfg();
    let d = date, n = 0;
    while (d >= cfg.launchDate) {
      if (isScoringDay(d, cfg)) {
        if (dayPassed(log, d, cfg)) n++;
        else if (d !== date) break; // today may still be in progress; any other missed weekday ends the streak
      }
      d = addDays(d, -1);               // weekends neither count nor break the streak
    }
    return n;
  }

  // ---- parent actions (copy-on-write) ----
  function clone(log) { return structuredClone(log); }
  function redeem(log, date, minutes, cfg) {
    cfg = cfg || defaultCfg();
    const week = redeemableWeek(date);
    if (week === null) throw new RangeError("not a redeem day");
    if (!Number.isInteger(minutes) || minutes <= 0) throw new RangeError("bad minutes");
    if (minutes > balance(log, date, cfg)) throw new RangeError("over balance");
    const now = new Date();
    const at = date + "T" + pad(now.getHours()) + ":" + pad(now.getMinutes());
    const out = clone(log);
    out.redemptions = out.redemptions || [];
    out.redemptions.push({ week: week, used: minutes, at: at });
    return out;
  }
  function fixSelf(log, date, subject, self) {
    const out = clone(log);
    const e = out.days && out.days[date] && out.days[date][subject];
    if (!e) throw new RangeError("no such entry");
    e.self = self;
    return out;
  }
  function addDone(log, date, subject) {
    const out = clone(log);
    out.days = out.days || {};
    out.days[date] = out.days[date] || {};
    if (!out.days[date][subject]) {
      out.days[date][subject] = { at: date + "T00:00", source: "parent", self: false };
    }
    return out;
  }
  function removeDone(log, date, subject) {
    const out = clone(log);
    if (out.days && out.days[date]) {
      delete out.days[date][subject];
      if (Object.keys(out.days[date]).length === 0) delete out.days[date];
    }
    return out;
  }
  function exportBackup(log) { return JSON.stringify(log, null, 2); }
  function importBackup(text) {
    let o;
    try { o = JSON.parse(text); } catch (e) { throw new RangeError("not JSON"); }
    if (!o || typeof o !== "object" || o.version !== 1) throw new RangeError("bad version");
    if (!o.days || typeof o.days !== "object" || Array.isArray(o.days)) throw new RangeError("bad days");
    if (!Array.isArray(o.redemptions)) throw new RangeError("bad redemptions");
    o.redemptions.forEach((r) => {
      if (!r || typeof r.week !== "string" || typeof r.used !== "number" ||
          !Number.isFinite(r.used) || r.used < 0) throw new RangeError("bad redemption");
    });
    return o;
  }

  const api = {
    addDays, weekStart, weekDays,
    dayPassed, dayEarned, isScoringDay,
    weekEarned, redeemableWeek, balance, weekSoFar, streak,
    redeem, fixSelf, addDone, removeDone, exportBackup, importBackup,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PassRules = api;
})(typeof window !== "undefined" ? window : globalThis);
