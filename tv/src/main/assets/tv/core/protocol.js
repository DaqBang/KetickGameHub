'use strict';
// Decode transport events and route authenticated commands; HubSecurity remains the schema authority.
const HubProtocol = Object.freeze({
  handleEvent(h, ev) {
    if (!ev || typeof ev !== 'object' || Array.isArray(ev)) return;
    if (ev.t === 'info') return h.updateInfo(ev);
    if (!Number.isSafeInteger(ev.cid) || ev.cid < 0) return;
    if (ev.t === 'close') return h.onClose(ev.cid);
    if (ev.t === 'msg') {
      if (typeof ev.data !== 'string') return;
      let m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      return this.route(h, ev.cid, m);
    }
  },
  route(h, cid, m) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) return;
    if (m.t === 'hello') return h.hello(cid, m);
    if (!HubSecurity.command(m, h.game && h.game.id)) return;
    const p = h.session.player(cid);
    if (!p) return;
    if (m.t === 'pick') {
      if (p === h.host() && h.phase === 'lobby') h.startGame(m.game);
      return;
    }
    if (m.t === 'lobby') {
      if (p === h.host() && h.phase !== 'lobby') h.backToLobby();
      return;
    }
    if (m.t === 'input' && h.phase === 'game' && h.game && h.game.onInput) {
      try { h.game.onInput(p, m); } catch (e) { console.error(e); }
    }
  }
});
