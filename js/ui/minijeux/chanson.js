/**
 * La chanson du port (mini-jeu n° 10) : répéter une suite jouée sur casserole, rame et caisse. Chaque instrument
 * a sa forme : jouable sans le son. Sans mouvement, la suite est écrite puis cachée au toucher. Aucun chrono
 * pour répondre ; aucun gain calculé ici.
 */
import { el } from '../dom.js';
import { sprite, choisirCase } from './sprite.js';

const NOTE_MS = 650; // durée d'une note montrée
const SILENCE_MS = 200;
const FORMES = ['▲', '●', '■'];
const IMAGES = ['casserole', 'rame', 'caisse'];

/** `outils` : { essai, attendre, annuler, calme }. Rend { maj(m), arreter(), reprendre() }. */
export function chanson(zone, m, outils) {
  const mots = m.mots;
  const info = el('p', { class: 'jeu-indice', role: 'status' });
  const suite = el('p', { class: 'chanson-suite' });
  const outilsLigne = el('div', { class: 'chanson-outils' });
  let vue = m;
  let phase = 'montre'; // montre (la suite joue), pret (écrite, à cacher), repond
  let revu = false;

  const boutons = IMAGES.map((nom, i) => {
    const image = sprite(nom, 0);
    const b = el('button', { type: 'button', class: 'jeu-cible chanson-instrument', clic: () => jouer(i) },
      image, el('span', {}, `${FORMES[i]} ${mots.objets[i]}`));
    b.image = image;
    return b;
  });
  zone.append(info, suite, el('div', { class: 'chanson-instruments' }, boutons), outilsLigne);

  const couplet = () => vue.disposition.couplets[Math.min(vue.avance.couplet, vue.disposition.couplets.length - 1)];
  /** Avec 2 Rescapés, la suite reste écrite. */
  const ecrite = () => vue.disposition.niveau >= 2;
  const rendre = (oui) => { for (const b of boutons) b.disabled = !oui; };

  function ecrireSuite(montrer) {
    suite.replaceChildren(...couplet().map((n) => el('span', { 'aria-label': mots.objets[n] }, FORMES[n])));
    suite.style.visibility = montrer ? 'visible' : 'hidden';
  }

  /** La frappe d'un instrument : l'image change un instant. */
  function frapper(i, ms) {
    choisirCase(boutons[i].image, 1);
    boutons[i].classList.add('joue');
    outils.attendre(ms, () => { choisirCase(boutons[i].image, 0); boutons[i].classList.remove('joue'); });
  }

  /** La suite se répète : écrite à l'écran, les instruments reprennent la main. */
  function repondre() {
    phase = 'repond';
    info.textContent = mots.consigne;
    ecrireSuite(ecrite());
    rendre(true);
    outilsLigne.replaceChildren(vue.disposition.niveau >= 1 && !revu && !ecrite()
      ? el('button', { type: 'button', class: 'lien chanson-revoir', clic: () => { revu = true; montrer(); } }, mots.revoir) : '');
    boutons[0].focus({ preventScroll: true });
  }

  /** Montre le couplet en cours : animé, ou écrit d'un bloc sans mouvement. */
  function montrer() {
    outils.annuler();
    for (const b of boutons) { choisirCase(b.image, 0); b.classList.remove('joue'); }
    phase = 'montre';
    info.textContent = mots.regarder;
    outilsLigne.replaceChildren();
    rendre(false);
    ecrireSuite(true);
    if (outils.calme) {
      phase = 'pret';
      const pret = el('button', { type: 'button', class: 'action principal chanson-pret', clic: repondre }, mots.pret);
      outilsLigne.replaceChildren(pret);
      pret.focus({ preventScroll: true });
      return;
    }
    const notes = couplet();
    notes.forEach((n, k) => outils.attendre(500 + k * (NOTE_MS + SILENCE_MS), () => frapper(n, NOTE_MS)));
    outils.attendre(500 + notes.length * (NOTE_MS + SILENCE_MS), repondre);
  }

  function jouer(i) {
    if (phase !== 'repond' || vue.fini) return;
    const juste = couplet()[vue.avance.position] === i;
    outils.essai(i, '', juste ? 'bon' : 'mauvais');
    frapper(i, 180);
    if (!juste && !vue.fini) info.textContent = mots.pardonne;
  }

  montrer();
  return {
    maj(suivante) {
      const avant = vue.avance;
      vue = suivante;
      const apres = vue.avance;
      if (vue.fini) { rendre(false); outilsLigne.replaceChildren(); ecrireSuite(false); return; }
      // Couplet terminé : on montre le suivant.
      if (apres.couplet > avant.couplet) { phase = 'montre'; rendre(false); outils.attendre(900, montrer); }
    },
    arreter() { outils.annuler(); },
    /** La démonstration interrompue recommence ; une réponse en cours reprend où elle en était. */
    reprendre() {
      if (phase === 'repond') { for (const b of boutons) { choisirCase(b.image, 0); b.classList.remove('joue'); } rendre(true); boutons[0].focus({ preventScroll: true }); }
      else montrer();
    },
  };
}
