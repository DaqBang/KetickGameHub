'use strict';
/* Mod dev untuk browser: berbual dengan tab TV guna BroadcastChannel. */
(function devMock() {
  if (window.CtrlNative) return;
  const ch = new BroadcastChannel('gamehub-dev');
  let cid = null;
  ch.onmessage = e => {
    const m = e.data;
    if (!m) return;
    if (m.tvGone && cid != null) { cid = null; window.onConnState('closed', 'tv'); return; }
    if (cid == null || m.to !== cid) return;
    if (m.kick) { cid = null; window.onConnState('closed', 'kick'); return; }
    window.onTvMessage(m.data);
  };
  window.CtrlNative = {
    startDiscovery() {
      setTimeout(() => window.onTvsFound(JSON.stringify([{ name: 'Dev TV (browser)', host: 'dev', port: 0 }])), 300);
    },
    stopDiscovery() {},
    connect() {
      cid = Math.floor(Math.random() * 1e9);
      window.onConnState('connecting');
      ch.postMessage({ from: 'ctrl', kind: 'open', cid });
      setTimeout(() => window.onConnState('open'), 50);
    },
    disconnect() {
      if (cid != null) ch.postMessage({ from: 'ctrl', kind: 'close', cid });
      cid = null;
      setTimeout(() => window.onConnState('closed', 'user'));
    },
    send(j) { if (cid != null) ch.postMessage({ from: 'ctrl', kind: 'msg', cid, data: j }); },
    vibrate() {},
    deviceId() {
      let d = sessionStorage.getItem('dev-id');
      if (!d) { d = 'dev-' + Math.random().toString(36).slice(2); sessionStorage.setItem('dev-id', d); }
      return d;
    },
    getPref(k) { return sessionStorage.getItem('p-' + k) || ''; },
    setPref(k, v) { sessionStorage.setItem('p-' + k, v); },
  };
  window.addEventListener('beforeunload', () => { if (cid != null) ch.postMessage({ from: 'ctrl', kind: 'close', cid }); });
})();

const controllerIO = window.CtrlNative;
