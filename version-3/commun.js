// Pizza découpée en 9 parts : une part par niveau de jeu.
const PARTS = 9;

function construirePizza(el, image) {
  el.innerHTML = '';
  const pas = 360 / PARTS;
  for (let i = 0; i < PARTS; i++) {
    const a0 = i * pas - 90, pts = ['50% 50%'];
    for (let k = 0; k <= 8; k++) {
      const a = (a0 + 0.35 + (pas - 0.7) * k / 8) * Math.PI / 180;
      pts.push(`${(50 + 53 * Math.cos(a)).toFixed(2)}% ${(50 + 53 * Math.sin(a)).toFixed(2)}%`);
    }
    const milieu = (a0 + pas / 2) * Math.PI / 180;
    const part = document.createElement('div');
    part.className = 'part';
    part.style.clipPath = `polygon(${pts.join(',')})`;
    part.style.backgroundImage = `url(${image})`;
    part.style.setProperty('--dx', Math.cos(milieu).toFixed(3));
    part.style.setProperty('--dy', Math.sin(milieu).toFixed(3));
    el.appendChild(part);
  }
  return [...el.children];
}

const Sauvegarde = {
  lire() {
    try { return Object.assign({ gains: {}, fin: 0 }, JSON.parse(localStorage.getItem('panozzo') || '{}')); }
    catch { return { gains: {}, fin: 0 }; }
  },
  ecrire(d) { try { localStorage.setItem('panozzo', JSON.stringify(d)); } catch { /* navigation privée */ } }
};

const mouvementReduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
