/* The test tracker. Results live in this browser's localStorage and in the files a tester exports; nothing is sent anywhere. */
(function () {
  "use strict";
  var app = document.getElementById("t-app");
  if (!app) return;
  var KEY = "jk-webbook-test-v1";
  var NAMES = { nt: ["Not tested", "পরীক্ষা হয়নি"], pass: ["Pass", "পাস"], fail: ["Fail", "ফেল"], cant: ["Cannot test", "পরীক্ষা করা গেল না"] };
  var HEAD = ["id", "group", "function", "status", "tester", "device", "date", "note", "record", "testers_disagree"];
  var BN = "০১২৩৪৫৬৭৮৯";
  function bn(n) { return String(n).replace(/\d/g, function (d) { return BN.charAt(d); }); }
  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  /* English and Bangla side by side; the page's language switch hides one. Text only, never HTML. */
  function say(node, en, b) {
    node.textContent = "";
    var a = el("span", "en", en); a.lang = "en";
    var s = el("span", "sep", " · "); s.setAttribute("aria-hidden", "true");
    var c = el("span", "bn", b); c.lang = "bn";
    node.appendChild(a); node.appendChild(s); node.appendChild(c);
    return node;
  }

  var cards = all(".tcard");
  var byId = {};
  cards.forEach(function (c) { byId[c.getAttribute("data-id")] = c; });

  /* ---------- storage ---------- */
  function newTid() { return "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function clip(v, n) { return typeof v === "string" ? v.slice(0, n) : ""; }
  function clean(r) {
    if (!r || typeof r !== "object" || !NAMES.hasOwnProperty(r.status)) return null;
    var t = Date.parse(r.at);
    var rec = { by: clip(r.by, 200), status: r.status, note: clip(r.note, 4000), tester: clip(r.tester, 60), device: clip(r.device, 80), at: new Date(isNaN(t) ? 0 : t).toISOString() };
    if (!rec.by) rec.by = "file|" + rec.tester.trim().toLowerCase();
    return rec;
  }
  var storageBroken = false;
  function read() {
    var s = { v: 1, tid: newTid(), tester: "", device: "", results: {} };
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || "null");
      if (raw && typeof raw === "object") {
        s.tid = clip(raw.tid, 40) || s.tid; s.tester = clip(raw.tester, 60); s.device = clip(raw.device, 80);
        Object.keys(raw.results || {}).forEach(function (id) {
          var list = (Array.isArray(raw.results[id]) ? raw.results[id] : []).map(clean).filter(Boolean);
          if (byId[id] && list.length) s.results[id] = list;
        });
      }
    } catch (e) { storageBroken = true; }
    return s;
  }
  var state = read();
  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { msg("This browser will not save. Export your results to a file before closing.", "এই ব্রাউজার ফল রাখছে না। বন্ধ করার আগে ফল ফাইলে নামান।", true); }
  }
  function msg(en, b, bad) {
    var m = $("t-msg");
    say(m, en, b);
    m.className = "tmsg show" + (bad ? " bad" : "");
  }

  /* ---------- records ---------- */
  function myKey() { return state.tid + "|" + state.tester.trim().toLowerCase(); }
  function records(id) { return state.results[id] || []; }
  function newestFirst(list) { return list.slice().sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; }); }
  function shown(id) { return newestFirst(records(id).filter(function (r) { return r.status !== "nt"; }))[0] || null; }
  function status(id) { var r = shown(id); return r ? r.status : "nt"; }
  function clash(id) {
    var seen = {};
    records(id).forEach(function (r) { if (r.status !== "nt") seen[r.status] = 1; });
    return Object.keys(seen).length > 1;
  }
  function mine(id) { var k = myKey(); return records(id).filter(function (r) { return r.by === k; })[0] || null; }
  function needName(card) {
    if (state.tester.trim()) return false;
    msg("Write your name first, then mark the result.", "আগে আপনার নাম লিখুন, তারপর ফল দিন।", true);
    var n = $("t-name");
    n.scrollIntoView({ block: "center" });
    n.focus({ preventScroll: true });
    if (card) n.setAttribute("data-back", card.id);
    return true;
  }
  function setMine(id, change) {
    var r = mine(id);
    if (!r) { r = { by: myKey(), status: "nt", note: "" }; (state.results[id] = records(id).slice()).push(r); }
    Object.keys(change).forEach(function (k) { r[k] = change[k]; });
    r.tester = state.tester.trim(); r.device = state.device.trim(); r.at = new Date().toISOString();
    if (r.status === "nt" && !r.note) {
      state.results[id] = records(id).filter(function (x) { return x !== r; });
      if (!state.results[id].length) delete state.results[id];
    }
    write();
  }

  /* ---------- drawing ---------- */
  /* The date on the tester's own calendar, not the UTC one. */
  function day(iso) {
    var d = new Date(iso);
    function two(n) { return (n < 10 ? "0" : "") + n; }
    return iso.slice(0, 4) === "1970" || isNaN(d.getTime()) ? "?" : d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
  }
  function by(r) { return [r.tester || "?", r.device, day(r.at)].filter(Boolean).join(", "); }
  function draw(card, keepNote) {
    var id = card.getAttribute("data-id");
    var s = status(id), top = shown(id), own = mine(id), disagree = clash(id);
    card.setAttribute("data-result", s);
    card.setAttribute("data-clash", disagree ? "1" : "0");
    var badge = card.querySelector(".tbadge");
    badge.setAttribute("data-s", s);
    say(badge, NAMES[s][0] + (disagree ? " (testers disagree)" : ""), NAMES[s][1] + (disagree ? " (ফল আলাদা)" : ""));
    all(".tres button", card).forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-v") === s ? "true" : "false"); });
    var who = card.querySelector(".twho");
    if (top) say(who, "Shown result by " + by(top), "দেখানো ফল দিয়েছেন " + by(top)); else who.textContent = "";
    var area = card.querySelector("textarea");
    var note = own ? own.note : "";
    if (!keepNote && area.value !== note) area.value = note;
    var printed = records(id).filter(function (r) { return r.note || r.status !== "nt"; });
    card.querySelector(".tnote-print").textContent = newestFirst(printed).map(function (r) { return NAMES[r.status][0] + " (" + by(r) + ")" + (r.note ? ": " + r.note : ""); }).join("\n");
    var others = card.querySelector(".tothers");
    var list = newestFirst(records(id).filter(function (r) { return r !== own; }));
    others.textContent = "";
    others.hidden = !list.length;
    if (!list.length) return;
    others.appendChild(say(el("p", "lbl"), "Results from other testers", "অন্য পরীক্ষকদের ফল"));
    var ul = el("ul");
    list.forEach(function (r) {
      var li = el("li");
      li.appendChild(say(el("strong"), NAMES[r.status][0], NAMES[r.status][1]));
      li.appendChild(document.createTextNode(" (" + by(r) + ")" + (r.note ? ": " + r.note : "")));
      ul.appendChild(li);
    });
    others.appendChild(ul);
  }

  function progress() {
    var total = { pass: 0, fail: 0, cant: 0, nt: 0, all: cards.length, clash: 0 }, groups = {};
    cards.forEach(function (c) {
      var id = c.getAttribute("data-id"), g = c.getAttribute("data-grp"), s = status(id);
      groups[g] = groups[g] || { pass: 0, fail: 0, cant: 0, nt: 0, all: 0 };
      groups[g][s]++; groups[g].all++; total[s]++;
      if (clash(id)) total.clash++;
    });
    var done = total.all - total.nt;
    say($("t-sum"),
      "Marked " + done + " of " + total.all + ". Pass " + total.pass + ", Fail " + total.fail + ", Cannot test " + total.cant + ", Not tested " + total.nt + ", testers disagree " + total.clash + ".",
      bn(total.all) + "টির মধ্যে " + bn(done) + "টিতে ফল দেওয়া হয়েছে। পাস " + bn(total.pass) + ", ফেল " + bn(total.fail) + ", পরীক্ষা করা গেল না " + bn(total.cant) + ", বাকি " + bn(total.nt) + ", ফল আলাদা " + bn(total.clash) + "।");
    all(".tbar i", app).forEach(function (i) { i.style.width = (100 * total[i.getAttribute("data-s")] / total.all) + "%"; });
    all(".tgroups tbody tr", app).forEach(function (tr) {
      var g = groups[tr.getAttribute("data-g")];
      all("td", tr).forEach(function (td) { var k = td.getAttribute("data-c"); say(td, String(g[k]), bn(g[k])); td.classList.add("num2"); });
    });
  }

  /* Filtering is applied when a filter changes, not on every mark, so a card does not vanish while its note is being written. */
  function filter() {
    var fs = $("t-fs").value, fr = $("t-fr").value, fg = $("t-fg").value, n = 0;
    cards.forEach(function (c) {
      var ok = (fs === "all" || (fs === "clash" ? c.getAttribute("data-clash") === "1" : c.getAttribute("data-result") === fs)) &&
        (fr === "all" || (" " + c.getAttribute("data-who") + " ").indexOf(" " + fr + " ") >= 0) &&
        (fg === "all" || c.getAttribute("data-grp") === fg);
      c.hidden = !ok;
      if (ok) n++;
    });
    all(".tgroup").forEach(function (g) { g.hidden = !g.querySelector(".tcard:not([hidden])"); });
    say($("t-shown"), "Showing " + n + " of " + cards.length + " tests", bn(cards.length) + "টির মধ্যে " + bn(n) + "টি পরীক্ষা দেখানো হচ্ছে");
  }
  function drawAll() { cards.forEach(function (c) { draw(c); }); progress(); filter(); }

  /* ---------- marking ---------- */
  $("testing").addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest(".tres button") : null;
    if (!b) return;
    var card = b.closest(".tcard");
    if (needName(card)) return;
    setMine(card.getAttribute("data-id"), { status: b.getAttribute("data-v") });
    draw(card);
    progress();
  });
  $("testing").addEventListener("focusin", function (e) {
    if (e.target.tagName === "TEXTAREA") needName(e.target.closest(".tcard"));
  });
  $("testing").addEventListener("input", function (e) {
    if (e.target.tagName !== "TEXTAREA" || !state.tester.trim()) return;
    var card = e.target.closest(".tcard"), id = card.getAttribute("data-id");
    var change = { note: e.target.value };
    /* A first note on someone else's result keeps that result, so the newer note does not look like "not tested". */
    if (!mine(id)) change.status = "nt";
    setMine(id, change);
    draw(card, true);
  });

  var nameBox = $("t-name"), deviceBox = $("t-device");
  nameBox.value = state.tester;
  deviceBox.value = state.device;
  /* Renaming yourself keeps the results you already marked in this browser as yours. */
  nameBox.addEventListener("change", function () {
    var before = myKey(), name = nameBox.value.trim();
    var had = state.tester.trim();
    state.tester = name;
    if (had && name && had.toLowerCase() !== name.toLowerCase() &&
        window.confirm("Are you the same person as \"" + had + "\"? OK: move those results to the new name. Cancel: a different tester is using this browser.\nআপনি কি একই ব্যক্তি? OK: আগের ফল নতুন নামে যাবে। Cancel: অন্য পরীক্ষক।")) {
      Object.keys(state.results).forEach(function (id) {
        state.results[id].forEach(function (r) { if (r.by === before) { r.by = myKey(); r.tester = name; } });
      });
    }
    write();
    drawAll();
    if (name) { $("t-msg").className = "tmsg"; }
  });
  deviceBox.addEventListener("change", function () { state.device = deviceBox.value.trim(); write(); });

  ["t-fs", "t-fr", "t-fg"].forEach(function (id) { $(id).addEventListener("change", filter); });
  $("t-open").addEventListener("click", function () { cards.forEach(function (c) { if (!c.hidden) c.open = true; }); });
  $("t-close").addEventListener("click", function () { cards.forEach(function (c) { c.open = false; }); });

  /* ---------- export ---------- */
  function download(name, type, text) {
    var a = el("a");
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  }
  function fileName(ext) {
    var who = state.tester.trim().replace(/[^0-9A-Za-zঀ-৿]+/g, "-").replace(/^-+|-+$/g, "") || "tester";
    return "jonokotha-test-" + who + "-" + day(new Date().toISOString()) + "." + ext;
  }
  function cell(v) {
    v = String(v);
    if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; /* a spreadsheet must not read a note as a formula */
    return "\"" + v.replace(/"/g, "\"\"") + "\"";
  }
  $("t-export").addEventListener("click", function () {
    download(fileName("json"), "application/json", JSON.stringify({ app: "jonokotha-webbook-test", v: 1, exported: new Date().toISOString(), tester: state.tester, device: state.device, results: state.results }, null, 1));
    msg("Results file made. Look in your downloads.", "ফলের ফাইল তৈরি হয়েছে। ডাউনলোডে দেখুন।");
  });
  $("t-csv").addEventListener("click", function () {
    var rows = [HEAD];
    cards.forEach(function (c) {
      var id = c.getAttribute("data-id"), g = c.getAttribute("data-grp");
      var name = c.querySelector("summary .tname .en").textContent;
      var d = clash(id) ? "yes" : "";
      var list = newestFirst(records(id));
      if (!list.length) rows.push([id, g, name, NAMES.nt[0], "", "", "", "", "", ""]);
      list.forEach(function (r) { rows.push([id, g, name, NAMES[r.status][0], r.tester, r.device, r.at, r.note, r.by, d]); });
    });
    download(fileName("csv"), "text/csv;charset=utf-8", "﻿" + rows.map(function (r) { return r.map(cell).join(","); }).join("\r\n") + "\r\n");
    msg("Spreadsheet file made. Look in your downloads.", "স্প্রেডশিটের ফাইল তৈরি হয়েছে। ডাউনলোডে দেখুন।");
  });

  /* ---------- import and merge ---------- */
  function parseCsv(text) {
    var rows = [], row = [], v = "", q = false, i = 0, ch;
    var first = text.split(/\r?\n/)[0];
    var sep = first.indexOf(",") < 0 && first.indexOf(";") >= 0 ? ";" : first.indexOf(",") < 0 && first.indexOf("\t") >= 0 ? "\t" : ",";
    for (; i < text.length; i++) {
      ch = text.charAt(i);
      if (q) {
        if (ch !== "\"") v += ch;
        else if (text.charAt(i + 1) === "\"") { v += "\""; i++; }
        else q = false;
      } else if (ch === "\"" && v === "") q = true;
      else if (ch === sep) { row.push(v); v = ""; }
      else if (ch === "\n") { row.push(v); rows.push(row); row = []; v = ""; }
      else if (ch !== "\r") v += ch;
    }
    if (v !== "" || row.length) { row.push(v); rows.push(row); }
    return rows;
  }
  /* A file becomes a list of [id, record]. */
  function fromFile(text) {
    text = text.replace(/^﻿/, "");
    var out = [];
    if (/^\s*\{/.test(text)) {
      var data = JSON.parse(text);
      if (!data || data.app !== "jonokotha-webbook-test" || !data.results) throw new Error("not a results file");
      Object.keys(data.results).forEach(function (id) {
        (Array.isArray(data.results[id]) ? data.results[id] : []).forEach(function (r) { out.push([id, clean(r)]); });
      });
      return out;
    }
    var rows = parseCsv(text);
    var head = (rows.shift() || []).map(function (h) { return h.trim().toLowerCase(); });
    if (head.indexOf("id") < 0 || head.indexOf("status") < 0) throw new Error("not a results file");
    rows.forEach(function (row) {
      function get(n) { var x = row[head.indexOf(n)] || ""; return /^'[=+\-@\t\r]/.test(x) ? x.slice(1) : x; }
      var word = get("status").trim().toLowerCase();
      var st = Object.keys(NAMES).filter(function (k) { return k === word || NAMES[k][0].toLowerCase() === word || NAMES[k][1] === word; })[0];
      if (!get("id").trim()) return;
      if (st === "nt" && !get("note") && !get("tester")) return;
      out.push([get("id").trim(), st ? clean({ by: get("record"), status: st, note: get("note"), tester: get("tester"), device: get("device"), at: get("date") }) : null]);
    });
    return out;
  }
  function same(a, b) { return a.status === b.status && a.note === b.note && a.tester === b.tester && a.device === b.device; }
  function merge(items, n) {
    items.forEach(function (pair) {
      var id = pair[0], rec = pair[1];
      if (!byId[id] || !rec) { n.bad++; return; }
      var list = state.results[id] || (state.results[id] = []);
      var i = -1;
      list.forEach(function (r, k) { if (r.by === rec.by) i = k; });
      if (i < 0) { list.push(rec); n.added++; }
      else if (same(list[i], rec)) { n.same++; if (rec.at > list[i].at) list[i] = rec; }
      else if (rec.at > list[i].at) { list[i] = rec; n.newer++; }
      else if (rec.at < list[i].at) n.older++;
      else { /* same time, different content (edited in a spreadsheet): keep both so someone can see it */
        rec.by = rec.by + "#" + rec.status + rec.note.length;
        if (!list.some(function (r) { return r.by === rec.by; })) { list.push(rec); n.added++; } else n.same++;
      }
    });
  }
  $("t-import").addEventListener("click", function () { $("t-file").click(); });
  $("t-file").addEventListener("change", function () {
    var files = Array.prototype.slice.call($("t-file").files);
    var n = { added: 0, newer: 0, older: 0, same: 0, bad: 0 }, failed = [];
    Promise.all(files.map(function (f) {
      return f.text().then(function (t) { return { name: f.name, items: fromFile(t) }; }).catch(function () { return { name: f.name, items: null }; });
    })).then(function (read) {
      read.forEach(function (r) { if (r.items) merge(r.items, n); else failed.push(r.name); });
      write();
      drawAll();
      var clashes = cards.filter(function (c) { return clash(c.getAttribute("data-id")); }).length;
      var bad = failed.length ? " " + failed.join(", ") : "";
      msg(
        "Imported " + (files.length - failed.length) + " of " + files.length + " files: " + n.added + " added, " + n.newer + " replaced by a newer result, " + n.older + " older results of the same tester not used, " + n.same + " already here, " + n.bad + " rows not understood." + (failed.length ? " Could not read:" + bad + "." : "") + " Testers disagree on " + clashes + " functions (use the Result filter).",
        bn(files.length) + "টির মধ্যে " + bn(files.length - failed.length) + "টি ফাইল যোগ হয়েছে: নতুন " + bn(n.added) + ", নতুন তারিখের ফলে বদল " + bn(n.newer) + ", একই পরীক্ষকের পুরোনো ফল বাদ " + bn(n.older) + ", আগে থেকেই ছিল " + bn(n.same) + ", বোঝা যায়নি " + bn(n.bad) + "।" + (failed.length ? " পড়া যায়নি:" + bad + "।" : "") + " " + bn(clashes) + "টি সুবিধায় পরীক্ষকদের ফল আলাদা।",
        failed.length > 0 || n.bad > 0);
      $("t-file").value = "";
    });
  });

  $("t-reset").addEventListener("click", function () {
    if (!window.confirm("Delete ALL test results saved in this browser, from every tester? Export first if you need them.\nএই ব্রাউজারের সব পরীক্ষার ফল মুছবেন? দরকার হলে আগে ফাইলে নামান।")) return;
    state.results = {};
    write();
    drawAll();
    msg("All results were deleted from this browser.", "এই ব্রাউজারের সব ফল মুছে ফেলা হয়েছে।");
  });

  /* ---------- printing and links ---------- */
  var reopen = [];
  window.addEventListener("beforeprint", function () {
    reopen = cards.filter(function (c) { return !c.open; });
    reopen.forEach(function (c) { c.open = true; });
  });
  window.addEventListener("afterprint", function () {
    reopen.forEach(function (c) { c.open = false; });
    document.body.classList.remove("print-tests");
  });
  $("t-print").addEventListener("click", function () {
    document.body.classList.add("print-tests");
    window.print();
  });
  function openFromHash() {
    var c = location.hash.indexOf("#t-") === 0 ? byId[location.hash.slice(3)] : null;
    if (!c) return;
    c.hidden = false;
    c.closest(".tgroup").hidden = false;
    c.open = true;
    c.scrollIntoView();
  }
  window.addEventListener("hashchange", openFromHash);
  window.addEventListener("storage", function (e) { if (e.key === KEY) { state = read(); nameBox.value = state.tester; deviceBox.value = state.device; drawAll(); } });

  drawAll();
  write();
  openFromHash();
  if (storageBroken) msg("Saved results could not be read in this browser.", "এই ব্রাউজারে রাখা ফল পড়া যায়নি।", true);
})();
