/**
 * La mouette voleuse (mini-jeu n° 4) : toucher chaque oiseau avant qu'il n'atteigne la caisse. Sans mouvement :
 * oiseaux posés, toucher ceux dont le bec regarde la caisse, sans chronomètre. Aucun gain calculé ici.
 */
import { el, surEvenement } from '../dom.js';
import { sprite, choisirCase } from './sprite.js';

const PREMIER = 800; // ms avant le premier oiseau
const ECART = 850; // ms entre deux départs
const VOL = 2200; // ms pour atteindre la caisse, sans aide
const BATTEMENT = 120; // ms par image d'aile

/** Appui au doigt dès le contact ; au clavier sur la touche : un « clic » retardé ferait manquer un oiseau. */
function surAppui(bouton, puis) {
  surEvenement(bouton, 'pointerdown', puis);
  surEvenement(bouton, 'keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); puis(); }
  });
}

/** `outils` : { essai(choix, mot, classe), attendre, annuler, calme }. Rend { maj(m), arreter(), reprendre() }. */
export function mouette(zone, m, outils) {
  if (m.disposition.calme) return posees(zone, m, outils);
  const caisse = sprite('caisse', 0, 'mouette-caisse');
  const ciel = el('div', { class: 'mouette-ciel' }, caisse);
  zone.append(ciel);
  let vue = m;
  const duree = VOL * m.disposition.lenteur;
  // Temps de jeu écoulé : arrêté pendant la pause.
  let cumul = 0;
  let depart = performance.now();
  let image = 0;
  const temps = () => cumul + (depart ? performance.now() - depart : 0);
  const faits = new Set(vue.touches.map((x) => Math.floor(x / 2)));

  const oiseaux = vue.disposition.oiseaux.map((o, i) => {
    if (faits.has(i)) return null;
    const corps = sprite('mouette', 0);
    const bouton = el('button', { type: 'button', class: 'mouette-oiseau', 'aria-label': vue.mots.voleuse }, corps);
    bouton.disabled = true;
    ciel.append(bouton);
    const oiseau = { i, x: o.x, corps, bouton, part: PREMIER + i * ECART };
    surAppui(bouton, () => compter(oiseau, 1));
    return oiseau;
  });
  const restants = () => oiseaux.filter((o) => o && !faits.has(o.i));

  /** Un oiseau chassé (1) ou servi (0). */
  function compter(o, chasse) {
    if (vue.fini || faits.has(o.i) || o.bouton.disabled) return;
    faits.add(o.i);
    const { left, top } = o.bouton.style;
    o.bouton.disabled = true;
    o.bouton.style.visibility = 'hidden';
    if (!outils.essai(2 * o.i + chasse, chasse ? vue.mots.pris : vue.mots.manque, chasse ? 'bon' : 'mauvais')) {
      // Essai non compté : l'oiseau repart.
      faits.delete(o.i);
      o.part = temps() + PREMIER;
      return;
    }
    if (chasse) {
      const plume = sprite('plume', 0, 'mouette-plume');
      plume.style.cssText += `;left:${left};top:${top}`;
      ciel.append(plume);
      outils.attendre(400, () => plume.remove());
    } else {
      choisirCase(caisse, 1);
      outils.attendre(300, () => choisirCase(caisse, 0));
    }
  }

  /** Place chaque oiseau parti sur sa droite entre le ciel et la caisse. */
  function voler() {
    const t = temps();
    for (const o of restants()) {
      const p = (t - o.part) / duree;
      if (p < 0) { o.bouton.disabled = true; o.bouton.style.visibility = 'hidden'; continue; }
      const l = ciel.clientWidth - o.bouton.offsetWidth;
      const h = ciel.clientHeight - caisse.offsetHeight - o.bouton.offsetHeight / 2;
      const part = Math.min(1, p);
      o.bouton.style.left = `${o.x * l + (l / 2 - o.x * l) * part}px`;
      o.bouton.style.top = `${Math.max(0, h) * part}px`;
      if (o.bouton.disabled) {
        o.bouton.disabled = false;
        o.bouton.style.visibility = 'visible';
        // Au clavier : le focus suit le premier oiseau en vol.
        if (!ciel.contains(document.activeElement) && !document.documentElement.classList.contains('tactile')) {
          o.bouton.focus({ preventScroll: true });
        }
      }
      choisirCase(o.corps, Math.floor(t / BATTEMENT) % 4);
      if (p >= 1) compter(o, 0);
      if (vue.fini) break;
    }
    image = ciel.isConnected && depart && !vue.fini ? requestAnimationFrame(voler) : 0;
  }

  for (const o of restants()) o.bouton.style.visibility = 'hidden';
  image = requestAnimationFrame(voler);
  return {
    maj(suivante) { vue = suivante; },
    arreter() {
      if (depart) cumul += performance.now() - depart;
      depart = 0;
      cancelAnimationFrame(image);
      outils.annuler();
    },
    /** Les oiseaux encore en vol repartent de leur début. */
    reprendre() {
      restants().forEach((o, rang) => { o.part = cumul + PREMIER + rang * ECART; });
      depart = performance.now();
      image = requestAnimationFrame(voler);
    },
  };
}

/** Sans mouvement : deux colonnes d'oiseaux autour de la caisse. Bec vers le milieu : une voleuse. */
function posees(zone, m, outils) {
  let vue = m;
  const boutons = vue.disposition.voleuses.map((voleuse, i) => {
    const gauche = i % 2 === 0;
    // Case 0 : bec à droite ; case 1 : bec à gauche.
    const bouton = el('button', {
      type: 'button', class: `jeu-cible mouette-posee${gauche ? '' : ' a-droite'}`,
      'aria-label': voleuse ? vue.mots.voleuse : vue.mots.ailleurs,
    }, sprite('mouette_posee', voleuse === gauche ? 0 : 1));
    bouton.disabled = vue.touches.includes(i);
    bouton.addEventListener('click', () => {
      if (bouton.disabled || vue.fini) return;
      bouton.disabled = true;
      if (!outils.essai(i, voleuse ? vue.mots.pris : vue.mots.manque, voleuse ? 'bon' : 'mauvais')) bouton.disabled = false;
      // Au clavier : l'oiseau parti perd le focus, il passe au suivant.
      else boutons.find((b) => !b.disabled)?.focus({ preventScroll: true });
    });
    return bouton;
  });
  zone.append(el('div', { class: 'mouette-quai' }, ...boutons, sprite('caisse', 0, 'mouette-posee-caisse')));
  return { maj(suivante) { vue = suivante; }, arreter() {} };
}
