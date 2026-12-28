/**
 * La scène plein écran : ciel, terres fixes, mer qui monte, radeau et équipage
 * (design/specs/06-mer-et-radeau.md). La caméra est fixe : la mer et le radeau
 * montent à l'écran jour après jour (niveau.js). Unités de référence : 844 de haut.
 * Deux dessins pour un même état : le pixel art (peintre-pixel.js) quand ses images
 * sont chargées, sinon le SVG de secours défini ici.
 */
import { DECORS, maison } from '../dessins/decors.js';
import { silhouette } from '../dessins/personnages.js';
import { animer, attendre, calme } from '../anim.js';
import { el } from '../dom.js';
import { approche } from './monde.js';
import { FLOTTANTS } from '../dessins/flottants.js';
import { logErreur } from '../../commun/journal.js';
import { creerPeintre } from './peintre-pixel.js';
import { MONTEE_MAX, hauteurEau, flottaison } from './niveau.js';

export { hauteurEau };

const E = '#10222a';
const PLACES = 14;
/** Décors hauts : dessinés plus petits au loin, et à quai plus à droite. */
const HAUTS = ['clocher', 'vergers', 'phare', 'refuge'];
const melange = (a, b, k) => a + (b - a) * k;

const onde = (W, H, y, amp, teinte, classe = '', ecume = 0) => {
  const d = `M-240 ${y}q30 ${-amp} 60 0${'t60 0'.repeat(Math.ceil((W + 480) / 60))}`;
  return `<g class="houle ${classe}"><path class="${teinte}" d="${d}V${y + H + 300}H-240Z"/>${ecume ? `<path class="ecume" d="${d}" fill="none" stroke-width="${ecume}" stroke-dasharray="34 26" stroke-linecap="round" opacity=".75"/>` : ''}</g>`;
};

function radeau(passagers, neufs, partis) {
  // `partis` désigne des passagers qui s'effacent : chacun n'est dessiné qu'une fois, à sa place.
  const tous = [...new Set([...passagers, ...partis])].slice(0, PLACES);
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
  // glisse : l'île à quai s'éloigne ; quai : de l'horizon (0) à sa place à quai (1) ;
  // defile : chemin parcouru par les toits engloutis, jamais remis à zéro (pas de saut).
  const V = { eau: 0, veille: null, glisse: 0, quai: 1, defile: 0, objet: 0 };
  // q : avancée vers la destination, de 0 (au loin) à 1 (devant).
  const s = { passagers: [], neufs: [], partis: [], decor: null, arrivee: 0, cap: null, q: 0, fete: false, lumiere: 'apresMidi', objet: null, lieuId: null, capId: null, comptes: {}, planches: 3 };
  const peintre = creerPeintre(racine, svg, s, V);
  let pixel = false; // dessin en place : pixel art ou SVG
  const $ = (id) => svg.querySelector(`#${id}`);
  const poser = (id, x, y, ech) => $(id)?.setAttribute('transform', `translate(${x} ${y})${ech ? ` scale(${ech})` : ''}`);

  const embarquer = () => {
    if (pixel) { peintre.embarquer(); return; }
    const g = $('gens');
    if (g) g.innerHTML = radeau(s.passagers, s.neufs, s.partis);
  };

  /** Change la lumière : les couleurs viennent de tokens.css, le fondu de composants.css. */
  function eclairer(nom) {
    const change = s.lumiere !== nom;
    s.lumiere = nom;
    racine.dataset.lumiere = nom;
    // En pixel art, chaque lumière a ses propres images : la scène est reconstruite.
    if (change && $('gens') && (pixel || peintre.pret())) peintre.changer(dessiner);
  }

  /** L'île à quai ; sa place est donnée par placer(). */
  function decor() {
    if (pixel) { peintre.decor(); return; }
    const lieu = $('t-ile');
    if (!lieu) return;
    // L'île est posée au niveau qu'avait la mer à l'arrivée, et n'en bouge plus.
    const hausse = (flottaison(H, s.arrivee) - flottaison(H, 0)) / (H / 844);
    lieu.innerHTML = s.decor ? `<g transform="translate(0 ${hausse})"><g id="ile-quai">${(DECORS[s.decor] ?? DECORS.rocher)()}</g></g>` : '';
  }

  /** La destination sur l'horizon ; taille et teinte sont données par placer(). */
  function horizon() {
    if (pixel) { peintre.horizon(); return; }
    const g = $('horizon');
    if (!g) return;
    g.innerHTML = s.cap
      ? `<g id="cap-teinte" clip-path="url(#sous-horizon)"><g id="cap-ile">${(DECORS[s.cap] ?? DECORS.rocher)()}</g></g>` : '';
  }

  /** Le dessin de l'objet de rencontre ; sa place est donnée par placer(). */
  function poserObjet() {
    if (pixel) { peintre.objet(); return; }
    const g = $('objet');
    if (g) g.innerHTML = s.objet ? `<g class="flotte">${(FLOTTANTS[s.objet.rang] ?? FLOTTANTS[0])()}</g>` : '';
  }

  /** Abscisse de l'objet : près du radeau, dépassé, ou hors de l'écran (null). */
  function abscisse(place) {
    if (pixel) return peintre.abscisse(place);
    const demi = 112 * (W / 390) * 1.14 * Math.min(1, 0.45 + H / 1400); // demi-radeau
    if (place === 'devant') return Math.min(W - 30, W / 2 + demi + 34);
    if (place === 'derriere') return Math.max(30, W / 2 - demi - 34);
    return -60;
  }

  /** L'objet arrive par la droite, passe derrière le radeau ou s'en va par la gauche. */
  async function deplacerObjet(neuf) {
    const ancien = s.objet;
    if (!neuf && !ancien) return;
    const arrive = neuf && (!ancien || ancien.rang !== neuf.rang);
    const de = arrive ? W + 60 : V.objet;
    if (neuf) s.objet = neuf;
    const a = abscisse(neuf?.place);
    // Redessiné aussi quand on découvre ce que c'était (même objet, identifiant connu).
    if (neuf && (arrive || ancien.id !== neuf.id)) { if (arrive) V.objet = de; poserObjet(); }
    if (!calme() && de !== a) await animer(600, (k) => { V.objet = melange(de, a, k); placer(); });
    V.objet = a;
    if (!neuf) { s.objet = null; poserObjet(); }
    placer();
  }

  /** Taille sur l'horizon d'un décor, à l'avancée `q`. */
  const taille = (nom, q) => (HAUTS.includes(nom) ? 0.36 : 0.7) * approche(q).taille * Math.min(1, (H / 844) * 1.05);

  /** Reconstruit tout le dessin (démarrage et changement de taille). */
  function dessiner() {
    W = racine.clientWidth || 390;
    H = racine.clientHeight || 844;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    pixel = peintre.pret();
    if (pixel) {
      try {
        peintre.construire(W, H);
        embarquer(); decor(); horizon(); poserObjet(); placer();
        return;
      } catch (erreur) {
        logErreur('ui.mer', 'scène en images impossible', null, erreur);
        pixel = false;
      }
    }
    const hasard = (i, m) => (i * 137 + i * i * 31) % m;
    const pluie = Array.from({ length: 45 }, (_, i) => `M${hasard(i + 3, W + 80)} ${hasard(i + 11, H) - 80}l-4 16`).join('');
    const reflets = Array.from({ length: 18 }, (_, i) => `M${hasard(i + 2, W)} ${10 + hasard(i + 5, 70)}h${14 + hasard(i, 26)}`).join('');
    const graduations = Array.from({ length: 18 }, (_, i) => `<path d="M-9 ${-((i + 1) / 18) * MONTEE_MAX}h${(i + 1) % 5 ? 9 : 18}" stroke="${E}" stroke-width="2.5"/>`).join('');
    const toits = `${maison(W * 0.2, 74, 40, '#46585c')}${maison(W * 0.31, 150, 52, '#8a4b3c')}${maison(W * 0.45, 46, 48, '#a34f3d')}${maison(W * 0.57, 104, 36, '#7a3d33')}`;
    svg.innerHTML = `
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">${[0, 0.15, 0.3, 0.45, 0.6].map((o, i) => `<stop class="ciel-${i}" offset="${o}"/>`).join('')}</linearGradient>
        <clipPath id="sous-horizon"><rect x="-200" y="-200" width="400" height="202"/></clipPath></defs>
      <rect width="${W}" height="${H}" fill="url(#g)"/>
      <circle id="soleil" class="astre" cx="${W * 0.3}" cy="${H * 0.21}" r="24"/>
      <rect id="orage" width="${W}" height="${H}" fill="#14141f" opacity="0"/>
      <path id="etoiles" d="M40 130v1M110 180v1M190 118v1M260 200v1M330 140v1M80 240v1M300 250v1M160 290v1" stroke="#f2f5ee" stroke-width="3" stroke-linecap="round"/>
      <rect id="eclair" width="${W}" height="${H}" fill="#dfe8ff" opacity="0"/>
      <g id="lointain"><path d="M-20 30q60-108 130 0ZM${W * 0.72} 30q50-84 140 0Z" class="terres-loin"/></g>
      <g id="mer-loin"><rect class="mer-loin" width="${W}" height="${H * 1.5}"/><path class="ecume" d="${reflets}" stroke-width="2" opacity=".55"/></g>
      <g id="horizon"></g>
      <g id="terres"><g id="lieu">
        <g id="toits">${[-1, 0, 1].map((n) => `<g transform="translate(${n * W} 0)">${toits}</g>`).join('')}</g>
        <g id="pieu" transform="translate(${W * 0.085} 0)"><path d="M-9 320V${-MONTEE_MAX - 18}H9V320Z" fill="#e9eee6" stroke="${E}" stroke-width="2"/>${graduations}</g>
        <g id="t-ile"></g>
      </g></g>
      <g id="mer-milieu">${onde(W, H, 0, 15, 'mer-1', 'lente', 3)}${onde(W, H, 18, 10, 'mer-2')}</g>
      <g id="objet"></g>
      <g id="bateau"><ellipse cy="30" rx="112" ry="11" fill="#04222a" opacity=".45"/><g class="tangue" id="gens"></g>
        <g class="sillage"><path d="M-170 26h54M-150 40h40M116 30h60" stroke="#d5efe6" stroke-width="3" stroke-linecap="round"/></g></g>
      <g id="devant">
        ${onde(W, H, 20, 9, 'mer-3', '', 2.5)}
        <g class="flotte"><path d="M${W * 0.08} 62l46-9 3 11-46 9Z" fill="#a27a4a" stroke="${E}" stroke-width="2"/></g>
        ${onde(W, H, 72, 13, 'mer-4', 'lente', 2.5)}
        <g class="flotte tard"><g transform="translate(${W * 0.76} 112) rotate(-18)"><path d="M0 0h24v-30M0 0v18M24 0v18M0-14h24" stroke="#d9b45c" stroke-width="5" fill="none"/></g></g>
        ${onde(W, H, 128, 15, 'mer-5', '', 2)}
        ${onde(W, H, 214, 17, 'mer-6', 'lente', 1.5)}${onde(W, H, 300, 20, 'mer-7', '', 1.5)}
      </g>
      <g id="hier"><path d="M0 0H${W * 0.14}M${W * 0.86} 0H${W}" stroke="#ffc928" stroke-width="3" stroke-dasharray="9 6"/>
        <text x="${W - 6}" y="-7" text-anchor="end" class="etiquette-hier">hier</text></g>
      <g id="pluie" opacity="0"><path class="pluie" d="${pluie}" stroke="#dce8ee" stroke-width="1.5"/></g>`;
    embarquer(); decor(); horizon(); poserObjet(); placer();
  }

  /** Seul endroit qui positionne la scène à partir de V. */
  function placer() {
    if (pixel) { peintre.placer(); return; }
    const k = H / 844;
    const horsJeu = racine.classList.contains('hors-jeu');
    const fixe = flottaison(H, 0); // les terres restent là où la mer était le premier jour
    const ech = (W / 390) * 1.14 * Math.min(1, 0.45 + H / 1400);
    // Flottaison du radeau : le jour seul la fixe, jamais la hauteur de la carte.
    const Y = horsJeu ? H * 0.46 : flottaison(H, V.eau);
    // Jour de victoire : ciel dégagé, quelle que soit la hauteur de l'eau.
    const t = s.fete ? 0 : Math.min(1, V.eau / MONTEE_MAX); // gravité : 0 au jour 1, 1 au dernier
    const orage = s.lumiere === 'tempete';
    poser('lointain', 0, Y - 96 * k);
    poser('mer-loin', 0, Y - 96 * k);
    // Les toits se répètent tous les W : le reste de la division suffit à les placer.
    poser('toits', -(((V.defile % W) + W) % W), 0);
    const vise = approche(s.q);
    const horizonY = Y - 96 * k + 2;
    const terresY = fixe - 44 * k; // fixes : la mer passe par-dessus
    poser('horizon', W * vise.x, horizonY);
    $('cap-ile')?.setAttribute('transform', `scale(${taille(s.cap, s.q)})`);
    // Au loin : une silhouette d'une teinte ; à mi-distance, les couleurs apparaissent.
    $('cap-teinte')?.classList.toggle('loin', vise.palier === 'loin');
    if ($('horizon')) $('horizon').style.display = V.quai < 1 ? 'none' : '';
    $('terres')?.setAttribute('transform', `translate(0 ${terresY}) scale(1 ${k})`);
    if ($('ile-quai')) {
      // Accostage : l'île passe de l'horizon à sa place, sans saut de taille.
      const q = V.quai;
      const depart = taille(s.decor, 1);
      const x = melange(W * approche(1).x, W * (HAUTS.includes(s.decor) ? 0.83 : 0.76), q) + V.glisse;
      const y = melange((horizonY - terresY) / k, 0, q);
      $('ile-quai').setAttribute('transform', `translate(${x} ${y}) scale(${melange(depart, 1, q)} ${melange(depart / k, 1, q)})`);
    }
    poser('mer-milieu', 0, Y - 44 * k);
    // Derrière le radeau dans le dessin : il ne le masque jamais.
    poser('objet', V.objet, Y + 2, Math.min(1, k * 1.1));
    poser('bateau', W / 2, Y - 8, ech);
    poser('devant', 0, Y);
    const hier = $('hier');
    if (hier) hier.style.display = V.veille === null ? 'none' : '';
    if (V.veille !== null) poser('hier', 0, flottaison(H, V.veille) - 44 * k);
    // Les heures alternent jusqu'au bout : la montée assombrit seulement le ciel et amène la pluie.
    $('orage')?.setAttribute('opacity', t * 0.45);
    $('soleil')?.setAttribute('opacity', orage ? 0 : Math.max(0, 1 - t * 1.8));
    $('pluie')?.setAttribute('opacity', orage ? 1 : Math.max(0, (t - 0.4) * 1.3));
    // Zone touchable posée sur le radeau.
    racine.style.setProperty('--radeau-haut', `${Y - 8 - 75 * ech}px`);
    racine.style.setProperty('--radeau-taille', `${105 * ech}px`);
  }

  /** Plaque d'annonce du trajet ou du jour : titre, phrase, compteur. */
  function annoncer(annonce, titre, phrase = '', compteur = '') {
    annonce.replaceChildren(...[el('b', {}, titre), phrase && el('span', {}, phrase), compteur && el('em', {}, compteur)].filter(Boolean));
    annonce.classList.add('vu');
  }

  /** « Jour N » : la mer et le radeau montent et restent à leur nouvelle hauteur. */
  async function monter(annonce, { de, a, total, phrase, lumiere }) {
    const depart = hauteurEau(de, total);
    const delta = hauteurEau(a, total) - depart;
    V.eau = depart; V.veille = depart;
    const dire = (jour) => annoncer(annonce, `Jour ${jour}`, phrase, `la mer : +${Math.round(((jour - 1) / Math.max(1, total - 1)) * 51)} m`);
    if (calme()) {
      eclairer(lumiere);
      dire(a); V.eau = depart + delta; placer();
      await attendre(800);
    } else {
      // La nuit tombe, la mer monte sans jamais redescendre, puis le jour revient.
      eclairer('nuit'); placer();
      racine.classList.add('houleux');
      dire(de);
      await attendre(200);
      await animer(1800, (k) => { V.eau = depart + delta * k; placer(); if (k > 0.6) dire(a); });
      await attendre(250);
      eclairer(lumiere);
      dire(a);
      await attendre(600);
      racine.classList.remove('houleux');
    }
    eclairer(lumiere);
    V.eau = depart + delta; placer();
    annonce.classList.remove('vu');
  }

  /** Le monde glisse : l'île quittée s'éloigne, la destination grandit, puis vient à quai. */
  async function naviguer(annonce, segments, apres, { titre, phrase }) {
    const accoste = segments.some((x) => x.type === 'accoster');
    const immobile = calme();
    V.veille = null;
    annoncer(annonce, titre, phrase);
    if (immobile) await attendre(700);
    else racine.classList.add('vogue');
    for (const segment of segments) {
      if (segment.type === 'quitter') {
        // À quai les toits montrent une tranche fixe : le défilement repart de là, sans recul.
        if (pixel) V.defile = peintre.defileSur(V.defile, true);
        const d0 = V.defile;
        if (!immobile) await animer(450, (k) => { V.glisse = -W * 1.4 * k; V.defile = d0 + W * 0.3 * k; placer(); });
        s.decor = null; s.lieuId = null; V.glisse = 0; decor();
      } else if (segment.type === 'avancer') {
        const cap = accoste ? apres.decor : apres.cap;
        const capId = accoste ? apres.lieuId : apres.capId;
        if (cap !== s.cap || capId !== s.capId) { s.cap = cap; s.capId = capId; horizon(); }
        const { de, a } = segment;
        // Un petit trajet se voit aussi ; un recul fait repartir les toits à l'envers.
        let chemin = Math.sign(a - de) * W * (0.25 + 0.7 * Math.abs(a - de));
        const d0 = V.defile;
        // En images, les toits ne s'arrêtent pas avec le clocher derrière la destination.
        // À l'arrivée ils finissent directement sur la tranche du quai, au plus court.
        if (pixel) chemin = (accoste ? peintre.defileSur(d0 + Math.min(chemin, W * 0.2), true) : peintre.defileSur(d0 + chemin)) - d0;
        if (!immobile) await animer(750, (k) => { s.q = melange(de, a, k); V.defile = d0 + chemin * k; placer(); });
        s.q = a; placer();
      } else if (segment.type === 'accoster') {
        s.decor = apres.decor; s.lieuId = apres.lieuId; s.arrivee = apres.arrivee; decor();
        if (!immobile) await animer(450, (k) => { V.quai = k; placer(); });
        V.quai = 1; s.cap = apres.cap; s.capId = apres.capId; s.q = apres.approche; horizon(); placer();
      }
    }
    if (!immobile) await attendre(150);
    racine.classList.remove('vogue');
    annonce.classList.remove('vu');
  }

  return {
    dessiner,
    /** L'île à quai est-elle dessinée en grand (images seulement) ? */
    ileEnGrand: () => pixel && Boolean(s.decor) && peintre.enGrand(),
    /**
     * Ordonnée (px CSS) du bas de la coque en partie, à l'eau du moment : la carte
     * s'arrête dessous (elle défile si besoin) au lieu de déplacer le radeau.
     */
    basRadeau() {
      if (pixel) return peintre.basRadeau();
      const ech = (W / 390) * 1.14 * Math.min(1, 0.45 + H / 1400);
      return flottaison(H, V.eau) - 8 + 28 * ech;
    },
    /**
     * Pose un état sans animation : { decor, cap, approche, passagers, eau, lumiere, objet } ; `comptes` (par
     * groupe) et `planches` choisissent les ajouts et les dégâts du radeau en images.
     * `neuf` oublie la veille (hors partie, nouvelle partie).
     */
    montrer({ decor: lieu, cap, approche: q = 0, passagers, eau, arrivee = 0, lumiere = 'apresMidi', neuf = false, fete = false, objet = null, lieuId = null, capId = null, comptes = {}, planches = 3 }) {
      s.fete = fete;
      if (neuf) { V.veille = null; s.decor = null; }
      if (lieu !== s.decor || lieuId !== s.lieuId || arrivee !== s.arrivee) {
        s.decor = lieu; s.lieuId = lieuId; s.arrivee = arrivee; decor();
      }
      if (cap !== s.cap || capId !== s.capId) { s.cap = cap; s.capId = capId; horizon(); }
      s.q = q;
      s.objet = objet;
      s.passagers = passagers; s.neufs = []; s.partis = [];
      s.comptes = comptes; s.planches = planches;
      V.eau = eau; V.glisse = 0; V.quai = 1;
      eclairer(lumiere);
      // Des images arrivées entre-temps, ou une autre densité d'écran : on reconstruit.
      if (pixel !== peintre.pret() || (pixel && peintre.perime())) dessiner();
      V.objet = abscisse(objet?.place); poserObjet();
      embarquer(); placer();
    },
    /**
     * Joue les segments de `trajet` (monde.js) jusqu'à la scène `apres` ; `trajetDit`
     * et `jourDit` sont les textes des plaques. Ne lève jamais.
     */
    async jouer(segments, { annonce, apres, trajetDit, jourDit }) {
      try {
        const voyage = segments.filter((x) => x.type !== 'jour');
        const jour = segments.find((x) => x.type === 'jour');
        // Sans jour qui passe, la lumière change pendant le trajet.
        if (!jour) { eclairer(apres.lumiere); placer(); }
        const objet = apres.objet ?? null;
        // Un objet qui arrive attend la fin du trajet ; un objet dépassé part avec le monde.
        const arrive = objet?.place === 'devant';
        const depasse = arrive ? null : deplacerObjet(objet);
        if (voyage.length) await naviguer(annonce, voyage, apres, trajetDit);
        await depasse;
        if (arrive) await deplacerObjet(objet);
        if (jour) await monter(annonce, { ...jourDit, de: jour.de, a: jour.a, lumiere: apres.lumiere });
      } catch (erreur) {
        logErreur('ui.mer', 'trajet non joué', segments, erreur);
        racine.classList.remove('vogue', 'houleux');
        annonce.classList.remove('vu');
      }
    },
    /**
     * Temps écoulé : l'eau monte jusqu'à `eau`, le radeau sort par le haut et n'en
     * revient pas. Ne lève jamais.
     */
    async engloutir(eau) {
      try {
        const depart = V.eau;
        if (!(eau > depart)) return;
        V.veille = null;
        if (!calme()) {
          racine.classList.add('houleux');
          await animer(1800, (k) => { V.eau = melange(depart, eau, k); placer(); });
          racine.classList.remove('houleux');
        }
        V.eau = eau; placer();
        await attendre(calme() ? 400 : 250);
      } catch (erreur) {
        logErreur('ui.mer', 'engloutissement non joué', { eau }, erreur);
        racine.classList.remove('houleux');
      }
    },
    /** Enlève l'objet de rencontre sans mouvement. */
    retirerObjet() {
      s.objet = null;
      poserObjet();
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
