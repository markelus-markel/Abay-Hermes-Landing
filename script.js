(function () {
  "use strict";

  /* ==========================================================================
     i18n engine
     ========================================================================== */
  var SUPPORTED_LANGS = ["en", "kz", "ru"];
  var DEFAULT_LANG = "en";
  var STORAGE_KEY = "abay-germes-lang";
  var HTML_LANG_MAP = { en: "en", kz: "kk", ru: "ru" };
  var translationsCache = {};
  var currentLang = DEFAULT_LANG;

  function detectBrowserLang() {
    var nav = window.navigator;
    var langs = nav.languages && nav.languages.length ? nav.languages : [nav.language || nav.userLanguage || "en"];
    for (var i = 0; i < langs.length; i++) {
      var code = String(langs[i]).toLowerCase();
      if (code.indexOf("kk") === 0 || code.indexOf("kz") === 0) return "kz";
      if (code.indexOf("ru") === 0) return "ru";
      if (code.indexOf("en") === 0) return "en";
    }
    return DEFAULT_LANG;
  }

  function resolveInitialLang() {
    try {
      var stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored && SUPPORTED_LANGS.indexOf(stored) !== -1) return stored;
    } catch (e) { /* localStorage unavailable — fall through */ }
    return detectBrowserLang();
  }

  function getNested(obj, path) {
    var parts = path.split(".");
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function fetchTranslations(lang) {
    if (translationsCache[lang]) {
      return Promise.resolve(translationsCache[lang]);
    }
    return fetch("translations/" + lang + ".json", { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("Failed to load translations for " + lang);
        return res.json();
      })
      .then(function (data) {
        translationsCache[lang] = data;
        return data;
      });
  }

  function applyTranslations(dict) {
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      var value = getNested(dict, key);
      if (typeof value === "string") el.textContent = value;
    });
    document.querySelectorAll("[data-i18n-aria-label]").forEach(function (el) {
      var key = el.getAttribute("data-i18n-aria-label");
      var value = getNested(dict, key);
      if (typeof value === "string") el.setAttribute("aria-label", value);
    });
    document.querySelectorAll("[data-i18n-content]").forEach(function (el) {
      var key = el.getAttribute("data-i18n-content");
      var value = getNested(dict, key);
      if (typeof value === "string") el.setAttribute("content", value);
    });
  }

  function updateLangSwitcherUI(lang) {
    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      var isActive = btn.getAttribute("data-lang") === lang;
      btn.setAttribute("aria-pressed", String(isActive));
      btn.classList.toggle("is-active", isActive);
    });
  }

  function setLanguage(lang, opts) {
    opts = opts || {};
    if (SUPPORTED_LANGS.indexOf(lang) === -1) lang = DEFAULT_LANG;
    currentLang = lang;
    document.documentElement.setAttribute("lang", HTML_LANG_MAP[lang] || lang);

    fetchTranslations(lang)
      .catch(function () {
        // Fallback to English if a translation file fails to load
        if (lang !== DEFAULT_LANG) return fetchTranslations(DEFAULT_LANG);
        throw new Error("English translations unavailable");
      })
      .then(function (dict) {
        applyTranslations(dict);
        updateLangSwitcherUI(lang);
        if (!opts.silent) {
          try { window.localStorage.setItem(STORAGE_KEY, lang); } catch (e) { /* ignore */ }
        }
      })
      .catch(function (err) {
        console.error("i18n error:", err);
      });
  }

  function initI18n() {
    var initialLang = resolveInitialLang();
    setLanguage(initialLang, { silent: true });
    try { window.localStorage.setItem(STORAGE_KEY, initialLang); } catch (e) { /* ignore */ }

    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var lang = btn.getAttribute("data-lang");
        setLanguage(lang);
      });
      btn.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          btn.click();
        }
      });
    });
  }

  window.__abayGermes = window.__abayGermes || {};
  window.__abayGermes.setLanguage = setLanguage;
  window.__abayGermes.getLanguage = function () { return currentLang; };

  /* ==========================================================================
     Mobile navigation toggle
     ========================================================================== */
  var toggle = document.getElementById("nav-toggle");
  var mobileNav = document.getElementById("main-nav-mobile");

  if (toggle && mobileNav) {
    toggle.addEventListener("click", function () {
      var isOpen = mobileNav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(isOpen));
      toggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
    });

    mobileNav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        mobileNav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "Open menu");
      });
    });

    // Close mobile menu on Escape for keyboard users
    mobileNav.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        mobileNav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  /* ==========================================================================
     Contact form — static deliverable, no backend wired yet.
     ========================================================================== */
  var form = document.getElementById("contact-form");
  var status = document.getElementById("form-status");

  if (form && status) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      fetchTranslations(currentLang)
        .then(function (dict) {
          var msg = getNested(dict, "contact.successMessage");
          status.textContent = msg || "Thank you. Your message has been recorded.";
        })
        .catch(function () {
          status.textContent = "Thank you. Your message has been recorded.";
        });
      form.reset();
    });
  }

  /* ==========================================================================
     Reveal sections gently on scroll (respects reduced motion)
     ========================================================================== */
  var prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!prefersReducedMotion && "IntersectionObserver" in window) {
    var revealTargets = document.querySelectorAll(
      ".section-head, .capability-card, .why-card, .product-card, .pub-card, .about-block, .vision-timeline li, .flow-diagram, .vertical-card, .photo-card, .trust-item"
    );
    revealTargets.forEach(function (el) {
      el.style.opacity = "0";
      el.style.transform = "translateY(12px)";
      el.style.transition = "opacity 0.5s ease, transform 0.5s ease";
    });

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.style.opacity = "1";
            entry.target.style.transform = "translateY(0)";
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    revealTargets.forEach(function (el) {
      observer.observe(el);
    });
  }

  /* ==========================================================================
     Init
     ========================================================================== */
  initI18n();

  /* ==========================================================================
     Service worker registration (PWA-ready, non-disruptive)
     ========================================================================== */
  if ("serviceWorker" in navigator && (window.location.protocol === "https:" || window.location.hostname === "localhost")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("service-worker.js").catch(function (err) {
        console.warn("Service worker registration skipped:", err);
      });
    });
  }
})();
