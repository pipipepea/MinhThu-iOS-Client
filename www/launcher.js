(function () {
  "use strict";

  const LS_PCS = "mt_ios_pcs_v1";
  const LS_LAST_ID = "mt_ios_last_pc_v1";
  const LS_AUTO = "mt_ios_autoconnect_v1";

  const DEFAULT_PCS = [
    { id: "pc_usb_hotspot", name: "PC qua cáp USB iPhone", proto: "http", host: "172.20.10.2", port: 8444 },
    { id: "pc_home_lan", name: "PC Nhà (Wi-Fi LAN)", proto: "http", host: "192.168.1.6", port: 8444 },
    { id: "pc_work_vpn", name: "PC Tailscale VPN", proto: "http", host: "100.70.187.31", port: 8444 },
  ];

  const cap = typeof window !== "undefined" ? window.Capacitor : null;
  const plugins = cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform() ? (cap.Plugins || {}) : null;

  let pcs = loadPcs();
  let selectedProto = "http";
  let autoTimer = null;
  let pingGeneration = 0;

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

  function normalizeTarget(rawHost, rawPort, fallbackProto) {
    let s = String(rawHost || "").trim();
    let proto = fallbackProto === "https" ? "https" : "http";
    let port = Number(rawPort) || (proto === "https" ? 8443 : 8444);

    if (/^https?:\/\//i.test(s)) {
      try {
        const u = new URL(s);
        proto = u.protocol === "https:" ? "https" : "http";
        s = u.hostname;
        if (u.port) port = Number(u.port);
      } catch (_) {}
    } else {
      s = s.replace(/\/.*$/, "");
      if (s.includes(":")) {
        const [h, p] = s.split(":", 2);
        s = h.trim();
        if (Number(p) > 0) port = Number(p);
      }
    }
    return { proto, host: s, port: Math.max(1, Math.min(65535, port)) };
  }

  function buildAppUrl(pc) {
    return `${pc.proto}://${pc.host}:${pc.port}/?mt_ios_app=1`;
  }

  function setStatus(id, mode, label) {
    const card = document.querySelector(`[data-pc-id="${id}"]`);
    const badge = document.querySelector(`[data-status-id="${id}"]`);
    if (card) card.classList.toggle("online", mode === "online");
    if (badge) {
      badge.className = `pc-status ${mode}`;
      badge.textContent = label;
    }
  }

  async function pingPc(pc, gen) {
    setStatus(pc.id, "checking", "Đang dò...");
    const base = `${pc.proto}://${pc.host}:${pc.port}`;
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const tm = ctrl ? setTimeout(() => ctrl.abort(), 1800) : 0;
    try {
      let resp = await fetch(`${base}/api/ios-ping`, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined });
      if (!resp.ok && resp.status === 404) {
        resp = await fetch(`${base}/api/apps/registry`, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined });
      }
      if (gen !== pingGeneration) return false;
      if (resp.ok) {
        let hostLabel = "Sẵn sàng";
        try {
          const data = await resp.json();
          if (data && data.host) hostLabel = `Online · ${data.host}`;
          else hostLabel = "Online";
        } catch (_) {
          hostLabel = "Online";
        }
        setStatus(pc.id, "online", hostLabel);
        return true;
      }
    } catch (_) {}
    finally {
      if (tm) clearTimeout(tm);
    }
    if (gen === pingGeneration) setStatus(pc.id, "offline", "Chưa thấy PC");
    return false;
  }

  function connectToPc(pc) {
    try { localStorage.setItem(LS_LAST_ID, pc.id); } catch (_) {}
    if (plugins?.Haptics?.impact) {
      Promise.resolve(plugins.Haptics.impact({ style: "LIGHT" })).catch(() => {});
    }
    window.location.href = buildAppUrl(pc);
  }

  function renderPcs() {
    const list = document.getElementById("pc-list");
    if (!list) return;
    if (!pcs.length) {
      list.innerHTML = '<div class="diag-box">Chưa có máy tính nào. Hãy nhập IP PC ở khung bên dưới.</div>';
      return;
    }
    list.innerHTML = pcs.map((pc) => `
      <div class="pc-card" data-pc-id="${esc(pc.id)}">
        <div class="pc-main">
          <div class="pc-title-row">
            <span class="pc-name">${esc(pc.name)}</span>
            <span class="pc-status" data-status-id="${esc(pc.id)}">Chờ kiểm tra</span>
          </div>
          <div class="pc-url">${esc(pc.proto)}://${esc(pc.host)}:${esc(pc.port)}</div>
        </div>
        <div class="pc-actions">
          <button type="button" class="btn-go" data-go="${esc(pc.id)}">Mở</button>
          <button type="button" class="btn-del" data-del="${esc(pc.id)}" title="Xóa">✕</button>
        </div>
      </div>
    `).join("");

    list.querySelectorAll("[data-go]").forEach((b) => {
      b.addEventListener("click", () => {
        const pc = pcs.find((x) => x.id === b.getAttribute("data-go"));
        if (pc) connectToPc(pc);
      });
    });
    list.querySelectorAll("[data-del]").forEach((b) => {
      b.addEventListener("click", () => {
        const id = b.getAttribute("data-del");
        pcs = pcs.filter((x) => x.id !== id);
        savePcs();
        renderPcs();
        pingAll();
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
    setPill("pill-cap", !!plugins, plugins ? "Native iOS Bridge" : "Browser Preview");
    setPill("pill-motion", !!(plugins?.MTMotion || plugins?.Motion), (plugins?.MTMotion || plugins?.Motion) ? "CoreMotion ✓" : "CoreMotion (iOS)");
    setPill("pill-haptic", !!plugins?.Haptics, plugins?.Haptics ? "Taptic ✓" : "Taptic (iOS)");
    setPill("pill-awake", !!plugins?.KeepAwake, plugins?.KeepAwake ? "KeepAwake ✓" : "KeepAwake (iOS)");
    setPill("pill-speech", !!plugins?.MTSpeech, plugins?.MTSpeech ? "Speech ✓" : "Mic iOS");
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
        showToast("Đã hủy tự kết nối — chọn PC bên dưới.");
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
    sub.textContent = `${target.proto}://${target.host}:${target.port}`;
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
    document.querySelectorAll(".proto-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".proto-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        selectedProto = btn.getAttribute("data-proto") || "http";
        const portInp = document.getElementById("inp-pc-port");
        if (portInp) portInp.value = selectedProto === "https" ? "8443" : "8444";
      });
    });

    const frm = document.getElementById("frm-add-pc");
    if (frm) {
      frm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
        const nameInp = document.getElementById("inp-pc-name");
        const hostInp = document.getElementById("inp-pc-host");
        const portInp = document.getElementById("inp-pc-port");
        const parsed = normalizeTarget(hostInp?.value, portInp?.value, selectedProto);
        if (!parsed.host) {
          showToast("Hãy nhập địa chỉ IP hoặc link PC.");
          return;
        }
        const label = String(nameInp?.value || "").trim() || `PC (${parsed.host})`;
        const existing = pcs.find((p) => p.host === parsed.host && Number(p.port) === parsed.port && p.proto === parsed.proto);
        const item = existing || { id: `pc_${Date.now()}`, name: label, proto: parsed.proto, host: parsed.host, port: parsed.port };
        item.name = label;
        if (!existing) pcs.unshift(item);
        savePcs();
        renderPcs();
        connectToPc(item);
      });
    }

    document.getElementById("btn-refresh-all")?.addEventListener("click", () => {
      pingAll();
      showToast("Đang dò lại danh sách PC...");
    });

    const diag = document.getElementById("native-diag");
    document.getElementById("btn-test-haptic")?.addEventListener("click", async () => {
      if (plugins?.Haptics?.impact) {
        try {
          await plugins.Haptics.impact({ style: "MEDIUM" });
          if (diag) diag.textContent = "✓ Đã kích hoạt rung Taptic Engine iOS!";
        } catch (err) {
          if (diag) diag.textContent = `Lỗi Taptic: ${err}`;
        }
      } else {
        if (diag) diag.textContent = "Đang chạy trên trình duyệt PC/Web (Taptic sẽ hoạt động khi đóng gói .ipa trên iPhone/iPad).";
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
          if (diag) diag.textContent = "Đang chờ dữ liệu CoreMotion...";
          motionHandle = await nativeMotion.addListener("accel", (ev) => {
            const r = ev?.rotationRate || {};
            const a = ev?.accelerationIncludingGravity || {};
            if (diag) {
              diag.textContent =
                `CoreMotion OK · rot=(${Number(r.alpha || 0).toFixed(1)}, ${Number(r.beta || 0).toFixed(1)}, ${Number(r.gamma || 0).toFixed(1)})` +
                ` · g=(${Number(a.x || 0).toFixed(2)}, ${Number(a.y || 0).toFixed(2)}, ${Number(a.z || 0).toFixed(2)})`;
            }
          });
          if (typeof nativeMotion.start === "function") {
            await nativeMotion.start();
          }
        } catch (err) {
          if (diag) diag.textContent = `Lỗi CoreMotion: ${err}`;
        }
      } else {
        if (diag) diag.textContent = "Chưa phát hiện Capacitor Native (CoreMotion sẽ hoạt động trong app .ipa trên iOS).";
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
        if (diag) diag.textContent = "Chưa phát hiện Native Speech (MTSpeech sẽ hoạt động sau khi build bản .ipa v2.9.8 trên iOS).";
        return;
      }
      if (speechListening) {
        speechListening = false;
        try { await nativeSpeech.stop(); } catch (_) {}
        if (diag) diag.textContent = "⏳ Đang chốt câu vừa nói...";
        return;
      }
      await clearSpeechHandles();
      try {
        speechHandles.push(await nativeSpeech.addListener("partial", (ev) => {
          if (diag && ev?.text) diag.textContent = `🎙️ Đang nghe: "${ev.text}"`;
        }));
        speechHandles.push(await nativeSpeech.addListener("final", async (ev) => {
          speechListening = false;
          await clearSpeechHandles();
          if (diag) {
            diag.textContent = ev?.text
              ? `✓ Mic iOS nhận diện: "${ev.text}"`
              : "Mic iOS sẵn sàng (chưa nghe thấy lời nói rõ).";
          }
        }));
        speechHandles.push(await nativeSpeech.addListener("error", async (ev) => {
          speechListening = false;
          await clearSpeechHandles();
          if (diag) diag.textContent = `Lỗi Mic iOS: ${ev?.message || "Không xác định"}`;
        }));
        speechListening = true;
        if (diag) diag.textContent = "🎙️ Đang nghe tiếng Việt (vi-VN)... nói thử rồi bấm lại để dừng.";
        await nativeSpeech.start({ lang: "vi-VN" });
      } catch (err) {
        speechListening = false;
        await clearSpeechHandles();
        if (diag) diag.textContent = `Lỗi mở Mic iOS: ${err?.message || err}`;
      }
    });
  }

  initCapabilityPills();
  renderPcs();
  bindFormAndNativeTests();
  initAutoConnect();
  pingAll();
})();
