'use strict';

// One owner per pointer, even when a finger moves outside its original control.
class TouchRouter {
  constructor() {
    this.active = new Map();
    this.generation = 0;
    this.paused = false;
  }
  finish(id, cancelled) {
    const entry = this.active.get(id);
    if (!entry) return;
    this.active.delete(id);
    entry.end(cancelled);
  }
  release() {
    for (const id of [...this.active.keys()]) this.finish(id, true);
  }
  invalidate() {
    this.generation++;
    this.release();
  }
  bind(el, start) {
    const generation = this.generation;
    el.addEventListener('pointerdown', e => {
      if (this.paused || generation !== this.generation || this.active.has(e.pointerId)) return;
      e.preventDefault();
      const action = start(e);
      if (!action) return;
      this.active.set(e.pointerId, {el, ...action});
      try { el.setPointerCapture(e.pointerId); } catch (_) { /* synthetic input */ }
    });
    el.addEventListener('pointermove', e => {
      const entry = this.active.get(e.pointerId);
      if (entry?.el === el) entry.move?.(e);
    });
    for (const type of ['pointerup','pointercancel','lostpointercapture']) {
      el.addEventListener(type, e => {
        if (this.active.get(e.pointerId)?.el === el) this.finish(e.pointerId, type !== 'pointerup');
      });
    }
  }
  button(el, down, up = () => {}) {
    this.bind(el, e => {
      if (el.classList.contains('pressed')) return;
      el.classList.add('pressed');
      down(e);
      return {end: cancelled => {
        el.classList.remove('pressed');
        up(e, cancelled);
      }};
    });
  }
  stick(el, change) {
    this.bind(el, e => {
      if (el.classList.contains('held')) return;
      el.classList.add('held');
      const update = (x,y) => {
        el.style.setProperty('--x', (x*60)+'%');
        el.style.setProperty('--y', (y*60)+'%');
        change(x,y);
      };
      const move = event => {
        const rect = el.getBoundingClientRect();
        const x = (event.clientX-rect.left)/rect.width*2-1;
        const y = (event.clientY-rect.top)/rect.height*2-1;
        const length = Math.hypot(x,y);
        if (length < .14) update(0,0);
        else update(x/Math.max(length,1),y/Math.max(length,1));
      };
      move(e);
      return {move, end: () => { el.classList.remove('held'); update(0,0); }};
    });
  }
}

class AimCalibration {
  static valid(e) {
    return [e.alpha,e.beta,e.gamma].every(Number.isFinite) &&
      Math.abs(e.alpha)<=360 && Math.abs(e.beta)<=180 && Math.abs(e.gamma)<=90;
  }
  static sensitivity(value) {
    const x = Number(value);
    return Number.isFinite(x) && x >= .5 && x <= 2 ? x : 1;
  }
  center(yaw,pitch,heading=0) {
    this.last = yaw;
    this.heading = heading;
    this.level = pitch;
  }
  sample(yaw,pitch,gain) {
    if (this.last == null) this.center(yaw,0,yaw);
    const delta = yaw-this.last;
    this.heading += Math.atan2(Math.sin(delta),Math.cos(delta))*gain;
    this.last = yaw;
    return {yaw:this.heading, pitch:Math.max(-1.5,Math.min(1.5,(pitch-this.level)*gain))};
  }
}
if (typeof module !== 'undefined') module.exports = {TouchRouter,AimCalibration};
