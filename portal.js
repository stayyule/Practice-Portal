/* Student portal: practice pass, today's three cards, parent mode.
   Student text is English, parent mode is Chinese. DOM is built with textContent (no innerHTML with data). */
(function () {
  "use strict";

  var PL = window.PracticeLog, R = window.PassRules, CFG = window.PassConfig, PC = window.PortalCards;
  var BASE = "https://stayyule.github.io/";
  var SITES = {
    math: { name: "Math", index: BASE + "Math-Practice/sets/index.json", mode: "practice" },
    phonics: { name: "Phonics", index: BASE + "Phonics-Practice/sets/index.json", mode: "read-aloud" },
    piano: { name: "Piano" },
  };
  var SUBJECTS = ["math", "phonics", "piano"];
  var SUBJECT_ZH = { math: "数学", phonics: "拼读", piano: "钢琴" };

  function el(tag, props, kids) {
    var n = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      if (k === "text") n.textContent = props[k];
      else if (k === "class") n.className = props[k];
      else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), props[k]);
      else n.setAttribute(k, props[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }

  // ---- date (the ?today override is for local checking only) ----
  function currentDate() {
    var h = location.hostname;
    if (h === "localhost" || h === "127.0.0.1") {
      var m = /[?&]today=(\d{4}-\d{2}-\d{2})(?:&|$)/.exec(location.search);
      if (m) return m[1];
    }
    return PL.today();
  }
  var TODAY = currentDate();
  function dow(date) { var p = date.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]).getDay(); }

  var log = PL.load();
  function reload() { log = PL.load(); }

  // ---- cards ----
  var cardState = { math: { s: "loading" }, phonics: { s: "loading" }, piano: { s: "ok", card: PC.pianoCard() } };

  // a reading round finished on this device (the reading page keeps its progress in ph:<setId>, same origin)
  function readDone(id) {
    try { var s = JSON.parse(localStorage.getItem("ph:" + id) || "null"); return !!(s && s.done); } catch (e) { return false; }
  }

  function fetchIndex(subject) {
    cardState[subject] = { s: "loading" };
    renderCards();
    var timer = null, ctl = typeof AbortController === "function" ? new AbortController() : null;
    if (ctl) timer = setTimeout(function () { ctl.abort(); }, 10000);
    fetch(SITES[subject].index, ctl ? { signal: ctl.signal } : undefined)
      .then(function (r) { if (r.status === 404) return null; if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (idx) { cardState[subject] = { s: "ok", card: idx === null ? { kind: "none" } : PC.pickCard(idx, TODAY, SITES[subject].mode, subject === "phonics" ? readDone : undefined) }; })
      .catch(function () { cardState[subject] = { s: "fail" }; })
      .then(function () { if (timer) clearTimeout(timer); renderCards(); });
  }

  function cardHref(subject, card) {
    if (!card) return null;
    if (subject === "piano") return BASE + "Piano-Practice/";
    if (card.kind === "none" || !card.setId) return null; // missing or empty setId counts as none
    var id = encodeURIComponent(card.setId);
    if (subject === "math") return BASE + "Math-Practice/app/#/self/" + id + "/" + (card.seed ? encodeURIComponent(card.seed) : "-");
    return BASE + "Phonics-Practice/read/#/set/" + id;
  }

  function doneToday(subject) {
    var d = log.days && log.days[TODAY];
    return !!(d && d[subject]);
  }

  function renderCards() {
    var box = document.getElementById("cards");
    clear(box);
    var doneCount = 0;
    SUBJECTS.forEach(function (s) {
      var done = doneToday(s);
      if (done) doneCount++;
      var st = cardState[s];
      var kids = [el("h2", { text: SITES[s].name }), el("div", { class: "status", text: done ? "Done" : "Not started" })];
      if (st.s === "loading") {
        kids.push(el("div", { class: "status", text: "Loading..." }));
      } else if (st.s === "fail") {
        kids.push(el("div", { class: "status", text: "Could not load" }));
        kids.push(el("button", { class: "btn alt", type: "button", text: "Retry", onclick: function () { fetchIndex(s); } }));
      } else {
        var href = cardHref(s, st.card);
        if (href) kids.push(el("a", { class: "btn", href: href, text: done ? (s === "math" && st.card && st.card.kind !== "none" ? "See result" : "Practice again") : "Start" }));
        else kids.push(el("span", { class: "btn off", text: "Coming soon" }));
      }
      box.appendChild(el("article", { class: "card" + (done ? " done" : ""), "data-subject": s }, kids));
    });
    var prog = document.getElementById("progress");
    if (!prog) { prog = el("p", { id: "progress", class: "progress" }); box.parentNode.insertBefore(prog, box.nextSibling); }
    var weekend = dow(TODAY) === 0 || dow(TODAY) === 6;
    prog.textContent = Math.min(doneCount, CFG.needSubjects) + " / " + CFG.needSubjects + (doneCount >= 3 ? " - All three! Bonus time!" : doneCount >= CFG.needSubjects ? " - Great job today! Do the third one for bonus time." : "") + (weekend ? " (weekend: just for fun, no game time)" : "");
  }

  // ---- header ----
  function renderPass() {
    var box = document.getElementById("pass");
    clear(box);
    var so = 0, st = 0, bal = 0;
    try { so = R.weekSoFar(log, TODAY); st = R.streak(log, TODAY); bal = R.balance(log, TODAY); } catch (e) { /* show zeros */ }
    box.appendChild(el("div", { class: "big", text: so + " / " + CFG.weekCap + " min" }));
    box.appendChild(el("div", { class: "sub", text: "Streak: " + st + (st === 1 ? " day" : " days") }));
    var w = dow(TODAY);
    if (w === 6 || w === 0) {
      box.appendChild(el("div", { class: "bal", text: "Game time to use: " + bal + " min (expires Sunday night)" }));
    }
  }

  // ---- rules and stats (shown to the student) ----
  function renderRules() {
    var box = document.getElementById("rules");
    clear(box);
    box.appendChild(el("h2", { text: "How game time works" }));
    var items = [
      "Do any " + CFG.needSubjects + " of Math, Phonics and Piano on a day: +" + CFG.dayPass + " min.",
      "Start all of them on your own, with no reminder: +" + CFG.selfBonus + " min more that day.",
      "Do all 3 in one day: +" + CFG.allThreeBonus + " min more that day.",
      "Pass all 5 days, Monday to Friday: +" + CFG.weekBonus + " min bonus.",
      "The most you can earn in one week is " + CFG.weekCap + " min.",
      "Saturday and Sunday are for using your game time. Practice then is just for fun and does not earn more.",
      "Game time does not carry over: what is left is gone after Sunday.",
    ];
    box.appendChild(el("ul", null, items.map(function (t) { return el("li", { text: t }); })));
  }

  function renderStats() {
    var box = document.getElementById("stats");
    clear(box);
    box.appendChild(el("h2", { text: "My weeks" }));
    var rows = [], start = R.weekStart(TODAY);
    for (var i = 0; i < 4; i++) {
      var ws = R.addDays(start, -7 * i), passed = 0, counted = 0;
      R.weekDays(ws).forEach(function (d) {
        if (!R.isScoringDay(d) || d > TODAY) return;
        counted++;
        if (R.dayPassed(log, d)) passed++;
      });
      if (counted === 0) continue;
      var earned = R.weekEarned(log, ws);
      rows.push(el("tr", null, [
        el("td", { text: R.addDays(ws, 2).slice(5) + " to " + R.addDays(ws, 6).slice(5) + (i === 0 ? " (this week)" : "") }),
        el("td", { text: passed + " / " + counted + " days" }),
        el("td", { text: earned + " min" }),
      ]));
    }
    if (!rows.length) { box.appendChild(el("p", { class: "hint", text: "Your first week starts " + CFG.launchDate + "." })); return; }
    box.appendChild(el("table", null, [el("tr", null, ["Week", "Days passed", "Game time earned"].map(function (t) { return el("th", { text: t }); }))].concat(rows)));
  }

  function renderAll() { renderPass(); renderCards(); renderStats(); if (parentOpen) renderParent(); }

  // ---- parent mode (Chinese) ----
  var parentOpen = false;
  var panel = function () { return document.getElementById("parent"); };

  function persist(next, msgBox) {
    if (!PL.save(next)) { say(msgBox, "保存失败：浏览器不让写入存储。", true); return false; }
    log = next;
    return true;
  }
  function say(box, text, bad) {
    if (!box) return;
    box.textContent = text;
    box.className = bad ? "msg" : "msg ok";
  }
  function openParent() {
    reload();
    parentOpen = true;
    renderParent();
  }
  function closeParent() { parentOpen = false; var p = panel(); p.hidden = true; clear(p); }

  function weekTable() {
    var rows = [];
    var start = R.weekStart(TODAY);
    for (var i = 0; i < 4; i++) {
      var ws = R.addDays(start, -7 * i), days = R.weekDays(ws), passed = 0, own = 0, selfN = 0, marks = [];
      days.forEach(function (d) {
        var de = log.days[d] || {};
        marks.push(SUBJECTS.map(function (k) { return de[k] ? SUBJECT_ZH[k].charAt(0) : "·"; }).join(""));
        if (R.isScoringDay(d) && R.dayPassed(log, d)) passed++;
        var e = log.days[d] || {};
        Object.keys(e).forEach(function (k) {
          if (e[k] && e[k].source !== "class") { own++; if (e[k].self === true) selfN++; }
        });
      });
      rows.push(el("tr", null, [
        el("td", { text: ws + " ~ " + days[6] }),
        el("td", { text: String(passed) + " / 5" }),
        el("td", { text: marks.join(" ") }),
        el("td", { text: R.weekEarned(log, ws) + " 分钟" }),
        el("td", { text: own ? Math.round(100 * selfN / own) + "%（" + selfN + "/" + own + "）" : "-" }),
      ]));
    }
    return el("table", null, [
      el("tr", null, ["周（周六到周五）", "达标天数", "每天（数拼琴，周六起）", "赚到", "自己开始占比"].map(function (t) { return el("th", { text: t }); })),
    ].concat(rows));
  }

  function renderParent() {
    var p = panel();
    p.hidden = false;
    clear(p);
    var msg = el("div", { class: "msg" });
    function act(fn) {
      return function () {
        try { fn(); } catch (e) { say(msg, "出错了：" + (e && e.message || e), true); }
      };
    }
    function applyEdit(next) { if (persist(next, msg)) renderAll(); }

    p.appendChild(el("h3", { text: "家长模式" }));
    p.appendChild(msg);

    // redeem
    var bal = R.balance(log, TODAY), w = dow(TODAY);
    p.appendChild(el("h3", { text: "兑换游戏时间" }));
    if (w === 6 || w === 0) {
      var mins = el("input", { type: "number", min: "1", max: String(Math.max(bal, 1)), step: "1", inputmode: "numeric", "aria-label": "分钟" });
      p.appendChild(el("div", { class: "hint", text: "现在可兑换 " + bal + " 分钟（周日 23:59 作废）。" }));
      p.appendChild(el("div", { class: "row" }, [mins, el("span", { text: "分钟" }),
        el("button", { type: "button", text: "兑换", onclick: act(function () {
          var n = Number(mins.value);
          if (!Number.isInteger(n) || n <= 0) throw new Error("请输入正整数分钟");
          if (n > bal) throw new Error("超过可用的 " + bal + " 分钟");
          applyEdit(R.redeem(log, TODAY, n));
        }) })]));
    } else {
      p.appendChild(el("div", { class: "hint", text: "只有周六、周日可以兑换。" }));
    }

    // edit last 8 days
    p.appendChild(el("h3", { text: "修正记录（上一周和本周）" }));
    p.appendChild(el("div", { class: "hint", text: "补记的完成不计“自己开始”的 +5，需要时请再点“改为自己开始”。" }));
    var editDates = [];
    for (var ed = TODAY, lim = R.addDays(R.weekStart(TODAY), -7); ed >= lim; ed = R.addDays(ed, -1)) editDates.push(ed);
    for (var i = 0; i < editDates.length; i++) {
      (function (date) {
        var row = el("div", { class: "row" }, [el("strong", { text: date })]);
        SUBJECTS.forEach(function (s) {
          var e = log.days[date] && log.days[date][s];
          if (!e) {
            row.appendChild(el("button", { type: "button", class: "alt", text: "补记" + SUBJECT_ZH[s], onclick: act(function () { applyEdit(R.addDone(log, date, s)); }) }));
          } else {
            var label = SUBJECT_ZH[s] + (e.self === true ? "（自己）" : e.self === false ? "（提醒）" : "（上课）");
            row.appendChild(el("span", { text: label }));
            if (e.self !== null) row.appendChild(el("button", { type: "button", class: "alt", text: "改为" + (e.self ? "提醒" : "自己"),
              onclick: act(function () { applyEdit(R.fixSelf(log, date, s, !e.self)); }) }));
            row.appendChild(el("button", { type: "button", class: "danger", text: "删除",
              onclick: act(function () { if (confirm("删除 " + date + " 的" + SUBJECT_ZH[s] + "完成记录？")) applyEdit(R.removeDone(log, date, s)); }) }));
          }
        });
        p.appendChild(row);
      })(editDates[i]);
    }

    // backup
    p.appendChild(el("h3", { text: "备份" }));
    var file = el("input", { type: "file", accept: "application/json,.json" });
    p.appendChild(el("div", { class: "row" }, [
      el("button", { type: "button", text: "导出备份", onclick: act(function () {
        var blob = new Blob([R.exportBackup(log)], { type: "application/json" });
        var a = el("a", { href: URL.createObjectURL(blob), download: "practice-log-" + TODAY + ".json" });
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      }) }),
    ]));
    p.appendChild(el("div", { class: "row" }, [file,
      el("button", { type: "button", class: "alt", text: "从备份恢复", onclick: act(function () {
        var f = file.files && file.files[0];
        if (!f) throw new Error("先选一个备份文件");
        var rd = new FileReader();
        rd.onload = function () {
          try {
            var imported = R.importBackup(String(rd.result));
            if (!confirm("用这个备份替换现在的全部记录？（现在的记录会被覆盖）")) return;
            if (persist(imported, msg)) { renderAll(); say(msg, "已恢复。", false); }
          } catch (e) { say(msg, "备份文件不能用：" + (e && e.message || e), true); }
        };
        rd.onerror = function () { say(msg, "读不了这个文件。", true); };
        rd.readAsText(f);
      }) })]));

    // last 4 weeks
    p.appendChild(el("h3", { text: "最近 4 周" }));
    p.appendChild(weekTable());
    p.appendChild(el("div", { class: "row" }, [el("button", { type: "button", class: "alt", text: "退出家长模式", onclick: closeParent })]));
  }

  // ---- start ----
  function start() {
    document.getElementById("parent-btn").addEventListener("click", function () {
      try { if (parentOpen) closeParent(); else openParent(); } catch (e) { /* keep the page alive */ }
    });
    document.getElementById("link-daily").addEventListener("click", function (ev) {
      ev.preventDefault();
      document.getElementById("cards").scrollIntoView({ behavior: "smooth" });
    });
    renderPass();
    renderCards();
    renderRules();
    renderStats();
    fetchIndex("math");
    fetchIndex("phonics");
    // Back from a card (page cache) or a tab left open overnight: show current data, not the load-time snapshot.
    function refreshNow() {
      var d = currentDate(), changed = d !== TODAY;
      TODAY = d;
      reload();
      renderAll();
      if (changed) { fetchIndex("math"); fetchIndex("phonics"); }
    }
    window.addEventListener("pageshow", refreshNow);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") refreshNow(); });
  }
  start();
})();
