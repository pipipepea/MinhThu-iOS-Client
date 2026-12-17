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
      if (Array.isArray(parsed)) return parsed;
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

  const net = window.MTNetwork;
  function normalizeTarget(host,port,proto) {
    try { return net.parse(host,port,proto); } catch { return {}; }
  }

  function cancelAuto() {
    clearInterval(autoTimer);
    autoTimer = null;
    document.getElementById('auto-banner').hidden = true;
  }

  function connectToPc(pc) {
    cancelAuto();
    try {
      const {origin} = net.parse(pc.host,pc.port,pc.proto);
      const params = new URLSearchParams({pc:origin,name:pc.name,id:pc.id});
      location.assign('controller.html?' + params);
    } catch { showToast('Địa chỉ không hợp lệ. Chọn Sửa để cập nhật.'); }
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

  function handleQrPayload(raw) {
    try {
      const ext = extractQrTarget(raw);
      if (!ext.str) throw Error("Empty QR");
      let target = net.parse(ext.str);
      let token = ext.tokenHint || "";
      if (/^https?:/.test(ext.str)) {
        try {
          const u = new URL(ext.str);
          const qpTok = (u.searchParams.get("token") || "").trim();
          if (qpTok) token = qpTok;
        } catch (_) {}
      }
      const isIpOrLocal = /^(\d{1,3}\.){3}\d{1,3}$/.test(target.host) || target.host.endsWith(".local");
      if (target.proto === "https" && target.port === 8443 && isIpOrLocal) {
        target = net.parse(`${target.host}:8444`, 8444, "http");
      }
      if (token) localStorage.setItem(net.tokenKey(target.origin), token);
      let item = pcs.find((p) => normalizeTarget(p.host, p.port, p.proto).origin === target.origin);
      if (!item) {
        item = { ...target, id: "pc_" + Date.now(), name: ext.nameHint || `PC (${target.host})` };
        pcs.unshift(item);
        savePcs();
        renderPcs();
      } else if (ext.nameHint && !item.name) {
        item.name = ext.nameHint;
        savePcs();
        renderPcs();
      }
      closeQrModal();
      showToast(`✓ Đã quét: ${target.host}:${target.port}`);
      setTimeout(() => connectToPc(item), 120);
      return true;
    } catch {
      showToast("Không nhận ra địa chỉ PC trong mã QR.");
      return false;
    }
  }

  async function openQrModal() {
    cancelAuto();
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

  const cards = new Map();
  function renderPcs() {
    const list = document.getElementById('pc-list');
    list.replaceChildren();
    cards.clear();
    for (const pc of pcs) {
      const target = normalizeTarget(pc.host,pc.port,pc.proto);
      const card = document.createElement('article');
      card.innerHTML = '<button class="open"><small>'+esc(target.kind || 'PC')+'</small><strong>'+
        esc(pc.name)+'</strong><span>'+esc(target.origin || pc.host)+'</span><output aria-live="polite"></output></button>'+
        '<button class="edit">Sửa</button>';
      card.querySelector('.open').onclick = ()=>connectToPc(pc);
      card.querySelector('.edit').onclick = ()=>openPcModal(pc);
      list.append(card);
      cards.set(pc.id,card);
    }
    if (!pcs.length) list.textContent = 'Nhấn + để thêm máy tính.';
  }

  async function pingAll() {
    const gen = ++pingGeneration;
    await Promise.all(pcs.map(async pc=>{
      const card = cards.get(pc.id);
      const label = card.querySelector('output');
      const target = normalizeTarget(pc.host,pc.port,pc.proto);
      card.className = 'pending';
      label.textContent = 'Đang dò…';
      let result = target.origin ? await net.probe(target.origin) : {error:'Sai địa chỉ'};
      if (!result.ok && target.kind==='Tailscale' && gen===pingGeneration) {
        label.textContent = result.error+' · thử lại…';
        await new Promise(resolve=>setTimeout(resolve,900));
        if (gen!==pingGeneration) return;
        result = await net.probe(target.origin);
      }
      if (gen!==pingGeneration) return;
      card.className = result.ok ? 'ready' : 'failed';
      label.textContent = result.ok ? result.host+' · '+result.ms+' ms' : result.error;
    }));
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
    const target = pcs.find((p) => p.id === lastId) ;
    if (!target || !banner || !lbl || !sub) return;

    let left = 5;
    banner.hidden = false;
    lbl.textContent = `Tự mở ${target.name} sau ${left}s...`;
    sub.textContent = "Nhấn Hủy để chọn máy khác";
    autoTimer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(autoTimer);
        autoTimer = null;
        cancelAuto();
        if (cards.get(target.id)?.classList.contains('ready')) connectToPc(target);
        else showToast('Máy chưa sẵn sàng. Chạm để kết nối thủ công.');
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

  document.addEventListener('pointerdown',cancelAuto,true);
  document.addEventListener('visibilitychange',()=>{
    if (!document.hidden) pingAll();
    else cancelAuto();
  });
  window.addEventListener('online',pingAll);
  initSplashScreen();
  initCapabilityPills();
  renderPcs();
  bindFormAndNativeTests();
  initAutoConnect();
  pingAll();
})();
