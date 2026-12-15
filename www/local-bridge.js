(function () {
  "use strict";

  const LS_BUNDLE_ORIGIN = "mt_bundle_pc_origin_v1";
  const LS_BUNDLE_NAME = "mt_bundle_pc_name_v1";

  let pcOrigin = "";
  let pcName = "";
  let mode = "live";

  try {
    const qp = new URLSearchParams(window.location.search || "");
    const rawMode = (qp.get("mode") || "").trim().toLowerCase();
    const rawPc = (qp.get("pc") || "").trim();
    const rawName = (qp.get("name") || "").trim();
    if (rawMode === "standby") {
      mode = "standby";
      pcOrigin = "";
    } else if (rawPc) {
      pcOrigin = rawPc.replace(/\/+$/, "");
      try { localStorage.setItem(LS_BUNDLE_ORIGIN, pcOrigin); } catch (_) {}
      if (rawName) {
        pcName = rawName;
        try { localStorage.setItem(LS_BUNDLE_NAME, pcName); } catch (_) {}
      }
    } else {
      try { pcOrigin = (localStorage.getItem(LS_BUNDLE_ORIGIN) || "").replace(/\/+$/, ""); } catch (_) {}
      try { pcName = localStorage.getItem(LS_BUNDLE_NAME) || ""; } catch (_) {}
    }
  } catch (_) {}

  window.__MT_LOCAL_BUNDLE__ = true;
  window.__MT_PC_ORIGIN__ = pcOrigin;
  window.__MT_PC_NAME__ = pcName;
  window.__MT_OFFLINE_STANDBY__ = (mode === "standby" || !pcOrigin);
  window.__INITIAL_DISABLED_EXT_TABS__ = window.__INITIAL_DISABLED_EXT_TABS__ || [];
  window.__INITIAL_DISABLED_EXT_FEATURES__ = window.__INITIAL_DISABLED_EXT_FEATURES__ || [];
  window.__MT_SECURITY__ = window.__MT_SECURITY__ || { requirePhoneToken: false, authorized: true };
  window.__MT_RETURN_LAUNCHER__ = function () {
    window.location.href = "index.html";
  };

  // Rewrite relative PC HTTP calls (/api/*, /download/*, /transfer/*) to the connected PC origin
  const origFetch = (typeof window.fetch === "function") ? window.fetch.bind(window) : null;
  if (origFetch) {
    window.fetch = function (input, init) {
      let urlStr = (typeof input === "string") ? input : (input && input.url ? String(input.url) : "");
      if (urlStr.startsWith("/") && !urlStr.startsWith("/static/")) {
        if (!pcOrigin) {
          return Promise.resolve(new Response(JSON.stringify({ ok: false, offline: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }));
        }
        const full = pcOrigin + urlStr;
        if (typeof input === "string") {
          return origFetch(full, init);
        }
        try {
          return origFetch(new Request(full, input), init);
        } catch (_) {
          return origFetch(full, init);
        }
      }
      return origFetch(input, init);
    };
  }

  // Inject compact Launcher return chip inside header on DOMContentLoaded
  document.addEventListener("DOMContentLoaded", () => {
    const hdr = document.querySelector("body > header");
    if (hdr && !document.getElementById("btn-header-launcher")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "btn-header-launcher";
      btn.title = "Quay lại danh sách PC (Launcher)";
      btn.textContent = "🏠";
      btn.style.cssText = "min-width:34px;height:34px;border-radius:10px;border:1px solid rgba(56,189,248,0.35);background:rgba(15,23,42,0.85);color:#bae6fd;font-size:0.9rem;cursor:pointer;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;";
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        window.location.href = "index.html";
      });
      hdr.insertBefore(btn, hdr.firstChild);
    }
  });
})();
