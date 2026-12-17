(function () {
  "use strict";

  const LS_PCS = "mt_ios_pcs_v1";
  const LS_LAST_ID = "mt_ios_last_pc_v1";
  const LS_AUTO = "mt_ios_autoconnect_v1";

  const DEFAULT_PCS = [
    { id: "pc_usb_hotspot", name: "PC USB", proto: "http", host: "172.20.10.2", port: 8444 },
    { id: "pc_home_lan", name: "PC Nhà", proto: "http", host: "192.168.1.6", port: 8444 },
    { id: "pc_work_vpn", name: "PC Công ty", proto: "http", host: "100.70.187.31", port: 8444 },
  ];

  const cap = typeof window !== "undefined" ? window.Capacitor : null;
  const plugins = cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform() ? (cap.Plugins || {}) : null;

  let pcs = loadPcs();
  let selectedProto = "http";
  let autoTimer = null;
  let pingGeneration = 0;
  let qrStream = null;
  let qrScanRaf = 0;

  function initSplashScreen() {
    const splash = document.getElementById("splash-screen");
    if (!splash) return;
    const hideSplash = () => {
      if (splash.classList.contains("splash-hide")) return;
      splash.classList.add("splash-hide");
      setTimeout(() => { splash.hidden = true; }, 440);
    };
    setTimeout(hideSplash, 1650);
    splash.addEventListener("click", hideSplash);
  }

  function loadPcs() {
    try {
      const raw = localStorage.getItem(LS_PCS);
      const parsed = raw ? JSON.parse(raw) : null;
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch (_) {}
    return DEFAULT_PCS.slice();
  }

  function savePcs() {
    try { localStorage.setItem(LS_PCS, JSON.stringify(pcs)); } catch (_) {}
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => { el.hidden = true; }, 2600);
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function iconForPc(pc) {
    const h = String(pc?.host || "");
    if (h.startsWith("172.20.10.")) return "🔌";
    if (h.startsWith("100.")) return "🌐";
    return "📶";
  }

  function normalizeTarget(rawHost, rawPort, fallbackProto) {
    let s = String(rawHost || "").trim();
    let proto = fallbackProto === "https" ? "https" : "http";
    let port = Number(rawPort) || (proto === "https" ? 8443 : 8444);
    let token = "";

    if (/^https?:\/\//i.test(s)) {
      try {
        const u = new URL(s);
        proto = u.protocol === "https:" ? "https" : "http";
        s = u.hostname;
        if (u.port) port = Number(u.port);
        token = (u.searchParams.get("token") || "").trim();
      } catch (_) {}
    } else {
      const qIdx = s.indexOf("?");
      if (qIdx >= 0) {
        try { token = (new URLSearchParams(s.slice(qIdx)).get("token") || "").trim(); } catch (_) {}
        s = s.slice(0, qIdx);
      }
      s = s.replace(/\/.*$/, "");
      if (s.includes(":")) {
        const [h, p] = s.split(":", 2);
        s = h.trim();
        if (Number(p) > 0) port = Number(p);
      }
    }
    return { proto, host: s, port: Math.max(1, Math.min(65535, port)), token };
  }

  function buildAppUrl(pc) {
    const origin = `${pc.proto}://${pc.host}:${pc.port}`;
    const tokPart = pc.token ? `&token=${encodeURIComponent(pc.token)}` : "";
    // Use pre-bundled local controller.html inside native iOS shell (~0.2s boot, 0 PC static file load)
    if (plugins) {
      return `controller.html?pc=${encodeURIComponent(origin)}&name=${encodeURIComponent(pc.name || "")}${tokPart}`;
    }
    return `${origin}/?mt_ios_app=1${pc.token ? ('&token=' + encodeURIComponent(pc.token)) : ''}`;
  }

  function computeWaveDurationSec(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return 3.8;
    // Lower ping -> faster lively wave (5ms -> ~0.88s, 40ms -> ~2.0s, 130ms -> ~4.8s)
    return Math.max(0.75, Math.min(4.8, 0.72 + ms * 0.032));
  }

  function setStatus(id, mode, label, pingMs = null) {
    const tile = document.querySelector(`[data-pc-id="${id}"]`);
    const lbl = document.querySelector(`[data-status-id="${id}"]`);
    const pingEl = document.querySelector(`[data-ping-id="${id}"]`);
    if (tile) {
      tile.classList.remove("online", "checking", "offline");
      if (mode) tile.classList.add(mode);
      if (mode === "online" && Number.isFinite(pingMs)) {
        tile.style.setProperty("--wave-dur", `${computeWaveDurationSec(pingMs).toFixed(2)}s`);
      } else if (mode === "checking") {
        tile.style.setProperty("--wave-dur", "3.4s");
      } else {
        tile.style.removeProperty("--wave-dur");
      }
    }
    if (lbl) lbl.textContent = label;
    if (pingEl) {
      pingEl.textContent = (mode === "online" && Number.isFinite(pingMs)) ? `${pingMs}ms` : (mode === "checking" ? "..." : "--");
    }
  }

  async function pingPc(pc, gen) {
    setStatus(pc.id, "checking", "Đang dò...", null);
    const base = `${pc.proto}://${pc.host}:${pc.port}`;
    const h = String(pc.host || "").trim().toLowerCase();
    const isVpn = h.startsWith("100.") || h.endsWith(".ts.net");
    const timeoutMs = isVpn ? 4500 : 2500;
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const tm = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : 0;
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    try {
      let resp = await fetch(`${base}/api/ios-ping`, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined });
      if (!resp.ok && resp.status === 404) {
        resp = await fetch(`${base}/api/apps/registry`, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined });
      }
      if (gen !== pingGeneration) return false;
      const elapsed = Math.max(1, Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0));
      if (resp.ok) {
        setStatus(pc.id, "online", "Sẵn sàng", elapsed);
        return true;
      }
    } catch (_) {}
    finally {
      if (tm) clearTimeout(tm);
    }
    if (gen === pingGeneration) setStatus(pc.id, "offline", "Chưa thấy", null);
    return false;
  }

  function connectToPc(pc) {
    try { localStorage.setItem(LS_LAST_ID, pc.id); } catch (_) {}
    if (plugins?.Haptics?.impact) {
      Promise.resolve(plugins.Haptics.impact({ style: "LIGHT" })).catch(() => {});
    }
    window.location.href = buildAppUrl(pc);
  }

  function openPcModal(editPc = null) {
    const modal = document.getElementById("modal-add-pc");
    const title = document.getElementById("modal-pc-title");
    const editIdInp = document.getElementById("inp-pc-edit-id");
    const nameInp = document.getElementById("inp-pc-name");
    const hostInp = document.getElementById("inp-pc-host");
    const portInp = document.getElementById("inp-pc-port");
    const delBtn = document.getElementById("btn-delete-pc");
    if (!modal) return;

    if (editPc) {
      if (title) title.textContent = "Sửa / Xóa PC";
      if (editIdInp) editIdInp.value = editPc.id;
      if (nameInp) nameInp.value = editPc.name || "";
      if (hostInp) hostInp.value = editPc.host || "";
      if (portInp) portInp.value = String(editPc.port || 8444);
      selectedProto = editPc.proto === "https" ? "https" : "http";
      if (delBtn) delBtn.hidden = false;
    } else {
      if (title) title.textContent = "Thêm máy tính PC mới";
      if (editIdInp) editIdInp.value = "";
      if (nameInp) nameInp.value = "";
      if (hostInp) hostInp.value = "";
      if (portInp) portInp.value = "8444";
      selectedProto = "http";
      if (delBtn) delBtn.hidden = true;
    }

    document.querySelectorAll(".proto-btn").forEach((b) => {
      b.classList.toggle("active", (b.getAttribute("data-proto") || "http") === selectedProto);
    });
    modal.hidden = false;
  }

  function closePcModal() {
    const modal = document.getElementById("modal-add-pc");
    if (modal) modal.hidden = true;
  }

  function stopQrScanner() {
    if (qrScanRaf) {
      cancelAnimationFrame(qrScanRaf);
      qrScanRaf = 0;
    }
    if (qrStream) {
      try { qrStream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} }); } catch (_) {}
      qrStream = null;
    }
    const vid = document.getElementById("qr-video");
    if (vid) vid.srcObject = null;
  }

  function extractQrTarget(rawValue) {
    let raw = String(rawValue == null ? "" : rawValue).trim();
    if (!raw) return { str: "", nameHint: "", tokenHint: "" };
    let nameHint = "";
    let tokenHint = "";
    if (raw.startsWith("{") && raw.endsWith("}")) {
      try {
        const obj = JSON.parse(raw);
        if (obj && typeof obj === "object") {
          nameHint = String(obj.name || obj.pcName || "").trim();
          tokenHint = String(obj.token || "").trim();
          if (obj.url || obj.origin || obj.target) {
            raw = String(obj.url || obj.origin || obj.target).trim();
          } else if (obj.host || obj.ip) {
            const p = obj.proto === "https" ? "https" : "http";
            const port = Number(obj.port) || (p === "https" ? 8443 : 8444);
            raw = `${p}://${String(obj.host || obj.ip).trim()}:${port}`;
          }
        }
      } catch (_) {}
    }
    const urlMatch = raw.match(/https?:\/\/[^\s"'<>]+/i);
    if (urlMatch) raw = urlMatch[0];
    return { str: raw, nameHint, tokenHint };
  }

  function handleQrPayload(rawValue) {
    const ext = extractQrTarget(rawValue);
    const parsed = normalizeTarget(ext.str, 8444, "http");
    if (!parsed.host) {
      showToast("Không nhận ra địa chỉ IP/link trong mã QR.");
      return false;
    }
    if (!parsed.token && ext.tokenHint) parsed.token = ext.tokenHint;
    const isIpOrLocal = /^(\d{1,3}\.){3}\d{1,3}$/.test(parsed.host) || parsed.host.endsWith(".local");
    const port = (parsed.port === 8443 && isIpOrLocal) ? 8444 : parsed.port;
    const proto = (parsed.port === 8443 && isIpOrLocal) ? "http" : parsed.proto;
    let item = pcs.find((p) => p.host === parsed.host && Number(p.port) === port && p.proto === proto);
    if (!item) {
      item = { id: `pc_${Date.now()}`, name: ext.nameHint || `PC (${parsed.host})`, proto, host: parsed.host, port, token: parsed.token || "" };
      pcs.unshift(item);
      savePcs();
      renderPcs();
    } else {
      if (ext.nameHint && !item.name) item.name = ext.nameHint;
      if (parsed.token && item.token !== parsed.token) item.token = parsed.token;
      savePcs();
    }
    stopQrScanner();
    const qrModal = document.getElementById("modal-qr-scan");
    if (qrModal) qrModal.hidden = true;
    showToast(`✓ Đã quét: ${item.host}:${item.port}`);
    setTimeout(() => connectToPc(item), 120);
    return true;
  }

  async function openQrModal() {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    let focusManual = false;
    const nativeQr = plugins?.MTQRScanner;
    if (nativeQr && typeof nativeQr.scan === "function") {
      try {
        const res = await nativeQr.scan();
        if (res && res.value === "__MANUAL__") {
          focusManual = true;
        } else if (res && res.value) {
          if (handleQrPayload(res.value)) return;
        }
      } catch (err) {
        const msg = String(err?.message || err || "");
        if (/cancel/i.test(msg)) return;
        if (msg) showToast(msg);
      }
    }
    const modal = document.getElementById("modal-qr-scan");
    const statusEl = document.getElementById("qr-status");
    const vid = document.getElementById("qr-video");
    if (!modal) return;
    modal.hidden = false;

    if (focusManual) {
      if (statusEl) statusEl.textContent = "Dán link từ PC hoặc chọn Ảnh QR bên dưới.";
      setTimeout(() => document.getElementById("inp-qr-manual")?.focus(), 80);
      return;
    }

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      if (statusEl) statusEl.textContent = "Chọn Ảnh QR hoặc dán link từ mã QR vào ô dưới.";
      return;
    }
    try {
      qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (vid) {
        vid.srcObject = qrStream;
        await vid.play().catch(() => {});
      }
      if ("BarcodeDetector" in window) {
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        if (statusEl) statusEl.textContent = "Đưa camera vào mã QR trên Web Studio PC...";
        const scanLoop = async () => {
          if (!qrStream || modal.hidden) return;
          try {
            if (vid && vid.readyState >= 2) {
              const codes = await detector.detect(vid);
              if (codes && codes.length && codes[0].rawValue) {
                if (handleQrPayload(codes[0].rawValue)) return;
              }
            }
          } catch (_) {}
          qrScanRaf = requestAnimationFrame(scanLoop);
        };
        qrScanRaf = requestAnimationFrame(scanLoop);
      } else if (statusEl) {
        statusEl.textContent = "Chọn Ảnh QR hoặc dán link từ QR vào ô bên dưới.";
      }
    } catch (_) {
      if (statusEl) statusEl.textContent = "Dùng 'Chọn ảnh QR từ thư viện' hoặc dán link vào ô dưới.";
    }
  }

  function closeQrModal() {
    stopQrScanner();
    const modal = document.getElementById("modal-qr-scan");
    if (modal) modal.hidden = true;
  }

  function renderPcs() {
    const list = document.getElementById("pc-list");
    if (!list) return;

    list.innerHTML = pcs.map((pc) => `
      <div class="pc-tile" data-pc-id="${esc(pc.id)}" role="button" tabindex="0">
        <div class="pc-tile-top">
          <div class="pc-icon-badge">${iconForPc(pc)}</div>
          <span class="pc-ping-pill" data-ping-id="${esc(pc.id)}">--</span>
        </div>
        <div class="pc-tile-bottom">
          <div class="pc-name">${esc(pc.name)}</div>
          <div class="pc-status-label" data-status-id="${esc(pc.id)}">Đang dò...</div>
        </div>
        <div class="tile-wave-wrap" aria-hidden="true">
          <svg class="tile-wave-svg" viewBox="0 0 240 24" preserveAspectRatio="none">
            <path d="M0,14 Q15,4 30,14 T60,14 T90,14 T120,14 T150,14 T180,14 T210,14 T240,14 L240,24 L0,24 Z" fill="rgba(255,255,255,0.12)" />
            <path d="M0,14 Q15,4 30,14 T60,14 T90,14 T120,14 T150,14 T180,14 T210,14 T240,14" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.6" />
          </svg>
          <svg class="tile-wave-flat" viewBox="0 0 120 24" preserveAspectRatio="none">
            <line x1="0" y1="16" x2="120" y2="16" stroke="rgba(148,163,184,0.45)" stroke-width="1.4" />
          </svg>
        </div>
      </div>
    `).join("");

    list.querySelectorAll(".pc-tile").forEach((tile) => {
      let pressTimer = 0;
      let startX = 0;
      let startY = 0;
      let suppressTap = false;

      const clearPress = () => {
        if (pressTimer) {
          clearTimeout(pressTimer);
          pressTimer = 0;
        }
      };

      tile.addEventListener("pointerdown", (e) => {
        suppressTap = false;
        startX = e.clientX || 0;
        startY = e.clientY || 0;
        clearPress();
        pressTimer = setTimeout(() => {
          pressTimer = 0;
          suppressTap = true;
          const id = tile.getAttribute("data-pc-id");
          const pc = pcs.find((x) => x.id === id);
          if (pc) {
            if (plugins?.Haptics?.impact) {
              Promise.resolve(plugins.Haptics.impact({ style: "MEDIUM" })).catch(() => {});
            }
            openPcModal(pc);
          }
        }, 1000);
      });

      tile.addEventListener("pointermove", (e) => {
        if (!pressTimer) return;
        const dx = (e.clientX || 0) - startX;
        const dy = (e.clientY || 0) - startY;
        if (Math.hypot(dx, dy) > 10) clearPress();
      });

      tile.addEventListener("pointerup", clearPress);
      tile.addEventListener("pointercancel", clearPress);

      tile.addEventListener("click", () => {
        if (suppressTap) {
          suppressTap = false;
          return;
        }
        const id = tile.getAttribute("data-pc-id");
        const pc = pcs.find((x) => x.id === id);
        if (pc) connectToPc(pc);
      });
    });
  }

  function pingAll() {
    pingGeneration += 1;
    const gen = pingGeneration;
    pcs.forEach((pc) => { pingPc(pc, gen); });
  }

  function initCapabilityPills() {
    const setPill = (id, ok, txt) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.toggle("ok", !!ok);
      if (txt) el.textContent = txt;
    };
    setPill("pill-cap", !!plugins, plugins ? "iOS" : "Web");
    setPill("pill-motion", !!(plugins?.MTMotion || plugins?.Motion), "🧭");
    setPill("pill-haptic", !!plugins?.Haptics, "📳");
    setPill("pill-speech", !!plugins?.MTSpeech, "🎙️");
    setPill("pill-clip", !!plugins?.MTClipboard, "📋");
    setPill("pill-awake", !!plugins?.KeepAwake, "🔒");
  }

  function initAutoConnect() {
    const chk = document.getElementById("chk-auto-connect");
    const banner = document.getElementById("auto-banner");
    const lbl = document.getElementById("auto-label");
    const sub = document.getElementById("auto-sub");
    const cancelBtn = document.getElementById("btn-cancel-auto");

    let autoOn = false;
    try { autoOn = localStorage.getItem(LS_AUTO) === "1"; } catch (_) {}
    if (chk) {
      chk.checked = autoOn;
      chk.addEventListener("change", () => {
        autoOn = !!chk.checked;
        try { localStorage.setItem(LS_AUTO, autoOn ? "1" : "0"); } catch (_) {}
        if (!autoOn && autoTimer) {
          clearInterval(autoTimer);
          autoTimer = null;
          if (banner) banner.hidden = true;
        }
      });
    }

    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
        if (banner) banner.hidden = true;
        showToast("Đã hủy tự kết nối — chạm ô PC bên dưới.");
      });
    }

    if (!autoOn) return;
    let lastId = "";
    try { lastId = localStorage.getItem(LS_LAST_ID) || ""; } catch (_) {}
    const target = pcs.find((p) => p.id === lastId) || pcs[0];
    if (!target || !banner || !lbl || !sub) return;

    let left = 2;
    banner.hidden = false;
    lbl.textContent = `Tự mở ${target.name} sau ${left}s...`;
    sub.textContent = "Nhấn Hủy để chọn máy khác";
    autoTimer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(autoTimer);
        autoTimer = null;
        connectToPc(target);
      } else {
        lbl.textContent = `Tự mở ${target.name} sau ${left}s...`;
      }
    }, 1000);
  }

  function bindFormAndNativeTests() {
    document.getElementById("btn-hdr-add")?.addEventListener("click", () => openPcModal(null));
    document.getElementById("btn-hdr-qr")?.addEventListener("click", openQrModal);
    document.getElementById("btn-close-qr")?.addEventListener("click", closeQrModal);
    document.getElementById("btn-qr-pick-img")?.addEventListener("click", async () => {
      const nativeQr = plugins?.MTQRScanner;
      if (!nativeQr || typeof nativeQr.pickImage !== "function") {
        showToast("Tính năng chọn ảnh QR hoạt động trên app iOS/iPadOS.");
        return;
      }
      try {
        const res = await nativeQr.pickImage();
        if (res && res.value) handleQrPayload(res.value);
      } catch (err) {
        const msg = String(err?.message || err || "");
        if (!/cancel/i.test(msg) && msg) showToast(msg);
      }
    });
    document.getElementById("modal-qr-scan")?.addEventListener("click", (e) => {
      if (e.target && e.target.id === "modal-qr-scan") closeQrModal();
    });
    document.getElementById("frm-qr-manual")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = document.getElementById("inp-qr-manual");
      if (inp && inp.value) handleQrPayload(inp.value);
    });

    const aboutModal = document.getElementById("modal-about");
    const closeAbout = () => { if (aboutModal) aboutModal.hidden = true; };
    document.getElementById("btn-hdr-about")?.addEventListener("click", () => {
      if (aboutModal) aboutModal.hidden = false;
    });
    document.getElementById("btn-close-about")?.addEventListener("click", closeAbout);
    document.getElementById("btn-ok-about")?.addEventListener("click", closeAbout);
    aboutModal?.addEventListener("click", (e) => {
      if (e.target === aboutModal) closeAbout();
    });

    document.querySelectorAll(".proto-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".proto-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        selectedProto = btn.getAttribute("data-proto") || "http";
        const portInp = document.getElementById("inp-pc-port");
        if (portInp) portInp.value = selectedProto === "https" ? "8443" : "8444";
      });
    });

    document.getElementById("btn-close-modal")?.addEventListener("click", closePcModal);
    document.getElementById("modal-add-pc")?.addEventListener("click", (e) => {
      if (e.target && e.target.id === "modal-add-pc") closePcModal();
    });

    document.getElementById("btn-delete-pc")?.addEventListener("click", () => {
      const editId = document.getElementById("inp-pc-edit-id")?.value || "";
      if (!editId) return;
      pcs = pcs.filter((x) => x.id !== editId);
      savePcs();
      closePcModal();
      renderPcs();
      pingAll();
      showToast("Đã xóa máy khỏi danh sách.");
    });

    const frm = document.getElementById("frm-add-pc");
    if (frm) {
      frm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
        const editId = document.getElementById("inp-pc-edit-id")?.value || "";
        const nameInp = document.getElementById("inp-pc-name");
        const hostInp = document.getElementById("inp-pc-host");
        const portInp = document.getElementById("inp-pc-port");
        const parsed = normalizeTarget(hostInp?.value, portInp?.value, selectedProto);
        if (!parsed.host) {
          showToast("Hãy nhập địa chỉ IP hoặc link PC.");
          return;
        }
        const label = String(nameInp?.value || "").trim() || `PC (${parsed.host})`;
        let targetItem = editId ? pcs.find((p) => p.id === editId) : null;
        if (!targetItem) {
          targetItem = pcs.find((p) => p.host === parsed.host && Number(p.port) === parsed.port && p.proto === parsed.proto);
        }
        if (targetItem) {
          targetItem.name = label;
          targetItem.proto = parsed.proto;
          targetItem.host = parsed.host;
          targetItem.port = parsed.port;
        } else {
          targetItem = { id: `pc_${Date.now()}`, name: label, proto: parsed.proto, host: parsed.host, port: parsed.port };
          pcs.unshift(targetItem);
        }
        savePcs();
        closePcModal();
        renderPcs();
        connectToPc(targetItem);
      });
    }

    document.getElementById("btn-refresh-all")?.addEventListener("click", () => {
      pingAll();
      showToast("Đang dò lại danh sách PC...");
    });
    document.getElementById("btn-open-standby-offline")?.addEventListener("click", () => {
      window.location.href = "controller.html?mode=standby";
    });

    const diag = document.getElementById("native-diag");
    document.getElementById("btn-test-haptic")?.addEventListener("click", async () => {
      if (plugins?.Haptics?.impact) {
        try {
          await plugins.Haptics.impact({ style: "MEDIUM" });
          if (diag) diag.textContent = "✓ Rung Taptic Engine OK!";
        } catch (err) {
          if (diag) diag.textContent = `Lỗi Taptic: ${err}`;
        }
      } else {
        if (diag) diag.textContent = "Taptic hoạt động trên iPhone/iPad.";
      }
    });

    let motionHandle = null;
    document.getElementById("btn-test-motion")?.addEventListener("click", async () => {
      const nativeMotion = plugins?.MTMotion || plugins?.Motion;
      if (motionHandle && typeof motionHandle.remove === "function") {
        await motionHandle.remove();
        motionHandle = null;
        if (typeof nativeMotion?.stop === "function") {
          await nativeMotion.stop().catch(() => {});
        }
        if (diag) diag.textContent = "Đã tắt thử CoreMotion.";
        return;
      }
      if (nativeMotion?.addListener) {
        try {
          if (diag) diag.textContent = "Đang chờ CoreMotion...";
          motionHandle = await nativeMotion.addListener("accel", (ev) => {
            const r = ev?.rotationRate || {};
            if (diag) {
              diag.textContent = `Gyro OK · (${Number(r.alpha || 0).toFixed(1)}, ${Number(r.beta || 0).toFixed(1)}, ${Number(r.gamma || 0).toFixed(1)})`;
            }
          });
          if (typeof nativeMotion.start === "function") {
            await nativeMotion.start();
          }
        } catch (err) {
          if (diag) diag.textContent = `Lỗi CoreMotion: ${err}`;
        }
      } else {
        if (diag) diag.textContent = "CoreMotion hoạt động trên iPhone/iPad.";
      }
    });

    let speechListening = false;
    let speechHandles = [];
    const clearSpeechHandles = async () => {
      const list = speechHandles.splice(0, speechHandles.length);
      for (const h of list) {
        try { if (h && typeof h.remove === "function") await h.remove(); } catch (_) {}
      }
    };
    document.getElementById("btn-test-speech")?.addEventListener("click", async () => {
      const nativeSpeech = plugins?.MTSpeech;
      if (!nativeSpeech || typeof nativeSpeech.start !== "function") {
        if (diag) diag.textContent = "Mic iOS vi-VN hoạt động trên iPhone/iPad.";
        return;
      }
      if (speechListening) {
        speechListening = false;
        try { await nativeSpeech.stop(); } catch (_) {}
        if (diag) diag.textContent = "⏳ Đang chốt câu...";
        return;
      }
      await clearSpeechHandles();
      try {
        speechHandles.push(await nativeSpeech.addListener("partial", (ev) => {
          if (diag && ev?.text) diag.textContent = `🎙️ "${ev.text}"`;
        }));
        speechHandles.push(await nativeSpeech.addListener("final", async (ev) => {
          speechListening = false;
          await clearSpeechHandles();
          if (diag) {
            diag.textContent = ev?.text ? `✓ Mic: "${ev.text}"` : "Mic sẵn sàng (chưa nghe rõ).";
          }
        }));
        speechHandles.push(await nativeSpeech.addListener("error", async (ev) => {
          speechListening = false;
          await clearSpeechHandles();
          if (diag) diag.textContent = `Lỗi Mic: ${ev?.message || "Không xác định"}`;
        }));
        speechListening = true;
        if (diag) diag.textContent = "🎙️ Đang nghe (vi-VN)...";
        await nativeSpeech.start({ lang: "vi-VN" });
      } catch (err) {
        speechListening = false;
        await clearSpeechHandles();
        if (diag) diag.textContent = `Lỗi Mic: ${err?.message || err}`;
      }
    });
  }

  initSplashScreen();
  initCapabilityPills();
  renderPcs();
  bindFormAndNativeTests();
  initAutoConnect();
  pingAll();
})();
