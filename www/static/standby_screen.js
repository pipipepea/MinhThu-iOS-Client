(function () {
    "use strict";

    const WDAYS_VI = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
    const REPEAT_VI = { daily: "Hàng ngày", weekdays: "Thứ 2 – Thứ 6", once: "Một lần" };
    const LS_KEY = "minhthu_standby_cfg_v1";
    const LS_LIVE_CACHE = "minhthu_standby_live_cache_v1";

    const VN_CITY_COORDS = {
        hanoi: { name: "Hà Nội", lat: 21.0285, lon: 105.8542 },
        hcm: { name: "TP. Hồ Chí Minh", lat: 10.8231, lon: 106.6297 },
        danang: { name: "Đà Nẵng", lat: 16.0544, lon: 108.2022 },
        haiphong: { name: "Hải Phòng", lat: 20.8449, lon: 106.6881 },
        cantho: { name: "Cần Thơ", lat: 10.0452, lon: 105.7469 },
        binhduong: { name: "Bình Dương", lat: 10.9804, lon: 106.6519 },
        dongnai: { name: "Biên Hòa / Đồng Nai", lat: 10.9574, lon: 106.8427 },
        bacninh: { name: "Bắc Ninh", lat: 21.1861, lon: 106.0763 },
        nhatrang: { name: "Nha Trang", lat: 12.2388, lon: 109.1967 },
        dalat: { name: "Đà Lạt", lat: 11.9404, lon: 108.4583 },
    };

    const WMO_WEATHER_CLIENT = {
        0: ["Trời quang", "☀️"],
        1: ["Ít mây", "🌤️"],
        2: ["Có mây", "⛅"],
        3: ["Nhiều mây", "☁️"],
        45: ["Sương mù", "🌫️"],
        48: ["Sương mù dày", "🌫️"],
        51: ["Mưa phùn nhẹ", "🌦️"],
        53: ["Mưa phùn", "🌦️"],
        55: ["Mưa phùn dày", "🌧️"],
        61: ["Mưa nhẹ", "🌦️"],
        63: ["Mưa vừa", "🌧️"],
        65: ["Mưa to", "⛈️"],
        80: ["Mưa rào nhẹ", "🌦️"],
        81: ["Mưa rào", "🌧️"],
        82: ["Mưa rào rất to", "⛈️"],
        95: ["Có giông", "⛈️"],
        96: ["Mưa đá & Giông", "⛈️"],
        99: ["Giông mạnh", "⛈️"],
    };

    const CLOCK_CHOICES = [
        ["htc_flip", "🕐 HTC Lật"],
        ["nixie", "🟠 Nixie"],
        ["digital_glow", "⚡ Digital"],
        ["minimal_apple", "💎 Apple"],
        ["analog_neo", "⌚ Kim Neo"],
        ["retro_lcd", "📟 Retro LCD"],
        ["neon_ring", "⭕ Neon Vòng"],
        ["split_bold", "🔟 2 Tầng Lớn"],
        ["editorial", "✒️ Cổ điển Nghiêng"],
    ];
    const EFFECT_CHOICES = [
        ["aurora", "🌌 Cực quang"],
        ["starfield", "🌠 Sao băng"],
        ["matrix", "🟢 Ma trận"],
        ["wave", "🌊 Sóng"],
        ["dvd_glow", "📀 DVD"],
        ["pure_oled", "🌑 Đen OLED"],
    ];
    const LAYOUT_CHOICES = [
        ["balanced", "Cân đối"],
        ["clock_focus", "Nổi đồng hồ"],
        ["side_by_side", "Chia 2 cột"],
        ["compact", "Gọn nhẹ"],
    ];
    const COLOR_SWATCHES = ["#38bdf8", "#22c55e", "#f59e0b", "#f43f5e", "#a855f7", "#f8fafc"];
    const FONT_STACKS = {
        system: '"Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        mono: '"JetBrains Mono", "Cascadia Code", Consolas, monospace',
        serif: '"Playfair Display", Georgia, "Palatino Linotype", "Times New Roman", serif',
        rounded: '"Quicksand", "Nunito", "Segoe UI Rounded", ui-rounded, sans-serif',
        display: '"Orbitron", "Bahnschrift", Impact, "Segoe UI Black", sans-serif',
        condensed: '"Oswald", "Bahnschrift Condensed", "Arial Narrow", sans-serif',
        tech_hud: '"Share Tech Mono", "OCR A Extended", Consolas, monospace',
        handwriting: '"Dancing Script", "Segoe Script", cursive',
        slab: '"Roboto Slab", Rockwell, Georgia, serif',
        custom: 'inherit',
    };

    const GFONT_CATALOG_URL = "https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@600;800&family=Dancing+Script:wght@700&family=JetBrains+Mono:wght@700;800&family=Orbitron:wght@700;900&family=Oswald:wght@600;700&family=Playfair+Display:ital,wght@0,700;1,700&family=Quicksand:wght@700&family=Roboto+Slab:wght@700;800&family=Share+Tech+Mono&display=swap";
    const loadedCustomFonts = new Set();

    function ensureStandbyWebFonts(customFontStr) {
        if (typeof document === "undefined" || !document.head || typeof document.createElement !== "function") return;
        try {
            if (!document.getElementById("mt-sb-gfonts")) {
                const lnk = document.createElement("link");
                lnk.id = "mt-sb-gfonts";
                lnk.rel = "stylesheet";
                lnk.href = GFONT_CATALOG_URL;
                document.head.appendChild(lnk);
            }
            const raw = String(customFontStr || "").trim();
            if (raw) {
                const first = raw.split(",")[0].replace(/["']/g, "").trim();
                const skipGeneric = /^(inherit|sans-serif|serif|monospace|cursive|fantasy|system-ui)$/i;
                if (first && first.length >= 2 && first.length <= 48 && !skipGeneric.test(first) && !loadedCustomFonts.has(first.toLowerCase())) {
                    loadedCustomFonts.add(first.toLowerCase());
                    const cl = document.createElement("link");
                    cl.rel = "stylesheet";
                    cl.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(first).replace(/%20/g, "+")}:wght@400;600;700;800&display=swap`;
                    document.head.appendChild(cl);
                }
            }
        } catch (_) {}
    }

    function isTrackUrlValid(tr) {
        if (!tr || !tr.url) return false;
        const u = String(tr.url).trim();
        if (!u) return false;
        if (tr.type === "youtube" || isYoutubeUrl(u)) {
            return !!parseYoutubeEmbedUrl(u);
        }
        return /^(https?:\/\/|\/static\/|\/api\/standby\/media\/|data:audio\/)/i.test(u);
    }
    const TOGGLE_CHIPS = [
        ["showWeather", "🌤️ Thời tiết"],
        ["showWeatherDetails", "💨 Gió & Ẩm"],
        ["showGold", "🥇 Giá vàng"],
        ["showMarketRates", "💱 Tỷ giá USD"],
        ["showSchedule", "⏰ Lịch hẹn"],
        ["showAlerts", "🔔 Thẻ nhắc"],
        ["showDate", "📅 Ngày"],
        ["showTopBar", "🔝 Thanh trên"],
    ];
    const ESP32_IDLE_NAMES = {
        0: "Mochi Sleep (Mắt ngủ)",
        1: "Starfield Warp (Sao băng)",
        2: "Marquee (Chữ chạy)",
        3: "Breathing Wave (Sóng nhịp)",
        4: "Custom Media (Ảnh/GIF riêng)",
        5: "HTC Flip (Lật số + Thời tiết & Vàng)",
        6: "Matrix Rain (Mưa mã + Đồng hồ)",
        7: "Nixie Tube (6 ống chân không)",
        8: "Aurora Night (Cực quang + Đồng hồ)",
        9: "DVD Bounce (Đồng hồ nảy góc)",
    };

    function resolveEsp32IdleStyle(cfg) {
        const c = cfg || {};
        const ov = String(c.esp32IdleStyle || "auto").trim().toLowerCase();
        if (/^[0-9]$/.test(ov)) return Number(ov);
        const eff = c.effectStyle || "aurora";
        const clk = c.clockStyle || "htc_flip";
        if (eff === "matrix") return 6;
        if (eff === "starfield") return 1;
        if (eff === "wave") return 3;
        if (eff === "dvd_glow") return 9;
        if (clk === "nixie" || clk === "editorial") return 7;
        if (clk === "retro_lcd") return 6;
        if (clk === "neon_ring") return 8;
        if (clk === "htc_flip" || clk === "split_bold") return 5;
        return eff === "aurora" ? 8 : 5;
    }

    function isYoutubeUrl(rawUrl) {
        const s = String(rawUrl || "").trim().toLowerCase();
        return s.includes("youtube.com") || s.includes("youtu.be");
    }

    function parseYoutubeEmbedUrl(rawUrl, opts = {}) {
        const s = String(rawUrl || "").trim();
        if (!s) return "";
        const originParam = (typeof window !== "undefined" && window.location && /^https?:/i.test(window.location.origin || ""))
            ? `&origin=${encodeURIComponent(window.location.origin)}&widget_referrer=${encodeURIComponent(window.location.href || window.location.origin)}`
            : "";
        const apParam = opts && opts.autoplay ? "&autoplay=1" : "";
        const muteParam = opts && opts.mute ? "&mute=1" : "";
        const tail = `enablejsapi=1&rel=0&playsinline=1${apParam}${muteParam}${originParam}`;
        try {
            const u = new URL(s);
            const h = u.hostname.toLowerCase();
            if (h.includes("youtu.be")) {
                const vid = u.pathname.replace(/^\//, "").split("/")[0];
                const listId = u.searchParams.get("list");
                const listQ = listId ? `&list=${encodeURIComponent(listId)}` : "";
                return vid ? `https://www.youtube.com/embed/${encodeURIComponent(vid)}?${tail}${listQ}` : "";
            }
            if (h.includes("youtube.com")) {
                const listId = u.searchParams.get("list");
                const vId = u.searchParams.get("v");
                if (vId) {
                    const listQ = listId ? `&list=${encodeURIComponent(listId)}` : "";
                    return `https://www.youtube.com/embed/${encodeURIComponent(vId)}?${tail}${listQ}`;
                }
                if (u.pathname.startsWith("/shorts/")) {
                    const sid = u.pathname.split("/")[2] || "";
                    return sid ? `https://www.youtube.com/embed/${encodeURIComponent(sid)}?${tail}` : "";
                }
                if (u.pathname.startsWith("/embed/")) {
                    if (!u.searchParams.has("enablejsapi")) u.searchParams.set("enablejsapi", "1");
                    if (!u.searchParams.has("rel")) u.searchParams.set("rel", "0");
                    if (!u.searchParams.has("playsinline")) u.searchParams.set("playsinline", "1");
                    if (opts && opts.autoplay) u.searchParams.set("autoplay", "1");
                    if (opts && opts.mute) u.searchParams.set("mute", "1");
                    if (typeof window !== "undefined" && window.location && /^https?:/i.test(window.location.origin || "")) {
                        u.searchParams.set("origin", window.location.origin);
                        u.searchParams.set("widget_referrer", window.location.href || window.location.origin);
                    }
                    return u.toString();
                }
                if (listId) return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}&${tail}`;
            }
        } catch (_) {}
        return "";
    }

    function parseYoutubeVideoMeta(rawUrl) {
        const s = String(rawUrl || "").trim();
        let videoId = "";
        let listId = "";
        if (!s) return { videoId, listId };
        try {
            const u = new URL(s);
            const h = u.hostname.toLowerCase();
            listId = u.searchParams.get("list") || "";
            if (h.includes("youtu.be")) {
                videoId = (u.pathname.replace(/^\//, "").split("/")[0] || "").trim();
            } else if (h.includes("youtube.com")) {
                if (u.searchParams.get("v")) {
                    videoId = (u.searchParams.get("v") || "").trim();
                } else if (u.pathname.startsWith("/shorts/") || u.pathname.startsWith("/embed/")) {
                    videoId = (u.pathname.split("/")[2] || "").trim();
                }
            }
        } catch (_) {}
        return { videoId, listId };
    }

    function unlockAudioPlayback() {
        try {
            if (typeof window === "undefined") return;
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            if (!window._mtSbAudioCtx) window._mtSbAudioCtx = new Ctx();
            if (window._mtSbAudioCtx.state === "suspended" && typeof window._mtSbAudioCtx.resume === "function") {
                window._mtSbAudioCtx.resume().catch?.(() => {});
            }
        } catch (_) {}
    }

    if (typeof document !== "undefined" && typeof window !== "undefined" && !window._mtSbAudioUnlockBound) {
        window._mtSbAudioUnlockBound = true;
        const _unlockOnce = () => {
            unlockAudioPlayback();
            try {
                ["pointerdown", "touchstart", "click"].forEach((ev) => {
                    document.removeEventListener(ev, _unlockOnce);
                });
            } catch (_) {}
        };
        try {
            ["pointerdown", "touchstart", "click"].forEach((ev) => {
                document.addEventListener(ev, _unlockOnce, { passive: true });
            });
        } catch (_) {}
    }

    // Keep screen unlocked while Standby is visible (Wake Lock API + silent 1fps video playback fallback)
    const StandbyKeepAwake = (() => {
        let active = false;
        let wakeSentinel = null;
        let videoEl = null;
        let tickId = 0;
        let stream = null;

        async function acquireWakeLock() {
            if (!active || typeof navigator === "undefined" || !navigator.wakeLock || typeof navigator.wakeLock.request !== "function") return;
            try {
                if (wakeSentinel) return;
                wakeSentinel = await navigator.wakeLock.request("screen");
                wakeSentinel.addEventListener?.("release", () => { wakeSentinel = null; });
            } catch (_) {}
        }

        function startSilentVideoLoop() {
            if (typeof document === "undefined" || videoEl) return;
            try {
                const c = document.createElement("canvas");
                c.width = 4;
                c.height = 4;
                if (typeof c.captureStream !== "function") return;
                const ctx = c.getContext?.("2d");
                let flip = 0;
                const drawTiny = () => {
                    if (!ctx) return;
                    flip = 1 - flip;
                    ctx.fillStyle = flip ? "#010101" : "#020202";
                    ctx.fillRect(0, 0, 4, 4);
                };
                drawTiny();
                stream = c.captureStream(1);
                videoEl = document.createElement("video");
                videoEl.className = "mt-sb-keepawake-video";
                videoEl.muted = true;
                videoEl.playsInline = true;
                videoEl.loop = true;
                videoEl.setAttribute("muted", "");
                videoEl.setAttribute("playsinline", "");
                videoEl.setAttribute("aria-hidden", "true");
                videoEl.srcObject = stream;
                document.body?.appendChild?.(videoEl);
                videoEl.play?.().catch?.(() => {});
                tickId = setInterval(drawTiny, 1000);
            } catch (_) {}
        }

        function onVisChange() {
            if (active && typeof document !== "undefined" && document.visibilityState === "visible") {
                acquireWakeLock();
                videoEl?.play?.().catch?.(() => {});
            }
        }

        return {
            start() {
                if (active) return;
                active = true;
                try {
                    const ka = typeof window !== "undefined" ? window.Capacitor?.Plugins?.KeepAwake : null;
                    if (window.Capacitor?.isNativePlatform?.() && ka && typeof ka.keepAwake === "function") {
                        Promise.resolve(ka.keepAwake()).catch(() => {});
                    }
                } catch (_) {}
                acquireWakeLock();
                startSilentVideoLoop();
                if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
                    document.addEventListener("visibilitychange", onVisChange);
                }
            },
            stop() {
                active = false;
                try {
                    const ka = typeof window !== "undefined" ? window.Capacitor?.Plugins?.KeepAwake : null;
                    if (window.Capacitor?.isNativePlatform?.() && ka && typeof ka.allowSleep === "function") {
                        Promise.resolve(ka.allowSleep()).catch(() => {});
                    }
                } catch (_) {}
                if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
                    document.removeEventListener("visibilitychange", onVisChange);
                }
                if (tickId) { clearInterval(tickId); tickId = 0; }
                try { wakeSentinel?.release?.(); } catch (_) {}
                wakeSentinel = null;
                try {
                    if (videoEl) {
                        videoEl.pause?.();
                        videoEl.srcObject = null;
                        videoEl.remove?.();
                    }
                    stream?.getTracks?.().forEach?.((t) => t.stop?.());
                } catch (_) {}
                videoEl = null;
                stream = null;
            },
            isActive: () => active,
        };
    })();

    function requestElFullscreen(el) {
        if (!el || typeof document === "undefined") return;
        try {
            if (document.fullscreenElement || document.webkitFullscreenElement) return;
            const fn = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
            if (typeof fn === "function") {
                const res = fn.call(el);
                if (res && typeof res.catch === "function") res.catch(() => {});
            }
        } catch (_) {}
    }

    function exitAnyFullscreen() {
        if (typeof document === "undefined") return;
        try {
            if (document.fullscreenElement && typeof document.exitFullscreen === "function") {
                document.exitFullscreen().catch(() => {});
            } else if (document.webkitFullscreenElement && typeof document.webkitExitFullscreen === "function") {
                document.webkitExitFullscreen();
            }
        } catch (_) {}
    }

    function asciiClean(txt, maxLen = 36) {
        const s = String(txt || "").replace(/Đ/g, "D").replace(/đ/g, "d");
        const norm = typeof s.normalize === "function" ? s.normalize("NFKD") : s;
        return norm.replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, "").replace(/\s+/g, " ").trim().slice(0, maxLen);
    }

    function loadLocalCfg() {
        try {
            if (typeof localStorage === "undefined") return {};
            const raw = localStorage.getItem(LS_KEY);
            const obj = raw ? JSON.parse(raw) : null;
            return obj && typeof obj === "object" ? obj : {};
        } catch (_) {
            return {};
        }
    }

    function saveLocalCfg(cfg) {
        try {
            if (typeof localStorage !== "undefined") {
                localStorage.setItem(LS_KEY, JSON.stringify(cfg || {}));
            }
        } catch (_) {}
    }

    function loadLocalLiveCache() {
        try {
            if (typeof localStorage === "undefined") return {};
            const raw = localStorage.getItem(LS_LIVE_CACHE);
            const obj = raw ? JSON.parse(raw) : null;
            return obj && typeof obj === "object" ? obj : {};
        } catch (_) {
            return {};
        }
    }

    function saveLocalLiveCache(patch) {
        try {
            if (typeof localStorage === "undefined") return;
            const cur = loadLocalLiveCache();
            localStorage.setItem(LS_LIVE_CACHE, JSON.stringify({ ...cur, ...(patch || {}) }));
        } catch (_) {}
    }

    let _standaloneWeatherPending = false;
    async function fetchWeatherStandalone(cityKey, force = false) {
        if (typeof fetch !== "function" || _standaloneWeatherPending) return null;
        const cKey = String(cityKey || (latestState.config && latestState.config.cityKey) || "hanoi").toLowerCase();
        const preset = VN_CITY_COORDS[cKey] || VN_CITY_COORDS.hanoi;
        const cache = loadLocalLiveCache();
        const ageMs = Date.now() - Number(cache.weatherFetchedAt || 0);
        if (!force && cache.weather && cache.weather.cityKey === cKey && ageMs >= 0 && ageMs < 15 * 60 * 1000) {
            return cache.weather;
        }
        _standaloneWeatherPending = true;
        try {
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${preset.lat}&longitude=${preset.lon}`
                + `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m`
                + `&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FBangkok&forecast_days=1`;
            const resp = await fetch(url, { cache: "no-store" });
            if (!resp.ok) return null;
            const d = await resp.json();
            const cur = (d && d.current) || {};
            const daily = (d && d.daily) || {};
            const code = Number(cur.weather_code ?? 0);
            const wmo = WMO_WEATHER_CLIENT[code] || ["Có mây", "⛅"];
            const weatherObj = {
                cityKey: cKey,
                cityName: preset.name,
                tempC: cur.temperature_2m != null ? Math.round(Number(cur.temperature_2m)) : null,
                apparentC: cur.apparent_temperature != null ? Math.round(Number(cur.apparent_temperature)) : null,
                humidityPct: cur.relative_humidity_2m != null ? Math.round(Number(cur.relative_humidity_2m)) : null,
                windKmh: cur.wind_speed_10m != null ? Math.round(Number(cur.wind_speed_10m) * 10) / 10 : null,
                tempMin: Array.isArray(daily.temperature_2m_min) && daily.temperature_2m_min[0] != null ? Math.round(Number(daily.temperature_2m_min[0])) : null,
                tempMax: Array.isArray(daily.temperature_2m_max) && daily.temperature_2m_max[0] != null ? Math.round(Number(daily.temperature_2m_max[0])) : null,
                condition: wmo[0],
                icon: wmo[1],
                source: "Open-Meteo Direct (ĐT)",
                updatedAt: Math.floor(Date.now() / 1000),
            };
            latestState.weather = weatherObj;
            saveLocalLiveCache({ weather: weatherObj, weatherFetchedAt: Date.now() });
            for (const r of renderers) {
                if (r && r.isRunning()) r.refreshView();
            }
            return weatherObj;
        } catch (_) {
            return null;
        } finally {
            _standaloneWeatherPending = false;
        }
    }

    let _localSchedTimer = 0;
    const _localFiredMap = new Map();
    function startLocalScheduleTicker() {
        if (_localSchedTimer || typeof setInterval !== "function") return;
        const tick = () => {
            const cfg = latestState.config || {};
            const scheds = Array.isArray(cfg.schedules) ? cfg.schedules : [];
            if (!scheds.length) return;
            const now = new Date();
            const hm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
            const ymd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
            const wd = now.getDay(); // 0=Sun..6=Sat
            const firedAlerts = [];
            for (const s of scheds) {
                if (!s || s.enabled === false || String(s.time || "") !== hm) continue;
                const rep = String(s.repeat || "daily");
                if (rep === "weekdays" && (wd === 0 || wd === 6)) continue;
                const fKey = `${s.id || s.title}:${ymd}:${hm}`;
                if (_localFiredMap.get(fKey)) continue;
                _localFiredMap.set(fKey, true);
                firedAlerts.push({
                    id: `loc_al_${s.id || hm}_${Date.now()}`,
                    time: hm,
                    title: s.title || "Nhắc lịch",
                    silent: true,
                });
            }
            if (firedAlerts.length) {
                const cur = Array.isArray(latestState.activeAlerts) ? latestState.activeAlerts : [];
                latestState.activeAlerts = [...cur, ...firedAlerts].slice(-4);
                for (const r of renderers) {
                    if (r && r.isRunning()) r.refreshView();
                }
            }
        };
        _localSchedTimer = setInterval(tick, 25000);
    }

    let latestState = {
        config: {
            enabled: true,
            idleTimeoutSec: 90,
            clockStyle: "htc_flip",
            effectStyle: "aurora",
            layoutMode: "balanced",
            clockScale: 100,
            cardOpacity: 72,
            brightness: 100,
            effectSpeed: 1.0,
            accentColor: "#38bdf8",
            bgColor: "",
            textColor: "",
            cardRadius: 14,
            clockFont: "system",
            customFontFamily: "",
            bgImageDataUrl: "",
            bgImageOpacity: 45,
            bgAlbumUrls: [],
            bgAlbumIntervalSec: 12,
            mediaMode: "none",
            mediaUrl: "",
            mediaTitle: "",
            mediaPlaylist: [],
            mediaActiveIndex: 0,
            mediaVolumePct: 80,
            mediaLoop: true,
            mediaAutoNext: true,
            mediaAutoResume: true,
            mediaCollapsed: false,
            keepAwake: true,
            autoFullscreen: true,
            dimControlsAfterSec: 3,
            deepDimAfterSec: 0,
            deepDimLevelPct: 3,
            burnInProtectIntervalSec: 60,
            customCss: "",
            customHtmlSnippet: "",
            activeThemeId: "default",
            widgetOrder: ["weather", "market", "schedule"],
            showTopBar: true,
            showDate: true,
            showSeconds: true,
            showWeather: true,
            showWeatherDetails: true,
            showGold: true,
            showMarketRates: true,
            showSchedule: true,
            showAlerts: true,
            showCustomBanner: false,
            customBannerText: "",
            cityKey: "hanoi",
            cityName: "Hà Nội",
            refreshMinutes: 15,
            pushToEsp32: true,
            esp32IdleStyle: "auto",
            schedules: [],
            ...loadLocalCfg(),
        },
        weather: { ok: false, tempC: null, icon: "🌤️", conditionVi: "Đang tải...", humidity: null, windKmh: null, cityName: "Hà Nội" },
        gold: { ok: false, sjcBuy: null, sjcSell: null, ringBuy: null, ringSell: null, unit: "tr/lượng" },
        market: { ok: false, usdVnd: null, eurVnd: null, jpyVnd: null },
        activeAlerts: [],
        nextSchedule: null,
        themes: [],
        cities: [],
        esp32: { connected: false, port: "", idleStyle: 5, idleSec: 90 },
    };

    const renderers = new Set();
    let mobileOverlayCtrl = null;
    let mobileCallbacks = { onDismiss: null, onRefresh: null, onQuickConfig: null };
    let studioCtrl = null;

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function fmtNum(n, digits = 1) {
        if (typeof n !== "number" || !Number.isFinite(n)) return "--";
        return n.toFixed(digits);
    }

    function fmtVnd(n) {
        if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return "--";
        return `${Math.round(n).toLocaleString("vi-VN")}đ`;
    }

    function patchConfigLocal(patch, notifyRemoteFn) {
        if (!patch || typeof patch !== "object") return;
        latestState.config = { ...latestState.config, ...patch };
        saveLocalCfg(latestState.config);
        for (const r of renderers) {
            if (r && r.isRunning()) r.refreshView();
        }
        if (studioCtrl && typeof studioCtrl.syncFromState === "function") {
            studioCtrl.syncFromState(latestState);
        }
        if (typeof notifyRemoteFn === "function") {
            notifyRemoteFn(patch);
        }
    }

    function createRenderer(containerEl, opts = {}) {
        if (!containerEl) return null;
        const isPreview = !!opts.preview;
        const onWake = typeof opts.onWake === "function" ? opts.onWake : null;
        const onDismiss = typeof opts.onDismiss === "function" ? opts.onDismiss : null;
        const onRefresh = typeof opts.onRefresh === "function" ? opts.onRefresh : null;
        const onConfigPatch = typeof opts.onConfigPatch === "function" ? opts.onConfigPatch : null;
        const onTestAlert = typeof opts.onTestAlert === "function" ? opts.onTestAlert : null;

        const host = document.createElement("div");
        host.className = "mt-sb-host layout-balanced";
        host.innerHTML = `
            <style data-role="custom-style"></style>
            <img class="mt-sb-bg-img" data-role="bg-img-a" alt="" hidden />
            <img class="mt-sb-bg-img" data-role="bg-img-b" alt="" hidden />
            <canvas class="mt-sb-canvas" aria-hidden="true"></canvas>
            <div class="mt-sb-deep-dim-veil" data-role="deep-dim-veil"></div>
            <div class="mt-sb-burnin-flash" data-role="burnin-flash"></div>
            <div class="mt-sb-topbar" data-role="topbar">
                <div class="mt-sb-pill" data-role="top-pill">🌙 Màn hình chờ thông minh</div>
                <div class="mt-sb-top-actions">
                    <button type="button" class="mt-sb-icon-btn" data-act="refresh" title="Cập nhật Thời tiết & Giá vàng ngay">↻ Làm mới</button>
                    ${isPreview ? "" : '<button type="button" class="mt-sb-icon-btn" data-act="customize" title="Tùy chỉnh đồng hồ & hiệu ứng">⚙️ Chỉnh</button>'}
                    ${isPreview ? "" : '<button type="button" class="mt-sb-icon-btn" data-act="wake">✕ Đóng</button>'}
                </div>
            </div>
            <div class="mt-sb-stage" data-role="stage">
                <div class="mt-sb-center" data-role="center">
                    <div class="mt-sb-alerts" data-role="alerts"></div>
                    <div class="mt-sb-custom-banner" data-role="banner" hidden></div>
                    <div class="mt-sb-clock-wrap" data-role="clock"></div>
                    <div class="mt-sb-custom-widget" data-role="custom-widget" hidden></div>
                </div>
                <div class="mt-sb-widgets" data-role="widgets">
                    <div class="mt-sb-media-box mt-sb-media-chrome" data-role="media-box" hidden></div>
                    <div class="mt-sb-dock" data-role="dock"></div>
                    <div class="mt-sb-stack-dots" data-role="stack-dots" hidden></div>
                </div>
            </div>
            ${isPreview ? "" : '<div class="mt-sb-customizer" data-role="customizer" hidden></div>'}
            ${isPreview ? "" : '<div class="mt-sb-wake-hint">Chạm vào màn hình để về chế độ chuột · Nút ⚙️ tự mờ 80% sau 3s</div>'}
        `;
        containerEl.replaceChildren(host);

        const customStyleEl = host.querySelector('[data-role="custom-style"]');
        const bgImgA = host.querySelector('[data-role="bg-img-a"]');
        const bgImgB = host.querySelector('[data-role="bg-img-b"]');
        const canvas = host.querySelector("canvas");
        const burninFlashEl = host.querySelector('[data-role="burnin-flash"]');
        const topbarEl = host.querySelector('[data-role="topbar"]');
        const stageEl = host.querySelector('[data-role="stage"]');
        const centerEl = host.querySelector('[data-role="center"]');
        const alertsEl = host.querySelector('[data-role="alerts"]');
        const bannerEl = host.querySelector('[data-role="banner"]');
        const clockEl = host.querySelector('[data-role="clock"]');
        const customWidgetEl = host.querySelector('[data-role="custom-widget"]');
        const widgetsEl = host.querySelector('[data-role="widgets"]');
        const mediaBoxEl = host.querySelector('[data-role="media-box"]');
        const dockEl = host.querySelector('[data-role="dock"]');
        const stackDotsEl = host.querySelector('[data-role="stack-dots"]');
        const topPillEl = host.querySelector('[data-role="top-pill"]');
        const customizerEl = host.querySelector('[data-role="customizer"]');
        const btnRefresh = host.querySelector('[data-act="refresh"]');
        const btnCustomize = host.querySelector('[data-act="customize"]');
        const btnWake = host.querySelector('[data-act="wake"]');

        let dimTimer = 0;
        let deepDimTimer = 0;
        let burninTimer = 0;
        let burninIntervalMs = -1;
        let pixelShiftStep = 0;
        let albumTimer = 0;
        let albumIdx = 0;
        let activeBgLayer = 0;
        let lastAlbumSig = "";
        let lastMediaSig = "";

        function scheduleDeepDim() {
            if (isPreview) return;
            if (deepDimTimer) { clearTimeout(deepDimTimer); deepDimTimer = 0; }
            host.classList.remove("mt-sb-deep-dim");
            if (customizerEl && !customizerEl.hidden) return;
            const cfg = latestState.config || {};
            const sec = Number(cfg.deepDimAfterSec ?? 0);
            if (!running || sec <= 0) return;
            const lvl = Math.max(1, Math.min(30, Number(cfg.deepDimLevelPct ?? 3)));
            const veilOp = Math.max(0.7, Math.min(0.99, (100 - lvl) / 100));
            host.style.setProperty("--sb-deep-dim-veil", veilOp.toFixed(2));
            deepDimTimer = setTimeout(() => {
                if (running && (!customizerEl || customizerEl.hidden)) {
                    host.classList.add("mt-sb-deep-dim");
                }
            }, sec * 1000);
        }

        function clearDeepDim() {
            if (deepDimTimer) { clearTimeout(deepDimTimer); deepDimTimer = 0; }
            host.classList.remove("mt-sb-deep-dim");
        }

        function triggerBurnInPulse() {
            if (isPreview || !running) return;
            pixelShiftStep = (pixelShiftStep + 1) % 4;
            const shifts = [[0, 0], [3, -2], [-3, 2], [2, 3]];
            const [sx, sy] = shifts[pixelShiftStep];
            if (centerEl) centerEl.style.transform = `translate(${sx}px, ${sy}px)`;
            if (dockEl) dockEl.style.transform = `translate(${-sx}px, ${sy}px)`;
            if (burninFlashEl) {
                burninFlashEl.classList.remove("is-pulsing");
                void burninFlashEl.offsetWidth;
                burninFlashEl.classList.add("is-pulsing");
                setTimeout(() => { burninFlashEl.classList.remove("is-pulsing"); }, 520);
            }
        }

        function syncBurnInProtect() {
            if (isPreview) return;
            const sec = Number((latestState.config && latestState.config.burnInProtectIntervalSec) ?? 60);
            const nextMs = sec > 0 ? Math.max(30, Math.min(600, sec)) * 1000 : 0;
            if (nextMs === burninIntervalMs && (nextMs === 0 || burninTimer)) return;
            if (burninTimer) { clearInterval(burninTimer); burninTimer = 0; }
            burninIntervalMs = nextMs;
            if (running && nextMs > 0) {
                burninTimer = setInterval(triggerBurnInPulse, nextMs);
            }
        }

        function scheduleDimControls() {
            if (isPreview) return;
            if (dimTimer) { clearTimeout(dimTimer); dimTimer = 0; }
            host.classList.remove("mt-sb-controls-dim");
            scheduleDeepDim();
            if (customizerEl && !customizerEl.hidden) return;
            const sec = Math.max(1, Math.min(30, Number((latestState.config && latestState.config.dimControlsAfterSec) ?? 3)));
            dimTimer = setTimeout(() => {
                if (running && (!customizerEl || customizerEl.hidden)) {
                    host.classList.add("mt-sb-controls-dim");
                }
            }, sec * 1000);
        }

        if (btnRefresh) {
            btnRefresh.addEventListener("click", (e) => {
                e.stopPropagation();
                scheduleDimControls();
                if (onRefresh) onRefresh();
            });
        }
        if (btnCustomize && customizerEl) {
            btnCustomize.addEventListener("click", (e) => {
                e.stopPropagation();
                const openNext = !!customizerEl.hidden;
                customizerEl.hidden = !openNext;
                if (openNext) {
                    if (dimTimer) { clearTimeout(dimTimer); dimTimer = 0; }
                    clearDeepDim();
                    host.classList.remove("mt-sb-controls-dim");
                    renderCustomizer();
                } else {
                    scheduleDimControls();
                }
            });
        }
        if (btnWake) {
            btnWake.addEventListener("click", (e) => {
                e.stopPropagation();
                if (customizerEl) customizerEl.hidden = true;
                if (onWake) onWake();
            });
        }
        if (customizerEl) {
            ["click", "pointerdown", "touchstart"].forEach((ev) => {
                customizerEl.addEventListener(ev, (e) => {
                    e.stopPropagation();
                    host.classList.remove("mt-sb-controls-dim");
                });
            });
        }
        if (mediaBoxEl) {
            ["click", "pointerdown", "touchstart"].forEach((ev) => {
                mediaBoxEl.addEventListener(ev, (e) => {
                    e.stopPropagation();
                    scheduleDimControls();
                });
            });
        }
        if (!isPreview && onWake) {
            host.addEventListener("click", (e) => {
                if (e.target && e.target.closest && e.target.closest(".mt-sb-alert-card, .mt-sb-customizer, .mt-sb-media-box, [data-act]")) return;
                if (customizerEl && !customizerEl.hidden) {
                    customizerEl.hidden = true;
                    scheduleDimControls();
                    return;
                }
                e.stopPropagation();
                onWake();
            });
        }

        function renderCustomizer() {
            if (!customizerEl) return;
            const c = latestState.config || {};
            customizerEl.innerHTML = `
                <div class="mt-sb-cust-hdr">
                    <span>🎛️ Chỉnh nhanh Giao diện Màn hình chờ</span>
                    <button type="button" class="mt-sb-icon-btn" data-cust-close="1">✓ Xong</button>
                </div>
                <div>
                    <div class="mt-sb-cust-sec">Tự động mở màn hình chờ</div>
                    <label><input type="checkbox" data-cust-enabled ${c.enabled ? 'checked' : ''}> Bật tự động khi không thao tác</label>
                    <label>Thời gian chờ
                        <select data-cust-idle>${[30,60,90,120,180,240].map(sec => `<option value="${sec}" ${Number(c.idleTimeoutSec) === sec ? 'selected' : ''}>${sec} giây</option>`).join('')}</select>
                    </label>
                    <p>Tắt tự động vẫn cho phép mở thủ công bằng nút mặt trăng.</p>
                    <div class="mt-sb-cust-sec">Kiểu đồng hồ</div>
                    <div class="mt-sb-chip-row">${CLOCK_CHOICES.map(([k, lbl]) =>
                        `<button type="button" class="mt-sb-chip${(c.clockStyle || "htc_flip") === k ? " active" : ""}" data-cust-clock="${k}">${lbl}</button>`
                    ).join("")}</div>
                </div>
                <div>
                    <div class="mt-sb-cust-sec">Hiệu ứng nền</div>
                    <div class="mt-sb-chip-row">${EFFECT_CHOICES.map(([k, lbl]) =>
                        `<button type="button" class="mt-sb-chip${(c.effectStyle || "aurora") === k ? " active" : ""}" data-cust-effect="${k}">${lbl}</button>`
                    ).join("")}</div>
                </div>
                <div>
                    <div class="mt-sb-cust-sec">Bố cục &amp; Màu nhấn</div>
                    <div class="mt-sb-chip-row" style="margin-bottom:6px">${LAYOUT_CHOICES.map(([k, lbl]) =>
                        `<button type="button" class="mt-sb-chip${(c.layoutMode || "balanced") === k ? " active" : ""}" data-cust-layout="${k}">${lbl}</button>`
                    ).join("")}</div>
                    <div class="mt-sb-swatch-row">${COLOR_SWATCHES.map((hex) =>
                        `<button type="button" class="mt-sb-swatch${String(c.accentColor || "#38bdf8").toLowerCase() === hex ? " active" : ""}" style="background:${hex}" data-cust-color="${hex}" aria-label="${hex}"></button>`
                    ).join("")}<button type="button" class="mt-sb-chip" data-cust-test="1">🔔 Thử thẻ nhắc</button></div>
                </div>
                <div class="mt-sb-cust-sliders">
                    <label class="mt-sb-cust-sl"><span>Cỡ đồng hồ: <b>${c.clockScale ?? 100}%</b></span><input type="range" min="55" max="180" step="5" value="${c.clockScale ?? 100}" data-cust-rng="clockScale" /></label>
                    <label class="mt-sb-cust-sl"><span>Độ sáng: <b>${c.brightness ?? 100}%</b></span><input type="range" min="40" max="100" step="5" value="${c.brightness ?? 100}" data-cust-rng="brightness" /></label>
                    <label class="mt-sb-cust-sl"><span>Độ mờ thẻ: <b>${c.cardOpacity ?? 72}%</b></span><input type="range" min="20" max="95" step="5" value="${c.cardOpacity ?? 72}" data-cust-rng="cardOpacity" /></label>
                    <label class="mt-sb-cust-sl"><span>Tốc độ hiệu ứng: <b>${Number(c.effectSpeed ?? 1).toFixed(1)}×</b></span><input type="range" min="0.3" max="2.2" step="0.1" value="${c.effectSpeed ?? 1.0}" data-cust-rng="effectSpeed" /></label>
                </div>
                <div>
                    <div class="mt-sb-cust-sec">Hiển thị &amp; Bảo vệ OLED</div>
                    <div class="mt-sb-chip-row">${TOGGLE_CHIPS.map(([k, lbl]) =>
                        `<button type="button" class="mt-sb-chip${c[k] !== false ? " active" : ""}" data-cust-tog="${k}">${lbl}</button>`
                    ).join("")}
                    <button type="button" class="mt-sb-chip${Number(c.deepDimAfterSec || 0) > 0 ? " active" : ""}" data-cust-deepdim="1">🌑 Dim 3% (${Number(c.deepDimAfterSec || 0) > 0 ? `${c.deepDimAfterSec}s` : "Tắt"})</button>
                    <button type="button" class="mt-sb-chip${Number(c.burnInProtectIntervalSec ?? 60) > 0 ? " active" : ""}" data-cust-burnin="1">⚡ Chống lưu ảnh (1p)</button>
                    </div>
                </div>
            `;

            customizerEl.querySelector('[data-cust-enabled]').addEventListener('change', e => {
                patchConfigLocal({ enabled: e.target.checked }, onConfigPatch);
                mobileOverlayCtrl?.resetIdleTimer?.();
            });
            customizerEl.querySelector('[data-cust-idle]').addEventListener('change', e => {
                patchConfigLocal({ idleTimeoutSec: Number(e.target.value) }, onConfigPatch);
                mobileOverlayCtrl?.resetIdleTimer?.();
            });
            const closeBtn = customizerEl.querySelector("[data-cust-close]");
            if (closeBtn) closeBtn.addEventListener("click", () => {
                customizerEl.hidden = true;
                scheduleDimControls();
            });

            customizerEl.querySelectorAll("[data-cust-clock]").forEach((b) => {
                b.addEventListener("click", () => {
                    patchConfigLocal({ clockStyle: b.getAttribute("data-cust-clock") }, onConfigPatch);
                    renderCustomizer();
                });
            });
            customizerEl.querySelectorAll("[data-cust-effect]").forEach((b) => {
                b.addEventListener("click", () => {
                    patchConfigLocal({ effectStyle: b.getAttribute("data-cust-effect") }, onConfigPatch);
                    renderCustomizer();
                });
            });
            customizerEl.querySelectorAll("[data-cust-layout]").forEach((b) => {
                b.addEventListener("click", () => {
                    patchConfigLocal({ layoutMode: b.getAttribute("data-cust-layout") }, onConfigPatch);
                    renderCustomizer();
                });
            });
            customizerEl.querySelectorAll("[data-cust-tog]").forEach((b) => {
                b.addEventListener("click", () => {
                    const key = b.getAttribute("data-cust-tog");
                    const curVal = (latestState.config || {})[key] !== false;
                    patchConfigLocal({ [key]: !curVal }, onConfigPatch);
                    renderCustomizer();
                });
            });
            const deepDimBtn = customizerEl.querySelector("[data-cust-deepdim]");
            if (deepDimBtn) {
                deepDimBtn.addEventListener("click", () => {
                    const cur = Number((latestState.config || {}).deepDimAfterSec || 0);
                    patchConfigLocal({ deepDimAfterSec: cur > 0 ? 0 : 60, deepDimLevelPct: 3 }, onConfigPatch);
                    scheduleDeepDim();
                    renderCustomizer();
                });
            }
            const burnInBtn = customizerEl.querySelector("[data-cust-burnin]");
            if (burnInBtn) {
                burnInBtn.addEventListener("click", () => {
                    const cur = Number((latestState.config || {}).burnInProtectIntervalSec ?? 60);
                    patchConfigLocal({ burnInProtectIntervalSec: cur > 0 ? 0 : 60 }, onConfigPatch);
                    syncBurnInProtect();
                    renderCustomizer();
                });
            }
            customizerEl.querySelectorAll("[data-cust-color]").forEach((b) => {
                b.addEventListener("click", () => {
                    patchConfigLocal({ accentColor: b.getAttribute("data-cust-color") }, onConfigPatch);
                    renderCustomizer();
                });
            });
            customizerEl.querySelectorAll("[data-cust-rng]").forEach((inp) => {
                const key = inp.getAttribute("data-cust-rng");
                inp.addEventListener("input", () => {
                    const val = key === "effectSpeed" ? Number(inp.value) : Math.round(Number(inp.value));
                    const lbl = inp.parentNode && inp.parentNode.querySelector("b");
                    if (lbl) lbl.textContent = key === "effectSpeed" ? `${val.toFixed(1)}×` : `${val}%`;
                    patchConfigLocal({ [key]: val }, null);
                });
                inp.addEventListener("change", () => {
                    const val = key === "effectSpeed" ? Number(inp.value) : Math.round(Number(inp.value));
                    patchConfigLocal({ [key]: val }, onConfigPatch);
                });
            });
            const testBtn = customizerEl.querySelector("[data-cust-test]");
            if (testBtn) {
                testBtn.addEventListener("click", () => {
                    if (onTestAlert) {
                        onTestAlert();
                    } else {
                        const d = new Date();
                        latestState.activeAlerts = [{
                            id: `local_${Date.now()}`,
                            time: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`,
                            title: "Thẻ nhắc nổi im lặng (Xem thử)",
                            silent: true,
                        }];
                        renderAlertsAndDock();
                    }
                });
            }
        }

        let running = false;
        let rafId = 0;
        let clockTimer = 0;
        let lastH = -1;
        let lastM = -1;
        let lastS = -1;
        let dvd = { x: 40, y: 40, vx: 1.4, vy: 1.05, hue: 195 };
        let stars = Array.from({ length: 58 }, (_, i) => ({
            a: (i * 137.5) * Math.PI / 180,
            d: (i % 19) / 19,
            s: 0.004 + (i % 5) * 0.0014,
        }));
        let matrixDrops = Array.from({ length: 36 }, (_, i) => (i * 7) % 30);

        function syncBgAlbumImages(cfg) {
            const album = Array.isArray(cfg.bgAlbumUrls) ? cfg.bgAlbumUrls.filter(Boolean) : [];
            const fallbackSingle = String(cfg.bgImageDataUrl || "").trim();
            const urls = album.length > 0 ? album : (fallbackSingle ? [fallbackSingle] : []);
            const sig = `${urls.length}:${urls[0] || ""}:${urls[urls.length - 1] || ""}:${cfg.bgAlbumIntervalSec || 12}`;
            const applyLayerSrc = (url) => {
                if (url) url = window.pcResource(url);
                if (!bgImgA || !bgImgB) return;
                if (!url) {
                    bgImgA.hidden = true; bgImgB.hidden = true;
                    bgImgA.classList.remove("is-active"); bgImgB.classList.remove("is-active");
                    return;
                }
                if (urls.length === 1) {
                    if (bgImgA.src !== url) bgImgA.src = url;
                    bgImgA.hidden = false;
                    bgImgA.classList.add("is-active");
                    bgImgB.hidden = true;
                    bgImgB.classList.remove("is-active");
                    return;
                }
                activeBgLayer = 1 - activeBgLayer;
                const incoming = activeBgLayer === 0 ? bgImgA : bgImgB;
                const outgoing = activeBgLayer === 0 ? bgImgB : bgImgA;
                if (incoming.src !== url) incoming.src = url;
                incoming.hidden = false;
                incoming.classList.add("is-active");
                outgoing.classList.remove("is-active");
            };
            if (sig !== lastAlbumSig) {
                lastAlbumSig = sig;
                if (albumTimer) { clearInterval(albumTimer); albumTimer = 0; }
                albumIdx = 0;
                applyLayerSrc(urls[0] || "");
                if (urls.length > 1 && running) {
                    const sec = Math.max(5, Math.min(120, Number(cfg.bgAlbumIntervalSec || 12)));
                    albumTimer = setInterval(() => {
                        if (!running) return;
                        albumIdx = (albumIdx + 1) % urls.length;
                        applyLayerSrc(urls[albumIdx]);
                    }, sec * 1000);
                }
            }
        }

        function applyVisualCssVars() {
            const cfg = latestState.config || {};
            host.style.setProperty("--sb-accent", cfg.accentColor || "#38bdf8");
            host.style.setProperty("--sb-bg", cfg.bgColor || "#040812");
            host.style.setProperty("--sb-text", cfg.textColor || "#f8fafc");
            const radNum = Math.max(0, Math.min(28, Number(cfg.cardRadius ?? 14)));
            host.style.setProperty("--sb-radius", `${radNum}px`);
            const customFont = String(cfg.customFontFamily || "").trim();
            ensureStandbyWebFonts(customFont);
            const resolvedFont = (cfg.clockFont === "custom" && customFont)
                ? customFont
                : (FONT_STACKS[cfg.clockFont] || (customFont || FONT_STACKS.system));
            host.style.setProperty("--sb-clock-font", resolvedFont);
            const bgOp = Math.max(0.1, Math.min(1.0, Number(cfg.bgImageOpacity ?? 45) / 100));
            host.style.setProperty("--sb-bg-img-opacity", bgOp.toFixed(2));
            syncBgAlbumImages(cfg);

            const lay = ["balanced", "clock_focus", "side_by_side", "compact"].includes(cfg.layoutMode)
                ? cfg.layoutMode
                : "balanced";
            const scaleNum = Math.max(0.55, Math.min(1.8, Number(cfg.clockScale ?? 100) / 100));
            const effScale = lay === "clock_focus" ? Math.min(1.9, scaleNum * 1.12) : scaleNum;
            const alphaNum = Math.max(0.2, Math.min(0.95, Number(cfg.cardOpacity ?? 72) / 100));
            const briNum = Math.max(0.4, Math.min(1.0, Number(cfg.brightness ?? 100) / 100));
            host.style.setProperty("--sb-clock-scale", effScale.toFixed(2));
            host.style.setProperty("--sb-card-alpha", alphaNum.toFixed(2));
            host.style.setProperty("--sb-brightness", briNum.toFixed(2));
            if (clockEl) {
                clockEl.style.fontFamily = resolvedFont;
                clockEl.style.transform = "";
            }
            const wasDimmed = host.classList.contains("mt-sb-controls-dim");
            const wasLand = host.classList.contains("is-ios-landscape");
            host.className = `mt-sb-host layout-${lay}${wasDimmed ? " mt-sb-controls-dim" : ""}${wasLand ? " is-ios-landscape" : ""}`;
            syncIosLandscapeMode();
            if (customStyleEl) {
                const rawCss = String(cfg.customCss || "").replace(/<\/?style[^>]*>/gi, "");
                if (customStyleEl.textContent !== rawCss) customStyleEl.textContent = rawCss;
            }
            if (topbarEl) {
                const showTop = cfg.showTopBar !== false;
                topbarEl.style.display = (isPreview && !showTop) ? "none" : "";
            }
            if (topPillEl) {
                topPillEl.style.display = cfg.showTopBar === false ? "none" : "";
            }
        }

        function renderClock(force) {
            applyVisualCssVars();
            const cfg = latestState.config || {};
            const accent = cfg.accentColor || "#38bdf8";

            const d = new Date();
            const hh = d.getHours();
            const mm = d.getMinutes();
            const ss = d.getSeconds();
            if (!force && hh === lastH && mm === lastM && ss === lastS) return;

            const hChanged = hh !== lastH;
            const mChanged = mm !== lastM;
            const sChanged = ss !== lastS;
            lastH = hh;
            lastM = mm;
            lastS = ss;

            const hStr = String(hh).padStart(2, "0");
            const mStr = String(mm).padStart(2, "0");
            const sStr = String(ss).padStart(2, "0");
            const dateStr = `${WDAYS_VI[d.getDay()]}, ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
            const style = cfg.clockStyle || "htc_flip";
            const showSec = cfg.showSeconds !== false;

            if (topPillEl) {
                const effNames = {
                    aurora: "🌌 Cực quang",
                    starfield: "🌠 Sao băng",
                    matrix: "🟢 Ma trận",
                    wave: "🌊 Sóng nhịp",
                    dvd_glow: "📀 Neon Bounce",
                    pure_oled: "🌑 OLED Tiết kiệm",
                };
                topPillEl.textContent = `${effNames[cfg.effectStyle] || "🌙 Màn hình chờ"} · ${cfg.cityName || "Hà Nội"}`;
            }

            let html = "";
            if (style === "nixie") {
                const digits = [...hStr, ":", ...mStr, ...(showSec ? [":", ...sStr] : [])];
                html = `<div class="mt-sb-nixie-row">${digits.map((ch) => (
                    ch === ":" ? '<span class="mt-sb-nixie-sep">:</span>' : `<div class="mt-sb-nixie-tube">${ch}</div>`
                )).join("")}</div>`;
            } else if (style === "digital_glow") {
                html = `<div class="mt-sb-digital">${hStr}:${mStr}${showSec ? `<span class="mt-sb-sec-sm">${sStr}</span>` : ""}</div>`;
            } else if (style === "minimal_apple") {
                html = `<div class="mt-sb-minimal">${hStr}:${mStr}</div>`;
            } else if (style === "analog_neo") {
                const secAng = ss * 6;
                const minAng = mm * 6 + ss * 0.1;
                const hrAng = (hh % 12) * 30 + mm * 0.5;
                html = `
                    <div class="mt-sb-analog-box">
                        <svg class="mt-sb-analog-svg" viewBox="0 0 120 120">
                            <circle cx="60" cy="60" r="54" fill="rgba(10,16,30,0.75)" stroke="rgba(148,163,184,0.35)" stroke-width="2.5"/>
                            <circle cx="60" cy="60" r="48" fill="none" stroke="${esc(accent)}" stroke-opacity="0.35" stroke-width="1"/>
                            <line x1="60" y1="60" x2="60" y2="30" stroke="#f8fafc" stroke-width="4" stroke-linecap="round" transform="rotate(${hrAng} 60 60)"/>
                            <line x1="60" y1="60" x2="60" y2="20" stroke="#cbd5e1" stroke-width="2.6" stroke-linecap="round" transform="rotate(${minAng} 60 60)"/>
                            ${showSec ? `<line x1="60" y1="68" x2="60" y2="15" stroke="${esc(accent)}" stroke-width="1.6" stroke-linecap="round" transform="rotate(${secAng} 60 60)"/>` : ""}
                            <circle cx="60" cy="60" r="4" fill="${esc(accent)}"/>
                        </svg>
                        <div class="mt-sb-digital" style="font-size:clamp(34px,7vw,56px)">${hStr}:${mStr}</div>
                    </div>
                `;
            } else if (style === "retro_lcd") {
                html = `<div class="mt-sb-lcd">${hStr}:${mStr}${showSec ? `<span style="font-size:0.42em;opacity:0.8;margin-left:6px">${sStr}</span>` : ""}</div>`;
            } else if (style === "neon_ring") {
                const circ = 2 * Math.PI * 52;
                const offset = circ * (1 - (ss / 60));
                html = `
                    <div class="mt-sb-neon-ring">
                        <svg viewBox="0 0 120 120">
                            <circle cx="60" cy="60" r="52" fill="rgba(10,16,30,0.52)" stroke="rgba(148,163,184,0.22)" stroke-width="4.5"/>
                            <circle cx="60" cy="60" r="52" fill="none" stroke="${esc(accent)}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"/>
                        </svg>
                        <div class="mt-sb-neon-ring-time">
                            <span>${hStr}:${mStr}</span>
                            ${showSec ? `<span class="mt-sb-neon-ring-sec">${sStr}s</span>` : ""}
                        </div>
                    </div>
                `;
            } else if (style === "split_bold") {
                html = `<div class="mt-sb-split-bold"><span class="hh">${hStr}</span><span class="mm">${mStr}</span></div>`;
            } else if (style === "editorial") {
                html = `<div class="mt-sb-editorial">${hStr}:${mStr}</div>`;
            } else {
                html = `
                    <div class="mt-sb-htc-row">
                        <div class="mt-sb-flip-card${hChanged ? " flip-tick" : ""}">${hStr}</div>
                        <span class="mt-sb-colon" style="opacity:${ss % 2 === 0 ? 1 : 0.35}">:</span>
                        <div class="mt-sb-flip-card${mChanged ? " flip-tick" : ""}">${mStr}</div>
                        ${showSec ? `<div class="mt-sb-flip-card sec${sChanged ? " flip-tick" : ""}">${sStr}</div>` : ""}
                    </div>
                `;
            }
            if (cfg.showDate !== false) {
                html += `<div class="mt-sb-date-line">${esc(dateStr)}</div>`;
            }
            clockEl.innerHTML = html;
            if (bannerEl) {
                const bTxt = String(cfg.customBannerText || "").trim();
                if (cfg.showCustomBanner && bTxt) {
                    bannerEl.textContent = bTxt;
                    bannerEl.hidden = false;
                } else {
                    bannerEl.hidden = true;
                }
            }

            if (cfg.effectStyle === "pure_oled" && ss === 0) {
                const shiftX = ((mm % 5) - 2) * 3;
                const shiftY = ((mm % 3) - 1) * 3;
                centerEl.style.transform = `translate(${shiftX}px, ${shiftY}px)`;
            } else if (cfg.effectStyle !== "pure_oled" && Number(cfg.burnInProtectIntervalSec ?? 60) <= 0 && centerEl.style.transform) {
                centerEl.style.transform = "";
            }
        }

        function renderAlertsAndDock() {
            const cfg = latestState.config || {};
            const w = latestState.weather || {};
            const g = latestState.gold || {};
            const m = latestState.market || {};
            const alerts = Array.isArray(latestState.activeAlerts) ? latestState.activeAlerts : [];
            const nextSc = latestState.nextSchedule;

            if (cfg.showSchedule === false || cfg.showAlerts === false || alerts.length === 0) {
                alertsEl.innerHTML = "";
            } else {
                alertsEl.innerHTML = alerts.map((a) => `
                    <div class="mt-sb-alert-card" data-alert-id="${esc(a.id)}">
                        <div class="mt-sb-alert-left">
                            <span class="mt-sb-alert-time">🔔 ${esc(a.time)}</span>
                            <span class="mt-sb-alert-title">${esc(a.title)}</span>
                        </div>
                        <button type="button" class="mt-sb-alert-dismiss" data-dismiss-id="${esc(a.id)}">✓ Đã xem</button>
                    </div>
                `).join("");
                alertsEl.querySelectorAll("[data-dismiss-id]").forEach((btn) => {
                    btn.addEventListener("click", (e) => {
                        e.stopPropagation();
                        const aid = btn.getAttribute("data-dismiss-id");
                        latestState.activeAlerts = (latestState.activeAlerts || []).filter((x) => x.id !== aid);
                        renderAlertsAndDock();
                        if (onDismiss) onDismiss(aid);
                    });
                });
            }

            const builders = {
                weather: () => {
                    if (cfg.showWeather === false) return "";
                    const tempTxt = w.tempC != null ? `${Math.round(w.tempC)}°C` : "--°C";
                    const windTxt = w.windKmh != null ? `Gió ${w.windKmh} km/h` : "";
                    const mmTxt = (w.minC != null && w.maxC != null) ? `${Math.round(w.minC)}°–${Math.round(w.maxC)}°` : "";
                    const humTxt = w.humidity != null ? `Ẩm ${w.humidity}%` : "";
                    const detailParts = cfg.showWeatherDetails !== false ? [humTxt, windTxt, mmTxt].filter(Boolean) : [];
                    return `
                        <div class="mt-sb-card mt-sb-card-weather" data-slide-key="weather">
                            <div class="mt-sb-card-lbl">${esc(w.icon || "⛅")} ${esc(w.cityName || cfg.cityName || "Hà Nội")}</div>
                            <div class="mt-sb-weather-main"><span class="mt-sb-temp-big">${esc(tempTxt)}</span><span class="mt-sb-cond-txt">${esc(w.conditionVi || "")}</span></div>
                            ${detailParts.length ? `<div class="mt-sb-card-sub">${esc(detailParts.join(" · "))}</div>` : ""}
                        </div>
                    `;
                },
                market: () => {
                    const showG = cfg.showGold !== false;
                    const showM = cfg.showMarketRates !== false;
                    if (!showG && !showM) return "";
                    const sjcS = g.sjcSell != null ? fmtNum(g.sjcSell, 1) : "--";
                    const sjcB = g.sjcBuy != null ? fmtNum(g.sjcBuy, 1) : "--";
                    const rS = g.ringSell != null ? fmtNum(g.ringSell, 1) : "--";
                    const rB = g.ringBuy != null ? fmtNum(g.ringBuy, 1) : "--";
                    const hdrLbl = showG ? `🥇 Giá vàng (${esc(g.unit || "tr/lượng")})` : "💱 Tỷ giá (VND)";
                    const bodyHtml = showG ? `
                        <div class="mt-sb-gold-grid">
                            <span class="g-hdr"></span><span class="g-hdr">Mua vào</span><span class="g-hdr">Bán ra</span>
                            <span class="g-name">SJC</span><span class="g-cell g-buy">${esc(sjcB)}</span><span class="g-cell g-sell">${esc(sjcS)}</span>
                            <span class="g-name">9999</span><span class="g-cell g-buy">${esc(rB)}</span><span class="g-cell g-sell">${esc(rS)}</span>
                        </div>
                    ` : `<div class="mt-sb-weather-main"><span class="mt-sb-temp-big" style="font-size:20px;color:#7dd3fc">${esc(fmtVnd(m.usdVnd))}</span></div>`;
                    const fxParts = [];
                    if (showM) {
                        if (showG) fxParts.push(`USD <b>${esc(fmtVnd(m.usdVnd))}</b>`);
                        if (m.eurVnd != null) fxParts.push(`EUR <b>${esc(fmtVnd(m.eurVnd))}</b>`);
                    }
                    const fxHtml = fxParts.length ? `<div class="mt-sb-card-sub mt-sb-fx-row">${fxParts.join(" · ")}</div>` : "";
                    return `
                        <div class="mt-sb-card mt-sb-card-market" data-slide-key="market">
                            <div class="mt-sb-card-lbl">${hdrLbl}</div>
                            ${bodyHtml}
                            ${fxHtml}
                        </div>
                    `;
                },
                schedule: () => {
                    if (cfg.showSchedule === false) return "";
                    const repTxt = (nextSc && REPEAT_VI[nextSc.repeat]) ? ` · ${esc(REPEAT_VI[nextSc.repeat])}` : "";
                    if (nextSc) {
                        return `
                            <div class="mt-sb-card mt-sb-card-schedule" data-slide-key="schedule">
                                <div class="mt-sb-card-lbl">⏰ Nhắc lịch${repTxt}</div>
                                <div class="mt-sb-sched-main"><span class="mt-sb-sched-time">${esc(nextSc.time)}</span><span class="mt-sb-sched-title">${esc(nextSc.title)}</span></div>
                            </div>
                        `;
                    }
                    return `
                        <div class="mt-sb-card mt-sb-card-schedule" data-slide-key="schedule">
                            <div class="mt-sb-card-lbl">⏰ Nhắc lịch</div>
                            <div class="mt-sb-card-sub">Chưa có lịch hẹn</div>
                        </div>
                    `;
                },
            };

            const order = Array.isArray(cfg.widgetOrder) && cfg.widgetOrder.length
                ? cfg.widgetOrder
                : ["weather", "market", "schedule"];
            const cards = order.map((k) => (builders[k] ? builders[k]() : "")).filter(Boolean);
            dockEl.innerHTML = cards.join("");
            dockEl.style.display = cards.length ? "" : "none";

            if (customWidgetEl) {
                const rawTmpl = String(cfg.customHtmlSnippet || "").trim();
                if (rawTmpl) {
                    const d = new Date();
                    const tok = {
                        time: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`,
                        date: `${WDAYS_VI[d.getDay()]}, ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`,
                        city: esc(w.cityName || cfg.cityName || "Hà Nội"),
                        temp: w.tempC != null ? `${Math.round(w.tempC)}°C` : "--",
                        humidity: w.humidity != null ? `${w.humidity}%` : "--",
                        wind: w.windKmh != null ? `${w.windKmh} km/h` : "--",
                        sjc: g.sjcSell != null ? fmtNum(g.sjcSell, 1) : "--",
                        ring9999: g.ringSell != null ? fmtNum(g.ringSell, 1) : "--",
                        usd: fmtVnd(m.usdVnd),
                        eur: fmtVnd(m.eurVnd),
                        nextSchedule: nextSc ? `${esc(nextSc.time)} ${esc(nextSc.title)}` : "Không có",
                        banner: esc(cfg.customBannerText || ""),
                    };
                    const safeHtml = rawTmpl
                        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
                        .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, "")
                        .replace(/javascript\s*:/gi, "")
                        .replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k) => (k in tok ? tok[k] : ""));
                    customWidgetEl.innerHTML = safeHtml;
                    customWidgetEl.hidden = false;
                } else {
                    customWidgetEl.innerHTML = "";
                    customWidgetEl.hidden = true;
                }
            }
            renderMediaSection();
            syncIosLandscapeMode();
        }

        let stackIdx = 0;
        let stackTimer = 0;
        let stackPauseUntil = 0;
        let stackResizeBound = null;

        function isIosLandscape() {
            if (host.parentElement && host.parentElement.classList && host.parentElement.classList.contains("pv-phone-port")) return false;
            if (host.parentElement && host.parentElement.classList && host.parentElement.classList.contains("pv-phone-land")) return true;
            const cfg = latestState.config || {};
            if (cfg.layoutMode === "side_by_side") return true;
            if (!isPreview && typeof window !== "undefined" && window.innerWidth > window.innerHeight && window.innerHeight <= 600) return true;
            return false;
        }

        function getStackSlides() {
            const arr = [];
            if (mediaBoxEl && !mediaBoxEl.hidden) arr.push(mediaBoxEl);
            if (dockEl && typeof dockEl.querySelectorAll === "function") {
                dockEl.querySelectorAll(".mt-sb-card").forEach((el) => arr.push(el));
            }
            return arr;
        }

        function applyStackSlide(nextIdx) {
            const slides = getStackSlides();
            const land = isIosLandscape();
            host.classList.toggle("is-ios-landscape", land);
            if (!land || slides.length <= 1) {
                slides.forEach((el) => el.classList?.remove?.("mt-sb-slide-active", "mt-sb-slide-prev", "mt-sb-slide-next"));
                if (stackDotsEl) {
                    stackDotsEl.innerHTML = "";
                    stackDotsEl.hidden = true;
                }
                return;
            }
            const n = slides.length;
            stackIdx = ((Number(nextIdx) || 0) % n + n) % n;
            const prevIdx = (stackIdx - 1 + n) % n;
            slides.forEach((el, i) => {
                el.classList?.remove?.("mt-sb-slide-active", "mt-sb-slide-prev", "mt-sb-slide-next");
                if (i === stackIdx) el.classList?.add?.("mt-sb-slide-active");
                else if (i === prevIdx) el.classList?.add?.("mt-sb-slide-prev");
                else el.classList?.add?.("mt-sb-slide-next");
            });
            if (stackDotsEl) {
                stackDotsEl.innerHTML = slides.map((_, i) => `<button type="button" class="mt-sb-stack-dot${i === stackIdx ? " is-active" : ""}" data-stack-dot="${i}" aria-label="Thẻ ${i + 1}"></button>`).join("");
                stackDotsEl.hidden = false;
                stackDotsEl.querySelectorAll?.("[data-stack-dot]")?.forEach?.((d) => {
                    d.addEventListener("click", (e) => {
                        e.stopPropagation();
                        stackPauseUntil = Date.now() + 12000;
                        applyStackSlide(Number(d.getAttribute("data-stack-dot") || 0));
                    });
                });
            }
        }

        function stopStackCarousel() {
            if (stackTimer) {
                clearInterval(stackTimer);
                stackTimer = 0;
            }
        }

        function startStackCarousel() {
            stopStackCarousel();
            if (!running || !isIosLandscape() || getStackSlides().length <= 1) return;
            stackTimer = setInterval(() => {
                if (!running || !isIosLandscape() || getStackSlides().length <= 1) {
                    stopStackCarousel();
                    return;
                }
                if (Date.now() < stackPauseUntil || mediaShowPlaylist || mediaShowVol) return;
                applyStackSlide(stackIdx + 1);
            }, 6500);
        }

        function syncIosLandscapeMode() {
            applyStackSlide(stackIdx);
            if (running && isIosLandscape() && getStackSlides().length > 1) {
                if (!stackTimer) startStackCarousel();
            } else {
                stopStackCarousel();
            }
        }

        if (widgetsEl && typeof widgetsEl.addEventListener === "function") {
            let touchStartY = 0;
            widgetsEl.addEventListener("touchstart", (e) => {
                if (!isIosLandscape() || !e.touches || !e.touches.length) return;
                touchStartY = e.touches[0].clientY;
            }, { passive: true });
            widgetsEl.addEventListener("touchend", (e) => {
                if (!isIosLandscape() || !touchStartY || !e.changedTouches || !e.changedTouches.length) return;
                const dy = e.changedTouches[0].clientY - touchStartY;
                touchStartY = 0;
                if (Math.abs(dy) > 28) {
                    e.stopPropagation();
                    stackPauseUntil = Date.now() + 12000;
                    applyStackSlide(stackIdx + (dy < 0 ? 1 : -1));
                }
            }, { passive: true });
        }

        let mediaPlaying = false;
        let mediaWasPlaying = false;
        let mediaShowPlaylist = false;
        let mediaShowVol = false;
        let mediaCurVolPct = 80;
        let desiredMediaVolPct = 80;
        let fadeTimer = 0;
        let autoPlayTimer = 0;
        let autoPlaySecLeft = 0;
        let ytAutoplayCheckTimer = 0;
        let ytFallbackTimer = 0;
        let userManuallyPaused = false;
        let ytPlayerReady = false;
        let ytNeedsTapUnmute = false;
        let ytMutedRetryDone = false;
        let ytUnmuteTried = false;
        let pendingFadeIn = false;
        let ytIframeSeq = 0;
        let activeAudioEl = null;
        let activeYtFrame = null;
        let activeYtPlayer = null;
        let ytMsgListener = null;

        function cancelAutoPlayCountdown() {
            if (autoPlayTimer) {
                clearInterval(autoPlayTimer);
                autoPlayTimer = 0;
            }
            autoPlaySecLeft = 0;
        }

        function clearYtAutoplayCheck() {
            if (ytAutoplayCheckTimer) {
                clearTimeout(ytAutoplayCheckTimer);
                ytAutoplayCheckTimer = 0;
            }
        }

        function clearYtFallbackTimer() {
            if (ytFallbackTimer) {
                clearTimeout(ytFallbackTimer);
                ytFallbackTimer = 0;
            }
        }

        function ensureYtIframeApi(cb) {
            if (typeof window === "undefined" || typeof document === "undefined") return;
            if (window.YT && typeof window.YT.Player === "function") {
                try { cb(); } catch (_) {}
                return;
            }
            window._mtSbYtWaiters = window._mtSbYtWaiters || [];
            window._mtSbYtWaiters.push(cb);
            if (!window._mtSbYtLoading) {
                window._mtSbYtLoading = true;
                const prevReady = window.onYouTubeIframeAPIReady;
                window.onYouTubeIframeAPIReady = () => {
                    try { if (typeof prevReady === "function") prevReady(); } catch (_) {}
                    const waiters = window._mtSbYtWaiters || [];
                    window._mtSbYtWaiters = [];
                    waiters.forEach((fn) => { try { fn(); } catch (_) {} });
                };
                try {
                    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
                        const sc = document.createElement("script");
                        sc.src = "https://www.youtube.com/iframe_api";
                        sc.async = true;
                        document.head?.appendChild?.(sc);
                    }
                } catch (_) {}
            }
        }

        function cancelMediaFade() {
            if (fadeTimer) {
                clearInterval(fadeTimer);
                fadeTimer = 0;
            }
        }

        function sendYtCommand(func, args) {
            if (activeYtPlayer && ytPlayerReady && typeof activeYtPlayer[func] === "function") {
                try {
                    activeYtPlayer[func](...(args || []));
                    return;
                } catch (_) {}
            }
            if (!activeYtFrame || !activeYtFrame.contentWindow) return;
            try {
                activeYtFrame.contentWindow.postMessage(JSON.stringify({ event: "command", func, args: args || [] }), "*");
            } catch (_) {}
        }

        function setImmediateMediaVol(pct) {
            const p = Math.max(0, Math.min(100, Number(pct)));
            mediaCurVolPct = p;
            desiredMediaVolPct = p;
            if (activeAudioEl) {
                try {
                    activeAudioEl.volume = Math.max(0, Math.min(1, p / 100));
                    activeAudioEl.muted = p <= 0;
                } catch (_) {}
            }
            if (activeYtPlayer && ytPlayerReady) {
                try {
                    if (typeof activeYtPlayer.setVolume === "function") activeYtPlayer.setVolume(Math.round(p));
                    if (p <= 0 && typeof activeYtPlayer.mute === "function") {
                        activeYtPlayer.mute();
                    } else if (p > 0 && typeof activeYtPlayer.isMuted === "function" && activeYtPlayer.isMuted() && typeof activeYtPlayer.unMute === "function") {
                        activeYtPlayer.unMute();
                    }
                    return;
                } catch (_) {}
            }
            if (activeYtFrame) {
                sendYtCommand("setVolume", [Math.round(p)]);
                if (p <= 0) sendYtCommand("mute", []);
                else sendYtCommand("unMute", []);
            }
        }

        function rampMediaVolume(fromPct, toPct, durationMs, onDone) {
            cancelMediaFade();
            const start = Math.max(0, Math.min(100, Number(fromPct)));
            const end = Math.max(0, Math.min(100, Number(toPct)));
            const steps = Math.max(1, Math.round((durationMs || 600) / 40));
            let step = 0;
            setImmediateMediaVol(start);
            fadeTimer = setInterval(() => {
                step++;
                const frac = Math.min(1, step / steps);
                setImmediateMediaVol(start + (end - start) * frac);
                if (frac >= 1) {
                    cancelMediaFade();
                    if (typeof onDone === "function") onDone();
                }
            }, 40);
        }

        function getEffectivePlaylist(cfg) {
            const pl = Array.isArray(cfg.mediaPlaylist) ? cfg.mediaPlaylist.filter((x) => x && x.url) : [];
            if (pl.length) return pl;
            const mMode = String(cfg.mediaMode || "none");
            const mUrl = String(cfg.mediaUrl || "").trim();
            if (mMode !== "none" && mUrl) {
                return [{
                    id: "single",
                    title: String(cfg.mediaTitle || "").trim() || (isYoutubeUrl(mUrl) ? "YouTube / Sách nói" : "Sách nói / Audio"),
                    url: mUrl,
                    type: mMode === "youtube" || isYoutubeUrl(mUrl) ? "youtube" : "audio",
                }];
            }
            return [];
        }

        const failedTrackKeys = new Set();
        let mediaStatusHint = "";

        const SVG_PREV = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>';
        const SVG_NEXT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M16 6h2v12h-2zm-1.5 6L6 18V6z"/></svg>';
        const SVG_PLAY = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
        const SVG_PAUSE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';
        const SVG_LIST = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>';
        const SVG_VOL = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M3 10v4h4l5 5V5L7 10H3zm13.5 2A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/></svg>';
        const SVG_VOL_MUTE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z"/></svg>';
        const SVG_VIDEO = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="14" height="12" rx="2.5"/><path d="m16 10 6-3.5v11L16 14z"/></svg>';
        const SVG_CHEV_UP = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>';
        const SVG_NOTE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg>';

        function pickValidTrackIndex(tracks, preferredIdx) {
            if (!Array.isArray(tracks) || !tracks.length) return -1;
            const n = tracks.length;
            const start = Math.max(0, Math.min(n - 1, Number(preferredIdx || 0)));
            for (let off = 0; off < n; off++) {
                const i = (start + off) % n;
                const tr = tracks[i];
                if (isTrackUrlValid(tr) && !failedTrackKeys.has(String(tr.url || "").trim())) {
                    return i;
                }
            }
            return -1;
        }

        function handleTrackError(tr, reason) {
            if (tr && tr.url) failedTrackKeys.add(String(tr.url).trim());
            const cfg = latestState.config || {};
            const tracks = getEffectivePlaylist(cfg);
            const curIdx = tracks.findIndex((x) => x && tr && x.url === tr.url);
            const nextIdx = pickValidTrackIndex(tracks, curIdx >= 0 ? (curIdx + 1) % tracks.length : 0);
            mediaPlaying = false;
            clearYtAutoplayCheck();
            cancelMediaFade();
            if (nextIdx >= 0 && tracks[nextIdx] && tracks[nextIdx].url !== (tr && tr.url)) {
                mediaStatusHint = `Đã bỏ qua link lỗi (${reason || "không phát được"}), chuyển bài ${nextIdx + 1}...`;
                mediaWasPlaying = true;
                lastMediaSig = "";
                const nextTr = tracks[nextIdx];
                patchConfigLocal({
                    mediaActiveIndex: nextIdx,
                    mediaMode: nextTr.type || "youtube",
                    mediaUrl: nextTr.url,
                    mediaTitle: nextTr.title || "",
                }, onConfigPatch);
                setTimeout(() => playCurrentTrack(true), 280);
            } else {
                mediaStatusHint = `⚠️ Không phát được link trong danh sách (${reason || "lỗi"})`;
                updateMediaControlUi();
            }
        }

        function updateMediaControlUi() {
            if (!mediaBoxEl) return;
            const cfg = latestState.config || {};
            const targetVol = Math.max(0, Math.min(100, Number(cfg.mediaVolumePct ?? 80)));
            desiredMediaVolPct = targetVol;
            const playBtn = mediaBoxEl.querySelector('[data-media-act="play"]');
            if (playBtn) {
                const ico = playBtn.querySelector("[data-play-ico]");
                const bdg = playBtn.querySelector("[data-play-badge]");
                if (ico) ico.innerHTML = mediaPlaying ? SVG_PAUSE : SVG_PLAY;
                if (bdg) {
                    if (!mediaPlaying && autoPlaySecLeft > 0) {
                        bdg.textContent = `${autoPlaySecLeft}s`;
                        bdg.hidden = false;
                    } else {
                        bdg.hidden = true;
                    }
                }
                playBtn.setAttribute("aria-label", mediaPlaying ? "Tạm dừng" : (autoPlaySecLeft > 0 ? `Tự phát (${autoPlaySecLeft}s)` : "Phát"));
            }
            const subEl = mediaBoxEl.querySelector("[data-media-sub]");
            if (subEl) {
                if (mediaStatusHint) subEl.textContent = mediaStatusHint;
                else if (mediaPlaying && ytNeedsTapUnmute) subEl.textContent = "Đang phát (đang tắt tiếng)";
                else if (mediaPlaying) subEl.textContent = "Đang phát · Tự Next bài";
                else if (autoPlaySecLeft > 0) subEl.textContent = `Tự phát sau ${autoPlaySecLeft}s...`;
                else if (isPreview) subEl.textContent = "Tự phát sau 6s khi vào Chờ · Bấm ▶ nghe thử";
                else subEl.textContent = "Sẵn sàng phát";
            }
            const colBtn = mediaBoxEl.querySelector("[data-media-min]");
            const ytWrap = mediaBoxEl.querySelector("[data-yt-wrap]");
            const collapsed = !!cfg.mediaCollapsed;
            if (ytWrap) {
                ytWrap.classList.toggle("is-collapsed", collapsed);
                ytWrap.hidden = !(activeYtFrame || activeYtPlayer);
            }
            if (colBtn) {
                colBtn.innerHTML = collapsed ? SVG_VIDEO : SVG_CHEV_UP;
                colBtn.classList.toggle("is-active", !collapsed);
                colBtn.title = collapsed ? "Hiện khung video" : "Thu gọn video (giữ nhạc)";
            }
            const volRow = mediaBoxEl.querySelector("[data-vol-row]");
            if (volRow) volRow.hidden = !mediaShowVol;
            const volInpEl = mediaBoxEl.querySelector("[data-media-vol]");
            const volValEl = mediaBoxEl.querySelector("[data-vol-val]");
            if (volInpEl && String(volInpEl.value) !== String(targetVol)) volInpEl.value = String(targetVol);
            if (volValEl) volValEl.textContent = `${targetVol}%`;
            if (mediaPlaying && !fadeTimer && Math.abs(mediaCurVolPct - targetVol) >= 1) {
                setImmediateMediaVol(targetVol);
            }
            const volBtn = mediaBoxEl.querySelector('[data-media-act="voltoggle"]');
            if (volBtn) {
                volBtn.classList.toggle("is-active", mediaShowVol);
                volBtn.innerHTML = (ytNeedsTapUnmute || targetVol <= 0) ? SVG_VOL_MUTE : SVG_VOL;
            }
            const unmuteBtn = mediaBoxEl.querySelector('[data-media-act="unmute"]');
            if (unmuteBtn) unmuteBtn.hidden = !ytNeedsTapUnmute;
            const plDrawer = mediaBoxEl.querySelector("[data-pl-drawer]");
            if (plDrawer) plDrawer.hidden = !mediaShowPlaylist;
            const listBtn = mediaBoxEl.querySelector('[data-media-act="list"]');
            if (listBtn) listBtn.classList.toggle("is-active", mediaShowPlaylist);
        }

        function mountYoutubeIframe(tr, mountOpts = {}) {
            if (!mediaBoxEl || !tr) return null;
            const ytWrap = mediaBoxEl.querySelector("[data-yt-wrap]");
            if (!ytWrap) return null;
            cleanupYtListener();
            const cfg = latestState.config || {};
            const targetVol = Math.max(0, Math.min(100, Number(cfg.mediaVolumePct ?? 80)));
            desiredMediaVolPct = targetVol;
            const ytDomId = `mt-sb-yt-fr-${++ytIframeSeq}`;
            const { videoId, listId } = parseYoutubeVideoMeta(tr.url);
            const fallbackEmbedUrl = parseYoutubeEmbedUrl(tr.url, { autoplay: !!mountOpts.autoplay, mute: !!mountOpts.mute });
            if (!videoId && !listId && !fallbackEmbedUrl) {
                handleTrackError(tr, "link YouTube không hợp lệ");
                return null;
            }
            ytWrap.innerHTML = `<div id="${ytDomId}" class="mt-sb-yt-frame"></div>`;
            ytWrap.classList.toggle("is-collapsed", !!cfg.mediaCollapsed);
            ytWrap.hidden = false;

            const handleYtState = (st) => {
                if (st === 1) {
                    clearYtAutoplayCheck();
                    cancelAutoPlayCountdown();
                    mediaPlaying = true;
                    mediaWasPlaying = true;
                    mediaStatusHint = "";
                    const liveTargetVol = Math.max(0, Math.min(100, Number((latestState.config || {}).mediaVolumePct ?? desiredMediaVolPct)));
                    if (ytMutedRetryDone && !ytUnmuteTried) {
                        ytUnmuteTried = true;
                        sendYtCommand("unMute", []);
                        setTimeout(() => {
                            if (!running || userManuallyPaused) return;
                            let stillMuted = false;
                            let stNow = 1;
                            try {
                                if (activeYtPlayer && typeof activeYtPlayer.isMuted === "function") stillMuted = !!activeYtPlayer.isMuted();
                                if (activeYtPlayer && typeof activeYtPlayer.getPlayerState === "function") stNow = activeYtPlayer.getPlayerState();
                            } catch (_) {}
                            if (stillMuted || stNow !== 1) {
                                sendYtCommand("mute", []);
                                sendYtCommand("playVideo", []);
                                ytNeedsTapUnmute = true;
                                pendingFadeIn = false;
                                updateMediaControlUi();
                            } else if (pendingFadeIn) {
                                pendingFadeIn = false;
                                rampMediaVolume(0, liveTargetVol, 1200);
                            } else {
                                setImmediateMediaVol(liveTargetVol);
                            }
                        }, 550);
                    } else if (pendingFadeIn) {
                        pendingFadeIn = false;
                        rampMediaVolume(0, liveTargetVol, 1250);
                    } else {
                        setImmediateMediaVol(liveTargetVol);
                    }
                    updateMediaControlUi();
                } else if (st === 2) {
                    if (mediaPlaying) {
                        mediaPlaying = false;
                        updateMediaControlUi();
                    }
                } else if (st === 0 && (latestState.config || {}).mediaAutoNext !== false) {
                    advanceTrack(1, true);
                }
            };

            const attachRawIframeHandlers = () => {
                if (!activeYtFrame) return;
                activeYtFrame.addEventListener("load", () => {
                    try {
                        activeYtFrame?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1 }), "*");
                        sendYtCommand("addEventListener", ["onStateChange"]);
                    } catch (_) {}
                });
                if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
                    ytMsgListener = (ev) => {
                        if (!ev || !ev.data || (typeof ev.origin === "string" && !ev.origin.includes("youtube.com"))) return;
                        try {
                            const msg = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
                            if (msg && msg.event === "onError") {
                                handleTrackError(tr, `YouTube #${msg.info}`);
                                return;
                            }
                            const st = msg && msg.info && typeof msg.info === "object" ? msg.info.playerState : msg.info;
                            if (msg && (msg.event === "onStateChange" || msg.event === "infoDelivery") && st !== undefined) {
                                handleYtState(st);
                            }
                        } catch (_) {}
                    };
                    window.addEventListener("message", ytMsgListener);
                }
            };

            if (videoId || listId) {
                const hasOrigin = typeof window !== "undefined" && window.location && /^https?:/i.test(window.location.origin || "");
                const playerVars = {
                    autoplay: mountOpts.autoplay ? 1 : 0,
                    mute: mountOpts.mute ? 1 : 0,
                    rel: 0,
                    playsinline: 1,
                    enablejsapi: 1,
                    ...(hasOrigin ? { origin: window.location.origin, widget_referrer: window.location.href || window.location.origin } : {}),
                    ...(listId ? { listType: "playlist", list: listId } : {}),
                };
                ensureYtIframeApi(() => {
                    const hostEl = mediaBoxEl && mediaBoxEl.querySelector(`#${ytDomId}`);
                    if (!hostEl || !window.YT || typeof window.YT.Player !== "function") return;
                    try {
                        activeYtPlayer = new window.YT.Player(ytDomId, {
                            width: "100%",
                            height: "148",
                            ...(videoId ? { videoId } : {}),
                            playerVars,
                            events: {
                                onReady: () => {
                                    ytPlayerReady = true;
                                    clearYtFallbackTimer();
                                    activeYtFrame = ytWrap.querySelector("iframe");
                                    if (activeYtFrame) {
                                        try {
                                            activeYtFrame.className = "mt-sb-yt-frame";
                                            activeYtFrame.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen");
                                            activeYtFrame.referrerPolicy = "strict-origin-when-cross-origin";
                                        } catch (_) {}
                                    }
                                    setImmediateMediaVol(pendingFadeIn ? 0 : desiredMediaVolPct);
                                    if (!mountOpts.mute && !ytMutedRetryDone && desiredMediaVolPct > 0) {
                                        try { activeYtPlayer.unMute?.(); } catch (_) {}
                                    }
                                    if (mountOpts.autoplay) {
                                        try { activeYtPlayer.playVideo?.(); } catch (_) {}
                                    }
                                },
                                onStateChange: (ev) => handleYtState(ev && ev.data),
                                onError: (ev) => handleTrackError(tr, `YouTube lỗi #${ev ? ev.data : "?"}`),
                            },
                        });
                    } catch (_) {}
                });
                ytFallbackTimer = setTimeout(() => {
                    if (ytPlayerReady || activeYtPlayer) return;
                    const curWrap = mediaBoxEl && mediaBoxEl.querySelector("[data-yt-wrap]");
                    if (!curWrap || !fallbackEmbedUrl) return;
                    if (curWrap.querySelector("iframe")) return;
                    curWrap.innerHTML = `<iframe id="${ytDomId}" class="mt-sb-yt-frame" src="${esc(fallbackEmbedUrl)}" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
                    activeYtFrame = curWrap.querySelector("iframe");
                    attachRawIframeHandlers();
                }, 3500);
            } else if (fallbackEmbedUrl) {
                ytWrap.innerHTML = `<iframe id="${ytDomId}" class="mt-sb-yt-frame" src="${esc(fallbackEmbedUrl)}" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
                activeYtFrame = ytWrap.querySelector("iframe");
                attachRawIframeHandlers();
            }
            return ytWrap;
        }

        function playCurrentTrack(fadeFromZero = true) {
            const cfg = latestState.config || {};
            const tracks = getEffectivePlaylist(cfg);
            const curIdx = Math.max(0, Math.min(Math.max(0, tracks.length - 1), Number(cfg.mediaActiveIndex || 0)));
            const tr = tracks[curIdx];
            if (!tr) return;
            if (!isTrackUrlValid(tr) || failedTrackKeys.has(String(tr.url || "").trim())) {
                const validIdx = pickValidTrackIndex(tracks, curIdx);
                if (validIdx >= 0 && validIdx !== curIdx) {
                    const nextTr = tracks[validIdx];
                    mediaStatusHint = "Ưu tiên chọn link hợp lệ trong danh sách";
                    lastMediaSig = "";
                    patchConfigLocal({
                        mediaActiveIndex: validIdx,
                        mediaMode: nextTr.type || "youtube",
                        mediaUrl: nextTr.url,
                        mediaTitle: nextTr.title || "",
                    }, onConfigPatch);
                    setTimeout(() => playCurrentTrack(fadeFromZero), 220);
                }
                return;
            }
            const targetVol = Math.max(0, Math.min(100, Number(cfg.mediaVolumePct ?? 80)));
            desiredMediaVolPct = targetVol;
            const isYt = tr.type === "youtube" || isYoutubeUrl(tr.url);
            cancelAutoPlayCountdown();
            clearYtAutoplayCheck();
            cancelMediaFade();
            userManuallyPaused = false;
            ytNeedsTapUnmute = false;
            ytMutedRetryDone = false;
            ytUnmuteTried = false;
            pendingFadeIn = !!fadeFromZero;
            mediaPlaying = false;
            mediaStatusHint = "Đang tải phát...";
            updateMediaControlUi();

            if (!isYt && activeAudioEl) {
                activeAudioEl.muted = targetVol <= 0;
                if (fadeFromZero) setImmediateMediaVol(0);
                else setImmediateMediaVol(targetVol);
                const pRes = activeAudioEl.play?.();
                if (pRes && typeof pRes.then === "function") {
                    pRes.then(() => {
                        mediaStatusHint = "";
                        mediaPlaying = true;
                        mediaWasPlaying = true;
                        updateMediaControlUi();
                        if (pendingFadeIn) {
                            pendingFadeIn = false;
                            rampMediaVolume(0, targetVol, 1250);
                        }
                    }).catch(() => {
                        if (!activeAudioEl) return;
                        try {
                            activeAudioEl.muted = true;
                            const retry = activeAudioEl.play?.();
                            if (retry && typeof retry.then === "function") {
                                retry.then(() => {
                                    mediaPlaying = true;
                                    mediaWasPlaying = true;
                                    setTimeout(() => {
                                        if (activeAudioEl && running && !userManuallyPaused) {
                                            activeAudioEl.muted = targetVol <= 0;
                                            mediaStatusHint = "";
                                            rampMediaVolume(0, targetVol, 1200);
                                            updateMediaControlUi();
                                        }
                                    }, 250);
                                }).catch(() => {
                                    mediaPlaying = false;
                                    mediaStatusHint = "⚠️ Trình duyệt chặn tự phát · Chạm ▶";
                                    updateMediaControlUi();
                                });
                            }
                        } catch (_) {
                            mediaPlaying = false;
                            mediaStatusHint = "⚠️ Chạm ▶ để phát";
                            updateMediaControlUi();
                        }
                    });
                }
            } else if (isYt) {
                if (!activeYtFrame && !activeYtPlayer) {
                    mountYoutubeIframe(tr, { autoplay: true, mute: false });
                } else {
                    if (targetVol > 0) sendYtCommand("unMute", []);
                    sendYtCommand("setVolume", [fadeFromZero ? 0 : targetVol]);
                    sendYtCommand("playVideo", []);
                }
                ytAutoplayCheckTimer = setTimeout(() => {
                    if (!running || userManuallyPaused || mediaPlaying) return;
                    let ytStateNow = -1;
                    try {
                        if (activeYtPlayer && typeof activeYtPlayer.getPlayerState === "function") {
                            ytStateNow = activeYtPlayer.getPlayerState();
                        }
                    } catch (_) {}
                    if (ytStateNow === 1 || ytStateNow === 3) return;
                    if (!ytMutedRetryDone) {
                        ytMutedRetryDone = true;
                        mediaStatusHint = "Đang phát (thử mở tiếng)...";
                        updateMediaControlUi();
                        if (ytPlayerReady && activeYtPlayer) {
                            sendYtCommand("mute", []);
                            sendYtCommand("playVideo", []);
                        } else {
                            mountYoutubeIframe(tr, { autoplay: true, mute: true });
                        }
                    }
                }, 2400);
            }
        }

        function scheduleAutoPlayAfter(delaySec = 6) {
            cancelAutoPlayCountdown();
            if (isPreview || !running || userManuallyPaused) return;
            const cfg = latestState.config || {};
            const tracks = getEffectivePlaylist(cfg);
            if (!tracks.length || cfg.mediaMode === "none" || cfg.mediaAutoResume === false) return;
            if (pickValidTrackIndex(tracks, cfg.mediaActiveIndex || 0) < 0) return;
            autoPlaySecLeft = Math.max(1, Math.round(delaySec));
            updateMediaControlUi();
            autoPlayTimer = setInterval(() => {
                if (!running || mediaPlaying || userManuallyPaused) {
                    cancelAutoPlayCountdown();
                    updateMediaControlUi();
                    return;
                }
                autoPlaySecLeft = Math.max(0, autoPlaySecLeft - 1);
                updateMediaControlUi();
                if (autoPlaySecLeft <= 0) {
                    cancelAutoPlayCountdown();
                    playCurrentTrack(true);
                }
            }, 1000);
        }

        function advanceTrack(delta, autoPlayAfter = true) {
            const cfg = latestState.config || {};
            const tracks = getEffectivePlaylist(cfg);
            if (!tracks.length) return;
            const cur = Math.max(0, Math.min(tracks.length - 1, Number(cfg.mediaActiveIndex || 0)));
            let nextIdx = cur + delta;
            if (nextIdx >= tracks.length) {
                if (cfg.mediaLoop === false) {
                    mediaPlaying = false;
                    updateMediaControlUi();
                    return;
                }
                nextIdx = 0;
            } else if (nextIdx < 0) {
                nextIdx = tracks.length - 1;
            }
            const validIdx = pickValidTrackIndex(tracks, nextIdx);
            if (validIdx < 0) {
                mediaStatusHint = "⚠️ Tất cả link trong danh sách đều không hợp lệ";
                mediaPlaying = false;
                updateMediaControlUi();
                return;
            }
            if (autoPlayAfter) mediaWasPlaying = true;
            lastMediaSig = "";
            const nextTr = tracks[validIdx] || tracks[0];
            patchConfigLocal({
                mediaActiveIndex: validIdx,
                mediaMode: nextTr ? nextTr.type : (cfg.mediaMode || "youtube"),
                mediaUrl: nextTr ? nextTr.url : (cfg.mediaUrl || ""),
                mediaTitle: nextTr ? nextTr.title : (cfg.mediaTitle || ""),
            }, onConfigPatch);
            if (autoPlayAfter) {
                setTimeout(() => playCurrentTrack(false), 180);
            }
        }

        function cleanupYtListener() {
            clearYtFallbackTimer();
            if (ytMsgListener && typeof window !== "undefined" && typeof window.removeEventListener === "function") {
                window.removeEventListener("message", ytMsgListener);
            }
            ytMsgListener = null;
            if (activeYtPlayer && typeof activeYtPlayer.destroy === "function") {
                try { activeYtPlayer.destroy(); } catch (_) {}
            }
            activeYtPlayer = null;
            activeYtFrame = null;
            ytPlayerReady = false;
            ytNeedsTapUnmute = false;
        }

        function renderMediaSection() {
            if (!mediaBoxEl) return;
            const cfg = latestState.config || {};
            const mMode = String(cfg.mediaMode || "none");
            const tracks = getEffectivePlaylist(cfg);
            if ((mMode === "none" && !tracks.length) || !tracks.length) {
                lastMediaSig = "none";
                activeAudioEl = null;
                cleanupYtListener();
                mediaPlaying = false;
                mediaBoxEl.hidden = true;
                mediaBoxEl.innerHTML = "";
                syncIosLandscapeMode();
                return;
            }

            const rawIdx = Math.max(0, Math.min(tracks.length - 1, Number(cfg.mediaActiveIndex || 0)));
            const validIdx = pickValidTrackIndex(tracks, rawIdx);
            if (validIdx < 0) {
                lastMediaSig = `invalid|${tracks.length}|${tracks[0]?.url || ""}`;
                activeAudioEl = null;
                cleanupYtListener();
                mediaPlaying = false;
                mediaBoxEl.innerHTML = `
                    <div class="mt-sb-media-row">
                        <div class="mt-sb-media-id">
                            <div class="mt-sb-media-art">${SVG_NOTE}</div>
                            <div class="mt-sb-media-meta">
                                <span class="mt-sb-media-title">Danh sách phát (${tracks.length} mục)</span>
                                <span class="mt-sb-media-sub" style="color:#fda4af">⚠️ Chưa có link hợp lệ trong danh sách</span>
                            </div>
                        </div>
                    </div>
                `;
                mediaBoxEl.hidden = false;
                return;
            }
            const idx = validIdx;
            if (idx !== rawIdx && !isPreview) {
                mediaStatusHint = `Đã ưu tiên nhảy tới link hợp lệ #${idx + 1}`;
                cfg.mediaActiveIndex = idx;
                patchConfigLocal({
                    mediaActiveIndex: idx,
                    mediaMode: tracks[idx].type || "youtube",
                    mediaUrl: tracks[idx].url,
                    mediaTitle: tracks[idx].title || "",
                }, null);
            }

            const tr = tracks[idx];
            const isYt = tr.type === "youtube" || isYoutubeUrl(tr.url);
            const sig = `${mMode}|${idx}|${tracks.length}|${tr.url}|${tr.title}|${isPreview ? 1 : 0}`;
            if (sig === lastMediaSig) {
                updateMediaControlUi();
                return;
            }
            lastMediaSig = sig;
            activeAudioEl = null;
            cleanupYtListener();

            const targetVol = Math.max(0, Math.min(100, Number(cfg.mediaVolumePct ?? 80)));
            mediaCurVolPct = targetVol;
            desiredMediaVolPct = targetVol;
            const trackCounter = tracks.length > 1 ? ` · ${idx + 1}/${tracks.length}` : "";
            const plHtml = tracks.map((t, i) => {
                const ok = isTrackUrlValid(t) && !failedTrackKeys.has(String(t.url || "").trim());
                return `
                    <button type="button" class="mt-sb-pl-item${i === idx ? " active" : ""}${ok ? "" : " is-bad"}" data-pl-pick="${i}">
                        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${t.type === "youtube" ? "🎬" : "🎧"} ${i + 1}. ${esc(t.title || t.url)}</span>
                        <span>${!ok ? "⚠️ Lỗi" : (i === idx ? "▶" : "✓")}</span>
                    </button>
                `;
            }).join("");

            mediaBoxEl.innerHTML = `
                <div class="mt-sb-media-row">
                    <div class="mt-sb-media-id">
                        <div class="mt-sb-media-art">${SVG_NOTE}</div>
                        <div class="mt-sb-media-meta">
                            <span class="mt-sb-media-title">${esc(tr.title || "Media")}${trackCounter}</span>
                            <span class="mt-sb-media-sub" data-media-sub>${esc(mediaStatusHint || (isPreview ? "Tự phát sau 6s khi vào Chờ · Bấm ▶ nghe thử" : "Sẵn sàng phát"))}</span>
                        </div>
                    </div>
                    <div class="mt-sb-media-ctrls">
                        <div class="mt-sb-m-transport">
                            ${tracks.length > 1 ? `<button type="button" class="mt-sb-m-btn" data-media-act="prev" title="Bài trước">${SVG_PREV}</button>` : ""}
                            <button type="button" class="mt-sb-m-play" data-media-act="play" aria-label="Phát">
                                <span data-play-ico style="display:inline-flex">${mediaPlaying ? SVG_PAUSE : SVG_PLAY}</span>
                                <span class="mt-sb-m-badge" data-play-badge ${(!mediaPlaying && autoPlaySecLeft > 0) ? "" : "hidden"}>${autoPlaySecLeft > 0 ? `${autoPlaySecLeft}s` : ""}</span>
                            </button>
                            ${tracks.length > 1 ? `<button type="button" class="mt-sb-m-btn" data-media-act="next" title="Bài tiếp">${SVG_NEXT}</button>` : ""}
                        </div>
                        <div class="mt-sb-m-utils">
                            ${!isYt ? '<span data-audio-tm style="font-variant-numeric:tabular-nums;color:#94a3b8;font-size:10.5px;font-weight:700;padding:0 2px">00:00</span>' : ""}
                            ${isYt ? `<button type="button" class="mt-sb-m-ico${!cfg.mediaCollapsed ? " is-active" : ""}" data-media-min="1" title="${cfg.mediaCollapsed ? "Hiện khung video" : "Thu gọn video (giữ nhạc)"}">${cfg.mediaCollapsed ? SVG_VIDEO : SVG_CHEV_UP}</button>` : ""}
                            ${tracks.length > 1 ? `<button type="button" class="mt-sb-m-ico${mediaShowPlaylist ? " is-active" : ""}" data-media-act="list" title="Danh sách (${tracks.length})">${SVG_LIST}</button>` : ""}
                            <button type="button" class="mt-sb-m-ico${mediaShowVol ? " is-active" : ""}" data-media-act="voltoggle" title="Âm lượng">${SVG_VOL}</button>
                        </div>
                    </div>
                </div>
                <div class="mt-sb-vol-pop" data-vol-row ${mediaShowVol ? "" : "hidden"}>
                    ${SVG_VOL}
                    <input type="range" class="mt-sb-media-vol" min="0" max="100" step="5" value="${targetVol}" data-media-vol="1" title="Âm lượng" />
                    <span class="mt-sb-vol-val" data-vol-val>${targetVol}%</span>
                </div>
                <button type="button" class="mt-sb-unmute-pill" data-media-act="unmute" ${ytNeedsTapUnmute ? "" : "hidden"}>🔇 Trình duyệt chặn tự phát có tiếng · Chạm để mở tiếng</button>
                ${isYt ? `<div class="mt-sb-yt-wrap${cfg.mediaCollapsed ? " is-collapsed" : ""}" data-yt-wrap hidden></div>` : `<audio src="${esc(tr.url)}" preload="metadata" style="display:none"></audio>`}
                <div class="mt-sb-playlist-drawer" data-pl-drawer ${mediaShowPlaylist ? "" : "hidden"}>${plHtml}</div>
            `;

            const minBtn = mediaBoxEl.querySelector("[data-media-min]");
            if (minBtn) {
                minBtn.addEventListener("click", (e) => {
                    e.stopPropagation();
                    scheduleDimControls();
                    const nextCol = !(latestState.config && latestState.config.mediaCollapsed);
                    patchConfigLocal({ mediaCollapsed: nextCol }, onConfigPatch);
                    updateMediaControlUi();
                });
            }

            if (!isYt) {
                activeAudioEl = mediaBoxEl.querySelector("audio");
                const tmEl = mediaBoxEl.querySelector("[data-audio-tm]");
                const fmtSec = (sec) => {
                    const s = Math.max(0, Math.floor(sec || 0));
                    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
                };
                if (activeAudioEl) {
                    activeAudioEl.volume = Math.max(0, Math.min(1, targetVol / 100));
                    activeAudioEl.addEventListener("timeupdate", () => { if (tmEl) tmEl.textContent = fmtSec(activeAudioEl.currentTime); });
                    activeAudioEl.addEventListener("play", () => { mediaStatusHint = ""; mediaPlaying = true; mediaWasPlaying = true; updateMediaControlUi(); });
                    activeAudioEl.addEventListener("pause", () => { mediaPlaying = false; updateMediaControlUi(); });
                    activeAudioEl.addEventListener("error", () => handleTrackError(tr, "file/link âm thanh lỗi"));
                    activeAudioEl.addEventListener("ended", () => {
                        if ((latestState.config || {}).mediaAutoNext !== false) {
                            advanceTrack(1, true);
                        } else {
                            mediaPlaying = false;
                            updateMediaControlUi();
                        }
                    });
                    if (mediaPlaying) playCurrentTrack(false);
                }
            }

            mediaBoxEl.querySelectorAll("[data-media-act]").forEach((b) => {
                b.addEventListener("click", (e) => {
                    e.stopPropagation();
                    scheduleDimControls();
                    const act = b.getAttribute("data-media-act");
                    if (act === "prev") advanceTrack(-1, true);
                    else if (act === "next") advanceTrack(1, true);
                    else if (act === "list") {
                        mediaShowPlaylist = !mediaShowPlaylist;
                        updateMediaControlUi();
                    } else if (act === "voltoggle") {
                        mediaShowVol = !mediaShowVol;
                        updateMediaControlUi();
                    } else if (act === "unmute") {
                        unlockAudioPlayback();
                        ytNeedsTapUnmute = false;
                        const tVol = Math.max(0, Math.min(100, Number((latestState.config || {}).mediaVolumePct ?? 80)));
                        sendYtCommand("unMute", []);
                        sendYtCommand("playVideo", []);
                        rampMediaVolume(0, tVol, 900);
                        updateMediaControlUi();
                    } else if (act === "play") {
                        unlockAudioPlayback();
                        if (mediaPlaying) {
                            userManuallyPaused = true;
                            cancelAutoPlayCountdown();
                            cancelMediaFade();
                            clearYtAutoplayCheck();
                            mediaPlaying = false;
                            mediaStatusHint = "Đã tạm dừng";
                            if (activeAudioEl) activeAudioEl.pause?.();
                            if (activeYtFrame || activeYtPlayer) sendYtCommand("pauseVideo", []);
                            updateMediaControlUi();
                        } else {
                            failedTrackKeys.clear();
                            playCurrentTrack(true);
                        }
                    }
                });
            });

            const volInp = mediaBoxEl.querySelector("[data-media-vol]");
            const volValEl = mediaBoxEl.querySelector("[data-vol-val]");
            if (volInp) {
                volInp.addEventListener("input", (e) => {
                    e.stopPropagation();
                    const v = Math.max(0, Math.min(100, Math.round(Number(volInp.value ?? 80))));
                    if (!latestState.config) latestState.config = {};
                    latestState.config.mediaVolumePct = v;
                    if (volValEl) volValEl.textContent = `${v}%`;
                    cancelMediaFade();
                    if (v > 0) ytNeedsTapUnmute = false;
                    setImmediateMediaVol(v);
                    const uBtn = mediaBoxEl.querySelector('[data-media-act="unmute"]');
                    if (uBtn) uBtn.hidden = !ytNeedsTapUnmute;
                    const vBtn = mediaBoxEl.querySelector('[data-media-act="voltoggle"]');
                    if (vBtn) vBtn.innerHTML = (ytNeedsTapUnmute || v <= 0) ? SVG_VOL_MUTE : SVG_VOL;
                });
                volInp.addEventListener("change", () => {
                    const v = Math.max(0, Math.min(100, Math.round(Number(volInp.value ?? 80))));
                    if (volValEl) volValEl.textContent = `${v}%`;
                    patchConfigLocal({ mediaVolumePct: v }, onConfigPatch);
                });
            }

            mediaBoxEl.querySelectorAll("[data-pl-pick]").forEach((btn) => {
                btn.addEventListener("click", (e) => {
                    e.stopPropagation();
                    scheduleDimControls();
                    const pickIdx = Number(btn.getAttribute("data-pl-pick") || 0);
                    failedTrackKeys.delete(String((tracks[pickIdx] && tracks[pickIdx].url) || "").trim());
                    mediaStatusHint = "";
                    mediaWasPlaying = true;
                    lastMediaSig = "";
                    const nextTr = tracks[pickIdx] || tracks[0];
                    patchConfigLocal({
                        mediaActiveIndex: pickIdx,
                        mediaMode: nextTr ? nextTr.type : (cfg.mediaMode || "youtube"),
                        mediaUrl: nextTr ? nextTr.url : (cfg.mediaUrl || ""),
                        mediaTitle: nextTr ? nextTr.title : (cfg.mediaTitle || ""),
                    }, onConfigPatch);
                    setTimeout(() => playCurrentTrack(false), 180);
                });
            });

            mediaBoxEl.hidden = false;
            updateMediaControlUi();
            syncIosLandscapeMode();
        }

        function onEnterStandby() {
            failedTrackKeys.clear();
            mediaStatusHint = "";
            lastMediaSig = "";
            ytNeedsTapUnmute = false;
            ytMutedRetryDone = false;
            ytUnmuteTried = false;
            cancelAutoPlayCountdown();
            cancelMediaFade();
            clearYtAutoplayCheck();
            clearDeepDim();
            scheduleDimControls();
            syncBurnInProtect();
            userManuallyPaused = false;
            mediaPlaying = false;
            renderMediaSection();
            scheduleAutoPlayAfter(6);
        }

        function fadeOutAndPause(durationMs = 800, onDone) {
            cancelAutoPlayCountdown();
            cancelMediaFade();
            clearYtAutoplayCheck();
            clearDeepDim();
            if (burninTimer) { clearInterval(burninTimer); burninTimer = 0; burninIntervalMs = -1; }
            mediaWasPlaying = mediaPlaying || mediaWasPlaying;
            const audioAlive = activeAudioEl && (!activeAudioEl.paused || mediaPlaying);
            const hasMedia = !!(activeYtFrame || activeYtPlayer || audioAlive);
            if (!hasMedia) {
                mediaPlaying = false;
                if (typeof onDone === "function") onDone();
                return;
            }
            const startVol = mediaCurVolPct > 0 ? mediaCurVolPct : Number((latestState.config || {}).mediaVolumePct ?? 80);
            rampMediaVolume(startVol, 0, durationMs, () => {
                mediaPlaying = false;
                if (activeAudioEl) activeAudioEl.pause?.();
                if (activeYtFrame || activeYtPlayer) {
                    sendYtCommand("pauseVideo", []);
                    sendYtCommand("mute", []);
                }
                updateMediaControlUi();
                if (typeof onDone === "function") onDone();
            });
        }

        function drawBg(ts) {
            if (!running) return;
            const cfg = latestState.config || {};
            const eff = cfg.effectStyle || "aurora";
            const spd = Math.max(0.3, Math.min(2.2, Number(cfg.effectSpeed ?? 1.0)));
            const ctx = canvas && typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
            if (ctx) {
                const w = host.clientWidth || 640;
                const h = host.clientHeight || 360;
                if (canvas.width !== w || canvas.height !== h) {
                    canvas.width = w;
                    canvas.height = h;
                }
                const t = ts * 0.001 * spd;
                if (eff === "pure_oled") {
                    ctx.fillStyle = "#000000";
                    ctx.fillRect(0, 0, w, h);
                } else if (eff === "starfield") {
                    ctx.fillStyle = "rgba(3, 7, 18, 0.35)";
                    ctx.fillRect(0, 0, w, h);
                    const cx = w * 0.5;
                    const cy = h * 0.45;
                    const maxR = Math.hypot(w, h) * 0.55;
                    for (let i = 0; i < stars.length; i++) {
                        const st = stars[i];
                        st.d = (st.d + st.s * spd) % 1;
                        const r = st.d * maxR;
                        const x = cx + Math.cos(st.a) * r;
                        const y = cy + Math.sin(st.a) * r;
                        const sz = 1 + st.d * 2.2;
                        ctx.fillStyle = i % 3 === 0 ? "#7dd3fc" : (i % 3 === 1 ? "#fde047" : "#f8fafc");
                        ctx.fillRect(x, y, sz, sz);
                    }
                } else if (eff === "matrix") {
                    ctx.fillStyle = "rgba(2, 10, 6, 0.22)";
                    ctx.fillRect(0, 0, w, h);
                    ctx.font = "13px monospace";
                    const cols = Math.max(8, Math.floor(w / 18));
                    for (let c = 0; c < cols; c++) {
                        const row = matrixDrops[c % matrixDrops.length];
                        const x = c * 18 + 4;
                        const y = row * 16;
                        ctx.fillStyle = (Math.floor(row) % 5 === 0) ? "#bbf7d0" : "#22c55e";
                        ctx.fillText(String.fromCharCode(0x30 + ((c + Math.floor(row)) % 10)), x, y);
                        matrixDrops[c % matrixDrops.length] = y > h ? 0 : row + 0.38 * spd;
                    }
                } else if (eff === "wave") {
                    ctx.fillStyle = "#040814";
                    ctx.fillRect(0, 0, w, h);
                    for (let layer = 0; layer < 2; layer++) {
                        ctx.beginPath();
                        ctx.strokeStyle = layer === 0 ? "rgba(56, 189, 248, 0.55)" : "rgba(244, 114, 182, 0.4)";
                        ctx.lineWidth = 2.2;
                        for (let x = 0; x <= w; x += 8) {
                            const y = h * 0.52 + Math.sin(x * 0.015 + t * (1.4 + layer * 0.5) + layer) * (24 + layer * 10);
                            if (x === 0) ctx.moveTo(x, y);
                            else ctx.lineTo(x, y);
                        }
                        ctx.stroke();
                    }
                } else if (eff === "dvd_glow") {
                    ctx.fillStyle = "#040710";
                    ctx.fillRect(0, 0, w, h);
                    const bw = 110;
                    const bh = 40;
                    dvd.x += dvd.vx * spd;
                    dvd.y += dvd.vy * spd;
                    if (dvd.x <= 8 || dvd.x + bw >= w - 8) { dvd.vx *= -1; dvd.x = Math.max(8, Math.min(w - bw - 8, dvd.x)); dvd.hue = (dvd.hue + 55) % 360; }
                    if (dvd.y <= 8 || dvd.y + bh >= h - 8) { dvd.vy *= -1; dvd.y = Math.max(8, Math.min(h - bh - 8, dvd.y)); dvd.hue = (dvd.hue + 55) % 360; }
                    ctx.strokeStyle = `hsl(${dvd.hue}, 90%, 65%)`;
                    ctx.lineWidth = 2;
                    ctx.strokeRect(dvd.x, dvd.y, bw, bh);
                    ctx.fillStyle = `hsl(${dvd.hue}, 90%, 72%)`;
                    ctx.font = "bold 12px sans-serif";
                    ctx.fillText("MINHTHU 3D", dvd.x + 17, dvd.y + 24);
                } else {
                    ctx.fillStyle = "#040918";
                    ctx.fillRect(0, 0, w, h);
                    const grad = ctx.createLinearGradient(0, h * 0.25, w, h * 0.85);
                    grad.addColorStop(0, "rgba(16, 185, 129, 0.26)");
                    grad.addColorStop(0.5, "rgba(56, 189, 248, 0.24)");
                    grad.addColorStop(1, "rgba(168, 85, 247, 0.24)");
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.moveTo(0, h);
                    for (let x = 0; x <= w; x += 14) {
                        const y = h * 0.55 + Math.sin(x * 0.01 + t * 0.9) * 32 + Math.cos(x * 0.018 - t * 0.7) * 18;
                        ctx.lineTo(x, y);
                    }
                    ctx.lineTo(w, h);
                    ctx.closePath();
                    ctx.fill();
                }
            }
            if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
                rafId = window.requestAnimationFrame(drawBg);
            }
        }

        function start() {
            if (running) return;
            running = true;
            lastAlbumSig = "";
            renderClock(true);
            renderAlertsAndDock();
            scheduleDimControls();
            syncBurnInProtect();
            syncIosLandscapeMode();
            if (!stackResizeBound && typeof window !== "undefined" && typeof window.addEventListener === "function") {
                stackResizeBound = () => { if (running) syncIosLandscapeMode(); };
                window.addEventListener("resize", stackResizeBound);
            }
            clockTimer = setInterval(() => renderClock(false), 1000);
            if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
                rafId = window.requestAnimationFrame(drawBg);
            }
        }

        function stop() {
            running = false;
            cancelAutoPlayCountdown();
            cancelMediaFade();
            clearYtAutoplayCheck();
            clearDeepDim();
            stopStackCarousel();
            if (stackResizeBound && typeof window !== "undefined" && typeof window.removeEventListener === "function") {
                window.removeEventListener("resize", stackResizeBound);
                stackResizeBound = null;
            }
            if (clockTimer) { clearInterval(clockTimer); clockTimer = 0; }
            if (dimTimer) { clearTimeout(dimTimer); dimTimer = 0; }
            if (burninTimer) { clearInterval(burninTimer); burninTimer = 0; burninIntervalMs = -1; }
            if (albumTimer) { clearInterval(albumTimer); albumTimer = 0; }
            cleanupYtListener();
            host.classList.remove("mt-sb-controls-dim");
            if (rafId && typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
                window.cancelAnimationFrame(rafId);
                rafId = 0;
            }
        }

        function refreshView() {
            renderClock(true);
            renderAlertsAndDock();
            if (running) syncBurnInProtect();
            syncIosLandscapeMode();
        }

        const ctrl = { host, start, stop, refreshView, isRunning: () => running, renderCustomizer, onEnterStandby, fadeOutAndPause };
        renderers.add(ctrl);
        return ctrl;
    }

    function applyState(data) {
        if (!data || typeof data !== "object") return;
        if (data.config) {
            const incoming = data.config;
            const prev = latestState.config || {};
            const hasNewSchema = "mediaPlaylist" in incoming;
            latestState.config = { ...prev, ...incoming };
            if (!hasNewSchema) {
                [
                    "mediaPlaylist", "mediaActiveIndex", "mediaVolumePct", "mediaLoop",
                    "mediaAutoNext", "mediaAutoResume", "mediaCollapsed",
                    "deepDimAfterSec", "deepDimLevelPct", "burnInProtectIntervalSec",
                ].forEach((k) => {
                    if (k in prev) latestState.config[k] = prev[k];
                });
                if (Array.isArray(prev.mediaPlaylist) && prev.mediaPlaylist.length && incoming.mediaMode === "none" && !incoming.mediaUrl) {
                    const tr = prev.mediaPlaylist[Math.max(0, Math.min(prev.mediaPlaylist.length - 1, Number(prev.mediaActiveIndex || 0)))];
                    if (tr) {
                        latestState.config.mediaMode = tr.type || "youtube";
                        latestState.config.mediaUrl = tr.url || "";
                        latestState.config.mediaTitle = tr.title || "";
                    }
                }
            }
            saveLocalCfg(latestState.config);
        }
        if (data.weather) latestState.weather = data.weather;
        if (data.gold) latestState.gold = data.gold;
        if (data.market) latestState.market = data.market;
        if (Array.isArray(data.activeAlerts)) latestState.activeAlerts = data.activeAlerts;
        if ("nextSchedule" in data) latestState.nextSchedule = data.nextSchedule;
        if (Array.isArray(data.themes)) latestState.themes = data.themes;
        if (Array.isArray(data.cities) && data.cities.length) latestState.cities = data.cities;
        if (data.esp32 && typeof data.esp32 === "object") latestState.esp32 = { ...latestState.esp32, ...data.esp32 };
        if (data.weather || data.gold || data.market) {
            const cachePatch = {};
            if (data.weather) { cachePatch.weather = data.weather; cachePatch.weatherFetchedAt = Date.now(); }
            if (data.gold) cachePatch.gold = data.gold;
            if (data.market) cachePatch.market = data.market;
            saveLocalLiveCache(cachePatch);
        }

        for (const r of renderers) {
            if (r && r.isRunning()) r.refreshView();
        }
        if (mobileOverlayCtrl && !mobileOverlayCtrl.isOpen() && data.config && ("idleTimeoutSec" in data.config || "enabled" in data.config)) {
            mobileOverlayCtrl.resetIdleTimer?.();
        }
        if (studioCtrl && typeof studioCtrl.syncFromState === "function") {
            studioCtrl.syncFromState(latestState);
        }
    }

    function initMobile(callbacks = {}) {
        mobileCallbacks = { ...mobileCallbacks, ...callbacks };
        const overlay = document.getElementById("mt-standby-overlay");
        const btnHdr = document.getElementById("btn-header-standby");
        if (!overlay) return null;

        // Hydrate cached offline weather/gold/market & start standalone mobile ticker
        const liveCache = loadLocalLiveCache();
        if (liveCache.weather && !latestState.weather) latestState.weather = liveCache.weather;
        if (liveCache.gold && !latestState.gold) latestState.gold = liveCache.gold;
        if (liveCache.market && !latestState.market) latestState.market = liveCache.market;
        startLocalScheduleTicker();
        setTimeout(() => { fetchWeatherStandalone(latestState.config && latestState.config.cityKey, false); }, 600);

        const renderer = createRenderer(overlay, {
            preview: false,
            onDismiss: (id) => {
                if (Array.isArray(latestState.activeAlerts)) {
                    latestState.activeAlerts = latestState.activeAlerts.filter((a) => a && a.id !== id);
                }
                if (mobileCallbacks.onDismiss) mobileCallbacks.onDismiss(id);
            },
            onRefresh: () => {
                fetchWeatherStandalone(latestState.config && latestState.config.cityKey, true);
                if (mobileCallbacks.onRefresh) mobileCallbacks.onRefresh();
            },
            onConfigPatch: (patch) => {
                if (mobileCallbacks.onQuickConfig) mobileCallbacks.onQuickConfig(patch);
            },
            onWake: () => closeOverlay(),
        });

        let idleTimer = 0;
        let isOpen = false;
        let mirrorKeepAwakeActive = false;
        const isMirrorActive = () => {
            try {
                const el = typeof document !== "undefined" ? document.getElementById("tab-mirror") : null;
                return !!(el && el.classList && el.classList.contains("active"));
            } catch (_) {
                return false;
            }
        };
        const isEmbeddedPreview = (() => {
            try {
                const qp = typeof window !== "undefined" && window.location ? new URLSearchParams(window.location.search || "") : null;
                if (qp && qp.get("preview") === "1") return true;
                if (typeof window !== "undefined" && window.self && window.top && window.self !== window.top) return true;
            } catch (_) {}
            return false;
        })();

        function canAutoOpen() {
            if (isEmbeddedPreview || isMirrorActive()) return false;
            const cfg = latestState.config || {};
            if (!cfg.enabled || !cfg.idleTimeoutSec || cfg.idleTimeoutSec <= 0) return false;
            const inp = document.getElementById("tp-cad-input-drawer");
            const np = document.getElementById("tp-cad-numpad-drawer");
            if (inp && inp.classList.contains("open")) return false;
            if (np && np.classList.contains("open")) return false;
            if (typeof document !== "undefined" && document.activeElement) {
                const tag = String(document.activeElement.tagName || "").toUpperCase();
                if (tag === "TEXTAREA" || tag === "INPUT") return false;
            }
            return true;
        }

        function resetIdleTimer() {
            if (idleTimer) { clearTimeout(idleTimer); idleTimer = 0; }
            if (isOpen || isEmbeddedPreview || isMirrorActive()) return;
            const sec = Number((latestState.config && latestState.config.idleTimeoutSec) || 0);
            if (!latestState.config?.enabled || sec <= 0) return;
            idleTimer = setTimeout(() => {
                if (!isOpen && canAutoOpen()) openOverlay();
                else resetIdleTimer();
            }, sec * 1000);
        }

        function setMirrorActive(active) {
            const on = !!active;
            mirrorKeepAwakeActive = on;
            if (on) {
                if (idleTimer) { clearTimeout(idleTimer); idleTimer = 0; }
                if (isOpen) closeOverlay();
                StandbyKeepAwake.start();
            } else {
                if (!isOpen) StandbyKeepAwake.stop();
                resetIdleTimer();
            }
        }

        function openOverlay() {
            if (isEmbeddedPreview) return;
            isOpen = true;
            if (idleTimer) { clearTimeout(idleTimer); idleTimer = 0; }
            overlay.classList.remove("mt-sb-exiting");
            overlay.hidden = false;
            overlay.setAttribute("aria-hidden", "false");
            if (renderer) {
                renderer.start();
                renderer.onEnterStandby?.();
            }
            const cfg = latestState.config || {};
            if (cfg.keepAwake !== false) StandbyKeepAwake.start();
            if (cfg.autoFullscreen !== false) requestElFullscreen(overlay);
        }

        function closeOverlay() {
            isOpen = false;
            if (!mirrorKeepAwakeActive) StandbyKeepAwake.stop();
            exitAnyFullscreen();
            overlay.classList.add("mt-sb-exiting");
            overlay.setAttribute("aria-hidden", "true");
            resetIdleTimer();
            if (renderer && typeof renderer.fadeOutAndPause === "function") {
                renderer.fadeOutAndPause(750, () => {
                    if (!isOpen) {
                        renderer.stop();
                        overlay.hidden = true;
                        overlay.classList.remove("mt-sb-exiting");
                    }
                });
            } else {
                if (renderer) renderer.stop();
                overlay.hidden = true;
                overlay.classList.remove("mt-sb-exiting");
            }
        }

        if (btnHdr) {
            btnHdr.addEventListener("click", (e) => {
                e.stopPropagation();
                unlockAudioPlayback();
                if (isOpen) closeOverlay();
                else openOverlay();
            });
        }

        ["pointerdown", "touchstart", "keydown"].forEach((ev) => {
            if (typeof document !== "undefined") {
                document.addEventListener(ev, () => {
                    if (!isOpen) resetIdleTimer();
                }, { passive: true });
            }
        });

        resetIdleTimer();
        mobileOverlayCtrl = { open: openOverlay, close: closeOverlay, isOpen: () => isOpen, resetIdleTimer, setMirrorActive, fetchWeatherStandalone };
        try {
            const qpMode = (typeof window !== "undefined" && window.location && typeof URLSearchParams === "function")
                ? new URLSearchParams(window.location.search || "").get("mode")
                : "";
            if (qpMode === "standby" && !isEmbeddedPreview) {
                setTimeout(() => { openOverlay(); }, 120);
            } else if (isMirrorActive()) {
                setMirrorActive(true);
            }
        } catch (_) {}
        return mobileOverlayCtrl;
    }

    function initStudioTab() {
        const previewHost = document.getElementById("sb-studio-preview");
        const fsOverlay = document.getElementById("pc-standby-fullscreen");
        if (!previewHost) return null;

        const api = async (url, method = "GET", body) => {
            const opts = { method };
            if (body !== undefined) {
                opts.headers = { "Content-Type": "application/json" };
                opts.body = JSON.stringify(body);
            }
            const r = await fetch(url, opts);
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return await r.json();
        };

        const persistPatch = async (patch, showToast = false) => {
            patchConfigLocal(patch, null);
            try {
                const st = await api("/api/standby/config", "POST", patch);
                if (st && st.config) applyState(st);
                if (showToast && window.StudioWeb && typeof window.StudioWeb.showToast === "function") {
                    window.StudioWeb.showToast("✓ Đã lưu & đồng bộ Màn hình chờ sang ĐT + ESP32", "ok");
                }
            } catch (_) {
                if (showToast && window.StudioWeb && typeof window.StudioWeb.showToast === "function") {
                    window.StudioWeb.showToast("✓ Đã áp dụng xem trước trên trình duyệt (chạy CAP_NHAT_SERVER_LITE.bat để đồng bộ sang ĐT/ESP32)", "warn");
                }
            }
        };

        const testSilentAlert = async (title) => {
            const d = new Date();
            const localAl = {
                id: `al_test_${Date.now()}`,
                time: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`,
                title: title || "Nhắc lịch: Nghỉ giải lao / Uống nước",
                silent: true,
            };
            try {
                const st = await api("/api/standby/schedules", "POST", { action: "test", title: localAl.title });
                applyState(st);
            } catch (_) {
                applyState({ activeAlerts: [localAl] });
            }
        };

        const previewRenderer = createRenderer(previewHost, {
            preview: true,
            onDismiss: async (id) => {
                try {
                    const st = await api("/api/standby/schedules", "POST", { action: "dismiss", id });
                    applyState(st);
                } catch (_) {}
            },
            onRefresh: async () => {
                try {
                    const st = await api("/api/standby/refresh", "POST", {});
                    applyState(st);
                } catch (_) {}
            },
        });
        previewRenderer.start();

        let fsRenderer = null;
        let fsOpen = false;
        const closeFs = () => {
            fsOpen = false;
            StandbyKeepAwake.stop();
            exitAnyFullscreen();
            if (fsOverlay) {
                fsOverlay.classList.add("mt-sb-exiting");
                fsOverlay.setAttribute("aria-hidden", "true");
            }
            if (fsRenderer && typeof fsRenderer.fadeOutAndPause === "function") {
                fsRenderer.fadeOutAndPause(750, () => {
                    if (!fsOpen) {
                        fsRenderer.stop();
                        if (fsOverlay) {
                            fsOverlay.hidden = true;
                            fsOverlay.classList.remove("mt-sb-exiting");
                        }
                    }
                });
            } else {
                if (fsRenderer) fsRenderer.stop();
                if (fsOverlay) {
                    fsOverlay.hidden = true;
                    fsOverlay.classList.remove("mt-sb-exiting");
                }
            }
        };
        if (fsOverlay) {
            fsRenderer = createRenderer(fsOverlay, {
                preview: false,
                onDismiss: async (id) => {
                    try {
                        const st = await api("/api/standby/schedules", "POST", { action: "dismiss", id });
                        applyState(st);
                    } catch (_) {}
                },
                onRefresh: async () => {
                    try {
                        const st = await api("/api/standby/refresh", "POST", {});
                        applyState(st);
                    } catch (_) {}
                },
                onConfigPatch: (p) => persistPatch(p, false),
                onTestAlert: () => testSilentAlert(),
                onWake: closeFs,
            });
        }

        const openFsBtn = document.getElementById("btn-sb-open-fullscreen");
        if (openFsBtn && fsOverlay && fsRenderer) {
            openFsBtn.addEventListener("click", () => {
                unlockAudioPlayback();
                fsOpen = true;
                fsOverlay.classList.remove("mt-sb-exiting");
                fsOverlay.hidden = false;
                fsOverlay.setAttribute("aria-hidden", "false");
                fsRenderer.start();
                fsRenderer.onEnterStandby?.();
                const cfg = latestState.config || {};
                if (cfg.keepAwake !== false) StandbyKeepAwake.start();
                if (cfg.autoFullscreen !== false) requestElFullscreen(fsOverlay);
            });
        }

        const espCanvas = document.createElement("canvas");
        espCanvas.className = "mt-sb-esp-canvas";
        espCanvas.width = 320;
        espCanvas.height = 172;
        espCanvas.hidden = true;
        previewHost.appendChild(espCanvas);

        let pvMode = "pv-pc";
        let espRafId = 0;

        function getEspLiveLines() {
            const cfg = latestState.config || {};
            const w = latestState.weather || {};
            const g = latestState.gold || {};
            const tempNum = w.tempC != null ? Math.round(Number(w.tempC)) : null;
            const humNum = w.humidity != null ? Math.round(Number(w.humidity)) : null;
            const hasWeather = cfg.showWeather !== false && tempNum != null;
            const hasGold = cfg.showGold !== false && (g.sjcSell != null || g.ringSell != null);
            const wPart = hasWeather ? `${tempNum}C${humNum != null ? ` ${humNum}%` : ""}` : "";
            const sjcStr = g.sjcSell != null ? Number(g.sjcSell).toFixed(1) : "";
            const ringStr = g.ringSell != null ? Number(g.ringSell).toFixed(1) : "";
            const gParts = [];
            if (hasGold && sjcStr) gParts.push(`SJC ${sjcStr}`);
            if (hasGold && ringStr) gParts.push(`9999 ${ringStr}`);
            const pillText = [wPart, ...gParts].filter(Boolean).join(" | ") || "MINHTHU PRO STANDBY";
            const d = new Date();
            const hh = String(d.getHours()).padStart(2, "0");
            const mm = String(d.getMinutes()).padStart(2, "0");
            const ss = String(d.getSeconds()).padStart(2, "0");
            const wdays = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
            const dateStr = `${wdays[d.getDay()]} ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
            const alerts = (cfg.showSchedule !== false && cfg.showAlerts !== false && Array.isArray(latestState.activeAlerts))
                ? latestState.activeAlerts
                : [];
            const activeAlert = alerts.length > 0 ? alerts[0] : null;
            return { cfg, d, hh, mm, ss, dateStr, wPart, sjcStr, ringStr, pillText, activeAlert };
        }

        function drawEspRoundRect(ctx, x, y, w, h, r, fill, stroke) {
            ctx.beginPath();
            if (typeof ctx.roundRect === "function") {
                ctx.roundRect(x, y, w, h, r);
            } else {
                ctx.rect(x, y, w, h);
            }
            if (fill) { ctx.fillStyle = fill; ctx.fill(); }
            if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
        }

        function drawEsp32TftFrame(ctx, nowMs) {
            const { cfg, d, hh, mm, ss, dateStr, wPart, pillText, activeAlert } = getEspLiveLines();
            const bri = Math.max(0.4, Math.min(1.0, Number(cfg.brightness ?? 100) / 100));
            const spd = Math.max(0.3, Math.min(2.2, Number(cfg.effectSpeed ?? 1.0)));
            const idleStyle = resolveEsp32IdleStyle(cfg);
            const accent = cfg.accentColor || "#38bdf8";

            ctx.save();
            ctx.clearRect(0, 0, 320, 172);
            ctx.fillStyle = "#05080f";
            ctx.fillRect(0, 0, 320, 172);
            ctx.globalAlpha = bri;

            // Body card container (matches TFT 320x172 rounded viewport x=12,y=24,w=296,h=144)
            drawEspRoundRect(ctx, 12, 24, 296, 144, 10, "#070b16", "#1e293b");

            const drawLivePill = (yTop, bg, edge) => {
                const topY = Math.min(yTop, 133);
                const w = latestState.weather || {};
                const g = latestState.gold || {};
                const hasTemp = cfg.showWeather !== false && w.tempC != null;
                const hasGold = cfg.showGold !== false && (g.sjcSell != null || g.ringSell != null);
                drawEspRoundRect(ctx, 18, topY, 284, 30, 7, bg, edge);
                if (hasTemp) {
                    ctx.fillStyle = "#7dd3fc";
                    ctx.font = "900 15px monospace";
                    ctx.textAlign = "left";
                    ctx.textBaseline = "middle";
                    ctx.fillText(`${Math.round(Number(w.tempC))}C`, 26, topY + 15);
                    if (w.humidity != null) {
                        ctx.fillStyle = "#bae6fd";
                        ctx.font = "bold 9px monospace";
                        ctx.fillText(`${Math.round(Number(w.humidity))}%`, 72, topY + 16);
                    }
                } else {
                    ctx.fillStyle = "#7dd3fc";
                    ctx.font = "bold 10px monospace";
                    ctx.textAlign = "left";
                    ctx.textBaseline = "middle";
                    ctx.fillText("MINHTHU PRO", 26, topY + 15);
                }
                ctx.fillStyle = "rgba(148,163,184,0.35)";
                ctx.fillRect(114, topY + 5, 1, 20);
                if (hasGold) {
                    const sjcS = g.sjcSell != null ? Number(g.sjcSell).toFixed(1) : "--";
                    const ringS = g.ringSell != null ? Number(g.ringSell).toFixed(1) : "--";
                    ctx.fillStyle = "#facc15";
                    ctx.font = "bold 9.5px monospace";
                    ctx.textBaseline = "top";
                    ctx.fillText(`SJC  ${sjcS} tr`, 124, topY + 4);
                    ctx.fillStyle = "#fde047";
                    ctx.fillText(`9999 ${ringS} tr`, 124, topY + 17);
                } else {
                    ctx.fillStyle = "#cbd5e1";
                    ctx.font = "bold 9.5px monospace";
                    ctx.textBaseline = "middle";
                    ctx.fillText(dateStr, 124, topY + 15);
                }
                ctx.textAlign = "left";
            };

            if (idleStyle === 5) {
                // HTC Flip (Large Weather Temp 2x + Gold SJC/9999 Dock)
                drawEspRoundRect(ctx, 14, 25, 292, 141, 9, "#0d111a", "#2d3a52");
                const drawFlip = (x, y, w, h, val, dark) => {
                    drawEspRoundRect(ctx, x, y, w, h, 8, dark ? "#1c2434" : "#eef3fa", dark ? "#334155" : "#cbd5e1");
                    ctx.fillStyle = dark ? "#f1f5f9" : "#121826";
                    ctx.font = `900 ${dark ? 22 : 44}px monospace`;
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillText(val, x + w / 2, y + h / 2 + 1);
                    ctx.fillStyle = "#0e121c";
                    ctx.fillRect(x + 1, y + h / 2 - 1, w - 2, 2);
                    ctx.textAlign = "left";
                };
                drawFlip(22, 28, 102, 76, hh, false);
                drawFlip(140, 28, 102, 76, mm, false);
                drawFlip(250, 52, 48, 50, ss, true);
                ctx.fillStyle = d.getSeconds() % 2 === 0 ? accent : "#2d3a52";
                ctx.beginPath(); ctx.arc(132, 54, 3, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.arc(132, 80, 3, 0, Math.PI * 2); ctx.fill();
                drawEspRoundRect(ctx, 20, 111, 280, 50, 7, "#141b29", "#26324a");
                ctx.fillStyle = "#facc15";
                ctx.beginPath(); ctx.arc(38, 127, 7, 0, Math.PI * 2); ctx.fill();
                drawEspRoundRect(ctx, 38, 131, 18, 9, 4, "#f1f5f9", null);
                const wObj = latestState.weather || {};
                const gObj = latestState.gold || {};
                if (cfg.showWeather !== false && wObj.tempC != null) {
                    ctx.fillStyle = "#7dd3fc";
                    ctx.font = "900 17px monospace";
                    ctx.textBaseline = "top";
                    ctx.fillText(`${Math.round(Number(wObj.tempC))}C`, 62, 117);
                    ctx.fillStyle = "#cbd5e1";
                    ctx.font = "bold 9px monospace";
                    ctx.fillText(`${dateStr} ${wObj.humidity != null ? `${Math.round(Number(wObj.humidity))}%` : ""}`, 62, 140);
                } else {
                    ctx.fillStyle = "#f8fafc";
                    ctx.font = "bold 10px monospace";
                    ctx.textBaseline = "top";
                    ctx.fillText(dateStr, 62, 120);
                }
                if (cfg.showGold !== false && (gObj.sjcSell != null || gObj.ringSell != null)) {
                    const sjcS = gObj.sjcSell != null ? Number(gObj.sjcSell).toFixed(1) : "--";
                    const rS = gObj.ringSell != null ? Number(gObj.ringSell).toFixed(1) : "--";
                    ctx.fillStyle = "#facc15";
                    ctx.font = "bold 9.5px monospace";
                    ctx.fillText(`SJC  ${sjcS}`, 168, 119);
                    ctx.fillStyle = "#fde047";
                    ctx.fillText(`9999 ${rS}`, 168, 136);
                } else {
                    ctx.fillStyle = "#38bdf8";
                    ctx.font = "bold 9.5px monospace";
                    ctx.fillText("MINHTHU PRO", 168, 128);
                }
                drawEspRoundRect(ctx, 248, 122, 46, 26, 6, "#0c2a3e", "#22c55e");
                ctx.fillStyle = "#f8fafc";
                ctx.textAlign = "center";
                ctx.fillText("SYNC", 271, 130);
                ctx.textAlign = "left";
            } else if (idleStyle === 7) {
                // Nixie 6 tubes
                drawEspRoundRect(ctx, 14, 25, 292, 141, 9, "#0c0705", "#78350f");
                const digits = `${hh}${mm}${ss}`.split("");
                const xs = [22, 64, 114, 156, 212, 254];
                digits.forEach((dig, i) => {
                    drawEspRoundRect(ctx, xs[i], 30, 38, 78, 12, "#160e0a", "#5c3a20");
                    drawEspRoundRect(ctx, xs[i] + 3, 107, 32, 7, 2, "#4e2e18", null);
                    ctx.fillStyle = "#f97316";
                    ctx.shadowColor = "#ea580c";
                    ctx.shadowBlur = 8;
                    ctx.font = "bold 34px monospace";
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillText(dig, xs[i] + 19, 70);
                    ctx.shadowBlur = 0;
                    ctx.fillStyle = "#fde047";
                    ctx.fillText(dig, xs[i] + 19, 70);
                });
                ctx.textAlign = "left";
                drawLivePill(126, "#22120a", "#78350f");
            } else if (idleStyle === 6) {
                // Matrix rain
                drawEspRoundRect(ctx, 14, 25, 292, 141, 9, "#020804", "#10b981");
                const tick = Math.floor((nowMs * spd) / 46);
                for (let col = 0; col < 24; col++) {
                    const cx = 20 + col * 12;
                    const headY = 28 + ((tick * (1 + ((col * 3 + 1) % 3)) + col * 19) % 134);
                    for (let k = 0; k < 7; k++) {
                        const py = headY - k * 8;
                        if (py < 28 || py > 158) continue;
                        ctx.fillStyle = k === 0 ? "#dcfce7" : (k <= 2 ? "#22c55e" : "#065f34");
                        ctx.fillRect(cx, py, 5, 6);
                    }
                }
                drawEspRoundRect(ctx, 92, 52, 136, 56, 8, "rgba(2,12,6,0.86)", "#22c55e");
                ctx.fillStyle = "#bbf7d0";
                ctx.font = "bold 26px monospace";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(`${hh}:${mm}`, 160, 74);
                ctx.font = "bold 9px monospace";
                ctx.fillStyle = "#34d399";
                ctx.fillText("MATRIX IDLE", 160, 96);
                ctx.textAlign = "left";
                drawLivePill(139, "rgba(2,16,8,0.88)", "#10b981");
            } else if (idleStyle === 1) {
                // Starfield
                const ph = (nowMs * spd) / 28;
                for (let i = 0; i < 42; i++) {
                    const seed = i * 73 + 19;
                    const depth = 1 + ((seed + ph) % 46);
                    const rad = ((seed * 37) % 360) * 0.0174533;
                    const sx = 160 + Math.cos(rad) * depth * 3.1;
                    const sy = 94 + Math.sin(rad) * depth * 1.45;
                    if (sx > 18 && sx < 302 && sy > 28 && sy < 160) {
                        ctx.fillStyle = i % 3 === 0 ? "#67e8f9" : (i % 3 === 1 ? "#facc15" : "#f1f5f9");
                        ctx.fillRect(sx, sy, depth > 26 ? 3 : 1.5, depth > 26 ? 3 : 1.5);
                    }
                }
                drawEspRoundRect(ctx, 96, 56, 128, 42, 9, "rgba(6,12,26,0.8)", "#38bdf8");
                ctx.fillStyle = "#f8fafc";
                ctx.font = "bold 26px monospace";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(`${hh}:${mm}`, 160, 77);
                ctx.textAlign = "left";
                drawLivePill(139, "rgba(6,12,26,0.85)", "#38bdf8");
            } else if (idleStyle === 3) {
                // Breathing Wave
                const p = nowMs * 0.0045 * spd;
                for (let x = 22; x < 298; x += 2) {
                    const y1 = 86 + Math.sin(x * 0.055 + p) * 22;
                    const y2 = 86 + Math.sin(x * 0.045 - p * 1.3) * 16;
                    ctx.fillStyle = "#22d3ee";
                    ctx.fillRect(x, y1, 3, 3);
                    ctx.fillStyle = "#f472b6";
                    ctx.fillRect(x, y2, 3, 3);
                }
                drawEspRoundRect(ctx, 108, 32, 104, 28, 8, "rgba(6,12,26,0.82)", "#22d3ee");
                ctx.fillStyle = "#f8fafc";
                ctx.font = "bold 18px monospace";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(`${hh}:${mm}`, 160, 46);
                ctx.textAlign = "left";
                drawLivePill(139, "rgba(6,12,26,0.85)", "#22d3ee");
            } else if (idleStyle === 9) {
                // DVD Bounce
                const pal = ["#22d3ee", "#f472b6", "#34d399", "#facc15", "#c084fc", "#fb923c"];
                const boxW = 114, boxH = 44;
                const spanX = 286 - boxW, spanY = 108 - boxH;
                const tx = Math.floor((nowMs * spd) / 17), ty = Math.floor((nowMs * spd) / 21);
                const bx = Math.floor(tx / spanX), by = Math.floor(ty / spanY);
                let rx = tx % spanX, ry = ty % spanY;
                if (bx & 1) rx = spanX - rx;
                if (by & 1) ry = spanY - ry;
                const px = 17 + rx, py = 29 + ry;
                const cDvd = pal[(bx + by) % 6];
                drawEspRoundRect(ctx, 14, 25, 292, 141, 9, "#04070e", cDvd);
                drawEspRoundRect(ctx, px, py, boxW, boxH, 10, "#0e1626", cDvd);
                ctx.fillStyle = "#f8fafc";
                ctx.font = "bold 18px monospace";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(`${hh}:${mm}`, px + boxW / 2, py + 16);
                ctx.fillStyle = cDvd;
                ctx.font = "bold 9px monospace";
                ctx.fillText("MINHTHU PRO", px + boxW / 2, py + 33);
                ctx.textAlign = "left";
                drawLivePill(139, "rgba(10,16,30,0.86)", cDvd);
            } else if (idleStyle === 2) {
                // Marquee
                ctx.fillStyle = "#22d3ee";
                ctx.fillRect(22, 54, 276, 1.5);
                ctx.fillStyle = "#f472b6";
                ctx.fillRect(22, 128, 276, 1.5);
                const msg = "MINHTHU PRO STANDBY";
                const mx = 300 - (((nowMs * spd) / 18) % 520);
                ctx.save();
                ctx.beginPath(); ctx.rect(16, 56, 288, 70); ctx.clip();
                ctx.fillStyle = "#f8fafc";
                ctx.shadowColor = "#38bdf8"; ctx.shadowBlur = 8;
                ctx.font = "bold 22px monospace";
                ctx.textBaseline = "middle";
                ctx.fillText(msg, mx, 90);
                ctx.restore();
                drawLivePill(139, "rgba(8,16,32,0.85)", "#38bdf8");
            } else if (idleStyle === 0) {
                // Mochi Sleep
                const bob = Math.floor((nowMs / 300) % 4) * 2;
                drawEspRoundRect(ctx, 78, 86, 52, 7, 3, "#67e8f9", null);
                drawEspRoundRect(ctx, 190, 86, 52, 7, 3, "#67e8f9", null);
                ctx.fillStyle = "#be4b73";
                ctx.beginPath(); ctx.arc(84, 104, 7, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.arc(236, 104, 7, 0, Math.PI * 2); ctx.fill();
                ctx.font = "bold 16px monospace";
                ctx.fillStyle = "#c084fc"; ctx.fillText("Z", 242, 64 - bob);
                ctx.fillStyle = "#38bdf8"; ctx.fillText("Z", 260, 48 - bob);
                ctx.fillStyle = "#facc15"; ctx.font = "bold 11px monospace"; ctx.fillText("Z", 278, 38 - bob);
                drawLivePill(139, "rgba(8,16,32,0.85)", "#38bdf8");
            } else {
                // Aurora (style 8 default)
                drawEspRoundRect(ctx, 14, 25, 292, 141, 9, "#040918", "#2dd4bf");
                const p = nowMs * 0.0028 * spd;
                for (let x = 20; x < 300; x += 4) {
                    const fx = x * 0.032;
                    ctx.fillStyle = "#10b981"; ctx.fillRect(x, 90 + Math.sin(fx + p) * 16, 2, 18);
                    ctx.fillStyle = "#22d3ee"; ctx.fillRect(x + 1, 98 + Math.cos(fx * 0.8 - p * 1.2) * 14, 2, 16);
                    ctx.fillStyle = "#a78bfa"; ctx.fillRect(x + 2, 106 + Math.sin(fx * 1.15 + p * 0.7) * 12, 2, 12);
                }
                drawEspRoundRect(ctx, 94, 42, 132, 48, 10, "rgba(6,12,28,0.75)", null);
                ctx.fillStyle = "#f8fafc";
                ctx.shadowColor = "#22d3ee"; ctx.shadowBlur = 8;
                ctx.font = "bold 26px monospace";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(`${hh}:${mm}`, 160, 62);
                ctx.shadowBlur = 0;
                drawEspRoundRect(ctx, 104, 79, 112, 3, 1, "#1e293b", null);
                drawEspRoundRect(ctx, 104, 79, Math.max(4, (d.getSeconds() / 59) * 112), 3, 1, "#34d399", null);
                ctx.textAlign = "left";
                drawLivePill(139, "rgba(8,16,32,0.84)", "#2dd4bf");
            }

            // Silent Floating Amber Reminder Card Overlay (over screensaver, under top chrome)
            if (activeAlert) {
                const msgAscii = asciiClean(`[${activeAlert.time || "--:--"}] ${activeAlert.title || "NHAC LICH"}`, 40);
                drawEspRoundRect(ctx, 20, 27, 280, 22, 6, "rgba(69,26,3,0.92)", "#fbbf24");
                ctx.fillStyle = "#fef3c7";
                ctx.font = "bold 9.5px monospace";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(msgAscii, 160, 38);
                ctx.textAlign = "left";
            }

            // Top Glass Chrome Bar (always on top, matches tftDrawChrome)
            drawEspRoundRect(ctx, 12, 2, 296, 19, 6, "#101a2e", "#243452");
            drawEspRoundRect(ctx, 16, 4, 58, 15, 4, "#0c1c2c", "#22c55e");
            ctx.fillStyle = "#22c55e";
            ctx.beginPath(); ctx.arc(22, 11.5, 2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#f1f5f9";
            ctx.font = "bold 8.5px monospace";
            ctx.textBaseline = "middle";
            ctx.fillText("S1 BLE", 27, 11.5);
            ctx.fillStyle = "#94a3b8";
            ctx.textAlign = "center";
            ctx.fillText("SLEEP SAVER", 162, 11.5);
            ctx.textAlign = "left";
            const isConn = !!(latestState.esp32 && latestState.esp32.connected);
            drawEspRoundRect(ctx, 249, 4, 54, 15, 4, isConn ? "#065f46" : "#5c2a0e", isConn ? "#34d399" : "#fbbf24");
            ctx.fillStyle = "#f1f5f9";
            ctx.textAlign = "center";
            ctx.fillText(isConn ? "CONN" : "WAIT", 276, 11.5);
            ctx.restore();
        }

        function drawEsp32OledFrame(ctx) {
            const { cfg, hh, mm, dateStr, wPart, sjcStr, activeAlert } = getEspLiveLines();
            const bri = Math.max(0.4, Math.min(1.0, Number(cfg.brightness ?? 100) / 100));
            const idleStyle = resolveEsp32IdleStyle(cfg);
            const cFg = "#67e8f9";

            ctx.save();
            ctx.clearRect(0, 0, 128, 64);
            ctx.fillStyle = "#010409";
            ctx.fillRect(0, 0, 128, 64);
            ctx.globalAlpha = bri;
            ctx.fillStyle = cFg;
            ctx.fillRect(0, 11, 128, 1);
            ctx.font = "bold 7px monospace";
            ctx.textBaseline = "top";
            ctx.fillText("S1 BLE", 2, 2);
            ctx.textAlign = "right";
            ctx.fillText(ESP32_IDLE_NAMES[idleStyle] ? ESP32_IDLE_NAMES[idleStyle].split(" ")[0].toUpperCase() : "IDLE", 126, 2);
            ctx.textAlign = "center";
            ctx.font = "bold 22px monospace";
            ctx.fillText(`${hh}:${mm}`, 64, 17);
            ctx.font = "bold 7.5px monospace";
            const subLine = [wPart || dateStr, sjcStr ? `SJC:${sjcStr}` : ""].filter(Boolean).join(" ");
            ctx.fillText(subLine, 64, 42);

            if (activeAlert) {
                ctx.fillStyle = cFg;
                ctx.fillRect(0, 52, 128, 12);
                ctx.fillStyle = "#010409";
                ctx.font = "bold 7px monospace";
                ctx.fillText(asciiClean(`${activeAlert.time || "--:--"} ${activeAlert.title || ""}`, 20), 64, 54);
            } else {
                ctx.fillStyle = "rgba(103, 232, 249, 0.72)";
                ctx.font = "bold 7px monospace";
                ctx.fillText(dateStr, 64, 54);
            }
            ctx.restore();
        }

        function stepEspPreview(ts) {
            if (pvMode !== "pv-esp-tft" && pvMode !== "pv-esp-oled") {
                espRafId = 0;
                return;
            }
            const ctx = typeof espCanvas.getContext === "function" ? espCanvas.getContext("2d") : null;
            if (ctx) {
                if (pvMode === "pv-esp-oled") {
                    if (espCanvas.width !== 128 || espCanvas.height !== 64) { espCanvas.width = 128; espCanvas.height = 64; }
                    drawEsp32OledFrame(ctx);
                } else {
                    if (espCanvas.width !== 320 || espCanvas.height !== 172) { espCanvas.width = 320; espCanvas.height = 172; }
                    drawEsp32TftFrame(ctx, ts);
                }
            }
            if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
                if (espRafId && typeof window.cancelAnimationFrame === "function") {
                    window.cancelAnimationFrame(espRafId);
                }
                espRafId = window.requestAnimationFrame(stepEspPreview);
            }
        }

        // Device Preview Frame Switcher
        const pvBtns = [
            ["btn-sb-pv-pc", "pv-pc"],
            ["btn-sb-pv-port", "pv-phone-port"],
            ["btn-sb-pv-land", "pv-phone-land"],
            ["btn-sb-pv-esp-tft", "pv-esp-tft"],
            ["btn-sb-pv-esp-oled", "pv-esp-oled"],
        ];
        pvBtns.forEach(([bid, cls]) => {
            const b = document.getElementById(bid);
            if (!b) return;
            b.addEventListener("click", () => {
                pvMode = cls;
                previewHost.classList.remove("pv-pc", "pv-phone-port", "pv-phone-land", "pv-esp-tft", "pv-esp-oled");
                previewHost.classList.add(cls);
                const isEsp = cls === "pv-esp-tft" || cls === "pv-esp-oled";
                espCanvas.hidden = !isEsp;
                if (isEsp) {
                    previewRenderer.stop();
                    stepEspPreview(Date.now());
                } else {
                    if (espRafId && typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
                        window.cancelAnimationFrame(espRafId);
                        espRafId = 0;
                    }
                    previewRenderer.start();
                    previewRenderer.refreshView();
                }
                pvBtns.forEach(([ob]) => {
                    const obEl = document.getElementById(ob);
                    if (obEl) obEl.classList.toggle("btn-primary", ob === bid);
                });
            });
        });

        const selClock = document.getElementById("sel-sb-clock");
        const selEffect = document.getElementById("sel-sb-effect");
        const selLayout = document.getElementById("sel-sb-layout");
        const selFont = document.getElementById("sel-sb-font");
        const selWidgetOrder = document.getElementById("sel-sb-widget-order");
        const rngClockScale = document.getElementById("rng-sb-clock-scale");
        const lblClockScale = document.getElementById("lbl-sb-clock-scale");
        const rngBrightness = document.getElementById("rng-sb-brightness");
        const lblBrightness = document.getElementById("lbl-sb-brightness");
        const rngCardOp = document.getElementById("rng-sb-card-op");
        const lblCardOp = document.getElementById("lbl-sb-card-op");
        const rngRadius = document.getElementById("rng-sb-radius");
        const lblRadius = document.getElementById("lbl-sb-radius");
        const rngEffSpeed = document.getElementById("rng-sb-eff-speed");
        const lblEffSpeed = document.getElementById("lbl-sb-eff-speed");
        const colAccent = document.getElementById("col-sb-accent");
        const colBg = document.getElementById("col-sb-bg");
        const colText = document.getElementById("col-sb-text");
        const rngBgOp = document.getElementById("rng-sb-bg-op");
        const lblBgOp = document.getElementById("lbl-sb-bg-op");
        const btnBgUpload = document.getElementById("btn-sb-bg-upload");
        const inpBgFile = document.getElementById("inp-sb-bg-file");
        const btnBgClear = document.getElementById("btn-sb-bg-clear");
        const inpBanner = document.getElementById("inp-sb-banner");
        const selIdleSec = document.getElementById("sel-sb-idle-sec");
        const selCity = document.getElementById("sel-sb-city");
        const selEspIdle = document.getElementById("sel-sb-esp-idle");
        const chkEnabled = document.getElementById("chk-sb-enabled");
        const chkTopBar = document.getElementById("chk-sb-topbar");
        const chkDate = document.getElementById("chk-sb-date");
        const chkSec = document.getElementById("chk-sb-seconds");
        const chkWeather = document.getElementById("chk-sb-weather");
        const chkWeatherDetails = document.getElementById("chk-sb-weather-details");
        const chkGold = document.getElementById("chk-sb-gold");
        const chkMarketRates = document.getElementById("chk-sb-market-rates");
        const chkSched = document.getElementById("chk-sb-schedule");
        const chkAlerts = document.getElementById("chk-sb-alerts");
        const chkBanner = document.getElementById("chk-sb-banner");
        const chkEsp32 = document.getElementById("chk-sb-esp32");
        const inpCustomFont = document.getElementById("inp-sb-custom-font");
        const btnAlbumUpload = document.getElementById("btn-sb-album-upload");
        const inpAlbumFiles = document.getElementById("inp-sb-album-files");
        const btnAlbumClear = document.getElementById("btn-sb-album-clear");
        const selAlbumInterval = document.getElementById("sel-sb-album-interval");
        const albumThumbsEl = document.getElementById("sb-album-thumbs");
        const selMediaMode = document.getElementById("sel-sb-media-mode");
        const inpMediaUrl = document.getElementById("inp-sb-media-url");
        const inpMediaTitle = document.getElementById("inp-sb-media-title");
        const btnMediaAdd = document.getElementById("btn-sb-media-add");
        const btnMediaUpload = document.getElementById("btn-sb-media-upload");
        const inpMediaFile = document.getElementById("inp-sb-media-file");
        const mediaPlaylistEl = document.getElementById("sb-media-playlist-list");
        const rngMediaVol = document.getElementById("rng-sb-media-vol");
        const lblMediaVol = document.getElementById("lbl-sb-media-vol");
        const chkMediaAutoNext = document.getElementById("chk-sb-media-autonext");
        const chkMediaAutoResume = document.getElementById("chk-sb-media-autoresume");
        const chkMediaCollapsed = document.getElementById("chk-sb-media-collapsed");
        const selDeepDimSec = document.getElementById("sel-sb-deep-dim-sec");
        const rngDeepDimPct = document.getElementById("rng-sb-deep-dim-pct");
        const lblDeepDimPct = document.getElementById("lbl-sb-deep-dim-pct");
        const selBurnInSec = document.getElementById("sel-sb-burnin-sec");
        const chkKeepAwake = document.getElementById("chk-sb-keep-awake");
        const chkAutoFs = document.getElementById("chk-sb-auto-fs");
        const txtCustomCss = document.getElementById("txt-sb-custom-css");
        const txtCustomHtml = document.getElementById("txt-sb-custom-html");
        const schedListEl = document.getElementById("lst-sb-schedules");
        const themeListEl = document.getElementById("lst-sb-themes");
        const liveMetaEl = document.getElementById("sb-live-meta");
        const espMetaEl = document.getElementById("sb-esp-meta");

        function renderThemesGallery(st) {
            if (!themeListEl) return;
            const c = st.config || {};
            const activeId = String(c.activeThemeId || "default");
            const arr = Array.isArray(st.themes) ? st.themes : [];
            if (!arr.length) {
                themeListEl.innerHTML = '<div class="muted small">Chưa có gói giao diện nào trong thư mục <code>standby_themes/</code>.</div>';
                return;
            }
            themeListEl.innerHTML = arr.map((t) => `
                <div class="sb-theme-card${activeId === t.id ? " active" : ""}">
                    <div class="sb-theme-top">
                        <span class="sb-theme-title">${esc(t.name)}</span>
                        <span class="pill pill-muted small">${t.builtin ? "Mặc định" : "Đã tải lên"}</span>
                    </div>
                    <div class="sb-theme-desc">${esc(t.description || "Gói giao diện màn hình chờ tùy biến.")}</div>
                    <div class="sb-theme-meta">
                        <span>👤 ${esc(t.author || "MinhThu")}</span>
                        <span style="display:inline-flex;align-items:center;gap:4px"><i style="display:inline-block;width:10px;height:10px;border-radius:999px;background:${esc((t.config && t.config.accentColor) || "#38bdf8")}"></i>v${esc(t.version || "1.0.0")}</span>
                    </div>
                    <div class="btn-row">
                        <button type="button" class="btn btn-mini ${activeId === t.id ? "btn-primary" : ""} flex1" data-sb-theme-apply="${esc(t.id)}">${activeId === t.id ? "✓ Đang dùng" : "▶ Áp dụng"}</button>
                        ${t.builtin ? "" : `<button type="button" class="btn btn-mini" data-sb-theme-del="${esc(t.id)}">🗑</button>`}
                    </div>
                </div>
            `).join("");
            themeListEl.querySelectorAll("[data-sb-theme-apply]").forEach((btn) => {
                btn.addEventListener("click", async () => {
                    const tid = btn.getAttribute("data-sb-theme-apply");
                    try {
                        const next = await api("/api/standby/themes", "POST", { action: "apply", id: tid });
                        applyState(next);
                        if (window.StudioWeb && typeof window.StudioWeb.showToast === "function") {
                            window.StudioWeb.showToast("✓ Đã áp dụng & đồng bộ gói giao diện màn hình chờ", "ok");
                        }
                    } catch (_) {
                        const found = (latestState.themes || []).find((x) => x.id === tid);
                        if (found && found.config) patchConfigLocal({ ...found.config, activeThemeId: tid }, null);
                    }
                });
            });
            themeListEl.querySelectorAll("[data-sb-theme-del]").forEach((btn) => {
                btn.addEventListener("click", async () => {
                    const tid = btn.getAttribute("data-sb-theme-del");
                    try {
                        const next = await api("/api/standby/themes", "POST", { action: "delete", id: tid });
                        applyState(next);
                    } catch (_) {}
                });
            });
        }

        function syncFromState(st) {
            const c = st.config || {};
            if (selCity && Array.isArray(st.cities) && st.cities.length && selCity.options.length === 0) {
                selCity.innerHTML = st.cities.map((ct) => `<option value="${esc(ct.key)}">${esc(ct.name)}</option>`).join("");
            }
            if (selClock && c.clockStyle) selClock.value = c.clockStyle;
            if (selEffect && c.effectStyle) selEffect.value = c.effectStyle;
            if (selLayout && c.layoutMode) selLayout.value = c.layoutMode;
            if (selFont && c.clockFont) selFont.value = c.clockFont;
            if (selWidgetOrder && Array.isArray(c.widgetOrder)) {
                const ordStr = c.widgetOrder.join(",");
                if (selWidgetOrder.options && Array.from(selWidgetOrder.options).some((o) => o.value === ordStr)) {
                    selWidgetOrder.value = ordStr;
                }
            }
            if (rngClockScale) rngClockScale.value = String(c.clockScale ?? 100);
            if (lblClockScale) lblClockScale.textContent = `${c.clockScale ?? 100}%`;
            if (rngBrightness) rngBrightness.value = String(c.brightness ?? 100);
            if (lblBrightness) lblBrightness.textContent = `${c.brightness ?? 100}%`;
            if (rngCardOp) rngCardOp.value = String(c.cardOpacity ?? 72);
            if (lblCardOp) lblCardOp.textContent = `${c.cardOpacity ?? 72}%`;
            if (rngRadius) rngRadius.value = String(c.cardRadius ?? 14);
            if (lblRadius) lblRadius.textContent = `${c.cardRadius ?? 14}px`;
            if (rngEffSpeed) rngEffSpeed.value = String(c.effectSpeed ?? 1.0);
            if (lblEffSpeed) lblEffSpeed.textContent = `${Number(c.effectSpeed ?? 1.0).toFixed(1)}×`;
            if (rngBgOp) rngBgOp.value = String(c.bgImageOpacity ?? 45);
            if (lblBgOp) lblBgOp.textContent = `${c.bgImageOpacity ?? 45}%`;
            if (colAccent && c.accentColor) colAccent.value = c.accentColor;
            if (colBg) colBg.value = c.bgColor || "#040812";
            if (colText) colText.value = c.textColor || "#f8fafc";
            if (inpBanner) inpBanner.value = c.customBannerText || "";
            if (selIdleSec && c.idleTimeoutSec != null) selIdleSec.value = String(c.idleTimeoutSec);
            if (selCity && c.cityKey) selCity.value = c.cityKey;
            if (selEspIdle && c.esp32IdleStyle != null) selEspIdle.value = String(c.esp32IdleStyle);
            if (chkEnabled) chkEnabled.checked = c.enabled !== false;
            if (chkTopBar) chkTopBar.checked = c.showTopBar !== false;
            if (chkDate) chkDate.checked = c.showDate !== false;
            if (chkSec) chkSec.checked = c.showSeconds !== false;
            if (chkWeather) chkWeather.checked = c.showWeather !== false;
            if (chkWeatherDetails) chkWeatherDetails.checked = c.showWeatherDetails !== false;
            if (chkGold) chkGold.checked = c.showGold !== false;
            if (chkMarketRates) chkMarketRates.checked = c.showMarketRates !== false;
            if (chkSched) chkSched.checked = c.showSchedule !== false;
            if (chkAlerts) chkAlerts.checked = c.showAlerts !== false;
            if (chkBanner) chkBanner.checked = !!c.showCustomBanner;
            if (chkEsp32) chkEsp32.checked = c.pushToEsp32 !== false;
            if (inpCustomFont) inpCustomFont.value = c.customFontFamily || "";
            if (selAlbumInterval && c.bgAlbumIntervalSec != null) selAlbumInterval.value = String(c.bgAlbumIntervalSec);
            if (selMediaMode && c.mediaMode) selMediaMode.value = c.mediaMode;
            if (inpMediaUrl) inpMediaUrl.value = c.mediaUrl || "";
            if (inpMediaTitle) inpMediaTitle.value = c.mediaTitle || "";
            if (rngMediaVol) rngMediaVol.value = String(c.mediaVolumePct ?? 80);
            if (lblMediaVol) lblMediaVol.textContent = `${c.mediaVolumePct ?? 80}%`;
            if (chkMediaAutoNext) chkMediaAutoNext.checked = c.mediaAutoNext !== false;
            if (chkMediaAutoResume) chkMediaAutoResume.checked = c.mediaAutoResume !== false;
            if (chkMediaCollapsed) chkMediaCollapsed.checked = !!c.mediaCollapsed;
            if (selDeepDimSec && c.deepDimAfterSec != null) selDeepDimSec.value = String(c.deepDimAfterSec);
            if (rngDeepDimPct) rngDeepDimPct.value = String(c.deepDimLevelPct ?? 3);
            if (lblDeepDimPct) lblDeepDimPct.textContent = `${c.deepDimLevelPct ?? 3}%`;
            if (selBurnInSec && c.burnInProtectIntervalSec != null) selBurnInSec.value = String(c.burnInProtectIntervalSec);
            if (mediaPlaylistEl) {
                const pl = Array.isArray(c.mediaPlaylist) ? c.mediaPlaylist : [];
                const actIdx = Math.max(0, Math.min(Math.max(0, pl.length - 1), Number(c.mediaActiveIndex || 0)));
                if (!pl.length) {
                    mediaPlaylistEl.innerHTML = '<div class="muted small">Chưa có bài nào trong Danh sách phát. Dán link YouTube/MP3 hoặc tải file lên ở trên.</div>';
                } else {
                    mediaPlaylistEl.innerHTML = pl.map((t, i) => {
                        const valid = isTrackUrlValid(t);
                        const badge = valid
                            ? '<span style="color:#4ade80;font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;background:rgba(34,197,94,.14);border:1px solid rgba(34,197,94,.3);flex-shrink:0">✓ Hợp lệ</span>'
                            : '<span style="color:#fda4af;font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;background:rgba(244,63,94,.16);border:1px solid rgba(244,63,94,.35);flex-shrink:0" title="Link không hợp lệ — hệ thống sẽ bỏ qua khi phát">⚠️ Link sai</span>';
                        return `
                        <div class="sb-pl-row${i === actIdx ? " active" : ""}" style="${!valid ? "border-color:rgba(244,63,94,.38);opacity:.78" : ""}">
                            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">${t.type === "youtube" ? "🎬" : "🎧"} <b>${i + 1}.</b> ${esc(t.title || t.url)}</span>
                            ${badge}
                            <button type="button" class="btn btn-mini" data-pl-play="${i}" title="Chọn phát bài này">${i === actIdx ? "▶ Đang chọn" : "▶"}</button>
                            <button type="button" class="btn btn-mini" data-pl-up="${i}" ${i === 0 ? "disabled" : ""} title="Lên">↑</button>
                            <button type="button" class="btn btn-mini" data-pl-dn="${i}" ${i === pl.length - 1 ? "disabled" : ""} title="Xuống">↓</button>
                            <button type="button" class="btn btn-mini" data-pl-del="${i}" title="Xóa">✕</button>
                        </div>
                    `;
                    }).join("");
                    mediaPlaylistEl.querySelectorAll("[data-pl-play]").forEach((b) => {
                        b.addEventListener("click", () => {
                            const i = Number(b.getAttribute("data-pl-play") || 0);
                            const arr = Array.isArray(latestState.config.mediaPlaylist) ? latestState.config.mediaPlaylist : [];
                            const tr = arr[i] || arr[0];
                            persistPatch({
                                mediaActiveIndex: i,
                                mediaMode: tr ? tr.type : (latestState.config.mediaMode === "none" ? "youtube" : latestState.config.mediaMode),
                                mediaUrl: tr ? tr.url : (latestState.config.mediaUrl || ""),
                                mediaTitle: tr ? tr.title : (latestState.config.mediaTitle || ""),
                            }, true);
                        });
                    });
                    mediaPlaylistEl.querySelectorAll("[data-pl-up]").forEach((b) => {
                        b.addEventListener("click", () => {
                            const i = Number(b.getAttribute("data-pl-up") || 0);
                            const arr = [...(latestState.config.mediaPlaylist || [])];
                            if (i > 0 && i < arr.length) {
                                [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
                                const nextIdx = actIdx === i ? i - 1 : (actIdx === i - 1 ? i : actIdx);
                                const tr = arr[nextIdx] || arr[0];
                                persistPatch({
                                    mediaPlaylist: arr,
                                    mediaActiveIndex: nextIdx,
                                    mediaMode: tr ? tr.type : (latestState.config.mediaMode || "none"),
                                    mediaUrl: tr ? tr.url : "",
                                    mediaTitle: tr ? tr.title : "",
                                }, true);
                            }
                        });
                    });
                    mediaPlaylistEl.querySelectorAll("[data-pl-dn]").forEach((b) => {
                        b.addEventListener("click", () => {
                            const i = Number(b.getAttribute("data-pl-dn") || 0);
                            const arr = [...(latestState.config.mediaPlaylist || [])];
                            if (i >= 0 && i < arr.length - 1) {
                                [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
                                const nextIdx = actIdx === i ? i + 1 : (actIdx === i + 1 ? i : actIdx);
                                const tr = arr[nextIdx] || arr[0];
                                persistPatch({
                                    mediaPlaylist: arr,
                                    mediaActiveIndex: nextIdx,
                                    mediaMode: tr ? tr.type : (latestState.config.mediaMode || "none"),
                                    mediaUrl: tr ? tr.url : "",
                                    mediaTitle: tr ? tr.title : "",
                                }, true);
                            }
                        });
                    });
                    mediaPlaylistEl.querySelectorAll("[data-pl-del]").forEach((b) => {
                        b.addEventListener("click", () => {
                            const i = Number(b.getAttribute("data-pl-del") || 0);
                            const nextPl = (latestState.config.mediaPlaylist || []).filter((_, idx2) => idx2 !== i);
                            const nextIdx = Math.min(actIdx, Math.max(0, nextPl.length - 1));
                            const tr = nextPl[nextIdx];
                            persistPatch({
                                mediaPlaylist: nextPl,
                                mediaActiveIndex: nextIdx,
                                mediaMode: tr ? tr.type : "none",
                                mediaUrl: tr ? tr.url : "",
                                mediaTitle: tr ? tr.title : "",
                            }, true);
                        });
                    });
                }
            }
            if (chkKeepAwake) chkKeepAwake.checked = c.keepAwake !== false;
            if (chkAutoFs) chkAutoFs.checked = c.autoFullscreen !== false;
            if (txtCustomCss && typeof document !== "undefined" && document.activeElement !== txtCustomCss) {
                txtCustomCss.value = c.customCss || "";
            }
            if (txtCustomHtml && typeof document !== "undefined" && document.activeElement !== txtCustomHtml) {
                txtCustomHtml.value = c.customHtmlSnippet || "";
            }
            if (albumThumbsEl) {
                const alb = Array.isArray(c.bgAlbumUrls) ? c.bgAlbumUrls : [];
                if (!alb.length) {
                    albumThumbsEl.innerHTML = '<span class="muted small">Chưa có ảnh trong Album trình chiếu.</span>';
                } else {
                    albumThumbsEl.innerHTML = alb.map((u, idx) =>
                        `<div class="sb-album-thumb"><img src="${esc(u)}" alt="Album ${idx + 1}" /><button type="button" data-alb-del="${idx}" title="Xóa ảnh này">✕</button></div>`
                    ).join("");
                    albumThumbsEl.querySelectorAll("[data-alb-del]").forEach((btn) => {
                        btn.addEventListener("click", () => {
                            const idx = Number(btn.getAttribute("data-alb-del"));
                            const nextAlb = (latestState.config.bgAlbumUrls || []).filter((_, i) => i !== idx);
                            persistPatch({ bgAlbumUrls: nextAlb }, true);
                        });
                    });
                }
            }

            if (liveMetaEl) {
                const w = st.weather || {};
                const g = st.gold || {};
                const m = st.market || {};
                const wTxt = w.tempC != null
                    ? `${w.cityName}: ${w.tempC}°C (${w.conditionVi}${w.windKmh != null ? `, gió ${w.windKmh} km/h` : ""})`
                    : "Thời tiết: đang chờ đồng bộ server";
                const gTxt = g.sjcSell != null
                    ? `SJC: ${g.sjcBuy}-${g.sjcSell} · 9999: ${g.ringBuy}-${g.ringSell} tr/lượng`
                    : "Giá vàng: đang chờ đồng bộ server";
                const mTxt = m.usdVnd != null ? `USD: ${fmtVnd(m.usdVnd)}` : "";
                liveMetaEl.textContent = [wTxt, gTxt, mTxt].filter(Boolean).join(" | ");
            }
            if (espMetaEl) {
                const resolvedStyle = resolveEsp32IdleStyle(c);
                const styleName = ESP32_IDLE_NAMES[resolvedStyle] || `Style #${resolvedStyle}`;
                const hw = st.esp32 || {};
                const idleSecShow = (!c.enabled || !c.idleTimeoutSec || c.idleTimeoutSec <= 0)
                    ? "Tắt tự động"
                    : `${Math.max(15, Math.min(240, Number(c.idleTimeoutSec || 90)))}s`;
                const connTxt = hw.connected
                    ? `Đã kết nối USB (${hw.port || "COM"})`
                    : "Chưa cắm USB ESP32-S3 (mô phỏng trực tiếp ở trên)";
                espMetaEl.textContent = `📟 ESP32-S3: ${styleName} · Vào chờ: ${idleSecShow} · ${connTxt}`;
            }
            if ((pvMode === "pv-esp-tft" || pvMode === "pv-esp-oled") && espCanvas && !espCanvas.hidden) {
                const ctx = typeof espCanvas.getContext === "function" ? espCanvas.getContext("2d") : null;
                if (ctx) {
                    if (pvMode === "pv-esp-oled") drawEsp32OledFrame(ctx);
                    else drawEsp32TftFrame(ctx, Date.now());
                }
            }
            renderThemesGallery(st);

            if (schedListEl) {
                const arr = Array.isArray(c.schedules) ? c.schedules : [];
                if (!arr.length) {
                    schedListEl.innerHTML = '<div class="muted small">Chưa có lịch hẹn nào. Thêm giờ + nội dung ở trên để hiện thẻ nhắc im lặng trên màn hình chờ.</div>';
                } else {
                    schedListEl.innerHTML = arr.map((sc) => `
                        <div class="sb-sched-item" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border:1px solid rgba(148,163,184,0.22);border-radius:10px;margin-bottom:6px">
                            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;min-width:0;flex:1">
                                <input type="checkbox" data-sb-tog="${esc(sc.id)}" ${sc.enabled ? "checked" : ""} />
                                <b style="color:#38bdf8;font-variant-numeric:tabular-nums">${esc(sc.time)}</b>
                                <span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(sc.title)}</span>
                                <span class="muted small">(${esc(REPEAT_VI[sc.repeat] || sc.repeat)})</span>
                            </label>
                            <button type="button" class="btn btn-mini" data-sb-del="${esc(sc.id)}">🗑 Xóa</button>
                        </div>
                    `).join("");
                    schedListEl.querySelectorAll("[data-sb-tog]").forEach((cb) => {
                        cb.addEventListener("change", async () => {
                            try {
                                const next = await api("/api/standby/schedules", "POST", {
                                    action: "toggle",
                                    id: cb.getAttribute("data-sb-tog"),
                                    enabled: cb.checked,
                                });
                                applyState(next);
                            } catch (_) {}
                        });
                    });
                    schedListEl.querySelectorAll("[data-sb-del]").forEach((btn) => {
                        btn.addEventListener("click", async () => {
                            try {
                                const next = await api("/api/standby/schedules", "POST", {
                                    action: "delete",
                                    id: btn.getAttribute("data-sb-del"),
                                });
                                applyState(next);
                            } catch (_) {}
                        });
                    });
                }
            }
        }

        const collectFormPatch = () => ({
            enabled: chkEnabled ? chkEnabled.checked : true,
            clockStyle: selClock ? selClock.value : "htc_flip",
            effectStyle: selEffect ? selEffect.value : "aurora",
            layoutMode: selLayout ? selLayout.value : "balanced",
            clockFont: selFont ? selFont.value : "system",
            customFontFamily: inpCustomFont ? inpCustomFont.value.trim() : "",
            widgetOrder: selWidgetOrder ? selWidgetOrder.value.split(",") : ["weather", "market", "schedule"],
            clockScale: rngClockScale ? Number(rngClockScale.value) : 100,
            brightness: rngBrightness ? Number(rngBrightness.value) : 100,
            cardOpacity: rngCardOp ? Number(rngCardOp.value) : 72,
            cardRadius: rngRadius ? Number(rngRadius.value) : 14,
            effectSpeed: rngEffSpeed ? Number(rngEffSpeed.value) : 1.0,
            bgImageOpacity: rngBgOp ? Number(rngBgOp.value) : 45,
            bgAlbumIntervalSec: selAlbumInterval ? Number(selAlbumInterval.value) : 12,
            mediaMode: selMediaMode ? selMediaMode.value : "none",
            mediaUrl: inpMediaUrl ? inpMediaUrl.value.trim() : "",
            mediaTitle: inpMediaTitle ? inpMediaTitle.value.trim() : "",
            mediaVolumePct: rngMediaVol ? Number(rngMediaVol.value) : 80,
            mediaAutoNext: chkMediaAutoNext ? chkMediaAutoNext.checked : true,
            mediaAutoResume: chkMediaAutoResume ? chkMediaAutoResume.checked : true,
            mediaCollapsed: chkMediaCollapsed ? chkMediaCollapsed.checked : false,
            deepDimAfterSec: selDeepDimSec ? Number(selDeepDimSec.value) : 0,
            deepDimLevelPct: rngDeepDimPct ? Number(rngDeepDimPct.value) : 3,
            burnInProtectIntervalSec: selBurnInSec ? Number(selBurnInSec.value) : 60,
            keepAwake: chkKeepAwake ? chkKeepAwake.checked : true,
            autoFullscreen: chkAutoFs ? chkAutoFs.checked : true,
            customCss: txtCustomCss ? txtCustomCss.value : "",
            customHtmlSnippet: txtCustomHtml ? txtCustomHtml.value : "",
            accentColor: colAccent ? colAccent.value : "#38bdf8",
            bgColor: colBg ? colBg.value : "",
            textColor: colText ? colText.value : "",
            idleTimeoutSec: selIdleSec ? Number(selIdleSec.value) : 90,
            cityKey: selCity ? selCity.value : "hanoi",
            esp32IdleStyle: selEspIdle ? selEspIdle.value : "auto",
            showTopBar: chkTopBar ? chkTopBar.checked : true,
            showDate: chkDate ? chkDate.checked : true,
            showSeconds: chkSec ? chkSec.checked : true,
            showWeather: chkWeather ? chkWeather.checked : true,
            showWeatherDetails: chkWeatherDetails ? chkWeatherDetails.checked : true,
            showGold: chkGold ? chkGold.checked : true,
            showMarketRates: chkMarketRates ? chkMarketRates.checked : true,
            showSchedule: chkSched ? chkSched.checked : true,
            showAlerts: chkAlerts ? chkAlerts.checked : true,
            showCustomBanner: chkBanner ? chkBanner.checked : false,
            customBannerText: inpBanner ? inpBanner.value : "",
            pushToEsp32: chkEsp32 ? chkEsp32.checked : true,
        });

        [
            selClock, selEffect, selLayout, selFont, inpCustomFont, selWidgetOrder,
            colAccent, colBg, colText, selIdleSec, selCity, selEspIdle, inpBanner,
            selAlbumInterval, selMediaMode, inpMediaUrl, inpMediaTitle,
            chkMediaAutoNext, chkMediaAutoResume, chkMediaCollapsed,
            selDeepDimSec, selBurnInSec,
            chkEnabled, chkTopBar, chkDate, chkSec, chkWeather, chkWeatherDetails,
            chkGold, chkMarketRates, chkSched, chkAlerts, chkBanner, chkEsp32,
            chkKeepAwake, chkAutoFs, txtCustomCss, txtCustomHtml,
        ]
            .filter(Boolean)
            .forEach((el) => el.addEventListener("change", () => persistPatch(collectFormPatch(), false)));

        const addMediaUrlsFromInput = () => {
            const rawStr = inpMediaUrl ? inpMediaUrl.value.trim() : "";
            if (!rawStr) return;
            const customTitle = inpMediaTitle ? inpMediaTitle.value.trim() : "";
            const parts = rawStr
                .split(/[\s,;]+/)
                .map((s) => s.trim())
                .filter((s) => /^(https?:\/\/|\/static\/|\/api\/standby\/media\/|data:audio\/)/i.test(s));
            const urls = parts.length ? parts : [rawStr];
            const prev = Array.isArray(latestState.config.mediaPlaylist) ? latestState.config.mediaPlaylist : [];
            const newItems = urls.map((u, idx) => {
                const isYt = isYoutubeUrl(u);
                const t = (urls.length === 1 && customTitle)
                    ? customTitle
                    : (isYt ? `YouTube ${prev.length + idx + 1}` : (u.split("/").pop() || `Audio ${prev.length + idx + 1}`));
                return {
                    id: `tr_${Date.now().toString(36)}_${idx}`,
                    title: t.slice(0, 90),
                    url: u,
                    type: isYt ? "youtube" : "audio",
                };
            });
            const nextPl = [...prev, ...newItems].slice(0, 40);
            const activeIdx = Math.max(0, Math.min(nextPl.length - 1, Number(latestState.config.mediaActiveIndex || 0)));
            const activeTr = nextPl[activeIdx] || nextPl[0];
            if (inpMediaUrl) inpMediaUrl.value = "";
            if (inpMediaTitle) inpMediaTitle.value = "";
            persistPatch({
                mediaPlaylist: nextPl,
                mediaActiveIndex: activeIdx,
                mediaMode: activeTr ? activeTr.type : "youtube",
                mediaUrl: activeTr ? activeTr.url : "",
                mediaTitle: activeTr ? activeTr.title : "",
            }, true);
        };
        if (btnMediaAdd) {
            btnMediaAdd.addEventListener("click", addMediaUrlsFromInput);
        }
        if (inpMediaUrl) {
            inpMediaUrl.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    addMediaUrlsFromInput();
                }
            });
        }
        if (btnMediaUpload && inpMediaFile) {
            btnMediaUpload.addEventListener("click", () => inpMediaFile.click());
            inpMediaFile.addEventListener("change", async () => {
                const files = Array.from(inpMediaFile.files || []).slice(0, 10);
                inpMediaFile.value = "";
                if (!files.length) return;
                const added = [];
                for (const f of files) {
                    try {
                        const fd = new FormData();
                        fd.append("file", f);
                        const resp = await fetch("/api/standby/media", { method: "POST", body: fd });
                        const data = await resp.json();
                        if (data && data.ok && data.url) {
                            added.push({
                                id: `tr_${Date.now().toString(36)}_${added.length}`,
                                title: (data.title || f.name || "Audio").slice(0, 90),
                                url: data.url,
                                type: "audio",
                            });
                        }
                    } catch (_) {}
                }
                if (added.length) {
                    const prev = Array.isArray(latestState.config.mediaPlaylist) ? latestState.config.mediaPlaylist : [];
                    const nextPl = [...prev, ...added].slice(0, 40);
                    const activeIdx = Math.max(0, Math.min(nextPl.length - 1, Number(latestState.config.mediaActiveIndex || 0)));
                    const activeTr = nextPl[activeIdx] || nextPl[0];
                    persistPatch({
                        mediaPlaylist: nextPl,
                        mediaActiveIndex: activeIdx,
                        mediaMode: activeTr ? activeTr.type : "audio",
                        mediaUrl: activeTr ? activeTr.url : "",
                        mediaTitle: activeTr ? activeTr.title : "",
                    }, true);
                } else if (window.StudioWeb && typeof window.StudioWeb.showToast === "function") {
                    window.StudioWeb.showToast("⚠️ Upload MP3/M4A cần chạy từ server mới (hiện bạn có thể dán trực tiếp nhiều link YouTube/MP3 ở ô bên cạnh).", "warn");
                }
            });
        }

        function resizeImageFileToDataUrl(file, maxEdge = 1280) {
            return new Promise((resolve) => {
                const rd = new FileReader();
                rd.onerror = () => resolve("");
                rd.onload = () => {
                    const dataUrl = typeof rd.result === "string" ? rd.result : "";
                    if (!dataUrl || typeof Image === "undefined" || typeof document === "undefined") {
                        resolve(dataUrl);
                        return;
                    }
                    const img = new Image();
                    img.onerror = () => resolve(dataUrl);
                    img.onload = () => {
                        try {
                            const w = img.naturalWidth || img.width || 1280;
                            const h = img.naturalHeight || img.height || 720;
                            const sc = Math.min(1, maxEdge / Math.max(w, h));
                            const c = document.createElement("canvas");
                            c.width = Math.max(1, Math.round(w * sc));
                            c.height = Math.max(1, Math.round(h * sc));
                            const ctx = c.getContext?.("2d");
                            if (!ctx) { resolve(dataUrl); return; }
                            ctx.drawImage(img, 0, 0, c.width, c.height);
                            resolve(c.toDataURL("image/jpeg", 0.78));
                        } catch (_) {
                            resolve(dataUrl);
                        }
                    };
                    img.src = dataUrl;
                };
                rd.readAsDataURL(file);
            });
        }

        if (btnAlbumUpload && inpAlbumFiles) {
            btnAlbumUpload.addEventListener("click", () => inpAlbumFiles.click());
            inpAlbumFiles.addEventListener("change", async () => {
                const files = Array.from(inpAlbumFiles.files || []).slice(0, 12);
                inpAlbumFiles.value = "";
                if (!files.length) return;
                const encoded = [];
                for (const f of files) {
                    const u = await resizeImageFileToDataUrl(f, 1280);
                    if (u) encoded.push(u);
                }
                const prevAlb = Array.isArray(latestState.config.bgAlbumUrls) ? latestState.config.bgAlbumUrls : [];
                const mergedAlb = [...prevAlb, ...encoded].slice(0, 12);
                persistPatch({ bgAlbumUrls: mergedAlb }, true);
            });
        }
        if (btnAlbumClear) {
            btnAlbumClear.addEventListener("click", () => persistPatch({ bgAlbumUrls: [] }, true));
        }

        if (btnBgUpload && inpBgFile) {
            btnBgUpload.addEventListener("click", () => inpBgFile.click());
            inpBgFile.addEventListener("change", () => {
                const file = inpBgFile.files && inpBgFile.files[0];
                if (!file) return;
                if (file.size > 1_800_000) {
                    if (window.StudioWeb && typeof window.StudioWeb.showToast === "function") {
                        window.StudioWeb.showToast("Ảnh nền tối đa 1.8 MB để đồng bộ mượt.", "warn");
                    }
                    return;
                }
                const rd = new FileReader();
                rd.onload = () => {
                    if (typeof rd.result === "string") persistPatch({ bgImageDataUrl: rd.result }, true);
                };
                rd.readAsDataURL(file);
                inpBgFile.value = "";
            });
        }
        if (btnBgClear) {
            btnBgClear.addEventListener("click", () => persistPatch({ bgImageDataUrl: "" }, true));
        }

        const handleThemeFile = async (file) => {
            if (!file) return;
            try {
                const rawText = await file.text();
                const parsed = JSON.parse(rawText);
                try {
                    const res = await api("/api/standby/themes", "POST", { action: "upload", theme: parsed, applyAfterUpload: true });
                    applyState(res);
                    if (window.StudioWeb && typeof window.StudioWeb.showToast === "function") {
                        window.StudioWeb.showToast(`✓ Đã tải lên & áp dụng theme "${parsed.name || "Mới"}"`, "ok");
                    }
                } catch (_) {
                    if (parsed && parsed.config) {
                        patchConfigLocal(parsed.config, null);
                    }
                }
            } catch (err) {
                if (window.StudioWeb && typeof window.StudioWeb.showToast === "function") {
                    window.StudioWeb.showToast(`⚠️ File theme JSON không hợp lệ: ${err.message}`, "warn");
                }
            }
        };

        const btnThemeUpload = document.getElementById("btn-sb-theme-upload");
        const inpThemeFile = document.getElementById("inp-sb-theme-file");
        const dropZone = document.getElementById("sb-theme-drop");
        if (btnThemeUpload && inpThemeFile) {
            btnThemeUpload.addEventListener("click", () => inpThemeFile.click());
            inpThemeFile.addEventListener("change", () => {
                const f = inpThemeFile.files && inpThemeFile.files[0];
                if (f) handleThemeFile(f);
                inpThemeFile.value = "";
            });
        }
        if (dropZone && inpThemeFile) {
            dropZone.addEventListener("click", () => inpThemeFile.click());
            dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("drag-over"); });
            dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
            dropZone.addEventListener("drop", (e) => {
                e.preventDefault();
                dropZone.classList.remove("drag-over");
                const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
                if (f) handleThemeFile(f);
            });
        }

        const btnThemeExport = document.getElementById("btn-sb-theme-export");
        if (btnThemeExport) {
            btnThemeExport.addEventListener("click", async () => {
                const name = (typeof prompt === "function" ? prompt("Đặt tên cho gói giao diện Màn hình chờ xuất ra:", "My Standby Theme") : "My Standby Theme") || "My Standby Theme";
                let pack = null;
                try {
                    const res = await api("/api/standby/themes", "POST", { action: "export", name });
                    pack = res.theme;
                } catch (_) {
                    const c = { ...(latestState.config || {}) };
                    delete c.schedules;
                    pack = { format: "minhthu-standby-theme-v1", id: "custom_export", name, author: "User", version: "1.0.0", description: "Exported theme", config: c };
                }
                const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = `${pack.id || "standby_theme"}.mtstandby.json`;
                a.click();
            });
        }

        const btnEspPreview = document.getElementById("btn-sb-esp-preview");
        if (btnEspPreview) {
            btnEspPreview.addEventListener("click", async () => {
                try {
                    await persistPatch(collectFormPatch(), false);
                    const res = await api("/api/standby/esp32_preview", "POST", {});
                    if (res && res.config) applyState(res);
                    if (window.StudioWeb && typeof window.StudioWeb.showToast === "function") {
                        window.StudioWeb.showToast(
                            res && res.pushed
                                ? `📟 ${res.message || "Đang hiển thị màn chờ trên ESP32-S3 (10 giây)"}`
                                : `ℹ️ ${res && res.message ? res.message : "Chưa kết nối ESP32-S3 qua USB"}`,
                            res && res.pushed ? "ok" : "warn"
                        );
                    }
                } catch (_) {
                    if (window.StudioWeb && typeof window.StudioWeb.showToast === "function") {
                        window.StudioWeb.showToast("Cần chạy CAP_NHAT_SERVER_LITE.bat để bật lệnh xem thử trực tiếp trên ESP32-S3.", "warn");
                    }
                }
            });
        }

        [rngClockScale, rngBrightness, rngCardOp, rngRadius, rngEffSpeed, rngBgOp, rngDeepDimPct, rngMediaVol].filter(Boolean).forEach((el) => {
            el.addEventListener("input", () => patchConfigLocal(collectFormPatch(), null));
            el.addEventListener("change", () => persistPatch(collectFormPatch(), false));
        });

        const btnSave = document.getElementById("btn-sb-save");
        if (btnSave) btnSave.addEventListener("click", () => persistPatch(collectFormPatch(), true));

        const btnRefresh = document.getElementById("btn-sb-refresh-live");
        if (btnRefresh) {
            btnRefresh.addEventListener("click", async () => {
                try {
                    const st = await api("/api/standby/refresh", "POST", {});
                    applyState(st);
                } catch (_) {}
            });
        }

        const btnTestAlert = document.getElementById("btn-sb-test-alert");
        if (btnTestAlert) {
            btnTestAlert.addEventListener("click", () => {
                const title = document.getElementById("inp-sb-sched-title")?.value?.trim();
                testSilentAlert(title);
            });
        }

        const btnAddSched = document.getElementById("btn-sb-add-sched");
        if (btnAddSched) {
            btnAddSched.addEventListener("click", async () => {
                const tm = document.getElementById("inp-sb-sched-time")?.value || "09:00";
                const title = document.getElementById("inp-sb-sched-title")?.value?.trim() || "Nhắc lịch";
                const repeat = document.getElementById("sel-sb-sched-repeat")?.value || "daily";
                try {
                    const st = await api("/api/standby/schedules", "POST", {
                        action: "save",
                        schedule: { time: tm, title, repeat, enabled: true },
                    });
                    applyState(st);
                } catch (_) {
                    const nextList = [...(latestState.config.schedules || []), { id: `loc_${Date.now()}`, time: tm, title, repeat, enabled: true }];
                    patchConfigLocal({ schedules: nextList }, null);
                }
                const inpT = document.getElementById("inp-sb-sched-title");
                if (inpT) inpT.value = "";
            });
        }

        const pull = async () => {
            try {
                const st = await api("/api/standby/state", "GET");
                if (st && st.config) applyState(st);
            } catch (_) {}
        };
        syncFromState(latestState);
        pull();
        setInterval(pull, 12000);

        studioCtrl = { syncFromState, pull, openFullscreen: () => openFsBtn && openFsBtn.click(), closeFullscreen: closeFs };
        return studioCtrl;
    }

    window.MinhThuStandby = {
        createRenderer,
        applyState,
        getState: () => latestState,
        resolveEsp32IdleStyle,
        parseYoutubeEmbedUrl,
        StandbyKeepAwake,
        ESP32_IDLE_NAMES,
        initMobile,
        initStudioTab,
        setMirrorActive: (active) => {
            if (mobileOverlayCtrl && typeof mobileOverlayCtrl.setMirrorActive === "function") {
                mobileOverlayCtrl.setMirrorActive(active);
            }
        },
    };

    if (typeof document !== "undefined") {
        const bootStudio = () => {
            if (document.getElementById("sb-studio-preview")) {
                initStudioTab();
            }
        };
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", bootStudio);
        } else {
            bootStudio();
        }
    }
})();
