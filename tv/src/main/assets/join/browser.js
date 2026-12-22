'use strict';
// The TV generates this endpoint. No URL parameters, discovery or native bridge.
const controllerIO = (() => {
  const url = new URL(document.querySelector('meta[name=socket]').content);
  const supported = url.protocol === 'ws:' && url.hostname === location.hostname &&
    url.pathname === '/join' && !!window.WebSocket && !!window.PointerEvent &&
    !!window.crypto?.getRandomValues && !!document.createElement('canvas').getContext('2d');
  const memory = new Map();
  function getPref(key) {
    try { return sessionStorage.getItem(key) || ''; }
    catch (_) { return memory.get(key) || ''; }
  }
  function setPref(key,value) {
    memory.set(key,value);
    try { sessionStorage.setItem(key,value); } catch (_) { /* Private browsing */ }
  }
  function deviceId() {
    let id = getPref('web-id');
    if (!id) {
      id = 'web-' + Array.from(crypto.getRandomValues(new Uint8Array(16)),
        b => b.toString(16).padStart(2,'0')).join('');
      setPref('web-id',id);
    }
    return id;
  }
  let socket, timer;
  function drop() {
    clearTimeout(timer);
    const previous = socket;
    socket = null;
    previous?.close();
  }
  function connect() {
    drop();
    try {
      if (!supported) throw new Error();
      const ws = socket = new WebSocket(url.href);
      timer = setTimeout(() => {
        if (socket === ws) { drop(); window.onConnState('error'); }
      }, 12000);
      ws.onopen = () => { if (socket === ws) window.onConnState('open'); };
      ws.onmessage = e => {
        if (socket !== ws) return;
        if (typeof e.data !== 'string' || e.data.length > 65536) { ws.close(); return; }
        window.onTvMessage(e.data);
        if (socket === ws && S.sid) clearTimeout(timer);
      };
      ws.onclose = e => {
        if (socket !== ws) return;
        clearTimeout(timer);
        socket = null;
        window.onConnState('closed', e.reason === 'replaced' ? 'replaced' : '');
      };
    } catch (_) { window.onConnState('error'); }
  }
  window.addEventListener('pagehide', () => {
    drop();
    clearTimeout(S.retryTimer);
    resetLink();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  return Object.freeze({
    browser:true, supported, getPref, setPref, deviceId, connect,
    target: Object.freeze({host:url.hostname, port:Number(url.port), name:'Ketick TV'}),
    send(json) { if (socket?.readyState === WebSocket.OPEN) socket.send(json); },
    disconnect() { drop(); window.onConnState('closed','user'); },
    capabilities: () => '{}',
    vibrate() {}, startDiscovery() {}, stopDiscovery() {}
  });
})();
