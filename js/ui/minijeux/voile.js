/**
 * Recoudre la voile (mini-jeu n° 9) : relier les trous dans l'ordre des chiffres, au toucher ou en glissant.
 * Sans mouvement, ou avec 3 Bricoleurs : sans chronomètre. Ne calcule aucun gain.
 */
import { el, surEvenement } from '../dom.js';
import { images } from '../../contenu/images.js';
import { sprite, choisirCase } from './sprite.js';

const RAYON = 26; // pixels autour du trou suivant pour le prendre en glissant

/** `outils` : { essai, fin(), attendre, annuler, calme }. Rend { maj(m), arreter(), reprendre() }. */
export function voile(zone, m, outils) {
  const img = images['minijeux/voile'];
  const fil = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  fil.setAttribute('viewBox', `0 0 ${img.l} ${img.h}`);
  fil.setAttribute('class', 'voile-fil');
  fil.setAttribute('aria-hidden', 'true');
  const trait = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  fil.append(trait);
  const toile = el('div', { class: 'voile-toile', style: `aspect-ratio:${img.l}/${img.h};background-image:url('${img.src}')` });
  toile.append(fil);
  const temps = el('span', { class: 'ecoper-temps' });
  const cadre = el('div', { class: 'voile-cadre' }, toile);
  let vue = m;
  const duree = outils.calme ? 0 : m.disposition.duree;
  if (duree) cadre.append(temps);
  let reste = duree;
  let depart = 0;
  let actif = true;
  let glisse = false;

  // Un bouton par trou, numéroté dans l'ordre à suivre et posé sur son emplacement.
  const trous = m.disposition.ordre.map((place, i) => {
    const [x, y] = img.emplacements[place];
    const b = el('button', {
      type: 'button', class: 'jeu-cible voile-trou', 'aria-label': `Trou ${i + 1}`,
      style: `left:${(100 * x) / img.l}%;top:${(100 * y) / img.h}%`,
      clic: () => prendre(i),
    }, sprite('trou', 0), el('b', {}, String(i + 1)));
    toile.append(b);
    return b;
  });
  zone.append(cadre);

  /** Trous cousus, et le fil qui les relie. */
  function dessiner() {
    trous.forEach((b, i) => {
      const cousu = i < vue.reussites;
      b.classList.toggle('cousu', cousu);
      choisirCase(b.firstChild, cousu ? 1 : 0);
    });
    trait.setAttribute('points', vue.disposition.ordre.slice(0, vue.reussites).map((p) => img.emplacements[p].join(',')).join(' '));
  }

  /** Seul le trou suivant compte : un autre ne fait rien, pour ne pas punir un doigt qui passe. */
  function prendre(i) {
    if (!actif || vue.fini || i !== vue.reussites) return;
    outils.essai(vue.disposition.ordre[i], '', 'bon');
  }

  /** En glissant : prend le trou suivant quand le doigt passe dessus. */
  function suivre(e) {
    const b = trous[vue.reussites];
    if (!b) return;
    const r = b.getBoundingClientRect();
    if (Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) <= RAYON) prendre(vue.reussites);
  }
  surEvenement(toile, 'pointerdown', (e) => { glisse = true; toile.releasePointerCapture?.(e.pointerId); suivre(e); });
  surEvenement(toile, 'pointermove', (e) => { if (glisse) suivre(e); });
  surEvenement(toile, 'pointerup', () => { glisse = false; });
  surEvenement(toile, 'pointercancel', () => { glisse = false; });

  /** Le temps restant ; au bout, le moteur note la couture. */
  function compterTemps() {
    if (!duree) return;
    depart = performance.now();
    temps.style.cssText = `--reste:${reste / duree};--duree:${reste}ms`;
    temps.classList.add('court');
    outils.attendre(reste, () => { actif = false; outils.fin(); });
  }

  dessiner();
  compterTemps();
  return {
    maj(suivante) {
      vue = suivante;
      dessiner();
      if (vue.fini) { actif = false; outils.annuler(); }
      else if (trous.includes(document.activeElement)) trous[vue.reussites]?.focus({ preventScroll: true });
    },
    /** Pause : le temps qui reste est gardé. */
    arreter() {
      if (duree && depart) reste = Math.max(0, reste - (performance.now() - depart));
      depart = 0;
      glisse = false;
      temps.classList.remove('court');
      outils.annuler();
    },
    reprendre() { compterTemps(); trous[vue.reussites]?.focus({ preventScroll: true }); },
  };
}
