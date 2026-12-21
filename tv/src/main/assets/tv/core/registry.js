'use strict';
// Ordered registry of bundled Classic games. Registration does not load executable content.
class GameRegistry {
  constructor() { this.entries = new Map(); }
  register(game) {
    if (!game || typeof game.id !== 'string' || !/^[a-z][a-z0-9_-]*$/.test(game.id) ||
        typeof game.name !== 'string' || typeof game.start !== 'function' ||
        typeof game.onInput !== 'function' || !Number.isInteger(game.min) ||
        !Number.isInteger(game.max) || game.min < 1 || game.max < game.min || game.max > MAX_PLAYERS) {
      throw new Error('Invalid game registration');
    }
    if (this.entries.has(game.id)) throw new Error('Duplicate game: ' + game.id);
    this.entries.set(game.id, game);
  }
  get(id) { return this.entries.get(id); }
  list() { return Array.from(this.entries.values()); }
}
