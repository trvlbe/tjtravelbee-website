/* ============================================================
   TJ TRAVELBEE — script.js
   0. Skins + persistence
   1. Chrome state / mobile drawer / active nav
   2. Scroll progress
   3. Reveal on scroll
   4. Parallax on panel imagery
   5. Resume accordion
   6. Stat count-up
   ============================================================ */

(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;

  /* ---------- 0. skins ---------- */
  var KEY = "tj-theme";
  var DEFAULT = "concrete";

  function applyTheme(name) {
    if (!name || name === DEFAULT) { root.removeAttribute("data-theme"); name = DEFAULT; }
    else root.setAttribute("data-theme", name);
    try { localStorage.setItem(KEY, name); } catch (e) {}
    document.querySelectorAll(".skin-opt").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-theme-choice") === name);
    });
    if (window.__fableRadioRefresh) window.__fableRadioRefresh();
  }

  var saved = DEFAULT;
  try { saved = localStorage.getItem(KEY) || DEFAULT; } catch (e) {}
  applyTheme(saved);

  var skinBtn = document.getElementById("themeToggle");
  var skinPanel = document.getElementById("themePanel");
  if (skinBtn && skinPanel) {
    skinBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = skinPanel.classList.toggle("open");
      skinBtn.setAttribute("aria-expanded", String(open));
    });
    document.querySelectorAll(".skin-opt").forEach(function (b) {
      b.addEventListener("click", function () {
        applyTheme(b.getAttribute("data-theme-choice"));
        skinPanel.classList.remove("open");
        skinBtn.setAttribute("aria-expanded", "false");
      });
    });
    document.addEventListener("click", function (e) {
      if (!skinPanel.contains(e.target) && e.target !== skinBtn) {
        skinPanel.classList.remove("open");
        skinBtn.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        skinPanel.classList.remove("open");
        skinBtn.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- 0b. background images on/off ---------- */
  // Hides the full-bleed panel photography. Cover art and portrait stay —
  // those are content. Remembered per visitor alongside the skin choice.
  var IMG_KEY = "tj-images";
  var imgBtn = document.getElementById("imgToggle");
  var imgLabel = document.getElementById("imgLabel");

  function applyImages(on) {
    if (on) root.removeAttribute("data-images");
    else root.setAttribute("data-images", "off");
    try { localStorage.setItem(IMG_KEY, on ? "on" : "off"); } catch (e) {}
    if (imgBtn) imgBtn.setAttribute("aria-pressed", String(on));
    if (imgLabel) imgLabel.textContent = on ? "IMAGES" : "NO IMAGES";
    // Parallax writes transforms onto hidden images; recalc so nothing is
    // left mid-animation when they come back. Guarded because this also
    // runs at init, before the parallax list exists.
    if (typeof medias !== "undefined" && typeof onScroll === "function") onScroll();
  }

  var imgsOn = true;
  try { imgsOn = localStorage.getItem(IMG_KEY) !== "off"; } catch (e) {}
  applyImages(imgsOn);

  if (imgBtn) {
    imgBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      imgsOn = !imgsOn;
      applyImages(imgsOn);
    });
  }

  /* ---------- 1. chrome + drawer + active nav ---------- */
  var chrome = document.getElementById("chrome");
  var menuBtn = document.getElementById("menuBtn");
  var drawer = document.getElementById("drawer");

  if (menuBtn && drawer) {
    menuBtn.addEventListener("click", function () {
      var open = drawer.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(open));
      document.body.style.overflow = open ? "hidden" : "";
    });
    drawer.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        drawer.classList.remove("open");
        menuBtn.setAttribute("aria-expanded", "false");
        document.body.style.overflow = "";
      });
    });
  }

  var panels = document.querySelectorAll("main .panel[id]");
  var navLinks = document.querySelectorAll(".chrome-nav a");

  if ("IntersectionObserver" in window && panels.length) {
    var navObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = "#" + en.target.id;
        navLinks.forEach(function (l) { l.classList.toggle("on", l.getAttribute("href") === id); });
        // hero uses blend mode; every other panel gets the solid bar
        if (chrome) chrome.classList.toggle("solid", en.target.id !== "p0");
      });
    }, { threshold: 0.5 });
    panels.forEach(function (p) { navObs.observe(p); });
  }

  /* ---------- 2. scroll progress ---------- */
  var prog = document.getElementById("scrollProgress");

  /* ---------- 4. parallax (shared scroll handler) ---------- */
  var medias = [].slice.call(document.querySelectorAll(".panel-media img"));
  var ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      if (prog) {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        prog.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + "%";
      }
      if (!reduce) {
        var vh = window.innerHeight;
        medias.forEach(function (img) {
          var r = img.parentElement.getBoundingClientRect();
          if (r.bottom < -200 || r.top > vh + 200) return;
          var mid = (r.top + r.height / 2 - vh / 2) / vh;   // -1 .. 1
          img.style.transform = "scale(1.10) translate3d(0," + (mid * -26).toFixed(2) + "px,0)";
        });
      }
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* ---------- 3. reveal ---------- */
  // Tag content blocks for staggered reveal without hand-editing the HTML.
  var revealTargets = document.querySelectorAll(
    ".panel-body > *, .split-body > *, .hero-foot"
  );
  revealTargets.forEach(function (el) { el.classList.add("rv"); });

  if ("IntersectionObserver" in window && !reduce) {
    var revObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var sibs = [].slice.call(en.target.parentElement.children).filter(function (c) {
          return c.classList.contains("rv");
        });
        var i = sibs.indexOf(en.target);
        en.target.style.transitionDelay = Math.min(i * 70, 420) + "ms";
        en.target.classList.add("in");
        revObs.unobserve(en.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -60px 0px" });
    revealTargets.forEach(function (el) { revObs.observe(el); });
  } else {
    revealTargets.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- 5. resume accordion ---------- */
  document.querySelectorAll(".rec-head").forEach(function (h) {
    h.addEventListener("click", function () {
      h.parentElement.classList.toggle("open");
    });
  });
  var firstRow = document.querySelector(".rec-row");
  if (firstRow) firstRow.classList.add("open");

  /* ---------- 6. stat count-up ---------- */
  var stats = document.querySelectorAll("[data-count]");
  if ("IntersectionObserver" in window && stats.length && !reduce) {
    var statObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        statObs.unobserve(en.target);
        var el = en.target;
        var target = parseFloat(el.getAttribute("data-count"));
        var pre = el.getAttribute("data-prefix") || "";
        var suf = el.getAttribute("data-suffix") || "";
        var dec = (String(target).split(".")[1] || "").length;
        var t0 = null;
        (function step(ts) {
          if (!t0) t0 = ts;
          var p = Math.min((ts - t0) / 1100, 1);
          el.textContent = pre + (target * (1 - Math.pow(1 - p, 3))).toFixed(dec) + suf;
          if (p < 1) requestAnimationFrame(step);
        })(performance.now());
      });
    }, { threshold: 0.6 });
    stats.forEach(function (s) { statObs.observe(s); });
  }

  /* ---------- year ---------- */
  var y = document.getElementById("year");
  if (y) y.textContent = String(new Date().getFullYear());
})();
