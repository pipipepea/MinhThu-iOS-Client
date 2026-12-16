// One owner for the active socket, handshake deadline and retries.
window.createPCSession = function ({url, opened, receive, closed, status, allowed}) {
  let active, retry, deadline, attempts = 0, suspended = false;
  function schedule() {
    clearTimeout(retry);
    if (suspended || document.hidden) return;
    const wait = Math.min(8000, 500 * 2 ** Math.min(attempts++,4));
    status('Thử lại');
    retry = setTimeout(start, wait);
  }
  function finish(socket, event) {
    if (active !== socket) return;
    active = null;
    window.pcChannel = '';
    clearTimeout(deadline);
    socket.onclose = socket.onerror = socket.onmessage = socket.onopen = null;
    try { socket.close(); } catch {}
    if (closed(event) !== false) schedule();
  }
  function start() {
    if (active || suspended || document.hidden || !allowed()) return;
    if (navigator.onLine === false) {
      suspended = true;
      status('Mất mạng');
      return;
    }
    clearTimeout(retry);
    status('Đang nối');
    let socket;
    try { const fallback = attempts % 2 === 1 && window.Capacitor?.Plugins?.MTChannel;
      socket = fallback ? new NativeSocket(url()) : new WebSocket(url()); }
    catch { schedule(); return; }
    active = socket;
    socket.binaryType = 'arraybuffer';
    deadline = setTimeout(()=>finish(socket),12000);
    socket.onopen = ()=>{
      clearTimeout(deadline);
      attempts = 0;
      window.pcChannel = socket instanceof NativeSocket ? 'iOS' : 'WebKit';
      opened(socket);
    };
    socket.onmessage = receive;
    socket.onclose = event=>finish(socket,event);
    socket.onerror = ()=>finish(socket);
  }
  function pause() {
    suspended = true;
    clearTimeout(retry);
    if (active) finish(active);
  }
  function resume() {
    if (navigator.onLine === false) {
      suspended = true;
      status('Mất mạng');
      return;
    }
    suspended = false;
    attempts = 0;
    start();
  }
  function offline() {
    suspended = true;
    clearTimeout(retry);
    if (active) finish(active);
    status('Mất mạng');
  }
  document.addEventListener('visibilitychange',()=>document.hidden ? pause() : resume());
  window.addEventListener('pagehide',pause);
  window.addEventListener('pageshow',resume);
  window.addEventListener('offline',offline);
  window.addEventListener('online',resume);
  function restart() { pause(); resume(); }
  window.addEventListener('mt-reconnect',restart);
  return {start,restart};
};
