(() => {
  'use strict';
  const query = new URLSearchParams(location.search);
  const offline = query.get('mode') === 'standby';
  const target = offline ? null : MTNetwork.parse(query.get('pc') || '');
  const origin = target?.origin || '';
  window.__MT_LOCAL_BUNDLE__ = true;
  window.__MT_PC_ORIGIN__ = origin;
  window.__MT_PC_NAME__ = query.get('name') || '';
  window.__MT_OFFLINE_STANDBY__ = offline;
  window.__MT_SECURITY__ = {requirePhoneToken:false,authorized:false};
  window.__INITIAL_DISABLED_EXT_TABS__ = [];
  window.__INITIAL_DISABLED_EXT_FEATURES__ = [];
  window.__MT_RETURN_LAUNCHER__ = ()=>location.replace('index.html');
  window.pcResource = path => origin && /^\/(?!\/)/.test(path) ? origin + path : path;
  const fetchLocal = window.fetch.bind(window);
  window.fetch = (input, options={})=>{
    if (typeof input !== 'string' || !/^\/(?!\/|static\/)/.test(input)) return fetchLocal(input,options);
    if (offline) return Promise.resolve(new Response('{"offline":true}', {status:503}));
    const signal = options.signal || (options.body instanceof FormData ? undefined : AbortSignal.timeout?.(15000));
    const headers = new Headers(options.headers);
    if (input.startsWith('/api/clipboard/') && headers.has('X-MinhThu-Token')) {
      const http = window.Capacitor?.Plugins?.CapacitorHttp;
      if (http) return http.request({
        url: origin+input, method:options.method || 'GET', headers:Object.fromEntries(headers),
        data:options.body ? JSON.parse(options.body) : undefined, disableRedirects:true,
        connectTimeout:8000,readTimeout:15000
      }).then(r=>new Response(JSON.stringify(r.data),{status:r.status}));
    }
    return fetchLocal(origin+input,{...options,signal});
  };
  const home = document.createElement('button');
  home.id = 'btn-header-launcher';
  home.className = 'icon-btn';
  home.textContent = '⌂';
  home.title = 'Đổi máy';
  home.onclick = window.__MT_RETURN_LAUNCHER__;
  document.querySelector('body > header')?.prepend(home);
  if (offline) return;

  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;z-index:99990;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom) + 16px);width:min(92vw,420px);padding:16px;background:#102333;border:1px solid #406580;border-radius:18px;color:white;font:15px system-ui;box-shadow:0 10px 38px #0006';
  panel.innerHTML = '<strong></strong><p aria-live="polite"></p><button>Thử lại</button> <button>Nhập mã</button> <button>Đổi máy</button>';
  panel.querySelector('strong').textContent = target.kind + ' · ' + origin;
  const [retry, pair, change] = panel.querySelectorAll('button');
  for (const button of [retry,pair,change]) button.style.cssText='padding:12px;border:0;background:#235370;color:white;border-radius:10px';
  change.onclick = home.onclick;
  panel.hidden = true;
  document.body.append(panel);
  let next, checking = false, diagSeq = 0;
  const message = panel.querySelector('p');
  async function diagnose(seq) {
    if (seq !== diagSeq || document.hidden || offline) return;
    if (navigator.onLine === false) {
      message.textContent = 'Thiết bị đang ngoại tuyến · nối lại Wi‑Fi/4G để tự thử lại.';
      next = setTimeout(() => diagnose(seq), 5000);
      return;
    }
    if (checking) {
      next = setTimeout(() => diagnose(seq), 500);
      return;
    }
    checking = true;
    message.textContent = 'Đang kiểm tra đường mạng tới PC…';
    const result = await MTNetwork.probe(origin);
    checking = false;
    if (seq !== diagSeq) return;
    message.textContent = result.ok
      ? 'PC đang phản hồi · đang chờ kênh điều khiển kết nối.'
      : result.error;
    next = setTimeout(() => diagnose(seq), result.ok ? 7000 : 10000);
  }
  window.pcStatus = (state,reconnect,authorize)=>{
    clearTimeout(next);
    if (state==='open') {
      diagSeq++;
      panel.hidden = true;
      try { localStorage.setItem('mt_ios_last_pc_v1',query.get('id')); } catch {}
      return;
    }
    retry.onclick = reconnect;
    pair.onclick = authorize;
    const seq = ++diagSeq;
    if (state === 'Mất mạng') {
      panel.hidden = false;
      message.textContent = 'Thiết bị đang ngoại tuyến · nối lại Wi‑Fi/4G để app tự kết nối.';
      return;
    }
    if (!panel.hidden) {
      next = setTimeout(() => diagnose(seq), state === 'Thử lại' ? 900 : 1800);
      return;
    }
    next = setTimeout(()=>{
      if (seq !== diagSeq) return;
      panel.hidden = false;
      diagnose(seq);
    },state==='Thử lại'? 900 : 1800);
  };
  window.addEventListener('online',()=>{
    if (!panel.hidden) {
      const seq = ++diagSeq;
      clearTimeout(next);
      next = setTimeout(()=>diagnose(seq), 250);
    }
  });
})();
