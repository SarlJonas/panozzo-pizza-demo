const C = window.PANOZZO, $ = id => document.getElementById(id);
if (!C.demo) document.querySelectorAll('[data-demo]').forEach(e => e.remove());
const donnees = Sauvegarde.lire();
const hasard = t => t[Math.floor(Math.random() * t.length)];
const image = src => { const i = new Image(); i.src = src; return i; };

const INGREDIENTS = {
  tomate: 'Tomate', mozzarella: 'Mozzarella', basilic: 'Basilic', champignon: 'Champignon', olive: 'Olive', jambon: 'Jambon'
};
const NOMS = Object.keys(INGREDIENTS);
const sprites = Object.fromEntries(NOMS.map(n => [n, image(`img/${n}.webp`)]));
const picto = n => `<img src="img/${n}.webp" alt="${INGREDIENTS[n]}">`;

const JEUX = {
  attrape: {
    titre: 'Attrape-garniture', image: 'img/tomate.webp',
    regle: 'Glissez la pizza sous les ingrédients de la commande. Trois ananas et c’est perdu.',
    niveaux: [
      { types: 3, quota: 3, vitesse: 210, cadence: .62, ananas: .14, temps: 45 },
      { types: 4, quota: 4, vitesse: 270, cadence: .5, ananas: .2, temps: 45 },
      { types: 6, quota: 3, vitesse: 340, cadence: .42, ananas: .26, temps: 45 }
    ], lancer: jouerAttrape
  },
  commande: {
    titre: 'La bonne commande', image: 'img/champignon.webp',
    regle: 'Regardez le pizzaiolo garnir la pizza, puis refaites-la dans le même ordre.',
    niveaux: [{ suites: [3, 4, 5], rythme: 720 }, { suites: [4, 5, 6], rythme: 600 }, { suites: [5, 6, 7], rythme: 480 }],
    lancer: jouerCommande
  },
  four: {
    titre: 'Coup de four', image: 'img/pizza-s.webp',
    regle: 'Sortez trois pizzas quand l’aiguille passe dans la zone verte. Deux ratées, et c’est fini.',
    niveaux: [{ duree: 4.2, zone: .17 }, { duree: 3, zone: .13 }, { duree: 2.8, zone: .13, cache: .5 }],
    lancer: jouerFour
  }
};
const cles = Object.keys(JEUX).flatMap(j => [1, 2, 3].map(n => `${j}-${n}`));
const nbGagnees = () => cles.filter(k => donnees.gains[k]).length;

/* ---------- Salon ---------- */
const partsSalon = construirePizza($('pizza'), 'img/pizza.webp');
const lotDe = cle => { const [j, n] = cle.split('-'); return cle === 'pizzaEntiere' ? C.gains.pizzaEntiere : C.gains[j][n - 1]; };
const dateCourte = t => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

function afficherSalon() {
  const n = nbGagnees();
  partsSalon.forEach((p, i) => p.classList.toggle('gagnee', i < n));
  $('pizza').setAttribute('aria-label', `${n} parts gagnées sur ${PARTS}`);
  $('avancee').textContent = n === PARTS ? 'Pizza complète. Bravo !'
    : `${n} part${n > 1 ? 's' : ''} sur ${PARTS}. Pizza complète : ${C.gains.pizzaEntiere.toLowerCase()}.`;
  $('liste').innerHTML = Object.entries(JEUX).map(([id, j]) => `<article class="jeu"><img src="${j.image}" alt=""><div><h2>${j.titre}</h2><p>${j.regle}</p></div>
    <div class="niveaux">${j.niveaux.map((_, i) => {
      const ok = donnees.gains[`${id}-${i + 1}`], ouvert = !i || donnees.gains[`${id}-${i}`];
      return `<button type="button" data-jeu="${id}" data-niveau="${i + 1}" class="${ok ? 'reussi' : ''}"${ouvert ? '' : ' disabled'}>Niveau ${i + 1}<small>${ok ? 'Réussi' : ouvert ? 'Jouer' : 'À débloquer'}</small></button>`;
    }).join('')}</div></article>`).join('');
  const gains = Object.entries(donnees.gains);
  $('gains').innerHTML = gains.length ? gains.map(([cle, g]) => {
    const passe = g.expire < Date.now();
    return `<button type="button" class="ticket" data-gain="${cle}"${g.utilise || passe ? ' disabled' : ''}><span><b>${lotDe(cle)}</b>${g.utilise ? 'Déjà utilisé' : passe ? 'Expiré' : `Jusqu’au ${dateCourte(g.expire)}`}</span><span>${g.utilise || passe ? '' : 'Utiliser'}</span></button>`;
  }).join('') : '<p>Rien pour l’instant. Réussissez un premier niveau et votre gain s’affiche ici.</p>';
}
$('liste').addEventListener('click', e => { const b = e.target.closest('[data-jeu]'); if (b) lancer(b.dataset.jeu, +b.dataset.niveau); });
$('gains').addEventListener('click', e => { const b = e.target.closest('[data-gain]'); if (b) montrerGain(b.dataset.gain); });

/* ---------- Fenêtre ---------- */
function ouvrir(html, actions) {
  $('fContenu').innerHTML = html + '<div class="piles"></div>';
  $('fContenu').querySelector('h2').id = 'fTitre';
  const zone = $('fContenu').querySelector('.piles');
  actions.forEach(([texte, fn, style]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = `bouton ${style || ''}`; b.textContent = texte;
    b.addEventListener('click', () => { $('fenetre').close(); fn && fn(); }); zone.appendChild(b);
  });
  if (!$('fenetre').open) $('fenetre').showModal();
}
// Après une partie, Échap ramène au salon au lieu de laisser un écran figé.
$('fenetre').addEventListener('cancel', () => { if (!$('partie').hidden) fermerPartie(); });

function montrerGain(cle) {
  const g = donnees.gains[cle];
  ouvrir(`<h2>Au comptoir</h2><p class="lot">${lotDe(cle)}</p><p class="code">${g.code}</p><p>Montrez cet écran à l’équipe. C’est elle qui valide le gain, une seule fois.</p>`, [
    ['Valider (équipe)', () => { g.utilise = Date.now(); Sauvegarde.ecrire(donnees); afficherSalon(); prevenir('Gain validé. Bon appétit !'); }],
    ['Garder pour plus tard', null, 'ligne']
  ]);
}
let avisFin;
function prevenir(texte) { $('avis').textContent = texte; $('avis').classList.add('vu'); clearTimeout(avisFin); avisFin = setTimeout(() => $('avis').classList.remove('vu'), 5000); }

/* ---------- Minuteur de commande ---------- */
$('minuteur').addEventListener('click', () => {
  ouvrir(`<h2>Votre commande</h2><p>Combien de minutes d’attente vous a-t-on annoncées&nbsp;? On vous prévient pendant que vous jouez.</p><div class="temps">${[5, 10, 15, 20].map(m => `<button type="button" data-min="${m}">${m}</button>`).join('')}</div>`,
    [...(donnees.fin ? [['Arrêter le minuteur', () => { donnees.fin = 0; Sauvegarde.ecrire(donnees); tic(); }, 'ligne']] : []), ['Fermer', null, 'ligne']]);
  $('fContenu').querySelectorAll('[data-min]').forEach(b => b.addEventListener('click', () => {
    donnees.fin = Date.now() + b.dataset.min * 60000; Sauvegarde.ecrire(donnees); $('fenetre').close(); tic();
  }));
});
function tic() {
  if (!donnees.fin) { $('minuteur').textContent = 'Ma commande'; return; }
  const r = Math.ceil((donnees.fin - Date.now()) / 1000);
  if (r <= 0) {
    donnees.fin = 0; Sauvegarde.ecrire(donnees); $('minuteur').textContent = 'Commande prête ?';
    prevenir('Votre commande devrait être prête. Passez au comptoir !'); navigator.vibrate?.([200, 100, 200]); return;
  }
  $('minuteur').textContent = `Prête dans ${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
}
setInterval(tic, 1000);

/* ---------- Déroulement d'une partie ---------- */
let partie = null;
function lancer(jeu, niveau) {
  partie?.arreter();
  $('scene').innerHTML = ''; $('objectif').innerHTML = ''; $('vies').textContent = '';
  $('partie').hidden = false; document.body.style.overflow = 'hidden';
  const p = partie = { jeu, niveau, active: true, nettoyages: [],
    arreter() { if (!p.active) return; p.active = false; p.nettoyages.forEach(f => f()); },
    pause: ms => new Promise(ok => setTimeout(ok, ms)),
    gagner() { if (p.active) { p.arreter(); setTimeout(() => partie === p && victoire(jeu, niveau), 450); } },
    perdre(raison) { if (p.active) { p.arreter(); setTimeout(() => partie === p && defaite(jeu, niveau, raison), 450); } }
  };
  const j = JEUX[jeu];
  ouvrir(`<h2>${j.titre}</h2><p>${j.regle}</p><p>À gagner au niveau ${niveau} :</p><p class="lot">${C.gains[jeu][niveau - 1]}</p>`,
    [['C’est parti', () => j.lancer(p, j.niveaux[niveau - 1])], ['Retour aux jeux', fermerPartie, 'ligne']]);
}
function fermerPartie() { partie?.arreter(); partie = null; $('partie').hidden = true; document.body.style.overflow = ''; afficherSalon(); }
$('quitter').addEventListener('click', fermerPartie);

const nouveauCode = () => 'PZ-' + Array.from(crypto.getRandomValues(new Uint8Array(4)), v => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v % 32]).join('');
const creerGain = cle => { donnees.gains[cle] = { code: nouveauCode(), expire: Date.now() + C.validiteJours * 864e5 }; };

function victoire(jeu, niveau) {
  const cle = `${jeu}-${niveau}`, avant = nbGagnees(), nouveau = !donnees.gains[cle];
  if (nouveau) creerGain(cle);
  const n = nbGagnees(), complete = nouveau && n === PARTS;
  if (complete) creerGain('pizzaEntiere');
  Sauvegarde.ecrire(donnees);
  const suite = niveau < 3 ? [[`Jouer le niveau ${niveau + 1}`, () => lancer(jeu, niveau + 1)]] : [];
  ouvrir(`<div class="pizza" aria-hidden="true"></div><h2>${complete ? 'Pizza complète !' : nouveau ? 'Une part de plus !' : 'Encore réussi !'}</h2>` +
    (nouveau ? `<p>Vous gagnez</p><p class="lot">${complete ? `${lotDe(cle)} et ${C.gains.pizzaEntiere.toLowerCase()}` : lotDe(cle)}</p>` : '<p>Le gain de ce niveau est déjà dans votre liste.</p>'),
    [...suite, ['Voir mes gains', () => { fermerPartie(); $('gains').scrollIntoView({ block: 'center' }); }, suite.length ? 'ligne' : '']]);
  const parts = construirePizza($('fContenu').querySelector('.pizza'), 'img/pizza.webp');
  parts.forEach((p, i) => p.classList.toggle('gagnee', i < avant));
  setTimeout(() => parts.forEach((p, i) => p.classList.toggle('gagnee', i < n)), 250);
  navigator.vibrate?.(80);
}
function defaite(jeu, niveau, raison) {
  ouvrir(`<h2>Pas cette fois</h2><p>${raison}</p>`, [['Recommencer', () => lancer(jeu, niveau)], ['Retour aux jeux', fermerPartie, 'ligne']]);
}

/* ---------- Jeu 1 : Attrape-garniture ---------- */
function jouerAttrape(p, r) {
  const toile = document.createElement('canvas'); toile.tabIndex = 0;
  toile.setAttribute('aria-label', 'Déplacez la pizza avec le doigt, la souris ou les flèches gauche et droite');
  $('scene').appendChild(toile); toile.focus({ preventScroll: true });
  const x = toile.getContext('2d');
  const types = [...NOMS].sort(() => Math.random() - .5).slice(0, r.types);
  const reste = Object.fromEntries(types.map(t => [t, r.quota]));
  const e = p.etat = { L: 0, H: 0, px: 0, cible: 0, rayon: 60, objets: [], poses: [], reste, vies: 3, temps: r.temps, secousse: 0 };
  let prochain = .3, avant = performance.now(), sens = 0, boucle, affiche = '';

  const taille = () => {
    const d = Math.min(devicePixelRatio || 1, 2), b = toile.getBoundingClientRect(), ancien = e.L;
    e.L = b.width; e.H = b.height; toile.width = e.L * d; toile.height = e.H * d; x.setTransform(d, 0, 0, d, 0, 0);
    e.rayon = Math.min(92, Math.max(56, e.L * .15));
    e.px = e.cible = ancien ? e.px * e.L / ancien : e.L / 2;
  };
  // Couloir de jeu centré : sur grand écran, les ingrédients restent atteignables.
  const couloir = () => { const l = Math.min(e.L, 760); return [(e.L - l) / 2, l]; };
  const tableau = () => {
    const t = types.map(n => `<span class="${reste[n] ? '' : 'fait'}">${picto(n)}${reste[n] || 'OK'}</span>`).join('');
    if (t !== affiche) $('objectif').innerHTML = affiche = t;
    $('vies').innerHTML = `${Math.ceil(e.temps)} s<br>${e.vies} vie${e.vies > 1 ? 's' : ''}`;
  };
  const viser = ev => { e.cible = ev.clientX - toile.getBoundingClientRect().left; };
  const touche = v => ev => { const s = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (s) { sens = v ? s : sens === s ? 0 : sens; ev.preventDefault(); } };
  const bas = touche(true), haut = touche(false);
  toile.addEventListener('pointermove', viser); toile.addEventListener('pointerdown', viser);
  addEventListener('keydown', bas); addEventListener('keyup', haut); addEventListener('resize', taille);
  p.nettoyages.push(() => { cancelAnimationFrame(boucle); removeEventListener('keydown', bas); removeEventListener('keyup', haut); removeEventListener('resize', taille); });

  function ananas(t) {
    x.fillStyle = '#f7c52b'; x.strokeStyle = '#a86a08'; x.lineWidth = t * .07; x.beginPath();
    for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = t * .5 * (1 + .07 * Math.cos(a * 10)); x.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    x.closePath(); x.moveTo(t * .17, 0); x.arc(0, 0, t * .17, 0, Math.PI * 2, true); x.fill('evenodd'); x.stroke();
    x.strokeStyle = '#d99a14'; x.lineWidth = t * .035;
    for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * Math.PI * 2; x.beginPath(); x.moveTo(Math.cos(a) * t * .24, Math.sin(a) * t * .24); x.lineTo(Math.cos(a) * t * .42, Math.sin(a) * t * .42); x.stroke(); }
  }
  function dessiner() {
    x.clearRect(0, 0, e.L, e.H);
    const y = e.H - e.rayon * .9 - 14, ry = e.rayon * .46, dx = e.secousse > 0 ? Math.sin(e.secousse * 60) * 7 : 0;
    x.save(); x.translate(e.px + dx, y);
    x.fillStyle = '#0005'; x.beginPath(); x.ellipse(0, ry * .7, e.rayon * 1.02, ry * .8, 0, 0, 7); x.fill();
    x.fillStyle = '#a9702f'; x.beginPath(); x.ellipse(0, ry * .22, e.rayon, ry, 0, 0, 7); x.fill();
    x.fillStyle = '#e6bd7c'; x.beginPath(); x.ellipse(0, 0, e.rayon, ry, 0, 0, 7); x.fill();
    x.fillStyle = '#b8321f'; x.beginPath(); x.ellipse(0, 0, e.rayon * .82, ry * .8, 0, 0, 7); x.fill();
    for (const o of e.poses) { x.save(); x.translate(o.x * e.rayon, o.y * ry); x.scale(1, .6); x.rotate(o.a); const t = e.rayon * .52; x.drawImage(sprites[o.type], -t / 2, -t / 2, t, t); x.restore(); }
    x.restore();
    for (const o of e.objets) { x.save(); x.translate(o.x, o.y); x.rotate(o.a); if (o.type === 'ananas') ananas(o.t); else x.drawImage(sprites[o.type], -o.t / 2, -o.t / 2, o.t, o.t); x.restore(); }
  }
  function image(t) {
    if (!p.active) return;
    const dt = Math.min(.05, (t - avant) / 1000); avant = t;
    e.temps -= dt; e.secousse -= dt; prochain -= dt;
    if (sens) e.cible = e.px + sens * 700 * dt;
    const [g, l] = couloir();
    e.cible = Math.max(g + e.rayon * .5, Math.min(g + l - e.rayon * .5, e.cible));
    e.px += (e.cible - e.px) * Math.min(1, dt * 22);
    if (prochain <= 0) {
      prochain = r.cadence * (.8 + Math.random() * .4);
      const utiles = types.filter(n => reste[n]);
      const type = Math.random() < r.ananas ? 'ananas' : Math.random() < .8 ? hasard(utiles) : hasard(NOMS);
      e.objets.push({ type, x: g + 40 + Math.random() * (l - 80), y: -40, a: Math.random() * 6, va: (Math.random() - .5) * 4, v: r.vitesse * (.85 + Math.random() * .3), t: Math.min(72, e.L * .15) });
    }
    const y = e.H - e.rayon * .9 - 14;
    e.objets = e.objets.filter(o => {
      const y0 = o.y; o.y += o.v * dt; o.a += o.va * dt;
      if (y0 < y && o.y >= y && Math.abs(o.x - e.px) < e.rayon * 1.02) {
        if (o.type === 'ananas') { e.vies--; e.secousse = .35; navigator.vibrate?.(120); }
        else {
          if (reste[o.type]) reste[o.type]--;
          const a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * .62;
          e.poses.push({ type: o.type, x: Math.cos(a) * q, y: Math.sin(a) * q, a: Math.random() * 6 }); if (e.poses.length > 26) e.poses.shift();
        }
        return false;
      }
      return o.y < e.H + 60;
    });
    dessiner(); tableau();
    if (types.every(n => !reste[n])) return p.gagner();
    if (e.vies <= 0) return p.perdre('Trois ananas sur la pizza, le pizzaiolo a rendu son tablier.');
    if (e.temps <= 0) return p.perdre('Le temps est écoulé, la commande n’est pas complète.');
    boucle = requestAnimationFrame(image);
  }
  taille(); tableau(); boucle = requestAnimationFrame(t => { avant = t; image(t); });
}

/* ---------- Jeu 2 : La bonne commande ---------- */
async function jouerCommande(p, r) {
  $('scene').innerHTML = `<p class="consigne main" role="status"></p><div class="pate"></div><div class="touches">${NOMS.map(n => `<button type="button" data-n="${n}"><img src="img/${n}.webp" alt="">${INGREDIENTS[n]}</button>`).join('')}</div>`;
  const dire = t => { $('scene').querySelector('.consigne').textContent = t; };
  const pate = $('scene').querySelector('.pate'), boutons = [...$('scene').querySelectorAll('button')];
  const bouton = n => boutons.find(b => b.dataset.n === n);
  const actifs = v => boutons.forEach(b => { b.disabled = !v; });
  let erreurs = 2;
  const vies = () => { $('vies').innerHTML = `${erreurs} essai${erreurs > 1 ? 's' : ''}`; };
  const poser = (n, i, total) => {
    const a = i / total * Math.PI * 2 - Math.PI / 2, im = document.createElement('img');
    im.src = `img/${n}.webp`; im.alt = ''; im.style.cssText = `left:${50 + 25 * Math.cos(a)}%;top:${50 + 25 * Math.sin(a)}%;--r:${Math.random() * 80 - 40}deg`; pate.appendChild(im);
  };
  vies();
  for (let m = 0; m < r.suites.length; m++) {
    const suite = p.suite = []; while (suite.length < r.suites[m]) { const n = hasard(NOMS); if (n !== suite.at(-1)) suite.push(n); }
    $('objectif').textContent = `Pizza ${m + 1} sur ${r.suites.length}`;
    for (;;) {
      p.attend = false; actifs(false); pate.innerHTML = ''; dire('Regardez bien'); await p.pause(900);
      for (let i = 0; i < suite.length; i++) {
        if (!p.active) return;
        bouton(suite[i]).classList.add('appel'); poser(suite[i], i, suite.length); await p.pause(r.rythme * .72);
        bouton(suite[i]).classList.remove('appel'); await p.pause(r.rythme * .28);
      }
      await p.pause(350); if (!p.active) return;
      pate.innerHTML = ''; dire('À vous'); actifs(true); p.attend = true;
      let reussi = true;
      for (let i = 0; i < suite.length; i++) {
        const n = await new Promise(ok => { p.repondre = ok; boutons.forEach(b => { b.onclick = () => ok(b.dataset.n); }); });
        if (!p.active) return;
        if (n !== suite[i]) {
          reussi = false; actifs(false); bouton(n).classList.add('non'); navigator.vibrate?.(120); erreurs--; vies();
          dire(`C’était ${INGREDIENTS[suite[i]].toLowerCase()}`); await p.pause(1100); bouton(n).classList.remove('non'); break;
        }
        poser(n, i, suite.length);
      }
      if (!p.active) return;
      if (reussi) break;
      if (erreurs <= 0) return p.perdre('La commande s’est mélangée en route. Le client attend toujours.');
    }
    p.attend = false; actifs(false); dire('Parfait'); await p.pause(800); if (!p.active) return;
  }
  p.gagner();
}

/* ---------- Jeu 3 : Coup de four ---------- */
async function jouerFour(p, r) {
  $('scene').innerHTML = `<p class="consigne main" role="status"></p><div class="four"><div class="gueule"><img src="img/pizza.webp" alt=""></div></div>
    <div class="jauge" aria-hidden="true"><div class="zone"></div><div class="aiguille"></div></div><button type="button" class="bouton rouge sortir">Sortir la pizza</button>`;
  const q = s => $('scene').querySelector(s), dire = t => { q('.consigne').textContent = t; };
  let bonnes = 0, ratees = 0, boucle;
  p.nettoyages.push(() => cancelAnimationFrame(boucle));
  const etat = () => { $('objectif').textContent = `${bonnes} pizza${bonnes > 1 ? 's' : ''} sur 3`; $('vies').innerHTML = `${2 - ratees} essai${2 - ratees > 1 ? 's' : ''}`; };
  etat();
  while (p.active) {
    const debut = .55 + Math.random() * .2, fin = debut + r.zone;
    q('.zone').style.cssText = `left:${debut * 100}%;width:${r.zone * 100}%`; q('.jauge').classList.remove('cachee');
    q('.gueule').classList.remove('sort'); q('.sortir').disabled = false; dire('Ça cuit');
    const v = await new Promise(ok => {
      const t0 = performance.now(); let c = 0;
      q('.sortir').onclick = () => ok(c);
      const image = t => {
        if (!p.active) return;
        c = Math.max(0, (t - t0) / 1000 / r.duree); p.cuisson = { c, debut, fin };
        if (c >= 1) { ok(1); return; }
        q('.aiguille').style.left = `${c * 100}%`;
        if (r.cache && c > r.cache) q('.jauge').classList.add('cachee');
        // La couleur suit la zone : pâle avant, dorée dedans, brûlée après.
        const cru = Math.max(0, 1 - c / debut), brule = Math.max(0, (c - fin) / (1 - fin));
        q('.gueule img').style.filter = `saturate(${1 - .65 * cru}) brightness(${(1 + .4 * cru) * (1 - .85 * brule)})`;
        boucle = requestAnimationFrame(image);
      };
      boucle = requestAnimationFrame(image);
    });
    cancelAnimationFrame(boucle); if (!p.active) return;
    q('.sortir').disabled = true; q('.jauge').classList.remove('cachee'); if (v < 1) q('.gueule').classList.add('sort');
    if (v >= debut && v <= fin) { bonnes++; dire('Dorée à point'); }
    else { ratees++; dire(v < debut ? 'Encore pâle' : 'Trop cuite'); navigator.vibrate?.(120); }
    etat(); await p.pause(1100); if (!p.active) return;
    if (bonnes === 3) return p.gagner();
    if (ratees === 2) return p.perdre('Deux pizzas ratées. Le four, ça se surveille.');
  }
}

afficherSalon(); tic();
