const C = window.PANOZZO, $ = id => document.getElementById(id);
if (!C.demo) document.querySelectorAll('[data-demo]').forEach(e => e.remove());

// Barre : le logo n'y apparaît qu'une fois celui de l'accueil dépassé.
new IntersectionObserver(([e]) => $('barre').classList.toggle('pleine', !e.isIntersecting), { rootMargin: '-90px 0px 0px' })
  .observe(document.querySelector('.accueil h1'));

// Pizza d'accueil : la part qui mène aux jeux se détache.
const parts = construirePizza($('pizzaAccueil'), 'img/pizza.webp');
const aGagner = parts[6];
setTimeout(() => aGagner.classList.add('sortie'), mouvementReduit ? 0 : 1250);
aGagner.addEventListener('click', () => { location.href = 'jeux.html'; });

const gagnees = Object.keys(Sauvegarde.lire().gains).filter(k => k !== 'pizzaEntiere').length;
construirePizza($('pizzaJeux'), 'img/pizza.webp').forEach((p, i) => p.classList.toggle('gagnee', i < (gagnees || 4)));
$('pizzaJeux').setAttribute('aria-label', gagnees ? `Votre pizza : ${gagnees} parts gagnées sur ${PARTS}` : 'Pizza à compléter part par part');

// Réservation
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const lireDate = s => { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j); };
const choix = (nom, valeur, html, coche, inactif) =>
  `<label><input type="radio" name="${nom}" value="${valeur}" required${coche ? ' checked' : ''}${inactif ? ' disabled' : ''}><span>${html}</span></label>`;
const form = $('formulaire'), val = n => form.elements[n].value;

$('convives').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map(n => choix('convives', n, n, n === 2)).join('');

const heuresLibres = jour => {
  const maintenant = new Date(), aujourdhui = jour === iso(maintenant);
  const limite = `${pad(maintenant.getHours())}:${pad(maintenant.getMinutes())}`;
  return h => !aujourdhui || h > limite;
};
const toutesHeures = Object.values(C.services).flat();
const jours = [];
for (let i = 0; i < C.joursAffiches; i++) {
  const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i);
  jours.push({ d, ouvert: !C.joursFermes.includes(d.getDay()) && toutesHeures.some(heuresLibres(iso(d))) });
}
const premier = jours.findIndex(j => j.ouvert);
$('jours').innerHTML = jours.map(({ d, ouvert }, i) => choix('jour', iso(d),
  `<span style="all:unset">${i === 0 ? 'auj.' : d.toLocaleDateString('fr-FR', { weekday: 'short' })}<b>${d.getDate()}</b>${d.toLocaleDateString('fr-FR', { month: 'short' })}</span>`,
  i === premier, !ouvert)).join('');

function afficherHeures() {
  const libre = heuresLibres(val('jour')), avant = form.elements.heure ? val('heure') : '19:30';
  const dispo = toutesHeures.filter(libre), voulue = dispo.includes(avant) ? avant : dispo[0];
  $('heures').innerHTML = Object.entries(C.services).map(([nom, hs]) =>
    `<div class="service"><p>${nom}</p><div class="choix">${hs.map(h => choix('heure', h, h.replace(':', 'h'), h === voulue, !libre(h))).join('')}</div></div>`).join('');
}
const jourLong = () => lireDate(val('jour')).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const personnes = () => `${val('convives')} personne${val('convives') > 1 ? 's' : ''}`;
const heure = () => val('heure').replace(':', 'h');
function libelle() { $('valider').textContent = `Réserver pour ${val('convives')}, ${jourLong()} à ${heure()}`; }
afficherHeures(); libelle();
form.addEventListener('change', e => { if (e.target.name === 'jour') afficherHeures(); libelle(); });

form.addEventListener('submit', e => {
  e.preventDefault();
  const nom = val('nom').trim();
  $('merci').textContent = `À bientôt, ${nom}`;
  $('recap').textContent = `Table pour ${personnes()}, ${jourLong()} à ${heure()}`;
  $('envoyer').hidden = !C.whatsapp;
  if (C.whatsapp) {
    $('etat').textContent = 'Dernière étape : envoyez votre demande au restaurant, qui vous confirme la table.';
    $('envoyer').href = `https://wa.me/${C.whatsapp}?text=` + encodeURIComponent(`Bonjour, je souhaite réserver une table pour ${personnes()}, ${jourLong()} à ${heure()}. Nom : ${nom}. Téléphone : ${val('tel')}.`);
  } else $('etat').textContent = 'Version de démonstration : le restaurant n’a rien reçu.';
  form.hidden = true; $('confirme').hidden = false; $('confirme').focus({ preventScroll: true });
  $('confirme').scrollIntoView({ block: 'center' });
});
$('modifier').addEventListener('click', () => { $('confirme').hidden = true; form.hidden = false; });
$('agenda').addEventListener('click', () => {
  const [h, m] = val('heure').split(':').map(Number), d = lireDate(val('jour')); d.setHours(h, m);
  const fin = new Date(d.getTime() + 90 * 60000);
  const f = x => iso(x).replaceAll('-', '') + `T${pad(x.getHours())}${pad(x.getMinutes())}00`;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Panozzo Pizza//FR', 'BEGIN:VEVENT', `UID:${Date.now()}@panozzo`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${f(d)}`, `DTEND:${f(fin)}`,
    `SUMMARY:Panozzo Pizza\\, table pour ${personnes()}`, ...(C.adresse ? [`LOCATION:${C.adresse.replace(/([,;\\])/g, '\\$1')}`] : []), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'panozzo-pizza.ics'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});

// Pied de page
for (const [cle, vide] of [['adresse', 'Adresse à compléter'], ['telephone', 'Téléphone à compléter'], ['horaires', 'Horaires à compléter']]) {
  const p = document.createElement('p'); p.textContent = C[cle] || vide; $('coordonnees').appendChild(p);
}
