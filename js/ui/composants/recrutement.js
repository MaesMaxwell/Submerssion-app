/** Arrivée d'une recrue, mise en scène seulement : ni prix ni monnaie, toujours sautable. */
import { el, surEvenement } from '../dom.js';
import { calme } from '../anim.js';
import { portrait } from '../dessins/personnages.js';
import { logErreur } from '../../commun/journal.js';
import { fond } from '../scene/pixels.js';

/** Libellé, losanges, couleur et attente de chaque rang (design/specs/05-cartes.md § 5). */
const RANGS = {
  // Attentes courtes : le choix est déjà fait quand la révélation commence.
  D: ['Une bouche de plus', 1, '#c4cfc4', 500], C: ['Deux bras', 2, '#8fc7ae', 650], B: ['Un métier', 3, '#6fb6dd', 800],
  A: ['Un expert', 4, '#e59a5c', 1000], S: ['Un miracle', 5, '#ffc928', 1200], SS: ['Une légende', 6, '#ff8fa3', 1500],
};

const DOS = '<svg viewBox="0 0 80 100" aria-hidden="true"><path d="M10 62q10-9 20 0t20 0 20 0M10 76q10-9 20 0t20 0 20 0" stroke="#bfe3d8" stroke-width="4" fill="none"/><path d="M40 14v34M40 16l22 24H40" stroke="#ffc928" stroke-width="4" fill="#ffc928"/><path d="M22 48h36" stroke="#e9eee6" stroke-width="5"/></svg>';

/** Montre une recrue dans `hote`. Résout « suivant », « tout » ou « tout-vu » (déjà révélée). */
function une(hote, p, reste) {
  const [libelle, losanges, couleur, attente] = RANGS[p.rang] ?? RANGS.D;
  const image = el('div', { class: 'art' });
  image.innerHTML = portrait(p.id);
  const dos = el('div', { class: 'face dos' });
  const carteDos = fond('cartes/dos');
  dos.innerHTML = carteDos ? `<span class="px-dos" style="${carteDos}"></span>` : DOS;
  const recto = el('div', { class: 'face recto' }, image,
    el('div', { class: 'rang', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5, 6].map((i) => el('i', { class: i <= losanges ? 'plein' : '' }))),
    el('p', { class: 'type' }, `Rang ${p.rang} · ${libelle}`),
    el('h2', {}, p.nom),
    el('p', { class: 'recit' }, p.talentEffet),
    // Ce que son arrivée allume, sinon le combo le plus proche et ce qu'il manque.
    (p.allumes ?? []).map((c) => el('p', { class: 'tablee-change' }, `${c.allume} ${c.texte}`)),
    p.proche ? el('p', { class: 'combo-proche' }, `${p.proche.avancee}. ${p.proche.manque}`) : null,
    p.plus ? el('p', { class: 'recit' }, p.plus) : null,
    p.particularites ? el('p', { class: 'traits' }, p.particularites) : null,
    // Ni réplique sombre ni plaisanterie ajoutée : la phrase vient du contenu.
    p.motRecrue ? el('p', { class: 'mouette' }, `« ${p.motRecrue} »`) : null);
  const legende = el('p', { class: 'attends', 'aria-live': 'polite' }, 'Quelque chose mord… (toucher pour passer)');
  return new Promise((fini) => {
    let revelee = false;
    let prete = 0;
    let minuteur = 0;
    const bouton = el('button', { type: 'button', class: 'embarque', clic: (e) => {
      e.stopPropagation();
      if (revelee && performance.now() - prete >= 450) fini('suivant');
    } }, 'Accueillir à bord');
    const tout = reste > 0 ? el('button', { type: 'button', class: 'lien', clic: (e) => { e.stopPropagation(); fini(revelee ? 'tout-vu' : 'tout'); } }, 'Tout voir') : null;
    const scene = el('div', { class: 'tirage-scene' },
      el('div', { class: 'rayons' }),
      el('div', { class: 'pile' }, el('div', { class: 'retour' }, dos, recto)),
      legende, bouton, tout);
    const reveler = () => {
      if (revelee) return;
      revelee = true;
      clearTimeout(minuteur);
      scene.classList.remove('lueur');
      scene.classList.add('revele');
      legende.textContent = '';
      prete = performance.now();
      bouton.focus({ preventScroll: true });
    };
    // La couleur du rang n'apparaît qu'à la fin de l'attente.
    hote.style.setProperty('--rang', couleur);
    hote.style.setProperty('--attente', `${attente}ms`);
    if (!calme()) scene.classList.add('lueur');
    surEvenement(scene, 'click', reveler);
    hote.replaceChildren(scene);
    minuteur = setTimeout(reveler, calme() ? 300 : attente);
  });
}

/** Présente les recrues l'une après l'autre ; `jeu` est rendu inerte pendant ce temps. */
export async function recruter(hote, recrues) {
  if (!recrues.length) return;
  try {
    hote.classList.add('ouvert');
    for (let i = 0; i < recrues.length; i += 1) {
      const suite = await une(hote, recrues[i], recrues.length - i - 1);
      if (suite === 'suivant') continue;
      // La recrue en cours n'a pas encore été montrée : elle figure dans la liste.
      const restantes = recrues.slice(suite === 'tout' ? i : i + 1);
      await new Promise((fini) => {
        const bouton = el('button', { type: 'button', class: 'embarque', clic: fini }, 'Accueillir à bord');
        hote.replaceChildren(el('div', { class: 'tirage-scene revele' },
          el('h2', {}, 'Ils montent à bord'),
          el('ul', { class: 'toutes' }, restantes.map((p) => el('li', {},
            el('strong', {}, p.nom), ` Rang ${p.rang}. ${p.talentEffet} ${p.plus} ${p.particularites}`,
            (p.allumes ?? []).map((c) => el('p', { class: 'tablee-change' }, `${c.allume} ${c.texte}`))))),
          bouton));
        bouton.focus({ preventScroll: true });
      });
      break;
    }
  } catch (erreur) {
    logErreur('ui.recrutement', 'mise en scène impossible', recrues.length, erreur);
  } finally {
    hote.classList.remove('ouvert');
    hote.replaceChildren();
  }
}
