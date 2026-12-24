/**
 * La scène plein écran : ciel, terres fixes, mer qui monte, radeau et équipage
 * (design/specs/06-mer-et-radeau.md). La caméra suit le radeau : quand l'eau monte,
 * les terres descendent à l'écran. Unités de référence : écran de 844 de haut.
 */
import { DECORS, maison } from '../dessins/decors.js';
import { silhouette } from '../dessins/personnages.js';
import { animer, attendre, calme } from '../anim.js';
import { el } from '../dom.js';

const E = '#10222a';
const MONTEE_MAX = 283;
const PLACES = 14;

/** Hauteur d'eau gagnée au jour `jour` sur `total`. */
export const hauteurEau = (jour, total) => Math.min(1, Math.max(0, (jour - 1) / Math.max(1, total - 1))) * MONTEE_MAX;

const onde = (W, H, y, amp, couleur, classe = '', ecume = 0) => {
  const d = `M-240 ${y}q30 ${-amp} 60 0${'t60 0'.repeat(Math.ceil((W + 480) / 60))}`;
  return `<g class="houle ${classe}"><path d="${d}V${y + H + 300}H-240Z" fill="${couleur}"/>${ecume ? `<path d="${d}" fill="none" stroke="#d5efe6" stroke-width="${ecume}" stroke-dasharray="34 26" stroke-linecap="round" opacity=".75"/>` : ''}</g>`;
};

function radeau(passagers, neufs, partis) {
  const tous = [...passagers, ...partis].slice(0, PLACES);
  const n = tous.length;
  const gens = tous.map((id, i) => {
    const arriere = i % 2;
    const x = -84 + i * (168 / Math.max(1, n - 1));
    return { r: arriere ? 0 : 1, s: silhouette(id, n === 1 ? -20 : x + (Math.abs(x) < 11 ? 15 : 0), arriere ? -9 : 7, { neuf: neufs.includes(id), parti: partis.includes(id) }) };
  }).sort((a, b) => a.r - b.r).map((o) => o.s).join('');
  return `<path d="M0-4V-118" stroke="#3a2b22" stroke-width="7" stroke-linecap="round"/>
    <path d="M5-112Q74-84 62-36L5-40Z" fill="#e9eee6" stroke="${E}" stroke-width="2"/><path d="M24-76h20v17H24Z" fill="#c99a3b" stroke="${E}" stroke-dasharray="3 2"/>
    <path d="M0-118l-32 7 32 10Z" fill="#ffc928" stroke="${E}"/><path d="M0-112L-92 6M0-112L94 6" stroke="#3a2b22" stroke-width="1" opacity=".7"/>
    <rect x="-102" y="-20" width="22" height="27" rx="6" fill="#8a4b3c" stroke="${E}" stroke-width="2"/><rect x="82" y="-12" width="18" height="19" fill="#b08a5a" stroke="${E}" stroke-width="2"/>
    ${gens}
    <path d="M-108 6h216l-14 22H-94Z" fill="#a27a4a" stroke="${E}" stroke-width="2.5"/>
    <path d="M-108 15h214M-64 6v22M-22 6v22M22 6v22M66 6v22" stroke="${E}" stroke-width="1.5" opacity=".6"/>`;
}

/** Crée la scène dans le SVG `svg` ; `racine` porte les classes (nuit, voyage, tempête). */
export function creerMer(racine, svg) {
  let W = 390;
  let H = 844;
  const V = { zoom: 0, eau: 0, houle: 0, veille: null, glisse: 0 };
  const s = { passagers: [], neufs: [], partis: [], decor: null, decalage: 0, cap: null, plafond: null, fete: false };
  const $ = (id) => svg.querySelector(`#${id}`);
  const poser = (id, x, y, ech) => $(id)?.setAttribute('transform', `translate(${x} ${y})${ech ? ` scale(${ech})` : ''}`);

  const embarquer = () => { const g = $('gens'); if (g) g.innerHTML = radeau(s.passagers, s.neufs, s.partis); };

  function decor() {
    const lieu = $('t-ile');
    if (!lieu) return;
    const haut = ['clocher', 'vergers', 'phare', 'refuge'].includes(s.decor);
    // Une île abordée tard est plus haute : on la voit, puis elle s'enfonce à son tour.
    lieu.innerHTML = s.decor ? `<g transform="translate(${W * (haut ? 0.83 : 0.76)} ${-s.decalage})">${(DECORS[s.decor] ?? DECORS.rocher)()}</g>` : '';
  }

  function horizon() {
    const g = $('horizon');
    if (!g) return;
    const haut = ['clocher', 'vergers', 'phare', 'refuge'].includes(s.cap);
    g.innerHTML = s.cap
      ? `<g class="loin" clip-path="url(#sous-horizon)"><g transform="scale(${haut ? 0.22 : 0.45})">${(DECORS[s.cap] ?? DECORS.rocher)()}</g></g>` : '';
  }

  /** Reconstruit tout le dessin (démarrage et changement de taille). */
  function dessiner() {
    W = racine.clientWidth || 390;
    H = racine.clientHeight || 844;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const hasard = (i, m) => (i * 137 + i * i * 31) % m;
    const pluie = Array.from({ length: 45 }, (_, i) => `M${hasard(i + 3, W + 80)} ${hasard(i + 11, H) - 80}l-4 16`).join('');
    const reflets = Array.from({ length: 18 }, (_, i) => `M${hasard(i + 2, W)} ${10 + hasard(i + 5, 70)}h${14 + hasard(i, 26)}`).join('');
    const graduations = Array.from({ length: 18 }, (_, i) => `<path d="M-9 ${-((i + 1) / 18) * MONTEE_MAX}h${(i + 1) % 5 ? 9 : 18}" stroke="${E}" stroke-width="2.5"/>`).join('');
    svg.innerHTML = `
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f5674"/><stop offset=".6" stop-color="#f0c766"/></linearGradient>
        <clipPath id="sous-horizon"><rect x="-200" y="-200" width="400" height="202"/></clipPath></defs>
      <rect width="${W}" height="${H}" fill="url(#g)"/>
      <circle id="soleil" cx="${W * 0.3}" cy="${H * 0.21}" r="24" fill="#ffe08a"/>
      <rect id="orage" width="${W}" height="${H}" fill="#14141f" opacity="0"/>
      <rect id="ciel-nuit" width="${W}" height="${H}" fill="#0b1a26"/>
      <path id="etoiles" d="M40 130v1M110 180v1M190 118v1M260 200v1M330 140v1M80 240v1M300 250v1M160 290v1" stroke="#f2f5ee" stroke-width="3" stroke-linecap="round"/>
      <rect id="eclair" width="${W}" height="${H}" fill="#dfe8ff" opacity="0"/>
      <g id="lointain"><path d="M-20 30q60-108 130 0ZM${W * 0.72} 30q50-84 140 0Z" fill="#39596a"/></g>
      <g id="mer-loin"><rect width="${W}" height="${H * 1.5}" fill="#3a7f85"/><path d="${reflets}" stroke="#bfe3d8" stroke-width="2" opacity=".55"/></g>
      <g id="horizon"></g>
      <g id="terres"><g id="lieu">
        <g transform="translate(${W * 0.085} 0)"><path d="M-9 320V${-MONTEE_MAX - 18}H9V320Z" fill="#e9eee6" stroke="${E}" stroke-width="2"/>${graduations}</g>
        <g>${maison(W * 0.2, 74, 40, '#46585c')}${maison(W * 0.31, 150, 52, '#8a4b3c')}${maison(W * 0.45, 46, 48, '#a34f3d')}${maison(W * 0.57, 104, 36, '#7a3d33')}</g>
        <g id="t-ile"></g>
      </g></g>
      <g id="mer-milieu">${onde(W, H, 0, 15, '#1d6b70', 'lente', 3)}${onde(W, H, 18, 10, '#155b61')}</g>
      <g id="bateau"><ellipse cy="30" rx="112" ry="11" fill="#04222a" opacity=".45"/><g class="tangue" id="gens"></g>
        <g class="sillage"><path d="M-170 26h54M-150 40h40M116 30h60" stroke="#d5efe6" stroke-width="3" stroke-linecap="round"/></g></g>
      <g id="devant">
        ${onde(W, H, 20, 9, '#10555a', '', 2.5)}
        <g class="flotte"><path d="M${W * 0.08} 62l46-9 3 11-46 9Z" fill="#a27a4a" stroke="${E}" stroke-width="2"/></g>
        ${onde(W, H, 72, 13, '#0c4a52', 'lente', 2.5)}
        <g class="flotte tard"><g transform="translate(${W * 0.76} 112) rotate(-18)"><path d="M0 0h24v-30M0 0v18M24 0v18M0-14h24" stroke="#d9b45c" stroke-width="5" fill="none"/></g></g>
        ${onde(W, H, 128, 15, '#09404a', '', 2)}
        ${onde(W, H, 214, 17, '#07343d', 'lente', 1.5)}${onde(W, H, 300, 20, '#062a32', '', 1.5)}
      </g>
      <g id="hier"><path d="M0 0H${W * 0.14}M${W * 0.86} 0H${W}" stroke="#ffc928" stroke-width="3" stroke-dasharray="9 6"/>
        <text x="${W - 6}" y="-7" text-anchor="end" class="etiquette-hier">hier</text></g>
      <g id="pluie" opacity="0"><path class="pluie" d="${pluie}" stroke="#dce8ee" stroke-width="1.5"/></g>`;
    embarquer(); decor(); horizon(); placer();
  }

  /** Seul endroit qui positionne la scène à partir de V. */
  function placer() {
    const k = H / 844;
    const z = V.zoom;
    const fixe = H * (0.46 + 0.19 * z);
    const ech = (W / 390) * (1.14 + 0.58 * z) * Math.min(1, 0.45 + H / 1400);
    let Y = fixe - V.houle * k; // flottaison du radeau
    // Sous une carte haute, le radeau (coque et tangage compris) reste au-dessus d'elle.
    if (s.plafond) Y -= Math.max(0, fixe - (s.plafond - 28 * ech + 4)) * (1 - z);
    // Jour de victoire : ciel dégagé, quelle que soit la hauteur de l'eau.
    const t = s.fete ? 0 : Math.min(1, (V.eau + V.houle) / MONTEE_MAX); // gravité : 0 au jour 1, 1 au dernier
    poser('lointain', 0, fixe - 96 * k + V.eau * k * 0.4);
    poser('mer-loin', 0, Y - 96 * k);
    poser('horizon', W * 0.66, Y - 96 * k + 2);
    $('terres')?.setAttribute('transform', `translate(0 ${fixe - 44 * k + V.eau * k}) scale(1 ${k})`);
    poser('lieu', V.glisse, 0);
    poser('mer-milieu', 0, Y - 44 * k);
    poser('bateau', W / 2, Y - 8, ech);
    poser('devant', 0, Y);
    const hier = $('hier');
    if (hier) hier.style.display = V.veille === null ? 'none' : '';
    if (V.veille !== null) poser('hier', 0, fixe - 44 * k + (V.eau - V.veille) * k);
    $('orage')?.setAttribute('opacity', t * 0.68);
    $('soleil')?.setAttribute('opacity', Math.max(0, 1 - t * 1.8));
    $('pluie')?.setAttribute('opacity', Math.max(0, (t - 0.4) * 1.3));
    racine.classList.toggle('tempete', t > 0.65);
    // Zone touchable posée sur le radeau.
    racine.style.setProperty('--radeau-haut', `${Y - 8 - 75 * ech}px`);
    racine.style.setProperty('--radeau-taille', `${105 * ech}px`);
  }

  /** Texte d'annonce en haut de l'écran : titre géant, phrase, compteur. */
  function annoncer(annonce, titre, phrase = '', compteur = '') {
    annonce.replaceChildren(...[el('b', {}, titre), phrase && el('span', {}, phrase), compteur && el('em', {}, compteur)].filter(Boolean));
    annonce.classList.add('vu');
  }

  return {
    dessiner,
    /** `haut` = ordonnée du bord supérieur de la carte affichée (null : aucune). */
    degager(haut) {
      s.plafond = haut;
      placer();
    },
    /**
     * Pose un état sans animation : { decor, cap, passagers, eau, nuit }. `neuf`
     * oublie la veille et la hauteur de l'île (hors partie, nouvelle partie).
     */
    montrer({ decor: lieu, cap, passagers, eau, nuit, neuf = false, fete = false }) {
      s.fete = fete;
      if (neuf) { V.veille = null; s.decor = null; }
      if (lieu !== s.decor) { s.decor = lieu; s.decalage = eau * 0.8; decor(); }
      if (cap !== s.cap) { s.cap = cap; horizon(); }
      s.passagers = passagers; s.neufs = []; s.partis = [];
      V.eau = eau; V.houle = 0; V.glisse = 0;
      racine.classList.toggle('nuit', nuit);
      embarquer(); placer();
    },
    /** La caméra recule quand une carte arrive, s'approche quand elle part. */
    cadrer(carte) {
      const de = V.zoom;
      const a = carte ? 0 : 1;
      if (de === a) return Promise.resolve();
      return animer(450, (k) => { V.zoom = de + (a - de) * k; placer(); });
    },
    /** « Jour N », la mer monte avec le radeau, puis la caméra le rejoint. */
    async monter(annonce, { de, a, total, phrase }) {
      const depart = hauteurEau(de, total);
      const delta = hauteurEau(a, total) - depart;
      racine.classList.remove('nuit');
      V.eau = depart; V.veille = depart; V.houle = 0; placer();
      const dire = (jour) => annoncer(annonce, `Jour ${jour}`, phrase, `la mer : +${Math.round(((jour - 1) / Math.max(1, total - 1)) * 51)} m`);
      if (calme()) {
        dire(a); V.eau = depart + delta; placer();
        await attendre(800);
      } else {
        racine.classList.add('houleux');
        dire(de);
        await attendre(200);
        await animer(1300, (k) => { V.houle = delta * k; placer(); if (k > 0.6) dire(a); });
        await attendre(250);
        await animer(600, (k) => { V.eau = depart + delta * k; V.houle = delta * (1 - k); placer(); });
        dire(a);
        await attendre(250);
        racine.classList.remove('houleux');
      }
      V.eau = depart + delta; V.houle = 0; placer();
      annonce.classList.remove('vu');
    },
    /** L'ancienne île s'éloigne ; la nouvelle (s'il y en a une) entre par la droite. */
    async naviguer(annonce, { decor: lieu, cap, titre, phrase, eau }) {
      racine.classList.remove('nuit');
      V.veille = null;
      annoncer(annonce, titre, phrase);
      if (calme()) {
        await attendre(700);
      } else {
        racine.classList.add('vogue');
        if (s.decor) await animer(600, (k) => { V.glisse = -W * 1.4 * k; placer(); });
        V.glisse = W * 1.4;
      }
      s.decor = lieu; s.decalage = eau * 0.8; s.cap = cap; decor(); horizon(); placer();
      if (!calme()) {
        await animer(700, (k) => { V.glisse = W * 1.4 * (1 - k); placer(); });
        await attendre(250);
        racine.classList.remove('vogue');
      }
      V.glisse = 0; placer();
      annonce.classList.remove('vu');
    },
    /** Les silhouettes des disparus s'effacent, sans autre effet. */
    async effacer(morts) {
      s.partis = morts; embarquer();
      await attendre(calme() ? 0 : 600);
      s.partis = []; embarquer();
    },
    /** Des recrues tombent sur le radeau. */
    async accueillir(passagers, neufs) {
      s.passagers = passagers; s.neufs = neufs; embarquer();
      await attendre(calme() ? 0 : 900);
      s.neufs = [];
    },
  };
}
