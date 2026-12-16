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
    let kind = 'LAN';
    try { kind = parse(origin).kind; } catch (_) {}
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
      if (result.code) throw Object.assign(new Error((errors[result.code] || result.message) + ' (' + result.code + ')'), {code: result.code});
      if (result.status !== 200) throw Error('HTTP ' + result.status);
      if (!result.valid) throw Error('Sai dịch vụ PC');
      return {ok:true,host:result.host,ms:Math.max(1,Math.round(performance.now()-start)),kind};
    } catch (e) {
      const code = String(e.code || '').replace(/^-/,'');
      const raw = e.name === 'AbortError' ? 'Hết thời gian chờ' : (e.message || 'Không liên lạc được');
      let error = raw;
      if (navigator.onLine === false || code === '1009') {
        error = 'iPhone/iPad đang ngoại tuyến';
      } else if (code === '1003') {
        error = kind === 'Tailscale' ? 'Không phân giải được địa chỉ Tailscale · kiểm tra IP hoặc tên máy' : 'Không tìm thấy địa chỉ PC';
      } else if (['1001','1004','1005'].includes(code) || /time.?out|timed out|hết thời gian|không mở được cổng|mất kết nối|network request failed|failed to fetch/i.test(raw)) {
        error = kind === 'Tailscale'
          ? 'Chưa tới được PC qua Tailscale · kiểm tra VPN, PC đang thức, server và firewall'
          : 'PC chưa phản hồi · có thể đang ngủ, server đã tắt hoặc cổng bị chặn';
      } else if (code === '1022') {
        error = 'iOS đã chặn HTTP · chọn HTTPS hoặc bật ngoại lệ HTTP trong app';
      } else if (code === '1200' || code === '1202') {
        error = 'Không xác thực được chứng chỉ HTTPS · thử HTTP :8444 nếu đang dùng mạng tin cậy';
      } else if (/sai dịch vụ PC/i.test(raw)) {
        error = 'Địa chỉ mở được nhưng không phải MinhThu PC Server';
      }
      return {ok:false,error,kind,rawError:raw};
    } finally { clearTimeout(timer); }
  }
  window.MTNetwork = Object.freeze({parse,probe,tokenKey:origin=>'mt.auth.'+origin});
})();
