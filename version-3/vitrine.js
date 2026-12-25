// Page d'accueil : relie les gestes, le choix du plat et la scène.
(() => {
  const C = window.PANOZZO, $ = id => document.getElementById(id), P = C.produits;
  const euros = n => n.toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €';
  const tactile = matchMedia('(pointer: coarse)').matches;
  const scene = creerScene($('toile'), $('plateau'));
  if (!scene) document.documentElement.classList.add('sans-relief');

  $('choixPlat').innerHTML = P.map((p, i) => `<button type="button" data-i="${i}" class="${p.phare ? 'phare' : ''}"><img src="scene/${p.id}.webp" alt="" width="1024" height="1024"><span><b>${p.nom}</b>${euros(p.prix)}</span></button>`).join('');
  $('listeCarte').innerHTML = P.map((p, i) => `<li class="ligne-plat"><button type="button" data-i="${i}" aria-label="Voir bouger : ${p.nom}"><img src="scene/${p.id}.webp" alt="" loading="lazy" width="1024" height="1024"></button><div><h3 class="main">${p.nom}</h3><p>${p.texte}</p></div><p class="prix">${euros(p.prix)}</p></li>`).join('');

  let courant = -1;
  function choisir(i, direct) {
    if (i === courant) return;
    courant = i; const p = P[i];
    $('nom3d').textContent = p.nom; $('desc3d').textContent = p.texte; $('prix3d').textContent = euros(p.prix);
    $('toile').setAttribute('aria-label', `${p.nom}, en relief et fumant. ${p.texte}`);
    $('secours').src = `scene/${p.id}.webp`;
    $('fiche').classList.remove('neuf'); void $('fiche').offsetWidth; $('fiche').classList.add('neuf');
    document.querySelectorAll('#choixPlat button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    $('astuce').textContent = p.rond ? (tactile ? 'Touchez, faites-la tourner' : 'Appuyez, faites-la tourner') : (tactile ? 'Touchez, elle réagit' : 'Appuyez, elle réagit');
    if (p.phare) $('astuce').textContent = $('astuce').textContent.replace('elle', 'il');
    scene?.montrer(p, direct).catch(() => document.documentElement.classList.add('sans-relief'));
  }
  $('choixPlat').addEventListener('click', e => { const b = e.target.closest('button'); if (b) choisir(+b.dataset.i, mouvementReduit); });
  $('listeCarte').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $('haut').scrollIntoView(); choisir(+b.dataset.i, mouvementReduit);
  });

  const phare = Math.max(0, P.findIndex(p => p.phare));
  const rideau = document.querySelector('.rideau'), attendre = !mouvementReduit && !document.documentElement.classList.contains('ouvert');
  rideau.addEventListener('click', () => rideau.classList.add('vite'));
  if (scene) {
    scene.anime = !mouvementReduit; scene.mesurer();
    scene.charger(P[phare].id);
    scene.pret.catch(() => document.documentElement.classList.add('sans-relief'));
    if (mouvementReduit) choisir(phare, true);
    else { scene.demarrer(); setTimeout(() => choisir(phare), attendre ? 1250 : 150); }
    setTimeout(() => P.forEach(p => scene.charger(p.id).catch(() => {})), 2500);
  } else choisir(phare);

  if (scene && !mouvementReduit) {
    const z = $('haut'), t = $('toile'), pos = e => { const b = t.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    let prise = null;
    z.addEventListener('pointermove', e => {
      const [x, y] = pos(e); if (e.pointerType === 'mouse' || prise !== null) scene.viser(x, y);
      if (prise !== null) { scene.tirer(e.clientX - prise); prise = e.clientX; }
      else t.style.cursor = scene.dansPlat(x, y) ? 'grab' : '';
    });
    t.addEventListener('pointerdown', e => {
      const [x, y] = pos(e); scene.viser(x, y);
      if (!scene.dansPlat(x, y)) return;
      prise = e.clientX; scene.appuyer(x, y); t.setPointerCapture(e.pointerId); t.style.cursor = 'grabbing'; $('astuce').classList.add('vue');
    });
    const fin = () => { if (prise === null) return; prise = null; scene.lacher(); t.style.cursor = ''; };
    t.addEventListener('pointerup', fin); t.addEventListener('pointercancel', fin); t.addEventListener('lostpointercapture', fin);

    // Téléphone : la scène suit l'inclinaison. iOS demande l'accord de la personne.
    if (tactile && 'DeviceOrientationEvent' in window) {
      let b0 = null;
      const suivre = () => addEventListener('deviceorientation', e => {
        if (e.gamma === null || prise !== null) return;
        b0 ??= e.beta; b0 += (e.beta - b0) * .004;
        const borne = v => Math.max(-1, Math.min(1, v)); scene.incliner(borne(e.gamma / 28), borne((e.beta - b0) / 28));
      });
      if (DeviceOrientationEvent.requestPermission) {
        $('gyro').hidden = false;
        $('gyro').addEventListener('click', async () => { $('gyro').hidden = true; try { if (await DeviceOrientationEvent.requestPermission() === 'granted') suivre(); } catch { /* refusé */ } });
      } else suivre();
    }
  }

  // Les plats de la carte s'inclinent sous le doigt ou la souris.
  if (!mouvementReduit) document.querySelectorAll('.ligne-plat').forEach(l => {
    l.addEventListener('pointermove', e => { const b = l.getBoundingClientRect(); l.style.setProperty('--ry', `${((e.clientX - b.left) / b.width - .5) * 50}deg`); l.style.setProperty('--rx', `${(.5 - (e.clientY - b.top) / b.height) * 40}deg`); });
    l.addEventListener('pointerleave', () => { l.style.removeProperty('--rx'); l.style.removeProperty('--ry'); });
  });
  // Plus bas dans la page, la même lumière suit la souris ; au doigt, elle suit le défilement.
  const zones = [...document.querySelectorAll('.carte,.jeux,.reserver')];
  if (!mouvementReduit) {
    let prevu = 0; const p = { x: innerWidth * .6, y: innerHeight * .4 };
    const eclairer = () => { prevu = 0; for (const z of zones) { const b = z.getBoundingClientRect(); if (b.bottom > 0 && b.top < innerHeight) { z.style.setProperty('--lx', `${p.x - b.left}px`); z.style.setProperty('--ly', `${p.y - b.top}px`); } } };
    const prevoir = () => { prevu ||= requestAnimationFrame(eclairer); };
    addEventListener('pointermove', e => { p.x = e.clientX; p.y = e.clientY; prevoir(); }, { passive: true });
    addEventListener('scroll', () => { if (tactile) p.x = innerWidth * (.5 + .4 * Math.sin(scrollY / 260)); prevoir(); }, { passive: true });
  }
  new IntersectionObserver(([e]) => $('barre').classList.toggle('pleine', !e.isIntersecting), { rootMargin: '-90px 0px 0px' }).observe($('haut'));
  window.vitrine = { scene, choisir };
})();
