'use strict';
const PLAYER_COLORS = ['#ff4d6d', '#4dabf7', '#51cf66', '#fcc419', '#b197fc', '#ff922b', '#22b8cf', '#f783ac'];
const MAX_PLAYERS = 8;

// Owns player identities, authenticated socket mapping, roster and scores.
// No DOM, game lifecycle or WebSocket dependencies.
class SessionManager {
  constructor({ randomToken, kick }) {
    this.players = [];
    this.byCid = new Map();
    this.phase = 'lobby';
    this.seq = 0;
    this.randomToken = randomToken;
    this.kick = kick;
  }
  online() { return this.players.filter(p => p.online); }
  host() {
    if (!this.leader || !this.leader.online) this.leader = this.online()[0] || null;
    return this.leader;
  }
  player(cid) { return this.byCid.get(cid); }
  join(cid, m, phase, code) {
    this.phase = phase;
    const auth = HubSecurity.authorize(this, cid, m, code);
    if (auth !== 'new' && auth !== 'resume') return { status: auth };
    const sid = this.randomToken();
    if (!HubSecurity.token(sid)) return { status: 'tokenError' };
    const name = String(m.name || '').trim().slice(0, 14) || 'Pemain';
    const emoji = HubSecurity.emoji(m.emoji);
    const deviceId = String(m.deviceId || ('cid-' + cid));
    let p = this.players.find(x => x.deviceId === deviceId);
    if (p) {
      if (p.cid != null && p.cid !== cid) {
        this.byCid.delete(p.cid);
        this.kick(p.cid);
      }
      Object.assign(p, { cid, name, emoji, online: true });
    } else {
      if (this.online().length >= MAX_PLAYERS) return { status: 'full' };
      const sessionToken = this.randomToken();
      if (!HubSecurity.token(sessionToken)) return { status: 'tokenError' };
      const used = new Set(this.players.map(x => x.color));
      p = {
        id: ++this.seq, deviceId, cid, name, emoji, sessionToken,
        color: PLAYER_COLORS.find(c => !used.has(c)) || PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)],
        score: 0, online: true, lastUi: null,
      };
      this.players.push(p);
    }
    Object.assign(p, { sid, received: 0 });
    this.byCid.set(cid, p);
    return { status: auth, player: p };
  }
  disconnect(cid, phase) {
    const p = this.byCid.get(cid);
    if (!p) return null;
    this.byCid.delete(cid);
    p.online = false;
    p.cid = null;
    if (phase === 'lobby') this.players = this.players.filter(x => x !== p);
    this.host();
    return p;
  }
  pruneOffline() { this.players = this.players.filter(p => p.online); }
  resetScores(clearUi = false) {
    this.players.forEach(p => { p.score = 0; if (clearUi) p.lastUi = null; });
  }
  addScore(p, n) { p.score = Math.max(0, p.score + n); }
}
