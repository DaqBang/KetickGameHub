'use strict';
// Never forward raw exceptions, messages, identifiers or credentials.
function reportFault(code) {
  if (window.GameHubQA) window.GameHubQA.fault(code);
  else console.error('GameHub: ' + code);
}
if (window.addEventListener) {
  window.addEventListener('error', () => reportFault('script'));
  window.addEventListener('unhandledrejection', () => reportFault('promise'));
}

// Transport adapter. Android GameServer and bridge API remain unchanged.
/* Mod dev: bila dibuka dalam browser biasa (tiada HubNative), guna BroadcastChannel
   supaya tab controller (ctrl/index.html) boleh sambung untuk uji tanpa APK. */
(function devMock() {
  if (window.HubNative) return;
  const ch = new BroadcastChannel('gamehub-dev');
  window.HubNative = {
    send: (cid, json) => ch.postMessage({ to: cid, data: json }),
    kick: cid => ch.postMessage({ to: cid, kick: true }),
    info: () => JSON.stringify({ ip: location.hostname || 'dev', port: 0, demo: true, name: 'Browser TV', pairingCode: '123456' }),
    randomToken: () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join(''),
  };
  ch.onmessage = e => {
    const m = e.data;
    if (!m || m.from !== 'ctrl') return;
    const ev = m.kind === 'msg' ? { t: 'msg', cid: m.cid, data: m.data } : { t: m.kind, cid: m.cid };
    setTimeout(() => window.onHubEvent && window.onHubEvent(JSON.stringify(ev)));
  };
  window.addEventListener('beforeunload', () => ch.postMessage({ tvGone: true }));
})();


const HubNetwork = Object.freeze({
  create(native, onError = e => reportFault('transport')) {
    return Object.freeze({
      info() { return JSON.parse(native.info()); },
      send(cid, obj) { try { native.send(cid, JSON.stringify(obj)); } catch (e) { onError(e); } },
      kick(cid) { try { native.kick(cid); } catch (e) { /* connection already closed */ } },
      confirm(cid) { if (native.confirmPairing) native.confirmPairing(cid); },
      randomToken() { return native.randomToken(); },
      bind(target, receive) {
        target.onHubEvent = raw => {
          try { receive(typeof raw === 'string' ? JSON.parse(raw) : raw); } catch (e) { onError(e); }
        };
      }
    });
  }
});
