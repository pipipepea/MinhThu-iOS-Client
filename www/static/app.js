(function () {
    'use strict';
    // Guard: Redirect non-localhost desktop MacBook Safari away from remote control to Apple LAN Chat
    try {
        const _h = String(location.hostname || '');
        const _isLocal = _h === '127.0.0.1' || _h === 'localhost' || _h === '::1' || _h === '[::1]';
        const _ua = String(navigator.userAgent || '');
        const _tp = Number(navigator.maxTouchPoints || 0);
        if (!_isLocal && /Macintosh/i.test(_ua) && _tp <= 1 && location.pathname !== '/lan-chat') {
            window.location.replace('/lan-chat');
            return;
        }
    } catch (_) {}
    // Lightweight GPU/RAM protection for older iOS (iPhone 6s/7/8 on iOS <= 15) to prevent Safari Jetsam reloads
    try {
        const _iosMatch = (navigator.userAgent || '').match(/OS (\d+)_/i);
        if (_iosMatch && parseInt(_iosMatch[1], 10) <= 15) {
            document.documentElement.classList.add('ios-lite');
        }
    } catch (_) {}

    // 1. Chặn cử chỉ phóng to đa chạm của iOS Safari
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((eventName) => {
        document.addEventListener(eventName, (event) => event.preventDefault(), { passive: false });
    });

    // 2. Triệt tiêu Double-Tap Zoom nhưng KHÔNG chặn cuộn hay chọn trong danh sách dài
    let lastTouchEndTime = 0;
    let touchStartPos = null;
    let touchMoved = false;
    document.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
            touchStartPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            touchMoved = false;
        }
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
        if (!touchStartPos || e.touches.length !== 1) return;
        if (Math.hypot(e.touches[0].clientX - touchStartPos.x, e.touches[0].clientY - touchStartPos.y) > 10) {
            touchMoved = true;
        }
    }, { passive: true });
    document.addEventListener('touchend', (event) => {
        if (touchMoved) { touchStartPos = null; return; }
        const now = performance.now();
        const target = event.target;
        const tag = (target && target.tagName ? target.tagName : '').toLowerCase();
        if (now - lastTouchEndTime <= 320 && !['input', 'textarea', 'select', 'option'].includes(tag)) {
            event.preventDefault();
            if (target && typeof target.click === 'function') {
                target.click();
            }
        }
        lastTouchEndTime = now;
    }, { passive: false });

    // 3. Chặn sự kiện dblclick mặc định của trình duyệt
    document.addEventListener('dblclick', (event) => {
        event.preventDefault();
    }, { passive: false });

    // 4. Chặn pinch zoom trên toàn bộ trang (ngoại trừ vùng trackpad 2 ngón và thanh CAD)
    document.addEventListener('touchstart', (event) => {
        if (event.touches.length > 1) {
            const allowMulti = Array.from(event.touches).some(
                (t) => t.target && t.target.closest && t.target.closest('#tp-surface, #tp-cad-bar, #tp-mouse-bar')
            );
            if (!allowMulti) {
                event.preventDefault();
            }
        }
    }, { passive: false });

    // ----------------------------------------------------
    // CAD PROFILE DEFINITIONS
    // ----------------------------------------------------
    const PROFILES = {
        auto: {
            id: 'auto',
            name: 'Tự động nhận diện',
            sub: 'Đổi phím theo cửa sổ PC',
            theme: 'theme-inventor'
        },
        inventor: {
            id: 'inventor',
            name: 'Autodesk Inventor',
            sub: 'Shift+MMB, F3 Zoom, F6 Fit',
            theme: 'theme-inventor',
            orbitAction: 'orbit',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'f6',
            macros: [
                { label: 'Sketch [S]', key: 's', command: 'PartSketch2DCmd' },
                { label: 'Extrude [E]', key: 'e', command: 'PartExtrudeCmd' },
                { label: 'Fillet [F]', key: 'f', command: 'PartFilletCmd' },
                { label: 'Measure [M]', key: 'm', command: 'AppMeasureDistanceCmd' },
                { label: 'Undo', key: 'ctrl+z', command: 'key:ctrl+z' },
                { label: 'Redo', key: 'ctrl+y', command: 'key:ctrl+y' }
            ]
        },
        solidworks: {
            id: 'solidworks',
            name: 'SolidWorks',
            sub: 'MMB Orbit, Ctrl+MMB Pan, F Fit',
            theme: 'theme-solidworks',
            orbitAction: 'orbit',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'f',
            macros: [
                { label: 'Sketch', key: 's' },
                { label: 'Normal To', key: 'ctrl+8' },
                { label: 'Isometric', key: 'ctrl+7' },
                { label: 'Extrude', key: 'ctrl+e' },
                { label: 'Undo', key: 'ctrl+z' }
            ]
        },
        autocad: {
            id: 'autocad',
            name: 'AutoCAD',
            sub: 'Shift+MMB Orbit · Tự bấm Space cuối lệnh',
            theme: 'theme-autocad',
            orbitAction: 'orbit',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'z',
            fitMacro: ['z', 'space', 'e', 'space'],
            macros: [
                { label: 'Line [L]', command: 'cad:l', kind: 'cad' },
                { label: 'Polyline [PL]', command: 'cad:pl', kind: 'cad' },
                { label: 'Trim [TR]', command: 'cad:tr', kind: 'cad' },
                { label: 'Offset [O]', command: 'cad:o', kind: 'cad' },
                { label: 'Dim [DLI]', command: 'cad:dli', kind: 'cad' },
                { label: 'Undo', key: 'ctrl+z', command: 'key:ctrl+z' },
                { label: 'ESC', key: 'esc', command: 'key:esc' }
            ]
        },
        blender: {
            id: 'blender',
            name: 'Blender 3D',
            sub: 'MMB Orbit, Shift+MMB Pan, . Focus',
            theme: 'theme-blender',
            orbitAction: 'orbit',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'numpad_decimal',
            macros: [
                { label: 'Front [1]', key: 'numpad_1' },
                { label: 'Top [7]', key: 'numpad_7' },
                { label: 'Right [3]', key: 'numpad_3' },
                { label: 'Camera [0]', key: 'numpad_0' },
                { label: 'Undo', key: 'ctrl+z' }
            ]
        },
        fusion360: {
            id: 'fusion360',
            name: 'Fusion 360',
            sub: 'Shift+MMB Orbit, MMB Pan, F6',
            theme: 'theme-fusion360',
            orbitAction: 'orbit',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'f6',
            macros: [
                { label: 'Sketch', key: 'c' },
                { label: 'Extrude [E]', key: 'e' },
                { label: 'Fillet [F]', key: 'f' },
                { label: 'Measure [I]', key: 'i' },
                { label: 'Undo', key: 'ctrl+z' }
            ]
        },
        revit: {
            id: 'revit',
            name: 'Autodesk Revit',
            sub: 'Shift+MMB Orbit, MMB Pan, ZE Fit',
            theme: 'theme-inventor',
            orbitAction: 'orbit',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'f6',
            macros: [
                { label: 'Wall [WA]', command: 'seq:wa', kind: 'seq' },
                { label: 'Door [DR]', command: 'seq:dr', kind: 'seq' },
                { label: 'Measure', key: 'm' },
                { label: 'Trim [TR]', command: 'seq:tr', kind: 'seq' },
                { label: 'Undo', key: 'ctrl+z' }
            ]
        },
        nx: {
            id: 'nx',
            name: 'Siemens NX',
            sub: 'MMB Orbit, Shift+MMB Pan, Ctrl+F Fit',
            theme: 'theme-solidworks',
            orbitAction: 'orbit',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'ctrl+f',
            macros: [
                { label: 'Sketch', key: 's' },
                { label: 'Extrude', key: 'x' },
                { label: 'Edge Blend', key: 'f' },
                { label: 'Fit [Ctrl+F]', key: 'ctrl+f' },
                { label: 'Undo', key: 'ctrl+z' }
            ]
        },
        rhino: {
            id: 'rhino',
            name: 'Rhino 3D',
            sub: 'RMB Orbit, Shift+RMB Pan, Ctrl+RMB Zoom',
            theme: 'theme-blender',
            orbitAction: 'orbit',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'z',
            macros: [
                { label: 'Polyline', key: 'p' },
                { label: 'Trim [TR]', key: 't' },
                { label: 'Move [M]', key: 'm' },
                { label: 'ESC', key: 'esc' },
                { label: 'Undo', key: 'ctrl+z' }
            ]
        },
        sketchup: {
            id: 'sketchup',
            name: 'Trimble SketchUp',
            sub: 'MMB Orbit, Shift+MMB Pan, Shift+Z Fit',
            theme: 'theme-autocad',
            orbitAction: 'orbit',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'shift+z',
            macros: [
                { label: 'Line [L]', key: 'l' },
                { label: 'Push/Pull [P]', key: 'p' },
                { label: 'Move [M]', key: 'm' },
                { label: 'Select [Space]', key: 'space' },
                { label: 'Undo', key: 'ctrl+z' }
            ]
        },
        creo: {
            id: 'creo',
            name: 'PTC Creo',
            sub: 'MMB Orbit, Shift+MMB Pan, Ctrl+D Refit',
            theme: 'theme-solidworks',
            orbitAction: 'orbit',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'ctrl+d',
            macros: [
                { label: 'Refit [Ctrl+D]', key: 'ctrl+d' },
                { label: 'Sketch', key: 's' },
                { label: 'Extrude', key: 'e' },
                { label: 'ESC', key: 'esc' },
                { label: 'Undo', key: 'ctrl+z' }
            ]
        },
        '3dsmax': {
            id: '3dsmax',
            name: 'Autodesk 3ds Max',
            sub: 'Orbit, Pan, Z Zoom Extents',
            theme: 'theme-blender',
            orbitAction: 'orbit',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'z',
            macros: [
                { label: 'Select [Q]', key: 'q' },
                { label: 'Move [W]', key: 'w' },
                { label: 'Rotate [E]', key: 'e' },
                { label: 'Scale [R]', key: 'r' },
                { label: 'Undo', key: 'ctrl+z' }
            ]
        },
        catia: {
            id: 'catia',
            name: 'Dassault CATIA',
            sub: 'Orbit, Pan, Fit View',
            theme: 'theme-solidworks',
            orbitAction: 'orbit',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'f6',
            macros: [
                { label: 'Sketch', key: 's' },
                { label: 'Pad', key: 'e' },
                { label: 'Fillet', key: 'f' },
                { label: 'ESC', key: 'esc' },
                { label: 'Undo', key: 'ctrl+z' }
            ]
        },
        photoshop: {
            id: 'photoshop',
            name: 'Adobe Photoshop',
            sub: 'Brush, Move, Zoom, Undo',
            theme: 'theme-autocad',
            orbitAction: 'pan',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'ctrl+0',
            macros: [
                { label: 'Brush [B]', key: 'b' },
                { label: 'Move [V]', key: 'v' },
                { label: 'Eraser [E]', key: 'e' },
                { label: 'Fit [Ctrl+0]', key: 'ctrl+0' },
                { label: 'Undo', key: 'ctrl+z' }
            ]
        },
        browser: {
            id: 'browser',
            name: 'Trình duyệt Web',
            sub: 'Tab, Làm mới, Tìm kiếm, Zoom',
            theme: 'theme-general',
            orbitAction: 'pan',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'ctrl+0',
            macros: [
                { label: 'Tab mới', key: 'ctrl+t' },
                { label: 'Đóng Tab', key: 'ctrl+w' },
                { label: 'Tải lại [F5]', key: 'f5' },
                { label: 'Quay lại', key: 'alt+left' },
                { label: 'Tìm [Ctrl+F]', key: 'ctrl+f' },
                { label: 'Mở lại Tab', key: 'ctrl+shift+t' }
            ]
        },
        explorer: {
            id: 'explorer',
            name: 'File Explorer',
            sub: 'Quản lý tệp, Thư mục, Đổi tên',
            theme: 'theme-general',
            orbitAction: 'pan',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'f5',
            macros: [
                { label: 'Thư mục mới', key: 'ctrl+shift+n' },
                { label: 'Đổi tên [F2]', key: 'f2' },
                { label: 'Sao chép', key: 'ctrl+c' },
                { label: 'Dán [Ctrl+V]', key: 'ctrl+v' },
                { label: 'Lên 1 cấp', key: 'alt+up' },
                { label: 'Thuộc tính', key: 'alt+enter' }
            ]
        },
        office: {
            id: 'office',
            name: 'Văn phòng · Office/PDF',
            sub: 'Word, Excel, PowerPoint, PDF',
            theme: 'theme-general',
            orbitAction: 'pan',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'ctrl+0',
            macros: [
                { label: 'Lưu [Ctrl+S]', key: 'ctrl+s' },
                { label: 'In đậm [B]', key: 'ctrl+b' },
                { label: 'Tìm [Ctrl+F]', key: 'ctrl+f' },
                { label: 'Thay thế [H]', key: 'ctrl+h' },
                { label: 'Hoàn tác', key: 'ctrl+z' },
                { label: 'In [Ctrl+P]', key: 'ctrl+p' }
            ]
        },
        vscode: {
            id: 'vscode',
            name: 'Lập trình · Code',
            sub: 'VS Code, Terminal, Notepad++',
            theme: 'theme-blender',
            orbitAction: 'pan',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'ctrl+0',
            macros: [
                { label: 'Tìm File [P]', key: 'ctrl+p' },
                { label: 'Lệnh [Shift+P]', key: 'ctrl+shift+p' },
                { label: 'Tìm kiếm [F]', key: 'ctrl+f' },
                { label: 'Format Code', key: 'shift+alt+f' },
                { label: 'Lưu [Ctrl+S]', key: 'ctrl+s' },
                { label: 'Hoàn tác', key: 'ctrl+z' }
            ]
        },
        general: {
            id: 'general',
            name: 'Windows / Chung',
            sub: 'Điều khiển chuột & phím tắt',
            theme: 'theme-general',
            orbitAction: 'orbit',
            panAction: 'pan',
            zoomAction: 'smooth_zoom',
            fitKey: 'f6',
            macros: [
                { label: 'Alt+Tab', key: 'alt+tab' },
                { label: 'Desktop', key: 'win+d' },
                { label: 'Copy', key: 'ctrl+c' },
                { label: 'Paste', key: 'ctrl+v' },
                { label: 'Undo', key: 'ctrl+z' }
            ]
        }
    };

    // Current state
    let currentProfileMode = 'auto'; // 'auto' or explicit profile ID
    let detectedAppId = 'general';
    let lastDetectedExe = '';
    let activeProfile = PROFILES.inventor;

    // Settings
    const ENABLE_PRO3D_6DOF = false;
    const isAppleDevice = /iPad|iPhone|iPod/.test(navigator.userAgent)
        || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
        || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
        || (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function');
    const config = {
        sens: 0.08,
        smooth: 0.12,
        deadzone: 1.2,
        swapXY: false, // Hệ quy chiếu màn hình tự căn theo trọng lực cho cả iOS/iPad/Android
        rotMode: 'auto',
        zoomSens: 0.22,
        zoomSmooth: 0.08,
        deadzoneZoom: 4.0,
        zoomTouchSens: 3.0,
        tpSens: 1.6,
        scrollSens: 1.2,
        invX: false,
        invY: false,
        invZoom: false,
        panInvX: false,
        panInvY: false,
        six_tx: false,
        six_ty: false,
        six_tz: false,
        six_rx: false,
        six_ry: false,
        six_rz: false,
        orientMode: 'auto',
        haptic: true,
        gyroLock: false,
        layoutJson: '', macroLayoutJson: '', macroHeight: 64, proSensitivity: 2, proSmooth: 0.18, proDeadzone: 1.2, orbitMacroSource: 'custom', orbitCustomMacros: {}, quickpadOverrides: {}, tpGestures: { tap2: 'right_click', pinch2: 'ctrl_wheel', tap3: 'middle_click', drag3Mode: 'swipe', swipe3Up: 'win_tab', swipe3Down: 'win_d', swipe3Left: 'alt_shift_tab', swipe3Right: 'alt_tab', tap4: 'win_s', swipe4H: 'virtual_desktop' }, uiEffects: { surfaceStyle: 'cyber', themePreset: 'auto', accentColor: '#00e5ff', glowIntensity: 65, glassBlur: 12, uiRadius: 15, logoSheen: true, tilePulse: true, rippleFx: true, touchTrailFx: 'neon', animSpeed: 'smooth', badgeLabel: '' }, tabUiConfig: { navOrder: ['tab-trackpad', 'tab-orbit', 'tab-quickpad', 'tab-mirror', 'tab-gamepad', 'tab-drawpad'], hiddenTabs: [], defaultTab: 'tab-trackpad', navPosition: 'top', navCompact: false, headerMode: 'full', uiFontScale: 100, iosOledTheme: 'auto', navStyle: 'pill', statusPillWidth: 64, headerIconSize: 36, voiceBtnPos: 'both', autoClipboardSync: true, tpWheelPos: 'right', tpWheelWidth: 52, tpMouseHeight: 74, tpMouseHand: 'right', tpShowMiddleBtn: true, tpShowCadBar: false, tpCadBarPos: 'left', tpShowAdaptDeck: false, tpAdaptAutoNum: true, tpShowHint: true, tpShowCadFab: true, tpFabCorner: 'top-right', tpFabSize: 56, tpFabOpacity: 95, tpFabTapAction: 'input', tpFabSwapDirs: false, tpInputPos: 'top', tpInputWidth: 100, tpInputRows: 3, tpInputFontSize: 16, tpInputToolbarPos: 'bottom', tpInputToolbarStyle: 'full', tpInputShowHint: true, tpVoiceDuckPc: true, tpNumpadPos: 'right', tpNumpadWidth: 94, tpNumpadHeightPct: 100, tpNumpadScreenPos: 'top', tpNumpadPreset: 'pc', tpNumpadGap: 7, tpNumpadRadius: 13, tpNumpadFontScale: 100, tpNumpadDefaultMode: 'calc', tpNumpadKeyHeight: 58, tpSmoothMode: 'balanced', tpSmoothStrength: 38, tpAccelProfile: 'mac', tpInertiaScroll: true, tpBlurFx: true, tpInputKeys: null, tpInputGridCols: 12, tpInputGridRows: 8, tpNumpadKeys: null, tpNumpadGridCols: 8, tpNumpadGridRows: 16, orbitShowSubBar: true, orbitSubBarCompact: false, orbitShowWatermark: true, orbitMacroCols: 0, qpCols: 3, qpGap: 9, qpShowIcons: true, qpShowSubTag: true, qpShowTopbar: true, qpShowFooterHint: true, qpAiBarPos: 'top', mirrorBarPos: 'bottom', mirrorShowTopbar: true, mirrorBtnHeight: 36, mirrorImgFit: 'contain' }, aboutInfo: { appName: 'MinhThu 3D Mouse Studio', versionText: 'v2.8 · CAD Touchpad & 3D Controller', authorName: 'MinhThu', authorRole: 'Tác giả & Phát triển', contactInfo: 'MinhThu CAD Engineering Studio', extraInfoTitle: 'Thông tin phần mềm', extraInfoBody: 'Bộ điều khiển CAD 3D & Touchpad đa năng · Hỗ trợ kết nối nhiều phần mềm CAD, lệnh gõ kèm Space tự động, Macro có kiểm tra chạy thật và báo cáo biểu đồ thói quen.' }, autoClipboardSync: true, aiQuickSuggest: true, studioPushVersion: 0, settingsVersion: 15
    };
    let lastDetectedTitle = '';

    // Applied from orbit_layout_applied.json, exported by the user's demo.
    const APPLIED_ORBIT_LAYOUT = {
        macros: { x: 0.014567901234567901, y: 0.026274197221589624, w: 0.3496296296296296, h: 0.9574903211113641 },
        pan: { x: 0.36968449931412894, y: 0.007529036665907528, w: 0.44995198902606315, h: 0.4792757913914825 },
        orbit: { x: 0.3727709190672154, y: 0.49448872694147117, w: 0.4494375857338821, h: 0.4982236392621271 },
        zoom: { x: 0.8334019204389574, y: 0.029150535185606924, w: 0.15975308641975308, h: 0.94 },
        fit: { x: 0.3699931412894375, y: 0.4360236848098383, w: 0.450960219478738, h: 0.12 }
    };

    const DEFAULT_TP_INPUT_KEYS = {
        inp_box:   { x: 0.0000, y: 0.00, w: 1.0000, h: 0.50, vis: true },
        inp_send:  { x: 0.0000, y: 0.50, w: 0.2500, h: 0.25, vis: true },
        inp_voice: { x: 0.2500, y: 0.50, w: 0.1667, h: 0.25, vis: true },
        inp_back:  { x: 0.4167, y: 0.50, w: 0.2500, h: 0.25, vis: true },
        inp_tab:   { x: 0.6667, y: 0.50, w: 0.1667, h: 0.25, vis: true },
        inp_esc:   { x: 0.8333, y: 0.50, w: 0.1667, h: 0.25, vis: true },
        inp_clear: { x: 0.0000, y: 0.75, w: 0.3333, h: 0.25, vis: true },
        inp_ai:    { x: 0.3333, y: 0.75, w: 0.6667, h: 0.25, vis: true }
    };
    const DEFAULT_TP_NUMPAD_KEYS = {
        np_screen: { x: 0.00, y: 0.000, w: 1.00, h: 0.250, vis: true },
        np_esc:    { x: 0.00, y: 0.250, w: 0.25, h: 0.125, vis: true },
        np_tab:    { x: 0.25, y: 0.250, w: 0.25, h: 0.125, vis: true },
        np_back:   { x: 0.50, y: 0.250, w: 0.50, h: 0.125, vis: true },
        np_send:   { x: 0.75, y: 0.250, w: 0.25, h: 0.125, vis: false },
        np_clear:  { x: 0.00, y: 0.375, w: 0.25, h: 0.125, vis: true },
        np_div:    { x: 0.25, y: 0.375, w: 0.25, h: 0.125, vis: true },
        np_mul:    { x: 0.50, y: 0.375, w: 0.25, h: 0.125, vis: true },
        np_sub:    { x: 0.75, y: 0.375, w: 0.25, h: 0.125, vis: true },
        np_7:      { x: 0.00, y: 0.500, w: 0.25, h: 0.125, vis: true },
        np_8:      { x: 0.25, y: 0.500, w: 0.25, h: 0.125, vis: true },
        np_9:      { x: 0.50, y: 0.500, w: 0.25, h: 0.125, vis: true },
        np_add:    { x: 0.75, y: 0.500, w: 0.25, h: 0.250, vis: true },
        np_4:      { x: 0.00, y: 0.625, w: 0.25, h: 0.125, vis: true },
        np_5:      { x: 0.25, y: 0.625, w: 0.25, h: 0.125, vis: true },
        np_6:      { x: 0.50, y: 0.625, w: 0.25, h: 0.125, vis: true },
        np_1:      { x: 0.00, y: 0.750, w: 0.25, h: 0.125, vis: true },
        np_2:      { x: 0.25, y: 0.750, w: 0.25, h: 0.125, vis: true },
        np_3:      { x: 0.50, y: 0.750, w: 0.25, h: 0.125, vis: true },
        np_enter:  { x: 0.75, y: 0.750, w: 0.25, h: 0.250, vis: true },
        np_0:      { x: 0.00, y: 0.875, w: 0.50, h: 0.125, vis: true },
        np_dot:    { x: 0.50, y: 0.875, w: 0.25, h: 0.125, vis: true }
    };

    function readLayout(value) {
        try { const result = JSON.parse(value || '{}'); return result && typeof result === 'object' ? result : {}; } catch (_) { return {}; }
    }
    function applyOrbitLayout() {
        const layoutElements = {
            macros: document.getElementById('macro-ribbon'),
            pan: document.getElementById('zone-pan'),
            orbit: document.getElementById('zone-orbit'),
            zoom: document.getElementById('zone-zoom'),
            fit: document.getElementById('btn-fit-view')
        };
        Object.entries(layoutElements).forEach(([id, element]) => {
            const box = readLayout(config.layoutJson)[id] || APPLIED_ORBIT_LAYOUT[id];
            if (!element || !box) return;
            element.style.position = 'absolute';
            element.style.left = `${box.x * 100}%`;
            element.style.top = `${box.y * 100}%`;
            element.style.right = 'auto';
            element.style.bottom = 'auto';
            element.style.width = `${box.w * 100}%`;
            element.style.height = `${box.h * 100}%`;
        });
    }

    let settingsNeedsSync = false;
    let currentPcId = '';
    let currentPcName = '';
    const PC_PUSH_VER_MAP_KEY = 'minhthu_3dmouse_pc_push_ver';

    function _getAddrCfgKey() {
        try {
            const parts = (typeof _getPcUrlParts === 'function') ? _getPcUrlParts() : null;
            const host = (parts && parts.host)
                ? String(parts.host).trim().toLowerCase()
                : ((typeof location !== 'undefined' && location && location.host) ? String(location.host).trim().toLowerCase() : 'local');
            return 'minhthu_3dmouse_cfg::addr::' + (host || 'local');
        } catch (_) {
            return 'minhthu_3dmouse_cfg::addr::local';
        }
    }

    function _getPcCfgKey(pcId) {
        return pcId ? ('minhthu_3dmouse_cfg::pc::' + String(pcId).trim()) : '';
    }

    function _readPcPushVerMap() {
        try {
            const raw = localStorage.getItem(PC_PUSH_VER_MAP_KEY);
            const parsed = raw ? JSON.parse(raw) : {};
            return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
        } catch (_) {
            return {};
        }
    }

    function _savePcPushVer(pcKey, ver) {
        if (!pcKey) return;
        try {
            const m = _readPcPushVerMap();
            m[String(pcKey)] = Number(ver) || 0;
            localStorage.setItem(PC_PUSH_VER_MAP_KEY, JSON.stringify(m));
        } catch (_) {}
    }

    function _persistLocalConfig() {
        try {
            const raw = JSON.stringify(config);
            localStorage.setItem('minhthu_3dmouse_cfg', raw);
            localStorage.setItem(_getAddrCfgKey(), raw);
            const pcKey = _getPcCfgKey(currentPcId);
            if (pcKey) localStorage.setItem(pcKey, raw);
        } catch (_) {}
    }

    function _applyStoredConfigObject(storedConfig) {
        if (!storedConfig || typeof storedConfig !== 'object') return false;
        const storedVersion = Number(storedConfig.settingsVersion) || 1;
        Object.assign(config, storedConfig);
        if (storedVersion < 2) {
            config.invY = false;
            config.settingsVersion = 2;
            settingsNeedsSync = true;
        }
        if (storedVersion < 3) {
            config.swapXY = false;
            config.rotMode = config.rotMode || 'tilt';
            if (config.deadzone > 5.0) config.deadzone = 2.5;
            if (config.smooth < 0.08) config.smooth = 0.12;
            config.settingsVersion = 3;
            settingsNeedsSync = true;
        }
        if (storedVersion < 4) {
            config.zoomTouchSens = config.zoomTouchSens || 3.0;
            config.proSmooth = config.proSmooth || 0.18;
            config.proDeadzone = config.proDeadzone || 1.2;
            config.settingsVersion = 4;
            settingsNeedsSync = true;
        }
        if (storedVersion < 5) {
            if (config.deadzone > 2.5) config.deadzone = 1.5;
            config.six_rx = config.six_rx || false;
            config.six_ry = config.six_ry || false;
            config.six_rz = config.six_rz || false;
            config.six_tx = config.six_tx || false;
            config.six_ty = config.six_ty || false;
            config.six_tz = config.six_tz || false;
            config.panInvX = config.panInvX || false;
            config.panInvY = config.panInvY || false;
            config.invZoom = config.invZoom || false;
            config.orientMode = config.orientMode || 'auto';
            config.settingsVersion = 5;
            settingsNeedsSync = true;
        }
        if (storedVersion < 8) {
            config.swapXY = false;
            config.rotMode = 'auto';
            config.settingsVersion = 8;
            settingsNeedsSync = true;
        }
        if (storedVersion < 9) {
            config.rotMode = 'auto';
            if (config.deadzone > 2.5) config.deadzone = 1.5;
            config.settingsVersion = 9;
            settingsNeedsSync = true;
        }
        if (storedVersion < 10) {
            config.swapXY = isAppleDevice;
            config.rotMode = 'auto';
            if (config.deadzone > 2.5) config.deadzone = 1.5;
            config.settingsVersion = 10;
            settingsNeedsSync = true;
        }
        if (storedVersion < 15) {
            config.swapXY = false;
            config.settingsVersion = 15;
            settingsNeedsSync = true;
        }
        return true;
    }

    function applyStudioPushPayload(msg, opts = {}) {
        if (!msg || typeof msg !== 'object') return false;
        const targetId = String(msg.targetDeviceId || 'all');
        if (targetId !== 'all' && targetId !== deviceId) return false;
        const _parts = (typeof _getPcUrlParts === 'function') ? _getPcUrlParts() : null;
        const _addrHost = (_parts && _parts.host) ? String(_parts.host).toLowerCase() : ((typeof location !== 'undefined' && location && location.host) ? location.host.toLowerCase() : 'local');
        const pcKey = String(msg.pcId || currentPcId || _addrHost);
        const incomingVer = Number(msg.pushVersion) || 0;
        const prevMap = _readPcPushVerMap();
        const prevVer = Number(prevMap[pcKey] || 0);
        if (!opts.force && !msg.force && incomingVer <= prevVer) return false;

        if (msg.configPatch && typeof msg.configPatch === 'object') {
            Object.entries(msg.configPatch).forEach(([k, v]) => {
                if (v === undefined) return;
                if (k === 'quickpadOverrides' || k === 'orbitCustomMacros' || k === 'tpGestures' || k === 'tabUiConfig' || k === 'aboutInfo') {
                    if (v && typeof v === 'object' && !Array.isArray(v)) {
                        config[k] = Object.assign((k === 'tpGestures' || k === 'tabUiConfig' || k === 'aboutInfo') ? { ...(config[k] || {}) } : {}, JSON.parse(JSON.stringify(v)));
                    }
                } else {
                    config[k] = v;
                }
            });
        }
        if (msg.uiEffects && typeof msg.uiEffects === 'object') {
            config.uiEffects = Object.assign({
                surfaceStyle: 'cyber', themePreset: 'auto', accentColor: '#00e5ff', glowIntensity: 65,
                glassBlur: 12, uiRadius: 15, logoSheen: true, tilePulse: true,
                rippleFx: true, touchTrailFx: 'neon', animSpeed: 'smooth', badgeLabel: ''
            }, msg.uiEffects);
        }
        config.studioPushVersion = incomingVer;
        _savePcPushVer(pcKey, incomingVer);
        if (typeof applyUiEffects === 'function') applyUiEffects();
        if (typeof applyTabUiConfig === 'function') applyTabUiConfig(false);
        if (typeof refreshSettingsUI === 'function') refreshSettingsUI();
        if (typeof applyProfile === 'function' && typeof activeProfile !== 'undefined') {
            applyProfile(activeProfile ? activeProfile.id : 'inventor');
        }
        _persistLocalConfig();
        if (!opts.skipRemoteSave) queueRemoteSettingsSave();
        if (!opts.silent && typeof showConnectionToast === 'function') {
            const pcTag = (msg.pcName || currentPcName) ? ` (${msg.pcName || currentPcName})` : '';
            showConnectionToast(`✨ Đã đồng bộ cấu hình Studio${pcTag}`);
        }
        if (!opts.silent) haptic([12, 24]);
        return true;
    }

    function loadSettings() {
        try {
            const addrRaw = localStorage.getItem(_getAddrCfgKey());
            const s = addrRaw || localStorage.getItem('minhthu_3dmouse_cfg');
            if (s) {
                _applyStoredConfigObject(JSON.parse(s));
            }
        } catch (_) {}
    }
    function saveSettings() {
        _persistLocalConfig();
        if (!settingsSyncReady) settingsEditedDuringLoad = true;
        queueRemoteSettingsSave();
        queueSelectedLayoutSave();
    }
    loadSettings();

    // Network & WS
    const urlParams = new URLSearchParams(window.location.search);
    const DEVICE_ID_KEY = 'minhthu_3dmouse_device_id';
    let deviceId = '';
    try {
        deviceId = localStorage.getItem(DEVICE_ID_KEY) || '';
        if (!/^[a-zA-Z0-9_-]{8,100}$/.test(deviceId)) {
            deviceId = (window.crypto && crypto.randomUUID)
                ? crypto.randomUUID()
                : `device-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
            localStorage.setItem(DEVICE_ID_KEY, deviceId);
        }
    } catch (_) {
        deviceId = `device-${Date.now().toString(36)}`;
    }
    const SETTINGS_API_URL = `/api/device-settings?deviceId=${encodeURIComponent(deviceId)}`;
    let remoteSaveTimer = null;
    let settingsSyncReady = false;
    let settingsEditedDuringLoad = false;

    function setSettingsSyncStatus(message, isError = false) {
        const status = document.getElementById('settings-sync-status');
        if (!status) return;
        status.textContent = message;
        status.style.color = isError ? 'var(--danger, #f87171)' : 'var(--text-muted)';
    }

    function queueRemoteSettingsSave() {
        if (!settingsSyncReady || !deviceId) return;
        clearTimeout(remoteSaveTimer);
        setSettingsSyncStatus('Đang lưu…');
        remoteSaveTimer = setTimeout(async () => {
            try {
                const response = await fetch(SETTINGS_API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ config })
                });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                setSettingsSyncStatus('Đã đồng bộ với máy tính');
            } catch (_) {
                setSettingsSyncStatus('Đã lưu trên thiết bị · chưa đồng bộ', true);
            }
        }, 450);
    }

    async function loadRemoteSettings() {
        if (!deviceId) return { connected: false, hasConfig: false };
        try {
            const response = await fetch(SETTINGS_API_URL, { cache: 'no-store' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const record = await response.json();
            if (record && record.pcId) currentPcId = String(record.pcId);
            if (record && record.pcName) currentPcName = String(record.pcName);
            const remoteConfig = record && record.settings && record.settings.config;
            const remoteVersion = Number(remoteConfig && remoteConfig.settingsVersion) || 1;
            const needsMigration = !!remoteConfig && remoteVersion < 15;
            if (needsMigration) {
                if (remoteVersion < 2) {
                    remoteConfig.invY = false;
                }
                if (remoteVersion < 3) {
                    remoteConfig.swapXY = false;
                    remoteConfig.rotMode = remoteConfig.rotMode || 'tilt';
                    if (remoteConfig.deadzone > 5.0) remoteConfig.deadzone = 2.5;
                    if (remoteConfig.smooth < 0.08) remoteConfig.smooth = 0.12;
                }
                if (remoteVersion < 4) {
                    remoteConfig.zoomTouchSens = remoteConfig.zoomTouchSens || 3.0;
                    remoteConfig.proSmooth = remoteConfig.proSmooth || 0.18;
                    remoteConfig.proDeadzone = remoteConfig.proDeadzone || 1.2;
                }
                if (remoteVersion < 5) {
                    if (remoteConfig.deadzone > 2.5) remoteConfig.deadzone = 1.5;
                    remoteConfig.six_rx = remoteConfig.six_rx || false;
                    remoteConfig.six_ry = remoteConfig.six_ry || false;
                    remoteConfig.six_rz = remoteConfig.six_rz || false;
                    remoteConfig.six_tx = remoteConfig.six_tx || false;
                    remoteConfig.six_ty = remoteConfig.six_ty || false;
                    remoteConfig.six_tz = remoteConfig.six_tz || false;
                    remoteConfig.panInvX = remoteConfig.panInvX || false;
                    remoteConfig.panInvY = remoteConfig.panInvY || false;
                    remoteConfig.invZoom = remoteConfig.invZoom || false;
                    remoteConfig.orientMode = remoteConfig.orientMode || 'auto';
                }
                if (remoteVersion < 8) {
                    remoteConfig.swapXY = false;
                    remoteConfig.rotMode = 'auto';
                }
                if (remoteVersion < 9) {
                    remoteConfig.rotMode = 'auto';
                    if (remoteConfig.deadzone > 2.5) remoteConfig.deadzone = 1.5;
                }
                if (remoteVersion < 10) {
                    remoteConfig.swapXY = isAppleDevice;
                    remoteConfig.rotMode = 'auto';
                    if (remoteConfig.deadzone > 2.5) remoteConfig.deadzone = 1.5;
                }
                if (remoteVersion < 15) {
                    remoteConfig.swapXY = false;
                }
                if (!remoteConfig.quickpadOverrides || typeof remoteConfig.quickpadOverrides !== 'object') {
                    remoteConfig.quickpadOverrides = {};
                }
                if (!remoteConfig.orbitCustomMacros || typeof remoteConfig.orbitCustomMacros !== 'object') {
                    remoteConfig.orbitCustomMacros = {};
                }
                if (remoteConfig.orbitMacroSource !== 'custom' && remoteConfig.orbitMacroSource !== 'quickpad') {
                    remoteConfig.orbitMacroSource = 'custom';
                }
                remoteConfig.settingsVersion = 15;
                settingsNeedsSync = true;
            }
            if (!settingsEditedDuringLoad && remoteConfig && typeof remoteConfig === 'object') {
                Object.keys(config).forEach((key) => {
                    const value = remoteConfig[key];
                    if (key === 'quickpadOverrides' || key === 'orbitCustomMacros' || key === 'uiEffects' || key === 'tpGestures' || key === 'tabUiConfig' || key === 'aboutInfo') {
                        if (value && typeof value === 'object' && !Array.isArray(value)) {
                            config[key] = Object.assign((key === 'uiEffects' || key === 'tpGestures' || key === 'tabUiConfig' || key === 'aboutInfo') ? { ...config[key] } : {}, JSON.parse(JSON.stringify(value)));
                        }
                        return;
                    }
                    if (typeof value === typeof config[key] && (typeof value !== 'number' || Number.isFinite(value))) {
                        config[key] = value;
                    }
                });
                _persistLocalConfig();
            } else if (!settingsEditedDuringLoad && currentPcId) {
                try {
                    const hasAddrCfg = !!localStorage.getItem(_getAddrCfgKey());
                    const pcRaw = !hasAddrCfg ? localStorage.getItem(_getPcCfgKey(currentPcId)) : null;
                    if (pcRaw) {
                        _applyStoredConfigObject(JSON.parse(pcRaw));
                        _persistLocalConfig();
                    }
                } catch (_) {}
            }
            if (record && record.studioProfile && Number(record.studioProfile.pushVersion || 0) > 0) {
                applyStudioPushPayload({
                    pcId: currentPcId,
                    pcName: currentPcName,
                    targetDeviceId: 'all',
                    pushVersion: record.studioProfile.pushVersion,
                    configPatch: record.studioProfile.configPatch,
                    uiEffects: record.studioProfile.uiEffects,
                }, { silent: true, skipRemoteSave: true });
            }
            return { connected: true, hasConfig: !!remoteConfig, needsSave: needsMigration };
        } catch (_) {
            return { connected: false, hasConfig: false, needsSave: false };
        }
    }
    const _isTouchMobile = (Number(navigator.maxTouchPoints || 0) > 1) || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    const authKey = MTNetwork.tokenKey(window.__MT_PC_ORIGIN__);
    function _getSavedPhoneToken() {
        try { return localStorage.getItem(authKey) || ''; } catch { return ''; }
    }
    function _getPcOrigin() { return window.__MT_PC_ORIGIN__; }
    function _getPcUrlParts() {
        return new URL(_getPcOrigin() || 'capacitor://localhost');
    }
    function _getWsUrl() {
        const params = [];
        if (_isTouchMobile) params.push('touch=1');
        const tok = _getSavedPhoneToken();
        if (tok) params.push(`token=${encodeURIComponent(tok)}`);
        const qs = params.length ? `?${params.join('&')}` : '';
        const p = _getPcUrlParts();
        return `${p.protocol === 'https:' ? 'wss:' : 'ws:'}//${p.host}/ws${qs}`;
    }
    function _showPhoneAuthModal(errText) {
        if (typeof IS_STUDIO_PREVIEW !== 'undefined' && IS_STUDIO_PREVIEW) return;
        let ov = document.getElementById('mt-phone-auth-overlay');
        if (!ov) {
            ov = document.createElement('div');
            ov.id = 'mt-phone-auth-overlay';
            ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(9,13,22,0.92);backdrop-filter:blur(16px);display:flex;align-items:center;justify-content:center;padding:20px';
            ov.innerHTML = `<div style="width:100%;max-width:340px;background:rgba(20,27,42,0.96);border:1px solid rgba(56,189,248,0.45);border-radius:20px;padding:22px;color:#f1f5f9;box-shadow:0 20px 50px rgba(0,0,0,0.65);text-align:center">
              <div style="font-size:1.1rem;font-weight:800;margin-bottom:6px">🔒 Nhập Mã kết nối 6 số</div>
              <div style="font-size:0.82rem;color:#94a3b8;margin-bottom:14px">Xem mã trên màn hình PC / Lock Screen hoặc quét lại mã QR mới.</div>
              <input id="mt-auth-code-inp" type="tel" inputmode="numeric" maxlength="6" placeholder="000000" style="width:100%;box-sizing:border-box;text-align:center;font-size:1.5rem;letter-spacing:6px;font-weight:800;padding:10px;border-radius:12px;border:1px solid rgba(148,163,184,0.35);background:rgba(15,23,42,0.9);color:#38bdf8;margin-bottom:10px" />
              <div id="mt-auth-code-err" style="font-size:0.8rem;color:#fda4af;min-height:18px;margin-bottom:8px"></div>
              <button id="mt-auth-code-btn" type="button" style="width:100%;padding:12px;border:none;border-radius:12px;background:linear-gradient(135deg,#0284c7,#2563eb);color:#fff;font-weight:700;font-size:0.95rem;cursor:pointer">🔓 Xác nhận kết nối</button>
            </div>`;
            document.body.appendChild(ov);
            ov.onclick = e => { if (e.target === ov) ov.style.display = 'none'; };
            const btn = document.getElementById('mt-auth-code-btn');
            const inp = document.getElementById('mt-auth-code-inp');
            const submit = async () => {
                const code = (inp && inp.value || '').trim();
                const errEl = document.getElementById('mt-auth-code-err');
                if (!code) { if (errEl) errEl.textContent = 'Vui lòng nhập mã 6 số.'; return; }
                try {
                    const r = await fetch('/api/auth/verify-code', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
                    const d = await r.json();
                    if (r.ok && d && d.ok && d.token) {
                        try { localStorage.setItem(authKey, d.token); } catch (_) {}
                        if (window.__MT_SECURITY__) window.__MT_SECURITY__.authorized = true;
                        ov.style.display = 'none';
                        controlSession.restart();
                    } else if (errEl) {
                        errEl.textContent = (d && d.error) || 'Mã không đúng.';
                    }
                } catch (_) {
                    if (errEl) errEl.textContent = 'Lỗi kết nối tới PC.';
                }
            };
            if (btn) btn.addEventListener('click', submit);
            if (inp) inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') submit(); });
        } else {
            ov.style.display = 'flex';
        }
        const errEl = document.getElementById('mt-auth-code-err');
        if (errEl && errText) errEl.textContent = errText;
    }
    
    let ws = null;
    let isConnected = false;
    let pingInterval = null;
    let lastPingTime = 0;
    let lastToastTime = 0;

    function showConnectionToast(msg) {
        if (typeof IS_STUDIO_PREVIEW !== 'undefined' && IS_STUDIO_PREVIEW) return;
        const now = performance.now();
        if (now - lastToastTime < 1500) return;
        lastToastTime = now;
        let t = document.getElementById('conn-toast');
        if (!t) {
            t = document.createElement('div');
            t.id = 'conn-toast';
            t.style.cssText = 'position:fixed;top:54px;left:50%;transform:translateX(-50%);background:#ef4444;color:#fff;padding:6px 14px;border-radius:999px;font-size:0.75rem;font-weight:700;z-index:999;box-shadow:0 4px 15px rgba(0,0,0,0.5);pointer-events:none;transition:opacity .3s;white-space:nowrap;';
            document.body.appendChild(t);
        }
        t.textContent = msg;
        t.style.opacity = '1';
        clearTimeout(t._timer);
        t._timer = setTimeout(() => { t.style.opacity = '0'; }, 2200);
    }

    // Gyro tracking state
    let hasGyro = false;
    let isOrbitActive = false;
    let baseAlpha = 0, baseBeta = 0, baseGamma = 0;
    let curAlpha = 0, curBeta = 0, curGamma = 0;
    let smoothDx = 0, smoothDy = 0;

    function _getCapPlugins() {
        try {
            const cap = (typeof window !== 'undefined') ? window.Capacitor : null;
            if (cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
                return cap.Plugins || {};
            }
        } catch (_) {}
        return null;
    }
    function _isCapNative() { return !!_getCapPlugins(); }

    // Haptic feedback helper (Capacitor Taptic Engine on native iOS, Vibration API on Android)
    function haptic(duration = 14) {
        if (!config.haptic) return;
        const haptics = _getCapPlugins()?.Haptics;
        if (haptics && typeof haptics.impact === 'function') {
            const style = (Array.isArray(duration) || Number(duration) >= 22) ? 'MEDIUM' : 'LIGHT';
            try { Promise.resolve(haptics.impact({ style })).catch(() => {}); } catch (_) {}
            return;
        }
        if (navigator.vibrate) {
            try { navigator.vibrate(duration); } catch (_) {}
        }
    }

    let savedLayouts = [];
    let selectedLayout = null;
    let commandContext = '';
    let selectionContext = null;
    function applyMacroHeight() {
        const height = Math.min(96, Math.max(32, Number(config.macroHeight) || 44));
        document.documentElement.style.setProperty('--macro-height', height + 'px');
    }
    // Table-driven Inventor-style SVG icons & full window-aware multi-command builder
    const CAD_ICON_RULES = [
        { re: /sketch2d|tao sketch|tạo sketch|new sketch/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="3" y="5" width="14" height="14" rx="2" stroke="#38bdf8"/><path d="M14 4l6 6-8 8H6v-6z" fill="#22c55e" fill-opacity="0.22" stroke="#22c55e"/><path d="M12.5 5.5l6 6" stroke="#fbbf24"/></svg>' },
        { re: /finish|xong sketch|exit sketch/i, tone: 'qp-t-act', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.3"><rect x="3" y="3" width="18" height="18" rx="4" fill="#22c55e" fill-opacity="0.2" stroke="#22c55e"/><path d="M7.5 12.5l3 3 6-6.5" stroke="#4ade80" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
        { re: /centerline|center mark|dấu tâm|center point/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M12 3v18M3 12h18" stroke="#cbd5e1" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="3" stroke="#fbbf24"/></svg>' },
        { re: /sketch.*line|pline|\bpolyline\b|\bline\b|\bl\]/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2"><path d="M5 19L19 5" stroke="#38bdf8" stroke-linecap="round"/><circle cx="5" cy="19" r="2.3" fill="#fbbf24"/><circle cx="19" cy="5" r="2.3" fill="#fbbf24"/></svg>' },
        { re: /rect|hình cn/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="4" y="6" width="16" height="12" rx="1.5" fill="#38bdf8" fill-opacity="0.16" stroke="#38bdf8"/><circle cx="4" cy="6" r="2" fill="#fbbf24"/><circle cx="20" cy="18" r="2" fill="#fbbf24"/></svg>' },
        { re: /slot|rãnh|polygon|đa giác/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="4" y="8" width="16" height="8" rx="4" fill="#38bdf8" fill-opacity="0.16" stroke="#38bdf8"/><circle cx="8" cy="12" r="1.5" fill="#fbbf24"/><circle cx="16" cy="12" r="1.5" fill="#fbbf24"/></svg>' },
        { re: /spline/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2"><path d="M4 17C7 7 17 17 20 7" stroke="#38bdf8" stroke-linecap="round"/><circle cx="4" cy="17" r="2" fill="#fbbf24"/><circle cx="12" cy="12" r="2" fill="#fbbf24"/><circle cx="20" cy="7" r="2" fill="#fbbf24"/></svg>' },
        { re: /circle|đường tròn/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><circle cx="12" cy="12" r="7.5" fill="#38bdf8" fill-opacity="0.14" stroke="#38bdf8"/><circle cx="12" cy="12" r="1.8" fill="#fbbf24"/><path d="M12 12l5.5-5.5" stroke="#fbbf24" stroke-width="1.6"/></svg>' },
        { re: /\barc\b|cung/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2"><path d="M5 18A11 11 0 0 1 19 6" stroke="#38bdf8" stroke-linecap="round"/><circle cx="5" cy="18" r="2" fill="#fbbf24"/><circle cx="12" cy="9" r="2" fill="#fbbf24"/><circle cx="19" cy="6" r="2" fill="#fbbf24"/></svg>' },
        { re: /dimension|kích thước|\bdim\b|\[d\]|kt /i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M5 5v10M19 5v10" stroke="#94a3b8"/><path d="M5 10h14" stroke="#fbbf24" stroke-width="2.2"/><path d="M8 7.5L5 10l3 2.5M16 7.5l3 2.5-3 2.5" stroke="#fbbf24" stroke-linecap="round" stroke-linejoin="round"/><rect x="8.5" y="15" width="7" height="5" rx="1" fill="#38bdf8" fill-opacity="0.2" stroke="#38bdf8"/></svg>' },
        { re: /trim|\[x\]|cắt nét/i, tone: 'qp-t-warn', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M4 18L19 5" stroke="#38bdf8" stroke-dasharray="3 2"/><path d="M7 7l10 10" stroke="#f43f5e" stroke-width="2.4" stroke-linecap="round"/><circle cx="7" cy="17" r="2.2" stroke="#fbbf24"/></svg>' },
        { re: /extend/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2"><path d="M4 18h10" stroke="#38bdf8"/><path d="M14 18h6" stroke="#34d399" stroke-dasharray="2.5 2"/><path d="M20 5v15" stroke="#fbbf24"/></svg>' },
        { re: /offset/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M5 18A11 11 0 0 1 16 7" stroke="#64748b" stroke-dasharray="2.5 2"/><path d="M9 20A9 9 0 0 1 19 10" stroke="#38bdf8" stroke-width="2.2"/><path d="M11 11l3 3" stroke="#fbbf24"/></svg>' },
        { re: /project/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="4" y="14" width="16" height="6" rx="1" fill="#38bdf8" fill-opacity="0.2" stroke="#38bdf8"/><path d="M12 4v8M9.5 9.5L12 12l2.5-2.5" stroke="#fbbf24" stroke-linecap="round"/></svg>' },
        { re: /construction|nét tâm/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2"><path d="M4 19L20 5" stroke="#cbd5e1" stroke-dasharray="4 3" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="#fbbf24"/></svg>' },
        { re: /extrude|đùn|push\/pull|\bpad\b/i, tone: 'qp-t-feat', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.9"><path d="M4 13l8-4 8 4-8 4-8-4z" fill="#fbbf24" fill-opacity="0.28" stroke="#fbbf24"/><path d="M4 13v5l8 4 8-4v-5" fill="#38bdf8" fill-opacity="0.2" stroke="#38bdf8"/><path d="M12 17v5M12 9V3M9.5 5.5L12 3l2.5 2.5" stroke="#4ade80" stroke-linecap="round"/></svg>' },
        { re: /sweep|loft|coil|lò xo|rib|gân|emboss/i, tone: 'qp-t-feat', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M5 18C5 11 10 8 15 10c3 1.2 4-2 4-5" stroke="#fbbf24" stroke-linecap="round"/><circle cx="5" cy="18" r="3" fill="#38bdf8" fill-opacity="0.3" stroke="#38bdf8"/></svg>' },
        { re: /flange|sheetmetal|uốn|bend|fold|hem|unfold|refold|trải phôi|tấm phẳng/i, tone: 'qp-t-feat', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M4 16h9V6h7" stroke="#fbbf24" stroke-linejoin="round" stroke-width="2.3"/><path d="M13 11l4 4" stroke="#38bdf8"/></svg>' },
        { re: /revolve|xoay · revolve|xoay chi tiết|rotate/i, tone: 'qp-t-feat', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M12 3v18" stroke="#fbbf24" stroke-dasharray="3 2"/><path d="M6 7h4v10H6z" fill="#38bdf8" fill-opacity="0.3" stroke="#38bdf8"/><path d="M15 8a5 5 0 0 1 0 8" stroke="#c084fc" stroke-linecap="round"/></svg>' },
        { re: /hole|tạo lỗ|thread|\bren\b/i, tone: 'qp-t-feat', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="4" y="6" width="16" height="12" rx="2" fill="#38bdf8" fill-opacity="0.18" stroke="#38bdf8"/><ellipse cx="12" cy="10" rx="4" ry="2.2" fill="#0b0e17" stroke="#fbbf24"/><path d="M8 10v5a4 2 0 0 0 8 0v-5" fill="#a78bfa" fill-opacity="0.28" stroke="#a78bfa"/></svg>' },
        { re: /shell|vỏ|combine|split|draft|directedit/i, tone: 'qp-t-feat', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M4 8l8-4 8 4v8l-8 4-8-4V8z" fill="#fb923c" fill-opacity="0.2" stroke="#fb923c"/><path d="M7.5 9.2l4.5-2.2 4.5 2.2v5l-4.5 2.2-4.5-2.2v-5z" fill="#0b0e17" stroke="#38bdf8"/></svg>' },
        { re: /fillet|bo cạnh|bo góc|bevel/i, tone: 'qp-t-mod', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.1"><path d="M4 19V11a7 7 0 0 1 7-7h8" stroke="#38bdf8" stroke-linecap="round"/><path d="M4 19h15V4" stroke="#475569" stroke-dasharray="2.5 2"/><path d="M7 7l3 3" stroke="#34d399" stroke-width="2.4"/></svg>' },
        { re: /chamfer|vát cạnh|vát góc/i, tone: 'qp-t-mod', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.1"><path d="M4 19V11l7-7h8v15H4z" fill="#a855f7" fill-opacity="0.16" stroke="#38bdf8" stroke-linejoin="round"/><path d="M4 11l7-7" stroke="#fbbf24" stroke-width="2.6"/></svg>' },
        { re: /mirror/i, tone: 'qp-t-mod', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M12 3v18" stroke="#fbbf24" stroke-dasharray="3 2"/><path d="M9 7L4 12l5 5V7z" fill="#38bdf8" fill-opacity="0.3" stroke="#38bdf8"/><path d="M15 7l5 5-5 5V7z" fill="#c084fc" fill-opacity="0.3" stroke="#c084fc"/></svg>' },
        { re: /pattern|array/i, tone: 'qp-t-mod', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="4" y="4" width="6" height="6" rx="1" fill="#fb923c" fill-opacity="0.35" stroke="#fb923c"/><rect x="14" y="4" width="6" height="6" rx="1" stroke="#38bdf8"/><rect x="4" y="14" width="6" height="6" rx="1" stroke="#38bdf8"/><rect x="14" y="14" width="6" height="6" rx="1" fill="#38bdf8" fill-opacity="0.2" stroke="#38bdf8"/></svg>' },
        { re: /work.*plane|work axis|work point/i, tone: 'qp-t-feat', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M4 15l8-10 8 4-8 10-8-4z" fill="#facc15" fill-opacity="0.22" stroke="#facc15"/><path d="M12 5v14" stroke="#38bdf8" stroke-dasharray="2 2"/></svg>' },
        { re: /constraint|ràng buộc|assemble/i, tone: 'qp-t-asm', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="3" y="7" width="7" height="10" rx="1.5" fill="#38bdf8" fill-opacity="0.24" stroke="#38bdf8"/><rect x="14" y="7" width="7" height="10" rx="1.5" fill="#fb923c" fill-opacity="0.24" stroke="#fb923c"/><path d="M10 12h4" stroke="#4ade80" stroke-width="2.5"/></svg>' },
        { re: /joint/i, tone: 'qp-t-asm', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><circle cx="12" cy="12" r="4" fill="#a78bfa" fill-opacity="0.35" stroke="#a78bfa"/><path d="M4 12h4M16 12h4M12 4v4M12 16v4" stroke="#38bdf8" stroke-linecap="round"/></svg>' },
        { re: /placecomponent|contentcenter|chèn chi tiết|insert|tạo mới/i, tone: 'qp-t-asm', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M12 3v8M9 8l3 3 3-3" stroke="#22c55e" stroke-linecap="round"/><path d="M5 13l7-3 7 3v5l-7 3-7-3v-5z" fill="#fb923c" fill-opacity="0.2" stroke="#fb923c"/></svg>' },
        { re: /move|di chuyển/i, tone: 'qp-t-asm', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M12 3v18M3 12h18" stroke="#38bdf8" stroke-linecap="round"/><path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" stroke="#fbbf24" stroke-linecap="round"/></svg>' },
        { re: /measure|đo/i, tone: 'qp-t-view', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M4 16L16 4l4 4-12 12H4v-4z" fill="#facc15" fill-opacity="0.2" stroke="#facc15"/><path d="M10 10l2 2M13 7l2 2M7 13l2 2" stroke="#38bdf8"/></svg>' },
        { re: /lookat|look at|vuông góc|normal to/i, tone: 'qp-t-view', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z" fill="#38bdf8" fill-opacity="0.16" stroke="#38bdf8"/><circle cx="12" cy="12" r="2.8" fill="#4ade80"/></svg>' },
        { re: /zoom.*in|phóng to|ctrl\+=/i, tone: 'qp-t-view', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.1"><circle cx="11" cy="11" r="6.5" fill="#34d399" fill-opacity="0.15" stroke="#34d399"/><path d="M16 16l4.5 4.5M8.5 11h5M11 8.5v5" stroke="#34d399" stroke-linecap="round"/></svg>' },
        { re: /zoom.*out|thu nhỏ|ctrl\+-/i, tone: 'qp-t-view', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.1"><circle cx="11" cy="11" r="6.5" fill="#34d399" fill-opacity="0.15" stroke="#34d399"/><path d="M16 16l4.5 4.5M8.5 11h5" stroke="#34d399" stroke-linecap="round"/></svg>' },
        { re: /zoom|fit|refit/i, tone: 'qp-t-view', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="#34d399" stroke-linecap="round"/><rect x="8" y="8" width="8" height="8" rx="1.5" fill="#34d399" fill-opacity="0.2" stroke="#34d399"/></svg>' },
        { re: /isometric|home|f6/i, tone: 'qp-t-view', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-5v-5h-4v5H5a1 1 0 0 1-1-1v-8z" fill="#fbbf24" fill-opacity="0.22" stroke="#fbbf24"/></svg>' },
        { re: /drawing|projected|section|detail|hình chiếu|mặt cắt|trích|balloon|partslist|bom|bảng kê/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2" stroke="#38bdf8"/><rect x="7" y="7" width="4" height="4" fill="#38bdf8" fill-opacity="0.3" stroke="#38bdf8"/><circle cx="15.5" cy="15" r="2.5" stroke="#fbbf24"/><path d="M7 15h4" stroke="#4ade80"/></svg>' },
        { re: /ctrl\+t|tab mới|ctrl\+shift\+t|mở lại tab/i, tone: 'qp-t-act', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="3" stroke="#38bdf8"/><path d="M12 9v6M9 12h6" stroke="#4ade80" stroke-linecap="round"/></svg>' },
        { re: /ctrl\+w|đóng tab|alt\+f4/i, tone: 'qp-t-warn', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="3" stroke="#f87171"/><path d="M9.5 9.5l5 5M14.5 9.5l-5 5" stroke="#fda4af" stroke-linecap="round"/></svg>' },
        { re: /tải lại|refresh|\bf5\b/i, tone: 'qp-t-view', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M20 11a8 8 0 1 0-2 5.3" stroke="#34d399" stroke-linecap="round"/><path d="M20 5v6h-6" stroke="#34d399" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
        { re: /ctrl\+f|tìm kiếm|find|search/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><circle cx="10.5" cy="10.5" r="6" stroke="#38bdf8"/><path d="M15 15l5 5" stroke="#fbbf24" stroke-linecap="round"/></svg>' },
        { re: /folder|thư mục|alt\+up|explorer/i, tone: 'qp-t-feat', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" fill="#fbbf24" fill-opacity="0.22" stroke="#fbbf24"/></svg>' },
        { re: /copy|sao chép|ctrl\+c/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="8" y="8" width="11" height="12" rx="2" fill="#38bdf8" fill-opacity="0.2" stroke="#38bdf8"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2" stroke="#94a3b8"/></svg>' },
        { re: /paste|dán|ctrl\+v/i, tone: 'qp-t-act', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="6" y="6" width="12" height="14" rx="2" stroke="#4ade80"/><path d="M9 4h6v3H9z" fill="#4ade80" fill-opacity="0.3" stroke="#4ade80"/></svg>' },
        { re: /save|lưu|ctrl\+s/i, tone: 'qp-t-act', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M5 4h12l3 3v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" fill="#38bdf8" fill-opacity="0.2" stroke="#38bdf8"/><rect x="8" y="4" width="6" height="4" stroke="#fbbf24"/><rect x="8" y="13" width="8" height="6" stroke="#4ade80"/></svg>' },
        { re: /enter|xác nhận|ok/i, tone: 'qp-t-act', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.4"><circle cx="12" cy="12" r="9" fill="#22c55e" fill-opacity="0.22" stroke="#22c55e"/><path d="M8 12.5l3 3 5.5-6" stroke="#4ade80" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
        { re: /esc|hủy|cancel/i, tone: 'qp-t-warn', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.4"><circle cx="12" cy="12" r="9" fill="#f43f5e" fill-opacity="0.22" stroke="#f43f5e"/><path d="M9 9l6 6M15 9l-6 6" stroke="#fda4af" stroke-linecap="round"/></svg>' },
        { re: /delete|xóa|del|ctrl\+x|cut|cắt/i, tone: 'qp-t-warn', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M5 7h14M9 7V5h6v2M7 7l1 12h8l1-12" stroke="#f87171" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
        { re: /undo|hoàn tác|ctrl\+z|quay lại|alt\+left/i, tone: 'qp-t-view', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2"><path d="M9 14L4 9l5-5" stroke="#94a3b8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 9h10a5 5 0 0 1 0 10h-2" stroke="#94a3b8" stroke-linecap="round"/></svg>' },
        { re: /redo|ctrl\+y|alt\+right|tiến tới/i, tone: 'qp-t-view', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2"><path d="M15 14l5-5-5-5" stroke="#94a3b8" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 9H10a5 5 0 0 0 0 10h2" stroke="#94a3b8" stroke-linecap="round"/></svg>' },
        { re: /ctrl\+|shift\+|alt\+|win\+|combo/i, tone: 'qp-t-mod', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="3" y="6" width="8" height="12" rx="2" stroke="#c084fc"/><rect x="13" y="6" width="8" height="12" rx="2" fill="#38bdf8" fill-opacity="0.22" stroke="#38bdf8"/><path d="M11 12h2" stroke="#fbbf24" stroke-width="2.4"/></svg>' },
        { re: /\bf[0-9]{1,2}\b|tab|space|text|terminal|code|format/i, tone: 'qp-t-sketch', svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><rect x="4" y="6" width="16" height="12" rx="3" stroke="#60a5fa"/><path d="M8 12h8M13 9l3 3-3 3" stroke="#fbbf24" stroke-linecap="round"/></svg>' }
    ];
    const CAD_FALLBACK_ICON = {
        tone: 'qp-t-sketch',
        svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" fill="#38bdf8" fill-opacity="0.18" stroke="#38bdf8"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" stroke="#fbbf24"/></svg>'
    };
    const CAD_MACRO_ICON = {
        tone: 'qp-t-feat',
        svg: '<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" fill="#fbbf24" fill-opacity="0.25" stroke="#fbbf24" stroke-linejoin="round"/></svg>'
    };
    function getCadCommandIcon(item) {
        if (item && (item.kind === 'macro' || (Array.isArray(item.steps) && item.steps.length))) {
            return CAD_MACRO_ICON;
        }
        const hay = `${item?.command || ''} ${item?.key || ''} ${item?.label || ''}`.toLowerCase();
        for (let i = 0; i < CAD_ICON_RULES.length; i++) {
            if (CAD_ICON_RULES[i].re.test(hay)) return CAD_ICON_RULES[i];
        }
        return CAD_FALLBACK_ICON;
    }
    function getQuickpadSubTag(item) {
        if (item.kind === 'macro' || (Array.isArray(item.steps) && item.steps.length)) return `MACRO(${item.steps ? item.steps.length : 1})`;
        if (item.kind === 'combo') return (item.command || item.key || '').replace(/^key:/, '').toUpperCase() || 'TỔ HỢP';
        if (item.command && item.command.startsWith('key:')) return item.command.slice(4).toUpperCase();
        if (item.command) return 'INVENTOR';
        return (item.key || '').replace('inventor:', '').toUpperCase() || 'CMD';
    }
    const QUICKPAD_ENV_DEFS = {
        'inventor:part': {
            name: 'Inventor · Part 3D',
            items: [
                { label: 'Tạo Sketch', key: 's', command: 'PartSketch2DCmd' },
                { label: 'Đùn · Extrude', key: 'e', command: 'PartExtrudeCmd' },
                { label: 'Bo cạnh · Fillet', key: 'f', command: 'PartFilletCmd' },
                { label: 'Vát cạnh · Chamfer', key: 'ctrl+shift+k', command: 'PartChamferCmd' },
                { label: 'Xoay · Revolve', key: 'r', command: 'PartRevolveCmd' },
                { label: 'Tạo lỗ · Hole', key: 'h', command: 'PartHoleCmd' },
                { label: 'Nhìn vuông góc', key: 'pageup', command: 'AppLookAtCmd' },
                { label: 'Đo · Measure', key: 'm', command: 'AppMeasureDistanceCmd' },
                { label: 'Sweep', key: 'ctrl+shift+s', command: 'PartSweepCmd' },
                { label: 'Loft', key: 'ctrl+shift+l', command: 'PartLoftCmd' },
                { label: 'Home [F6]', key: 'f6', command: 'key:f6' },
                { label: 'Undo', key: 'ctrl+z', command: 'key:ctrl+z' },
                { label: 'Vỏ · Shell', key: 'k', command: 'PartShellCmd' },
                { label: 'Coil · Lò xo', key: '', command: 'PartCoilCmd' },
                { label: 'Gân · Rib', key: '', command: 'PartRibCmd' },
                { label: 'Emboss', key: '', command: 'PartEmbossCmd' },
                { label: 'Thoát khuôn · Draft', key: '', command: 'PartDraftCmd' },
                { label: 'Ren · Thread', key: '', command: 'PartThreadCmd' },
                { label: 'Combine', key: '', command: 'PartCombineCmd' },
                { label: 'Cắt · Split', key: '', command: 'PartSplitCmd' },
                { label: 'Direct Edit', key: '', command: 'PartDirectEditCmd' },
                { label: 'Mirror Khối', key: 'ctrl+shift+m', command: 'PartMirrorFeatureCmd' },
                { label: 'Pattern Tròn', key: 'ctrl+shift+o', command: 'PartCircularPatternCmd' },
                { label: 'Pattern CN', key: 'ctrl+shift+r', command: 'PartRectangularPatternCmd' },
                { label: 'Work Plane', key: ']', command: 'PartWorkPlaneCmd' },
                { label: 'Work Axis', key: '/', command: 'PartWorkAxisCmd' },
                { label: 'Work Point', key: '.', command: 'PartWorkPointCmd' },
                { label: 'Mặt cắt · Section', key: '', command: 'AppHalfSectionViewCmd' }
            ]
        },
        'inventor:sketch': {
            name: 'Inventor · Sketch',
            items: [
                { label: 'Line [L]', key: 'l', command: 'SketchLineCmd' },
                { label: 'Hình CN', key: 'r', command: 'SketchTwoPointRectangleCmd' },
                { label: 'Đường tròn', key: 'c', command: 'SketchCircleCenterPointCmd' },
                { label: 'Cung · Arc', key: 'a', command: 'SketchThreePointArcCmd' },
                { label: 'Kích thước [D]', key: 'd', command: 'SketchGeneralDimensionCmd' },
                { label: 'Trim [X]', key: 'x', command: 'SketchTrimCmd' },
                { label: 'Offset [O]', key: 'o', command: 'SketchOffsetCmd' },
                { label: 'Project', key: 'p', command: 'SketchProjectGeometryCmd' },
                { label: 'Xong Sketch', key: 's', command: 'AppFinishSketchCmd' },
                { label: 'Hình CN Tâm', key: '', command: 'SketchThreePointRectangleCmd' },
                { label: 'Slot · Rãnh', key: '', command: 'SketchSlotCenterToCenterCmd' },
                { label: 'Đa giác', key: '', command: 'SketchPolygonCmd' },
                { label: 'Spline', key: '', command: 'SketchSplineCmd' },
                { label: 'Bo góc 2D', key: '', command: 'SketchFilletCmd' },
                { label: 'Vát góc 2D', key: '', command: 'SketchChamferCmd' },
                { label: 'Extend', key: '', command: 'SketchExtendCmd' },
                { label: 'Cắt nét · Split', key: '', command: 'SketchSplitCmd' },
                { label: 'Mirror 2D', key: '', command: 'SketchMirrorCmd' },
                { label: 'Pattern Tròn', key: '', command: 'SketchCircularPatternCmd' },
                { label: 'Pattern CN', key: '', command: 'SketchRectangularPatternCmd' },
                { label: 'Điểm · Point', key: '', command: 'SketchPointCmd' },
                { label: 'Nét tâm', key: '', command: 'SketchConstructionCmd' },
                { label: 'Xóa nét [Del]', key: 'delete', command: 'key:delete' },
                { label: 'Undo', key: 'ctrl+z', command: 'key:ctrl+z' }
            ]
        },
        'inventor:sheetmetal': {
            name: 'Inventor · Sheet Metal',
            items: [
                { label: 'Tấm phẳng · Face', key: '', command: 'SheetMetalFaceCmd' },
                { label: 'Gấp mép · Flange', key: '', command: 'SheetMetalFlangeCmd' },
                { label: 'Contour Flange', key: '', command: 'SheetMetalContourFlangeCmd' },
                { label: 'Cắt tấm · Cut', key: '', command: 'SheetMetalCutCmd' },
                { label: 'Gập viền · Hem', key: '', command: 'SheetMetalHemCmd' },
                { label: 'Uốn · Bend', key: '', command: 'SheetMetalBendCmd' },
                { label: 'Gập · Fold', key: '', command: 'SheetMetalFoldCmd' },
                { label: 'Duỗi · Unfold', key: '', command: 'SheetMetalUnfoldCmd' },
                { label: 'Trải phôi · Flat', key: '', command: 'SheetMetalCreateFlatPatternCmd' },
                { label: 'Tạo Sketch', key: 's', command: 'PartSketch2DCmd' },
                { label: 'Bo cạnh · Fillet', key: 'f', command: 'PartFilletCmd' },
                { label: 'Vát cạnh · Chamfer', key: 'ctrl+shift+k', command: 'PartChamferCmd' },
                { label: 'Tạo lỗ · Hole', key: 'h', command: 'PartHoleCmd' },
                { label: 'Mirror Khối', key: 'ctrl+shift+m', command: 'PartMirrorFeatureCmd' },
                { label: 'Đo · Measure', key: 'm', command: 'AppMeasureDistanceCmd' },
                { label: 'Zoom Fit', key: 'home', command: 'AppZoomAllCmd' },
                { label: 'Home [F6]', key: 'f6', command: 'key:f6' },
                { label: 'Undo', key: 'ctrl+z', command: 'key:ctrl+z' }
            ]
        },
        'inventor:assembly': {
            name: 'Inventor · Assembly',
            items: [
                { label: 'Chèn chi tiết', key: 'p', command: 'AssemblyPlaceComponentCmd' },
                { label: 'Ràng buộc [C]', key: 'c', command: 'AssemblyPlaceConstraintCmd' },
                { label: 'Joint [J]', key: 'j', command: 'AssemblyPlaceJointCmd' },
                { label: 'Di chuyển', key: 'v', command: 'AssemblyMoveComponentCmd' },
                { label: 'Xoay chi tiết', key: 'g', command: 'AssemblyRotateComponentCmd' },
                { label: 'Pattern', key: 't', command: 'AssemblyPatternComponentCmd' },
                { label: 'Mirror', key: 'n', command: 'AssemblyMirrorComponentCmd' },
                { label: 'Đo · Measure', key: 'm', command: 'AppMeasureDistanceCmd' },
                { label: 'Fit View', key: 'f6', command: 'AppZoomAllCmd' },
                { label: 'Content Center', key: '', command: 'AssemblyPlaceContentCenterCmd' },
                { label: 'Assemble', key: '', command: 'AssemblyAssembleCmd' },
                { label: 'Copy chi tiết', key: '', command: 'AssemblyCopyComponentsCmd' },
                { label: 'Thay thế', key: '', command: 'AssemblyReplaceComponentCmd' },
                { label: 'Cố định · Ground', key: '', command: 'AssemblyGroundCmd' },
                { label: 'Work Plane', key: ']', command: 'PartWorkPlaneCmd' },
                { label: 'Mặt cắt · Section', key: '', command: 'AppHalfSectionViewCmd' },
                { label: 'BOM · Bảng kê', key: '', command: 'AssemblyBillOfMaterialsCmd' },
                { label: 'Undo', key: 'ctrl+z', command: 'key:ctrl+z' }
            ]
        },
        'inventor:drawing': {
            name: 'Inventor · Drawing',
            items: [
                { label: 'Kích thước [D]', key: 'd', command: 'DrawingGeneralDimensionCmd' },
                { label: 'Hình chiếu', key: 'p', command: 'DrawingProjectedViewCmd' },
                { label: 'Mặt cắt', key: 's', command: 'DrawingSectionViewCmd' },
                { label: 'Trích chi tiết', key: 'l', command: 'DrawingDetailViewCmd' },
                { label: 'Centerline', key: 'c', command: 'DrawingCenterlineCmd' },
                { label: 'Text [T]', key: 't', command: 'DrawingTextCmd' },
                { label: 'Đo · Measure', key: 'm', command: 'AppMeasureDistanceCmd' },
                { label: 'Zoom Fit', key: 'home', command: 'AppZoomAllCmd' },
                { label: 'Undo', key: 'ctrl+z', command: 'key:ctrl+z' },
                { label: 'Hình chiếu chính', key: '', command: 'DrawingBaseViewCmd' },
                { label: 'Chiếu phụ · Aux', key: '', command: 'DrawingAuxiliaryViewCmd' },
                { label: 'Cắt trích · Break', key: '', command: 'DrawingBreakOutViewCmd' },
                { label: 'Kt Gốc', key: '', command: 'DrawingBaselineDimensionCmd' },
                { label: 'Kt Nối tiếp', key: '', command: 'DrawingChainDimensionCmd' },
                { label: 'Dấu tâm · Mark', key: '', command: 'DrawingCenterMarkCmd' },
                { label: 'Leader Text', key: '', command: 'DrawingLeaderTextCmd' },
                { label: 'Balloon', key: '', command: 'DrawingBalloonCmd' },
                { label: 'Parts List', key: '', command: 'DrawingPartsListCmd' }
            ]
        },
        'inventor:cmd': {
            name: 'Inventor · Đang lệnh',
            items: [
                { label: 'Xác nhận · Enter', key: 'enter', command: 'key:enter' },
                { label: 'Hủy lệnh · Esc', key: 'esc', command: 'key:esc' },
                { label: 'Ô tiếp · Tab', key: 'tab', command: 'key:tab' },
                { label: 'Đo · Measure', key: 'm', command: 'AppMeasureDistanceCmd' },
                { label: 'Look At', key: 'pageup', command: 'AppLookAtCmd' },
                { label: 'Zoom Fit', key: 'home', command: 'AppZoomAllCmd' },
                { label: 'Home [F6]', key: 'f6', command: 'key:f6' },
                { label: 'Undo', key: 'ctrl+z', command: 'key:ctrl+z' },
                { label: 'Redo', key: 'ctrl+y', command: 'key:ctrl+y' }
            ]
        },
        'cad:autocad': {
            name: 'AutoCAD (+Space tự nhận)',
            items: [
                { label: 'Line [L]', command: 'cad:l', kind: 'cad' },
                { label: 'Polyline [PL]', command: 'cad:pl', kind: 'cad' },
                { label: 'Circle [C]', command: 'cad:c', kind: 'cad' },
                { label: 'Rect [REC]', command: 'cad:rec', kind: 'cad' },
                { label: 'Arc [A]', command: 'cad:a', kind: 'cad' },
                { label: 'Polygon [POL]', command: 'cad:pol', kind: 'cad' },
                { label: 'Spline [SPL]', command: 'cad:spl', kind: 'cad' },
                { label: 'Hatch [H]', command: 'cad:h', kind: 'cad' },
                { label: 'Trim [TR]', command: 'cad:tr', kind: 'cad' },
                { label: 'Extend [EX]', command: 'cad:ex', kind: 'cad' },
                { label: 'Offset [O]', command: 'cad:o', kind: 'cad' },
                { label: 'Mirror [MI]', command: 'cad:mi', kind: 'cad' },
                { label: 'Copy [CO]', command: 'cad:co', kind: 'cad' },
                { label: 'Move [M]', command: 'cad:m', kind: 'cad' },
                { label: 'Rotate [RO]', command: 'cad:ro', kind: 'cad' },
                { label: 'Scale [SC]', command: 'cad:sc', kind: 'cad' },
                { label: 'Fillet [F]', command: 'cad:f', kind: 'cad' },
                { label: 'Chamfer [CHA]', command: 'cad:cha', kind: 'cad' },
                { label: 'Join [J]', command: 'cad:j', kind: 'cad' },
                { label: 'Explode [X]', command: 'cad:x', kind: 'cad' },
                { label: 'Erase [E]', command: 'cad:e', kind: 'cad' },
                { label: 'Dim Linear [DLI]', command: 'cad:dli', kind: 'cad' },
                { label: 'Dim Align [DAL]', command: 'cad:dal', kind: 'cad' },
                { label: 'MatchProp [MA]', command: 'cad:ma', kind: 'cad' },
                { label: 'Zoom Ext [Z+E]', command: 'cad:z;e', kind: 'cad' },
                { label: 'Undo', command: 'key:ctrl+z', key: 'ctrl+z' },
                { label: 'ESC', command: 'key:esc', key: 'esc' }
            ]
        },
        'cad:revit': {
            name: 'Autodesk Revit (Chuỗi 2 phím chuẩn)',
            items: [
                { label: 'Wall [WA]', command: 'seq:wa', kind: 'seq' },
                { label: 'Door [DR]', command: 'seq:dr', kind: 'seq' },
                { label: 'Window [WN]', command: 'seq:wn', kind: 'seq' },
                { label: 'Move [MV]', command: 'seq:mv', kind: 'seq' },
                { label: 'Copy [CO]', command: 'seq:co', kind: 'seq' },
                { label: 'Rotate [RO]', command: 'seq:ro', kind: 'seq' },
                { label: 'Trim/Ext [TR]', command: 'seq:tr', kind: 'seq' },
                { label: 'Align [AL]', command: 'seq:al', kind: 'seq' },
                { label: 'Offset [OF]', command: 'seq:of', kind: 'seq' },
                { label: 'Dim Align [DI]', command: 'seq:di', kind: 'seq' },
                { label: 'Detail Line [DL]', command: 'seq:dl', kind: 'seq' },
                { label: 'Zoom Fit [ZF]', command: 'seq:zf', kind: 'seq' },
                { label: 'Properties [PP]', command: 'seq:pp', kind: 'seq' },
                { label: 'Undo', command: 'key:ctrl+z', key: 'ctrl+z' },
                { label: 'ESC', command: 'key:esc', key: 'esc' }
            ]
        },
        'cad:rhino': {
            name: 'Rhino 3D (+Space tự nhận)',
            items: [
                { label: 'Line [Line]', command: 'cad:line', kind: 'cad' },
                { label: 'Polyline', command: 'cad:polyline', kind: 'cad' },
                { label: 'Circle', command: 'cad:circle', kind: 'cad' },
                { label: 'Trim', command: 'cad:trim', kind: 'cad' },
                { label: 'Split', command: 'cad:split', kind: 'cad' },
                { label: 'Join', command: 'cad:join', kind: 'cad' },
                { label: 'Offset', command: 'cad:offset', kind: 'cad' },
                { label: 'ExtrudeCrv', command: 'cad:extrudecrv', kind: 'cad' },
                { label: 'BooleanUnion', command: 'cad:booleanunion', kind: 'cad' },
                { label: 'FilletEdge', command: 'cad:filletedge', kind: 'cad' },
                { label: 'Move', command: 'cad:move', kind: 'cad' },
                { label: 'Rotate', command: 'cad:rotate', kind: 'cad' },
                { label: 'Zoom Fit', command: 'key:ctrl+shift+e', key: 'ctrl+shift+e' },
                { label: 'Undo', command: 'key:ctrl+z', key: 'ctrl+z' },
                { label: 'ESC', command: 'key:esc', key: 'esc' }
            ]
        },
        'cad:solidworks': {
            name: 'SolidWorks',
            items: [
                { label: 'Sketch [S]', key: 's' },
                { label: 'Extrude Boss', key: 'ctrl+e' },
                { label: 'Fillet', key: 'f' },
                { label: 'Chamfer', key: 'c' },
                { label: 'Normal To', key: 'ctrl+8' },
                { label: 'Isometric', key: 'ctrl+7' },
                { label: 'Measure', key: 'm' },
                { label: 'Fit [F]', key: 'f' },
                { label: 'Undo', key: 'ctrl+z' },
                { label: 'Line [L]', key: 'l' },
                { label: 'Dimension [D]', key: 'd' },
                { label: 'Save', key: 'ctrl+s' },
                { label: 'Redo', key: 'ctrl+y' },
                { label: 'Xác nhận', key: 'enter' },
                { label: 'Hủy · Esc', key: 'esc' }
            ]
        },
        'cad:blender': {
            name: 'Blender 3D',
            items: [
                { label: 'Grab [G]', key: 'g' },
                { label: 'Rotate [R]', key: 'r' },
                { label: 'Scale [S]', key: 's' },
                { label: 'Extrude [E]', key: 'e' },
                { label: 'Edit [Tab]', key: 'tab' },
                { label: 'Loop Cut', key: 'ctrl+r' },
                { label: 'Bevel', key: 'ctrl+b' },
                { label: 'Inset [I]', key: 'i' },
                { label: 'Undo', key: 'ctrl+z' },
                { label: 'Add [Shift+A]', key: 'shift+a' },
                { label: 'Front [1]', key: 'numpad_1' },
                { label: 'Right [3]', key: 'numpad_3' },
                { label: 'Top [7]', key: 'numpad_7' },
                { label: 'Camera [0]', key: 'numpad_0' },
                { label: 'Focus [.]', key: 'numpad_decimal' },
                { label: 'Wireframe [Z]', key: 'z' },
                { label: 'Delete [X]', key: 'x' },
                { label: 'Save', key: 'ctrl+s' }
            ]
        },
        'cad:fusion360': {
            name: 'Fusion 360',
            items: [
                { label: 'Sketch', key: 's' },
                { label: 'Extrude [E]', key: 'e' },
                { label: 'Fillet [F]', key: 'f' },
                { label: 'Chamfer', key: 'c' },
                { label: 'Hole [H]', key: 'h' },
                { label: 'Press/Pull [Q]', key: 'q' },
                { label: 'Move [M]', key: 'm' },
                { label: 'Measure [I]', key: 'i' },
                { label: 'Home [F6]', key: 'f6' },
                { label: 'Line [L]', key: 'l' },
                { label: 'Rect [R]', key: 'r' },
                { label: 'Circle [C]', key: 'c' },
                { label: 'Dim [D]', key: 'd' },
                { label: 'Trim [T]', key: 't' },
                { label: 'Joint [J]', key: 'j' },
                { label: 'Undo', key: 'ctrl+z' },
                { label: 'Redo', key: 'ctrl+y' },
                { label: 'Esc', key: 'esc' }
            ]
        },
        'cad:browser': {
            name: 'Trình duyệt Web',
            items: [
                { label: 'Tab mới', key: 'ctrl+t' },
                { label: 'Đóng Tab', key: 'ctrl+w' },
                { label: 'Mở lại Tab', key: 'ctrl+shift+t' },
                { label: 'Tab kế tiếp', key: 'ctrl+tab' },
                { label: 'Tải lại [F5]', key: 'f5' },
                { label: 'Quay lại', key: 'alt+left' },
                { label: 'Tiến tới', key: 'alt+right' },
                { label: 'Tìm [Ctrl+F]', key: 'ctrl+f' },
                { label: 'Địa chỉ [Ctrl+L]', key: 'ctrl+l' },
                { label: 'Zoom In [+]', key: 'ctrl+=' },
                { label: 'Zoom Out [-]', key: 'ctrl+-' },
                { label: 'Zoom 100%', key: 'ctrl+0' },
                { label: 'Bookmark [D]', key: 'ctrl+d' },
                { label: 'Lịch sử [H]', key: 'ctrl+h' },
                { label: 'DevTools [F12]', key: 'f12' },
                { label: 'Toàn màn [F11]', key: 'f11' },
                { label: 'In [Ctrl+P]', key: 'ctrl+p' },
                { label: 'ESC', key: 'esc' }
            ]
        },
        'cad:explorer': {
            name: 'File Explorer',
            items: [
                { label: 'Thư mục mới', key: 'ctrl+shift+n' },
                { label: 'Đổi tên [F2]', key: 'f2' },
                { label: 'Sao chép', key: 'ctrl+c' },
                { label: 'Cắt [Ctrl+X]', key: 'ctrl+x' },
                { label: 'Dán [Ctrl+V]', key: 'ctrl+v' },
                { label: 'Lên 1 cấp', key: 'alt+up' },
                { label: 'Quay lại', key: 'alt+left' },
                { label: 'Tìm [Ctrl+F]', key: 'ctrl+f' },
                { label: 'Xóa [Del]', key: 'delete' },
                { label: 'Chọn tất [Ctrl+A]', key: 'ctrl+a' },
                { label: 'Thuộc tính', key: 'alt+enter' },
                { label: 'Thanh địa chỉ', key: 'alt+d' },
                { label: 'Tải lại [F5]', key: 'f5' },
                { label: 'Hoàn tác', key: 'ctrl+z' },
                { label: 'Mở · Enter', key: 'enter' }
            ]
        },
        'cad:office': {
            name: 'Văn phòng · Office/PDF',
            items: [
                { label: 'Lưu [Ctrl+S]', key: 'ctrl+s' },
                { label: 'Sao chép', key: 'ctrl+c' },
                { label: 'Dán [Ctrl+V]', key: 'ctrl+v' },
                { label: 'Cắt [Ctrl+X]', key: 'ctrl+x' },
                { label: 'Hoàn tác', key: 'ctrl+z' },
                { label: 'Làm lại', key: 'ctrl+y' },
                { label: 'Tìm [Ctrl+F]', key: 'ctrl+f' },
                { label: 'Thay thế [H]', key: 'ctrl+h' },
                { label: 'In [Ctrl+P]', key: 'ctrl+p' },
                { label: 'In đậm [B]', key: 'ctrl+b' },
                { label: 'In nghiêng [I]', key: 'ctrl+i' },
                { label: 'Chọn tất [A]', key: 'ctrl+a' },
                { label: 'Zoom In [+]', key: 'ctrl+=' },
                { label: 'Zoom Out [-]', key: 'ctrl+-' },
                { label: 'Enter', key: 'enter' }
            ]
        },
        'cad:vscode': {
            name: 'Lập trình · Code',
            items: [
                { label: 'Tìm File [P]', key: 'ctrl+p' },
                { label: 'Bảng lệnh [Shift+P]', key: 'ctrl+shift+p' },
                { label: 'Tìm kiếm [F]', key: 'ctrl+f' },
                { label: 'Tìm toàn bộ', key: 'ctrl+shift+f' },
                { label: 'Terminal [Ctrl+`]', key: 'ctrl+`' },
                { label: 'Format Code', key: 'shift+alt+f' },
                { label: 'Comment [Ctrl+/]', key: 'ctrl+/' },
                { label: 'Lưu [Ctrl+S]', key: 'ctrl+s' },
                { label: 'Hoàn tác', key: 'ctrl+z' },
                { label: 'Làm lại', key: 'ctrl+y' },
                { label: 'Đóng File [W]', key: 'ctrl+w' },
                { label: 'Go to Def [F12]', key: 'f12' },
                { label: 'Run [F5]', key: 'f5' },
                { label: 'Chia cửa sổ', key: 'ctrl+\\' },
                { label: 'ESC', key: 'esc' }
            ]
        },
        'cad:general': {
            name: 'Windows / Chung',
            items: [
                { label: 'Đổi cửa sổ', key: 'alt+tab' },
                { label: 'Sao chép', key: 'ctrl+c' },
                { label: 'Dán [Ctrl+V]', key: 'ctrl+v' },
                { label: 'Cắt [Ctrl+X]', key: 'ctrl+x' },
                { label: 'Hoàn tác', key: 'ctrl+z' },
                { label: 'Làm lại', key: 'ctrl+y' },
                { label: 'Chụp màn hình', key: 'win+shift+s' },
                { label: 'Desktop [Win+D]', key: 'win+d' },
                { label: 'Tìm [Win+S]', key: 'win+s' },
                { label: 'Chọn tất [A]', key: 'ctrl+a' },
                { label: 'Lưu [Ctrl+S]', key: 'ctrl+s' },
                { label: 'Enter', key: 'enter' },
                { label: 'Hủy · Esc', key: 'esc' },
                { label: 'Xóa [Del]', key: 'delete' },
                { label: 'Đóng App', key: 'alt+f4' }
            ]
        }
    };
    const CAD_COMMAND_CATALOG = [
        { group: 'Part 3D (Khối & Cạnh)', items: [
            { label: 'Tạo Sketch', command: 'PartSketch2DCmd', key: 's' },
            { label: 'Đùn · Extrude', command: 'PartExtrudeCmd', key: 'e' },
            { label: 'Bo cạnh · Fillet', command: 'PartFilletCmd', key: 'f' },
            { label: 'Vát cạnh · Chamfer', command: 'PartChamferCmd', key: 'ctrl+shift+k' },
            { label: 'Xoay · Revolve', command: 'PartRevolveCmd', key: 'r' },
            { label: 'Tạo lỗ · Hole', command: 'PartHoleCmd', key: 'h' },
            { label: 'Vỏ · Shell', command: 'PartShellCmd', key: 'k' },
            { label: 'Sweep', command: 'PartSweepCmd', key: 'ctrl+shift+s' },
            { label: 'Loft', command: 'PartLoftCmd', key: 'ctrl+shift+l' },
            { label: 'Coil · Lò xo', command: 'PartCoilCmd', key: '' },
            { label: 'Gân · Rib', command: 'PartRibCmd', key: '' },
            { label: 'Work Plane', command: 'PartWorkPlaneCmd', key: ']' },
            { label: 'Work Axis', command: 'PartWorkAxisCmd', key: '/' },
            { label: 'Mirror Feature', command: 'PartMirrorFeatureCmd', key: 'ctrl+shift+m' },
            { label: 'Pattern Tròn', command: 'PartCircularPatternCmd', key: 'ctrl+shift+o' },
            { label: 'Pattern Vuông', command: 'PartRectangularPatternCmd', key: 'ctrl+shift+r' }
        ]},
        { group: 'Sketch 2D / 3D (Vẽ phác)', items: [
            { label: 'Line [L]', command: 'SketchLineCmd', key: 'l' },
            { label: 'Hình CN', command: 'SketchTwoPointRectangleCmd', key: 'r' },
            { label: 'Đường tròn', command: 'SketchCircleCenterPointCmd', key: 'c' },
            { label: 'Cung · Arc', command: 'SketchThreePointArcCmd', key: 'a' },
            { label: 'Slot · Rãnh', command: 'SketchSlotCenterToCenterCmd', key: '' },
            { label: 'Đa giác', command: 'SketchPolygonCmd', key: '' },
            { label: 'Spline', command: 'SketchSplineCmd', key: '' },
            { label: 'Kích thước [D]', command: 'SketchGeneralDimensionCmd', key: 'd' },
            { label: 'Trim [X]', command: 'SketchTrimCmd', key: 'x' },
            { label: 'Extend', command: 'SketchExtendCmd', key: '' },
            { label: 'Offset', command: 'SketchOffsetCmd', key: 'o' },
            { label: 'Bo góc 2D', command: 'SketchFilletCmd', key: '' },
            { label: 'Project', command: 'SketchProjectGeometryCmd', key: '' },
            { label: 'Mirror Sketch', command: 'SketchMirrorCmd', key: '' },
            { label: 'Nét tâm', command: 'SketchConstructionCmd', key: '' },
            { label: 'Xong Sketch', command: 'AppFinishSketchCmd', key: 's' }
        ]},
        { group: 'Sheet Metal · Assembly · Drawing', items: [
            { label: 'Flange', command: 'SheetMetalFlangeCmd', key: '' },
            { label: 'Tấm phẳng · Face', command: 'SheetMetalFaceCmd', key: '' },
            { label: 'Unfold · Duỗi', command: 'SheetMetalUnfoldCmd', key: '' },
            { label: 'Chèn chi tiết', command: 'AssemblyPlaceComponentCmd', key: 'p' },
            { label: 'Ràng buộc [C]', command: 'AssemblyPlaceConstraintCmd', key: 'c' },
            { label: 'Joint [J]', command: 'AssemblyPlaceJointCmd', key: 'j' },
            { label: 'Di chuyển', command: 'AssemblyMoveComponentCmd', key: 'v' },
            { label: 'Hình chiếu', command: 'DrawingProjectedViewCmd', key: '' },
            { label: 'Mặt cắt', command: 'DrawingSectionViewCmd', key: '' },
            { label: 'Trích chi tiết', command: 'DrawingDetailViewCmd', key: '' }
        ]},
        { group: 'AutoCAD / CAD CLI (Tự bấm Space cuối lệnh)', items: [
            { label: 'Line [L]', command: 'cad:l', key: '' },
            { label: 'Polyline [PL]', command: 'cad:pl', key: '' },
            { label: 'Circle [C]', command: 'cad:c', key: '' },
            { label: 'Rect [REC]', command: 'cad:rec', key: '' },
            { label: 'Arc [A]', command: 'cad:a', key: '' },
            { label: 'Hatch [H]', command: 'cad:h', key: '' },
            { label: 'Trim [TR]', command: 'cad:tr', key: '' },
            { label: 'Extend [EX]', command: 'cad:ex', key: '' },
            { label: 'Offset [O]', command: 'cad:o', key: '' },
            { label: 'Mirror [MI]', command: 'cad:mi', key: '' },
            { label: 'Copy [CO]', command: 'cad:co', key: '' },
            { label: 'Move [M]', command: 'cad:m', key: '' },
            { label: 'Rotate [RO]', command: 'cad:ro', key: '' },
            { label: 'Scale [SC]', command: 'cad:sc', key: '' },
            { label: 'Fillet [F]', command: 'cad:f', key: '' },
            { label: 'Chamfer [CHA]', command: 'cad:cha', key: '' },
            { label: 'Dim Linear [DLI]', command: 'cad:dli', key: '' },
            { label: 'Dim Align [DAL]', command: 'cad:dal', key: '' },
            { label: 'Dim Radius [DRA]', command: 'cad:dra', key: '' },
            { label: 'MatchProp [MA]', command: 'cad:ma', key: '' },
            { label: 'Layer [LA]', command: 'cad:la', key: '' },
            { label: 'Purge [PU]', command: 'cad:pu', key: '' },
            { label: 'Zoom Ext [Z+E]', command: 'cad:z;e', key: '' }
        ]},
        { group: 'Xem · Hệ thống · Ứng dụng Windows', items: [
            { label: 'Đo · Measure', command: 'AppMeasureDistanceCmd', key: 'm' },
            { label: 'Nhìn vuông góc', command: 'AppLookAtCmd', key: 'pageup' },
            { label: 'Zoom Fit', command: 'AppZoomAllCmd', key: 'home' },
            { label: 'Home [F6]', command: 'key:f6', key: 'f6' },
            { label: 'Xác nhận · Enter', command: 'key:enter', key: 'enter' },
            { label: 'Hủy · Esc', command: 'key:esc', key: 'esc' },
            { label: 'Sao chép [Ctrl+C]', command: 'key:ctrl+c', key: 'ctrl+c' },
            { label: 'Dán [Ctrl+V]', command: 'key:ctrl+v', key: 'ctrl+v' },
            { label: 'Lưu [Ctrl+S]', command: 'key:ctrl+s', key: 'ctrl+s' },
            { label: 'Tìm [Ctrl+F]', command: 'key:ctrl+f', key: 'ctrl+f' },
            { label: 'Xóa [Del]', command: 'key:delete', key: 'delete' },
            { label: 'Undo', command: 'key:ctrl+z', key: 'ctrl+z' },
            { label: 'Redo', command: 'key:ctrl+y', key: 'ctrl+y' }
        ]}
    ];
    function getCadAppIconSvg(profId) {
        const p = String(profId || 'general').toLowerCase();
        if (p === 'inventor') return '<svg viewBox="0 0 32 32"><defs><linearGradient id="invG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#ea580c"/></linearGradient></defs><rect x="2" y="2" width="28" height="28" rx="7" fill="url(#invG)"/><path d="M11 8h10v3h-3.4v10H21v3H11v-3h3.4V11H11V8z" fill="#fff"/></svg>';
        if (p === 'solidworks') return '<svg viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="7" fill="#dc2626"/><text x="16" y="21" text-anchor="middle" fill="#fff" font-family="Arial" font-weight="900" font-size="13">SW</text></svg>';
        if (p === 'autocad') return '<svg viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="7" fill="#b91c1c"/><path d="M16 6l8 19h-3.6l-1.5-4h-5.8l-1.5 4H8L16 6zm-1.8 11.8h3.6L16 12.6l-1.8 5.2z" fill="#fef2f2"/></svg>';
        if (p === 'fusion' || p === 'fusion360') return '<svg viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="7" fill="#ea580c"/><text x="16" y="21" text-anchor="middle" fill="#fff" font-family="Arial" font-weight="900" font-size="15">F</text></svg>';
        if (p === 'blender') return '<svg viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="7" fill="#0284c7"/><circle cx="16" cy="17" r="7" fill="#f97316"/><circle cx="16" cy="17" r="3" fill="#fff"/><path d="M8 11l8 2" stroke="#f97316" stroke-width="3" stroke-linecap="round"/></svg>';
        if (p === 'revit') return '<svg viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="7" fill="#2563eb"/><text x="16" y="22" text-anchor="middle" fill="#fff" font-family="Arial" font-weight="900" font-size="16">R</text></svg>';
        if (p === 'browser') return '<svg viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="7" fill="#0369a1"/><circle cx="16" cy="16" r="8" fill="none" stroke="#38bdf8" stroke-width="2"/><ellipse cx="16" cy="16" rx="3.8" ry="8" fill="none" stroke="#bae6fd" stroke-width="1.6"/><path d="M8.5 16h15" stroke="#bae6fd" stroke-width="1.6"/></svg>';
        if (p === 'explorer') return '<svg viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="7" fill="#b45309"/><path d="M7 10a2 2 0 0 1 2-2h4.5l2 2H23a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10z" fill="#fde047"/></svg>';
        if (p === 'office') return '<svg viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="7" fill="#1d4ed8"/><text x="16" y="21" text-anchor="middle" fill="#fff" font-family="Arial" font-weight="900" font-size="12">DOC</text></svg>';
        if (p === 'vscode') return '<svg viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="7" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/><path d="M12 11l-4 5 4 5M20 11l4 5-4 5M17 10l-2 12" stroke="#38bdf8" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
        return '<svg viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="7" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/><path d="M10 11a2 2 0 1 1 2 2h8a2 2 0 1 1-2 2v6a2 2 0 1 1-2-2v-6h-4v6a2 2 0 1 1-2-2v-6z" fill="#38bdf8"/></svg>';
    }
    function isInventorSelectTool(cmd) {
        const c = String(cmd || '').trim().toLowerCase();
        if (!c) return false;
        return c === 'select' || /^(appselect|assemblyselect|drawingselect|sketchselect)/.test(c) || c.endsWith('selectcmd');
    }
    function resolveQuickpadEnv(prof, ctx, cmdCtx, titleStr) {
        const pid = (prof && prof.id) || 'general';
        if (pid === 'inventor') {
            if (ctx && ctx.app === 'inventor' && ctx.available) {
                const envLow = String(ctx.env || '').toLowerCase();
                if (ctx.sketchMode === 'sketch2d' || ctx.sketchMode === 'sketch3d' || envLow.includes('sketch')) {
                    return 'inventor:sketch';
                }
                if (ctx.command && !isInventorSelectTool(ctx.command)) {
                    return 'inventor:cmd';
                }
                if (ctx.docType === 'assembly' || envLow.includes('assembly')) {
                    return 'inventor:assembly';
                }
                if (ctx.docType === 'drawing' || envLow.includes('drawing')) {
                    return 'inventor:drawing';
                }
                if (envLow.includes('sheetmetal') || envLow.includes('mbx')) {
                    return 'inventor:sheetmetal';
                }
                return 'inventor:part';
            }
            const hint = `${cmdCtx || ''} ${titleStr || ''}`.toLowerCase();
            if (hint.includes('sketch')) return 'inventor:sketch';
            if (/sheet\s*metal|flange/.test(hint)) return 'inventor:sheetmetal';
            if (/\.iam\b|assembly/.test(hint)) return 'inventor:assembly';
            if (/\.idw\b|\.dwg\b|drawing/.test(hint)) return 'inventor:drawing';
            return 'inventor:part';
        }
        return 'cad:' + pid;
    }
    function getDefaultEnvButtons(envKey, baseMacros, prof) {
        const def = QUICKPAD_ENV_DEFS[envKey];
        const out = [];
        const seen = new Set();
        const MAX_CMDS = 27;
        const pushUnique = (item) => {
            if (!item || !item.label || out.length >= MAX_CMDS) return;
            const sig = String(item.command || item.key || item.label).trim().toLowerCase().replace(/^key:/, '');
            if (seen.has(sig)) return;
            seen.add(sig);
            out.push(item);
        };
        const isCleanContext = !!(selectionContext && selectionContext.app === (prof && prof.id) && selectionContext.available);
        if (baseMacros && baseMacros.length && (isCleanContext || envKey !== 'inventor:part')) {
            baseMacros.forEach(pushUnique);
        }
        if (def && def.items) {
            def.items.forEach(pushUnique);
        }
        (prof && prof.macros ? prof.macros : []).forEach(pushUnique);
        if (String(envKey || '').startsWith('inventor:')) {
            CAD_COMMAND_CATALOG[3].items.forEach(pushUnique);
        } else if (out.length < 9) {
            [
                { label: 'Sao chép', key: 'ctrl+c', command: 'key:ctrl+c' },
                { label: 'Dán [Ctrl+V]', key: 'ctrl+v', command: 'key:ctrl+v' },
                { label: 'Hoàn tác', key: 'ctrl+z', command: 'key:ctrl+z' },
                { label: 'Làm lại', key: 'ctrl+y', command: 'key:ctrl+y' },
                { label: 'Xác nhận · Enter', key: 'enter', command: 'key:enter' },
                { label: 'Hủy · Esc', key: 'esc', command: 'key:esc' }
            ].forEach(pushUnique);
        }
        return out;
    }
    function buildQuickpadButtons(primaryList, prof, envKey) {
        const key = envKey || resolveQuickpadEnv(prof, selectionContext, commandContext, lastDetectedTitle);
        const defaults = getDefaultEnvButtons(key, primaryList, prof);
        const allOv = (config && config.quickpadOverrides && typeof config.quickpadOverrides === 'object') ? config.quickpadOverrides : {};
        const envOv = Array.isArray(allOv[key]) ? allOv[key] : [];
        const count = Math.max(9, defaults.length);
        const out = [];
        for (let i = 0; i < count; i++) {
            const custom = envOv[i];
            if (custom && custom.label && (custom.command || custom.key || (Array.isArray(custom.steps) && custom.steps.length))) {
                out.push({ ...custom, custom: true });
            } else if (defaults[i]) {
                out.push(defaults[i]);
            } else {
                out.push({ label: 'Hủy · Esc', key: 'esc', command: 'key:esc' });
            }
        }
        return out;
    }
    const ORBIT_CUSTOM_DEFAULTS = {
        inventor: [
            { label: 'Home [F6]', key: 'f6', command: 'key:f6', kind: 'func' },
            { label: 'Nhìn thẳng', key: 'pageup', command: 'AppLookAtCmd', kind: 'func' },
            { label: 'Zoom Fit', key: 'home', command: 'AppZoomAllCmd', kind: 'func' },
            { label: 'Tạo Sketch', key: 's', command: 'PartSketch2DCmd', kind: 'func' },
            { label: 'Đùn · Extrude', key: 'e', command: 'PartExtrudeCmd', kind: 'func' },
            { label: 'Hoàn tác', key: 'ctrl+z', command: 'key:ctrl+z', kind: 'combo' },
            { label: 'Xác nhận', key: 'enter', command: 'key:enter', kind: 'func' },
            { label: 'Hủy · Esc', key: 'esc', command: 'key:esc', kind: 'func' }
        ],
        autocad: [
            { label: 'Zoom Extents', command: 'cad:z;e', kind: 'cad' },
            { label: 'Line [L]', command: 'cad:l', kind: 'cad' },
            { label: 'Trim [TR]', command: 'cad:tr', kind: 'cad' },
            { label: 'Offset [O]', command: 'cad:o', kind: 'cad' },
            { label: 'Hoàn tác', key: 'ctrl+z', command: 'key:ctrl+z', kind: 'combo' },
            { label: 'Enter', key: 'enter', command: 'key:enter', kind: 'func' },
            { label: 'ESC', key: 'esc', command: 'key:esc', kind: 'func' }
        ]
    };
    function getOrbitMacrosForProfile(baseMacros, prof, envKey) {
        if (config.orbitMacroSource === 'quickpad') {
            return buildQuickpadButtons(baseMacros, prof, envKey).slice(0, 9);
        }
        const pid = (prof && prof.id) || 'general';
        const orbitKey = 'orbit:' + pid;
        const defaults = ORBIT_CUSTOM_DEFAULTS[pid]
            || (prof && prof.macros && prof.macros.length ? prof.macros.map(m => ({ ...m, kind: (m.key && m.key.includes('+')) ? 'combo' : 'func', command: m.command || ('key:' + m.key) })) : [])
            .concat([
                { label: 'Zoom Fit', key: (prof && prof.fitKey) || 'f6', command: 'key:' + ((prof && prof.fitKey) || 'f6'), kind: 'func' },
                { label: 'Hoàn tác', key: 'ctrl+z', command: 'key:ctrl+z', kind: 'combo' },
                { label: 'Hủy · Esc', key: 'esc', command: 'key:esc', kind: 'func' }
            ]);
        const uniqueDefs = [];
        const seen = new Set();
        defaults.forEach(item => {
            const sig = String(item.command || item.key || item.label).toLowerCase();
            if (!seen.has(sig) && uniqueDefs.length < 8) { seen.add(sig); uniqueDefs.push(item); }
        });
        const allOv = (config && config.orbitCustomMacros && typeof config.orbitCustomMacros === 'object') ? config.orbitCustomMacros : {};
        const ov = Array.isArray(allOv[orbitKey]) ? allOv[orbitKey] : [];
        const count = Math.max(6, uniqueDefs.length);
        const out = [];
        for (let i = 0; i < count; i++) {
            const c = ov[i];
            if (c && c.label && (c.command || c.key || (Array.isArray(c.steps) && c.steps.length))) {
                out.push({ ...c, custom: true });
            } else if (uniqueDefs[i]) {
                out.push(uniqueDefs[i]);
            }
        }
        return out;
    }
    async function runMacroSequence(steps) {
        if (!Array.isArray(steps) || !steps.length) return;
        for (const step of steps) {
            if (!step) continue;
            if (step.type === 'delay') {
                await new Promise(r => setTimeout(r, Math.min(5000, Math.max(10, Number(step.ms) || 60))));
            } else if (step.type === 'cad' && step.value) {
                sendJson({ type: 'cad_cli', value: step.value, submit: step.submit || 'space', skipAi: true });
                await new Promise(r => setTimeout(r, 55));
            } else if (step.type === 'seq' && step.value) {
                const v = String(step.value).trim();
                sendJson({ type: 'key_press', value: v.toLowerCase().startsWith('seq:') ? v : ('seq:' + v), skipAi: true });
                await new Promise(r => setTimeout(r, 45));
            } else if (step.type === 'cmd' && step.value) {
                sendJson({ type: 'inventor_command', value: step.value, skipAi: true });
                await new Promise(r => setTimeout(r, 45));
            } else if (step.type === 'key' && step.value) {
                sendJson({ type: 'key_press', value: step.value, skipAi: true });
                await new Promise(r => setTimeout(r, 40));
            }
        }
    }
    const INVENTOR_CMD_KEY_MAP = {
        PartSketch2DCmd: 's',
        PartExtrudeCmd: 'e',
        PartFilletCmd: 'f',
        PartChamferCmd: 'ctrl+shift+k',
        PartRevolveCmd: 'r',
        PartHoleCmd: 'h',
        PartSweepCmd: 'ctrl+shift+s',
        PartLoftCmd: 'ctrl+shift+l',
        PartMirrorFeatureCmd: 'ctrl+shift+m',
        PartCircularPatternCmd: 'ctrl+shift+o',
        PartRectangularPatternCmd: 'ctrl+shift+r',
        PartWorkPlaneCmd: ']',
        PartWorkAxisCmd: '/',
        PartWorkPointCmd: '.',
        AppLookAtCmd: 'pageup',
        AppMeasureDistanceCmd: 'm',
        AppZoomAllCmd: 'home',
        SketchLineCmd: 'l',
        SketchTwoPointRectangleCmd: 'r',
        SketchCircleCenterPointCmd: 'c',
        SketchThreePointArcCmd: 'a',
        SketchGeneralDimensionCmd: 'd',
        SketchTrimCmd: 'x',
        SketchOffsetCmd: 'o',
        SketchProjectGeometryCmd: 'p',
        AssemblyPlaceComponentCmd: 'p',
        AssemblyPlaceConstraintCmd: 'c',
        AssemblyPlaceJointCmd: 'j',
        AssemblyMoveComponentCmd: 'v',
        AssemblyRotateComponentCmd: 'g',
        DrawingGeneralDimensionCmd: 'd',
        DrawingTextCmd: 't',
    };
    let pendingInventorCmdFallback = null;
    function resolveInventorFallbackKey(item) {
        if (!item) return '';
        const cmd = String(item.command || '').trim();
        if (cmd && INVENTOR_CMD_KEY_MAP[cmd]) return INVENTOR_CMD_KEY_MAP[cmd];
        const rawKey = String(item.key || '').trim().toLowerCase();
        if (!rawKey || rawKey === 'lookat') return '';
        return rawKey;
    }
    const TP_LAYOUT_HOLD_MS = 8000;
    const DEFAULT_TP_CAD_BAR_ITEMS = [
        { id: 'orbit', builtinId: 'btn-tp-cad-orbit', label: '🌀 Orbit', kind: 'hold', action: 'orbit', command: '', key: '', span: 2, visible: true },
        { id: 'pan', builtinId: 'btn-tp-cad-pan', label: '✋ Pan', kind: 'hold', action: 'pan', command: '', key: '', span: 2, visible: true },
        { id: 'fit', builtinId: 'btn-tp-cad-fit', label: 'Fit', icon: '🎯', kind: 'builtin_fit', command: '', key: '', span: 1, visible: true },
        { id: 'undo', builtinId: 'btn-tp-cad-undo', label: 'Undo', icon: '↩', kind: 'func', command: 'key:ctrl+z', key: 'ctrl+z', span: 1, visible: true },
        { id: 'esc', builtinId: 'btn-tp-cad-esc', label: 'ESC', icon: '', kind: 'builtin_esc', command: 'key:esc', key: 'esc', span: 1, visible: true },
        { id: 'enter', builtinId: 'btn-tp-cad-enter', label: 'Enter', icon: '↵', kind: 'func', command: 'key:enter', key: 'enter', span: 1, visible: true },
        { id: 'shift', builtinId: 'btn-tp-cad-shift', label: '⇧ Shift', kind: 'hold_shift', action: 'lshift', command: '', key: '', span: 2, visible: true },
    ];
    const DEFAULT_TP_INPUT_BAR_ITEMS = [
        { id: 'inp_voice', builtinId: 'drawer-btn-voice', label: 'Nói', icon: '🎙️', kind: 'builtin_voice', command: '', key: '', span: 1, visible: true },
        { id: 'inp_send', builtinId: 'drawer-btn-send', label: 'Gửi ↵', icon: '✨', kind: 'builtin_send', command: 'key:enter', key: 'enter', span: 1, visible: true },
        { id: 'inp_back', builtinId: 'drawer-btn-pc-back', label: 'Xóa PC', icon: '⌫', kind: 'builtin_back', command: 'key:backspace', key: 'backspace', span: 1, visible: true },
        { id: 'inp_clear', builtinId: 'drawer-btn-clear', label: 'Dọn ô', icon: '🧹', kind: 'builtin_clear', command: '', key: '', span: 1, visible: true },
        { id: 'inp_tab', builtinId: 'drawer-btn-tab', label: 'Tab', icon: '⇥', kind: 'func', command: 'key:tab', key: 'tab', span: 1, visible: true },
        { id: 'inp_esc', builtinId: 'drawer-btn-esc', label: 'ESC', icon: '⎋', kind: 'func', command: 'key:esc', key: 'esc', span: 1, visible: true },
    ];
    const TP_CADKEY_ICONS = ['⚡', '🌀', '✋', '🎯', '↩', '↪', '✏️', '📐', '🧊', '🔍', '💾', '🗑', '🔧', '🖱', '🔒'];
    const TP_CADKEY_MOD_HOLD_MAP = { ctrl: 'lctrl', shift: 'lshift', alt: 'lalt', win: 'lwin' };
    const TP_STANDALONE_MOD_VK = {
        ctrl: 'lctrl', control: 'lctrl', lctrl: 'lctrl', rctrl: 'rctrl',
        shift: 'lshift', lshift: 'lshift', rshift: 'rshift',
        alt: 'lalt', lalt: 'lalt', ralt: 'ralt',
        win: 'lwin', lwin: 'lwin', rwin: 'rwin',
    };
    const TP_CADKEY_KBD_GROUPS = [
        {
            title: '3D & Chuột đặc biệt',
            cols: 3,
            keys: [
                { lbl: '🌀 Orbit (Giữ)', icon: '🌀', kind: 'hold', action: 'orbit', cmd: 'orbit', span: 2 },
                { lbl: '✋ Pan (Giữ)', icon: '✋', kind: 'hold', action: 'pan', cmd: 'pan', span: 2 },
                { lbl: '⇧ Shift (Giữ)', icon: '🔒', kind: 'hold_key', key: 'lshift', cmd: 'lshift', span: 2 },
                { lbl: 'Ctrl (Giữ)', icon: '🔒', kind: 'hold_key', key: 'lctrl', cmd: 'lctrl' },
                { lbl: 'Alt (Giữ)', icon: '🔒', kind: 'hold_key', key: 'lalt', cmd: 'lalt' },
                { lbl: '🎯 Fit View', icon: '🎯', kind: 'builtin_fit', key: 'f6', cmd: 'f6' },
                { lbl: '🖱 Trái', icon: '🖱', kind: 'mouse', action: 'left_click', cmd: 'mouse:left' },
                { lbl: '🖱 Giữa', icon: '🖱', kind: 'mouse', action: 'middle_click', cmd: 'mouse:middle' },
                { lbl: '🖱 Phải', icon: '🖱', kind: 'mouse', action: 'right_click', cmd: 'mouse:right' },
            ],
        },
        {
            title: 'Hệ thống & Điều hướng',
            cols: 5,
            keys: [
                { lbl: 'ESC', key: 'esc' }, { lbl: 'Enter', key: 'enter' }, { lbl: 'Tab', key: 'tab' },
                { lbl: 'Space', key: 'space' }, { lbl: '⌫', key: 'backspace' },
                { lbl: 'Del', key: 'delete' }, { lbl: 'Home', key: 'home' }, { lbl: 'End', key: 'end' },
                { lbl: 'PgUp', key: 'pageup' }, { lbl: 'PgDn', key: 'pagedown' },
                { lbl: '↑', key: 'up' }, { lbl: '↓', key: 'down' }, { lbl: '←', key: 'left' },
                { lbl: '→', key: 'right' }, { lbl: 'PrtSc', key: 'printscreen' },
            ],
        },
        {
            title: 'Phím chức năng F1 – F12',
            cols: 6,
            keys: ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10', 'f11', 'f12'].map((k) => ({ lbl: k.toUpperCase(), key: k })),
        },
        {
            title: 'Chữ cái A – Z (kết hợp Ctrl / Shift / Alt phía trên)',
            cols: 6,
            keys: 'abcdefghijklmnopqrstuvwxyz'.split('').map((k) => ({ lbl: k.toUpperCase(), key: k })),
        },
        {
            title: 'Số & Ký tự CAD',
            cols: 6,
            keys: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '[', ']', '/', '.', '-', '='].map((k) => ({ lbl: k, key: k })),
        },
    ];
    const TP_CADKEY_PRESETS = [
        { label: '🌀 Orbit', cmd: 'orbit', span: 2 },
        { label: '✋ Pan', cmd: 'pan', span: 2 },
        { label: '⇧ Shift', cmd: 'lshift', span: 2 },
        { label: '🎯 Fit View', cmd: 'f6' },
        { label: '↩ Undo', cmd: 'ctrl+z' },
        { label: '↪ Redo', cmd: 'ctrl+y' },
        { label: '⎋ ESC', cmd: 'esc' },
        { label: '↵ Enter', cmd: 'enter' },
        { label: '⇥ Tab', cmd: 'tab' },
        { label: '🗑 Del', cmd: 'delete' },
        { label: 'Sketch [S]', cmd: 's' },
        { label: 'Extrude [E]', cmd: 'e' },
        { label: 'Fillet [F]', cmd: 'f' },
        { label: 'Chamfer', cmd: 'ctrl+shift+k' },
        { label: 'Revolve [R]', cmd: 'r' },
        { label: 'Hole [H]', cmd: 'h' },
        { label: 'LookAt [PgUp]', cmd: 'pageup' },
        { label: 'Measure [M]', cmd: 'm' },
        { label: 'Line [L]', cmd: 'l' },
        { label: 'Circle [C]', cmd: 'c' },
        { label: 'Dim [D]', cmd: 'd' },
        { label: 'Trim [X]', cmd: 'x' },
        { label: 'Save [Ctrl+S]', cmd: 'ctrl+s' },
        { label: 'Copy [Ctrl+C]', cmd: 'ctrl+c' },
        { label: 'Paste [Ctrl+V]', cmd: 'ctrl+v' },
    ];
    const TP_BLOCK_META = [
        { key: 'surface', id: 'tp-surface', label: 'Trackpad', minW: 22, minH: 22 },
        { key: 'wheel', id: 'tp-wheel', label: 'Cuộn', minW: 8, minH: 8 },
        { key: 'cadbar', id: 'tp-cad-bar', label: 'Thanh 3D', minW: 10, minH: 10 },
        { key: 'adapt', id: 'tp-adapt-deck', label: 'Bảng Lệnh', minW: 24, minH: 14 },
        { key: 'mouse', id: 'tp-mouse-bar', label: 'Chuột L/M/R', minW: 24, minH: 8 },
    ];
    const TP_OVERLAY_META = [
        { key: 'loupe', id: 'tp-loupe-wrap' },
        { key: 'toggles', id: 'tp-cad-toggle-wrap' },
        { key: 'fab', id: 'tp-corner-cad-pill' },
    ];
    const TP_LAYOUT_FALLBACKS = {
        portrait: {
            surface: { x: 0, y: 0, w: 83, h: 83 },
            wheel:   { x: 85, y: 0, w: 15, h: 83 },
            cadbar:  { x: 0, y: 0, w: 20, h: 83 },
            adapt:   { x: 0, y: 55, w: 100, h: 28 },
            mouse:   { x: 0, y: 85, w: 100, h: 15 },
            loupe:   { x: 3, y: 2 },
            toggles: { x: 3, y: 11 },
            fab:     { x: 82, y: 2 },
        },
        landscape: {
            surface: { x: 0, y: 0, w: 86, h: 82 },
            wheel:   { x: 88, y: 0, w: 12, h: 82 },
            cadbar:  { x: 0, y: 0, w: 13, h: 82 },
            adapt:   { x: 66, y: 0, w: 34, h: 82 },
            mouse:   { x: 0, y: 84, w: 100, h: 16 },
            loupe:   { x: 2, y: 3 },
            toggles: { x: 2, y: 18 },
            fab:     { x: 86, y: 3 },
        },
    };
    let tpLayoutSnap = true;
    let tpLayoutBackup = null;
    let tpEditingCadKeyId = null;
    let tpLayoutEditMode = false;
    let tpEditDrag = null;
    let tpInputEditMode = false;
    let tpInputEditBackup = null;
    let tpInputEditDrag = null;
    let tpCadKeyEditScope = 'cadbar';
    let drawerKbSticky = false;
    let drawerKeepFocusUntil = 0;
    const tpFullViewportH = { portrait: 0, landscape: 0 };
    let kbDockRaf = 0;
    let kbDockTimers = [];
    let kbBlurTimer = 0;
    const TP_REFLOW_GAP = 1.2;
    let lastEffectiveTpLayout = null;
    const tpCustomHeldKeys = new Set();
    let tpHoldActivitySeq = 0;
    let tpCadKeyDraft = null;
    let tpCadKeyCat = 'popular';
    let tpCadKeySearchQ = '';
    function triggerCadMacro(item, extraScope) {
        if (tpLayoutEditMode) return;
        if (typeof recordAiCommandTrigger === 'function') recordAiCommandTrigger(item, extraScope);
        haptic(16);
        if (item && (item.kind === 'macro' || (Array.isArray(item.steps) && item.steps.length))) {
            // Execute atomically on PC so step delays avoid mobile Wi-Fi jitter
            sendJson({ type: 'macro', value: item.steps, skipAi: true });
        } else if (item && item.command && String(item.command).toLowerCase().startsWith('cad:')) {
            const profMeta = activeProfile && activeProfile.cliSubmit ? activeProfile.cliSubmit : 'space';
            sendJson({ type: 'cad_cli', value: item.command.slice(4), submit: item.submit || profMeta, skipAi: true });
        } else if (item && item.command && String(item.command).toLowerCase().startsWith('seq:')) {
            sendJson({ type: 'key_press', value: item.command, skipAi: true });
        } else if (item && item.command && String(item.command).toLowerCase().startsWith('key:')) {
            sendJson({ type: 'key_press', value: item.command.slice(4), skipAi: true });
        } else if (item && item.command) {
            const fallbackKey = resolveInventorFallbackKey(item);
            const hasLiveAddin = !!(selectionContext && selectionContext.app === 'inventor' && selectionContext.available && selectionContext.addin);
            if (!hasLiveAddin && fallbackKey) {
                pendingInventorCmdFallback = null;
                sendJson({ type: 'key_press', value: fallbackKey, fromQuickpad: true, skipAi: true });
            } else {
                pendingInventorCmdFallback = fallbackKey
                    ? { key: fallbackKey, label: item.label || item.command, ts: performance.now() }
                    : null;
                sendJson({ type: 'inventor_command', value: item.command, fallbackKey: fallbackKey || '', skipAi: true });
            }
        } else if (item && item.key) {
            sendKey(item.key);
        }
    }

    // Unified 3-Mode Editor State (Function | Combo | Macro) for both Lệnh Nhanh & 3D Orbit
    // AI Habit Suggestion & Voice Command Helpers
    const aiSuggestionsCache = {};
    const aiLastCmdByScope = {};
    let qpQuickReplaceMode = false;
    let qpAiCollapsed = false;
    let drawerVoiceAutoCmd = true;
    let activeVoiceRec = null;
    let activeVoiceBtn = null;
    let aiRefreshTimer = null;

    function stripViText(str) {
        return String(str || '').replace(/đ/g, 'd').replace(/Đ/g, 'D').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    }
    function recordAiCommandTrigger(item, extraScope) {
        if (!item) return;
        const scope = extraScope || resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle);
        const cmdVal = item.kind === 'macro'
            ? ('macro:' + (item.label || 'custom'))
            : String(item.command || (item.key ? ('key:' + item.key) : ''));
        if (!cmdVal) return;
        aiLastCmdByScope[scope] = cmdVal;
        try {
            const store = JSON.parse(localStorage.getItem('minhthu_ai_local') || '{}');
            const scMap = store[scope] || {};
            const prev = scMap[cmdVal] || { count: 0, label: item.label || cmdVal, command: cmdVal, kind: item.kind || 'func', steps: item.steps || null };
            prev.count += 1;
            prev.label = item.label || prev.label;
            if (item.steps) prev.steps = item.steps;
            scMap[cmdVal] = prev;
            store[scope] = scMap;
            localStorage.setItem('minhthu_ai_local', JSON.stringify(store));
        } catch (_) {}
        sendJson({
            type: 'ai_record',
            scope,
            command: cmdVal,
            label: item.label || '',
            kind: item.kind || '',
            steps: item.steps || null,
            selection: (selectionContext && selectionContext.selection) || '',
            source: 'phone_quickpad'
        });
        clearTimeout(aiRefreshTimer);
        aiRefreshTimer = setTimeout(() => fetchAiSuggestions(scope, cmdVal), 260);
    }
    function getOfflineLocalSuggestions(scope) {
        let list = [];
        try {
            const store = JSON.parse(localStorage.getItem('minhthu_ai_local') || '{}');
            const scMap = store[scope] || {};
            list = Object.values(scMap).sort((a, b) => (b.count || 0) - (a.count || 0));
        } catch (_) {}
        return { ok: true, scope, suggestions: list.slice(0, 8), slotRecommendations: [] };
    }
    async function fetchAiSuggestions(scope, lastCmd) {
        const targetScope = scope || resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle);
        if (config.aiQuickSuggest === false) {
            const bar = document.getElementById('qp-ai-bar');
            if (bar) bar.classList.add('hidden');
            return { ok: true, scope: targetScope, suggestions: [], suggestedMacros: [] };
        }
        const lcmd = lastCmd !== undefined ? lastCmd : (aiLastCmdByScope[targetScope] || '');
        try {
            const qs = new URLSearchParams({ scope: targetScope, lastCmd: lcmd, limit: '10' });
            const resp = await fetch('/api/ai/suggestions?' + qs.toString(), { cache: 'no-store' });
            if (resp.ok) {
                const data = await resp.json();
                aiSuggestionsCache[targetScope] = data;
                renderQuickpadAiBar(targetScope, data);
                const modal = document.getElementById('qp-edit-modal');
                if (modal && modal.classList.contains('open') && qpEditTarget.envKey === targetScope) {
                    renderModalAiSuggestions(targetScope, data);
                }
                return data;
            }
        } catch (_) {}
        const fb = getOfflineLocalSuggestions(targetScope);
        aiSuggestionsCache[targetScope] = fb;
        renderQuickpadAiBar(targetScope, fb);
        return fb;
    }
    function applyAiSlotReplacement(scope, slotIdx, slotItem) {
        const isOrbit = String(scope).startsWith('orbit:');
        const bucket = isOrbit ? 'orbitCustomMacros' : 'quickpadOverrides';
        if (!config[bucket] || typeof config[bucket] !== 'object') config[bucket] = {};
        const arr = Array.isArray(config[bucket][scope]) ? [...config[bucket][scope]] : [];
        arr[slotIdx] = slotItem;
        config[bucket][scope] = arr;
        saveSettings();
        qpQuickReplaceMode = false;
        const repBtn = document.getElementById('btn-qp-replace-mode');
        if (repBtn) repBtn.classList.remove('active');
        applyProfile(activeProfile ? activeProfile.id : 'inventor');
        renderSettingsQuickpadGrid();
        fetch('/api/ai/apply-suggestion', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                scope,
                slotIdx,
                command: slotItem.command || '',
                label: slotItem.label || '',
                kind: slotItem.kind || 'func',
                steps: slotItem.steps || null,
                locked: !!slotItem.locked
            })
        }).then(() => fetchAiSuggestions(scope)).catch(() => {});
        showConnectionToast(`⚡ Đã gán '${slotItem.label}' vào Ô #${slotIdx + 1}`);
        haptic([12, 18]);
    }
    async function runAiAutoOptimize(scope) {
        const targetScope = scope || resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle);
        try {
            const resp = await fetch('/api/ai/auto-optimize', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ scope: targetScope, maxChanges: 4 })
            });
            const res = await resp.json();
            if (!resp.ok || !res.ok) {
                showConnectionToast(res.error || 'Không thể tối ưu tự động.');
                return;
            }
            if (!res.changed) {
                showConnectionToast(res.message || 'Top 9 ô hiện tại đã tối ưu sẵn!');
                return;
            }
            const nextArr = res.profile?.configPatch?.quickpadOverrides?.[res.scope] || res.profile?.configPatch?.orbitCustomMacros?.[res.scope];
            const bucket = String(res.scope).startsWith('orbit:') ? 'orbitCustomMacros' : 'quickpadOverrides';
            if (nextArr) {
                if (!config[bucket]) config[bucket] = {};
                config[bucket][res.scope] = JSON.parse(JSON.stringify(nextArr));
                saveSettings();
                applyProfile(activeProfile ? activeProfile.id : 'inventor');
                renderSettingsQuickpadGrid();
            }
            fetchAiSuggestions(res.scope);
            showConnectionToast(`✨ Đã tối ưu ${res.changed} ô hay dùng nhất (giữ nguyên ô ghim)!`);
            haptic([15, 25]);
        } catch (_) {
            showConnectionToast('Mất kết nối tới máy chủ AI trên PC.');
        }
    }
    async function undoAiAutoOptimize() {
        try {
            const resp = await fetch('/api/ai/undo-optimize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
            const res = await resp.json();
            if (!resp.ok || !res.ok) {
                showConnectionToast(res.error || 'Chưa có thao tác tối ưu để hoàn tác.');
                return;
            }
            const sc = res.restoredScope;
            const bucket = String(sc).startsWith('orbit:') ? 'orbitCustomMacros' : 'quickpadOverrides';
            const prevArr = res.profile?.configPatch?.[bucket]?.[sc];
            if (sc && Array.isArray(prevArr)) {
                if (!config[bucket]) config[bucket] = {};
                config[bucket][sc] = JSON.parse(JSON.stringify(prevArr));
                saveSettings();
                applyProfile(activeProfile ? activeProfile.id : 'inventor');
                renderSettingsQuickpadGrid();
            }
            fetchAiSuggestions(sc || resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle));
            showConnectionToast('↩ Đã hoàn tác khôi phục 9 nút trước khi AI tối ưu.');
            haptic(14);
        } catch (_) {}
    }
    function renderQuickpadAiBar(scope, data) {
        const bar = document.getElementById('qp-ai-bar');
        const chipsBox = document.getElementById('qp-ai-chips');
        const titleEl = document.getElementById('qp-ai-title');
        const recBanner = document.getElementById('qp-ai-rec-banner');
        const recText = document.getElementById('qp-ai-rec-text');
        const recBtn = document.getElementById('btn-qp-apply-rec');
        const undoBtn = document.getElementById('btn-qp-undo-opt');
        if (!bar || !chipsBox) return;
        if (config.aiQuickSuggest === false) {
            bar.classList.add('hidden');
            return;
        }
        bar.classList.remove('hidden');
        if (undoBtn) undoBtn.style.display = (data && data.canUndoOptimize) ? 'inline-flex' : 'none';
        const sugs = (data && Array.isArray(data.suggestions)) ? data.suggestions : [];
        const macros = (data && Array.isArray(data.suggestedMacros)) ? data.suggestedMacros : [];
        if (titleEl) {
            const learned = sugs.filter(s => (s.count || 0) > 0).length;
            titleEl.textContent = qpQuickReplaceMode
                ? '⚡ Chạm ô lưới bên dưới để thay bằng lệnh hay dùng'
                : (learned > 0 ? `🧠 AI Gợi ý (${learned} lệnh đã học)` : '🧠 AI Gợi ý theo ngữ cảnh');
        }
        chipsBox.style.display = qpAiCollapsed ? 'none' : 'flex';
        chipsBox.replaceChildren();
        sugs.slice(0, 6).forEach(sug => {
            const ch = document.createElement('button');
            ch.type = 'button';
            ch.className = 'qp-ai-chip';
            const tagTxt = sug.count > 0 ? `${sug.count}×` : (sug.nextProb > 0 ? 'Tiếp' : 'AI');
            ch.innerHTML = `<span>${sug.label}</span><span class="cnt">${tagTxt}</span>`;
            ch.title = sug.reason || sug.command;
            ch.addEventListener('click', () => {
                triggerCadMacro(sug, scope);
                haptic(12);
            });
            chipsBox.appendChild(ch);
        });
        macros.slice(0, 2).forEach(mac => {
            const ch = document.createElement('button');
            ch.type = 'button';
            ch.className = 'qp-ai-chip macro';
            ch.innerHTML = `<span>🧩 ${mac.label}</span><span class="cnt">${mac.count}×</span>`;
            ch.title = mac.fullTitle || mac.reason;
            ch.addEventListener('click', () => {
                triggerCadMacro(mac, scope);
                haptic([12, 18]);
            });
            chipsBox.appendChild(ch);
        });
        const recs = (data && Array.isArray(data.slotRecommendations)) ? data.slotRecommendations : [];
        const pendingMacro = macros.find(m => !m.inTop9);
        if (recBanner && recText && recBtn && recs.length > 0 && !qpAiCollapsed) {
            const topRec = recs[0];
            recBanner.style.display = 'flex';
            recText.textContent = `✨ Hay dùng '${topRec.suggestedLabel}' (${topRec.suggestedCount}×) → gợi ý thay Ô #${topRec.slotIdx + 1}`;
            recBtn.textContent = 'Đưa vào phím';
            recBtn.onclick = () => applyAiSlotReplacement(scope, topRec.slotIdx, {
                label: topRec.suggestedLabel,
                command: topRec.suggestedCommand,
                kind: topRec.suggestedKind || 'func',
                steps: topRec.suggestedSteps || null
            });
        } else if (recBanner && recText && recBtn && pendingMacro && !qpAiCollapsed) {
            const slots = (data && Array.isArray(data.currentSlots)) ? data.currentSlots : [];
            const freeSlot = [...slots].reverse().find(s => !s.locked) || { slotIdx: 8 };
            recBanner.style.display = 'flex';
            recText.textContent = `🧩 Chuỗi '${pendingMacro.label}' lặp ${pendingMacro.count}× → đóng gói Macro vào Ô #${freeSlot.slotIdx + 1}?`;
            recBtn.textContent = 'Gán Macro';
            recBtn.onclick = () => applyAiSlotReplacement(scope, freeSlot.slotIdx, {
                label: pendingMacro.label,
                command: 'macro:custom',
                kind: 'macro',
                steps: pendingMacro.steps
            });
        } else if (recBanner) {
            recBanner.style.display = 'none';
        }
        if (typeof renderTpAdaptiveDeck === 'function') {
            renderTpAdaptiveDeck();
        }
    }
    function renderModalAiSuggestions(scope, data) {
        const host = document.getElementById('qp-modal-ai-picks');
        if (!host) return;
        host.replaceChildren();
        if (config.aiQuickSuggest === false) return;
        const sugs = (data && Array.isArray(data.suggestions)) ? data.suggestions : [];
        const macros = (data && Array.isArray(data.suggestedMacros)) ? data.suggestedMacros : [];
        if (!sugs.length && !macros.length) return;
        const hdr = document.createElement('div');
        hdr.style.cssText = 'font-size:0.7rem;font-weight:800;color:#fbbf24;text-transform:uppercase;margin:2px 0 5px;letter-spacing:0.4px;display:flex;justify-content:space-between;align-items:center';
        hdr.innerHTML = '<span>🧠 AI Gợi Ý (Chạm tên để sửa hoặc bấm ⚡ Đổi luôn)</span>';
        host.appendChild(hdr);
        const grid = document.createElement('div');
        grid.className = 'qp-cat-grid';
        const lblEl = document.getElementById('qp-edit-label');
        const cmdEl = document.getElementById('qp-edit-cmd');
        const modalEl = document.getElementById('qp-edit-modal');
        const lockEl = document.getElementById('qp-edit-locked');
        const addPickRow = (c, isMacroBadge) => {
            const row = document.createElement('div');
            row.className = 'qp-pick-row';
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'qp-pick-item';
            if (isMacroBadge) btn.style.borderColor = 'rgba(168,85,247,0.55)';
            else if ((c.count || 0) > 0) btn.style.borderColor = 'rgba(251,191,36,0.45)';
            const badge = (c.count || 0) > 0 ? ` (${c.count}×)` : '';
            const icoSvg = isMacroBadge ? CAD_MACRO_ICON.svg : getCadCommandIcon(c).svg;
            btn.innerHTML = `${icoSvg}<span>${isMacroBadge ? '🧩 ' : ''}${c.label}${badge}</span>`;
            btn.addEventListener('click', () => {
                if (c.kind === 'macro' && Array.isArray(c.steps) && c.steps.length) {
                    if (lblEl) lblEl.value = c.label;
                    qpEditSteps = JSON.parse(JSON.stringify(c.steps));
                    switchQpEditMode('macro');
                } else {
                    if (lblEl) { lblEl.value = c.label; lblEl.dataset.auto = ''; }
                    if (cmdEl) cmdEl.value = c.command;
                    switchQpEditMode((c.kind === 'combo' || (c.command && c.command.includes('+'))) ? 'combo' : 'func');
                    updateQpEditPreview();
                }
                haptic(12);
            });
            const fastBtn = document.createElement('button');
            fastBtn.type = 'button';
            fastBtn.className = 'qp-fast-apply-btn';
            fastBtn.title = 'Ghi luôn vào ô hiện tại và đóng bảng';
            fastBtn.textContent = '⚡';
            fastBtn.addEventListener('click', () => {
                const isMac = c.kind === 'macro' && Array.isArray(c.steps) && c.steps.length;
                const item = isMac
                    ? { label: c.label, command: 'macro:custom', kind: 'macro', steps: JSON.parse(JSON.stringify(c.steps)), locked: !!(lockEl && lockEl.checked) }
                    : { label: c.label, command: c.command, kind: c.kind || 'func', key: String(c.command).startsWith('key:') ? c.command.slice(4) : ('inventor:' + c.command), locked: !!(lockEl && lockEl.checked) };
                applyAiSlotReplacement(scope, qpEditTarget.slotIdx, item);
                if (modalEl) modalEl.classList.remove('open');
            });
            row.appendChild(btn);
            row.appendChild(fastBtn);
            grid.appendChild(row);
        };
        macros.slice(0, 2).forEach(m => addPickRow(m, true));
        sugs.slice(0, 6).forEach(c => addPickRow(c, false));
        host.appendChild(grid);
    }
    async function parseVoiceCommandWithAi(spokenText, scope) {
        const raw = String(spokenText || '').trim();
        if (!raw) return null;
        try {
            const resp = await fetch('/api/ai/voice-parse', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: raw, scope: scope || resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle), useLlm: true })
            });
            if (resp.ok) return await resp.json();
        } catch (_) {}
        const n = stripViText(raw);
        for (const grp of CAD_COMMAND_CATALOG) {
            for (const it of grp.items) {
                const nl = stripViText(it.label);
                if (nl && (nl.includes(n) || n.includes(nl))) {
                    return { ok: true, kind: String(it.command).startsWith('key:') ? 'func' : 'func', command: it.command, label: it.label, matchedBy: 'local_fallback' };
                }
            }
        }
        return { ok: true, kind: 'text', command: raw, label: raw.slice(0, 18), matchedBy: 'plain_text' };
    }
    function encodeFloat32ToWavBase64(chunks, inputRate) {
        let totalLen = 0;
        for (let i = 0; i < chunks.length; i++) totalLen += chunks[i].length;
        if (!totalLen) return '';
        const merged = new Float32Array(totalLen);
        let offset = 0;
        for (let i = 0; i < chunks.length; i++) {
            merged.set(chunks[i], offset);
            offset += chunks[i].length;
        }
        const targetRate = 16000;
        const srcRate = Math.max(8000, Number(inputRate) || 48000);
        const ratio = srcRate / targetRate;
        const outLen = Math.max(1, Math.floor(totalLen / ratio));
        const pcm = new Int16Array(outLen);
        for (let i = 0; i < outLen; i++) {
            const idx = Math.min(totalLen - 1, Math.floor(i * ratio));
            const s = Math.max(-1, Math.min(1, merged[idx]));
            pcm[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7FFF);
        }
        const byteLength = pcm.length * 2;
        const buf = new ArrayBuffer(44 + byteLength);
        const view = new DataView(buf);
        const writeStr = (pos, str) => {
            for (let i = 0; i < str.length; i++) view.setUint8(pos + i, str.charCodeAt(i));
        };
        writeStr(0, 'RIFF');
        view.setUint32(4, 36 + byteLength, true);
        writeStr(8, 'WAVE');
        writeStr(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, targetRate, true);
        view.setUint32(28, targetRate * 2, true);
        view.setUint16(32, 2, true);
        view.setUint16(34, 16, true);
        writeStr(36, 'data');
        view.setUint32(40, byteLength, true);
        for (let i = 0; i < pcm.length; i++) view.setInt16(44 + i * 2, pcm[i], true);
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) {
            bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        }
        return btoa(bin);
    }

    let _voiceHudTimer = null;
    let _sharedVoiceAudioCtx = null;
    let _cachedAiProvider = null;
    let _cachedAiProviderAt = 0;

    function emitVoiceDiag(stage, extra = {}) {
        try {
            if (typeof sendJson !== 'function') return;
            sendJson({
                type: 'sensor_diagnostics',
                value: {
                    kind: 'voice',
                    stage: String(stage || ''),
                    secure: typeof window !== 'undefined' ? !!window.isSecureContext : false,
                    hasSpeechRec: typeof window !== 'undefined' ? !!(window.SpeechRecognition || window.webkitSpeechRecognition) : false,
                    hasGUM: typeof navigator !== 'undefined' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
                    proto: typeof location !== 'undefined' ? String(location.protocol || '') : '',
                    ua: typeof navigator !== 'undefined' ? String(navigator.userAgent || '').slice(0, 180) : '',
                    ...extra,
                },
            });
        } catch (_) {}
    }

    function unlockVoiceAudioContextSync() {
        try {
            if (typeof window === 'undefined') return null;
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            if (!_sharedVoiceAudioCtx || _sharedVoiceAudioCtx.state === 'closed') {
                _sharedVoiceAudioCtx = new AudioCtx();
            }
            if (_sharedVoiceAudioCtx && _sharedVoiceAudioCtx.state === 'suspended' && typeof _sharedVoiceAudioCtx.resume === 'function') {
                _sharedVoiceAudioCtx.resume().catch(() => {});
            }
            return _sharedVoiceAudioCtx;
        } catch (_) {
            return null;
        }
    }

    async function getPcAiSttProvider() {
        const now = Date.now();
        if (_cachedAiProvider !== null && (now - _cachedAiProviderAt) < 20000) {
            return _cachedAiProvider;
        }
        if (typeof fetch !== 'function') return 'local';
        const abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = abortCtrl ? setTimeout(() => { try { abortCtrl.abort(); } catch (_) {} }, 1500) : null;
        try {
            const resp = await fetch('/api/ai/status', {
                cache: 'no-store',
                signal: abortCtrl ? abortCtrl.signal : undefined,
            });
            if (resp && resp.ok) {
                const data = await resp.json().catch(() => ({}));
                const prov = String((data && data.aiConfig && data.aiConfig.provider) || 'local').toLowerCase();
                _cachedAiProvider = prov || 'local';
                _cachedAiProviderAt = Date.now();
                return _cachedAiProvider;
            }
        } catch (_) {
        } finally {
            if (timer) clearTimeout(timer);
        }
        return 'local';
    }

    function ensureVoiceHud() {
        if (typeof document === 'undefined' || !document.body || typeof document.createElement !== 'function') return null;
        let hud = typeof document.getElementById === 'function' ? document.getElementById('mt-voice-live-hud') : null;
        if (!hud) {
            hud = document.createElement('div');
            hud.id = 'mt-voice-live-hud';
            hud.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top, 0px) + 52px);left:50%;transform:translateX(-50%);z-index:99999;max-width:min(94vw, 420px);width:max-content;background:rgba(8,10,16,0.95);border:1.5px solid rgba(56,189,248,0.62);border-radius:999px;padding:7px 12px;color:#f8fafc;font-size:12.5px;line-height:1.3;box-shadow:0 10px 30px rgba(0,0,0,0.65);display:none;flex-direction:column;gap:6px;backdrop-filter:blur(16px);';
            if (typeof document.body.appendChild === 'function') {
                document.body.appendChild(hud);
            }
        }
        return hud;
    }

    function hideVoiceHud(delayMs = 0) {
        if (_voiceHudTimer) { clearTimeout(_voiceHudTimer); _voiceHudTimer = null; }
        const doHide = () => {
            if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
            const hud = document.getElementById('mt-voice-live-hud');
            if (hud && hud.style) hud.style.display = 'none';
        };
        if (delayMs > 0) {
            _voiceHudTimer = setTimeout(doHide, delayMs);
        } else {
            doHide();
        }
    }

    function showVoiceHud(text, opts = {}) {
        const hud = ensureVoiceHud();
        if (!hud) return;
        if (_voiceHudTimer) { clearTimeout(_voiceHudTimer); _voiceHudTimer = null; }
        const listening = !!opts.listening;
        const isErr = !!opts.error;
        const borderColor = listening ? 'rgba(56,189,248,0.75)' : (isErr ? '#f59e0b' : '#22c55e');
        const hasSecondaryRow = !!(!listening && typeof opts.onKeyboardFallback === 'function');
        if (hud.style) {
            hud.style.borderColor = borderColor;
            hud.style.borderRadius = hasSecondaryRow ? '18px' : '999px';
            hud.style.padding = hasSecondaryRow ? '9px 13px' : '7px 12px';
            hud.style.display = 'flex';
        }
        if (typeof hud.replaceChildren === 'function') hud.replaceChildren();
        else if (Array.isArray(hud.children)) hud.children = [];

        const topRow = document.createElement('div');
        topRow.style.cssText = 'display:flex;align-items:center;gap:8px;justify-content:space-between;';

        if (listening) {
            const dot = document.createElement('span');
            dot.style.cssText = 'width:8px;height:8px;border-radius:999px;background:#f43f5e;box-shadow:0 0 8px #f43f5e;flex-shrink:0;';
            topRow.appendChild(dot);
        }

        const msgEl = document.createElement('div');
        msgEl.style.cssText = 'flex:1;min-width:0;word-break:break-word;font-weight:700;';
        msgEl.textContent = String(text || '');
        topRow.appendChild(msgEl);

        if (listening && _voiceDuckActive) {
            const duckBadge = document.createElement('span');
            duckBadge.textContent = '🔇 0%';
            duckBadge.style.cssText = 'background:rgba(245,158,11,0.18);color:#fde68a;border:1px solid rgba(245,158,11,0.4);border-radius:999px;padding:2px 7px;font-size:10px;font-weight:800;flex-shrink:0;';
            topRow.appendChild(duckBadge);
        }

        if (listening && typeof opts.onStop === 'function') {
            const stopBtn = document.createElement('button');
            stopBtn.type = 'button';
            stopBtn.textContent = opts.stopLabel || '⏹ Dừng';
            stopBtn.style.cssText = 'background:#e11d48;color:#fff;border:none;border-radius:999px;min-height:34px;padding:6px 14px;font-size:12px;font-weight:800;cursor:pointer;flex-shrink:0;touch-action:manipulation;';
            stopBtn.addEventListener('pointerdown', (ev) => {
                if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
            });
            stopBtn.addEventListener('click', (ev) => {
                if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
                opts.onStop();
            });
            topRow.appendChild(stopBtn);
        } else {
            const closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.textContent = '✕';
            closeBtn.style.cssText = 'background:transparent;border:none;color:#94a3b8;font-size:14px;font-weight:700;padding:0 3px;cursor:pointer;line-height:1;flex-shrink:0;';
            closeBtn.addEventListener('click', (ev) => {
                if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
                hideVoiceHud(0);
            });
            topRow.appendChild(closeBtn);
        }
        hud.appendChild(topRow);

        if (hasSecondaryRow) {
            const actRow = document.createElement('div');
            actRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;';
            const kbBtn = document.createElement('button');
            kbBtn.type = 'button';
            kbBtn.textContent = '⌨️ Dùng Mic bàn phím';
            kbBtn.style.cssText = 'background:#0284c7;color:#fff;border:none;border-radius:999px;padding:4px 10px;font-size:11.5px;font-weight:700;cursor:pointer;';
            kbBtn.addEventListener('click', (ev) => {
                if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
                hideVoiceHud(0);
                opts.onKeyboardFallback();
            });
            actRow.appendChild(kbBtn);
            hud.appendChild(actRow);
        }

        if (opts.autoHideMs && Number(opts.autoHideMs) > 0) {
            _voiceHudTimer = setTimeout(() => hideVoiceHud(0), Number(opts.autoHideMs));
        }
    }

    function setVoiceStatusSafe(el, msg) {
        if (!el) return;
        const text = String(msg || '');
        el.textContent = '';
        if (text.includes('HTTPS :8443') && typeof location !== 'undefined' && location.protocol === 'http:' && location.hostname && typeof document !== 'undefined' && typeof document.createTextNode === 'function') {
            const httpsUrl = `https://${location.hostname}:8443${location.pathname || '/'}`;
            const ipadUrl = `http://${location.hostname}:8444/ipad`;
            const parts = text.split('HTTPS :8443');
            el.appendChild(document.createTextNode(parts[0]));
            const a = document.createElement('a');
            a.href = httpsUrl;
            a.textContent = 'Mở HTTPS :8443';
            a.style.cssText = 'color:#38bdf8;font-weight:700;text-decoration:underline;margin:0 3px';
            el.appendChild(a);
            const sep = document.createTextNode(' (');
            el.appendChild(sep);
            const caLink = document.createElement('a');
            caLink.href = ipadUrl;
            caLink.textContent = 'Cài chứng chỉ iOS';
            caLink.style.cssText = 'color:#38bdf8;font-weight:700;text-decoration:underline;margin:0 2px';
            el.appendChild(caLink);
            el.appendChild(document.createTextNode(')'));
            if (parts.length > 1) el.appendChild(document.createTextNode(parts.slice(1).join('HTTPS :8443')));
        } else {
            el.textContent = text;
        }
    }

    function focusNativeKeyboardDictation(inputEl, onStatus, reasonMsg, offerHttpsLink = false) {
        const msg = reasonMsg || '🎙️ Chạm phím Mic trên bàn phím điện thoại để đọc văn bản.';
        if (onStatus) onStatus(msg);
        showVoiceHud(msg, {
            error: true,
            autoHideMs: 6500,
            onKeyboardFallback: inputEl && typeof inputEl.focus === 'function'
                ? () => { try { inputEl.focus({ preventScroll: true }); } catch (_) { try { inputEl.focus(); } catch (__) {} } }
                : null,
        });
        if (offerHttpsLink && typeof location !== 'undefined' && location.protocol === 'http:' && location.hostname) {
            const httpsUrl = `https://${location.hostname}:8443${location.pathname || '/'}`;
            showConnectionToast(`🔒 HTTP chặn Mic trực tiếp — mở ${httpsUrl} hoặc dùng 🎙️ trên bàn phím điện thoại`, 4500);
        } else if (reasonMsg) {
            showConnectionToast(msg, 3200);
        }
        if (inputEl && typeof inputEl.focus === 'function') {
            try { inputEl.focus({ preventScroll: true }); } catch (_) { try { inputEl.focus(); } catch (__) {} }
        }
    }

    let _voiceDuckActive = false;
    function setPcVoiceAudioDuck(active) {
        if (active) {
            let enabled = true;
            try {
                enabled = (typeof getTpUiCfg === 'function') ? (getTpUiCfg().tpVoiceDuckPc !== false) : true;
            } catch (_) {}
            if (!enabled) return;
            _voiceDuckActive = true;
            try { sendJson({ type: 'voice_audio_duck', active: true, levelPct: 0, maxSec: 30 }); } catch (_) {}
        } else if (_voiceDuckActive) {
            _voiceDuckActive = false;
            try { sendJson({ type: 'voice_audio_duck', active: false }); } catch (_) {}
        }
    }

    let _voiceVisGuardBound = false;
    function _ensureVoiceVisibilityGuard() {
        if (_voiceVisGuardBound || typeof document === 'undefined' || typeof window === 'undefined') return;
        _voiceVisGuardBound = true;
        const abortActiveVoice = () => {
            if (activeVoiceRec && typeof activeVoiceRec.abort === 'function') {
                try { activeVoiceRec.abort(); } catch (_) {}
            }
            setPcVoiceAudioDuck(false);
        };
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) abortActiveVoice();
        });
        window.addEventListener('pagehide', abortActiveVoice);
    }

    function startWavVoiceCapture({ buttonEl, fallbackInputEl, scope, onResult, onStatus, onEnd }) {
        const kbFallbackFn = fallbackInputEl && typeof fallbackInputEl.focus === 'function'
            ? () => { try { fallbackInputEl.focus({ preventScroll: true }); } catch (_) { try { fallbackInputEl.focus(); } catch (__) {} } }
            : null;
        if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
            focusNativeKeyboardDictation(fallbackInputEl, onStatus, '⚠️ Trình duyệt không hỗ trợ ghi âm trực tiếp — hãy bấm 🎙️ trên bàn phím điện thoại.', true);
            if (onEnd) onEnd();
            return null;
        }
        _ensureVoiceVisibilityGuard();
        let stopped = false;
        let aborted = false;
        let stream = null;
        let audioCtx = null;
        let ownsAudioCtx = false;
        let sourceNode = null;
        let procNode = null;
        let autoStopTimer = null;
        let waveInterval = null;
        const chunks = [];
        let sampleRate = 48000;
        let maxRms = 0;

        const ctrl = {
            stop: () => { void finalizeRecording(false); },
            abort: () => { void finalizeRecording(true); },
        };
        activeVoiceRec = ctrl;
        activeVoiceBtn = buttonEl;

        if (buttonEl) {
            buttonEl.classList.add('listening');
            if (typeof spawnVoiceWaveFx === 'function') {
                waveInterval = setInterval(() => {
                    if (activeVoiceRec === ctrl) spawnVoiceWaveFx(buttonEl);
                }, 950);
            }
        }
        if (onStatus) onStatus('🎙️ Đang thu âm (nói rõ rồi bấm lại để dừng)...');
        showVoiceHud('🔴 Đang thu âm... nói rõ rồi bấm ⏹ Dừng', {
            listening: true,
            onStop: () => ctrl.stop(),
            onKeyboardFallback: kbFallbackFn,
        });
        haptic(14);
        setPcVoiceAudioDuck(true);

        const cleanupAudio = () => {
            if (autoStopTimer) { clearTimeout(autoStopTimer); autoStopTimer = null; }
            if (waveInterval) { clearInterval(waveInterval); waveInterval = null; }
            try { if (procNode) procNode.disconnect(); } catch (_) {}
            try { if (sourceNode) sourceNode.disconnect(); } catch (_) {}
            if (stream) {
                try { stream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} }); } catch (_) {}
                stream = null;
            }
            if (audioCtx && ownsAudioCtx) {
                try { audioCtx.close(); } catch (_) {}
            }
            audioCtx = null;
            if (buttonEl) buttonEl.classList.remove('listening');
            if (activeVoiceRec === ctrl) { activeVoiceRec = null; activeVoiceBtn = null; }
            setPcVoiceAudioDuck(false);
        };

        const finalizeRecording = async (isAbort) => {
            if (stopped) return;
            stopped = true;
            aborted = !!isAbort;
            cleanupAudio();
            if (aborted) {
                if (onStatus) onStatus('Đã hủy thu âm.');
                hideVoiceHud(0);
                if (onEnd) onEnd();
                return;
            }
            const wavB64 = encodeFloat32ToWavBase64(chunks, sampleRate);
            emitVoiceDiag('wav_finalize', {
                chunks: chunks.length,
                maxRms: Number(maxRms.toFixed(4)),
                b64Len: wavB64 ? wavB64.length : 0,
            });
            if (!wavB64) {
                focusNativeKeyboardDictation(fallbackInputEl, onStatus, 'Chưa thu được âm thanh — thử nói gần mic hoặc dùng 🎙️ trên bàn phím.');
                if (onEnd) onEnd();
                return;
            }
            if (maxRms < 0.002) {
                const silentMsg = '⚠️ Mic thu được âm thanh rỗng (im lặng) — kiểm tra quyền Micro cho Safari hoặc bấm ⌨️ Dùng Mic bàn phím';
                if (onStatus) onStatus(silentMsg);
                showVoiceHud(silentMsg, {
                    error: true,
                    autoHideMs: 6500,
                    onKeyboardFallback: kbFallbackFn,
                });
                if (onEnd) onEnd();
                return;
            }
            if (onStatus) onStatus('⏳ Đang chuyển giọng nói sang văn bản...');
            showVoiceHud('⏳ Đang chuyển giọng nói sang văn bản...', { listening: false });
            const abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const fetchTimer = abortCtrl ? setTimeout(() => { try { abortCtrl.abort(); } catch (_) {} }, 12000) : null;
            try {
                const resp = await fetch('/api/ai/voice-transcribe', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ audioBase64: wavB64, scope: scope || resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle) }),
                    signal: abortCtrl ? abortCtrl.signal : undefined,
                });
                const data = await resp.json().catch(() => ({}));
                if (resp.ok && data && data.ok && data.transcript) {
                    const tr = String(data.transcript).trim();
                    if (onStatus) onStatus(`🎙️ "${tr}"`);
                    showVoiceHud(`🎙️ "${tr}"`, { autoHideMs: 2800 });
                    if (onResult) await onResult(tr);
                } else {
                    const errTxt = (data && data.error)
                        ? String(data.error)
                        : 'Chưa nhận diện được — hãy cấu hình Gemini/OpenAI Key hoặc bấm 🎙️ trên bàn phím điện thoại.';
                    focusNativeKeyboardDictation(fallbackInputEl, onStatus, errTxt);
                }
            } catch (_err) {
                focusNativeKeyboardDictation(fallbackInputEl, onStatus, '⚠️ Hết thời gian chuyển giọng nói — hãy dùng phím 🎙️ trên bàn phím điện thoại.');
            } finally {
                if (fetchTimer) clearTimeout(fetchTimer);
                if (onEnd) onEnd();
            }
        };

        navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        }).then((mediaStream) => {
            if (stopped) {
                try { mediaStream.getTracks().forEach((t) => t.stop()); } catch (_) {}
                return;
            }
            stream = mediaStream;
            const unlocked = unlockVoiceAudioContextSync();
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (unlocked) {
                audioCtx = unlocked;
                ownsAudioCtx = false;
            } else if (AudioCtx) {
                audioCtx = new AudioCtx();
                ownsAudioCtx = true;
            } else {
                cleanupAudio();
                focusNativeKeyboardDictation(fallbackInputEl, onStatus, '⚠️ Thiết bị không có AudioContext — dùng 🎙️ trên bàn phím điện thoại.');
                if (onEnd) onEnd();
                return;
            }
            sampleRate = audioCtx.sampleRate || 48000;
            if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
                audioCtx.resume().catch(() => {});
            }
            sourceNode = audioCtx.createMediaStreamSource(stream);
            procNode = audioCtx.createScriptProcessor(4096, 1, 1);
            procNode.onaudioprocess = (ev) => {
                if (stopped) return;
                const inp = ev.inputBuffer.getChannelData(0);
                let sumSq = 0;
                for (let i = 0; i < inp.length; i++) {
                    const v = inp[i];
                    sumSq += v * v;
                }
                const rms = inp.length ? Math.sqrt(sumSq / inp.length) : 0;
                if (rms > maxRms) maxRms = rms;
                chunks.push(new Float32Array(inp));
            };
            sourceNode.connect(procNode);
            procNode.connect(audioCtx.destination);
            autoStopTimer = setTimeout(() => { void finalizeRecording(false); }, 8000);
        }).catch(() => {
            if (stopped) return;
            stopped = true;
            cleanupAudio();
            focusNativeKeyboardDictation(fallbackInputEl, onStatus, '⚠️ Không mở được Mic trình duyệt — bấm 🎙️ trên bàn phím điện thoại hoặc dùng HTTPS :8443.', true);
            if (onEnd) onEnd();
        });

        return ctrl;
    }

    function startNativeIosVoiceRecognition({ nativeSpeech, buttonEl, fallbackInputEl, onResult, onStatus, onEnd, lang = 'vi-VN' }) {
        const kbFallbackFn = fallbackInputEl && typeof fallbackInputEl.focus === 'function'
            ? () => { try { fallbackInputEl.focus({ preventScroll: true }); } catch (_) { try { fallbackInputEl.focus(); } catch (__) {} } }
            : null;
        let finished = false;
        let aborted = false;
        let stopRequested = false;
        let latestPartial = '';
        let waveInterval = null;
        let stopFallbackTimer = null;
        let hardWatchdogTimer = null;
        const listenerHandles = [];

        const clearListeners = () => {
            const list = listenerHandles.splice(0, listenerHandles.length);
            for (const h of list) {
                try {
                    if (h && typeof h.remove === 'function') Promise.resolve(h.remove()).catch(() => {});
                } catch (_) {}
            }
        };

        const clearTimers = () => {
            if (waveInterval) { clearInterval(waveInterval); waveInterval = null; }
            if (stopFallbackTimer) { clearTimeout(stopFallbackTimer); stopFallbackTimer = null; }
            if (hardWatchdogTimer) { clearTimeout(hardWatchdogTimer); hardWatchdogTimer = null; }
        };

        const cleanupUi = () => {
            clearTimers();
            clearListeners();
            if (buttonEl) buttonEl.classList.remove('listening');
            if (activeVoiceRec === ctrl) { activeVoiceRec = null; activeVoiceBtn = null; }
            setPcVoiceAudioDuck(false);
        };

        const finalizeWithText = async (rawText, { fromFallback = false } = {}) => {
            if (finished) return;
            finished = true;
            cleanupUi();
            const tr = String(rawText || latestPartial || '').trim();
            emitVoiceDiag(fromFallback ? 'native_speech_fallback_final' : 'native_speech_final', { len: tr.length });
            if (tr) {
                if (onStatus) onStatus(`🎙️ "${tr}"`);
                showVoiceHud(`🎙️ "${tr}"`, { autoHideMs: 2800 });
                haptic([10, 22]);
                if (onResult) await onResult(tr);
            } else if (stopRequested) {
                if (onStatus) onStatus('⏹ Đã dừng thu âm.');
                showVoiceHud('⏹ Đã dừng thu âm.', { autoHideMs: 1400 });
            } else {
                focusNativeKeyboardDictation(fallbackInputEl, onStatus, 'Chưa nghe rõ lời nói — thử nói lại hoặc chạm 🎙️ trên bàn phím.');
            }
            if (onEnd) onEnd();
        };

        const ctrl = {
            stop: () => {
                if (finished) return;
                if (stopRequested) {
                    ctrl.abort();
                    return;
                }
                stopRequested = true;
                if (onStatus) onStatus('⏳ Đang chốt... chạm lần nữa để hủy');
                showVoiceHud(latestPartial ? `⏳ Đang chốt "${latestPartial}"...` : '⏳ Đang dừng thu âm...', {
                    listening: true,
                    stopLabel: '⏹ Hủy ngay',
                    onStop: () => ctrl.abort(),
                    onKeyboardFallback: kbFallbackFn,
                });
                try {
                    Promise.resolve(nativeSpeech.stop()).then((res) => {
                        if (!finished && res && typeof res.text === 'string' && res.text.trim()) {
                            latestPartial = res.text.trim();
                        }
                    }).catch(() => {});
                } catch (_) {}
                stopFallbackTimer = setTimeout(() => {
                    if (!finished) {
                        void finalizeWithText(latestPartial, { fromFallback: true });
                    }
                }, 1200);
            },
            abort: () => {
                if (finished) return;
                finished = true;
                aborted = true;
                cleanupUi();
                try { Promise.resolve(nativeSpeech.abort()).catch(() => {}); } catch (_) {}
                if (onStatus) onStatus('Đã hủy thu âm.');
                hideVoiceHud(0);
                if (onEnd) onEnd();
            },
        };
        activeVoiceRec = ctrl;
        activeVoiceBtn = buttonEl;

        if (buttonEl) {
            buttonEl.classList.add('listening');
            if (typeof spawnVoiceWaveFx === 'function') {
                waveInterval = setInterval(() => {
                    if (activeVoiceRec === ctrl) spawnVoiceWaveFx(buttonEl);
                }, 950);
            }
        }
        if (onStatus) onStatus('🎙️ Đang nghe (iOS Mic)...');
        showVoiceHud('🎙️ Đang nghe (iOS Mic)... nói rồi bấm ⏹ Dừng', {
            listening: true,
            onStop: () => ctrl.stop(),
            onKeyboardFallback: kbFallbackFn,
        });
        haptic(14);
        setPcVoiceAudioDuck(true);
        hardWatchdogTimer = setTimeout(() => {
            if (!finished) ctrl.stop();
        }, 15000);

        (async () => {
            try {
                if (typeof nativeSpeech.addListener === 'function') {
                    listenerHandles.push(await nativeSpeech.addListener('partial', (ev) => {
                        if (finished) return;
                        const txt = String((ev && ev.text) || '').trim();
                        if (!txt) return;
                        latestPartial = txt;
                        if (onStatus) onStatus(`🎙️ ${txt}`);
                        showVoiceHud(`🎙️ ${txt}`, {
                            listening: true,
                            stopLabel: stopRequested ? '⏹ Hủy ngay' : '⏹ Dừng',
                            onStop: () => ctrl.stop(),
                            onKeyboardFallback: kbFallbackFn,
                        });
                    }));
                    listenerHandles.push(await nativeSpeech.addListener('final', (ev) => {
                        if (finished) return;
                        const tr = String((ev && ev.text) || '').trim();
                        void finalizeWithText(tr, { fromFallback: false });
                    }));
                    listenerHandles.push(await nativeSpeech.addListener('error', (ev) => {
                        if (finished) return;
                        if (!aborted && (latestPartial || stopRequested)) {
                            void finalizeWithText(latestPartial, { fromFallback: true });
                            return;
                        }
                        finished = true;
                        cleanupUi();
                        if (!aborted) {
                            const msg = String((ev && ev.message) || 'Không nhận dạng được giọng nói iOS.');
                            emitVoiceDiag('native_speech_err', { msg });
                            focusNativeKeyboardDictation(fallbackInputEl, onStatus, `⚠️ ${msg}`, true);
                        }
                        if (onEnd) onEnd();
                    }));
                }
                await nativeSpeech.start({ lang: lang || 'vi-VN' });
            } catch (err) {
                if (finished) return;
                finished = true;
                cleanupUi();
                const errMsg = String((err && err.message) || err || 'Không mở được Mic iOS.');
                emitVoiceDiag('native_speech_start_fail', { msg: errMsg });
                focusNativeKeyboardDictation(fallbackInputEl, onStatus, `⚠️ ${errMsg}`, true);
                if (onEnd) onEnd();
            }
        })();

        return ctrl;
    }

    function startWebVoiceRecognition({ buttonEl, fallbackInputEl, scope, onResult, onStatus, onEnd, lang = 'vi-VN', holdMode = false, promptTitle = 'Nói hoặc gõ câu lệnh CAD / phím tắt' }) {
        _ensureVoiceVisibilityGuard();
        if (activeVoiceRec && activeVoiceBtn === buttonEl) {
            try { activeVoiceRec.stop(); } catch (_) {}
            return null;
        }
        if (activeVoiceRec) {
            try { activeVoiceRec.abort(); } catch (_) {}
        }

        const kbFallbackFn = fallbackInputEl && typeof fallbackInputEl.focus === 'function'
            ? () => { try { fallbackInputEl.focus({ preventScroll: true }); } catch (_) { try { fallbackInputEl.focus(); } catch (__) {} } }
            : null;

        // Dismiss soft keyboard cleanly; only unlock WebAudio when NOT using Native iOS AVAudioSession
        if (fallbackInputEl && typeof fallbackInputEl.blur === 'function') {
            try { fallbackInputEl.blur(); } catch (_) {}
        }
        if (typeof document !== 'undefined' && document.activeElement && typeof document.activeElement.blur === 'function') {
            const tag = String(document.activeElement.tagName || '').toUpperCase();
            if (tag === 'INPUT' || tag === 'TEXTAREA') {
                try { document.activeElement.blur(); } catch (_) {}
            }
        }
        emitVoiceDiag('click_start', { lang: lang || 'vi-VN' });

        const nativeSpeech = _getCapPlugins()?.MTSpeech;
        if (nativeSpeech && typeof nativeSpeech.start === 'function') {
            return startNativeIosVoiceRecognition({ nativeSpeech, buttonEl, fallbackInputEl, onResult, onStatus, onEnd, lang });
        }
        unlockVoiceAudioContextSync();

        const isSecure = (typeof window === 'undefined')
            ? true
            : !!(window.isSecureContext || (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1')));
        if (!isSecure) {
            focusNativeKeyboardDictation(
                fallbackInputEl,
                onStatus,
                '⚠️ Đang mở HTTP LAN nên trình duyệt chặn Mic — mở HTTPS :8443 hoặc bấm phím 🎙️ trên bàn phím điện thoại!',
                true
            );
            if (onEnd) onEnd();
            return null;
        }

        const SpeechRec = (typeof window !== 'undefined') ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
        if (!SpeechRec) {
            if (typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
                return startWavVoiceCapture({ buttonEl, fallbackInputEl, scope, onResult, onStatus, onEnd });
            }
            const typed = (typeof window !== 'undefined' && typeof window.prompt === 'function')
                ? window.prompt(promptTitle + ' (bấm phím Mic 🎙️ trên bàn phím điện thoại):')
                : '';
            if (typed && typed.trim() && onResult) onResult(typed.trim());
            else focusNativeKeyboardDictation(fallbackInputEl, onStatus, '🎙️ Hãy bấm phím Mic trên bàn phím điện thoại để nhập giọng nói.');
            if (onEnd) onEnd();
            return null;
        }

        const rec = new SpeechRec();
        let webStopRequested = false;
        let webStopFallbackTimer = null;
        const safeStopWebRec = () => {
            if (webStopRequested) {
                try { rec.abort(); } catch (_) {}
                if (webStopFallbackTimer) { clearTimeout(webStopFallbackTimer); webStopFallbackTimer = null; }
                stopWave();
                setPcVoiceAudioDuck(false);
                if (buttonEl) buttonEl.classList.remove('listening');
                if (activeVoiceRec === voiceCtrl) { activeVoiceRec = null; activeVoiceBtn = null; }
                hideVoiceHud(0);
                if (onEnd) onEnd();
                return;
            }
            webStopRequested = true;
            showVoiceHud('⏳ Đang chốt... chạm lần nữa để hủy ngay', {
                listening: true,
                stopLabel: '⏹ Hủy ngay',
                onStop: safeStopWebRec,
                onKeyboardFallback: kbFallbackFn,
            });
            try { rec.stop(); } catch (_) {}
            webStopFallbackTimer = setTimeout(() => {
                if (activeVoiceRec === voiceCtrl) safeStopWebRec();
            }, 1200);
        };
        const voiceCtrl = {
            stop: safeStopWebRec,
            abort: () => { webStopRequested = true; safeStopWebRec(); },
        };
        activeVoiceRec = voiceCtrl;
        activeVoiceBtn = buttonEl;
        rec.lang = lang || 'vi-VN';
        rec.interimResults = true;
        rec.continuous = false;
        rec.maxAlternatives = 1;
        if (buttonEl) buttonEl.classList.add('listening');
        if (onStatus) onStatus('🎙️ Đang mở Micro...');
        showVoiceHud('🎙️ Đang mở Micro...', {
            listening: true,
            onStop: safeStopWebRec,
            onKeyboardFallback: kbFallbackFn,
        });
        haptic(14);
        let started = false;
        let got = false;
        let hadErr = false;
        let timedOut = false;
        let handlingServiceFallback = false;
        let accumulatedFinal = '';
        let latestInterim = '';
        let waveInterval = null;
        let startWatchdog = null;
        if (buttonEl && typeof spawnVoiceWaveFx === 'function') {
            waveInterval = setInterval(() => {
                if (activeVoiceRec === voiceCtrl) spawnVoiceWaveFx(buttonEl);
            }, 950);
        }
        const stopWave = () => {
            if (waveInterval) { clearInterval(waveInterval); waveInterval = null; }
        };
        const clearStartWatchdog = () => {
            if (startWatchdog) { clearTimeout(startWatchdog); startWatchdog = null; }
            if (webStopFallbackTimer) { clearTimeout(webStopFallbackTimer); webStopFallbackTimer = null; }
        };

        startWatchdog = setTimeout(() => {
            startWatchdog = null;
            if (started || hadErr || got || handlingServiceFallback) return;
            timedOut = true;
            stopWave();
            setPcVoiceAudioDuck(false);
            if (buttonEl) buttonEl.classList.remove('listening');
            if (activeVoiceRec === voiceCtrl) { activeVoiceRec = null; activeVoiceBtn = null; }
            try { rec.abort(); } catch (_) {}
            emitVoiceDiag('start_timeout', { lang: rec.lang });
            const timeoutMsg = '⚠️ Micro không phản hồi — bật "Đọc chính tả" trong Cài đặt iPhone → Cài đặt chung → Bàn phím & cấp quyền Mic cho Safari, hoặc bấm ⌨️ Dùng Mic bàn phím.';
            if (onStatus) onStatus(timeoutMsg);
            showVoiceHud(timeoutMsg, {
                error: true,
                autoHideMs: 7000,
                onKeyboardFallback: kbFallbackFn,
            });
            if (onEnd) onEnd();
        }, 4000);

        rec.onstart = () => {
            started = true;
            clearStartWatchdog();
            emitVoiceDiag('onstart', { lang: rec.lang });
            const liveMsg = `🔴 Đang nghe (${rec.lang}) — hãy nói ngay...`;
            if (onStatus) onStatus(liveMsg);
            showVoiceHud(liveMsg, {
                listening: true,
                onStop: safeStopWebRec,
                onKeyboardFallback: kbFallbackFn,
            });
        };
        rec.onaudiostart = () => {
            started = true;
            clearStartWatchdog();
        };
        rec.onspeechstart = () => {
            emitVoiceDiag('onspeechstart', { lang: rec.lang });
        };
        rec.onnomatch = () => {
            emitVoiceDiag('onnomatch', { lang: rec.lang });
        };
        rec.onresult = (ev) => {
            started = true;
            clearStartWatchdog();
            let rebuiltFinal = '';
            let rebuiltInterim = '';
            const resList = ev.results || [];
            for (let i = 0; i < resList.length; i++) {
                const item = resList[i];
                const seg = item && item[0] ? String(item[0].transcript || '') : '';
                if (!seg) continue;
                if (item.isFinal) rebuiltFinal += seg + ' ';
                else rebuiltInterim += seg + ' ';
            }
            accumulatedFinal = rebuiltFinal.trim();
            latestInterim = rebuiltInterim.trim();
            const livePreview = (accumulatedFinal + (latestInterim ? ' ' + latestInterim : '')).trim();
            if (livePreview) {
                if (onStatus) onStatus('🎙️ "' + livePreview + '"');
                showVoiceHud('🎙️ "' + livePreview + '"', {
                    listening: true,
                    onStop: safeStopWebRec,
                });
            }
            if (accumulatedFinal && !got) {
                got = true;
                latestInterim = '';
                emitVoiceDiag('onresult_final', { len: accumulatedFinal.length });
                setPcVoiceAudioDuck(false);
                try { rec.stop(); } catch (_) {}
                if (onResult) onResult(accumulatedFinal);
            }
        };
        rec.onerror = (ev) => {
            if (timedOut) return;
            hadErr = true;
            clearStartWatchdog();
            stopWave();
            const code = String(ev?.error || 'unknown');
            emitVoiceDiag('onerror', { code, msg: String(ev?.message || '') });
            const hasGUM = typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function';
            if ((code === 'service-not-allowed' || code === 'network') && !got && hasGUM) {
                handlingServiceFallback = true;
                getPcAiSttProvider().then((provider) => {
                    if ((provider && provider !== 'local') || String(rec.lang || '').toLowerCase().startsWith('en')) {
                        if (activeVoiceRec === voiceCtrl) { activeVoiceRec = null; activeVoiceBtn = null; }
                        startWavVoiceCapture({ buttonEl, fallbackInputEl, scope, onResult, onStatus, onEnd });
                    } else {
                        setPcVoiceAudioDuck(false);
                        if (buttonEl) buttonEl.classList.remove('listening');
                        if (activeVoiceRec === voiceCtrl) { activeVoiceRec = null; activeVoiceBtn = null; }
                        const blockMsg = '⚠️ Safari chặn WebSpeech LAN — hãy bật "Đọc chính tả" trong Cài đặt iPhone → Cài đặt chung → Bàn phím, hoặc bấm ⌨️ Dùng Mic bàn phím.';
                        if (onStatus) onStatus(blockMsg);
                        showVoiceHud(blockMsg, {
                            error: true,
                            autoHideMs: 7000,
                            onKeyboardFallback: kbFallbackFn,
                        });
                        if (onEnd) onEnd();
                    }
                }).catch(() => { setPcVoiceAudioDuck(false); });
                return;
            }
            setPcVoiceAudioDuck(false);
            const errMap = {
                'not-allowed': '⚠️ Chưa cấp quyền Mic cho trình duyệt — hoặc bấm phím 🎙️ trên bàn phím điện thoại.',
                'service-not-allowed': '⚠️ Safari chặn WebSpeech LAN — hãy bật "Đọc chính tả" trên iPhone hoặc bấm ⌨️ Dùng Mic bàn phím.',
                'no-speech': 'Chưa nghe thấy tiếng nói, thử nói gần mic hơn.',
                'audio-capture': '⚠️ Không tìm thấy Micro trên thiết bị.',
                'network': '⚠️ Lỗi mạng nhận diện giọng nói — dùng phím 🎙️ trên bàn phím điện thoại.',
                'aborted': 'Đã dừng nghe giọng nói.',
            };
            const msg = errMap[code] || ('⚠️ Lỗi mic: ' + code);
            if (onStatus) onStatus(msg);
            showVoiceHud(msg, {
                error: true,
                autoHideMs: 6000,
                onKeyboardFallback: kbFallbackFn,
            });
            if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
                focusNativeKeyboardDictation(fallbackInputEl, onStatus, msg);
            }
        };
        rec.onend = () => {
            clearStartWatchdog();
            stopWave();
            emitVoiceDiag('onend', {
                started,
                got,
                hadErr,
                finalLen: accumulatedFinal.length,
                interimLen: latestInterim.length,
            });
            if (timedOut || handlingServiceFallback) return;
            setPcVoiceAudioDuck(false);
            if (buttonEl) buttonEl.classList.remove('listening');
            if (activeVoiceRec === voiceCtrl) { activeVoiceRec = null; activeVoiceBtn = null; }
            const fullSpoken = (accumulatedFinal + (latestInterim ? ' ' + latestInterim : '')).trim();
            if (!got && fullSpoken) {
                got = true;
                if (onResult) onResult(fullSpoken);
            } else if (!got && !hadErr) {
                const emptyMsg = 'Chưa nghe thấy giọng nói — nói gần mic hơn, kiểm tra bật Đọc chính tả trên iPhone, hoặc dùng ⌨️ Mic bàn phím';
                if (onStatus) onStatus(emptyMsg);
                showVoiceHud(emptyMsg, {
                    error: true,
                    autoHideMs: 6000,
                    onKeyboardFallback: kbFallbackFn,
                });
            }
            if (onEnd) onEnd();
        };
        try {
            setPcVoiceAudioDuck(true);
            rec.start();
        } catch (_err) {
            clearStartWatchdog();
            stopWave();
            emitVoiceDiag('start_exception', { msg: String(_err && _err.message ? _err.message : _err) });
            if (buttonEl) buttonEl.classList.remove('listening');
            if (activeVoiceRec === rec) { activeVoiceRec = null; activeVoiceBtn = null; }
            if (typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
                return startWavVoiceCapture({ buttonEl, fallbackInputEl, scope, onResult, onStatus, onEnd });
            }
            setPcVoiceAudioDuck(false);
            focusNativeKeyboardDictation(fallbackInputEl, onStatus, '⚠️ Không bật được Mic trình duyệt — dùng phím 🎙️ trên bàn phím.');
            if (onEnd) onEnd();
            return null;
        }
        return rec;
    }

    let qpEditTarget = { envKey: 'inventor:part', slotIdx: 0 };
    let qpEditMode = 'func';
    let qpEditSteps = [];
    let qpComboState = { mods: new Set(), mainKey: '' };

    const FUNCTION_KEY_LIST = ['esc','enter','tab','space','delete','backspace','home','end','f1','f2','f3','f4','f5','f6','f7','f8','f9','f10','f11','f12','up','down','left','right'];
    const COMBO_KEY_LIST = ['a','b','c','d','e','f','g','h','i','j','k','l','m','n','o','p','q','r','s','t','u','v','w','x','y','z','0','1','2','3','4','5','6','7','8','9','tab','enter','esc','space','delete','f1','f2','f3','f4','f5','f6','f7','f8','f11','f12'];
    const COMBO_PRESETS = [
        { label: 'Undo [Ctrl+Z]', cmd: 'key:ctrl+z' },
        { label: 'Redo [Ctrl+Y]', cmd: 'key:ctrl+y' },
        { label: 'Save [Ctrl+S]', cmd: 'key:ctrl+s' },
        { label: 'Save As [Ctrl+Shift+S]', cmd: 'key:ctrl+shift+s' },
        { label: 'Copy [Ctrl+C]', cmd: 'key:ctrl+c' },
        { label: 'Paste [Ctrl+V]', cmd: 'key:ctrl+v' },
        { label: 'Đổi App [Alt+Tab]', cmd: 'key:alt+tab' },
        { label: 'Chụp màn [Win+Shift+S]', cmd: 'key:win+shift+s' },
        { label: 'Normal To [Ctrl+8]', cmd: 'key:ctrl+8' },
        { label: 'Isometric [Ctrl+7]', cmd: 'key:ctrl+7' }
    ];
    const MACRO_TEMPLATES = [
        { label: 'Zoom Extents (ESC+Z+Space+E+Space)', steps: [{type:'key',value:'esc'},{type:'delay',ms:50},{type:'cad',value:'z;e'}] },
        { label: 'Hủy & Trim CAD (ESC+TR+Space)', steps: [{type:'key',value:'esc'},{type:'delay',ms:50},{type:'cad',value:'tr'}] },
        { label: 'OK & Thoát (Enter+Esc)', steps: [{type:'key',value:'enter'},{type:'delay',ms:80},{type:'key',value:'esc'}] },
        { label: 'Sketch + Nhìn thẳng', steps: [{type:'cmd',value:'PartSketch2DCmd'},{type:'delay',ms:90},{type:'cmd',value:'AppLookAtCmd'}] },
        { label: 'Copy + Paste nhanh', steps: [{type:'key',value:'ctrl+c'},{type:'delay',ms:60},{type:'key',value:'ctrl+v'}] },
        { label: 'Chọn tất & Xóa', steps: [{type:'key',value:'ctrl+a'},{type:'delay',ms:60},{type:'key',value:'delete'}] }
    ];

    function updateQpEditPreview() {
        const lbl = (document.getElementById('qp-edit-label')?.value || '').trim();
        const cmd = (document.getElementById('qp-edit-cmd')?.value || '').trim();
        const box = document.getElementById('qp-edit-preview-icon');
        if (box) {
            box.innerHTML = getCadCommandIcon({
                label: lbl || 'Lệnh',
                command: cmd,
                kind: qpEditMode,
                steps: qpEditMode === 'macro' ? qpEditSteps : null
            }).svg;
        }
    }
    function renderMacroStepsList() {
        const list = document.getElementById('qp-macro-steps-list');
        const cmdEl = document.getElementById('qp-edit-cmd');
        if (cmdEl && qpEditMode === 'macro') {
            cmdEl.value = 'macro:' + qpEditSteps.map(s => s.type === 'delay' ? `${s.ms}ms` : s.value).join(' → ');
        }
        updateQpEditPreview();
        if (!list) return;
        list.replaceChildren();
        if (!qpEditSteps.length) {
            const empty = document.createElement('div');
            empty.style.cssText = 'font-size:0.72rem;color:#64748b;padding:6px';
            empty.textContent = 'Chưa có bước nào. Chọn mẫu trên hoặc thêm phím/lệnh bên dưới.';
            list.appendChild(empty);
            return;
        }
        qpEditSteps.forEach((st, i) => {
            const row = document.createElement('div');
            row.className = 'qp-macro-step';
            const tag = st.type === 'delay'
                ? `⏳ Dừng ${st.ms}ms`
                : (st.type === 'cad'
                    ? `📐 CAD '${String(st.value || '').toUpperCase()}' + Space`
                    : (st.type === 'seq'
                        ? `🔤 Chuỗi '${String(st.value || '').toUpperCase()}'`
                        : (st.type === 'cmd' ? `⚙️ Lệnh: ${st.value}` : `⌨️ Phím: ${String(st.value || '').toUpperCase()}`)));
            const span = document.createElement('span');
            span.textContent = `${i + 1}. ${tag}`;
            const del = document.createElement('button');
            del.type = 'button';
            del.textContent = 'Xóa';
            del.addEventListener('click', () => {
                qpEditSteps.splice(i, 1);
                renderMacroStepsList();
            });
            row.appendChild(span);
            row.appendChild(del);
            list.appendChild(row);
        });
    }
    function syncComboBuilderToCmd() {
        const mods = ['ctrl', 'shift', 'alt', 'win'].filter(m => qpComboState.mods.has(m));
        const key = qpComboState.mainKey;
        const comboStr = key ? [...mods, key].join('+') : mods.join('+');
        const cmdEl = document.getElementById('qp-edit-cmd');
        const lblEl = document.getElementById('qp-edit-label');
        if (cmdEl && comboStr) cmdEl.value = 'key:' + comboStr;
        if (lblEl && (!lblEl.value.trim() || lblEl.dataset.auto === '1') && comboStr) {
            lblEl.value = comboStr.toUpperCase();
            lblEl.dataset.auto = '1';
        }
        document.querySelectorAll('#qp-combo-mods .qp-mod-chip').forEach(ch => {
            ch.classList.toggle('active', qpComboState.mods.has(ch.dataset.mod));
        });
        document.querySelectorAll('#qp-combo-keys .qp-key-chip').forEach(kEl => {
            kEl.classList.toggle('selected', kEl.dataset.k === qpComboState.mainKey);
        });
        updateQpEditPreview();
    }
    function switchQpEditMode(mode) {
        qpEditMode = mode;
        document.querySelectorAll('#qp-edit-mode-tabs .qp-mode-btn').forEach(b => b.classList.toggle('active', b.dataset.editMode === mode));
        const funcP = document.getElementById('qp-pane-func');
        const comboP = document.getElementById('qp-pane-combo');
        const macroP = document.getElementById('qp-pane-macro');
        if (funcP) funcP.style.display = mode === 'func' ? 'block' : 'none';
        if (comboP) comboP.style.display = mode === 'combo' ? 'block' : 'none';
        if (macroP) macroP.style.display = mode === 'macro' ? 'block' : 'none';
        if (mode === 'macro') renderMacroStepsList();
        else if (mode === 'combo') syncComboBuilderToCmd();
        else updateQpEditPreview();
    }
    function openQuickpadSlotEditor(envKey, slotIdx, currentItem) {
        const modal = document.getElementById('qp-edit-modal');
        if (!modal) return;
        qpEditTarget = { envKey, slotIdx };
        const isOrbit = String(envKey).startsWith('orbit:');
        const envMeta = QUICKPAD_ENV_DEFS[envKey];
        const scopeName = isOrbit ? ('3D Orbit · ' + ((PROFILES[envKey.slice(6)] && PROFILES[envKey.slice(6)].name) || envKey.slice(6))) : ((envMeta && envMeta.name) || envKey);
        const title = document.getElementById('qp-edit-title');
        if (title) title.textContent = `Cấu hình Nút #${slotIdx + 1} · ${scopeName}`;
        const lblEl = document.getElementById('qp-edit-label');
        const cmdEl = document.getElementById('qp-edit-cmd');
        const lockEl = document.getElementById('qp-edit-locked');
        if (lockEl) lockEl.checked = !!(currentItem && currentItem.locked);
        if (lblEl) { lblEl.value = (currentItem && currentItem.label) || ''; lblEl.dataset.auto = ''; }
        const curCmd = (currentItem && (currentItem.command || (currentItem.key ? 'key:' + currentItem.key : ''))) || '';
        if (cmdEl) cmdEl.value = curCmd;

        // Populate Mode 1 (Chức năng): Catalog + PC Function Keys
        const funcPane = document.getElementById('qp-pane-func');
        if (funcPane) {
            funcPane.replaceChildren();
            const aiHost = document.createElement('div');
            aiHost.id = 'qp-modal-ai-picks';
            funcPane.appendChild(aiHost);
            if (aiSuggestionsCache[envKey]) renderModalAiSuggestions(envKey, aiSuggestionsCache[envKey]);
            fetchAiSuggestions(envKey);
            const fnHdr = document.createElement('div');
            fnHdr.style.cssText = 'font-size:0.7rem;font-weight:800;color:#22c55e;text-transform:uppercase;margin:4px 0 5px;letter-spacing:0.4px';
            fnHdr.textContent = 'Phím chức năng PC (1 chạm)';
            funcPane.appendChild(fnHdr);
            const fnGrid = document.createElement('div');
            fnGrid.className = 'qp-key-chip-grid';
            FUNCTION_KEY_LIST.forEach(fk => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'qp-key-chip';
                b.textContent = fk.toUpperCase();
                if (curCmd.toLowerCase() === 'key:' + fk) b.classList.add('selected');
                b.addEventListener('click', () => {
                    if (lblEl) { lblEl.value = fk.toUpperCase(); lblEl.dataset.auto = ''; }
                    if (cmdEl) cmdEl.value = 'key:' + fk;
                    updateQpEditPreview();
                    haptic(10);
                });
                fnGrid.appendChild(b);
            });
            funcPane.appendChild(fnGrid);

            CAD_COMMAND_CATALOG.forEach(group => {
                const hdr = document.createElement('div');
                hdr.style.cssText = 'font-size:0.7rem;font-weight:800;color:#38bdf8;text-transform:uppercase;margin:6px 0 5px;letter-spacing:0.4px';
                hdr.textContent = group.group;
                funcPane.appendChild(hdr);
                const grid = document.createElement('div');
                grid.className = 'qp-cat-grid';
                group.items.forEach(c => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'qp-pick-item';
                    btn.innerHTML = `${getCadCommandIcon(c).svg}<span>${c.label}</span>`;
                    if (cmdEl && cmdEl.value.toLowerCase() === String(c.command).toLowerCase()) btn.classList.add('selected');
                    btn.addEventListener('click', () => {
                        if (lblEl) { lblEl.value = c.label; lblEl.dataset.auto = ''; }
                        if (cmdEl) cmdEl.value = c.command;
                        funcPane.querySelectorAll('.qp-pick-item').forEach(x => x.classList.remove('selected'));
                        btn.classList.add('selected');
                        updateQpEditPreview();
                        haptic(10);
                    });
                    grid.appendChild(btn);
                });
                funcPane.appendChild(grid);
            });
        }

        // Populate Mode 2 (Tổ hợp) keys + presets
        qpComboState = { mods: new Set(), mainKey: '' };
        if (curCmd.startsWith('key:') && curCmd.includes('+')) {
            const parts = curCmd.slice(4).toLowerCase().split('+').filter(Boolean);
            parts.slice(0, -1).forEach(m => qpComboState.mods.add(m));
            qpComboState.mainKey = parts[parts.length - 1] || '';
        }
        const cKeys = document.getElementById('qp-combo-keys');
        if (cKeys && cKeys.dataset.init !== '1') {
            cKeys.dataset.init = '1';
            COMBO_KEY_LIST.forEach(k => {
                const ch = document.createElement('button');
                ch.type = 'button';
                ch.className = 'qp-key-chip';
                ch.dataset.k = k;
                ch.textContent = k.toUpperCase();
                ch.addEventListener('click', () => {
                    qpComboState.mainKey = k;
                    syncComboBuilderToCmd();
                    haptic(8);
                });
                cKeys.appendChild(ch);
            });
        }
        const cPresets = document.getElementById('qp-combo-presets');
        if (cPresets && cPresets.dataset.init !== '1') {
            cPresets.dataset.init = '1';
            COMBO_PRESETS.forEach(pr => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'qp-pick-item';
                b.innerHTML = `${getCadCommandIcon({ label: pr.label, command: pr.cmd }).svg}<span>${pr.label}</span>`;
                b.addEventListener('click', () => {
                    const parts = pr.cmd.slice(4).split('+');
                    qpComboState.mods = new Set(parts.slice(0, -1));
                    qpComboState.mainKey = parts[parts.length - 1];
                    if (lblEl) { lblEl.value = pr.label; lblEl.dataset.auto = ''; }
                    syncComboBuilderToCmd();
                    haptic(10);
                });
                cPresets.appendChild(b);
            });
        }

        // Populate Mode 3 (Macro)
        qpEditSteps = (currentItem && Array.isArray(currentItem.steps)) ? JSON.parse(JSON.stringify(currentItem.steps)) : [];
        if (typeof renderQpUserMacrosList === 'function') renderQpUserMacrosList();
        const mTpls = document.getElementById('qp-macro-templates');
        if (mTpls && mTpls.dataset.init !== '1') {
            mTpls.dataset.init = '1';
            MACRO_TEMPLATES.forEach(tpl => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'qp-pick-item';
                b.innerHTML = `${CAD_MACRO_ICON.svg}<span>${tpl.label}</span>`;
                b.addEventListener('click', () => {
                    qpEditSteps = JSON.parse(JSON.stringify(tpl.steps));
                    if (lblEl && !lblEl.value.trim()) { lblEl.value = tpl.label.split('(')[0].trim(); lblEl.dataset.auto = ''; }
                    renderMacroStepsList();
                    haptic(12);
                });
                mTpls.appendChild(b);
            });
        }

        const initialMode = (currentItem && (currentItem.kind === 'macro' || (Array.isArray(currentItem.steps) && currentItem.steps.length)))
            ? 'macro'
            : ((currentItem && currentItem.kind === 'combo') || (curCmd.startsWith('key:') && curCmd.includes('+')))
                ? 'combo'
                : 'func';
        switchQpEditMode(initialMode);
        modal.classList.add('open');
        haptic(20);
    }
    (function wireQuickpadModal() {
        const modal = document.getElementById('qp-edit-modal');
        const closeBtn = document.getElementById('btn-close-qp-edit');
        const lblEl = document.getElementById('qp-edit-label');
        const cmdEl = document.getElementById('qp-edit-cmd');
        const saveBtn = document.getElementById('btn-qp-slot-save');
        const resetBtn = document.getElementById('btn-qp-slot-reset');
        if (closeBtn) closeBtn.addEventListener('click', () => modal.classList.remove('open'));
        if (lblEl) lblEl.addEventListener('input', () => { lblEl.dataset.auto = ''; updateQpEditPreview(); });
        if (cmdEl) cmdEl.addEventListener('input', updateQpEditPreview);

        document.querySelectorAll('#qp-edit-mode-tabs .qp-mode-btn').forEach(btn => {
            btn.addEventListener('click', () => { switchQpEditMode(btn.dataset.editMode); haptic(8); });
        });
        document.querySelectorAll('#qp-combo-mods .qp-mod-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                const m = chip.dataset.mod;
                if (qpComboState.mods.has(m)) qpComboState.mods.delete(m);
                else qpComboState.mods.add(m);
                syncComboBuilderToCmd();
                haptic(8);
            });
        });
        const addCadStepBtn = document.getElementById('btn-macro-add-cad');
        const addStepBtn = document.getElementById('btn-macro-add-key');
        const addDelayBtn = document.getElementById('btn-macro-add-delay');
        const stepInput = document.getElementById('qp-macro-step-input');
        const knownPhoneKeys = new Set([
            ...FUNCTION_KEY_LIST,
            'shift', 'ctrl', 'alt', 'win', 'insert', 'pageup', 'pagedown', 'spacebar', 'del', 'bs', 'cach', 'cách'
        ]);
        const pushPhoneMacroStep = (rawVal, forceCad = false) => {
            const raw = String(rawVal || '').trim();
            if (!raw) return;
            const low = raw.toLowerCase();
            const aliasMap = { 'cách': 'space', 'cach': 'space', 'ship': 'shift' };
            const normLow = aliasMap[low] || low;
            if (forceCad || low.startsWith('cad:')) {
                const alias = low.startsWith('cad:') ? raw.slice(4).trim() : raw;
                if (alias) qpEditSteps.push({ type: 'cad', value: alias.toLowerCase(), submit: 'space' });
            } else if (low.startsWith('seq:')) {
                const s = raw.slice(4).trim().toLowerCase();
                if (s) qpEditSteps.push({ type: 'seq', value: s });
            } else if (low.startsWith('key:')) {
                qpEditSteps.push({ type: 'key', value: raw.slice(4).trim().toLowerCase() });
            } else if (/^(Part|Sketch|Assembly|Drawing|SheetMetal|App)[A-Za-z0-9]+Cmd$/.test(raw)) {
                qpEditSteps.push({ type: 'cmd', value: raw });
            } else if (normLow.length === 1 || normLow.includes('+') || knownPhoneKeys.has(normLow)) {
                qpEditSteps.push({ type: 'key', value: normLow });
            } else if (String(qpEditTarget.envKey || '').includes('revit')) {
                qpEditSteps.push({ type: 'seq', value: normLow });
            } else if (normLow.length >= 2 && !normLow.includes(' ')) {
                qpEditSteps.push({ type: 'cad', value: normLow, submit: 'space' });
            } else {
                qpEditSteps.push({ type: 'key', value: normLow });
            }
            if (stepInput) stepInput.value = '';
            renderMacroStepsList();
            haptic(8);
        };
        document.querySelectorAll('#qp-macro-quick-keys .qp-mkey-btn').forEach(kb => {
            kb.addEventListener('click', () => pushPhoneMacroStep(kb.dataset.mkey || '', false));
        });
        if (addCadStepBtn) addCadStepBtn.addEventListener('click', () => pushPhoneMacroStep(stepInput?.value || '', true));
        if (addStepBtn) addStepBtn.addEventListener('click', () => pushPhoneMacroStep(stepInput?.value || '', false));
        const voiceCmdBtn = document.getElementById('btn-qp-voice-cmd');
        if (voiceCmdBtn) voiceCmdBtn.addEventListener('click', () => {
            startWebVoiceRecognition({
                buttonEl: voiceCmdBtn,
                promptTitle: 'Nói hoặc gõ tên lệnh CAD / tổ hợp phím / macro',
                onResult: async (spoken) => {
                    const res = await parseVoiceCommandWithAi(spoken, qpEditTarget.envKey);
                    if (!res) return;
                    if (lblEl) { lblEl.value = res.label || spoken.slice(0, 18); lblEl.dataset.auto = ''; }
                    if (res.kind === 'macro' && Array.isArray(res.steps) && res.steps.length) {
                        qpEditSteps = JSON.parse(JSON.stringify(res.steps));
                        switchQpEditMode('macro');
                    } else if (res.kind === 'combo' && String(res.command || '').startsWith('key:')) {
                        if (cmdEl) cmdEl.value = res.command;
                        const parts = res.command.slice(4).toLowerCase().split('+').filter(Boolean);
                        qpComboState = { mods: new Set(parts.slice(0, -1)), mainKey: parts[parts.length - 1] || '' };
                        switchQpEditMode('combo');
                    } else {
                        if (cmdEl) cmdEl.value = res.command || spoken;
                        switchQpEditMode('func');
                    }
                    showConnectionToast(`🎙️ AI nhận diện: ${res.label} (${res.command})`);
                }
            });
        });
        const voiceMacroBtn = document.getElementById('btn-qp-voice-macro');
        if (voiceMacroBtn) voiceMacroBtn.addEventListener('click', () => {
            startWebVoiceRecognition({
                buttonEl: voiceMacroBtn,
                promptTitle: 'Nói bước hoặc chuỗi Macro (vd: tạo sketch rồi nhìn thẳng)',
                onResult: async (spoken) => {
                    const res = await parseVoiceCommandWithAi(spoken, qpEditTarget.envKey);
                    if (res && res.kind === 'macro' && Array.isArray(res.steps) && res.steps.length) {
                        res.steps.forEach(s => qpEditSteps.push(s));
                        if (lblEl && !lblEl.value.trim()) lblEl.value = res.label || 'Macro Voice';
                    } else if (res && res.command && res.kind !== 'text') {
                        if (String(res.command).startsWith('key:')) qpEditSteps.push({ type: 'key', value: res.command.slice(4) });
                        else qpEditSteps.push({ type: 'cmd', value: res.command });
                    } else if (stepInput) {
                        stepInput.value = spoken;
                        return;
                    }
                    renderMacroStepsList();
                }
            });
        });
        const replaceToggleBtn = document.getElementById('btn-qp-replace-mode');
        if (replaceToggleBtn) replaceToggleBtn.addEventListener('click', () => {
            qpQuickReplaceMode = !qpQuickReplaceMode;
            replaceToggleBtn.classList.toggle('active', qpQuickReplaceMode);
            applyProfile(activeProfile ? activeProfile.id : 'inventor');
            haptic(12);
        });
        const collapseAiBtn = document.getElementById('btn-qp-ai-collapse');
        const reportBtn = document.getElementById('btn-qp-report');
        if (reportBtn) reportBtn.addEventListener('click', () => {
            const box = document.getElementById('qp-ai-report-box');
            if (!box) return;
            const open = box.style.display === 'none';
            box.style.display = open ? 'block' : 'none';
            reportBtn.classList.toggle('active', open);
            if (open && typeof fetchAndRenderQuickpadReport === 'function') fetchAndRenderQuickpadReport();
            haptic(10);
        });
        const autoOptBtn = document.getElementById('btn-qp-auto-opt');
        if (autoOptBtn) autoOptBtn.addEventListener('click', () => runAiAutoOptimize());
        const undoOptBtn = document.getElementById('btn-qp-undo-opt');
        if (undoOptBtn) undoOptBtn.addEventListener('click', () => undoAiAutoOptimize());
        if (collapseAiBtn) collapseAiBtn.addEventListener('click', () => {
            qpAiCollapsed = !qpAiCollapsed;
            collapseAiBtn.textContent = qpAiCollapsed ? 'Mở gợi ý' : 'Thu gọn';
            const sc = resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle);
            renderQuickpadAiBar(sc, aiSuggestionsCache[sc] || getOfflineLocalSuggestions(sc));
            haptic(8);
        });
        if (addDelayBtn) addDelayBtn.addEventListener('click', () => {
            qpEditSteps.push({ type: 'delay', ms: 60 });
            renderMacroStepsList();
            haptic(8);
        });

        const persistSlot = (newItem) => {
            const ek = qpEditTarget.envKey;
            const isOrbit = String(ek).startsWith('orbit:');
            const bucket = isOrbit ? 'orbitCustomMacros' : 'quickpadOverrides';
            if (!config[bucket] || typeof config[bucket] !== 'object') config[bucket] = {};
            const arr = Array.isArray(config[bucket][ek]) ? [...config[bucket][ek]] : [];
            arr[qpEditTarget.slotIdx] = newItem;
            fetch('/api/ai/apply-suggestion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scope: ek, slotIdx: qpEditTarget.slotIdx, command: newItem.command || '', label: newItem.label || '', kind: newItem.kind || 'func', steps: newItem.steps || null, locked: !!newItem.locked }) }).then(() => fetchAiSuggestions(ek)).catch(() => {});
            config[bucket][ek] = arr;
            saveSettings();
            applyProfile(activeProfile.id);
            renderSettingsQuickpadGrid();
        };
        if (saveBtn) saveBtn.addEventListener('click', () => {
            const label = (lblEl?.value || '').trim();
            if (!label) return;
            if (qpEditMode === 'macro') {
                if (!qpEditSteps.length) return;
                const lockFlag = !!(document.getElementById('qp-edit-locked')?.checked);
                const savedSteps = JSON.parse(JSON.stringify(qpEditSteps));
                persistSlot({ label, kind: 'macro', steps: savedSteps, locked: lockFlag });
                fetch('/api/macros/library', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        action: 'upsert',
                        macro: {
                            name: label,
                            app: 'all',
                            steps: savedSteps,
                            description: `Tạo từ điện thoại (${qpEditTarget.envKey || 'all'})`,
                        },
                    }),
                }).then(r => r.json()).then(d => {
                    if (d && Array.isArray(d.macros)) hydrateMacroLibrary(d.macros);
                }).catch(() => {});
            } else {
                const cmdRaw = (cmdEl?.value || '').trim();
                if (!cmdRaw) return;
                const lowCmd = cmdRaw.toLowerCase();
                const item = lowCmd.startsWith('cad:')
                    ? { label, kind: 'cad', command: lowCmd }
                    : (lowCmd.startsWith('seq:')
                        ? { label, kind: 'seq', command: lowCmd }
                        : (lowCmd.startsWith('key:')
                            ? { label, kind: qpEditMode, command: lowCmd, key: lowCmd.slice(4) }
                            : { label, kind: 'func', command: cmdRaw, key: 'inventor:' + cmdRaw }));
                item.locked = !!(document.getElementById('qp-edit-locked')?.checked);
                persistSlot(item);
            }
            modal.classList.remove('open');
            haptic(18);
        });
        if (resetBtn) resetBtn.addEventListener('click', () => {
            const ek = qpEditTarget.envKey;
            const bucket = String(ek).startsWith('orbit:') ? 'orbitCustomMacros' : 'quickpadOverrides';
            if (config[bucket] && Array.isArray(config[bucket][ek])) {
                config[bucket][ek][qpEditTarget.slotIdx] = null;
                saveSettings();
                applyProfile(activeProfile.id);
                renderSettingsQuickpadGrid();
            }
            modal.classList.remove('open');
            haptic(14);
        });
    })();

    // ============================================================
    // MACRO LIBRARY SYNC (Quản lý & lập trình thư viện trên PC Studio)
    // ============================================================
    let macroLibrary = [];

    function hydrateMacroLibrary(macros) {
        if (!Array.isArray(macros)) return;
        macroLibrary = macros.filter(m => m && typeof m === 'object' && Array.isArray(m.steps) && m.steps.length);
        renderQpUserMacrosList();
    }

    function renderQpUserMacrosList() {
        const box = document.getElementById('qp-user-macros-list');
        if (!box) return;
        box.replaceChildren();
        if (!macroLibrary.length) {
            const empty = document.createElement('div');
            empty.style.cssText = 'grid-column:1/-1;font-size:0.7rem;color:#64748b;padding:4px 2px';
            empty.textContent = 'Chưa có Macro trong Thư viện PC Studio. Hãy tạo ở tab 📚 Thư viện Macro trên PC Studio hoặc ghép bước bên dưới.';
            box.appendChild(empty);
            return;
        }
        const curApp = ((activeProfile && activeProfile.id) || 'all').toLowerCase();
        const sorted = [...macroLibrary].sort((a, b) => {
            const sa = a.app === curApp ? 0 : (a.app === 'all' ? 1 : 2);
            const sb = b.app === curApp ? 0 : (b.app === 'all' ? 1 : 2);
            return sa - sb;
        });
        sorted.forEach(m => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'qp-pick-item';
            const tag = String(m.app || 'all').toUpperCase();
            b.innerHTML = `${CAD_MACRO_ICON.svg}<span>[${tag}] ${m.name} (${m.steps.length})</span>`;
            b.addEventListener('click', () => {
                qpEditSteps = JSON.parse(JSON.stringify(m.steps));
                const lblEl = document.getElementById('qp-edit-label');
                if (lblEl) { lblEl.value = String(m.name || 'Macro').slice(0, 18); lblEl.dataset.auto = ''; }
                renderMacroStepsList();
                haptic(12);
            });
            box.appendChild(b);
        });
    }

    (function wireQuickpadMacroPicker() {
        const clearBtn = document.getElementById('btn-qp-new-macro');
        if (clearBtn) clearBtn.addEventListener('click', () => {
            qpEditSteps = [];
            const lblEl = document.getElementById('qp-edit-label');
            if (lblEl) lblEl.value = '';
            renderMacroStepsList();
        });
    })();

    fetch('/api/macros/library').then(r => r.json()).then(d => { if (d && Array.isArray(d.macros)) hydrateMacroLibrary(d.macros); }).catch(() => {});

    let registeredCustomApps = [];
    function hydrateCustomAppsRegistry(apps) {
        if (!Array.isArray(apps)) return;
        registeredCustomApps = apps;
        apps.forEach(a => {
            if (!a || !a.appId) return;
            const aid = String(a.appId).toLowerCase();
            const cmds = Array.isArray(a.defaultCommands) && a.defaultCommands.length
                ? a.defaultCommands.map(c => ({ label: c.label, command: c.command, kind: c.kind || (String(c.command).startsWith('cad:') ? 'cad' : 'func') }))
                : [{ label: 'Line [L]', command: 'cad:l', kind: 'cad' }, { label: 'Trim [TR]', command: 'cad:tr', kind: 'cad' }, { label: 'Undo', command: 'key:ctrl+z', kind: 'combo' }, { label: 'ESC', command: 'key:esc', kind: 'func' }];
            PROFILES[aid] = {
                id: aid,
                name: a.name || aid,
                sub: `${a.cadNavPreset || 'autocad'} · ${a.cliSubmit === 'enter' ? 'Enter' : 'Space tự nhận'}`,
                theme: (a.cadNavPreset === 'blender' || a.cadNavPreset === 'rhino') ? 'theme-blender' : (a.cadNavPreset === 'solidworks' ? 'theme-solidworks' : 'theme-autocad'),
                orbitAction: 'orbit',
                panAction: 'pan',
                zoomAction: 'smooth_zoom',
                fitKey: a.fitKey || 'f6',
                cliSubmit: a.cliSubmit || 'space',
                macros: cmds.slice(0, 7)
            };
            QUICKPAD_ENV_DEFS[`cad:${aid}`] = { name: a.name || aid, items: cmds };
        });
        const sel = document.getElementById('cfg-qp-env-select');
        if (sel) sel.dataset.populated = '';
        if (typeof ensureSettingsEnvOptions === 'function') ensureSettingsEnvOptions();
        if (typeof renderProfileList === 'function') renderProfileList();
    }
    function renderQuickpadReport(rep) {
        const box = document.getElementById('qp-ai-report-box');
        if (!box) return;
        const softs = (rep && Array.isArray(rep.softwares)) ? rep.softwares : [];
        const topAll = (rep && Array.isArray(rep.overallTopCommands)) ? rep.overallTopCommands : [];
        if (!softs.length && !topAll.length) {
            box.innerHTML = '<div style="font-size:0.72rem;color:#94a3b8">Chưa có dữ liệu báo cáo — hãy thao tác thêm trên CAD hoặc PC.</div>';
            return;
        }
        const pal = ['#38bdf8', '#f59e0b', '#10b981', '#a855f7', '#f43f5e', '#06b6d4'];
        const maxSw = Math.max(1, ...softs.map(s => Number(s.totalEvents || 0)));
        let html = `<div style="font-size:0.71rem;font-weight:800;color:#7dd3fc;margin-bottom:5px">📊 Báo cáo theo Phần mềm (${rep.totalEvents || 0} lượt)</div>`;
        softs.slice(0, 6).forEach((s, i) => {
            const cnt = Number(s.totalEvents || 0);
            const wPct = Math.max(4, Math.round((cnt / maxSw) * 100));
            const col = pal[i % pal.length];
            html += `<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;font-size:0.68rem">`
                + `<span style="width:94px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#e2e8f0;font-weight:700">${s.appName || s.appId}</span>`
                + `<div style="flex:1;height:8px;background:#131f34;border-radius:4px;overflow:hidden"><div style="width:${wPct}%;height:100%;background:${col}"></div></div>`
                + `<span style="width:46px;text-align:right;color:#93c5fd;font-weight:700">${cnt} (${Math.round(s.sharePct || 0)}%)</span></div>`;
        });
        if (topAll.length) {
            html += `<div style="font-size:0.71rem;font-weight:800;color:#fde68a;margin:7px 0 4px">🏆 Top Phím Hay Dùng Nhất</div>`;
            const maxC = Math.max(1, ...topAll.slice(0, 6).map(x => Number(x.count || 0)));
            topAll.slice(0, 6).forEach((c, idx) => {
                const cw = Math.max(6, Math.round((Number(c.count || 0) / maxC) * 100));
                html += `<div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;font-size:0.66rem">`
                    + `<span style="width:118px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#cbd5e1">${idx + 1}. ${c.label} [${c.appName || c.appId}]</span>`
                    + `<div style="flex:1;height:7px;background:#131f34;border-radius:4px;overflow:hidden"><div style="width:${cw}%;height:100%;background:#38bdf8"></div></div>`
                    + `<span style="width:36px;text-align:right;color:#7dd3fc">${c.count}×</span></div>`;
            });
        }
        box.innerHTML = html;
    }
    async function fetchAndRenderQuickpadReport() {
        try {
            const res = await fetch('/api/ai/report');
            if (res.ok) {
                const data = await res.json();
                renderQuickpadReport(data);
                return;
            }
        } catch (_) {}
        renderQuickpadReport({ totalEvents: 0, softwares: [], overallTopCommands: [] });
    }

    function ensureSettingsEnvOptions() {
        const sel = document.getElementById('cfg-qp-env-select');
        if (!sel || sel.dataset.populated === '1') return;
        sel.dataset.populated = '1';
        sel.replaceChildren();
        [['orbit:inventor', '3D Orbit · Phím riêng (Inventor)'], ['orbit:autocad', '3D Orbit · Phím riêng (AutoCAD)'], ['orbit:solidworks', '3D Orbit · Phím riêng (SolidWorks)'], ['orbit:general', '3D Orbit · Phím riêng (Chung)']].forEach(([val, txt]) => {
            const oOpt = document.createElement('option');
            oOpt.value = val;
            oOpt.textContent = txt;
            sel.appendChild(oOpt);
        });
        Object.entries(QUICKPAD_ENV_DEFS).forEach(([k, meta]) => {
            const opt = document.createElement('option');
            opt.value = k;
            opt.textContent = meta.name;
            sel.appendChild(opt);
        });
    }
    function renderSettingsQuickpadGrid() {
        ensureSettingsEnvOptions();
        const sel = document.getElementById('cfg-qp-env-select');
        const mini = document.getElementById('cfg-qp-mini-grid');
        if (!sel || !mini) return;
        const envKey = sel.value || 'inventor:part';
        let items = [];
        if (envKey.startsWith('orbit:')) {
            const profObj = PROFILES[envKey.slice(6)] || PROFILES.inventor;
            const prevSrc = config.orbitMacroSource;
            config.orbitMacroSource = 'custom';
            items = getOrbitMacrosForProfile(null, profObj, envKey);
            config.orbitMacroSource = prevSrc;
        } else {
            const profId = envKey.startsWith('cad:') ? envKey.slice(4) : 'inventor';
            const profObj = PROFILES[profId] || PROFILES.inventor;
            items = buildQuickpadButtons(null, profObj, envKey);
        }
        mini.replaceChildren();
        items.forEach((m, idx) => {
            const slot = document.createElement('button');
            slot.type = 'button';
            slot.className = 'cfg-qp-slot';
            slot.innerHTML = `${getCadCommandIcon(m).svg}<span>${m.label}</span>`;
            slot.addEventListener('click', () => openQuickpadSlotEditor(envKey, idx, m));
            mini.appendChild(slot);
        });
    }

    let lastRenderedQpEnv = '';
    let lastAppliedProfileId = '';
    function attachQuickpadHoldGesture(btn, envKey, slotIdx, macroItem) {
        const holdBar = document.createElement('div');
        holdBar.className = 'qp-hold-bar';
        btn.appendChild(holdBar);

        let holdRevealTimer = null;
        let holdEditTimer = null;
        let holdCompleted = false;
        let startPos = null;
        const clearHoldTimers = () => {
            clearTimeout(holdRevealTimer);
            clearTimeout(holdEditTimer);
            btn.classList.remove('holding');
        };
        // IMPORTANT: Do NOT call e.preventDefault() or setPointerCapture() here so native pan-y scroll works over buttons
        btn.addEventListener('pointerdown', (e) => {
            if (typeof editingLayout !== 'undefined' && editingLayout) return;
            holdCompleted = false;
            startPos = { x: e.clientX, y: e.clientY, at: performance.now(), id: e.pointerId };
            holdRevealTimer = setTimeout(() => btn.classList.add('holding'), 280);
            holdEditTimer = setTimeout(() => {
                holdCompleted = true;
                clearHoldTimers();
                startPos = null;
                openQuickpadSlotEditor(envKey, slotIdx, macroItem);
            }, 5000);
        });
        btn.addEventListener('pointermove', (e) => {
            if (!startPos || e.pointerId !== startPos.id) return;
            if (Math.hypot(e.clientX - startPos.x, e.clientY - startPos.y) > 14) {
                clearHoldTimers();
                startPos = null;
            }
        });
        btn.addEventListener('pointerup', (e) => {
            clearHoldTimers();
            if (!holdCompleted && startPos && e.pointerId === startPos.id) {
                const heldMs = performance.now() - startPos.at;
                if (heldMs < 650) {
                    if (qpQuickReplaceMode) openQuickpadSlotEditor(envKey, slotIdx, macroItem);
                    else triggerCadMacro(macroItem, envKey);
                }
            }
            startPos = null;
        });
        btn.addEventListener('pointercancel', () => {
            clearHoldTimers();
            startPos = null;
        });
    }

    function renderQuickpadGrid(baseMacros, captionText, prof) {
        ensureSettingsEnvOptions();
        const grid = document.getElementById('quickpad-grid');
        const profLabel = document.getElementById('qp-profile-name');
        const ctxPill = document.getElementById('qp-context-pill');
        const footerHint = document.getElementById('qp-footer-hint');
        const envKey = resolveQuickpadEnv(prof, selectionContext, commandContext, lastDetectedTitle);
        const envMeta = QUICKPAD_ENV_DEFS[envKey];
        const envSelect = document.getElementById('cfg-qp-env-select');
        if (envSelect && QUICKPAD_ENV_DEFS[envKey] && document.activeElement !== envSelect) {
            envSelect.value = envKey;
        }
        if (profLabel && prof) {
            profLabel.textContent = currentProfileMode === 'auto' ? `Auto: ${prof.name}` : prof.name;
        }
        if (ctxPill) {
            const isLive = !!(selectionContext && selectionContext.app === (prof && prof.id) && selectionContext.available);
            ctxPill.classList.toggle('live', isLive);
            const envPrefix = envMeta ? `[${envMeta.name}] ` : '';
            ctxPill.textContent = captionText ? `${envPrefix}${captionText}` : (envMeta ? `${envMeta.name} · Sẵn sàng` : `${prof ? prof.name : 'CAD'} · Sẵn sàng`);
        }
        if (!grid) return;
        grid.replaceChildren();
        const items = buildQuickpadButtons(baseMacros, prof, envKey);
        const _aiEnvChanged = (lastRenderedQpEnv !== envKey);
        renderQuickpadAiBar(envKey, aiSuggestionsCache[envKey] || getOfflineLocalSuggestions(envKey));
        if (_aiEnvChanged || !aiSuggestionsCache[envKey]) fetchAiSuggestions(envKey);
        if (lastRenderedQpEnv !== envKey) {
            grid.scrollTop = 0;
            lastRenderedQpEnv = envKey;
        }
        if (footerHint) {
            const envName = envMeta ? envMeta.name : ((prof && prof.name) || 'Windows');
            footerHint.textContent = items.length > 9
                ? `${envName}: ${items.length} lệnh · Vuốt lên xem thêm · Giữ 5s để sửa (Chức năng / Tổ hợp / Macro)`
                : `${envName}: ${items.length} lệnh · Giữ 5s để sửa (Chức năng / Tổ hợp / Macro)`;
        }
        items.forEach((m, idx) => {
            const iconMeta = getCadCommandIcon(m);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `qp-btn ${iconMeta.tone}${qpQuickReplaceMode ? ' replace-mode' : ''}`;
            btn.dataset.buttonId = m.id || `${(prof && prof.id) || 'cad'}:${m.command || m.key || m.label}`;
            const iconWrap = document.createElement('div');
            iconWrap.className = 'qp-icon';
            iconWrap.innerHTML = iconMeta.svg;
            const lbl = document.createElement('div');
            lbl.className = 'qp-label';
            lbl.textContent = m.label;
            const sub = document.createElement('div');
            sub.className = 'qp-sub';
            const baseSub = m.custom && m.kind !== 'macro' && m.kind !== 'combo' ? 'TÙY CHỈNH' : getQuickpadSubTag(m);
            sub.textContent = m.locked ? ('📌 ' + baseSub) : baseSub;
            btn.appendChild(iconWrap);
            btn.appendChild(lbl);
            btn.appendChild(sub);
            attachQuickpadHoldGesture(btn, envKey, idx, m);
            grid.appendChild(btn);
        });
        renderSettingsQuickpadGrid();
    }

    // Apply theme and macro ribbon
    function applyProfile(profId) {
        if (currentProfileMode === 'auto') {
            const match=savedLayouts.find(r=>r.app===profId && selectedLayout && r.id===selectedLayout.id)||savedLayouts.find(r=>r.app===profId);
            if(match){selectedLayout=match;for(const key of ['macroHeight','layoutJson','macroLayoutJson'])if(match.display&&match.display[key]!==undefined)config[key]=match.display[key];applyOrbitLayout();}
        }
        const prof = PROFILES[profId] || PROFILES.general;
        if (lastAppliedProfileId && lastAppliedProfileId !== prof.id) {
            commandContext = '';
            if (selectionContext && selectionContext.app !== prof.id) selectionContext = null;
        }
        lastAppliedProfileId = prof.id;
        activeProfile = prof;
        const marks={inventor:'I',solidworks:'SW',autocad:'A',blender:'B',fusion:'F',fusion360:'F',revit:'R',nx:'NX',rhino:'Rh',sketchup:'SU',creo:'C',catia:'C',general:'⌘'};
        document.getElementById('cad-watermark-mark').textContent=marks[prof.id]||prof.name.slice(0,2).toUpperCase();
        // Update bottom-left Elongated Orbit App Selector Capsule with Logo & Name
        const shortAppNames = { inventor: 'Inventor', solidworks: 'SolidWorks', autocad: 'AutoCAD', fusion360: 'Fusion 360', blender: 'Blender', revit: 'Revit', browser: 'Trình duyệt', explorer: 'Explorer', office: 'Office / PDF', vscode: 'VS Code', general: 'Windows' };
        const lblOrbitProf = document.getElementById('lbl-orbit-profile-name');
        if (lblOrbitProf) lblOrbitProf.textContent = shortAppNames[prof.id] || prof.name;
        const lblOrbitMode = document.getElementById('lbl-orbit-profile-mode');
        if (lblOrbitMode) lblOrbitMode.textContent = currentProfileMode === 'auto' ? 'TỰ ĐỘNG' : 'THỦ CÔNG';
        const orbitTile = document.getElementById('btn-orbit-profile-tile');
        const orbitAppIcon = document.getElementById('orbit-app-icon');
        if (orbitAppIcon) orbitAppIcon.innerHTML = getCadAppIconSvg(prof.id);
        if (orbitTile) {
            orbitTile.classList.toggle('is-auto', currentProfileMode === 'auto');
            orbitTile.title = prof.name;
            orbitTile.setAttribute('aria-label', `Ứng dụng: ${prof.name}`);
        }
        document.getElementById('cad-watermark-name').textContent=prof.name;
        document.body.className = prof.theme;
        if (typeof applyUiEffects === 'function') applyUiEffects();
        const mDot = document.getElementById('mirror-cmd-dot');
        if (mDot) mDot.classList.toggle('on', !!(prof.id === 'inventor' && commandContext));
        
        const badge = document.getElementById('label-active-app');
        if (badge) badge.textContent = currentProfileMode === 'auto' ? `Auto: ${prof.name}` : prof.name;

        const fitKeyLabel = document.getElementById('lbl-fit-key');
        if (fitKeyLabel) fitKeyLabel.textContent = (prof.fitKey || 'F6').toUpperCase();

        // Render ribbon macros
        const ribbon = document.getElementById('macro-ribbon');
        ribbon.innerHTML = '';
        applyMacroHeight();
        const contextual = selectionContext && selectionContext.app === prof.id && selectionContext.available && selectionContext.actions.length;
        const custom = selectedLayout && selectedLayout.app === prof.id ? selectedLayout.buttons : null;
        const macros = contextual ? selectionContext.actions.map(a => ({label:a.label,key:'inventor:'+a.id,command:a.id})) : [...(custom || prof.macros || [])];
        const contextLabels={edge:'Cạnh',face:'Mặt',vertex:'Điểm',sketch_entity:'Nét Sketch',work_feature:'Mặt/Trục chuẩn',occurrence:'Linh kiện',feature:'Feature',drawing_entity:'Bản vẽ',mixed:'Nhiều loại',none:'Sẵn sàng'};
        const docLabels={part:'Part',assembly:'Assembly',drawing:'Drawing',presentation:'Presentation',none:''};
        let captionText = '';
        if (selectionContext && selectionContext.app === prof.id) {
            if (selectionContext.available) {
                if (selectionContext.sketchMode === 'sketch2d') captionText = '✓ Sketch 2D' + (selectionContext.count ? ` · ${selectionContext.count}` : '');
                else if (selectionContext.sketchMode === 'sketch3d') captionText = '✓ Sketch 3D' + (selectionContext.count ? ` · ${selectionContext.count}` : '');
                else if (selectionContext.command) captionText = '✓ Lệnh: ' + selectionContext.command;
                else if (selectionContext.selection && selectionContext.selection !== 'none') captionText = `✓ ${contextLabels[selectionContext.selection] || selectionContext.selection}` + (selectionContext.count ? ` (${selectionContext.count})` : '');
                else captionText = selectionContext.addin ? ('✓ Add-In' + (docLabels[selectionContext.docType] ? ' · ' + docLabels[selectionContext.docType] : '')) : `${contextLabels[selectionContext.selection] || ''} · ${selectionContext.count || 0}`;
            } else {
                captionText = 'Chưa kết nối Add-In Inventor';
            }
        }
        ribbon.title = captionText;
        if (captionText) {
            const caption=document.createElement('div');
            caption.textContent=captionText;
            caption.style.cssText=`font-size:10px;font-weight:700;color:${selectionContext && selectionContext.available ? '#34d399' : 'var(--text-secondary)'};padding:2px 4px;text-align:center;pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis`;
            ribbon.appendChild(caption);
        }
        // Only inject Enter/Esc fallback if not already provided by native Add-In actions
        if (commandContext && !(selectionContext && selectionContext.addin)) {
            macros.unshift({ label: 'Hủy lệnh · Esc', key: 'esc' });
            macros.unshift({ label: 'Xác nhận · Enter', key: 'enter' });
        }
        ribbon.setAttribute('aria-label', commandContext ? 'Phím tắt lệnh: ' + commandContext : 'Phím tắt theo ứng dụng');
        const orbitEnvKey = resolveQuickpadEnv(prof, selectionContext, commandContext, lastDetectedTitle);
        const orbitTargetEnv = (config.orbitMacroSource === 'quickpad') ? orbitEnvKey : ('orbit:' + prof.id);
        const orbitMacros = getOrbitMacrosForProfile(macros, prof, orbitEnvKey);
        orbitMacros.forEach((m, macroIndex) => {
            const iconMeta = getCadCommandIcon(m);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `ribbon-btn mc-${macroIndex % 6}`;
            btn.dataset.macroIndex = m.id || m.command || m.key || ('slot-' + macroIndex);
            btn.dataset.buttonId = m.id || `${prof.id}:${m.command || m.key || macroIndex}`;

            const rbIcon = document.createElement('span');
            rbIcon.className = 'rb-icon';
            rbIcon.innerHTML = iconMeta.svg;
            const rbBody = document.createElement('span');
            rbBody.className = 'rb-body';
            const rbLbl = document.createElement('span');
            rbLbl.className = 'rb-label';
            rbLbl.textContent = m.label;
            rbBody.appendChild(rbLbl);
            if (m.kind === 'macro' || (Array.isArray(m.steps) && m.steps.length) || m.kind === 'combo') {
                const rbBadge = document.createElement('span');
                rbBadge.className = 'rb-badge';
                rbBadge.textContent = (m.kind === 'macro' || (Array.isArray(m.steps) && m.steps.length)) ? 'MACRO' : 'TỔ HỢP';
                rbBody.appendChild(rbBadge);
            }
            btn.appendChild(rbIcon);
            btn.appendChild(rbBody);
            attachQuickpadHoldGesture(btn, orbitTargetEnv, macroIndex, m);
            ribbon.appendChild(btn);
        });
        renderQuickpadGrid(macros, captionText, prof);
        applyMacroLayout();
        if (typeof renderTpAdaptiveDeck === 'function') {
            renderTpAdaptiveDeck(macros, prof, orbitEnvKey);
        }
    }

    // ----------------------------------------------------
    // WEBSOCKET COMMUNICATION
    // ----------------------------------------------------
    function applyMacroLayout() {
        const boxes = readLayout(config.macroLayoutJson)[activeProfile.id] || {};
        document.querySelectorAll('#macro-ribbon .ribbon-btn').forEach(btn => {
            const b = boxes[btn.dataset.macroIndex];
            if (b) Object.assign(btn.style, {position:'absolute',left:b.x+'%',top:b.y+'%',width:b.w+'%',height:b.h+'px',minHeight:'32px'});
        });
    }
    let editingLayout = false, drag = null;
    const done = document.createElement('button');
    done.textContent = 'Lưu và dùng bố cục';
    done.style.cssText = 'display:none;position:fixed;top:8px;left:15%;width:70%;z-index:9999;padding:14px;background:#34d399;border:0;border-radius:10px';
    document.body.appendChild(done);
    document.getElementById('btn-edit-live-layout').onclick = () => {
        closeDrawer(); editingLayout=true; done.style.display='block';
        const ribbon=document.getElementById('macro-ribbon'),p=ribbon.getBoundingClientRect(),all=readLayout(config.macroLayoutJson);
        all[activeProfile.id]=all[activeProfile.id]||{};
        ribbon.querySelectorAll('.ribbon-btn').forEach(btn=>{const r=btn.getBoundingClientRect();if(!all[activeProfile.id][btn.dataset.macroIndex])all[activeProfile.id][btn.dataset.macroIndex]={x:(r.left-p.left)/p.width*100,y:(r.top-p.top+ribbon.scrollTop)/p.height*100,w:r.width/p.width*100,h:r.height};});
        config.macroLayoutJson=JSON.stringify(all); applyMacroLayout();
        done.textContent='Lưu và dùng · Kéo để di chuyển, kéo góc dưới phải để đổi cỡ';
    };
    done.onclick=()=>{editingLayout=false;drag=null;done.style.display='none';saveSettings();};
    const targets={'macro-ribbon':'macros','zone-pan':'pan','zone-orbit':'orbit','zone-zoom':'zoom','btn-fit-view':'fit'};
    document.addEventListener('pointerdown',e=>{
        if(!editingLayout)return;
        const el=e.target.closest('.ribbon-btn,#macro-ribbon,#zone-pan,#zone-orbit,#zone-zoom,#btn-fit-view');
        if(!el)return;
        e.preventDefault();e.stopImmediatePropagation();
        const macro=el.matches('.ribbon-btn'), parent=document.getElementById(macro?'macro-ribbon':'orbit-workspace');
        const r=el.getBoundingClientRect(),p=parent.getBoundingClientRect();
        drag={el,macro,p,x:e.clientX,y:e.clientY,box:{x:(r.left-p.left)/p.width,y:(r.top-p.top)/p.height,w:r.width/p.width,h:r.height/p.height},resize:e.clientX>r.right-24&&e.clientY>r.bottom-24,id:e.pointerId};
        el.setPointerCapture(e.pointerId);
    },true);
    document.addEventListener('pointermove',e=>{
        if(!drag||e.pointerId!==drag.id)return;
        e.preventDefault();e.stopImmediatePropagation();
        const d=drag,b={...d.box},dx=(e.clientX-d.x)/d.p.width,dy=(e.clientY-d.y)/d.p.height;
        if(d.resize){b.w=Math.max(.1,Math.min(1-b.x,b.w+dx));b.h=Math.max(32/d.p.height,Math.min(1-b.y,b.h+dy));}
        else{b.x=Math.max(0,Math.min(1-b.w,b.x+dx));b.y=Math.max(0,Math.min(1-b.h,b.y+dy));}
        if(d.macro){const all=readLayout(config.macroLayoutJson);all[activeProfile.id]=all[activeProfile.id]||{};all[activeProfile.id][d.el.dataset.macroIndex]={x:b.x*100,y:b.y*100,w:b.w*100,h:b.h*d.p.height};config.macroLayoutJson=JSON.stringify(all);applyMacroLayout();}
        else{const all=readLayout(config.layoutJson);all[targets[d.el.id]]=b;config.layoutJson=JSON.stringify(all);applyOrbitLayout();}
    },true);
    ['pointerup','pointercancel'].forEach(n=>document.addEventListener(n,e=>{if(drag){e.stopImmediatePropagation();drag=null;}},true));
    const statusDot = document.getElementById('status-dot');
    const statusText = document.getElementById('status-text');
    const pingBadge = document.getElementById('ping-badge');
    let lastWsActivityAt = 0;
    const IS_STUDIO_PREVIEW = (() => {
        try { return new URLSearchParams(window.location.search || '').get('preview') === '1'; } catch (_) { return false; }
    })();

    function _getCompactConnLabel() {
        try {
            const p = _getPcUrlParts();
            const h = String(p.hostname || '');
            if (h.startsWith('172.20.10.')) return 'USB';
            if (h.startsWith('100.') || h.endsWith('.ts.net')) return 'VPN';
            if (h === '127.0.0.1' || h === 'localhost') return 'PC';
        } catch (_) {}
        return 'LAN';
    }

    const controlSession = createPCSession({
        url: _getWsUrl,
        allowed: () => !window.__MT_OFFLINE_STANDBY__ && !IS_STUDIO_PREVIEW,
        status(label) {
            statusText.textContent = label;
            window.pcStatus?.(label, () => controlSession.restart(), () => _showPhoneAuthModal(''));
        },
        opened(socket) {
                ws = socket;
                window.pcStatus?.('open');
                lastWsActivityAt = performance.now();
                sixPending=false;
                isConnected = true;
                statusDot.classList.add('connected');
                try { statusDot.closest?.('.status-pill')?.classList.add('is-connected'); } catch (_) {}
                statusText.textContent = _getCompactConnLabel();
                haptic([10, 30, 10]);
                sendJson({ type: 'get_active_app' });
                if (typeof reportDeviceViewport === 'function') reportDeviceViewport();
                fetch('/api/apps/registry').then(r => r.ok ? r.json() : null).then(d => {
                    if (d && Array.isArray(d.apps)) hydrateCustomAppsRegistry(d.apps);
                }).catch(() => {});
                if (typeof initAutoClipboardSync === 'function') initAutoClipboardSync();
                if (typeof fetchPcClipboardSnapshot === 'function') fetchPcClipboardSnapshot();

                // Ultra-low-overhead 5-byte binary ping (keeps mobile Wi-Fi awake + detects half-open sockets)
                clearInterval(pingInterval);
                if (typeof announceMirrorRole === 'function') announceMirrorRole(true);
                if (typeof isMirrorTabActive === 'function' && isMirrorTabActive()) {
                    if (typeof activateMirrorSubscription === 'function') activateMirrorSubscription();
                    else sendJson({ type: 'mirror_subscribe', enabled: true, binary: true });
                }
                sendBinaryPing();
                pingInterval = setInterval(() => {
                    if (!document.hidden && ws && ws.readyState === WebSocket.OPEN) {
                        if (lastWsActivityAt > 0 && (performance.now() - lastWsActivityAt) > 12000) {
                            controlSession.restart();
                            return;
                        }
                        sendBinaryPing();
                    }
                }, 300);
        },
        receive(event) {
                lastWsActivityAt = performance.now();
                if (event.data instanceof ArrayBuffer) {
                    if (event.data.byteLength === 5) {
                        const dv = new DataView(event.data);
                        const pktType = dv.getUint8(0);
                        if (pktType === 4) {
                            const sentTs = dv.getUint32(1, true);
                            const nowTs = Math.round(performance.now()) & 0xFFFFFFFF;
                            const lat = Math.max(1, (nowTs - sentTs) >>> 0);
                            if (lat < 5000) pingBadge.textContent = `${lat}ms`;
                        } else if (pktType === 9 && typeof renderMirrorPcCursor === 'function') {
                            const rxU16 = dv.getUint16(1, true);
                            const ryU16 = dv.getUint16(3, true);
                            if (rxU16 === 65535 || ryU16 === 65535) {
                                renderMirrorPcCursor({ visible: false });
                            } else {
                                renderMirrorPcCursor({ visible: true, rx: rxU16 / 65534, ry: ryU16 / 65534 });
                            }
                        }
                        return;
                    }
                    if (event.data.byteLength >= 16) {
                        const dv = new DataView(event.data);
                        if (dv.getUint8(0) === 8 && typeof handleMirrorBinaryFrame === 'function') {
                            handleMirrorBinaryFrame(event.data);
                            return;
                        }
                    }
                    return;
                }
                if (typeof event.data === 'string') {
                    try {
                        const msg = JSON.parse(event.data);
                        if (msg.type === 'sixdof_result') {
                            sixPending=false;
                            document.getElementById('six-axis-status').textContent=msg.ok?`Camera đã nhận · phản hồi ${Math.round(performance.now()-sixSentAt)} ms`:'Không kết nối được camera · mở mô hình và chọn cửa sổ Inventor';
                            if(!msg.ok) resetSixAxes();
                        } else if (msg.type === 'selection_context') {
                            if (msg.command && isInventorSelectTool(msg.command)) msg.command = '';
                            if (currentProfileMode === 'auto' && msg.app && msg.app !== detectedAppId) {
                                return; // Ignore background delayed events from non-foreground windows
                            }
                            selectionContext = msg;
                            if (msg.app === activeProfile.id) {
                                commandContext = typeof msg.command === 'string' ? msg.command.trim() : '';
                                applyProfile(activeProfile.id);
                            }
                        } else if (msg.type === 'cad_command_result') {
                            if (!msg.ok) {
                                const fb = pendingInventorCmdFallback;
                                pendingInventorCmdFallback = null;
                                if (fb && fb.key && (performance.now() - fb.ts) < 2600) {
                                    sendJson({ type: 'key_press', value: fb.key, fromQuickpad: true, skipAi: true });
                                    if (typeof showTpHud === 'function') showTpHud(`⌨️ ${fb.label} [${fb.key.toUpperCase()}]`);
                                } else {
                                    statusText.textContent = 'Lệnh chưa khả dụng · cần chọn đối tượng hoặc cài Inventor Add-In';
                                    if (typeof showTpHud === 'function') showTpHud('⚠️ Lệnh cần chọn đối tượng / Add-In Inventor');
                                    haptic(60);
                                }
                            } else {
                                pendingInventorCmdFallback = null;
                            }
                        } else if (msg.type === 'text_sent') {
                            document.getElementById('text-send-status').textContent = `Máy tính đã nhận ${msg.length} ký tự.`;
                        } else if (msg.type === 'xpad_rumble') {
                            const mag = Number(msg.large || 0) + Number(msg.small || 0);
                            if (mag > 25) haptic(Math.min(45, Math.max(8, Math.round(mag / 10))));
                        } else if (msg.type === 'racing_profile_sync') {
                            if (typeof window.__applyRacingExtProfile === 'function' && msg.racing) {
                                window.__applyRacingExtProfile(msg.racing);
                            }
                        } else if (msg.type === 'extensions_update') {
                            if (typeof window.__applyExtensionsState === 'function') {
                                window.__applyExtensionsState(msg.disabledTabs || [], msg.disabledFeatures || []);
                            }
                        } else if (msg.type === 'text_error') {
                            document.getElementById('text-send-status').textContent = 'Không gửi được văn bản. Nội dung vẫn ở ô soạn.';
                        } else if (msg.type === 'pong') {
                            const lat = Math.max(1, Math.round(performance.now() - lastPingTime));
                            pingBadge.textContent = `${lat}ms`;
                        } else if (msg.type === 'command_context') {
                            commandContext = typeof msg.command === 'string' ? msg.command.trim() : '';
                            applyProfile(activeProfile.id);
                        } else if (msg.type === 'active_app') {
                            detectedAppId = msg.app || 'general';
                            lastDetectedTitle = String(msg.title || '');
                            lastDetectedExe = String(msg.exe || '').toLowerCase();
                            const customApp=savedLayouts.find(r=>typeof r.exe==='string' && r.exe && r.exe.toLowerCase()===lastDetectedExe);
                            if(customApp) detectedAppId=customApp.app;
                            const nextTargetProf = (detectedAppId in PROFILES) ? detectedAppId : 'general';
                            const rawCmd = typeof msg.command === 'string' ? msg.command.trim() : '';
                            commandContext = isInventorSelectTool(rawCmd) ? '' : rawCmd;
                            if (selectionContext && selectionContext.app !== nextTargetProf) {
                                selectionContext = null; // Clear previous software's command state immediately
                            }
                            if (currentProfileMode === 'auto') {
                                applyProfile(nextTargetProf);
                            }
                        } else if (msg.type === 'remote_invert_update') {
                            if (msg.key && typeof msg.value === 'boolean') {
                                config[msg.key] = msg.value;
                                refreshSettingsUI();
                                saveSettings();
                                haptic(15);
                            }
                        } else if (msg.type === 'mirror_frame' && typeof handleMirrorFrame === 'function') {
                            handleMirrorFrame(msg);
                        } else if (msg.type === 'mirror_meta' && typeof handleMirrorMeta === 'function') {
                            handleMirrorMeta(msg);
                        } else if (msg.type === 'mirror_windows' && typeof handleMirrorWindows === 'function') {
                            handleMirrorWindows(msg);
                        } else if (msg.type === 'mirror_monitors' && typeof handleMirrorMonitors === 'function') {
                            handleMirrorMonitors(msg);
                        } else if (msg.type === 'mirror_combo_state' && typeof handleMirrorComboState === 'function') {
                            handleMirrorComboState(msg);
                        } else if (msg.type === 'loupe_frame' && typeof handleLoupeFrame === 'function') {
                            handleLoupeFrame(msg);
                        } else if (msg.type === 'pc_file_shared' && typeof handlePcFileShared === 'function') {
                            handlePcFileShared(msg);
                        } else if (msg.type === 'pc_note_shared' && typeof handlePcNoteShared === 'function') {
                            handlePcNoteShared(msg);
                        } else if (msg.type === 'pc_note_deleted' && typeof handlePcNoteDeleted === 'function') {
                            handlePcNoteDeleted(msg);
                        } else if (msg.type === 'flow_state') {
                            handleFlowStateMessage(msg);
                        } else if (msg.type === 'phone_kvm_update') {
                            handlePhoneKvmMessage(msg);
                        } else if (msg.type === 'ai_suggestions_update' && msg.scope && msg.data) {
                            aiSuggestionsCache[msg.scope] = msg.data;
                            const activeEnv = resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle);
                            if (activeEnv === msg.scope) {
                                renderQuickpadAiBar(msg.scope, msg.data);
                                if (typeof renderTpAdaptiveDeck === 'function') {
                                    renderTpAdaptiveDeck(null, activeProfile, msg.scope);
                                }
                            }
                            const qpModalEl = document.getElementById('qp-edit-modal');
                            if (qpModalEl && qpModalEl.classList.contains('open') && qpEditTarget && qpEditTarget.envKey === msg.scope) {
                                renderModalAiSuggestions(msg.scope, msg.data);
                            }
                        } else if (msg.type === 'voice_relay_request') {
                            let pill = document.getElementById('pc-voice-relay-pill');
                            if (!pill) {
                                pill = document.createElement('button');
                                pill.type = 'button';
                                pill.id = 'pc-voice-relay-pill';
                                pill.style.cssText = 'position:fixed;top:58px;left:50%;transform:translateX(-50%);z-index:9999;background:linear-gradient(135deg,#0284c7,#7c3aed);color:#fff;border:2px solid #38bdf8;border-radius:999px;padding:10px 18px;font-weight:800;font-size:0.86rem;box-shadow:0 8px 28px rgba(0,0,0,0.6);cursor:pointer';
                                document.body.appendChild(pill);
                            }
                            pill.textContent = '🎙️ PC Studio xin Mic — CHẠM ĐỂ NÓI LỆNH';
                            pill.onclick = () => {
                                startWebVoiceRecognition({
                                    buttonEl: pill,
                                    lang: msg.lang || 'vi-VN',
                                    promptTitle: 'Nói hoặc gõ lệnh gửi sang PC Studio',
                                    onResult: (txt) => {
                                        sendJson({ type: 'desktop_voice_transcript', targetField: msg.targetField || 'cmd', text: txt });
                                        showConnectionToast(`🎙️ Đã gửi sang PC: "${txt}"`);
                                        pill.remove();
                                    }
                                });
                            };
                            haptic([20, 40]);
                        } else if (msg.type === 'standby_update' && msg.data) {
                            if (window.MinhThuStandby && typeof window.MinhThuStandby.applyState === 'function') {
                                window.MinhThuStandby.applyState(msg.data);
                            }
                        } else if (msg.type === 'apps_registry_update' && Array.isArray(msg.apps)) {
                            hydrateCustomAppsRegistry(msg.apps);
                            applyProfile(activeProfile ? activeProfile.id : 'inventor');
                        } else if (msg.type === 'macro_library_update' && Array.isArray(msg.macros)) {
                            hydrateMacroLibrary(msg.macros);
                        } else if (msg.type === 'request_viewport') {
                            if (typeof reportDeviceViewport === 'function') reportDeviceViewport();
                        } else if (msg.type === 'pc_clipboard_sync') {
                            if (typeof applyPcClipboardToPhone === 'function') applyPcClipboardToPhone(msg);
                        } else if (msg.type === 'pc_identity') {
                            currentPcId = String(msg.pcId || currentPcId || '');
                            currentPcName = String(msg.pcName || currentPcName || '');
                            try {
                                const hasAddrCfg = !!localStorage.getItem(_getAddrCfgKey());
                                const pcRaw = (!hasAddrCfg && currentPcId) ? localStorage.getItem(_getPcCfgKey(currentPcId)) : null;
                                if (pcRaw && _applyStoredConfigObject(JSON.parse(pcRaw))) {
                                    _persistLocalConfig();
                                    if (typeof applyUiEffects === 'function') applyUiEffects();
                                    if (typeof applyTabUiConfig === 'function') applyTabUiConfig(false);
                                    if (typeof refreshSettingsUI === 'function') refreshSettingsUI();
                                }
                            } catch (_) {}
                            if (typeof _getCompactConnLabel === 'function' && statusText && isConnected) {
                                statusText.textContent = _getCompactConnLabel();
                            }
                        } else if (msg.type === 'studio_config_push') {
                            applyStudioPushPayload(msg);
                        }
                    } catch (_) {}
                }
        },
        closed(ev) {
                ws = null;
                clearTimeout(_pendingMove.timer);
                _pendingMove.dx = _pendingMove.dy = _pendingMove.timer = 0;
                if (mirrorVideoWs) stopMirrorVideoStream();
                isConnected = false;
                if (typeof releaseTpCadHold === 'function') releaseTpCadHold(true);
                statusDot.classList.remove('connected');
                try { statusDot.closest?.('.status-pill')?.classList.remove('is-connected'); } catch (_) {}
                statusText.textContent = 'Chờ...';
                pingBadge.textContent = '--ms';
                clearInterval(pingInterval);
                if (ev && ev.code === 4003) {
                    try { localStorage.removeItem(authKey); } catch (_) {}
                    if (window.__MT_SECURITY__) window.__MT_SECURITY__.authorized = false;
                    _showPhoneAuthModal('Mã kết nối đã được đổi mới — nhập mã mới hoặc quét lại QR.');
                    return;
                }
        }
    });

    function sendJson(obj) {
        if (obj && obj.type && obj.type !== 'key_down' && obj.type !== 'key_up' && obj.type !== 'ping') {
            tpHoldActivitySeq++;
        }
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(obj));
        } else {
            showConnectionToast('⚠️ Đang mất kết nối tới máy tính');
        }
    }

    const _binBuf = new ArrayBuffer(5);
    const _binView = new DataView(_binBuf);
    function sendBinaryPing() {
        if (!ws || ws.readyState !== WebSocket.OPEN) return;
        if ((ws.bufferedAmount || 0) > 8192) return;
        _binView.setUint8(0, 4);
        _binView.setUint32(1, Math.round(performance.now()) & 0xFFFFFFFF, true);
        ws.send(_binBuf);
    }

    const _pendingMove = { dx: 0, dy: 0, timer: 0 };
    function _flushPendingMove() {
        _pendingMove.timer = 0;
        if (!ws || ws.readyState !== WebSocket.OPEN) {
            _pendingMove.dx = 0; _pendingMove.dy = 0;
            return;
        }
        if (_pendingMove.dx === 0 && _pendingMove.dy === 0) return;
        if ((ws.bufferedAmount || 0) > 512) {
            _pendingMove.timer = setTimeout(_flushPendingMove, 6);
            return;
        }
        const mx = Math.max(-32767, Math.min(32767, Math.round(_pendingMove.dx)));
        const my = Math.max(-32767, Math.min(32767, Math.round(_pendingMove.dy)));
        _pendingMove.dx = 0;
        _pendingMove.dy = 0;
        if (mx !== 0 || my !== 0) {
            _binView.setUint8(0, 1);
            _binView.setInt16(1, mx, true);
            _binView.setInt16(3, my, true);
            ws.send(_binBuf);
        }
    }

    function sendBinary(type, dx, dy) {
        if (type === 1 || type === 2 || type === 3) tpHoldActivitySeq++;
        if (ws && ws.readyState === WebSocket.OPEN) {
            if (type === 1) {
                if ((ws.bufferedAmount || 0) > 2048) {
                    _pendingMove.dx += Math.round(dx);
                    _pendingMove.dy += Math.round(dy);
                    if (!_pendingMove.timer) {
                        _pendingMove.timer = setTimeout(_flushPendingMove, 6);
                    }
                    return;
                }
                if (_pendingMove.dx !== 0 || _pendingMove.dy !== 0) {
                    dx += _pendingMove.dx;
                    dy += _pendingMove.dy;
                    _pendingMove.dx = 0;
                    _pendingMove.dy = 0;
                    if (_pendingMove.timer) {
                        clearTimeout(_pendingMove.timer);
                        _pendingMove.timer = 0;
                    }
                }
            }
            const sx = Math.max(-32767, Math.min(32767, Math.round(dx)));
            const sy = Math.max(-32767, Math.min(32767, Math.round(dy)));
            _binView.setUint8(0, type);
            _binView.setInt16(1, sx, true);
            _binView.setInt16(3, sy, true);
            ws.send(_binBuf);
        } else {
            showConnectionToast('⚠️ Đang mất kết nối tới máy tính');
        }
    }

    const _raceBuf = new ArrayBuffer(8);
    const _raceView = new DataView(_raceBuf);
    function sendRacingBinaryFrame(steer, gas, brake, btnMask, analogPedal) {
        if (!ws || ws.readyState !== WebSocket.OPEN) return false;
        const s = Math.max(-1, Math.min(1, Number(steer) || 0));
        const g = Math.max(0, Math.min(1, Number(gas) || 0));
        const b = Math.max(0, Math.min(1, Number(brake) || 0));
        const mask = (Number(btnMask) || 0) & 0xFFFF;
        const flags = analogPedal ? 1 : 0;
        _raceView.setUint8(0, 6);
        _raceView.setInt16(1, Math.round(s * 32767), true);
        _raceView.setUint8(3, Math.round(g * 255));
        _raceView.setUint8(4, Math.round(b * 255));
        _raceView.setUint16(5, mask, true);
        _raceView.setUint8(7, flags);
        ws.send(_raceBuf);
        return true;
    }

    function sendKey(keySpec) {
        sendJson(Object.assign({ type: 'key_press', value: keySpec }, arguments[1] || {}));
    }

    // ----------------------------------------------------
    // TABS SWITCHER
    // ----------------------------------------------------
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');
    const floatingLandBarsBtn = document.getElementById('floating-land-bars-btn');
    const btnHeaderRotateLock = document.getElementById('btn-header-rotate-lock');
    const floatingRotateLockBtn = document.getElementById('floating-rotate-lock-btn');
    const rotateModePopover = document.getElementById('rotate-mode-popover');
    const btnRotPortrait = document.getElementById('btn-rot-portrait');
    const btnRotPlus90 = document.getElementById('btn-rot-plus90');
    const btnRotMinus90 = document.getElementById('btn-rot-minus90');

    let isLandscapeLocked = false;
    let isSoftLandscapeLocked = false;
    let softLandscapeAngle = 0; // 0 | 90 | 270
    let lockedLandscapeType = 'landscape-primary';
    let suppressRotateClick = false;
    let rotateHoldTimer = null;

    const isIosDevice = (() => {
        const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
        const plat = (typeof navigator !== 'undefined' && navigator.platform) ? navigator.platform : '';
        const mtp = (typeof navigator !== 'undefined' && Number(navigator.maxTouchPoints || 0)) || 0;
        return /iPad|iPhone|iPod/i.test(ua) || ((plat === 'MacIntel' || /Macintosh/i.test(ua)) && mtp > 1);
    })();

    function getSoftLandscapeMode() {
        const root = document.documentElement;
        if (root.classList.contains('soft-landscape')) return 90;
        if (root.classList.contains('soft-landscape-rev')) return 270;
        return softLandscapeAngle || 0;
    }

    function mapClientPoint(cx, cy) {
        const mode = getSoftLandscapeMode();
        if (mode === 90) {
            return { x: cy, y: (window.innerWidth || 0) - cx };
        }
        if (mode === 270) {
            return { x: (window.innerHeight || 0) - cy, y: cx };
        }
        return { x: cx, y: cy };
    }

    function mapLocalPointInRect(cx, cy, rect) {
        if (!rect) return { x: 0, y: 0, w: 1, h: 1 };
        const mode = getSoftLandscapeMode();
        if (mode === 90) {
            return {
                x: cy - rect.top,
                y: rect.right - cx,
                w: Math.max(1, rect.height),
                h: Math.max(1, rect.width),
            };
        }
        if (mode === 270) {
            return {
                x: rect.bottom - cy,
                y: cx - rect.left,
                w: Math.max(1, rect.height),
                h: Math.max(1, rect.width),
            };
        }
        return {
            x: cx - rect.left,
            y: cy - rect.top,
            w: Math.max(1, rect.width),
            h: Math.max(1, rect.height),
        };
    }

    function getActiveRotateAngle() {
        if (isSoftLandscapeLocked) return softLandscapeAngle;
        if (isLandscapeLocked) return lockedLandscapeType === 'landscape-secondary' ? 270 : 90;
        return 0;
    }

    function updateRotateLockUi() {
        const activeAngle = getActiveRotateAngle();
        const active = activeAngle !== 0;
        document.documentElement.classList.toggle('land-orient-locked', active);
        const label = activeAngle === 90 ? '+90' : (activeAngle === 270 ? '-90' : '🔄');
        [btnHeaderRotateLock, floatingRotateLockBtn].forEach((b) => {
            if (!b) return;
            b.innerHTML = `<svg class="mt-ic" aria-hidden="true"><use href="#ic-rotate"></use></svg>${active ? `<span class="rot-lbl">${activeAngle === 90 ? '+90' : '-90'}</span>` : ''}`;
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
            b.classList.toggle('active', active);
        });
        if (btnRotPortrait) btnRotPortrait.classList.toggle('active', activeAngle === 0);
        if (btnRotPlus90) btnRotPlus90.classList.toggle('active', activeAngle === 90);
        if (btnRotMinus90) btnRotMinus90.classList.toggle('active', activeAngle === 270);
    }

    function setRotatePopoverOpen(open) {
        if (!rotateModePopover) return;
        const isOpen = Boolean(open);
        rotateModePopover.classList.toggle('open', isOpen);
        rotateModePopover.hidden = !isOpen;
        [btnHeaderRotateLock, floatingRotateLockBtn].forEach((b) => {
            if (b) b.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });
        updateRotateLockUi();
    }

    function applySoftLandscape(modeAngle) {
        const root = document.documentElement;
        const nextMode = (modeAngle === 90 || modeAngle === 270) ? modeAngle : 0;
        softLandscapeAngle = nextMode;
        isSoftLandscapeLocked = nextMode !== 0;
        sensorRates = [0, 0, 0];
        screenOrbitRates = [0, 0, 0];
        root.classList.toggle('is-soft-land', isSoftLandscapeLocked);
        root.classList.toggle('soft-landscape', nextMode === 90);
        root.classList.toggle('soft-landscape-rev', nextMode === 270);
        updateRotateLockUi();
        if (typeof applyTpCustomLayout === 'function') applyTpCustomLayout();
        setTimeout(() => {
            try { window.dispatchEvent(new Event('resize')); } catch (_) {}
        }, 40);
    }

    async function lockLandscapeOrientation(targetType) {
        const scr = typeof screen !== 'undefined' ? screen : window.screen;
        const curAngle = (scr && scr.orientation && Number.isFinite(scr.orientation.angle))
            ? scr.orientation.angle
            : (Number.isFinite(window.orientation) ? window.orientation : 0);
        const target = targetType || ((curAngle === 270 || curAngle === -90) ? 'landscape-secondary' : 'landscape-primary');
        lockedLandscapeType = target;

        let locked = false;
        const capOrient = _isCapNative() ? _getCapPlugins()?.ScreenOrientation : null;
        if (capOrient && typeof capOrient.lock === 'function') {
            try {
                await capOrient.lock({ orientation: target });
                locked = true;
            } catch (_) {
                locked = false;
            }
        }
        if (!locked && !isIosDevice && !isSoftLandscapeLocked) {
            const root = document.documentElement;
            try {
                if (!document.fullscreenElement && !document.webkitFullscreenElement) {
                    const reqFs = root.requestFullscreen || root.webkitRequestFullscreen;
                    if (typeof reqFs === 'function') {
                        await reqFs.call(root, { navigationUI: 'hide' }).catch(() => reqFs.call(root));
                    }
                }
            } catch (_) {}
            try {
                if (scr && scr.orientation && typeof scr.orientation.lock === 'function') {
                    await scr.orientation.lock(target).catch(() => scr.orientation.lock('landscape'));
                    locked = true;
                }
            } catch (_) {
                locked = false;
            }
        }

        const degLbl = (target === 'landscape-secondary') ? '-90°' : '+90°';

        if (locked) {
            isLandscapeLocked = true;
            applySoftLandscape(0);
            haptic([12, 20]);
            showConnectionToast(`🔒 Đã khóa xoay ngang ${degLbl} — lắc/nghiêng máy sẽ không xoay giao diện!`);
            return true;
        }

        // Fallback / iOS Soft Landscape Lock (keeps UI locked sideways even with iOS portrait lock ON)
        const desiredSoft = (target === 'landscape-secondary') ? 270 : 90;
        if (!isSoftLandscapeLocked && window.innerWidth > window.innerHeight) {
            showConnectionToast('📱 iOS: Bật Khóa xoay dọc trên Control Center (máy về dọc) rồi chọn +90° / -90°!');
            return false;
        }
        isLandscapeLocked = false;
        applySoftLandscape(desiredSoft);
        haptic([12, 20]);
        showConnectionToast(`🔒 Đã xoay ngang ${degLbl} (khóa cứng iOS)`);
        return true;
    }

    async function unlockLandscapeOrientation(silent = false) {
        if (isSoftLandscapeLocked) {
            applySoftLandscape(0);
            if (!silent) {
                haptic(10);
                showConnectionToast('🔓 Đã quay về dọc');
            }
            return;
        }
        const capOrient = _isCapNative() ? _getCapPlugins()?.ScreenOrientation : null;
        if (capOrient) {
            try {
                if (typeof capOrient.lock === 'function') await capOrient.lock({ orientation: 'portrait' }).catch(() => {});
                if (typeof capOrient.unlock === 'function') await capOrient.unlock().catch(() => {});
            } catch (_) {}
        }
        const scr = typeof screen !== 'undefined' ? screen : window.screen;
        try {
            if (scr && scr.orientation && typeof scr.orientation.unlock === 'function') {
                scr.orientation.unlock();
            }
        } catch (_) {}
        try {
            if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
                await document.exitFullscreen();
            } else if (document.webkitFullscreenElement && typeof document.webkitExitFullscreen === 'function') {
                document.webkitExitFullscreen();
            }
        } catch (_) {}
        isLandscapeLocked = false;
        updateRotateLockUi();
        if (!silent) {
            haptic(10);
            showConnectionToast('🔓 Đã mở khóa xoay màn hình');
        }
    }

    async function toggleLandscapeLock() {
        if (isLandscapeLocked || isSoftLandscapeLocked) return unlockLandscapeOrientation(false);
        return lockLandscapeOrientation();
    }

    if (btnHeaderRotateLock) {
        btnHeaderRotateLock.addEventListener('click', (e) => {
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            if (rotateModePopover) {
                setRotatePopoverOpen(!rotateModePopover.classList.contains('open'));
            } else {
                toggleLandscapeLock();
            }
            haptic(8);
        });
    }
    if (floatingRotateLockBtn) {
        floatingRotateLockBtn.addEventListener('pointerdown', () => {
            clearTimeout(rotateHoldTimer);
            suppressRotateClick = false;
            if (!isLandscapeLocked && !isSoftLandscapeLocked) return;
            rotateHoldTimer = setTimeout(() => {
                suppressRotateClick = true;
                setRotatePopoverOpen(false);
                const flipped = (lockedLandscapeType === 'landscape-primary') ? 'landscape-secondary' : 'landscape-primary';
                lockLandscapeOrientation(flipped);
            }, 500);
        });
        const cancelRotateHold = () => clearTimeout(rotateHoldTimer);
        floatingRotateLockBtn.addEventListener('pointerup', cancelRotateHold);
        floatingRotateLockBtn.addEventListener('pointercancel', cancelRotateHold);
        floatingRotateLockBtn.addEventListener('click', (e) => {
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            if (suppressRotateClick) { suppressRotateClick = false; return; }
            if (rotateModePopover) {
                setRotatePopoverOpen(!rotateModePopover.classList.contains('open'));
            } else {
                toggleLandscapeLock();
            }
            haptic(8);
        });
    }
    if (btnRotPortrait) {
        btnRotPortrait.addEventListener('click', () => {
            setRotatePopoverOpen(false);
            unlockLandscapeOrientation(false);
        });
    }
    if (btnRotPlus90) {
        btnRotPlus90.addEventListener('click', () => {
            setRotatePopoverOpen(false);
            lockLandscapeOrientation('landscape-primary');
        });
    }
    if (btnRotMinus90) {
        btnRotMinus90.addEventListener('click', () => {
            setRotatePopoverOpen(false);
            lockLandscapeOrientation('landscape-secondary');
        });
    }
    document.addEventListener('click', (e) => {
        if (!rotateModePopover || !rotateModePopover.classList.contains('open')) return;
        const tgt = e && e.target;
        if (tgt && (rotateModePopover.contains?.(tgt) || tgt === btnHeaderRotateLock || tgt === floatingRotateLockBtn)) return;
        setRotatePopoverOpen(false);
    });
    const onFsChanged = () => {
        if (!document.fullscreenElement && !document.webkitFullscreenElement && isLandscapeLocked) {
            const scr = typeof screen !== 'undefined' ? screen : window.screen;
            try { if (scr && scr.orientation && typeof scr.orientation.unlock === 'function') scr.orientation.unlock(); } catch (_) {}
            isLandscapeLocked = false;
            updateRotateLockUi();
        }
    };
    document.addEventListener('fullscreenchange', onFsChanged);
    document.addEventListener('webkitfullscreenchange', onFsChanged);

    const SETTINGS_HOLD_MS = 5000;
    let barsSettingsTimer = null;
    let suppressBarsClick = false;
    let syncTpGyroSettingsUi = null;
    function openSettingsFromHold() {
        haptic([20, 35, 20]);
        showConnectionToast('⚙️ Đã mở Cài đặt');
        if (typeof openDrawer === 'function') openDrawer();
    }

    function setLandscapeBarsPeek(open) {
        const isOpen = Boolean(open);
        document.documentElement.classList.toggle('land-peek-bars', isOpen);
        if (floatingLandBarsBtn) {
            floatingLandBarsBtn.innerHTML = `<svg class="mt-ic" aria-hidden="true"><use href="#ic-${isOpen ? 'x' : 'menu'}"></use></svg>`;
            floatingLandBarsBtn.setAttribute('aria-pressed', isOpen ? 'true' : 'false');
        }
    }
    if (floatingLandBarsBtn) {
        floatingLandBarsBtn.addEventListener('pointerdown', () => {
            clearTimeout(barsSettingsTimer);
            suppressBarsClick = false;
            floatingLandBarsBtn.classList.add('holding-settings');
            barsSettingsTimer = setTimeout(() => {
                suppressBarsClick = true;
                floatingLandBarsBtn.classList.remove('holding-settings');
                openSettingsFromHold();
            }, SETTINGS_HOLD_MS);
        });
        const cancelBarsHold = () => {
            clearTimeout(barsSettingsTimer);
            floatingLandBarsBtn.classList.remove('holding-settings');
        };
        floatingLandBarsBtn.addEventListener('pointerup', cancelBarsHold);
        floatingLandBarsBtn.addEventListener('pointercancel', cancelBarsHold);
        floatingLandBarsBtn.addEventListener('pointerleave', cancelBarsHold);
        floatingLandBarsBtn.addEventListener('click', () => {
            if (suppressBarsClick) { suppressBarsClick = false; return; }
            setLandscapeBarsPeek(!document.documentElement.classList.contains('land-peek-bars'));
            haptic(10);
        });
    }
    window.addEventListener('resize', () => {
        if (isSoftLandscapeLocked && window.innerWidth > window.innerHeight) {
            applySoftLandscape(0);
        }
        if (!isSoftLandscapeLocked && window.innerHeight > window.innerWidth && document.documentElement.classList.contains('land-peek-bars')) {
            setLandscapeBarsPeek(false);
        }
    });

    function syncActiveTabBodyClass(tabId) {
        const root = document.documentElement;
        const isGp = tabId === 'tab-gamepad';
        const isOrbit = tabId === 'tab-orbit';
        root.classList.toggle('in-gamepad-tab', isGp);
        root.classList.toggle('in-orbit-tab', isOrbit);
        if (tabId !== 'tab-trackpad' && typeof releaseTpCadHold === 'function') {
            releaseTpCadHold(true);
        }
        if (!isOrbit) root.classList.remove('orbit-drawer-open');
        if (isGp && root.classList.contains('land-peek-bars')) {
            setLandscapeBarsPeek(false);
        }
    }

    let lastActiveTabIdx = 0;
    tabButtons.forEach(btn => {
        let tabHoldTimer = null;
        let suppressTabClick = false;
        btn.addEventListener('pointerdown', () => {
            clearTimeout(tabHoldTimer);
            suppressTabClick = false;
            btn.classList.add('holding-settings');
            tabHoldTimer = setTimeout(() => {
                suppressTabClick = true;
                btn.classList.remove('holding-settings');
                openSettingsFromHold();
            }, SETTINGS_HOLD_MS);
        });
        const cancelTabHold = () => {
            clearTimeout(tabHoldTimer);
            btn.classList.remove('holding-settings');
        };
        btn.addEventListener('pointerup', cancelTabHold);
        btn.addEventListener('pointercancel', cancelTabHold);
        btn.addEventListener('pointerleave', cancelTabHold);
        btn.addEventListener('click', () => {
            if (suppressTabClick) { suppressTabClick = false; return; }
            if (document.documentElement.classList.contains('land-peek-bars')) {
                setLandscapeBarsPeek(false);
            }
            stop3DZone();
            const visibleBtns = Array.from(tabButtons).filter(b => !b.hidden && b.style.display !== 'none');
            const target = btn.getAttribute('data-tab');
            const nextIdx = visibleBtns.indexOf(btn);
            const dirClass = nextIdx >= lastActiveTabIdx ? 'anim-next' : 'anim-prev';
            if (nextIdx >= 0) lastActiveTabIdx = nextIdx;

            tabButtons.forEach(b => b.classList.remove('active'));
            tabPanes.forEach(p => p.classList.remove('active', 'anim-next', 'anim-prev'));
            btn.classList.add('active');
            const targetPane = document.getElementById(target);
            if (targetPane) {
                void targetPane.offsetWidth; // Reflow so animation replays reliably
                targetPane.classList.add('active', dirClass);
            }
            syncActiveTabBodyClass(target);
            if (typeof sendJson === 'function' && isConnected) {
                if (target === 'tab-mirror') {
                    if (typeof activateMirrorSubscription === 'function') activateMirrorSubscription();
                    else sendJson({ type: 'mirror_subscribe', enabled: true, binary: true });
                } else {
                    if (typeof deactivateMirrorSubscription === 'function') deactivateMirrorSubscription();
                    else sendJson({ type: 'mirror_subscribe', enabled: false });
                }
            if (target !== 'tab-trackpad' && typeof tpLoupeOpen !== 'undefined' && tpLoupeOpen) {
                setTpLoupeOpen(false);
            }
            if (target !== 'tab-orbit' && typeof setOrbitSubDrawerOpen === 'function') {
                setOrbitSubDrawerOpen(false);
            }
            }
            if (typeof window.__onGamepadTabChanged === 'function') {
                window.__onGamepadTabChanged(target === 'tab-gamepad');
            }
            if (typeof window !== 'undefined' && window.MinhThuStandby && typeof window.MinhThuStandby.setMirrorActive === 'function') {
                window.MinhThuStandby.setMirrorActive(target === 'tab-mirror');
            }
            if ((target === 'tab-orbit' || target === 'tab-pro3d') && lastNativeRateAt < 0 && !genericGyro) {
                requestSensorPermission(true);
            }
            if (typeof showTabBarTemporarily === 'function') showTabBarTemporarily();
            haptic(10);
        });
    });

    // Kiểu A: Auto-hide Tab Bar (show on tab switch / pill tap, slide hide after N seconds)
    let _tabBarHideTimer = null;
    const _tabBarEl = document.querySelector('nav.tab-bar');
    const _tabBarRevealPill = document.getElementById('tabbar-reveal-pill');
    function showTabBarTemporarily(customMs) {
        const rootEl = document.documentElement;
        clearTimeout(_tabBarHideTimer);
        _tabBarHideTimer = null;
        if (!rootEl.classList.contains('tab-nav-autohide')) {
            rootEl.classList.remove('tab-nav-hidden');
            return;
        }
        rootEl.classList.remove('tab-nav-hidden');
        const tu = (config && config.tabUiConfig) || {};
        const sec = Math.max(1.0, Math.min(5.0, Number(tu.navAutoHideSec ?? 2.0)));
        const delayMs = (typeof customMs === 'number' && customMs > 0) ? customMs : Math.round(sec * 1000);
        _tabBarHideTimer = setTimeout(() => {
            _tabBarHideTimer = null;
            if (document.documentElement.classList.contains('tab-nav-autohide')) {
                document.documentElement.classList.add('tab-nav-hidden');
            }
        }, delayMs);
    }
    if (_tabBarRevealPill) {
        _tabBarRevealPill.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            showTabBarTemporarily();
            haptic(10);
        });
    }
    if (_tabBarEl) {
        _tabBarEl.addEventListener('pointerdown', () => {
            if (document.documentElement.classList.contains('tab-nav-autohide')) {
                showTabBarTemporarily();
            }
        }, { passive: true });
    }

    // ----------------------------------------------------
    const swipeEdge = document.getElementById('tab-swipe-edge');
    const swipeStatus = document.getElementById('tab-swipe-status');
    let edgeStart = null, swipeNoticeTimer, edgeSettingsTimer = null, edgeHoldTriggered = false;
    function cycleTab(direction) {
        if (editingLayout || document.getElementById('drawer-sheet').classList.contains('open')) return;
        const buttons = Array.from(document.querySelectorAll('.tab-btn')).filter(b => !b.hidden && b.style.display !== 'none');
        const index = buttons.findIndex(b => b.classList.contains('active'));
        const next = buttons[(index + direction + buttons.length) % buttons.length];
        next.click();
        swipeStatus.textContent = next.textContent.trim();
        swipeStatus.style.display = 'block';
        clearTimeout(swipeNoticeTimer);
        swipeNoticeTimer = setTimeout(() => swipeStatus.style.display = 'none', 950);
    }
    swipeEdge.addEventListener('pointerdown', e => {
        if (!e.isPrimary) return;
        e.preventDefault(); stop3DZone();
        const pt = mapClientPoint(e.clientX, e.clientY);
        edgeStart = {x:pt.x,y:pt.y,id:e.pointerId};
        edgeHoldTriggered = false;
        clearTimeout(edgeSettingsTimer);
        swipeEdge.classList.add('pulled', 'holding-settings');
        try { swipeEdge.setPointerCapture(e.pointerId); } catch (_) {}
        edgeSettingsTimer = setTimeout(() => {
            edgeHoldTriggered = true;
            edgeStart = null;
            swipeEdge.classList.remove('pulled', 'holding-settings');
            openSettingsFromHold();
        }, SETTINGS_HOLD_MS);
    });
    swipeEdge.addEventListener('pointermove', e => {
        if (!edgeStart || e.pointerId !== edgeStart.id) return;
        const pt = mapClientPoint(e.clientX, e.clientY);
        if (Math.hypot(pt.x - edgeStart.x, pt.y - edgeStart.y) >= 12) {
            clearTimeout(edgeSettingsTimer);
            swipeEdge.classList.remove('holding-settings');
        }
    });
    swipeEdge.addEventListener('pointerup', e => {
        clearTimeout(edgeSettingsTimer);
        swipeEdge.classList.remove('pulled', 'holding-settings');
        if (edgeHoldTriggered) { edgeHoldTriggered = false; edgeStart = null; return; }
        if (!edgeStart || e.pointerId !== edgeStart.id) return;
        const pt = mapClientPoint(e.clientX, e.clientY);
        const dx=pt.x-edgeStart.x, dy=pt.y-edgeStart.y;
        edgeStart=null;
        if (Math.hypot(dx, dy) < 12) {
            cycleTab(1); // Tap bubble -> next tab
            return;
        }
        if (Math.max(Math.abs(dx),Math.abs(dy)) < 24) return;
        cycleTab(Math.abs(dy)>Math.abs(dx) ? (dy<0?1:-1) : (dx<0?1:-1));
    });
    swipeEdge.addEventListener('pointercancel', () => {
        clearTimeout(edgeSettingsTimer);
        edgeHoldTriggered = false;
        edgeStart = null;
        swipeEdge.classList.remove('pulled', 'holding-settings');
    });
    swipeEdge.addEventListener('keydown', e => {
        if (['ArrowLeft','ArrowRight','Enter',' '].includes(e.key)) {e.preventDefault();cycleTab(e.key==='ArrowRight'?-1:1);}
    });

    // 3D Orbit Bottom Pull-Up Drawer (Gyro / Swap Axes / Invert Axes / Telemetry)
    const orbitSubDrawer = document.getElementById('orbit-sub-drawer');
    const orbitSubHandle = document.getElementById('orbit-sub-handle');
    const orbitSubHandleLbl = document.getElementById('orbit-sub-handle-lbl');
    function setOrbitSubDrawerOpen(open) {
        if (!orbitSubDrawer) return;
        const isOpen = Boolean(open);
        orbitSubDrawer.classList.toggle('open', isOpen);
        orbitSubDrawer.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        document.documentElement.classList.toggle('orbit-drawer-open', isOpen);
        if (orbitSubHandleLbl) {
            orbitSubHandleLbl.textContent = isOpen ? '▼ Thu gọn' : '▲ Gyro · Tab';
        }
    }
    if (orbitSubHandle && orbitSubDrawer) {
        let subPtr = null, subStartY = 0, subLastY = 0, subSwiped = false;
        orbitSubHandle.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            subPtr = e.pointerId;
            const pt = mapClientPoint(e.clientX, e.clientY);
            subStartY = pt.y;
            subLastY = pt.y;
            subSwiped = false;
            try { orbitSubHandle.setPointerCapture(e.pointerId); } catch (_) {}
        });
        orbitSubHandle.addEventListener('pointermove', (e) => {
            if (subPtr !== e.pointerId || subSwiped) return;
            const pt = mapClientPoint(e.clientX, e.clientY);
            subLastY = pt.y;
            const dy = pt.y - subStartY;
            const isOpen = orbitSubDrawer.classList.contains('open');
            if (!isOpen && dy < -16) {
                subSwiped = true;
                setOrbitSubDrawerOpen(true);
                haptic(10);
            } else if (isOpen && dy > 16) {
                subSwiped = true;
                setOrbitSubDrawerOpen(false);
                haptic(8);
            }
        });
        const endSubDrag = (e) => {
            if (subPtr !== e.pointerId) return;
            const dy = subLastY - subStartY;
            subPtr = null;
            if (!subSwiped && Math.abs(dy) < 12) {
                setOrbitSubDrawerOpen(!orbitSubDrawer.classList.contains('open'));
                haptic(8);
            }
        };
        orbitSubHandle.addEventListener('pointerup', endSubDrag);
        orbitSubHandle.addEventListener('pointercancel', (e) => { if (subPtr === e.pointerId) subPtr = null; });
    }
    // TAB 1: 3D CAD SPACEMOUSE GESTURES (3 CONTROL ZONES)
    // ----------------------------------------------------
    const controlZonesContainer = document.getElementById('control-zones');
    let isHolding3D = false;
    let activeTouchAction = null;
    let smoothX = 0, smoothY = 0;
    let remX = 0, remY = 0;
    let smoothZoomY = 0, remZoomY = 0;
    let lastMotionProcess = 0;
    let orbitRafId = null;
    let orbitLastFrameAt = 0;

    let physicalGravityAngle = null;
    let latchedLandscapeAngle = null;
    let _postureCand = null;
    let _postureCandSince = 0;

    function updateLandscapeFallbackFromGravity(g) {
        if (!g || isHolding3D || window.innerWidth <= window.innerHeight || Math.abs(g.z) > 0.95) return;
        const gSign = isIosDevice ? -1 : 1;
        const ux = gSign * g.x;
        const uy = gSign * g.y;
        if (Math.abs(ux) > 0.25 && Math.abs(ux) > Math.abs(uy) * 1.5) {
            latchedLandscapeAngle = ux > 0 ? 90 : 270;
        } else if (latchedLandscapeAngle === null && Math.abs(uy) > 0.45 && Math.abs(uy) > Math.abs(ux) * 2.0) {
            latchedLandscapeAngle = uy >= 0 ? 0 : 180;
        }
    }

    function updatePhysicalPostureFromGravity(g, now) {
        updateLandscapeFallbackFromGravity(g);
        // Purely diagnostic telemetry: never hijacks Portrait getEffectiveScreenAngle() or resets active sensor filters
        if (!g || Math.abs(g.z) > 0.88) {
            if (g && Math.abs(g.z) > 0.92) {
                physicalGravityAngle = null;
                _postureCand = null;
            }
            return;
        }
        const gSign = isIosDevice ? -1 : 1; // Normalize toward physical UP (+trueUp)
        const ux = gSign * g.x;
        const uy = gSign * g.y;
        let cand = null;
        if (Math.abs(ux) > 0.50 && Math.abs(ux) > Math.abs(uy) * 1.45) {
            cand = ux > 0 ? 90 : 270;
        } else if (Math.abs(uy) > 0.50 && Math.abs(uy) > Math.abs(ux) * 1.45) {
            cand = uy >= 0 ? 0 : 180;
        }
        if (cand === null) {
            _postureCand = null;
            return;
        }
        if (cand !== _postureCand) {
            _postureCand = cand;
            _postureCandSince = now;
            return;
        }
        if ((now - _postureCandSince) >= 450 && physicalGravityAngle !== cand) {
            physicalGravityAngle = cand;
        }
    }

    function getEffectiveScreenAngle() {
        const softA = getSoftLandscapeMode();
        if (softA === 90 || softA === 270) return softA;
        if (config.orientMode === 'landscape') return 90;
        if (config.orientMode === 'landscape_rev') return 270;
        if (config.orientMode === 'portrait') return 0;

        const hasScrAngle = typeof screen !== 'undefined' && screen && screen.orientation && Number.isFinite(screen.orientation.angle);
        const scrEff = hasScrAngle ? (((screen.orientation.angle % 360) + 360) % 360) : null;
        const winEff = Number.isFinite(window.orientation) ? (((window.orientation % 360) + 360) % 360) : null;
        const isVisLand = window.innerWidth > window.innerHeight;

        if (!isVisLand) {
            if (scrEff === 0 || scrEff === 180) return scrEff;
            if (winEff === 0 || winEff === 180) return winEff;
            return 0;
        }

        if (scrEff === 90 || scrEff === 270) return scrEff;
        if (winEff === 90 || winEff === 270) return winEff;
        if (latchedLandscapeAngle !== null) return latchedLandscapeAngle;

        if (gravVec && Number.isFinite(gravVec.x) && Number.isFinite(gravVec.y)) {
            const gSign = isIosDevice ? -1 : 1;
            const ux = gSign * gravVec.x;
            const uy = gSign * gravVec.y;
            if (Math.abs(ux) > 0.25 && Math.abs(ux) > Math.abs(uy) * 1.5) {
                return ux > 0 ? 90 : 270;
            }
            if (Math.abs(uy) > 0.45 && Math.abs(uy) > Math.abs(ux) * 2.0) {
                return uy >= 0 ? 0 : 180;
            }
        }
        return isIosDevice ? 90 : (scrEff !== null ? scrEff : (winEff !== null ? winEff : 90));
    }
    function lockViewportScrollZero() {
        const ae = document.activeElement;
        const tag = (ae && ae.tagName ? ae.tagName : '').toLowerCase();
        const inpOpen = !!(typeof cadInputDrawer !== 'undefined' && cadInputDrawer && cadInputDrawer.classList && cadInputDrawer.classList.contains('open'));
        const isDrawerBox = !!(typeof drawerText !== 'undefined' && drawerText && ae === drawerText);
        if (['input', 'textarea', 'select'].includes(tag) && !(inpOpen && isDrawerBox)) return;
        try {
            if (typeof window.scrollTo === 'function' && ((window.scrollX || 0) !== 0 || (window.scrollY || 0) !== 0)) {
                window.scrollTo(0, 0);
            }
        } catch (_) {}
    }
    const onViewportChangeForInput = () => {
        lockViewportScrollZero();
        if (typeof scheduleInputDrawerKeyboardDock === 'function') {
            scheduleInputDrawerKeyboardDock();
        }
    };
    window.addEventListener('scroll', lockViewportScrollZero, { passive: true });
    window.addEventListener('resize', onViewportChangeForInput, { passive: true });
    if (typeof window !== 'undefined' && window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
        window.visualViewport.addEventListener('scroll', onViewportChangeForInput, { passive: true });
        window.visualViewport.addEventListener('resize', onViewportChangeForInput, { passive: true });
    }

    const _onScreenOrientationChanged = () => {
        sensorRates = [0, 0, 0];
        screenOrbitRates = [0, 0, 0];
        latchedLandscapeAngle = null;
        if (typeof stopTpGyroAim === 'function') stopTpGyroAim();
        setTimeout(lockViewportScrollZero, 60);
        if (typeof reportDeviceViewport === 'function') setTimeout(reportDeviceViewport, 120);
    };
    window.addEventListener('orientationchange', _onScreenOrientationChanged);
    if (typeof screen !== 'undefined' && screen && screen.orientation && typeof screen.orientation.addEventListener === 'function') {
        screen.orientation.addEventListener('change', _onScreenOrientationChanged);
    }

    function computeGamepadRacingBank(grav, effAngle, isIos) {
        if (!grav) return 0;
        const angle = (((Number(effAngle) || 0) % 360) + 360) % 360;
        const rad = angle * Math.PI / 180;
        // scrRight in device frame = (cos(angle), -sin(angle), 0).
        // iOS accelerationIncludingGravity points DOWN (+proj when banking right);
        // Android/W3C proper acceleration points UP (-proj when banking right).
        const proj = (Number(grav.x) || 0) * Math.cos(rad) - (Number(grav.y) || 0) * Math.sin(rad);
        return isIos ? proj : -proj;
    }

    function computeGamepadSteeringAngleDeg(grav, effAngle, isIos) {
        if (!grav) return 0;
        const angle = (((Number(effAngle) || 0) % 360) + 360) % 360;
        const rad = angle * Math.PI / 180;
        const gSign = isIos ? 1 : -1;
        const gx = gSign * (Number(grav.x) || 0);
        const gy = gSign * (Number(grav.y) || 0);
        const downRight = gx * Math.cos(rad) - gy * Math.sin(rad);
        const downDown = -gx * Math.sin(rad) - gy * Math.cos(rad);
        const planeMag = Math.hypot(downRight, downDown);
        if (planeMag < 0.12) return 0;
        const effDown = planeMag < 0.35 ? Math.max(0.26, downDown) : Math.max(0.02, downDown);
        return Math.max(-90, Math.min(90, Math.atan2(downRight, effDown) * (180 / Math.PI)));
    }

    function mapSteeringAngleToStick(angleDeg, opts) {
        const cfg = (opts && typeof opts === 'object') ? opts : {};
        let rel = (Number(angleDeg) || 0) - (Number(cfg.centerDeg) || 0);
        if (cfg.invert) rel = -rel;
        const dz = Math.max(0, Math.min(18, Number(cfg.deadzoneDeg ?? 3.2)));
        const maxA = Math.max(dz + 10, Math.min(80, Number(cfg.maxAngleDeg ?? 42)));
        const absRel = Math.abs(rel);
        if (absRel <= dz) return 0;
        const norm = Math.min(1, (absRel - dz) / (maxA - dz));
        const gamma = Math.max(1.0, Math.min(2.4, Number(cfg.curve ?? 1.45)));
        return Math.sign(rel) * Math.pow(norm, gamma);
    }

    function computeGamepadGyroAim(rates, cfg, isIos, hasGrav) {
        // On iOS, gravVec points DOWN (-trueUp), which flips eRoll and wYaw in projectRatesToGravityScreenFrame
        // while wPitch (screen-right dot w) keeps the same sign. Compensate horizontal sign so turning right aims right.
        const iosHorizSign = (isIos && hasGrav) ? -1 : 1;
        const mapped = computeOrbit3DAxes(rates || [0, 0, 0], (cfg && cfg.rotMode) || 'auto', !!(cfg && cfg.swapXY), iosHorizSign);
        const invX = (cfg && cfg.invX) ? -1 : 1;
        const invY = (cfg && cfg.invY) ? -1 : 1;
        return { rawX: mapped.rawX * invX, rawY: mapped.rawY * invY };
    }

    function resolveGpButtonSpec(presetBtns, bid, keyMap) {
        const base = (presetBtns && presetBtns[bid]) || { type: 'key', key: '', lbl: bid.toUpperCase() };
        const ov = (keyMap && typeof keyMap === 'object' && keyMap[bid]) ? keyMap[bid] : null;
        if (!ov) return base;
        const rawKey = String(ov.key || '').trim().toLowerCase();
        const customLbl = String(ov.lbl || '').trim();
        let next = Object.assign({}, base);
        if (rawKey) {
            if (rawKey === 'mouse_left' || rawKey === 'lmb') {
                next = { type: 'mouse', down: 'left_down', up: 'left_up', lbl: customLbl || 'Chuột Trái' };
            } else if (rawKey === 'mouse_right' || rawKey === 'rmb') {
                next = { type: 'mouse', down: 'right_down', up: 'right_up', lbl: customLbl || 'Chuột Phải' };
            } else if (rawKey === 'mouse_middle' || rawKey === 'mmb') {
                next = { type: 'mouse', down: 'middle_down', up: 'middle_up', lbl: customLbl || 'Chuột Giữa' };
            } else {
                next = { type: 'key', key: rawKey, lbl: customLbl || rawKey.toUpperCase() };
            }
        } else if (customLbl) {
            next.lbl = customLbl;
        }
        return next;
    }

    function resolveGpStickMap(presetStick, keyMap) {
        const st = Object.assign({}, presetStick || { up: 'w', down: 's', left: 'a', right: 'd', tags: ['W', 'S', 'A', 'D'], hint: '' });
        const km = (keyMap && typeof keyMap === 'object') ? keyMap : {};
        const pick = (slot, defKey, defTag) => {
            const ov = km[slot];
            const k = (ov && ov.key) ? String(ov.key).trim().toLowerCase() : defKey;
            const t = (ov && ov.lbl) ? String(ov.lbl).trim() : ((ov && ov.key) ? k.toUpperCase() : defTag);
            return { k, t };
        };
        const u = pick('stick_up', st.up, (st.tags && st.tags[0]) || st.up.toUpperCase());
        const d = pick('stick_down', st.down, (st.tags && st.tags[1]) || st.down.toUpperCase());
        const l = pick('stick_left', st.left, (st.tags && st.tags[2]) || st.left.toUpperCase());
        const r = pick('stick_right', st.right, (st.tags && st.tags[3]) || st.right.toUpperCase());
        return { up: u.k, down: d.k, left: l.k, right: r.k, tags: [u.t, d.t, l.t, r.t], hint: st.hint };
    }

    function resolveGpRaceKey(raceSlot, fallbackKey, keyMap) {
        const ov = (keyMap && typeof keyMap === 'object') ? keyMap[`race_${raceSlot}`] : null;
        const k = (ov && ov.key) ? String(ov.key).trim().toLowerCase() : '';
        return k || fallbackKey;
    }

    function getRacingWheelBrandSvg(brand) {
        switch (String(brand || 'gt')) {
            case 'ferrari':
                return '<path d="M22 68 A48 48 0 0 1 118 68" fill="none" stroke="#dc2626" stroke-width="13" stroke-linecap="round"/><path d="M22 68 A48 48 0 0 0 118 68" fill="none" stroke="#1e293b" stroke-width="13" stroke-linecap="round"/><rect x="44" y="16" width="52" height="6" rx="3" fill="#0f172a"/><circle cx="54" cy="19" r="2" fill="#22c55e"/><circle cx="62" cy="19" r="2" fill="#22c55e"/><circle cx="70" cy="19" r="2" fill="#ef4444"/><circle cx="78" cy="19" r="2" fill="#ef4444"/><circle cx="86" cy="19" r="2" fill="#38bdf8"/><path d="M22 70 H118 M70 76 V118" stroke="#111827" stroke-width="14" stroke-linecap="round"/><circle cx="52" cy="86" r="4" fill="#ef4444"/><circle cx="88" cy="86" r="4" fill="#3b82f6"/><polygon points="70,47 86,57 82,84 70,92 58,84 54,57" fill="#facc15" stroke="#ca8a04" stroke-width="2"/><text x="70" y="73" text-anchor="middle" fill="#111827" font-size="10" font-weight="900" font-family="Segoe UI, sans-serif">SF</text>';
            case 'porsche':
                return '<circle cx="70" cy="70" r="56" fill="none" stroke="#1e293b" stroke-width="13"/><circle cx="70" cy="70" r="56" fill="none" stroke="#64748b" stroke-width="1.5"/><rect x="66" y="8" width="8" height="13" rx="2" fill="#facc15"/><path d="M20 66 L54 70 M120 66 L86 70 M70 86 V122" stroke="#cbd5e1" stroke-width="9" stroke-linecap="round"/><circle cx="70" cy="70" r="21" fill="#0f172a" stroke="#eab308" stroke-width="2.5"/><path d="M59 59 H81 V73 L70 83 L59 73 Z" fill="#eab308"/><rect x="61" y="61" width="9" height="9" fill="#dc2626"/><rect x="70" y="70" width="9" height="9" fill="#111827"/><text x="70" y="57" text-anchor="middle" fill="#fde047" font-size="6.5" font-weight="900" font-family="Segoe UI, sans-serif">PORSCHE</text>';
            case 'lamborghini':
                return '<polygon points="34,20 106,20 128,70 104,116 36,116 12,70" fill="none" stroke="#18181b" stroke-width="13" stroke-linejoin="round"/><polygon points="34,20 106,20 128,70 104,116 36,116 12,70" fill="none" stroke="#facc15" stroke-width="2" stroke-linejoin="round"/><rect x="64" y="13" width="12" height="7" rx="2" fill="#f59e0b"/><path d="M20 70 L52 66 M120 70 L88 66 M58 84 L46 112 M82 84 L94 112" stroke="#52525b" stroke-width="9" stroke-linecap="round"/><polygon points="70,48 88,58 84,82 70,92 56,82 52,58" fill="#09090b" stroke="#facc15" stroke-width="2.5"/><circle cx="70" cy="98" r="4" fill="#ef4444"/><text x="70" y="74" text-anchor="middle" fill="#fde047" font-size="9.5" font-weight="900" font-family="Segoe UI, sans-serif">LMP</text>';
            case 'mercedes':
                return '<circle cx="70" cy="70" r="56" fill="none" stroke="#0f172a" stroke-width="13"/><circle cx="70" cy="70" r="56" fill="none" stroke="#94a3b8" stroke-width="2"/><rect x="65" y="7" width="10" height="14" rx="2" fill="#ef4444"/><path d="M18 68 H52 M88 68 H122 M64 88 L56 122 M76 88 L84 122" stroke="#e2e8f0" stroke-width="6.5" stroke-linecap="round"/><circle cx="70" cy="70" r="22" fill="#0f172a" stroke="#e2e8f0" stroke-width="2.5"/><path d="M70 50 L74 68 L87 80 L70 73 L53 80 L66 68 Z" fill="#e2e8f0"/><circle cx="48" cy="86" r="5" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5"/><circle cx="92" cy="86" r="5" fill="#1e293b" stroke="#ef4444" stroke-width="1.5"/>';
            case 'bmw':
                return '<circle cx="70" cy="70" r="56" fill="none" stroke="#0f172a" stroke-width="14"/><path d="M52 15 A56 56 0 0 1 64 14" fill="none" stroke="#38bdf8" stroke-width="14"/><path d="M64 14 A56 56 0 0 1 76 14" fill="none" stroke="#1d4ed8" stroke-width="14"/><path d="M76 14 A56 56 0 0 1 88 15" fill="none" stroke="#ef4444" stroke-width="14"/><path d="M18 68 H52 M88 68 H122 M70 88 V122" stroke="#94a3b8" stroke-width="10" stroke-linecap="round"/><circle cx="52" cy="54" r="4.5" fill="#dc2626"/><circle cx="88" cy="54" r="4.5" fill="#dc2626"/><circle cx="70" cy="70" r="21" fill="#090d16" stroke="#cbd5e1" stroke-width="2.5"/><path d="M70 70 L70 52 A18 18 0 0 1 88 70 Z" fill="#38bdf8"/><path d="M70 70 L52 70 A18 18 0 0 1 70 52 Z" fill="#f8fafc"/><path d="M70 70 L70 88 A18 18 0 0 1 52 70 Z" fill="#38bdf8"/><path d="M70 70 L88 70 A18 18 0 0 1 70 88 Z" fill="#f8fafc"/>';
            default:
                return '<circle cx="70" cy="70" r="60" fill="none" stroke="rgba(56,189,248,0.22)" stroke-width="14"/><circle cx="70" cy="70" r="60" fill="none" stroke="#38bdf8" stroke-width="4"/><rect x="65" y="4" width="10" height="12" rx="3" fill="#f43f5e"/><path d="M16 70 H52 M88 70 H124 M70 88 V124" stroke="#64748b" stroke-width="10" stroke-linecap="round"/><circle cx="70" cy="70" r="22" fill="#0f172a" stroke="#38bdf8" stroke-width="2.5"/><text x="70" y="74" text-anchor="middle" fill="#e0f2fe" font-size="11" font-weight="800" font-family="Segoe UI, sans-serif">GT</text>';
        }
    }

    function computeOrbit3DAxes(rates, rotMode, swapXY, horizSign = 1) {
        let rawX;
        if (rotMode === 'yaw') {
            rawX = -rates[2];
        } else if (rotMode === 'tilt') {
            rawX = rates[1];
        } else {
            // 'auto': combine orthogonal horizontal roll and negative world-yaw so swivel & wing-tilt add in the same direction
            rawX = Math.max(-180, Math.min(180, rates[1] - 0.85 * rates[2]));
        }
        if (horizSign < 0) rawX = -rawX;
        let rawY = rates[0];
        if (swapXY) {
            const tmp = rawX;
            rawX = rawY;
            rawY = tmp;
        }
        return { rawX, rawY };
    }

    function projectRatesToGravityScreenFrame(wDevice, effAngle, gravUp) {
        const ang = (effAngle || 0) * Math.PI / 180;
        const scrRight0 = [Math.cos(ang), -Math.sin(ang), 0];
        const scrTop0 = [Math.sin(ang), Math.cos(ang), 0];
        const gUp = gravUp || [0, 0, 1];

        // Orthonormal World-Gravity-Aligned Screen Frame
        const dsr = scrRight0[0] * gUp[0] + scrRight0[1] * gUp[1] + scrRight0[2] * gUp[2];
        let px = scrRight0[0] - dsr * gUp[0];
        let py = scrRight0[1] - dsr * gUp[1];
        let pz = scrRight0[2] - dsr * gUp[2];
        let pLen = Math.hypot(px, py, pz);
        if (pLen < 0.2) {
            const dst = scrTop0[0] * gUp[0] + scrTop0[1] * gUp[1] + scrTop0[2] * gUp[2];
            px = scrTop0[0] - dst * gUp[0];
            py = scrTop0[1] - dst * gUp[1];
            pz = scrTop0[2] - dst * gUp[2];
            pLen = Math.hypot(px, py, pz) || 1;
        }
        const ex = px / pLen, ey = py / pLen, ez = pz / pLen;

        // eRoll = normalize(gUp x ePitch)
        let rx = gUp[1] * ez - gUp[2] * ey;
        let ry = gUp[2] * ex - gUp[0] * ez;
        let rz = gUp[0] * ey - gUp[1] * ex;
        const rLen = Math.hypot(rx, ry, rz) || 1;
        rx /= rLen; ry /= rLen; rz /= rLen;

        const wPitch = wDevice[0] * ex + wDevice[1] * ey + wDevice[2] * ez;
        const wRoll = wDevice[0] * rx + wDevice[1] * ry + wDevice[2] * rz;
        const wYaw = wDevice[0] * gUp[0] + wDevice[1] * gUp[1] + wDevice[2] * gUp[2];
        return [wPitch, wRoll, wYaw].map(v => Math.max(-180, Math.min(180, v)));
    }

    function projectRatesToScreenLocalFrame(wDevice, effAngle) {
        const ang = (effAngle || 0) * Math.PI / 180;
        const scrRight0 = [Math.cos(ang), -Math.sin(ang), 0];
        const scrTop0 = [Math.sin(ang), Math.cos(ang), 0];
        const wPitch = wDevice[0] * scrRight0[0] + wDevice[1] * scrRight0[1];
        const wTiltLR = wDevice[0] * scrTop0[0] + wDevice[1] * scrTop0[1];
        const wTwistZ = wDevice[2] || 0;
        return [wPitch, wTiltLR, wTwistZ].map(v => Math.max(-180, Math.min(180, v)));
    }

    function computeScreenOrbit3DAxes(scrRates, gravRates, rotMode, swapXY, gravZAbs, horizSign = 1) {
        const sr = scrRates || [0, 0, 0];
        const gr = gravRates || sr;
        let rawX;
        if (rotMode === 'yaw') {
            rawX = -gr[2] * (horizSign < 0 ? -1 : 1);
        } else if (rotMode === 'tilt') {
            rawX = sr[1];
        } else {
            // 'auto': use pure screen-local Left/Right tilt (zero 45deg roll/yaw cancellation at any tilt angle)
            // plus smooth flat-desk Z-twist assistance when |grav.z| > 0.70 (0..45deg from flat).
            const gz = Number.isFinite(gravZAbs) ? gravZAbs : 1;
            const flatWeight = 0.65 * Math.max(0, Math.min(1, (gz - 0.70) / 0.30));
            rawX = Math.max(-180, Math.min(180, sr[1] - flatWeight * sr[2]));
        }
        let rawY = sr[0];
        if (swapXY) {
            const tmp = rawX;
            rawX = rawY;
            rawY = tmp;
        }
        return { rawX, rawY };
    }

    function matFromW3CEuler(aDeg, bDeg, gDeg) {
        const d2r = Math.PI / 180;
        const a = aDeg * d2r, b = bDeg * d2r, g = gDeg * d2r;
        const cZ = Math.cos(a), sZ = Math.sin(a);
        const cX = Math.cos(b), sX = Math.sin(b);
        const cY = Math.cos(g), sY = Math.sin(g);
        return [
            [cZ * cY - sZ * sX * sY, -cX * sZ, cZ * sY + sZ * sX * cY],
            [cY * sZ + cZ * sX * sY,  cZ * cX, sZ * sY - cZ * sX * cY],
            [-cX * sY,                sX,      cX * cY]
        ];
    }

    function computeOrientationAngularVelocity(prevDeg, currDeg, dt) {
        if (!(dt > 0.004 && dt < 0.4)) return null;
        const Rp = matFromW3CEuler(prevDeg[0], prevDeg[1], prevDeg[2]);
        const Rc = matFromW3CEuler(currDeg[0], currDeg[1], currDeg[2]);
        // dR = Rp^T * Rc -> columns dot columns: dR[i][j] = sum_k Rp[k][i] * Rc[k][j]
        const d00 = Rp[0][0]*Rc[0][0] + Rp[1][0]*Rc[1][0] + Rp[2][0]*Rc[2][0];
        const d11 = Rp[0][1]*Rc[0][1] + Rp[1][1]*Rc[1][1] + Rp[2][1]*Rc[2][1];
        const d22 = Rp[0][2]*Rc[0][2] + Rp[1][2]*Rc[1][2] + Rp[2][2]*Rc[2][2];
        const cosTheta = Math.max(-1, Math.min(1, (d00 + d11 + d22 - 1) * 0.5));
        if (cosTheta < 0.65) return null; // Ignore >49deg orientation discontinuities/compass jumps

        const d21 = Rp[0][2]*Rc[0][1] + Rp[1][2]*Rc[1][1] + Rp[2][2]*Rc[2][1];
        const d12 = Rp[0][1]*Rc[0][2] + Rp[1][1]*Rc[1][2] + Rp[2][1]*Rc[2][2];
        const d02 = Rp[0][0]*Rc[0][2] + Rp[1][0]*Rc[1][2] + Rp[2][0]*Rc[2][2];
        const d20 = Rp[0][2]*Rc[0][0] + Rp[1][2]*Rc[1][0] + Rp[2][2]*Rc[2][0];
        const d10 = Rp[0][1]*Rc[0][0] + Rp[1][1]*Rc[1][0] + Rp[2][1]*Rc[2][0];
        const d01 = Rp[0][0]*Rc[0][1] + Rp[1][0]*Rc[1][1] + Rp[2][0]*Rc[2][1];

        const theta = Math.acos(cosTheta);
        const sinScale = theta > 0.02 ? (theta / (2 * Math.sin(theta))) : 0.5;
        const k = (180 / Math.PI) * sinScale / dt;
        return {
            beta:  Math.max(-240, Math.min(240, (d21 - d12) * k)),
            gamma: Math.max(-240, Math.min(240, (d02 - d20) * k)),
            alpha: Math.max(-240, Math.min(240, (d10 - d01) * k))
        };
    }

    function stepOrbit3DFrame(now) {
        if (!isHolding3D || activeTouchAction === 'smooth_zoom') {
            orbitRafId = null;
            return;
        }
        const dt = orbitLastFrameAt > 0 ? Math.min(0.033, Math.max(0.004, (now - orbitLastFrameAt) / 1000)) : 0.016;
        orbitLastFrameAt = now;

        if (!config.gyroLock && ws && ws.readyState === WebSocket.OPEN && lastSensorAt > 0) {
            const ageMs = Math.max(0, now - lastSensorAt);
            // Short-gap hold coasting prevents 30Hz/Wi-Fi sensor staircase stutter
            const freshFactor = ageMs <= 45 ? 1.0 : (ageMs >= 220 ? 0.0 : Math.exp(-(ageMs - 45) / 110));
            const effRates = [
                sensorRates[0] * freshFactor,
                sensorRates[1] * freshFactor,
                sensorRates[2] * freshFactor
            ];
            const effScrRates = [
                screenOrbitRates[0] * freshFactor,
                screenOrbitRates[1] * freshFactor,
                screenOrbitRates[2] * freshFactor
            ];

            const iosHorizSign = (isIosDevice && !!gravVec) ? -1 : 1;
            const gzAbs = gravVec ? Math.abs(gravVec.z) : 1;
            const mapped = computeScreenOrbit3DAxes(effScrRates, effRates, config.rotMode || 'auto', !!config.swapXY, gzAbs, iosHorizSign);
            const dz = (config.deadzone !== undefined && config.deadzone !== null) ? config.deadzone : 1.2;
            const dzX = Math.max(0.75, dz * 0.75);
            const dzY = Math.max(1.2, dz * 1.15);
            const inX = Math.abs(mapped.rawX) < dzX ? 0 : (mapped.rawX - Math.sign(mapped.rawX) * dzX);
            const inY = Math.abs(mapped.rawY) < dzY ? 0 : (mapped.rawY - Math.sign(mapped.rawY) * dzY);

            // dt-invariant Adaptive EMA: crisp on fast tilts, silky smooth near deadzone
            const smoothParam = Math.max(0.04, Math.min(0.5, Number(config.smooth) || 0.14));
            const tauMax = 0.012 + (1.0 - smoothParam / 0.5) * 0.068;
            const calcAlpha = (spd) => {
                const spdFrac = Math.min(1.0, spd / 35.0);
                const tau = Math.max(0.009, tauMax * (1.0 - 0.65 * spdFrac));
                return 1.0 - Math.exp(-dt / tau);
            };
            smoothX = smoothX + calcAlpha(Math.abs(inX)) * (inX - smoothX);
            smoothY = smoothY + calcAlpha(Math.abs(inY)) * (inY - smoothY);
            if (Math.abs(inX) === 0 && Math.abs(smoothX) < 0.05) smoothX = 0;
            if (Math.abs(inY) === 0 && Math.abs(smoothY) < 0.05) smoothY = 0;

            const curveX = smoothX * (1.0 + 0.014 * Math.abs(smoothX));
            const curveY = smoothY * (1.0 + 0.006 * Math.abs(smoothY));

            let invX = 1, invY = 1;
            if (activeTouchAction === 'pan') {
                if (config.panInvX) invX = -1;
                if (config.panInvY) invY = -1;
            } else {
                if (config.invX) invX = -1;
                if (config.invY) invY = -1;
            }

            // Asymmetric ergonomic Orbit gain: effortless Left/Right vs calm Up/Down pitch
            const ORBIT_GAIN_X = 1.28;
            const ORBIT_GAIN_Y = 0.62;
            const targetX = (curveX * invX) * config.sens * ORBIT_GAIN_X * (dt / 0.016) + remX;
            const targetY = (curveY * invY) * config.sens * ORBIT_GAIN_Y * (dt / 0.016) + remY;
            const stepX = Math.max(-120, Math.min(120, Math.round(targetX)));
            const stepY = Math.max(-120, Math.min(120, Math.round(targetY)));
            remX = targetX - stepX;
            remY = targetY - stepY;

            if (stepX !== 0 || stepY !== 0) {
                sendBinary(1, stepX, stepY);
            }
        }
        orbitRafId = requestAnimationFrame(stepOrbit3DFrame);
    }

    function startOrbitRafPump() {
        if (orbitRafId !== null) return;
        orbitLastFrameAt = performance.now();
        orbitRafId = requestAnimationFrame(stepOrbit3DFrame);
    }

    function stopOrbitRafPump() {
        if (orbitRafId !== null) {
            cancelAnimationFrame(orbitRafId);
            orbitRafId = null;
        }
        orbitLastFrameAt = 0;
    }

    function start3DZone(action, zoneEl) {
        if (isHolding3D) return;
        isHolding3D = true;
        activeTouchAction = action;
        smoothX = 0; smoothY = 0; remX = 0; remY = 0;
        smoothZoomY = 0; remZoomY = 0;

        document.querySelectorAll('.control-zone').forEach(z => z.classList.remove('zone-active'));
        if (zoneEl) zoneEl.classList.add('zone-active');

        haptic(22);
        sendJson({
            type: 'start_cad',
            action: action,
            profile: activeProfile.id
        });
        if (action !== 'smooth_zoom') startOrbitRafPump();
    }

    function stop3DZone() {
        if (!isHolding3D) return;
        isHolding3D = false;
        stopOrbitRafPump();
        smoothX = 0; smoothY = 0; remX = 0; remY = 0;
        smoothZoomY = 0; remZoomY = 0;

        document.querySelectorAll('.control-zone').forEach(z => z.classList.remove('zone-active'));
        haptic(12);
        sendJson({
            type: 'stop_cad',
            action: activeTouchAction
        });
        activeTouchAction = null;
    }

    // Pointer/Touch events on Control Zones
    if (controlZonesContainer) {
        controlZonesContainer.addEventListener('pointerdown', (e) => {
            if (orbitSubDrawer && orbitSubDrawer.classList.contains('open')) {
                setOrbitSubDrawerOpen(false);
            }
            const zone = e.target.closest('.control-zone');
            if (!zone) return;
            e.preventDefault();
            try { zone.setPointerCapture(e.pointerId); } catch (_) {}
            const action = zone.dataset.action;
            start3DZone(action, zone);
        });

        const end3DPointer = (e) => {
            if (isHolding3D) {
                const zone = e.target ? e.target.closest('.control-zone') : null;
                if (zone) {
                    try { zone.releasePointerCapture(e.pointerId); } catch (_) {}
                }
                stop3DZone();
            }
        };

        controlZonesContainer.addEventListener('pointerup', end3DPointer);
        controlZonesContainer.addEventListener('pointercancel', end3DPointer);
        ['touchend', 'click'].forEach((evtName) => {
            controlZonesContainer.addEventListener(evtName, () => {
                if (needsExplicitMotionGrant && motionEvents === 0 && !iosPermissionGranted && !silentPermissionAttempted) {
                    requestSensorPermission(true);
                }
            }, { passive: true });
        });
    }

    let lastSensorAt = 0;
    let lastRateAt = -Infinity;
    let lastNonZeroNativeAt = -Infinity;
    let nativeGyroEverNonZero = false;
    let sensorRates = [0,0,0];
    let screenOrbitRates = [0,0,0]; // [wPitch, wTiltLR, wTwistZ] in screen-local frame
    let latestNativeRollZ = 0, lastNativeRollZAt = -Infinity;
    let sensorSource = '';
    let sensorPeak = 0;
    let lastNativeRateAt = -Infinity, lastOrientationAt = -Infinity, lastFilteredAt=0;
    let filteredSource='';
    let sensorError = '';
    let sensorPermissions = 'chưa kiểm tra';
    let motionEvents = 0, orientationEvents = 0;
    let genericGyro = null;
    let genericAccelerometer = null;
    let gravVec = null, prevGravUnit = null, accelerationSamples = 0;
    let ratePackingMode = isIosDevice ? 'ios_xyz' : 'w3c'; // 'w3c' ([beta, gamma, alpha]) or 'ios_xyz' ([alpha, beta, gamma])
    let ratePackingLocked = false;
    let ratePackingScoreW3c = 0;
    let ratePackingScoreXyz = 0;
    let ratePackingFrames = 0;
    let prevRawGravSample = null;
    let lastRawRotationRate = [0, 0, 0];
    const needsExplicitMotionGrant = typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function';
    let permissionRequestInFlight = false;
    let iosPermissionGranted = false;
    let silentPermissionAttempted = false;
    let capMotionListenerAttached = false;
    let capMotionActive = false;

    function updateGravityBasis(acceleration, now) {
        if (!acceleration || !['x','y','z'].every(k => Number.isFinite(acceleration[k]))) return null;
        const ax = Number(acceleration.x), ay = Number(acceleration.y), az = Number(acceleration.z);
        const len = Math.hypot(ax, ay, az);
        if (len < 3.5) return null;
        if (accelerationSamples === 0) accelerationSamples = 1;
        const nx = ax / len, ny = ay / len, nz = az / len;
        // Attenuate linear touch/tap shocks softly instead of dropping frames
        const shockScale = (len >= 6.5 && len <= 13.5) ? 1.0 : 0.22;
        if (!gravVec) {
            gravVec = { x: nx, y: ny, z: nz, t: now };
        } else {
            const dt = Math.max(0.004, Math.min(0.15, (now - gravVec.t) / 1000));
            const alpha = (1 - Math.exp(-dt / 0.055)) * shockScale;
            const fx = gravVec.x + alpha * (nx - gravVec.x);
            const fy = gravVec.y + alpha * (ny - gravVec.y);
            const fz = gravVec.z + alpha * (nz - gravVec.z);
            const fLen = Math.hypot(fx, fy, fz) || 1;
            gravVec = { x: fx / fLen, y: fy / fLen, z: fz / fLen, t: now };
        }
        updatePhysicalPostureFromGravity(gravVec, now);
        return [gravVec.x, gravVec.y, gravVec.z];
    }

    function feedGravity(acceleration) {
        const now = performance.now();
        const prevG = gravVec ? [gravVec.x, gravVec.y, gravVec.z] : null;
        const prevT = gravVec ? gravVec.t : 0;
        const currG = updateGravityBasis(acceleration, now);
        if (!currG) return;

        // Only emit gravity angular velocity when neither native/generic gyro nor orientation matrix is live
        if ((now - lastNonZeroNativeAt < 450 && now - lastRateAt < 500) || (now - lastOrientationAt < 450)) {
            prevGravUnit = { g: currG, t: now };
            return;
        }
        if (prevG && prevT > 0) {
            const ref = prevGravUnit || { g: prevG, t: prevT };
            const dt = (now - ref.t) / 1000;
            if (dt > 0.005 && dt < 0.35) {
                const gp = ref.g;
                // Exact 3D angular velocity (g_curr x g_prev) / dt: zero vertical gimbal lock or atan2 flips
                const cx = currG[1] * gp[2] - currG[2] * gp[1];
                const cy = currG[2] * gp[0] - currG[0] * gp[2];
                const cz = currG[0] * gp[1] - currG[1] * gp[0];
                const cNorm = Math.hypot(cx, cy, cz);
                let k = (180 / Math.PI) / dt;
                if (cNorm > 1e-5) {
                    const dp = Math.max(-1, Math.min(1, currG[0] * gp[0] + currG[1] * gp[1] + currG[2] * gp[2]));
                    k = (Math.atan2(cNorm, dp) / cNorm) * (180 / Math.PI) / dt;
                }
                handleMotion({
                    orientationFallback: true,
                    gravityFallback: true,
                    rotationRate: {
                        alpha: Math.max(-180, Math.min(180, cz * k)),
                        beta:  Math.max(-180, Math.min(180, cx * k)),
                        gamma: Math.max(-180, Math.min(180, cy * k))
                    }
                });
            }
        }
        prevGravUnit = { g: currG, t: now };
    }
    let previousOrientation = null;
    let latestOrientYawRate = 0;
    let lastOrientYawAt = 0;
    let sixSensorHeld = false;
    let drag3D = null;
    const sensorStatus=document.createElement('div');
    sensorStatus.hidden=true;
    sensorStatus.style.display='none';
    controlZonesContainer.addEventListener('pointerdown',e=>{const pt=mapClientPoint(e.clientX,e.clientY);drag3D={id:e.pointerId,x:pt.x,y:pt.y,startX:pt.x,startY:pt.y,unlocked:false};});
    controlZonesContainer.addEventListener('pointermove',e=>{
        if(!drag3D||drag3D.id!==e.pointerId||!isHolding3D)return;
        const pt=mapClientPoint(e.clientX,e.clientY);
        const dx=pt.x-drag3D.x,dy=pt.y-drag3D.y;

        if(activeTouchAction==='smooth_zoom'){
            drag3D.x=pt.x;drag3D.y=pt.y;
            if(dy!==0){
                const zSens = config.zoomTouchSens || 3.0;
                let stepY = Math.trunc(-dy * zSens);
                if(config.invY) stepY = -stepY;
                if(stepY!==0) sendBinary(1, 0, stepY);
            }
            return;
        }

        // Require >5px intentional finger slide before injecting touch-drag deltas so thumb pressure tremor won't jitter Gyro
        if(!drag3D.unlocked){
            if(Math.hypot(pt.x-drag3D.startX, pt.y-drag3D.startY) < 5) return;
            drag3D.unlocked = true;
            drag3D.x = pt.x; drag3D.y = pt.y;
            return;
        }
        drag3D.x=pt.x;drag3D.y=pt.y;

        if(dx!==0 || dy!==0){
            let moveX = dx * 1.5;
            let moveY = dy * 1.5;
            if(activeTouchAction === 'pan'){
                if(config.panInvX) moveX = -moveX;
                if(config.panInvY) moveY = -moveY;
            } else {
                if(config.invX) moveX = -moveX;
                if(config.invY) moveY = -moveY;
            }
            sendBinary(1, Math.round(moveX), Math.round(moveY));
        }
    });
    ['pointerup','pointercancel','lostpointercapture'].forEach(name=>controlZonesContainer.addEventListener(name,()=>{drag3D=null;stop3DZone();}));
    window.addEventListener('blur',()=>{drag3D=null;stop3DZone();});
    function extractDeviceAngularRates(rate, packingMode) {
        if (!rate) return [0, 0, 0];
        const a = Number.isFinite(rate.alpha) ? Number(rate.alpha) : 0;
        const b = Number.isFinite(rate.beta) ? Number(rate.beta) : 0;
        const g = Number.isFinite(rate.gamma) ? Number(rate.gamma) : 0;
        return packingMode === 'ios_xyz' ? [a, b, g] : [b, g, a];
    }

    function updateRatePackingDetector(acc, rate, sampleTime) {
        if (ratePackingLocked || !acc || !rate) return;
        if (!['x', 'y', 'z'].every(k => Number.isFinite(acc[k]))) return;
        if (!['alpha', 'beta', 'gamma'].every(k => Number.isFinite(rate[k]))) return;
        const ax = Number(acc.x), ay = Number(acc.y), az = Number(acc.z);
        const len = Math.hypot(ax, ay, az);
        if (len < 7.5 || len > 12.2) {
            prevRawGravSample = null;
            return;
        }
        const curr = { x: ax / len, y: ay / len, z: az / len, t: sampleTime };
        if (prevRawGravSample) {
            const dt = (sampleTime - prevRawGravSample.t) / 1000;
            if (dt >= 0.005 && dt <= 0.08) {
                const p = prevRawGravSample;
                // Rigid-body identity: (curr x prev) has identical +w_perp sign on both iOS (g=-u) and Android (g=+u)
                const cx = curr.y * p.z - curr.z * p.y;
                const cy = curr.z * p.x - curr.x * p.z;
                const cz = curr.x * p.y - curr.y * p.x;
                const cNorm = Math.hypot(cx, cy, cz);
                if (cNorm > 1e-4) {
                    const dp = Math.max(-1, Math.min(1, curr.x * p.x + curr.y * p.y + curr.z * p.z));
                    const k = (Math.atan2(cNorm, dp) / cNorm) * (180 / Math.PI) / dt;
                    const wx = cx * k, wy = cy * k, wz = cz * k;
                    const wNorm = Math.hypot(wx, wy, wz);
                    if (wNorm >= 18 && wNorm <= 320) {
                        const scoreCandidate = (cand) => {
                            const dotG = cand[0] * curr.x + cand[1] * curr.y + cand[2] * curr.z;
                            const px = cand[0] - dotG * curr.x;
                            const py = cand[1] - dotG * curr.y;
                            const pz = cand[2] - dotG * curr.z;
                            const pNorm = Math.hypot(px, py, pz);
                            if (pNorm < 12) return 0;
                            return (px * wx + py * wy + pz * wz) / (pNorm * wNorm);
                        };
                        const candW3c = extractDeviceAngularRates(rate, 'w3c');
                        const candXyz = extractDeviceAngularRates(rate, 'ios_xyz');
                        ratePackingScoreW3c += scoreCandidate(candW3c);
                        ratePackingScoreXyz += scoreCandidate(candXyz);
                        ratePackingFrames += 1;
                        if (ratePackingFrames >= 8) {
                            if (ratePackingScoreXyz >= 5.5 && ratePackingScoreXyz >= ratePackingScoreW3c + 3.5) {
                                ratePackingMode = 'ios_xyz';
                                ratePackingLocked = true;
                                sensorRates = [0, 0, 0];
                                screenOrbitRates = [0, 0, 0];
                            } else if (ratePackingScoreW3c >= 5.5 && ratePackingScoreW3c >= ratePackingScoreXyz + 3.5) {
                                ratePackingMode = 'w3c';
                                ratePackingLocked = true;
                                sensorRates = [0, 0, 0];
                                screenOrbitRates = [0, 0, 0];
                            }
                        }
                    }
                }
            }
        }
        prevRawGravSample = curr;
    }

    // Gyroscope tracking via devicemotion (angular velocity)
    function handleMotion(event) {
        if (event && event.capMotion) capMotionActive = true;
        else if (capMotionActive && event && !event.orientationFallback && !event.genericGyro) return;
        const sampleTime=performance.now();
        if(event.genericGyro && sampleTime-lastNonZeroNativeAt<450 && sampleTime-lastNativeRateAt<500)return;
        if(!event.orientationFallback && !event.genericGyro) {
            if (motionEvents === 0) motionEvents = 1;
            feedGravity(event.accelerationIncludingGravity);
        }
        const rate=event.rotationRate;
        const hasFiniteRate=!!(rate && ['alpha','beta','gamma'].some(k=>Number.isFinite(rate[k])));
        const rateMag = hasFiniteRate ? (Math.abs(Number(rate.alpha)||0) + Math.abs(Number(rate.beta)||0) + Math.abs(Number(rate.gamma)||0)) : 0;

        // Ignore dead {0,0,0} native rotationRate frames if orientation/gravity fallbacks already provide motion
        if(!event.orientationFallback && !event.genericGyro && hasFiniteRate) {
            lastRawRotationRate = [Number(rate.alpha) || 0, Number(rate.beta) || 0, Number(rate.gamma) || 0];
            updateRatePackingDetector(event.accelerationIncludingGravity, rate, sampleTime);
            if(rateMag > 0.05) {
                nativeGyroEverNonZero = true;
                lastNativeRateAt = sampleTime;
                lastNonZeroNativeAt = sampleTime;
            } else if(!nativeGyroEverNonZero) {
                return;
            } else {
                lastNativeRateAt = sampleTime;
                if(sampleTime - lastNonZeroNativeAt > 450 && (sampleTime - lastOrientationAt < 450)) return;
            }
        }
        if(hasFiniteRate) {
            if(event.genericGyro) { lastRateAt=sampleTime; if(rateMag>0.05){ nativeGyroEverNonZero=true; lastNonZeroNativeAt=sampleTime; } }
            else if(event.orientationFallback && !event.gravityFallback) lastOrientationAt=sampleTime;
            else if(!event.orientationFallback) {
                if(rateMag>0.05 || (sampleTime-lastOrientationAt>450)) lastRateAt=sampleTime;
            }
            lastSensorAt=sampleTime;
            sensorSource=event.gravityFallback?'Gia tốc 3D dự phòng (Cross-Product)':event.capMotion?'iOS CoreMotion (Native)':event.genericGyro?'Android Gyroscope API (60Hz)':event.orientationFallback?'Góc nghiêng 3D (Matrix)':'Gyroscope';
            const effAngle = getEffectiveScreenAngle();
            const isNativeMotion = !event.orientationFallback && !event.genericGyro;
            const extracted = extractDeviceAngularRates(rate, isNativeMotion ? ratePackingMode : 'w3c');
            const bx = extracted[0];
            const by = extracted[1];
            let bz = extracted[2];
            const zFieldFinite = isNativeMotion && ratePackingMode === 'ios_xyz'
                ? Number.isFinite(rate.gamma)
                : Number.isFinite(rate.alpha);
            if (!event.orientationFallback && hasFiniteRate && zFieldFinite) {
                latestNativeRollZ = Math.max(-450, Math.min(450, -bz));
                lastNativeRollZAt = sampleTime;
            }
            if (!event.orientationFallback && !zFieldFinite && (sampleTime - lastOrientYawAt < 350)) {
                bz = latestOrientYawRate;
            }
            const gUp = gravVec ? [gravVec.x, gravVec.y, gravVec.z] : null;
            const rawRates = projectRatesToGravityScreenFrame([bx, by, bz], effAngle, gUp);
            const rawScrRates = projectRatesToScreenLocalFrame([bx, by, bz], effAngle, gUp);
            const wasFallback = filteredSource.includes('dự phòng');
            const isFallback = sensorSource.includes('dự phòng');
            if(filteredSource && wasFallback !== isFallback){sensorRates=[0,0,0];screenOrbitRates=[0,0,0];}
            filteredSource=sensorSource;
            const filterDt=Math.max(.004,Math.min(.08,(sampleTime-lastFilteredAt)/1000||.016));
            const blend=1-Math.exp(-filterDt/.032);
            sensorRates=rawRates.map((v,i)=>sensorRates[i]+blend*(v-sensorRates[i]));
            screenOrbitRates=rawScrRates.map((v,i)=>screenOrbitRates[i]+blend*(v-screenOrbitRates[i]));
            lastFilteredAt=sampleTime;
            sensorPeak=Math.max(sensorPeak,...sensorRates.map(Math.abs));
        }
        if (!isHolding3D) return;
        if (activeTouchAction !== 'smooth_zoom' && orbitRafId === null) {
            startOrbitRafPump();
        }
    }

    window.addEventListener('devicemotion', handleMotion);
    window.addEventListener('deviceorientation',event=>{
        if (orientationEvents === 0) orientationEvents = 1;
        if(![event.beta,event.gamma].every(Number.isFinite))return;
        const now=performance.now(),current=[Number.isFinite(event.alpha)?event.alpha:0,event.beta,event.gamma];
        if(previousOrientation){
            const dt=(now-previousOrientation.time)/1000;
            const omega = computeOrientationAngularVelocity(previousOrientation.values, current, dt);
            if(omega){
                latestOrientYawRate = omega.alpha;
                lastOrientYawAt = now;
                const oMag = Math.abs(omega.alpha) + Math.abs(omega.beta) + Math.abs(omega.gamma);
                const nativeStale = !nativeGyroEverNonZero || (now - lastNativeRateAt > 450) || (now - lastNonZeroNativeAt > 450 && oMag > 2.5);
                if(nativeStale && (!nativeGyroEverNonZero || now - lastRateAt > 450 || now - lastNonZeroNativeAt > 450)){
                    lastOrientationAt=now;
                    handleMotion({orientationFallback:true,rotationRate:omega});
                }
            }
        }
        previousOrientation={values:current,time:now};
    });

    function startGenericAccelerometerFallback() {
        if(!('Accelerometer' in window) || genericAccelerometer) return;
        for (const freq of [60, 30]) {
            try{
                genericAccelerometer=new Accelerometer({frequency:freq});
                genericAccelerometer.addEventListener('reading',()=>feedGravity(genericAccelerometer));
                genericAccelerometer.addEventListener('error',event=>{
                    sensorError+=' · Gia tốc: '+event.error.name;
                    try{genericAccelerometer.stop();}catch(_){}
                    genericAccelerometer=null;
                });
                genericAccelerometer.start();
                return;
            }catch(error){
                if (freq === 30) sensorError+=' · Gia tốc: '+error.name;
                genericAccelerometer=null;
            }
        }
    }

    // iOS Gyro permission & Android Generic Sensor auto-init function
    function requestSensorPermission(opts) {
        const silent = opts === true;
        const quiet = silent || opts === 'quiet' || !!(opts && typeof opts === 'object' && opts.quiet);
        const capMotion = _getCapPlugins()?.MTMotion || _getCapPlugins()?.Motion;
        if (capMotion && typeof capMotion.addListener === 'function') {
            sensorError = '';
            sensorPeak = 0;
            iosPermissionGranted = true;
            if (!capMotionListenerAttached) {
                capMotionListenerAttached = true;
                try {
                    Promise.resolve(capMotion.addListener('accel', (ev) => {
                        if (ev) handleMotion(Object.assign({ capMotion: true }, ev));
                    })).catch(() => { capMotionListenerAttached = false; });
                } catch (_) {
                    capMotionListenerAttached = false;
                }
            }
            if (typeof capMotion.start === 'function') {
                Promise.resolve(capMotion.start()).catch(() => {});
            }
            if (sensorStatus) sensorStatus.textContent = '🧭 Cảm biến gốc iOS (CoreMotion) sẵn sàng';
            return;
        }
        if (!quiet && isIosDevice && window.location.protocol !== 'https:' && !IS_STUDIO_PREVIEW) {
            showConnectionToast('🧭 Đang mở hướng dẫn cài hồ sơ 1 chạm để bật Gyro iOS...');
            setTimeout(() => { window.location.href = '/ipad'; }, 350);
            return;
        }
        if(silent && needsExplicitMotionGrant && (permissionRequestInFlight || iosPermissionGranted || silentPermissionAttempted)) return;
        if(silent && needsExplicitMotionGrant) silentPermissionAttempted = true;
        sensorError='';
        sensorPeak=0;
        if(navigator.permissions) Promise.all(['accelerometer','gyroscope'].map(async name=>{
            try{return name+': '+(await navigator.permissions.query({name})).state;}catch(_){return name+': không truy vấn được (không có nghĩa bị chặn)';}
        })).then(values=>sensorPermissions=values.join(', '));
        if('Gyroscope' in window && !genericGyro){
            for (const freq of [60, 30]) {
                try{
                    genericGyro=new Gyroscope({frequency:freq});
                    genericGyro.addEventListener('reading',()=>{
                        if(performance.now()-lastNonZeroNativeAt<450 && performance.now()-lastNativeRateAt<500)return;
                        const k=180/Math.PI;
                        handleMotion({genericGyro:true,rotationRate:{alpha:genericGyro.z*k,beta:genericGyro.x*k,gamma:genericGyro.y*k}});
                    });
                    genericGyro.addEventListener('error',event=>{
                        sensorError=event.error.name==='NotAllowedError'?'Android từ chối truy cập cảm biến':event.error.name==='NotReadableError'?'Android không đọc được phần cứng gyro':event.error.name+': '+event.error.message;
                        try{genericGyro.stop();}catch(_){}
                        genericGyro=null;
                        startGenericAccelerometerFallback();
                    });
                    genericGyro.start();
                    break;
                }catch(error){
                    if (freq === 30) {
                        sensorError=error.name+': '+error.message;
                        genericGyro=null;
                        startGenericAccelerometerFallback();
                    }
                    genericGyro=null;
                }
            }
        }else if(!('Gyroscope' in window)){
            if(!needsExplicitMotionGrant) sensorError='Trình duyệt không có Generic Gyroscope API; dùng motion/orientation';
            startGenericAccelerometerFallback();
        }
        if(!genericAccelerometer && 'Accelerometer' in window && !needsExplicitMotionGrant) {
            // Keep gravity posture basis updated smoothly alongside Gyroscope if Accelerometer is available
            startGenericAccelerometerFallback();
        }
        setTimeout(()=>{
            if(ws && ws.readyState === WebSocket.OPEN){
                sendJson({type:'sensor_diagnostics',value:{secure:window.isSecureContext,permissions:sensorPermissions,error:lastSensorAt>0&&performance.now()-lastSensorAt<1500?'':sensorError,motionEvents,orientationEvents,accelerationSamples,source:sensorSource,rates:sensorRates,peak:sensorPeak,gyroLock:config.gyroLock,ratePacking:ratePackingMode,ratePackingLocked,physAngle:physicalGravityAngle,effAngle:getEffectiveScreenAngle(),osAngle:(screen.orientation&&Number.isFinite(screen.orientation.angle))?screen.orientation.angle:null,vp:[window.innerWidth,window.innerHeight],grav:gravVec?[Number(gravVec.x.toFixed(3)),Number(gravVec.y.toFixed(3)),Number(gravVec.z.toFixed(3))]:null,rawRate:lastRawRotationRate.map(v=>Number(v.toFixed(1))),userAgent:navigator.userAgent,fresh:lastSensorAt>0&&performance.now()-lastSensorAt<1500}});
            }
        },4000);
        if(typeof DeviceOrientationEvent!=='undefined' && typeof DeviceOrientationEvent.requestPermission==='function') {
            DeviceOrientationEvent.requestPermission().catch(()=>{sensorStatus.textContent='Quyền góc nghiêng bị chặn';});
        }
        if (needsExplicitMotionGrant) {
            if (iosPermissionGranted) {
                window.addEventListener('devicemotion', handleMotion);
                return;
            }
            if (permissionRequestInFlight) return;
            permissionRequestInFlight = true;
            DeviceMotionEvent.requestPermission()
                .then(response => {
                    permissionRequestInFlight = false;
                    if (response === 'granted') {
                        iosPermissionGranted = true;
                        sensorError = '';
                        window.addEventListener('devicemotion', handleMotion);
                        if (!quiet) alert('✓ Đã cấp quyền cảm biến con quay hồi chuyển iOS!');
                    } else {
                        sensorError = 'Quyền cảm biến iOS bị từ chối';
                        if (!quiet) alert('Quyền cảm biến bị từ chối.');
                    }
                })
                .catch(err => {
                    permissionRequestInFlight = false;
                    sensorError = 'Lỗi quyền iOS: ' + (err && err.message ? err.message : err);
                    if (!quiet) alert('Lỗi cảm biến: ' + err);
                });
        } else {
            window.addEventListener('devicemotion', handleMotion);
            if (!silent) sensorStatus.textContent='Đang chờ dữ liệu cảm biến. Nếu không có, dùng kéo tay.';
        }
    }

    const btnRequestGyro = document.getElementById('btn-request-gyro');
    if (btnRequestGyro) btnRequestGyro.addEventListener('click', requestSensorPermission);
    const btnHeaderSensorPerm = document.getElementById('btn-header-sensor-perm');
    if (btnHeaderSensorPerm) {
        btnHeaderSensorPerm.addEventListener('click', () => {
            requestSensorPermission(false);
            btnHeaderSensorPerm.classList.add('granted');
            const spans = btnHeaderSensorPerm.querySelectorAll('span');
            if (spans[1]) spans[1].textContent = 'Cảm biến ✓';
            showConnectionToast('🧭 Đã yêu cầu kích hoạt quyền cảm biến');
            haptic(10);
        });
    }

    // Trackpad FAB Multi-Style Interactive Tracking (eyes, cat, robot, radar, orb)
    (function initFabEyeTracking() {
        const pillEl = document.getElementById('tp-corner-cad-pill');
        const eyesWrap = document.getElementById('fab-eyes');
        const radarNeedle = document.getElementById('fab-radar-needle');
        const orbCore = document.getElementById('fab-orb-core');
        const customMedia = document.getElementById('fab-custom-media');
        if (!pillEl) return;
        const eyes = eyesWrap ? Array.from(eyesWrap.querySelectorAll('.fab-eye')) : [];
        const pupils = eyes.map((eye) => eye.querySelector('.fab-pupil')).filter(Boolean);
        let resetTimer = null;
        let cachedCenters = null;
        let lastLookAt = 0;
        let pendingLookPt = null;
        let lookRafId = 0;

        function measureCenters() {
            if (document.documentElement.classList.contains('tp-no-fab')) {
                cachedCenters = null;
                return null;
            }
            const pr = pillEl.getBoundingClientRect();
            if (!pr.width || !pr.height) {
                cachedCenters = null;
                return null;
            }
            const eyePts = eyes.map((eye) => {
                const r = eye.getBoundingClientRect();
                return (r.width && r.height) ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
            });
            cachedCenters = {
                px: pr.left + pr.width / 2,
                py: pr.top + pr.height / 2,
                eyes: eyePts,
            };
            return cachedCenters;
        }
        window.addEventListener('resize', () => { cachedCenters = null; }, { passive: true });
        window.addEventListener('orientationchange', () => { cachedCenters = null; }, { passive: true });

        function applyLookAt(cx, cy) {
            const c = cachedCenters || measureCenters();
            if (!c) return;
            const styleMode = pillEl.getAttribute('data-fab-style') || 'eyes';

            if (styleMode === 'radar' && radarNeedle) {
                const deg = Math.atan2(cy - c.py, cx - c.px) * (180 / Math.PI);
                radarNeedle.style.transform = `translateY(-50%) rotate(${deg.toFixed(1)}deg)`;
            } else if (styleMode === 'orb' && orbCore) {
                const dx = cx - c.px;
                const dy = cy - c.py;
                const dist = Math.hypot(dx, dy) || 1;
                const mag = Math.min(5.5, dist * 0.08);
                orbCore.style.transform = `translate3d(${((dx / dist) * mag).toFixed(1)}px, ${((dy / dist) * mag).toFixed(1)}px, 0)`;
            } else if (styleMode === 'custom_media' && customMedia) {
                const dx = cx - c.px;
                const dy = cy - c.py;
                const dist = Math.hypot(dx, dy) || 1;
                const mag = Math.min(5.0, dist * 0.06);
                const tilt = Math.max(-14, Math.min(14, (dx / dist) * 12));
                customMedia.style.transform = `translate3d(${((dx / dist) * mag).toFixed(1)}px, ${((dy / dist) * mag).toFixed(1)}px, 0) rotate(${tilt.toFixed(1)}deg)`;
            } else if (pupils.length) {
                const maxShift = styleMode === 'robot' ? 2.4 : 3.8;
                for (let idx = 0; idx < pupils.length; idx++) {
                    const pupil = pupils[idx];
                    const ec = c.eyes[idx];
                    if (!pupil || !ec) continue;
                    const dx = cx - ec.x;
                    const dy = cy - ec.y;
                    const dist = Math.hypot(dx, dy) || 1;
                    const mag = Math.min(maxShift, dist * 0.08);
                    pupil.style.transform = `translate3d(${((dx / dist) * mag).toFixed(1)}px, ${((dy / dist) * mag).toFixed(1)}px, 0)`;
                }
            }

            if (resetTimer) clearTimeout(resetTimer);
            resetTimer = setTimeout(() => {
                resetTimer = null;
                pupils.forEach((p) => { p.style.transform = 'translate3d(0, 0, 0)'; });
                if (orbCore) orbCore.style.transform = 'translate3d(0, 0, 0)';
                if (customMedia) customMedia.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
            }, 950);
        }

        function lookAtPoint(cx, cy, forceMeasure) {
            if (forceMeasure) measureCenters();
            const now = performance.now();
            if (!forceMeasure && (now - lastLookAt) < 42) return;
            lastLookAt = now;
            pendingLookPt = { x: cx, y: cy };
            if (!lookRafId) {
                lookRafId = requestAnimationFrame(() => {
                    lookRafId = 0;
                    const pt = pendingLookPt;
                    pendingLookPt = null;
                    if (pt) applyLookAt(pt.x, pt.y);
                });
            }
        }

        document.addEventListener('pointerdown', (ev) => lookAtPoint(ev.clientX, ev.clientY, true), { passive: true });
        document.addEventListener('pointermove', (ev) => {
            if (ev.pointerType === 'mouse' && ev.buttons === 0) return;
            lookAtPoint(ev.clientX, ev.clientY, false);
        }, { passive: true });
    })();

    const btnSubIosGyro = document.getElementById('btn-sub-ios-gyro');
    if (btnSubIosGyro) btnSubIosGyro.addEventListener('click', requestSensorPermission);

    // Sub Bar Fit View button
    const btnFitView = document.getElementById('btn-fit-view');
    if (btnFitView) {
        btnFitView.addEventListener('click', () => {
            haptic(18);
            if (activeProfile.fitMacro) {
                sendJson({ type: 'macro', value: activeProfile.fitMacro });
            } else {
                sendKey(activeProfile.fitKey || 'f6');
            }
        });
    }

    // Sub Bar Gyro Quick Toggle
    const btnSubGyroToggle = document.getElementById('btn-sub-gyro-toggle');
    const lblGyroQuick = document.getElementById('lbl-gyro-quick');
    if (btnSubGyroToggle) {
        btnSubGyroToggle.addEventListener('click', () => {
            config.gyroLock = !config.gyroLock;
            btnSubGyroToggle.classList.toggle('active', config.gyroLock);
            if (lblGyroQuick) lblGyroQuick.textContent = config.gyroLock ? 'Gyro: KHÓA' : 'Gyro: BẬT';
            const drawerLock = document.getElementById('btn-gyro-lock');
            if (drawerLock) {
                drawerLock.classList.toggle('active', config.gyroLock);
                drawerLock.textContent = `Khóa Gyro: ${config.gyroLock ? 'BẬT' : 'TẮT'}`;
            }
            saveSettings();
            haptic(12);
        });
    }

    // ----------------------------------------------------
    // TAB 2: OMNI-TRACKPAD MULTI-TOUCH (1-2-3-4 FINGERS)
    // ----------------------------------------------------
    const tpSurface = document.getElementById('tp-surface');
    const tpHudEl = document.getElementById('tp-gesture-hud');
    let activeTouches = new Map();
    let tpHudTimer = null;
    let isDragLocked = false;
    let tapStartTime = 0;
    let tapStartPos = { x: 0, y: 0 };
    let tapMaxDist = 0;
    let lastTapUpAt = 0;
    let lastTapUpPos = { x: 0, y: 0 };
    let isTapDragging = false;

    const DEFAULT_TP_GESTURES = {
        tap2: 'right_click',
        pinch2: 'ctrl_wheel',
        tap3: 'middle_click',
        drag3Mode: 'swipe',
        swipe3Up: 'win_tab',
        swipe3Down: 'win_d',
        swipe3Left: 'alt_shift_tab',
        swipe3Right: 'alt_tab',
        tap4: 'win_s',
        swipe4H: 'virtual_desktop'
    };
    const TP_ACTION_LABELS = {
        none: 'Tắt',
        right_click: 'Chuột phải',
        middle_click: 'Chuột giữa (MMB)',
        left_click: 'Chuột trái',
        ctrl_wheel: 'Zoom Ctrl + Cuộn',
        wheel: 'Zoom Cuộn CAD (Inventor)',
        win_tab: 'Task View (Win+Tab)',
        win_d: 'Hiện Desktop (Win+D)',
        win_s: 'Tìm kiếm (Win+S)',
        win_a: 'Cài đặt nhanh (Win+A)',
        alt_tab: 'Đổi App tiếp (Alt+Tab)',
        alt_shift_tab: 'Đổi App trước (Alt+Shift+Tab)',
        browser_back: 'Quay lại (Alt+←)',
        browser_fwd: 'Đi tiếp (Alt+→)',
        fit_view: 'Fit View (F6)',
        screenshot: 'Chụp màn hình (Win+Shift+S)',
        maximize: 'Phóng to cửa sổ (Win+↑)',
        minimize: 'Thu nhỏ cửa sổ (Win+↓)',
        ctrl_z: 'Hoàn tác (Ctrl+Z)',
        ctrl_s: 'Lưu file (Ctrl+S)',
        ctrl_w: 'Đóng Tab (Ctrl+W)',
        esc: 'Hủy lệnh (ESC)',
        virtual_desktop: 'Đổi Desktop ảo (Ctrl+Win+←/→)',
        snap_lr: 'Chia đôi màn hình (Win+←/→)',
        swipe: 'Vuốt 4 hướng (Windows)',
        cad_orbit: 'Giữ Xoay 3D CAD (Orbit)',
        cad_pan: 'Giữ Kéo Bảng vẽ (Pan)'
    };
    const TP_GESTURE_SELECTS = [
        ['cfg-g-tap2', 'tap2', ['right_click', 'middle_click', 'none']],
        ['cfg-g-pinch2', 'pinch2', ['ctrl_wheel', 'wheel', 'none']],
        ['cfg-g-tap3', 'tap3', ['middle_click', 'fit_view', 'win_s', 'esc', 'ctrl_z', 'none']],
        ['cfg-g-drag3', 'drag3Mode', ['swipe', 'cad_orbit', 'cad_pan']],
        ['cfg-g-sw3u', 'swipe3Up', ['win_tab', 'maximize', 'fit_view', 'alt_tab', 'ctrl_s', 'none']],
        ['cfg-g-sw3d', 'swipe3Down', ['win_d', 'minimize', 'esc', 'ctrl_w', 'none']],
        ['cfg-g-sw3l', 'swipe3Left', ['alt_shift_tab', 'browser_back', 'ctrl_z', 'none']],
        ['cfg-g-sw3r', 'swipe3Right', ['alt_tab', 'browser_fwd', 'fit_view', 'none']],
        ['cfg-g-tap4', 'tap4', ['win_s', 'screenshot', 'win_tab', 'win_d', 'win_a', 'ctrl_z', 'none']],
        ['cfg-g-sw4h', 'swipe4H', ['virtual_desktop', 'snap_lr', 'alt_tab', 'none']]
    ];
    const TP_KEY_MAP = {
        win_tab: 'win+tab',
        win_d: 'win+d',
        win_s: 'win+s',
        win_a: 'win+a',
        alt_tab: 'alt+tab',
        alt_shift_tab: 'alt+shift+tab',
        browser_back: 'alt+left',
        browser_fwd: 'alt+right',
        screenshot: 'win+shift+s',
        maximize: 'win+up',
        minimize: 'win+down',
        ctrl_z: 'ctrl+z',
        ctrl_s: 'ctrl+s',
        ctrl_w: 'ctrl+w',
        esc: 'esc'
    };

    function getTpGestures() {
        return Object.assign({}, DEFAULT_TP_GESTURES, (config && config.tpGestures) || {});
    }
    function showTpHud(text) {
        if (!tpHudEl || !text) return;
        tpHudEl.textContent = text;
        tpHudEl.classList.add('show');
        clearTimeout(tpHudTimer);
        tpHudTimer = setTimeout(() => tpHudEl.classList.remove('show'), 950);
    }
    function updateTpHintSummary() {
        const box = document.getElementById('tp-hint-box');
        if (!box) return;
        const g = getTpGestures();
        const d3 = g.drag3Mode === 'swipe'
            ? '3 ngón vuốt: Cử chỉ Windows'
            : ('3 ngón kéo: ' + (TP_ACTION_LABELS[g.drag3Mode] || g.drag3Mode));
        box.innerHTML =
            `1 ngón: Di chuột · Chạm = Chuột trái<br>` +
            `2 ngón: Cuộn · Chạm = ${TP_ACTION_LABELS[g.tap2] || g.tap2} · Chụm = ${TP_ACTION_LABELS[g.pinch2] || g.pinch2}<br>` +
            `Chạm 3 ngón = ${TP_ACTION_LABELS[g.tap3] || g.tap3} · ${d3}`;
    }
    function initTpGestureSettingsUI() {
        const g = getTpGestures();
        TP_GESTURE_SELECTS.forEach(([elId, key, opts]) => {
            const sel = document.getElementById(elId);
            if (!sel) return;
            if (!sel.dataset.populated) {
                sel.replaceChildren();
                opts.forEach(val => {
                    const o = document.createElement('option');
                    o.value = val;
                    o.textContent = TP_ACTION_LABELS[val] || val;
                    sel.appendChild(o);
                });
                sel.dataset.populated = '1';
                sel.addEventListener('change', () => {
                    if (!config.tpGestures || typeof config.tpGestures !== 'object') {
                        config.tpGestures = { ...DEFAULT_TP_GESTURES };
                    }
                    config.tpGestures[key] = sel.value;
                    updateTpHintSummary();
                    saveSettings();
                    haptic(10);
                });
            }
            sel.value = g[key] || opts[0];
        });
        updateTpHintSummary();
    }
    document.getElementById('btn-tp-preset-win')?.addEventListener('click', () => {
        config.tpGestures = { ...DEFAULT_TP_GESTURES };
        initTpGestureSettingsUI();
        saveSettings();
        haptic([12, 20]);
        showTpHud('🖐️ Đã đặt Trackpad kiểu Windows Laptop');
    });
    document.getElementById('btn-tp-preset-cad')?.addEventListener('click', () => {
        config.tpGestures = {
            ...DEFAULT_TP_GESTURES,
            tap2: 'right_click',
            pinch2: 'wheel',
            tap3: 'middle_click',
            drag3Mode: 'cad_orbit',
            tap4: 'fit_view'
        };
        initTpGestureSettingsUI();
        saveSettings();
        haptic([12, 20]);
        showTpHud('🛠️ Đã đặt Trackpad kiểu CAD 3D Pro');
    });
    initTpGestureSettingsUI();

    function runTrackpadGestureAction(actionId, hudLabel) {
        if (!actionId || actionId === 'none') return;
        if (hudLabel) showTpHud(hudLabel + (TP_ACTION_LABELS[actionId] ? ' · ' + TP_ACTION_LABELS[actionId] : ''));
        if (actionId === 'right_click' || actionId === 'middle_click' || actionId === 'left_click' || actionId === 'fit_view') {
            const _scTp = resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle);
            const _lblTp = TP_ACTION_LABELS[actionId] || hudLabel || actionId;
            sendJson(actionId === 'fit_view' ? { type: 'fit_view', scope: _scTp, label: _lblTp, source: 'phone_trackpad' } : { type: actionId });
        } else if (TP_KEY_MAP[actionId]) {
            sendKey(TP_KEY_MAP[actionId], { fromQuickpad: true, label: TP_ACTION_LABELS[actionId] || hudLabel || actionId, source: 'phone_trackpad' });
        } else if (actionId.startsWith('key:')) {
            sendKey(actionId.slice(4), { fromQuickpad: true, label: TP_ACTION_LABELS[actionId] || hudLabel || actionId, source: 'phone_trackpad' });
        } else if (actionId.includes('+')) {
            sendKey(actionId, { fromQuickpad: true, label: TP_ACTION_LABELS[actionId] || hudLabel || actionId, source: 'phone_trackpad' });
        }
    }

    const tpState = { remX: 0, remY: 0, bufX: 0, bufY: 0, scrollRemX: 0, scrollRemY: 0, pinchAcc: 0, lastAt: 0 };
    const tpSession = {
        peakFingers: 0,
        lockedMulti: false,
        twoMode: 'undecided', // 'undecided' | 'scroll' | 'pinch'
        prevCentroid: null,
        prevSpan: 0,
        multiStartCentroid: null,
        multiMaxDist: 0,
        gestureFired: false,
        threeCadAction: null
    };
    function resetTrackpadState() {
        tpState.remX = 0; tpState.remY = 0;
        tpState.bufX = 0; tpState.bufY = 0;
        tpState.scrollRemX = 0; tpState.scrollRemY = 0;
        tpState.pinchAcc = 0; tpState.lastAt = 0;
        tpState.vel = 0;
    }
    function resetTpSession() {
        tpSession.peakFingers = 0;
        tpSession.lockedMulti = false;
        tpSession.twoMode = 'undecided';
        tpSession.prevCentroid = null;
        tpSession.prevSpan = 0;
        tpSession.multiStartCentroid = null;
        tpSession.multiMaxDist = 0;
        tpSession.gestureFired = false;
        tpSession.threeCadAction = null;
    }
    function getTouchStats() {
        const pts = Array.from(activeTouches.values());
        if (!pts.length) return null;
        let sx = 0, sy = 0;
        for (const p of pts) { sx += p.x; sy += p.y; }
        const cx = sx / pts.length, cy = sy / pts.length;
        let span = 0;
        if (pts.length >= 2) {
            for (const p of pts) span += Math.hypot(p.x - cx, p.y - cy);
            span /= pts.length;
        }
        return { count: pts.length, cx, cy, span };
    }
    function stopThreeCadIfActive() {
        if (tpSession.threeCadAction) {
            sendJson({ type: 'stop_cad', action: tpSession.threeCadAction, profile: activeProfile.id });
            tpSession.threeCadAction = null;
        }
    }

    function getTpUiCfg() {
        return (config && config.tabUiConfig) || {};
    }

    const tpPump = { dx: 0, dy: 0, dt: 0, rafId: 0, lastFlush: 0 };
    const tpInertia = { vx: 0, vy: 0, rafId: 0, lastAt: 0 };

    function stopTpScrollInertia() {
        if (tpInertia.rafId) {
            cancelAnimationFrame(tpInertia.rafId);
            tpInertia.rafId = 0;
        }
        tpInertia.vx = 0;
        tpInertia.vy = 0;
    }

    function startTpScrollInertia(initVx, initVy) {
        stopTpScrollInertia();
        const tu = getTpUiCfg();
        if (tu.tpInertiaScroll === false) return;
        tpInertia.vx = Math.max(-180, Math.min(180, initVx || 0));
        tpInertia.vy = Math.max(-180, Math.min(180, initVy || 0));
        if (Math.hypot(tpInertia.vx, tpInertia.vy) < 2.2) return;
        tpInertia.lastAt = performance.now();
        const tick = (now) => {
            const dt = Math.max(4, Math.min(34, now - (tpInertia.lastAt || now)));
            tpInertia.lastAt = now;
            const decay = Math.pow(0.86, dt / 16.0);
            tpInertia.vx *= decay;
            tpInertia.vy *= decay;
            if (Math.hypot(tpInertia.vx, tpInertia.vy) < 0.45) {
                tpInertia.rafId = 0;
                return;
            }
            const sy = Math.trunc(tpInertia.vy);
            const sx = Math.trunc(tpInertia.vx);
            if (Math.abs(sy) >= 4) sendBinary(2, 0, sy);
            if (Math.abs(sx) >= 4) sendBinary(3, sx, 0);
            tpInertia.rafId = requestAnimationFrame(tick);
        };
        tpInertia.rafId = requestAnimationFrame(tick);
    }

    function flushTpPump() {
        tpPump.rafId = 0;
        if (tpPump.dx === 0 && tpPump.dy === 0) return;
        const now = performance.now();
        const dx = tpPump.dx;
        const dy = tpPump.dy;
        const elapsed = tpPump.lastFlush ? (now - tpPump.lastFlush) : (tpPump.dt || 16);
        const dt = Math.max(4, Math.min(48, elapsed || tpPump.dt || 16));
        tpPump.lastFlush = now;
        tpPump.dx = 0;
        tpPump.dy = 0;
        tpPump.dt = 0;
        const { ix, iy } = processTrackpadMove(dx, dy, dt, config.tpSens, tpState, getTpUiCfg());
        if (ix !== 0 || iy !== 0) sendBinary(1, ix, iy);
    }

    function scheduleTpPump(dx, dy, dtMs) {
        const tu = getTpUiCfg();
        const now = performance.now();
        if (tu.tpSmoothMode === 'raw' || tu.tpSmoothMode === 'direct') {
            tpPump.lastFlush = now;
            const { ix, iy } = processTrackpadMove(dx, dy, dtMs, config.tpSens, tpState, tu);
            if (ix !== 0 || iy !== 0) sendBinary(1, ix, iy);
            return;
        }
        tpPump.dx += dx;
        tpPump.dy += dy;
        tpPump.dt = Math.max(4, Math.min(48, (tpPump.dt || 0) + Math.max(2, Math.min(36, dtMs || 16))));
        // Low-jitter immediate flush when >= 7ms elapsed (~120Hz cadence), avoiding extra rAF frame-wait hitching
        if (!tpPump.lastFlush || (now - tpPump.lastFlush) >= 7) {
            if (tpPump.rafId) {
                cancelAnimationFrame(tpPump.rafId);
                tpPump.rafId = 0;
            }
            flushTpPump();
            return;
        }
        if (!tpPump.rafId) {
            tpPump.rafId = requestAnimationFrame(flushTpPump);
        }
    }

    function processTrackpadMove(dx, dy, dtMs, tpSens, st, tu) {
        const cfg = tu || getTpUiCfg();
        const dt = Math.max(4, Math.min(48, dtMs || 16));
        const rawSpeed = Math.hypot(dx, dy) / dt;
        if (st) {
            // Adaptive time-decay EMA for liquid velocity smoothing without timestamp aliasing
            const decay = Math.min(0.85, Math.max(0.30, dt / 22.0));
            st.vel = (st.vel != null && Number.isFinite(st.vel) && st.vel > 0)
                ? (st.vel * (1.0 - decay) + rawSpeed * decay)
                : rawSpeed;
        }
        const speed = (st && st.vel != null && Number.isFinite(st.vel)) ? st.vel : rawSpeed;
        const accelProf = cfg.tpAccelProfile || 'mac';
        let accel = 1.0;
        if (accelProf === 'mac' || accelProf === 'macos') {
            // macOS True Soft-Saturation Curve:
            // 1) Micro-precision / Crawl (speed <= 0.10 px/ms): 0.75x .. 0.95x (silky single-pixel cadence)
            // 2) Natural cruising (0.10 < speed <= 0.40 px/ms): 0.95x .. 1.30x (1.07x at 0.20 px/ms)
            // 3) High-speed flick (speed > 0.40 px/ms): smooth asymptotic saturation up to 2.70x
            //    Eliminates violent rocket jumps and sudden braking hitches!
            if (speed <= 0.10) {
                accel = 0.75 + (speed / 0.10) * 0.20;
            } else if (speed <= 0.40) {
                const t = (speed - 0.10) / (0.40 - 0.10);
                accel = 0.95 + t * 0.35;
            } else {
                const excess = speed - 0.40;
                accel = 1.30 + (1.40 * excess) / (excess + 0.80);
            }
        } else if (accelProf === 'gentle') {
            accel = speed <= 0.12
                ? (0.82 + (speed / 0.12) * 0.18)
                : (1.0 + Math.min(1.35, Math.pow(speed - 0.12, 0.85) * 0.68));
        } else if (accelProf === 'dynamic') {
            accel = speed <= 0.10
                ? (0.76 + (speed / 0.10) * 0.24)
                : (1.0 + Math.min(2.15, Math.pow(speed - 0.10, 0.82) * 0.95));
        }
        const sens = (Number(tpSens) || 1.6) * accel;
        const smMode = cfg.tpSmoothMode || 'balanced';
        let alpha = 1.0;
        if (smMode !== 'raw') {
            // At high speed (> 0.60 px/ms), eliminate buffer lag completely so cursor tracks 1:1 with hand
            if (speed < 0.60) {
                const str = Math.max(0, Math.min(85, Number(cfg.tpSmoothStrength ?? 38))) / 100;
                const modeBoost = smMode === 'silky' ? 0.20 : 0.0;
                const effStr = Math.min(0.85, str + modeBoost);
                const baseSlow = 1.0 - effStr * 0.30;
                const baseFast = 1.0 - effStr * 0.10;
                alpha = speed < 0.15 ? baseSlow : (baseSlow + (baseFast - baseSlow) * ((speed - 0.15) / 0.45));
                alpha = Math.max(0.65, Math.min(1.0, alpha));
            }
        }
        if (!Number.isFinite(st.bufX)) st.bufX = 0;
        if (!Number.isFinite(st.bufY)) st.bufY = 0;
        if (!Number.isFinite(st.remX)) st.remX = 0;
        if (!Number.isFinite(st.remY)) st.remY = 0;
        const poolX = st.bufX + dx * sens;
        const poolY = st.bufY + dy * sens;
        // Never crush deliberate micro-steps below single-pixel threshold, and bypass smoothing at high speed
        const outX = (Math.abs(poolX) < 1.35 || alpha >= 0.99) ? poolX : (poolX * alpha);
        const outY = (Math.abs(poolY) < 1.35 || alpha >= 0.99) ? poolY : (poolY * alpha);
        st.bufX = poolX - outX;
        st.bufY = poolY - outY;
        st.remX += outX;
        st.remY += outY;
        const ix = Math.trunc(st.remX);
        const iy = Math.trunc(st.remY);
        st.remX -= ix;
        st.remY -= iy;
        return { ix, iy };
    }
    function processTrackpadScroll(dx, dy, scrollSens, st) {
        const gain = (Number(scrollSens) || 1.2) * 7.2;
        if (!Number.isFinite(st.scrollRemY)) st.scrollRemY = 0;
        if (!Number.isFinite(st.scrollRemX)) st.scrollRemX = 0;
        st.scrollRemY += -dy * gain;
        st.scrollRemX += dx * gain;
        const sy = Math.trunc(st.scrollRemY);
        const sx = Math.trunc(st.scrollRemX);
        st.scrollRemY -= sy;
        st.scrollRemX -= sx;
        return { sx, sy };
    }
    function processWheelMove(dy, scrollSens, wst) {
        const gain = (Number(scrollSens) || 1.2) * 6.0;
        wst.remY += -dy * gain;
        const step = Math.trunc(wst.remY);
        if (Math.abs(step) >= 12) {
            wst.remY -= step;
            return step;
        }
        return 0;
    }

    function isFabHit(e, tpRect) {
        const pillEl = document.getElementById('tp-corner-cad-pill');
        if (!pillEl || pillEl.offsetParent === null || document.documentElement.classList.contains('tp-no-fab')) {
            return false;
        }
        if (e.target.closest('#tp-corner-cad-pill')) return true;
        const pr = pillEl.getBoundingClientRect();
        return e.clientX >= pr.left - 12 && e.clientX <= pr.right + 12 && e.clientY >= pr.top - 12 && e.clientY <= pr.bottom + 12;
    }

    // 0.5s Hold-Still Gyro Micro-Aim Precision Cursor (Smooth Bounded ±10px Box — Zero Drift)
    const tpGyroAim = {
        timer: null,
        active: false,
        rafId: 0,
        lastAt: 0,
        angX: 0,
        angY: 0,
        smoothX: 0,
        smoothY: 0,
        sentX: 0,
        sentY: 0,
        baseOrient: null,
        stillX: 0,
        stillY: 0,
        movedWithGyro: false,
    };

    function clearTpGyroAimTimer() {
        if (tpGyroAim.timer) {
            clearTimeout(tpGyroAim.timer);
            tpGyroAim.timer = null;
        }
    }

    function stopTpGyroAim() {
        clearTpGyroAimTimer();
        if (tpGyroAim.rafId) {
            cancelAnimationFrame(tpGyroAim.rafId);
            tpGyroAim.rafId = 0;
        }
        if (tpGyroAim.active) {
            tpGyroAim.active = false;
            if (tpSurface) tpSurface.classList.remove('gyro-aim-active');
        }
        tpGyroAim.angX = 0;
        tpGyroAim.angY = 0;
        tpGyroAim.smoothX = 0;
        tpGyroAim.smoothY = 0;
        tpGyroAim.sentX = 0;
        tpGyroAim.sentY = 0;
        tpGyroAim.baseOrient = null;
    }

    function pumpTpGyroAim(ts) {
        if (!tpGyroAim.active) return;
        const dt = tpGyroAim.lastAt ? Math.max(0.004, Math.min(0.035, (ts - tpGyroAim.lastAt) / 1000)) : 0.016;
        tpGyroAim.lastAt = ts;

        const tu = getTpUiCfg();
        const MAX_PX = Math.max(10, Math.min(120, Number(tu.tpGyroAimRange ?? 40)));
        const DZ_RATE = 1.6;
        const PX_PER_DEG = Math.max(0.5, Math.min(2.5, Number(tu.tpGyroAimGain ?? 1.1)));

        if (lastSensorAt > 0) {
            const ageMs = Math.max(0, ts - lastSensorAt);
            const freshFactor = ageMs <= 45 ? 1.0 : (ageMs >= 200 ? 0.0 : Math.exp(-(ageMs - 45) / 95));
            const effRates = [
                sensorRates[0] * freshFactor,
                sensorRates[1] * freshFactor,
                sensorRates[2] * freshFactor,
            ];
            const effScrRates = [
                screenOrbitRates[0] * freshFactor,
                screenOrbitRates[1] * freshFactor,
                screenOrbitRates[2] * freshFactor,
            ];
            // Use screen-local Orbit axes (no 45deg roll/yaw cancellation) + ergonomic X/Y balance
            const iosHorizSign = (isIosDevice && !!gravVec) ? -1 : 1;
            const gzAbs = gravVec ? Math.abs(gravVec.z) : 1;
            const mapped = computeScreenOrbit3DAxes(effScrRates, effRates, config.rotMode || 'auto', !!config.swapXY, gzAbs, iosHorizSign);
            let rx = mapped.rawX * 1.15;
            let ry = mapped.rawY * 0.75;
            if (config.invX) rx = -rx;
            if (config.invY) ry = -ry;

            const inX = Math.abs(rx) <= DZ_RATE ? 0 : (rx - Math.sign(rx) * DZ_RATE);
            const inY = Math.abs(ry) <= DZ_RATE ? 0 : (ry - Math.sign(ry) * DZ_RATE);

            tpGyroAim.angX = Math.max(-MAX_PX, Math.min(MAX_PX, tpGyroAim.angX + inX * dt * PX_PER_DEG));
            tpGyroAim.angY = Math.max(-MAX_PX, Math.min(MAX_PX, tpGyroAim.angY + inY * dt * PX_PER_DEG));
        }

        // Ultra-smooth EMA tracking toward bounded target
        const alpha = 1 - Math.exp(-dt * 18);
        tpGyroAim.smoothX += (tpGyroAim.angX - tpGyroAim.smoothX) * alpha;
        tpGyroAim.smoothY += (tpGyroAim.angY - tpGyroAim.smoothY) * alpha;

        const nextX = Math.max(-MAX_PX, Math.min(MAX_PX, Math.round(tpGyroAim.smoothX)));
        const nextY = Math.max(-MAX_PX, Math.min(MAX_PX, Math.round(tpGyroAim.smoothY)));
        const ix = nextX - tpGyroAim.sentX;
        const iy = nextY - tpGyroAim.sentY;
        if (ix !== 0 || iy !== 0) {
            tpGyroAim.sentX = nextX;
            tpGyroAim.sentY = nextY;
            tpGyroAim.movedWithGyro = true;
            sendBinary(1, ix, iy);
            showTpHud(`🎯 Tinh chỉnh (±${MAX_PX}px): X ${nextX >= 0 ? '+' : ''}${nextX} · Y ${nextY >= 0 ? '+' : ''}${nextY}`);
        }
        tpGyroAim.rafId = requestAnimationFrame(pumpTpGyroAim);
    }

    function startTpGyroAim() {
        if (tpGyroAim.active || activeTouches.size !== 1 || tpSession.lockedMulti || isTapDragging) return;
        const tu = getTpUiCfg();
        if (tu.tpGyroFineAim === false) return;
        // Never lock touch movement into Gyro Micro-Aim when live Gyro sensor data is unavailable (e.g. iOS permission not granted)
        if (!(lastSensorAt > 0 && (performance.now() - lastSensorAt) < 1500)) return;
        const maxPx = Math.max(10, Math.min(120, Number(tu.tpGyroAimRange ?? 40)));
        tpGyroAim.active = true;
        tpGyroAim.lastAt = performance.now();
        tpGyroAim.angX = 0;
        tpGyroAim.angY = 0;
        tpGyroAim.smoothX = 0;
        tpGyroAim.smoothY = 0;
        tpGyroAim.sentX = 0;
        tpGyroAim.sentY = 0;
        tpGyroAim.baseOrient = null;
        tpGyroAim.movedWithGyro = false;
        if (tpSurface) tpSurface.classList.add('gyro-aim-active');
        haptic([10, 22]);
        showTpHud(`🎯 Tinh chỉnh (±${maxPx}px) · Nghiêng nhẹ máy`);
        tpGyroAim.rafId = requestAnimationFrame(pumpTpGyroAim);
    }

    function armTpGyroAim(x, y) {
        clearTpGyroAimTimer();
        const tu = getTpUiCfg();
        if (tu.tpGyroFineAim === false || isTapDragging || tpSession.lockedMulti) return;
        const holdMs = Math.max(250, Math.min(1200, Number(tu.tpGyroAimHoldMs ?? 500)));
        tpGyroAim.stillX = x;
        tpGyroAim.stillY = y;
        tpGyroAim.timer = setTimeout(startTpGyroAim, holdMs);
    }

    // Bind Phone Settings Modal controls for Gyro Micro-Aim
    (function wirePhoneGyroAimSettings() {
        const elEn = document.getElementById('cfg-gyro-aim-en');
        const elRange = document.getElementById('cfg-gyro-aim-range');
        const elHold = document.getElementById('cfg-gyro-aim-hold');
        const elGain = document.getElementById('cfg-gyro-aim-gain');
        const vRange = document.getElementById('val-gyro-aim-range');
        const vHold = document.getElementById('val-gyro-aim-hold');
        const vGain = document.getElementById('val-gyro-aim-gain');
        function syncFromCfg() {
            const tu = getTpUiCfg();
            const r = Math.max(10, Math.min(120, Number(tu.tpGyroAimRange ?? 40)));
            const h = Math.max(250, Math.min(1200, Number(tu.tpGyroAimHoldMs ?? 500)));
            const g = Math.max(0.5, Math.min(2.5, Number(tu.tpGyroAimGain ?? 1.1)));
            if (elEn) elEn.checked = tu.tpGyroFineAim !== false;
            if (elRange) elRange.value = String(r);
            if (vRange) vRange.textContent = `±${r} px`;
            if (elHold) elHold.value = String(h);
            if (vHold) vHold.textContent = `${(h / 1000).toFixed(2)}s`;
            if (elGain) elGain.value = String(g);
            if (vGain) vGain.textContent = `${g.toFixed(1)}×`;
        }
        function saveBack() {
            config.tabUiConfig = Object.assign({}, config.tabUiConfig || {}, {
                tpGyroFineAim: elEn ? elEn.checked : true,
                tpGyroAimRange: elRange ? Number(elRange.value) : 40,
                tpGyroAimHoldMs: elHold ? Number(elHold.value) : 500,
                tpGyroAimGain: elGain ? Number(elGain.value) : 1.1,
            });
            syncFromCfg();
            try { localStorage.setItem('minhthu_3dmouse_cfg', JSON.stringify(config)); } catch (_) {}
            if (typeof queueRemoteSettingsSave === 'function') queueRemoteSettingsSave();
        }
        if (elEn) elEn.addEventListener('change', saveBack);
        if (elRange) elRange.addEventListener('input', saveBack);
        if (elHold) elHold.addEventListener('input', saveBack);
        if (elGain) elGain.addEventListener('input', saveBack);
        syncTpGyroSettingsUi = syncFromCfg;
        const btnOpenCfg = document.getElementById('btn-open-settings');
        if (btnOpenCfg) btnOpenCfg.addEventListener('click', syncFromCfg);
        syncFromCfg();
    })();

    tpSurface.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.tp-cad-drawer-right, .tp-cad-drawer-down, .tp-loupe-wrap, .tp-loupe-pop, .tp-cad-toggle-wrap, .hw-kb-hud-pill, .tp-mic-fab')) return;
        stopTpScrollInertia();

        tpSurface.setPointerCapture(e.pointerId);
        const tpRect = tpSurface.getBoundingClientRect();

        const tpPt = mapClientPoint(e.clientX, e.clientY);
        if (isFabHit(e, tpRect)) {
            const pillEl = document.getElementById('tp-corner-cad-pill');
            if (pillEl) pillEl.classList.add('dragging');
            cornerGesture = { id: e.pointerId, startX: tpPt.x, startY: tpPt.y, active: true, moved: false };
            return;
        }

        const nowPtrDown = performance.now();
        // iOS Safari PointerEvents safety: a new primary touch cannot coexist with leftover ghost pointers
        if (e.pointerType === 'touch' && e.isPrimary && activeTouches.size > 0) {
            activeTouches.clear();
            if (isTapDragging) {
                sendJson({ type: 'left_up' });
                isTapDragging = false;
                lastTapUpAt = 0;
            }
            stopThreeCadIfActive();
            resetTrackpadState();
            resetTpSession();
        } else if (activeTouches.size > 0) {
            for (const [pid, ptInfo] of activeTouches.entries()) {
                if (ptInfo && ptInfo.ts && (nowPtrDown - ptInfo.ts) > 2500) {
                    activeTouches.delete(pid);
                }
            }
        }

        activeTouches.set(e.pointerId, { x: tpPt.x, y: tpPt.y, ts: nowPtrDown });
        const st = getTouchStats();
        if (activeTouches.size === 1) {
            resetTpSession();
            resetTrackpadState();
            tpPump.dx = 0; tpPump.dy = 0; tpPump.dt = 0;
            const nowDown = nowPtrDown;
            tpPump.lastFlush = nowDown;
            tapStartTime = nowDown;
            tapStartPos = { x: tpPt.x, y: tpPt.y };
            tapMaxDist = 0;
            tpState.lastAt = tapStartTime;
            tpSession.peakFingers = 1;
            tpSession.multiJoinedAt = 0;
            // MacBook-style Tap-and-Drag: double-tap & hold 1 finger to drag/select
            if (!isLeftLocked && !tpCadHoldAction && lastTapUpAt && (nowDown - lastTapUpAt) < 280 &&
                Math.hypot(tpPt.x - lastTapUpPos.x, tpPt.y - lastTapUpPos.y) < 28) {
                isTapDragging = true;
                lastTapUpAt = 0;
                sendJson({ type: 'left_down' });
                haptic(12);
                showTpHud('✊ Chạm đúp giữ · Đang kéo chuột trái');
            } else {
                tpGyroAim.movedWithGyro = false;
                if (!tpCadHoldAction) armTpGyroAim(tpPt.x, tpPt.y);
            }
        } else if (st) {
            stopTpGyroAim();
            if (isTapDragging) {
                sendJson({ type: 'left_up' });
                isTapDragging = false;
                lastTapUpAt = 0;
            }
            if (!tpSession.multiJoinedAt) tpSession.multiJoinedAt = nowPtrDown;
            if (st.count > tpSession.peakFingers) tpSession.peakFingers = st.count;
            if (st.count >= 2) tpSession.lockedMulti = true;
            tpSession.twoMode = 'undecided';
            tpSession.prevCentroid = { x: st.cx, y: st.cy };
            tpSession.prevSpan = st.span;
            tpSession.multiStartCentroid = { x: st.cx, y: st.cy };
            tpSession.multiMaxDist = 0;
            tpState.scrollRemX = 0;
            tpState.scrollRemY = 0;
            tpState.pinchAcc = 0;
            stopThreeCadIfActive();
        }
    });

    tpSurface.addEventListener('pointermove', (e) => {
        const tpPt = mapClientPoint(e.clientX, e.clientY);
        if (cornerGesture && cornerGesture.id === e.pointerId) {
            if (!cornerGesture.active) return;
            const gdx = tpPt.x - cornerGesture.startX;
            const gdy = tpPt.y - cornerGesture.startY;
            if (Math.hypot(gdx, gdy) > 10) cornerGesture.moved = true;
            const tu = getTpUiCfg();
            const corner = tu.tpFabCorner || 'top-right';
            const isBot = corner.startsWith('bottom');
            const pillEl = document.getElementById('tp-corner-cad-pill');
            const vBadge = document.getElementById('fab-dir-v');
            const hBadge = document.getElementById('fab-dir-h');
            if (pillEl) {
                const fx = Math.max(-14, Math.min(14, gdx * 0.42));
                const fy = Math.max(-14, Math.min(14, gdy * 0.42));
                pillEl.style.transform = `translate3d(${fx.toFixed(1)}px, ${fy.toFixed(1)}px, 0) scale(0.95)`;
            }
            const inwardY = isBot ? -gdy : gdy;
            if (vBadge) vBadge.classList.toggle('fab-dir-active', inwardY > 12 && Math.abs(gdy) >= Math.abs(gdx));
            if (hBadge) hBadge.classList.toggle('fab-dir-active', Math.abs(gdx) > 12 && Math.abs(gdx) > Math.abs(gdy));

            const swap = !!tu.tpFabSwapDirs;
            if (inwardY > 24 && Math.abs(gdy) > Math.abs(gdx) * 1.05) {
                if (pillEl) pillEl.style.transform = '';
                if (vBadge) vBadge.classList.remove('fab-dir-active');
                if (hBadge) hBadge.classList.remove('fab-dir-active');
                if (swap) openCadNumpadDrawer();
                else openCadInputDrawer();
                cornerGesture.active = false;
                haptic(24);
            } else if (Math.abs(gdx) > 24 && Math.abs(gdx) > Math.abs(gdy) * 1.05) {
                if (pillEl) pillEl.style.transform = '';
                if (vBadge) vBadge.classList.remove('fab-dir-active');
                if (hBadge) hBadge.classList.remove('fab-dir-active');
                if (swap) openCadInputDrawer();
                else openCadNumpadDrawer();
                cornerGesture.active = false;
                haptic(24);
            }
            return;
        }

        if (!activeTouches.has(e.pointerId)) return;
        const prevPt = activeTouches.get(e.pointerId);
        let rawDx = tpPt.x - prevPt.x;
        let rawDy = tpPt.y - prevPt.y;
        if (typeof e.getCoalescedEvents === 'function') {
            const cev = e.getCoalescedEvents();
            if (cev && cev.length > 1) {
                const lastCevPt = mapClientPoint(cev[cev.length - 1].clientX, cev[cev.length - 1].clientY);
                rawDx = lastCevPt.x - prevPt.x;
                rawDy = lastCevPt.y - prevPt.y;
            }
        }
        activeTouches.set(e.pointerId, { x: tpPt.x, y: tpPt.y, ts: performance.now() });

        const now = performance.now();
        const dtMs = tpState.lastAt ? (now - tpState.lastAt) : 16;
        tpState.lastAt = now;

        // Single-finger cursor move (coalesced rAF pump) + 0.5s Hold-Still Gyro Micro-Aim
        if (activeTouches.size === 1) {
            if (tpSession.lockedMulti) return;
            if (e.cancelable) e.preventDefault();
            const dist = Math.hypot(tpPt.x - tapStartPos.x, tpPt.y - tapStartPos.y);
            if (dist > tapMaxDist) tapMaxDist = dist;

            const stillDist = Math.hypot(tpPt.x - tpGyroAim.stillX, tpPt.y - tpGyroAim.stillY);
            if (tpGyroAim.active) {
                if (stillDist > 16) {
                    stopTpGyroAim();
                    armTpGyroAim(tpPt.x, tpPt.y);
                } else {
                    return;
                }
            } else if (stillDist > 6) {
                armTpGyroAim(tpPt.x, tpPt.y);
            }

            if (dtMs > 120 && tpState.vel != null) {
                tpState.vel = 0;
            }
            scheduleTpPump(rawDx, rawDy, dtMs);
            return;
        }

        const st = getTouchStats();
        if (!st || !tpSession.prevCentroid) return;
        const dcx = st.cx - tpSession.prevCentroid.x;
        const dcy = st.cy - tpSession.prevCentroid.y;
        const dSpan = st.span - tpSession.prevSpan;
        tpSession.prevCentroid = { x: st.cx, y: st.cy };
        tpSession.prevSpan = st.span;

        const totalFromStart = tpSession.multiStartCentroid
            ? Math.hypot(st.cx - tpSession.multiStartCentroid.x, st.cy - tpSession.multiStartCentroid.y)
            : 0;
        if (totalFromStart > tpSession.multiMaxDist) tpSession.multiMaxDist = totalFromStart;

        const g = getTpGestures();

        // Two fingers: smart Pinch-to-Zoom vs Centroid Scroll
        if (st.count === 2) {
            const absTotalSpanDelta = Math.abs(dSpan * 2);
            tpState.pinchAcc += dSpan * 2;
            if (tpSession.twoMode === 'undecided') {
                if (g.pinch2 !== 'none' && Math.abs(tpState.pinchAcc) >= 14 && Math.abs(tpState.pinchAcc) > totalFromStart * 0.85) {
                    tpSession.twoMode = 'pinch';
                    tpSession.gestureFired = true;
                    showTpHud('🤏 ' + (TP_ACTION_LABELS[g.pinch2] || 'Zoom'));
                } else if (totalFromStart >= 12) {
                    tpSession.twoMode = 'scroll';
                    tpSession.gestureFired = true;
                } else {
                    return;
                }
            }
            if (tpSession.twoMode === 'pinch') {
                const step = Math.trunc(tpState.pinchAcc * 5.2);
                if (Math.abs(step) >= 24) {
                    tpState.pinchAcc -= step / 5.2;
                    sendJson({ type: 'pinch_zoom', delta: step, mode: g.pinch2 });
                }
            } else if (tpSession.twoMode === 'scroll') {
                const { sx, sy } = processTrackpadScroll(dcx, dcy, config.scrollSens, tpState);
                const scGain = (Number(config.scrollSens) || 1.2) * 7.2;
                tpState.scVx = (tpState.scVx || 0) * 0.45 + (dcx * scGain) * 0.55;
                tpState.scVy = (tpState.scVy || 0) * 0.45 + (-dcy * scGain) * 0.55;
                tpState.scAt = now;
                if (Math.abs(sy) >= 8) sendBinary(2, 0, sy);
                if (Math.abs(sx) >= 8) sendBinary(3, sx, 0);
            }
            return;
        }

        // Three fingers: Windows Swipe Gestures OR Direct CAD Orbit/Pan
        if (st.count === 3 && tpSession.multiStartCentroid) {
            if (g.drag3Mode === 'cad_orbit' || g.drag3Mode === 'cad_pan') {
                const cadAct = g.drag3Mode === 'cad_pan' ? 'pan' : 'orbit';
                if (!tpSession.threeCadAction && totalFromStart >= 7) {
                    tpSession.threeCadAction = cadAct;
                    tpSession.gestureFired = true;
                    sendJson({ type: 'start_cad', action: cadAct, profile: activeProfile.id });
                    showTpHud(cadAct === 'pan' ? '✋ 3 ngón · Pan CAD' : '🌀 3 ngón · Orbit CAD');
                    haptic(14);
                }
                if (tpSession.threeCadAction) {
                    const { ix, iy } = processTrackpadMove(dcx, dcy, dtMs, config.tpSens, tpState);
                    if (ix !== 0 || iy !== 0) sendBinary(1, ix, iy);
                }
                return;
            }
            if (!tpSession.gestureFired && totalFromStart >= 48) {
                const tx = st.cx - tpSession.multiStartCentroid.x;
                const ty = st.cy - tpSession.multiStartCentroid.y;
                tpSession.gestureFired = true;
                haptic([14, 24]);
                if (Math.abs(ty) >= Math.abs(tx)) {
                    if (ty < 0) runTrackpadGestureAction(g.swipe3Up, '🖐️ 3 ngón ↑');
                    else runTrackpadGestureAction(g.swipe3Down, '🖐️ 3 ngón ↓');
                } else {
                    if (tx < 0) runTrackpadGestureAction(g.swipe3Left, '🖐️ 3 ngón ←');
                    else runTrackpadGestureAction(g.swipe3Right, '🖐️ 3 ngón →');
                }
            }
            return;
        }

        // Four fingers: Virtual Desktop / Window Snap swipe
        if (st.count >= 4 && tpSession.multiStartCentroid && !tpSession.gestureFired && totalFromStart >= 52) {
            const tx = st.cx - tpSession.multiStartCentroid.x;
            const ty = st.cy - tpSession.multiStartCentroid.y;
            if (Math.abs(tx) > Math.abs(ty)) {
                tpSession.gestureFired = true;
                haptic([16, 26]);
                if (g.swipe4H === 'virtual_desktop') {
                    const k = tx < 0 ? 'ctrl+win+left' : 'ctrl+win+right';
                    sendKey(k, { fromQuickpad: true, label: tx < 0 ? 'Desktop trước' : 'Desktop sau', source: 'phone_trackpad' });
                    showTpHud(tx < 0 ? '🖥️ 4 ngón ← Desktop trước' : '🖥️ 4 ngón → Desktop sau');
                } else if (g.swipe4H === 'snap_lr') {
                    sendKey(tx < 0 ? 'win+left' : 'win+right', { fromQuickpad: true, label: 'Gắn cửa sổ', source: 'phone_trackpad' });
                    showTpHud(tx < 0 ? '◧ 4 ngón ← Gắn cửa sổ Trái' : '◨ 4 ngón → Gắn cửa sổ Phải');
                } else if (g.swipe4H === 'alt_tab') {
                    sendKey(tx < 0 ? 'alt+shift+tab' : 'alt+tab', { fromQuickpad: true, label: 'Đổi ứng dụng', source: 'phone_trackpad' });
                    showTpHud('🔀 4 ngón · Đổi ứng dụng');
                }
            }
        }
    });

    const endTpTouch = (e) => {
        const isCancelled = !!(e && e.type === 'pointercancel');
        if (cornerGesture && cornerGesture.id === e.pointerId) {
            try { tpSurface.releasePointerCapture(e.pointerId); } catch (_) {}
            const pillEl = document.getElementById('tp-corner-cad-pill');
            const vBadge = document.getElementById('fab-dir-v');
            const hBadge = document.getElementById('fab-dir-h');
            if (pillEl) {
                pillEl.classList.remove('dragging');
                pillEl.style.transform = '';
            }
            if (vBadge) vBadge.classList.remove('fab-dir-active');
            if (hBadge) hBadge.classList.remove('fab-dir-active');
            if (!isCancelled && cornerGesture.active && !cornerGesture.moved) {
                const tapAct = (getTpUiCfg().tpFabTapAction) || 'input';
                if (tapAct === 'numpad') {
                    openCadNumpadDrawer();
                } else {
                    toggleCadInputDrawer();
                }
                haptic(15);
            }
            cornerGesture = null;
            return;
        }

        if (!activeTouches.has(e.pointerId)) return;
        activeTouches.delete(e.pointerId);
        try { tpSurface.releasePointerCapture(e.pointerId); } catch (_) {}

        if (activeTouches.size < 3) stopThreeCadIfActive();

        if (activeTouches.size > 0) {
            const st = getTouchStats();
            if (st) {
                tpSession.prevCentroid = { x: st.cx, y: st.cy };
                tpSession.prevSpan = st.span;
            }
            return;
        }

        // Final finger lifted: flush pending rAF pixels, launch inertia if 2F scroll, or calibrated tap
        if (tpPump.rafId) {
            cancelAnimationFrame(tpPump.rafId);
            tpPump.rafId = 0;
        }
        if (!isCancelled && tpSession.twoMode === 'scroll' && tpState.scAt && (performance.now() - tpState.scAt) < 95) {
            startTpScrollInertia(tpState.scVx || 0, tpState.scVy || 0);
        }
        tpState.scVx = 0; tpState.scVy = 0; tpState.scAt = 0;

        const wasGyroAim = tpGyroAim.active || tpGyroAim.movedWithGyro;
        stopTpGyroAim();
        const peak = tpSession.peakFingers;
        const duration = performance.now() - tapStartTime;
        const g = getTpGestures();
        const isTap = !isCancelled && !wasGyroAim && !isTapDragging && peak === 1 && !tpSession.lockedMulti && duration < 245 && tapMaxDist < 12 && !isLeftLocked;

        if (isTapDragging) {
            if (!isCancelled && (tpPump.dx !== 0 || tpPump.dy !== 0)) {
                const { ix, iy } = processTrackpadMove(tpPump.dx, tpPump.dy, tpPump.dt || 16, config.tpSens, tpState, getTpUiCfg());
                if (ix !== 0 || iy !== 0) sendBinary(1, ix, iy);
                tpPump.dx = 0; tpPump.dy = 0; tpPump.dt = 0;
            }
            sendJson({ type: 'left_up' });
            isTapDragging = false;
            lastTapUpAt = 0;
        } else if (isCancelled) {
            lastTapUpAt = 0;
        } else if (peak === 1 && !tpSession.lockedMulti && !isTap) {
            if (tpPump.dx !== 0 || tpPump.dy !== 0) {
                const { ix, iy } = processTrackpadMove(tpPump.dx, tpPump.dy, tpPump.dt || 16, config.tpSens, tpState, getTpUiCfg());
                if (ix !== 0 || iy !== 0) sendBinary(1, ix, iy);
                tpPump.dx = 0; tpPump.dy = 0; tpPump.dt = 0;
            }
            const fx = Math.trunc(tpState.bufX + tpState.remX);
            const fy = Math.trunc(tpState.bufY + tpState.remY);
            if (fx !== 0 || fy !== 0) sendBinary(1, fx, fy);
            lastTapUpAt = 0;
        } else if (!tpSession.gestureFired) {
            if (isTap && !tpCadHoldAction) {
                sendJson({ type: 'left_click' });
                haptic(15);
                lastTapUpAt = performance.now();
                lastTapUpPos = { x: tapStartPos.x, y: tapStartPos.y };
            } else if (peak === 2 && duration < 280 && tapMaxDist < 12 && tpSession.multiMaxDist < 14 && Math.abs(tpState.pinchAcc) < 10 && (!tpSession.multiJoinedAt || (tpSession.multiJoinedAt - tapStartTime) < 160)) {
                runTrackpadGestureAction(g.tap2, '✌️ Chạm 2 ngón');
                haptic(20);
            } else if (peak === 3 && duration < 330 && tpSession.multiMaxDist < 22) {
                runTrackpadGestureAction(g.tap3, '🤟 Chạm 3 ngón');
                haptic([14, 20]);
            } else if (peak >= 4 && duration < 360 && tpSession.multiMaxDist < 26) {
                runTrackpadGestureAction(g.tap4, '🖐️ Chạm 4 ngón');
                haptic([16, 26]);
            }
        }

        tpPump.dx = 0; tpPump.dy = 0; tpPump.dt = 0;
        resetTrackpadState();
        resetTpSession();
    };
    tpSurface.addEventListener('pointerup', endTpTouch);
    tpSurface.addEventListener('pointercancel', endTpTouch);
    tpSurface.addEventListener('touchmove', (e) => {
        if (e && e.cancelable) e.preventDefault();
    }, { passive: false });
    // Safety net: if iOS Safari drops a pointerup and leaves a ghost touch when 0 physical fingers remain, clear it
    let _ghostTouchPruneTimer = 0;
    const _onZeroHardwareTouches = (e) => {
        if (e && e.touches && e.touches.length === 0 && activeTouches.size > 0) {
            clearTimeout(_ghostTouchPruneTimer);
            _ghostTouchPruneTimer = setTimeout(() => {
                _ghostTouchPruneTimer = 0;
                if (activeTouches.size > 0) {
                    activeTouches.clear();
                    if (isTapDragging) {
                        sendJson({ type: 'left_up' });
                        isTapDragging = false;
                        lastTapUpAt = 0;
                    }
                    stopTpGyroAim();
                    stopThreeCadIfActive();
                    tpPump.dx = 0; tpPump.dy = 0; tpPump.dt = 0;
                    resetTrackpadState();
                    resetTpSession();
                }
            }, 35);
        }
    };
    window.addEventListener('touchend', _onZeroHardwareTouches, { passive: true });
    window.addEventListener('touchcancel', _onZeroHardwareTouches, { passive: true });

    // Right Wheel Strip (smooth proportional wheel + subtle tactile tick, locked against page scroll)
    const wheelStrip = document.getElementById('tp-wheel');
    const wheelState = { lastY: 0, remY: 0, hapticAcc: 0 };
    let isTouchingWheel = false;
    let activeWheelPtrId = null;

    wheelStrip.addEventListener('touchstart', (e) => {
        if (e && e.cancelable) e.preventDefault();
    }, { passive: false });
    wheelStrip.addEventListener('touchmove', (e) => {
        if (e && e.cancelable) e.preventDefault();
    }, { passive: false });

    wheelStrip.addEventListener('pointerdown', (e) => {
        if (e && e.cancelable) e.preventDefault();
        if (activeWheelPtrId !== null && activeWheelPtrId !== e.pointerId) return;
        stopTpScrollInertia();
        activeWheelPtrId = e.pointerId;
        try { wheelStrip.setPointerCapture(e.pointerId); } catch (_) {}
        isTouchingWheel = true;
        wheelState.lastY = mapClientPoint(e.clientX, e.clientY).y;
        wheelState.remY = 0;
        wheelState.hapticAcc = 0;
        wheelState.velY = 0;
        wheelState.velAt = 0;
        wheelStrip.classList.add('active');
        lockViewportScrollZero();
        haptic(10);
    });

    wheelStrip.addEventListener('pointermove', (e) => {
        if (!isTouchingWheel || (activeWheelPtrId !== null && e.pointerId !== activeWheelPtrId)) return;
        if (e && e.cancelable) e.preventDefault();
        const wy = mapClientPoint(e.clientX, e.clientY).y;
        const dy = wy - wheelState.lastY;
        wheelState.lastY = wy;
        const gain = (Number(config.scrollSens) || 1.2) * 6.0;
        wheelState.velY = (wheelState.velY || 0) * 0.45 + (-dy * gain) * 0.55;
        wheelState.velAt = performance.now();
        const step = processWheelMove(dy, config.scrollSens, wheelState);
        if (step !== 0) {
            sendBinary(2, 0, step);
            wheelState.hapticAcc += Math.abs(dy);
            if (wheelState.hapticAcc >= 24) {
                wheelState.hapticAcc = 0;
                haptic(7);
            }
        }
    });

    const endWheelTouch = (e) => {
        if (activeWheelPtrId !== null && e && e.pointerId !== undefined && e.pointerId !== activeWheelPtrId) return;
        if (isTouchingWheel) {
            isTouchingWheel = false;
            if (wheelState.velAt && (performance.now() - wheelState.velAt) < 95) {
                startTpScrollInertia(0, wheelState.velY || 0);
            }
            wheelState.remY = 0;
            wheelState.velY = 0;
            wheelState.velAt = 0;
            wheelStrip.classList.remove('active');
            try { wheelStrip.releasePointerCapture(e.pointerId); } catch (_) {}
        }
        activeWheelPtrId = null;
    };
    wheelStrip.addEventListener('pointerup', endWheelTouch);
    wheelStrip.addEventListener('pointercancel', endWheelTouch);

    // Mouse Click Buttons with Swipe-Up Lock (Gạt từ dưới lên để Khóa Giữ)
    const btnLmb = document.getElementById('btn-mouse-left');
    const btnMmb = document.getElementById('btn-mouse-middle');
    const btnRmb = document.getElementById('btn-mouse-right');
    const lblLeftLock = document.getElementById('lbl-left-lock');
    const lblMidLock = document.getElementById('lbl-mid-lock');
    const lblRightLock = document.getElementById('lbl-right-lock');

    let isLeftLocked = false;
    let isMidLocked = false;
    let isRightLocked = false;
    let cornerGesture = null;
    let tpCadHoldAction = null; // 'orbit' | 'pan' | null
    let tpCadHoldLocked = false;
    let tpCadHoldPtrId = null;
    let tpShiftHeld = false;
    let tpShiftLocked = false;
    let tpShiftPtrId = null;
    let tpAdaptMode = 'env';
    let tpAdaptPendingCmd = null;
    let tpAdaptNumBuf = '';
    const tpAdaptHeldMods = new Set();

    const btnTpCadOrbit = document.getElementById('btn-tp-cad-orbit');
    const lblTpCadOrbit = document.getElementById('lbl-tp-cad-orbit');
    const btnTpCadPan = document.getElementById('btn-tp-cad-pan');
    const lblTpCadPan = document.getElementById('lbl-tp-cad-pan');
    const btnTpCadFit = document.getElementById('btn-tp-cad-fit');
    const btnTpCadUndo = document.getElementById('btn-tp-cad-undo');
    const btnTpCadEsc = document.getElementById('btn-tp-cad-esc');
    const btnTpCadEnter = document.getElementById('btn-tp-cad-enter');
    const btnTpCadShift = document.getElementById('btn-tp-cad-shift');

    function releaseTpCadHold(releaseShift = false) {
        if (tpCadHoldAction) {
            sendJson({
                type: 'stop_cad',
                action: tpCadHoldAction,
                profile: (activeProfile && activeProfile.id) || 'inventor',
            });
            tpCadHoldAction = null;
        }
        tpCadHoldLocked = false;
        tpCadHoldPtrId = null;
        if (btnTpCadOrbit) btnTpCadOrbit.classList.remove('active', 'locked');
        if (btnTpCadPan) btnTpCadPan.classList.remove('active', 'locked');
        if (lblTpCadOrbit) lblTpCadOrbit.textContent = 'Giữ+Di';
        if (lblTpCadPan) lblTpCadPan.textContent = 'Giữ+Di';

        if (releaseShift && (tpShiftHeld || tpShiftLocked)) {
            sendJson({ type: 'key_up', value: 'lshift' });
            tpShiftHeld = false;
            tpShiftLocked = false;
            tpShiftPtrId = null;
            if (btnTpCadShift) {
                btnTpCadShift.classList.remove('active', 'locked');
                const mainSpan = typeof btnTpCadShift.querySelector === 'function' ? btnTpCadShift.querySelector('.cad-main') : null;
                if (mainSpan) mainSpan.textContent = '⇧ Shift';
            }
        }
        if (releaseShift && tpAdaptHeldMods.size > 0) {
            tpAdaptHeldMods.forEach((mk) => sendJson({ type: 'key_up', value: mk }));
            tpAdaptHeldMods.clear();
            const keysGridEl = document.getElementById('tp-adapt-keys-grid');
            if (keysGridEl && typeof keysGridEl.querySelectorAll === 'function') {
                keysGridEl.querySelectorAll('[data-amod].active').forEach((el) => el.classList.remove('active'));
            }
        }
        if (releaseShift && tpCustomHeldKeys.size > 0) {
            tpCustomHeldKeys.forEach((vk) => sendJson({ type: 'key_up', value: vk }));
            tpCustomHeldKeys.clear();
            const cadBarEl = document.getElementById('tp-cad-bar');
            if (cadBarEl && typeof cadBarEl.querySelectorAll === 'function') {
                cadBarEl.querySelectorAll('.tp-cad-btn.cad-custom-hold').forEach((el) => el.classList.remove('active', 'locked'));
            }
        }
    }

    function setupSwipeUpButton(btn, lbl, defaultText, lockText, downAction, upAction, clickAction, getLocked, setLocked) {
        let startY = 0;
        let swipedUp = false;
        let pointerDown = false;
        let activePtrId = null;

        btn.addEventListener('pointerdown', (e) => {
            if (pointerDown) return;
            try { btn.setPointerCapture(e.pointerId); } catch (_) {}
            startY = e.clientY;
            swipedUp = false;
            pointerDown = true;
            activePtrId = e.pointerId;
        });

        btn.addEventListener('pointermove', (e) => {
            if (!pointerDown || e.pointerId !== activePtrId) return;
            if (startY - e.clientY > 22) {
                swipedUp = true;
            }
        });

        const onRelease = (e) => {
            if (!pointerDown || (activePtrId !== null && e && e.pointerId !== activePtrId)) return;
            pointerDown = false;
            activePtrId = null;
            try { btn.releasePointerCapture(e.pointerId); } catch (_) {}

            if (e && e.type === 'pointercancel') {
                swipedUp = false;
                return;
            }

            if (swipedUp) {
                // Swiped up -> Toggle lock state
                const next = !getLocked();
                setLocked(next);
                sendJson({ type: next ? downAction : upAction });
                btn.classList.toggle('locked', next);
                btn.classList.toggle('active', next);
                lbl.textContent = next ? lockText : defaultText;
                haptic(next ? 40 : 20);
            } else {
                // Normal tap: If locked, unlock it; if unlocked, send standard click
                if (getLocked()) {
                    setLocked(false);
                    sendJson({ type: upAction });
                    btn.classList.remove('locked', 'active');
                    lbl.textContent = defaultText;
                    haptic(20);
                } else {
                    sendJson({ type: clickAction });
                    haptic(16);
                }
            }
            swipedUp = false;
        };

        btn.addEventListener('pointerup', onRelease);
        btn.addEventListener('pointercancel', onRelease);
    }

    setupSwipeUpButton(
        btnLmb, lblLeftLock, 'Gạt lên để Giữ', '🔒 ĐANG GIỮ (Chạm nhả)',
        'left_down', 'left_up', 'left_click',
        () => isLeftLocked, (v) => { isLeftLocked = v; }
    );

    setupSwipeUpButton(
        btnMmb, lblMidLock, 'MMB · Gạt lên', '🔒 GIỮ MMB (Chạm nhả)',
        'middle_down', 'middle_up', 'middle_click',
        () => isMidLocked, (v) => { isMidLocked = v; }
    );

    setupSwipeUpButton(
        btnRmb, lblRightLock, 'RMB · Gạt lên', '🔒 GIỮ RMB (Chạm nhả)',
        'right_down', 'right_up', 'right_click',
        () => isRightLocked, (v) => { isRightLocked = v; }
    );

    function wireReboundBuiltinClick(btn, itemId) {
        if (!btn) return;
        btn.addEventListener('click', () => {
            if (tpLayoutEditMode) return;
            if (btn.dataset && btn.dataset.suppressQuickClick === '1') {
                delete btn.dataset.suppressQuickClick;
                return;
            }
            const cur = getTpCadBarItems().find((x) => x.id === itemId);
            if (!cur || cur.kind === 'hold' || cur.kind === 'hold_shift' || cur.kind === 'hold_key') return;
            if (cur.kind === 'mouse') {
                sendJson({ type: cur.action || 'left_click' });
                showTpHud(`🖱 ${cur.label || 'Chuột'}`);
                haptic(14);
                return;
            }
            if (cur.kind === 'builtin_fit') {
                if (activeProfile && activeProfile.id === 'autocad') sendJson({ type: 'cad_cli', value: 'z;e', submit: 'space' });
                else sendKey((activeProfile && activeProfile.fitKey) || 'f6');
                showTpHud(`🎯 ${cur.label || 'Fit'}`);
                haptic(16);
                return;
            }
            triggerCadMacro({ label: cur.label, command: cur.command || '', key: cur.key || '' });
            showTpHud(`⚡ ${cur.label || 'Lệnh'}`);
        });
    }

    function setupTpCadHoldButton(btn, lblEl, action, labelName) {
        if (!btn) return;
        let startY = 0;
        let swipedUp = false;
        let wasLocked = false;

        btn.addEventListener('pointerdown', (e) => {
            if (tpLayoutEditMode) return;
            const cur = getTpCadBarItems().find((x) => x.builtinId === btn.id);
            if (cur && (cur.kind !== 'hold' || cur.action !== action)) return;
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            if (tpCadHoldPtrId !== null && tpCadHoldPtrId !== e.pointerId) return;
            try { btn.setPointerCapture(e.pointerId); } catch (_) {}
            wasLocked = (tpCadHoldAction === action && tpCadHoldLocked);
            if (tpCadHoldAction && tpCadHoldAction !== action) {
                releaseTpCadHold(false);
            }
            if (!wasLocked) {
                tpCadHoldAction = action;
                tpCadHoldLocked = false;
                sendJson({
                    type: 'start_cad',
                    action,
                    profile: (activeProfile && activeProfile.id) || 'inventor',
                });
            }
            tpCadHoldPtrId = e.pointerId;
            startY = e.clientY;
            swipedUp = false;
            btn.classList.add('active');
            if (lblEl) lblEl.textContent = wasLocked ? 'Chạm nhả' : 'Đang giữ';
            showTpHud(action === 'orbit' ? '🌀 Giữ Orbit · Di Trackpad để xoay' : '✋ Giữ Pan · Di Trackpad để kéo');
            haptic(18);
        });

        btn.addEventListener('pointermove', (e) => {
            if (tpCadHoldPtrId !== e.pointerId) return;
            if (startY - e.clientY > 22) {
                swipedUp = true;
                if (lblEl) lblEl.textContent = '🔒 Thả để khóa';
            }
        });

        const onRelease = (e) => {
            if (!e || tpCadHoldPtrId !== e.pointerId) return;
            try { btn.releasePointerCapture(e.pointerId); } catch (_) {}
            tpCadHoldPtrId = null;
            if (e.type === 'pointercancel') {
                releaseTpCadHold(false);
                swipedUp = false;
                return;
            }
            if (swipedUp) {
                tpCadHoldLocked = true;
                btn.classList.add('active', 'locked');
                if (lblEl) lblEl.textContent = '🔒 Khóa';
                showTpHud(action === 'orbit' ? '🔒 Đã khóa Orbit 1 tay (chạm lại để nhả)' : '🔒 Đã khóa Pan 1 tay (chạm lại để nhả)');
                haptic(30);
            } else if (wasLocked) {
                releaseTpCadHold(false);
                showTpHud('Đã nhả ' + labelName);
                haptic(16);
            } else {
                releaseTpCadHold(false);
                haptic(10);
            }
            swipedUp = false;
        };

        btn.addEventListener('pointerup', onRelease);
        btn.addEventListener('pointercancel', onRelease);
    }

    setupTpCadHoldButton(btnTpCadOrbit, lblTpCadOrbit, 'orbit', 'Orbit');
    setupTpCadHoldButton(btnTpCadPan, lblTpCadPan, 'pan', 'Pan');
    bindTpCadHoldAndQuickEdit(btnTpCadOrbit, 'orbit');
    bindTpCadHoldAndQuickEdit(btnTpCadPan, 'pan');
    wireReboundBuiltinClick(btnTpCadOrbit, 'orbit');
    wireReboundBuiltinClick(btnTpCadPan, 'pan');

    if (btnTpCadShift) {
        let shStartY = 0;
        let shSwipedUp = false;
        let shWasLocked = false;
        let shDownAt = 0;
        let shDownSeq = 0;
        const setShiftLbl = (txt) => {
            const sp = typeof btnTpCadShift.querySelector === 'function' ? btnTpCadShift.querySelector('.cad-main') : null;
            if (sp) sp.textContent = txt;
        };
        btnTpCadShift.addEventListener('pointerdown', (e) => {
            if (tpLayoutEditMode) return;
            const cur = getTpCadBarItems().find((x) => x.id === 'shift');
            if (cur && cur.kind !== 'hold_shift') return;
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            if (tpShiftPtrId !== null && tpShiftPtrId !== e.pointerId) return;
            try { btnTpCadShift.setPointerCapture(e.pointerId); } catch (_) {}
            shWasLocked = tpShiftLocked;
            shDownAt = performance.now();
            shDownSeq = tpHoldActivitySeq;
            if (!tpShiftHeld) {
                tpShiftHeld = true;
                sendJson({ type: 'key_down', value: 'lshift' });
            }
            tpShiftPtrId = e.pointerId;
            shStartY = e.clientY || 0;
            shSwipedUp = false;
            btnTpCadShift.classList.add('active');
            showTpHud(shWasLocked ? '⇧ Chạm nhả Shift' : '⇧ Đang giữ Shift');
            haptic(14);
        });
        btnTpCadShift.addEventListener('pointermove', (e) => {
            if (tpShiftPtrId !== e.pointerId) return;
            if (shStartY - (e.clientY || 0) > 22) {
                shSwipedUp = true;
                setShiftLbl('🔒 Shift');
            }
        });
        const onShiftEnd = (e) => {
            if (!e || tpShiftPtrId !== e.pointerId) return;
            try { btnTpCadShift.releasePointerCapture(e.pointerId); } catch (_) {}
            tpShiftPtrId = null;
            const elapsed = performance.now() - shDownAt;
            const usedWhileHeld = tpHoldActivitySeq > shDownSeq;
            if (e.type === 'pointercancel') {
                if (!shWasLocked) releaseTpCadHold(true);
                shSwipedUp = false;
                return;
            }
            if (shWasLocked && !shSwipedUp) {
                if (tpShiftHeld || tpShiftLocked) {
                    sendJson({ type: 'key_up', value: 'lshift' });
                }
                tpShiftHeld = false;
                tpShiftLocked = false;
                btnTpCadShift.classList.remove('active', 'locked');
                setShiftLbl('⇧ Shift');
                showTpHud('Đã nhả Shift');
                haptic(12);
            } else if (shSwipedUp || (!usedWhileHeld && elapsed < 350)) {
                tpShiftLocked = true;
                tpShiftHeld = true;
                btnTpCadShift.classList.add('active', 'locked');
                setShiftLbl('🔒 Shift');
                showTpHud('🔒 Đang giữ Shift · Bấm chuột/phím rồi chạm lại để nhả');
                haptic(26);
            } else {
                if (tpShiftHeld || tpShiftLocked) {
                    sendJson({ type: 'key_up', value: 'lshift' });
                }
                tpShiftHeld = false;
                tpShiftLocked = false;
                btnTpCadShift.classList.remove('active', 'locked');
                setShiftLbl('⇧ Shift');
                haptic(12);
            }
            shSwipedUp = false;
        };
        btnTpCadShift.addEventListener('pointerup', onShiftEnd);
        btnTpCadShift.addEventListener('pointercancel', onShiftEnd);
        bindTpCadHoldAndQuickEdit(btnTpCadShift, 'shift');
        wireReboundBuiltinClick(btnTpCadShift, 'shift');
    }

    function bindTpCadHoldAndQuickEdit(btn, itemId) {
        if (!btn) return;
        if (!btn.dataset) btn.dataset = {};
        if (btn.dataset.cadHoldWired) return;
        btn.dataset.cadHoldWired = '1';

        let ptrId = null;
        let startY = 0;
        let downAt = 0;
        let downSeq = 0;
        let swipedUp = false;
        let wasLocked = false;
        let activeMode = null; // 'hold_key' | 'hold'
        let heldVk = '';
        let heldLabel = '';

        btn.addEventListener('pointerdown', (e) => {
            delete btn.dataset.suppressQuickClick;
            if (tpLayoutEditMode) return;
            const cur = getTpCadBarItems().find((x) => x.id === itemId);
            if (!cur) return;

            if (cur.kind === 'hold_key') {
                if (e && typeof e.preventDefault === 'function') e.preventDefault();
                if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                if (ptrId !== null && ptrId !== e.pointerId) return;
                try { btn.setPointerCapture(e.pointerId); } catch (_) {}
                const vk = String(cur.key || cur.action || 'lctrl').trim().toLowerCase();
                wasLocked = !!(btn.classList && btn.classList.contains('locked')) || tpCustomHeldKeys.has(vk);
                activeMode = 'hold_key';
                heldVk = vk;
                heldLabel = cur.label || vk.toUpperCase();
                ptrId = e.pointerId;
                startY = e ? (e.clientY || 0) : 0;
                downAt = performance.now();
                downSeq = tpHoldActivitySeq;
                swipedUp = false;
                if (!tpCustomHeldKeys.has(vk)) {
                    tpCustomHeldKeys.add(vk);
                    sendJson({ type: 'key_down', value: vk });
                }
                if (btn.classList) btn.classList.add('active', 'cad-custom-hold');
                showTpHud(wasLocked ? `🔓 Chạm để nhả ${heldLabel}` : `🔒 Đang giữ ${heldLabel}`);
                haptic(14);
                return;
            }
            if (cur.kind === 'hold' && !cur.builtinId) {
                if (e && typeof e.preventDefault === 'function') e.preventDefault();
                if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                if (ptrId !== null && ptrId !== e.pointerId) return;
                try { btn.setPointerCapture(e.pointerId); } catch (_) {}
                const act = cur.action || 'orbit';
                wasLocked = (tpCadHoldAction === act && tpCadHoldLocked);
                if (tpCadHoldAction && tpCadHoldAction !== act) releaseTpCadHold(false);
                if (!wasLocked) {
                    tpCadHoldAction = act;
                    tpCadHoldLocked = false;
                    sendJson({ type: 'start_cad', action: act, profile: (activeProfile && activeProfile.id) || 'inventor' });
                }
                activeMode = 'hold';
                ptrId = e.pointerId;
                startY = e ? (e.clientY || 0) : 0;
                downAt = performance.now();
                downSeq = tpHoldActivitySeq;
                swipedUp = false;
                if (btn.classList) btn.classList.add('active', 'cad-custom-hold');
                showTpHud(act === 'orbit' ? '🌀 Giữ Orbit · Di Trackpad để xoay' : '✋ Giữ Pan · Di Trackpad để kéo');
                haptic(18);
                return;
            }
        });

        btn.addEventListener('pointermove', (e) => {
            if (!activeMode || ptrId !== e.pointerId) return;
            if (startY - (e.clientY || 0) > 22) {
                swipedUp = true;
            }
        });

        const endCustomHold = (e) => {
            if (!activeMode || !e || ptrId !== e.pointerId) return;
            try { btn.releasePointerCapture(e.pointerId); } catch (_) {}
            ptrId = null;
            btn.dataset.suppressQuickClick = '1';
            const modeDone = activeMode;
            const vkDone = heldVk;
            const lblDone = heldLabel;
            const elapsed = performance.now() - downAt;
            const usedWhileHeld = tpHoldActivitySeq > downSeq;
            activeMode = null;
            heldVk = '';
            heldLabel = '';

            if (modeDone === 'hold_key') {
                if (e.type === 'pointercancel') {
                    if (!wasLocked) {
                        tpCustomHeldKeys.delete(vkDone);
                        sendJson({ type: 'key_up', value: vkDone });
                        if (btn.classList) btn.classList.remove('active', 'locked', 'cad-custom-hold');
                    }
                } else if (wasLocked && !swipedUp) {
                    tpCustomHeldKeys.delete(vkDone);
                    sendJson({ type: 'key_up', value: vkDone });
                    if (btn.classList) btn.classList.remove('active', 'locked');
                    showTpHud(`Đã nhả ${lblDone || vkDone.toUpperCase()}`);
                    haptic(12);
                } else if (swipedUp || (!usedWhileHeld && elapsed < 350)) {
                    if (btn.classList) btn.classList.add('active', 'locked', 'cad-custom-hold');
                    showTpHud(`🔒 Đang giữ ${lblDone || vkDone.toUpperCase()} · Bấm chuột/phím rồi chạm lại để nhả`);
                    haptic(26);
                } else {
                    tpCustomHeldKeys.delete(vkDone);
                    sendJson({ type: 'key_up', value: vkDone });
                    if (btn.classList) btn.classList.remove('active', 'locked');
                    haptic(12);
                }
            } else if (modeDone === 'hold') {
                if (e.type === 'pointercancel' || (wasLocked && !swipedUp) || (!swipedUp && !wasLocked)) {
                    releaseTpCadHold(false);
                    if (btn.classList) btn.classList.remove('active', 'locked', 'cad-custom-hold');
                } else {
                    tpCadHoldLocked = true;
                    if (btn.classList) btn.classList.add('active', 'locked', 'cad-custom-hold');
                    showTpHud('🔒 Đã khóa 3D (chạm lại để nhả)');
                    haptic(28);
                }
            }
            swipedUp = false;
        };

        btn.addEventListener('pointerup', endCustomHold);
        btn.addEventListener('pointercancel', endCustomHold);
    }

    if (btnTpCadFit) {
        bindTpCadHoldAndQuickEdit(btnTpCadFit, 'fit');
        btnTpCadFit.addEventListener('click', () => {
            if (tpLayoutEditMode) return;
            if (btnTpCadFit.dataset && btnTpCadFit.dataset.suppressQuickClick === '1') {
                delete btnTpCadFit.dataset.suppressQuickClick;
                return;
            }
            const cur = getTpCadBarItems().find((x) => x.id === 'fit');
            if (cur && (cur.kind === 'hold_key' || cur.kind === 'hold')) return;
            if (cur && cur.kind === 'mouse') {
                sendJson({ type: cur.action || 'left_click' });
                showTpHud(`🖱 ${cur.label || 'Chuột'}`);
                haptic(14);
                return;
            }
            if (btnTpCadFit.dataset && btnTpCadFit.dataset.cadCustomCmd) {
                triggerCadMacro({ label: btnTpCadFit.dataset.cadCustomLbl || 'Fit', command: btnTpCadFit.dataset.cadCustomCmd, key: btnTpCadFit.dataset.cadCustomKey || '' });
                showTpHud(`⚡ ${btnTpCadFit.dataset.cadCustomLbl || 'Fit'}`);
                return;
            }
            if (activeProfile && activeProfile.id === 'autocad') {
                sendJson({ type: 'cad_cli', value: 'z;e', submit: 'space' });
            } else {
                sendKey((activeProfile && activeProfile.fitKey) || 'f6');
            }
            showTpHud('🎯 Zoom Fit');
            haptic(16);
        });
    }
    if (btnTpCadUndo) {
        bindTpCadHoldAndQuickEdit(btnTpCadUndo, 'undo');
        btnTpCadUndo.addEventListener('click', () => {
            if (tpLayoutEditMode) return;
            if (btnTpCadUndo.dataset && btnTpCadUndo.dataset.suppressQuickClick === '1') {
                delete btnTpCadUndo.dataset.suppressQuickClick;
                return;
            }
            const cur = getTpCadBarItems().find((x) => x.id === 'undo');
            if (cur && (cur.kind === 'hold_key' || cur.kind === 'hold')) return;
            if (cur && cur.kind === 'mouse') {
                sendJson({ type: cur.action || 'left_click' });
                showTpHud(`🖱 ${cur.label || 'Chuột'}`);
                haptic(14);
                return;
            }
            if (btnTpCadUndo.dataset && btnTpCadUndo.dataset.cadCustomCmd) {
                triggerCadMacro({ label: btnTpCadUndo.dataset.cadCustomLbl || 'Undo', command: btnTpCadUndo.dataset.cadCustomCmd, key: btnTpCadUndo.dataset.cadCustomKey || '' });
                showTpHud(`⚡ ${btnTpCadUndo.dataset.cadCustomLbl || 'Undo'}`);
                return;
            }
            sendKey('ctrl+z');
            showTpHud('↩ Hoàn tác (Ctrl+Z)');
            haptic(14);
        });
    }
    if (btnTpCadEsc) {
        bindTpCadHoldAndQuickEdit(btnTpCadEsc, 'esc');
        btnTpCadEsc.addEventListener('click', () => {
            if (tpLayoutEditMode) return;
            if (btnTpCadEsc.dataset && btnTpCadEsc.dataset.suppressQuickClick === '1') {
                delete btnTpCadEsc.dataset.suppressQuickClick;
                return;
            }
            const cur = getTpCadBarItems().find((x) => x.id === 'esc');
            if (cur && (cur.kind === 'hold_key' || cur.kind === 'hold')) return;
            if (cur && cur.kind === 'mouse') {
                sendJson({ type: cur.action || 'left_click' });
                showTpHud(`🖱 ${cur.label || 'Chuột'}`);
                haptic(14);
                return;
            }
            if (btnTpCadEsc.dataset && btnTpCadEsc.dataset.cadCustomCmd && btnTpCadEsc.dataset.cadCustomCmd !== 'key:esc') {
                triggerCadMacro({ label: btnTpCadEsc.dataset.cadCustomLbl || 'ESC', command: btnTpCadEsc.dataset.cadCustomCmd, key: btnTpCadEsc.dataset.cadCustomKey || '' });
                showTpHud(`⚡ ${btnTpCadEsc.dataset.cadCustomLbl || 'ESC'}`);
                return;
            }
            if (tpCadHoldAction || tpShiftHeld || tpShiftLocked || tpAdaptHeldMods.size > 0 || tpCustomHeldKeys.size > 0) {
                releaseTpCadHold(true);
            }
            if (tpAdaptPendingCmd && typeof setTpAdaptMode === 'function') {
                tpAdaptNumBuf = '';
                const nv = document.getElementById('tp-adapt-num-val');
                if (nv) nv.textContent = '0';
                setTpAdaptMode('env', null);
            }
            sendKey('esc');
            showTpHud('⎋ ESC');
            haptic(14);
        });
    }
    if (btnTpCadEnter) {
        bindTpCadHoldAndQuickEdit(btnTpCadEnter, 'enter');
        btnTpCadEnter.addEventListener('click', () => {
            if (tpLayoutEditMode) return;
            if (btnTpCadEnter.dataset && btnTpCadEnter.dataset.suppressQuickClick === '1') {
                delete btnTpCadEnter.dataset.suppressQuickClick;
                return;
            }
            const cur = getTpCadBarItems().find((x) => x.id === 'enter');
            if (cur && (cur.kind === 'hold_key' || cur.kind === 'hold')) return;
            if (cur && cur.kind === 'mouse') {
                sendJson({ type: cur.action || 'left_click' });
                showTpHud(`🖱 ${cur.label || 'Chuột'}`);
                haptic(14);
                return;
            }
            if (btnTpCadEnter.dataset && btnTpCadEnter.dataset.cadCustomCmd) {
                triggerCadMacro({ label: btnTpCadEnter.dataset.cadCustomLbl || 'Enter', command: btnTpCadEnter.dataset.cadCustomCmd, key: btnTpCadEnter.dataset.cadCustomKey || '' });
                showTpHud(`⚡ ${btnTpCadEnter.dataset.cadCustomLbl || 'Enter'}`);
                return;
            }
            sendKey('enter');
            showTpHud('↵ Enter');
            haptic(14);
        });
    }

    // Context-Adaptive Keyboard Replacement Deck (#tp-adapt-deck)
    const NUMERIC_CAD_CMD_RE = /\b(extrude|fillet|chamfer|hole|shell|offset|line|rect|rectangle|circle|dim|dimension|constraint|revolve|sweep|loft|coil|scale|array|move|copy|rotate)\b/i;
    const CAD_NUMERIC_ENV_RE = /^(inventor:|cad:(inventor|autocad|solidworks|fusion360|blender|revit|sketchup|rhino)$)/i;
    const OS_MOD_COMBO_RE = /(^|[:+])(ctrl|alt|win|cmd|meta)\+/i;
    function isNumericCadCommand(item, envKey) {
        if (!item) return false;
        const cmd = String(item.command || '').trim().toLowerCase();
        const keyStr = String(item.key || '').trim().toLowerCase();
        const isKeyOnly = !cmd || cmd.startsWith('key:');
        if (isKeyOnly && (OS_MOD_COMBO_RE.test(cmd) || OS_MOD_COMBO_RE.test(keyStr))) return false;
        if (cmd.startsWith('cad:')) {
            const alias = cmd.slice(4);
            return /^(l|pl|c|rec|o|f|cha|dli|dal|dra|co|m|ro|sc)$/.test(alias);
        }
        if (envKey && !CAD_NUMERIC_ENV_RE.test(String(envKey))) return false;
        return NUMERIC_CAD_CMD_RE.test(`${item.command || ''} ${item.label || ''}`);
    }

    function setTpAdaptMode(mode, pendingLabel = null) {
        const nextMode = ['env', 'numpad', 'keys'].includes(mode) ? mode : 'env';
        tpAdaptMode = nextMode;
        tpAdaptPendingCmd = (nextMode === 'numpad' && pendingLabel) ? String(pendingLabel) : null;

        const tabsHost = document.getElementById('tp-adapt-tabs');
        if (tabsHost && typeof tabsHost.querySelectorAll === 'function') {
            tabsHost.querySelectorAll('.tp-adapt-tab').forEach((btn) => {
                btn.classList.toggle('active', btn.dataset.adaptMode === nextMode);
            });
        }
        const deckHost = document.getElementById('tp-adapt-deck');
        if (deckHost && typeof deckHost.querySelectorAll === 'function') {
            deckHost.querySelectorAll('.tp-adapt-pane').forEach((pane) => {
                pane.classList.toggle('active', pane.dataset.adaptPane === nextMode);
            });
        }
        const bannerEl = document.getElementById('tp-adapt-num-banner');
        const bannerTxt = document.getElementById('tp-adapt-num-banner-txt');
        if (bannerEl) {
            bannerEl.hidden = !tpAdaptPendingCmd;
            if (tpAdaptPendingCmd && bannerTxt) {
                bannerTxt.textContent = tpAdaptPendingCmd.startsWith('__pc__:')
                    ? `📏 Lệnh PC: ${tpAdaptPendingCmd.slice(7)}`
                    : `📏 Số đo cho: ${tpAdaptPendingCmd}`;
            }
        }
    }

    function renderTpAdaptiveDeck(primaryList, profOverride, envOverride) {
        const gridEl = document.getElementById('tp-adapt-cmd-grid');
        const badgeEl = document.getElementById('tp-adapt-env-badge');
        if (!gridEl) return;

        const prof = profOverride || activeProfile || PROFILES.general;
        const envKey = envOverride || resolveQuickpadEnv(prof, selectionContext, commandContext, lastDetectedTitle);
        const envDef = (typeof QUICKPAD_ENV_DEFS !== 'undefined' && QUICKPAD_ENV_DEFS[envKey]) ? QUICKPAD_ENV_DEFS[envKey] : null;
        if (badgeEl) {
            badgeEl.textContent = `⚡ ${(envDef && envDef.name) ? envDef.name : (prof.name || envKey)}`;
        }

        const baseButtons = typeof buildQuickpadButtons === 'function'
            ? buildQuickpadButtons(primaryList || [], prof, envKey)
            : [];
        const aiData = (typeof aiSuggestionsCache !== 'undefined' && aiSuggestionsCache[envKey]) ? aiSuggestionsCache[envKey] : null;
        const aiSugs = (aiData && Array.isArray(aiData.suggestions)) ? aiData.suggestions : [];

        const merged = [];
        const seen = new Set();
        const MAX_ADAPT_BTNS = 12;
        const pushUnique = (item, flags = {}) => {
            if (!item || !item.label || merged.length >= MAX_ADAPT_BTNS) return;
            const sig = String(item.command || item.key || item.label).trim().toLowerCase().replace(/^key:/, '');
            if (seen.has(sig)) return;
            seen.add(sig);
            merged.push({ ...item, ...flags });
        };

        // 1) User-pinned / customized buttons first
        baseButtons.filter((b) => b && b.custom).forEach((b) => pushUnique(b, { _pinned: true }));
        // 2) AI-learned frequent commands for this environment
        aiSugs.filter((s) => (s.count || 0) > 0).forEach((s) => pushUnique({
            label: s.label,
            command: s.command,
            kind: s.kind || 'func',
            steps: s.steps || null,
        }, { _ai: true }));
        // 3) Environment defaults to fill remaining slots cleanly
        baseButtons.forEach((b) => pushUnique(b));

        if (typeof gridEl.replaceChildren === 'function') gridEl.replaceChildren();
        else if (Array.isArray(gridEl.children)) gridEl.children = [];

        merged.forEach((item) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tp-adapt-cmd-btn' + (item._pinned ? ' is-pinned' : (item._ai ? ' is-ai' : ''));
            const needsNum = isNumericCadCommand(item, envKey);

            const lblSpan = document.createElement('span');
            lblSpan.className = 'adapt-lbl';
            lblSpan.textContent = item.label;
            btn.appendChild(lblSpan);

            if (needsNum || item._ai || item._pinned) {
                const tagSpan = document.createElement('span');
                tagSpan.className = 'adapt-tag';
                tagSpan.textContent = needsNum ? '123' : (item._pinned ? '★' : 'AI');
                btn.appendChild(tagSpan);
            }

            btn.addEventListener('click', () => {
                triggerCadMacro(item, envKey);
                if (getTpUiCfg().tpAdaptAutoNum !== false && needsNum) {
                    tpAdaptNumBuf = '';
                    const numValEl = document.getElementById('tp-adapt-num-val');
                    if (numValEl) numValEl.textContent = '0';
                    setTpAdaptMode('numpad', item.label);
                } else {
                    showTpHud(`⚡ ${item.label}`);
                }
            });
            gridEl.appendChild(btn);
        });

        // Auto-follow live Inventor command dialog state if Adaptive Deck is active
        const tu = getTpUiCfg();
        if (tu.tpShowAdaptDeck && tu.tpAdaptAutoNum !== false) {
            if (envKey === 'inventor:cmd') {
                setTpAdaptMode('numpad', `__pc__:${commandContext || 'Nhập số'}`);
            } else if (tpAdaptPendingCmd && tpAdaptPendingCmd.startsWith('__pc__:')) {
                setTpAdaptMode('env', null);
            }
        }
    }

    const adaptTabsHost = document.getElementById('tp-adapt-tabs');
    if (adaptTabsHost && typeof adaptTabsHost.querySelectorAll === 'function') {
        adaptTabsHost.querySelectorAll('.tp-adapt-tab').forEach((btn) => {
            btn.addEventListener('click', () => {
                setTpAdaptMode(btn.dataset.adaptMode || 'env', null);
                haptic(10);
            });
        });
    }

    const btnAdaptNumCancel = document.getElementById('btn-tp-adapt-num-cancel');
    if (btnAdaptNumCancel) {
        btnAdaptNumCancel.addEventListener('click', () => {
            tpAdaptNumBuf = '';
            const numValEl = document.getElementById('tp-adapt-num-val');
            if (numValEl) numValEl.textContent = '0';
            setTpAdaptMode('env', null);
            sendKey('esc');
            haptic(12);
        });
    }

    const adaptNumValEl = document.getElementById('tp-adapt-num-val');
    const syncAdaptNumDisplay = () => {
        if (adaptNumValEl) adaptNumValEl.textContent = tpAdaptNumBuf || '0';
    };
    const handleAdaptNumPress = (tok) => {
        if (!tok) return;
        haptic(12);
        if (tok.startsWith('PRESET:')) {
            tpAdaptNumBuf = tok.slice(7);
            syncAdaptNumDisplay();
            return;
        }
        if (tok === 'CLR') {
            tpAdaptNumBuf = '';
            syncAdaptNumDisplay();
            return;
        }
        if (tok === 'BACK') {
            if (tpAdaptNumBuf.length > 0) {
                tpAdaptNumBuf = tpAdaptNumBuf.slice(0, -1);
                syncAdaptNumDisplay();
            } else {
                sendKey('backspace');
            }
            return;
        }
        if (tok === 'TAB') {
            if (tpAdaptNumBuf) {
                sendChunkedText(tpAdaptNumBuf);
                tpAdaptNumBuf = '';
                syncAdaptNumDisplay();
            }
            sendKey('tab');
            return;
        }
        if (tok === 'SEND') {
            const sentStr = tpAdaptNumBuf;
            if (sentStr) {
                sendChunkedText(sentStr);
                tpAdaptNumBuf = '';
                syncAdaptNumDisplay();
            }
            sendKey('enter');
            if (tpAdaptPendingCmd) {
                setTpAdaptMode('env', null);
                showTpHud(sentStr ? `✓ Gửi ${sentStr} → quay về ⚡ Lệnh` : '✓ Enter → quay về ⚡ Lệnh');
            } else if (sentStr) {
                showTpHud(`✓ Đã gửi số đo: ${sentStr}`);
            }
            return;
        }
        if (tpAdaptNumBuf.length < 14) {
            tpAdaptNumBuf += tok;
            syncAdaptNumDisplay();
        }
    };
    const adaptPaneNum = document.getElementById('tp-adapt-pane-numpad');
    if (adaptPaneNum && typeof adaptPaneNum.querySelectorAll === 'function') {
        adaptPaneNum.querySelectorAll('[data-anum]').forEach((btn) => {
            btn.addEventListener('click', () => handleAdaptNumPress(btn.dataset.anum));
        });
    }

    const adaptKeysGrid = document.getElementById('tp-adapt-keys-grid');
    if (adaptKeysGrid && typeof adaptKeysGrid.querySelectorAll === 'function') {
        adaptKeysGrid.querySelectorAll('[data-amod]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const mk = btn.dataset.amod;
                if (!mk) return;
                if (tpAdaptHeldMods.has(mk)) {
                    tpAdaptHeldMods.delete(mk);
                    btn.classList.remove('active');
                    sendJson({ type: 'key_up', value: mk });
                } else {
                    tpAdaptHeldMods.add(mk);
                    btn.classList.add('active');
                    sendJson({ type: 'key_down', value: mk });
                }
                haptic(14);
            });
        });
        adaptKeysGrid.querySelectorAll('[data-akey]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const k = btn.dataset.akey;
                if (!k) return;
                if (k === 'esc') {
                    releaseTpCadHold(true);
                    if (tpAdaptPendingCmd) setTpAdaptMode('env', null);
                    sendKey('esc');
                } else {
                    sendKey(k);
                    if (tpAdaptHeldMods.size > 0) {
                        tpAdaptHeldMods.forEach((mk) => sendJson({ type: 'key_up', value: mk }));
                        tpAdaptHeldMods.clear();
                        adaptKeysGrid.querySelectorAll('[data-amod].active').forEach((mEl) => mEl.classList.remove('active'));
                    }
                }
                haptic(12);
            });
        });
    }

    const adaptTextInp = document.getElementById('tp-adapt-text-inp');
    const btnAdaptTextSend = document.getElementById('btn-tp-adapt-text-send');
    const sendAdaptText = () => {
        if (!adaptTextInp) return;
        const val = String(adaptTextInp.value || '').trim();
        if (!val) return;
        sendChunkedText(val);
        sendKey('enter');
        adaptTextInp.value = '';
        showTpHud(`📤 Đã gửi: "${val}"`);
        haptic(16);
    };
    if (btnAdaptTextSend) btnAdaptTextSend.addEventListener('click', sendAdaptText);
    if (adaptTextInp) {
        adaptTextInp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.isComposing) {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                sendAdaptText();
            }
        });
    }
    const btnAdaptVoice = document.getElementById('btn-tp-adapt-voice');
    if (btnAdaptVoice) {
        btnAdaptVoice.addEventListener('click', () => {
            if (activeVoiceRec && activeVoiceBtn === btnAdaptVoice) {
                try { activeVoiceRec.stop(); } catch (_) {}
                return;
            }
            btnAdaptVoice.textContent = '⏹';
            startWebVoiceRecognition({
                buttonEl: btnAdaptVoice,
                fallbackInputEl: adaptTextInp,
                scope: resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle),
                onEnd: () => { btnAdaptVoice.textContent = '🎙️'; },
                onResult: (spoken) => {
                    sendChunkedText(spoken + ' ');
                    showVoiceHud(`📤 Đã gửi PC: "${spoken}"`, { autoHideMs: 2500 });
                },
            });
        });
    }

    // ----------------------------------------------------
    // TRACKPAD CAD DRAWERS (Swipe Left = Input, Swipe Down = Numpad)
    // ----------------------------------------------------
    const cadInputDrawer = document.getElementById('tp-cad-input-drawer');
    const cadNumpadDrawer = document.getElementById('tp-cad-numpad-drawer');
    const drawerText = document.getElementById('drawer-remote-text');
    const drawerStatus = document.getElementById('drawer-text-status');
    let hwKbActive = false;

    function clearInputDrawerKeyboardDock() {
        if (!cadInputDrawer) return;
        if (cadInputDrawer.classList) cadInputDrawer.classList.remove('kb-docked');
        if (cadInputDrawer.style && typeof cadInputDrawer.style.removeProperty === 'function') {
            cadInputDrawer.style.removeProperty('--kb-inp-top');
            cadInputDrawer.style.removeProperty('--kb-inp-maxh');
        }
    }

    function syncInputDrawerKeyboardDock() {
        const vv = (typeof window !== 'undefined' && window.visualViewport) ? window.visualViewport : null;
        const vvTop = vv ? Math.max(0, Number(vv.offsetTop) || 0) : 0;
        const vvH = vv ? (Number(vv.height) || Number(window.innerHeight) || 0) : (Number(window.innerHeight) || 0);
        const winH = Number(window.innerHeight) || vvH;
        const ori = ((Number(window.innerWidth) || 0) > winH) ? 'landscape' : 'portrait';
        const ae = document.activeElement;
        const tag = (ae && ae.tagName ? ae.tagName : '').toLowerCase();
        if (!['input', 'textarea', 'select'].includes(tag) && !drawerKbSticky) {
            tpFullViewportH[ori] = Math.max(tpFullViewportH[ori] || 0, winH, vvH);
        } else if (!tpFullViewportH[ori]) {
            tpFullViewportH[ori] = Math.max(winH, vvH);
        }

        const isSoft = (typeof getSoftLandscapeMode === 'function') ? getSoftLandscapeMode() : 0;
        if (!cadInputDrawer || !cadInputDrawer.classList || !cadInputDrawer.classList.contains('open') || hwKbActive || tpInputEditMode || isSoft) {
            clearInputDrawerKeyboardDock();
            return;
        }

        const baseH = Math.max(winH, tpFullViewportH[ori] || winH);
        const kbInset = Math.max(0, baseH - (vvTop + vvH));
        const isTaActive = (ae === drawerText) || drawerKbSticky;
        const kbOpen = isTaActive && kbInset >= 80;
        if (!kbOpen) {
            clearInputDrawerKeyboardDock();
            return;
        }

        try {
            if (typeof window.scrollTo === 'function' && ((window.scrollX || 0) !== 0 || (window.scrollY || 0) !== 0)) {
                window.scrollTo(0, 0);
            }
        } catch (_) {}

        const tpTab = document.getElementById('tab-trackpad');
        if (tpTab && tpTab.classList) {
            tpTab.classList.remove('anim-next', 'anim-prev');
        }

        cadInputDrawer.classList.add('kb-docked');
        const drawerH = Math.max(Number(cadInputDrawer.offsetHeight) || 0, Number(cadInputDrawer.scrollHeight) || 0, 180);
        const safeTop = 6;
        const isIosBrowser = isIosDevice && !(typeof navigator !== 'undefined' && navigator && navigator.standalone);
        const bottomClearance = (isIosBrowser && ori === 'portrait' && vvH >= drawerH + 64) ? 50 : 8;
        const availH = Math.max(120, Math.floor(vvH - safeTop - bottomClearance));
        const effectiveH = Math.min(drawerH, availH);
        const targetTop = Math.max(Math.floor(vvTop + safeTop), Math.floor(vvTop + vvH - effectiveH - bottomClearance));

        if (cadInputDrawer.style && typeof cadInputDrawer.style.setProperty === 'function') {
            cadInputDrawer.style.setProperty('--kb-inp-top', targetTop + 'px');
            cadInputDrawer.style.setProperty('--kb-inp-maxh', availH + 'px');
        }
    }

    function scheduleInputDrawerKeyboardDock() {
        syncInputDrawerKeyboardDock();
        if (kbDockRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(kbDockRaf);
        if (typeof requestAnimationFrame === 'function') {
            kbDockRaf = requestAnimationFrame(() => {
                kbDockRaf = 0;
                syncInputDrawerKeyboardDock();
            });
        }
        kbDockTimers.forEach((id) => clearTimeout(id));
        kbDockTimers = [
            setTimeout(() => syncInputDrawerKeyboardDock(), 80),
            setTimeout(() => syncInputDrawerKeyboardDock(), 280),
        ];
    }

    function openCadInputDrawer() {
        if (cadNumpadDrawer) cadNumpadDrawer.classList.remove('open');
        if (cadInputDrawer) {
            cadInputDrawer.classList.add('open');
            setTimeout(() => {
                if (hwKbActive || tpInputEditMode) return;
                if (drawerTextCtrl) drawerTextCtrl.focusSentinel();
                else if (drawerText && typeof drawerText.focus === 'function') {
                    try { drawerText.focus({ preventScroll: true }); } catch (_) { drawerText.focus(); }
                }
                scheduleInputDrawerKeyboardDock();
            }, 120);
        }
        if (typeof syncLoupeAutoDodge === 'function') syncLoupeAutoDodge();
    }
    function closeCadInputDrawer() {
        if (tpInputEditMode && typeof exitTpInputEditMode === 'function') {
            exitTpInputEditMode(false);
        }
        if (kbBlurTimer) {
            clearTimeout(kbBlurTimer);
            kbBlurTimer = 0;
        }
        drawerKbSticky = false;
        drawerKeepFocusUntil = 0;
        clearInputDrawerKeyboardDock();
        if (drawerText && typeof drawerText.blur === 'function') {
            try { drawerText.blur(); } catch (_) {}
        }
        if (cadInputDrawer) cadInputDrawer.classList.remove('open');
        if (typeof syncLoupeAutoDodge === 'function') syncLoupeAutoDodge();
    }
    function toggleCadInputDrawer() {
        if (cadInputDrawer && cadInputDrawer.classList.contains('open')) closeCadInputDrawer();
        else openCadInputDrawer();
    }

    function refocusDrawerText() {
        if (hwKbActive || tpInputEditMode) return;
        if (!cadInputDrawer || !cadInputDrawer.classList || !cadInputDrawer.classList.contains('open')) return;
        if (drawerTextCtrl && typeof drawerTextCtrl.focusSentinel === 'function') {
            drawerTextCtrl.focusSentinel();
        } else if (drawerText && typeof drawerText.focus === 'function') {
            try { drawerText.focus({ preventScroll: true }); } catch (_) { drawerText.focus(); }
        }
    }

    function findDrawerKeepKbBtn(target) {
        if (!target || typeof target.closest !== 'function') return null;
        const tbBtn = target.closest('#drawer-inp-toolbar .drawer-fx-btn');
        if (tbBtn) {
            if (tbBtn.id === 'drawer-btn-voice' && autoSpacePushEnabled) {
                const vItem = typeof getTpInputBarItems === 'function' ? getTpInputBarItems().find((x) => x.id === 'inp_voice') : null;
                if (!vItem || vItem.kind === 'builtin_voice') return null;
            }
            return tbBtn;
        }
        return target.closest('#drawer-btn-auto-space, #drawer-voice-auto-cmd');
    }

    function isDrawerKeepKbTarget(target) {
        return !!findDrawerKeepKbBtn(target);
    }

    function openCadNumpadDrawer() {
        if (cadInputDrawer) cadInputDrawer.classList.remove('open');
        if (cadNumpadDrawer) {
            if (!cadNumpadDrawer.classList.contains('open')) {
                const defMode = (getTpUiCfg().tpNumpadDefaultMode || 'calc');
                isDirectNumpadMode = (defMode === 'direct');
                if (typeof syncNumpadModeUI === 'function') syncNumpadModeUI();
            }
            cadNumpadDrawer.classList.add('open');
        }
        if (typeof syncLoupeAutoDodge === 'function') syncLoupeAutoDodge();
    }
    function closeCadNumpadDrawer() {
        if (cadNumpadDrawer) cadNumpadDrawer.classList.remove('open');
        if (typeof syncLoupeAutoDodge === 'function') syncLoupeAutoDodge();
    }

    const btnCloseInput = document.getElementById('btn-close-cad-input');
    if (btnCloseInput) btnCloseInput.onclick = closeCadInputDrawer;

    const btnCloseNumpad = document.getElementById('btn-close-cad-numpad');
    if (btnCloseNumpad) btnCloseNumpad.onclick = closeCadNumpadDrawer;

    // Swipe inside CAD Input Drawer -> Close (outside the text input box, toolbar, header, and edit bar)
    if (cadInputDrawer) {
        let drStart = null;
        let kbTapTouch = null;
        if (drawerText) {
            drawerText.addEventListener('focus', () => {
                if (kbBlurTimer) {
                    clearTimeout(kbBlurTimer);
                    kbBlurTimer = 0;
                }
                if (!hwKbActive && !tpInputEditMode) {
                    drawerKbSticky = true;
                    scheduleInputDrawerKeyboardDock();
                }
            });
            drawerText.addEventListener('blur', () => {
                if (kbBlurTimer) clearTimeout(kbBlurTimer);
                kbBlurTimer = setTimeout(() => {
                    kbBlurTimer = 0;
                    if (document.activeElement !== drawerText) {
                        drawerKbSticky = false;
                        drawerKeepFocusUntil = 0;
                        syncInputDrawerKeyboardDock();
                    }
                }, 140);
            });
        }
        cadInputDrawer.addEventListener('touchstart', (e) => {
            if (tpInputEditMode || hwKbActive || !cadInputDrawer.classList.contains('open')) return;
            const btn = findDrawerKeepKbBtn(e.target);
            if (!btn) return;
            if (document.activeElement !== drawerText && !drawerKbSticky) return;
            if (typeof e.preventDefault === 'function') e.preventDefault();
            if (typeof e.stopPropagation === 'function') e.stopPropagation();
            const t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]) || null;
            if (t) {
                kbTapTouch = { id: t.identifier, btn, x: Number(t.clientX) || 0, y: Number(t.clientY) || 0, moved: false };
                if (btn.classList) btn.classList.add('kb-touch-pressed');
            }
        }, { passive: false });
        cadInputDrawer.addEventListener('touchmove', (e) => {
            if (!kbTapTouch) return;
            const touches = e.changedTouches || e.touches || [];
            for (let i = 0; i < touches.length; i++) {
                const t = touches[i];
                if (t.identifier === kbTapTouch.id) {
                    if (Math.hypot((Number(t.clientX) || 0) - kbTapTouch.x, (Number(t.clientY) || 0) - kbTapTouch.y) > 16) {
                        kbTapTouch.moved = true;
                    }
                    break;
                }
            }
        }, { passive: true });
        cadInputDrawer.addEventListener('touchend', (e) => {
            if (!kbTapTouch) return;
            const touches = e.changedTouches || [];
            let matched = false;
            for (let i = 0; i < touches.length; i++) {
                if (touches[i].identifier === kbTapTouch.id) { matched = true; break; }
            }
            if (!matched && touches.length > 0) return;
            const tap = kbTapTouch;
            kbTapTouch = null;
            if (tap.btn && tap.btn.classList) tap.btn.classList.remove('kb-touch-pressed');
            if (typeof e.preventDefault === 'function') e.preventDefault();
            if (typeof e.stopPropagation === 'function') e.stopPropagation();
            const isHoldKey = !!(tap.btn && tap.btn.classList && tap.btn.classList.contains('cad-custom-hold'));
            if (!tap.moved && !isHoldKey && tap.btn && typeof tap.btn.click === 'function') {
                tap.btn.click();
            }
            if (!tap.moved && !hwKbActive && !tpInputEditMode && cadInputDrawer.classList.contains('open') && document.activeElement !== drawerText) {
                if (kbBlurTimer) {
                    clearTimeout(kbBlurTimer);
                    kbBlurTimer = 0;
                }
                refocusDrawerText();
            }
        }, { passive: false });
        cadInputDrawer.addEventListener('touchcancel', () => {
            if (kbTapTouch && kbTapTouch.btn && kbTapTouch.btn.classList) {
                kbTapTouch.btn.classList.remove('kb-touch-pressed');
            }
            kbTapTouch = null;
        }, { passive: true });
        cadInputDrawer.addEventListener('mousedown', (e) => {
            if (tpInputEditMode || hwKbActive) return;
            if (findDrawerKeepKbBtn(e.target)) {
                if (typeof e.preventDefault === 'function') e.preventDefault();
            }
        });
        cadInputDrawer.addEventListener('pointerdown', (e) => {
            if (!tpInputEditMode && !hwKbActive && findDrawerKeepKbBtn(e.target)) {
                if (document.activeElement === drawerText || drawerKbSticky) {
                    drawerKeepFocusUntil = performance.now() + 500;
                    drawerKbSticky = true;
                }
                if (typeof e.preventDefault === 'function') e.preventDefault();
            }
            const isHeaderInteractive = !!(e.target && typeof e.target.closest === 'function' && e.target.closest('#drawer-btn-hwkb, #drawer-btn-auto-space, #btn-close-cad-input'));
            const isHeaderSwipeZone = !isHeaderInteractive && !!(e.target && typeof e.target.closest === 'function' && e.target.closest('#drawer-inp-header, #drawer-inp-title'));
            if (tpInputEditMode || e.target === drawerText || isHeaderInteractive || (!isHeaderSwipeZone && e.target && typeof e.target.closest === 'function' && e.target.closest('#drawer-inp-box, #drawer-inp-toolbar, #drawer-inp-edit-bar'))) {
                drStart = null;
                return;
            }
            drStart = { id: e.pointerId, x: e.clientX, y: e.clientY, fromHeader: isHeaderSwipeZone };
        });
        cadInputDrawer.addEventListener('pointermove', (e) => {
            if (!drStart || drStart.id !== e.pointerId) return;
            const dx = e.clientX - drStart.x, dy = e.clientY - drStart.y;
            const pos = getTpUiCfg().tpInputPos || 'top';
            let closeTriggered = false;
            if (drStart.fromHeader) {
                closeTriggered = (dy > 30 && Math.abs(dy) > Math.abs(dx) * 1.1)
                    || (pos === 'top' && dy < -36 && Math.abs(dy) > Math.abs(dx) * 1.15);
            } else {
                closeTriggered = (pos === 'bottom')
                    ? (dy > 36 && Math.abs(dy) > Math.abs(dx) * 1.15)
                    : (Math.abs(dy) > 36 && (pos === 'center' || dy < -36) && Math.abs(dy) > Math.abs(dx) * 1.15);
            }
            if (closeTriggered) {
                closeCadInputDrawer();
                drStart = null;
                haptic(20);
            }
        });
        ['pointerup', 'pointercancel'].forEach(ev => cadInputDrawer.addEventListener(ev, () => { drStart = null; }));
        cadInputDrawer.addEventListener('click', (e) => {
            if (tpInputEditMode || hwKbActive || !drawerKbSticky) return;
            if (findDrawerKeepKbBtn(e.target) && document.activeElement !== drawerText) {
                if (kbBlurTimer) {
                    clearTimeout(kbBlurTimer);
                    kbBlurTimer = 0;
                }
                refocusDrawerText();
            }
        });
    }

    // Directional Swipe inside CAD Numpad Drawer -> Close (without dropping fast digit taps)
    let numpadSwiped = false;
    if (cadNumpadDrawer) {
        let dnStart = null;
        cadNumpadDrawer.addEventListener('pointerdown', (e) => {
            if (e.target && typeof e.target.closest === 'function' && e.target.closest('#drawer-btn-calc-enter')) {
                numpadSwiped = false;
                dnStart = null;
                return;
            }
            numpadSwiped = false;
            dnStart = {
                id: e.pointerId,
                x: e.clientX,
                y: e.clientY,
                onKey: !!e.target.closest('#drawer-numpad-grid .np-key')
            };
        }, true);
        cadNumpadDrawer.addEventListener('pointermove', (e) => {
            if (!dnStart || dnStart.id !== e.pointerId) return;
            const dx = e.clientX - dnStart.x, dy = e.clientY - dnStart.y;
            const pos = getTpUiCfg().tpNumpadPos || 'right';
            let closingMove = 0;
            if (pos === 'left') closingMove = (-dx > Math.abs(dy) * 1.2) ? -dx : 0;
            else if (pos === 'bottom') closingMove = (dy > Math.abs(dx) * 1.2) ? dy : 0;
            else closingMove = (dx > Math.abs(dy) * 1.2) ? dx : 0;

            if (!dnStart.onKey && Math.hypot(dx, dy) > 20) numpadSwiped = true;
            if (closingMove > 26) numpadSwiped = true;
            if (closingMove > 38) {
                closeCadNumpadDrawer();
                dnStart = null;
                haptic(20);
            }
        }, true);
        ['pointerup', 'pointercancel'].forEach(ev => cadNumpadDrawer.addEventListener(ev, () => {
            dnStart = null;
            setTimeout(() => { numpadSwiped = false; }, 45);
        }, true));
    }

    // Chunked text sender & Auto-push on Space (Tránh quá dài mất gói tin)
    function sendChunkedText(text) {
        if (!text) return;
        if (typeof spawnFlyingEnvelopeFx === 'function') spawnFlyingEnvelopeFx(drawerText);
        if (text.length <= 60) {
            sendJson({ type: 'paste_text', value: text });
            return;
        }
        let pos = 0;
        while (pos < text.length) {
            let end = Math.min(pos + 60, text.length);
            if (end < text.length) {
                const lastSp = text.lastIndexOf(' ', end);
                if (lastSp > pos) end = lastSp + 1;
            }
            sendJson({ type: 'paste_text', value: text.slice(pos, end) });
            pos = end;
        }
    }

    const drawerPlaceholder = document.getElementById('drawer-placeholder');

    function attachAutoSpacePush(textareaEl, statusEl, placeholderEl) {
        if (!textareaEl) return null;
        const SENTINEL = '\u200B'; // Zero-Width Space giữ để bàn phím Android/iOS luôn nhận phím Backspace khi ô trống
        const stripSentinel = (s) => (s || '').replace(/\u200b/g, '');

        let isImeComposing = false;
        let autoSpacePaused = false;
        let prevClean = '';
        let lastBeforeInputType = '';
        let keydownSentAt = 0;
        let statusTimer = null;

        const showPushStatus = (msg) => {
            if (!statusEl) return;
            statusEl.textContent = msg;
            clearTimeout(statusTimer);
            statusTimer = setTimeout(() => { statusEl.textContent = ''; }, 2500);
        };

        const syncPlaceholder = (cleanStr) => {
            if (placeholderEl) placeholderEl.style.display = cleanStr.length === 0 ? 'block' : 'none';
        };

        const triggerPcBackspace = () => {
            sendJson({ type: 'key_press', value: 'backspace' });
            showPushStatus('⌫ Đã gửi Xóa trái lên PC');
            haptic(14);
        };

        const armSentinel = (moveCaret = false) => {
            textareaEl.value = SENTINEL;
            prevClean = '';
            syncPlaceholder('');
            if (moveCaret) {
                try { textareaEl.setSelectionRange(1, 1); } catch (_) {}
            }
        };

        // Khởi tạo sentinel ban đầu
        armSentinel(false);

        const ensureCaretAfterSentinel = () => {
            if (textareaEl.value === '') {
                armSentinel(true);
                return;
            }
            if (textareaEl.value === SENTINEL) {
                try {
                    if (textareaEl.selectionStart === 0 && textareaEl.selectionEnd === 0) {
                        textareaEl.setSelectionRange(1, 1);
                    }
                } catch (_) {}
            }
        };

        textareaEl.addEventListener('focus', () => setTimeout(ensureCaretAfterSentinel, 0));
        textareaEl.addEventListener('click', ensureCaretAfterSentinel);

        const flushAtSpace = () => {
            if (isImeComposing || autoSpacePaused) return;
            const clean = stripSentinel(textareaEl.value).replace(/\u00a0/g, ' ');
            const lastSpace = clean.lastIndexOf(' ');
            if (lastSpace === -1) return;

            const rawSel = typeof textareaEl.selectionStart === 'number' ? textareaEl.selectionStart : textareaEl.value.length;
            const prefixRaw = textareaEl.value.slice(0, rawSel);
            const cleanSel = stripSentinel(prefixRaw).length;

            if (clean.endsWith(' ') || cleanSel > lastSpace) {
                const chunk = clean.slice(0, lastSpace + 1);
                const rest = clean.slice(lastSpace + 1);

                sendChunkedText(chunk);
                if (typeof spawnFlyingEnvelopeFx === 'function') spawnFlyingEnvelopeFx(textareaEl);
                if (rest.length === 0) {
                    armSentinel(true);
                } else {
                    const newSel = 1 + Math.max(0, cleanSel - chunk.length);
                    textareaEl.value = SENTINEL + rest;
                    prevClean = rest;
                    syncPlaceholder(rest);
                    try { textareaEl.setSelectionRange(newSel, newSel); } catch (_) {}
                }

                const preview = chunk.length > 18 ? chunk.slice(0, 18) + '…' : chunk;
                showPushStatus(`✓ Đã đẩy: "${preview}"`);
            }
        };

        textareaEl.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace' && !e.isComposing && !isImeComposing && stripSentinel(textareaEl.value) === '') {
                e.preventDefault();
                keydownSentAt = performance.now();
                triggerPcBackspace();
            } else if ((e.key === ' ' || e.code === 'Space') && !e.isComposing && !isImeComposing) {
                if (!autoSpacePaused && typeof spawnFlyingEnvelopeFx === 'function') spawnFlyingEnvelopeFx(textareaEl);
            } else if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !isImeComposing) {
                e.preventDefault();
                const sb = document.getElementById('drawer-btn-send');
                if (sb) sb.click();
                else if (typeof spawnFlyingEnvelopeFx === 'function') spawnFlyingEnvelopeFx(textareaEl);
            }
        });

        textareaEl.addEventListener('beforeinput', (e) => {
            lastBeforeInputType = e.inputType || '';
        });

        textareaEl.addEventListener('compositionstart', () => {
            isImeComposing = true;
            syncPlaceholder('composing');
        });

        textareaEl.addEventListener('compositionend', () => {
            isImeComposing = false;
            setTimeout(() => {
                const currClean = stripSentinel(textareaEl.value);
                prevClean = currClean;
                syncPlaceholder(currClean);
                flushAtSpace();
            }, 0);
        });

        textareaEl.addEventListener('input', (e) => {
            const raw = textareaEl.value;
            const currClean = stripSentinel(raw);
            const evData = typeof e.data === 'string' ? e.data : '';
            const endedWithSpace = evData.endsWith(' ') || evData.endsWith('\u00a0') || currClean.endsWith(' ') || currClean.endsWith('\u00a0');

            if (e.isComposing && !endedWithSpace) {
                isImeComposing = true;
                syncPlaceholder('composing');
                return;
            }
            isImeComposing = false;

            const inputType = e.inputType || lastBeforeInputType || '';
            lastBeforeInputType = '';

            // Bắt nút Backspace trên bàn phím Android/iOS khi ô trống (sentinel bị xóa)
            if (!raw.includes(SENTINEL) && prevClean === '' && currClean === '' && inputType !== 'deleteByCut') {
                armSentinel(true);
                if (performance.now() - keydownSentAt > 25) {
                    triggerPcBackspace();
                }
                return;
            }

            // Nếu người dùng vừa xóa hết chữ đang gõ dở trên điện thoại, nạp lại sentinel ngay
            if (currClean === '') {
                if (!raw.includes(SENTINEL)) armSentinel(true);
                else {
                    prevClean = '';
                    syncPlaceholder('');
                }
                return;
            }

            prevClean = currClean;
            syncPlaceholder(currClean);
            flushAtSpace();
        });

        return {
            getCleanValue: () => stripSentinel(textareaEl.value),
            clear: () => { armSentinel(true); },
            setAutoSpacePaused: (paused) => { autoSpacePaused = !!paused; },
            isAutoSpacePaused: () => autoSpacePaused,
            focusSentinel: () => {
                try { textareaEl.focus({ preventScroll: true }); } catch (_) { textareaEl.focus(); }
                ensureCaretAfterSentinel();
            },
            triggerPcBackspace
        };
    }

    const drawerTextCtrl = attachAutoSpacePush(drawerText, drawerStatus, drawerPlaceholder);

    // 4-Way Arrow Key Swipe Navigation inside Command Input Box (← → ↑ ↓)
    if (drawerText) {
        let arrSwipe = null;
        const STEP_PX = 26;
        const DIR_LABELS = {
            left: '⬅️ Mũi tên Trái',
            right: '➡️ Mũi tên Phải',
            up: '⬆️ Mũi tên Lên',
            down: '⬇️ Mũi tên Xuống',
        };
        drawerText.addEventListener('pointerdown', (e) => {
            arrSwipe = { id: e.pointerId, x: e.clientX, y: e.clientY, anchorX: e.clientX, anchorY: e.clientY, active: false };
        });
        drawerText.addEventListener('pointermove', (e) => {
            if (!arrSwipe || arrSwipe.id !== e.pointerId) return;
            const dx = e.clientX - arrSwipe.anchorX;
            const dy = e.clientY - arrSwipe.anchorY;
            const absX = Math.abs(dx), absY = Math.abs(dy);
            if (!arrSwipe.active && Math.max(absX, absY) < 18) return;
            if (Math.max(absX, absY) >= STEP_PX) {
                arrSwipe.active = true;
                e.preventDefault();
                let dir = '';
                if (absX >= absY) {
                    dir = dx > 0 ? 'right' : 'left';
                    arrSwipe.anchorX = e.clientX;
                    arrSwipe.anchorY = e.clientY;
                } else {
                    dir = dy > 0 ? 'down' : 'up';
                    arrSwipe.anchorX = e.clientX;
                    arrSwipe.anchorY = e.clientY;
                }
                sendJson({ type: 'key_press', value: dir });
                if (drawerStatus) drawerStatus.textContent = DIR_LABELS[dir] || dir;
                haptic(8);
            }
        });
        ['pointerup', 'pointercancel'].forEach((evName) => {
            drawerText.addEventListener(evName, (e) => {
                if (!arrSwipe || arrSwipe.id !== e.pointerId) return;
                if (arrSwipe.active && drawerStatus) {
                    setTimeout(() => {
                        if (drawerStatus && Object.values(DIR_LABELS).includes(drawerStatus.textContent)) {
                            drawerStatus.textContent = '';
                        }
                    }, 1200);
                }
                arrSwipe = null;
            });
        });
    }

    // Special button micro-effects: Sound Wave (Voice), Starburst (Send), Screen Shake (Delete)
    function spawnVoiceWaveFx(el) {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width * 0.5;
        const cy = r.top + r.height * 0.5;
        el.classList.add('wave-active');
        setTimeout(() => el.classList.remove('wave-active'), 1100);
        for (let i = 0; i < 3; i++) {
            setTimeout(() => {
                const ring = document.createElement('div');
                ring.className = 'fx-sound-wave-ring';
                ring.style.left = cx + 'px';
                ring.style.top = cy + 'px';
                ring.style.borderColor = i === 1 ? '#38bdf8' : '#818cf8';
                document.body.appendChild(ring);
                setTimeout(() => ring.remove(), 750);
            }, i * 130);
        }
    }

    function spawnStarburstFx(el) {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width * 0.5;
        const cy = r.top + r.height * 0.5;
        const colors = ['#fde047', '#38bdf8', '#34d399', '#f8fafc', '#fbbf24'];
        const glyphs = ['✦', '★', '✧', '✦'];
        for (let i = 0; i < 12; i++) {
            const sp = document.createElement('div');
            sp.className = 'fx-star-particle';
            const angle = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.25;
            const dist = 34 + Math.random() * 38;
            sp.style.left = cx + 'px';
            sp.style.top = cy + 'px';
            sp.style.setProperty('--sx', Math.round(Math.cos(angle) * dist) + 'px');
            sp.style.setProperty('--sy', Math.round(Math.sin(angle) * dist) + 'px');
            sp.style.color = colors[i % colors.length];
            sp.style.fontSize = (10 + Math.round(Math.random() * 6)) + 'px';
            sp.textContent = glyphs[i % glyphs.length];
            document.body.appendChild(sp);
            setTimeout(() => sp.remove(), 660);
        }
    }

    function triggerScreenShakeFx() {
        const inpOpen = !!(cadInputDrawer && cadInputDrawer.classList && cadInputDrawer.classList.contains('open'));
        const target = inpOpen ? (document.getElementById('drawer-inp-box') || cadInputDrawer) : document.body;
        if (!target || !target.classList) return;
        target.classList.remove('fx-screen-shake');
        void target.offsetWidth;
        target.classList.add('fx-screen-shake');
        setTimeout(() => target.classList && target.classList.remove('fx-screen-shake'), 300);
    }

    let _lastEnvFxAt = 0;
    function spawnFlyingEnvelopeFx(anchorEl) {
        const now = performance.now();
        if (now - _lastEnvFxAt < 140) return;
        _lastEnvFxAt = now;
        const el = anchorEl || drawerText || cadInputDrawer;
        const host = document.getElementById('drawer-inp-box') || (el && el.parentElement) || document.body;
        if (!host) return;
        const hostW = host.clientWidth || (el && el.clientWidth) || 260;
        const flyDx = Math.max(125, Math.min(250, hostW * 0.78));
        const flyDy = -76;

        const env = document.createElement('div');
        env.className = 'fx-flying-envelope';
        env.style.left = '12px';
        env.style.top = '-6px';
        env.style.setProperty('--env-dx', Math.round(flyDx) + 'px');
        env.style.setProperty('--env-dy', flyDy + 'px');
        env.innerHTML = '<svg viewBox="0 0 36 26" width="36" height="26" fill="none">'
            + '<rect x="1.5" y="2" width="33" height="22" rx="4.5" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.2"/>'
            + '<path d="M3 4.5 L18 15.5 L33 4.5" stroke="#0284c7" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
            + '<path d="M3 21.5 L13 13 M33 21.5 L23 13" stroke="#38bdf8" stroke-width="1.6" stroke-linecap="round"/>'
            + '</svg>';
        host.appendChild(env);
        setTimeout(() => env.remove(), 820);
    }

    // Helper to execute custom/rebound items in #drawer-inp-toolbar
    function executeTpInputToolbarItem(item) {
        if (!item) return;
        if (item.kind === 'hold_key') return;
        if (item.kind === 'mouse') {
            sendJson({ type: item.action || 'left_click' });
            showTpHud(`🖱 ${item.label || 'Chuột'}`);
            haptic(14);
            return;
        }
        if (item.kind === 'builtin_fit') {
            if (activeProfile && activeProfile.id === 'autocad') sendJson({ type: 'cad_cli', value: 'z;e', submit: 'space' });
            else sendKey((activeProfile && activeProfile.fitKey) || 'f6');
            showTpHud(`🎯 ${item.label || 'Fit'}`);
            haptic(16);
            return;
        }
        if (item.kind === 'hold') {
            sendJson({ type: 'start_cad', action: item.action || 'orbit', profile: (activeProfile && activeProfile.id) || 'inventor' });
            showTpHud(`🌀 ${item.label || '3D'}`);
            return;
        }
        triggerCadMacro({ label: item.label || 'Lệnh', command: item.command || '', key: item.key || '' });
        if (drawerStatus) {
            drawerStatus.textContent = `⚡ ${item.label || 'Lệnh'}`;
            setTimeout(() => { if (drawerStatus && drawerStatus.textContent === `⚡ ${item.label || 'Lệnh'}`) drawerStatus.textContent = ''; }, 1800);
        }
    }

    // CAD Input drawer buttons
    const btnDrawerSend = document.getElementById('drawer-btn-send');
    if (btnDrawerSend) {
        btnDrawerSend.onclick = () => {
            if (tpInputEditMode) return;
            const cur = typeof getTpInputBarItems === 'function' ? getTpInputBarItems().find((x) => x.id === 'inp_send') : null;
            if (cur && cur.kind !== 'builtin_send') { executeTpInputToolbarItem(cur); return; }
            spawnStarburstFx(btnDrawerSend);
            spawnFlyingEnvelopeFx(drawerText);
            const rawVal = drawerTextCtrl ? drawerTextCtrl.getCleanValue() : '';
            if (rawVal.length > 0) {
                sendChunkedText(rawVal);
                if (drawerTextCtrl) drawerTextCtrl.clear();
            }
            sendJson({ type: 'key_press', value: 'enter' });
            if (drawerStatus) {
                drawerStatus.textContent = rawVal.length > 0 ? `✓ Đã gửi "${rawVal}" + Enter` : '✓ Đã gửi Enter ↵';
                setTimeout(() => { if (drawerStatus) drawerStatus.textContent = ''; }, 2500);
            }
            haptic(25);
        };
    }
    const btnDrawerPcBack = document.getElementById('drawer-btn-pc-back');
    if (btnDrawerPcBack) {
        btnDrawerPcBack.onclick = () => {
            if (tpInputEditMode) return;
            const cur = typeof getTpInputBarItems === 'function' ? getTpInputBarItems().find((x) => x.id === 'inp_back') : null;
            if (cur && cur.kind !== 'builtin_back') { executeTpInputToolbarItem(cur); return; }
            triggerScreenShakeFx();
            haptic([18, 20, 14]);
            if (drawerTextCtrl) drawerTextCtrl.triggerPcBackspace();
            else sendJson({ type: 'key_press', value: 'backspace' });
        };
    }
    const btnDrawerTab = document.getElementById('drawer-btn-tab');
    if (btnDrawerTab) btnDrawerTab.onclick = () => {
        if (tpInputEditMode) return;
        const cur = typeof getTpInputBarItems === 'function' ? getTpInputBarItems().find((x) => x.id === 'inp_tab') : null;
        if (cur && (cur.kind !== 'func' || (cur.command && cur.command !== 'key:tab') || (cur.key && cur.key !== 'tab'))) {
            executeTpInputToolbarItem(cur);
            return;
        }
        sendJson({ type: 'key_press', value: 'tab' });
        haptic(16);
    };
    const btnDrawerEsc = document.getElementById('drawer-btn-esc');
    if (btnDrawerEsc) btnDrawerEsc.onclick = () => {
        if (tpInputEditMode) return;
        const cur = typeof getTpInputBarItems === 'function' ? getTpInputBarItems().find((x) => x.id === 'inp_esc') : null;
        if (cur && (cur.kind !== 'func' || (cur.command && cur.command !== 'key:esc') || (cur.key && cur.key !== 'esc'))) {
            executeTpInputToolbarItem(cur);
            return;
        }
        sendJson({ type: 'key_press', value: 'esc' });
        haptic(16);
    };
    const btnDrawerVoiceAuto = document.getElementById('drawer-voice-auto-cmd');
    if (btnDrawerVoiceAuto) {
        btnDrawerVoiceAuto.onclick = () => {
            drawerVoiceAutoCmd = !drawerVoiceAutoCmd;
            btnDrawerVoiceAuto.classList.toggle('active', drawerVoiceAutoCmd);
            btnDrawerVoiceAuto.textContent = drawerVoiceAutoCmd ? '⚡ AI Lệnh CAD: BẬT' : '📝 Chỉ chép văn bản';
            haptic(10);
        };
    }
    const btnDrawerAutoSpace = document.getElementById('drawer-btn-auto-space');
    const btnDrawerVoice = document.getElementById('drawer-btn-voice');
    let autoSpacePushEnabled = (config.autoSpacePush !== false);
    function syncAutoSpaceToggleUI() {
        if (drawerTextCtrl) drawerTextCtrl.setAutoSpacePaused(!autoSpacePushEnabled);
        if (btnDrawerAutoSpace) {
            btnDrawerAutoSpace.classList.toggle('active', autoSpacePushEnabled);
            btnDrawerAutoSpace.textContent = autoSpacePushEnabled ? '␣ Cách=Gửi: BẬT' : '␣ Cách=Gửi: TẮT';
        }
        if (btnDrawerVoice) {
            if (autoSpacePushEnabled) {
                btnDrawerVoice.classList.add('btn-fx-voice');
                btnDrawerVoice.classList.remove('btn-fx-send');
                btnDrawerVoice.innerHTML = '<span class="voice-eq" aria-hidden="true"><i></i><i></i><i></i></span><span>🎙️ Nói</span>';
                btnDrawerVoice.title = 'Nhập lệnh CAD hoặc văn bản bằng giọng nói';
            } else {
                btnDrawerVoice.classList.remove('btn-fx-voice');
                btnDrawerVoice.classList.add('btn-fx-send');
                btnDrawerVoice.innerHTML = '<span>📤 Gửi PC</span>';
                btnDrawerVoice.title = 'Gửi toàn bộ nội dung vừa gõ lên PC (không bấm Enter)';
            }
        }
    }
    syncAutoSpaceToggleUI();
    if (btnDrawerAutoSpace) {
        btnDrawerAutoSpace.onclick = () => {
            autoSpacePushEnabled = !autoSpacePushEnabled;
            config.autoSpacePush = autoSpacePushEnabled;
            syncAutoSpaceToggleUI();
            try { localStorage.setItem('minhthu_3dmouse_cfg', JSON.stringify(config)); } catch (_) {}
            if (drawerStatus) {
                drawerStatus.textContent = autoSpacePushEnabled
                    ? '✓ Bật: Bấm Cách tự gửi lên PC'
                    : '⏸ Tắt: Dùng nút 📤 Gửi PC hoặc ✨ Gửi ↵';
            }
            haptic(10);
        };
    }
    if (btnDrawerVoice) {
        btnDrawerVoice.addEventListener('contextmenu', (e) => e.preventDefault());
        btnDrawerVoice.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (tpInputEditMode) return;
            const curVoiceItem = typeof getTpInputBarItems === 'function' ? getTpInputBarItems().find((x) => x.id === 'inp_voice') : null;
            if (curVoiceItem && curVoiceItem.kind !== 'builtin_voice') {
                executeTpInputToolbarItem(curVoiceItem);
                return;
            }
            if (!autoSpacePushEnabled) {
                const rawVal = drawerTextCtrl ? drawerTextCtrl.getCleanValue() : '';
                if (rawVal.length > 0) {
                    spawnStarburstFx(btnDrawerVoice);
                    sendChunkedText(rawVal);
                    if (drawerTextCtrl) drawerTextCtrl.clear();
                    if (drawerStatus) {
                        const prev = rawVal.length > 22 ? rawVal.slice(0, 22) + '…' : rawVal;
                        drawerStatus.textContent = `📤 Đã gửi lên PC: "${prev}"`;
                        setTimeout(() => { if (drawerStatus) drawerStatus.textContent = ''; }, 2500);
                    }
                    haptic(20);
                } else if (drawerStatus) {
                    drawerStatus.textContent = 'Nhập chữ trước rồi bấm 📤 Gửi PC';
                }
                return;
            }
            if (activeVoiceRec && activeVoiceBtn === btnDrawerVoice) {
                try { activeVoiceRec.stop(); } catch (_) {}
                return;
            }
            // Pause auto-send-on-space while speaking so full sentence is collected before sending
            if (drawerTextCtrl && typeof drawerTextCtrl.setAutoSpacePaused === 'function') {
                drawerTextCtrl.setAutoSpacePaused(true);
            }
            btnDrawerVoice.innerHTML = '<span class="voice-eq" aria-hidden="true"><i></i><i></i><i></i></span><span>⏹ Dừng</span>';
            spawnVoiceWaveFx(btnDrawerVoice);
            const scopeNow = resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle);
            startWebVoiceRecognition({
                buttonEl: btnDrawerVoice,
                fallbackInputEl: drawerText,
                scope: scopeNow,
                holdMode: false,
                promptTitle: 'Nói lệnh CAD (vd: Bo cạnh, Đùn khối) hoặc số đo/chữ',
                onStatus: (st) => { setVoiceStatusSafe(drawerStatus, st); },
                onEnd: () => {
                    syncAutoSpaceToggleUI();
                    if (drawerTextCtrl && typeof drawerTextCtrl.setAutoSpacePaused === 'function') {
                        drawerTextCtrl.setAutoSpacePaused(!autoSpacePushEnabled);
                    }
                },
                onResult: async (spoken) => {
                    const envNow = resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle);
                    const CAD_APP_IDS = new Set(['inventor', 'autocad', 'solidworks', 'fusion', 'blender', 'revit']);
                    if (drawerVoiceAutoCmd) {
                        const res = await parseVoiceCommandWithAi(spoken, envNow);
                        const activePid = (activeProfile && activeProfile.id) ? String(activeProfile.id).toLowerCase() : 'general';
                        const allowCmd = !!(
                            res && res.ok !== false && res.kind !== 'text' &&
                            (res.command || (res.steps && res.steps.length)) &&
                            (
                                CAD_APP_IDS.has(activePid) ||
                                res.matchedBy === 'direct_key' ||
                                res.matchedBy === 'spoken_hotkey' ||
                                res.matchedBy === 'macro_template' ||
                                (Number(res.confidence) || 0) >= 88
                            )
                        );
                        if (allowCmd) {
                            triggerCadMacro({ label: res.label || spoken, command: res.command, kind: res.kind, steps: res.steps }, envNow);
                            const cmdMsg = `⚡ Đã chạy lệnh: ${res.label || spoken} (${res.command})`;
                            if (drawerStatus) drawerStatus.textContent = cmdMsg;
                            showVoiceHud(`⚡ Đã chạy lệnh: ${res.label || spoken}`, { autoHideMs: 2500 });
                            return;
                        }
                    }
                    if (autoSpacePushEnabled && ws && ws.readyState === WebSocket.OPEN) {
                        sendChunkedText(spoken + ' ');
                        if (typeof spawnFlyingEnvelopeFx === 'function') spawnFlyingEnvelopeFx(drawerText);
                        haptic(18);
                        if (drawerStatus) drawerStatus.textContent = `📤 Đã gửi PC: "${spoken}"`;
                        showVoiceHud(`📤 Đã gửi lên PC: "${spoken}"`, { autoHideMs: 2800 });
                    } else if (drawerTextCtrl && drawerText) {
                        const cur = drawerTextCtrl.getCleanValue();
                        const nextVal = cur ? (cur + ' ' + spoken) : spoken;
                        drawerText.value = '\u200B' + nextVal;
                        if (drawerPlaceholder) drawerPlaceholder.style.display = 'none';
                        if (drawerStatus) drawerStatus.textContent = `🎙️ Đã nhập "${spoken}" — bấm ✨ Gửi ↵ để đẩy PC`;
                        showVoiceHud(`🎙️ Đã nhập: "${spoken}" — bấm ✨ Gửi ↵ để đẩy PC`, { autoHideMs: 3200 });
                    }
                }
            });
        });
    }

    function triggerQuickVoice(btnEl) {
        if (activeVoiceRec) {
            try { activeVoiceRec.stop(); } catch (_) {
                try { activeVoiceRec.abort(); } catch (__) {}
            }
            return;
        }
        const scopeNow = resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle);
        startWebVoiceRecognition({
            buttonEl: btnEl,
            fallbackInputEl: drawerText || null,
            scope: scopeNow,
            holdMode: false,
            promptTitle: 'Nói lệnh CAD (vd: Bo cạnh, Đùn khối) hoặc văn bản gửi PC',
            onStatus: (st) => {
                if (drawerStatus) setVoiceStatusSafe(drawerStatus, st);
            },
            onResult: async (spoken) => {
                const envNow = resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle);
                const CAD_APP_IDS = new Set(['inventor', 'autocad', 'solidworks', 'fusion', 'blender', 'revit']);
                const res = await parseVoiceCommandWithAi(spoken, envNow);
                const activePid = (activeProfile && activeProfile.id) ? String(activeProfile.id).toLowerCase() : 'general';
                const allowCmd = !!(
                    res && res.ok !== false && res.kind !== 'text' &&
                    (res.command || (res.steps && res.steps.length)) &&
                    (
                        CAD_APP_IDS.has(activePid) ||
                        res.matchedBy === 'direct_key' ||
                        res.matchedBy === 'spoken_hotkey' ||
                        res.matchedBy === 'macro_template' ||
                        (Number(res.confidence) || 0) >= 88
                    )
                );
                if (allowCmd) {
                    triggerCadMacro({ label: res.label || spoken, command: res.command, kind: res.kind, steps: res.steps }, envNow);
                    showVoiceHud(`⚡ Đã chạy lệnh: ${res.label || spoken}`, { autoHideMs: 2600 });
                    return;
                }
                if (ws && ws.readyState === WebSocket.OPEN) {
                    sendChunkedText(spoken + ' ');
                    haptic(18);
                    showVoiceHud(`📤 Đã gửi lên PC: "${spoken}"`, { autoHideMs: 2800 });
                } else {
                    showVoiceHud(`🎙️ "${spoken}" (chưa kết nối PC)`, { error: true, autoHideMs: 3200 });
                }
            },
        });
    }
    const btnHeaderVoice = document.getElementById('btn-header-voice');
    if (btnHeaderVoice) {
        btnHeaderVoice.addEventListener('click', (e) => {
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            triggerQuickVoice(btnHeaderVoice);
        });
    }
    const btnTpMicFab = document.getElementById('btn-tp-mic-fab');
    if (btnTpMicFab) {
        ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend'].forEach((evtName) => {
            btnTpMicFab.addEventListener(evtName, (e) => {
                if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            }, { passive: true });
        });
        btnTpMicFab.addEventListener('click', (e) => {
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            triggerQuickVoice(btnTpMicFab);
        });
    }
    const btnDrawerClear = document.getElementById('drawer-btn-clear');
    if (btnDrawerClear) btnDrawerClear.onclick = () => {
        if (tpInputEditMode) return;
        const cur = typeof getTpInputBarItems === 'function' ? getTpInputBarItems().find((x) => x.id === 'inp_clear') : null;
        if (cur && cur.kind !== 'builtin_clear') { executeTpInputToolbarItem(cur); return; }
        if (drawerTextCtrl) drawerTextCtrl.clear();
        else if (drawerText) drawerText.value = '';
        haptic(10);
    };

    // CAD Numpad drawer: Dual Mode (Máy tính CAD <-> Phím Numpad gửi thẳng PC)
    let drawerCalcExpr = '0';
    let isDirectNumpadMode = false;
    let numpadDirectPreview = '';
    const drawerCalcScreen = document.getElementById('drawer-calc-screen');
    const drawerModeBadge = document.getElementById('drawer-mode-badge');
    const dExprEl = document.getElementById('drawer-calc-expr');
    const dEvalEl = document.getElementById('drawer-calc-eval');
    const btnDrawerCalcSend = document.getElementById('drawer-btn-calc-send');
    const btnDrawerCalcEnter = document.getElementById('drawer-btn-calc-enter');
    const lblDrawerCalcEnterSub = document.getElementById('lbl-drawer-calc-enter-sub');

    function syncDrawerEnterSubLabel(armed = false) {
        if (!lblDrawerCalcEnterSub) return;
        if (armed) {
            lblDrawerCalcEnterSub.textContent = isDirectNumpadMode ? '↓ Thả gửi =' : '📤 Thả gửi KQ';
        } else {
            lblDrawerCalcEnterSub.textContent = isDirectNumpadMode ? '↓ Gửi =' : '↓ Gửi KQ';
        }
    }

    function updateDrawerCalc() {
        if (isDirectNumpadMode) {
            if (dExprEl) dExprEl.textContent = 'Đang gõ trực tiếp lên PC:';
            if (dEvalEl) {
                dEvalEl.textContent = numpadDirectPreview || 'Sẵn sàng gõ số';
                dEvalEl.style.color = '#4ade80';
            }
            return;
        }
        if (dExprEl) dExprEl.textContent = drawerCalcExpr;
        const res = evaluateExpression(drawerCalcExpr);
        if (dEvalEl) {
            dEvalEl.textContent = '= ' + res;
            dEvalEl.style.color = '#38bdf8';
        }
    }

    function syncNumpadModeUI() {
        if (cadNumpadDrawer) cadNumpadDrawer.classList.toggle('direct-mode', isDirectNumpadMode);
        if (drawerCalcScreen) drawerCalcScreen.classList.toggle('direct-mode', isDirectNumpadMode);
        if (drawerModeBadge) {
            if (isDirectNumpadMode) {
                drawerModeBadge.style.color = '#4ade80';
                drawerModeBadge.innerHTML = '<span>⌨ PHÍM NUMPAD (Gửi thẳng PC)</span><span style="opacity:0.9">Chạm ➔ Máy tính ⇄</span>';
            } else {
                drawerModeBadge.style.color = '#38bdf8';
                drawerModeBadge.innerHTML = '<span>🧮 MÁY TÍNH CAD</span><span style="opacity:0.85">Chạm đây ➔ Numpad ⇄</span>';
            }
        }
        if (btnDrawerCalcSend) {
            if (isDirectNumpadMode) {
                btnDrawerCalcSend.classList.remove('send');
                btnDrawerCalcSend.classList.add('op');
                btnDrawerCalcSend.innerHTML = '=';
            } else {
                btnDrawerCalcSend.classList.remove('op');
                btnDrawerCalcSend.classList.add('send');
                btnDrawerCalcSend.innerHTML = 'GỬI<br>KQ';
            }
        }
        syncDrawerEnterSubLabel(false);
        updateDrawerCalc();
    }

    if (drawerCalcScreen) {
        drawerCalcScreen.onclick = (e) => {
            e.stopPropagation();
            if (numpadSwiped) return;
            isDirectNumpadMode = !isDirectNumpadMode;
            haptic(22);
            syncNumpadModeUI();
        };
    }

    document.querySelectorAll('#drawer-numpad-grid button').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            if (numpadSwiped) return;
            haptic(14);
            const char = btn.dataset.dcalc;
            const key = btn.dataset.dkey;
            if (char !== undefined) {
                if (isDirectNumpadMode) {
                    sendJson({ type: 'type_num', value: char });
                    numpadDirectPreview = (numpadDirectPreview + char).slice(-18);
                    updateDrawerCalc();
                } else {
                    if (drawerCalcExpr === '0' && !'+-*/.'.includes(char)) drawerCalcExpr = char;
                    else drawerCalcExpr += char;
                    updateDrawerCalc();
                }
            } else if (key) {
                sendJson({ type: 'key_press', value: key });
            }
        };
    });

    const btnDrawerCalcBack = document.getElementById('drawer-btn-calc-back');
    if (btnDrawerCalcBack) {
        btnDrawerCalcBack.onclick = (e) => {
            e.stopPropagation();
            if (numpadSwiped) return;
            haptic(12);
            if (isDirectNumpadMode) {
                sendJson({ type: 'key_press', value: 'backspace' });
                numpadDirectPreview = numpadDirectPreview.slice(0, -1);
            } else {
                if (drawerCalcExpr.length <= 1) drawerCalcExpr = '0';
                else drawerCalcExpr = drawerCalcExpr.slice(0, -1);
            }
            updateDrawerCalc();
        };
    }

    const btnDrawerCalcClear = document.getElementById('drawer-btn-calc-clear');
    if (btnDrawerCalcClear) {
        btnDrawerCalcClear.onclick = (e) => {
            e.stopPropagation();
            if (numpadSwiped) return;
            haptic(10);
            if (isDirectNumpadMode) numpadDirectPreview = '';
            else drawerCalcExpr = '0';
            updateDrawerCalc();
        };
    }

    function triggerDrawerCalcSend() {
        if (isDirectNumpadMode) {
            sendJson({ type: 'type_num', value: '=' });
            numpadDirectPreview = (numpadDirectPreview + '=').slice(-18);
            haptic(14);
            updateDrawerCalc();
        } else {
            const res = evaluateExpression(drawerCalcExpr);
            if (res && !res.includes('?')) {
                sendChunkedText(res);
                drawerCalcExpr = '0';
                updateDrawerCalc();
                if (dEvalEl) dEvalEl.textContent = `✓ Đã gửi: ${res}`;
            }
            haptic(26);
        }
    }

    if (btnDrawerCalcSend) {
        btnDrawerCalcSend.onclick = (e) => {
            e.stopPropagation();
            if (numpadSwiped) return;
            triggerDrawerCalcSend();
        };
    }

    if (btnDrawerCalcEnter) {
        let enterSwipe = null;
        let suppressEnterClick = false;
        const resetEnterSwipeVisual = () => {
            btnDrawerCalcEnter.classList.remove('enter-swipe-armed');
            syncDrawerEnterSubLabel(false);
        };
        btnDrawerCalcEnter.addEventListener('pointerdown', (e) => {
            enterSwipe = { id: e.pointerId, x: e.clientX, y: e.clientY, armed: false };
            try {
                if (typeof btnDrawerCalcEnter.setPointerCapture === 'function') {
                    btnDrawerCalcEnter.setPointerCapture(e.pointerId);
                }
            } catch (_) {}
        });
        btnDrawerCalcEnter.addEventListener('pointermove', (e) => {
            if (!enterSwipe || enterSwipe.id !== e.pointerId) return;
            const dx = e.clientX - enterSwipe.x;
            const dy = e.clientY - enterSwipe.y;
            const armed = dy > 20 && dy > Math.abs(dx) * 0.85;
            if (armed !== enterSwipe.armed) {
                enterSwipe.armed = armed;
                btnDrawerCalcEnter.classList.toggle('enter-swipe-armed', armed);
                syncDrawerEnterSubLabel(armed);
                if (armed) haptic(12);
            }
        });
        btnDrawerCalcEnter.addEventListener('pointerup', (e) => {
            if (!enterSwipe || enterSwipe.id !== e.pointerId) return;
            const wasArmed = enterSwipe.armed;
            enterSwipe = null;
            resetEnterSwipeVisual();
            if (wasArmed) {
                suppressEnterClick = true;
                setTimeout(() => { suppressEnterClick = false; }, 350);
                triggerDrawerCalcSend();
            }
        });
        btnDrawerCalcEnter.addEventListener('pointercancel', () => {
            enterSwipe = null;
            resetEnterSwipeVisual();
        });
        btnDrawerCalcEnter.onclick = (e) => {
            e.stopPropagation();
            if (suppressEnterClick) {
                suppressEnterClick = false;
                return;
            }
            if (numpadSwiped) return;
            sendJson({ type: 'key_press', value: 'enter' });
            haptic(28);
            if (isDirectNumpadMode) {
                numpadDirectPreview = '';
                updateDrawerCalc();
                if (dEvalEl) dEvalEl.textContent = '↵ Đã bấm Enter';
            }
        };
    }

    // ----------------------------------------------------
    // TAB 3: SMART CAD NUMPAD & FORMULA EVALUATOR
    // ----------------------------------------------------
    const calcExprElem = document.getElementById('calc-expr');
    const calcEvalElem = document.getElementById('calc-eval');
    let calcExpr = '120 / 2 + 10';

    function evaluateExpression(str) {
        try {
            // Sanitize math string
            const clean = str.replace(/[^0-9+\-*/().]/g, '');
            if (!clean) return '0';
            // Safe evaluation with Function
            const res = Function(`'use strict'; return (${clean})`)();
            if (typeof res === 'number' && !isNaN(res) && isFinite(res)) {
                // Round to max 4 decimals
                return String(Math.round(res * 10000) / 10000);
            }
            return '0';
        } catch (_) {
            return '= ?';
        }
    }

    function updateCalcDisplay() {
        calcExprElem.textContent = calcExpr || '0';
        const val = evaluateExpression(calcExpr);
        calcEvalElem.textContent = val.startsWith('=') ? val : `= ${val}`;
    }
    updateCalcDisplay();

    document.querySelectorAll('[data-calc]').forEach(btn => {
        btn.addEventListener('click', () => {
            const action = btn.getAttribute('data-calc');
            haptic(12);

            if (action === 'clear') {
                calcExpr = '';
            } else if (action === 'back') {
                calcExpr = calcExpr.slice(0, -1);
            } else if (action === '+/-') {
                if (calcExpr.startsWith('-')) calcExpr = calcExpr.slice(1);
                else calcExpr = '-' + calcExpr;
            } else {
                calcExpr += action;
            }
            updateCalcDisplay();
        });
    });

    const sixAxes=[0,0,0,0,0,0];
    const sixGain=document.getElementById('six-gain');
    sixGain.value=config.proSensitivity;
    document.getElementById('six-gain-value').textContent=config.proSensitivity;
    sixGain.oninput=()=>{config.proSensitivity=Number(sixGain.value);document.getElementById('six-gain-value').textContent=sixGain.value;saveSettings();};
    let sixPending=false, sixSentAt=0;
    const sixInputs=[];
    ['X · Trượt ngang','Y · Trượt dọc','Z · Tiến / lùi','Rx · Xoay dọc','Ry · Xoay ngang','Rz · Nghiêng khung'].forEach((label,i)=>{
        const wrap=document.createElement('label');wrap.textContent=label;
        const input=document.createElement('input');input.type='range';input.min='-1';input.max='1';input.step='.01';input.value='0';input.setAttribute('aria-label',label);input.style.cssText='display:block;width:100%;height:48px;touch-action:none';
        input.oninput=()=>{sixAxes[i]=Number(input.value);};
        ['pointerup','pointercancel','lostpointercapture','blur'].forEach(name=>input.addEventListener(name,()=>{input.value='0';sixAxes[i]=0;}));
        wrap.appendChild(input);document.getElementById('six-axis-controls').appendChild(wrap);sixInputs.push(input);
    });
    let sixSmoothPitch = 0, sixSmoothYaw = 0, sixSmoothRoll = 0;
    function resetSixAxes(){
        sixSensorHeld=false;
        sixAxes.fill(0);
        sixInputs.forEach(input=>input.value='0');
        sixSmoothPitch = 0;
        sixSmoothYaw = 0;
        sixSmoothRoll = 0;
    }
    document.getElementById('six-enable-sensors').onclick=requestSensorPermission;
    const sensorHold=document.getElementById('six-hold-sensors');
    sensorHold.addEventListener('pointerdown',e=>{e.preventDefault();sixSensorHeld=true;sensorHold.setPointerCapture(e.pointerId);});
    ['pointerup','pointercancel','lostpointercapture'].forEach(name=>sensorHold.addEventListener(name,()=>sixSensorHeld=false));
    ['touchend','click'].forEach(name=>sensorHold.addEventListener(name,()=>{if(needsExplicitMotionGrant && motionEvents===0 && !iosPermissionGranted && !silentPermissionAttempted)requestSensorPermission(true);},{passive:true}));
    // Wire all 6DoF Pro3D invert buttons
    const sixBtnKeys = [
        ['six-inv-rx', 'six_rx'], ['six-inv-ry', 'six_ry'], ['six-inv-rz', 'six_rz'],
        ['six-inv-tx', 'six_tx'], ['six-inv-ty', 'six_ty'], ['six-inv-tz', 'six_tz']
    ];
    sixBtnKeys.forEach(([btnId, key]) => {
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.addEventListener('click', () => {
                config[key] = !config[key];
                refreshSettingsUI();
                saveSettings();
                sendJson({ type: 'remote_invert_update', key: key, value: config[key] });
                haptic(10);
            });
        }
    });

    // Wire popup invert buttons
    const popBtnKeys = [
        ['pop-six-rx', 'six_rx'], ['pop-six-ry', 'six_ry'], ['pop-six-rz', 'six_rz'],
        ['pop-six-tx', 'six_tx'], ['pop-six-ty', 'six_ty'], ['pop-six-tz', 'six_tz'],
        ['pop-inv-y', 'invY'], ['pop-inv-x', 'invX'], ['pop-swap-xy', 'swapXY'],
        ['pop-inv-zoom', 'invZoom'], ['pop-pan-inv-y', 'panInvY'], ['pop-pan-inv-x', 'panInvX']
    ];
    popBtnKeys.forEach(([btnId, key]) => {
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.addEventListener('click', () => {
                config[key] = !config[key];
                refreshSettingsUI();
                saveSettings();
                sendJson({ type: 'remote_invert_update', key: key, value: config[key] });
                haptic(10);
            });
        }
    });

    // Wire bottom-left Orbit Profile Tile (Image 2)
    const btnOrbitProfTile = document.getElementById('btn-orbit-profile-tile');
    if (btnOrbitProfTile) {
        btnOrbitProfTile.addEventListener('click', () => {
            openProfileModal();
        });
    }

    // Sub-bar quick controls for Orbit & Pan
    const btnSubSwapXY = document.getElementById('btn-sub-swap-xy');
    if (btnSubSwapXY) {
        btnSubSwapXY.addEventListener('click', () => {
            config.swapXY = !config.swapXY;
            refreshSettingsUI();
            saveSettings();
            sendJson({ type: 'remote_invert_update', key: 'swapXY', value: config.swapXY });
            haptic(15);
        });
    }
    const btnSubInvY = document.getElementById('btn-sub-inv-y');
    if (btnSubInvY) {
        btnSubInvY.addEventListener('click', () => {
            config.invY = !config.invY;
            refreshSettingsUI();
            saveSettings();
            sendJson({ type: 'remote_invert_update', key: 'invY', value: config.invY });
            haptic(15);
        });
    }
    const btnSubInvX = document.getElementById('btn-sub-inv-x');
    if (btnSubInvX) {
        btnSubInvX.addEventListener('click', () => {
            config.invX = !config.invX;
            refreshSettingsUI();
            saveSettings();
            sendJson({ type: 'remote_invert_update', key: 'invX', value: config.invX });
            haptic(15);
        });
    }
    const btnSubOpenTel = document.getElementById('btn-sub-open-telemetry');
    if (btnSubOpenTel) {
        btnSubOpenTel.addEventListener('click', () => {
            if (telemetryModal) telemetryModal.style.display = 'flex';
            haptic(15);
        });
    }

    // Telemetry modal open / close
    const telemetryModal = document.getElementById('telemetry-modal');
    const openTelBtn = document.getElementById('btn-open-telemetry');
    const quickOpenTelBtn = document.getElementById('btn-quick-open-telemetry');
    const closeTelBtn = document.getElementById('btn-close-telemetry');
    const popOrientSelect = document.getElementById('pop-orient-mode');

    if (openTelBtn && telemetryModal) openTelBtn.addEventListener('click', () => { telemetryModal.style.display = 'flex'; });
    if (quickOpenTelBtn && telemetryModal) quickOpenTelBtn.addEventListener('click', () => { telemetryModal.style.display = 'flex'; });
    if (closeTelBtn && telemetryModal) closeTelBtn.addEventListener('click', () => { telemetryModal.style.display = 'none'; });
    if (telemetryModal) telemetryModal.addEventListener('click', (e) => { if (e.target === telemetryModal) telemetryModal.style.display = 'none'; });

    if (popOrientSelect) {
        popOrientSelect.value = config.orientMode || 'auto';
        popOrientSelect.addEventListener('change', () => {
            config.orientMode = popOrientSelect.value;
            saveSettings();
            haptic(10);
        });
    }
    document.getElementById('six-axis-stop').onclick=resetSixAxes;
    window.addEventListener('blur',resetSixAxes);
    document.addEventListener('visibilitychange',resetSixAxes);
    let sixLastSentNonZero = false;
    if (ENABLE_PRO3D_6DOF) setInterval(()=>{
        if(!document.getElementById('tab-pro3d').classList.contains('active')||!isConnected){
            if(sixLastSentNonZero){ sendJson({type:'sixdof',value:[0,0,0,0,0,0],dt:0.05}); sixLastSentNonZero=false; }
            resetSixAxes();
            return;
        }
        if(sixPending && performance.now()-sixSentAt>2500){
            resetSixAxes();
            document.getElementById('six-axis-status').textContent='Camera phản hồi chậm · đang kết nối lại...';
        }
        const axes=sixAxes.slice();
        if(sixSensorHeld && lastSensorAt>0 && performance.now()-lastSensorAt<300 && !config.gyroLock){
            // 1. Phân định trục cảm biến chuẩn hóa
            let ratePitch = sensorRates[0]; // Nghiêng gật lên/xuống (Pitch)
            let rateYaw = (config.rotMode === 'yaw') ? sensorRates[2] : sensorRates[1]; // Xoay trái/phải (Yaw)
            let rateRoll = (config.rotMode === 'yaw') ? sensorRates[1] : sensorRates[2]; // Nghiêng khung hình (Roll)

            if (config.swapXY) {
                let tmp = ratePitch;
                ratePitch = rateYaw;
                rateYaw = tmp;
            }

            // 2. Lọc vùng chết động (Khử hoàn toàn rung lắc vi mô & nhiễu cảm biến khi giữ yên)
            const dz6 = (config.proDeadzone !== undefined) ? config.proDeadzone : 1.2;
            const filterDz = (r, dz) => Math.abs(r) < dz ? 0 : (r - Math.sign(r) * dz);
            const inPitch = filterDz(ratePitch, dz6);
            const inYaw = filterDz(rateYaw, dz6);
            const inRoll = filterDz(rateRoll, dz6 * 1.2);

            // 3. Làm mượt thích ứng (Adaptive Low-Pass EMA: lọc phẳng khi xoay chậm, nhạy bén khi xoay nhanh)
            const baseSmooth6 = Math.max(0.04, Math.min(0.5, config.proSmooth || 0.18));
            const calcAlpha = (val) => {
                const speed = Math.min(1.0, Math.abs(val) / 25.0);
                return baseSmooth6 + (0.55 - baseSmooth6) * speed;
            };
            const alphaP = calcAlpha(inPitch);
            const alphaY = calcAlpha(inYaw);
            const alphaR = calcAlpha(inRoll);

            sixSmoothPitch = sixSmoothPitch * (1 - alphaP) + inPitch * alphaP;
            sixSmoothYaw = sixSmoothYaw * (1 - alphaY) + inYaw * alphaY;
            sixSmoothRoll = sixSmoothRoll * (1 - alphaR) + inRoll * alphaR;

            // 4. Đường cong gia tốc phi tuyến (Power curve easing)
            const curve6 = (v) => {
                const norm = Math.min(1.0, Math.abs(v) / 45.0);
                return Math.sign(v) * Math.pow(norm, 1.25);
            };
            const sens = Number(config.proSensitivity) || 2.0;
            let gPitch = curve6(sixSmoothPitch) * sens;
            let gYaw = curve6(sixSmoothYaw) * sens;
            let gRoll = curve6(sixSmoothRoll) * sens * 0.5;

            // 5. Tùy chọn đảo trục Lên/Xuống và Trái/Phải
            if (config.invY) gPitch = -gPitch;
            if (config.invX) gYaw = -gYaw;

            axes[3] = Math.max(-1, Math.min(1, axes[3] + gPitch));
            axes[4] = Math.max(-1, Math.min(1, axes[4] + gYaw));
            axes[5] = Math.max(-1, Math.min(1, axes[5] + gRoll));
        } else {
            sixSmoothPitch *= 0.35;
            sixSmoothYaw *= 0.35;
            sixSmoothRoll *= 0.35;
            if (Math.abs(sixSmoothPitch) < 0.01) sixSmoothPitch = 0;
            if (Math.abs(sixSmoothYaw) < 0.01) sixSmoothYaw = 0;
            if (Math.abs(sixSmoothRoll) < 0.01) sixSmoothRoll = 0;
        }
        const hasMotion = axes.some(x=>Math.abs(x)>1e-4);
        if(!hasMotion){
            if(sixLastSentNonZero){
                sendJson({type:'sixdof',value:[0,0,0,0,0,0],dt:0.05});
                sixLastSentNonZero=false;
            }
            sixSentAt=performance.now();
            return;
        }
        const now = performance.now();
        const dt=Math.min(.15,Math.max(.01,(now-sixSentAt)/1000 || .03));
        sixSentAt=now;
        sixPending=true;
        sixLastSentNonZero=true;
        sendJson({type:'sixdof',value:axes,dt});
    }, 28);
    const remoteText = document.getElementById('remote-text');
    const textStatus = document.getElementById('text-send-status');
    document.getElementById('send-remote-text').addEventListener('click', () => {
        if (!ws || ws.readyState !== WebSocket.OPEN) { textStatus.textContent = 'Chưa kết nối máy tính. Nội dung vẫn được giữ.'; return; }
        if (!remoteText.value) { textStatus.textContent = 'Hãy nhập nội dung trước khi gửi.'; remoteText.focus(); return; }
        sendJson({type:'paste_text',value:remoteText.value});
        textStatus.textContent = 'Đã gửi, đang chờ máy tính xác nhận…';
    });
    document.getElementById('clear-remote-text').addEventListener('click', () => { remoteText.value='';textStatus.textContent='';remoteText.focus(); });
    const btnVoiceRemoteText = document.getElementById('btn-voice-remote-text');
    if (btnVoiceRemoteText) {
        btnVoiceRemoteText.addEventListener('click', () => {
            if (activeVoiceRec && activeVoiceBtn === btnVoiceRemoteText) {
                try { activeVoiceRec.stop(); } catch (_) {}
                return;
            }
            btnVoiceRemoteText.textContent = '⏹ Dừng';
            startWebVoiceRecognition({
                buttonEl: btnVoiceRemoteText,
                fallbackInputEl: remoteText,
                scope: resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle),
                promptTitle: 'Đọc văn bản, số đo hoặc câu lệnh tiếng Việt/Anh',
                onStatus: (st) => { setVoiceStatusSafe(textStatus, st); },
                onEnd: () => { btnVoiceRemoteText.textContent = '🎙️ Nói'; },
                onResult: (spoken) => {
                    remoteText.value = remoteText.value ? (remoteText.value.trimEnd() + ' ' + spoken) : spoken;
                    if (textStatus) textStatus.textContent = `🎙️ Đã nhập giọng nói: "${spoken}"`;
                    showVoiceHud(`🎙️ Đã nhập: "${spoken}"`, { autoHideMs: 2800 });
                }
            });
        });
    }
    // Direct key triggers (ESC, TAB, ENTER)
    document.querySelectorAll('[data-key]').forEach(btn => {
        btn.addEventListener('click', () => {
            const k = btn.getAttribute('data-key');
            haptic(15);
            sendKey(k);
        });
    });

    // Send evaluated value into CAD
    document.getElementById('btn-send-calc-val').addEventListener('click', () => {
        const evaluated = evaluateExpression(calcExpr);
        if (evaluated && !evaluated.includes('?')) {
            haptic(22);
            sendJson({ type: 'paste_text', value: evaluated });
            // Follow up with Enter key
            setTimeout(() => sendKey('enter'), 50);
        }
    });

    // ----------------------------------------------------
    // BOTTOM SHEET DRAWER & SETTINGS
    // ----------------------------------------------------
    const drawerOverlay = document.getElementById('drawer-overlay');
    const drawerSheet = document.getElementById('drawer-sheet');
    const btnOpenSettings = document.getElementById('btn-open-settings');

    function openDrawer() {
        if (typeof syncTpGyroSettingsUi === 'function') syncTpGyroSettingsUi();
        drawerOverlay.classList.add('open');
        drawerSheet.classList.add('open');
        haptic(12);
    }
    function closeDrawer() {
        drawerOverlay.classList.remove('open');
        drawerSheet.classList.remove('open');
    }

    if (btnOpenSettings) btnOpenSettings.addEventListener('click', openDrawer);
    drawerOverlay.addEventListener('click', closeDrawer);
    document.getElementById('btn-open-layout-demo').addEventListener('click', () => {
        window.location.href = `/demo`;
    });

    // Bind sliders
    function bindSlider(id, valId, configKey) {
        const input = document.getElementById(id);
        const valElem = document.getElementById(valId);
        if (!input || !valElem) return;
        if (config[configKey] !== undefined) {
            input.value = config[configKey];
            valElem.textContent = config[configKey];
        }
        input.addEventListener('input', () => {
            const num = parseFloat(input.value);
            config[configKey] = num;
            valElem.textContent = num;
            saveSettings();
        });
    }
    bindSlider('cfg-macro-height', 'val-macro-height', 'macroHeight');
    bindSlider('cfg-sens', 'val-sens', 'sens');
    bindSlider('cfg-smooth', 'val-smooth', 'smooth');
    bindSlider('cfg-dead', 'val-dead', 'deadzone');
    bindSlider('cfg-tp-sens', 'val-tp-sens', 'tpSens');
    bindSlider('cfg-scroll-sens', 'val-scroll-sens', 'scrollSens');
    bindSlider('cfg-zoom-sens', 'val-zoom-sens', 'zoomTouchSens');
    bindSlider('cfg-pro-smooth', 'val-pro-smooth', 'proSmooth');
    bindSlider('cfg-pro-dead', 'val-pro-dead', 'proDeadzone');

    // Toggle buttons
    const btnInvX = document.getElementById('btn-inv-x');
    if (btnInvX) {
        btnInvX.classList.toggle('active', !!config.invX);
        btnInvX.textContent = `Đảo Trái/Phải: ${config.invX ? 'BẬT' : 'TẮT'}`;
        btnInvX.addEventListener('click', () => {
            config.invX = !config.invX;
            refreshSettingsUI();
            saveSettings();
            haptic(10);
        });
    }

    const btnInvY = document.getElementById('btn-inv-y');
    if (btnInvY) {
        btnInvY.classList.toggle('active', !!config.invY);
        btnInvY.textContent = `Đảo Lên/Xuống: ${config.invY ? 'BẬT' : 'TẮT'}`;
        btnInvY.addEventListener('click', () => {
            config.invY = !config.invY;
            refreshSettingsUI();
            saveSettings();
            haptic(10);
        });
    }

    const btnSwapXY = document.getElementById('btn-swap-xy');
    if (btnSwapXY) {
        btnSwapXY.classList.toggle('active', !!config.swapXY);
        btnSwapXY.textContent = `Đổi trục X/Y: ${config.swapXY ? 'BẬT' : 'TẮT'}`;
        btnSwapXY.addEventListener('click', () => {
            config.swapXY = !config.swapXY;
            btnSwapXY.classList.toggle('active', config.swapXY);
            btnSwapXY.textContent = `Đổi trục X/Y: ${config.swapXY ? 'BẬT' : 'TẮT'}`;
            saveSettings();
            haptic(10);
        });
    }

    const rotModeLabel = (mode) => mode === 'yaw' ? 'Xoay: Chỉ xoay cổ tay' : mode === 'tilt' ? 'Xoay: Chỉ nghiêng cạnh' : 'Xoay: Hỗn hợp (Khuyên dùng)';
    const btnRotMode = document.getElementById('btn-rot-mode');
    if (btnRotMode) {
        const curMode = config.rotMode || 'auto';
        btnRotMode.classList.toggle('active', curMode === 'auto');
        btnRotMode.textContent = rotModeLabel(curMode);
        btnRotMode.addEventListener('click', () => {
            const order = ['auto', 'tilt', 'yaw'];
            const nextMode = order[(order.indexOf(config.rotMode) + 1) % order.length];
            config.rotMode = nextMode;
            btnRotMode.classList.toggle('active', nextMode === 'auto');
            btnRotMode.textContent = rotModeLabel(nextMode);
            saveSettings();
            haptic(10);
        });
    }

    const btnHaptic = document.getElementById('btn-haptic');
    if (btnHaptic) {
        btnHaptic.classList.toggle('active', !!config.haptic);
        btnHaptic.textContent = `Rung Haptic: ${config.haptic ? 'BẬT' : 'TẮT'}`;
        btnHaptic.addEventListener('click', () => {
            config.haptic = !config.haptic;
            btnHaptic.classList.toggle('active', config.haptic);
            btnHaptic.textContent = `Rung Haptic: ${config.haptic ? 'BẬT' : 'TẮT'}`;
            saveSettings();
            haptic(10);
        });
    }

    const btnGyroLock = document.getElementById('btn-gyro-lock');
    if (btnGyroLock) {
        btnGyroLock.classList.toggle('active', !!config.gyroLock);
        btnGyroLock.textContent = `Khóa Gyro: ${config.gyroLock ? 'BẬT' : 'TẮT'}`;
        btnGyroLock.addEventListener('click', () => {
            config.gyroLock = !config.gyroLock;
            btnGyroLock.classList.toggle('active', config.gyroLock);
            btnGyroLock.textContent = `Khóa Gyro: ${config.gyroLock ? 'BẬT' : 'TẮT'}`;
            const subLock = document.getElementById('lbl-gyro-quick');
            if (subLock) subLock.textContent = config.gyroLock ? 'Gyro: KHÓA' : 'Gyro: BẬT';
            const subBtn = document.getElementById('btn-sub-gyro-toggle');
            if (subBtn) subBtn.classList.toggle('active', config.gyroLock);
            saveSettings();
            haptic(10);
        });
    }

    function syncAiSuggestUi() {
        const enabled = config.aiQuickSuggest !== false;
        const btn = document.getElementById('btn-cfg-ai-suggest');
        if (btn) {
            btn.classList.toggle('active', enabled);
            btn.textContent = enabled ? '🧠 Gợi ý AI lệnh học: BẬT (Hiện)' : '🧠 Gợi ý AI lệnh học: TẮT (Đã ẩn)';
        }
        const bar = document.getElementById('qp-ai-bar');
        if (bar) bar.classList.toggle('hidden', !enabled);
        if (!enabled) {
            const modalAiHost = document.getElementById('qp-modal-ai-picks');
            if (modalAiHost) modalAiHost.replaceChildren();
        }
    }
    const btnCfgAiSuggest = document.getElementById('btn-cfg-ai-suggest');
    if (btnCfgAiSuggest) {
        syncAiSuggestUi();
        btnCfgAiSuggest.addEventListener('click', () => {
            config.aiQuickSuggest = (config.aiQuickSuggest === false);
            syncAiSuggestUi();
            if (config.aiQuickSuggest !== false) {
                const curEnv = resolveQuickpadEnv(activeProfile, selectionContext, commandContext, lastDetectedTitle);
                fetchAiSuggestions(curEnv);
            }
            saveSettings();
            haptic(10);
        });
    }

    function refreshSettingsUI() {
        syncAiSuggestUi();
        const gainControl=document.getElementById('six-gain');
        if(gainControl){gainControl.value=config.proSensitivity;document.getElementById('six-gain-value').textContent=config.proSensitivity;}
        if (typeof applyTabUiConfig === 'function') applyTabUiConfig(false);
        if (typeof renderAboutSection === 'function') renderAboutSection();
        applyOrbitLayout();
        applyMacroLayout();
        applyMacroHeight();
        const sliderBindings = [
            ['cfg-macro-height', 'val-macro-height', 'macroHeight'],
            ['cfg-sens', 'val-sens', 'sens'],
            ['cfg-smooth', 'val-smooth', 'smooth'],
            ['cfg-dead', 'val-dead', 'deadzone'],
            ['cfg-tp-sens', 'val-tp-sens', 'tpSens'],
            ['cfg-scroll-sens', 'val-scroll-sens', 'scrollSens'],
            ['cfg-zoom-sens', 'val-zoom-sens', 'zoomTouchSens'],
            ['cfg-pro-smooth', 'val-pro-smooth', 'proSmooth'],
            ['cfg-pro-dead', 'val-pro-dead', 'proDeadzone']
        ];
        sliderBindings.forEach(([inputId, valueId, key]) => {
            const input = document.getElementById(inputId);
            const value = document.getElementById(valueId);
            if (input && config[key] !== undefined) input.value = config[key];
            if (value && config[key] !== undefined) value.textContent = config[key];
        });

        if (btnInvX) {
            btnInvX.classList.toggle('active', !!config.invX);
            btnInvX.textContent = `Đảo Trái/Phải: ${config.invX ? 'BẬT' : 'TẮT'}`;
        }
        if (btnInvY) {
            btnInvY.classList.toggle('active', !!config.invY);
            btnInvY.textContent = `Đảo Lên/Xuống: ${config.invY ? 'BẬT' : 'TẮT'}`;
        }

        // Cập nhật các nút 6DoF trên tab Pro3D
        const sixMap = [
            ['six-inv-rx', 'six_rx', 'Đảo Rx (Pitch)'],
            ['six-inv-ry', 'six_ry', 'Đảo Ry (Yaw)'],
            ['six-inv-rz', 'six_rz', 'Đảo Rz (Roll)'],
            ['six-inv-tx', 'six_tx', 'Đảo X (Ngang)'],
            ['six-inv-ty', 'six_ty', 'Đảo Y (Dọc)'],
            ['six-inv-tz', 'six_tz', 'Đảo Z (Tiến/Lùi)']
        ];
        sixMap.forEach(([id, key, name]) => {
            const el = document.getElementById(id);
            if (el) {
                const act = !!config[key];
                el.classList.toggle('active', act);
                el.textContent = `${name}: ${act ? 'BẬT' : 'TẮT'}`;
            }
        });

        // Cập nhật các nút trong bảng Popup Giám Sát
        const popMap = [
            ['pop-six-rx', 'six_rx', 'Đảo Rx: '],
            ['pop-six-ry', 'six_ry', 'Đảo Ry: '],
            ['pop-six-rz', 'six_rz', 'Đảo Rz: '],
            ['pop-six-tx', 'six_tx', 'Đảo X: '],
            ['pop-six-ty', 'six_ty', 'Đảo Y: '],
            ['pop-six-tz', 'six_tz', 'Đảo Z: '],
            ['pop-inv-y', 'invY', 'Đảo Orbit Lên/Xuống: '],
            ['pop-inv-x', 'invX', 'Đảo Orbit Trái/Phải: '],
            ['pop-swap-xy', 'swapXY', 'Đổi trục X/Y Orbit: '],
            ['pop-inv-zoom', 'invZoom', 'Đảo Vuốt Zoom: '],
            ['pop-pan-inv-y', 'panInvY', 'Đảo Pan Lên/Xuống: '],
            ['pop-pan-inv-x', 'panInvX', 'Đảo Pan Trái/Phải: ']
        ];
        popMap.forEach(([id, key, prefix]) => {
            const el = document.getElementById(id);
            if (el) {
                const act = !!config[key];
                el.classList.toggle('active', act);
                el.textContent = `${prefix}${act ? 'BẬT' : 'TẮT'}`;
            }
        });
        if (popOrientSelect) popOrientSelect.value = config.orientMode || 'auto';
        if (btnSwapXY) {
            btnSwapXY.classList.toggle('active', !!config.swapXY);
            btnSwapXY.textContent = `Đổi trục X/Y: ${config.swapXY ? 'BẬT' : 'TẮT'}`;
        }
        if (btnRotMode) {
            const curMode = config.rotMode || 'auto';
            btnRotMode.classList.toggle('active', curMode === 'auto');
            btnRotMode.textContent = rotModeLabel(curMode);
        }
        if (btnHaptic) {
            btnHaptic.classList.toggle('active', !!config.haptic);
            btnHaptic.textContent = `Rung Haptic: ${config.haptic ? 'BẬT' : 'TẮT'}`;
        }
        if (btnGyroLock) {
            btnGyroLock.classList.toggle('active', !!config.gyroLock);
            btnGyroLock.textContent = `Khóa Gyro: ${config.gyroLock ? 'BẬT' : 'TẮT'}`;
        }
        const quickLock = document.getElementById('lbl-gyro-quick');
        const quickButton = document.getElementById('btn-sub-gyro-toggle');
        if (quickLock) quickLock.textContent = config.gyroLock ? 'Gyro: KHÓA' : 'Gyro: BẬT';
        if (quickButton) quickButton.classList.toggle('active', !!config.gyroLock);

        const quickSwap = document.getElementById('lbl-swap-quick');
        const quickSwapBtn = document.getElementById('btn-sub-swap-xy');
        const platTag = isAppleDevice ? '(iOS)' : '(Android)';
        if (quickSwap) quickSwap.textContent = `🔄 Đổi Trục X⇄Y: ${config.swapXY ? 'BẬT' : 'TẮT'} ${platTag}`;
        if (quickSwapBtn) quickSwapBtn.classList.toggle('active', !!config.swapXY);

        const quickInvY = document.getElementById('lbl-invy-quick');
        const quickInvYBtn = document.getElementById('btn-sub-inv-y');
        if (quickInvY) quickInvY.textContent = `↕ Đảo Dọc: ${config.invY ? 'BẬT' : 'TẮT'}`;
        if (quickInvYBtn) quickInvYBtn.classList.toggle('active', !!config.invY);

        const quickInvX = document.getElementById('lbl-invx-quick');
        const quickInvXBtn = document.getElementById('btn-sub-inv-x');
        if (quickInvX) quickInvX.textContent = `↔ Đảo Ngang: ${config.invX ? 'BẬT' : 'TẮT'}`;
        if (quickInvXBtn) quickInvXBtn.classList.toggle('active', !!config.invX);

        if (typeof initTpGestureSettingsUI === 'function') initTpGestureSettingsUI();
        if (typeof syncSettingsPresetHighlight === 'function') syncSettingsPresetHighlight();
    }

    document.getElementById('btn-reset-cfg').addEventListener('click', () => {
        config.sens = 0.08;
        config.smooth = 0.12;
        config.deadzone = 1.5;
        config.six_rx = false; config.six_ry = false; config.six_rz = false;
        config.six_tx = false; config.six_ty = false; config.six_tz = false;
        config.panInvX = false; config.panInvY = false; config.invZoom = false;
        config.orientMode = 'auto';
        config.swapXY = false;
        config.rotMode = 'auto';
        config.zoomSens = 0.22;
        config.zoomSmooth = 0.08;
        config.deadzoneZoom = 4.0;
        config.zoomTouchSens = 3.0;
        config.macroHeight = 44;
        config.tpSens = 1.6;
        config.scrollSens = 1.2;
        config.invX = false;
        config.invY = false;
        config.haptic = true;
        config.gyroLock = false;
        config.proSensitivity = 2;
        config.proSmooth = 0.18;
        config.proDeadzone = 1.2;
        config.orbitMacroSource = 'custom';
        config.orbitCustomMacros = {};
        config.quickpadOverrides = {};
        config.tpGestures = { ...DEFAULT_TP_GESTURES };
        config.settingsVersion = 15;

        refreshSettingsUI();
        applyProfile(activeProfile.id);
        saveSettings();
        haptic(25);
        alert('Đã khôi phục cài đặt mặc định!');
    });

    // ----------------------------------------------------
    // PROFILE PICKER MODAL
    // ----------------------------------------------------
    const profileModal = document.getElementById('profile-modal');
    const btnSelectProfile = document.getElementById('btn-select-profile');
    const btnCloseProfileModal = document.getElementById('btn-close-profile-modal');
    const profileOptionsList = document.getElementById('profile-options-list');

    function renderProfileList() {
        profileOptionsList.innerHTML = '';
        Object.values(PROFILES).forEach(p => {
            const opt = document.createElement('div');
            opt.className = `profile-option ${currentProfileMode === p.id ? 'active' : ''}`;
            opt.innerHTML = `
                <div>
                    <div class="profile-option-name">${p.name}</div>
                    <div class="profile-option-sub">${p.sub}</div>
                </div>
                <span style="color:var(--accent);font-weight:800">${currentProfileMode === p.id ? '✓' : ''}</span>
            `;
            opt.addEventListener('click', () => {
                currentProfileMode = p.id;
                if (p.id === 'auto') {
                    applyProfile(detectedAppId in PROFILES ? detectedAppId : 'general');
                } else {
                    applyProfile(p.id);
                }
                haptic(15);
                profileModal.classList.remove('open');
            });
            profileOptionsList.appendChild(opt);
        });
    }

    function openProfileModal() {
        renderProfileList();
        profileModal.classList.add('open');
        haptic(10);
    }
    if (btnSelectProfile) {
        btnSelectProfile.addEventListener('click', openProfileModal);
    }
    const btnQpProfile = document.getElementById('btn-qp-profile');
    if (btnQpProfile) {
        btnQpProfile.addEventListener('click', openProfileModal);
    }
    btnCloseProfileModal.addEventListener('click', () => {
        profileModal.classList.remove('open');
    });

    // ----------------------------------------------------
    let selectedLayoutSaveTimer;
    function queueSelectedLayoutSave() {
        if(!selectedLayout || selectedLayout.app!==activeProfile.id) return;
        selectedLayout.display={macroHeight:config.macroHeight,layoutJson:config.layoutJson,macroLayoutJson:config.macroLayoutJson};
        const record=JSON.parse(JSON.stringify(selectedLayout));
        clearTimeout(selectedLayoutSaveTimer);
        selectedLayoutSaveTimer=setTimeout(async()=>{
            const notice=document.getElementById('layout-library-status');
            try{
                const response=await fetch('/api/layouts?deviceId='+encodeURIComponent(deviceId),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(record)});
                if(!response.ok)throw Error('Không đồng bộ được layout');
                if(notice)notice.textContent='Đã lưu layout trên máy tính: '+record.name;
            }catch(e){if(notice)notice.textContent='Layout chưa đồng bộ: '+e.message;}
        },600);
    }
    const SETTINGS_PRESETS = {
        precision: { sens: 0.06, smooth: 0.08, deadzone: 2.0, tpSens: 1.3, scrollSens: 1.0, zoomTouchSens: 2.2 },
        balanced:  { sens: 0.12, smooth: 0.06, deadzone: 1.5, tpSens: 1.8, scrollSens: 1.3, zoomTouchSens: 3.0 },
        fast:      { sens: 0.20, smooth: 0.04, deadzone: 1.0, tpSens: 2.4, scrollSens: 1.7, zoomTouchSens: 4.0 }
    };
    function syncSettingsPresetHighlight() {
        document.querySelectorAll('#cfg-presets .cfg-preset-btn').forEach(btn => {
            const p = SETTINGS_PRESETS[btn.dataset.preset];
            const match = !!p && Object.keys(p).every(k => Math.abs((Number(config[k]) || 0) - p[k]) < 0.005);
            btn.classList.toggle('active', match);
        });
        document.querySelectorAll('#cfg-orbit-src-group [data-orbit-src]').forEach(btn => {
            btn.classList.toggle('active', (config.orbitMacroSource || 'custom') === btn.dataset.orbitSrc);
        });
    }
    function applySettingsPreset(name) {
        const p = SETTINGS_PRESETS[name];
        if (!p) return;
        Object.assign(config, p);
        refreshSettingsUI();
        saveSettings();
        haptic(14);
    }
    function switchSettingsTab(tabName) {
        document.querySelectorAll('#cfg-tabs .cfg-tab-btn').forEach(btn => {
            const active = btn.dataset.cfgTab === tabName;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        document.querySelectorAll('#drawer-sheet .cfg-tab-panel').forEach(panel => {
            panel.classList.toggle('active', panel.dataset.cfgPanel === tabName);
        });
        const sc = document.getElementById('cfg-panels-scroll');
        if (sc) sc.scrollTop = 0;
        if (tabName === 'layout') renderSettingsQuickpadGrid();
    }
    (function initSettingsChrome() {
        const closeBtn = document.getElementById('btn-close-settings');
        if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
        document.querySelectorAll('#cfg-tabs .cfg-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                switchSettingsTab(btn.dataset.cfgTab);
                haptic(8);
            });
        });
        document.querySelectorAll('#cfg-presets .cfg-preset-btn').forEach(btn => {
            btn.addEventListener('click', () => applySettingsPreset(btn.dataset.preset));
        });
        document.querySelectorAll('#cfg-orbit-src-group [data-orbit-src]').forEach(btn => {
            btn.addEventListener('click', () => {
                config.orbitMacroSource = btn.dataset.orbitSrc;
                saveSettings();
                syncSettingsPresetHighlight();
                applyProfile(activeProfile.id);
                haptic(12);
            });
        });
        const qpEnvSel = document.getElementById('cfg-qp-env-select');
        if (qpEnvSel) qpEnvSel.addEventListener('change', () => renderSettingsQuickpadGrid());
        const qpEnvReset = document.getElementById('btn-cfg-qp-reset-env');
        if (qpEnvReset) qpEnvReset.addEventListener('click', () => {
            const envKey = qpEnvSel ? qpEnvSel.value : 'inventor:part';
            const bucket = String(envKey).startsWith('orbit:') ? 'orbitCustomMacros' : 'quickpadOverrides';
            if (config[bucket] && config[bucket][envKey]) {
                delete config[bucket][envKey];
                saveSettings();
                applyProfile(activeProfile.id);
                renderSettingsQuickpadGrid();
                haptic(16);
            }
        });
        syncSettingsPresetHighlight();
    })();
    function setupSettingsSections() {
        syncSettingsPresetHighlight();
        const api='/api/layouts?deviceId='+encodeURIComponent(deviceId);
        const select=document.getElementById('saved-layout-list'), editor=document.getElementById('layout-json-editor'), notice=document.getElementById('layout-library-status');
        function status(message){notice.textContent=message;}
        function registerLayouts(){
            savedLayouts.forEach(record=>{
                if(!PROFILES[record.app]) PROFILES[record.app]={...PROFILES.general,id:record.app,name:record.name,theme:'theme-inventor'};
            });
            select.replaceChildren();
            savedLayouts.forEach(record=>{const option=document.createElement('option');option.value=record.id;option.textContent=record.name+' · '+record.app;select.appendChild(option);});
        }
        function currentRecord(){
            return {version:1,id:'layout-'+(crypto.randomUUID?crypto.randomUUID():Date.now()),name:document.getElementById('layout-name').value.trim()||'Layout '+activeProfile.name,app:activeProfile.id,exe:'',buttons:(selectedLayout&&selectedLayout.app===activeProfile.id?selectedLayout.buttons:activeProfile.macros||[]).map(m=>({id:m.id||m.key,label:m.label,key:m.key})),display:{macroHeight:config.macroHeight,layoutJson:config.layoutJson,macroLayoutJson:config.macroLayoutJson}};
        }
        function use(record){
            selectedLayout=record;
            for(const key of ['macroHeight','layoutJson','macroLayoutJson']) if(record.display&&record.display[key]!==undefined)config[key]=record.display[key];
            currentProfileMode='auto';
            if (typeof applyTabUiConfig === 'function') applyTabUiConfig(false);
        if (typeof renderAboutSection === 'function') renderAboutSection();
        applyOrbitLayout();applyProfile(record.app);refreshSettingsUI();saveSettings();
            localStorage.setItem('minhthu_active_layout',record.id);
            status('Đang dùng: '+record.name+' · đã lưu trên máy tính');
        }
        async function persist(record){
            const response=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(record)});
            const body=await response.json();
            if(!response.ok)throw Error(body.error||'Không lưu được');
            savedLayouts=savedLayouts.filter(r=>r.id!==record.id).concat(record);
            registerLayouts();select.value=record.id;use(record);
        }
        function picked(){return savedLayouts.find(r=>r.id===select.value);}
        document.getElementById('save-new-layout').onclick=async()=>{try{await persist(currentRecord());}catch(e){status('Chưa lưu: '+e.message);}};
        document.getElementById('load-user-layout').onclick=()=>{const r=picked();if(r)use(r);};
        document.getElementById('edit-user-layout').onclick=()=>{editor.value=JSON.stringify(picked()||currentRecord(),null,2);editor.closest('details').open=true;};
        document.getElementById('import-user-layout').onclick=async()=>{try{await persist(JSON.parse(editor.value));}catch(e){status('Chưa lưu: '+e.message);}};
        document.getElementById('layout-import-file').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>100000)throw Error('Tệp quá lớn');editor.value=await file.text();status('Đã đọc tệp. Chọn Lưu cấu hình và dùng để áp dụng.');}catch(e){status(e.message);}};
        document.getElementById('export-user-layout').onclick=()=>{const r=picked()||currentRecord(),url=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=r.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
        editor.value=JSON.stringify(currentRecord(),null,2);
        fetch(api).then(async r=>{if(!r.ok)throw Error('Không đọc được máy tính');return r.json();}).then(data=>{savedLayouts=data.layouts||[];registerLayouts();const id=localStorage.getItem('minhthu_active_layout'),record=savedLayouts.find(r=>r.id===id);if(record){select.value=id;if(currentProfileMode!=='auto')use(record);}if(currentProfileMode==='auto'){const customApp=lastDetectedExe?savedLayouts.find(r=>typeof r.exe==='string' && r.exe && r.exe.toLowerCase()===lastDetectedExe):null;applyProfile(customApp?customApp.app:(detectedAppId in PROFILES?detectedAppId:'general'));}if(!record)status('Kho layout đã kết nối máy tính.');}).catch(e=>status(e.message));
        document.getElementById('btn-edit-live-layout').addEventListener('click',()=>{
            const savedDone=done.onclick;
            done.onclick=async()=>{savedDone();done.onclick=savedDone;if(!selectedLayout)return;try{await persist({...selectedLayout,display:{macroHeight:config.macroHeight,layoutJson:config.layoutJson,macroLayoutJson:config.macroLayoutJson}});}catch(e){status('Layout chưa đồng bộ: '+e.message);}};
        });
    }
    // INIT
    // ----------------------------------------------------
    refreshSettingsUI();
    loadRemoteSettings().then((result) => {
        settingsSyncReady = true;
        setupSettingsSections();
        if (typeof applyTabUiConfig === 'function') applyTabUiConfig(true);
        refreshSettingsUI();
        setSettingsSyncStatus(result.connected ? 'Đã đồng bộ với máy tính' : 'Lưu trên thiết bị · máy tính chưa kết nối', !result.connected);
        if (settingsEditedDuringLoad || settingsNeedsSync || result.needsSave || (result.connected && !result.hasConfig)) queueRemoteSettingsSave();
    });
    applyOrbitLayout();
    applyProfile('general');
    controlSession.start();
    if (!needsExplicitMotionGrant) {
        requestSensorPermission(true);
    }

    // ----------------------------------------------------
    // TELEMETRY BROADCAST & LIVE VU-METER (INSIDE IIFE SCOPE)
    // ----------------------------------------------------
    let lastIdleTelAt = 0;
    setInterval(() => {
        const nowTel = Date.now();
        const modalOpen = telemetryModal && telemetryModal.style.display === 'flex';
        const effA = getEffectiveScreenAngle();
        const isTelLand = (getSoftLandscapeMode() !== 0) || (window.innerWidth > window.innerHeight);

        if (modalOpen) {
            const sEl = document.getElementById('tel-sensor-source');
            if (sEl) sEl.textContent = sensorSource || 'Đang chờ dữ liệu';
            const aEl = document.getElementById('tel-screen-angle');
            if (aEl) aEl.textContent = `${effA}° (${isTelLand ? 'Cầm ngang' : 'Cầm dọc'}) · [${window.innerWidth}x${window.innerHeight}]`;

            const pVal = sensorRates[0] || 0;
            const yVal = sensorRates[1] || 0;
            const rVal = sensorRates[2] || 0;
            const vp = document.getElementById('tel-val-pitch');
            if (vp) vp.textContent = pVal.toFixed(1) + '°/s';
            const vy = document.getElementById('tel-val-yaw');
            if (vy) vy.textContent = yVal.toFixed(1) + '°/s';
            const vr = document.getElementById('tel-val-roll');
            if (vr) vr.textContent = rVal.toFixed(1) + '°/s';

            const setVU = (barId, val, max) => {
                const el = document.getElementById(barId);
                if (!el) return;
                const pct = Math.max(0, Math.min(100, 50 + (val / max) * 50));
                el.style.width = pct + '%';
                el.style.background = val >= 0 ? '#38bdf8' : '#f87171';
            };
            setVU('tel-bar-pitch', pVal, 45);
            setVU('tel-bar-yaw', yVal, 45);
            setVU('tel-bar-roll', rVal, 45);
        }

        if (ws && ws.readyState === WebSocket.OPEN && (ws.bufferedAmount || 0) <= 4096 && (modalOpen || isHolding3D || (nowTel - lastIdleTelAt >= 3000))) {
            lastIdleTelAt = nowTel;
            const telData = {
                timestamp: Date.now(),
                activeAction: activeTouchAction || (document.getElementById('tab-pro3d').classList.contains('active') ? 'pro3d' : 'idle'),
                isHolding3D: !!isHolding3D || !!sixSensorHeld,
                orientation: {
                    angle: effA,
                    physAngle: physicalGravityAngle,
                    mode: config.orientMode,
                    isLandscape: isTelLand,
                    width: window.innerWidth,
                    height: window.innerHeight
                },
                sensor: {
                    source: sensorSource,
                    ratePacking: ratePackingMode,
                    ratePackingLocked,
                    grav: gravVec ? [Number(gravVec.x.toFixed(3)), Number(gravVec.y.toFixed(3)), Number(gravVec.z.toFixed(3))] : null,
                    rawRate: lastRawRotationRate.map(v => Number(v.toFixed(1))),
                    rates: sensorRates.map(v => Number(v.toFixed(2)))
                },
                computed3D: {
                    rawX: Number(smoothX.toFixed(2)),
                    rawY: Number(smoothY.toFixed(2)),
                    stepX: remX,
                    stepY: remY
                },
                sixDof: {
                    axes: sixAxes.map(v => Number(v.toFixed(3))),
                    smoothPitch: Number(sixSmoothPitch.toFixed(3)),
                    smoothYaw: Number(sixSmoothYaw.toFixed(3)),
                    smoothRoll: Number(sixSmoothRoll.toFixed(3))
                },
                inverts: {
                    invX: !!config.invX,
                    invY: !!config.invY,
                    swapXY: !!config.swapXY,
                    invZoom: !!config.invZoom,
                    panInvX: !!config.panInvX,
                    panInvY: !!config.panInvY,
                    six_tx: !!config.six_tx,
                    six_ty: !!config.six_ty,
                    six_tz: !!config.six_tz,
                    six_rx: !!config.six_rx,
                    six_ry: !!config.six_ry,
                    six_rz: !!config.six_rz
                }
            };
            sendJson({ type: 'telemetry_sync', value: telData });
        }
    }, 200);


    // ====================================================
    // 2-WAY LAN PHOTO & FILE TRANSFER (PHONE <-> PC)
    // ====================================================
    const btnPhoneUpload = document.getElementById('btn-phone-upload');
    const inpPhoneUpload = document.getElementById('phone-upload-input');
    const transferModal = document.getElementById('transfer-modal');
    const btnCloseTransferModal = document.getElementById('btn-close-transfer-modal');
    const btnTransferPickUpload = document.getElementById('btn-transfer-pick-upload');
    const btnTransferRefreshPc = document.getElementById('btn-transfer-refresh-pc');
    const btnTogglePcFiles = document.getElementById('btn-toggle-pc-files');
    const pcSharedPanel = document.getElementById('pc-shared-panel');
    const pcFilesCountBadge = document.getElementById('pc-files-count-badge');
    const pcFilesChevron = document.getElementById('pc-files-chevron');
    const pcSharedListEl = document.getElementById('pc-shared-list');
    const inpTransferNote = document.getElementById('inp-transfer-note');
    const btnTransferSendNote = document.getElementById('btn-transfer-send-note');
    const pcNotesListEl = document.getElementById('pc-notes-list');
    const phoneTransferBadge = document.getElementById('phone-transfer-badge');
    const inpChatSearch = document.getElementById('inp-chat-search');
    const btnChatClearAll = document.getElementById('btn-chat-clear-all');
    const chatScopeTabsEl = document.getElementById('chat-scope-tabs');
    const chatScopeHintEl = document.getElementById('chat-scope-hint');
    const chatScopeBadgeGroup = document.getElementById('chat-scope-badge-group');
    const chatScopeBadgePc = document.getElementById('chat-scope-badge-pc');
    const chatScopePcLabel = document.getElementById('chat-scope-pc-label');
    const transferUploadCtaTitle = document.getElementById('transfer-upload-cta-title');
    const transferUploadCtaSub = document.getElementById('transfer-upload-cta-sub');
    const chatSecTitleEl = document.getElementById('chat-sec-title');
    const transferNoteBarEl = document.getElementById('transfer-note-bar');
    let unreadPcFiles = 0;
    let pcFilesExpanded = false;
    let cachedPcFiles = [];
    let chatScope = 'group'; // default: shared across all LAN devices; 'pc' = private with connected main PC
    let connectedHostPcName = '';
    let chatFilterKind = 'all';
    let chatSearchQuery = '';
    let chatLimit = 50;
    let chatClearArmedUntil = 0;

    function updateChatScopeBadges(groupCount, pcCount) {
        const g = Math.max(0, Number(groupCount || 0));
        const p = Math.max(0, Number(pcCount || 0));
        if (chatScopeBadgeGroup) {
            chatScopeBadgeGroup.textContent = g > 99 ? '99+' : String(g);
            chatScopeBadgeGroup.hidden = g <= 0;
        }
        if (chatScopeBadgePc) {
            chatScopeBadgePc.textContent = p > 99 ? '99+' : String(p);
            chatScopeBadgePc.hidden = p <= 0;
        }
    }

    function syncChatScopeUi() {
        const isPc = (chatScope === 'pc');
        const pcLabel = connectedHostPcName ? `PC chính (${connectedHostPcName})` : 'PC chính';
        if (chatScopeTabsEl) {
            chatScopeTabsEl.querySelectorAll('.chat-scope-tab[data-chat-scope]').forEach((btn) => {
                const active = (btn.getAttribute('data-chat-scope') === chatScope);
                btn.classList.toggle('active', active);
                btn.setAttribute('aria-selected', active ? 'true' : 'false');
            });
        }
        if (chatScopePcLabel) {
            chatScopePcLabel.innerHTML = `${mtIconSvg('pc')} Riêng PC chính`;
            chatScopePcLabel.title = pcLabel;
        }
        if (chatScopeHintEl) {
            chatScopeHintEl.classList.toggle('scope-pc', isPc);
            chatScopeHintEl.innerHTML = isPc
                ? `${mtIconSvg('pc')} Chế độ riêng: Chỉ gửi trực tiếp giữa điện thoại và ${pcLabel} (không đồng bộ sang máy LAN khác)`
                : `${mtIconSvg('globe')} Mặc định: Tin nhắn &amp; tệp chia sẻ chung tất cả thiết bị trong LAN`;
        }
        if (btnTransferPickUpload) {
            btnTransferPickUpload.classList.toggle('scope-pc', isPc);
        }
        if (transferUploadCtaTitle) {
            transferUploadCtaTitle.innerHTML = `${mtIconSvg('upload')} ${isPc
                ? 'Chọn Ảnh / File gửi RIÊNG lên PC chính'
                : 'Chọn Ảnh / File gửi Nhóm chung'}`;
        }
        if (transferUploadCtaSub) {
            transferUploadCtaSub.textContent = isPc
                ? `Chỉ lưu & gửi thẳng lên ${pcLabel} (không hiện trên PC LAN khác)`
                : 'Đồng bộ tới PC chính & máy LAN · Ảnh tự copy Clipboard PC';
        }
        if (chatSecTitleEl) {
            chatSecTitleEl.innerHTML = isPc
                ? `${mtIconSvg('pc')} Chat riêng với ${pcLabel}`
                : `${mtIconSvg('globe')} Chat Nhóm chung (Tất cả thiết bị)`;
        }
        if (transferNoteBarEl) {
            transferNoteBarEl.classList.toggle('scope-pc', isPc);
        }
        if (inpTransferNote) {
            inpTransferNote.placeholder = isPc
                ? `Nhắn riêng lên ${pcLabel}...`
                : 'Nhắn vào Nhóm chung (tất cả thiết bị)...';
        }
        const btnChatFile = document.getElementById('btn-transfer-chat-file');
        if (btnChatFile) {
            btnChatFile.title = isPc ? `Chọn Ảnh/File gửi RIÊNG lên ${pcLabel}` : 'Chọn Ảnh/File gửi vào Nhóm chung';
        }
        if (btnChatClearAll) {
            btnChatClearAll.title = isPc ? 'Xóa lịch sử tab Riêng PC chính' : 'Xóa lịch sử tab Nhóm chung';
        }
    }

    function setChatScope(nextScope) {
        const norm = (String(nextScope || '').trim().toLowerCase() === 'pc') ? 'pc' : 'group';
        if (chatScope !== norm) {
            chatScope = norm;
            chatLimit = 50;
            chatClearArmedUntil = 0;
        }
        syncChatScopeUi();
        refreshTransferNotes();
    }

    function updateTransferBadge() {
        if (!phoneTransferBadge) return;
        if (unreadPcFiles > 0) {
            phoneTransferBadge.textContent = unreadPcFiles > 9 ? '9+' : String(unreadPcFiles);
            phoneTransferBadge.hidden = false;
        } else {
            phoneTransferBadge.hidden = true;
        }
    }

    function formatTransferSize(bytes) {
        const b = Number(bytes || 0);
        if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
        return `${Math.max(1, Math.round(b / 1024))} KB`;
    }

    function setPcFilesExpanded(expanded) {
        pcFilesExpanded = Boolean(expanded);
        if (pcSharedPanel) pcSharedPanel.hidden = !pcFilesExpanded;
        if (btnTogglePcFiles) btnTogglePcFiles.setAttribute('aria-expanded', pcFilesExpanded ? 'true' : 'false');
        if (pcFilesChevron) pcFilesChevron.innerHTML = `<svg class="mt-ic${pcFilesExpanded ? ' rot-180' : ''}" aria-hidden="true"><use href="#ic-chevron-down"></use></svg>`;
        if (pcFilesExpanded) renderPcSharedFiles(cachedPcFiles);
    }

    function renderPcSharedFiles(files) {
        if (!pcSharedListEl) return;
        if (!files.length) {
            pcSharedListEl.innerHTML = '<div class="transfer-empty">Chưa có file nào từ PC · Kéo thả file vào Bong bóng hoặc Web Studio để gửi xuống đây.</div>';
            return;
        }
        pcSharedListEl.innerHTML = '';
        files.forEach((f) => {
            const row = document.createElement('div');
            row.className = 'transfer-file-row';
            const left = document.createElement('div');
            left.className = 'transfer-file-meta';
            const ic = document.createElement('span');
            ic.className = 'transfer-file-icon';
            ic.innerHTML = mtIconSvg(f.isImage ? 'image' : 'file');
            left.appendChild(ic);

            const info = document.createElement('div');
            info.className = 'transfer-file-text';
            const nameEl = document.createElement('div');
            nameEl.className = 'transfer-file-name';
            nameEl.textContent = f.name || 'file';
            const szEl = document.createElement('div');
            szEl.className = 'transfer-file-size';
            szEl.textContent = formatTransferSize(f.size);
            info.appendChild(nameEl);
            info.appendChild(szEl);
            left.appendChild(info);

            const acts = document.createElement('div');
            acts.style.cssText = 'display:flex;gap:6px;align-items:center;flex-shrink:0';
            if (f.isImage && f.downloadUrl) {
                const viewA = document.createElement('a');
                viewA.className = 'transfer-mini-btn';
                viewA.href = pcResource(f.downloadUrl) + (f.downloadUrl.includes('?') ? '&' : '?') + 'inline=1';
                viewA.target = '_blank';
                viewA.rel = 'noopener noreferrer';
                viewA.textContent = '👁 Xem';
                acts.appendChild(viewA);
            }
            const dl = document.createElement('a');
            dl.className = 'transfer-dl-btn';
            dl.href = pcResource(f.downloadUrl) || '#';
            dl.download = f.name || '';
            dl.textContent = '⬇️ Tải';
            dl.addEventListener('click', () => haptic(12));
            acts.appendChild(dl);

            row.appendChild(left);
            row.appendChild(acts);
            pcSharedListEl.appendChild(row);
        });
    }

    async function refreshPcSharedFiles(renderNow) {
        if (pcSharedListEl && (pcFilesExpanded || renderNow)) {
            pcSharedListEl.innerHTML = '<div class="transfer-empty">⏳ Đang tải danh sách từ PC...</div>';
        }
        try {
            const resp = await fetch('/api/transfer/pc-files', { cache: 'no-store' });
            const res = await resp.json().catch(() => ({}));
            const files = (resp.ok && res.ok && Array.isArray(res.files)) ? res.files : [];
            cachedPcFiles = files;
            if (pcFilesCountBadge) pcFilesCountBadge.textContent = `(${files.length})`;
            if (pcFilesExpanded || renderNow) {
                renderPcSharedFiles(files);
            }
        } catch (_err) {
            if (pcSharedListEl && (pcFilesExpanded || renderNow)) {
                pcSharedListEl.innerHTML = '<div class="transfer-empty">⚠️ Không kết nối được tới PC.</div>';
            }
        }
    }

    async function deleteOrRecallChatNote(id, mode) {
        if (!id && mode !== 'clearAll') return;
        try {
            const payload = mode === 'clearAll'
                ? { clearAll: true, mode: 'delete', scope: chatScope }
                : { id, mode: mode || 'delete' };
            const resp = await fetch('/api/transfer/notes/delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const res = await resp.json().catch(() => ({}));
            if (resp.ok && res.ok) {
                haptic([10, 18]);
                const scopeClearMsg = chatScope === 'pc'
                    ? '🗑️ Đã xóa lịch sử chat riêng với PC chính!'
                    : '🗑️ Đã xóa lịch sử chat Nhóm chung!';
                showConnectionToast(mode === 'recall' ? '↩ Đã thu hồi tin nhắn!' : (mode === 'clearAll' ? scopeClearMsg : '🗑️ Đã xóa tin nhắn!'));
                refreshTransferNotes();
            } else {
                showConnectionToast('⚠️ ' + (res.error || 'Không thực hiện được'));
            }
        } catch (_) {
            showConnectionToast('⚠️ Lỗi kết nối máy chủ');
        }
    }

    function handlePcNoteDeleted(msg) {
        if (transferModal && transferModal.classList.contains('open')) {
            refreshTransferNotes();
            if (msg?.mode === 'recall') showConnectionToast('↩ Một tin nhắn đã được thu hồi.');
        }
    }

    function mtIconSvg(name, cls = 'mt-ic') {
        return `<svg class="${cls}" aria-hidden="true"><use href="#ic-${name}"></use></svg>`;
    }

    async function refreshTransferNotes() {
        if (!pcNotesListEl) return;
        try {
            const qs = new URLSearchParams({
                limit: String(chatLimit),
                kind: chatFilterKind || 'all',
                scope: chatScope || 'group',
            });
            if (chatSearchQuery) qs.set('q', chatSearchQuery);
            const resp = await fetch(`/api/transfer/notes?${qs.toString()}`, { cache: 'no-store' });
            const res = await resp.json().catch(() => ({}));
            if (resp.ok && res.ok) {
                updateChatScopeBadges(res.groupCount, res.pcCount);
            }
            const notes = (resp.ok && res.ok && Array.isArray(res.notes)) ? res.notes : [];
            if (!notes.length) {
                pcNotesListEl.innerHTML = (chatSearchQuery || chatFilterKind !== 'all')
                    ? '<div class="transfer-empty">Không tìm thấy tin nhắn/file khớp bộ lọc.</div>'
                    : (chatScope === 'pc'
                        ? '<div class="transfer-empty">🔒 Chưa có tin nhắn riêng với PC chính · Nhắn hoặc gửi tệp ở đây sẽ CHỈ gửi trực tiếp lên PC đang kết nối.</div>'
                        : '<div class="transfer-empty">🌐 Chưa có tin nhắn trong Nhóm chung · Nhập bên dưới để chat hoặc gửi tệp tới tất cả thiết bị LAN.</div>');
                return;
            }
            const isEmojiOnly = (s) => {
                const t = String(s || '').trim();
                return t.length > 0 && t.length <= 12 && !/[A-Za-z0-9]/.test(t) && /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2700}-\u{27BF}]/u.test(t);
            };
            const fmtClock = (sec) => {
                const ts = Number(sec || 0);
                if (!ts) return '';
                try {
                    return new Date(ts * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                } catch (_) {
                    return '';
                }
            };
            const fmtDateLabel = (sec) => {
                const ts = Number(sec || 0);
                if (!ts) return '';
                const d = new Date(ts * 1000);
                const now = new Date();
                const yday = new Date(now.getTime() - 86400000);
                if (d.toDateString() === now.toDateString()) return 'Hôm nay';
                if (d.toDateString() === yday.toDateString()) return 'Hôm qua';
                return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
            };
            const fmtFileBytes = (b) => {
                const n = Number(b || 0);
                if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
                if (n >= 1024) return `${Math.round(n / 1024)} KB`;
                return `${n} B`;
            };
            pcNotesListEl.innerHTML = '';
            if (res.hasMore) {
                const moreBtn = document.createElement('button');
                moreBtn.type = 'button';
                moreBtn.className = 'chat-load-more-btn';
                moreBtn.textContent = '⬆️ Xem tin cũ hơn';
                moreBtn.addEventListener('click', () => {
                    haptic(8);
                    chatLimit = Math.min(300, chatLimit + 50);
                    refreshTransferNotes();
                });
                pcNotesListEl.appendChild(moreBtn);
            }
            const ordered = [...notes].reverse();
            let lastDay = '';
            ordered.forEach((n) => {
                const dayLbl = fmtDateLabel(n.createdAt);
                if (dayLbl && dayLbl !== lastDay) {
                    lastDay = dayLbl;
                    const divEl = document.createElement('div');
                    divEl.className = 'chat-date-divider';
                    divEl.textContent = dayLbl;
                    pcNotesListEl.appendChild(divEl);
                }
                const isRemote = Boolean(n.remote || n.sender === 'remote');
                const fromPc = (n.sender === 'pc' && !isRemote);
                const fromPhone = (!isRemote && !fromPc);
                const row = document.createElement('div');
                row.className = 'chat-msg-row ' + (fromPhone ? 'from-phone' : (isRemote ? 'from-remote' : 'from-pc'));

                const isRecalled = Boolean(n.recalled || n.kind === 'recalled');
                const bubble = document.createElement('div');
                const isFileEntry = (!isRecalled) && (n.kind === 'file' && n.file && n.file.name);
                bubble.className = 'chat-bubble' + (isRecalled ? ' recalled' : (!isFileEntry && isEmojiOnly(n.text) ? ' emoji-only' : ''));

                const meta = document.createElement('div');
                meta.className = 'chat-msg-meta';
                const who = isRemote
                    ? (n.senderLabel || n.originPcName || '🌐 Máy LAN')
                    : (fromPhone ? '📱 Bạn' : '💻 PC');
                const tm = fmtClock(n.createdAt);
                meta.textContent = tm ? `${who} · ${tm}` : who;
                bubble.appendChild(meta);

                if (isRecalled) {
                    const rt = document.createElement('div');
                    rt.className = 'chat-msg-text';
                    rt.textContent = '↩ Tin nhắn đã được thu hồi';
                    bubble.appendChild(rt);
                    if (n.id) {
                        const acts = document.createElement('div');
                        acts.className = 'chat-msg-acts';
                        const delB = document.createElement('button');
                        delB.type = 'button';
                        delB.className = 'transfer-mini-btn';
                        delB.textContent = '🗑️';
                        delB.addEventListener('click', () => deleteOrRecallChatNote(n.id, 'delete'));
                        acts.appendChild(delB);
                        bubble.appendChild(acts);
                    }
                } else if (isFileEntry) {
                    const f = n.file;
                    const card = document.createElement('div');
                    card.className = 'chat-file-card';
                    const fIcon = document.createElement('div');
                    fIcon.className = 'chat-file-icon-pill';
                    fIcon.textContent = f.isImage ? '🖼️' : '📄';
                    card.appendChild(fIcon);
                    const fmeta = document.createElement('div');
                    fmeta.className = 'chat-file-meta';
                    const fn = document.createElement('div');
                    fn.className = 'chat-file-name';
                    fn.textContent = f.name || 'file';
                    const fsz = document.createElement('div');
                    fsz.className = 'chat-file-size';
                    fsz.textContent = fmtFileBytes(f.size);
                    fmeta.append(fn, fsz);
                    card.appendChild(fmeta);
                    bubble.appendChild(card);

                    const acts = document.createElement('div');
                    acts.className = 'chat-msg-acts';
                    if (f.downloadUrl) {
                        if (f.isImage) {
                            const vw = document.createElement('a');
                            vw.className = 'transfer-mini-btn';
                            vw.href = pcResource(f.downloadUrl) + (f.downloadUrl.includes('?') ? '&' : '?') + 'inline=1';
                            vw.target = '_blank';
                            vw.rel = 'noopener noreferrer';
                            vw.textContent = '👁 Xem';
                            acts.appendChild(vw);
                        }
                        const dlA = document.createElement('a');
                        dlA.className = 'transfer-dl-btn';
                        dlA.href = pcResource(f.downloadUrl);
                        dlA.setAttribute('download', f.name || 'file');
                        dlA.textContent = '⬇️ Tải';
                        dlA.addEventListener('click', () => haptic(12));
                        acts.appendChild(dlA);
                    }
                    if (n.id) {
                        if (fromPhone) {
                            const recB = document.createElement('button');
                            recB.type = 'button';
                            recB.className = 'transfer-mini-btn';
                            recB.textContent = '↩ Thu hồi';
                            recB.addEventListener('click', () => deleteOrRecallChatNote(n.id, 'recall'));
                            acts.appendChild(recB);
                        }
                        const delB = document.createElement('button');
                        delB.type = 'button';
                        delB.className = 'transfer-mini-btn';
                        delB.textContent = '🗑️';
                        delB.addEventListener('click', () => deleteOrRecallChatNote(n.id, 'delete'));
                        acts.appendChild(delB);
                    }
                    bubble.appendChild(acts);
                } else {
                    const txt = document.createElement('div');
                    txt.className = 'chat-msg-text';
                    txt.textContent = n.text || '';

                    const acts = document.createElement('div');
                    acts.className = 'chat-msg-acts';
                    const cpBtn = document.createElement('button');
                    cpBtn.type = 'button';
                    cpBtn.className = 'transfer-mini-btn';
                    cpBtn.textContent = '📋 Copy';
                    cpBtn.addEventListener('click', async () => {
                        haptic(10);
                        try {
                            if (navigator.clipboard && navigator.clipboard.writeText) {
                                await navigator.clipboard.writeText(n.text || '');
                                showConnectionToast('📋 Đã copy nội dung vào ĐT!');
                                return;
                            }
                        } catch (_) {}
                        showConnectionToast('⚠️ Trình duyệt chặn clipboard tự động, hãy giữ để copy');
                    });
                    acts.appendChild(cpBtn);
                    if (n.isUrl && n.text) {
                        const openA = document.createElement('a');
                        openA.className = 'transfer-dl-btn';
                        openA.href = n.text;
                        openA.target = '_blank';
                        openA.rel = 'noopener noreferrer';
                        openA.textContent = '🔗 Mở';
                        acts.appendChild(openA);
                    }
                    if (n.id) {
                        if (fromPhone) {
                            const recB = document.createElement('button');
                            recB.type = 'button';
                            recB.className = 'transfer-mini-btn';
                            recB.textContent = '↩ Thu hồi';
                            recB.addEventListener('click', () => deleteOrRecallChatNote(n.id, 'recall'));
                            acts.appendChild(recB);
                        }
                        const delB = document.createElement('button');
                        delB.type = 'button';
                        delB.className = 'transfer-mini-btn';
                        delB.textContent = '🗑️';
                        delB.addEventListener('click', () => deleteOrRecallChatNote(n.id, 'delete'));
                        acts.appendChild(delB);
                    }
                    bubble.append(txt, acts);
                }
                row.appendChild(bubble);
                pcNotesListEl.appendChild(row);
            });
            pcNotesListEl.scrollTop = pcNotesListEl.scrollHeight;
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(() => {
                    if (pcNotesListEl) pcNotesListEl.scrollTop = pcNotesListEl.scrollHeight;
                });
            }
        } catch (_err) {
            pcNotesListEl.innerHTML = '<div class="transfer-empty">⚠️ Không tải được khung chat PC ↔ ĐT.</div>';
        }
    }

    const btnFlowPhoneHome = document.getElementById('btn-flow-phone-home');
    if (btnFlowPhoneHome) {
        btnFlowPhoneHome.addEventListener('click', () => {
            sendJson({ type: 'flow_switch', targetNodeId: '' });
        });
    }

    let _lastFlowTargetId = '';
    let _phoneKvmState = { available: false, enabled: false };
    function handlePhoneKvmMessage(msg) {
        if (!msg || typeof msg !== 'object') return;
        _phoneKvmState = { ..._phoneKvmState, ...msg };
        const pill = document.getElementById('phone-kvm-pill');
        const lbl = document.getElementById('phone-kvm-label');
        const btn = document.getElementById('btn-phone-kvm-toggle');
        if (!pill) return;
        const show = Boolean(msg.available && (msg.enabled || msg.outputMode === 'usb' || msg.outputMode === 'both'));
        pill.hidden = !show;
        if (!show) return;
        const outTag = String(msg.outputMode || 'usb').toUpperCase();
        if (msg.enabled) {
            if (lbl) lbl.textContent = `🔌 KVM ĐT → ESP32 (${outTag}${msg.ready ? ' · OK' : ' · Chờ'})`;
            if (btn) btn.textContent = '↩ Về PC 1';
        } else {
            if (lbl) lbl.textContent = `🖥️ Đang đk PC 1 (ESP32 ${outTag} sẵn)`;
            if (btn) btn.textContent = '🔌 Sang PC 2';
        }
    }
    const _btnPhoneKvmToggle = document.getElementById('btn-phone-kvm-toggle');
    if (_btnPhoneKvmToggle) {
        _btnPhoneKvmToggle.addEventListener('click', () => {
            sendJson({ type: 'phone_kvm_toggle', enabled: !_phoneKvmState.enabled });
        });
    }

    function handleFlowStateMessage(msg) {
        if (!msg || typeof msg !== 'object') return;
        const glowEl = document.getElementById('flow-edge-glow');
        const pillEl = document.getElementById('flow-target-pill');
        const lblEl = document.getElementById('flow-target-label');
        const target = msg.activeTarget && msg.activeTarget.nodeId ? msg.activeTarget : null;
        const dwell = msg.dwell || {};
        const edge = String(dwell.edge || '').toLowerCase();
        const prog = Math.max(0, Math.min(1, Number(dwell.progress || 0)));

        if (glowEl) {
            glowEl.className = 'flow-edge-glow';
            if (prog > 0.02 && (edge === 'left' || edge === 'right' || edge === 'top' || edge === 'bottom')) {
                glowEl.classList.add(`edge-${edge}`);
                glowEl.style.opacity = String(0.35 + prog * 0.65);
                if (edge === 'left' || edge === 'right') {
                    glowEl.style.transform = `scaleY(${(0.25 + prog * 0.75).toFixed(3)})`;
                } else {
                    glowEl.style.transform = `scaleX(${(0.25 + prog * 0.75).toFixed(3)})`;
                }
            } else {
                glowEl.style.opacity = '0';
            }
        }

        const curId = target ? String(target.nodeId) : '';
        if (curId !== _lastFlowTargetId) {
            _lastFlowTargetId = curId;
            if (navigator.vibrate) {
                try { navigator.vibrate(curId ? [16, 22, 32] : [14]); } catch (_) {}
            }
            if (curId) {
                showConnectionToast(`⇄ Đã nhảy sang ${target.pcName || target.ip}`);
            } else {
                showConnectionToast(`↩ Đã quay về ${msg.selfPcName || 'máy chính'}`);
            }
        }
        if (pillEl) {
            if (target) {
                if (lblEl) lblEl.textContent = `⇄ ${target.pcName || target.ip}`;
                pillEl.hidden = false;
            } else {
                pillEl.hidden = true;
            }
        }
    }

    async function refreshLanPeersBadge() {
        const pill = document.getElementById('lan-peers-pill');
        if (!pill) return;
        try {
            const resp = await fetch('/api/lan/peers', { cache: 'no-store' });
            const data = await resp.json().catch(() => ({}));
            const hostName = String(data?.self?.pcName || '').trim();
            if (hostName && hostName !== connectedHostPcName) {
                connectedHostPcName = hostName;
                syncChatScopeUi();
            }
            const peers = Array.isArray(data?.peers) ? data.peers : [];
            if (data?.enabled && peers.length > 0) {
                const names = peers.map(p => p.pcName || p.ip).slice(0, 3).join(', ');
                pill.textContent = `🌐 ${peers.length} PC LAN (${names})`;
                pill.hidden = false;
            } else {
                pill.hidden = true;
            }
        } catch (_) {
            pill.hidden = true;
        }
    }

    function triggerIncomingRippleOnPhone() {
        if (!btnPhoneUpload) return;
        btnPhoneUpload.classList.remove('ripple-ping');
        void btnPhoneUpload.offsetWidth;
        btnPhoneUpload.classList.add('ripple-ping');
        setTimeout(() => btnPhoneUpload && btnPhoneUpload.classList.remove('ripple-ping'), 1300);
    }

    async function sendTransferNote() {
        if (!inpTransferNote) return;
        const text = (inpTransferNote.value || '').trim();
        if (!text) return;
        inpTransferNote.value = '';
        const targetScope = chatScope === 'pc' ? 'pc' : 'group';
        try {
            const resp = await fetch('/api/transfer/notes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text, sender: 'phone', copyClipboard: true, scope: targetScope }),
            });
            const res = await resp.json().catch(() => ({}));
            if (resp.ok && res.ok) {
                haptic([12, 20]);
                const dstLbl = targetScope === 'pc' ? '🔒 Đã gửi riêng lên PC chính' : '🌐 Đã gửi vào Nhóm chung';
                showConnectionToast(res.copiedClipboard ? `${dstLbl} & Copy sẵn (Ctrl+V)!` : `${dstLbl}!`);
                refreshTransferNotes();
            } else {
                showConnectionToast('⚠️ Lỗi gửi chữ: ' + (res.error || resp.status));
            }
        } catch (_err) {
            showConnectionToast('⚠️ Không gửi được chữ/link tới PC');
        }
    }

    function openTransferModal() {
        if (!transferModal) return;
        unreadPcFiles = 0;
        updateTransferBadge();
        setPcFilesExpanded(false);
        syncChatScopeUi();
        transferModal.classList.add('open');
        refreshPcSharedFiles(false);
        refreshTransferNotes();
        refreshLanPeersBadge();
        haptic(12);
    }

    function closeTransferModal() {
        if (transferModal) transferModal.classList.remove('open');
    }

    function handlePcNoteShared(msg) {
        const note = msg?.note;
        if (!note || (!note.text && !(note.kind === 'file' && note.file))) return;
        const noteScope = (String(note.scope || '').toLowerCase() === 'pc') ? 'pc' : 'group';
        const scopeTag = noteScope === 'pc' ? '🔒 [Riêng PC] ' : '';
        const senderTag = note.senderLabel || note.originPcName || 'PC';
        const preview = note.kind === 'file' && note.file ? (note.file.name || 'file mới') : String(note.text || '').slice(0, 48);
        haptic([12, 20]);
        triggerIncomingRippleOnPhone();
        if (transferModal && transferModal.classList.contains('open')) {
            refreshTransferNotes();
            refreshLanPeersBadge();
            showConnectionToast(`${scopeTag}💬 ${senderTag}: ${preview}`);
        } else {
            unreadPcFiles += 1;
            updateTransferBadge();
            showConnectionToast(`${scopeTag}💬 ${senderTag}: ${preview} · Bấm 📎 để xem!`);
        }
    }

    function handlePcFileShared(msg) {
        const files = Array.isArray(msg?.files) ? msg.files : [];
        if (!files.length) return;
        const firstName = files[0].name || 'file mới';
        const suffix = files.length > 1 ? ` (+${files.length - 1} tệp)` : '';
        haptic([14, 24]);
        triggerIncomingRippleOnPhone();
        if (transferModal && transferModal.classList.contains('open')) {
            refreshPcSharedFiles();
            showConnectionToast(`📥 PC vừa gửi: ${firstName}${suffix}`);
        } else {
            unreadPcFiles += files.length;
            updateTransferBadge();
            showConnectionToast(`📥 PC gửi: ${firstName}${suffix} · Bấm 📎 để tải về!`);
        }
    }

    if (btnPhoneUpload && inpPhoneUpload) {
        btnPhoneUpload.addEventListener('click', () => {
            if (transferModal) {
                openTransferModal();
            } else {
                inpPhoneUpload.value = '';
                inpPhoneUpload.click();
                haptic(12);
            }
        });
        if (btnCloseTransferModal) btnCloseTransferModal.addEventListener('click', closeTransferModal);
        if (transferModal) {
            transferModal.addEventListener('click', (e) => {
                if (e.target === transferModal) closeTransferModal();
            });
        }
        if (btnTransferPickUpload) {
            btnTransferPickUpload.addEventListener('click', () => {
                inpPhoneUpload.value = '';
                inpPhoneUpload.click();
                haptic(12);
            });
        }
        if (btnTogglePcFiles) {
            btnTogglePcFiles.addEventListener('click', () => {
                haptic(10);
                setPcFilesExpanded(!pcFilesExpanded);
                if (pcFilesExpanded) refreshPcSharedFiles(true);
            });
        }
        if (btnTransferRefreshPc) {
            btnTransferRefreshPc.addEventListener('click', () => {
                haptic(10);
                refreshPcSharedFiles(true);
                refreshTransferNotes();
                refreshLanPeersBadge();
            });
        }
        let searchDebounce = null;
        if (inpChatSearch) {
            inpChatSearch.addEventListener('input', () => {
                chatSearchQuery = (inpChatSearch.value || '').trim().toLowerCase();
                clearTimeout(searchDebounce);
                searchDebounce = setTimeout(() => refreshTransferNotes(), 200);
            });
        }
        if (chatScopeTabsEl) {
            chatScopeTabsEl.querySelectorAll('.chat-scope-tab[data-chat-scope]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    haptic(10);
                    setChatScope(btn.getAttribute('data-chat-scope') || 'group');
                });
            });
            syncChatScopeUi();
        }
        document.querySelectorAll('.chat-filter-pill[data-chat-filter]').forEach((btn) => {
            btn.addEventListener('click', () => {
                haptic(8);
                chatFilterKind = btn.getAttribute('data-chat-filter') || 'all';
                document.querySelectorAll('.chat-filter-pill[data-chat-filter]').forEach((b) => {
                    b.classList.toggle('active', b === btn);
                });
                refreshTransferNotes();
            });
        });
        if (btnChatClearAll) {
            btnChatClearAll.addEventListener('click', () => {
                haptic(10);
                const now = Date.now();
                if (now <= chatClearArmedUntil) {
                    chatClearArmedUntil = 0;
                    deleteOrRecallChatNote('', 'clearAll');
                } else {
                    chatClearArmedUntil = now + 4000;
                    const tabName = chatScope === 'pc' ? 'Riêng PC chính' : 'Nhóm chung';
                    showConnectionToast(`⚠️ Bấm lại "Xóa lịch sử" trong 4s để xóa tab ${tabName}!`);
                }
            });
        }
        const btnTransferChatFile = document.getElementById('btn-transfer-chat-file');
        let keepModalOnUpload = false;
        if (btnTransferChatFile) {
            btnTransferChatFile.addEventListener('click', () => {
                keepModalOnUpload = true;
                inpPhoneUpload.value = '';
                inpPhoneUpload.click();
                haptic(12);
            });
        }
        const emojiStrip = document.getElementById('transfer-emoji-strip');
        const btnEmojiToggle = document.getElementById('btn-transfer-emoji-toggle');
        if (btnEmojiToggle && emojiStrip) {
            btnEmojiToggle.addEventListener('click', () => {
                haptic(8);
                emojiStrip.hidden = !emojiStrip.hidden;
            });
            emojiStrip.querySelectorAll('.emoji-chip').forEach((chip) => {
                chip.addEventListener('click', () => {
                    haptic(8);
                    const emo = chip.getAttribute('data-emoji') || chip.textContent || '';
                    if (inpTransferNote && emo) {
                        inpTransferNote.value = (inpTransferNote.value || '') + emo;
                        inpTransferNote.focus();
                    }
                });
            });
        }
        if (btnTransferSendNote) {
            btnTransferSendNote.addEventListener('click', sendTransferNote);
        }
        if (inpTransferNote) {
            inpTransferNote.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    sendTransferNote();
                }
            });
        }
        inpPhoneUpload.addEventListener('change', async () => {
            const files = inpPhoneUpload.files;
            if (!files || !files.length) return;
            const targetScope = chatScope === 'pc' ? 'pc' : 'group';
            const fd = new FormData();
            fd.append('copyClipboard', '1');
            fd.append('scope', targetScope);
            for (let i = 0; i < files.length; i++) {
                fd.append('file', files[i], files[i].name);
            }
            const stayOpen = keepModalOnUpload;
            keepModalOnUpload = false;
            if (!stayOpen) closeTransferModal();
            showConnectionToast(targetScope === 'pc'
                ? `🔒 Đang gửi riêng ${files.length} tệp lên PC chính...`
                : `📤 Đang gửi ${files.length} tệp vào Nhóm chung...`);
            try {
                const resp = await fetch('/api/transfer/upload', { method: 'POST', body: fd });
                const res = await resp.json().catch(() => ({}));
                if (resp.ok && res.ok) {
                    const names = (res.files || []).map(f => f.name).join(', ');
                    const clipMsg = res.copiedClipboard ? ' · Đã Copy ảnh (Ctrl+V trên PC)!' : '';
                    const dstPrefix = targetScope === 'pc' ? '🔒 Đã gửi riêng lên PC chính: ' : '🌐 Đã gửi vào Nhóm chung: ';
                    showConnectionToast(`${dstPrefix}${names}${clipMsg}`);
                    refreshTransferNotes();
                    haptic([14, 24]);
                } else {
                    showConnectionToast('⚠️ Lỗi gửi file: ' + (res.error || resp.status));
                }
            } catch (err) {
                showConnectionToast('⚠️ Không gửi được file tới PC');
            } finally {
                inpPhoneUpload.value = '';
            }
        });
    }

    // ====================================================
    // TRACKPAD TOP-LEFT CURSOR LOUPE (MAGNIFIER POP-OUT)
    // ====================================================
    const tpLoupeWrap = document.getElementById('tp-loupe-wrap');
    const tpLoupeBtn = document.getElementById('tp-loupe-btn');
    const tpLoupePop = document.getElementById('tp-loupe-pop');
    const tpLoupeHdr = document.getElementById('tp-loupe-hdr');
    const tpLoupeImg = document.getElementById('tp-loupe-img');
    const tpLoupeWait = document.getElementById('tp-loupe-wait');
    const tpLoupeCoords = document.getElementById('tp-loupe-coords');
    const tpLoupeCross = document.getElementById('tp-loupe-crosshair');
    const tpLoupeZoomBtn = document.getElementById('tp-loupe-zoom');
    let tpLoupeOpen = false;
    const tpLoupeZoomSteps = [1.5, 2.5, 1.0];
    let tpLoupeZoomIdx = 0;
    let tpLoupeUserCorner = 'pos-tl'; // user's preferred corner

    function applyLoupeCorner(cornerCls) {
        if (!tpLoupePop) return;
        tpLoupePop.classList.remove('pos-tl', 'pos-tr', 'pos-bl', 'pos-br');
        tpLoupePop.classList.add(cornerCls || 'pos-tl');
    }

    function syncLoupeAutoDodge() {
        if (!tpLoupePop) return;
        const inpOpen = !!(cadInputDrawer && cadInputDrawer.classList.contains('open'));
        const numOpen = !!(cadNumpadDrawer && cadNumpadDrawer.classList.contains('open'));
        tpLoupePop.classList.toggle('mini', numOpen);
        if (inpOpen) {
            // Input drawer slides from top (or bottom if configured) -> dodge to opposite vertical edge
            const inpPos = (getTpUiCfg().tpInputPos || 'top');
            if (inpPos === 'bottom') {
                applyLoupeCorner(tpLoupeUserCorner.endsWith('r') ? 'pos-tr' : 'pos-tl');
            } else {
                applyLoupeCorner(tpLoupeUserCorner.endsWith('r') ? 'pos-br' : 'pos-bl');
            }
        } else if (numOpen) {
            applyLoupeCorner('pos-bl');
        } else {
            applyLoupeCorner(tpLoupeUserCorner);
        }
    }

    function setTpLoupeOpen(open) {
        tpLoupeOpen = !!open;
        if (tpLoupeWrap) tpLoupeWrap.classList.toggle('open', tpLoupeOpen);
        if (tpLoupePop) {
            tpLoupePop.classList.toggle('open', tpLoupeOpen);
            tpLoupePop.setAttribute('aria-hidden', tpLoupeOpen ? 'false' : 'true');
        }
        if (tpLoupeOpen) syncLoupeAutoDodge();
        const z = tpLoupeZoomSteps[tpLoupeZoomIdx] || 1.5;
        sendJson({ type: 'loupe_subscribe', enabled: tpLoupeOpen, zoom: z });
    }

    // Draggable PiP by header bar with magnetic 4-corner snap
    if (tpLoupeHdr && tpLoupePop) {
        let lpDrag = null;
        tpLoupeHdr.addEventListener('pointerdown', (e) => {
            if (e.target.closest('button')) return;
            e.stopPropagation();
            if (e.cancelable) e.preventDefault();
            tpLoupeHdr.setPointerCapture(e.pointerId);
            lpDrag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, dx: 0, dy: 0 };
            tpLoupePop.classList.add('dragging');
        });
        tpLoupeHdr.addEventListener('pointermove', (e) => {
            if (!lpDrag || lpDrag.id !== e.pointerId) return;
            e.stopPropagation();
            lpDrag.dx = e.clientX - lpDrag.sx;
            lpDrag.dy = e.clientY - lpDrag.sy;
            tpLoupePop.style.transform = `translate3d(${lpDrag.dx}px, ${lpDrag.dy}px, 0)`;
        });
        const endLoupeDrag = (e) => {
            if (!lpDrag || lpDrag.id !== e.pointerId) return;
            e.stopPropagation();
            const surfR = tpSurface ? tpSurface.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
            const popR = tpLoupePop.getBoundingClientRect();
            const cx = popR.left + popR.width * 0.5;
            const cy = popR.top + popR.height * 0.5;
            const isRight = cx > (surfR.left + surfR.width * 0.5);
            const isBottom = cy > (surfR.top + surfR.height * 0.5);
            const snapCorner = isBottom ? (isRight ? 'pos-br' : 'pos-bl') : (isRight ? 'pos-tr' : 'pos-tl');
            tpLoupePop.classList.remove('dragging');
            tpLoupePop.style.transform = '';
            tpLoupeUserCorner = snapCorner;
            applyLoupeCorner(snapCorner);
            lpDrag = null;
            haptic(10);
        };
        tpLoupeHdr.addEventListener('pointerup', endLoupeDrag);
        tpLoupeHdr.addEventListener('pointercancel', endLoupeDrag);
    }

    function handleLoupeFrame(msg) {
        if (!tpLoupeOpen || !msg || !msg.image) return;
        if (tpLoupeImg) {
            tpLoupeImg.src = msg.image;
            tpLoupeImg.style.display = 'block';
        }
        if (tpLoupeWait) tpLoupeWait.style.display = 'none';
        if (tpLoupeCoords && typeof msg.x === 'number' && typeof msg.y === 'number') {
            tpLoupeCoords.textContent = `X:${msg.x}  Y:${msg.y}`;
        }
        if (tpLoupeCross && typeof msg.rx === 'number' && typeof msg.ry === 'number') {
            tpLoupeCross.style.left = (msg.rx * 100).toFixed(2) + '%';
            tpLoupeCross.style.top = (msg.ry * 100).toFixed(2) + '%';
        }
    }

    tpLoupeBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        setTpLoupeOpen(!tpLoupeOpen);
        haptic(12);
    });
    document.getElementById('tp-loupe-close')?.addEventListener('click', (e) => {
        e.stopPropagation();
        setTpLoupeOpen(false);
        haptic(10);
    });
    tpLoupeZoomBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        tpLoupeZoomIdx = (tpLoupeZoomIdx + 1) % tpLoupeZoomSteps.length;
        const z = tpLoupeZoomSteps[tpLoupeZoomIdx];
        tpLoupeZoomBtn.textContent = `${z}×`;
        if (tpLoupeOpen) {
            sendJson({ type: 'loupe_subscribe', enabled: true, zoom: z });
        }
        haptic(10);
    });

    // ====================================================
    // TAB 4: LIVE PC MINI-TOOLBAR / PANEL TOUCH MIRROR
    // ====================================================
    const mirrorScroll = document.getElementById('mirror-scroll');
    const mirrorStage = document.getElementById('mirror-stage');
    const mirrorImg = document.getElementById('mirror-img');
    const mirrorCanvas = document.getElementById('mirror-canvas');
    const mirrorVideo = document.getElementById('mirror-video');
    const mirrorMonList = document.getElementById('mirror-mon-list');
    const mirrorEmpty = document.getElementById('mirror-empty');
    const mirrorPill = document.getElementById('mirror-status-pill');
    const btnMirrorMode = document.getElementById('btn-mirror-mode');
    const btnMirrorAnchor = document.getElementById('btn-mirror-anchor');
    const btnMirrorZoom = document.getElementById('btn-mirror-zoom');
    const mirrorVCursorEl = document.getElementById('mirror-vcursor');
    const mirrorCamHud = document.getElementById('mirror-cam-hud');
    const btnMirrorHudZoom = document.getElementById('btn-mirror-hud-zoom');
    const btnMirrorHudZin = document.getElementById('btn-mirror-hud-zin');
    const btnMirrorHudZout = document.getElementById('btn-mirror-hud-zout');
    const btnMirrorHudLock = document.getElementById('btn-mirror-hud-lock');
    const btnMirrorHudWin = document.getElementById('btn-mirror-hud-win');
    const btnMirrorHudToggle = document.getElementById('btn-mirror-hud-toggle');
    let mirrorCamHudExpanded = false;
    let mirrorCamHudTimer = 0;

    const MIRROR_FINGER_MODE_KEY = 'mt_mirror_finger_mode_v2';
    let mirrorFingerMode = (() => {
        try {
            const v = (typeof localStorage !== 'undefined') ? localStorage.getItem(MIRROR_FINGER_MODE_KEY) : '';
            return (v === 'touch' || v === 'mouse') ? v : 'mouse';
        } catch (_) { return 'mouse'; }
    })(); // 'mouse' (RustDesk trackpad) | 'touch' (direct tap)
    let mirrorTabManuallyRestored = false;
    let mirrorAutoOffloaded = false;
    let mirrorAutoAssignedController = false;
    let mirrorZoom = 1.0;
    let mirrorPanX = 0;
    let mirrorPanY = 0;
    let mirrorBaseW = 0;
    let mirrorBaseH = 0;
    let mirrorNatW = 0;
    let mirrorNatH = 0;
    let mirrorCamInitialized = false;
    let mirrorCamLocked = false;
    const mirrorVCursor = { rx: 0.5, ry: 0.5 };
    const MIRROR_ZOOM_MIN = 0.65;
    const MIRROR_ZOOM_MAX = 6.0;
    let mirrorCurrentMode = 'auto';
    let mirrorMonitorIndex = 1;
    let mirrorTransport = 'binary'; // 'binary' | 'h264'
    let mirrorRenderKind = 'img'; // 'img' | 'canvas' | 'video'
    let mirrorLastRect = null;
    let mirrorLastBlobUrl = '';
    let mirrorBinSeq = 0;
    let mirrorStatsSamples = [];
    let mirrorLiveStatTxt = '';
    let mirrorVideoWs = null;
    let mirrorMse = null;
    let mirrorSourceBuf = null;
    let mirrorVideoQueue = [];
    let mirrorMseUrl = '';
    let mirrorVideoLastCatchupAt = 0;
    let mirrorVideoLastTrimAt = 0;
    // Watchdog chống đứng hình cho luồng H.264 (fMP4/MSE): phát hiện video không tiến
    // dù vẫn nhận byte -> khởi động lại stream, quá ngưỡng thì tự lùi về Binary 60 FPS.
    const MIRROR_VIDEO_MAX_QUEUE = 24;
    const MIRROR_VIDEO_STALL_MS = 4500;
    const MIRROR_VIDEO_NO_DATA_MS = 8000;
    let mirrorVideoWatchdogTimer = 0;
    let mirrorVideoLastDataAt = 0;
    let mirrorVideoWatchLastAt = 0;
    let mirrorVideoWatchLastTime = -1;
    let mirrorVideoWatchLastEnd = -1;
    let mirrorVideoRecoverCount = 0;
    const MIRROR_ADAPTIVE_KEY = 'mt_mirror_adaptive_quality_v1';
    let mirrorAdaptiveEnabled = (() => {
        try { return localStorage.getItem(MIRROR_ADAPTIVE_KEY) !== '0'; } catch (_) { return true; }
    })();
    let mirrorAdaptiveLevel = 0;
    let mirrorAdaptiveBadTicks = 0;
    let mirrorAdaptiveGoodTicks = 0;
    let mirrorAdaptivePendingLevel = null;
    let mirrorAdaptiveLastChangeAt = 0;
    const MIRROR_ROLE_KEY = 'mt_mirror_role_v1';
    let mirrorRole = (() => {
        try {
            const v = (typeof localStorage !== 'undefined') ? localStorage.getItem(MIRROR_ROLE_KEY) : '';
            return (v === 'display' || v === 'controller' || v === 'solo') ? v : 'solo';
        } catch (_) { return 'solo'; }
    })();
    let mirrorSoloPadOpen = false;
    let mirrorSoloKbOpen = false;
    let mirrorCtrlKbOpen = true;
    let mirrorDisplayHudTimer = 0;
    let mirrorSuggestedRole = '';
    let mirrorHintDismissed = false;
    let mirrorLastComboState = null;

    function getMirrorDeviceMeta() {
        const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
        const plat = (typeof navigator !== 'undefined' && navigator.platform) ? navigator.platform : '';
        const mtp = (typeof navigator !== 'undefined' && Number(navigator.maxTouchPoints || 0)) || 0;
        const sw = (typeof screen !== 'undefined' && screen.width) ? Number(screen.width) : 0;
        const sh = (typeof screen !== 'undefined' && screen.height) ? Number(screen.height) : 0;
        const minDim = (sw > 0 && sh > 0) ? Math.min(sw, sh) : 0;
        const isIpad = /iPad/i.test(ua) || ((plat === 'MacIntel' || /Macintosh/i.test(ua)) && mtp > 1);
        const isTablet = isIpad || /Tablet|PlayBook/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) || minDim >= 680;
        const deviceKind = isTablet ? 'tablet' : 'phone';
        let deviceName = 'Thiết bị';
        if (isIpad) deviceName = 'iPad';
        else if (isTablet) deviceName = 'Tablet';
        else if (/iPhone/i.test(ua)) deviceName = 'iPhone';
        else if (/Android/i.test(ua)) deviceName = 'Điện thoại Android';
        return { deviceKind, deviceName };
    }

    let mirrorLastAnnouncedKey = '';
    function announceMirrorRole(force) {
        if (force) mirrorLastAnnouncedKey = '';
        if (typeof sendJson !== 'function' || !isConnected) return;
        const meta = getMirrorDeviceMeta();
        const viewing = (typeof isMirrorTabActive === 'function' ? isMirrorTabActive() : false) && mirrorRole !== 'controller';
        const key = `${mirrorRole}|${viewing ? 1 : 0}|${meta.deviceKind}|${meta.deviceName}`;
        if (!force && key === mirrorLastAnnouncedKey) return;
        mirrorLastAnnouncedKey = key;
        sendJson({
            type: 'mirror_role',
            role: mirrorRole,
            deviceName: meta.deviceName,
            deviceKind: meta.deviceKind,
            viewing,
        });
    }

    function syncMirrorSoloDocksVisibility() {
        const ctrlDeck = document.getElementById('mirror-controller-deck');
        const miniDock = document.getElementById('mirror-mini-pad-dock');
        const kbDock = document.getElementById('mirror-kb-dock');
        const btnPad = document.getElementById('btn-mirror-pad-toggle');
        const btnKb = document.getElementById('btn-mirror-kb-toggle');
        const btnCtrlKb = document.getElementById('btn-mirror-ctrl-kb');
        if (ctrlDeck) ctrlDeck.style.display = (mirrorRole === 'controller') ? 'flex' : 'none';
        if (mirrorRole === 'controller') {
            if (miniDock) miniDock.style.display = 'none';
            if (kbDock) kbDock.style.display = mirrorCtrlKbOpen ? 'flex' : 'none';
        } else if (mirrorRole === 'display') {
            if (miniDock) miniDock.style.display = 'none';
            if (kbDock) kbDock.style.display = 'none';
        } else {
            if (miniDock) miniDock.style.display = mirrorSoloPadOpen ? 'flex' : 'none';
            if (kbDock) kbDock.style.display = mirrorSoloKbOpen ? 'flex' : 'none';
        }
        if (btnPad) btnPad.classList.toggle('active-on', mirrorSoloPadOpen && mirrorRole === 'solo');
        if (btnKb) btnKb.classList.toggle('active-on', mirrorSoloKbOpen && mirrorRole === 'solo');
        if (btnCtrlKb) btnCtrlKb.classList.toggle('active-on', mirrorCtrlKbOpen && mirrorRole === 'controller');
    }

    function pingMirrorDisplayHud() {
        const hud = document.getElementById('mirror-display-hud');
        if (!hud) return;
        hud.classList.remove('dimmed');
        clearTimeout(mirrorDisplayHudTimer);
        if (mirrorRole === 'display') {
            mirrorDisplayHudTimer = setTimeout(() => {
                if (mirrorRole === 'display') hud.classList.add('dimmed');
            }, 3000);
        }
    }

    function setMirrorRole(nextRole, opts) {
        const r = (nextRole === 'display' || nextRole === 'controller') ? nextRole : 'solo';
        const prev = mirrorRole;
        mirrorRole = r;
        if (!(opts && opts.skipPersist)) {
            try {
                if (typeof localStorage !== 'undefined') localStorage.setItem(MIRROR_ROLE_KEY, r);
            } catch (_) {}
        }

        const wrapEl = document.getElementById('mirror-wrap');
        if (wrapEl) {
            wrapEl.classList.toggle('role-display', r === 'display');
            wrapEl.classList.toggle('role-controller', r === 'controller');
            if (r !== 'solo') wrapEl.classList.remove('immersive');
        }
        document.querySelectorAll('#mirror-role-seg .mirror-role-btn').forEach((b) => {
            b.classList.toggle('active', b.getAttribute('data-mirror-role') === r);
        });
        const hintEl = document.getElementById('mirror-combo-hint');
        if (hintEl) hintEl.style.display = 'none';

        syncMirrorSoloDocksVisibility();
        announceMirrorRole();

        if (r === 'controller') {
            deactivateMirrorSubscription();
            if (mirrorPill) mirrorPill.textContent = '0% Video';
        } else if (isMirrorTabActive() && isConnected) {
            activateMirrorSubscription();
        }

        if (r === 'display') {
            pingMirrorDisplayHud();
        } else {
            clearTimeout(mirrorDisplayHudTimer);
        }
        if (r !== 'controller' && typeof applyMirrorZoom === 'function') {
            setTimeout(() => { try { applyMirrorZoom(); } catch (_) {} }, 50);
        }
        if (!(opts && opts.silent) && prev !== r && typeof showConnectionToast === 'function') {
            if (r === 'display') showConnectionToast('🖥️ Chế độ Màn chiếu (Tablet) — Sẵn sàng nhận thao tác từ ĐT');
            else if (r === 'controller') showConnectionToast('🖱️⌨️ Chế độ Chuột & Phím (0% Video) — Nhường trọn tốc độ cho Tablet');
            else showConnectionToast('📱 Chế độ 2-in-1 — Xem màn & điều khiển trực tiếp');
        }
        if (mirrorLastComboState) handleMirrorComboState(mirrorLastComboState);
    }

    function handleMirrorComboState(st) {
        if (!st || typeof st !== 'object') return;
        mirrorLastComboState = st;
        const displays = Array.isArray(st.displays) ? st.displays : [];
        const controllers = Array.isArray(st.controllers) ? st.controllers : [];
        const comboActive = !!(displays.length && controllers.length);

        const badgeEl = document.getElementById('mirror-combo-badge');
        if (badgeEl) {
            if (comboActive) {
                badgeEl.style.display = 'inline-flex';
                badgeEl.textContent = `🔗 ${displays.length} Màn + ${controllers.length} ĐK`;
            } else if (displays.length || controllers.length) {
                badgeEl.style.display = 'inline-flex';
                badgeEl.textContent = displays.length ? `🖥️ ${displays.length} Màn chiếu` : `🖱️ ${controllers.length} ĐK`;
            } else {
                badgeEl.style.display = 'none';
            }
        }

        const ctrlPartnerEl = document.getElementById('mirror-ctrl-partner-txt');
        if (ctrlPartnerEl) {
            if (displays.length) {
                const names = displays.map((d) => d.name || 'Tablet').slice(0, 2).join(', ');
                ctrlPartnerEl.textContent = `🔗 Đang chiếu trên ${names} · ĐT chỉ gửi Chuột & Phím (0% Video)`;
            } else {
                ctrlPartnerEl.textContent = '🖱️⌨️ Đang điều khiển PC trực tiếp (0% băng thông Video)';
            }
        }

        const dispHudTxt = document.getElementById('mirror-display-hud-txt');
        if (dispHudTxt) {
            if (controllers.length) {
                const names = controllers.map((c) => c.name || 'ĐT').slice(0, 2).join(', ');
                dispHudTxt.textContent = `🔗 Đang nhận Chuột & Phím từ: ${names}`;
            } else {
                dispHudTxt.textContent = '🖥️ Chế độ Màn chiếu · Mở Menu PC trên ĐT chọn Chuột+Phím để ghép';
            }
        }

        // Smart Phone Auto-Offload when Tablet is displaying Menu PC
        const meta = getMirrorDeviceMeta();
        const remoteDisplayActive = (displays.length > 0 && mirrorRole !== 'display' && meta.deviceKind === 'phone');
        const mirrorTabBtn = document.querySelector('.tab-btn[data-tab="tab-mirror"]');
        let remotePill = document.getElementById('mt-remote-display-pill');

        if (remoteDisplayActive && !mirrorTabManuallyRestored) {
            if (!mirrorAutoOffloaded) {
                mirrorAutoOffloaded = true;
                if (typeof showConnectionToast === 'function') {
                    showConnectionToast(`🖥️ ${displays[0].name || 'Tablet'} đang chiếu Menu PC — ĐT tự tắt Menu PC để tập trung điều khiển!`);
                }
            }
            if (mirrorTabBtn) mirrorTabBtn.classList.add('mirror-tab-offloaded');
            if (mirrorRole !== 'controller') {
                mirrorAutoAssignedController = true;
                setMirrorRole('controller', { silent: true, skipPersist: true });
            } else {
                deactivateMirrorSubscription();
            }
            if (isMirrorTabActive()) {
                document.querySelector('.tab-btn[data-tab="tab-trackpad"]')?.click();
            }
            if (!remotePill && typeof document !== 'undefined') {
                const hdr = document.querySelector('body > header');
                if (hdr) {
                    remotePill = document.createElement('button');
                    remotePill.type = 'button';
                    remotePill.id = 'mt-remote-display-pill';
                    remotePill.className = 'mt-remote-display-pill';
                    remotePill.title = 'Tablet đang chiếu Menu PC · Bấm để bật lại Menu PC Phản chiếu';
                    remotePill.addEventListener('click', (e) => {
                        e.stopPropagation();
                        mirrorTabManuallyRestored = true;
                        mirrorAutoOffloaded = false;
                        document.querySelector('.tab-btn[data-tab="tab-mirror"]')?.classList.remove('mirror-tab-offloaded');
                        if (remotePill) remotePill.style.display = 'none';
                        if (mirrorAutoAssignedController || mirrorRole === 'controller') {
                            mirrorAutoAssignedController = false;
                            setMirrorRole('solo', { silent: true });
                        }
                        document.querySelector('.tab-btn[data-tab="tab-mirror"]')?.click();
                        haptic(12);
                    });
                    const stPill = hdr.querySelector('.status-pill');
                    if (stPill && stPill.nextSibling) hdr.insertBefore(remotePill, stPill.nextSibling);
                    else hdr.appendChild(remotePill);
                }
            }
            if (remotePill) {
                remotePill.textContent = `🖥️ ${displays[0].name || 'Tablet'} · Phản chiếu lại`;
                remotePill.style.display = 'inline-flex';
            }
        } else {
            if (!displays.length) {
                mirrorTabManuallyRestored = false;
                if (mirrorAutoOffloaded) {
                    mirrorAutoOffloaded = false;
                    if (mirrorTabBtn) mirrorTabBtn.classList.remove('mirror-tab-offloaded');
                }
                if (mirrorAutoAssignedController && mirrorRole === 'controller') {
                    mirrorAutoAssignedController = false;
                    setMirrorRole('solo', { silent: true, skipPersist: true });
                }
            }
            if (remotePill && !remoteDisplayActive) remotePill.style.display = 'none';
        }

        // Smart 1-tap combo suggestion when a partner device joins while in solo
        const hintEl = document.getElementById('mirror-combo-hint');
        const hintTxtEl = document.getElementById('mirror-combo-hint-txt');
        const acceptBtn = document.getElementById('btn-mirror-combo-accept');
        if (hintEl && hintTxtEl && acceptBtn && !mirrorHintDismissed && mirrorRole === 'solo' && !mirrorAutoOffloaded) {
            if (displays.length > 0 && meta.deviceKind === 'phone') {
                mirrorSuggestedRole = 'controller';
                hintTxtEl.textContent = `🔗 ${displays[0].name || 'Tablet'} đang làm Màn chiếu — dùng máy này làm Chuột & Phím?`;
                acceptBtn.textContent = '🖱️⌨️ Ghép ngay';
                hintEl.style.display = 'flex';
            } else if (controllers.length > 0 && meta.deviceKind === 'tablet') {
                mirrorSuggestedRole = 'display';
                hintTxtEl.textContent = `🔗 ${controllers[0].name || 'Điện thoại'} đang điều khiển — bật máy này làm Màn chiếu?`;
                acceptBtn.textContent = '🖥️ Bật Màn chiếu';
                hintEl.style.display = 'flex';
            } else {
                hintEl.style.display = 'none';
            }
        } else if (hintEl) {
            hintEl.style.display = 'none';
        }
    }

    function getActiveMirrorNatSize() {
        if (mirrorRenderKind === 'video' && mirrorVideo) {
            return {
                nw: Number(mirrorVideo.videoWidth || mirrorNatW || 0),
                nh: Number(mirrorVideo.videoHeight || mirrorNatH || 0),
            };
        }
        if (mirrorRenderKind === 'canvas' && mirrorCanvas) {
            return {
                nw: Number(mirrorCanvas.width || mirrorNatW || 0),
                nh: Number(mirrorCanvas.height || mirrorNatH || 0),
            };
        }
        return {
            nw: Number((mirrorImg && mirrorImg.naturalWidth) || mirrorNatW || 0),
            nh: Number((mirrorImg && mirrorImg.naturalHeight) || mirrorNatH || 0),
        };
    }

    function isMirrorVisible() {
        const iOk = !!(mirrorImg && mirrorImg.style.display !== 'none');
        const cOk = !!(mirrorCanvas && mirrorCanvas.style.display !== 'none');
        const vOk = !!(mirrorVideo && mirrorVideo.style.display !== 'none');
        return iOk || cOk || vOk;
    }

    function setMirrorActiveSurface(kind) {
        mirrorRenderKind = kind;
        if (mirrorImg) mirrorImg.style.display = kind === 'img' ? 'block' : 'none';
        if (mirrorCanvas) mirrorCanvas.style.display = kind === 'canvas' ? 'block' : 'none';
        if (mirrorVideo) mirrorVideo.style.display = kind === 'video' ? 'block' : 'none';
    }

    function recordMirrorStats(bytesLen, tag) {
        const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        mirrorStatsSamples.push({ t: now, b: Number(bytesLen) || 0 });
        while (mirrorStatsSamples.length && (now - mirrorStatsSamples[0].t) > 3000) {
            mirrorStatsSamples.shift();
        }
        if (mirrorStatsSamples.length >= 2) {
            const spanS = Math.max(0.25, (now - mirrorStatsSamples[0].t) / 1000);
            const fps = Math.round(mirrorStatsSamples.length / spanS);
            const sumB = mirrorStatsSamples.reduce((a, x) => a + x.b, 0);
            const kbps = Math.round(sumB / 1024 / spanS);
            mirrorLiveStatTxt = `${fps} FPS · ${kbps} KB/s · ${tag}`;
        } else {
            mirrorLiveStatTxt = tag;
        }
    }

    function isMirrorTabActive() {
        const pane = document.getElementById('tab-mirror');
        return !!(pane && pane.classList.contains('active'));
    }

    function updateMirrorSourceLabel(mode, src, title, w, h) {
        const modeNames = { auto: 'Tự động', monitor: 'Màn PC', window: 'Ghim cửa sổ', cursor: 'Quanh chuột', pinned: 'Vùng ghim', left_panel: 'Panel trái', display: 'Toàn màn', region: 'Vùng chọn' };
        const srcNames = { monitor: 'Màn PC', window: 'Cửa sổ ghim', popup: 'Popup/Toolbar', panel: 'Panel lệnh', cursor: 'Quanh chuột', pinned: 'Vùng ghim', left_panel: 'Panel trái', fallback: 'Khung chính' };
        if (btnMirrorMode) btnMirrorMode.innerHTML = `<svg class="mt-ic" aria-hidden="true"><use href="#ic-sparkles"></use></svg><span>${modeNames[mode] || mode}</span>`;
        if (mirrorPill) {
            const sTxt = srcNames[src] || src || 'Sẵn sàng';
            const dimTxt = (w && h) ? ` · ${w}×${h}` : '';
            const statTxt = mirrorLiveStatTxt ? ` · ${mirrorLiveStatTxt}` : '';
            const tTxt = title ? ` · ${title}` : '';
            mirrorPill.textContent = `${sTxt}${dimTxt}${statTxt}${tTxt}`;
        }
    }

    const MIRROR_ADAPTIVE_PROFILES = [
        { fps: 45, maxWidth: 1440, bitrateKbps: 5000 },
        { fps: 30, maxWidth: 1280, bitrateKbps: 3200 },
        { fps: 20, maxWidth: 960, bitrateKbps: 2000 },
        { fps: 15, maxWidth: 800, bitrateKbps: 1200 },
    ];
    const btnMirrorAdaptive = document.getElementById('btn-mirror-adaptive');
    function renderMirrorAdaptiveButton() {
        if (!btnMirrorAdaptive) return;
        btnMirrorAdaptive.innerHTML = `<svg class="mt-ic" aria-hidden="true"><use href="#ic-sliders"></use></svg><span>${mirrorAdaptiveEnabled ? `Auto ${mirrorAdaptiveLevel + 1}/4` : 'Auto'}</span>`;
        btnMirrorAdaptive.classList.toggle('active-on', mirrorAdaptiveEnabled);
        btnMirrorAdaptive.title = mirrorAdaptiveEnabled
            ? 'Tự cân bằng FPS, độ phân giải và bitrate H.264 theo đường truyền · chạm để tắt'
            : 'Đang dùng chất lượng thủ công · chạm để bật tự cân bằng H.264';
        btnMirrorAdaptive.setAttribute('aria-pressed', mirrorAdaptiveEnabled ? 'true' : 'false');
    }
    function setMirrorAdaptiveEnabled(enabled, silent = false) {
        mirrorAdaptiveEnabled = !!enabled;
        mirrorAdaptiveBadTicks = 0;
        mirrorAdaptiveGoodTicks = 0;
        try { localStorage.setItem(MIRROR_ADAPTIVE_KEY, mirrorAdaptiveEnabled ? '1' : '0'); } catch (_) {}
        renderMirrorAdaptiveButton();
        if (!silent && typeof showConnectionToast === 'function') {
            showConnectionToast(mirrorAdaptiveEnabled
                ? '⚙ Tự cân bằng chất lượng phản chiếu đã bật'
                : '⚙ Đã tắt tự cân bằng · dùng chất lượng thủ công');
        }
    }
    function syncMirrorAdaptiveConfig(mc) {
        if (!mc || typeof mc !== 'object') return;
        if (String(mc.transport || '').toLowerCase() !== 'h264') {
            if (mirrorAdaptivePendingLevel !== null) {
                mirrorAdaptivePendingLevel = null;
                setMirrorAdaptiveEnabled(false, true);
                if (typeof showConnectionToast === 'function') showConnectionToast('⚠ PC server chưa hỗ trợ tự cân bằng chất lượng');
            }
            return;
        }
        const serverLevel = Number(mc.adaptiveQualityLevel);
        if (Number.isInteger(serverLevel) && serverLevel >= 0 && serverLevel < MIRROR_ADAPTIVE_PROFILES.length) {
            mirrorAdaptiveLevel = serverLevel;
            if (mirrorAdaptivePendingLevel !== null) mirrorAdaptivePendingLevel = null;
        } else {
            const fps = Number(mc.fps || 0);
            const width = Number(mc.maxWidth || 0);
            const bitrate = Number(mc.bitrateKbps || 0);
            if (fps && (fps <= 16 || (width && width <= 800) || (bitrate && bitrate <= 1300))) mirrorAdaptiveLevel = 3;
            else if (fps && (fps <= 21 || (width && width <= 960) || (bitrate && bitrate <= 2100))) mirrorAdaptiveLevel = 2;
            else if (fps && (fps <= 31 || (width && width <= 1280) || (bitrate && bitrate <= 3300))) mirrorAdaptiveLevel = 1;
            else if (fps || width || bitrate) mirrorAdaptiveLevel = 0;
            if (mirrorAdaptivePendingLevel !== null) {
                const requested = MIRROR_ADAPTIVE_PROFILES[mirrorAdaptivePendingLevel];
                const echoed = fps === requested.fps && width === requested.maxWidth && bitrate === requested.bitrateKbps;
                mirrorAdaptivePendingLevel = null;
                if (!echoed) {
                    setMirrorAdaptiveEnabled(false, true);
                    if (typeof showConnectionToast === 'function') {
                        showConnectionToast('⚠ Cần cập nhật PC server để bật tự cân bằng chất lượng');
                    }
                }
            }
        }
        renderMirrorAdaptiveButton();
    }
    function requestMirrorAdaptiveLevel(level) {
        const nextLevel = Math.max(0, Math.min(MIRROR_ADAPTIVE_PROFILES.length - 1, Number(level) | 0));
        if (!isConnected || mirrorTransport !== 'h264' || nextLevel === mirrorAdaptiveLevel || mirrorAdaptivePendingLevel !== null) return;
        mirrorAdaptivePendingLevel = nextLevel;
        mirrorAdaptiveLastChangeAt = Date.now();
        mirrorAdaptiveBadTicks = 0;
        mirrorAdaptiveGoodTicks = 0;
        sendJson({ type: 'mirror_control', op: 'set_adaptive_quality', level: nextLevel });
        setTimeout(() => {
            if (mirrorAdaptivePendingLevel !== nextLevel) return;
            mirrorAdaptivePendingLevel = null;
            setMirrorAdaptiveEnabled(false, true);
            renderMirrorAdaptiveButton();
            if (typeof showConnectionToast === 'function') {
                showConnectionToast('⚠ PC server chưa hỗ trợ tự cân bằng · cập nhật server rồi thử lại');
            }
        }, 3500);
    }
    function runMirrorAdaptiveCheck() {
        if (!mirrorAdaptiveEnabled || !isConnected || mirrorTransport !== 'h264' || !isMirrorTabActive() || mirrorAdaptivePendingLevel !== null || !mirrorVideo) return;
        const profile = MIRROR_ADAPTIVE_PROFILES[mirrorAdaptiveLevel] || MIRROR_ADAPTIVE_PROFILES[0];
        const now = performance.now();
        let ahead = 0;
        try {
            const ranges = mirrorVideo.buffered;
            if (ranges && ranges.length) ahead = Math.max(0, ranges.end(ranges.length - 1) - mirrorVideo.currentTime);
        } catch (_) {}
        const recent = mirrorStatsSamples.filter(sample => now - sample.t <= 2600);
        const sampleSpan = recent.length > 1 ? (recent[recent.length - 1].t - recent[0].t) / 1000 : 0;
        const hasRate = sampleSpan >= 1.1;
        const receivedFps = hasRate ? recent.length / sampleSpan : 0;
        const slowArrival = hasRate && receivedFps < profile.fps * 0.55;
        const overloaded = mirrorVideoQueue.length >= 6 || ahead >= 1.2 || slowArrival;
        const healthy = mirrorVideoQueue.length <= 1 && ahead < 0.48 && (!hasRate || receivedFps >= profile.fps * 0.72);
        if (overloaded) {
            mirrorAdaptiveBadTicks++;
            mirrorAdaptiveGoodTicks = 0;
        } else if (healthy) {
            mirrorAdaptiveGoodTicks++;
            mirrorAdaptiveBadTicks = Math.max(0, mirrorAdaptiveBadTicks - 1);
        } else {
            mirrorAdaptiveBadTicks = Math.max(0, mirrorAdaptiveBadTicks - 1);
            mirrorAdaptiveGoodTicks = 0;
        }
        if (Date.now() - mirrorAdaptiveLastChangeAt < 5000) return;
        if (mirrorAdaptiveBadTicks >= 2 && mirrorAdaptiveLevel < MIRROR_ADAPTIVE_PROFILES.length - 1) {
            requestMirrorAdaptiveLevel(mirrorAdaptiveLevel + 1);
            if (typeof showConnectionToast === 'function') showConnectionToast('⚙ Đường truyền/giải mã chậm · đang giảm tải phản chiếu');
        } else if (mirrorAdaptiveGoodTicks >= 8 && mirrorAdaptiveLevel > 0) {
            requestMirrorAdaptiveLevel(mirrorAdaptiveLevel - 1);
            if (typeof showConnectionToast === 'function') showConnectionToast('⚙ Kết nối ổn định · đang tăng lại độ nét');
        }
    }
    renderMirrorAdaptiveButton();

    function stopMirrorVideoWatchdog() {
        if (mirrorVideoWatchdogTimer) {
            clearInterval(mirrorVideoWatchdogTimer);
            mirrorVideoWatchdogTimer = 0;
        }
        mirrorVideoWatchLastAt = 0;
        mirrorVideoWatchLastTime = -1;
        mirrorVideoWatchLastEnd = -1;
    }

    function fallbackMirrorToBinary(reason) {
        stopMirrorVideoStream();
        mirrorTransport = 'binary';
        mirrorVideoRecoverCount = 0;
        try {
            const qb = document.getElementById('btn-mirror-quality');
            if (qb) {
                qb.innerHTML = '<svg class="mt-ic" aria-hidden="true"><use href="#ic-zap"></use></svg><span>60FPS</span>';
                qb.classList.remove('accent');
            }
            if (typeof mirrorSharpIdx !== 'undefined') mirrorSharpIdx = 0;
        } catch (_) {}
        if (typeof sendJson === 'function' && isConnected) {
            sendJson({ type: 'mirror_control', op: 'set_transport', transport: 'binary' });
            sendJson({ type: 'mirror_subscribe', enabled: true, binary: true });
        }
        if (typeof showConnectionToast === 'function') showConnectionToast(reason || '⚠️ Luồng H.264 bị đứng — đã tự chuyển về Binary 60 FPS');
    }

    function startMirrorVideoWatchdog() {
        if (mirrorVideoWatchdogTimer) clearInterval(mirrorVideoWatchdogTimer);
        mirrorVideoWatchdogTimer = setInterval(() => {
            try {
                if (mirrorTransport !== 'h264' || !isMirrorTabActive() || mirrorRole === 'controller' || !mirrorVideo) return;
                if (!mirrorVideoWs || mirrorVideoWs.readyState === 2 || mirrorVideoWs.readyState === 3) return;
                const now = performance.now();
                const ct = Number(mirrorVideo.currentTime || 0);
                let bEnd = 0;
                try {
                    const br = mirrorVideo.buffered;
                    if (br && br.length) bEnd = br.end(br.length - 1);
                } catch (_) {}
                const progressed = (ct > mirrorVideoWatchLastTime + 0.04) || (bEnd > mirrorVideoWatchLastEnd + 0.04);
                if (mirrorVideoWatchLastAt <= 0 || progressed) {
                    mirrorVideoWatchLastAt = now;
                    mirrorVideoWatchLastTime = ct;
                    mirrorVideoWatchLastEnd = bEnd;
                    if (progressed && now - mirrorVideoLastDataAt < 1500) mirrorVideoRecoverCount = Math.max(0, mirrorVideoRecoverCount - 1);
                    return;
                }
                // Chỉ coi là đứng khi video không tiến và cũng không có dữ liệu mới (hoặc buffer đã đầy mà không phát)
                const quietFor = now - mirrorVideoLastDataAt;
                const stalledFor = now - mirrorVideoWatchLastAt;
                const hardStall = stalledFor >= MIRROR_VIDEO_STALL_MS && (quietFor >= 2200 || bEnd - ct > 0.25 || mirrorVideo.readyState < 2);
                if (!hardStall) return;
                mirrorVideoRecoverCount++;
                mirrorVideoWatchLastAt = now;
                if (mirrorVideoRecoverCount <= 2) {
                    startMirrorVideoStream();
                } else {
                    fallbackMirrorToBinary();
                }
            } catch (_) {}
        }, 1000);
    }

    function stopMirrorVideoStream() {
        stopMirrorVideoWatchdog();
        mirrorVideoQueue = [];
        mirrorVideoLastDataAt = 0;
        if (mirrorVideoWs) {
            try { mirrorVideoWs.onopen = null; mirrorVideoWs.onmessage = null; mirrorVideoWs.onclose = null; mirrorVideoWs.close(); } catch (_) {}
            mirrorVideoWs = null;
        }
        if (mirrorSourceBuf && mirrorMse && mirrorMse.readyState === 'open') {
            try { mirrorMse.endOfStream(); } catch (_) {}
        }
        mirrorSourceBuf = null;
        mirrorMse = null;
        if (mirrorVideo) {
            try { mirrorVideo.pause(); mirrorVideo.removeAttribute('src'); mirrorVideo.load(); } catch (_) {}
        }
        mirrorVideoLastCatchupAt = 0;
        mirrorVideoLastTrimAt = 0;
        if (mirrorMseUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
            try { URL.revokeObjectURL(mirrorMseUrl); } catch (_) {}
            mirrorMseUrl = '';
        }
    }

    function startMirrorVideoStream() {
        const MSE = (typeof window !== 'undefined') ? (window.ManagedMediaSource || window.MediaSource) : null;
        const mime = 'video/mp4; codecs="avc1.42E01E"';
        if (!MSE || typeof MSE.isTypeSupported !== 'function' || !MSE.isTypeSupported(mime) || !mirrorVideo || typeof WebSocket === 'undefined') {
            mirrorTransport = 'binary';
            if (typeof sendJson === 'function' && isConnected) {
                sendJson({ type: 'mirror_control', op: 'set_transport', transport: 'binary' });
                sendJson({ type: 'mirror_subscribe', enabled: true, binary: true });
            }
            if (typeof showConnectionToast === 'function') {
                showConnectionToast('⚡ Trình duyệt này chưa bật MSE H.264 — tự dùng Binary 60 FPS');
            }
            return;
        }
        stopMirrorVideoStream();
        if (typeof sendJson === 'function' && isConnected) {
            sendJson({ type: 'mirror_subscribe', enabled: false });
        }
        try {
            const mse = new MSE();
            mirrorMse = mse;
            mirrorMseUrl = URL.createObjectURL(mse);
            if (mirrorVideo) {
                mirrorVideo.disableRemotePlayback = true;
                mirrorVideo.src = mirrorMseUrl;
            }
            const flushQueue = () => {
                if (!mirrorSourceBuf || mirrorSourceBuf.updating || !mirrorVideoQueue.length) return;
                const next = mirrorVideoQueue.shift();
                try {
                    mirrorSourceBuf.appendBuffer(next);
                } catch (err) {
                    if (err && err.name === 'QuotaExceededError' && mirrorVideo && mirrorVideo.buffered && mirrorVideo.buffered.length) {
                        try {
                            const start = mirrorVideo.buffered.start(0);
                            const end = Math.max(start, mirrorVideo.currentTime - 2.5);
                            if (end > start + 0.25) {
                                mirrorVideoQueue.unshift(next);
                                mirrorSourceBuf.remove(start, end);
                                return;
                            }
                        } catch (_) {}
                    }
                    mirrorVideoQueue.unshift(next);
                }
            };
            mse.addEventListener('sourceopen', () => {
                try {
                    const sb = mse.addSourceBuffer(mime);
                    mirrorSourceBuf = sb;
                    sb.mode = 'segments';
                    sb.addEventListener('updateend', () => {
                        try {
                            if (mirrorVideo && mirrorVideo.buffered && mirrorVideo.buffered.length) {
                                const first = mirrorVideo.buffered.start(0);
                                const bEnd = mirrorVideo.buffered.end(mirrorVideo.buffered.length - 1);
                                const ahead = bEnd - mirrorVideo.currentTime;
                                if (mirrorVideo.paused && ahead > 0.18) mirrorVideo.play().catch(() => {});
                                const now = performance.now();
                                if (ahead > 1.4 && now - mirrorVideoLastCatchupAt > 4000) {
                                    mirrorVideoLastCatchupAt = now;
                                    mirrorVideo.currentTime = Math.max(first, bEnd - 0.32);
                                }
                                if (mirrorVideo.currentTime > 10 && mirrorVideo.currentTime - first > 6 && now - mirrorVideoLastTrimAt > 2000 && !sb.updating) {
                                    mirrorVideoLastTrimAt = now;
                                    sb.remove(first, Math.max(first + 0.25, mirrorVideo.currentTime - 3));
                                    return;
                                }
                            }
                        } catch (_) {}
                        flushQueue();
                    });
                    flushQueue();
                } catch (_) {
                    stopMirrorVideoStream();
                    mirrorTransport = 'binary';
                    if (typeof sendJson === 'function' && isConnected) {
                        sendJson({ type: 'mirror_subscribe', enabled: true, binary: true });
                    }
                }
            });

            const parts = _getPcUrlParts();
            const proto = (parts.protocol === 'https:') ? 'wss:' : 'ws:';
            const host = parts.host || '127.0.0.1:8444';
            const tok = (typeof _getSavedPhoneToken === 'function') ? _getSavedPhoneToken() : '';
            const wsUrl = `${proto}//${host}/ws-mirror-video${tok ? ('?token=' + encodeURIComponent(tok)) : ''}`;
            const vws = new WebSocket(wsUrl);
            vws.binaryType = 'arraybuffer';
            mirrorVideoWs = vws;

            vws.onmessage = (ev) => {
                if (typeof ev.data === 'string') {
                    try {
                        const m = JSON.parse(ev.data);
                        if (m && m.type === 'mirror_cursor' && typeof renderMirrorPcCursor === 'function') {
                            renderMirrorPcCursor(m);
                            return;
                        }
                        if (m && m.type === 'mirror_video_meta') {
                            mirrorLastRect = m.rect || mirrorLastRect;
                            const prevAsp = (mirrorNatW > 0 && mirrorNatH > 0) ? (mirrorNatW / mirrorNatH) : 0;
                            if (m.w > 0) mirrorNatW = Number(m.w);
                            if (m.h > 0) mirrorNatH = Number(m.h);
                            const newAsp = (mirrorNatW > 0 && mirrorNatH > 0) ? (mirrorNatW / mirrorNatH) : 0;
                            if (mirrorEmpty) mirrorEmpty.style.display = 'none';
                            document.getElementById('mirror-live-dot')?.classList.add('live');
                            setMirrorActiveSurface('video');
                            updateMirrorSourceLabel(mirrorCurrentMode, m.source, m.title, m.w, m.h);
                            if (!mirrorCamInitialized || (prevAsp > 0 && newAsp > 0 && Math.abs(newAsp - prevAsp) > 0.12)) {
                                resetMirrorCamera(1.0);
                            }
                        }
                    } catch (_) {}
                    return;
                }
                if (ev.data instanceof ArrayBuffer) {
                    recordMirrorStats(ev.data.byteLength, 'H.264');
                    mirrorVideoLastDataAt = performance.now();
                    if (mirrorEmpty) mirrorEmpty.style.display = 'none';
                    document.getElementById('mirror-live-dot')?.classList.add('live');
                    setMirrorActiveSurface('video');
                    mirrorVideoQueue.push(new Uint8Array(ev.data));
                    if (mirrorVideoQueue.length > MIRROR_VIDEO_MAX_QUEUE) {
                        mirrorVideoQueue.splice(0, mirrorVideoQueue.length - MIRROR_VIDEO_MAX_QUEUE);
                    }
                    flushQueue();
                }
            };
            vws.onclose = () => {
                if (mirrorVideoWs === vws) mirrorVideoWs = null;
                if (mirrorTransport === 'h264' && isConnected && isMirrorTabActive() && mirrorRole !== 'controller') {
                    setTimeout(() => {
                        try {
                            if (mirrorTransport === 'h264' && isConnected && isMirrorTabActive() && mirrorRole !== 'controller' && !mirrorVideoWs) {
                                mirrorVideoRecoverCount++;
                                if (mirrorVideoRecoverCount <= 3) startMirrorVideoStream();
                                else fallbackMirrorToBinary('⚠️ Mất kết nối H.264 — đã tự chuyển về Binary 60 FPS');
                            }
                        } catch (_) {}
                    }, 900);
                }
            };
            mirrorVideoLastDataAt = performance.now();
            startMirrorVideoWatchdog();
        } catch (_) {
            stopMirrorVideoStream();
            mirrorTransport = 'binary';
            if (typeof sendJson === 'function' && isConnected) {
                sendJson({ type: 'mirror_subscribe', enabled: true, binary: true });
            }
        }
    }

    function activateMirrorSubscription() {
        if (typeof window !== 'undefined' && window.MinhThuStandby && typeof window.MinhThuStandby.setMirrorActive === 'function') {
            window.MinhThuStandby.setMirrorActive(isMirrorTabActive());
        }
        if (mirrorRole === 'controller') {
            deactivateMirrorSubscription();
            return;
        }
        if (mirrorTransport === 'h264') {
            startMirrorVideoStream();
        } else {
            stopMirrorVideoStream();
            if (typeof sendJson === 'function' && isConnected) {
                sendJson({ type: 'mirror_subscribe', enabled: true, binary: true });
            }
        }
        if (typeof announceMirrorRole === 'function') announceMirrorRole(false);
    }

    function deactivateMirrorSubscription() {
        if (typeof window !== 'undefined' && window.MinhThuStandby && typeof window.MinhThuStandby.setMirrorActive === 'function') {
            window.MinhThuStandby.setMirrorActive(isMirrorTabActive());
        }
        stopMirrorVideoStream();
        if (typeof sendJson === 'function' && isConnected) {
            sendJson({ type: 'mirror_subscribe', enabled: false });
        }
        if (typeof announceMirrorRole === 'function') announceMirrorRole(false);
    }

    let mirrorPinnedHwnd = 0;
    let mirrorWindowCrop = null;
    let mirrorCropActive = false;

    function handleMirrorMeta(msg) {
        const mc = msg && msg.mirrorConfig;
        if (mc) {
            syncMirrorAdaptiveConfig(mc);
            if (mc.mode) mirrorCurrentMode = mc.mode;
            if (mc.monitorIndex !== undefined) mirrorMonitorIndex = Number(mc.monitorIndex);
            const nextTr = (String(mc.transport || 'binary').toLowerCase() === 'h264') ? 'h264' : 'binary';
            const trChanged = nextTr !== mirrorTransport;
            mirrorTransport = nextTr;
            mirrorPinnedHwnd = Number(mc.windowHwnd || 0);
            mirrorWindowCrop = mc.windowCrop || null;
            updateMirrorSourceLabel(mirrorCurrentMode, mc.mode, mc.windowTitle || '', 0, 0);
            if (trChanged && isMirrorTabActive() && isConnected) {
                activateMirrorSubscription();
            }
        }
    }

    function setMirrorCropMode(active) {
        mirrorCropActive = !!active;
        const banner = document.getElementById('mirror-crop-banner');
        const box = document.getElementById('mirror-crop-box');
        if (banner) banner.style.display = mirrorCropActive ? 'flex' : 'none';
        if (box && !mirrorCropActive) box.style.display = 'none';
        if (mirrorStage) mirrorStage.classList.toggle('drag-mode', mirrorCropActive || mirrorFingerMode === 'drag');
    }

    function openMirrorWindowModal() {
        const modal = document.getElementById('mirror-win-modal');
        const list = document.getElementById('mirror-win-list');
        if (modal) modal.style.display = 'flex';
        if (list) list.innerHTML = '<div class="mirror-win-loading">Đang tải danh sách cửa sổ từ PC...</div>';
        sendJson({ type: 'mirror_control', op: 'list_monitors' });
        sendJson({ type: 'mirror_control', op: 'list_windows' });
        haptic(10);
    }

    function closeMirrorWindowModal() {
        const modal = document.getElementById('mirror-win-modal');
        if (modal) modal.style.display = 'none';
    }

    function handleMirrorMonitors(msg) {
        if (!mirrorMonList) return;
        const mons = Array.isArray(msg && msg.monitors) ? msg.monitors : [];
        const mc = (msg && msg.mirrorConfig) || {};
        const activeMon = Number(mc.monitorIndex ?? mirrorMonitorIndex ?? 1);
        const curMode = String(mc.mode || mirrorCurrentMode || 'auto');
        mirrorMonList.replaceChildren();
        mons.forEach((m) => {
            const chip = document.createElement('button');
            chip.type = 'button';
            const isActive = (curMode === 'monitor' && Number(m.index) === activeMon);
            chip.className = 'mirror-mon-chip' + (isActive ? ' active' : '');
            chip.textContent = `🖥️ ${m.label || ('Màn ' + m.index)} (${m.width}×${m.height})`;
            chip.addEventListener('click', () => {
                mirrorCurrentMode = 'monitor';
                mirrorMonitorIndex = Number(m.index);
                mirrorCamInitialized = false;
                sendJson({ type: 'mirror_control', op: 'set_monitor', monitorIndex: m.index });
                updateMirrorSourceLabel('monitor', 'monitor', m.label || '', m.width, m.height);
                closeMirrorWindowModal();
                setMirrorCropMode(false);
                haptic([12, 20]);
            });
            mirrorMonList.appendChild(chip);
        });
    }

    function handleMirrorWindows(msg) {
        const list = document.getElementById('mirror-win-list');
        if (!list) return;
        const wins = Array.isArray(msg && msg.windows) ? msg.windows : [];
        const curHwnd = Number((msg && msg.mirrorConfig && msg.mirrorConfig.windowHwnd) || mirrorPinnedHwnd || 0);
        if (!wins.length) {
            list.innerHTML = '<div class="mirror-win-loading">Không tìm thấy cửa sổ nào đang mở trên PC (lưu ý không thu nhỏ cửa sổ xuống Taskbar).</div>';
            return;
        }
        list.replaceChildren();
        wins.forEach(w => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'mirror-win-item' + (Number(w.hwnd) === curHwnd && mirrorCurrentMode === 'window' ? ' pinned' : '');
            const left = document.createElement('div');
            left.style.minWidth = '0';
            left.style.flex = '1';
            const nm = document.createElement('div');
            nm.className = 'mirror-win-item-name';
            nm.textContent = w.title || w.exe || 'Cửa sổ PC';
            const mt = document.createElement('div');
            mt.className = 'mirror-win-item-meta';
            mt.textContent = `${w.exe || 'Windows'} · ${w.width}×${w.height} px`;
            left.appendChild(nm);
            left.appendChild(mt);
            const badge = document.createElement('span');
            badge.className = 'mirror-win-badge';
            badge.textContent = (Number(w.hwnd) === curHwnd && mirrorCurrentMode === 'window') ? 'Đang ghim' : 'Ghim';
            btn.appendChild(left);
            btn.appendChild(badge);
            btn.addEventListener('click', () => {
                mirrorCurrentMode = 'window';
                mirrorPinnedHwnd = Number(w.hwnd);
                mirrorWindowCrop = null;
                mirrorCamInitialized = false;
                sendJson({ type: 'mirror_control', op: 'pin_window', hwnd: w.hwnd, title: w.title, crop: null });
                updateMirrorSourceLabel('window', 'window', w.title, w.width, w.height);
                closeMirrorWindowModal();
                setMirrorCropMode(false);
                haptic([12, 20]);
            });
            list.appendChild(btn);
        });
    }

    function computeMirrorBaseSize(vw, vh, nw, nh) {
        const w = Math.max(120, Number(vw) || 360);
        const h = Math.max(120, Number(vh) || 240);
        const imgW = Number(nw) || 0;
        const imgH = Number(nh) || 0;
        if (imgW > 0 && imgH > 0) {
            const fit = Math.min(w / imgW, h / imgH);
            return {
                baseW: Math.max(40, imgW * fit),
                baseH: Math.max(40, imgH * fit),
            };
        }
        return { baseW: w, baseH: h };
    }

    function clampMirrorPan(panX, panY, z, vw, vh, baseW, baseH) {
        const w = Math.max(120, Number(vw) || 360);
        const h = Math.max(120, Number(vh) || 240);
        const zoom = Number(z) || 1.0;
        const bw = Math.max(40, Number(baseW) || w);
        const bh = Math.max(40, Number(baseH) || h);
        const sw = bw * zoom;
        const sh = bh * zoom;

        let minX, maxX;
        if (sw <= w) {
            minX = -16;
            maxX = w - sw + 16;
        } else {
            const padX = Math.min(72, w * 0.16);
            minX = w - sw - padX;
            maxX = padX;
        }

        let minY, maxY;
        if (sh <= h) {
            minY = -12;
            maxY = h - sh + 12;
        } else {
            const padY = Math.min(96, h * 0.18);
            minY = h - sh - padY;
            maxY = padY;
        }

        return {
            x: Math.max(minX, Math.min(maxX, Number(panX) || 0)),
            y: Math.max(minY, Math.min(maxY, Number(panY) || 0)),
        };
    }

    function computeMirrorPinchStep(oldPanX, oldPanY, oldZoom, nextZoom, prevMidX, prevMidY, curMidX, curMidY, vw, vh, baseW, baseH) {
        const ratio = (Number(nextZoom) || 1.0) / Math.max(0.01, Number(oldZoom) || 1.0);
        const rawX = curMidX - (prevMidX - (Number(oldPanX) || 0)) * ratio;
        const rawY = curMidY - (prevMidY - (Number(oldPanY) || 0)) * ratio;
        return clampMirrorPan(rawX, rawY, nextZoom, vw, vh, baseW, baseH);
    }

    function getMirrorViewportSize() {
        if (!mirrorScroll) return { vw: 360, vh: 240 };
        const cw = Number(mirrorScroll.clientWidth) || 0;
        const ch = Number(mirrorScroll.clientHeight) || 0;
        if (cw > 20 && ch > 20) return { vw: cw, vh: ch };
        const r = mirrorScroll.getBoundingClientRect ? mirrorScroll.getBoundingClientRect() : null;
        return {
            vw: Math.max(120, (r && r.width) || 360),
            vh: Math.max(120, (r && r.height) || 240),
        };
    }

    const mirrorPcCursorEl = document.getElementById('mirror-pc-cursor');
    let mirrorLastPcCursor = null;

    function renderMirrorPcCursor(cur) {
        if (!mirrorPcCursorEl) return;
        if (cur !== undefined) mirrorLastPcCursor = cur;
        const c = mirrorLastPcCursor;
        if (!c || !c.visible || !isMirrorVisible() || mirrorRole === 'controller') {
            mirrorPcCursorEl.style.display = 'none';
            return;
        }
        const rx = Math.max(0, Math.min(1, Number(c.rx || 0)));
        const ry = Math.max(0, Math.min(1, Number(c.ry || 0)));
        const invScale = 1 / Math.max(0.5, Number(mirrorZoom) || 1);
        mirrorPcCursorEl.style.display = 'block';
        if (mirrorBaseW > 0 && mirrorBaseH > 0) {
            const px = rx * mirrorBaseW;
            const py = ry * mirrorBaseH;
            mirrorPcCursorEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(${invScale.toFixed(3)})`;
            // RustDesk zoomed auto-follow: keep PC cursor inside visible viewport when zoomed in
            if (mirrorZoom > 1.05 && !mirrorCamLocked && mirrorStage && isMirrorTabActive()) {
                const { vw, vh } = getMirrorViewportSize();
                const sx = mirrorPanX + px * mirrorZoom;
                const sy = mirrorPanY + py * mirrorZoom;
                let nx = mirrorPanX;
                let ny = mirrorPanY;
                const mX = vw * 0.14;
                const mY = vh * 0.14;
                if (sx < mX) nx += (mX - sx);
                else if (sx > vw - mX) nx -= (sx - (vw - mX));
                if (sy < mY) ny += (mY - sy);
                else if (sy > vh - mY) ny -= (sy - (vh - mY));
                if (nx !== mirrorPanX || ny !== mirrorPanY) {
                    const clamped = clampMirrorPan(nx, ny, mirrorZoom, vw, vh, mirrorBaseW, mirrorBaseH);
                    mirrorPanX = clamped.x;
                    mirrorPanY = clamped.y;
                    mirrorStage.style.transform = `translate3d(${mirrorPanX.toFixed(1)}px, ${mirrorPanY.toFixed(1)}px, 0) scale(${mirrorZoom.toFixed(4)})`;
                }
            }
        } else {
            mirrorPcCursorEl.style.transform = `translate3d(${(rx * 100).toFixed(2)}%, ${(ry * 100).toFixed(2)}%, 0) scale(${invScale.toFixed(3)})`;
        }
    }

    function updateMirrorVCursorUi() {
        if (!mirrorVCursorEl) return;
        const show = mirrorFingerMode === 'cursor' && isMirrorVisible();
        mirrorVCursorEl.style.display = show ? 'block' : 'none';
        if (show) {
            mirrorVCursorEl.style.left = (mirrorVCursor.rx * 100).toFixed(2) + '%';
            mirrorVCursorEl.style.top = (mirrorVCursor.ry * 100).toFixed(2) + '%';
        }
        renderMirrorPcCursor();
    }

    function applyMirrorZoom() {
        const z = Math.max(MIRROR_ZOOM_MIN, Math.min(MIRROR_ZOOM_MAX, Number(mirrorZoom) || 1.0));
        mirrorZoom = z;
        const zLbl = Math.abs(z - Math.round(z)) < 0.05 ? `${Math.round(z)}×` : `${z.toFixed(1)}×`;
        if (btnMirrorZoom) btnMirrorZoom.innerHTML = `<svg class="mt-ic" aria-hidden="true"><use href="#ic-zoom"></use></svg><span>${zLbl}</span>`;
        if (btnMirrorHudZoom) btnMirrorHudZoom.textContent = zLbl;
        if (typeof updateMirrorCamHudToggleLabel === 'function') updateMirrorCamHudToggleLabel();
        if (!mirrorStage || !mirrorScroll) return;

        const { vw, vh } = getMirrorViewportSize();
        const { nw, nh } = getActiveMirrorNatSize();
        const { baseW, baseH } = computeMirrorBaseSize(vw, vh, nw, nh);
        mirrorBaseW = baseW;
        mirrorBaseH = baseH;

        mirrorStage.style.width = baseW.toFixed(1) + 'px';
        mirrorStage.style.height = baseH.toFixed(1) + 'px';
        [mirrorImg, mirrorCanvas, mirrorVideo].forEach((el) => {
            if (!el) return;
            el.style.width = '100%';
            el.style.height = '100%';
            el.style.maxWidth = 'none';
            el.style.maxHeight = 'none';
        });

        if (!mirrorCamInitialized && nw > 0 && nh > 0) {
            mirrorPanX = (vw - baseW * z) * 0.5;
            mirrorPanY = (vh - baseH * z) * 0.5;
            mirrorCamInitialized = true;
        }

        const isZoomed = z > 1.02;
        mirrorScroll.classList.toggle('zoomed', isZoomed);
        const clamped = clampMirrorPan(mirrorPanX, mirrorPanY, z, vw, vh, baseW, baseH);
        mirrorPanX = clamped.x;
        mirrorPanY = clamped.y;

        if (mirrorScroll.scrollLeft) mirrorScroll.scrollLeft = 0;
        if (mirrorScroll.scrollTop) mirrorScroll.scrollTop = 0;

        mirrorStage.style.transform = `translate3d(${mirrorPanX.toFixed(1)}px, ${mirrorPanY.toFixed(1)}px, 0) scale(${z.toFixed(4)})`;
        updateMirrorVCursorUi();
    }

    function resetMirrorCamera(targetZoom = 1.0) {
        const z = Math.max(MIRROR_ZOOM_MIN, Math.min(MIRROR_ZOOM_MAX, Number(targetZoom) || 1.0));
        mirrorZoom = z;
        const { vw, vh } = getMirrorViewportSize();
        const { nw, nh } = getActiveMirrorNatSize();
        const { baseW, baseH } = computeMirrorBaseSize(vw, vh, nw, nh);
        mirrorBaseW = baseW;
        mirrorBaseH = baseH;
        mirrorPanX = (vw - baseW * z) * 0.5;
        mirrorPanY = (vh - baseH * z) * 0.5;
        mirrorCamInitialized = true;
        applyMirrorZoom();
    }

    function stepMirrorZoomCentered(nextZoom) {
        const { vw, vh } = getMirrorViewportSize();
        if (mirrorBaseW <= 0) {
            resetMirrorCamera(nextZoom);
            return;
        }
        const clampedZ = Math.max(MIRROR_ZOOM_MIN, Math.min(MIRROR_ZOOM_MAX, Number(nextZoom) || 1.0));
        const nextPan = computeMirrorPinchStep(
            mirrorPanX, mirrorPanY,
            mirrorZoom, clampedZ,
            vw * 0.5, vh * 0.5,
            vw * 0.5, vh * 0.5,
            vw, vh, mirrorBaseW, mirrorBaseH
        );
        mirrorZoom = clampedZ;
        mirrorPanX = nextPan.x;
        mirrorPanY = nextPan.y;
        applyMirrorZoom();
    }

    function handleMirrorFrame(msg) {
        if (!msg || !msg.image) return;
        mirrorLastRect = msg.rect || null;
        const prevAspect = (mirrorNatW > 0 && mirrorNatH > 0) ? (mirrorNatW / mirrorNatH) : 0;
        setMirrorActiveSurface('img');
        if (mirrorImg) {
            mirrorImg.src = msg.image;
        }
        recordMirrorStats(msg.bytes || msg.image.length, 'JSON');
        const nextW = Number(msg.w || (mirrorImg && mirrorImg.naturalWidth) || mirrorNatW || 0);
        const nextH = Number(msg.h || (mirrorImg && mirrorImg.naturalHeight) || mirrorNatH || 0);
        if (nextW > 0) mirrorNatW = nextW;
        if (nextH > 0) mirrorNatH = nextH;
        const newAspect = (mirrorNatW > 0 && mirrorNatH > 0) ? (mirrorNatW / mirrorNatH) : 0;

        if (mirrorEmpty) mirrorEmpty.style.display = 'none';
        document.getElementById('mirror-live-dot')?.classList.add('live');
        updateMirrorSourceLabel(mirrorCurrentMode, msg.source, msg.title, msg.w, msg.h);

        if (msg.cursor && typeof renderMirrorPcCursor === 'function') {
            renderMirrorPcCursor(msg.cursor);
        }
        if (!mirrorCamInitialized || (prevAspect > 0 && newAspect > 0 && Math.abs(newAspect - prevAspect) > 0.12)) {
            resetMirrorCamera(1.0);
        } else if (mirrorBaseW <= 0 && mirrorNatW > 0 && mirrorNatH > 0) {
            applyMirrorZoom();
        } else {
            updateMirrorVCursorUi();
        }
    }

    function handleMirrorBinaryFrame(ab) {
        if (!(ab instanceof ArrayBuffer) || ab.byteLength < 16) return;
        const dv = new DataView(ab);
        const codec = dv.getUint8(1); // 1 = jpeg, 2 = png
        const w = dv.getUint16(4, true);
        const h = dv.getUint16(6, true);
        const metaLen = dv.getUint32(12, true);
        const payloadOff = 16 + metaLen;
        if (payloadOff >= ab.byteLength) return;

        let meta = {};
        if (metaLen > 0 && typeof TextDecoder === 'function') {
            try {
                const txt = new TextDecoder('utf-8').decode(new Uint8Array(ab, 16, metaLen));
                meta = JSON.parse(txt) || {};
            } catch (_) {}
        }
        if (meta.rect) mirrorLastRect = meta.rect;
        if (meta.cursor && typeof renderMirrorPcCursor === 'function') renderMirrorPcCursor(meta.cursor);
        const imgBytes = new Uint8Array(ab, payloadOff);
        const mime = (codec === 2) ? 'image/png' : 'image/jpeg';
        const blob = (typeof Blob === 'function') ? new Blob([imgBytes], { type: mime }) : null;
        if (!blob) return;

        recordMirrorStats(ab.byteLength, codec === 2 ? 'PNG-BIN' : 'BIN');
        const seq = ++mirrorBinSeq;
        const finalizeMeta = (rw, rh) => {
            const prevAspect = (mirrorNatW > 0 && mirrorNatH > 0) ? (mirrorNatW / mirrorNatH) : 0;
            if (rw > 0) mirrorNatW = rw;
            if (rh > 0) mirrorNatH = rh;
            const newAspect = (mirrorNatW > 0 && mirrorNatH > 0) ? (mirrorNatW / mirrorNatH) : 0;
            if (mirrorEmpty) mirrorEmpty.style.display = 'none';
            document.getElementById('mirror-live-dot')?.classList.add('live');
            updateMirrorSourceLabel(mirrorCurrentMode, meta.source, meta.title, rw, rh);
            if (!mirrorCamInitialized || (prevAspect > 0 && newAspect > 0 && Math.abs(newAspect - prevAspect) > 0.12)) {
                resetMirrorCamera(1.0);
            } else if (mirrorBaseW <= 0 && mirrorNatW > 0 && mirrorNatH > 0) {
                applyMirrorZoom();
            } else {
                updateMirrorVCursorUi();
            }
        };

        if (typeof createImageBitmap === 'function' && mirrorCanvas) {
            createImageBitmap(blob).then((bmp) => {
                if (seq < mirrorBinSeq - 1) {
                    if (typeof bmp.close === 'function') bmp.close();
                    return;
                }
                const bw = bmp.width || w;
                const bh = bmp.height || h;
                if (mirrorCanvas.width !== bw) mirrorCanvas.width = bw;
                if (mirrorCanvas.height !== bh) mirrorCanvas.height = bh;
                const ctx = mirrorCanvas.getContext('2d');
                if (ctx) ctx.drawImage(bmp, 0, 0);
                if (typeof bmp.close === 'function') bmp.close();
                setMirrorActiveSurface('canvas');
                finalizeMeta(bw, bh);
            }).catch(() => {});
            return;
        }

        if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && mirrorImg) {
            const url = URL.createObjectURL(blob);
            if (mirrorLastBlobUrl) {
                try { URL.revokeObjectURL(mirrorLastBlobUrl); } catch (_) {}
            }
            mirrorLastBlobUrl = url;
            setMirrorActiveSurface('img');
            mirrorImg.src = url;
            finalizeMeta(w, h);
        }
    }

    function spawnMirrorTapRing(cx, cy, isRmb) {
        const ring = document.createElement('div');
        ring.className = 'mirror-tap-ring' + (isRmb ? ' rmb' : '');
        ring.style.left = cx + 'px';
        ring.style.top = cy + 'px';
        document.body.appendChild(ring);
        setTimeout(() => ring.remove(), 440);
    }

    function setMirrorFingerMode(m) {
        mirrorFingerMode = (m === 'touch') ? 'touch' : 'mouse';
        try {
            if (typeof localStorage !== 'undefined') localStorage.setItem(MIRROR_FINGER_MODE_KEY, mirrorFingerMode);
        } catch (_) {}
        document.getElementById('btn-m-mode-mouse')?.classList.toggle('active', mirrorFingerMode === 'mouse');
        document.getElementById('btn-m-mode-touch')?.classList.toggle('active', mirrorFingerMode === 'touch');
        if (mirrorStage) mirrorStage.classList.toggle('drag-mode', mirrorFingerMode === 'mouse' || mirrorCropActive);
        updateMirrorVCursorUi();
    }
    document.getElementById('btn-m-mode-mouse')?.addEventListener('click', () => {
        setMirrorFingerMode('mouse');
        showConnectionToast('🖱️ Kiểu Chuột RustDesk: Vuốt di chuột · Chạm = Click · Chạm đúp giữ = Kéo · 2 ngón = Cuộn/Phải');
        haptic(10);
    });
    document.getElementById('btn-m-mode-touch')?.addEventListener('click', () => {
        setMirrorFingerMode('touch');
        showConnectionToast('👆 Kiểu Chạm thẳng: Chạm đâu bấm đó trên màn hình PC');
        haptic(10);
    });
    setMirrorFingerMode(mirrorFingerMode);

    const btnMirrorQuality = document.getElementById('btn-mirror-quality');
    let mirrorSharpIdx = 0;
    btnMirrorAdaptive?.addEventListener('click', () => setMirrorAdaptiveEnabled(!mirrorAdaptiveEnabled));
    if (btnMirrorQuality) {
        const sharpPresets = [
            { id: 'ultra60', icon: 'zap', label: '60FPS', transport: 'binary', toast: '⚡ Mức 1 Siêu tốc Binary (60 FPS · ~15-25ms)' },
            { id: 'h264', icon: 'film', label: 'H.264', transport: 'h264', toast: '🎬 Mức 2 Video H.264 fMP4 (Siêu nhẹ · 3D/Tailscale)' },
            { id: 'hd', icon: 'sparkles', label: 'HD 30', transport: 'binary', toast: '✨ Sắc nét HD 30 FPS (1600px · 90%)' },
            { id: 'png', icon: 'gem', label: 'PNG', transport: 'binary', toast: '💎 Siêu Nét PNG (không nén, đọc rõ chữ CAD)' },
        ];
        btnMirrorQuality.addEventListener('click', () => {
            if (mirrorAdaptiveEnabled) setMirrorAdaptiveEnabled(false, true);
            mirrorSharpIdx = (mirrorSharpIdx + 1) % sharpPresets.length;
            const p = sharpPresets[mirrorSharpIdx];
            btnMirrorQuality.innerHTML = `<svg class="mt-ic" aria-hidden="true"><use href="#ic-${p.icon}"></use></svg><span>${p.label}</span>`;
            btnMirrorQuality.classList.toggle('accent', p.id === 'png' || p.id === 'h264');
            mirrorTransport = p.transport;
            sendJson({ type: 'mirror_control', op: 'set_sharpness', preset: p.id });
            if (isMirrorTabActive()) activateMirrorSubscription();
            showConnectionToast(p.toast);
            haptic(12);
        });
    }
    setInterval(runMirrorAdaptiveCheck, 1800);

    function updateMirrorCamHudToggleLabel() {
        if (!btnMirrorHudToggle) return;
        const z = Number(mirrorZoom) || 1.0;
        const zLbl = Math.abs(z - Math.round(z)) < 0.05 ? `${Math.round(z)}×` : `${z.toFixed(1)}×`;
        btnMirrorHudToggle.textContent = mirrorCamHudExpanded ? '✕' : ((mirrorCamLocked ? '📌 ' : '') + zLbl);
    }
    function setMirrorCamHudExpanded(expanded) {
        mirrorCamHudExpanded = !!expanded;
        if (mirrorCamHud) mirrorCamHud.classList.toggle('collapsed', !mirrorCamHudExpanded);
        if (btnMirrorHudToggle) btnMirrorHudToggle.setAttribute('aria-expanded', mirrorCamHudExpanded ? 'true' : 'false');
        updateMirrorCamHudToggleLabel();
        clearTimeout(mirrorCamHudTimer);
        if (mirrorCamHudExpanded) {
            mirrorCamHudTimer = setTimeout(() => setMirrorCamHudExpanded(false), 4500);
        }
    }
    function bumpMirrorCamHudAutoHide() {
        if (!mirrorCamHudExpanded) return;
        clearTimeout(mirrorCamHudTimer);
        mirrorCamHudTimer = setTimeout(() => setMirrorCamHudExpanded(false), 4500);
    }
    if (btnMirrorHudToggle) {
        btnMirrorHudToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            setMirrorCamHudExpanded(!mirrorCamHudExpanded);
            haptic(8);
        });
        updateMirrorCamHudToggleLabel();
    }

    const onMirrorZoomToggle = () => {
        if (Math.abs(mirrorZoom - 1.0) > 0.08) {
            resetMirrorCamera(1.0);
        } else {
            stepMirrorZoomCentered(2.0);
        }
        haptic(10);
    };
    if (btnMirrorZoom) btnMirrorZoom.addEventListener('click', onMirrorZoomToggle);
    if (btnMirrorHudZoom) btnMirrorHudZoom.addEventListener('click', () => { onMirrorZoomToggle(); bumpMirrorCamHudAutoHide(); });
    if (btnMirrorHudZin) btnMirrorHudZin.addEventListener('click', () => { stepMirrorZoomCentered(mirrorZoom * 1.35); bumpMirrorCamHudAutoHide(); haptic(10); });
    if (btnMirrorHudZout) btnMirrorHudZout.addEventListener('click', () => { stepMirrorZoomCentered(mirrorZoom / 1.35); bumpMirrorCamHudAutoHide(); haptic(10); });
    if (btnMirrorHudWin) btnMirrorHudWin.addEventListener('click', () => { setMirrorCamHudExpanded(false); openMirrorWindowModal(); });
    if (btnMirrorHudLock) {
        btnMirrorHudLock.addEventListener('click', () => {
            mirrorCamLocked = !mirrorCamLocked;
            btnMirrorHudLock.classList.toggle('active', mirrorCamLocked);
            mirrorCamHud?.classList.toggle('cam-locked', mirrorCamLocked);
            updateMirrorCamHudToggleLabel();
            bumpMirrorCamHudAutoHide();
            showConnectionToast(mirrorCamLocked
                ? '📌 Đã khóa khung hình (chạm nhanh không bị trượt)'
                : '🔓 Đã mở khóa kéo/zoom khung');
            haptic(12);
        });
    }
    if (btnMirrorMode) {
        btnMirrorMode.addEventListener('click', () => {
            const order = ['auto', 'monitor', 'window', 'cursor', 'left_panel', 'pinned'];
            const next = order[(order.indexOf(mirrorCurrentMode) + 1) % order.length];
            mirrorCurrentMode = next;
            sendJson({ type: 'mirror_control', op: 'set_mode', mode: next });
            updateMirrorSourceLabel(next, next, '', 0, 0);
            haptic(12);
        });
    }
    document.getElementById('btn-mirror-pick-win')?.addEventListener('click', openMirrorWindowModal);
    document.getElementById('btn-mirror-empty-win')?.addEventListener('click', openMirrorWindowModal);
    document.getElementById('btn-mirror-win-close')?.addEventListener('click', closeMirrorWindowModal);
    document.getElementById('mirror-win-modal')?.addEventListener('click', (e) => {
        if (e.target && e.target.id === 'mirror-win-modal') closeMirrorWindowModal();
    });
    document.getElementById('btn-mirror-win-refresh')?.addEventListener('click', () => {
        sendJson({ type: 'mirror_control', op: 'list_windows' });
        haptic(10);
    });
    document.getElementById('btn-mirror-crop-mode')?.addEventListener('click', () => {
        closeMirrorWindowModal();
        if (mirrorCurrentMode !== 'window') {
            showConnectionToast('Hãy chọn 1 cửa sổ để ghim trước khi cắt vùng');
            return;
        }
        setMirrorCropMode(true);
        haptic(12);
    });
    document.getElementById('btn-mirror-crop-top')?.addEventListener('click', () => {
        if (mirrorCurrentMode !== 'window') {
            openMirrorWindowModal();
            showConnectionToast('Chọn 1 cửa sổ trước, rồi bấm ✂️ Cắt để chọn vùng con');
            return;
        }
        setMirrorCropMode(!mirrorCropActive);
        haptic(12);
    });
    document.getElementById('btn-mirror-crop-cancel')?.addEventListener('click', () => setMirrorCropMode(false));
    document.getElementById('btn-mirror-crop-reset')?.addEventListener('click', () => {
        mirrorWindowCrop = null;
        mirrorCamInitialized = false;
        sendJson({ type: 'mirror_control', op: 'set_window_crop', crop: null });
        setMirrorCropMode(false);
        closeMirrorWindowModal();
        haptic(12);
    });
    const triggerMirrorAnchor = () => {
        mirrorCurrentMode = 'cursor';
        sendJson({ type: 'mirror_control', op: 'anchor_cursor', switchMode: true });
        haptic([12, 24]);
    };
    if (btnMirrorAnchor) {
        btnMirrorAnchor.addEventListener('click', triggerMirrorAnchor);
    }
    document.getElementById('btn-mirror-empty-anchor')?.addEventListener('click', triggerMirrorAnchor);
    const mirrorWrapEl = document.getElementById('mirror-wrap');
    document.getElementById('btn-mirror-immersive')?.addEventListener('click', () => {
        mirrorWrapEl?.classList.add('immersive');
        haptic(10);
        setTimeout(() => applyMirrorZoom(), 40);
    });
    document.getElementById('btn-mirror-exit-immersive')?.addEventListener('click', () => {
        mirrorWrapEl?.classList.remove('immersive');
        haptic(10);
        setTimeout(() => applyMirrorZoom(), 40);
    });
    document.getElementById('btn-m-kb-quick')?.addEventListener('click', () => {
        document.getElementById('btn-mirror-kb-toggle')?.click();
    });
    document.getElementById('btn-m-enter')?.addEventListener('click', () => { sendKey('enter'); haptic(12); });
    document.getElementById('btn-m-esc')?.addEventListener('click', () => { sendKey('esc'); haptic(12); });
    document.getElementById('btn-m-undo')?.addEventListener('click', () => { sendKey('ctrl+z'); haptic(12); });

    if (mirrorScroll && mirrorImg) {
        let mPtr = null;
        let mHandoffPan = null;
        let mDragLast = 0;
        const mirrorPointers = new Map();
        let mirrorMultiActive = false;
        let mirrorPinchPrev = null; // { span, cx, cy, startSpan, startCx, startCy, mode, moved, t, w, h }
        let mirrorLastTapAt = 0;
        let mirrorLastTapRx = -1;
        let mirrorLastTapRy = -1;
        let mirrorMouseLastTapAt = 0;
        const mirrorMouseTpState = { remX: 0, remY: 0, bufX: 0, bufY: 0, scrollRemX: 0, scrollRemY: 0, vel: 0, lastMoveAt: 0 };

        function cancelSingleMirrorPtr() {
            if (mPtr) {
                clearTimeout(mPtr.timer);
                if (mPtr.dragHold) {
                    sendJson({ type: 'left_up' });
                } else if (mPtr.dragging) {
                    sendJson({ type: 'mirror_action', action: 'drag_end', rx: mPtr.rx, ry: mPtr.ry, rect: mirrorLastRect });
                }
                mPtr = null;
            }
            mHandoffPan = null;
            mirrorScroll.classList.remove('panning');
        }

        function getScrollLocalPt(clientX, clientY) {
            const sr = mirrorScroll.getBoundingClientRect ? mirrorScroll.getBoundingClientRect() : null;
            const local = sr ? mapLocalPointInRect(clientX, clientY, sr) : { x: clientX, y: clientY, w: 360, h: 240 };
            return { x: local.x, y: local.y, w: Math.max(120, local.w), h: Math.max(120, local.h) };
        }

        function getTwoFingerStats() {
            const pts = Array.from(mirrorPointers.values());
            if (pts.length < 2) return null;
            const a = pts[0], b = pts[1];
            return {
                span: Math.max(10, Math.hypot(b.x - a.x, b.y - a.y)),
                cx: (a.x + b.x) * 0.5,
                cy: (a.y + b.y) * 0.5,
                w: a.w || 360,
                h: a.h || 240,
            };
        }

        function getRelCoords(clientX, clientY) {
            const pt = getScrollLocalPt(clientX, clientY);
            const { nw, nh } = getActiveMirrorNatSize();
            if (mirrorBaseW <= 0 && nw > 0 && nh > 0) {
                const { baseW, baseH } = computeMirrorBaseSize(pt.w, pt.h, nw, nh);
                mirrorBaseW = baseW;
                mirrorBaseH = baseH;
            }
            const effW = Math.max(1, (mirrorBaseW || pt.w) * mirrorZoom);
            const effH = Math.max(1, (mirrorBaseH || pt.h) * mirrorZoom);
            const rx = (pt.x - mirrorPanX) / effW;
            const ry = (pt.y - mirrorPanY) / effH;
            if (rx < -0.02 || rx > 1.02 || ry < -0.02 || ry > 1.02) return null;
            return { rx: Math.max(0, Math.min(1, rx)), ry: Math.max(0, Math.min(1, ry)) };
        }

        function emitMirrorTapAt(rx, ry, ringX, ringY, forceRight) {
            const now = performance.now();
            let act = forceRight ? 'right_tap' : 'tap';
            if (act === 'tap' && (now - mirrorLastTapAt) < 260 && Math.hypot(rx - mirrorLastTapRx, ry - mirrorLastTapRy) < 0.04) {
                act = 'double_tap';
                mirrorLastTapAt = 0;
            } else if (act === 'tap') {
                mirrorLastTapAt = now;
                mirrorLastTapRx = rx;
                mirrorLastTapRy = ry;
            } else {
                mirrorLastTapAt = 0;
            }
            sendJson({ type: 'mirror_action', action: act, rx, ry, rect: mirrorLastRect });
            spawnMirrorTapRing(ringX, ringY, act === 'right_tap');
            haptic(act === 'double_tap' ? [12, 22] : 14);
        }

        function spawnCursorRing(isRight) {
            if (!mirrorLastPcCursor || !mirrorLastPcCursor.visible || !mirrorScroll.getBoundingClientRect) return;
            const sr = mirrorScroll.getBoundingClientRect();
            const px = sr.left + mirrorPanX + (Number(mirrorLastPcCursor.rx || 0.5) * (mirrorBaseW || 360) * mirrorZoom);
            const py = sr.top + mirrorPanY + (Number(mirrorLastPcCursor.ry || 0.5) * (mirrorBaseH || 240) * mirrorZoom);
            spawnMirrorTapRing(px, py, isRight);
        }

        const blockNativeMirrorGesture = (e) => {
            if (e.target && e.target.closest && e.target.closest('#mirror-cam-hud, #mirror-display-hud, #btn-mirror-exit-immersive, #mirror-empty')) return;
            if (e.cancelable) e.preventDefault();
        };
        mirrorScroll.addEventListener('touchmove', blockNativeMirrorGesture, { passive: false });
        mirrorScroll.addEventListener('gesturestart', blockNativeMirrorGesture, { passive: false });
        mirrorScroll.addEventListener('gesturechange', blockNativeMirrorGesture, { passive: false });

        mirrorScroll.addEventListener('pointerdown', (e) => {
            if (e.target && e.target.closest && e.target.closest('#mirror-cam-hud, #mirror-display-hud, #btn-mirror-exit-immersive, #mirror-empty')) {
                return;
            }
            if (mirrorCamHudExpanded) setMirrorCamHudExpanded(false);
            const pt = getScrollLocalPt(e.clientX, e.clientY);
            mirrorPointers.set(e.pointerId, pt);
            if (mirrorBaseW <= 0 && mirrorNatW > 0 && mirrorNatH > 0) {
                applyMirrorZoom();
            }

            if (mirrorPointers.size >= 2) {
                mirrorMultiActive = true;
                cancelSingleMirrorPtr();
                const st2 = getTwoFingerStats();
                mirrorPinchPrev = st2 ? {
                    span: st2.span, cx: st2.cx, cy: st2.cy,
                    startSpan: st2.span, startCx: st2.cx, startCy: st2.cy,
                    mode: 'undecided', moved: false,
                    t: (typeof performance !== 'undefined' ? performance.now() : Date.now()),
                    w: st2.w, h: st2.h,
                } : null;
                if (e.cancelable) e.preventDefault();
                return;
            }

            if (mirrorMultiActive) return;
            if (!isMirrorVisible()) return;

            const rel = getRelCoords(e.clientX, e.clientY);
            if (mirrorCropActive) {
                if (!rel) return;
                if (e.cancelable) e.preventDefault();
                try { mirrorScroll.setPointerCapture(e.pointerId); } catch (_) {}
                mPtr = { id: e.pointerId, cropping: true, sx: rel.rx, sy: rel.ry, ex: rel.rx, ey: rel.ry };
                const box = document.getElementById('mirror-crop-box');
                if (box) {
                    box.style.display = 'block';
                    box.style.left = (rel.rx * 100) + '%';
                    box.style.top = (rel.ry * 100) + '%';
                    box.style.width = '0%';
                    box.style.height = '0%';
                }
                return;
            }

            const now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
            if (mirrorFingerMode === 'mouse') {
                if (e.cancelable) e.preventDefault();
                try { mirrorScroll.setPointerCapture(e.pointerId); } catch (_) {}
                mirrorMouseTpState.bufX = 0;
                mirrorMouseTpState.bufY = 0;
                mirrorMouseTpState.vel = 0;
                mirrorMouseTpState.lastMoveAt = now;
                const isDoubleDrag = (now - mirrorMouseLastTapAt) <= 280;
                let holdTimer = 0;
                if (isDoubleDrag) {
                    mirrorMouseLastTapAt = 0;
                    sendJson({ type: 'left_down' });
                    haptic(12);
                } else {
                    holdTimer = setTimeout(() => {
                        if (mPtr && mPtr.id === e.pointerId && !mPtr.moved && !mPtr.dragHold) {
                            mPtr.longDone = true;
                            sendJson({ type: 'right_click' });
                            spawnCursorRing(true);
                            haptic(16);
                        }
                    }, 420);
                }
                mPtr = {
                    id: e.pointerId,
                    mouseMode: true,
                    dragHold: isDoubleDrag,
                    x: e.clientX,
                    y: e.clientY,
                    localX: pt.x,
                    localY: pt.y,
                    t: now,
                    moved: false,
                    longDone: false,
                    timer: holdTimer,
                };
                return;
            }

            // Direct Touch mode: tap = jump & left click, long press = right click, zoomed drag = pan
            const holdTimer = rel ? setTimeout(() => {
                if (mPtr && mPtr.id === e.pointerId && !mPtr.moved && mPtr.rel) {
                    mPtr.longDone = true;
                    emitMirrorTapAt(mPtr.rel.rx, mPtr.rel.ry, mPtr.x, mPtr.y, true);
                }
            }, 440) : 0;
            mPtr = { id: e.pointerId, x: e.clientX, y: e.clientY, localX: pt.x, localY: pt.y, vw: pt.w, vh: pt.h, rel, moved: false, panning: false, dragging: false, rx: rel ? rel.rx : 0.5, ry: rel ? rel.ry : 0.5, longDone: false, timer: holdTimer };
        });

        mirrorScroll.addEventListener('pointermove', (e) => {
            if (!mirrorPointers.has(e.pointerId)) return;
            const pt = getScrollLocalPt(e.clientX, e.clientY);
            mirrorPointers.set(e.pointerId, pt);

            if (mirrorPointers.size >= 2) {
                if (e.cancelable) e.preventDefault();
                const cur = getTwoFingerStats();
                if (!cur) return;
                if (!mirrorPinchPrev) {
                    mirrorPinchPrev = { span: cur.span, cx: cur.cx, cy: cur.cy, startSpan: cur.span, startCx: cur.cx, startCy: cur.cy, mode: 'undecided', moved: false, t: performance.now(), w: cur.w, h: cur.h };
                    return;
                }
                if (mirrorPinchPrev.mode === 'undecided') {
                    const spanDelta = Math.abs(cur.span - mirrorPinchPrev.startSpan);
                    const moveDist = Math.hypot(cur.cx - mirrorPinchPrev.startCx, cur.cy - mirrorPinchPrev.startCy);
                    if (spanDelta > 14 && !mirrorCamLocked) {
                        mirrorPinchPrev.mode = 'pinch';
                        mirrorPinchPrev.moved = true;
                    } else if (moveDist > 10) {
                        mirrorPinchPrev.mode = 'scroll';
                        mirrorPinchPrev.moved = true;
                    }
                }
                if (mirrorPinchPrev.mode === 'scroll') {
                    const cdx = cur.cx - mirrorPinchPrev.cx;
                    const cdy = cur.cy - mirrorPinchPrev.cy;
                    const scSens = Number(config && config.scrollSens) || 1.2;
                    if (typeof processTrackpadScroll === 'function') {
                        const { sx, sy } = processTrackpadScroll(cdx, cdy, scSens, mirrorMouseTpState);
                        if (Math.abs(sy) >= 4) sendBinary(2, 0, sy);
                        if (Math.abs(sx) >= 6) sendBinary(3, sx, 0);
                    }
                    mirrorPinchPrev.span = cur.span;
                    mirrorPinchPrev.cx = cur.cx;
                    mirrorPinchPrev.cy = cur.cy;
                    return;
                }
                if (mirrorPinchPrev.mode === 'pinch' && !mirrorCamLocked) {
                    const { vw, vh } = getMirrorViewportSize();
                    const rawScale = cur.span / Math.max(10, mirrorPinchPrev.span);
                    const scaleFactor = Math.max(0.85, Math.min(1.18, rawScale));
                    const oldZoom = mirrorZoom;
                    const nextZoom = Math.max(MIRROR_ZOOM_MIN, Math.min(MIRROR_ZOOM_MAX, oldZoom * scaleFactor));
                    const nextPan = computeMirrorPinchStep(
                        mirrorPanX, mirrorPanY,
                        oldZoom, nextZoom,
                        mirrorPinchPrev.cx, mirrorPinchPrev.cy,
                        cur.cx, cur.cy,
                        vw, vh, mirrorBaseW, mirrorBaseH
                    );
                    mirrorZoom = nextZoom;
                    mirrorPanX = nextPan.x;
                    mirrorPanY = nextPan.y;
                    applyMirrorZoom();
                }
                mirrorPinchPrev.span = cur.span;
                mirrorPinchPrev.cx = cur.cx;
                mirrorPinchPrev.cy = cur.cy;
                return;
            }

            if (mHandoffPan && mHandoffPan.id === e.pointerId) {
                if (e.cancelable) e.preventDefault();
                if (!mirrorCamLocked && mirrorZoom > 1.02) {
                    const { vw, vh } = getMirrorViewportSize();
                    const dx = pt.x - mHandoffPan.x;
                    const dy = pt.y - mHandoffPan.y;
                    mHandoffPan.x = pt.x;
                    mHandoffPan.y = pt.y;
                    const clamped = clampMirrorPan(mirrorPanX + dx, mirrorPanY + dy, mirrorZoom, vw, vh, mirrorBaseW, mirrorBaseH);
                    mirrorPanX = clamped.x;
                    mirrorPanY = clamped.y;
                    applyMirrorZoom();
                }
                return;
            }

            if (!mPtr || mPtr.id !== e.pointerId) return;
            if (mPtr.cropping) {
                if (e.cancelable) e.preventDefault();
                const rel = getRelCoords(e.clientX, e.clientY);
                if (!rel) return;
                mPtr.ex = rel.rx;
                mPtr.ey = rel.ry;
                const x0 = Math.min(mPtr.sx, mPtr.ex);
                const y0 = Math.min(mPtr.sy, mPtr.ey);
                const w = Math.abs(mPtr.ex - mPtr.sx);
                const h = Math.abs(mPtr.ey - mPtr.sy);
                const box = document.getElementById('mirror-crop-box');
                if (box) {
                    box.style.left = (x0 * 100) + '%';
                    box.style.top = (y0 * 100) + '%';
                    box.style.width = (w * 100) + '%';
                    box.style.height = (h * 100) + '%';
                }
                return;
            }

            if (mPtr.mouseMode) {
                if (e.cancelable) e.preventDefault();
                const dx = pt.x - mPtr.localX;
                const dy = pt.y - mPtr.localY;
                mPtr.localX = pt.x;
                mPtr.localY = pt.y;
                if (!mPtr.moved && Math.hypot(e.clientX - mPtr.x, e.clientY - mPtr.y) > 6) {
                    mPtr.moved = true;
                    clearTimeout(mPtr.timer);
                }
                if (mPtr.longDone) return;
                const now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
                const dtMs = Math.max(4, now - (mirrorMouseTpState.lastMoveAt || now - 16));
                mirrorMouseTpState.lastMoveAt = now;
                const sens = Math.max(0.4, Math.min(4.0, Number((config && config.tpSens) || 1.5)));
                if (typeof processTrackpadMove === 'function') {
                    const { ix, iy } = processTrackpadMove(dx, dy, dtMs, sens, mirrorMouseTpState);
                    if (ix !== 0 || iy !== 0) sendBinary(1, ix, iy);
                } else {
                    sendBinary(1, Math.round(dx * sens), Math.round(dy * sens));
                }
                return;
            }

            if (mPtr.dragging) {
                if (e.cancelable) e.preventDefault();
                const now = performance.now();
                if (now - mDragLast < 35) return;
                mDragLast = now;
                const rel = getRelCoords(e.clientX, e.clientY);
                if (rel) {
                    mPtr.rx = rel.rx;
                    mPtr.ry = rel.ry;
                    sendJson({ type: 'mirror_action', action: 'drag_move', rx: rel.rx, ry: rel.ry, rect: mirrorLastRect });
                }
                return;
            }

            if (mPtr.longDone || mirrorMultiActive) return;

            if (!mPtr.moved && Math.hypot(e.clientX - mPtr.x, e.clientY - mPtr.y) > 8) {
                mPtr.moved = true;
                clearTimeout(mPtr.timer);
                if (mirrorZoom <= 1.04 && mPtr.rel) {
                    mPtr.dragging = true;
                    sendJson({ type: 'mirror_action', action: 'drag_start', rx: mPtr.rel.rx, ry: mPtr.rel.ry, rect: mirrorLastRect });
                    const curRel = getRelCoords(e.clientX, e.clientY);
                    if (curRel) {
                        mPtr.rx = curRel.rx;
                        mPtr.ry = curRel.ry;
                        sendJson({ type: 'mirror_action', action: 'drag_move', rx: curRel.rx, ry: curRel.ry, rect: mirrorLastRect });
                    }
                    return;
                }
                if (!mirrorCamLocked) {
                    mPtr.panning = true;
                    mirrorScroll.classList.add('panning');
                }
            }
            if (mPtr.panning) {
                if (e.cancelable) e.preventDefault();
                const { vw, vh } = getMirrorViewportSize();
                const dx = pt.x - mPtr.localX;
                const dy = pt.y - mPtr.localY;
                mPtr.localX = pt.x;
                mPtr.localY = pt.y;
                const clamped = clampMirrorPan(mirrorPanX + dx, mirrorPanY + dy, mirrorZoom, vw, vh, mirrorBaseW, mirrorBaseH);
                mirrorPanX = clamped.x;
                mirrorPanY = clamped.y;
                applyMirrorZoom();
            }
        });

        function finishMirrorPtr(e, cancelled) {
            const hadPtr = e && e.pointerId !== undefined && mirrorPointers.has(e.pointerId);
            if (e && e.pointerId !== undefined) mirrorPointers.delete(e.pointerId);
            else mirrorPointers.clear();

            if (mirrorMultiActive) {
                const pPrev = mirrorPinchPrev;
                if (mirrorPointers.size === 1) {
                    if (pPrev && !pPrev.moved && (performance.now() - pPrev.t) < 280) {
                        mirrorPinchPrev = { ...pPrev, tapPending: true };
                    } else {
                        mirrorPinchPrev = null;
                        const rem = mirrorPointers.entries().next().value;
                        if (rem && mirrorZoom > 1.02) {
                            mHandoffPan = { id: rem[0], x: rem[1].x, y: rem[1].y, w: rem[1].w, h: rem[1].h };
                            if (!mirrorCamLocked) mirrorScroll.classList.add('panning');
                        }
                    }
                    return;
                }
                if (mirrorPointers.size === 0) {
                    const fireRmb = !cancelled && pPrev && (pPrev.mode === 'undecided') && !pPrev.moved && (performance.now() - pPrev.t) < 290;
                    mirrorPinchPrev = null;
                    mHandoffPan = null;
                    mirrorMultiActive = false;
                    mirrorScroll.classList.remove('panning');
                    if (fireRmb) {
                        sendJson({ type: 'right_click' });
                        spawnCursorRing(true);
                        haptic(14);
                    }
                    return;
                }
                if (!hadPtr) return;
            }

            if (mHandoffPan && (!e || e.pointerId === undefined || mHandoffPan.id === e.pointerId)) {
                mHandoffPan = null;
                mirrorScroll.classList.remove('panning');
            }

            if (!mPtr || (e && e.pointerId !== undefined && mPtr.id !== e.pointerId)) return;
            clearTimeout(mPtr.timer);
            mirrorScroll.classList.remove('panning');

            if (mPtr.cropping) {
                const x0 = Math.min(mPtr.sx, mPtr.ex);
                const y0 = Math.min(mPtr.sy, mPtr.ey);
                const w = Math.abs(mPtr.ex - mPtr.sx);
                const h = Math.abs(mPtr.ey - mPtr.sy);
                mPtr = null;
                setMirrorCropMode(false);
                if (!cancelled && w >= 0.05 && h >= 0.05) {
                    const base = mirrorWindowCrop || { x: 0, y: 0, w: 1, h: 1 };
                    const composed = {
                        x: +(base.x + x0 * base.w).toFixed(4),
                        y: +(base.y + y0 * base.h).toFixed(4),
                        w: +(w * base.w).toFixed(4),
                        h: +(h * base.h).toFixed(4),
                    };
                    mirrorWindowCrop = composed;
                    mirrorCamInitialized = false;
                    sendJson({ type: 'mirror_control', op: 'set_window_crop', crop: composed });
                    haptic([12, 22]);
                }
                return;
            }

            if (mPtr.mouseMode) {
                const wasDragHold = !!mPtr.dragHold;
                const wasMoved = !!mPtr.moved;
                const wasLong = !!mPtr.longDone;
                const startedAt = mPtr.t;
                mPtr = null;
                const now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
                if (wasDragHold) {
                    sendJson({ type: 'left_up' });
                } else if (!cancelled && !wasMoved && !wasLong && (now - startedAt) < 260) {
                    sendJson({ type: 'left_click' });
                    mirrorMouseLastTapAt = now;
                    spawnCursorRing(false);
                    haptic(10);
                }
                return;
            }

            if (mPtr.dragging) {
                const rel = getRelCoords(e.clientX, e.clientY) || { rx: mPtr.rx, ry: mPtr.ry };
                sendJson({ type: 'mirror_action', action: 'drag_end', rx: rel.rx, ry: rel.ry, rect: mirrorLastRect });
                mPtr = null;
                return;
            }

            if (!cancelled && !mPtr.moved && !mPtr.longDone && mPtr.rel) {
                emitMirrorTapAt(mPtr.rel.rx, mPtr.rel.ry, mPtr.x, mPtr.y, false);
            }
            mPtr = null;
        }

        mirrorScroll.addEventListener('pointerup', (e) => finishMirrorPtr(e, false));
        mirrorScroll.addEventListener('pointercancel', (e) => finishMirrorPtr(e, true));
        window.addEventListener('pointerup', (e) => finishMirrorPtr(e, false));
        window.addEventListener('pointercancel', (e) => finishMirrorPtr(e, true));
        window.addEventListener('blur', () => {
            mirrorPointers.clear();
            mirrorMultiActive = false;
            mirrorPinchPrev = null;
            cancelSingleMirrorPtr();
        });
        window.addEventListener('resize', () => {
            if (isMirrorTabActive()) applyMirrorZoom();
        });
        if (typeof ResizeObserver === 'function') {
            try {
                new ResizeObserver(() => {
                    if (isMirrorTabActive() && mirrorNatW > 0 && mirrorNatH > 0) applyMirrorZoom();
                }).observe(mirrorScroll);
            } catch (_) {}
        }
        document.querySelectorAll('[data-tab="tab-mirror"]').forEach((btn) => {
            btn.addEventListener('click', () => {
                setTimeout(() => { if (mirrorNatW > 0 && mirrorNatH > 0) applyMirrorZoom(); }, 45);
            });
        });
    }

    // ---- MENU PC v2.9.14: Role Switcher, Integrated Trackpad & Keyboard Dock ----
    document.querySelectorAll('#mirror-role-seg .mirror-role-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const role = btn.getAttribute('data-mirror-role') || 'solo';
            setMirrorRole(role);
            haptic(14);
        });
    });
    document.getElementById('btn-mirror-pad-toggle')?.addEventListener('click', () => {
        if (mirrorRole !== 'solo') setMirrorRole('solo', { silent: true });
        mirrorSoloPadOpen = !mirrorSoloPadOpen;
        syncMirrorSoloDocksVisibility();
        haptic(10);
        setTimeout(() => { try { applyMirrorZoom(); } catch (_) {} }, 40);
    });
    document.getElementById('btn-mirror-kb-toggle')?.addEventListener('click', () => {
        if (mirrorRole !== 'solo') setMirrorRole('solo', { silent: true });
        mirrorSoloKbOpen = !mirrorSoloKbOpen;
        syncMirrorSoloDocksVisibility();
        haptic(10);
        if (mirrorSoloKbOpen) {
            setTimeout(() => { try { document.getElementById('mirror-kb-input')?.focus(); } catch (_) {} }, 50);
        }
        setTimeout(() => { try { applyMirrorZoom(); } catch (_) {} }, 40);
    });
    document.getElementById('btn-mirror-combo-accept')?.addEventListener('click', () => {
        if (mirrorSuggestedRole) setMirrorRole(mirrorSuggestedRole);
        haptic([12, 20]);
    });
    document.getElementById('btn-mirror-combo-dismiss')?.addEventListener('click', () => {
        mirrorHintDismissed = true;
        const hintEl = document.getElementById('mirror-combo-hint');
        if (hintEl) hintEl.style.display = 'none';
        haptic(8);
    });
    document.getElementById('btn-mirror-display-win')?.addEventListener('click', (e) => {
        e.stopPropagation();
        pingMirrorDisplayHud();
        openMirrorWindowModal();
    });
    document.getElementById('btn-mirror-display-qual')?.addEventListener('click', (e) => {
        e.stopPropagation();
        pingMirrorDisplayHud();
        document.getElementById('btn-mirror-quality')?.click();
    });
    document.getElementById('btn-mirror-display-exit')?.addEventListener('click', (e) => {
        e.stopPropagation();
        setMirrorRole('solo');
        haptic(12);
    });
    document.getElementById('mirror-scroll')?.addEventListener('pointerdown', () => {
        if (mirrorRole === 'display') pingMirrorDisplayHud();
    });
    document.getElementById('btn-mirror-ctrl-pick-win')?.addEventListener('click', openMirrorWindowModal);
    document.getElementById('btn-mirror-ctrl-kb')?.addEventListener('click', () => {
        if (mirrorRole !== 'controller') setMirrorRole('controller', { silent: true });
        mirrorCtrlKbOpen = !mirrorCtrlKbOpen;
        syncMirrorSoloDocksVisibility();
        haptic(10);
        if (mirrorCtrlKbOpen) {
            setTimeout(() => { try { document.getElementById('mirror-kb-input')?.focus(); } catch (_) {} }, 50);
        }
    });
    document.getElementById('btn-mirror-ctrl-back-mirror')?.addEventListener('click', () => {
        setMirrorRole('solo');
        haptic(14);
    });

    function attachMirrorTrackpad(padEl, scrollStripEl, getSensFn) {
        if (!padEl) return;
        const tpLocalState = { remX: 0, remY: 0, bufX: 0, bufY: 0, scrollRemX: 0, scrollRemY: 0, vel: 0, lastMoveAt: 0 };
        const ptrs = new Map();
        let oneStart = null;
        let lastTapLiftAt = 0;
        let dragHolding = false;
        let twoStart = null;

        function ptOf(e) {
            return (typeof mapClientPoint === 'function') ? mapClientPoint(e.clientX, e.clientY) : { x: e.clientX, y: e.clientY };
        }

        padEl.addEventListener('pointerdown', (e) => {
            if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
            e.preventDefault();
            try { padEl.setPointerCapture(e.pointerId); } catch (_) {}
            const pt = ptOf(e);
            ptrs.set(e.pointerId, { x: pt.x, y: pt.y, sx: pt.x, sy: pt.y });
            padEl.classList.add('active-touch');
            const now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
            if (ptrs.size === 1) {
                tpLocalState.bufX = 0;
                tpLocalState.bufY = 0;
                tpLocalState.vel = 0;
                tpLocalState.lastMoveAt = now;
                oneStart = { x: pt.x, y: pt.y, t: now, moved: false };
                twoStart = null;
                if ((now - lastTapLiftAt) <= 280 && typeof sendJson === 'function') {
                    dragHolding = true;
                    sendJson({ type: 'left_down' });
                    haptic(12);
                }
            } else if (ptrs.size === 2) {
                if (dragHolding && typeof sendJson === 'function') {
                    dragHolding = false;
                    sendJson({ type: 'left_up' });
                }
                const arr = Array.from(ptrs.values());
                const cx = (arr[0].x + arr[1].x) * 0.5;
                const cy = (arr[0].y + arr[1].y) * 0.5;
                oneStart = null;
                twoStart = { cx, cy, lx: cx, ly: cy, t: now, moved: false };
            }
        });

        padEl.addEventListener('pointermove', (e) => {
            if (!ptrs.has(e.pointerId)) return;
            e.preventDefault();
            const pt = ptOf(e);
            const rec = ptrs.get(e.pointerId);
            const dx = pt.x - rec.x;
            const dy = pt.y - rec.y;
            rec.x = pt.x;
            rec.y = pt.y;
            const now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
            if (ptrs.size === 1 && oneStart) {
                if (Math.hypot(pt.x - oneStart.x, pt.y - oneStart.y) > 6) oneStart.moved = true;
                const dtMs = Math.max(4, now - (tpLocalState.lastMoveAt || now - 16));
                tpLocalState.lastMoveAt = now;
                const sens = Math.max(0.4, Math.min(4.0, Number(getSensFn ? getSensFn() : (config.tpSens || 1.5)) || 1.5));
                if (typeof processTrackpadMove === 'function') {
                    const { ix, iy } = processTrackpadMove(dx, dy, dtMs, sens, tpLocalState);
                    if ((ix !== 0 || iy !== 0) && typeof sendBinary === 'function') sendBinary(1, ix, iy);
                } else if (typeof sendBinary === 'function') {
                    sendBinary(1, Math.round(dx * sens), Math.round(dy * sens));
                }
            } else if (ptrs.size === 2 && twoStart) {
                const arr = Array.from(ptrs.values());
                const cx = (arr[0].x + arr[1].x) * 0.5;
                const cy = (arr[0].y + arr[1].y) * 0.5;
                const cdx = cx - twoStart.lx;
                const cdy = cy - twoStart.ly;
                twoStart.lx = cx;
                twoStart.ly = cy;
                if (Math.hypot(cx - twoStart.cx, cy - twoStart.cy) > 8) twoStart.moved = true;
                const scSens = Number(config && config.scrollSens) || 1.2;
                if (typeof processTrackpadScroll === 'function') {
                    const { sx, sy } = processTrackpadScroll(cdx, cdy, scSens, tpLocalState);
                    if (Math.abs(sy) >= 4 && typeof sendBinary === 'function') sendBinary(2, 0, sy);
                    if (Math.abs(sx) >= 6 && typeof sendBinary === 'function') sendBinary(3, sx, 0);
                }
            }
        });

        function onPadUp(e, cancelled) {
            if (!ptrs.has(e.pointerId)) return;
            ptrs.delete(e.pointerId);
            if (ptrs.size === 0) padEl.classList.remove('active-touch');
            const now = (typeof performance !== 'undefined') ? performance.now() : Date.now();
            if (dragHolding && ptrs.size === 0) {
                dragHolding = false;
                if (typeof sendJson === 'function') sendJson({ type: 'left_up' });
                oneStart = null;
                return;
            }
            if (!cancelled && twoStart && ptrs.size === 0) {
                if (!twoStart.moved && (now - twoStart.t) < 280 && typeof sendJson === 'function') {
                    sendJson({ type: 'right_click' });
                    haptic(14);
                }
                twoStart = null;
                return;
            }
            if (!cancelled && oneStart && ptrs.size === 0) {
                if (!oneStart.moved && (now - oneStart.t) < 240 && typeof sendJson === 'function') {
                    sendJson({ type: 'left_click' });
                    lastTapLiftAt = now;
                    haptic(10);
                }
                oneStart = null;
            }
        }
        padEl.addEventListener('pointerup', (e) => onPadUp(e, false));
        padEl.addEventListener('pointercancel', (e) => onPadUp(e, true));

        if (scrollStripEl) {
            let sPtr = null;
            let sAccum = 0;
            scrollStripEl.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                try { scrollStripEl.setPointerCapture(e.pointerId); } catch (_) {}
                sPtr = { id: e.pointerId, y: ptOf(e).y };
                sAccum = 0;
            });
            scrollStripEl.addEventListener('pointermove', (e) => {
                if (!sPtr || sPtr.id !== e.pointerId) return;
                e.preventDefault();
                const ny = ptOf(e).y;
                const dy = ny - sPtr.y;
                sPtr.y = ny;
                sAccum += -dy * 2.4;
                if (Math.abs(sAccum) >= 10) {
                    const step = Math.trunc(sAccum);
                    sAccum -= step;
                    if (typeof sendBinary === 'function') sendBinary(2, 0, step);
                }
            });
            const endScroll = (e) => { if (sPtr && sPtr.id === e.pointerId) sPtr = null; };
            scrollStripEl.addEventListener('pointerup', endScroll);
            scrollStripEl.addEventListener('pointercancel', endScroll);
        }
    }

    function wireMirrorMouseBtn(el, downType, upType) {
        if (!el) return;
        let pid = null;
        el.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            try { el.setPointerCapture(e.pointerId); } catch (_) {}
            pid = e.pointerId;
            el.classList.add('held');
            if (typeof sendJson === 'function') sendJson({ type: downType });
            haptic(12);
        });
        const rel = (e) => {
            if (pid === null || (e && e.pointerId !== undefined && e.pointerId !== pid)) return;
            pid = null;
            el.classList.remove('held');
            if (typeof sendJson === 'function') sendJson({ type: upType });
        };
        el.addEventListener('pointerup', rel);
        el.addEventListener('pointercancel', rel);
    }

    const mirrorSensSlider = document.getElementById('mirror-ctrl-sens');
    const mirrorSensValEl = document.getElementById('mirror-ctrl-sens-val');
    if (mirrorSensSlider) {
        const syncSensLbl = () => {
            if (mirrorSensValEl) mirrorSensValEl.textContent = `${Number(mirrorSensSlider.value || 1.5).toFixed(1)}×`;
        };
        syncSensLbl();
        mirrorSensSlider.addEventListener('input', syncSensLbl);
    }
    attachMirrorTrackpad(
        document.getElementById('mirror-ctrl-pad'),
        document.getElementById('mirror-ctrl-scroll'),
        () => (mirrorSensSlider ? Number(mirrorSensSlider.value || 1.5) : 1.5)
    );
    attachMirrorTrackpad(
        document.getElementById('mirror-mini-pad'),
        null,
        () => (mirrorSensSlider ? Number(mirrorSensSlider.value || 1.4) : 1.4)
    );
    // Edge-mounted fast scroll control for the PC preview, with a short
    // decaying wheel stream after a flick for quick long-page navigation.
    const mirrorEdgeScroll = document.getElementById('mirror-edge-scroll');
    if (mirrorEdgeScroll) {
        let edgePointer = null;
        let edgeLastY = 0;
        let edgeVelocity = 0;
        let edgeFrame = 0;
        let edgeLastAt = 0;
        const edgeEmit = (amount) => {
            const wheel = Math.max(-120, Math.min(120, amount));
            if (Math.abs(wheel) >= 1 && typeof sendBinary === 'function') sendBinary(2, 0, Math.trunc(wheel));
        };
        mirrorEdgeScroll.addEventListener('pointerdown', (e) => {
            e.preventDefault(); e.stopPropagation();
            try { mirrorEdgeScroll.setPointerCapture(e.pointerId); } catch (_) {}
            edgePointer = e.pointerId; edgeLastY = e.clientY; edgeLastAt = performance.now(); edgeVelocity = 0;
            mirrorEdgeScroll.classList.add('is-scrolling');
            if (edgeFrame) cancelAnimationFrame(edgeFrame);
        });
        mirrorEdgeScroll.addEventListener('pointermove', (e) => {
            if (edgePointer !== e.pointerId) return;
            e.preventDefault(); e.stopPropagation();
            const dy = e.clientY - edgeLastY;
            const now = performance.now();
            const dt = Math.max(8, now - edgeLastAt);
            edgeLastY = e.clientY; edgeLastAt = now;
            const delta = -dy * 2.8;
            edgeEmit(delta);
            edgeVelocity = Math.max(-95, Math.min(95, delta * (16 / dt) * 1.35));
        });
        const finishEdgeScroll = (e) => {
            if (edgePointer !== e.pointerId) return;
            edgePointer = null;
            mirrorEdgeScroll.classList.remove('is-scrolling');
            let v = edgeVelocity;
            const tick = () => {
                v *= 0.88;
                if (Math.abs(v) < 2) { edgeFrame = 0; return; }
                edgeEmit(v * 0.16);
                edgeFrame = requestAnimationFrame(tick);
            };
            edgeFrame = requestAnimationFrame(tick);
        };
        mirrorEdgeScroll.addEventListener('pointerup', finishEdgeScroll);
        mirrorEdgeScroll.addEventListener('pointercancel', finishEdgeScroll);
    }
    wireMirrorMouseBtn(document.getElementById('btn-mc-lmb'), 'left_down', 'left_up');
    wireMirrorMouseBtn(document.getElementById('btn-mc-mmb'), 'middle_down', 'middle_up');
    wireMirrorMouseBtn(document.getElementById('btn-mc-rmb'), 'right_down', 'right_up');
    wireMirrorMouseBtn(document.getElementById('btn-mmini-lmb'), 'left_down', 'left_up');
    wireMirrorMouseBtn(document.getElementById('btn-mmini-mmb'), 'middle_down', 'middle_up');
    wireMirrorMouseBtn(document.getElementById('btn-mmini-rmb'), 'right_down', 'right_up');
    wireMirrorMouseBtn(document.getElementById('btn-m-lmb'), 'left_down', 'left_up');
    wireMirrorMouseBtn(document.getElementById('btn-m-mmb'), 'middle_down', 'middle_up');
    wireMirrorMouseBtn(document.getElementById('btn-m-rmb'), 'right_down', 'right_up');

    // Integrated Keyboard & Shortcut Dock
    const mirrorKbMods = new Set();
    function renderMirrorKbModBtns() {
        document.querySelectorAll('#mirror-kb-dock [data-mkb-mod]').forEach((b) => {
            const m = b.getAttribute('data-mkb-mod');
            b.classList.toggle('active', !!(m && mirrorKbMods.has(m)));
        });
    }
    function buildMirrorKbChord(baseKey) {
        const order = ['ctrl', 'shift', 'alt', 'win'];
        const mods = order.filter((m) => mirrorKbMods.has(m));
        if (!mods.length || String(baseKey).includes('+')) return String(baseKey);
        return mods.join('+') + '+' + String(baseKey);
    }
    document.querySelectorAll('#mirror-kb-dock [data-mkb-mod]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const m = btn.getAttribute('data-mkb-mod');
            if (!m) return;
            if (mirrorKbMods.has(m)) mirrorKbMods.delete(m);
            else mirrorKbMods.add(m);
            renderMirrorKbModBtns();
            haptic(10);
        });
    });
    document.querySelectorAll('#mirror-kb-dock [data-mkb-key]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const raw = btn.getAttribute('data-mkb-key');
            if (!raw) return;
            const spec = buildMirrorKbChord(raw);
            if (typeof sendKey === 'function') sendKey(spec);
            if (mirrorKbMods.size) {
                mirrorKbMods.clear();
                renderMirrorKbModBtns();
            }
            haptic(10);
        });
    });
    const mkbInput = document.getElementById('mirror-kb-input');
    function sendMirrorKbInputText(andEnter) {
        if (!mkbInput) return;
        const txt = String(mkbInput.value || '');
        if (txt) {
            sendJson({ type: 'paste_text', value: txt });
            mkbInput.value = '';
        }
        if (andEnter) {
            if (txt) setTimeout(() => { if (typeof sendKey === 'function') sendKey('enter'); }, 35);
            else if (typeof sendKey === 'function') sendKey('enter');
        }
        haptic(12);
    }
    document.getElementById('btn-mkb-send')?.addEventListener('click', () => sendMirrorKbInputText(false));
    document.getElementById('btn-mkb-bksp')?.addEventListener('click', () => {
        if (typeof sendKey === 'function') sendKey('backspace');
        haptic(8);
    });
    document.getElementById('btn-mkb-voice')?.addEventListener('click', () => {
        document.getElementById('btn-tp-mic-fab')?.click();
        haptic(12);
    });
    document.getElementById('btn-mkb-hw')?.addEventListener('click', () => {
        document.querySelector('.tab-btn[data-tab="tab-trackpad"]')?.click();
        setTimeout(() => { document.getElementById('btn-tp-cad-input')?.click(); }, 80);
        haptic(12);
    });
    if (mkbInput) {
        const mirrorKbDock = document.getElementById('mirror-kb-dock');
        const revealMirrorKeyboardInput = () => {
            [100, 320].forEach((delay) => setTimeout(() => {
                if (document.activeElement !== mkbInput) return;
                mkbInput.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
                if (mirrorKbDock && mirrorKbDock.scrollIntoView) mirrorKbDock.scrollIntoView({ behavior: 'smooth', block: 'end', inline: 'nearest' });
            }, delay));
        };
        mkbInput.addEventListener('focus', revealMirrorKeyboardInput);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', () => {
                if (document.activeElement === mkbInput) revealMirrorKeyboardInput();
            }, { passive: true });
        }
        mkbInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                sendMirrorKbInputText(true);
            }
        });
    }

    setMirrorRole(mirrorRole, { silent: true });

    // ====================================================
    // DESKTOP STUDIO VISUAL EFFECTS & PARTICLE ENGINE
    // ====================================================
    function applyUiEffects() {
        const fx = Object.assign({
            surfaceStyle: 'cyber',
            themePreset: 'auto',
            accentColor: '#00e5ff',
            glowIntensity: 65,
            glassBlur: 12,
            uiRadius: 15,
            logoSheen: true,
            tilePulse: true,
            rippleFx: true,
            touchTrailFx: 'neon',
            animSpeed: 'smooth',
            badgeLabel: ''
        }, (config && config.uiEffects) || {});

        const rootEl = document.documentElement;
        const rawSurf = String(fx.surfaceStyle || 'cyber').toLowerCase();
        const surface = (rawSurf === 'light' || rawSurf === 'lite') ? rawSurf : 'cyber';
        rootEl.classList.remove('ui-style-cyber', 'ui-style-light', 'ui-style-lite');
        rootEl.classList.add('ui-style-' + surface);

        ['fx-theme-cyan','fx-theme-amber','fx-theme-crimson','fx-theme-emerald','fx-theme-violet','fx-theme-custom','fx-no-sheen','fx-no-pulse','fx-anim-off','fx-anim-fast'].forEach(c => rootEl.classList.remove(c));
        if (fx.themePreset && fx.themePreset !== 'auto') {
            rootEl.classList.add('fx-theme-' + fx.themePreset);
        }
        if (fx.accentColor) {
            rootEl.style.setProperty('--fx-accent-custom', String(fx.accentColor));
        }
        const glow = Math.max(0, Math.min(100, Number(fx.glowIntensity ?? 65))) / 100;
        const blur = Math.max(0, Math.min(24, Number(fx.glassBlur ?? 12)));
        const rad = Math.max(6, Math.min(24, Number(fx.uiRadius ?? 15)));
        rootEl.style.setProperty('--fx-glow', glow.toFixed(2));
        rootEl.style.setProperty('--fx-blur', blur + 'px');
        rootEl.style.setProperty('--fx-radius', rad + 'px');

        if (surface === 'lite' || fx.logoSheen === false) rootEl.classList.add('fx-no-sheen');
        if (surface === 'lite' || fx.tilePulse === false) rootEl.classList.add('fx-no-pulse');
        if (surface === 'lite' || fx.animSpeed === 'off') rootEl.classList.add('fx-anim-off');
        else if (fx.animSpeed === 'fast') rootEl.classList.add('fx-anim-fast');

        const badge = document.getElementById('studio-custom-badge');
        if (badge) {
            const txt = String(fx.badgeLabel || '').trim();
            badge.textContent = txt;
            badge.style.display = txt ? 'inline-block' : 'none';
        }
        const btnSurfToggle = document.getElementById('btn-toggle-surface-style');
        if (btnSurfToggle) {
            const sIcon = (surface === 'light') ? 'zap' : (surface === 'lite' ? 'moon' : 'sun');
            btnSurfToggle.innerHTML = `<svg class="mt-ic" aria-hidden="true"><use href="#ic-${sIcon}"></use></svg>`;
            btnSurfToggle.title = (surface === 'light')
                ? 'Chuyển sang Apple Lite (Tinh giảm cho máy yếu)'
                : (surface === 'lite' ? 'Chuyển sang Apple Dark Glass (Tối)' : 'Chuyển sang Apple Light Glass (Sáng)');
        }
        const btnCyber = document.getElementById('btn-surface-cyber');
        const btnLight = document.getElementById('btn-surface-light');
        const btnLite = document.getElementById('btn-surface-lite');
        if (btnCyber) btnCyber.classList.toggle('active', surface === 'cyber');
        if (btnLight) btnLight.classList.toggle('active', surface === 'light');
        if (btnLite) btnLite.classList.toggle('active', surface === 'lite');
    }
    function setSurfaceStyle(nextStyle) {
        const s = String(nextStyle || 'cyber').toLowerCase();
        const clean = (s === 'light' || s === 'lite') ? s : 'cyber';
        if (!config.uiEffects || typeof config.uiEffects !== 'object') config.uiEffects = {};
        config.uiEffects.surfaceStyle = clean;
        applyUiEffects();
        saveSettings();
        haptic(10);
    }
    const _btnSurfHeader = document.getElementById('btn-toggle-surface-style');
    if (_btnSurfHeader) {
        _btnSurfHeader.addEventListener('click', () => {
            const cur = String((config.uiEffects && config.uiEffects.surfaceStyle) || 'cyber').toLowerCase();
            const next = (cur === 'cyber') ? 'light' : (cur === 'light' ? 'lite' : 'cyber');
            setSurfaceStyle(next);
        });
    }
    const _btnSurfCyber = document.getElementById('btn-surface-cyber');
    if (_btnSurfCyber) _btnSurfCyber.addEventListener('click', () => setSurfaceStyle('cyber'));
    const _btnSurfLight = document.getElementById('btn-surface-light');
    if (_btnSurfLight) _btnSurfLight.addEventListener('click', () => setSurfaceStyle('light'));
    const _btnSurfLite = document.getElementById('btn-surface-lite');
    if (_btnSurfLite) _btnSurfLite.addEventListener('click', () => setSurfaceStyle('lite'));
    applyUiEffects();

    function clampKeyBox(b) {
        const r4 = (n) => Math.round(n * 10000) / 10000;
        const w = Math.max(0.08, Math.min(1, Number((b && b.w) ?? 0.25)));
        const h = Math.max(0.06, Math.min(1, Number((b && b.h) ?? 0.125)));
        const x = Math.max(0, Math.min(1 - w, Number((b && b.x) ?? 0)));
        const y = Math.max(0, Math.min(1 - h, Number((b && b.y) ?? 0)));
        return { x: r4(x), y: r4(y), w: r4(w), h: r4(h), vis: !(b && b.vis === false) };
    }

    function applyDrawerKeyBoxes(stageId, attrName, customClass, customMap, cols, rows, defMap) {
        const rootEl = document.documentElement;
        const stageEl = document.getElementById(stageId);
        if (!stageEl) return;
        const c = Math.max(4, Math.min(24, Number(cols) || 8));
        const r = Math.max(4, Math.min(24, Number(rows) || 12));
        stageEl.style.setProperty('--gcols', String(c));
        stageEl.style.setProperty('--grows', String(r));
        const hasCustom = !!(customMap && typeof customMap === 'object' && Object.keys(customMap).length > 0);
        if (!hasCustom) {
            rootEl.classList.remove(customClass);
            stageEl.querySelectorAll('[' + attrName + ']').forEach(el => {
                el.style.removeProperty('--kx');
                el.style.removeProperty('--ky');
                el.style.removeProperty('--kw');
                el.style.removeProperty('--kh');
                delete el.dataset.keyHidden;
            });
            return;
        }
        rootEl.classList.add(customClass);
        stageEl.querySelectorAll('[' + attrName + ']').forEach(el => {
            const id = el.getAttribute(attrName);
            const box = clampKeyBox(customMap[id] || defMap[id] || {});
            el.style.setProperty('--kx', box.x);
            el.style.setProperty('--ky', box.y);
            el.style.setProperty('--kw', box.w);
            el.style.setProperty('--kh', box.h);
            el.dataset.keyHidden = (box.vis === false) ? 'true' : 'false';
        });
    }

    // ======================================================
    // TRACKPAD FULL-PAGE LAYOUT STUDIO + 3D BAR CONFIGURATOR
    // ======================================================

    function cloneTpJson(v, fb) {
        try { return JSON.parse(JSON.stringify(v)); } catch (_) { return fb; }
    }
    function getTpLayoutOrientKey() {
        const soft = (typeof getSoftLandscapeMode === 'function') ? getSoftLandscapeMode() : 0;
        if (soft !== 0) return 'landscape';
        return ((window.innerWidth || 0) > (window.innerHeight || 0)) ? 'landscape' : 'portrait';
    }
    function normalizeTpCadBarItem(item) {
        if (!item || typeof item !== 'object') return item;
        const k = String(item.kind || 'func');
        if (k === 'hold' || k === 'hold_shift' || k === 'mouse' || k === 'builtin_fit') return item;
        const cmdStr = String(item.command || '').trim().toLowerCase();
        const rawKey = String(item.key || (cmdStr.startsWith('key:') ? cmdStr.slice(4) : '') || '').trim().toLowerCase();
        const modVk = TP_STANDALONE_MOD_VK[rawKey];
        if (modVk) {
            return {
                ...item,
                kind: 'hold_key',
                action: modVk,
                key: modVk,
                command: 'key:' + modVk,
            };
        }
        return item;
    }
    function getTpCadBarItems() {
        const raw = (config && config.tabUiConfig && Array.isArray(config.tabUiConfig.tpCadBarItems) && config.tabUiConfig.tpCadBarItems.length)
            ? config.tabUiConfig.tpCadBarItems
            : DEFAULT_TP_CAD_BAR_ITEMS;
        const knownBuiltins = new Set(DEFAULT_TP_CAD_BAR_ITEMS.map((d) => d.id));
        const seen = new Set();
        const out = [];
        raw.forEach((item) => {
            if (!item || !item.id || seen.has(item.id)) return;
            seen.add(item.id);
            const def = DEFAULT_TP_CAD_BAR_ITEMS.find((d) => d.id === item.id);
            out.push(normalizeTpCadBarItem(def ? { ...def, ...item } : { ...item, custom: !knownBuiltins.has(item.id) }));
        });
        DEFAULT_TP_CAD_BAR_ITEMS.forEach((def) => {
            if (!seen.has(def.id)) out.push({ ...def });
        });
        return out;
    }
    function saveTpCadBarItems(items) {
        if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
        config.tabUiConfig.tpCadBarItems = cloneTpJson(items, null);
        applyTpCadBarItems();
    }
    function getTpInputBarItems() {
        const raw = (config && config.tabUiConfig && Array.isArray(config.tabUiConfig.tpInputBarItems) && config.tabUiConfig.tpInputBarItems.length)
            ? config.tabUiConfig.tpInputBarItems
            : DEFAULT_TP_INPUT_BAR_ITEMS;
        const knownBuiltins = new Set(DEFAULT_TP_INPUT_BAR_ITEMS.map((d) => d.id));
        const seen = new Set();
        const out = [];
        raw.forEach((item) => {
            if (!item || !item.id || seen.has(item.id)) return;
            seen.add(item.id);
            const def = DEFAULT_TP_INPUT_BAR_ITEMS.find((d) => d.id === item.id);
            out.push(normalizeTpCadBarItem(def ? { ...def, ...item } : { ...item, custom: !knownBuiltins.has(item.id) }));
        });
        DEFAULT_TP_INPUT_BAR_ITEMS.forEach((def) => {
            if (!seen.has(def.id)) out.push({ ...def });
        });
        return out;
    }
    function saveTpInputBarItems(items) {
        if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
        config.tabUiConfig.tpInputBarItems = cloneTpJson(items, null);
        applyTpInputBarItems();
    }
    function bindTpInputBarHoldKey(btn, itemId) {
        if (!btn) return;
        if (!btn.dataset) btn.dataset = {};
        if (btn.dataset.inpHoldWired) return;
        btn.dataset.inpHoldWired = '1';

        let ptrId = null;
        let downAt = 0;
        let downSeq = 0;
        let startY = 0;
        let swipedUp = false;
        let wasLocked = false;
        let activeVk = '';
        let activeLbl = '';

        btn.addEventListener('pointerdown', (e) => {
            if (tpInputEditMode) return;
            const cur = getTpInputBarItems().find((x) => x.id === itemId);
            if (!cur || cur.kind !== 'hold_key') return;
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            if (ptrId !== null && ptrId !== e.pointerId) return;
            try { btn.setPointerCapture(e.pointerId); } catch (_) {}
            const vk = String(cur.key || cur.action || 'lctrl').trim().toLowerCase();
            wasLocked = !!(btn.classList && btn.classList.contains('locked')) || tpCustomHeldKeys.has(vk);
            activeVk = vk;
            activeLbl = cur.label || vk.toUpperCase();
            ptrId = e.pointerId;
            startY = e ? (e.clientY || 0) : 0;
            downAt = performance.now();
            downSeq = tpHoldActivitySeq;
            swipedUp = false;
            if (!tpCustomHeldKeys.has(vk)) {
                tpCustomHeldKeys.add(vk);
                sendJson({ type: 'key_down', value: vk });
            }
            if (btn.classList) btn.classList.add('active', 'cad-custom-hold');
            showTpHud(wasLocked ? `🔓 Chạm để nhả ${activeLbl}` : `🔒 Đang giữ ${activeLbl}`);
            haptic(14);
        });
        btn.addEventListener('pointermove', (e) => {
            if (!activeVk || ptrId !== e.pointerId) return;
            if (startY - (e.clientY || 0) > 22) swipedUp = true;
        });
        const onEnd = (e) => {
            if (!activeVk || !e || ptrId !== e.pointerId) return;
            try { btn.releasePointerCapture(e.pointerId); } catch (_) {}
            ptrId = null;
            const vkDone = activeVk;
            const lblDone = activeLbl;
            const elapsed = performance.now() - downAt;
            const usedWhileHeld = tpHoldActivitySeq > downSeq;
            activeVk = '';
            activeLbl = '';
            btn.dataset.suppressQuickClick = '1';
            if (e.type === 'pointercancel') {
                if (!wasLocked) {
                    tpCustomHeldKeys.delete(vkDone);
                    sendJson({ type: 'key_up', value: vkDone });
                    if (btn.classList) btn.classList.remove('active', 'locked', 'cad-custom-hold');
                }
            } else if (wasLocked && !swipedUp) {
                tpCustomHeldKeys.delete(vkDone);
                sendJson({ type: 'key_up', value: vkDone });
                if (btn.classList) btn.classList.remove('active', 'locked');
                showTpHud(`Đã nhả ${lblDone || vkDone.toUpperCase()}`);
                haptic(12);
            } else if (swipedUp || (!usedWhileHeld && elapsed < 350)) {
                if (btn.classList) btn.classList.add('active', 'locked', 'cad-custom-hold');
                showTpHud(`🔒 Đang giữ ${lblDone || vkDone.toUpperCase()} · Chạm lại để nhả`);
                haptic(26);
            } else {
                tpCustomHeldKeys.delete(vkDone);
                sendJson({ type: 'key_up', value: vkDone });
                if (btn.classList) btn.classList.remove('active', 'locked');
                haptic(12);
            }
            swipedUp = false;
        };
        btn.addEventListener('pointerup', onEnd);
        btn.addEventListener('pointercancel', onEnd);
    }
    function applyTpInputBarItems() {
        const barEl = document.getElementById('drawer-inp-toolbar');
        if (!barEl) return;
        const tu = getTpUiCfg();
        const hasCustomList = Array.isArray(tu.tpInputBarItems) && tu.tpInputBarItems.length > 0;
        const items = getTpInputBarItems();
        const customIds = new Set(items.filter((it) => it.custom || !it.builtinId).map((it) => it.id));

        if (typeof barEl.querySelectorAll === 'function') {
            barEl.querySelectorAll('.drawer-fx-btn.drawer-inp-custom').forEach((btn) => {
                if (!customIds.has(btn.dataset.inpItemId)) {
                    if (typeof btn.remove === 'function') btn.remove();
                }
            });
        }

        items.forEach((item, idx) => {
            let btn = item.builtinId ? document.getElementById(item.builtinId) : null;
            if (!btn) {
                if (typeof barEl.querySelector === 'function') {
                    const qBtn = barEl.querySelector(`.drawer-fx-btn.drawer-inp-custom[data-inp-item-id="${item.id}"]`);
                    if (qBtn && qBtn.dataset && qBtn.dataset.inpItemId === item.id) btn = qBtn;
                }
                if (!btn && Array.isArray(barEl.children)) {
                    btn = barEl.children.find((c) => c && c.dataset && c.dataset.inpItemId === item.id) || null;
                }
                if (!btn) {
                    btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'sub-bar-btn drawer-fx-btn btn-fx-ghost drawer-inp-custom';
                    btn.textContent = (item.icon ? (item.icon + ' ') : '') + (item.label || 'Lệnh');
                    barEl.appendChild(btn);
                }
                bindTpInputBarHoldKey(btn, item.id);
                if (!btn.dataset.inpCustomClickWired) {
                    btn.dataset.inpCustomClickWired = '1';
                    btn.addEventListener('click', () => {
                        if (tpInputEditMode) return;
                        if (btn.dataset && btn.dataset.suppressQuickClick === '1') {
                            delete btn.dataset.suppressQuickClick;
                            return;
                        }
                        const cur = getTpInputBarItems().find((x) => x.id === item.id) || item;
                        executeTpInputToolbarItem(cur);
                    });
                }
            } else {
                bindTpInputBarHoldKey(btn, item.id);
            }
            if (!btn) return;
            if (!btn.style) btn.style = {};
            btn.style.order = String(idx + 1);
            btn.hidden = item.visible === false;
            if (!btn.dataset) btn.dataset = {};
            btn.dataset.inpItemId = item.id;
            btn.dataset.inpSpan = String(Number(item.span) === 2 ? 2 : 1);
            if (hasCustomList) {
                btn.style.gridColumn = Number(item.span) === 2 ? 'span 2' : '';
            } else {
                btn.style.gridColumn = '';
            }
            if (btn.classList) {
                btn.classList.toggle('cad-custom-hold', item.kind === 'hold_key');
            }
            if (item.builtinId) {
                const def = DEFAULT_TP_INPUT_BAR_ITEMS.find((d) => d.id === item.id);
                if (item.id === 'inp_voice') {
                    if (item.kind !== 'builtin_voice') {
                        btn.textContent = (item.icon ? (item.icon + ' ') : '') + (item.label || 'Lệnh');
                    } else if (def && item.label && item.label !== def.label) {
                        btn.textContent = (item.icon ? (item.icon + ' ') : '') + item.label;
                    }
                } else if (def && (item.label !== def.label || item.kind !== def.kind || (item.command || '') !== (def.command || ''))) {
                    btn.textContent = (item.icon ? (item.icon + ' ') : '') + (item.label || def.label);
                }
            } else {
                btn.textContent = (item.icon ? (item.icon + ' ') : '') + (item.label || 'Lệnh');
            }
        });
        if (typeof cadInputDrawer !== 'undefined' && cadInputDrawer && cadInputDrawer.classList && cadInputDrawer.classList.contains('kb-docked')) {
            syncInputDrawerKeyboardDock();
        }
    }
    function applyTpCadBarItems() {
        const barEl = document.getElementById('tp-cad-bar');
        if (!barEl) return;
        const tu = getTpUiCfg();
        const hasCustomList = Array.isArray(tu.tpCadBarItems) && tu.tpCadBarItems.length > 0;
        const items = getTpCadBarItems();
        const customIds = new Set(items.filter((it) => it.custom || !it.builtinId).map((it) => it.id));

        if (typeof barEl.querySelectorAll === 'function') {
            barEl.querySelectorAll('.tp-cad-btn.cad-custom').forEach((btn) => {
                if (!customIds.has(btn.dataset.cadItemId)) {
                    if (typeof btn.remove === 'function') btn.remove();
                }
            });
        }

        const isHoriz = (barEl.classList && barEl.classList.contains('tp-cadbar-horiz'))
            || document.documentElement.classList.contains('tp-cadpos-top')
            || document.documentElement.classList.contains('tp-cadpos-bottom');

        items.forEach((item, idx) => {
            let btn = item.builtinId ? document.getElementById(item.builtinId) : null;
            if (!btn) {
                if (typeof barEl.querySelector === 'function') {
                    const qBtn = barEl.querySelector(`.tp-cad-btn.cad-custom[data-cad-item-id="${item.id}"]`);
                    if (qBtn && qBtn.dataset && qBtn.dataset.cadItemId === item.id) btn = qBtn;
                }
                if (!btn && Array.isArray(barEl.children)) {
                    btn = barEl.children.find((c) => c && c.dataset && c.dataset.cadItemId === item.id) || null;
                }
                if (!btn) {
                    btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'tp-cad-btn cad-fn cad-custom';
                    const mainSp = document.createElement('span');
                    mainSp.className = 'cad-main';
                    const icoSp = document.createElement('span');
                    icoSp.className = 'cad-ico';
                    icoSp.textContent = item.icon || '⚡';
                    const txtSp = document.createElement('span');
                    txtSp.className = 'cad-txt';
                    txtSp.textContent = item.label || 'Lệnh';
                    mainSp.appendChild(icoSp);
                    mainSp.appendChild(txtSp);
                    btn.appendChild(mainSp);
                    barEl.appendChild(btn);
                }
                bindTpCadHoldAndQuickEdit(btn, item.id);
                if (!btn.dataset.customClickWired) {
                    btn.dataset.customClickWired = '1';
                    btn.addEventListener('click', () => {
                        if (tpLayoutEditMode) return;
                        if (btn.dataset && btn.dataset.suppressQuickClick === '1') {
                            delete btn.dataset.suppressQuickClick;
                            return;
                        }
                        const cur = getTpCadBarItems().find((x) => x.id === item.id) || item;
                        if (cur.kind === 'hold' || cur.kind === 'hold_shift' || cur.kind === 'hold_key') return;
                        if (cur.kind === 'mouse') {
                            sendJson({ type: cur.action || 'left_click' });
                            showTpHud(`🖱 ${cur.label}`);
                            haptic(14);
                            return;
                        }
                        if (cur.kind === 'builtin_fit') {
                            if (activeProfile && activeProfile.id === 'autocad') sendJson({ type: 'cad_cli', value: 'z;e', submit: 'space' });
                            else sendKey((activeProfile && activeProfile.fitKey) || 'f6');
                            showTpHud(`🎯 ${cur.label}`);
                            haptic(16);
                            return;
                        }
                        triggerCadMacro({ label: cur.label, command: cur.command || '', key: cur.key || '' });
                        showTpHud(`⚡ ${cur.label}`);
                    });
                }
            }
            if (!btn) return;
            if (!btn.style) btn.style = {};
            btn.style.order = String(idx + 1);
            if (hasCustomList) {
                btn.style.gridColumn = (!isHoriz && Number(item.span) === 2) ? '1 / -1' : (isHoriz ? '' : 'auto');
            } else {
                btn.style.gridColumn = '';
            }
            btn.hidden = item.visible === false;
            if (!btn.dataset) btn.dataset = {};
            btn.dataset.cadItemId = item.id;
            btn.dataset.cadSpan = String(Number(item.span) === 2 ? 2 : 1);

            if (item.builtinId) {
                const txtNode = typeof btn.querySelector === 'function' ? btn.querySelector('.cad-txt') : null;
                const mainNode = typeof btn.querySelector === 'function' ? btn.querySelector('.cad-main') : null;
                if (txtNode && item.label) {
                    txtNode.textContent = item.label;
                } else if (mainNode && !txtNode && item.label && item.kind !== 'hold_shift') {
                    mainNode.textContent = item.label;
                } else if (mainNode && item.kind === 'hold_shift' && !tpShiftLocked && item.label) {
                    mainNode.textContent = item.label;
                }
                if (btn.classList) {
                    btn.classList.toggle('cad-custom-hold', item.kind === 'hold_key');
                }
                const def = DEFAULT_TP_CAD_BAR_ITEMS.find((d) => d.id === item.id);
                const isDefaultCmd = def && (item.command || '') === (def.command || '') && (item.key || '') === (def.key || '');
                if (!isDefaultCmd && (item.command || item.key) && item.kind !== 'hold' && item.kind !== 'hold_shift') {
                    btn.dataset.cadCustomCmd = item.command || ('key:' + item.key);
                    btn.dataset.cadCustomKey = item.key || '';
                    btn.dataset.cadCustomLbl = item.label || (def && def.label) || item.id;
                } else {
                    delete btn.dataset.cadCustomCmd;
                    delete btn.dataset.cadCustomKey;
                    delete btn.dataset.cadCustomLbl;
                }
            } else {
                const icoEl = typeof btn.querySelector === 'function' ? btn.querySelector('.cad-ico') : null;
                const txtEl = typeof btn.querySelector === 'function' ? btn.querySelector('.cad-txt') : null;
                if (icoEl) icoEl.textContent = item.icon || '⚡';
                if (txtEl) txtEl.textContent = item.label || 'Lệnh';
                if (btn.classList) {
                    btn.classList.toggle('cad-custom-hold', item.kind === 'hold_key');
                }
                btn.title = item.command || item.key || item.label || '';
            }
        });
    }
    function rectToLocalPct(elRect, parentRect) {
        if (!elRect || !parentRect || typeof mapLocalPointInRect !== 'function') return null;
        const p1 = mapLocalPointInRect(elRect.left, elRect.top, parentRect);
        const p2 = mapLocalPointInRect(elRect.right, elRect.bottom, parentRect);
        const minX = Math.min(p1.x, p2.x);
        const maxX = Math.max(p1.x, p2.x);
        const minY = Math.min(p1.y, p2.y);
        const maxY = Math.max(p1.y, p2.y);
        const pw = Math.max(1, p1.w || parentRect.width || 390);
        const ph = Math.max(1, p1.h || parentRect.height || 600);
        const r1 = (n) => Math.round(Math.max(0, Math.min(100, n)) * 10) / 10;
        const x = r1((minX / pw) * 100);
        const y = r1((minY / ph) * 100);
        const w = r1(Math.max(8, Math.min(100 - x, ((maxX - minX) / pw) * 100)));
        const h = r1(Math.max(6, Math.min(100 - y, ((maxY - minY) / ph) * 100)));
        return { x, y, w, h };
    }
    function clampTpBlockBox(box, meta) {
        const minW = (meta && meta.minW) || 10;
        const minH = (meta && meta.minH) || 8;
        const r1 = (n) => Math.round(n * 10) / 10;
        const w = r1(Math.max(minW, Math.min(100, Number((box && box.w) ?? 40))));
        const h = r1(Math.max(minH, Math.min(100, Number((box && box.h) ?? 20))));
        const x = r1(Math.max(0, Math.min(100 - w, Number((box && box.x) ?? 0))));
        const y = r1(Math.max(0, Math.min(100 - h, Number((box && box.y) ?? 0))));
        return { x, y, w, h };
    }
    function captureCurrentTpLayout(orientKey) {
        const key = orientKey || getTpLayoutOrientKey();
        const fb = TP_LAYOUT_FALLBACKS[key] || TP_LAYOUT_FALLBACKS.portrait;
        const tabEl = document.getElementById('tab-trackpad');
        const surfEl = document.getElementById('tp-surface');
        const tabRect = tabEl && typeof tabEl.getBoundingClientRect === 'function' ? tabEl.getBoundingClientRect() : null;
        const surfRect = surfEl && typeof surfEl.getBoundingClientRect === 'function' ? surfEl.getBoundingClientRect() : null;
        const out = cloneTpJson(fb, {});
        TP_BLOCK_META.forEach((m) => {
            const el = document.getElementById(m.id);
            if (!el || el.hidden || !tabRect || tabRect.width < 20 || tabRect.height < 20) return;
            const r = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
            if (!r || r.width < 4 || r.height < 4) return;
            const box = rectToLocalPct(r, tabRect);
            if (box) out[m.key] = clampTpBlockBox(box, m);
        });
        TP_OVERLAY_META.forEach((m) => {
            const el = document.getElementById(m.id);
            if (!el || el.hidden || !surfRect || surfRect.width < 20 || surfRect.height < 20) return;
            const r = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
            if (!r || r.width < 4 || r.height < 4) return;
            const box = rectToLocalPct(r, surfRect);
            if (box) out[m.key] = { x: Math.max(0, Math.min(88, box.x)), y: Math.max(0, Math.min(88, box.y)) };
        });
        return out;
    }
    function isTpAutoReflowOn() {
        return getTpUiCfg().tpLayoutAutoReflow !== false;
    }
    function tpBoxesOverlap(a, b, tol = 0.05) {
        if (!a || !b) return false;
        return a.x < b.x + b.w - tol && a.x + a.w > b.x + tol && a.y < b.y + b.h - tol && a.y + a.h > b.y + tol;
    }
    function resolveTpCollision(box, obs, meta, allowSlide) {
        if (!tpBoxesOverlap(box, obs)) return { ...box };
        const minW = (meta && meta.minW) || 10;
        const minH = (meta && meta.minH) || 8;
        const g = TP_REFLOW_GAP;
        const r1 = (n) => Math.round(n * 10) / 10;
        const right = box.x + box.w;
        const bottom = box.y + box.h;
        const obsR = obs.x + obs.w;
        const obsB = obs.y + obs.h;

        const trims = [
            { x: box.x, y: box.y, w: box.w, h: r1(obs.y - g - box.y) },
            { x: box.x, y: r1(obsB + g), w: box.w, h: r1(bottom - (obsB + g)) },
            { x: box.x, y: box.y, w: r1(obs.x - g - box.x), h: box.h },
            { x: r1(obsR + g), y: box.y, w: r1(right - (obsR + g)), h: box.h },
        ].filter((c) => c.x >= -0.05 && c.y >= -0.05 && c.x + c.w <= 100.05 && c.y + c.h <= 100.05);

        const validTrims = trims
            .filter((c) => c.w >= minW && c.h >= minH)
            .map((c) => clampTpBlockBox(c, meta))
            .filter((c) => !tpBoxesOverlap(c, obs));

        if (!allowSlide) {
            if (validTrims.length) {
                validTrims.sort((a, b) => (b.w * b.h) - (a.w * a.h));
                return validTrims[0];
            }
            const posTrims = trims.filter((c) => c.w > 2 && c.h > 2);
            if (posTrims.length) {
                posTrims.sort((a, b) => (b.w * b.h) - (a.w * a.h));
                return { x: Math.max(0, posTrims[0].x), y: Math.max(0, posTrims[0].y), w: posTrims[0].w, h: posTrims[0].h };
            }
            return { ...box };
        }

        const origArea = Math.max(1, box.w * box.h);
        const goodTrims = validTrims.filter((c) => (c.w * c.h) >= origArea * 0.55);
        if (goodTrims.length) {
            goodTrims.sort((a, b) => (b.w * b.h) - (a.w * a.h));
            return goodTrims[0];
        }

        const slides = [
            { x: r1(obsR + g), y: box.y, w: box.w, h: box.h },
            { x: r1(obs.x - g - box.w), y: box.y, w: box.w, h: box.h },
            { x: box.x, y: r1(obsB + g), w: box.w, h: box.h },
            { x: box.x, y: r1(obs.y - g - box.h), w: box.w, h: box.h },
        ]
            .filter((c) => c.x >= 0 && c.y >= 0 && c.x + c.w <= 100 && c.y + c.h <= 100)
            .filter((c) => !tpBoxesOverlap(c, obs));

        if (slides.length) {
            slides.sort((a, b) => Math.hypot(a.x - box.x, a.y - box.y) - Math.hypot(b.x - box.x, b.y - box.y));
            return clampTpBlockBox(slides[0], meta);
        }
        if (validTrims.length) {
            validTrims.sort((a, b) => (b.w * b.h) - (a.w * a.h));
            return validTrims[0];
        }
        return { ...box };
    }
    function expandDockedRail(box, obstacles, meta) {
        const g = TP_REFLOW_GAP;
        const r1 = (n) => Math.round(n * 10) / 10;
        let out = { ...box };
        if (out.h >= 35 && out.w <= 34 && (out.x <= 4 || out.x + out.w >= 96)) {
            let minY = 0;
            let maxY = 100;
            obstacles.forEach((o) => {
                if (o.x < out.x + out.w - 0.05 && o.x + o.w > out.x + 0.05) {
                    if (o.y + o.h <= out.y + 1) minY = Math.max(minY, o.y + o.h + g);
                    if (o.y >= out.y + out.h - 1) maxY = Math.min(maxY, o.y - g);
                }
            });
            if (maxY - minY >= ((meta && meta.minH) || 8)) {
                out.y = r1(minY);
                out.h = r1(maxY - minY);
            }
        } else if (out.w >= 50 && out.h <= 42) {
            let minX = 0;
            let maxX = 100;
            obstacles.forEach((o) => {
                if (o.y < out.y + out.h - 0.05 && o.y + o.h > out.y + 0.05) {
                    if (o.x + o.w <= out.x + 1) minX = Math.max(minX, o.x + o.w + g);
                    if (o.x >= out.x + out.w - 1) maxX = Math.min(maxX, o.x - g);
                }
            });
            if (maxX - minX >= ((meta && meta.minW) || 10)) {
                out.x = r1(minX);
                out.w = r1(maxX - minX);
            }
        }
        return clampTpBlockBox(out, meta);
    }
    function computeEffectiveTpLayout(savedBox, vis, autoReflow) {
        const orient = getTpLayoutOrientKey();
        const fb = TP_LAYOUT_FALLBACKS[orient] || TP_LAYOUT_FALLBACKS.portrait;
        const metaMap = {};
        TP_BLOCK_META.forEach((m) => { metaMap[m.key] = m; });
        const raw = {};
        TP_BLOCK_META.forEach((m) => {
            raw[m.key] = clampTpBlockBox((savedBox && savedBox[m.key]) || fb[m.key], m);
        });
        if (!autoReflow) return raw;

        const out = cloneTpJson(raw, {});
        const placed = [];
        if (vis.mouse) placed.push(out.mouse);

        ['adapt', 'wheel', 'cadbar'].forEach((k) => {
            if (!vis[k]) return;
            let cur = { ...raw[k] };
            for (let pass = 0; pass < 2; pass++) {
                placed.forEach((obs) => {
                    cur = resolveTpCollision(cur, obs, metaMap[k], true);
                });
            }
            cur = expandDockedRail(cur, placed, metaMap[k]);
            out[k] = cur;
            placed.push(cur);
        });

        let surf = { x: 0, y: 0, w: 100, h: 100 };
        for (let pass = 0; pass < 2; pass++) {
            placed.forEach((obs) => {
                surf = resolveTpCollision(surf, obs, metaMap.surface, false);
            });
        }
        out.surface = surf;
        return out;
    }

    function applyTpCustomLayout() {
        const rootEl = document.documentElement;
        const tu = getTpUiCfg();
        const orient = getTpLayoutOrientKey();
        const layoutAll = (tu.tpCustomLayout && typeof tu.tpCustomLayout === 'object') ? tu.tpCustomLayout : null;
        const orientBox = (layoutAll && layoutAll[orient] && typeof layoutAll[orient] === 'object') ? layoutAll[orient] : null;
        const autoReflow = isTpAutoReflowOn();
        const vis = {
            surface: true,
            wheel: tu.tpWheelPos !== 'hidden',
            cadbar: !!tu.tpShowCadBar,
            adapt: !!tu.tpShowAdaptDeck,
            mouse: true,
        };
        const effective = orientBox ? computeEffectiveTpLayout(orientBox, vis, autoReflow) : null;
        lastEffectiveTpLayout = effective;

        TP_BLOCK_META.forEach((m) => {
            const el = document.getElementById(m.id);
            if (!el) return;
            if (!el.dataset) el.dataset = {};
            el.dataset.tpEditBlock = m.key;
            el.dataset.tpEditLabel = (m.key === 'surface' && autoReflow && orientBox) ? 'Trackpad (Tự co dãn)' : m.label;
            if (!effective) {
                ['--tp-x', '--tp-y', '--tp-w', '--tp-h'].forEach((p) => { if (el.style && typeof el.style.removeProperty === 'function') el.style.removeProperty(p); });
                if (el.style) { el.style.left = ''; el.style.top = ''; el.style.width = ''; el.style.height = ''; }
                if (el.classList) el.classList.remove('tp-wheel-horiz', 'tp-cadbar-horiz', 'tp-cadbar-vert');
                return;
            }
            const box = effective[m.key];
            if (el.style) {
                if (typeof el.style.setProperty === 'function') {
                    el.style.setProperty('--tp-x', box.x + '%');
                    el.style.setProperty('--tp-y', box.y + '%');
                    el.style.setProperty('--tp-w', box.w + '%');
                    el.style.setProperty('--tp-h', box.h + '%');
                }
                el.style.left = box.x + '%';
                el.style.top = box.y + '%';
                el.style.width = box.w + '%';
                el.style.height = box.h + '%';
            }
            if (m.key === 'wheel' && el.classList) {
                el.classList.toggle('tp-wheel-horiz', box.w > box.h * 1.15);
            }
            if (m.key === 'cadbar' && el.classList) {
                const isH = box.w > box.h * 1.15;
                el.classList.toggle('tp-cadbar-horiz', isH);
                el.classList.toggle('tp-cadbar-vert', !isH);
            }
        });

        TP_OVERLAY_META.forEach((m) => {
            const el = document.getElementById(m.id);
            if (!el) return;
            if (!el.dataset) el.dataset = {};
            el.dataset.tpEditOverlay = m.key;
            const ov = orientBox && orientBox[m.key];
            if (!orientBox || !ov || typeof ov.x !== 'number' || typeof ov.y !== 'number') {
                if (el.style && typeof el.style.removeProperty === 'function') {
                    el.style.removeProperty('--tp-ox');
                    el.style.removeProperty('--tp-oy');
                }
                if (el.style) { el.style.left = ''; el.style.top = ''; el.style.right = ''; el.style.bottom = ''; }
                delete el.dataset.tpOvCustom;
                return;
            }
            const ox = Math.round(Math.max(0, Math.min(88, ov.x)) * 10) / 10;
            const oy = Math.round(Math.max(0, Math.min(88, ov.y)) * 10) / 10;
            el.dataset.tpOvCustom = '1';
            if (el.style) {
                if (typeof el.style.setProperty === 'function') {
                    el.style.setProperty('--tp-ox', ox + '%');
                    el.style.setProperty('--tp-oy', oy + '%');
                }
                el.style.left = ox + '%';
                el.style.top = oy + '%';
                el.style.right = 'auto';
                el.style.bottom = 'auto';
            }
        });

        rootEl.classList.toggle('tp-custom-layout', !!orientBox);
        rootEl.classList.toggle('tp-autoreflow-on', !!(orientBox && autoReflow));
        if (orientBox) applyTpCadBarItems();
    }
    function syncTpEditBarButtons() {
        const tu = getTpUiCfg();
        const tog3d = document.getElementById('btn-tp-leb-tog3d');
        const togAdapt = document.getElementById('btn-tp-leb-togadapt');
        const snapBtn = document.getElementById('btn-tp-leb-snap');
        const reflowBtn = document.getElementById('btn-tp-leb-reflow');
        const titleEl = document.getElementById('tp-leb-title');
        const autoReflow = isTpAutoReflowOn();
        if (tog3d) tog3d.classList.toggle('active', !!tu.tpShowCadBar);
        if (togAdapt) togAdapt.classList.toggle('active', !!tu.tpShowAdaptDeck);
        if (snapBtn) {
            snapBtn.classList.toggle('active', !!tpLayoutSnap);
            snapBtn.textContent = tpLayoutSnap ? '🧲 Lưới: BẬT' : '🧲 Lưới: TẮT';
        }
        if (reflowBtn) {
            reflowBtn.classList.toggle('active', autoReflow);
            reflowBtn.textContent = autoReflow ? '✨ Co dãn: BẬT' : '✨ Co dãn: TẮT';
        }
        if (titleEl) {
            titleEl.textContent = getTpLayoutOrientKey() === 'landscape'
                ? '🎨 Bố cục Ngang · Kéo góc ◢ để đổi cỡ · Chạm phím 3D để sửa'
                : '🎨 Bố cục Dọc · Kéo góc ◢ để đổi cỡ · Chạm phím 3D để sửa';
        }
    }
    function closeTpCadKeyEditor() {
        const bd = document.getElementById('tp-cadkey-backdrop');
        if (bd) bd.hidden = true;
        tpEditingCadKeyId = null;
        tpCadKeyDraft = null;
    }
    function getTpCadKeyCatalogGroups() {
        const cats = {
            popular: { id: 'popular', label: '★ Phổ biến', items: [] },
            inv_part: { id: 'inv_part', label: 'Inventor Part', items: [] },
            inv_sketch: { id: 'inv_sketch', label: 'Inventor Sketch', items: [] },
            inv_asm: { id: 'inv_asm', label: 'Asm · Draw · Sheet', items: [] },
            cad_cli: { id: 'cad_cli', label: 'AutoCAD · Revit · Rhino', items: [] },
            cad_3d: { id: 'cad_3d', label: 'SW · Blender · Fusion', items: [] },
            win_app: { id: 'win_app', label: 'Windows · App', items: [] },
        };
        const pushUnique = (catId, raw) => {
            const cat = cats[catId];
            if (!cat || !raw || !raw.label) return;
            const cmd = String(raw.command || (raw.key ? ('key:' + raw.key) : '') || '').trim();
            const key = String(raw.key || '').trim();
            if (!cmd && !key) return;
            const sig = (cmd || ('key:' + key)).toLowerCase();
            if (cat.items.some((x) => x.sig === sig)) return;
            const tag = key ? key.toUpperCase() : (cmd.startsWith('cad:') ? cmd.slice(4).toUpperCase() : (cmd.startsWith('seq:') ? cmd.slice(4).toUpperCase() : 'CAD'));
            cat.items.push({ sig, label: raw.label, command: cmd, key, tag: tag.slice(0, 12) });
        };
        TP_CADKEY_PRESETS.forEach((p) => {
            if (p.cmd === 'orbit' || p.cmd === 'pan' || p.cmd === 'lshift') return;
            pushUnique('popular', { label: p.label, command: 'key:' + p.cmd, key: p.cmd });
        });
        const envMap = [
            ['inventor:part', 'inv_part'],
            ['inventor:sketch', 'inv_sketch'],
            ['inventor:assembly', 'inv_asm'],
            ['inventor:drawing', 'inv_asm'],
            ['inventor:sheetmetal', 'inv_asm'],
            ['cad:autocad', 'cad_cli'],
            ['cad:revit', 'cad_cli'],
            ['cad:rhino', 'cad_cli'],
            ['cad:solidworks', 'cad_3d'],
            ['cad:blender', 'cad_3d'],
            ['cad:fusion360', 'cad_3d'],
            ['cad:general', 'win_app'],
            ['cad:browser', 'win_app'],
            ['cad:explorer', 'win_app'],
            ['cad:office', 'win_app'],
            ['cad:vscode', 'win_app'],
        ];
        if (typeof QUICKPAD_ENV_DEFS !== 'undefined' && QUICKPAD_ENV_DEFS) {
            envMap.forEach(([envKey, catId]) => {
                const def = QUICKPAD_ENV_DEFS[envKey];
                if (def && Array.isArray(def.items)) {
                    def.items.forEach((it) => pushUnique(catId, it));
                }
            });
        }
        return Object.values(cats);
    }
    function setTpCadKeyModalTab(tabName) {
        const nextTab = ['kbd', 'catalog', 'custom'].includes(tabName) ? tabName : 'kbd';
        const tabsEl = document.getElementById('tp-cadkey-tabs');
        const sheetEl = document.getElementById('tp-cadkey-sheet');
        if (tabsEl && typeof tabsEl.querySelectorAll === 'function') {
            tabsEl.querySelectorAll('.tp-cadkey-tab').forEach((b) => b.classList.toggle('active', b.dataset.ckTab === nextTab));
        }
        if (sheetEl && typeof sheetEl.querySelectorAll === 'function') {
            sheetEl.querySelectorAll('.tp-cadkey-pane').forEach((p) => p.classList.toggle('active', p.dataset.ckPane === nextTab));
        }
    }
    function buildComboFromDraft(draft) {
        const order = ['ctrl', 'shift', 'alt', 'win'];
        const activeMods = order.filter((m) => draft.mods && draft.mods.has(m));
        const bk = String(draft.baseKey || '').trim().toLowerCase();
        if (draft.mode === 'hold_key') {
            const vk = TP_STANDALONE_MOD_VK[bk] || bk || (activeMods.length ? TP_CADKEY_MOD_HOLD_MAP[activeMods[0]] : 'lctrl');
            const nice = vk.toUpperCase();
            return {
                kind: 'hold_key',
                action: vk,
                command: 'key:' + vk,
                key: vk,
                cmdStr: vk,
                autoLabel: nice.replace(/^L/, '') + ' (Giữ)',
            };
        }
        if (!bk && activeMods.length === 1) {
            const single = activeMods[0];
            const vk = TP_CADKEY_MOD_HOLD_MAP[single] || single;
            return {
                kind: 'hold_key',
                action: vk,
                command: 'key:' + vk,
                key: vk,
                cmdStr: vk,
                autoLabel: single.toUpperCase() + ' (Giữ)',
            };
        }
        if (!bk && activeMods.length > 1) {
            const combo = activeMods.join('+');
            return {
                kind: 'func',
                action: '',
                command: 'key:' + combo,
                key: combo,
                cmdStr: combo,
                autoLabel: activeMods.map((s) => s.toUpperCase()).join('+'),
            };
        }
        if (!activeMods.length && TP_STANDALONE_MOD_VK[bk]) {
            const vk = TP_STANDALONE_MOD_VK[bk];
            return {
                kind: 'hold_key',
                action: vk,
                command: 'key:' + vk,
                key: vk,
                cmdStr: vk,
                autoLabel: vk.replace(/^l/, '').toUpperCase() + ' (Giữ)',
            };
        }
        const fullKey = bk ? [...activeMods, bk].join('+') : 'e';
        return {
            kind: 'func',
            action: '',
            command: 'key:' + fullKey,
            key: fullKey,
            cmdStr: fullKey,
            autoLabel: fullKey.split('+').map((s) => s.toUpperCase()).join('+'),
        };
    }
    function renderTpCadKeyCatalog() {
        const catsEl = document.getElementById('tp-cadkey-cats');
        const gridEl = document.getElementById('tp-cadkey-catalog-grid');
        if (!catsEl || !gridEl) return;
        const groups = getTpCadKeyCatalogGroups();
        const q = stripViText(tpCadKeySearchQ);

        if (typeof catsEl.replaceChildren === 'function') catsEl.replaceChildren();
        else if (Array.isArray(catsEl.children)) catsEl.children = [];
        groups.forEach((g) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tp-ck-cat' + (!q && tpCadKeyCat === g.id ? ' active' : '');
            btn.textContent = g.label;
            btn.addEventListener('click', () => {
                tpCadKeyCat = g.id;
                tpCadKeySearchQ = '';
                const sInp = document.getElementById('inp-tp-cadkey-search');
                if (sInp) sInp.value = '';
                renderTpCadKeyCatalog();
                haptic(8);
            });
            catsEl.appendChild(btn);
        });

        let pool = [];
        if (q) {
            const seen = new Set();
            groups.forEach((g) => {
                g.items.forEach((it) => {
                    if (seen.has(it.sig)) return;
                    const hay = stripViText(`${it.label} ${it.command} ${it.key} ${it.tag}`);
                    if (hay.includes(q)) {
                        seen.add(it.sig);
                        pool.push(it);
                    }
                });
            });
        } else {
            const found = groups.find((g) => g.id === tpCadKeyCat) || groups[0];
            pool = found ? found.items : [];
        }

        if (typeof gridEl.replaceChildren === 'function') gridEl.replaceChildren();
        else if (Array.isArray(gridEl.children)) gridEl.children = [];
        const curCmd = tpCadKeyDraft ? String(tpCadKeyDraft.command || '').toLowerCase() : '';
        pool.slice(0, 60).forEach((it) => {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'tp-ck-cmd' + (curCmd && curCmd === it.command.toLowerCase() ? ' active' : '');
            const spL = document.createElement('span');
            spL.className = 'ck-lbl';
            spL.textContent = it.label;
            const spT = document.createElement('span');
            spT.className = 'ck-tag';
            spT.textContent = it.tag || 'CAD';
            card.appendChild(spL);
            card.appendChild(spT);
            card.addEventListener('click', () => {
                if (!tpCadKeyDraft) return;
                tpCadKeyDraft.kind = 'func';
                tpCadKeyDraft.mode = 'tap';
                tpCadKeyDraft.action = '';
                tpCadKeyDraft.mods.clear();
                tpCadKeyDraft.baseKey = it.key || '';
                tpCadKeyDraft.command = it.command;
                tpCadKeyDraft.key = it.key || '';
                const cleanLbl = it.label.replace(/^[^\w\u00C0-\u024F\u1E00-\u1EFF]+/, '').trim() || it.label;
                tpCadKeyDraft.label = cleanLbl;
                const lblInp = document.getElementById('inp-tp-cadkey-label');
                const cmdInp = document.getElementById('inp-tp-cadkey-cmd');
                if (lblInp) lblInp.value = cleanLbl;
                if (cmdInp && !cmdInp.disabled) cmdInp.value = it.command;
                tpCadKeyDraft._lastCmdStr = it.command;
                syncTpCadKeyDraftUI();
                haptic(10);
            });
            gridEl.appendChild(card);
        });
    }
    function syncTpCadKeyDraftUI() {
        if (!tpCadKeyDraft) return;
        const d = tpCadKeyDraft;
        const prevEl = document.getElementById('tp-cadkey-preview');
        if (prevEl) {
            if (d.kind === 'hold' && d.action === 'orbit') prevEl.textContent = '🌀 Giữ để Xoay 3D (Orbit · gạt lên khóa)';
            else if (d.kind === 'hold' && d.action === 'pan') prevEl.textContent = '✋ Giữ để Kéo khung (Pan · gạt lên khóa)';
            else if (d.kind === 'hold_shift' || d.kind === 'hold_key') prevEl.textContent = `🔒 Nhấn giữ phím: ${String(d.key || d.action || 'lctrl').toUpperCase()} (nhả khi buông)`;
            else if (d.kind === 'mouse') prevEl.textContent = `🖱 Bấm chuột: ${d.label || d.action}`;
            else if (d.kind === 'builtin_fit') prevEl.textContent = '🎯 Zoom vừa khung hình (Fit View)';
            else if (d.command && !String(d.command).startsWith('key:')) prevEl.textContent = `⚡ Lệnh: ${d.label || d.command} (${d.command})`;
            else prevEl.textContent = `⌨️ Bấm phím: ${String(d.key || d.command || 'e').replace(/^key:/, '').toUpperCase().replace(/\+/g, ' + ')}`;
        }
        const modeHost = document.getElementById('tp-cadkey-actionmode');
        if (modeHost && typeof modeHost.querySelectorAll === 'function') {
            modeHost.querySelectorAll('.tp-ck-mode').forEach((b) => {
                const isHold = d.kind === 'hold_key' || d.kind === 'hold_shift' || d.mode === 'hold_key';
                b.classList.toggle('active', b.dataset.ckMode === (isHold ? 'hold_key' : 'tap'));
            });
        }
        const modsHost = document.getElementById('tp-cadkey-mods');
        if (modsHost && typeof modsHost.querySelectorAll === 'function') {
            modsHost.querySelectorAll('.tp-ck-mod').forEach((b) => {
                b.classList.toggle('active', d.mods && d.mods.has(b.dataset.ckMod));
            });
        }
        const iconsHost = document.getElementById('tp-cadkey-icons');
        if (iconsHost && typeof iconsHost.querySelectorAll === 'function') {
            iconsHost.querySelectorAll('.tp-ck-ico').forEach((b) => {
                b.classList.toggle('active', b.dataset.ckIco === d.icon);
            });
        }
        const kbdHost = document.getElementById('tp-cadkey-kbd');
        if (kbdHost && typeof kbdHost.querySelectorAll === 'function') {
            kbdHost.querySelectorAll('.tp-ck-key').forEach((b) => {
                const isActive = (b.dataset.ckSpecial && b.dataset.ckSpecial === `${d.kind}:${d.action || d.key}`)
                    || (!b.dataset.ckSpecial && d.kind !== 'hold' && d.kind !== 'mouse' && b.dataset.ckKey === d.baseKey);
                b.classList.toggle('active', !!isActive);
            });
        }
    }
    function renderTpCadKeyIconsAndKeyboard() {
        const iconsHost = document.getElementById('tp-cadkey-icons');
        if (iconsHost) {
            if (typeof iconsHost.replaceChildren === 'function') iconsHost.replaceChildren();
            else if (Array.isArray(iconsHost.children)) iconsHost.children = [];
            TP_CADKEY_ICONS.forEach((ico) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'tp-ck-ico';
                b.dataset.ckIco = ico;
                b.textContent = ico;
                b.addEventListener('click', () => {
                    if (!tpCadKeyDraft) return;
                    tpCadKeyDraft.icon = ico;
                    syncTpCadKeyDraftUI();
                    haptic(8);
                });
                iconsHost.appendChild(b);
            });
        }
        const kbdHost = document.getElementById('tp-cadkey-kbd');
        if (!kbdHost) return;
        if (typeof kbdHost.replaceChildren === 'function') kbdHost.replaceChildren();
        else if (Array.isArray(kbdHost.children)) kbdHost.children = [];

        TP_CADKEY_KBD_GROUPS.forEach((grp) => {
            const sec = document.createElement('div');
            sec.className = 'tp-ck-sec';
            sec.textContent = grp.title;
            kbdHost.appendChild(sec);

            const grid = document.createElement('div');
            grid.className = 'tp-ck-grid' + (grp.cols === 3 ? ' cols-3' : (grp.cols === 5 ? ' cols-5' : ''));
            grp.keys.forEach((kObj) => {
                const kb = document.createElement('button');
                kb.type = 'button';
                kb.className = 'tp-ck-key';
                kb.textContent = kObj.lbl;
                if (kObj.kind) kb.dataset.ckSpecial = `${kObj.kind}:${kObj.action || kObj.key}`;
                else kb.dataset.ckKey = kObj.key;

                kb.addEventListener('click', () => {
                    if (!tpCadKeyDraft) return;
                    const lblInp = document.getElementById('inp-tp-cadkey-label');
                    const cmdInp = document.getElementById('inp-tp-cadkey-cmd');
                    const spanBtn = document.getElementById('btn-tp-cadkey-span');

                    if (kObj.kind) {
                        tpCadKeyDraft.mods.clear();
                        tpCadKeyDraft.kind = kObj.kind;
                        tpCadKeyDraft.mode = (kObj.kind === 'hold_key') ? 'hold_key' : 'tap';
                        tpCadKeyDraft.action = kObj.action || '';
                        tpCadKeyDraft.key = kObj.key || '';
                        tpCadKeyDraft.baseKey = kObj.key || '';
                        tpCadKeyDraft.command = kObj.kind === 'hold_key' ? ('key:' + (kObj.key || 'lctrl')) : (kObj.cmd || '');
                        if (kObj.icon) tpCadKeyDraft.icon = kObj.icon;
                        const cleanLbl = kObj.lbl.replace(/^[^\w\u00C0-\u024F\u1E00-\u1EFF]+/, '').trim() || kObj.lbl;
                        if (lblInp) lblInp.value = cleanLbl;
                        if (cmdInp && !cmdInp.disabled) cmdInp.value = kObj.cmd || kObj.key || '';
                        tpCadKeyDraft._lastCmdStr = cmdInp ? cmdInp.value : '';
                        if (kObj.span && spanBtn) {
                            spanBtn.dataset.spanVal = String(kObj.span);
                            spanBtn.textContent = kObj.span === 2 ? '↔ Rộng: 2 ô' : '↔ Rộng: 1 ô';
                        }
                    } else {
                        tpCadKeyDraft._pickedKey = true;
                        tpCadKeyDraft.baseKey = kObj.key;
                        if (tpCadKeyDraft.kind === 'hold' || tpCadKeyDraft.kind === 'mouse' || tpCadKeyDraft.kind === 'builtin_fit') {
                            tpCadKeyDraft.kind = tpCadKeyDraft.mode === 'hold_key' ? 'hold_key' : 'func';
                        }
                        const res = buildComboFromDraft(tpCadKeyDraft);
                        tpCadKeyDraft.kind = res.kind;
                        tpCadKeyDraft.action = res.action;
                        tpCadKeyDraft.command = res.command;
                        tpCadKeyDraft.key = res.key;
                        if (cmdInp && !cmdInp.disabled) cmdInp.value = res.cmdStr;
                        tpCadKeyDraft._lastCmdStr = res.cmdStr;
                        if (lblInp && (!tpCadKeyDraft._manualLabel || tpCadKeyDraft._autoLbl === lblInp.value || !lblInp.value.trim())) {
                            lblInp.value = res.autoLabel;
                            tpCadKeyDraft._autoLbl = res.autoLabel;
                        }
                    }
                    syncTpCadKeyDraftUI();
                    haptic(10);
                });
                grid.appendChild(kb);
            });
            kbdHost.appendChild(grid);
        });
    }
    function openTpCadKeyEditor(itemId, scope = 'cadbar') {
        const activeScope = scope === 'inputbar' ? 'inputbar' : 'cadbar';
        if (activeScope === 'inputbar' ? !tpInputEditMode : !tpLayoutEditMode) return;
        tpCadKeyEditScope = activeScope;
        const items = activeScope === 'inputbar' ? getTpInputBarItems() : getTpCadBarItems();
        const isNew = itemId === '__new__';
        const item = isNew
            ? { id: 'custom_' + Date.now(), label: 'Phím mới', icon: '⚡', kind: 'func', command: 'key:e', key: 'e', span: 1, visible: true, custom: true }
            : items.find((x) => x.id === itemId);
        if (!item) return;
        tpEditingCadKeyId = isNew ? '__new__' : item.id;

        const modsSet = new Set();
        let baseK = String(item.key || '').trim().toLowerCase();
        if (baseK.includes('+')) {
            const parts = baseK.split('+').map((p) => p.trim()).filter(Boolean);
            baseK = parts.pop() || '';
            parts.forEach((m) => { if (['ctrl', 'shift', 'alt', 'win'].includes(m)) modsSet.add(m); });
        } else if (['lctrl', 'lshift', 'lalt', 'lwin'].includes(baseK) && item.kind === 'hold_key') {
            modsSet.add(baseK.slice(1));
        }

        const rawCmd = item.kind === 'hold'
            ? (item.action || 'orbit')
            : (item.kind === 'hold_shift' ? 'lshift' : (item.command || item.key || ''));

        tpCadKeyDraft = {
            kind: item.kind || 'func',
            mode: (item.kind === 'hold_key' || item.kind === 'hold_shift') ? 'hold_key' : 'tap',
            action: item.action || '',
            command: item.command || '',
            key: item.key || '',
            mods: modsSet,
            baseKey: baseK,
            icon: item.icon || '⚡',
            label: item.label || '',
            _lastCmdStr: rawCmd,
            _manualLabel: !isNew,
            _autoLbl: '',
        };

        const bd = document.getElementById('tp-cadkey-backdrop');
        const titleEl = document.getElementById('tp-cadkey-title');
        const lblInp = document.getElementById('inp-tp-cadkey-label');
        const cmdInp = document.getElementById('inp-tp-cadkey-cmd');
        const presetsEl = document.getElementById('tp-cadkey-presets');
        const spanBtn = document.getElementById('btn-tp-cadkey-span');
        const visBtn = document.getElementById('btn-tp-cadkey-vis');
        const delBtn = document.getElementById('btn-tp-cadkey-del');
        const upBtn = document.getElementById('btn-tp-cadkey-up');
        const downBtn = document.getElementById('btn-tp-cadkey-down');

        if (titleEl) {
            if (tpCadKeyEditScope === 'inputbar') {
                titleEl.textContent = isNew ? '➕ Thêm phím Ô Nhập Lệnh' : `⚙️ Sửa phím Ô Nhập Lệnh: ${item.label}`;
            } else {
                titleEl.textContent = isNew ? '➕ Thêm phím vào thanh 3D' : `⚙️ Sửa phím: ${item.label}`;
            }
        }
        if (lblInp) lblInp.value = item.label || '';
        if (cmdInp) {
            cmdInp.value = rawCmd;
            cmdInp.disabled = false;
        }
        if (spanBtn) {
            spanBtn.dataset.spanVal = String(Number(item.span) === 2 ? 2 : 1);
            spanBtn.textContent = Number(item.span) === 2 ? '↔ Rộng: 2 ô' : '↔ Rộng: 1 ô';
        }
        if (visBtn) {
            visBtn.dataset.visVal = item.visible === false ? '0' : '1';
            visBtn.textContent = item.visible === false ? '🚫 Đang ẩn' : '👁 Đang hiện';
        }
        if (delBtn) delBtn.hidden = !item.custom || isNew;
        if (upBtn) upBtn.hidden = isNew;
        if (downBtn) downBtn.hidden = isNew;

        renderTpCadKeyIconsAndKeyboard();
        renderTpCadKeyCatalog();
        setTpCadKeyModalTab('kbd');

        if (presetsEl) {
            if (typeof presetsEl.replaceChildren === 'function') presetsEl.replaceChildren();
            else if (Array.isArray(presetsEl.children)) presetsEl.children = [];
            TP_CADKEY_PRESETS.forEach((pre) => {
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'tp-cadkey-pre';
                chip.textContent = pre.label;
                chip.addEventListener('click', () => {
                    const clean = pre.label.replace(/^[^\w\u00C0-\u024F\u1E00-\u1EFF]+/, '').trim() || pre.label;
                    if (lblInp) lblInp.value = clean;
                    if (cmdInp && !cmdInp.disabled) cmdInp.value = pre.cmd;
                    if (tpCadKeyDraft) {
                        const parsed = parseCadKeyCommandInput(pre.cmd);
                        tpCadKeyDraft.kind = 'func';
                        tpCadKeyDraft.command = parsed.command;
                        tpCadKeyDraft.key = parsed.key;
                        tpCadKeyDraft._lastCmdStr = pre.cmd;
                    }
                    if (pre.span && spanBtn) {
                        spanBtn.dataset.spanVal = String(pre.span);
                        spanBtn.textContent = pre.span === 2 ? '↔ Rộng: 2 ô' : '↔ Rộng: 1 ô';
                    }
                    syncTpCadKeyDraftUI();
                    haptic(8);
                });
                presetsEl.appendChild(chip);
            });
        }
        syncTpCadKeyDraftUI();
        if (bd) bd.hidden = false;
    }
    function parseCadKeyCommandInput(rawText) {
        const raw = String(rawText || '').trim();
        if (!raw) return { command: '', key: '' };
        const low = raw.toLowerCase();
        if (low.startsWith('cad:') || low.startsWith('seq:') || low.startsWith('key:')) {
            return { command: raw, key: low.startsWith('key:') ? raw.slice(4) : '' };
        }
        if (/^(Part|Sketch|Assembly|Drawing|SheetMetal|App)[A-Za-z0-9_]+Cmd$/i.test(raw)) {
            return { command: raw, key: '' };
        }
        return { command: 'key:' + low, key: low };
    }
    function enterTpLayoutEditMode() {
        if (tpLayoutEditMode) return;
        if (typeof releaseTpCadHold === 'function') releaseTpCadHold(true);
        if (typeof closeTpTunerSheet === 'function') closeTpTunerSheet();
        if (typeof closeDrawer === 'function') closeDrawer();

        if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
        tpLayoutBackup = {
            tabUiConfig: cloneTpJson(config.tabUiConfig, {}),
        };
        const orient = getTpLayoutOrientKey();
        if (!config.tabUiConfig.tpShowCadBar) {
            config.tabUiConfig.tpShowCadBar = true;
            applyTabUiConfig(false);
        }
        if (!config.tabUiConfig.tpCustomLayout || typeof config.tabUiConfig.tpCustomLayout !== 'object') {
            config.tabUiConfig.tpCustomLayout = {};
        }
        if (!config.tabUiConfig.tpCustomLayout[orient]) {
            config.tabUiConfig.tpCustomLayout[orient] = captureCurrentTpLayout(orient);
        }
        tpLayoutEditMode = true;
        document.documentElement.classList.add('tp-layout-editing');
        const bar = document.getElementById('tp-layout-edit-bar');
        if (bar) bar.hidden = false;
        applyTabUiConfig(false);
        syncTpEditBarButtons();
        showTpHud('🎨 Chế độ Sắp xếp toàn trang · Kéo thả tự do & chạm phím 3D để sửa', 3200);
        haptic([24, 30, 24]);
    }
    function exitTpLayoutEditMode(save) {
        tpLayoutEditMode = false;
        tpEditDrag = null;
        closeTpCadKeyEditor();
        document.documentElement.classList.remove('tp-layout-editing', 'tp-layout-dragging');
        const tabEl = document.getElementById('tab-trackpad');
        if (tabEl && typeof tabEl.querySelectorAll === 'function') {
            tabEl.querySelectorAll('.tp-edit-dragging').forEach((n) => n.classList && n.classList.remove('tp-edit-dragging'));
            tabEl.querySelectorAll('.tp-cad-drop-over').forEach((n) => n.classList && n.classList.remove('tp-cad-drop-over'));
        }
        const bar = document.getElementById('tp-layout-edit-bar');
        if (bar) bar.hidden = true;
        if (save) {
            try { saveSettings(); } catch (_) {}
            showTpHud('✓ Đã lưu bố cục trang Trackpad & phím 3D');
            haptic([18, 25]);
        } else if (tpLayoutBackup && tpLayoutBackup.tabUiConfig) {
            config.tabUiConfig = cloneTpJson(tpLayoutBackup.tabUiConfig, {});
            applyTabUiConfig(false);
            showTpHud('↩ Đã hủy thay đổi bố cục');
            haptic(12);
        }
        tpLayoutBackup = null;
    }

    function enterTpInputEditMode() {
        if (tpInputEditMode) return;
        if (tpLayoutEditMode) exitTpLayoutEditMode(false);
        if (kbBlurTimer) {
            clearTimeout(kbBlurTimer);
            kbBlurTimer = 0;
        }
        drawerKbSticky = false;
        drawerKeepFocusUntil = 0;
        clearInputDrawerKeyboardDock();
        if (drawerText && typeof drawerText.blur === 'function') {
            try { drawerText.blur(); } catch (_) {}
        }
        if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
        tpInputEditBackup = {
            tabUiConfig: cloneTpJson(config.tabUiConfig, {}),
        };
        tpInputEditMode = true;
        if (cadInputDrawer) {
            cadInputDrawer.classList.add('open', 'tp-inp-editing');
        }
        const bar = document.getElementById('drawer-inp-edit-bar');
        if (bar) bar.hidden = false;
        applyTpInputBarItems();
        showTpHud('🎨 Chế độ Cấu hình Ô Nhập Lệnh · Chạm phím để sửa · Kéo để đổi chỗ', 3200);
        haptic([24, 30, 24]);
    }
    function exitTpInputEditMode(save) {
        tpInputEditMode = false;
        tpInputEditDrag = null;
        if (tpCadKeyEditScope === 'inputbar') closeTpCadKeyEditor();
        if (cadInputDrawer) cadInputDrawer.classList.remove('tp-inp-editing');
        const tb = document.getElementById('drawer-inp-toolbar');
        if (tb && typeof tb.querySelectorAll === 'function') {
            tb.querySelectorAll('.tp-edit-dragging').forEach((n) => n.classList && n.classList.remove('tp-edit-dragging'));
            tb.querySelectorAll('.tp-cad-drop-over').forEach((n) => n.classList && n.classList.remove('tp-cad-drop-over'));
        }
        const bar = document.getElementById('drawer-inp-edit-bar');
        if (bar) bar.hidden = true;
        if (save) {
            try { saveSettings(); } catch (_) {}
            showTpHud('✓ Đã lưu các phím trong Ô Nhập Lệnh');
            haptic([18, 25]);
        } else if (tpInputEditBackup && tpInputEditBackup.tabUiConfig) {
            config.tabUiConfig = cloneTpJson(tpInputEditBackup.tabUiConfig, {});
            applyTabUiConfig(false);
            showTpHud('↩ Đã hủy thay đổi phím Ô Nhập Lệnh');
            haptic(12);
        }
        tpInputEditBackup = null;
    }

    function initTpLayoutStudioHandlers() {
        const snapPct = (v) => tpLayoutSnap ? (Math.round(v / 2.5) * 2.5) : (Math.round(v * 10) / 10);
        const setBtn = (id, fn) => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('click', (e) => {
                if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                fn(e);
            });
        };
        setBtn('btn-tp-leb-save', () => exitTpLayoutEditMode(true));
        setBtn('btn-tp-leb-cancel', () => exitTpLayoutEditMode(false));
        setBtn('btn-inp-leb-save', () => exitTpInputEditMode(true));
        setBtn('btn-inp-leb-cancel', () => exitTpInputEditMode(false));
        setBtn('btn-inp-leb-add', () => {
            openTpCadKeyEditor('__new__', 'inputbar');
            haptic(10);
        });
        setBtn('btn-inp-leb-reset', () => {
            if (!config.tabUiConfig) config.tabUiConfig = {};
            config.tabUiConfig.tpInputBarItems = null;
            tpInputEditMode = false;
            if (tpCadKeyEditScope === 'inputbar') closeTpCadKeyEditor();
            if (cadInputDrawer) cadInputDrawer.classList.remove('tp-inp-editing');
            const bar = document.getElementById('drawer-inp-edit-bar');
            if (bar) bar.hidden = true;
            applyTpInputBarItems();
            saveSettings();
            tpInputEditBackup = null;
            showTpHud('↺ Đã đặt lại các phím Ô Nhập Lệnh về mặc định');
            haptic([16, 22]);
        });
        setBtn('btn-tp-leb-snap', () => {
            tpLayoutSnap = !tpLayoutSnap;
            syncTpEditBarButtons();
            haptic(10);
        });
        setBtn('btn-tp-leb-reflow', () => {
            if (!config.tabUiConfig) config.tabUiConfig = {};
            const next = !isTpAutoReflowOn();
            config.tabUiConfig.tpLayoutAutoReflow = next;
            applyTpCustomLayout();
            syncTpEditBarButtons();
            haptic(12);
            showTpHud(next ? '✨ Bật tự co dãn bố cục chống khoảng trống & chồng lấn' : '🖐 Đã tắt tự co dãn (Chỉnh tay tự do 100%)');
        });
        setBtn('btn-tp-leb-add3d', () => {
            if (!config.tabUiConfig) config.tabUiConfig = {};
            if (!config.tabUiConfig.tpShowCadBar) {
                config.tabUiConfig.tpShowCadBar = true;
                applyTabUiConfig(false);
            }
            openTpCadKeyEditor('__new__');
            haptic(10);
        });
        setBtn('btn-tp-leb-tog3d', () => {
            if (!config.tabUiConfig) config.tabUiConfig = {};
            config.tabUiConfig.tpShowCadBar = !config.tabUiConfig.tpShowCadBar;
            applyTabUiConfig(false);
            syncTpEditBarButtons();
            haptic(10);
        });
        setBtn('btn-tp-leb-togadapt', () => {
            if (!config.tabUiConfig) config.tabUiConfig = {};
            config.tabUiConfig.tpShowAdaptDeck = !config.tabUiConfig.tpShowAdaptDeck;
            applyTabUiConfig(false);
            syncTpEditBarButtons();
            haptic(10);
        });
        setBtn('btn-tp-leb-reset', () => {
            if (!config.tabUiConfig) config.tabUiConfig = {};
            config.tabUiConfig.tpCustomLayout = null;
            config.tabUiConfig.tpCadBarItems = null;
            config.tabUiConfig.tpCadBarPos = 'left';
            config.tabUiConfig.tpLayoutAutoReflow = true;
            tpLayoutEditMode = false;
            closeTpCadKeyEditor();
            document.documentElement.classList.remove('tp-layout-editing');
            const bar = document.getElementById('tp-layout-edit-bar');
            if (bar) bar.hidden = true;
            applyTabUiConfig(false);
            saveSettings();
            tpLayoutBackup = null;
            showTpHud('↺ Đã đặt lại toàn trang Trackpad & thanh 3D về mặc định');
            haptic([16, 22]);
        });

        setBtn('btn-tp-cadkey-close', closeTpCadKeyEditor);
        setBtn('btn-tp-cadkey-span', () => {
            const sb = document.getElementById('btn-tp-cadkey-span');
            if (!sb) return;
            const next = sb.dataset.spanVal === '2' ? 1 : 2;
            sb.dataset.spanVal = String(next);
            sb.textContent = next === 2 ? '↔ Rộng: 2 ô' : '↔ Rộng: 1 ô';
        });
        setBtn('btn-tp-cadkey-vis', () => {
            const vb = document.getElementById('btn-tp-cadkey-vis');
            if (!vb) return;
            const next = vb.dataset.visVal === '0' ? '1' : '0';
            vb.dataset.visVal = next;
            vb.textContent = next === '1' ? '👁 Đang hiện' : '🚫 Đang ẩn';
        });
        const moveEditedCadKey = (delta) => {
            if (!tpEditingCadKeyId || tpEditingCadKeyId === '__new__') return;
            const isInp = tpCadKeyEditScope === 'inputbar';
            const items = isInp ? getTpInputBarItems() : getTpCadBarItems();
            const idx = items.findIndex((x) => x.id === tpEditingCadKeyId);
            const nextIdx = idx + delta;
            if (idx < 0 || nextIdx < 0 || nextIdx >= items.length) return;
            const [moved] = items.splice(idx, 1);
            items.splice(nextIdx, 0, moved);
            if (isInp) saveTpInputBarItems(items);
            else saveTpCadBarItems(items);
            haptic(8);
        };
        setBtn('btn-tp-cadkey-up', () => moveEditedCadKey(-1));
        setBtn('btn-tp-cadkey-down', () => moveEditedCadKey(1));
        setBtn('btn-tp-cadkey-del', () => {
            if (!tpEditingCadKeyId || tpEditingCadKeyId === '__new__') return;
            const isInp = tpCadKeyEditScope === 'inputbar';
            const items = (isInp ? getTpInputBarItems() : getTpCadBarItems()).filter((x) => x.id !== tpEditingCadKeyId || !x.custom);
            if (isInp) saveTpInputBarItems(items);
            else saveTpCadBarItems(items);
            closeTpCadKeyEditor();
            haptic(14);
        });
        const ckTabsHost = document.getElementById('tp-cadkey-tabs');
        if (ckTabsHost && typeof ckTabsHost.querySelectorAll === 'function') {
            ckTabsHost.querySelectorAll('.tp-cadkey-tab').forEach((tb) => {
                tb.addEventListener('click', () => {
                    setTpCadKeyModalTab(tb.dataset.ckTab || 'kbd');
                    haptic(8);
                });
            });
        }
        const ckModeHost = document.getElementById('tp-cadkey-actionmode');
        if (ckModeHost && typeof ckModeHost.querySelectorAll === 'function') {
            ckModeHost.querySelectorAll('.tp-ck-mode').forEach((mb) => {
                mb.addEventListener('click', () => {
                    if (!tpCadKeyDraft) return;
                    const nextMode = mb.dataset.ckMode === 'hold_key' ? 'hold_key' : 'tap';
                    tpCadKeyDraft.mode = nextMode;
                    if (tpCadKeyDraft.kind !== 'hold' && tpCadKeyDraft.kind !== 'hold_shift') {
                        if (nextMode === 'hold_key' && tpEditingCadKeyId === '__new__' && !tpCadKeyDraft._pickedKey) {
                            tpCadKeyDraft.baseKey = '';
                        }
                        const res = buildComboFromDraft(tpCadKeyDraft);
                        tpCadKeyDraft.kind = res.kind;
                        tpCadKeyDraft.action = res.action;
                        tpCadKeyDraft.command = res.command;
                        tpCadKeyDraft.key = res.key;
                        const cmdInp = document.getElementById('inp-tp-cadkey-cmd');
                        const lblInp = document.getElementById('inp-tp-cadkey-label');
                        if (cmdInp && !cmdInp.disabled) cmdInp.value = res.cmdStr;
                        tpCadKeyDraft._lastCmdStr = res.cmdStr;
                        if (lblInp && (!tpCadKeyDraft._manualLabel || tpCadKeyDraft._autoLbl === lblInp.value || !lblInp.value.trim())) {
                            lblInp.value = res.autoLabel;
                            tpCadKeyDraft._autoLbl = res.autoLabel;
                        }
                    }
                    syncTpCadKeyDraftUI();
                    haptic(10);
                });
            });
        }
        const ckModsHost = document.getElementById('tp-cadkey-mods');
        if (ckModsHost && typeof ckModsHost.querySelectorAll === 'function') {
            ckModsHost.querySelectorAll('.tp-ck-mod').forEach((mb) => {
                mb.addEventListener('click', () => {
                    if (!tpCadKeyDraft || !mb.dataset.ckMod) return;
                    if (!tpCadKeyDraft._pickedKey) {
                        tpCadKeyDraft.baseKey = '';
                    }
                    if (tpCadKeyDraft.mode === 'hold_key') {
                        tpCadKeyDraft.mods.clear();
                        tpCadKeyDraft.mods.add(mb.dataset.ckMod);
                        tpCadKeyDraft.baseKey = '';
                    } else {
                        if (tpCadKeyDraft.mods.has(mb.dataset.ckMod)) tpCadKeyDraft.mods.delete(mb.dataset.ckMod);
                        else tpCadKeyDraft.mods.add(mb.dataset.ckMod);
                    }
                    if (tpCadKeyDraft.kind === 'hold' || tpCadKeyDraft.kind === 'mouse' || tpCadKeyDraft.kind === 'builtin_fit') {
                        tpCadKeyDraft.kind = tpCadKeyDraft.mode === 'hold_key' ? 'hold_key' : 'func';
                    }
                    const res = buildComboFromDraft(tpCadKeyDraft);
                    tpCadKeyDraft.kind = res.kind;
                    tpCadKeyDraft.action = res.action;
                    tpCadKeyDraft.command = res.command;
                    tpCadKeyDraft.key = res.key;
                    const cmdInp = document.getElementById('inp-tp-cadkey-cmd');
                    const lblInp = document.getElementById('inp-tp-cadkey-label');
                    if (cmdInp && !cmdInp.disabled) cmdInp.value = res.cmdStr;
                    tpCadKeyDraft._lastCmdStr = res.cmdStr;
                    if (lblInp && (!tpCadKeyDraft._manualLabel || tpCadKeyDraft._autoLbl === lblInp.value || !lblInp.value.trim())) {
                        lblInp.value = res.autoLabel;
                        tpCadKeyDraft._autoLbl = res.autoLabel;
                    }
                    syncTpCadKeyDraftUI();
                    haptic(8);
                });
            });
        }
        const ckSearchInp = document.getElementById('inp-tp-cadkey-search');
        if (ckSearchInp) {
            ckSearchInp.addEventListener('input', () => {
                tpCadKeySearchQ = ckSearchInp.value || '';
                renderTpCadKeyCatalog();
            });
        }
        const ckLblInp = document.getElementById('inp-tp-cadkey-label');
        if (ckLblInp) {
            ckLblInp.addEventListener('input', () => {
                if (tpCadKeyDraft) tpCadKeyDraft._manualLabel = true;
            });
        }
        const ckCmdInp = document.getElementById('inp-tp-cadkey-cmd');
        if (ckCmdInp) {
            ckCmdInp.addEventListener('input', () => {
                if (!tpCadKeyDraft) return;
                const parsed = parseCadKeyCommandInput(ckCmdInp.value);
                tpCadKeyDraft.kind = 'func';
                tpCadKeyDraft.mode = 'tap';
                tpCadKeyDraft.command = parsed.command;
                tpCadKeyDraft.key = parsed.key;
                tpCadKeyDraft._lastCmdStr = ckCmdInp.value;
                syncTpCadKeyDraftUI();
            });
        }
        const commitTpCadKeyEditorDraft = () => {
            if (!tpEditingCadKeyId) return null;
            const isInp = tpCadKeyEditScope === 'inputbar';
            const items = isInp ? getTpInputBarItems() : getTpCadBarItems();
            const lblInp = document.getElementById('inp-tp-cadkey-label');
            const cmdInp = document.getElementById('inp-tp-cadkey-cmd');
            const spanBtn = document.getElementById('btn-tp-cadkey-span');
            const visBtn = document.getElementById('btn-tp-cadkey-vis');
            const label = String((lblInp && lblInp.value) || '').trim() || 'Phím';
            const span = (spanBtn && spanBtn.dataset.spanVal === '2') ? 2 : 1;
            const visible = !(visBtn && visBtn.dataset.visVal === '0');
            const icon = (tpCadKeyDraft && tpCadKeyDraft.icon) || '⚡';

            const rawInpVal = cmdInp ? String(cmdInp.value || '').trim() : '';
            const manualOverride = !!(tpCadKeyDraft && rawInpVal !== String(tpCadKeyDraft._lastCmdStr || '').trim());
            const parsed = parseCadKeyCommandInput(rawInpVal);
            const manualModVk = manualOverride ? TP_STANDALONE_MOD_VK[String(parsed.key || '').trim().toLowerCase()] : '';
            const nextKind = manualOverride ? (manualModVk ? 'hold_key' : 'func') : ((tpCadKeyDraft && tpCadKeyDraft.kind) || 'func');
            const nextAction = manualOverride ? (manualModVk || '') : ((tpCadKeyDraft && tpCadKeyDraft.action) || '');
            const nextCmd = manualOverride ? (manualModVk ? ('key:' + manualModVk) : parsed.command) : ((tpCadKeyDraft && tpCadKeyDraft.command) || parsed.command);
            const nextKey = manualOverride ? (manualModVk || parsed.key) : ((tpCadKeyDraft && tpCadKeyDraft.key) || parsed.key);

            if (tpEditingCadKeyId === '__new__') {
                items.push(normalizeTpCadBarItem({
                    id: 'custom_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
                    label,
                    icon,
                    kind: nextKind,
                    action: nextAction,
                    command: nextCmd,
                    key: nextKey,
                    span,
                    visible,
                    custom: true,
                }));
            } else {
                const idx = items.findIndex((x) => x.id === tpEditingCadKeyId);
                if (idx >= 0) {
                    const target = items[idx];
                    target.label = label;
                    target.icon = icon;
                    target.span = span;
                    target.visible = visible;
                    target.kind = nextKind;
                    target.action = nextAction;
                    target.command = nextCmd;
                    target.key = nextKey;
                    items[idx] = normalizeTpCadBarItem(target);
                }
            }
            if (isInp) saveTpInputBarItems(items);
            else saveTpCadBarItems(items);
            return label;
        };

        const ckBackdropEl = document.getElementById('tp-cadkey-backdrop');
        if (ckBackdropEl) {
            ckBackdropEl.addEventListener('pointerdown', (e) => {
                if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            });
            ckBackdropEl.addEventListener('click', (e) => {
                if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                if (e && e.target === ckBackdropEl) closeTpCadKeyEditor();
            });
        }

        setBtn('btn-tp-cadkey-apply', () => {
            const label = commitTpCadKeyEditorDraft();
            if (!label) return;
            closeTpCadKeyEditor();
            showTpHud(`✓ Đã gán "${label}" · Chạm phím khác để sửa hoặc bấm ✓ Lưu & Thoát`);
            haptic(14);
        });

        setBtn('btn-tp-cadkey-save-exit', () => {
            commitTpCadKeyEditorDraft();
            if (tpCadKeyEditScope === 'inputbar') exitTpInputEditMode(true);
            else exitTpLayoutEditMode(true);
        });

        const findCadDropTarget = (clientX, clientY, selfId) => {
            const bar = document.getElementById('tp-cad-bar');
            if (!bar || typeof bar.querySelectorAll !== 'function') return null;
            const pt = mapClientPoint(clientX, clientY);
            let found = null;
            bar.querySelectorAll('.tp-cad-btn').forEach((btn) => {
                if (btn.classList) btn.classList.remove('tp-cad-drop-over');
                if (!btn.dataset || btn.dataset.cadItemId === selfId) return;
                const r = typeof btn.getBoundingClientRect === 'function' ? btn.getBoundingClientRect() : null;
                if (!r || r.width < 2 || r.height < 2) return;
                const p1 = mapLocalPointInRect(r.left, r.top, { left: 0, top: 0, width: window.innerWidth || 390, height: window.innerHeight || 844 });
                const p2 = mapLocalPointInRect(r.right, r.bottom, { left: 0, top: 0, width: window.innerWidth || 390, height: window.innerHeight || 844 });
                const lx1 = Math.min(p1.x, p2.x), lx2 = Math.max(p1.x, p2.x);
                const ly1 = Math.min(p1.y, p2.y), ly2 = Math.max(p1.y, p2.y);
                if (pt.x >= lx1 && pt.x <= lx2 && pt.y >= ly1 && pt.y <= ly2) {
                    found = btn;
                }
            });
            if (found && found.classList) found.classList.add('tp-cad-drop-over');
            return found;
        };

        const findInpDropTarget = (clientX, clientY, selfId) => {
            const tb = document.getElementById('drawer-inp-toolbar');
            if (!tb || typeof tb.querySelectorAll !== 'function') return null;
            const pt = mapClientPoint(clientX, clientY);
            let found = null;
            tb.querySelectorAll('.drawer-fx-btn').forEach((btn) => {
                if (btn.classList) btn.classList.remove('tp-cad-drop-over');
                if (!btn.dataset || btn.dataset.inpItemId === selfId) return;
                const r = typeof btn.getBoundingClientRect === 'function' ? btn.getBoundingClientRect() : null;
                if (!r || r.width < 2 || r.height < 2) return;
                const p1 = mapLocalPointInRect(r.left, r.top, { left: 0, top: 0, width: window.innerWidth || 390, height: window.innerHeight || 844 });
                const p2 = mapLocalPointInRect(r.right, r.bottom, { left: 0, top: 0, width: window.innerWidth || 390, height: window.innerHeight || 844 });
                const lx1 = Math.min(p1.x, p2.x), lx2 = Math.max(p1.x, p2.x);
                const ly1 = Math.min(p1.y, p2.y), ly2 = Math.max(p1.y, p2.y);
                if (pt.x >= lx1 && pt.x <= lx2 && pt.y >= ly1 && pt.y <= ly2) {
                    found = btn;
                }
            });
            if (found && found.classList) found.classList.add('tp-cad-drop-over');
            return found;
        };

        document.addEventListener('pointerdown', (e) => {
            if (tpInputEditMode) {
                const t = e.target;
                if (t && typeof t.closest === 'function') {
                    if (t.closest('#drawer-inp-edit-bar, #tp-cadkey-backdrop, #tp-edit-hold-ring')) return;
                    const inpBtn = t.closest('#drawer-inp-toolbar .drawer-fx-btn');
                    if (inpBtn) {
                        if (typeof e.preventDefault === 'function') e.preventDefault();
                        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
                        const pt = mapClientPoint(e.clientX, e.clientY);
                        tpInputEditDrag = {
                            el: inpBtn,
                            itemId: inpBtn.dataset && inpBtn.dataset.inpItemId,
                            startPt: pt,
                            moved: false,
                            dropId: null,
                            id: e.pointerId,
                        };
                        return;
                    }
                }
            }
            if (!tpLayoutEditMode) return;
            const t = e.target;
            if (!t || typeof t.closest !== 'function') return;
            if (t.closest('#tp-layout-edit-bar, #tp-cadkey-backdrop, #tp-edit-hold-ring')) return;
            const tabEl = t.closest('#tab-trackpad');
            if (!tabEl) return;

            if (typeof e.preventDefault === 'function') e.preventDefault();
            if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();

            const pt = mapClientPoint(e.clientX, e.clientY);
            const orient = getTpLayoutOrientKey();
            if (!config.tabUiConfig) config.tabUiConfig = {};
            if (!config.tabUiConfig.tpCustomLayout) config.tabUiConfig.tpCustomLayout = {};
            if (!config.tabUiConfig.tpCustomLayout[orient]) {
                config.tabUiConfig.tpCustomLayout[orient] = captureCurrentTpLayout(orient);
            }
            const oBox = config.tabUiConfig.tpCustomLayout[orient];

            const ovEl = t.closest('[data-tp-edit-overlay]');
            const cadBtn = t.closest('#tp-cad-bar .tp-cad-btn');
            const blockEl = t.closest('[data-tp-edit-block]');

            if (ovEl && (!cadBtn || ovEl.contains(t))) {
                const surfEl = document.getElementById('tp-surface');
                const sr = surfEl && typeof surfEl.getBoundingClientRect === 'function' ? surfEl.getBoundingClientRect() : null;
                const key = ovEl.dataset.tpEditOverlay;
                const init = (oBox && oBox[key]) || { x: 5, y: 5 };
                const pw = sr ? Math.max(40, (getSoftLandscapeMode() ? sr.height : sr.width)) : 320;
                const ph = sr ? Math.max(40, (getSoftLandscapeMode() ? sr.width : sr.height)) : 450;
                if (ovEl.classList) ovEl.classList.add('tp-edit-dragging');
                tpEditDrag = { kind: 'overlay', el: ovEl, key, startPt: pt, startBox: { ...init }, pw, ph, moved: false, id: e.pointerId };
                return;
            }
            if (cadBtn) {
                const barEl = document.getElementById('tp-cad-bar');
                const barRect = barEl && typeof barEl.getBoundingClientRect === 'function' ? barEl.getBoundingClientRect() : null;
                const localBar = barRect ? mapLocalPointInRect(e.clientX, e.clientY, barRect) : null;
                const inCorner = localBar && localBar.x >= localBar.w - 26 && localBar.y >= localBar.h - 26;
                if (!inCorner) {
                    tpEditDrag = {
                        kind: 'cadkey',
                        el: cadBtn,
                        barEl,
                        itemId: cadBtn.dataset.cadItemId,
                        startPt: pt,
                        moved: false,
                        dropId: null,
                        id: e.pointerId,
                    };
                    return;
                }
            }
            if (blockEl) {
                const key = blockEl.dataset.tpEditBlock;
                if (key === 'surface' && isTpAutoReflowOn()) {
                    showTpHud('✨ Trackpad đang tự co dãn kín khung · Kéo 3D/Cuộn/Chuột hoặc tắt ✨ Co dãn');
                    haptic(10);
                    return;
                }
                const meta = TP_BLOCK_META.find((m) => m.key === key);
                const tr = typeof tabEl.getBoundingClientRect === 'function' ? tabEl.getBoundingClientRect() : null;
                const br = typeof blockEl.getBoundingClientRect === 'function' ? blockEl.getBoundingClientRect() : null;
                const localBlk = br ? mapLocalPointInRect(e.clientX, e.clientY, br) : null;
                const isResize = !!(localBlk && localBlk.x >= localBlk.w - 30 && localBlk.y >= localBlk.h - 30);
                const pw = tr ? Math.max(60, (getSoftLandscapeMode() ? tr.height : tr.width)) : 390;
                const ph = tr ? Math.max(60, (getSoftLandscapeMode() ? tr.width : tr.height)) : 700;
                const curBox = clampTpBlockBox((lastEffectiveTpLayout && lastEffectiveTpLayout[key]) || oBox[key] || TP_LAYOUT_FALLBACKS[orient][key], meta);
                oBox[key] = curBox;
                document.documentElement.classList.add('tp-layout-dragging');
                if (blockEl.classList) blockEl.classList.add('tp-edit-dragging');
                tpEditDrag = { kind: 'block', mode: isResize ? 'resize' : 'move', el: blockEl, key, meta, startPt: pt, startBox: { ...curBox }, pw, ph, moved: false, id: e.pointerId };
            }
        }, true);

        document.addEventListener('pointermove', (e) => {
            if (tpInputEditMode && tpInputEditDrag && e.pointerId === tpInputEditDrag.id) {
                if (typeof e.preventDefault === 'function') e.preventDefault();
                if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
                const pt = mapClientPoint(e.clientX, e.clientY);
                if (Math.hypot(pt.x - tpInputEditDrag.startPt.x, pt.y - tpInputEditDrag.startPt.y) > 8) tpInputEditDrag.moved = true;
                if (!tpInputEditDrag.moved) return;
                if (tpInputEditDrag.el && tpInputEditDrag.el.classList) tpInputEditDrag.el.classList.add('tp-edit-dragging');
                const targetBtn = findInpDropTarget(e.clientX, e.clientY, tpInputEditDrag.itemId);
                tpInputEditDrag.dropId = targetBtn && targetBtn.dataset ? targetBtn.dataset.inpItemId : null;
                return;
            }
            if (!tpLayoutEditMode || !tpEditDrag || e.pointerId !== tpEditDrag.id) return;
            if (typeof e.preventDefault === 'function') e.preventDefault();
            if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();

            const pt = mapClientPoint(e.clientX, e.clientY);
            const dxPx = pt.x - tpEditDrag.startPt.x;
            const dyPx = pt.y - tpEditDrag.startPt.y;
            if (Math.hypot(dxPx, dyPx) > 8) tpEditDrag.moved = true;
            if (!tpEditDrag.moved) return;

            const orient = getTpLayoutOrientKey();
            const oBox = config.tabUiConfig.tpCustomLayout[orient];

            if (tpEditDrag.kind === 'cadkey') {
                if (tpEditDrag.el && tpEditDrag.el.classList) tpEditDrag.el.classList.add('tp-edit-dragging');
                const barRect = tpEditDrag.barEl && typeof tpEditDrag.barEl.getBoundingClientRect === 'function' ? tpEditDrag.barEl.getBoundingClientRect() : null;
                const pBar = barRect ? mapLocalPointInRect(e.clientX, e.clientY, barRect) : null;
                const outsideBar = pBar && (pBar.x < -16 || pBar.y < -16 || pBar.x > pBar.w + 16 || pBar.y > pBar.h + 16);
                if (outsideBar && tpEditDrag.barEl) {
                    const tabEl = document.getElementById('tab-trackpad');
                    const tr = tabEl && typeof tabEl.getBoundingClientRect === 'function' ? tabEl.getBoundingClientRect() : null;
                    const pw = tr ? Math.max(60, (getSoftLandscapeMode() ? tr.height : tr.width)) : 390;
                    const ph = tr ? Math.max(60, (getSoftLandscapeMode() ? tr.width : tr.height)) : 700;
                    const meta = TP_BLOCK_META.find((m) => m.key === 'cadbar');
                    const curBox = clampTpBlockBox(oBox.cadbar || TP_LAYOUT_FALLBACKS[orient].cadbar, meta);
                    if (tpEditDrag.el && tpEditDrag.el.classList) tpEditDrag.el.classList.remove('tp-edit-dragging');
                    if (tpEditDrag.barEl.classList) tpEditDrag.barEl.classList.add('tp-edit-dragging');
                    tpEditDrag = { kind: 'block', mode: 'move', el: tpEditDrag.barEl, key: 'cadbar', meta, startPt: tpEditDrag.startPt, startBox: { ...curBox }, pw, ph, moved: true, id: e.pointerId };
                    return;
                }
                const targetBtn = findCadDropTarget(e.clientX, e.clientY, tpEditDrag.itemId);
                tpEditDrag.dropId = targetBtn && targetBtn.dataset ? targetBtn.dataset.cadItemId : null;
                return;
            }

            if (tpEditDrag.kind === 'overlay') {
                const nx = snapPct(tpEditDrag.startBox.x + (dxPx / tpEditDrag.pw) * 100);
                const ny = snapPct(tpEditDrag.startBox.y + (dyPx / tpEditDrag.ph) * 100);
                oBox[tpEditDrag.key] = { x: Math.max(0, Math.min(88, nx)), y: Math.max(0, Math.min(88, ny)) };
                applyTpCustomLayout();
                return;
            }

            if (tpEditDrag.kind === 'block') {
                const sb = tpEditDrag.startBox;
                const dW = (dxPx / tpEditDrag.pw) * 100;
                const dH = (dyPx / tpEditDrag.ph) * 100;
                if (tpEditDrag.mode === 'resize') {
                    oBox[tpEditDrag.key] = clampTpBlockBox({
                        x: sb.x,
                        y: sb.y,
                        w: Math.min(100 - sb.x, snapPct(sb.w + dW)),
                        h: Math.min(100 - sb.y, snapPct(sb.h + dH)),
                    }, tpEditDrag.meta);
                } else {
                    oBox[tpEditDrag.key] = clampTpBlockBox({
                        x: snapPct(sb.x + dW),
                        y: snapPct(sb.y + dH),
                        w: sb.w,
                        h: sb.h,
                    }, tpEditDrag.meta);
                }
                applyTpCustomLayout();
            }
        }, true);

        const endTpEditDrag = (e) => {
            if (tpInputEditDrag && (!e || e.pointerId === undefined || e.pointerId === tpInputEditDrag.id)) {
                if (e && typeof e.preventDefault === 'function') e.preventDefault();
                if (e && typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
                const d = tpInputEditDrag;
                tpInputEditDrag = null;
                if (d.el && d.el.classList) d.el.classList.remove('tp-edit-dragging');
                const tb = document.getElementById('drawer-inp-toolbar');
                if (tb && typeof tb.querySelectorAll === 'function') {
                    tb.querySelectorAll('.tp-cad-drop-over').forEach((b) => b.classList.remove('tp-cad-drop-over'));
                }
                if (d.itemId) {
                    if (!d.moved) {
                        openTpCadKeyEditor(d.itemId, 'inputbar');
                    } else if (d.dropId && d.dropId !== d.itemId) {
                        const items = getTpInputBarItems();
                        const fromIdx = items.findIndex((x) => x.id === d.itemId);
                        const toIdx = items.findIndex((x) => x.id === d.dropId);
                        if (fromIdx >= 0 && toIdx >= 0) {
                            const tmp = items[fromIdx];
                            items[fromIdx] = items[toIdx];
                            items[toIdx] = tmp;
                            saveTpInputBarItems(items);
                            haptic(14);
                        }
                    }
                }
                return;
            }
            if (!tpEditDrag || (e && e.pointerId !== undefined && e.pointerId !== tpEditDrag.id)) return;
            if (typeof e.preventDefault === 'function') e.preventDefault();
            if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();

            const d = tpEditDrag;
            tpEditDrag = null;
            document.documentElement.classList.remove('tp-layout-dragging');
            if (d.el && d.el.classList) d.el.classList.remove('tp-edit-dragging');
            const bar = document.getElementById('tp-cad-bar');
            if (bar && typeof bar.querySelectorAll === 'function') {
                bar.querySelectorAll('.tp-cad-drop-over').forEach((b) => b.classList.remove('tp-cad-drop-over'));
            }
            if (d.kind === 'cadkey') {
                if (!d.moved) {
                    openTpCadKeyEditor(d.itemId);
                } else if (d.dropId && d.dropId !== d.itemId) {
                    const items = getTpCadBarItems();
                    const fromIdx = items.findIndex((x) => x.id === d.itemId);
                    const toIdx = items.findIndex((x) => x.id === d.dropId);
                    if (fromIdx >= 0 && toIdx >= 0) {
                        const tmp = items[fromIdx];
                        items[fromIdx] = items[toIdx];
                        items[toIdx] = tmp;
                        saveTpCadBarItems(items);
                        haptic(14);
                    }
                }
            }
        };
        document.addEventListener('pointerup', endTpEditDrag, true);
        document.addEventListener('pointercancel', endTpEditDrag, true);
        window.addEventListener('resize', () => applyTpCustomLayout());
        window.addEventListener('orientationchange', () => setTimeout(() => applyTpCustomLayout(), 120));
    }

    function applyTabUiConfig(switchDefault) {
        if (typeof window !== 'undefined' && !(window._disabledExtTabs instanceof Set)) {
            const boot = Array.isArray(window.__INITIAL_DISABLED_EXT_TABS__) ? window.__INITIAL_DISABLED_EXT_TABS__ : [];
            window._disabledExtTabs = new Set(boot);
        }
        const disabledExtensionTabs = (typeof window !== 'undefined' && window._disabledExtTabs instanceof Set)
            ? window._disabledExtTabs
            : new Set();
        const defaults = {
            navOrder: ['tab-trackpad', 'tab-orbit', 'tab-quickpad', 'tab-mirror', 'tab-gamepad', 'tab-drawpad'],
            hiddenTabs: [],
            defaultTab: 'tab-trackpad',
            navPosition: 'top',
            navCompact: false,
            navAutoHide: true,
            navAutoHideSec: 2.0,
            headerMode: 'full',
            uiFontScale: 100,
            iosOledTheme: 'auto',
            navStyle: 'pill',
            statusPillWidth: 64,
            headerIconSize: 36,
            voiceBtnPos: 'both',
            autoClipboardSync: true,
            tpWheelPos: 'right',
            tpWheelWidth: 52,
            tpMouseHeight: 74,
            tpMouseHand: 'right',
            tpShowMiddleBtn: true,
            tpShowCadBar: false,
            tpCadBarPos: 'left',
            tpCustomLayout: null,
            tpLayoutAutoReflow: true,
            tpCadBarItems: null,
            tpInputBarItems: null,
            tpShowAdaptDeck: false,
            tpAdaptAutoNum: true,
            tpShowHint: true,
            tpShowCadFab: true,
            tpFabCorner: 'top-right',
            tpFabSize: 56,
            tpFabOpacity: 95,
            tpFabTapAction: 'input',
            tpFabSwapDirs: false,
            tpInputPos: 'top',
            tpInputWidth: 100,
            tpInputRows: 3,
            tpInputFontSize: 16,
            tpInputToolbarPos: 'bottom',
            tpInputToolbarStyle: 'full',
            tpInputShowHint: true,
            tpVoiceDuckPc: true,
            tpHwKbHudPos: 'beside_loupe',
            tpHwKbHudFx: 'pop_glow',
            tpHwKbShowMods: true,
            tpHwKbShowSys: true,
            tpHwKbShowFn: true,
            tpHwKbKeyHeight: 38,
            tpHwKbPhoneCols: 4,
            tpHwKbTabletCols: 8,
            tpHwKbTabletFnSingleRow: true,
            tpHwKbButtons: null,
            tpNumpadPos: 'right',
            tpNumpadWidth: 94,
            tpNumpadHeightPct: 100,
            tpNumpadScreenPos: 'top',
            tpNumpadPreset: 'pc',
            tpNumpadGap: 7,
            tpNumpadRadius: 13,
            tpNumpadFontScale: 100,
            tpNumpadDefaultMode: 'calc',
            tpNumpadKeyHeight: 58,
            tpSmoothMode: 'balanced',
            tpSmoothStrength: 38,
            tpAccelProfile: 'mac',
            tpInertiaScroll: true,
            tpBlurFx: true,
            tpInputKeys: null,
            tpInputGridCols: 12,
            tpInputGridRows: 8,
            tpNumpadKeys: null,
            tpNumpadGridCols: 8,
            tpNumpadGridRows: 16,
            orbitShowSubBar: true,
            orbitSubBarCompact: false,
            orbitShowWatermark: true,
            orbitMacroCols: 0,
            qpCols: 3,
            qpGap: 9,
            qpShowIcons: true,
            qpShowSubTag: true,
            qpShowTopbar: true,
            qpShowFooterHint: true,
            qpAiBarPos: 'top',
            mirrorBarPos: 'bottom',
            mirrorShowTopbar: true,
            mirrorBtnHeight: 36,
            mirrorImgFit: 'contain',
            gpDefaultPreset: 'fps',
            gpAutoGyro: false,
            gpLookSens: 145,
            gpGyroAimSens: 16,
            gpGyroSteerDeadzone: 14,
            gpSteerMaxAngle: 42,
            gpSteerCurve: 145,
            gpSteerInvert: false,
            gpShowTopbar: true,
            gpShowTriggers: true,
            gpShowHints: true,
            gpRacingShowArrows: true,
            gpLayout: 'standard',
            gpBtnScale: 100,
            gpBtnFx: 'neon',
            gpAccentColor: '#38bdf8',
            gpWheelBrand: 'gt',
            gpSoundFx: true,
            gpKeyMap: {},
            dpMode: 'local',
            dpPaper: 'lined',
            dpSmooth: 45,
            dpBrushSize: 4,
            dpBrushColor: '#38bdf8',
            dpPressure: true,
            dpPalmReject: true,
            dpAutoPaste: false,
            dpShowTopbar: true,
            dpShowToolbar: true,
            dpWacomTrailMs: 1500
        };
        const tu = Object.assign({}, defaults, (config && config.tabUiConfig) || {});
        const rootEl = document.documentElement;
        [
            'tab-nav-bottom', 'tab-nav-compact', 'tab-nav-autohide', 'tab-nav-hidden', 'hdr-compact', 'hdr-hidden', 'land-keep-bars', 'edge-tab-hidden', 'edge-tab-left',
            'nav-style-classic', 'hide-header-voice', 'hide-tp-mic-fab',
            'tp-wheel-left', 'tp-wheel-hidden', 'tp-no-mid', 'tp-hand-left', 'tp-no-hint', 'tp-no-fab', 'tp-np-custom',
            'tp-fab-tl', 'tp-fab-br', 'tp-fab-bl',
            'tp-inp-pos-bottom', 'tp-inp-pos-center', 'tp-inp-tb-top', 'tp-inp-tb-compact', 'tp-inp-tb-minimal', 'tp-inp-no-hint', 'tp-inp-custom-keys',
            'hwkb-hud-top-center', 'hwkb-hud-bottom-left', 'hwkb-hud-hidden', 'hwkb-no-mods', 'hwkb-no-sys', 'hwkb-no-fn', 'hwkb-tablet-fn-2row',
            'tp-np-pos-left', 'tp-np-pos-bottom', 'tp-np-scr-bottom', 'tp-np-scr-compact', 'tp-np-preset-phone', 'tp-np-preset-measure', 'tp-np-custom-keys', 'tp-no-blur',
            'orbit-no-sub', 'orbit-sub-compact', 'orbit-no-watermark', 'orbit-cols-1', 'orbit-cols-2',
            'qp-ai-bottom', 'qp-ai-compact', 'qp-ai-hidden', 'qp-cols-2', 'qp-cols-4', 'qp-no-icons', 'qp-no-sub', 'qp-no-topbar', 'qp-no-footer',
            'qp-style-glass', 'qp-style-keycap3d', 'qp-style-neon', 'qp-style-metallic', 'qp-style-pill', 'qp-style-cad_flat',
            'mirror-bar-top', 'mirror-bar-hidden', 'mirror-no-top', 'mirror-fit-cover', 'mirror-fit-actual',
            'gp-no-topbar', 'gp-no-triggers', 'gp-no-hints', 'gp-race-no-arrows',
            'dp-no-topbar', 'dp-no-toolbar'
        ].forEach(c => rootEl.classList.remove(c));

        // 1) Header & Global Nav
        if (tu.navPosition === 'bottom') rootEl.classList.add('tab-nav-bottom');
        if (tu.navCompact) rootEl.classList.add('tab-nav-compact');
        if (tu.navAutoHide !== false) {
            rootEl.classList.add('tab-nav-autohide');
            if (typeof showTabBarTemporarily === 'function') showTabBarTemporarily();
        } else {
            clearTimeout(_tabBarHideTimer);
            _tabBarHideTimer = null;
        }
        if (tu.headerMode === 'compact') rootEl.classList.add('hdr-compact');
        else if (tu.headerMode === 'hidden') rootEl.classList.add('hdr-hidden');
        if (tu.landscapeHideBars === false) rootEl.classList.add('land-keep-bars');

        const scale = Math.max(85, Math.min(120, Number(tu.uiFontScale ?? 100)));
        rootEl.style.fontSize = (scale === 100) ? '' : ((16 * scale / 100).toFixed(2) + 'px');

        const oledPref = String(tu.iosOledTheme || 'auto');
        if (typeof document !== 'undefined' && document.body) {
            let isIosShell = false;
            try {
                const qp = new URLSearchParams((typeof window !== 'undefined' && window.location && window.location.search) || '');
                isIosShell = _isCapNative() || qp.get('mt_ios_app') === '1';
            } catch (_) {}
            const useOled = oledPref === 'on' || (oledPref === 'auto' && isIosShell);
            document.body.classList.toggle('mt-ios-oled', useOled);
        }
        if (tu.navStyle === 'classic') rootEl.classList.add('nav-style-classic');
        const pillW = Math.max(56, Math.min(110, Number(tu.statusPillWidth ?? 64)));
        const hdrIconSz = Math.max(30, Math.min(44, Number(tu.headerIconSize ?? 36)));
        rootEl.style.setProperty('--mt-status-pill-w', pillW + 'px');
        rootEl.style.setProperty('--mt-hdr-icon-sz', hdrIconSz + 'px');
        const vPos = String(tu.voiceBtnPos || 'both');
        if (vPos === 'header') rootEl.classList.add('hide-tp-mic-fab');
        else if (vPos === 'trackpad') rootEl.classList.add('hide-header-voice');
        else if (vPos === 'hidden') {
            rootEl.classList.add('hide-header-voice');
            rootEl.classList.add('hide-tp-mic-fab');
        }
        if (typeof tu.autoClipboardSync === 'boolean') {
            config.autoClipboardSync = tu.autoClipboardSync;
        }

        // Edge Tab Switcher customization
        if (tu.edgeTabShow === false) rootEl.classList.add('edge-tab-hidden');
        if (tu.edgeTabSide === 'left') rootEl.classList.add('edge-tab-left');
        rootEl.style.setProperty('--edge-tab-top', Math.max(15, Math.min(85, Number(tu.edgeTabTop ?? 33))) + '%');
        rootEl.style.setProperty('--edge-tab-h', Math.max(36, Math.min(120, Number(tu.edgeTabHeight ?? 68))) + 'px');
        rootEl.style.setProperty('--edge-tab-w', Math.max(8, Math.min(26, Number(tu.edgeTabWidth ?? 14))) + 'px');
        rootEl.style.setProperty('--edge-tab-op', (Math.max(15, Math.min(100, Number(tu.edgeTabOpacity ?? 42))) / 100).toFixed(2));

        // 2) Tab order & visibility
        const tabBar = document.querySelector('nav.tab-bar');
        const mainTabs = ['tab-trackpad', 'tab-orbit', 'tab-quickpad', 'tab-mirror', 'tab-gamepad', 'tab-drawpad'];
        const reqOrder = Array.isArray(tu.navOrder) ? tu.navOrder.filter(t => mainTabs.includes(t)) : [];
        const finalOrder = [...reqOrder, ...mainTabs.filter(t => !reqOrder.includes(t))];
        let hiddenSet = new Set(Array.isArray(tu.hiddenTabs) ? tu.hiddenTabs : []);
        disabledExtensionTabs.forEach(t => hiddenSet.add(t));
        const visibleOrder = finalOrder.filter(t => !hiddenSet.has(t));
        if (visibleOrder.length === 0) {
            hiddenSet.delete(finalOrder[0]);
            visibleOrder.push(finalOrder[0]);
        }
        if (tabBar) {
            const pro3dBtn = tabBar.querySelector('[data-tab="tab-pro3d"]');
            finalOrder.forEach(tabId => {
                const btn = tabBar.querySelector(`.tab-btn[data-tab="${tabId}"]`);
                if (!btn) return;
                const hideIt = hiddenSet.has(tabId);
                btn.hidden = hideIt;
                btn.style.display = hideIt ? 'none' : '';
                tabBar.appendChild(btn);
            });
            if (pro3dBtn) tabBar.appendChild(pro3dBtn);
            const extraPro = (pro3dBtn && !pro3dBtn.hidden && pro3dBtn.style.display !== 'none') ? 1 : 0;
            const visCount = Math.max(1, visibleOrder.length + extraPro);
            tabBar.style.gridTemplateColumns = `repeat(${visCount}, minmax(0, 1fr))`;

            const curActiveBtn = tabBar.querySelector('.tab-btn.active');
            if (switchDefault && !applyTabUiConfig._done) {
                applyTabUiConfig._done = true;
                const targetDef = visibleOrder.includes(tu.defaultTab) ? tu.defaultTab : visibleOrder[0];
                const defBtn = tabBar.querySelector(`.tab-btn[data-tab="${targetDef}"]`);
                if (defBtn && (!curActiveBtn || curActiveBtn.getAttribute('data-tab') !== targetDef)) {
                    defBtn.click();
                }
            } else if (!curActiveBtn || curActiveBtn.hidden || curActiveBtn.style.display === 'none') {
                const fallbackBtn = tabBar.querySelector(`.tab-btn[data-tab="${visibleOrder[0]}"]`);
                if (fallbackBtn) fallbackBtn.click();
            }
            const nowActBtn = tabBar.querySelector('.tab-btn.active');
            if (nowActBtn && typeof syncActiveTabBodyClass === 'function') {
                syncActiveTabBodyClass(nowActBtn.getAttribute('data-tab'));
            }
        }

        // 3) Trackpad, Corner FAB, Input & Numpad Drawers, Smoothness
        rootEl.style.setProperty('--tp-wheel-w', Math.max(34, Math.min(76, Number(tu.tpWheelWidth ?? 52))) + 'px');
        rootEl.style.setProperty('--tp-mouse-h', Math.max(44, Math.min(104, Number(tu.tpMouseHeight ?? 74))) + 'px');
        const npH = Math.max(42, Math.min(78, Number(tu.tpNumpadKeyHeight ?? 58)));
        rootEl.style.setProperty('--tp-np-key-h', npH + 'px');
        if (npH !== 58) rootEl.classList.add('tp-np-custom');
        if (tu.tpWheelPos === 'left') rootEl.classList.add('tp-wheel-left');
        else if (tu.tpWheelPos === 'hidden') rootEl.classList.add('tp-wheel-hidden');
        if (tu.tpShowMiddleBtn === false) rootEl.classList.add('tp-no-mid');
        if (tu.tpMouseHand === 'left') rootEl.classList.add('tp-hand-left');
        if (tu.tpShowHint === false) rootEl.classList.add('tp-no-hint');
        if (tu.tpShowCadFab === false) rootEl.classList.add('tp-no-fab');
        if (tu.tpBlurFx === false) rootEl.classList.add('tp-no-blur');
        const showCadBar = !!tu.tpShowCadBar;
        const cadPos = ['left', 'right', 'top', 'bottom'].includes(tu.tpCadBarPos) ? tu.tpCadBarPos : 'left';
        const cadBarEl = document.getElementById('tp-cad-bar');
        const cadToggleBtnEl = document.getElementById('btn-tp-cad-bar-toggle');
        const tuCadChk = document.getElementById('tu-tp-cadbar');
        const cfgCadChk = document.getElementById('cfg-tp-cadbar');
        const tuCadPosEl = document.getElementById('tu-tp-cadbar-pos');
        const cfgCadPosEl = document.getElementById('cfg-tp-cadbar-pos');
        rootEl.classList.remove('tp-cadpos-left', 'tp-cadpos-right', 'tp-cadpos-top', 'tp-cadpos-bottom');
        rootEl.classList.add('tp-cadpos-' + cadPos);
        if (cadBarEl) cadBarEl.hidden = !showCadBar;
        if (cadToggleBtnEl) cadToggleBtnEl.classList.toggle('active', showCadBar);
        if (tuCadChk) tuCadChk.checked = showCadBar;
        if (cfgCadChk) cfgCadChk.checked = showCadBar;
        if (tuCadPosEl) tuCadPosEl.value = cadPos;
        if (cfgCadPosEl) cfgCadPosEl.value = cadPos;
        if (!showCadBar && typeof releaseTpCadHold === 'function') releaseTpCadHold(true);

        const showAdaptDeck = !!tu.tpShowAdaptDeck;
        const adaptAutoNum = tu.tpAdaptAutoNum !== false;
        const adaptDeckEl = document.getElementById('tp-adapt-deck');
        const adaptToggleEl = document.getElementById('btn-tp-adapt-toggle');
        const tuAdaptChk = document.getElementById('tu-tp-adaptdeck');
        const cfgAdaptChk = document.getElementById('cfg-tp-adaptdeck');
        const tuAdaptNumChk = document.getElementById('tu-tp-adapt-autonum');
        const cfgAdaptNumChk = document.getElementById('cfg-tp-adapt-autonum');
        if (adaptDeckEl) adaptDeckEl.hidden = !showAdaptDeck;
        if (adaptToggleEl) adaptToggleEl.classList.toggle('active', showAdaptDeck);
        if (tuAdaptChk) tuAdaptChk.checked = showAdaptDeck;
        if (cfgAdaptChk) cfgAdaptChk.checked = showAdaptDeck;
        if (tuAdaptNumChk) tuAdaptNumChk.checked = adaptAutoNum;
        if (cfgAdaptNumChk) cfgAdaptNumChk.checked = adaptAutoNum;
        if (showAdaptDeck && typeof renderTpAdaptiveDeck === 'function') {
            renderTpAdaptiveDeck();
        } else if (!showAdaptDeck && typeof releaseTpCadHold === 'function') {
            releaseTpCadHold(true);
        }
        rootEl.classList.remove('tp-openfx-spring', 'tp-openfx-morph', 'tp-openfx-blur', 'tp-openfx-flip');
        const openFx = tu.tpOpenFx || 'spring';
        rootEl.classList.add('tp-openfx-' + openFx);

        // Corner FAB position, size, opacity, style & directional arrows
        rootEl.style.setProperty('--tp-fab-size', Math.max(44, Math.min(76, Number(tu.tpFabSize ?? 56))) + 'px');
        rootEl.style.setProperty('--tp-fab-op', (Math.max(45, Math.min(100, Number(tu.tpFabOpacity ?? 95))) / 100).toFixed(2));
        rootEl.style.setProperty('--tp-fab-icon-scale', (Math.max(65, Math.min(150, Number(tu.tpFabIconScale ?? 100))) / 100).toFixed(2));
        const fabPillEl = document.getElementById('tp-corner-cad-pill');
        if (fabPillEl) {
            const allowedStyles = ['eyes', 'cat', 'cat_cyber', 'robot', 'radar', 'orb', 'keypad', 'custom'];
            const st = allowedStyles.includes(tu.tpFabStyle) ? tu.tpFabStyle : 'eyes';
            const fc = (tu.tpFabCustom && typeof tu.tpFabCustom === 'object') ? tu.tpFabCustom : {};
            if (st === 'custom') {
                const cm = fc.mode || 'cat_eyes';
                if (cm === 'cat_eyes' || cm === 'round_eyes') {
                    fabPillEl.setAttribute('data-fab-style', cm === 'cat_eyes' ? 'custom_cat' : 'custom_round');
                    fabPillEl.style.setProperty('--fab-eye-col', fc.eyeColor || '#fde047');
                    fabPillEl.style.setProperty('--fab-pupil-col', fc.pupilColor || '#020617');
                } else {
                    fabPillEl.setAttribute('data-fab-style', 'custom_media');
                    const emEl = document.getElementById('fab-custom-emoji');
                    const imEl = document.getElementById('fab-custom-img');
                    if (cm === 'image' && fc.imageDataUrl && String(fc.imageDataUrl).startsWith('data:image/')) {
                        if (imEl) { imEl.src = fc.imageDataUrl; imEl.style.display = 'block'; }
                        if (emEl) emEl.style.display = 'none';
                    } else {
                        if (emEl) { emEl.textContent = String(fc.emoji || '🐱').slice(0, 8); emEl.style.display = 'inline'; }
                        if (imEl) imEl.style.display = 'none';
                    }
                }
            } else {
                fabPillEl.setAttribute('data-fab-style', st);
            }
        }
        const fabCorner = tu.tpFabCorner || 'top-right';
        if (fabCorner === 'top-left') rootEl.classList.add('tp-fab-tl');
        else if (fabCorner === 'bottom-right') rootEl.classList.add('tp-fab-br');
        else if (fabCorner === 'bottom-left') rootEl.classList.add('tp-fab-bl');
        const vBadge = document.getElementById('fab-dir-v');
        const hBadge = document.getElementById('fab-dir-h');
        if (vBadge) vBadge.textContent = fabCorner.startsWith('bottom') ? '↑' : '↓';
        if (hBadge) hBadge.textContent = fabCorner.endsWith('left') ? '→' : '←';

        // Command Input Drawer Layout
        const inpW = Math.max(72, Math.min(100, Number(tu.tpInputWidth ?? 100)));
        rootEl.style.setProperty('--tp-inp-w', inpW + '%');
        rootEl.style.setProperty('--tp-inp-fs', Math.max(13, Math.min(22, Number(tu.tpInputFontSize ?? 16))) + 'px');
        if (tu.tpInputPos === 'bottom') rootEl.classList.add('tp-inp-pos-bottom');
        else if (tu.tpInputPos === 'center') rootEl.classList.add('tp-inp-pos-center');
        if (tu.tpInputToolbarPos === 'top') rootEl.classList.add('tp-inp-tb-top');
        if (tu.tpInputToolbarStyle === 'compact') rootEl.classList.add('tp-inp-tb-compact');
        else if (tu.tpInputToolbarStyle === 'minimal') rootEl.classList.add('tp-inp-tb-minimal');
        if (tu.tpInputShowHint === false) rootEl.classList.add('tp-inp-no-hint');
        const drTa = document.getElementById('drawer-remote-text');
        if (drTa) drTa.rows = Math.max(2, Math.min(6, Number(tu.tpInputRows ?? 3)));
        const drInpHint = document.getElementById('drawer-inp-close-hint');
        if (drInpHint) drInpHint.textContent = tu.tpInputPos === 'bottom' ? '▼ Vuốt tiêu đề xuống để thu gọn' : '▼ Vuốt tiêu đề xuống hoặc ▲ vuốt lên để thu gọn';

        // Hardware Keyboard Bridge ("Phím VL") HUD, Visual FX & Customizable Command Tiles
        const hwHudPos = tu.tpHwKbHudPos || 'beside_loupe';
        if (hwHudPos === 'top_center') rootEl.classList.add('hwkb-hud-top-center');
        else if (hwHudPos === 'bottom_left') rootEl.classList.add('hwkb-hud-bottom-left');
        else if (hwHudPos === 'hidden') rootEl.classList.add('hwkb-hud-hidden');
        if (tu.tpHwKbShowMods === false) rootEl.classList.add('hwkb-no-mods');
        if (tu.tpHwKbShowSys === false) rootEl.classList.add('hwkb-no-sys');
        if (tu.tpHwKbShowFn === false) rootEl.classList.add('hwkb-no-fn');
        if (tu.tpHwKbTabletFnSingleRow === false) rootEl.classList.add('hwkb-tablet-fn-2row');
        rootEl.style.setProperty('--hwkb-key-h', Math.max(28, Math.min(56, Number(tu.tpHwKbKeyHeight ?? 38))) + 'px');
        rootEl.style.setProperty('--hwkb-phone-cols', String([4, 5, 6].includes(Number(tu.tpHwKbPhoneCols)) ? Number(tu.tpHwKbPhoneCols) : 4));
        rootEl.style.setProperty('--hwkb-tablet-cols', String([6, 8, 10].includes(Number(tu.tpHwKbTabletCols)) ? Number(tu.tpHwKbTabletCols) : 8));
        const hwHudEl = document.getElementById('hw-kb-hud-pill');
        if (hwHudEl) {
            const allowedFx = ['pop_glow', 'neon_wave', 'minimal', 'none'];
            const fx = allowedFx.includes(tu.tpHwKbHudFx) ? tu.tpHwKbHudFx : 'pop_glow';
            hwHudEl.setAttribute('data-hwkb-fx', fx);
        }
        if (typeof renderHwKbBridgeButtons === 'function') {
            renderHwKbBridgeButtons(tu.tpHwKbButtons);
        }

        // Numpad & Measurement Drawer Layout
        const npW = Math.max(65, Math.min(100, Number(tu.tpNumpadWidth ?? 94)));
        const npHPct = Math.max(55, Math.min(100, Number(tu.tpNumpadHeightPct ?? 100)));
        rootEl.style.setProperty('--tp-np-w', npW + '%');
        rootEl.style.setProperty('--tp-np-maxw', Math.round(npW * 4.7) + 'px');
        rootEl.style.setProperty('--tp-np-h', npHPct + '%');
        rootEl.style.setProperty('--tp-np-gap', Math.max(4, Math.min(14, Number(tu.tpNumpadGap ?? 7))) + 'px');
        rootEl.style.setProperty('--tp-np-radius', Math.max(6, Math.min(20, Number(tu.tpNumpadRadius ?? 13))) + 'px');
        rootEl.style.setProperty('--tp-np-fscale', (Math.max(80, Math.min(130, Number(tu.tpNumpadFontScale ?? 100))) / 100).toFixed(2));
        if (tu.tpNumpadPos === 'left') rootEl.classList.add('tp-np-pos-left');
        else if (tu.tpNumpadPos === 'bottom') rootEl.classList.add('tp-np-pos-bottom');
        if (tu.tpNumpadScreenPos === 'bottom') rootEl.classList.add('tp-np-scr-bottom');
        else if (tu.tpNumpadScreenPos === 'compact') rootEl.classList.add('tp-np-scr-compact');
        if (tu.tpNumpadPreset === 'phone') rootEl.classList.add('tp-np-preset-phone');
        else if (tu.tpNumpadPreset === 'cad_measure') rootEl.classList.add('tp-np-preset-measure');
        const npFoot = document.getElementById('drawer-np-footer-hint');
        if (npFoot) {
            if (tu.tpNumpadPos === 'left') npFoot.textContent = '◄ Vuốt sang trái để ẩn · Vuốt ↓ ENTER gửi KQ';
            else if (tu.tpNumpadPos === 'bottom') npFoot.textContent = '▼ Vuốt xuống dưới để ẩn · Vuốt ↓ ENTER gửi KQ';
            else npFoot.textContent = 'Vuốt sang phải ➔ để ẩn · Vuốt ↓ ENTER gửi KQ';
        }

        // 4) 3D Orbit
        if (tu.orbitShowSubBar === false) rootEl.classList.add('orbit-no-sub');
        if (tu.orbitSubBarCompact) rootEl.classList.add('orbit-sub-compact');
        if (tu.orbitShowWatermark === false) rootEl.classList.add('orbit-no-watermark');
        if (Number(tu.orbitMacroCols) === 1) rootEl.classList.add('orbit-cols-1');
        else if (Number(tu.orbitMacroCols) === 2) rootEl.classList.add('orbit-cols-2');

        // 5) QuickPad
        const qpCols = [2, 3, 4].includes(Number(tu.qpCols)) ? Number(tu.qpCols) : 3;
        const qpGap = Math.max(4, Math.min(16, Number(tu.qpGap ?? 9)));
        rootEl.style.setProperty('--qp-cols', String(qpCols));
        rootEl.style.setProperty('--qp-gap', qpGap + 'px');
        if (qpCols === 2) rootEl.classList.add('qp-cols-2');
        else if (qpCols === 4) rootEl.classList.add('qp-cols-4');
        if (tu.qpShowIcons === false) rootEl.classList.add('qp-no-icons');
        if (tu.qpShowSubTag === false) rootEl.classList.add('qp-no-sub');
        if (tu.qpShowTopbar === false) rootEl.classList.add('qp-no-topbar');
        if (tu.qpShowFooterHint === false) rootEl.classList.add('qp-no-footer');
        if (tu.qpAiBarPos === 'bottom') rootEl.classList.add('qp-ai-bottom');
        else if (tu.qpAiBarPos === 'compact') rootEl.classList.add('qp-ai-compact');
        else if (tu.qpAiBarPos === 'hidden') rootEl.classList.add('qp-ai-hidden');
        const qpBtnSt = ['glass', 'keycap3d', 'neon', 'metallic', 'pill', 'cad_flat'].includes(tu.qpBtnStyle) ? tu.qpBtnStyle : 'glass';
        rootEl.classList.add(`qp-style-${qpBtnSt}`);

        // 6) Menu PC (Mirror)
        rootEl.style.setProperty('--mirror-btn-h', Math.max(24, Math.min(54, Number(tu.mirrorBtnHeight ?? 32))) + 'px');
        if (tu.mirrorBarPos === 'top') rootEl.classList.add('mirror-bar-top');
        else if (tu.mirrorBarPos === 'hidden') rootEl.classList.add('mirror-bar-hidden');
        if (tu.mirrorShowTopbar === false) rootEl.classList.add('mirror-no-top');
        if (tu.mirrorImgFit === 'cover') rootEl.classList.add('mirror-fit-cover');
        else if (tu.mirrorImgFit === 'actual') rootEl.classList.add('mirror-fit-actual');

        // 7) Gamepad & Racing Cockpit
        if (tu.gpShowTopbar === false) rootEl.classList.add('gp-no-topbar');
        if (tu.gpShowTriggers === false) rootEl.classList.add('gp-no-triggers');
        if (tu.gpShowHints === false) rootEl.classList.add('gp-no-hints');
        if (tu.gpRacingShowArrows === false) rootEl.classList.add('gp-race-no-arrows');
        if (typeof window.__applyGamepadUiConfig === 'function') {
            window.__applyGamepadUiConfig(tu);
        }
        const btnCfgGpVis = document.getElementById('btn-cfg-gp-visible');
        if (btnCfgGpVis) {
            const extOff = disabledExtensionTabs.has('tab-gamepad');
            const isVis = !hiddenSet.has('tab-gamepad') && !extOff;
            btnCfgGpVis.disabled = extOff;
            btnCfgGpVis.classList.toggle('active', isVis);
            btnCfgGpVis.textContent = extOff ? '🎮 Tab Tay cầm: CHƯA BẬT MỞ RỘNG' : (isVis ? '🎮 Tab Tay cầm: BẬT (Hiện)' : '🎮 Tab Tay cầm: TẮT (Đã ẩn)');
            const gpCard = (typeof btnCfgGpVis.closest === 'function') ? btnCfgGpVis.closest('.cfg-card') : null;
            if (gpCard) {
                gpCard.hidden = extOff;
                gpCard.style.display = extOff ? 'none' : '';
            }
        }
        const selCfgGpPre = document.getElementById('sel-cfg-gp-preset');
        if (selCfgGpPre && tu.gpDefaultPreset) {
            selCfgGpPre.value = tu.gpDefaultPreset;
        }

        // 8) Drawpad & Handwriting Tablet
        if (tu.dpShowTopbar === false) rootEl.classList.add('dp-no-topbar');
        if (tu.dpShowToolbar === false) rootEl.classList.add('dp-no-toolbar');
        if (typeof window.__applyDrawpadUiConfig === 'function') {
            window.__applyDrawpadUiConfig(tu);
        }
        const btnCfgDpVis = document.getElementById('btn-cfg-dp-visible');
        if (btnCfgDpVis) {
            const extOff = disabledExtensionTabs.has('tab-drawpad');
            const isVis = !hiddenSet.has('tab-drawpad') && !extOff;
            btnCfgDpVis.disabled = extOff;
            btnCfgDpVis.classList.toggle('active', isVis);
            btnCfgDpVis.textContent = extOff ? '✍️ Tab Bảng vẽ: CHƯA BẬT MỞ RỘNG' : (isVis ? '✍️ Tab Bảng vẽ: BẬT (Hiện)' : '✍️ Tab Bảng vẽ: TẮT (Đã ẩn)');
            const dpCard = (typeof btnCfgDpVis.closest === 'function') ? btnCfgDpVis.closest('.cfg-card') : null;
            if (dpCard) {
                dpCard.hidden = extOff;
                dpCard.style.display = extOff ? 'none' : '';
            }
        }
        const selCfgDpMode = document.getElementById('sel-cfg-dp-mode');
        if (selCfgDpMode && tu.dpMode) selCfgDpMode.value = tu.dpMode;
        const selCfgDpPaper = document.getElementById('sel-cfg-dp-paper');
        if (selCfgDpPaper && tu.dpPaper) selCfgDpPaper.value = tu.dpPaper;
        const rngCfgDpTrail = document.getElementById('rng-cfg-dp-trail');
        const valCfgDpTrail = document.getElementById('val-cfg-dp-trail');
        if (rngCfgDpTrail) {
            const trMs = Number(tu.dpWacomTrailMs ?? 1500);
            rngCfgDpTrail.value = String(trMs);
            if (valCfgDpTrail) valCfgDpTrail.textContent = trMs <= 0 ? 'Tắt' : `${(trMs / 1000).toFixed(2)}s`;
        }

        // Custom positioned / resized keys for CAD Input & Numpad Drawers
        applyDrawerKeyBoxes('drawer-inp-stage', 'data-inpkey', 'tp-inp-custom-keys', tu.tpInputKeys, tu.tpInputGridCols, tu.tpInputGridRows, DEFAULT_TP_INPUT_KEYS);
        applyDrawerKeyBoxes('drawer-np-stage', 'data-npkey', 'tp-np-custom-keys', tu.tpNumpadKeys, tu.tpNumpadGridCols, tu.tpNumpadGridRows, DEFAULT_TP_NUMPAD_KEYS);
        applyTpCadBarItems();
        applyTpInputBarItems();
        applyTpCustomLayout();

        if (typeof syncTpTunerUI === 'function') syncTpTunerUI();
        if (typeof ensureExtensionAssetsLoaded === 'function') ensureExtensionAssetsLoaded(disabledExtensionTabs);

        // Extension feature gating on Core mobile shell (Gói 2: chat_transfer, Gói 3: mirror_loupe & flow)
        const disFeats = (window._disabledExtFeatures instanceof Set)
            ? window._disabledExtFeatures
            : new Set(Array.isArray(window.__INITIAL_DISABLED_EXT_FEATURES__) ? window.__INITIAL_DISABLED_EXT_FEATURES__ : []);
        const hideChatBtn = disFeats.has('chat_transfer');
        const _btnPhoneUpload = document.getElementById('btn-phone-upload');
        if (_btnPhoneUpload) {
            _btnPhoneUpload.hidden = hideChatBtn;
            _btnPhoneUpload.style.display = hideChatBtn ? 'none' : '';
        }
        const _transferModal = document.getElementById('transfer-modal');
        if (hideChatBtn && _transferModal && _transferModal.classList.contains('open')) {
            _transferModal.classList.remove('open');
        }
        const hideLoupe = disFeats.has('mirror_loupe') || disabledExtensionTabs.has('tab-mirror');
        const _tpLoupeWrap = document.getElementById('tp-loupe-wrap');
        if (_tpLoupeWrap) {
            _tpLoupeWrap.hidden = hideLoupe;
            _tpLoupeWrap.style.display = hideLoupe ? 'none' : '';
        }
        const flowPill = document.getElementById('flow-target-pill');
        if (flowPill && (disFeats.has('flow') || disabledExtensionTabs.has('tab-mirror'))) {
            flowPill.hidden = true;
        }
    }
    window.__applyExtensionsState = (disabledTabs, disabledFeatures) => {
        window._disabledExtTabs = new Set(Array.isArray(disabledTabs) ? disabledTabs : []);
        if (Array.isArray(disabledFeatures)) {
            window._disabledExtFeatures = new Set(disabledFeatures);
        }
        applyTabUiConfig(false);
    };

    function renderAboutSection() {
        const fixedAbout = {
            appName: 'MinhThu 3D Mouse Studio',
            versionText: 'v2.7 · CAD Touchpad & 3D Controller',
            authorName: 'MinhThu',
            authorRole: 'Tác giả & Phát triển',
            contactInfo: 'MinhThu CAD Engineering Studio',
            extraInfoTitle: 'Thông tin phần mềm',
            extraInfoBody: 'Bộ điều khiển CAD 3D & Touchpad đa năng · Hỗ trợ kết nối nhiều phần mềm CAD, lệnh gõ kèm Space tự động, Macro có kiểm tra chạy thật và báo cáo biểu đồ thói quen.'
        };
        const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        setTxt('about-disp-app', fixedAbout.appName);
        setTxt('about-disp-version', fixedAbout.versionText);
        setTxt('about-disp-author', fixedAbout.authorName);
        setTxt('about-disp-role', fixedAbout.authorRole);
        setTxt('about-disp-contact', fixedAbout.contactInfo);
        setTxt('about-disp-extra-title', 'ℹ️ ' + fixedAbout.extraInfoTitle);
        setTxt('about-disp-extra-body', fixedAbout.extraInfoBody);
        setTxt('about-footer-author', fixedAbout.authorName);
        setTxt('cfg-banner-author', fixedAbout.authorName);
        setTxt('cfg-banner-ver', 'v2.7');
    }

    function syncTpTunerUI() {
        const tu = (config && config.tabUiConfig) || {};
        const setVal = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined) el.value = String(v); };
        const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = !!v; };
        const setLbl = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };

        setVal('tu-fab-corner', tu.tpFabCorner || 'top-right');
        setVal('tu-fab-tap', tu.tpFabTapAction || 'input');
        setVal('tu-fab-size', tu.tpFabSize ?? 56); setLbl('lbl-tu-fab-size', (tu.tpFabSize ?? 56) + 'px');
        setVal('tu-fab-op', tu.tpFabOpacity ?? 95); setLbl('lbl-tu-fab-op', (tu.tpFabOpacity ?? 95) + '%');
        setChk('tu-fab-swap', !!tu.tpFabSwapDirs);
        setChk('tu-fab-show', tu.tpShowCadFab !== false);
        setChk('tu-tp-hint', tu.tpShowHint !== false);

        setVal('tu-inp-pos', tu.tpInputPos || 'top');
        setVal('tu-inp-w', tu.tpInputWidth ?? 100); setLbl('lbl-tu-inp-w', (tu.tpInputWidth ?? 100) + '%');
        setVal('tu-inp-rows', tu.tpInputRows ?? 3); setLbl('lbl-tu-inp-rows', String(tu.tpInputRows ?? 3));
        setVal('tu-inp-fs', tu.tpInputFontSize ?? 16); setLbl('lbl-tu-inp-fs', (tu.tpInputFontSize ?? 16) + 'px');
        setVal('tu-inp-tbpos', tu.tpInputToolbarPos || 'bottom');
        setVal('tu-inp-tbstyle', tu.tpInputToolbarStyle || 'full');
        setChk('tu-inp-hint', tu.tpInputShowHint !== false);
        setChk('tu-voice-duck-pc', tu.tpVoiceDuckPc !== false);

        setVal('tu-np-pos', tu.tpNumpadPos || 'right');
        setVal('tu-np-defmode', tu.tpNumpadDefaultMode || 'calc');
        setVal('tu-np-scr', tu.tpNumpadScreenPos || 'top');
        setVal('tu-np-preset', tu.tpNumpadPreset || 'pc');
        setVal('tu-np-w', tu.tpNumpadWidth ?? 94); setLbl('lbl-tu-np-w', (tu.tpNumpadWidth ?? 94) + '%');
        setVal('tu-np-hpct', tu.tpNumpadHeightPct ?? 100); setLbl('lbl-tu-np-hpct', (tu.tpNumpadHeightPct ?? 100) + '%');
        setVal('tu-np-kh', tu.tpNumpadKeyHeight ?? 58); setLbl('lbl-tu-np-kh', (tu.tpNumpadKeyHeight ?? 58) + 'px');
        setVal('tu-np-gap', tu.tpNumpadGap ?? 7); setLbl('lbl-tu-np-gap', (tu.tpNumpadGap ?? 7) + 'px');
        setVal('tu-np-rad', tu.tpNumpadRadius ?? 13); setLbl('lbl-tu-np-rad', (tu.tpNumpadRadius ?? 13) + 'px');
        setVal('tu-np-fs', tu.tpNumpadFontScale ?? 100); setLbl('lbl-tu-np-fs', (tu.tpNumpadFontScale ?? 100) + '%');

        setVal('tu-sm-mode', tu.tpSmoothMode || 'balanced');
        setVal('tu-sm-str', tu.tpSmoothStrength ?? 38); setLbl('lbl-tu-sm-str', (tu.tpSmoothStrength ?? 38) + '%');
        setVal('tu-sm-accel', tu.tpAccelProfile || 'mac');
        setVal('tu-sm-openfx', tu.tpOpenFx || 'spring');
        setChk('tu-sm-inertia', tu.tpInertiaScroll !== false);
        setChk('tu-sm-blur', tu.tpBlurFx !== false);
        setVal('tu-tp-wheelpos', tu.tpWheelPos || 'right');
        setChk('tu-tp-lefthand', tu.tpMouseHand === 'left');
        setChk('tu-tp-mid', tu.tpShowMiddleBtn !== false);
        setChk('tu-tp-cadbar', !!tu.tpShowCadBar);
        setChk('cfg-tp-cadbar', !!tu.tpShowCadBar);
        const cadPos = ['left', 'right', 'top', 'bottom'].includes(tu.tpCadBarPos) ? tu.tpCadBarPos : 'left';
        setVal('tu-tp-cadbar-pos', cadPos);
        setVal('cfg-tp-cadbar-pos', cadPos);
        setChk('tu-tp-adaptdeck', !!tu.tpShowAdaptDeck);
        setChk('cfg-tp-adaptdeck', !!tu.tpShowAdaptDeck);
        setChk('tu-tp-adapt-autonum', tu.tpAdaptAutoNum !== false);
        setChk('cfg-tp-adapt-autonum', tu.tpAdaptAutoNum !== false);
    }

    function openTpTunerSheet(paneName) {
        const bd = document.getElementById('tp-tuner-backdrop');
        const sh = document.getElementById('tp-tuner-sheet');
        if (typeof closeDrawer === 'function') closeDrawer();
        syncTpTunerUI();
        if (paneName) {
            document.querySelectorAll('#tp-tuner-tabs .tp-tuner-tab').forEach(b => b.classList.toggle('active', b.dataset.tpPane === paneName));
            document.querySelectorAll('#tp-tuner-sheet .tp-tuner-pane').forEach(p => p.classList.toggle('active', p.dataset.tpPane === paneName));
        }
        if (bd) bd.classList.add('open');
        if (sh) sh.classList.add('open');
        haptic(14);
    }
    function closeTpTunerSheet() {
        const bd = document.getElementById('tp-tuner-backdrop');
        const sh = document.getElementById('tp-tuner-sheet');
        if (bd) bd.classList.remove('open');
        if (sh) sh.classList.remove('open');
    }

    (function initTpTunerAndAbout() {
        const btnCfgTuner = document.getElementById('btn-cfg-open-tp-tuner');
        if (btnCfgTuner) btnCfgTuner.addEventListener('click', () => openTpTunerSheet('fab'));

        const bd = document.getElementById('tp-tuner-backdrop');
        const btnCl = document.getElementById('btn-tp-tuner-close');
        if (bd) bd.addEventListener('click', closeTpTunerSheet);
        if (btnCl) btnCl.addEventListener('click', closeTpTunerSheet);

        document.querySelectorAll('#tp-tuner-tabs .tp-tuner-tab').forEach(btn => {
            btn.addEventListener('click', () => {
                const p = btn.dataset.tpPane;
                document.querySelectorAll('#tp-tuner-tabs .tp-tuner-tab').forEach(b => b.classList.toggle('active', b === btn));
                document.querySelectorAll('#tp-tuner-sheet .tp-tuner-pane').forEach(pn => pn.classList.toggle('active', pn.dataset.tpPane === p));
                haptic(8);
            });
        });

        const patchTu = (key, val) => {
            if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
            config.tabUiConfig[key] = val;
            applyTabUiConfig(false);
            saveSettings();
        };

        const selectMap = [
            ['tu-fab-corner', 'tpFabCorner', false],
            ['tu-fab-tap', 'tpFabTapAction', false],
            ['tu-inp-pos', 'tpInputPos', false],
            ['tu-inp-tbpos', 'tpInputToolbarPos', false],
            ['tu-inp-tbstyle', 'tpInputToolbarStyle', false],
            ['tu-np-pos', 'tpNumpadPos', false],
            ['tu-np-defmode', 'tpNumpadDefaultMode', false],
            ['tu-np-scr', 'tpNumpadScreenPos', false],
            ['tu-np-preset', 'tpNumpadPreset', false],
            ['tu-sm-mode', 'tpSmoothMode', false],
            ['tu-sm-accel', 'tpAccelProfile', false],
            ['tu-sm-openfx', 'tpOpenFx', false],
            ['tu-tp-wheelpos', 'tpWheelPos', false],
            ['tu-tp-cadbar-pos', 'tpCadBarPos', false],
            ['cfg-tp-cadbar-pos', 'tpCadBarPos', false],
        ];
        selectMap.forEach(([id, key]) => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => {
                patchTu(key, el.value);
                if (key === 'tpNumpadDefaultMode') {
                    isDirectNumpadMode = (el.value === 'direct');
                    if (typeof syncNumpadModeUI === 'function') syncNumpadModeUI();
                }
                haptic(10);
            });
        });

        const rangeMap = [
            ['tu-fab-size', 'tpFabSize', 'lbl-tu-fab-size', 'px'],
            ['tu-fab-op', 'tpFabOpacity', 'lbl-tu-fab-op', '%'],
            ['tu-inp-w', 'tpInputWidth', 'lbl-tu-inp-w', '%'],
            ['tu-inp-rows', 'tpInputRows', 'lbl-tu-inp-rows', ''],
            ['tu-inp-fs', 'tpInputFontSize', 'lbl-tu-inp-fs', 'px'],
            ['tu-np-w', 'tpNumpadWidth', 'lbl-tu-np-w', '%'],
            ['tu-np-hpct', 'tpNumpadHeightPct', 'lbl-tu-np-hpct', '%'],
            ['tu-np-kh', 'tpNumpadKeyHeight', 'lbl-tu-np-kh', 'px'],
            ['tu-np-gap', 'tpNumpadGap', 'lbl-tu-np-gap', 'px'],
            ['tu-np-rad', 'tpNumpadRadius', 'lbl-tu-np-rad', 'px'],
            ['tu-np-fs', 'tpNumpadFontScale', 'lbl-tu-np-fs', '%'],
            ['tu-sm-str', 'tpSmoothStrength', 'lbl-tu-sm-str', '%'],
        ];
        rangeMap.forEach(([id, key, lblId, suf]) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('input', () => {
                const num = Number(el.value);
                const lbl = document.getElementById(lblId);
                if (lbl) lbl.textContent = num + suf;
                if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
                config.tabUiConfig[key] = num;
                applyTabUiConfig(false);
            });
            el.addEventListener('change', () => saveSettings());
        });

        const chkMap = [
            ['tu-fab-swap', 'tpFabSwapDirs', v => v],
            ['tu-fab-show', 'tpShowCadFab', v => v],
            ['tu-tp-hint', 'tpShowHint', v => v],
            ['tu-inp-hint', 'tpInputShowHint', v => v],
            ['tu-voice-duck-pc', 'tpVoiceDuckPc', v => { if (!v) setPcVoiceAudioDuck(false); return v; }],
            ['tu-sm-inertia', 'tpInertiaScroll', v => v],
            ['tu-sm-blur', 'tpBlurFx', v => v],
            ['tu-tp-lefthand', 'tpMouseHand', v => (v ? 'left' : 'right')],
            ['tu-tp-mid', 'tpShowMiddleBtn', v => v],
            ['tu-tp-cadbar', 'tpShowCadBar', v => v],
            ['cfg-tp-cadbar', 'tpShowCadBar', v => v],
            ['tu-tp-adaptdeck', 'tpShowAdaptDeck', v => v],
            ['cfg-tp-adaptdeck', 'tpShowAdaptDeck', v => v],
            ['tu-tp-adapt-autonum', 'tpAdaptAutoNum', v => v],
            ['cfg-tp-adapt-autonum', 'tpAdaptAutoNum', v => v],
        ];
        chkMap.forEach(([id, key, mapFn]) => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => { patchTu(key, mapFn(el.checked)); haptic(8); });
        });
        const btnTpAdaptToggle = document.getElementById('btn-tp-adapt-toggle');
        if (btnTpAdaptToggle) {
            btnTpAdaptToggle.addEventListener('click', (e) => {
                if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                const next = !(getTpUiCfg().tpShowAdaptDeck);
                patchTu('tpShowAdaptDeck', next);
                haptic(14);
                showTpHud(next ? '⚡ Đã bật Bảng Phím Thích Ứng' : 'Đã ẩn Bảng Phím Thích Ứng');
            });
        }
        const btnTpCadBarToggle = document.getElementById('btn-tp-cad-bar-toggle');
        if (btnTpCadBarToggle) {
            const CAD_POS_ORDER = ['left', 'right', 'top', 'bottom'];
            const CAD_POS_LABELS = {
                left: 'Dọc cạnh Trái',
                right: 'Dọc cạnh Phải',
                top: 'Trên đỉnh Trackpad',
                bottom: 'Dưới Trackpad (2 hàng)',
            };
            let cadHoldTimer = null;
            let cadHoldTick = null;
            let cadHoldStartedAt = 0;
            let suppressCadToggleClick = false;
            const hideHoldRing = () => {
                const ring = document.getElementById('tp-edit-hold-ring');
                const fill = document.getElementById('tp-edit-hold-fill');
                if (ring) ring.hidden = true;
                if (fill && fill.style) fill.style.width = '0%';
            };
            const clearCadHoldTimers = () => {
                if (cadHoldTimer) {
                    clearTimeout(cadHoldTimer);
                    cadHoldTimer = null;
                }
                if (cadHoldTick) {
                    clearInterval(cadHoldTick);
                    cadHoldTick = null;
                }
                hideHoldRing();
            };
            const cycleCadBarEdgePos = () => {
                const orient = getTpLayoutOrientKey();
                const tuNow = getTpUiCfg();
                if (tuNow.tpCustomLayout && tuNow.tpCustomLayout[orient]) {
                    showTpHud('🎨 Đang dùng bố cục tự do · Giữ đủ 8s để kéo đổi vị trí');
                    haptic(12);
                    return;
                }
                const curPos = ['left', 'right', 'top', 'bottom'].includes(tuNow.tpCadBarPos) ? tuNow.tpCadBarPos : 'left';
                const nextPos = CAD_POS_ORDER[(CAD_POS_ORDER.indexOf(curPos) + 1) % CAD_POS_ORDER.length];
                if (!config.tabUiConfig || typeof config.tabUiConfig !== 'object') config.tabUiConfig = {};
                config.tabUiConfig.tpCadBarPos = nextPos;
                config.tabUiConfig.tpShowCadBar = true;
                applyTabUiConfig(false);
                saveSettings();
                haptic([16, 20]);
                showTpHud('📍 Vị trí thanh CAD: ' + (CAD_POS_LABELS[nextPos] || nextPos));
            };

            btnTpCadBarToggle.addEventListener('pointerdown', (e) => {
                if (tpLayoutEditMode) return;
                if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                clearCadHoldTimers();
                suppressCadToggleClick = false;
                cadHoldStartedAt = performance.now();

                cadHoldTick = setInterval(() => {
                    const elapsed = performance.now() - cadHoldStartedAt;
                    if (elapsed < 450) return;
                    const ring = document.getElementById('tp-edit-hold-ring');
                    const lblEl = document.getElementById('tp-edit-hold-lbl');
                    const secEl = document.getElementById('tp-edit-hold-sec');
                    const fillEl = document.getElementById('tp-edit-hold-fill');
                    const pct = Math.min(100, (elapsed / TP_LAYOUT_HOLD_MS) * 100);
                    const remSec = Math.max(0, (TP_LAYOUT_HOLD_MS - elapsed) / 1000).toFixed(1);
                    if (lblEl) lblEl.textContent = '🎨 Giữ 8s sửa bố cục toàn trang';
                    if (ring) ring.hidden = false;
                    if (secEl) secEl.textContent = remSec + 's';
                    if (fillEl && fillEl.style) fillEl.style.width = pct.toFixed(1) + '%';
                }, 100);

                cadHoldTimer = setTimeout(() => {
                    clearCadHoldTimers();
                    cadHoldStartedAt = 0;
                    suppressCadToggleClick = true;
                    enterTpLayoutEditMode();
                }, TP_LAYOUT_HOLD_MS);
            });

            const onCadToggleRelease = (ev) => {
                if (!cadHoldStartedAt) {
                    clearCadHoldTimers();
                    return;
                }
                const elapsed = performance.now() - cadHoldStartedAt;
                cadHoldStartedAt = 0;
                clearCadHoldTimers();
                if (ev && (ev.type === 'pointercancel' || ev.type === 'pointerleave')) {
                    return;
                }
                if (elapsed >= 450 && elapsed < 2200) {
                    suppressCadToggleClick = true;
                    cycleCadBarEdgePos();
                } else if (elapsed >= 2200 && elapsed < TP_LAYOUT_HOLD_MS) {
                    suppressCadToggleClick = true;
                    showTpHud('🎨 Giữ đủ 8 giây trên nút 3D để sửa bố cục kéo-thả');
                    haptic(10);
                }
            };
            ['pointerup', 'pointercancel', 'pointerleave'].forEach((evName) => {
                btnTpCadBarToggle.addEventListener(evName, onCadToggleRelease);
            });

            btnTpCadBarToggle.addEventListener('click', (e) => {
                if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
                clearCadHoldTimers();
                cadHoldStartedAt = 0;
                if (suppressCadToggleClick) {
                    suppressCadToggleClick = false;
                    return;
                }
                if (tpLayoutEditMode) return;
                const next = !(getTpUiCfg().tpShowCadBar);
                patchTu('tpShowCadBar', next);
                haptic(14);
                showTpHud(next ? '🧊 Đã bật thanh nút CAD Trackpad' : 'Đã ẩn thanh nút CAD Trackpad');
            });
        }

        const drawerInpTitleEl = document.getElementById('drawer-inp-title');
        if (drawerInpTitleEl) {
            let inpHoldTimer = null;
            let inpHoldTick = null;
            let inpHoldStartedAt = 0;
            let inpHoldOrigin = null;
            const hideInpHoldRing = () => {
                const ring = document.getElementById('tp-edit-hold-ring');
                const fill = document.getElementById('tp-edit-hold-fill');
                if (ring) ring.hidden = true;
                if (fill && fill.style) fill.style.width = '0%';
            };
            const clearInpHoldTimers = () => {
                if (inpHoldTimer) {
                    clearTimeout(inpHoldTimer);
                    inpHoldTimer = null;
                }
                if (inpHoldTick) {
                    clearInterval(inpHoldTick);
                    inpHoldTick = null;
                }
                hideInpHoldRing();
            };
            drawerInpTitleEl.addEventListener('pointerdown', (e) => {
                if (tpInputEditMode) return;
                if (e && typeof e.preventDefault === 'function') e.preventDefault();
                clearInpHoldTimers();
                inpHoldStartedAt = performance.now();
                inpHoldOrigin = { id: e.pointerId, x: e.clientX, y: e.clientY };
                inpHoldTick = setInterval(() => {
                    const elapsed = performance.now() - inpHoldStartedAt;
                    if (elapsed < 450) return;
                    const ring = document.getElementById('tp-edit-hold-ring');
                    const lblEl = document.getElementById('tp-edit-hold-lbl');
                    const secEl = document.getElementById('tp-edit-hold-sec');
                    const fillEl = document.getElementById('tp-edit-hold-fill');
                    const pct = Math.min(100, (elapsed / TP_LAYOUT_HOLD_MS) * 100);
                    const remSec = Math.max(0, (TP_LAYOUT_HOLD_MS - elapsed) / 1000).toFixed(1);
                    if (lblEl) lblEl.textContent = '🎨 Giữ 8s cấu hình phím Ô Nhập Lệnh';
                    if (ring) ring.hidden = false;
                    if (secEl) secEl.textContent = remSec + 's';
                    if (fillEl && fillEl.style) fillEl.style.width = pct.toFixed(1) + '%';
                }, 100);
                inpHoldTimer = setTimeout(() => {
                    clearInpHoldTimers();
                    inpHoldStartedAt = 0;
                    inpHoldOrigin = null;
                    enterTpInputEditMode();
                }, TP_LAYOUT_HOLD_MS);
            });
            drawerInpTitleEl.addEventListener('pointermove', (e) => {
                if (!inpHoldOrigin || inpHoldOrigin.id !== e.pointerId) return;
                const dist = Math.hypot(e.clientX - inpHoldOrigin.x, e.clientY - inpHoldOrigin.y);
                if (dist > 14) {
                    inpHoldStartedAt = 0;
                    inpHoldOrigin = null;
                    clearInpHoldTimers();
                }
            });
            const onInpTitleRelease = (ev) => {
                inpHoldOrigin = null;
                if (!inpHoldStartedAt) {
                    clearInpHoldTimers();
                    return;
                }
                const elapsed = performance.now() - inpHoldStartedAt;
                inpHoldStartedAt = 0;
                clearInpHoldTimers();
                if (ev && (ev.type === 'pointercancel' || ev.type === 'pointerleave')) return;
                if (elapsed >= 2200 && elapsed < TP_LAYOUT_HOLD_MS) {
                    showTpHud('🎨 Giữ đủ 8 giây vào chữ "Ô Nhập Lệnh" để cấu hình phím');
                    haptic(10);
                }
            };
            ['pointerup', 'pointercancel', 'pointerleave'].forEach((evName) => {
                drawerInpTitleEl.addEventListener(evName, onInpTitleRelease);
            });
        }

        const btnTuOpenLayoutEdit = document.getElementById('btn-tu-open-layout-edit');
        if (btnTuOpenLayoutEdit) {
            btnTuOpenLayoutEdit.addEventListener('click', () => {
                enterTpLayoutEditMode();
            });
        }
        initTpLayoutStudioHandlers();

        const pvIn = document.getElementById('btn-tu-preview-input');
        const pvNp = document.getElementById('btn-tu-preview-numpad');
        if (pvIn) pvIn.addEventListener('click', () => { closeTpTunerSheet(); openCadInputDrawer(); });
        if (pvNp) pvNp.addEventListener('click', () => { closeTpTunerSheet(); openCadNumpadDrawer(); });

        const btnRst = document.getElementById('btn-tp-tuner-reset');
        if (btnRst) btnRst.addEventListener('click', () => {
            if (!config.tabUiConfig) config.tabUiConfig = {};
            Object.assign(config.tabUiConfig, {
                tpWheelPos: 'right', tpWheelWidth: 52, tpMouseHeight: 74, tpMouseHand: 'right',
                tpShowMiddleBtn: true, tpShowCadBar: false, tpCadBarPos: 'left', tpCustomLayout: null, tpLayoutAutoReflow: true, tpCadBarItems: null, tpInputBarItems: null, tpShowAdaptDeck: false, tpAdaptAutoNum: true, tpShowHint: true, tpShowCadFab: true,
                tpFabCorner: 'top-right', tpFabSize: 56, tpFabOpacity: 95, tpFabTapAction: 'input', tpFabSwapDirs: false,
                tpInputPos: 'top', tpInputWidth: 100, tpInputRows: 3, tpInputFontSize: 16, tpInputToolbarPos: 'bottom', tpInputToolbarStyle: 'full', tpInputShowHint: true, tpVoiceDuckPc: true,
                tpNumpadPos: 'right', tpNumpadWidth: 94, tpNumpadHeightPct: 100, tpNumpadScreenPos: 'top', tpNumpadPreset: 'pc',
                tpNumpadGap: 7, tpNumpadRadius: 13, tpNumpadFontScale: 100, tpNumpadDefaultMode: 'calc', tpNumpadKeyHeight: 58,
                tpSmoothMode: 'balanced', tpSmoothStrength: 38, tpAccelProfile: 'mac', tpInertiaScroll: true, tpBlurFx: true,
                tpInputKeys: null, tpInputGridCols: 12, tpInputGridRows: 8,
                tpNumpadKeys: null, tpNumpadGridCols: 8, tpNumpadGridRows: 16
            });
            applyTabUiConfig(false);
            saveSettings();
            haptic([12, 20]);
            showConnectionToast('↺ Đã đặt lại bố cục Trackpad · Ô lệnh & Số đo về mặc định');
        });

        const banner = document.getElementById('cfg-author-banner');
        if (banner) banner.addEventListener('click', () => { switchSettingsTab('about'); haptic(8); });

        renderAboutSection();
        syncTpTunerUI();
        if (!IS_STUDIO_PREVIEW && window.MinhThuStandby && typeof window.MinhThuStandby.initMobile === 'function') {
            window.MinhThuStandby.initMobile({
                onDismiss: (id) => sendJson({ type: 'standby_dismiss', id }),
                onRefresh: () => sendJson({ type: 'standby_refresh' }),
                onQuickConfig: (patch) => sendJson({ type: 'standby_config', patch }),
            });
            try {
                fetch('/api/standby/state')
                    .then((r) => r.json())
                    .then((st) => { if (st && st.config) window.MinhThuStandby.applyState(st); })
                    .catch(() => {});
            } catch (_) {}
        }
    })();

    (function initFxCanvasEngine() {
        const canvas = document.getElementById('ui-fx-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let dpr = Math.min(1.5, window.devicePixelRatio || 1);
        function resizeCanvas() {
            dpr = Math.min(1.5, window.devicePixelRatio || 1);
            canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
            canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);

        const particles = [];
        const trails = [];
        let rafRunning = false;

        let _cachedAccent = '#00e5ff';
        let _cachedAccentAt = 0;
        function accentHex() {
            const now = performance.now();
            if (now - _cachedAccentAt > 1000) {
                _cachedAccentAt = now;
                try {
                    const cs = getComputedStyle(document.body || document.documentElement).getPropertyValue('--accent').trim();
                    if (cs) _cachedAccent = cs;
                } catch (_) {}
            }
            return _cachedAccent;
        }

        let hueTick = 0;
        function drawStar(c, x, y, r) {
            c.beginPath();
            for (let i = 0; i < 8; i++) {
                const rad = (i % 2 === 0) ? r : r * 0.42;
                const a = (i * Math.PI) / 4;
                const px = x + Math.cos(a) * rad;
                const py = y + Math.sin(a) * rad;
                if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
            }
            c.closePath();
            c.fill();
        }

        function spawnAt(x, y, mode) {
            const fx = (config && config.uiEffects) || {};
            const color = accentHex();
            if (mode === 'spark') {
                for (let i = 0; i < 3; i++) {
                    const a = Math.random() * Math.PI * 2;
                    const sp = 0.8 + Math.random() * 2.4;
                    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.0, decay: 0.06, r: 1.8 + Math.random() * 2.2, color, shape: 'dot' });
                }
            } else if (mode === 'fire') {
                const cols = ['#f97316', '#facc15', '#ef4444'];
                for (let i = 0; i < 3; i++) {
                    particles.push({ x: x + (Math.random() - 0.5) * 8, y, vx: (Math.random() - 0.5) * 1.0, vy: -1.4 - Math.random() * 2.2, life: 1.0, decay: 0.055, r: 2.6 + Math.random() * 3.0, color: cols[i % 3], shape: 'dot' });
                }
            } else if (mode === 'star') {
                const cols = [color, '#fef08a', '#c084fc'];
                for (let i = 0; i < 2; i++) {
                    const a = Math.random() * Math.PI * 2;
                    particles.push({ x, y, vx: Math.cos(a) * 0.9, vy: Math.sin(a) * 0.9 + 0.4, life: 1.0, decay: 0.045, r: 4 + Math.random() * 3.5, color: cols[Math.floor(Math.random() * cols.length)], shape: 'star' });
                }
            } else if (mode === 'ring') {
                particles.push({ x, y, vx: 0, vy: 0, life: 1.0, decay: 0.045, r: 5, grow: 1.9, color, shape: 'ring' });
            } else if (mode === 'rainbow') {
                hueTick = (hueTick + 14) % 360;
                trails.push({ x, y, life: 1.0, color: `hsl(${hueTick}, 95%, 60%)`, isDown: false });
                if (trails.length > 26) trails.shift();
            } else if (mode === 'custom') {
                const c = (fx.customTrailFx && typeof fx.customTrailFx === 'object') ? fx.customTrailFx : {};
                const shape = c.shape || 'star';
                const motion = c.motion || 'burst';
                const c1 = c.color1 || color;
                const c2 = c.color2 || '#a855f7';
                const sz = Math.max(2, Math.min(16, Number(c.size || 5)));
                const dens = Math.max(1, Math.min(8, Number(c.density || 3)));
                const decay = Math.max(0.025, Math.min(0.14, 0.45 / Math.max(3, Number(c.life || 8))));
                if (shape === 'ribbon') {
                    trails.push({ x, y, life: 1.0, color: (Math.random() < 0.5 ? c1 : c2), isDown: false });
                    if (trails.length > 26) trails.shift();
                } else {
                    for (let i = 0; i < dens; i++) {
                        const a = Math.random() * Math.PI * 2;
                        let vx = Math.cos(a) * 1.4, vy = Math.sin(a) * 1.4;
                        if (motion === 'rise') { vx = (Math.random() - 0.5) * 1.1; vy = -1.5 - Math.random() * 1.8; }
                        else if (motion === 'fall') { vx = (Math.random() - 0.5) * 1.0; vy = 0.8 + Math.random() * 1.6; }
                        else if (motion === 'glow') { vx = 0; vy = 0; }
                        particles.push({ x, y, vx, vy, life: 1.0, decay, r: sz, grow: shape === 'ring' ? 1.6 : 0, color: (i % 2 === 0 ? c1 : c2), shape });
                    }
                }
            } else if (mode === 'neon') {
                trails.push({ x, y, life: 1.0, color, isDown: false });
                if (trails.length > 22) trails.shift();
            }
            if (particles.length > 72) particles.splice(0, particles.length - 72);
            ensureTick();
        }

        function tick() {
            ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
            ctx.lineCap = 'round';
            for (let i = trails.length - 1; i >= 0; i--) {
                const t = trails[i];
                t.life -= 0.08;
                if (t.life <= 0) { trails.splice(i, 1); continue; }
                if (i > 0 && !t.isDown) {
                    const prev = trails[i - 1];
                    if (Math.hypot(t.x - prev.x, t.y - prev.y) > 130) continue;
                    ctx.strokeStyle = t.color;
                    ctx.globalAlpha = Math.max(0, t.life * 0.22);
                    ctx.lineWidth = Math.max(3.5, t.life * 10);
                    ctx.beginPath();
                    ctx.moveTo(prev.x, prev.y);
                    ctx.lineTo(t.x, t.y);
                    ctx.stroke();

                    ctx.globalAlpha = Math.max(0, t.life * 0.82);
                    ctx.lineWidth = Math.max(1.2, t.life * 3.6);
                    ctx.beginPath();
                    ctx.moveTo(prev.x, prev.y);
                    ctx.lineTo(t.x, t.y);
                    ctx.stroke();
                }
            }
            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i];
                p.x += p.vx;
                p.y += p.vy;
                p.life -= (p.decay || 0.06);
                if (p.life <= 0) { particles.splice(i, 1); continue; }
                ctx.globalAlpha = Math.max(0, p.life);
                if (p.shape === 'ring') {
                    p.r += (p.grow || 1.6);
                    ctx.strokeStyle = p.color;
                    ctx.lineWidth = Math.max(1, p.life * 2.5);
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                    ctx.stroke();
                } else if (p.shape === 'star') {
                    ctx.fillStyle = p.color;
                    drawStar(ctx, p.x, p.y, Math.max(1.5, p.r * p.life));
                } else if (p.shape === 'spark') {
                    ctx.strokeStyle = p.color;
                    ctx.lineWidth = Math.max(1, p.r * 0.35);
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(p.x - p.vx * 3.2, p.y - p.vy * 3.2);
                    ctx.stroke();
                } else {
                    ctx.fillStyle = p.color;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, Math.max(1, p.r * p.life), 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            ctx.globalAlpha = 1.0;
            if (trails.length || particles.length) {
                requestAnimationFrame(tick);
            } else {
                rafRunning = false;
            }
        }
        function ensureTick() {
            if (!rafRunning) {
                rafRunning = true;
                requestAnimationFrame(tick);
            }
        }

        document.addEventListener('pointerdown', (e) => {
            const fx = (config && config.uiEffects) || {};
            if (fx.surfaceStyle === 'lite') return;
            const pt = mapClientPoint(e.clientX, e.clientY);
            if (fx.rippleFx !== false && e.target && e.target.closest('button, .qp-btn, .ribbon-btn, .click-btn, .orbit-profile-tile, .tab-btn, .sub-bar-btn')) {
                const wave = document.createElement('div');
                wave.className = 'fx-ripple-wave';
                wave.style.left = pt.x + 'px';
                wave.style.top = pt.y + 'px';
                document.body.appendChild(wave);
                setTimeout(() => wave.remove(), 460);
            }
            const mode = fx.touchTrailFx || 'off';
            if (mode !== 'off' && e.target && e.target.closest('.trackpad-surface, #orbit-canvas')) {
                if (mode === 'neon') trails.push({ x: pt.x, y: pt.y, life: 1.0, color: accentHex(), isDown: true });
                spawnAt(pt.x, pt.y, mode);
            }
        }, { passive: true });

        let lastTrailMoveAt = 0;
        document.addEventListener('pointermove', (e) => {
            const fx = (config && config.uiEffects) || {};
            if (fx.surfaceStyle === 'lite') return;
            const mode = fx.touchTrailFx || 'off';
            if (mode === 'off' || e.buttons === 0 && e.pointerType === 'mouse') return;
            const now = performance.now();
            if ((now - lastTrailMoveAt) < 24) return;
            lastTrailMoveAt = now;
            if (e.target && e.target.closest('.trackpad-surface, #orbit-canvas')) {
                const pt = mapClientPoint(e.clientX, e.clientY);
                spawnAt(pt.x, pt.y, mode);
            }
        }, { passive: true });
    })();

    function reportDeviceViewport() {
        if (IS_STUDIO_PREVIEW) return;
        try {
            const w = Math.round(window.innerWidth || document.documentElement.clientWidth || 390);
            const h = Math.round(window.innerHeight || document.documentElement.clientHeight || 844);
            sendJson({
                type: 'device_viewport',
                deviceId: deviceId || '',
                width: w,
                height: h,
                dpr: Number(window.devicePixelRatio || 1),
            });
        } catch (_) {}
    }
    if (!IS_STUDIO_PREVIEW) {
        let _vpTimer = null;
        const _scheduleVpReport = () => {
            clearTimeout(_vpTimer);
            _vpTimer = setTimeout(reportDeviceViewport, 180);
        };
        window.addEventListener('resize', _scheduleVpReport);
        window.addEventListener('orientationchange', _scheduleVpReport);
    }

    // ============================================================
    // LAZY-LOADED OPTIONAL EXTENSION BRIDGE (GAMEPAD & DRAWPAD)
    // ============================================================
    var _loadedExtAssets;
    function _ensureExtBridge() {
        if (!window.__MT_EXT_BRIDGE__) {
            window.__MT_EXT_BRIDGE__ = {
                IS_STUDIO_PREVIEW,
                isIosDevice,
                getConfig: () => config,
                isConnected: () => isConnected,
                getSensorState: () => ({
                    gravVec,
                    sensorRates,
                    lastSensorAt,
                    latestNativeRollZ,
                    lastNativeRollZAt,
                    nativeGyroEverNonZero,
                    previousOrientation,
                }),
                sendJson,
                sendBinary,
                sendRacingBinaryFrame,
                haptic,
                saveSettings,
                applyTabUiConfig,
                showConnectionToast,
                mapClientPoint,
                mapLocalPointInRect,
                getSoftLandscapeMode,
                getEffectiveScreenAngle,
                computeGamepadGyroAim,
                computeGamepadSteeringAngleDeg,
                mapSteeringAngleToStick,
                getRacingWheelBrandSvg,
                resolveGpButtonSpec,
                resolveGpStickMap,
                resolveGpRaceKey,
                requestSensorPermission,
            };
        }
        return window.__MT_EXT_BRIDGE__;
    }
    _ensureExtBridge();

    function _injectExtAsset(key, cssHref, jsSrc, initFnName) {
        const bridge = _ensureExtBridge();
        if (!_loadedExtAssets) _loadedExtAssets = new Set();
        if (_loadedExtAssets.has(key)) {
            const initFn = window[initFnName];
            if (typeof initFn === 'function') initFn(bridge);
            return;
        }
        _loadedExtAssets.add(key);
        if (typeof document === 'undefined' || !document.head || typeof document.createElement !== 'function') return;
        const _normAsset = (u) => {
            if (typeof window !== 'undefined' && window.__MT_LOCAL_BUNDLE__ && typeof u === 'string' && u.startsWith('/static/')) {
                return u.slice(1);
            }
            return u;
        };
        const link = document.createElement('link');
        if (link && link.style) {
            link.rel = 'stylesheet';
            link.href = _normAsset(cssHref);
            document.head.appendChild(link);
        }
        const script = document.createElement('script');
        if (script) {
            script.src = _normAsset(jsSrc);
            script.async = false;
            script.onload = () => {
                const initFn = window[initFnName];
                if (typeof initFn === 'function') initFn(bridge);
            };
            (document.body || document.head).appendChild(script);
        }
    }

    function ensureExtensionAssetsLoaded(disabledSet) {
        const off = disabledSet || new Set(Array.isArray(window._disabledExtTabs) ? window._disabledExtTabs : (Array.isArray(window.__INITIAL_DISABLED_EXT_TABS__) ? window.__INITIAL_DISABLED_EXT_TABS__ : []));
        if (!off.has('tab-gamepad')) {
            _injectExtAsset('gamepad', '/static/ext_gamepad.css?v=94', '/static/ext_gamepad.js?v=94', '__MT_INIT_GAMEPAD__');
        }
        if (!off.has('tab-drawpad')) {
            _injectExtAsset('drawpad', '/static/ext_drawpad.css?v=94', '/static/ext_drawpad.js?v=94', '__MT_INIT_DRAWPAD__');
        }
    }


    // Hardware Keyboard Bridge (Zero-Tap + Streamlined Function Keys Panel)
    const HW_CODE_TO_PC_KEY = {
        Enter: 'enter', NumpadEnter: 'enter', Escape: 'esc', Backspace: 'backspace', Tab: 'tab', Space: 'space',
        Delete: 'delete', Insert: 'insert', Home: 'home', End: 'end', PageUp: 'pageup', PageDown: 'pagedown',
        ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
        PrintScreen: 'printscreen', Pause: 'pause', CapsLock: 'capslock', NumLock: 'numlock', ScrollLock: 'scrolllock',
        ContextMenu: 'menu',
        ControlLeft: 'lctrl', ControlRight: 'rctrl',
        ShiftLeft: 'lshift', ShiftRight: 'rshift',
        AltLeft: 'lalt', AltRight: 'ralt',
        MetaLeft: 'lwin', MetaRight: 'rwin',
        Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
        Semicolon: 'semicolon', Quote: 'quote', Backquote: '`', Comma: 'comma', Period: 'period', Slash: '/',
        NumpadAdd: 'numpad_add', NumpadSubtract: 'numpad_subtract', NumpadMultiply: 'numpad_multiply',
        NumpadDivide: 'numpad_divide', NumpadDecimal: 'numpad_decimal',
    };
    for (let i = 0; i < 26; i++) {
        const ch = String.fromCharCode(65 + i);
        HW_CODE_TO_PC_KEY['Key' + ch] = ch.toLowerCase();
    }
    for (let d = 0; d <= 9; d++) {
        HW_CODE_TO_PC_KEY['Digit' + d] = String(d);
        HW_CODE_TO_PC_KEY['Numpad' + d] = 'numpad' + d;
    }
    for (let fn = 1; fn <= 12; fn++) {
        HW_CODE_TO_PC_KEY['F' + fn] = 'f' + fn;
    }

    const HW_MOD_KEYS = new Set(['lctrl', 'rctrl', 'lshift', 'rshift', 'lalt', 'ralt', 'lwin', 'rwin']);
    const HW_DIRECT_TRIGGER_KEYS = new Set([
        'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10', 'f11', 'f12',
        'esc', 'tab', 'insert', 'delete', 'home', 'end', 'pageup', 'pagedown', 'printscreen', 'pause',
    ]);

    function mapHwCodeToPcKey(e) {
        if (!e) return '';
        const code = String(e.code || '');
        if (code && HW_CODE_TO_PC_KEY[code]) return HW_CODE_TO_PC_KEY[code];
        const k = String(e.key || '');
        if (!k || k === 'Unidentified' || k === 'Process') return '';
        const low = k.toLowerCase();
        if (HW_CODE_TO_PC_KEY[k]) return HW_CODE_TO_PC_KEY[k];
        if (/^f([1-9]|1[0-2])$/.test(low)) return low;
        if (/^[a-z0-9]$/.test(low)) return low;
        if (low === ' ') return 'space';
        if (low === 'arrowup') return 'up';
        if (low === 'arrowdown') return 'down';
        if (low === 'arrowleft') return 'left';
        if (low === 'arrowright') return 'right';
        return '';
    }

    function getDefaultHwKbButtons() {
        return [
            { label: '⊞ Win', kind: 'mod', value: 'lwin', group: 'mod' },
            { label: 'Ctrl', kind: 'mod', value: 'lctrl', group: 'mod' },
            { label: 'Alt', kind: 'mod', value: 'lalt', group: 'mod' },
            { label: 'Shift', kind: 'mod', value: 'lshift', group: 'mod' },
            { label: 'Alt+Tab', kind: 'combo', value: 'alt+tab', group: 'mod' },
            { label: 'Esc', kind: 'key', value: 'esc', group: 'sys' },
            { label: 'PrtSc', kind: 'key', value: 'printscreen', group: 'sys' },
            { label: 'Del', kind: 'key', value: 'delete', group: 'sys' },
            { label: 'Ins', kind: 'key', value: 'insert', group: 'sys' },
            { label: 'Home', kind: 'key', value: 'home', group: 'sys' },
            { label: 'End', kind: 'key', value: 'end', group: 'sys' },
            { label: 'PgUp', kind: 'key', value: 'pageup', group: 'sys' },
            { label: 'PgDn', kind: 'key', value: 'pagedown', group: 'sys' },
        ];
    }

    function renderHwKbBridgeButtons(buttonsList) {
        const modRow = document.getElementById('hwkb-mod-row');
        const sysRow = document.getElementById('hwkb-sys-row');
        if (!modRow || !sysRow) return;
        const src = Array.isArray(buttonsList) && buttonsList.length ? buttonsList : getDefaultHwKbButtons();
        const modNodes = [];
        const sysNodes = [];
        src.forEach((raw) => {
            if (!raw || typeof raw !== 'object') return;
            const kind = ['mod', 'combo', 'key', 'cad'].includes(raw.kind) ? raw.kind : 'key';
            const value = String(raw.value || '').trim();
            const label = String(raw.label || value || '').trim();
            if (!value || !label) return;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = label;
            btn.title = kind === 'cad' ? `Lệnh CAD: ${value}` : `Phím: ${value}`;
            if (kind === 'mod') {
                btn.className = 'hwkb-key mod';
                btn.dataset.hwmod = value;
            } else if (kind === 'combo') {
                btn.className = 'hwkb-key combo';
                btn.dataset.hwcombo = value;
            } else if (kind === 'cad') {
                btn.className = 'hwkb-key cad';
                btn.dataset.hwcad = value;
            } else {
                btn.className = 'hwkb-key sys';
                btn.dataset.hwkey = value;
            }
            const group = raw.group === 'mod' || (raw.group !== 'sys' && kind === 'mod') ? 'mod' : 'sys';
            if (group === 'mod') modNodes.push(btn);
            else sysNodes.push(btn);
        });
        if (typeof modRow.replaceChildren === 'function') modRow.replaceChildren(...modNodes);
        else { modRow.innerHTML = ''; modNodes.forEach((n) => modRow.appendChild(n)); }
        if (typeof sysRow.replaceChildren === 'function') sysRow.replaceChildren(...sysNodes);
        else { sysRow.innerHTML = ''; sysNodes.forEach((n) => sysRow.appendChild(n)); }
        document.documentElement.style.setProperty('--hwkb-mod-cols', String(Math.max(1, Math.min(6, modNodes.length || 5))));
    }

    const hwHeldKeys = new Set();
    const hwLatchedMods = new Set();
    const hwKbBtnToggle = document.getElementById('drawer-btn-hwkb');
    const hwKbPanel = document.getElementById('drawer-hwkb-panel');
    const hwKbHudPill = document.getElementById('hw-kb-hud-pill');
    const hwKbHudKey = document.getElementById('hw-kb-hud-key');
    const hwKbLastKey = document.getElementById('hwkb-last-key');
    const btnHwKbHudOpen = document.getElementById('btn-hwkb-hud-open');
    const btnHwKbHudOff = document.getElementById('btn-hwkb-hud-off');
    const btnHwKbToTouch = document.getElementById('btn-hwkb-to-touch');
    let hwKbFxTimer = null;

    function triggerHwKbHitFx() {
        const fx = hwKbHudPill ? (hwKbHudPill.getAttribute('data-hwkb-fx') || 'pop_glow') : 'pop_glow';
        if (fx === 'none') return;
        const targets = [hwKbHudPill, hwKbLastKey].filter(Boolean);
        targets.forEach((el) => {
            el.classList.remove('fx-hit');
            if (typeof el.offsetWidth === 'number') void el.offsetWidth;
            el.classList.add('fx-hit');
        });
        clearTimeout(hwKbFxTimer);
        hwKbFxTimer = setTimeout(() => {
            targets.forEach((el) => el.classList.remove('fx-hit'));
        }, 380);
    }

    function setHwKbButtonPressed(pcKey, pressed) {
        if (!hwKbPanel || typeof hwKbPanel.querySelectorAll !== 'function' || !pcKey) return;
        const k = String(pcKey).toLowerCase();
        hwKbPanel.querySelectorAll('.hwkb-key').forEach((btn) => {
            const ds = btn.dataset || {};
            if (String(ds.hwkey || '').toLowerCase() === k || String(ds.hwmod || '').toLowerCase() === k) {
                btn.classList.toggle('pressed', Boolean(pressed));
            }
        });
    }

    function updateHwKbBadge(label, opts = {}) {
        const clean = String(label || 'Sẵn sàng');
        if (hwKbLastKey) hwKbLastKey.textContent = clean;
        if (hwKbHudKey) hwKbHudKey.textContent = clean;
        if (opts.pulse !== false && clean !== 'Sẵn sàng') {
            triggerHwKbHitFx();
        }
    }

    function releaseLatchedHwMods() {
        if (!hwLatchedMods.size) return;
        for (const mk of Array.from(hwLatchedMods)) {
            if (ws && ws.readyState === WebSocket.OPEN) {
                sendJson({ type: 'key_up', value: mk });
            }
        }
        hwLatchedMods.clear();
        if (hwKbPanel && typeof hwKbPanel.querySelectorAll === 'function') {
            hwKbPanel.querySelectorAll('[data-hwmod].latched').forEach((el) => el.classList.remove('latched'));
        }
    }

    function releaseAllHwKeys() {
        const hadAny = hwHeldKeys.size > 0 || hwLatchedMods.size > 0;
        if (ws && ws.readyState === WebSocket.OPEN) {
            for (const k of Array.from(hwHeldKeys)) {
                sendJson({ type: 'key_up', value: k });
            }
            for (const m of Array.from(hwLatchedMods)) {
                sendJson({ type: 'key_up', value: m });
            }
            if (hadAny) sendJson({ type: 'release_all_keys' });
        }
        hwHeldKeys.clear();
        hwLatchedMods.clear();
        if (hwKbPanel && typeof hwKbPanel.querySelectorAll === 'function') {
            hwKbPanel.querySelectorAll('[data-hwmod].latched').forEach((el) => el.classList.remove('latched'));
            hwKbPanel.querySelectorAll('.hwkb-key.pressed').forEach((el) => el.classList.remove('pressed'));
        }
        updateHwKbBadge('Sẵn sàng', { pulse: false });
    }

    function isLocalEditableTarget(el) {
        if (!el || !el.tagName) return false;
        const tag = String(el.tagName).toUpperCase();
        if (tag === 'INPUT' || tag === 'SELECT' || el.isContentEditable) return true;
        if (tag === 'TEXTAREA') {
            if (hwKbActive && el.id === 'drawer-remote-text') return false;
            return true;
        }
        return false;
    }

    function setHwKbMode(on, opts = {}) {
        const next = Boolean(on);
        if (next === hwKbActive && !opts.force) return;
        hwKbActive = next;
        if (cadInputDrawer) cadInputDrawer.classList.toggle('hwkb-active', next);
        if (hwKbPanel) hwKbPanel.hidden = !next;
        if (hwKbHudPill) hwKbHudPill.hidden = !next;
        if (hwKbBtnToggle) {
            hwKbBtnToggle.classList.toggle('active', next);
            hwKbBtnToggle.textContent = next ? '⌨️ Phím VL: BẬT' : '⌨️ Phím VL';
        }
        if (next) {
            if (kbBlurTimer) {
                clearTimeout(kbBlurTimer);
                kbBlurTimer = 0;
            }
            drawerKbSticky = false;
            drawerKeepFocusUntil = 0;
            clearInputDrawerKeyboardDock();
            if (drawerText && typeof drawerText.blur === 'function') drawerText.blur();
            updateHwKbBadge('Sẵn sàng', { pulse: false });
        } else {
            releaseAllHwKeys();
            if (!opts.skipFocus && cadInputDrawer && cadInputDrawer.classList.contains('open')) {
                if (drawerTextCtrl) drawerTextCtrl.focusSentinel();
                else if (drawerText && typeof drawerText.focus === 'function') drawerText.focus();
            }
        }
    }

    if (hwKbBtnToggle) hwKbBtnToggle.addEventListener('click', () => setHwKbMode(!hwKbActive));
    if (btnHwKbToTouch) btnHwKbToTouch.addEventListener('click', () => setHwKbMode(false));
    if (btnHwKbHudOff) btnHwKbHudOff.addEventListener('click', () => setHwKbMode(false));
    if (btnHwKbHudOpen) {
        btnHwKbHudOpen.addEventListener('click', () => {
            if (cadInputDrawer && cadInputDrawer.classList.contains('open') && hwKbActive) {
                closeCadInputDrawer();
            } else {
                setHwKbMode(true);
                openCadInputDrawer();
            }
        });
    }

    if (hwKbPanel) {
        hwKbPanel.addEventListener('click', (e) => {
            const modBtn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-hwmod]') : null;
            if (modBtn) {
                const mk = modBtn.dataset.hwmod;
                if (!mk || !ws || ws.readyState !== WebSocket.OPEN) return;
                if (hwLatchedMods.has(mk)) {
                    hwLatchedMods.delete(mk);
                    modBtn.classList.remove('latched');
                    sendJson({ type: 'key_up', value: mk });
                } else {
                    hwLatchedMods.add(mk);
                    modBtn.classList.add('latched');
                    sendJson({ type: 'key_down', value: mk });
                    updateHwKbBadge(mk.toUpperCase() + '+…');
                }
                haptic(10);
                return;
            }
            const comboBtn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-hwcombo]') : null;
            if (comboBtn) {
                const combo = comboBtn.dataset.hwcombo;
                if (!combo || !ws || ws.readyState !== WebSocket.OPEN) return;
                sendJson({ type: 'key_press', value: combo });
                updateHwKbBadge(combo.toUpperCase());
                releaseLatchedHwMods();
                haptic(12);
                return;
            }
            const cadBtn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-hwcad]') : null;
            if (cadBtn) {
                const cmd = cadBtn.dataset.hwcad;
                if (!cmd || !ws || ws.readyState !== WebSocket.OPEN) return;
                sendJson({ type: 'cad_cli', value: cmd, submit: 'space', skipAi: true });
                updateHwKbBadge('CAD: ' + (cadBtn.textContent || cmd).trim());
                releaseLatchedHwMods();
                haptic(12);
                return;
            }
            const keyBtn = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-hwkey]') : null;
            if (keyBtn) {
                const kName = keyBtn.dataset.hwkey;
                if (!kName || !ws || ws.readyState !== WebSocket.OPEN) return;
                sendJson({ type: 'key_down', value: kName });
                sendJson({ type: 'key_up', value: kName });
                const modPrefix = Array.from(hwLatchedMods).map((m) => m.replace(/^l/, '').toUpperCase()).join('+');
                updateHwKbBadge(modPrefix ? `${modPrefix}+${kName.toUpperCase()}` : kName.toUpperCase());
                releaseLatchedHwMods();
                haptic(10);
            }
        });
    }

    window.addEventListener('keydown', (e) => {
        if (IS_STUDIO_PREVIEW) return;
        if (!ws || ws.readyState !== WebSocket.OPEN) return;
        if (e.isComposing || e.keyCode === 229) return;
        const pcKey = mapHwCodeToPcKey(e);
        if (!pcKey) return;

        const activeEl = document.activeElement || null;
        const targetEl = e.target || activeEl;
        const editingLocal = isLocalEditableTarget(activeEl) || isLocalEditableTarget(targetEl);
        if (editingLocal) {
            const inDrawerText = (activeEl && activeEl.id === 'drawer-remote-text') || (targetEl && targetEl.id === 'drawer-remote-text');
            const isPhysicalShortcut = HW_DIRECT_TRIGGER_KEYS.has(pcKey) || ((e.ctrlKey || e.altKey) && !HW_MOD_KEYS.has(pcKey));
            if (inDrawerText && isPhysicalShortcut) {
                setHwKbMode(true, { force: true });
            } else {
                return;
            }
        } else if (!hwKbActive) {
            setHwKbMode(true, { force: true });
        }

        e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        if (HW_MOD_KEYS.has(pcKey) && e.repeat) return;

        hwHeldKeys.add(pcKey);
        setHwKbButtonPressed(pcKey, true);
        sendJson({ type: 'key_down', value: pcKey });
        const heldMods = Array.from(hwHeldKeys).concat(Array.from(hwLatchedMods))
            .filter((k) => HW_MOD_KEYS.has(k) && k !== pcKey)
            .map((k) => k.replace(/^l/, '').toUpperCase());
        const uniqMods = Array.from(new Set(heldMods));
        updateHwKbBadge(uniqMods.length ? `${uniqMods.join('+')}+${pcKey.toUpperCase()}` : pcKey.toUpperCase());
    }, true);

    window.addEventListener('keyup', (e) => {
        if (IS_STUDIO_PREVIEW) return;
        if (!ws || ws.readyState !== WebSocket.OPEN) return;
        const pcKey = mapHwCodeToPcKey(e);
        if (!pcKey) return;
        if (!hwKbActive && !hwHeldKeys.has(pcKey)) return;

        e.preventDefault();
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        hwHeldKeys.delete(pcKey);
        setHwKbButtonPressed(pcKey, false);
        sendJson({ type: 'key_up', value: pcKey });
        if (!HW_MOD_KEYS.has(pcKey) && hwLatchedMods.size > 0) {
            releaseLatchedHwMods();
        }
    }, true);

    window.addEventListener('blur', () => {
        releaseAllHwKeys();
        if (typeof releaseTpCadHold === 'function') releaseTpCadHold(true);
    });
    window.addEventListener('pagehide', () => {
        if (typeof releaseTpCadHold === 'function') releaseTpCadHold(true);
    });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            releaseAllHwKeys();
            if (typeof releaseTpCadHold === 'function') releaseTpCadHold(true);
        }
    });

    window.__MT_HW_KB__ = {
        mapHwCodeToPcKey,
        setHwKbMode,
        releaseAllHwKeys,
        renderHwKbBridgeButtons,
        updateHwKbBadge,
        isHwKbActive: () => hwKbActive,
    };

    // Auto 2-Way Clipboard Sync (Text + Image, iOS MTClipboard native + Browser fallback)
    let _clipLastIosChangeCount = null;
    let _clipLastPcHash = '';
    let _clipLastContentKey = '';
    let _clipSyncBusy = false;
    let _clipSuppressUntil = 0;
    let _clipPollTimer = null;
    let _clipListenersBound = false;

    function _getClipPlugin() {
        const p = typeof _getCapPlugins === 'function' ? _getCapPlugins() : null;
        return p && p.MTClipboard ? p.MTClipboard : null;
    }

    function _buildClipContentKey(kind, text, b64) {
        const raw = kind === 'image' ? String(b64 || '') : String(text || '');
        if (!raw) return '';
        return `${kind}:${raw.length}:${raw.slice(0, 96)}:${raw.slice(-32)}`;
    }

    function _getClipAuthHeaders(extra = {}) {
        const headers = Object.assign({}, extra);
        try {
            const tok = localStorage.getItem(authKey);
            if (tok) headers['X-MinhThu-Token'] = tok;
        } catch (_) {}
        return headers;
    }

    async function applyPcClipboardToPhone(msg) {
        if (IS_STUDIO_PREVIEW || config.autoClipboardSync === false) return;
        if (!msg || typeof msg !== 'object') return;
        const kind = String(msg.kind || '').toLowerCase();
        if (kind !== 'text' && kind !== 'image') return;
        const msgHash = String(msg.hash || '');
        if (msgHash && msgHash === _clipLastPcHash) return;

        const key = _buildClipContentKey(kind, msg.text, msg.dataBase64);
        if (!key || key === _clipLastContentKey) {
            if (msgHash) _clipLastPcHash = msgHash;
            return;
        }

        _clipLastPcHash = msgHash;
        _clipLastContentKey = key;
        _clipSuppressUntil = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 2800;

        const clipPlugin = _getClipPlugin();
        if (clipPlugin && typeof clipPlugin.write === 'function') {
            try {
                const payload = kind === 'image'
                    ? { kind: 'image', dataBase64: String(msg.dataBase64 || '') }
                    : { kind: 'text', text: String(msg.text || '') };
                const res = await clipPlugin.write(payload);
                if (res && typeof res.changeCount === 'number') {
                    _clipLastIosChangeCount = res.changeCount;
                }
                if (msg.source !== 'phone' && typeof showConnectionToast === 'function') {
                    showConnectionToast(kind === 'image' ? '📋 Đã nhận ảnh từ Clipboard PC' : '📋 Đã đồng bộ Clipboard từ PC');
                }
            } catch (_) {}
            return;
        }

        if (kind === 'text' && typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try {
                if (typeof document === 'undefined' || !document.hasFocus || document.hasFocus()) {
                    await navigator.clipboard.writeText(String(msg.text || ''));
                    if (msg.source !== 'phone' && typeof showConnectionToast === 'function') {
                        showConnectionToast('📋 Đã đồng bộ Clipboard từ PC');
                    }
                }
            } catch (_) {}
        }
    }

    async function fetchPcClipboardSnapshot() {
        if (IS_STUDIO_PREVIEW || config.autoClipboardSync === false) return;
        if (typeof fetch !== 'function') return;
        try {
            const res = await fetch('/api/clipboard/current', {
                cache: 'no-store',
                headers: _getClipAuthHeaders(),
            });
            if (!res || !res.ok) return;
            const data = await res.json();
            const cb = data && data.clipboard;
            if (cb && (cb.kind === 'text' || cb.kind === 'image')) {
                await applyPcClipboardToPhone(cb);
            }
        } catch (_) {}
    }

    async function syncIosClipboardToPc(opts = {}) {
        if (IS_STUDIO_PREVIEW || config.autoClipboardSync === false) return;
        if (_clipSyncBusy) return;
        const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (!opts.force && nowMs < _clipSuppressUntil) return;

        const clipPlugin = _getClipPlugin();
        if (!clipPlugin || typeof clipPlugin.getChangeCount !== 'function' || typeof clipPlugin.read !== 'function') {
            return;
        }
        _clipSyncBusy = true;
        try {
            const ccRes = await clipPlugin.getChangeCount();
            const cc = ccRes && typeof ccRes.changeCount === 'number' ? ccRes.changeCount : null;
            if (cc === null) return;
            if (_clipLastIosChangeCount === null && !opts.readOnInit) {
                _clipLastIosChangeCount = cc;
                return;
            }
            if (!opts.force && cc === _clipLastIosChangeCount) return;
            _clipLastIosChangeCount = cc;

            const item = await clipPlugin.read();
            if (!item || (item.kind !== 'text' && item.kind !== 'image')) return;
            if (typeof item.changeCount === 'number') {
                _clipLastIosChangeCount = item.changeCount;
            }
            const key = _buildClipContentKey(item.kind, item.text, item.dataBase64);
            if (!key || (!opts.force && key === _clipLastContentKey)) return;
            _clipLastContentKey = key;

            if (item.kind === 'text' && ws && ws.readyState === 1 && typeof sendJson === 'function') {
                sendJson({
                    type: 'phone_clipboard_sync',
                    kind: 'text',
                    text: String(item.text || ''),
                });
                if (typeof showConnectionToast === 'function') {
                    showConnectionToast('📋 Đã đẩy Clipboard ĐT → PC');
                }
            } else if (typeof fetch === 'function') {
                const resp = await fetch('/api/clipboard/sync', {
                    method: 'POST',
                    headers: _getClipAuthHeaders({ 'Content-Type': 'application/json' }),
                    body: JSON.stringify({
                        kind: item.kind,
                        mime: item.mime || 'image/jpeg',
                        text: item.text || '',
                        dataBase64: item.dataBase64 || '',
                    }),
                });
                if (resp && resp.ok && typeof showConnectionToast === 'function') {
                    showConnectionToast(item.kind === 'image' ? '📋 Đã đẩy ảnh Clipboard → PC' : '📋 Đã đẩy Clipboard ĐT → PC');
                }
            }
        } catch (_) {
        } finally {
            _clipSyncBusy = false;
        }
    }

    function initAutoClipboardSync() {
        if (IS_STUDIO_PREVIEW || _clipListenersBound) return;
        _clipListenersBound = true;
        const clipPlugin = _getClipPlugin();
        if (clipPlugin && typeof clipPlugin.getChangeCount === 'function') {
            clipPlugin.getChangeCount().then((res) => {
                if (res && typeof res.changeCount === 'number' && _clipLastIosChangeCount === null) {
                    _clipLastIosChangeCount = res.changeCount;
                }
            }).catch(() => {});
            if (typeof clipPlugin.addListener === 'function') {
                try {
                    clipPlugin.addListener('didBecomeActive', (ev) => {
                        if (ev && typeof ev.changeCount === 'number' && _clipLastIosChangeCount !== null && ev.changeCount !== _clipLastIosChangeCount) {
                            syncIosClipboardToPc({ force: true });
                        } else {
                            syncIosClipboardToPc();
                        }
                    });
                } catch (_) {}
            }
        }
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
            document.addEventListener('visibilitychange', () => {
                if (!document.hidden) syncIosClipboardToPc();
            });
        }
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            window.addEventListener('focus', () => {
                syncIosClipboardToPc();
            });
        }
        if (!_clipPollTimer && typeof setInterval === 'function') {
            _clipPollTimer = setInterval(() => {
                if (typeof document === 'undefined' || !document.hidden) {
                    syncIosClipboardToPc();
                }
            }, 2500);
        }
    }

    // Native iOS Capacitor Shell: mount compact "Đổi PC" button inside header (never shown on normal web/preview)
    if (!IS_STUDIO_PREVIEW && typeof document !== 'undefined' && typeof document.createElement === 'function') {
        try {
            const q = new URLSearchParams(typeof window !== 'undefined' && window.location ? (window.location.search || '') : '');
            if (_isCapNative() || q.get('mt_ios_app') === '1') {
                const oledCfg = (config && config.tabUiConfig && config.tabUiConfig.iosOledTheme) || 'auto';
                if (document.body && oledCfg !== 'off') document.body.classList.add('mt-ios-oled');
                const hdr = document.querySelector('header');
                const hasBundleLauncher = (typeof window !== 'undefined' && window.__MT_LOCAL_BUNDLE__) || !!document.getElementById('btn-header-launcher');
                if (hdr && !hasBundleLauncher && !document.getElementById('btn-ios-switch-pc')) {
                    const swBtn = document.createElement('button');
                    swBtn.id = 'btn-ios-switch-pc';
                    swBtn.type = 'button';
                    swBtn.className = 'icon-btn';
                    swBtn.title = 'Quay về màn hình chọn / đổi máy tính (LAN / Tailscale)';
                    swBtn.setAttribute('aria-label', 'Đổi máy tính');
                    swBtn.textContent = '📡';
                    swBtn.addEventListener('click', () => {
                        haptic(12);
                        try { window.location.href = 'capacitor://localhost/'; } catch (_) {}
                    });
                    hdr.appendChild(swBtn);
                }
                if (_isCapNative() && typeof requestSensorPermission === 'function') {
                    setTimeout(() => { try { requestSensorPermission({ quiet: true }); } catch (_) {} }, 300);
                }
            }
        } catch (_) {}
    }

    // Passive Studio Live Preview Bridge (?preview=1)
    if (IS_STUDIO_PREVIEW) {
        window.addEventListener('message', (ev) => {
            if (ev.origin !== window.location.origin) return;
            const msg = ev.data;
            if (!msg || msg.type !== 'STUDIO_PREVIEW_SYNC') return;
            try {
                if (msg.configPatch && typeof msg.configPatch === 'object') {
                    Object.assign(config, msg.configPatch);
                }
                if (msg.uiEffects && typeof msg.uiEffects === 'object') {
                    config.uiEffects = Object.assign({}, config.uiEffects || {}, msg.uiEffects);
                }
                if (typeof applyUiEffects === 'function') applyUiEffects();
                if (typeof applyTabUiConfig === 'function') applyTabUiConfig(false);
                if (msg.hwKbPreview && typeof msg.hwKbPreview === 'object') {
                    const hp = msg.hwKbPreview;
                    if (hp.open) {
                        setHwKbMode(true, { force: true, skipFocus: true });
                        if (hp.sampleKey) updateHwKbBadge(hp.sampleKey, { pulse: true });
                        if (hp.openDrawer === true && typeof openCadInputDrawer === 'function') openCadInputDrawer();
                        else if (hp.openDrawer === false && typeof closeCadInputDrawer === 'function') closeCadInputDrawer();
                    } else if (hp.open === false) {
                        setHwKbMode(false, { skipFocus: true });
                    }
                }
                if (typeof applyOrbitLayout === 'function') applyOrbitLayout();
                if (typeof applyMacroHeight === 'function') applyMacroHeight();
                if (typeof applyMacroLayout === 'function') applyMacroLayout();
                if (typeof applyProfile === 'function' && activeProfile && activeProfile.id) {
                    applyProfile(activeProfile.id);
                }
                if (msg.deviceLabel && statusText) {
                    statusText.textContent = String(msg.deviceLabel).slice(0, 26);
                }
                if (msg.phoneTab) {
                    const btn = document.querySelector(`.tab-btn[data-tab="${msg.phoneTab}"]`);
                    if (btn && !btn.classList.contains('active')) btn.click();
                    if (msg.phoneTab === 'tab-mirror') {
                        fetch('/api/mirror/preview', { cache: 'no-store' })
                            .then(r => r.ok ? r.json() : null)
                            .then(res => {
                                const f = res && res.frame;
                                const src = f && (f.image || f.dataUrl);
                                const imgEl = document.getElementById('mirror-img');
                                const emptyEl = document.getElementById('mirror-empty');
                                const pill = document.getElementById('mirror-status-pill');
                                const dot = document.getElementById('mirror-live-dot');
                                if (src && imgEl) {
                                    imgEl.src = src;
                                    imgEl.style.display = 'block';
                                    if (emptyEl) emptyEl.style.display = 'none';
                                    if (dot) dot.classList.add('live');
                                    if (pill) pill.textContent = `${f.w || ''}×${f.h || ''} · ${f.title || f.source || 'Live'}`;
                                }
                            }).catch(() => {});
                    }
                }
            } catch (_) {}
        });
        document.querySelectorAll('nav.tab-bar .tab-btn').forEach((tb) => {
            tb.addEventListener('click', () => {
                const pt = tb.getAttribute('data-tab');
                if (!pt) return;
                if (pt === 'tab-mirror') {
                    fetch('/api/mirror/preview', { cache: 'no-store' })
                        .then(r => r.ok ? r.json() : null)
                        .then(res => {
                            const f = res && res.frame;
                            const src = f && (f.image || f.dataUrl);
                            const imgEl = document.getElementById('mirror-img');
                            const emptyEl = document.getElementById('mirror-empty');
                            const pill = document.getElementById('mirror-status-pill');
                            const dot = document.getElementById('mirror-live-dot');
                            if (src && imgEl) {
                                imgEl.src = src;
                                imgEl.style.display = 'block';
                                if (emptyEl) emptyEl.style.display = 'none';
                                if (dot) dot.classList.add('live');
                                if (pill) pill.textContent = `${f.w || ''}×${f.h || ''} · ${f.title || f.source || 'Live'}`;
                            }
                        }).catch(() => {});
                }
                try {
                    if (window.parent && window.parent !== window) {
                        window.parent.postMessage({ type: 'STUDIO_PREVIEW_TAB_CHANGED', phoneTab: pt }, window.location.origin);
                    }
                } catch (_) {}
            });
        });
        try {
            if (window.parent && window.parent !== window) {
                window.parent.postMessage({ type: 'STUDIO_PREVIEW_READY' }, window.location.origin);
            }
        } catch (_) {}
    }
})();
