/**
 * La scène en pixel art : couches de décor, radeau, équipage, lieux et objets.
 * Mêmes repères (ids) et mêmes entrées que le dessin SVG de secours de mer.js.
 * Tout est posé en pixels d'art entiers, dans un groupe agrandi d'un facteur entier.
 */
import { image, pretes, unite } from './pixels.js';
import { approche, calquesRadeau } from './monde.js';
import { MONTEE_MAX, flottaison } from './niveau.js';
import { calme } from '../anim.js';

const LUMIERES = { matin: 'petit_matin', apresMidi: 'fin_apres_midi', tempete: 'tempete', nuit: 'nuit' };
const COUCHES = ['ciel', 'nuages', 'lointain', 'mer', 'toits', 'pieu', 'houle1', 'houle2', 'houle3'];
const RADEAU = ['jour', 'nuit', 'sillage', 'tonneau', 'caisse', 'lanterne'];
const PLACES_MAX = 14;
const LANTERNE_ABRI = [124, 34]; // lanterne du bord quand l'abri de la cuisine prend sa place
const LARGEUR_TOITS = 480;
const TOITS_A_QUAI = 200; // tranche de la bande sans clocher : l'île ne le recouvre pas
const TOITS_EN_MER = 110; // clocher à gauche, loin de la destination
// Tranches où la bande peut s'arrêter sans clocher derrière la destination.
const TOITS_SURS = [[100, 135], [175, 395]];

const borner = (v, a, b) => Math.min(b, Math.max(a, v));
const melange = (a, b, k) => a + (b - a) * k;
const reste = (a, b) => ((a % b) + b) % b;

/**
 * Une case d'image posée en (x, y). `lignes` = [première, nombre] pour n'en montrer
 * qu'une bande ; `anim` désigne une animation de repos de pixel.css.
 */
function case_(cle, x, y, { anim = '', lignes = null, retard = 0 } = {}) {
  const i = image(cle);
  if (!i) return '';
  const [y0, h] = lignes ?? [0, i.h];
  if (h <= 0) return '';
  const style = anim ? ` class="${anim}" style="--bande:${-i.l * i.n}px;--case:${-i.l}px;animation-delay:${-retard}s"` : '';
  return `<svg x="${x}" y="${y}" width="${i.l}" height="${h}" viewBox="0 ${y0} ${i.l} ${h}"><image href="${i.src}" width="${i.l * i.n}" height="${i.h}"${style}/></svg>`;
}

/** Répète une bande sur `largeur` pixels d'art, avec une marge pour le défilement. */
function bande(cle, largeur, y, options = {}) {
  const i = image(cle);
  if (!i) return '';
  return Array.from({ length: Math.ceil(largeur / i.l) + 2 }, (_, n) => case_(cle, (n - 1) * i.l, y, options)).join('');
}

/** Couche qui dérive d'une période pendant que le radeau avance. */
const derive = (cle, contenu, duree) => `<g class="px-derive" style="--bande:${-(image(cle)?.l ?? 0)}px;--duree:${duree}s">${contenu}</g>`;

/**
 * `s` (état de la scène) et `V` (valeurs animées) appartiennent à mer.js : on les lit.
 */
export function creerPeintre(racine, svg, s, V) {
  let u = 2; // taille CSS d'un pixel d'art
  let W = 390;
  let H = 844;
  let La = 195; // largeur et hauteur en pixels d'art
  let Ha = 422;
  let fondu = 0;
  let ancre = null; // place de l'île à quai, fixée pour toute l'escale
  const $ = (id) => svg.querySelector(`#${id}`);
  const poser = (id, x, y) => $(id)?.setAttribute('transform', `translate(${Math.round(x)} ${Math.round(y)})`);
  const remplir = (id, html) => { const n = $(id); if (n && n.dataset.dessin !== html) { n.innerHTML = html; n.dataset.dessin = html; } };
  const dossier = () => `scene/${LUMIERES[s.lumiere] ?? 'fin_apres_midi'}`;

  /** Le pixel art ne sert que si la lumière, le radeau et l'équipage sont tous là. */
  function pret() {
    const d = dossier();
    return pretes([...COUCHES.map((c) => `${d}/${c}`), ...RADEAU.map((r) => `scene/radeau/${r}`),
      ...[...s.passagers, ...s.partis].map((id) => `scene/persos/${id}`)]);
  }

  /** Horizon (en pixels d'art) pour une flottaison `f` : loin du radeau, sous les pastilles au repos. */
  const horizonDe = (f, haut) => f - borner(f - haut - 46, 30, 104);

  /** Flottaison du radeau et horizon, en pixels d'art ; `f1` et `h1` sont ceux du premier jour. */
  function geometrie() {
    const horsJeu = racine.classList.contains('hors-jeu');
    // La hauteur vient du jour seul : une carte ne soulève jamais le radeau.
    const base = horsJeu ? H * 0.53 : flottaison(H, V.eau);
    const f = Math.round(base / u);
    const haut = Math.round(sousReperes() / u); // bas des jauges et pastilles
    const f1 = Math.round((horsJeu ? H * 0.53 : flottaison(H, 0)) / u);
    const h = horizonDe(f, haut);
    const t = s.fete ? 0 : borner(V.eau / MONTEE_MAX, 0, 1);
    return { f, h, h0: h, f1, h1: horizonDe(f1, haut), t, haut };
  }

  /**
   * Repères de l'île : la mer telle qu'elle était à l'arrivée, carte à sa hauteur
   * ordinaire. La mer qui monte ensuite ou une carte plus haute ne déplacent jamais l'île.
   */
  function reposQuai() {
    const horsJeu = racine.classList.contains('hors-jeu');
    let base = horsJeu ? H * 0.53 : flottaison(H, s.arrivee);
    const zone = racine.querySelector('#zone');
    // Hors partie, la zone tient la page du menu : elle ne dit rien de la place des cartes.
    if (zone && !horsJeu) {
      const agrandie = zone.style.top;
      zone.style.top = '';
      base = Math.min(base, zone.offsetTop - 20);
      zone.style.top = agrandie;
    }
    const f = Math.round(base / u);
    const haut = Math.round(sousReperes() / u);
    return { f, h: horizonDe(f, haut), haut };
  }

  /** Ordonnée (CSS) du bas des rangées affichées en haut de l'écran. */
  function sousReperes() {
    let bas = 0;
    for (const sel of ['#hud', '#cap', '#route', '#reperes']) {
      const n = racine.querySelector(sel);
      if (n?.offsetHeight) bas = Math.max(bas, n.offsetTop + n.offsetHeight);
    }
    return bas;
  }

  /** Ligne d'eau d'une île à quai en grand : sous les pastilles, devant le mât. */
  const eauQuai = (g, id) => Math.max(g.h + 34, g.haut + (image(vueLieu(id, 'quai'))?.ay ?? 91));
  // En grand si le mât ne croise que le pied de l'île ; sinon en moyen, à gauche du mât.
  const enGrand = (g, id) => eauQuai(g, id) <= g.f - 70 + 16;
  const vueLieu = (id, palier) => {
    if (palier === 'quai' && s.lumiere === 'nuit') return `scene/lieux/${id}/quai_nuit`;
    return `scene/lieux/${id}/${palier}`;
  };

  function embarquer() {
    const hote = $('px-gens');
    if (!hote) return;
    const barge = image(s.lumiere === 'nuit' ? 'scene/radeau/nuit' : 'scene/radeau/jour');
    const jour = image('scene/radeau/jour');
    if (!barge || !jour?.places) return;
    const tous = [...new Set([...s.passagers, ...s.partis])].slice(0, PLACES_MAX);
    const gens = tous.map((id, n) => ({ id, n, p: jour.places[n] })).sort((a, b) => a.p[1] - b.p[1]).map(({ id, n, p: [x, y] }) => {
      const classe = s.neufs.includes(id) ? 'embarquement' : s.partis.includes(id) ? 'disparait' : '';
      return `<g class="${classe}">${case_(`scene/persos/${id}`, x - 12, y - 27, { anim: 'px-repos', retard: (n * 0.37) % 1.4 })}</g>`;
    }).join('');
    const bord = jour.emplacements ?? {};
    const pose = (nom, place) => {
      const i = image(`scene/radeau/${nom}`);
      return i && place ? case_(`scene/radeau/${nom}`, place[0] - i.ax, place[1] - i.ay) : '';
    };
    const nuit = s.lumiere === 'nuit';
    const { ajouts, degats, cuisine } = calquesRadeau(s.comptes, s.planches);
    // Un calque partage l'ancrage du radeau (64, 70). Sans image, il est omis : la scène reste en pixel art.
    // Voiles et dégâts bougent avec le radeau (en route) pour rester en phase avec sa voile ; le reste vit à quai.
    const calque = (nom, anim) => {
      const cle = `scene/radeau/${nom}${nuit ? '_nuit' : ''}`;
      const i = image(cle);
      return i ? case_(cle, jour.ax - i.ax, jour.ay - i.ay, { anim: i.n > 1 ? anim : '' }) : '';
    };
    const dessous = ajouts.map((nom) => calque(nom, nom.startsWith('marins') ? 'px-voile' : 'px-calque')).join('')
      + (degats ? calque(degats, 'px-voile') : '');
    const devant = degats ? calque(`${degats}_devant`, 'px-voile') : '';
    // La cuisine occupe la place de la caisse, et son abri (palier 2) celle de la lanterne du bord.
    const charge = tous.length <= 8 ? pose('tonneau', bord.tonneau) + (cuisine ? '' : pose('caisse', bord.caisse)) : '';
    const lampes = nuit ? [bord.lanterne_mat, cuisine >= 2 ? LANTERNE_ABRI : bord.lanterne_bord].map((place, n) => {
      const i = image('scene/radeau/lanterne');
      return i && place ? case_('scene/radeau/lanterne', place[0] - i.ax, place[1] - i.ay, { anim: 'px-boucle4', retard: n * 0.3 }) : '';
    }).join('') : '';
    hote.innerHTML = case_(nuit ? 'scene/radeau/nuit' : 'scene/radeau/jour', 0, 0, { anim: 'px-voile' })
      + dessous + charge + gens + devant + lampes;
  }

  /**
   * Taille et place de l'île `id` à quai, en pixels d'art. Calculées une fois par île et
   * par écran : les rangées du haut, qui varient d'une carte à l'autre, ne la déplacent pas.
   */
  function placeQuai(id) {
    const cle = [id, s.arrivee, La, Ha, u, racine.classList.contains('hors-jeu')].join('|');
    if (ancre?.cle === cle) return ancre;
    const g = reposQuai();
    const grand = enGrand(g, id);
    const i = image(vueLieu(id, grand ? 'quai' : 'mi'));
    if (!i) return null;
    // En moyen, l'île se range à gauche du mât ; en grand, sa ligne d'eau passe sous lui.
    ancre = grand
      ? { cle, grand, x: borner(La * 0.62, Math.min(i.l / 2, La / 2), Math.max(La - i.l / 2, La / 2)), y: eauQuai(g, id) }
      : {
        cle, grand, x: Math.max(i.l / 2, Math.min(La * 0.24, La / 2 - 4 - i.l / 2)),
        // Mer haute : le pied de l'île reste hors des vagues, son sommet passe sous les repères.
        y: Math.min(Math.max(g.h + 10, g.haut + i.ay), Math.max(g.h + 10, g.f - 30)),
      };
    return ancre;
  }

  /** L'image de l'île à quai est choisie par placer(), selon la place disponible. */
  function decor() {
    const lieu = $('t-ile');
    if (!lieu) return;
    lieu.innerHTML = s.decor && s.lieuId ? '<g id="ile-quai"></g>' : '';
  }

  function horizon() {
    const g = $('horizon');
    if (g) { g.innerHTML = s.cap && s.capId ? '<g id="cap-ile"></g>' : ''; delete g.dataset.dessin; }
  }

  function objet() {
    const g = $('objet');
    if (!g) return;
    if (!s.objet) { g.innerHTML = ''; return; }
    // Au loin on ne sait pas encore ce que c'est : une silhouette, puis la vraie vue.
    const connu = image(`scene/objets/${s.objet.id}`);
    const cle = connu ? `scene/objets/${s.objet.id}` : s.objet.id ? null : 'scene/objets/epave';
    const i = cle && image(cle);
    g.innerHTML = i ? `<g class="flotte${connu ? '' : ' px-ombre'}">${case_(cle, -i.ax, -i.ay)}</g>` : '';
  }

  /** Abscisse (CSS) de l'objet : près du radeau, dépassé, ou hors de l'écran. */
  function abscisse(place) {
    const demi = (image(`scene/objets/${s.objet?.id}`)?.l ?? 70) / 2;
    if (place === 'devant') return W - demi * u * 0.8;
    if (place === 'derriere') return demi * u * 0.8;
    return -demi * u * 2;
  }

  /** Destination sur l'horizon : au loin, à mi-distance puis grande, sans saut de hauteur. */
  function placerCap(g) {
    const cap = $('horizon');
    if (!cap) return;
    const visible = !s.decor && s.cap && s.capId;
    cap.style.display = visible ? '' : 'none';
    if (!visible) return;
    const vise = approche(s.q);
    const palier = vise.palier === 'quai' && !enGrand(reposQuai(), s.capId) ? 'mi' : vise.palier;
    const i = image(vueLieu(s.capId, palier));
    const x = borner(La * vise.x, (i?.l ?? 32) / 2, La - (i?.l ?? 32) / 2);
    // Ligne d'eau : de l'horizon (4) vers le premier plan (34) à mesure qu'on approche.
    const y = g.h + 4 + 30 * vise.q * vise.q;
    if (!i) return;
    remplir('cap-ile', `<g class="${s.lumiere === 'nuit' && palier !== 'quai' ? 'px-nuit' : ''}">${case_(vueLieu(s.capId, palier), -i.ax, -i.ay)}</g>`);
    poser('cap-ile', x, y);
  }

  /** L'île à quai, qui vient de l'horizon puis reste en place pendant que la mer monte. */
  function placerIle(g) {
    if (!s.decor || !s.lieuId || !$('ile-quai')) return;
    const cible = placeQuai(s.lieuId);
    if (!cible) return;
    const { grand } = cible;
    const cle = vueLieu(s.lieuId, grand ? 'quai' : 'mi');
    const i = image(cle);
    if (!i) return;
    const x = melange(La * approche(1).x, cible.x, V.quai) + V.glisse / u;
    const y = melange(g.h + 34, cible.y, V.quai);
    // Rien à rogner : les vagues de devant, qui montent avec les jours, la recouvrent.
    const sombre = s.lumiere === 'nuit' && !grand ? 'px-nuit' : '';
    remplir('ile-quai', `<g class="${sombre}">${case_(cle, -i.ax, -i.ay)}</g>`);
    poser('ile-quai', x, y);
  }

  /** Seul endroit qui positionne la scène à partir de V. */
  function placer() {
    const g = geometrie();
    const d = dossier();
    poser('ciel', 0, g.h0);
    poser('lointain', 0, g.h);
    poser('mer-loin', 0, g.h);
    const astre = $('soleil');
    if (astre) {
      const haut = s.lumiere === 'matin' ? g.h0 - 10 : g.h0 - 76;
      poser('soleil', 48, borner(haut, Math.min(44, g.h0 - 24), g.h0 - 10));
      astre.setAttribute('opacity', borner(1 - g.t * 1.8, 0, 1));
    }
    poser('px-mouette', La * 0.72, Math.max(g.h0 - 52, 36));

    // Les toits : en mer ils défilent ; à quai, la tranche sans clocher.
    const aQuai = s.decor ? V.quai * borner(1 + V.glisse / (W * 1.4), 0, 1) : 0;
    const decalage = reste(Math.round(melange(reste(V.defile / u + TOITS_EN_MER, LARGEUR_TOITS), TOITS_A_QUAI, aQuai)), LARGEUR_TOITS);
    const toits = image(`${d}/toits`);
    if (toits) {
      // Les toits ne bougent pas : la mer les recouvre par le bas.
      const coule = borner(g.h1 - g.h, 0, 112);
      const eau = g.h + 18;
      remplir('toits', [0, 1].map((n) => {
        const x = n * LARGEUR_TOITS;
        return case_(`${d}/toits`, x, g.h1 + 18 - 112, { lignes: [0, 112 - coule] }) + case_(`${d}/toits`, x, eau, { lignes: [112, toits.h - 112] });
      }).join(''));
      poser('toits', -decalage, 0);
    }
    const eauPieu = g.h + 44;
    const coulePieu = borner(g.h1 - g.h, 0, 140);
    remplir('pieu', `${case_(`${d}/pieu`, 5, g.h1 + 44 - 140, { lignes: [0, 140 - coulePieu] })}<rect class="ecume-px" x="2" y="${eauPieu}" width="18" height="1"/>`);
    const hier = $('hier');
    if (hier) {
      hier.style.display = V.veille === null ? 'none' : '';
      if (V.veille !== null) {
        // La ligne d'hier : un jour de montée sous la ligne d'aujourd'hui.
        const ecart = Math.round((flottaison(H, V.veille) - flottaison(H, V.eau)) / u);
        poser('hier', 0, (eauPieu + ecart) * u);
      }
    }
    placerCap(g);
    placerIle(g);
    // Ciel d'orage et couvert suivent l'horizon, qui monte avec les jours.
    $('orage')?.setAttribute('height', Math.max(0, g.h0));
    poser('px-couvert', 0, g.h0);

    poser('houle1', 0, g.f - 34);
    poser('objet', V.objet / u, g.f - 16);
    poser('bateau', Math.floor(La / 2), g.f);
    poser('devant', 0, g.f);
    $('orage')?.setAttribute('opacity', g.t * 0.45);
    const pluie = s.lumiere === 'tempete' ? 1 : borner((g.t - 0.4) * 1.3, 0, 1);
    $('pluie')?.setAttribute('opacity', pluie);
    const couvert = g.t > 0.4 && s.lumiere === 'nuit';
    $('couvert')?.setAttribute('opacity', couvert ? 1 : 0);
    if (couvert) $('soleil')?.setAttribute('opacity', 0);
    racine.style.setProperty('--radeau-haut', `${(g.f - 40) * u}px`);
    racine.style.setProperty('--radeau-taille', `${48 * u}px`);
  }

  /** Reconstruit les couches pour la taille et la lumière du moment. */
  function construire(largeur, hauteur) {
    u = unite();
    [W, H] = [largeur, hauteur];
    La = Math.ceil(W / u);
    Ha = Math.ceil(H / u);
    const d = dossier();
    const derives = lireDerives(svg);
    const tempete = s.lumiere === 'tempete';
    const jour = s.lumiere === 'matin' || s.lumiere === 'apresMidi';
    const g = geometrie();
    const ciel = image(`${d}/ciel`);
    const mer = image(`${d}/mer`);
    const houle3 = image(`${d}/houle3`);
    const astre = !tempete && image(`${d}/astre`);
    const reflet = !tempete && image(`${d}/reflet`);
    const nuages = image(`${d}/nuages`);
    const lointain = image(`${d}/lointain`);
    const pluie = image('scene/tempete/pluie');
    const eclair = image('scene/tempete/eclair');
    const houle = (n, y, duree) => derive(`${d}/houle${n}`, bande(`${d}/houle${n}`, La, y), duree);
    svg.innerHTML = `<g id="px" transform="scale(${u})">
      <rect width="${La}" height="${Ha}" fill="${ciel.dessus}"/>
      <g id="ciel">${bande(`${d}/ciel`, La, -ciel.h)}${derive(`${d}/nuages`, bande(`${d}/nuages`, La, -nuages.h), 90)}</g>
      ${s.lumiere === 'nuit' && image('scene/tempete/ciel') ? `<g id="couvert" class="px-nuit" opacity="0"><g id="px-couvert" transform="translate(0 ${g.h0})">${bande('scene/tempete/ciel', La, -ciel.h)}${bande('scene/tempete/nuages', La, -nuages.h)}</g></g>` : ''}
      ${astre ? `<g id="soleil">${case_(`${d}/astre`, -astre.ax, -astre.ay)}</g>` : ''}
      ${jour && image('scene/effets/mouette') ? `<g id="px-mouette">${case_('scene/effets/mouette', 0, 0, { anim: 'px-aile' })}</g>` : ''}
      <rect id="orage" width="${La}" height="${Math.max(0, g.h0)}" fill="#14141f" opacity="0"/>
      ${tempete && eclair ? `<g id="eclair" opacity="0">${case_('scene/tempete/eclair', Math.round(La * 0.24), Math.max(0, g.h0 - 120))}</g>` : ''}
      <g id="lointain">${derive(`${d}/lointain`, bande(`${d}/lointain`, La, -lointain.h), 60)}</g>
      <g id="mer-loin"><rect y="${mer.h - 1}" width="${La}" height="${Ha}" fill="${mer.dessous}"/>${derive(`${d}/mer`, bande(`${d}/mer`, La, 0), 40)}
        ${reflet ? case_(`${d}/reflet`, 28, 1, { anim: 'px-boucle3' }) : ''}</g>
      <g id="toits"></g>
      <g id="horizon"></g>
      <g id="t-ile"></g>
      <g id="pieu"></g>
      <g id="houle1">${houle(1, 0, 14)}</g>
      <g id="objet"></g>
      <g id="bateau"><g class="px-tangue"><g class="sillage">${case_('scene/radeau/sillage', -image('scene/radeau/sillage').ax, -4, { anim: 'px-sillage' })}</g>
        <g transform="translate(-64 -70)"><g id="px-gens"></g>
          <!-- Emprise visible du radeau : les cases cachées des bandes d'animation fausseraient la mesure. -->
          <rect id="gens" width="128" height="77" fill="none"/></g></g></g>
      <g id="devant">${houle(2, -2, 10)}${houle(3, 26, 7)}<rect y="${26 + houle3.h - 1}" width="${La}" height="${Ha}" fill="${houle3.dessous}"/></g>
      ${pluie ? `<g id="pluie" opacity="0">${Array.from({ length: Math.ceil(Ha / pluie.h) }, (_, n) => bande('scene/tempete/pluie', La, n * pluie.h, { anim: 'px-boucle-pluie' })).join('')}</g>` : ''}
    </g>
    <g id="hier"><path d="M0 0H${W * 0.14}" stroke="#ffc928" stroke-width="3" stroke-dasharray="9 6"/>
      <text x="${Math.round(W * 0.15)}" y="4" class="etiquette-hier">hier</text></g>`;
    reprendreDerives(svg, derives);
  }

  /** Avancée des couches qui dérivent (ciel, lointain, mer, houles), dans leur ordre. */
  const lireDerives = (n) => [...n.querySelectorAll('#px .px-derive')].map((c) => c.getAnimations?.()[0]?.currentTime ?? 0);

  /** Redonne leur avancée à des couches reconstruites : sans cela elles sauteraient à zéro. */
  function reprendreDerives(n, temps) {
    n.querySelectorAll('.px-derive').forEach((c, k) => {
      const animation = c.getAnimations?.()[0];
      if (animation && temps[k]) animation.currentTime = temps[k];
    });
  }

  /** Changement de lumière : l'ancienne image s'efface par-dessus la nouvelle. */
  function changer(redessiner) {
    const ancien = !calme() && $('px')?.cloneNode(true);
    const derives = ancien ? lireDerives(svg) : [];
    redessiner();
    if (!ancien) return;
    for (const n of ancien.querySelectorAll('[id]')) n.removeAttribute('id');
    ancien.removeAttribute('id');
    ancien.setAttribute('class', 'px-fondu');
    svg.append(ancien);
    reprendreDerives(ancien, derives); // une copie repartirait de zéro pendant le fondu
    clearTimeout(fondu);
    fondu = setTimeout(() => { for (const n of svg.querySelectorAll('.px-fondu')) n.remove(); }, 500);
  }

  /**
   * Prolonge un défilement (CSS) jusqu'à ce que les toits s'arrêtent sur une tranche sûre.
   * `quai` : jusqu'à la tranche exacte d'une île à quai, pour qu'ils n'aient pas à reculer.
   */
  function defileSur(defile, quai = false) {
    const o = reste(Math.round(defile / u) + TOITS_EN_MER, LARGEUR_TOITS);
    if (quai) return (Math.round(defile / u) + reste(TOITS_A_QUAI - o, LARGEUR_TOITS)) * u;
    if (TOITS_SURS.some(([a, b]) => o >= a && o <= b)) return defile;
    const suivant = TOITS_SURS.find(([a]) => a > o)?.[0] ?? TOITS_SURS[0][0] + LARGEUR_TOITS;
    return defile + (suivant - o) * u;
  }

  /** Bas (px CSS) de l'emprise du radeau (#gens : de -70 à +7 pixels d'art autour de la flottaison). */
  const basRadeau = () => (Math.round(flottaison(H, V.eau) / u) + 7) * u;

  /** Vrai si la taille du pixel d'art a changé (écran différent, zoom). */
  const perime = () => unite() !== u;

  return {
    pret, construire, embarquer, decor, horizon, objet, placer, abscisse, changer, perime, defileSur, basRadeau,
    enGrand: () => Boolean(s.lieuId && placeQuai(s.lieuId)?.grand),
  };
}
