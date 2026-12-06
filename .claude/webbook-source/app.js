(function () {
  "use strict";
  var root = document.documentElement;
  var body = document.body;
  var LANGS = ["both", "en", "bn"];
  var FILTERS = ["all", "built", "partial", "planned"];
  var BN = "০১২৩৪৫৬৭৮৯";
  function bn(n) { return String(n).replace(/\d/g, function (d) { return BN.charAt(d); }); }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage may be blocked */ } }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  var entries = all(".entry");
  var total = entries.length;

  function updateLive(announce) {
    var f = body.getAttribute("data-filter");
    var shown = entries.filter(function (e) { return f === "all" || e.getAttribute("data-st") === f; }).length;
    var html = '<span class="en" lang="en">Showing ' + shown + " of " + total + ' functions</span>' +
      '<span class="sep" aria-hidden="true"> · </span>' +
      '<span class="bn" lang="bn">' + bn(total) + "টির মধ্যে " + bn(shown) + "টি দেখানো হচ্ছে</span>";
    all(".live").forEach(function (el) { el.innerHTML = html; });
    var sr = document.getElementById("sr-live");
    if (sr && announce) {
      var l = root.getAttribute("data-lang");
      var en = "Showing " + shown + " of " + total + " functions";
      var b = bn(total) + "টির মধ্যে " + bn(shown) + "টি দেখানো হচ্ছে";
      sr.textContent = l === "en" ? en : l === "bn" ? b : en + ". " + b;
    }
  }

  function setLang(v, persist) {
    if (LANGS.indexOf(v) < 0) v = "both";
    root.setAttribute("data-lang", v);
    all("[data-set-lang]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-set-lang") === v ? "true" : "false"); });
    if (persist) save("jk-webbook-lang", v);
  }
  function setFilter(v, persist) {
    if (FILTERS.indexOf(v) < 0) v = "all";
    body.setAttribute("data-filter", v);
    all("[data-set-filter]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-set-filter") === v ? "true" : "false"); });
    updateLive(persist);
  }

  all("[data-set-lang]").forEach(function (b) {
    b.addEventListener("click", function () { setLang(b.getAttribute("data-set-lang"), true); });
  });
  all("[data-set-filter]").forEach(function (b) {
    b.addEventListener("click", function () { setFilter(b.getAttribute("data-set-filter"), true); });
  });

  var params = new URLSearchParams(location.search);
  setLang(params.get("lang") || load("jk-webbook-lang") || "both", false);
  setFilter(params.get("filter") || "all", false);

  /* the contents panel on small screens */
  var panel = document.getElementById("panel");
  var menuBtn = document.getElementById("menu-btn");
  function closePanel(focusBtn) {
    panel.classList.remove("open");
    menuBtn.setAttribute("aria-expanded", "false");
    if (focusBtn) menuBtn.focus();
  }
  if (menuBtn && panel) {
    menuBtn.addEventListener("click", function () {
      var open = panel.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    panel.addEventListener("click", function (e) {
      var a = e.target.closest ? e.target.closest("a") : null;
      if (a && window.matchMedia("(max-width: 959px)").matches) closePanel(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && panel.classList.contains("open")) closePanel(true);
    });
  }

  /* mark the chapter that is in view */
  var links = all('.panel nav a[href^="#"]');
  var targets = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  function mark() {
    var cur = -1;
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      if (t && t.getBoundingClientRect().top < window.innerHeight * 0.3) cur = i;
    }
    links.forEach(function (a, i) {
      if (i === cur) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  }
  var tick = false;
  window.addEventListener("scroll", function () {
    if (tick) return;
    tick = true;
    window.requestAnimationFrame(function () { tick = false; mark(); });
  }, { passive: true });
  mark();
})();
