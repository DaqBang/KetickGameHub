'use strict';
// Presentation consumes public match state only. Never wait for a transition or sound.
const Arena = {
  modes: {
    quiz: ['Pentas kuiz', 'Soalan', 'star'],
    buzz: ['Arena refleks', 'Pusingan', 'bolt'],
    draw: ['Studio kreatif', 'Pusingan', 'tune'],
    impostor: ['Fail misteri', 'Pusingan', 'team'],
    ghost: ['Unit paranormal', 'Gelombang', 'bolt'],
    carar: ['Litar bintang', 'Pusingan', 'star']
  },
  mount(g, final = false) {
    const app = $('#app');
    app.dataset.arena = g.id;
    app.dataset.view = final ? 'final' : 'live';
    app.style?.setProperty('--accent', Neon.games[g.id][1]);
    app.style?.setProperty('--art', 'url(neon/covers/'+g.id+'.webp)');
    const [mode,,icon] = this.modes[g.id];
    $('#gameTitle').innerHTML = `<i>${Neon.icon(icon)}</i><div><small>${mode}</small>${esc(g.name)}</div><b id="roundBadge">${final?'Keputusan':''}</b>`;
    this.last = '';
    $('#intro').innerHTML = `<strong>${esc(g.name)}</strong>`;
    this.scores = new Map();
  },
  round(g) {
    const key = [g.id,g.r,g.w,g.i,g.idx,g.phase].join('/');
    if (this.last === key) return;
    this.last = key;
    const current = g.id==='quiz' ? g.i+1 : g.id==='draw' ? g.idx+1 : g.w || g.r;
    const total = g.id==='quiz' ? g.qs.length : g.id==='draw' ? g.order.length : g.WAVES || g.ROUNDS;
    $('#roundBadge').textContent = this.modes[g.id][1]+' '+current+' / '+total;
    $('#app').dataset.beat = g.phase;
    this.animate($('#roundBadge'));
    Neon.cue(g.id,g.phase);
  },
  animate(el) {
    if (Neon.prefs.motion || Neon.prefs.lite || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    el.animate?.([{transform:'scale(1.1)'},{transform:'scale(1)'}],{duration:240,easing:'ease-out'});
  },
  tick(left) {
    if (left > 0 && left <= 5) {
      this.animate($('#timer'));
      if (left <= 3) Neon.cue('tick','');
    }
  },
  board(list,host) {
    const rows = list.map(p => {
      const place = 1 + list.filter(q=>q.score>p.score).length;
      const changed = this.scores.has(p.id) && p.score !== this.scores.get(p.id);
      this.scores.set(p.id,p.score);
      return `<li style="--c:${p.color}" class="${p.online?'':'off'}">
        <small>#${place}</small><span class="em">${esc(p.emoji)}</span>
        <span class="nm">${esc(p.name)}${p===host?Neon.icon('crown'):''}</span>
        <b class="sc ${changed?'earned':''}">${p.score}</b></li>`;
    });
    $('#plist').innerHTML = rows.join('');
    $('#standings').innerHTML = Neon.icon('crown')+' Kedudukan <small>'+list.filter(p=>p.online).length+' / 8</small>';
  },
  podium(g,ranking,rankOf) {
    this.mount(g,true);
    Neon.cue('victory','');
    const winners = ranking.filter(p=>rankOf(p)===1);
    // Keep tied players at the same height. The complete table stays visible alongside.
    return `<section class="podium">
      <div class="sparks" aria-hidden="true">${Array.from({length:24},(_,i)=>
        `<i style="left:${(i*37)%100}%;animation-delay:${i*.05}s"></i>`).join('')}</div>
      <div class="laurel">${Neon.icon('crown')} ${esc(g.name)}</div>
      <h1>${winners.length>1?'Juara bersama':'Juara'}</h1>
      <div class="champions">${winners.map(p=>esc(p.name)).join(' · ')}</div>
      <div class="steps">${ranking.slice(0,3).map(p=>`
        <div class="medallist" data-place="${rankOf(p)}">
          <span>${esc(p.emoji)}</span><strong>${esc(p.name)}</strong>
          <b>${p.score} markah</b><div>#${rankOf(p)}</div>
        </div>`).join('')}</div>
      <div class="return"><kbd>OK</kbd> Kembali ke lobi</div>
    </section>`;
  },
  clear() {
    const app = $('#app');
    for (const key of ['arena','view','beat']) delete app.dataset[key];
    for (const name of ['--accent','--art']) app.style?.removeProperty(name);
    for (const el of [$('#roundBadge'),$('#timer')]) el?.getAnimations?.().forEach(a=>a.cancel());
    this.scores?.clear();
    $('#intro').textContent = '';
    $('#plist').textContent = '';
    this.last = '';
    Neon.silence();
  }
};
