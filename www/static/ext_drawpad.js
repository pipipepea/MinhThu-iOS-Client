// Lazy-loaded Extension Module: Tab 6 Drawing & Handwriting Tablet
(function () {
    window.__MT_INIT_DRAWPAD__ = function (bridge) {
        if (window.__MT_DRAWPAD_INITED__ || !bridge) return;
        window.__MT_DRAWPAD_INITED__ = true;
        const {
            IS_STUDIO_PREVIEW,
            sendJson,
            sendBinary,
            haptic,
            saveSettings,
            applyTabUiConfig,
            mapClientPoint,
            mapLocalPointInRect,
            getSoftLandscapeMode,
        } = bridge;
        const config = bridge.getConfig();
        const dpShell = document.getElementById('dp-shell');
        const dpStage = document.getElementById('dp-stage');
        const canvas = document.getElementById('dp-canvas');
        const prevCanvas = document.getElementById('dp-preview-canvas');
        if (!dpShell || !dpStage || !canvas || !prevCanvas) return;

        const ctx = (typeof canvas.getContext === 'function') ? canvas.getContext('2d') : null;
        const pctx = (typeof prevCanvas.getContext === 'function') ? prevCanvas.getContext('2d') : null;

        const selMode = document.getElementById('dp-mode-sel');
        const selPaper = document.getElementById('dp-paper-sel');
        const colorPick = document.getElementById('dp-color-pick');
        const sizeRng = document.getElementById('dp-size-rng');
        const sizeVal = document.getElementById('dp-size-val');
        const btnSmooth = document.getElementById('dp-btn-smooth');
        const statusPill = document.getElementById('dp-status-pill');

        let dpState = {
            mode: 'local', // 'local' | 'pc_rel' | 'pc_abs'
            paper: 'lined',
            tool: 'pen', // 'pen' | 'highlighter' | 'line' | 'rect' | 'circle' | 'arrow' | 'eraser'
            color: '#38bdf8',
            size: 4,
            smoothPct: 45,
            smoothOn: true,
            pressure: true,
            palmReject: true,
            autoPaste: false,
            wacomTrailMs: 1500,
        };

        let strokes = [];
        let redoStack = [];
        let wacomTrails = [];
        let wacomTrailRaf = 0;
        let activePtr = null;
        let curStroke = null;
        let pcDrawingDown = false;
        let lastRelX = 0, lastRelY = 0;
        let statusTimer = null;
        let activeTouches = new Set();
        let twoFingerTapStart = 0;
        let dpr = 1;
        let stageW = 320, stageH = 240;

        function showDpToast(msg) {
            if (!statusPill) return;
            statusPill.textContent = msg;
            statusPill.classList.add('show');
            if (statusTimer) clearTimeout(statusTimer);
            statusTimer = setTimeout(() => statusPill.classList.remove('show'), 1600);
        }

        function resizeCanvas() {
            if (!ctx || !pctx) return;
            const rect = dpStage.getBoundingClientRect();
            const isSoft = getSoftLandscapeMode() !== 0;
            const rw = dpStage.clientWidth || (isSoft ? rect.height : rect.width) || 320;
            const rh = dpStage.clientHeight || (isSoft ? rect.width : rect.height) || 240;
            const w = Math.max(100, Math.round(rw));
            const h = Math.max(100, Math.round(rh));
            dpr = Math.min(2.5, (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1);
            if (w === stageW && h === stageH && canvas.width === Math.round(w * dpr) && canvas.height === Math.round(h * dpr)) return;
            stageW = w;
            stageH = h;
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            prevCanvas.width = Math.round(w * dpr);
            prevCanvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            redrawAll();
        }

        function drawArrowHead(c, x1, y1, x2, y2, lw) {
            const ang = Math.atan2(y2 - y1, x2 - x1);
            const headLen = Math.max(10, lw * 3.4);
            c.beginPath();
            c.moveTo(x2, y2);
            c.lineTo(x2 - headLen * Math.cos(ang - Math.PI / 6), y2 - headLen * Math.sin(ang - Math.PI / 6));
            c.moveTo(x2, y2);
            c.lineTo(x2 - headLen * Math.cos(ang + Math.PI / 6), y2 - headLen * Math.sin(ang + Math.PI / 6));
            c.stroke();
        }

        function renderStroke(c, s, wScale, hScale) {
            if (!c || !s) return;
            c.save();
            c.lineCap = 'round';
            c.lineJoin = 'round';
            if (s.tool === 'eraser') {
                c.globalCompositeOperation = 'destination-out';
                c.strokeStyle = 'rgba(0,0,0,1)';
                c.lineWidth = Math.max(8, s.size * 3.2);
            } else if (s.tool === 'highlighter') {
                c.globalAlpha = 0.34;
                c.strokeStyle = s.color;
                c.lineWidth = Math.max(12, s.size * 3.8);
            } else {
                c.strokeStyle = s.color;
                c.lineWidth = s.size;
            }

            if (s.tool === 'line' || s.tool === 'rect' || s.tool === 'circle' || s.tool === 'arrow') {
                const x1 = s.x1 * wScale, y1 = s.y1 * hScale;
                const x2 = s.x2 * wScale, y2 = s.y2 * hScale;
                c.beginPath();
                if (s.tool === 'line' || s.tool === 'arrow') {
                    c.moveTo(x1, y1);
                    c.lineTo(x2, y2);
                    c.stroke();
                    if (s.tool === 'arrow') drawArrowHead(c, x1, y1, x2, y2, s.size);
                } else if (s.tool === 'rect') {
                    c.strokeRect(x1, y1, x2 - x1, y2 - y1);
                } else if (s.tool === 'circle') {
                    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
                    const rx = Math.abs(x2 - x1) / 2, ry = Math.abs(y2 - y1) / 2;
                    c.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
                    c.stroke();
                }
                c.restore();
                return;
            }

            const pts = s.pts;
            if (!pts || pts.length === 0) { c.restore(); return; }
            if (pts.length === 1) {
                c.fillStyle = s.tool === 'eraser' ? 'rgba(0,0,0,1)' : s.color;
                c.beginPath();
                c.arc(pts[0].x * wScale, pts[0].y * hScale, Math.max(1, c.lineWidth / 2), 0, Math.PI * 2);
                c.fill();
                c.restore();
                return;
            }

            if (s.tool === 'pen' && s.pressure) {
                for (let i = 1; i < pts.length; i++) {
                    const p0 = pts[i - 1], p1 = pts[i];
                    const midX = ((p0.x + p1.x) * 0.5) * wScale;
                    const midY = ((p0.y + p1.y) * 0.5) * hScale;
                    c.beginPath();
                    c.lineWidth = Math.max(1, s.size * (p1.w || 1));
                    c.moveTo(p0.x * wScale, p0.y * hScale);
                    c.quadraticCurveTo(p0.x * wScale, p0.y * hScale, midX, midY);
                    c.lineTo(p1.x * wScale, p1.y * hScale);
                    c.stroke();
                }
            } else {
                c.beginPath();
                c.moveTo(pts[0].x * wScale, pts[0].y * hScale);
                for (let i = 1; i < pts.length - 1; i++) {
                    const mx = ((pts[i].x + pts[i + 1].x) * 0.5) * wScale;
                    const my = ((pts[i].y + pts[i + 1].y) * 0.5) * hScale;
                    c.quadraticCurveTo(pts[i].x * wScale, pts[i].y * hScale, mx, my);
                }
                const last = pts[pts.length - 1];
                c.lineTo(last.x * wScale, last.y * hScale);
                c.stroke();
            }
            c.restore();
        }

        function redrawAll() {
            if (!ctx) return;
            ctx.clearRect(0, 0, stageW, stageH);
            for (const s of strokes) renderStroke(ctx, s, stageW, stageH);
        }

        function getRelPt(e) {
            const rect = dpStage.getBoundingClientRect();
            const lp = mapLocalPointInRect(e.clientX, e.clientY, rect);
            const w = Math.max(1, lp.w || stageW);
            const h = Math.max(1, lp.h || stageH);
            const x = Math.max(0, Math.min(w, lp.x));
            const y = Math.max(0, Math.min(h, lp.y));
            return { x, y, nx: x / w, ny: y / h };
        }

        // Wacom PC Easy Mode (Live PC Underlay + Aspect-Correct Mapping + Hover/Draw + Scope)
        const pcBgImg = document.getElementById('dp-pc-bg');
        const wacomCursorEl = document.getElementById('dp-wacom-cursor');
        const btnWacomHover = document.getElementById('dp-wacom-hover');
        const btnWacomScope = document.getElementById('dp-wacom-scope');
        const btnWacomBgToggle = document.getElementById('dp-wacom-bg-toggle');
        const btnWacomRefresh = document.getElementById('dp-wacom-refresh');
        const btnWacomUndo = document.getElementById('dp-wacom-undo');
        const btnWacomRedo = document.getElementById('dp-wacom-redo');
        const btnWacomZoomOut = document.getElementById('dp-wacom-zoom-out');
        const btnWacomZoomReset = document.getElementById('dp-wacom-zoom-reset');
        const btnWacomZoomIn = document.getElementById('dp-wacom-zoom-in');
        const btnWacomBind = document.getElementById('dp-wacom-bind');

        const WACOM_SCOPES = [
            { id: 'window', label: '🪟 Cửa sổ PC' },
            { id: 'cursor', label: '🔍 Phóng 2×' },
            { id: 'full',   label: '🖥️ Toàn MH' },
        ];
        let wacomState = {
            scope: 'window',
            hoverMode: false,
            showBg: true,
            rect: null,
            appKey: 'general',
            bindMode: false,
            bindTarget: null,
            snapTimer: null,
            snapBusy: false,
            hoverDownX: 0,
            hoverDownY: 0,
            hoverDownAt: 0,
            cursorHideTimer: null,
            zoom: 1,
            panX: 0,
            panY: 0,
            pinchPtrs: new Map(),
            pinchInitDist: 0,
            pinchInitZoom: 1,
            pinchInitMidX: 0,
            pinchInitMidY: 0,
            pinchInitPanX: 0,
            pinchInitPanY: 0,
            pinching: false,
        };

        function applyWacomViewport() {
            const rect = dpStage.getBoundingClientRect();
            const sw = Math.max(1, rect.width || stageW);
            const sh = Math.max(1, rect.height || stageH);
            wacomState.zoom = Math.max(1, Math.min(6, wacomState.zoom));
            if (wacomState.zoom <= 1.001) {
                wacomState.zoom = 1;
                wacomState.panX = 0;
                wacomState.panY = 0;
            } else {
                const minX = sw - sw * wacomState.zoom;
                const minY = sh - sh * wacomState.zoom;
                wacomState.panX = Math.max(minX, Math.min(0, wacomState.panX));
                wacomState.panY = Math.max(minY, Math.min(0, wacomState.panY));
            }
            if (pcBgImg) {
                pcBgImg.style.transform = `translate3d(${wacomState.panX.toFixed(1)}px, ${wacomState.panY.toFixed(1)}px, 0) scale(${wacomState.zoom.toFixed(3)})`;
            }
            if (btnWacomZoomReset) {
                btnWacomZoomReset.textContent = `${wacomState.zoom.toFixed(1)}×`;
                btnWacomZoomReset.classList.toggle('active', wacomState.zoom > 1.05);
            }
        }

        function setWacomZoomAt(nextZoom, cx, cy) {
            const rect = dpStage.getBoundingClientRect();
            const sw = Math.max(1, rect.width || stageW);
            const sh = Math.max(1, rect.height || stageH);
            const fx = (cx !== undefined) ? cx : (sw * 0.5);
            const fy = (cy !== undefined) ? cy : (sh * 0.5);
            const clamped = Math.max(1, Math.min(6, nextZoom));
            const ratio = clamped / Math.max(0.1, wacomState.zoom);
            wacomState.panX = fx - (fx - wacomState.panX) * ratio;
            wacomState.panY = fy - (fy - wacomState.panY) * ratio;
            wacomState.zoom = clamped;
            applyWacomViewport();
        }

        if (btnWacomZoomIn) btnWacomZoomIn.addEventListener('click', () => {
            setWacomZoomAt(wacomState.zoom + 0.6);
            showDpToast(`🔍 Phóng to ${wacomState.zoom.toFixed(1)}× (Dùng 2 ngón kéo để di chuyển vùng)`);
            haptic(8);
        });
        if (btnWacomZoomOut) btnWacomZoomOut.addEventListener('click', () => {
            setWacomZoomAt(wacomState.zoom - 0.6);
            showDpToast(`🔍 Tỉ lệ ${wacomState.zoom.toFixed(1)}×`);
            haptic(8);
        });
        if (btnWacomZoomReset) btnWacomZoomReset.addEventListener('click', () => {
            wacomState.zoom = 1; wacomState.panX = 0; wacomState.panY = 0;
            applyWacomViewport();
            showDpToast('🔍 Đã đặt lại tỉ lệ 1.0×');
            haptic(8);
        });

        function updateWacomCursor(x, y, isHover) {
            if (!wacomCursorEl) return;
            wacomCursorEl.style.left = `${x}px`;
            wacomCursorEl.style.top = `${y}px`;
            wacomCursorEl.classList.add('show');
            wacomCursorEl.classList.toggle('hovering', Boolean(isHover));
            if (wacomState.cursorHideTimer) clearTimeout(wacomState.cursorHideTimer);
            wacomState.cursorHideTimer = setTimeout(() => wacomCursorEl.classList.remove('show'), 900);
        }

        function getWacomMappedRel(e) {
            const rect = dpStage.getBoundingClientRect();
            const lp = mapLocalPointInRect(e.clientX, e.clientY, rect);
            const sw = Math.max(1, lp.w || stageW);
            const sh = Math.max(1, lp.h || stageH);
            const x = Math.max(0, Math.min(sw, lp.x));
            const y = Math.max(0, Math.min(sh, lp.y));

            // Inverse-transform zoomed/panned viewport back to unzoomed stage coords
            const ux = (x - wacomState.panX) / Math.max(1, wacomState.zoom);
            const uy = (y - wacomState.panY) / Math.max(1, wacomState.zoom);

            // If PC underlay image is visible, map strictly inside the object-fit:contain image box (zero stretching!)
            if (wacomState.showBg && pcBgImg && pcBgImg.naturalWidth > 0 && pcBgImg.naturalHeight > 0) {
                const imgRatio = pcBgImg.naturalWidth / pcBgImg.naturalHeight;
                const boxRatio = sw / sh;
                let iw = sw, ih = sh, ix = 0, iy = 0;
                if (imgRatio > boxRatio) {
                    ih = sw / imgRatio;
                    iy = (sh - ih) * 0.5;
                } else {
                    iw = sh * imgRatio;
                    ix = (sw - iw) * 0.5;
                }
                const rx = Math.max(0, Math.min(1, (ux - ix) / Math.max(1, iw)));
                const ry = Math.max(0, Math.min(1, (uy - iy) / Math.max(1, ih)));
                return { x, y, rx, ry };
            }
            return { x, y, rx: Math.max(0, Math.min(1, ux / sw)), ry: Math.max(0, Math.min(1, uy / sh)) };
        }

        async function fetchWacomSnap(silent) {
            if (IS_STUDIO_PREVIEW || wacomState.snapBusy || !wacomState.showBg) return;
            if (dpState.mode !== 'pc_abs') return;
            const pane = document.getElementById('tab-drawpad');
            if (!pane || !pane.classList.contains('active')) return;
            wacomState.snapBusy = true;
            try {
                const r = await fetch(`/api/drawpad/screen_snap?scope=${encodeURIComponent(wacomState.scope)}&t=${Date.now()}`, { cache: 'no-store' });
                if (!r.ok) return;
                const data = await r.json();
                if (data && data.ok && data.image && pcBgImg) {
                    pcBgImg.src = data.image;
                    wacomState.rect = data.rect || null;
                    if (data.appKey) {
                        const prevKey = wacomState.appKey;
                        wacomState.appKey = data.appKey;
                        if (prevKey !== data.appKey) refreshBoundBadges();
                    }
                    dpShell.classList.add('dp-has-pcbg');
                    if (!silent) showDpToast(`🔄 Đã cập nhật nền (${data.appName || WACOM_SCOPES.find(s => s.id === wacomState.scope)?.label || 'PC'})`);
                }
            } catch (_) {
            } finally {
                wacomState.snapBusy = false;
            }
        }

        function syncWacomAutoSnap() {
            if (wacomState.snapTimer) { clearInterval(wacomState.snapTimer); wacomState.snapTimer = null; }
            const pane = document.getElementById('tab-drawpad');
            const isActive = Boolean(pane && pane.classList.contains('active'));
            if (dpState.mode === 'pc_abs' && wacomState.showBg && isActive && !IS_STUDIO_PREVIEW) {
                fetchWacomSnap(true);
                wacomState.snapTimer = setInterval(() => {
                    if (!pcDrawingDown && activePtr === null) fetchWacomSnap(true);
                }, 1400);
            } else {
                dpShell.classList.toggle('dp-has-pcbg', Boolean(dpState.mode === 'pc_abs' && wacomState.showBg && pcBgImg && pcBgImg.src));
            }
        }

        if (btnWacomHover) {
            btnWacomHover.addEventListener('click', () => {
                wacomState.hoverMode = !wacomState.hoverMode;
                btnWacomHover.classList.toggle('active', !wacomState.hoverMode);
                btnWacomHover.classList.toggle('hover-mode', wacomState.hoverMode);
                btnWacomHover.textContent = wacomState.hoverMode ? '🎯 Rê chuột' : '✍️ Chạm=Vẽ';
                showDpToast(wacomState.hoverMode ? '🎯 Rê để di chuột PC · Chạm nhanh để Click' : '✍️ Chạm & kéo để vẽ trực tiếp lên PC');
                haptic(8);
            });
        }
        if (btnWacomScope) {
            btnWacomScope.addEventListener('click', () => {
                const idx = WACOM_SCOPES.findIndex((s) => s.id === wacomState.scope);
                const next = WACOM_SCOPES[(idx + 1) % WACOM_SCOPES.length];
                wacomState.scope = next.id;
                wacomState.zoom = 1; wacomState.panX = 0; wacomState.panY = 0;
                applyWacomViewport();
                btnWacomScope.textContent = next.label;
                fetchWacomSnap(false);
                haptic(8);
            });
        }
        if (btnWacomBgToggle) {
            btnWacomBgToggle.addEventListener('click', () => {
                wacomState.showBg = !wacomState.showBg;
                btnWacomBgToggle.classList.toggle('active', wacomState.showBg);
                if (!wacomState.showBg) dpShell.classList.remove('dp-has-pcbg');
                syncWacomAutoSnap();
                showDpToast(wacomState.showBg ? '👁️ Hiện ảnh màn hình PC dưới ngón tay' : '👁️ Đã ẩn nền màn hình PC');
                haptic(8);
            });
        }
        if (btnWacomRefresh) btnWacomRefresh.addEventListener('click', () => { fetchWacomSnap(false); haptic(8); });
        if (btnWacomUndo) btnWacomUndo.addEventListener('click', () => {
            sendJson({ type: 'shortcut', value: 'ctrl+z' });
            showDpToast('↩️ Đã gửi Ctrl+Z tới PC');
            setTimeout(() => fetchWacomSnap(true), 240);
            haptic(8);
        });
        if (btnWacomRedo) btnWacomRedo.addEventListener('click', () => {
            sendJson({ type: 'draw_pc_action', action: 'redo' });
            showDpToast('↪️ Đã gửi Redo tới PC');
            setTimeout(() => fetchWacomSnap(true), 240);
            haptic(8);
        });

        function getPcBindingsMap() {
            const all = (config && config.tabUiConfig && config.tabUiConfig.dpPcBindings) || {};
            return all[wacomState.appKey] || all.general || {};
        }
        function refreshBoundBadges() {
            const map = getPcBindingsMap();
            dpShell.querySelectorAll('[data-dp-tool]').forEach((b) => {
                b.classList.toggle('pc-bound', Boolean(map['tool:' + b.getAttribute('data-dp-tool')]));
            });
            dpShell.querySelectorAll('.dp-swatch').forEach((sw) => {
                sw.classList.toggle('pc-bound', Boolean(map['color:' + String(sw.getAttribute('data-dp-color') || '').toLowerCase()]));
            });
            const uEl = document.getElementById('dp-btn-undo');
            const rEl = document.getElementById('dp-btn-redo');
            const cEl = document.getElementById('dp-btn-clear');
            if (uEl) uEl.classList.toggle('pc-bound', Boolean(map['act:undo']));
            if (rEl) rEl.classList.toggle('pc-bound', Boolean(map['act:redo']));
            if (cEl) cEl.classList.toggle('pc-bound', Boolean(map['act:clear']));
        }
        function setWacomBindMode(on) {
            wacomState.bindMode = Boolean(on);
            wacomState.bindTarget = null;
            dpShell.classList.toggle('dp-bind-mode', wacomState.bindMode);
            dpShell.classList.remove('dp-bind-stage');
            if (btnWacomBind) {
                btnWacomBind.classList.toggle('binding', wacomState.bindMode);
                btnWacomBind.textContent = wacomState.bindMode ? '✓ Xong ghim' : '🎯 Ghim nút';
            }
            if (wacomState.bindMode) {
                if (wacomState.scope !== 'window' && wacomState.scope !== 'full') {
                    wacomState.scope = 'window';
                    if (btnWacomScope) btnWacomScope.textContent = '🪟 Cửa sổ PC';
                }
                wacomState.showBg = true;
                if (btnWacomBgToggle) btnWacomBgToggle.classList.add('active');
                fetchWacomSnap(true);
                showDpToast('🎯 Bước 1: Chạm 1 nút Bút/Tẩy/Màu/Xóa ở thanh dưới');
            } else {
                showDpToast('✅ Đã thoát chế độ Ghim nút PC');
            }
        }
        if (btnWacomBind) {
            btnWacomBind.addEventListener('click', () => {
                setWacomBindMode(!wacomState.bindMode);
                haptic(10);
            });
        }
        function pickBindTarget(btnKey, label) {
            wacomState.bindTarget = { key: btnKey, label };
            dpShell.classList.add('dp-bind-stage');
            showDpToast(`👉 Bước 2: Chạm đúng nút [${label}] trên màn hình PC!`);
            haptic(8);
        }
        function triggerPcDrawControl(btnKey, fallbackAction, label) {
            if (dpState.mode !== 'pc_abs' && dpState.mode !== 'pc_rel') return false;
            const map = getPcBindingsMap();
            const bound = map[btnKey];
            if (bound && typeof bound.rx === 'number' && typeof bound.ry === 'number') {
                sendJson({ type: 'draw_pc_click_return', rx: bound.rx, ry: bound.ry, rect: bound.rect || wacomState.rect });
                showDpToast(`🎯 PC: ${label}`);
                if (dpState.mode === 'pc_abs') setTimeout(() => fetchWacomSnap(true), 260);
                return true;
            }
            if (fallbackAction) {
                sendJson({ type: 'draw_pc_action', action: fallbackAction });
                showDpToast(`⌨️ PC: ${label}`);
                if (dpState.mode === 'pc_abs') setTimeout(() => fetchWacomSnap(true), 240);
                return true;
            }
            if (dpState.mode === 'pc_abs') {
                showDpToast(`💡 Bấm "🎯 Ghim nút" để gán [${label}] vào phần mềm PC`);
            }
            return false;
        }

        function redrawWacomPreview() {
            if (!pctx) return;
            const now = performance.now();
            pctx.clearRect(0, 0, stageW, stageH);
            wacomTrails = wacomTrails.filter((item) => (now - item.finishedAt) < item.holdMs);
            for (const item of wacomTrails) {
                const age = now - item.finishedAt;
                const fadeStart = item.holdMs * 0.62;
                const alpha = age <= fadeStart ? 1 : Math.max(0, 1 - (age - fadeStart) / Math.max(1, item.holdMs - fadeStart));
                pctx.save();
                pctx.globalAlpha = alpha;
                renderStroke(pctx, item.stroke, stageW, stageH);
                pctx.restore();
            }
            if (curStroke && dpState.mode === 'pc_abs') {
                renderStroke(pctx, curStroke, stageW, stageH);
            }
        }

        function startWacomTrailLoop() {
            if (wacomTrailRaf) return;
            const tick = () => {
                if (dpState.mode !== 'pc_abs' || (wacomTrails.length === 0 && !curStroke)) {
                    wacomTrailRaf = 0;
                    if (dpState.mode === 'pc_abs' && pctx && !curStroke) pctx.clearRect(0, 0, stageW, stageH);
                    return;
                }
                redrawWacomPreview();
                wacomTrailRaf = requestAnimationFrame(tick);
            };
            wacomTrailRaf = requestAnimationFrame(tick);
        }

        function releasePcDrawIfDown() {
            if (!pcDrawingDown) return;
            pcDrawingDown = false;
            sendJson({ type: 'left_up' });
        }

        function setPaper(paper) {
            dpState.paper = ['lined', 'white', 'dark', 'grid', 'dots'].includes(paper) ? paper : 'lined';
            dpShell.setAttribute('data-dp-paper', dpState.paper);
            if (selPaper) selPaper.value = dpState.paper;
        }
        function setMode(mode) {
            releasePcDrawIfDown();
            dpState.mode = ['local', 'pc_rel', 'pc_abs'].includes(mode) ? mode : 'local';
            dpShell.setAttribute('data-dp-mode', dpState.mode);
            if (selMode) selMode.value = dpState.mode;
            syncWacomAutoSnap();
        }
        function setColor(col) {
            dpState.color = col || '#38bdf8';
            if (colorPick) colorPick.value = dpState.color;
            dpShell.querySelectorAll('.dp-swatch').forEach((sw) => {
                sw.classList.toggle('active', sw.getAttribute('data-dp-color')?.toLowerCase() === dpState.color.toLowerCase());
            });
        }
        function setSize(sz) {
            dpState.size = Math.max(1, Math.min(24, Number(sz) || 4));
            if (sizeRng) sizeRng.value = String(dpState.size);
            if (sizeVal) sizeVal.textContent = `${dpState.size}px`;
        }
        function setTool(tool) {
            dpState.tool = tool || 'pen';
            dpShell.querySelectorAll('[data-dp-tool]').forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-dp-tool') === dpState.tool);
            });
        }

        // Pointer drawing handlers
        canvas.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            activeTouches.add(e.pointerId);

            // Wacom PC mode: 2-finger Pinch-to-Zoom & 2-finger Pan
            if (dpState.mode === 'pc_abs') {
                const rect = dpStage.getBoundingClientRect();
                const lp = mapLocalPointInRect(e.clientX, e.clientY, rect);
                wacomState.pinchPtrs.set(e.pointerId, { x: lp.x, y: lp.y });
                try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
                if (wacomState.pinchPtrs.size >= 2) {
                    wacomState.pinching = true;
                    activePtr = null;
                    curStroke = null;
                    if (pctx) pctx.clearRect(0, 0, stageW, stageH);
                    releasePcDrawIfDown();
                    const pts = Array.from(wacomState.pinchPtrs.values());
                    const dx = pts[1].x - pts[0].x, dy = pts[1].y - pts[0].y;
                    wacomState.pinchInitDist = Math.max(10, Math.hypot(dx, dy));
                    wacomState.pinchInitZoom = wacomState.zoom;
                    wacomState.pinchInitMidX = (pts[0].x + pts[1].x) * 0.5;
                    wacomState.pinchInitMidY = (pts[0].y + pts[1].y) * 0.5;
                    wacomState.pinchInitPanX = wacomState.panX;
                    wacomState.pinchInitPanY = wacomState.panY;
                    return;
                }
                if (wacomState.pinching) return;
            }

            if (activeTouches.size === 2 && activePtr !== null) {
                // Cancel accidental 2nd-finger stroke & detect 2-finger tap Undo
                twoFingerTapStart = performance.now();
                activePtr = null;
                curStroke = null;
                if (pctx) pctx.clearRect(0, 0, stageW, stageH);
                releasePcDrawIfDown();
                return;
            }
            if (activePtr !== null) return;
            // Palm rejection: ignore large palm touches
            if (dpState.palmReject && e.pointerType === 'touch' && ((e.width && e.width > 42) || (e.height && e.height > 42))) {
                return;
            }
            resizeCanvas();
            activePtr = e.pointerId;
            try { canvas.setPointerCapture(e.pointerId); } catch (_) {}

            if (dpState.mode === 'pc_abs') {
                const wp = getWacomMappedRel(e);
                updateWacomCursor(wp.x, wp.y, wacomState.hoverMode);
                // Bind Mode Step 2: save tapped PC screen location for the chosen phone button!
                if (wacomState.bindMode) {
                    activePtr = null;
                    if (!wacomState.bindTarget) {
                        showDpToast('🎯 Hãy chạm 1 nút Bút/Tẩy/Màu/Xóa ở thanh dưới trước!');
                        return;
                    }
                    if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
                    if (!config.tabUiConfig.dpPcBindings || typeof config.tabUiConfig.dpPcBindings !== 'object') config.tabUiConfig.dpPcBindings = {};
                    const ak = wacomState.appKey || 'general';
                    if (!config.tabUiConfig.dpPcBindings[ak]) config.tabUiConfig.dpPcBindings[ak] = {};
                    config.tabUiConfig.dpPcBindings[ak][wacomState.bindTarget.key] = { rx: wp.rx, ry: wp.ry, rect: wacomState.rect };
                    saveSettings();
                    refreshBoundBadges();
                    const lbl = wacomState.bindTarget.label;
                    wacomState.bindTarget = null;
                    dpShell.classList.remove('dp-bind-stage');
                    showDpToast(`✅ Đã ghim [${lbl}]! Chọn nút khác hoặc bấm "✓ Xong ghim"`);
                    haptic(14);
                    return;
                }
                if (wacomState.hoverMode) {
                    wacomState.hoverDownX = wp.x;
                    wacomState.hoverDownY = wp.y;
                    wacomState.hoverDownAt = performance.now();
                    sendJson({ type: 'draw_abs_move', rx: wp.rx, ry: wp.ry, rect: wacomState.rect });
                    curStroke = null;
                    return;
                }
                pcDrawingDown = true;
                sendJson({ type: 'draw_abs_down', rx: wp.rx, ry: wp.ry, rect: wacomState.rect });
                const pt = getRelPt(e);
                curStroke = { tool: 'pen', color: dpState.color || '#38bdf8', size: Math.max(2, dpState.size), pressure: false, pts: [{ x: pt.nx, y: pt.ny, w: 1, t: performance.now() }] };
                redrawWacomPreview();
                return;
            }

            const pt = getRelPt(e);
            const isShape = ['line', 'rect', 'circle', 'arrow'].includes(dpState.tool);
            if (isShape) {
                curStroke = { tool: dpState.tool, color: dpState.color, size: dpState.size, x1: pt.nx, y1: pt.ny, x2: pt.nx, y2: pt.ny };
            } else {
                const w0 = (e.pointerType === 'pen' && e.pressure > 0) ? (0.55 + e.pressure * 0.95) : 1;
                curStroke = {
                    tool: dpState.tool,
                    color: dpState.color,
                    size: dpState.size,
                    pressure: dpState.pressure,
                    pts: [{ x: pt.nx, y: pt.ny, w: w0, t: performance.now() }],
                };
            }

            if (dpState.mode === 'pc_rel') {
                const mp = mapClientPoint(e.clientX, e.clientY);
                lastRelX = mp.x;
                lastRelY = mp.y;
                pcDrawingDown = true;
                sendJson({ type: 'left_down' });
            }
        });

        canvas.addEventListener('pointermove', (e) => {
            if (dpState.mode === 'pc_abs' && wacomState.pinchPtrs.has(e.pointerId)) {
                const rect = dpStage.getBoundingClientRect();
                const lp = mapLocalPointInRect(e.clientX, e.clientY, rect);
                wacomState.pinchPtrs.set(e.pointerId, { x: lp.x, y: lp.y });
                if (wacomState.pinching && wacomState.pinchPtrs.size >= 2) {
                    e.preventDefault();
                    const pts = Array.from(wacomState.pinchPtrs.values());
                    const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
                    const midX = (pts[0].x + pts[1].x) * 0.5;
                    const midY = (pts[0].y + pts[1].y) * 0.5;
                    const nextZoom = Math.max(1, Math.min(6, wacomState.pinchInitZoom * (dist / wacomState.pinchInitDist)));
                    const ratio = nextZoom / Math.max(0.1, wacomState.pinchInitZoom);
                    wacomState.zoom = nextZoom;
                    wacomState.panX = midX - (wacomState.pinchInitMidX - wacomState.pinchInitPanX) * ratio;
                    wacomState.panY = midY - (wacomState.pinchInitMidY - wacomState.pinchInitPanY) * ratio;
                    applyWacomViewport();
                    return;
                }
            }
            if (wacomState.pinching || activePtr !== e.pointerId) return;
            e.preventDefault();

            if (dpState.mode === 'pc_abs') {
                const wp = getWacomMappedRel(e);
                updateWacomCursor(wp.x, wp.y, wacomState.hoverMode);
                sendJson({ type: 'draw_abs_move', rx: wp.rx, ry: wp.ry, rect: wacomState.rect });
                if (!wacomState.hoverMode && curStroke && curStroke.pts) {
                    const pt = getRelPt(e);
                    curStroke.pts.push({ x: pt.nx, y: pt.ny, w: 1, t: performance.now() });
                    redrawWacomPreview();
                }
                return;
            }

            if (!curStroke) return;
            const pt = getRelPt(e);

            if (dpState.mode === 'pc_rel' && pcDrawingDown) {
                const sens = (Number(config.tpSens) || 1.8) * 1.15;
                const mp = mapClientPoint(e.clientX, e.clientY);
                const dx = Math.round((mp.x - lastRelX) * sens);
                const dy = Math.round((mp.y - lastRelY) * sens);
                lastRelX = mp.x;
                lastRelY = mp.y;
                if (dx !== 0 || dy !== 0) sendBinary(1, dx, dy);
            }

            if (curStroke.pts) {
                const prev = curStroke.pts[curStroke.pts.length - 1];
                const alpha = dpState.smoothOn ? Math.max(0.18, 1 - (dpState.smoothPct / 100) * 0.78) : 1;
                const sx = prev.x + (pt.nx - prev.x) * alpha;
                const sy = prev.y + (pt.ny - prev.y) * alpha;
                const distPx = Math.hypot((sx - prev.x) * stageW, (sy - prev.y) * stageH);
                if (distPx < 1.2) return;
                const now = performance.now();
                const dt = Math.max(1, now - (prev.t || now));
                const speed = distPx / dt; // px/ms
                let wFactor = 1;
                if (dpState.pressure) {
                    if (e.pointerType === 'pen' && e.pressure > 0) {
                        wFactor = 0.45 + e.pressure * 1.15;
                    } else {
                        const targetW = Math.max(0.55, Math.min(1.25, 1.18 - speed * 0.28));
                        wFactor = (prev.w || 1) * 0.65 + targetW * 0.35;
                    }
                }
                curStroke.pts.push({ x: sx, y: sy, w: wFactor, t: now });
                if (pctx) {
                    pctx.clearRect(0, 0, stageW, stageH);
                    renderStroke(pctx, curStroke, stageW, stageH);
                }
            } else {
                curStroke.x2 = pt.nx;
                curStroke.y2 = pt.ny;
                if (pctx) {
                    pctx.clearRect(0, 0, stageW, stageH);
                    renderStroke(pctx, curStroke, stageW, stageH);
                }
            }
        });

        function finishStroke(e) {
            activeTouches.delete(e.pointerId);
            if (wacomState.pinchPtrs.has(e.pointerId)) {
                wacomState.pinchPtrs.delete(e.pointerId);
                if (wacomState.pinching) {
                    if (wacomState.pinchPtrs.size === 0) wacomState.pinching = false;
                    return;
                }
            }
            if (twoFingerTapStart && activeTouches.size === 0) {
                const dur = performance.now() - twoFingerTapStart;
                twoFingerTapStart = 0;
                if (dur < 280 && strokes.length > 0) {
                    redoStack.push(strokes.pop());
                    redrawAll();
                    showDpToast('↩️ Đã hoàn tác (2 ngón)');
                    haptic(8);
                }
            }
            if (activePtr !== e.pointerId) return;
            activePtr = null;
            if (dpState.mode === 'pc_abs') {
                const wp = getWacomMappedRel(e);
                if (wacomState.hoverMode) {
                    const dist = Math.hypot(wp.x - wacomState.hoverDownX, wp.y - wacomState.hoverDownY);
                    const dur = performance.now() - wacomState.hoverDownAt;
                    if (dist < 10 && dur < 260) {
                        sendJson({ type: 'draw_abs_click', rx: wp.rx, ry: wp.ry, rect: wacomState.rect });
                        haptic(8);
                        setTimeout(() => fetchWacomSnap(true), 240);
                    }
                    return;
                }
                if (pcDrawingDown) {
                    pcDrawingDown = false;
                    sendJson({ type: 'draw_abs_up', rx: wp.rx, ry: wp.ry, rect: wacomState.rect });
                }
                if (curStroke && dpState.wacomTrailMs > 0) {
                    wacomTrails.push({ stroke: curStroke, finishedAt: performance.now(), holdMs: dpState.wacomTrailMs });
                    if (wacomTrails.length > 40) wacomTrails.shift();
                    curStroke = null;
                    redrawWacomPreview();
                    startWacomTrailLoop();
                } else {
                    curStroke = null;
                    if (pctx) pctx.clearRect(0, 0, stageW, stageH);
                }
                setTimeout(() => fetchWacomSnap(true), 220);
                return;
            }
            releasePcDrawIfDown();
            if (curStroke) {
                strokes.push(curStroke);
                if (strokes.length > 80) strokes.shift();
                redoStack = [];
                curStroke = null;
                if (pctx) pctx.clearRect(0, 0, stageW, stageH);
                redrawAll();
            }
        }
        canvas.addEventListener('pointerup', finishStroke);
        canvas.addEventListener('pointercancel', finishStroke);

        // Render background + strokes to crisp offscreen PNG for PC Clipboard / Download
        function buildExportCanvas() {
            const out = document.createElement('canvas');
            const ew = Math.max(640, Math.round(stageW * 2));
            const eh = Math.max(400, Math.round(stageH * 2));
            out.width = ew;
            out.height = eh;
            const octx = out.getContext('2d');
            if (!octx) return out;
            // Fill paper background
            const bgMap = { dark: '#0b1120', white: '#ffffff', lined: '#fefce8', grid: '#f8fafc', dots: '#f8fafc' };
            octx.fillStyle = bgMap[dpState.paper] || '#ffffff';
            octx.fillRect(0, 0, ew, eh);
            const scale = ew / Math.max(1, stageW);
            if (dpState.paper === 'lined') {
                octx.strokeStyle = 'rgba(59, 130, 246, 0.24)';
                octx.lineWidth = Math.max(1, scale * 0.9);
                const step = 32 * scale;
                for (let y = step; y < eh; y += step) {
                    octx.beginPath(); octx.moveTo(0, y); octx.lineTo(ew, y); octx.stroke();
                }
                octx.strokeStyle = 'rgba(244, 63, 94, 0.32)';
                octx.beginPath(); octx.moveTo(35 * scale, 0); octx.lineTo(35 * scale, eh); octx.stroke();
            } else if (dpState.paper === 'grid') {
                octx.strokeStyle = 'rgba(14, 165, 233, 0.18)';
                octx.lineWidth = Math.max(1, scale * 0.8);
                const step = 24 * scale;
                for (let x = step; x < ew; x += step) { octx.beginPath(); octx.moveTo(x, 0); octx.lineTo(x, eh); octx.stroke(); }
                for (let y = step; y < eh; y += step) { octx.beginPath(); octx.moveTo(0, y); octx.lineTo(ew, y); octx.stroke(); }
            } else if (dpState.paper === 'dots') {
                octx.fillStyle = 'rgba(30, 41, 59, 0.25)';
                const step = 22 * scale;
                for (let x = step; x < ew; x += step) {
                    for (let y = step; y < eh; y += step) {
                        octx.beginPath(); octx.arc(x, y, 1.3 * scale, 0, Math.PI * 2); octx.fill();
                    }
                }
            }
            for (const s of strokes) renderStroke(octx, s, ew, eh);
            return out;
        }

        async function sendSketchToPc(doPaste) {
            if (!strokes.length) { showDpToast('⚠️ Bảng đang trống!'); return; }
            showDpToast('⏳ Đang gửi hình vẽ lên PC...');
            try {
                const out = buildExportCanvas();
                const blob = await new Promise((res) => out.toBlob(res, 'image/png'));
                if (!blob) throw new Error('Không tạo được PNG');
                const fd = new FormData();
                fd.append('file', blob, `MinhThu_Sketch_${Date.now()}.png`);
                const r = await fetch('/api/transfer/upload', { method: 'POST', body: fd });
                if (!r.ok) throw new Error('Upload lỗi ' + r.status);
                if (doPaste || dpState.autoPaste) {
                    setTimeout(() => { sendJson({ type: 'shortcut', value: 'ctrl+v' }); }, 160);
                    showDpToast('🚀 Đã gửi & tự dán (Ctrl+V) vào PC!');
                } else {
                    showDpToast('📋 Đã Copy vào Clipboard PC (Bấm Ctrl+V)!');
                }
                haptic(14);
            } catch (err) {
                showDpToast('❌ Lỗi gửi PC: ' + (err && err.message ? err.message : 'Thử lại'));
            }
        }

        // Toolbar bindings (with PC app sync + 1-tap Button Pinning support)
        const TOOL_LABELS = { pen: 'Bút viết', highlighter: 'Dạ quang', line: 'Đường thẳng', rect: 'Hình chữ nhật', circle: 'Hình tròn', arrow: 'Mũi tên', eraser: 'Cục tẩy' };
        if (selMode) selMode.addEventListener('change', () => { setMode(selMode.value); if (wacomState.bindMode) setWacomBindMode(false); showDpToast(selMode.options[selMode.selectedIndex]?.text || ''); });
        if (selPaper) selPaper.addEventListener('change', () => setPaper(selPaper.value));
        dpShell.querySelectorAll('[data-dp-tool]').forEach((b) => {
            b.addEventListener('click', () => {
                const tool = b.getAttribute('data-dp-tool');
                const lbl = TOOL_LABELS[tool] || tool;
                if (wacomState.bindMode) { pickBindTarget('tool:' + tool, lbl); return; }
                setTool(tool);
                triggerPcDrawControl('tool:' + tool, tool, lbl);
                haptic(6);
            });
        });
        dpShell.querySelectorAll('.dp-swatch').forEach((sw) => {
            sw.addEventListener('click', () => {
                const col = String(sw.getAttribute('data-dp-color') || '').toLowerCase();
                const lbl = 'Màu ' + (sw.getAttribute('aria-label') || col);
                if (wacomState.bindMode) { pickBindTarget('color:' + col, lbl); return; }
                setColor(col);
                if (dpState.tool === 'eraser') setTool('pen');
                triggerPcDrawControl('color:' + col, '', lbl);
                haptic(6);
            });
        });
        if (colorPick) colorPick.addEventListener('input', () => { setColor(colorPick.value); if (dpState.tool === 'eraser') setTool('pen'); });
        let lastPcBrushSize = dpState.size;
        if (sizeRng) {
            sizeRng.addEventListener('input', () => setSize(sizeRng.value));
            sizeRng.addEventListener('change', () => {
                const nextSz = Number(sizeRng.value || 4);
                if (dpState.mode === 'pc_abs' || dpState.mode === 'pc_rel') {
                    const diff = nextSz - lastPcBrushSize;
                    if (diff !== 0) {
                        const steps = Math.max(1, Math.min(5, Math.round(Math.abs(diff) / 2)));
                        sendJson({ type: 'draw_pc_action', action: diff > 0 ? 'size_up' : 'size_down', steps });
                        showDpToast(diff > 0 ? `🖊️ Tăng cỡ nét PC (+${steps})` : `🖊️ Giảm cỡ nét PC (-${steps})`);
                    }
                }
                lastPcBrushSize = nextSz;
            });
        }
        if (btnSmooth) {
            btnSmooth.addEventListener('click', () => {
                dpState.smoothOn = !dpState.smoothOn;
                btnSmooth.classList.toggle('active', dpState.smoothOn);
                btnSmooth.textContent = dpState.smoothOn ? '〰️ Mượt' : '〰️ Thô';
                showDpToast(dpState.smoothOn ? '〰️ Bật làm mượt nét viết' : '〰️ Tắt làm mượt (vẽ thô)');
            });
        }
        const btnUndo = document.getElementById('dp-btn-undo');
        if (btnUndo) btnUndo.addEventListener('click', () => {
            if (wacomState.bindMode) { pickBindTarget('act:undo', 'Hoàn tác'); return; }
            if (dpState.mode === 'pc_abs' || dpState.mode === 'pc_rel') {
                triggerPcDrawControl('act:undo', 'undo', 'Hoàn tác');
                haptic(8);
                return;
            }
            if (!strokes.length) return;
            redoStack.push(strokes.pop());
            redrawAll();
            showDpToast('↩️ Hoàn tác');
            haptic(8);
        });
        const btnRedo = document.getElementById('dp-btn-redo');
        if (btnRedo) btnRedo.addEventListener('click', () => {
            if (wacomState.bindMode) { pickBindTarget('act:redo', 'Làm lại'); return; }
            if (dpState.mode === 'pc_abs' || dpState.mode === 'pc_rel') {
                triggerPcDrawControl('act:redo', 'redo', 'Làm lại');
                haptic(8);
                return;
            }
            if (!redoStack.length) return;
            strokes.push(redoStack.pop());
            redrawAll();
            showDpToast('↪️ Làm lại');
            haptic(8);
        });
        const btnClear = document.getElementById('dp-btn-clear');
        if (btnClear) btnClear.addEventListener('click', () => {
            if (wacomState.bindMode) { pickBindTarget('act:clear', 'Xóa bảng'); return; }
            if (dpState.mode === 'pc_abs' || dpState.mode === 'pc_rel') {
                wacomTrails = [];
                if (pctx) pctx.clearRect(0, 0, stageW, stageH);
                triggerPcDrawControl('act:clear', 'clear', 'Xóa bảng');
                haptic(12);
                return;
            }
            if (!strokes.length) return;
            strokes = [];
            redoStack = [];
            redrawAll();
            showDpToast('🗑️ Đã xóa sạch bảng vẽ');
            haptic(12);
        });
        refreshBoundBadges();
        const btnSendPc = document.getElementById('dp-btn-send-pc');
        if (btnSendPc) btnSendPc.addEventListener('click', () => sendSketchToPc(false));
        const btnPastePc = document.getElementById('dp-btn-paste-pc');
        if (btnPastePc) btnPastePc.addEventListener('click', () => sendSketchToPc(true));
        const btnSave = document.getElementById('dp-btn-save');
        if (btnSave) btnSave.addEventListener('click', () => {
            if (!strokes.length) { showDpToast('⚠️ Bảng đang trống!'); return; }
            const out = buildExportCanvas();
            const a = document.createElement('a');
            a.href = out.toDataURL('image/png');
            a.download = `MinhThu_Sketch_${Date.now()}.png`;
            a.click();
            showDpToast('💾 Đã tải ảnh vẽ về điện thoại');
        });

        // Sync Drawpad settings from Web Studio / Phone Settings
        window.__applyDrawpadUiConfig = (tu) => {
            if (!tu || typeof tu !== 'object') return;
            if (tu.dpMode) setMode(tu.dpMode);
            if (tu.dpPaper) setPaper(tu.dpPaper);
            if (tu.dpBrushColor) setColor(tu.dpBrushColor);
            if (tu.dpBrushSize !== undefined) setSize(tu.dpBrushSize);
            if (tu.dpSmooth !== undefined) {
                dpState.smoothPct = Math.max(0, Math.min(85, Number(tu.dpSmooth)));
                dpState.smoothOn = dpState.smoothPct > 0;
                if (btnSmooth) {
                    btnSmooth.classList.toggle('active', dpState.smoothOn);
                    btnSmooth.textContent = dpState.smoothOn ? '〰️ Mượt' : '〰️ Thô';
                }
            }
            dpState.pressure = tu.dpPressure !== false;
            dpState.palmReject = tu.dpPalmReject !== false;
            dpState.autoPaste = Boolean(tu.dpAutoPaste);
            if (tu.dpWacomTrailMs !== undefined) {
                dpState.wacomTrailMs = Math.max(0, Math.min(5000, Number(tu.dpWacomTrailMs)));
            }
        };
        window.__applyDrawpadUiConfig((config && config.tabUiConfig) || {});

        // Phone Settings Modal quick controls for Drawpad tab
        const btnCfgDpVis = document.getElementById('btn-cfg-dp-visible');
        if (btnCfgDpVis) {
            btnCfgDpVis.addEventListener('click', () => {
                if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
                const curHidden = new Set(Array.isArray(config.tabUiConfig.hiddenTabs) ? config.tabUiConfig.hiddenTabs : []);
                if (curHidden.has('tab-drawpad')) curHidden.delete('tab-drawpad');
                else curHidden.add('tab-drawpad');
                config.tabUiConfig.hiddenTabs = Array.from(curHidden);
                applyTabUiConfig(false);
                saveSettings();
                haptic(10);
            });
        }
        const selCfgDpMode = document.getElementById('sel-cfg-dp-mode');
        if (selCfgDpMode) {
            selCfgDpMode.addEventListener('change', () => {
                if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
                config.tabUiConfig.dpMode = selCfgDpMode.value;
                applyTabUiConfig(false);
                saveSettings();
                haptic(8);
            });
        }
        const selCfgDpPaper = document.getElementById('sel-cfg-dp-paper');
        if (selCfgDpPaper) {
            selCfgDpPaper.addEventListener('change', () => {
                if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
                config.tabUiConfig.dpPaper = selCfgDpPaper.value;
                applyTabUiConfig(false);
                saveSettings();
                haptic(8);
            });
        }
        const rngCfgDpTrail = document.getElementById('rng-cfg-dp-trail');
        if (rngCfgDpTrail) {
            rngCfgDpTrail.addEventListener('input', () => {
                const v = Math.max(0, Math.min(5000, Number(rngCfgDpTrail.value || 0)));
                const valEl = document.getElementById('val-cfg-dp-trail');
                if (valEl) valEl.textContent = v <= 0 ? 'Tắt' : `${(v / 1000).toFixed(2)}s`;
                if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
                config.tabUiConfig.dpWacomTrailMs = v;
                dpState.wacomTrailMs = v;
            });
            rngCfgDpTrail.addEventListener('change', () => {
                applyTabUiConfig(false);
                saveSettings();
            });
        }

        // Resize canvas on tab switch & viewport resize
        if (typeof ResizeObserver !== 'undefined') {
            try { new ResizeObserver(() => resizeCanvas()).observe(dpStage); } catch (_) {}
        }
        if (typeof window.addEventListener === 'function') {
            window.addEventListener('resize', () => setTimeout(resizeCanvas, 60));
            window.addEventListener('blur', () => releasePcDrawIfDown());
        }
        document.querySelectorAll('nav.tab-bar .tab-btn').forEach((tb) => {
            tb.addEventListener('click', () => {
                if (tb.getAttribute('data-tab') === 'tab-drawpad') {
                    setTimeout(() => { resizeCanvas(); syncWacomAutoSnap(); }, 30);
                } else {
                    releasePcDrawIfDown();
                    syncWacomAutoSnap();
                }
            });
        });
        setTimeout(resizeCanvas, 120);

    };
    if (window.__MT_EXT_BRIDGE__) {
        window.__MT_INIT_DRAWPAD__(window.__MT_EXT_BRIDGE__);
    }
})();
