(() => {
  'use strict';
  function parse(value, port, scheme = 'http') {
    const raw = String(value).trim();
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : scheme + '://' + raw);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || !url.hostname) throw Error('Địa chỉ PC không hợp lệ');
    if (!url.port && !/:(80|443)(?:\/|$)/.test(raw)) {
      url.port = String(port || (url.protocol === 'https:' ? 8443 : 8444));
    }
    const host = url.hostname;
    const vpn = /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) || host.endsWith('.ts.net') || host.startsWith('[fd7a:115c:a1e0:');
    return {host, proto:url.protocol.slice(0,-1), port:Number(url.port || (url.protocol === 'https:' ? 443 : 80)),
      origin:url.origin, kind:vpn ? 'Tailscale' : host.startsWith('172.20.10.') ? 'USB' : 'LAN'};
  }
  const errors = {
    '-1022':'iOS chặn HTTP (ATS)', '-1001':'Hết thời gian chờ', '-1003':'Không tìm thấy tên máy',
    '-1004':'Không mở được cổng PC', '-1005':'Mất kết nối', '-1009':'Mạng không khả dụng',
    '-1200':'Lỗi TLS', '-1202':'Chứng chỉ chưa tin cậy'
  };
  async function probe(origin) {
    const start = performance.now();
    const plugin = window.Capacitor?.Plugins?.MTNetwork;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    try {
      let result;
      if (plugin?.probe) result = await plugin.probe({origin});
      else {
        const res = await fetch(origin+'/api/ios-ping', {signal:ctrl.signal,cache:'no-store'});
        const data = await res.json().catch(()=>null);
        result = {status:res.status,valid:data?.ok && data.app==='MinhThu 3D Mouse',host:data?.host};
      }
      if (result.code) throw Error((errors[result.code] || result.message) + ' (' + result.code + ')');
      if (result.status !== 200) throw Error('HTTP ' + result.status);
      if (!result.valid) throw Error('Sai dịch vụ PC');
      return {ok:true,host:result.host,ms:Math.max(1,Math.round(performance.now()-start))};
    } catch (e) {
      return {ok:false,error:e.name==='AbortError' ? 'Hết thời gian chờ' : e.message || 'Không liên lạc được'};
    } finally { clearTimeout(timer); }
  }
  window.MTNetwork = Object.freeze({parse,probe,tokenKey:origin=>'mt.auth.'+origin});
})();
