'use strict';
document.querySelector('header').innerHTML = Neon.brand;
document.querySelector('#settings').innerHTML = Neon.settings();
const cards = document.querySelector('#cards');
cards.innerHTML = Object.keys(Neon.games).map(id =>
  Neon.card({id,min:({draw:2,impostor:3})[id]||1,max:8})).join('');
function select(button) {
  const [name,color,type] = Neon.games[button.dataset.id];
  const title = document.querySelector('h1');
  title.textContent = 'Ketick ' + name;
  title.style.color = color;
  document.querySelector('#example').textContent = type + ' · ' + button.innerText;
  for (const b of cards.children) b.classList.toggle('picked',b===button);
}
for (const b of cards.children) b.onfocus = b.onclick = () => select(b);
cards.onkeydown = e => {
  const next = {ArrowRight:'nextElementSibling',ArrowLeft:'previousElementSibling'}[e.key];
  if (next) e.target[next]?.focus();
};
select(cards.children[1]);
document.querySelector('#listen').innerHTML = Neon.icon('sound') + ' Uji bunyi';
document.querySelector('#colors').innerHTML = ['night','violet','cyan','gold','ice'].map(key=>{
  const color = getComputedStyle(document.documentElement).getPropertyValue('--'+key);
  return `<div><i style="background:${color}"></i>${key} · ${color}</div>`;
}).join('');
