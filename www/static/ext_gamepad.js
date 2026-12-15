// Lazy-loaded Extension Module: Tab 5 Cyber Gamepad & Racing Pro
(function () {
    window.__MT_INIT_GAMEPAD__ = function (bridge) {
        if (window.__MT_GAMEPAD_INITED__ || !bridge) return;
        window.__MT_GAMEPAD_INITED__ = true;
        const {
            IS_STUDIO_PREVIEW,
            isIosDevice,
            sendJson,
            sendBinary,
            sendRacingBinaryFrame,
            haptic,
            saveSettings,
            applyTabUiConfig,
            showConnectionToast,
            mapClientPoint,
            mapLocalPointInRect,
            getEffectiveScreenAngle,
            computeGamepadGyroAim,
            computeGamepadSteeringAngleDeg,
            mapSteeringAngleToStick,
            getRacingWheelBrandSvg,
            resolveGpButtonSpec,
            resolveGpStickMap,
            resolveGpRaceKey,
            requestSensorPermission,
        } = bridge;
        const config = bridge.getConfig();
        const gpShell = document.getElementById('gp-shell');
        if (!gpShell) return;

        const PRESETS = {
            fps: {
                stick: { up: 'w', down: 's', left: 'a', right: 'd', tags: ['W', 'S', 'A', 'D'], hint: 'Cần di chuyển (WASD)' },
                lookHint: '👁️ Vuốt xoay góc nhìn (Chuột FPS)',
                btns: {
                    l2: { type: 'mouse', down: 'right_down', up: 'right_up', lbl: 'Ngắm' },
                    l1: { type: 'key', key: 'shift', lbl: 'Chạy' },
                    r1: { type: 'key', key: 'q', lbl: 'Đổi' },
                    r2: { type: 'mouse', down: 'left_down', up: 'left_up', lbl: 'Bắn' },
                    a: { type: 'key', key: 'space', lbl: 'Nhảy' },
                    b: { type: 'key', key: 'c', lbl: 'Ngồi' },
                    x: { type: 'key', key: 'r', lbl: 'Nạp' },
                    y: { type: 'key', key: 'e', lbl: 'Dùng' },
                    tab: { type: 'key', key: 'tab', lbl: 'TAB' },
                    esc: { type: 'key', key: 'esc', lbl: 'ESC' },
                },
            },
            racing: {
                stick: { up: 'w', down: 's', left: 'a', right: 'd', tags: ['W', 'S', 'A', 'D'], hint: 'Lái trái/phải (hoặc bật Gyro)' },
                lookHint: '🏎️ Nghiêng máy để lái khi bật Gyro',
                btns: {
                    l2: { type: 'key', key: 's', lbl: 'Phanh' },
                    l1: { type: 'key', key: 'q', lbl: 'Số-' },
                    r1: { type: 'key', key: 'e', lbl: 'Số+' },
                    r2: { type: 'key', key: 'w', lbl: 'Ga' },
                    a: { type: 'key', key: 'space', lbl: 'Ph.Tay' },
                    b: { type: 'key', key: 'c', lbl: 'Cam' },
                    x: { type: 'key', key: 'shift', lbl: 'Nitro' },
                    y: { type: 'key', key: 'r', lbl: 'Reset' },
                    tab: { type: 'key', key: 'tab', lbl: 'TAB' },
                    esc: { type: 'key', key: 'esc', lbl: 'ESC' },
                },
            },
            arcade: {
                stick: { up: 'up', down: 'down', left: 'left', right: 'right', tags: ['↑', '↓', '←', '→'], hint: 'Điều hướng 4 phím Mũi tên' },
                lookHint: '🕹️ Vuốt điều khiển chuột phụ',
                btns: {
                    l2: { type: 'key', key: 'ctrl', lbl: 'Ctrl' },
                    l1: { type: 'key', key: 'shift', lbl: 'Shift' },
                    r1: { type: 'key', key: 'enter', lbl: 'Enter' },
                    r2: { type: 'key', key: 'space', lbl: 'Space' },
                    a: { type: 'key', key: 'space', lbl: 'Space' },
                    b: { type: 'key', key: 'x', lbl: 'X' },
                    x: { type: 'key', key: 'z', lbl: 'Z' },
                    y: { type: 'key', key: 'c', lbl: 'C' },
                    tab: { type: 'key', key: 'tab', lbl: 'TAB' },
                    esc: { type: 'key', key: 'esc', lbl: 'ESC' },
                },
            },
        };

        let curPresetKey = 'fps';
        let gyroEnabled = false;
        let gyroRaf = 0;
        let gyroLastAt = 0;
        let gyroSteerKey = '';
        let manualWheelPtr = null;
        let manualSteerBtnDir = 0;
        let fusedSteerDeg = 0;
        let steerCenterDeg = 0;
        let steerFilterInit = false;
        let gpCfg = {
            outputMode: 'xbox',
            defaultPreset: 'fps',
            autoGyro: false,
            lookSensMult: 1.45,
            gyroAimSens: 16,
            steerDeadzone: 0.14,
            steerMaxAngle: 42,
            steerCurve: 1.45,
            steerInvert: false,
            layout: 'standard',
            btnScale: 100,
            btnFx: 'neon',
            accentColor: '#38bdf8',
            wheelBrand: 'gt',
            trigScale: 100,
            customLayout: null,
            soundFx: true,
            keyMap: {},
        };
        const heldKeys = new Set();
        const stickKeys = new Set();

        // Synthesized Web Audio API Sound Effects Engine (Engine Rev, Nitro Jet, Brake Screech & Mechanical Clicks)
        const gpSound = (() => {
            let actx = null;
            let noiseBuf = null;
            let engOsc1 = null, engOsc2 = null, engFilter = null, engGain = null;

            const ensureCtx = () => {
                if (actx) return actx;
                const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
                if (!AC) return null;
                try { actx = new AC(); } catch (_) { actx = null; }
                return actx;
            };
            const getNoise = (ctx) => {
                if (noiseBuf) return noiseBuf;
                const len = Math.floor(ctx.sampleRate * 0.5);
                const buf = ctx.createBuffer(1, len, ctx.sampleRate);
                const data = buf.getChannelData(0);
                for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
                noiseBuf = buf;
                return buf;
            };
            const unlock = () => {
                if (!gpCfg.soundFx) return;
                const ctx = ensureCtx();
                if (ctx && ctx.state === 'suspended') {
                    try { ctx.resume(); } catch (_) {}
                }
            };
            const ensureEngine = () => {
                const ctx = ensureCtx();
                if (!ctx || engGain) return ctx;
                engOsc1 = ctx.createOscillator();
                engOsc2 = ctx.createOscillator();
                engFilter = ctx.createBiquadFilter();
                engGain = ctx.createGain();
                engOsc1.type = 'sawtooth';
                engOsc2.type = 'triangle';
                engOsc1.frequency.value = 58;
                engOsc2.frequency.value = 116;
                engFilter.type = 'lowpass';
                engFilter.frequency.value = 220;
                engGain.gain.value = 0;
                engOsc1.connect(engFilter);
                engOsc2.connect(engFilter);
                engFilter.connect(engGain);
                engGain.connect(ctx.destination);
                engOsc1.start();
                engOsc2.start();
                return ctx;
            };
            const updateEngine = (speed, gas, nitro, brake, active) => {
                if (!actx || !engGain) {
                    if (!active || !gpCfg.soundFx || (!gas && !nitro)) return;
                    ensureEngine();
                }
                if (!actx || !engGain) return;
                const t = actx.currentTime;
                if (!active || !gpCfg.soundFx) {
                    engGain.gain.setTargetAtTime(0, t, 0.06);
                    return;
                }
                const normSpd = Math.max(0, Math.min(1, (speed - 0.1) / 3.1));
                const f1 = 56 + normSpd * 135 + (nitro ? 55 : 0) - (brake ? 14 : 0);
                const cutoff = 210 + normSpd * 900 + (nitro ? 420 : 0);
                const targetGain = nitro ? 0.14 : (gas ? 0.095 : (brake ? 0.018 : 0.022));
                engOsc1.frequency.setTargetAtTime(Math.max(40, f1), t, 0.06);
                engOsc2.frequency.setTargetAtTime(Math.max(80, f1 * 2.01), t, 0.06);
                engFilter.frequency.setTargetAtTime(cutoff, t, 0.07);
                engGain.gain.setTargetAtTime(targetGain, t, 0.07);
            };
            const playClick = (pitch = 640, dur = 0.032) => {
                if (!gpCfg.soundFx) return;
                const ctx = ensureCtx();
                if (!ctx) return;
                if (ctx.state === 'suspended') { try { ctx.resume(); } catch (_) {} }
                const t = ctx.currentTime;
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(pitch, t);
                osc.frequency.exponentialRampToValueAtTime(Math.max(90, pitch * 0.42), t + dur);
                g.gain.setValueAtTime(0.08, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + dur);
                osc.connect(g);
                g.connect(ctx.destination);
                osc.start(t);
                osc.stop(t + dur + 0.01);
            };
            const playNitroIgnition = () => {
                if (!gpCfg.soundFx) return;
                const ctx = ensureCtx();
                if (!ctx) return;
                if (ctx.state === 'suspended') { try { ctx.resume(); } catch (_) {} }
                const t = ctx.currentTime;
                const src = ctx.createBufferSource();
                src.buffer = getNoise(ctx);
                const bp = ctx.createBiquadFilter();
                bp.type = 'bandpass';
                bp.Q.value = 1.6;
                bp.frequency.setValueAtTime(280, t);
                bp.frequency.exponentialRampToValueAtTime(2400, t + 0.22);
                const ng = ctx.createGain();
                ng.gain.setValueAtTime(0.22, t);
                ng.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
                src.connect(bp);
                bp.connect(ng);
                ng.connect(ctx.destination);
                src.start(t);
                src.stop(t + 0.29);

                const osc = ctx.createOscillator();
                const og = ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(140, t);
                osc.frequency.exponentialRampToValueAtTime(520, t + 0.22);
                og.gain.setValueAtTime(0.11, t);
                og.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
                osc.connect(og);
                og.connect(ctx.destination);
                osc.start(t);
                osc.stop(t + 0.25);
            };
            const playNitroBlowOff = () => {
                if (!gpCfg.soundFx) return;
                const ctx = ensureCtx();
                if (!ctx) return;
                const t = ctx.currentTime;
                const src = ctx.createBufferSource();
                src.buffer = getNoise(ctx);
                const hp = ctx.createBiquadFilter();
                hp.type = 'highpass';
                hp.frequency.setValueAtTime(1800, t);
                const g = ctx.createGain();
                g.gain.setValueAtTime(0.14, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
                src.connect(hp);
                hp.connect(g);
                g.connect(ctx.destination);
                src.start(t);
                src.stop(t + 0.15);
            };
            const playBrakeScreech = (isDrift) => {
                if (!gpCfg.soundFx) return;
                const ctx = ensureCtx();
                if (!ctx) return;
                const t = ctx.currentTime;
                const src = ctx.createBufferSource();
                src.buffer = getNoise(ctx);
                const bp = ctx.createBiquadFilter();
                bp.type = 'bandpass';
                bp.Q.value = isDrift ? 8.5 : 6.0;
                bp.frequency.setValueAtTime(isDrift ? 2100 : 1650, t);
                bp.frequency.linearRampToValueAtTime(isDrift ? 1750 : 1280, t + 0.18);
                const g = ctx.createGain();
                g.gain.setValueAtTime(0.09, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
                src.connect(bp);
                bp.connect(g);
                g.connect(ctx.destination);
                src.start(t);
                src.stop(t + 0.2);
            };
            const muteAll = () => {
                if (actx && engGain) {
                    engGain.gain.setTargetAtTime(0, actx.currentTime, 0.04);
                }
            };
            return { unlock, updateEngine, playClick, playNitroIgnition, playNitroBlowOff, playBrakeScreech, muteAll };
        })();
        window.__gpSound = gpSound;
        gpShell.addEventListener('pointerdown', () => gpSound.unlock(), { passive: true });

        function pressGameKey(k) {
            if (!k || heldKeys.has(k)) return;
            heldKeys.add(k);
            sendJson({ type: 'key_down', value: k });
        }
        function releaseGameKey(k) {
            if (!k || !heldKeys.has(k)) return;
            heldKeys.delete(k);
            sendJson({ type: 'key_up', value: k });
        }
        const navCarMotion = { brake: false, gas: false, nitro: false };
        const wheelWrap = document.getElementById('gp-wheel-wrap');
        const wheelSvg = document.getElementById('gp-wheel-svg');
        const navCarStage = document.getElementById('gp-navcar-stage');
        const navCameraEl = document.getElementById('gp-nav-camera');
        const navRoadEl = document.getElementById('gp-nav-road');
        const navDashesEl = document.getElementById('gp-nav-dashes');
        const navSidebarsEl = document.getElementById('gp-nav-sidebars');
        const navCarRigEl = document.getElementById('gp-nav-car-rig');
        const steerFill = document.getElementById('gp-steer-fill');

        let navSteerTarget = 0, navSteerCur = 0, navSpeedCur = 0.55, navZoomCur = 1.0, navRoadOffset = 0;
        let navAnimRaf = 0, navAnimLastTs = 0;

        function applyNavCarFrame(nowMs) {
            if (navDashesEl) {
                navDashesEl.style.transform = `translate3d(0, ${navRoadOffset.toFixed(2)}px, 0)`;
            }
            if (navSidebarsEl) {
                navSidebarsEl.style.transform = `translate3d(0, ${navRoadOffset.toFixed(2)}px, 0)`;
            }
            if (navRoadEl) {
                navRoadEl.style.transform = `rotateX(56deg) translate3d(${(navSteerCur * -12).toFixed(2)}px, 0, 0) skewX(${(navSteerCur * -10).toFixed(2)}deg)`;
            }
            if (navCameraEl) {
                const camY = (1 - navZoomCur) * -18;
                navCameraEl.style.transform = `translate3d(0, ${camY.toFixed(2)}px, 0) scale(${navZoomCur.toFixed(4)})`;
            }
            if (navCarRigEl) {
                const vib = navCarMotion.nitro ? Math.sin(nowMs * 0.085) * 1.4 : (navCarMotion.gas ? Math.sin(nowMs * 0.045) * 0.55 : 0);
                navCarRigEl.style.transform = `translate3d(${(navSteerCur * 22).toFixed(2)}px, ${vib.toFixed(2)}px, 0) rotate(${(navSteerCur * 17).toFixed(2)}deg)`;
            }
        }

        function stepNavCarAnim(ts) {
            const gpPane = document.getElementById('tab-gamepad');
            if (!gpPane || !gpPane.classList.contains('active') || curPresetKey !== 'racing' || gpCfg.wheelBrand !== 'navcar') {
                navAnimRaf = 0;
                navAnimLastTs = 0;
                gpSound.muteAll();
                return;
            }
            const dt = navAnimLastTs ? Math.min(0.05, Math.max(0.004, (ts - navAnimLastTs) / 1000)) : 0.016;
            navAnimLastTs = ts;

            const aSteer = 1 - Math.exp(-dt / 0.06);
            navSteerCur += (navSteerTarget - navSteerCur) * aSteer;

            const tgtSpeed = navCarMotion.nitro ? 3.2 : (navCarMotion.gas ? 1.85 : (navCarMotion.brake ? 0.06 : 0.55));
            const aSpd = 1 - Math.exp(-dt / 0.16);
            navSpeedCur += (tgtSpeed - navSpeedCur) * aSpd;

            const tgtZoom = navCarMotion.nitro ? 1.24 : (navCarMotion.gas ? 1.15 : (navCarMotion.brake ? 0.94 : 1.0));
            const aZoom = 1 - Math.exp(-dt / 0.14);
            navZoomCur += (tgtZoom - navZoomCur) * aZoom;

            navRoadOffset = (navRoadOffset + navSpeedCur * dt * 210) % 48;
            applyNavCarFrame(ts);
            gpSound.updateEngine(navSpeedCur, navCarMotion.gas, navCarMotion.nitro, navCarMotion.brake, true);
            navAnimRaf = requestAnimationFrame(stepNavCarAnim);
        }

        function ensureNavCarLoop() {
            const gpPane = document.getElementById('tab-gamepad');
            const shouldRun = Boolean(gpPane && gpPane.classList.contains('active') && curPresetKey === 'racing' && gpCfg.wheelBrand === 'navcar');
            if (shouldRun && !navAnimRaf) {
                navAnimLastTs = 0;
                navAnimRaf = requestAnimationFrame(stepNavCarAnim);
            } else if (!shouldRun && navAnimRaf) {
                cancelAnimationFrame(navAnimRaf);
                navAnimRaf = 0;
                navAnimLastTs = 0;
                gpSound.muteAll();
            }
        }

        function setNavCarMotionState(patch) {
            const prev = Object.assign({}, navCarMotion);
            if (patch && typeof patch === 'object') {
                Object.assign(navCarMotion, patch);
            }
            if (navCarStage) {
                navCarStage.classList.toggle('is-braking', Boolean(navCarMotion.brake));
                navCarStage.classList.toggle('is-gassing', Boolean(navCarMotion.gas));
                navCarStage.classList.toggle('is-nitro', Boolean(navCarMotion.nitro));
            }
            gpShell.classList.toggle('gp-nitro-shake', Boolean(navCarMotion.nitro));
            if (navCarMotion.nitro && !prev.nitro) {
                gpSound.playNitroIgnition();
                haptic([18, 28, 22]);
            } else if (!navCarMotion.nitro && prev.nitro) {
                gpSound.playNitroBlowOff();
            }
            if (navCarMotion.brake && !prev.brake) {
                gpSound.playBrakeScreech(false);
            }
        }
        window.__setNavCarMotionState = setNavCarMotionState;

        const XBOX_RACE_MAP = {
            gas: { kind: 'trig', side: 'rt', tag: 'RT' },
            brake: { kind: 'trig', side: 'lt', tag: 'LT' },
            nitro: { kind: 'btn', btn: 'b', tag: 'B · NOS' },
            drift: { kind: 'btn', btn: 'a', tag: 'A' },
            cam: { kind: 'btn', btn: 'y', tag: 'Y' },
            reset: { kind: 'btn', btn: 'x', tag: 'X' },
            left: { kind: 'steer', val: -1.0, tag: 'LS ←' },
            right: { kind: 'steer', val: 1.0, tag: 'LS →' },
        };
        const XBOX_BTN_TAGS = {
            l2: 'LT', l1: 'LB', r1: 'RB', r2: 'RT',
            a: 'A', b: 'B', x: 'X', y: 'Y', tab: 'BACK', esc: 'START',
        };
        const isXboxMode = () => gpCfg.outputMode === 'xbox';
        const lastXboxAxis = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } };
        const RACE_BTN_BITS = {
            drift: 1 << 0, a: 1 << 0,
            nitro: 1 << 1, b: 1 << 1,
            reset: 1 << 2, x: 1 << 2,
            cam: 1 << 3, y: 1 << 3,
            l1: 1 << 4, r1: 1 << 5, tab: 1 << 6, esc: 1 << 7,
        };
        const raceState = { steer: 0, gas: 0, brake: 0, btnMask: 0, analogPedal: false };
        let lastSentRace = { steer: 0, gas: 0, brake: 0, btnMask: 0 };
        function setRacingPedalVisual(btnEl, val, showPct) {
            if (!btnEl) return;
            const v = Math.max(0, Math.min(1, Number(val) || 0));
            const fillEl = btnEl.querySelector('.gp-pedal-fill');
            if (fillEl) fillEl.style.height = `${Math.round(v * 100)}%`;
            const pctEl = btnEl.querySelector('.gp-pedal-pct');
            if (pctEl) pctEl.textContent = showPct && v > 0 ? `${Math.round(v * 100)}%` : '';
        }
        function dispatchRacingFrame(force) {
            if (!isXboxMode() || curPresetKey !== 'racing' || IS_STUDIO_PREVIEW) return false;
            const changedBtn = raceState.btnMask !== lastSentRace.btnMask;
            const changedGas = Math.abs(raceState.gas - lastSentRace.gas) >= 0.015 || (raceState.gas === 0 && lastSentRace.gas !== 0);
            const changedBrake = Math.abs(raceState.brake - lastSentRace.brake) >= 0.015 || (raceState.brake === 0 && lastSentRace.brake !== 0);
            const changedSteer = Math.abs(raceState.steer - lastSentRace.steer) >= 0.004 || (raceState.steer === 0 && lastSentRace.steer !== 0);
            if (!force && !changedBtn && !changedGas && !changedBrake && !changedSteer) return false;
            if (sendRacingBinaryFrame(raceState.steer, raceState.gas, raceState.brake, raceState.btnMask, raceState.analogPedal)) {
                lastSentRace = { steer: raceState.steer, gas: raceState.gas, brake: raceState.brake, btnMask: raceState.btnMask };
                return true;
            }
            return false;
        }
        function sendXboxAxis(stick, x, y) {
            const cx = Math.max(-1, Math.min(1, Number(x) || 0));
            const cy = Math.max(-1, Math.min(1, Number(y) || 0));
            const prev = lastXboxAxis[stick] || { x: 0, y: 0 };
            const isZero = cx === 0 && cy === 0;
            if (isZero && prev.x === 0 && prev.y === 0) return;
            if (!isZero && Math.abs(cx - prev.x) < 0.005 && Math.abs(cy - prev.y) < 0.005) return;
            lastXboxAxis[stick] = { x: cx, y: cy };
            sendJson({ type: 'xpad_axis', stick, x: Number(cx.toFixed(3)), y: Number(cy.toFixed(3)) });
        }

        function releaseAllGameInputs() {
            heldKeys.clear();
            stickKeys.clear();
            gyroSteerKey = '';
            manualWheelPtr = null;
            manualSteerBtnDir = 0;
            raceState.steer = 0;
            raceState.gas = 0;
            raceState.brake = 0;
            raceState.btnMask = 0;
            raceState.analogPedal = false;
            lastSentRace = { steer: 0, gas: 0, brake: 0, btnMask: 0 };
            lastXboxAxis.left = { x: 0, y: 0 };
            lastXboxAxis.right = { x: 0, y: 0 };
            sendJson({ type: 'game_release_all' });
            gpShell.querySelectorAll('.pressed').forEach((el) => el.classList.remove('pressed'));
            setRacingPedalVisual(document.getElementById('gp-box-gas'), 0, false);
            setRacingPedalVisual(document.getElementById('gp-box-brake'), 0, false);
            setNavCarMotionState({ brake: false, gas: false, nitro: false });
            setRacingWheelVisual(0);
            gpSound.muteAll();
        }

        function renderRacingWheelBrand(brand) {
            const b = String(brand || 'gt');
            if (wheelWrap) {
                wheelWrap.setAttribute('data-wheel-mode', b === 'navcar' ? 'navcar' : 'wheel');
            }
            if (wheelSvg && b !== 'navcar') {
                wheelSvg.setAttribute('data-wheel-brand', b);
                wheelSvg.innerHTML = getRacingWheelBrandSvg(b);
            }
            ensureNavCarLoop();
        }

        const DEFAULT_RACE_LABELS = {
            left: 'TRÁI', right: 'PHẢI', brake: 'PHANH / LÙI',
            cam: 'Cam', reset: 'Reset', drift: 'Drift', nitro: '⚡ NITRO', gas: 'GA TĂNG TỐC',
        };
        const presetIconBtns = Array.from(document.querySelectorAll('#gp-preset-icons .gp-preset-icon-btn'));
        function applyPresetUI(key) {
            releaseAllGameInputs();
            curPresetKey = PRESETS[key] ? key : 'fps';
            gpShell.setAttribute('data-gp-mode', curPresetKey);
            presetIconBtns.forEach((b) => {
                const isAct = b.getAttribute('data-gp-preset') === curPresetKey;
                b.classList.toggle('active', isAct);
                b.setAttribute('aria-pressed', isAct ? 'true' : 'false');
            });
            const p = PRESETS[curPresetKey];
            const st = resolveGpStickMap(p.stick, gpCfg.keyMap);
            const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
            const xMode = isXboxMode();
            setTxt('gp-dir-n', xMode ? 'LS ↑' : st.tags[0]);
            setTxt('gp-dir-s', xMode ? 'LS ↓' : st.tags[1]);
            setTxt('gp-dir-w', xMode ? 'LS ←' : st.tags[2]);
            setTxt('gp-dir-e', xMode ? 'LS →' : st.tags[3]);
            setTxt('gp-stick-hint', xMode ? 'Analog Trái Xbox (360°)' : p.stick.hint);
            setTxt('gp-look-hint', xMode ? '👁️ Analog Phải Xbox (Camera)' : p.lookHint);
            Object.keys(p.btns).forEach((bk) => {
                const spec = resolveGpButtonSpec(p.btns, bk, gpCfg.keyMap);
                setTxt(`gp-lbl-${bk}`, xMode ? (XBOX_BTN_TAGS[bk] || spec.lbl) : spec.lbl);
                if (bk === 'tab' || bk === 'esc') {
                    const bEl = document.getElementById(`gp-btn-${bk}`);
                    if (bEl) bEl.textContent = xMode ? (XBOX_BTN_TAGS[bk] || spec.lbl) : spec.lbl;
                }
            });
            gpShell.querySelectorAll('[data-gp-race]').forEach((el) => {
                const slot = el.getAttribute('data-gp-race');
                const defKey = el.getAttribute('data-gp-key') || '';
                const effKey = resolveGpRaceKey(slot, defKey, gpCfg.keyMap);
                const ov = (gpCfg.keyMap && gpCfg.keyMap[`race_${slot}`]) || null;
                const tagEl = el.querySelector('.gp-race-key-tag');
                const xbSpec = XBOX_RACE_MAP[slot];
                if (tagEl) tagEl.textContent = (xMode && xbSpec) ? xbSpec.tag : effKey.toUpperCase();
                const lblEl = el.querySelector('.gp-race-lbl');
                if (lblEl) {
                    lblEl.textContent = (ov && ov.lbl && ov.lbl.trim()) ? ov.lbl.trim() : (DEFAULT_RACE_LABELS[slot] || lblEl.textContent);
                }
            });
            ensureNavCarLoop();
        }

        const selPreset = document.getElementById('gp-preset-sel');
        if (selPreset) {
            selPreset.addEventListener('change', () => applyPresetUI(selPreset.value));
        }
        presetIconBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                const nextKey = btn.getAttribute('data-gp-preset');
                if (!nextKey || !PRESETS[nextKey]) return;
                if (selPreset) selPreset.value = nextKey;
                applyPresetUI(nextKey);
                haptic(10);
            });
        });
        const initTu = (config && config.tabUiConfig) || {};
        if (initTu.gpDefaultPreset && PRESETS[initTu.gpDefaultPreset]) {
            curPresetKey = initTu.gpDefaultPreset;
            if (selPreset) selPreset.value = curPresetKey;
        }
        applyPresetUI(curPresetKey);

        // Multi-touch buttons (Triggers + ABXY + TAB/ESC)
        gpShell.querySelectorAll('[data-gp]').forEach((btn) => {
            const bid = btn.getAttribute('data-gp');
            let activePtr = null;
            let activeSpec = null;
            const onDown = (e) => {
                e.preventDefault();
                if (activePtr !== null) return;
                activePtr = e.pointerId;
                try { btn.setPointerCapture(e.pointerId); } catch (_) {}
                btn.classList.add('pressed');
                if (isXboxMode()) {
                    const bit = RACE_BTN_BITS[bid] || 0;
                    if (curPresetKey === 'racing' && bit) {
                        raceState.btnMask |= bit;
                        if (!dispatchRacingFrame(true)) sendJson({ type: 'xpad_btn', btn: bid, down: true });
                    } else if (bid === 'l2') {
                        sendJson({ type: 'xpad_trigger', side: 'lt', val: 1.0 });
                    } else if (bid === 'r2') {
                        sendJson({ type: 'xpad_trigger', side: 'rt', val: 1.0 });
                    } else {
                        sendJson({ type: 'xpad_btn', btn: bid, down: true });
                    }
                    activeSpec = { type: 'xbox', bid };
                } else {
                    activeSpec = resolveGpButtonSpec(PRESETS[curPresetKey].btns, bid, gpCfg.keyMap);
                    if (!activeSpec) return;
                    if (activeSpec.type === 'mouse') sendJson({ type: activeSpec.down });
                    else pressGameKey(activeSpec.key);
                }
                gpSound.playClick(bid === 'l1' || bid === 'r1' ? 320 : (bid === 'r2' || bid === 'l2' ? 460 : 680), 0.035);
                haptic(10);
            };
            const onUp = (e) => {
                if (activePtr === null || (e && e.pointerId !== activePtr)) return;
                activePtr = null;
                btn.classList.remove('pressed');
                const spec = activeSpec || resolveGpButtonSpec(PRESETS[curPresetKey].btns, bid, gpCfg.keyMap);
                activeSpec = null;
                if (!spec) return;
                if (spec.type === 'xbox') {
                    const bit = RACE_BTN_BITS[spec.bid] || 0;
                    if (curPresetKey === 'racing' && bit) {
                        raceState.btnMask &= ~bit;
                        if (!dispatchRacingFrame(true)) sendJson({ type: 'xpad_btn', btn: spec.bid, down: false });
                    } else if (spec.bid === 'l2') {
                        sendJson({ type: 'xpad_trigger', side: 'lt', val: 0.0 });
                    } else if (spec.bid === 'r2') {
                        sendJson({ type: 'xpad_trigger', side: 'rt', val: 0.0 });
                    } else {
                        sendJson({ type: 'xpad_btn', btn: spec.bid, down: false });
                    }
                } else if (spec.type === 'mouse') sendJson({ type: spec.up });
                else releaseGameKey(spec.key);
            };
            btn.addEventListener('pointerdown', onDown);
            btn.addEventListener('pointerup', onUp);
            btn.addEventListener('pointercancel', onUp);
        });

        // Dedicated Racing Cockpit direct-key buttons (Pedals, Steer, Drift, Nitro, Cam, Reset)
        function setRacingWheelVisual(norm) {
            const clamped = Math.max(-1, Math.min(1, Number(norm || 0)));
            navSteerTarget = clamped;
            if (wheelSvg) wheelSvg.style.transform = `rotate(${(clamped * 88).toFixed(1)}deg)`;
            if (steerFill) {
                const pct = Math.abs(clamped) * 50;
                steerFill.style.width = `${pct.toFixed(1)}%`;
                steerFill.style.left = clamped >= 0 ? '50%' : `${(50 - pct).toFixed(1)}%`;
            }
        }
        gpShell.querySelectorAll('[data-gp-key]').forEach((btn) => {
            const defKeyName = btn.getAttribute('data-gp-key');
            const raceSlot = btn.getAttribute('data-gp-race') || '';
            const isPedal = raceSlot === 'gas' || raceSlot === 'brake';
            let activePtr = null;
            let activeRaceKey = '';
            let pedalStartY = 0;
            let pedalSlid = false;
            const onDown = (e) => {
                e.preventDefault();
                if (activePtr !== null) return;
                activePtr = e.pointerId;
                pedalSlid = false;
                pedalStartY = mapClientPoint(e.clientX, e.clientY).y;
                try { btn.setPointerCapture(e.pointerId); } catch (_) {}
                btn.classList.add('pressed');
                if (raceSlot === 'left' || defKeyName === 'a') manualSteerBtnDir = -1;
                else if (raceSlot === 'right' || defKeyName === 'd') manualSteerBtnDir = 1;
                const xbRace = isXboxMode() ? XBOX_RACE_MAP[raceSlot] : null;
                if (xbRace) {
                    activeRaceKey = `__xbox__:${raceSlot}`;
                    if (isPedal) {
                        raceState[raceSlot] = 1.0;
                        raceState.analogPedal = false;
                        setRacingPedalVisual(btn, 1.0, false);
                        if (!dispatchRacingFrame(true)) sendJson({ type: 'xpad_trigger', side: xbRace.side, val: 1.0 });
                    } else if (xbRace.kind === 'btn') {
                        const bit = RACE_BTN_BITS[raceSlot] || 0;
                        if (bit) raceState.btnMask |= bit;
                        if (!dispatchRacingFrame(true)) sendJson({ type: 'xpad_btn', btn: xbRace.btn, down: true });
                    } else if (xbRace.kind === 'steer') {
                        raceState.steer = xbRace.val;
                        if (!dispatchRacingFrame(true)) sendXboxAxis('left', xbRace.val, 0);
                    }
                } else {
                    activeRaceKey = raceSlot ? resolveGpRaceKey(raceSlot, defKeyName, gpCfg.keyMap) : defKeyName;
                    pressGameKey(activeRaceKey);
                    if (isPedal) setRacingPedalVisual(btn, 1.0, false);
                }
                if (raceSlot === 'left' || defKeyName === 'a') setRacingWheelVisual(-0.85);
                else if (raceSlot === 'right' || defKeyName === 'd') setRacingWheelVisual(0.85);
                if (raceSlot === 'brake') setNavCarMotionState({ brake: true });
                else if (raceSlot === 'gas') setNavCarMotionState({ gas: true });
                else if (raceSlot === 'nitro') setNavCarMotionState({ nitro: true });
                else if (raceSlot === 'drift') gpSound.playBrakeScreech(true);
                else gpSound.playClick(540, 0.03);
                haptic(10);
            };
            const onMove = (e) => {
                if (!isPedal || activePtr !== e.pointerId || !isXboxMode()) return;
                const py = mapClientPoint(e.clientX, e.clientY).y;
                if (!pedalSlid && Math.abs(py - pedalStartY) < 10) return;
                pedalSlid = true;
                const rect = btn.getBoundingClientRect();
                const lp = mapLocalPointInRect(e.clientX, e.clientY, rect);
                const frac = Math.max(0.15, Math.min(1.0, 1.0 - (lp.y / Math.max(24, lp.h))));
                raceState[raceSlot] = frac;
                raceState.analogPedal = true;
                setRacingPedalVisual(btn, frac, true);
                dispatchRacingFrame(false);
            };
            const onUp = (e) => {
                if (activePtr === null || (e && e.pointerId !== activePtr)) return;
                activePtr = null;
                pedalSlid = false;
                btn.classList.remove('pressed');
                if (isPedal) setRacingPedalVisual(btn, 0, false);
                if (raceSlot === 'left' || raceSlot === 'right' || defKeyName === 'a' || defKeyName === 'd') manualSteerBtnDir = 0;
                if (String(activeRaceKey || '').startsWith('__xbox__:')) {
                    const xbRace = XBOX_RACE_MAP[raceSlot];
                    if (xbRace) {
                        if (isPedal) {
                            raceState[raceSlot] = 0.0;
                            raceState.analogPedal = false;
                            if (!dispatchRacingFrame(true)) sendJson({ type: 'xpad_trigger', side: xbRace.side, val: 0.0 });
                        } else if (xbRace.kind === 'btn') {
                            const bit = RACE_BTN_BITS[raceSlot] || 0;
                            if (bit) raceState.btnMask &= ~bit;
                            if (!dispatchRacingFrame(true)) sendJson({ type: 'xpad_btn', btn: xbRace.btn, down: false });
                        } else if (xbRace.kind === 'steer') {
                            raceState.steer = 0.0;
                            if (!dispatchRacingFrame(true)) sendXboxAxis('left', 0, 0);
                        }
                    }
                } else {
                    releaseGameKey(activeRaceKey || defKeyName);
                }
                activeRaceKey = '';
                if (raceSlot === 'left' || raceSlot === 'right' || defKeyName === 'a' || defKeyName === 'd') setRacingWheelVisual(0);
                if (raceSlot === 'brake') setNavCarMotionState({ brake: false });
                else if (raceSlot === 'gas') setNavCarMotionState({ gas: false });
                else if (raceSlot === 'nitro') setNavCarMotionState({ nitro: false });
            };
            btn.addEventListener('pointerdown', onDown);
            if (isPedal) btn.addEventListener('pointermove', onMove);
            btn.addEventListener('pointerup', onUp);
            btn.addEventListener('pointercancel', onUp);
        });

        // Interactive Touch-Drag Steering Wheel (drag left/right directly on the GT wheel)
        if (wheelWrap) {
            let wPtr = null, wStartX = 0, wKey = '', wDragged = false;
            const setWheelKey = (next) => {
                if (next === wKey) return;
                if (wKey) releaseGameKey(wKey);
                wKey = next;
                if (wKey) pressGameKey(wKey);
            };
            wheelWrap.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                if (wPtr !== null) return;
                wPtr = e.pointerId;
                manualWheelPtr = e.pointerId;
                wDragged = false;
                wStartX = mapClientPoint(e.clientX, e.clientY).x;
                try { wheelWrap.setPointerCapture(e.pointerId); } catch (_) {}
            });
            wheelWrap.addEventListener('pointermove', (e) => {
                if (wPtr !== e.pointerId) return;
                e.preventDefault();
                const wx = mapClientPoint(e.clientX, e.clientY).x;
                if (Math.abs(wx - wStartX) >= 8) wDragged = true;
                if (!wDragged && gyroEnabled) return;
                const norm = Math.max(-1, Math.min(1, (wx - wStartX) / 55));
                setRacingWheelVisual(norm);
                if (isXboxMode()) {
                    setWheelKey('');
                    raceState.steer = norm;
                    if (!dispatchRacingFrame(false)) sendXboxAxis('left', norm, 0);
                } else {
                    const leftK = resolveGpRaceKey('left', 'a', gpCfg.keyMap);
                    const rightK = resolveGpRaceKey('right', 'd', gpCfg.keyMap);
                    setWheelKey(norm < -0.24 ? leftK : (norm > 0.24 ? rightK : ''));
                }
            });
            const endWheel = (e) => {
                if (wPtr !== e.pointerId) return;
                wPtr = null;
                manualWheelPtr = null;
                setWheelKey('');
                if (!wDragged && gyroEnabled && curPresetKey === 'racing') {
                    calibrateRacingSteerCenter(true);
                    return;
                }
                if (isXboxMode()) {
                    raceState.steer = 0;
                    if (!dispatchRacingFrame(true)) sendXboxAxis('left', 0, 0);
                }
                setRacingWheelVisual(0);
            };
            wheelWrap.addEventListener('pointerup', endWheel);
            wheelWrap.addEventListener('pointercancel', endWheel);
        }

        // Left Virtual Analog Stick (8-way WASD / Arrows)
        const stickBase = document.getElementById('gp-stick-base');
        const stickKnob = document.getElementById('gp-stick-knob');
        if (stickBase && stickKnob) {
            let stickPtr = null;
            const updateStick = (cx, cy) => {
                const r = stickBase.getBoundingClientRect();
                const lp = mapLocalPointInRect(cx, cy, r);
                const maxR = Math.max(24, lp.w * 0.34);
                const dx = lp.x - lp.w / 2;
                const dy = lp.y - lp.h / 2;
                const dist = Math.hypot(dx, dy);
                const clamped = Math.min(maxR, dist);
                const nx = dist > 1 ? (dx / dist) * (clamped / maxR) : 0;
                const ny = dist > 1 ? (dy / dist) * (clamped / maxR) : 0;
                stickKnob.style.transform = `translate3d(${(nx * maxR).toFixed(1)}px, ${(ny * maxR).toFixed(1)}px, 0)`;

                const st = resolveGpStickMap(PRESETS[curPresetKey].stick, gpCfg.keyMap);
                const next = new Set();
                if (ny < -0.32) next.add(st.up);
                if (ny > 0.32) next.add(st.down);
                if (nx < -0.32) next.add(st.left);
                if (nx > 0.32) next.add(st.right);

                const dirMap = [['gp-dir-n', st.up], ['gp-dir-s', st.down], ['gp-dir-w', st.left], ['gp-dir-e', st.right]];
                if (isXboxMode()) {
                    const tagsByAxis = [
                        ['gp-dir-n', ny < -0.25], ['gp-dir-s', ny > 0.25],
                        ['gp-dir-w', nx < -0.25], ['gp-dir-e', nx > 0.25],
                    ];
                    tagsByAxis.forEach(([id, lit]) => {
                        const el = document.getElementById(id);
                        if (el) el.classList.toggle('lit', lit);
                    });
                    sendXboxAxis('left', nx, -ny);
                } else {
                    dirMap.forEach(([id, k]) => {
                        const el = document.getElementById(id);
                        if (el) el.classList.toggle('lit', next.has(k));
                    });

                    stickKeys.forEach((k) => { if (!next.has(k)) { stickKeys.delete(k); releaseGameKey(k); } });
                    next.forEach((k) => { if (!stickKeys.has(k)) { stickKeys.add(k); pressGameKey(k); haptic(6); } });
                }
            };
            const resetStick = () => {
                stickPtr = null;
                stickKnob.style.transform = 'translate3d(0, 0, 0)';
                ['gp-dir-n', 'gp-dir-s', 'gp-dir-w', 'gp-dir-e'].forEach((id) => {
                    const el = document.getElementById(id);
                    if (el) el.classList.remove('lit');
                });
                stickKeys.forEach((k) => releaseGameKey(k));
                stickKeys.clear();
                if (isXboxMode()) sendXboxAxis('left', 0, 0);
            };
            stickBase.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                if (stickPtr !== null) return;
                stickPtr = e.pointerId;
                try { stickBase.setPointerCapture(e.pointerId); } catch (_) {}
                updateStick(e.clientX, e.clientY);
            });
            stickBase.addEventListener('pointermove', (e) => {
                if (stickPtr !== e.pointerId) return;
                e.preventDefault();
                updateStick(e.clientX, e.clientY);
            });
            stickBase.addEventListener('pointerup', (e) => { if (stickPtr === e.pointerId) resetStick(); });
            stickBase.addEventListener('pointercancel', (e) => { if (stickPtr === e.pointerId) resetStick(); });
        }

        // Center Touch Look Pad (Xbox Right Stick / FPS Mouse Camera)
        const lookPad = document.getElementById('gp-look-pad');
        if (lookPad) {
            let lookPtr = null, lx = 0, ly = 0, lx0 = 0, ly0 = 0;
            lookPad.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                if (lookPtr !== null) return;
                lookPtr = e.pointerId;
                const lp = mapClientPoint(e.clientX, e.clientY);
                lx = lp.x; ly = lp.y;
                lx0 = lp.x; ly0 = lp.y;
                try { lookPad.setPointerCapture(e.pointerId); } catch (_) {}
            });
            lookPad.addEventListener('pointermove', (e) => {
                if (lookPtr !== e.pointerId) return;
                e.preventDefault();
                const lp = mapClientPoint(e.clientX, e.clientY);
                if (isXboxMode()) {
                    const gain = (gpCfg.lookSensMult || 1.45) / 1.45;
                    const rx = Math.max(-1, Math.min(1, ((lp.x - lx0) / 70) * gain));
                    const ry = Math.max(-1, Math.min(1, (-(lp.y - ly0) / 70) * gain));
                    sendXboxAxis('right', rx, ry);
                } else {
                    const sens = (Number(config.tpSens) || 1.8) * (gpCfg.lookSensMult || 1.45);
                    const dx = Math.round((lp.x - lx) * sens);
                    const dy = Math.round((lp.y - ly) * sens);
                    if (dx !== 0 || dy !== 0) sendBinary(1, dx, dy);
                }
                lx = lp.x; ly = lp.y;
            });
            const endLook = (e) => {
                if (lookPtr === e.pointerId) {
                    lookPtr = null;
                    if (isXboxMode()) sendXboxAxis('right', 0, 0);
                }
            };
            lookPad.addEventListener('pointerup', endLook);
            lookPad.addEventListener('pointercancel', endLook);
        }

        const btnSteerCenter = document.getElementById('gp-btn-steer-center');
        function readRawRacingAngleDeg() {
            const { gravVec, previousOrientation } = bridge.getSensorState();
            const effA = getEffectiveScreenAngle();
            if (gravVec) {
                return computeGamepadSteeringAngleDeg(gravVec, effA, isIosDevice);
            }
            if (previousOrientation && Array.isArray(previousOrientation.values)) {
                const beta = Number(previousOrientation.values[1]) || 0;
                const gamma = Number(previousOrientation.values[2]) || 0;
                if (effA === 90) return Math.max(-90, Math.min(90, -beta));
                if (effA === 270) return Math.max(-90, Math.min(90, beta));
                return Math.max(-90, Math.min(90, gamma));
            }
            return 0;
        }
        function calibrateRacingSteerCenter(showFeedback) {
            const raw = readRawRacingAngleDeg();
            steerCenterDeg = Math.abs(raw) <= 22 ? raw : 0;
            fusedSteerDeg = steerCenterDeg;
            steerFilterInit = true;
            if (showFeedback) {
                gpSound.playClick(860, 0.04);
                haptic(14);
                if (btnSteerCenter) {
                    btnSteerCenter.classList.add('cal-flash');
                    setTimeout(() => btnSteerCenter.classList.remove('cal-flash'), 420);
                }
            }
        }
        if (btnSteerCenter) {
            btnSteerCenter.addEventListener('click', () => {
                calibrateRacingSteerCenter(true);
            });
        }

        // Optional Gyro Steering (Racing) / Gyro Aim (FPS)
        function stepGamepadGyro(ts) {
            if (!gyroEnabled) { gyroRaf = 0; steerFilterInit = false; return; }
            const gpPane = document.getElementById('tab-gamepad');
            if (!gpPane || !gpPane.classList.contains('active')) {
                gyroRaf = 0;
                steerFilterInit = false;
                if (gyroSteerKey) { releaseGameKey(gyroSteerKey); gyroSteerKey = ''; }
                if (isXboxMode()) { sendXboxAxis('left', 0, 0); sendXboxAxis('right', 0, 0); }
                return;
            }
            const { gravVec, sensorRates, lastSensorAt, latestNativeRollZ, lastNativeRollZAt, nativeGyroEverNonZero, previousOrientation } = bridge.getSensorState();
            const dt = gyroLastAt ? Math.min(0.04, Math.max(0.005, (ts - gyroLastAt) / 1000)) : 0.016;
            gyroLastAt = ts;

            if (curPresetKey === 'racing') {
                if (manualWheelPtr !== null || manualSteerBtnDir !== 0) {
                    steerFilterInit = false;
                } else if (gravVec || (previousOrientation && Array.isArray(previousOrientation.values))) {
                    const rawAngleDeg = readRawRacingAngleDeg();
                    if (!steerFilterInit) {
                        fusedSteerDeg = rawAngleDeg;
                        steerFilterInit = true;
                    } else if (nativeGyroEverNonZero && (ts - lastNativeRollZAt) < 180) {
                        const gyroPred = fusedSteerDeg + latestNativeRollZ * dt;
                        const alphaAcc = 1 - Math.exp(-dt / 0.12);
                        fusedSteerDeg = gyroPred + alphaAcc * (rawAngleDeg - gyroPred);
                    } else {
                        const alphaFast = 1 - Math.exp(-dt / 0.035);
                        fusedSteerDeg = fusedSteerDeg + alphaFast * (rawAngleDeg - fusedSteerDeg);
                    }
                    fusedSteerDeg = Math.max(-90, Math.min(90, fusedSteerDeg));

                    const dzDeg = Math.max(1.5, Math.min(12, (gpCfg.steerDeadzone || 0.14) * 22));
                    const analogSteer = mapSteeringAngleToStick(fusedSteerDeg, {
                        centerDeg: steerCenterDeg,
                        deadzoneDeg: dzDeg,
                        maxAngleDeg: gpCfg.steerMaxAngle || 42,
                        curve: gpCfg.steerCurve || 1.45,
                        invert: Boolean(gpCfg.steerInvert),
                    });

                    if (isXboxMode()) {
                        if (gyroSteerKey) { releaseGameKey(gyroSteerKey); gyroSteerKey = ''; }
                        setRacingWheelVisual(analogSteer);
                        raceState.steer = analogSteer;
                        if (!dispatchRacingFrame(false)) sendXboxAxis('left', analogSteer, 0);
                    } else {
                        setRacingWheelVisual(analogSteer);
                        const leftK = resolveGpRaceKey('left', PRESETS.racing.stick.left, gpCfg.keyMap);
                        const rightK = resolveGpRaceKey('right', PRESETS.racing.stick.right, gpCfg.keyMap);
                        let relDeg = fusedSteerDeg - steerCenterDeg;
                        if (gpCfg.steerInvert) relDeg = -relDeg;
                        const keyDzDeg = Math.max(4, Math.min(25, (gpCfg.steerDeadzone || 0.14) * 60));
                        const want = relDeg < -keyDzDeg ? leftK : (relDeg > keyDzDeg ? rightK : '');
                        if (want !== gyroSteerKey) {
                            if (gyroSteerKey) releaseGameKey(gyroSteerKey);
                            gyroSteerKey = want;
                            if (gyroSteerKey) pressGameKey(gyroSteerKey);
                        }
                    }
                }
            } else if (lastSensorAt > 0) {
                const ageMs = Math.max(0, ts - lastSensorAt);
                if (ageMs < 180) {
                    const mapped = computeGamepadGyroAim(sensorRates, config, isIosDevice, !!gravVec);
                    const dz = 2.0;
                    const gx = Math.abs(mapped.rawX) > dz ? (mapped.rawX - Math.sign(mapped.rawX) * dz) : 0;
                    const gy = Math.abs(mapped.rawY) > dz ? (mapped.rawY - Math.sign(mapped.rawY) * dz) : 0;
                    const aimGain = gpCfg.gyroAimSens || 16;
                    if (isXboxMode()) {
                        const rx = Math.max(-1, Math.min(1, (gx * aimGain) / 360));
                        const ry = Math.max(-1, Math.min(1, (-gy * aimGain) / 360));
                        sendXboxAxis('right', rx, ry);
                    } else {
                        const ix = Math.round(gx * dt * aimGain);
                        const iy = Math.round(gy * dt * aimGain);
                        if (ix !== 0 || iy !== 0) sendBinary(1, ix, iy);
                    }
                }
            }
            gyroRaf = requestAnimationFrame(stepGamepadGyro);
        }

        const btnGyro = document.getElementById('gp-btn-gyro');
        const renderGyroBtnLabel = (isOn) => {
            if (!btnGyro) return;
            btnGyro.classList.toggle('active', Boolean(isOn));
            btnGyro.innerHTML = isOn ? '🎯 <span class="gp-gyro-word">Gyro: </span>BẬT' : '🎯 <span class="gp-gyro-word">Gyro: </span>TẮT';
        };
        const setGamepadGyro = (on) => {
            gyroEnabled = Boolean(on);
            renderGyroBtnLabel(gyroEnabled);
            if (gyroEnabled) {
                if (typeof requestSensorPermission === 'function') requestSensorPermission('quiet');
                calibrateRacingSteerCenter(false);
                gyroLastAt = performance.now();
                if (!gyroRaf) gyroRaf = requestAnimationFrame(stepGamepadGyro);
            } else {
                steerFilterInit = false;
                if (gyroSteerKey) { releaseGameKey(gyroSteerKey); gyroSteerKey = ''; }
                if (isXboxMode()) { sendXboxAxis('left', 0, 0); sendXboxAxis('right', 0, 0); }
                if (curPresetKey === 'racing') setRacingWheelVisual(0);
            }
        };

        const btnGpXbox = document.getElementById('gp-btn-xbox');
        const renderXboxBtnLabel = (isXbox) => {
            if (!btnGpXbox) return;
            const on = Boolean(isXbox);
            btnGpXbox.classList.toggle('active', on);
            btnGpXbox.setAttribute('aria-pressed', on ? 'true' : 'false');
            btnGpXbox.textContent = on ? '🎮 XBOX' : '⌨️ KEY';
        };
        if (btnGpXbox) {
            btnGpXbox.addEventListener('click', () => {
                releaseAllGameInputs();
                gpCfg.outputMode = isXboxMode() ? 'keyboard' : 'xbox';
                renderXboxBtnLabel(isXboxMode());
                if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
                config.tabUiConfig.gpOutputMode = gpCfg.outputMode;
                saveSettings();
                if (isXboxMode()) {
                    sendJson({ type: 'xpad_connect', enabled: true });
                } else {
                    sendJson({ type: 'xpad_reset' });
                }
                applyPresetUI(curPresetKey);
                gpSound.playClick(isXboxMode() ? 780 : 520, 0.04);
                haptic(12);
            });
        }
        window.__onGamepadTabChanged = (active) => {
            if (active && isXboxMode() && !IS_STUDIO_PREVIEW) {
                sendJson({ type: 'xpad_connect', enabled: true });
            } else if (!active) {
                releaseAllGameInputs();
            }
        };

        if (btnGyro) {
            btnGyro.addEventListener('click', () => {
                setGamepadGyro(!gyroEnabled);
                gpSound.playClick(760, 0.028);
                haptic(12);
            });
        }

        const btnGpSound = document.getElementById('gp-btn-sound');
        const renderSoundBtnLabel = (isOn) => {
            if (!btnGpSound) return;
            const on = Boolean(isOn);
            btnGpSound.classList.toggle('active', on);
            btnGpSound.setAttribute('aria-pressed', on ? 'true' : 'false');
            btnGpSound.textContent = on ? '🔊' : '🔇';
        };
        if (btnGpSound) {
            btnGpSound.addEventListener('click', () => {
                gpCfg.soundFx = !gpCfg.soundFx;
                renderSoundBtnLabel(gpCfg.soundFx);
                if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
                config.tabUiConfig.gpSoundFx = gpCfg.soundFx;
                saveSettings();
                if (gpCfg.soundFx) {
                    gpSound.unlock();
                    gpSound.playClick(720, 0.04);
                } else {
                    gpSound.muteAll();
                }
                haptic(10);
            });
        }

        const GP_BOX_DOM_IDS = {
            fps: {
                stick: 'gp-box-stick',
                look: 'gp-look-pad',
                abxy: 'gp-box-abxy',
            },
            racing: {
                steer: 'gp-box-steer',
                brake: 'gp-box-brake',
                wheel: 'gp-wheel-wrap',
                meter: 'gp-box-meter',
                mid: 'gp-box-mid',
                nitro: 'gp-box-nitro',
                gas: 'gp-box-gas',
            },
        };

        function applyGamepadCustomBoxes(customLayout) {
            const active = Boolean(customLayout && typeof customLayout === 'object' && customLayout.enabled);
            gpShell.classList.toggle('gp-custom-pos', active);
            for (const grp of ['fps', 'racing']) {
                const idMap = GP_BOX_DOM_IDS[grp];
                const srcGrp = active && customLayout[grp] && typeof customLayout[grp] === 'object' ? customLayout[grp] : null;
                for (const [key, domId] of Object.entries(idMap)) {
                    const el = document.getElementById(domId);
                    if (!el || !el.style) continue;
                    const box = srcGrp && srcGrp[key];
                    if (active && box && typeof box === 'object'
                        && Number.isFinite(Number(box.x)) && Number.isFinite(Number(box.y))
                        && Number.isFinite(Number(box.w)) && Number.isFinite(Number(box.h))) {
                        const x = Math.max(0, Math.min(0.95, Number(box.x)));
                        const y = Math.max(0, Math.min(0.95, Number(box.y)));
                        const w = Math.max(0.05, Math.min(1 - x, Number(box.w)));
                        const h = Math.max(0.04, Math.min(1 - y, Number(box.h)));
                        el.style.left = `${(x * 100).toFixed(2)}%`;
                        el.style.top = `${(y * 100).toFixed(2)}%`;
                        el.style.width = `${(w * 100).toFixed(2)}%`;
                        el.style.height = `${(h * 100).toFixed(2)}%`;
                    } else {
                        el.style.left = '';
                        el.style.top = '';
                        el.style.width = '';
                        el.style.height = '';
                    }
                }
            }
        }

        // Sync Gamepad config from Web Studio / Phone Settings
        window.__applyGamepadUiConfig = (tu) => {
            if (!tu || typeof tu !== 'object') return;
            const prevDefault = gpCfg.defaultPreset;
            gpCfg.outputMode = tu.gpOutputMode === 'keyboard' ? 'keyboard' : 'xbox';
            gpCfg.defaultPreset = PRESETS[tu.gpDefaultPreset] ? tu.gpDefaultPreset : 'fps';
            renderXboxBtnLabel(isXboxMode());
            if (isXboxMode() && !IS_STUDIO_PREVIEW && bridge.isConnected()) {
                sendJson({ type: 'xpad_connect', enabled: true });
            }
            gpCfg.autoGyro = Boolean(tu.gpAutoGyro);
            gpCfg.lookSensMult = Math.max(0.6, Math.min(2.5, Number(tu.gpLookSens ?? 145) / 100));
            gpCfg.gyroAimSens = Math.max(6, Math.min(32, Number(tu.gpGyroAimSens ?? 16)));
            gpCfg.steerDeadzone = Math.max(0.04, Math.min(0.35, Number(tu.gpGyroSteerDeadzone ?? 14) / 100));
            gpCfg.steerMaxAngle = Math.max(20, Math.min(70, Number(tu.gpSteerMaxAngle ?? 42)));
            gpCfg.steerCurve = Math.max(1.0, Math.min(2.2, Number(tu.gpSteerCurve ?? 145) / 100));
            gpCfg.steerInvert = Boolean(tu.gpSteerInvert);
            const allowedLayouts = ['standard', 'wide', 'compact', 'swap'];
            gpCfg.layout = allowedLayouts.includes(tu.gpLayout) ? tu.gpLayout : 'standard';
            const allowedFx = ['neon', 'pulse', 'carbon', 'glass', 'minimal'];
            gpCfg.btnFx = allowedFx.includes(tu.gpBtnFx) ? tu.gpBtnFx : 'neon';
            gpCfg.btnScale = Math.max(75, Math.min(130, Number(tu.gpBtnScale ?? 100)));
            gpCfg.trigScale = Math.max(75, Math.min(140, Number(tu.gpTrigScale ?? 100)));
            gpCfg.accentColor = /^#[0-9a-f]{3,8}$/i.test(String(tu.gpAccentColor || '')) ? String(tu.gpAccentColor) : '#38bdf8';
            const allowedBrands = ['gt', 'ferrari', 'porsche', 'lamborghini', 'mercedes', 'bmw', 'navcar'];
            gpCfg.wheelBrand = allowedBrands.includes(tu.gpWheelBrand) ? tu.gpWheelBrand : 'gt';
            gpCfg.soundFx = tu.gpSoundFx !== false;
            renderSoundBtnLabel(gpCfg.soundFx);
            if (!gpCfg.soundFx) gpSound.muteAll();
            gpCfg.keyMap = (tu.gpKeyMap && typeof tu.gpKeyMap === 'object') ? tu.gpKeyMap : {};
            gpCfg.customLayout = (tu.gpCustomLayout && typeof tu.gpCustomLayout === 'object') ? tu.gpCustomLayout : null;

            gpShell.setAttribute('data-gp-layout', gpCfg.layout);
            gpShell.setAttribute('data-gp-fx', gpCfg.btnFx);
            gpShell.style.setProperty('--gp-accent', gpCfg.accentColor);
            gpShell.style.setProperty('--gp-btn-scale', (gpCfg.btnScale / 100).toFixed(2));
            gpShell.style.setProperty('--gp-trig-scale', (gpCfg.trigScale / 100).toFixed(2));
            renderRacingWheelBrand(gpCfg.wheelBrand);
            applyGamepadCustomBoxes(gpCfg.customLayout);

            if (gpCfg.defaultPreset !== prevDefault || IS_STUDIO_PREVIEW) {
                if (selPreset) selPreset.value = gpCfg.defaultPreset;
                if (curPresetKey !== gpCfg.defaultPreset) applyPresetUI(gpCfg.defaultPreset);
                else applyPresetUI(curPresetKey);
            } else {
                applyPresetUI(curPresetKey);
            }
            if (IS_STUDIO_PREVIEW && btnGyro) {
                renderGyroBtnLabel(gpCfg.autoGyro);
            }
        };
        window.__applyRacingExtProfile = (rx) => {
            if (!rx || typeof rx !== 'object') return;
            if (Number.isFinite(Number(rx.steerMaxAngle))) {
                gpCfg.steerMaxAngle = Math.max(20, Math.min(70, Number(rx.steerMaxAngle)));
            }
            if (Number.isFinite(Number(rx.steerCurve))) {
                gpCfg.steerCurve = Math.max(1.0, Math.min(2.2, Number(rx.steerCurve)));
            }
            if (Number.isFinite(Number(rx.deadzoneDeg))) {
                gpCfg.steerDeadzone = Math.max(0.04, Math.min(0.35, Number(rx.deadzoneDeg) / 22));
            }
            if (!IS_STUDIO_PREVIEW && rx.profileName && curPresetKey === 'racing') {
                showConnectionToast(`🏎️ Profile: ${rx.profileName} (Khóa ${gpCfg.steerMaxAngle}°)`);
            }
        };
        window.__applyGamepadUiConfig(initTu);

        // Phone Settings Modal quick controls for Gamepad tab visibility & default preset
        const btnCfgGpVis = document.getElementById('btn-cfg-gp-visible');
        if (btnCfgGpVis) {
            btnCfgGpVis.addEventListener('click', () => {
                if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
                const curHidden = new Set(Array.isArray(config.tabUiConfig.hiddenTabs) ? config.tabUiConfig.hiddenTabs : []);
                if (curHidden.has('tab-gamepad')) curHidden.delete('tab-gamepad');
                else curHidden.add('tab-gamepad');
                config.tabUiConfig.hiddenTabs = Array.from(curHidden);
                applyTabUiConfig(false);
                saveSettings();
                haptic(10);
            });
        }
        const selCfgGpPre = document.getElementById('sel-cfg-gp-preset');
        if (selCfgGpPre) {
            selCfgGpPre.addEventListener('change', () => {
                if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
                config.tabUiConfig.gpDefaultPreset = selCfgGpPre.value;
                applyTabUiConfig(false);
                saveSettings();
                haptic(8);
            });
        }

        // Release all game keys safely on tab leave / blur; auto-enable Gyro on tab enter if configured
        document.querySelectorAll('nav.tab-bar .tab-btn').forEach((tb) => {
            tb.addEventListener('click', () => {
                const targetTab = tb.getAttribute('data-tab');
                if (targetTab !== 'tab-gamepad') {
                    if (heldKeys.size > 0 || navCarMotion.nitro || navCarMotion.gas || navCarMotion.brake) {
                        releaseAllGameInputs();
                    } else {
                        gpSound.muteAll();
                    }
                } else if (gpCfg.autoGyro && !gyroEnabled) {
                    setGamepadGyro(true);
                }
                ensureNavCarLoop();
            });
        });
        window.addEventListener('blur', () => {
            if (heldKeys.size > 0 || navCarMotion.nitro || navCarMotion.gas || navCarMotion.brake) releaseAllGameInputs();
            else gpSound.muteAll();
        });

    };
    if (window.__MT_EXT_BRIDGE__) {
        window.__MT_INIT_GAMEPAD__(window.__MT_EXT_BRIDGE__);
    }
})();
