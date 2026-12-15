// A fallback for devices where WebKit cannot complete the WS handshake.
class NativeSocket {
  constructor(url) {
    this.readyState = WebSocket.CONNECTING;
    this.bufferedAmount = 0;
    this.id = Date.now()+'-'+Math.random();
    this.plugin = window.Capacitor.Plugins.MTChannel;
    this.attach(url).catch(()=>this.close());
  }
  async attach(url) {
    const handle = await this.plugin.addListener('frame', frame=>{
      if (frame.id !== this.id || this.readyState >= 2) return;
      if (frame.error) { this.close(); return; }
      if (this.readyState === 0) {
        this.readyState = WebSocket.OPEN;
        this.onopen?.();
      }
      const data = frame.binary ? Uint8Array.from(atob(frame.binary),c=>c.charCodeAt(0)).buffer : frame.text;
      this.onmessage?.({data});
    });
    if (this.readyState >= 2) return handle.remove();
    this.handle = handle;
    await this.plugin.connect({id:this.id,url});
  }
  send(data) {
    if (this.readyState !== 1) return;
    const payload = typeof data==='string' ? {text:data} : {binary:btoa(String.fromCharCode(...new Uint8Array(data)))};
    const size = data.byteLength || data.length;
    this.bufferedAmount += size;
    this.plugin.write({id:this.id,...payload}).catch(()=>this.close()).finally(()=>this.bufferedAmount-=size);
  }
  close() {
    if (this.readyState >= 2) return;
    this.readyState = WebSocket.CLOSED;
    this.handle?.remove();
    this.plugin.disconnect({id:this.id}).catch(()=>{});
    this.onclose?.({code:1006});
  }
}
