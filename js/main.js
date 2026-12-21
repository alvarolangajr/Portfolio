/* =========================================================
   Alvaro Langa Jr. — portfolio script
   Small features, each in its own function:
   0. English / Portuguese switch
   1. dark mode toggle (remembered between visits)
   2. headline "word by word" animation
   3. copy-email button
   4. notes filter (only runs on notes.html)
   5. sliding menu pill
   6. changing pages without reloading
   ========================================================= */

// ---------- 0. LANGUAGE ----------
// t("Dark mode") gives "Modo escuro" when the page is in Portuguese,
// and the English text back when it isn't.
// Every visit starts in English (visitors are international).
// A Portuguese choice is kept in sessionStorage: it lasts while this tab
// is open, and is forgotten when the visitor comes back another time.
let lang = "en";
try {
  localStorage.removeItem("lang"); // clean up the old "remember forever" setting
  if (sessionStorage.getItem("lang") === "pt") lang = "pt";
} catch (e) {}

function t(english) {
  if (lang === "pt" && window.PT && window.PT[english]) return window.PT[english];
  return english;
}

// Remember each piece of English text the first time we see it,
// so we can switch back to English later.
const originalText = new WeakMap();
const originalAttr = new WeakMap();
const TRANSLATED_ATTRIBUTES = ["aria-label", "data-tip"];

let pageTitle = document.title; // English title of the page on screen (changes when you switch page)

function translatePage() {
  document.documentElement.lang = lang === "pt" ? "pt-PT" : "en";
  document.documentElement.classList.toggle("lang-pt", lang === "pt");
  document.title = t(pageTitle); // the text in the browser tab

  // 1) every piece of visible text
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (node.parentElement && node.parentElement.closest("[data-i18n-skip]")) continue; // JS sets these itself
    if (!originalText.has(node)) originalText.set(node, node.textContent);
    const english = originalText.get(node);
    const trimmed = english.trim();
    if (!trimmed) continue;
    // keep the spaces around the text, swap only the words
    node.textContent = english.replace(trimmed, t(trimmed));
  }

  // 2) labels that aren't visible text (tooltips, screen-reader labels)
  document.querySelectorAll("[aria-label], [data-tip]").forEach(function (el) {
    if (el.classList.contains("lang-toggle") || el.classList.contains("theme-toggle")) return; // these two set their own labels
    if (!originalAttr.has(el)) {
      const saved = {};
      TRANSLATED_ATTRIBUTES.forEach(function (a) { if (el.hasAttribute(a)) saved[a] = el.getAttribute(a); });
      originalAttr.set(el, saved);
    }
    const saved = originalAttr.get(el);
    Object.keys(saved).forEach(function (a) { el.setAttribute(a, t(saved[a])); });
  });

  // 3) the flag button describes the language you'd switch TO
  const flag = document.querySelector(".lang-toggle");
  if (flag) {
    flag.setAttribute("data-tip", lang === "pt" ? "English" : "Português");
    flag.setAttribute("aria-label", lang === "pt" ? "Switch to English" : "Mudar para português");
  }
}

function setupLanguage() {
  const flag = document.querySelector(".lang-toggle");
  if (!flag) return;
  flag.addEventListener("click", function () {
    lang = lang === "pt" ? "en" : "pt";
    try { sessionStorage.setItem("lang", lang); } catch (e) {}
    resetHeadlines();      // put headlines back to plain text
    translatePage();       // swap every text
    splitHeadlines();      // replay the word-by-word animation in the new language
    refreshThemeButton();  // its tooltip is translated too
    updateNotesCount();    // "3 notes" → "3 notas"
  });
}

// ---------- 1. DARK MODE ----------
let refreshThemeButton = function () {};
// The real switch is the data-theme attribute on <html>.
// The CSS reads it and swaps all colour variables.
function setupTheme() {
  const root = document.documentElement;
  const buttons = document.querySelectorAll(".theme-toggle"); // one in the icon bar, one in the phone menu
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

  // Is the page dark right now? (an explicit choice wins over the system)
  function isDark() {
    const choice = root.getAttribute("data-theme");
    if (choice === "dark") return true;
    if (choice === "light") return false;
    return systemDark.matches;
  }

  // Update the button: sun or moon icon, and its label for screen readers
  function refreshButton() {
    const dark = isDark();
    root.classList.toggle("is-dark", dark);
    const label = dark ? "Switch to light mode" : "Switch to dark mode";
    const short = dark ? "Light mode" : "Dark mode";
    buttons.forEach(function (button) {
      button.setAttribute("aria-label", t(label));
      button.setAttribute("data-tip", t(short));
      const text = button.querySelector(".theme-label"); // the phone menu row shows the words too
      if (text) text.textContent = t(short);
    });
  }
  refreshThemeButton = refreshButton; // so the language switch can refresh it

  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      const next = isDark() ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) { /* storage blocked: fine */ }
      refreshButton();
    });
  });
  systemDark.addEventListener("change", refreshButton);
  refreshButton();
}

// ---------- 2. HEADLINE ANIMATION ----------
// Finds <h1 data-split> and wraps every word in <span class="w">,
// each with a growing delay, so the words appear one after another.
function splitHeadlines() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;

  document.querySelectorAll("[data-split]").forEach(function (heading) {
    if (heading.querySelector(".w")) return; // already split
    let i = 0;
    // walk through the heading's children so <span class="accent-text"> keeps its colour
    function wrap(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const parts = node.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach(function (part) {
          if (part.trim() === "") {
            frag.appendChild(document.createTextNode(part));
          } else {
            const span = document.createElement("span");
            span.className = "w";
            span.style.setProperty("--i", i++);
            span.textContent = part;
            frag.appendChild(span);
          }
        });
        node.replaceWith(frag);
      } else {
        Array.from(node.childNodes).forEach(wrap);
      }
    }
    Array.from(heading.childNodes).forEach(wrap);
  });
}

// Save each headline's original English HTML once, at load...
function rememberHeadlines() {
  document.querySelectorAll("[data-split]").forEach(function (heading) {
    if (!heading.dataset.en) heading.dataset.en = heading.innerHTML;
  });
}
// ...and put it back before switching language (undoes the word split).
function resetHeadlines() {
  document.querySelectorAll("[data-split]").forEach(function (heading) {
    heading.innerHTML = heading.dataset.en;
  });
}

// ---------- 3. COPY EMAIL ----------
function setupCopyEmail() {
  document.querySelectorAll("[data-copy]").forEach(function (button) {
    const label = button.querySelector(".copy-label");
    const original = label ? label.textContent : "";
    button.addEventListener("click", function () {
      const text = button.getAttribute("data-copy");
      navigator.clipboard.writeText(text).then(function () {
        if (label) label.textContent = t("Copied");
      }).catch(function () {
        if (label) label.textContent = text; // couldn't copy: at least show it
      });
      setTimeout(function () { if (label) label.textContent = original; }, 2000);
    });
  });
}

// ---------- 4. NOTES FILTER ----------
// Buttons have data-filter="laeufi". Notes have data-tags="laeufi learning".
function setupNotesFilter() {
  const buttons = document.querySelectorAll(".filter");
  const notes = document.querySelectorAll("[data-tags]");
  const count = document.querySelector("[data-count]");
  if (!buttons.length) return;

  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      const filter = button.getAttribute("data-filter");
      buttons.forEach(function (b) { b.setAttribute("aria-pressed", b === button ? "true" : "false"); });

      notes.forEach(function (note) {
        const tags = note.getAttribute("data-tags").split(" ");
        note.hidden = !(filter === "all" || tags.includes(filter));
      });
      updateNotesCount();
    });
  });
  updateNotesCount();
}

// "5 notes" / "5 notas": counts the notes that aren't hidden
function updateNotesCount() {
  const count = document.querySelector("[data-count]");
  if (!count) return;
  const shown = document.querySelectorAll("[data-tags]:not([hidden])").length;
  count.textContent = shown + " " + t(shown === 1 ? "note" : "notes");
}

// ---------- 5. SLIDING MENU PILL ----------
// The blue pill is one element (.nav-indicator) that slides under the active icon.
const pill = document.querySelector(".nav-indicator");
const navLinks = document.querySelectorAll(".nav-link");

// "about.html", "/about" and "about" all mean the same page
function pageName(url) {
  const name = new URL(url, location.href).pathname.split("/").pop().replace(/\.html$/, "");
  return (name === "" || name === "home") ? "index" : name;
}

function movePillTo(link, instant) {
  if (!pill || !link) return;
  // the phone menu highlights the same page
  const name = pageName(link.href);
  document.querySelectorAll(".mobile-menu a.menu-link").forEach(function (row) {
    if (pageName(row.href) === name) row.setAttribute("aria-current", "page"); else row.removeAttribute("aria-current");
  });
  if (instant) pill.classList.add("no-slide");
  pill.style.setProperty("--x", link.offsetLeft + "px");
  pill.style.width = link.offsetWidth + "px";
  navLinks.forEach(function (l) {
    const on = l === link;
    l.classList.toggle("is-active", on);
    if (on) l.setAttribute("aria-current", "page"); else l.removeAttribute("aria-current");
  });
  if (instant) requestAnimationFrame(function () { requestAnimationFrame(function () { pill.classList.remove("no-slide"); }); });
}

function linkForPage(url) {
  const name = pageName(url);
  return Array.from(navLinks).find(function (l) { return pageName(l.href) === name; });
}

// ---------- 6. CHANGING PAGES WITHOUT RELOADING ----------
// Instead of loading a whole new page (which makes the screen flash),
// we download the next page in the background, then swap only <main>.
// The header, menu and footer never move.
const pageCache = new Map();   // pages we've already downloaded
let latestClick = 0;           // if you click fast, only the LAST click counts

function fetchPage(url) {
  const key = pageName(url);
  if (!pageCache.has(key)) {
    pageCache.set(key, fetch(url).then(function (res) {
      if (!res.ok) throw new Error("Page not found");
      return res.text();
    }).then(function (html) {
      return new DOMParser().parseFromString(html, "text/html");
    }).catch(function (err) { pageCache.delete(key); throw err; }));
  }
  return pageCache.get(key);
}

function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function goTo(url, addToHistory) {
  const main = document.querySelector("main");
  const target = new URL(url, location.href);
  const sameP = pageName(target.href) === pageName(location.href);

  // Same page: just scroll (to the #section, or to the top)
  if (sameP && addToHistory) {
    const el = target.hash && document.querySelector(target.hash);
    if (el) el.scrollIntoView({ behavior: "smooth" }); else window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const myClick = ++latestClick;
  movePillTo(linkForPage(target.href), false);   // the pill starts sliding right away
  main.classList.add("is-leaving");               // the old content fades out
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  Promise.all([fetchPage(target.href), wait(reduce ? 0 : 180)]).then(function (results) {
    if (myClick !== latestClick) return;          // you clicked something else meanwhile
    const doc = results[0];
    main.innerHTML = doc.querySelector("main").innerHTML;
    pageTitle = doc.title;
    if (addToHistory) { try { history.pushState({}, "", target.href); } catch (e) {} }
    const el = target.hash && document.querySelector(target.hash);
    if (el) el.scrollIntoView(); else window.scrollTo(0, 0);
    setupPageContent();                           // translate, animate, filters…
    main.classList.remove("is-leaving");
  }).catch(function () {
    window.location.href = target.href;           // something failed: load it the normal way
  });
}

function setupPageLinks() {
  // One listener for every link on the site, including ones that arrive later
  document.addEventListener("click", function (event) {
    const a = event.target.closest("a");
    if (!a || event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return; // new tab etc.
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;            // other websites: normal link
    if (!/\.html$/.test(url.pathname) && url.pathname !== location.pathname) return; // CV, files…
    event.preventDefault();
    goTo(url.href, true);
  });
  // Browser Back / Forward buttons
  window.addEventListener("popstate", function () { goTo(location.href, false); });
  // Keep the pill lined up if the window changes size (e.g. phone rotates)
  window.addEventListener("resize", function () {
    movePillTo(document.querySelector(".nav-link.is-active"), true);
  });
}

// ---------- 7. PHONE MENU (☰) ----------
function setupMobileMenu() {
  const header = document.querySelector(".site-header");
  const button = document.querySelector(".menu-btn");
  const menu = document.querySelector(".mobile-menu");
  const backdrop = document.querySelector(".menu-backdrop");
  if (!button || !menu) return;

  function setOpen(open) {
    header.classList.toggle("menu-open", open);
    button.setAttribute("aria-expanded", open ? "true" : "false");
    button.setAttribute("aria-label", t(open ? "Close menu" : "Open menu"));
    if (open) { const first = menu.querySelector(".menu-link"); if (first) first.focus({ preventScroll: true }); }
  }
  button.addEventListener("click", function () { setOpen(!header.classList.contains("menu-open")); });
  backdrop.addEventListener("click", function () { setOpen(false); });
  // picking a page closes the menu (the page swap itself is handled by setupPageLinks)
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && header.classList.contains("menu-open")) { setOpen(false); button.focus(); }
  });
  // turning a phone sideways into a wide screen: close it
  window.matchMedia("(min-width: 641px)").addEventListener("change", function () { setOpen(false); });
}

// Everything inside <main> that needs JavaScript. Runs on load AND after every page swap.
// Demo videos play silently on a loop while on screen. People who turn
// animations off (or have no JavaScript) get the play button instead.
function setupDemoVideos() {
  const videos = document.querySelectorAll(".demo-video");
  if (!videos.length) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  const watcher = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      const video = entry.target;
      if (entry.isIntersecting) {
        if (video.preload === "none") video.preload = "auto";
        const playing = video.play();
        if (playing && playing.catch) playing.catch(function () { video.controls = true; });
      } else {
        video.pause();
      }
    });
  }, { threshold: 0.4 });
  videos.forEach(function (video) {
    video.controls = false;
    watcher.observe(video);
  });
}

function setupPageContent() {
  rememberHeadlines();
  translatePage();
  splitHeadlines();
  setupNotesFilter();
  setupDemoVideos();
}

// Run everything once the page has loaded
movePillTo(linkForPage(location.href) || document.querySelector('.nav-link[aria-current="page"]'), true);
setupPageLinks();
setupMobileMenu();
setupLanguage();
setupTheme();
setupCopyEmail();
setupPageContent();
