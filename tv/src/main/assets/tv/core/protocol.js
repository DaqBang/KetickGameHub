'use strict';
// Decode transport events and route authenticated commands; HubSecurity remains the schema authority.
const HubProtocol = Object.freeze({
  handleEvent(h, ev) {
    if (!ev || typeof ev !== 'object' || Array.isArray(ev)) return;
    if (ev.t === 'race') return Seats.event(h,ev);
    if (ev.t === 'engine') return Demo.event(h,ev);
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
    if (m.t === 'hello') {
      if (m.v === 2) return h.hello(cid, m);
      h.sendRaw(cid, { t: 'versionError', v: 2 });
      return h.network.kick(cid);
    }
    const p = h.session.player(cid);
    const { v, sid, round, seq, ...body } = m;
    if (!p || v !== 2 || sid !== p.sid || !Number.isSafeInteger(seq) || seq <= p.received) return;
    p.received = seq;
    if (body.t === 'ping' && Object.keys(body).length === 1) {
      return h.send(p, { t: 'pong', sid, seq, score: p.score, phase: h.phase, motionAt: h.phase==='demo' ? Demo.now() : undefined });
    }
    // Each private UI revision is a new input window, even within a single round.
    if (!p.lastUi || round !== p.lastUi.seq || !HubSecurity.command(body, h.game && h.game.id)) return;
    m = body;
    if (m.t === 'input' && ['wait', 'menu', 'result'].includes(p.lastUi.screen)) return;
    if (m.t === 'pick') {
      if (p === h.host() && h.phase === 'lobby') h.startGame(m.game);
      return;
    }
    if (m.t === 'lobby') {
      if (p === h.host() && h.phase !== 'lobby') h.backToLobby();
      return;
    }
    if (m.t === 'input' && h.phase === 'demo') return Demo.input(h,p,m);
    if (m.t === 'input' && h.phase === 'game' && h.game && h.game.onInput) {
      try { h.game.onInput(p, m); } catch (e) { reportFault('protocol'); }
    }
  }
});
