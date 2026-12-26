/**
 * Traduit la vue du moteur en cartes (design/specs/05-cartes.md § 3).
 * `local` garde l'avancement des piles (règles, soins, sacrifices) : il n'est pas
 * sauvegardé, une reprise recommence la pile à sa première carte.
 */
import { el } from '../dom.js';
import { portrait } from '../dessins/personnages.js';
import { regleAtouts } from '../composants/atouts.js';

const liste = new Intl.ListFormat('fr');
const NOMS = { vivres: 'rations', equipage: 'à bord', moral: 'moral', inaptes: 'à soigner', outils: 'outils' };
const GRAVITE = { danger: 2, juste: 1, ok: 0 };

/** Des gens à soigner et rien pour le faire : dit en une ligne. */
const sansRemede = (e) => (e.aSoigner && !e.aSoigner.bouton ? `${e.aSoigner.texte.split(',')[0]}, aucun médicament.` : '');

export const pileNeuve = () => ({ regle: null, page: 0, ignores: new Set(), sacrifies: 0, confirmation: false });

/** Effet en quelques mots pour tenir sur un bord de carte. */
const court = (texte) => texte
  .replace(/ \([^)]*\)$/, '')
  .replace(/^des (.+) en plus$/, '+ $1').replace(/^des (.+) en moins$/, '− $1')
  .replace(/^des personnes en plus$/, '+ du monde')
  .replace(/^(.+) personnes? en plus à bord$/, '+$1 à bord')
  .replace(/^moral en hausse$/, '+ moral').replace(/^moral en baisse$/, '− moral')
  .replace(/^acte inhumain : .*/, 'inhumain : moral en chute')
  .replace(/^risque de maladie en hausse$/, 'risque de maladie');
const chance = (c) => (c ? `${c.replace(/ chances? sur /, ' sur ')} : ` : '');

/**
 * Couleur du voile d'après les conséquences : vert si le choix apporte plus qu'il
 * ne coûte, rouge s'il coûte plus, gris si c'est partagé ou inconnu.
 */
function ton(a) {
  if (!a || a.inconnu) return 'gris';
  if (a.sur.some((e) => e.icone === 'danger')) return 'non'; // acte inhumain
  const contient = (liste, t) => liste.some((e) => e.ton === t);
  const score = a.sur.filter((e) => e.ton === 'bon').length - a.sur.filter((e) => e.ton === 'mauvais').length
    + a.risques.reduce((s, r) => s + (contient(r.effets, 'bon') ? 0.5 : 0) - (contient(r.effets, 'mauvais') ? 0.5 : 0), 0);
  return score > 0 ? 'oui' : score < 0 ? 'non' : 'gris';
}

/** Prix sûr puis risques d'une action : tout est lisible avant de choisir. */
function prix(a) {
  if (a.inconnu) return [{ texte: 'effet inconnu', ton: 'mauvais' }];
  return [
    // La destination figure déjà sur l'étiquette « Cap ».
    ...a.sur.filter((e) => e.icone !== 'refuge').map((e) => ({ texte: court(e.texte), ton: e.ton })),
    a.duree ? { texte: a.duree.replace('environ ', '≈ ') } : null,
    ...a.risques.map((r) => ({ texte: `⚠ ${chance(r.chance)}${r.effets.map((e) => court(e.texte)).join(', ')}`, ton: 'mauvais' })),
    // Le carnet : ces chiffres sont là parce que l'option a déjà été essayée.
    a.connu ? { texte: '✎ déjà essayé' } : null,
  ].filter(Boolean);
}

/** Avertissement en toutes lettres, ou rien. */
const danger = (texte) => (texte ? el('p', { class: 'danger-mer' }, texte) : null);
const lien = (texte, clic) => el('button', { type: 'button', class: 'lien', clic }, texte);
const liens = (...l) => (l.filter(Boolean).length ? el('div', { class: 'liens' }, l.filter(Boolean)) : null);

/** Un guillemet ne part jamais seul à la ligne. */
const insecables = (t) => t.replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»');

/** Ligne la plus parlante : la mauvaise nouvelle d'abord. */
const saillante = (lignes) => insecables((lignes.find((l) => l.ton === 'mauvais') ?? lignes.find((l) => l.ton === 'bon') ?? lignes[0])?.texte ?? '');

/** Avant → après ; les vivres perdus sont dits même si le total monte. */
const puces = (changements, pertes = 0) => [
  ...changements.filter((c) => c.avant !== c.apres).map((c) => ({
    texte: `${NOMS[c.cle]} ${c.avant} → ${c.apres}`,
    ton: (c.cle === 'inaptes' ? c.apres < c.avant : c.apres > c.avant) ? 'bon' : 'mauvais',
  })),
  ...(pertes ? [{ texte: `dont ${pertes} ration${pertes > 1 ? 's' : ''} perdue${pertes > 1 ? 's' : ''}`, ton: 'mauvais' }] : []),
];

/**
 * « Juste avant : … », tiré de la carte de résultat de `avant` pour accompagner la
 * carte suivante de `vue`. Vide sur une carte grave, devant un autre résultat, ou
 * sans résultat. N'est pas sauvegardé : un rechargement l'oublie.
 */
export function justeAvant(avant, vue) {
  const r = avant?.resultat;
  const suite = vue?.resultat;
  if (!r || r.note || r.grave || avant.ecran.grave || vue.ecran.grave || vue.ecran.morts?.length || (suite && !suite.note)) return '';
  // Les jours qui passent se lisent déjà dans le bandeau.
  const faits = [...r.changements, ...(r.ensuite ?? [])].filter((c) => c.nom !== 'Jours restants').slice(0, 2)
    .map((c) => `${c.nom.toLowerCase()} ${c.avant} → ${c.apres}`);
  // « Passer la nuit » et les autres boutons pour avancer n'apprennent rien : on garde les valeurs.
  if (['Passer la nuit', 'Monter le camp', 'Reprendre la traversée', 'Commencer la journée'].includes(r.choix)) {
    return faits.length ? `Juste avant : ${faits.join(', ')}` : '';
  }
  return `Juste avant : ${r.choix}${faits.length ? ` (${faits.join(', ')})` : ''}`;
}

/** Contenu d'une carte de résultat : valeurs avant → après, causes, morts, recrues. */
const valeurs = (liste) => (liste.length ? el('ul', { class: 'valeurs' }, liste.map((c) => el('li', { class: c.bon ? 'bon' : 'mauvais' },
  el('span', {}, c.nom), el('b', {}, `${c.avant} → ${c.apres}`)))) : null);
const rubrique = (titre) => el('p', { class: 'rubrique' }, titre);
/** En tête du bilan : les bonus de groupe qui changent et le total contre le boss. */
const annonces = (r) => [
  (r.tablees ?? []).map((t) => el('p', { class: `tablee-change ${t.ton}` }, t.texte)),
  r.boss ? el('p', { class: `contre-boss ${r.boss.vers > r.boss.de ? 'bon' : 'mauvais'}` },
    `${r.boss.nom} : ${r.boss.de} → ${r.boss.vers} / ${r.boss.seuil}`) : null,
];
const bilanDeChoix = (r) => el('div', { class: 'bilan' },
  annonces(r),
  // Deux rubriques quand la mer a aussi changé quelque chose après le choix.
  r.ensuite?.length ? [rubrique('Votre choix'), valeurs(r.changements) ?? el('p', {}, 'Aucune valeur ne bouge.'),
    rubrique('Ensuite, la mer et la route'), valeurs(r.ensuite)] : valeurs(r.changements),
  r.morts.length ? el('p', { class: 'morts' }, el('strong', {}, r.morts.length > 1 ? 'Disparus : ' : 'Disparu : '),
    liste.format(r.morts.map((m) => (m.cause ? `${m.nom} (${m.cause})` : m.nom))), '.') : null,
  // Parti vivant : dit à part des disparus.
  r.departs?.length ? el('p', { class: 'recrues' }, el('strong', {}, 'Reste à la Douane : '), liste.format(r.departs), '.') : null,
  r.recrues.length ? el('p', { class: 'recrues' }, el('strong', {}, 'À bord : '), liste.format(r.recrues), '.') : null,
  r.causes.length ? el('ul', { class: 'causes' }, r.causes.map((c) => el('li', {},
    c.genre ? el('strong', { class: c.ton }, `${c.genre} : `) : null, insecables(c.texte)))) : null);

/** La carte de résultat ; `bord` la jette. */
function resultat(vue, r, bord, extra = [], base = {}) {
  return {
    ...base, resultat: true, grave: r.grave || base.grave, replique: '', type: 'Ce que ça donne', titre: r.choix,
    // Le dessin n'occupe que la place libre : la carte le retire quand le bilan est long.
    art: r.morts.length ? 'deuil' : r.departs?.length ? 'mouette' : vue.ecran.type === 'arrivee' ? `ile:${vue.scene.decor}:${vue.scene.ileId}` : 'nuit',
    recit: [r.phrase], extra: [bilanDeChoix(r), ...extra], bords: [bord],
  };
}

const deuil = (e) => {
  if (!e.morts.length) return '';
  return e.deuils.length ? e.deuils.map((d) => `${d.titre} : ${liste.format(d.noms)}.`).join(' ')
    : `Vous avez perdu ${liste.format(e.morts)}.`;
};

/**
 * Carte à afficher. `ctx` : { envoyer(action), changer() (même écran, carte suivante),
 * local, nuit (nuit sans décision repliée), nav, avant (ligne « Juste avant ») }.
 */
export function carte(vue, ctx) {
  const e = vue.ecran;
  const { envoyer, changer, local, nav } = ctx;
  const r = vue.resultat;
  const bord = (cote, verbe, a, extra = {}) => ({
    cote, bloque: a?.indisponible, verbe, puces: a ? prix(a) : [], prevu: a?.prevu, ton: ton(a), choisir: () => envoyer(a.action), ...extra,
  });
  const soigner = e.aSoigner?.bouton
    ? el('button', { type: 'button', class: 'soigner', clic: nav.soigner }, `✚ Soigner (${vue.bandeau.inaptes})`) : null;
  // Le passé proche accompagne la carte : ce qu'on vient de faire, puis la nuit sans histoire.
  const nuit = r?.note ? [el('strong', {}, 'Cette nuit : '), saillante(r.causes),
    el('span', { class: 'fx' }, [...r.changements, ...(r.ensuite ?? [])].map((c) => el('span', { class: c.bon ? 'bon' : 'mauvais' },
      `${c.nom.toLowerCase()} ${c.avant} → ${c.apres}`)))] : null;
  const passe = ctx.avant && !e.grave ? el('span', { class: 'juste-avant' }, ctx.avant) : null;
  const note = nuit || passe ? el('div', { class: 'note' }, passe, nuit) : null;
  const base = { aide: e.aides.join(' '), replique: e.replique, grave: e.grave };
  // Le résultat d'un choix passe avant la carte suivante ; les explications restent pour celle-ci.
  if (r?.attente) {
    return resultat(vue, r, { cote: 'seul', verbe: r.fin ? 'Voir le bilan' : 'Continuer', choisir: ctx.jeter });
  }

  switch (e.type) {
    case 'prologue': {
      const depart = () => envoyer(e.actions[0].action);
      if (local.regle === null) {
        return {
          ...base, type: 'Départ', art: 'mouette', titre: 'La mer saisit tout',
          recit: [`Il reste ${vue.bandeau.joursTotal} jours et un peu de terre. Vous avez un radeau.`],
          extra: liens(lien('Voir mon équipage', nav.equipe)),
          bords: [{ cote: 'g', verbe: 'Les règles', puces: [{ texte: `${e.regles.length} cartes` }], choisir: () => { local.regle = 0; changer(); } },
            { cote: 'd', verbe: 'Partir', puces: [{ texte: `${vue.bandeau.equipage} à bord` }], choisir: depart }],
        };
      }
      const r = e.regles[local.regle];
      const suite = local.regle + 1 < e.regles.length;
      return {
        type: `Règle ${local.regle + 1} sur ${e.regles.length}`, art: 'mouette', titre: r.titre, recit: [r.detail],
        bords: suite ? [{ cote: 'g', verbe: 'Partir', choisir: depart },
          { cote: 'd', verbe: 'Suite', choisir: () => { local.regle += 1; changer(); } }]
          : [{ cote: 'seul', verbe: 'Partir', choisir: depart }],
      };
    }
    case 'planification': {
      const [pire] = [...e.situation].sort((a, b) => GRAVITE[b.niveau] - GRAVITE[a.niveau]);
      // Fouiller n'est le « bon » geste que s'il manque à manger et qu'il reste du temps.
      const niveau = (cle) => e.situation.find((x) => x.cle === cle)?.niveau;
      const fouiller = niveau('vivres') === 'danger' && niveau('jours') !== 'danger';
      return {
        ...base, type: e.etiquettes.map((t) => t.texte).join(' · '), art: `ile:${vue.scene.decor}:${vue.scene.ileId}`, titre: e.titre,
        recit: [pire.detail, sansRemede(e)],
        extra: [note, soigner],
        bords: [bord('g', e.actions[0].court, e.actions[0], { ton: fouiller ? 'oui' : 'non' }),
          bord('d', e.actions[1].court, e.actions[1], { ton: fouiller ? 'non' : 'oui' })],
      };
    }
    case 'apparition': {
      const [approcher, ignorer] = e.actions;
      return {
        ...base, type: 'En mer', art: e.art, titre: e.titre, recit: e.textes, extra: [note, danger(e.mer)],
        bords: [{ ...bord('g', 'Garder le cap', ignorer), ton: 'gris', puces: [{ texte: 'rien ne change' }] },
          { ...bord('d', 'Aller voir', approcher), ton: 'gris', puces: [{ texte: 'du butin ?', ton: 'bon' }, { texte: '⚠ peut-être un risque', ton: 'mauvais' }] }],
      };
    }
    case 'dilemme': {
      const [droite, gauche] = e.actions;
      return {
        ...base, type: 'En mer · une décision', art: `mer:${vue.scene.image}:${e.art}`, titre: e.titre, recit: e.textes,
        extra: [note, danger(e.mer), e.actions.every((a) => a.connu) ? null
          : el('p', { class: 'carnet' }, 'Chiffres cachés : choisissez une fois pour les voir.')],
        bords: [bord('g', gauche.court, gauche), bord('d', droite.court, droite)],
      };
    }
    case 'rapport':
    case 'arrivee':
    case 'bilanNuit': {
      const [a] = e.actions;
      const suivre = { cote: 'seul', verbe: a.libelle, puces: a.note ? [{ texte: a.note }] : [], choisir: () => envoyer(a.action) };
      // La carte de résultat remplace la carte de récit (absente d'une partie ancienne).
      if (r && !r.note) {
        return resultat(vue, r, suivre, [
          danger(e.alerte),
          sansRemede(e) ? el('p', { class: 'recit' }, sansRemede(e)) : null,
          soigner,
        ], base);
      }
      const morts = deuil(e);
      // Au plus deux phrases ; tout le reste est au journal.
      const phrases = morts ? [morts] : [...e.textes, saillante(e.lignes)].filter(Boolean).slice(0, 2);
      return {
        ...base, grave: Boolean(morts), type: e.type === 'arrivee' ? 'Arrivée' : e.type === 'rapport' ? 'Le soir' : 'La nuit est passée',
        art: morts ? 'deuil' : e.type === 'arrivee' ? `ile:${vue.scene.decor}:${vue.scene.ileId}` : 'nuit',
        titre: e.type === 'bilanNuit' ? 'Au réveil' : e.titre,
        recit: phrases.length ? phrases : ['Rien à signaler.'],
        extra: [
          el('p', { class: 'fx resultats' }, puces(e.changements, e.pertes).map((p) => el('span', { class: p.ton }, p.texte))),
          sansRemede(e) ? el('p', { class: 'recit' }, sansRemede(e)) : null,
          danger(e.alerte), note, liens(e.lignes.length ? lien('Tout lire', nav.journal) : null), soigner,
        ],
        bords: [suivre],
      };
    }
    case 'annonceBoss': {
      const [a] = e.actions;
      if (local.page) {
        return {
          ...base, replique: '', type: e.surtitre, titre: 'Comment marquer', extra: regleAtouts(e.annonce),
          bords: [{ cote: 'seul', verbe: a.libelle, choisir: () => envoyer(a.action) }],
        };
      }
      return {
        ...base, type: e.surtitre, art: `ile:${e.decorBoss.decor}:${e.decorBoss.id}`, titre: e.titre, recit: e.textes,
        extra: el('ul', { class: 'annonce-boss' },
          [e.annonce.seuil, e.annonce.peage, e.annonce.force].map((t) => el('li', {}, t)),
          el('li', { class: 'discret' }, e.annonce.ou)),
        bords: [{ cote: 'seul', verbe: 'Comment marquer', choisir: () => { local.page = 1; changer(); } }],
      };
    }
    case 'halte': return halte(vue, ctx, base, soigner, note);
    case 'epreuve': return epreuve(vue, ctx, base);
    case 'butin': {
      const [meds, recrue] = e.actions;
      return {
        ...base, type: e.surtitre, art: 'mouette', titre: e.titre, recit: e.textes, extra: danger(e.alerte),
        bords: [{ cote: 'g', verbe: meds.libelle, ton: 'oui', puces: [{ texte: `${meds.note} médicaments`, ton: 'bon' }], choisir: () => envoyer(meds.action) },
          { cote: 'd', verbe: recrue.libelle, bloque: recrue.indisponible, ton: 'oui', puces: [{ texte: recrue.note, ton: 'bon' }, { texte: '2 candidats' }], choisir: () => envoyer(recrue.action) }],
      };
    }
    case 'recrutement': return recrutement(vue, ctx, base);
    case 'soins': return soins(vue, ctx, base);
    case 'corps': {
      const [sepulture, manger] = e.actions;
      return {
        grave: true, aide: base.aide, type: 'La faim', art: 'faim', titre: 'Il manque à manger', recit: e.textes,
        bords: [bord('g', sepulture.court, sepulture), bord('d', manger.libelle, manger)],
      };
    }
    case 'sacrifices': return sacrifices(vue, ctx);
    default: return fin(vue, ctx, base);
  }
}

/** Total contre le seuil, en grandes pastilles : se lit d'un coup d'œil. Avec `clic`, c'est un bouton. */
const score = (total, seuil, legende, clic) => el(clic ? 'button' : 'div', { class: `score ${total >= seuil ? 'pret' : 'court'}`, ...(clic ? { type: 'button', clic } : {}) },
  el('b', {}, `${total} / ${seuil}`),
  el('span', { class: 'crans', 'aria-hidden': 'true' },
    Array.from({ length: seuil }, (_, i) => el('i', { class: i < total ? 'plein' : '' }))),
  el('small', {}, legende));

/** Un recours sous la carte : toujours montré, avec sa raison quand il est fermé. */
function recoursBouton(classe, titre, detail, refus, clic) {
  const contenu = [el('strong', {}, titre), el('span', {}, refus || detail)];
  return refus ? el('div', { class: `${classe} ferme`, 'aria-disabled': 'true' }, contenu)
    : el('button', { type: 'button', class: classe, clic }, contenu);
}

/** « Chercher des papiers » et « Laisser quelqu'un » (PLAN_V3 § 6.6). */
function recours(h, envoyer, nav) {
  if (!h.recours) return null;
  const { payer, laisser } = h.recours;
  // Un total qui ne monte pas est dit avec « ⚠ » et des mots, pas seulement en couleur.
  const monte = payer.total > h.total;
  const meilleur = laisser.candidats[0]?.total;
  const chercher = () => (monte ? envoyer({ type: 'PAYER' }) : nav.confirmer({
    titre: 'Payer quand même ?', textes: [`Total : ${h.total} → ${payer.total} / ${h.seuil}.`],
    garder: 'Ne pas payer', agir: 'Payer quand même', action: { type: 'PAYER' },
  }));
  return el('div', { class: 'recours' },
    recoursBouton('payer', 'Acheter des papiers',
      [`+1 point · coûte 1 jour, ${payer.cout} rations et le repas · ${payer.accident} % de risque d'un blessé`,
        monte ? ` · ≈ ${payer.total} / ${h.seuil}` : el('b', { class: 'sans-gain' }, payer.total === h.total
          ? `⚠ Sans effet : reste à ${h.total} / ${h.seuil}` : `⚠ Le total baisse : ${h.total} → ${payer.total} / ${h.seuil}`)],
      payer.refus, chercher),
    recoursBouton('laisser', 'Laisser quelqu\'un',
      meilleur > h.total ? `sans perdre de jour · jusqu'à ${meilleur} / ${h.seuil}`
        : ['sans perdre de jour', el('b', { class: 'sans-gain' }, '⚠ ne fait pas monter le total')],
      laisser.refus, () => nav.laisser(laisser, h)));
}

/** Ce qui restera après le boss : en rouge quand il n'y a plus un repas. */
const lendemain = ({ nom, apresBoss: a }) => el('p', { class: `lendemain${a.soirs < 1 ? ' vide' : ''}` },
  `Après la ${nom} : ${a.soirs} soir${a.soirs > 1 ? 's' : ''} de rations, ${a.jours} jour${a.jours > 1 ? 's' : ''}.`);

/** Dernière île avant le boss : fouiller ou affronter, avec le total exact. */
function halte(vue, { envoyer, nav, changer }, base, soigner, note) {
  const e = vue.ecran;
  const h = e.halte;
  const [rester, affronter] = e.actions;
  /** Un bord a déjà jeté la carte : on la repose avant d'ouvrir le panneau. */
  const confirmer = (demande) => { changer(); nav.confirmer(demande); };
  // Seuil atteint, mais la fouille (repas, jour) le ferait repasser dessous.
  const repasse = !h.manque && !rester.indisponible && rester.total < h.seuil;

  const fouiller = () => (repasse ? confirmer({
    titre: 'Fouiller quand même ?', textes: [`Total : ${h.total} → ≈ ${rester.total} / ${h.seuil}.`],
    garder: 'Ne pas fouiller', agir: 'Fouiller quand même', action: rester.action,
  }) : envoyer(rester.action));

  const affronterOuDemander = () => {
    if (!h.manque) return envoyer(affronter.action);
    // Les recours encore ouverts sont rappelés tant qu'il est temps de les prendre.
    const ouverts = [h.recours?.payer.refus === '' ? 'acheter des papiers' : '',
      h.recours?.laisser.refus === '' ? 'laisser quelqu\'un à la Douane' : ''].filter(Boolean);
    return confirmer({
      titre: `Affronter à ${h.total} sur ${h.seuil} ?`,
      textes: ['La partie s\'arrêtera.', ouverts.length ? `Il vous reste : ${ouverts.join(' ou ')}.` : ''],
      garder: 'Rester sur l\'île', agir: 'Affronter et perdre', action: affronter.action,
    });
  };

  return {
    ...base, halte: true, type: e.surtitre, art: `ile:${e.decorBoss.decor}:${e.decorBoss.id}`, titre: e.titre, recit: e.textes,
    extra: [
      note,
      // Le score ouvre les atouts : ce repère ne peut pas être masqué par une carte trop haute.
      score(h.total, h.seuil, 'points si vous y allez maintenant · voir mes atouts', nav.forces),
      h.peage ? el('p', { class: 'lendemain' }, h.peage) : null,
      h.manque && h.pistes.length ? el('p', { class: 'pistes' }, el('strong', {}, 'Chaque piste, seule : '),
        `${h.pistes.slice(0, 2).join(' ; ou ')}.`, h.reste ? ` Il en manquera encore ${h.reste}.` : '') : null,
      lendemain(h),
      recours(h, envoyer, nav),
      soigner,
    ],
    bords: [
      { cote: 'g', verbe: rester.court, bloque: rester.indisponible, ton: h.manque ? 'oui' : 'gris',
        puces: [{ texte: '−1 jour, 1 repas' }, { texte: `puis ${rester.note}`, ton: rester.total >= h.seuil ? 'bon' : 'mauvais' },
          repasse ? { texte: `⚠ repasse sous ${h.seuil} points`, ton: 'mauvais' } : null].filter(Boolean),
        choisir: fouiller },
      { cote: 'd', verbe: affronter.libelle, ton: h.manque ? 'non' : 'oui',
        puces: [{ texte: affronter.note, ton: h.manque ? 'mauvais' : 'bon' }, h.manque ? { texte: 'c\'est perdre', ton: 'mauvais' } : { texte: '−1 jour' }],
        choisir: affronterOuDemander },
    ],
  };
}

/** Une manche : chaque bord dit ses points, son prix et le total encore possible. */
function epreuve(vue, { envoyer, changer, nav }, base) {
  const e = vue.ecran;
  const q = e.epreuve;
  /** Un choix perdant n'est confirmé que si l'autre permettait encore de gagner. */
  const jouer = (i) => {
    const o = q.options[i];
    const autre = q.options[1 - i];
    const evitable = o.mieux < q.seuil && autre?.possible && autre.mieux >= q.seuil;
    if (!evitable) return envoyer(e.actions[i].action);
    changer(); // la carte jetée est reposée avant d'ouvrir le panneau
    return nav.confirmer({
      titre: 'Ce choix ne permet plus de gagner.', textes: [`Au mieux ${o.mieux}/${q.seuil}.`],
      garder: 'Choisir autrement', agir: 'Choisir quand même', action: e.actions[i].action,
    });
  };
  const bords = q.options.map((o, i) => {
    const a = e.actions[i];
    const perdu = o.mieux < q.seuil;
    return {
      cote: i ? 'd' : 'g', verbe: a.libelle, bloque: a.indisponible, ton: perdu ? 'non' : 'oui',
      puces: [
        { texte: `${o.nomForce} +${o.gain}`, ton: 'gain' },
        { texte: o.detail }, { texte: o.prix },
        { texte: perdu ? `perdu : ${o.mieux}/${q.seuil} au mieux` : `au mieux ${o.mieux}/${q.seuil}`, ton: perdu ? 'mauvais' : 'bon' },
      ],
      choisir: () => jouer(i),
    };
  });
  // La dernière ligne du récit dit ce que la manche précédente a rapporté.
  const avant = e.lignes.filter((l) => / : (Vitesse|Équipage|Nourriture|Moral|Voile|Bras|Garde-manger|Cœur), \+/.test(l.texte)).at(-1)?.texte;
  return {
    type: e.surtitre, art: 'ile:douane:bureau-octroi', titre: e.titre, aide: base.aide,
    recit: [avant],
    extra: [
      e.replique ? el('p', { class: 'guichet' }, `« ${e.replique.replace(/[«»]/g, '"')} »`) : null,
      score(q.total, q.seuil, q.halte ? `points marqués (il en faut ${q.seuil}), dont ${q.halte} sur la dernière île` : `points marqués (il en faut ${q.seuil})`),
      q.taxe ? el('p', { class: 'taxe' }, q.taxe) : null,
      q.perdu ? el('button', { type: 'button', class: 'soigner', clic: () => envoyer({ type: 'CONCLURE' }) }, 'C\'est perdu : terminer') : null,
    ],
    bords,
  };
}

/** « Qui monte ? » : un candidat de chaque côté, avec le groupe qu'il renforce. */
function recrutement(vue, { envoyer }, base) {
  const e = vue.ecran;
  const colonne = (c) => {
    const image = el('div', { class: 'art' });
    image.innerHTML = portrait(c.id); // dessin constant
    const t = c.tablee;
    let effet = `encore ${t.manque} pour le bonus`;
    if (t.allume) effet = `${t.apres >= 4 ? 'Bonus amélioré' : 'Bonus actif'} : ${t.effet}`;
    else if (!t.manque) effet = 'protège contre une perte';
    return el('div', { class: `candidat${t.allume ? ' allume' : ''}` }, image,
      el('strong', {}, c.nom),
      el('span', { class: 'tablee' }, `${t.nom} ${t.avant} → ${t.apres}`),
      el('span', { class: 'effet' }, effet),
      el('span', { class: 'discret' }, c.talent),
      el('span', { class: 'discret' }, c.appetit));
  };
  return {
    ...base, type: 'Une recrue', titre: e.titre, recit: e.textes,
    extra: el('div', { class: 'candidats' }, e.candidats.map(colonne)),
    bords: e.actions.map((a, i) => ({
      cote: i ? 'd' : 'g', verbe: e.candidats[i].nom, ton: e.candidats[i].tablee.allume ? 'oui' : 'gris',
      choisir: () => envoyer(a.action),
    })),
  };
}

/** Une carte par personne à soigner, puis le radeau ; la nuit suit la dernière réponse. */
function soins(vue, { envoyer, changer, local }, base) {
  const s = vue.ecran.soins;
  const [passer] = vue.ecran.actions;
  const meds = vue.bandeau.medicaments;
  const repas = { texte: s.repas };
  /** Ce qui reste à décider dans la vue `v`. */
  const restant = (v) => {
    const p = v.ecran.soins?.personnes.find((x) => x.possible && !local.ignores.has(x.id));
    if (p) return p;
    return v.ecran.soins?.assainir && !local.ignores.has(null) ? { id: null } : null;
  };
  const courant = restant(vue);
  if (!courant) {
    return {
      ...base, type: 'La nuit', art: 'nuit', titre: 'On mange, on dort',
      recit: [meds ? 'Plus rien à soigner ce soir.' : 'Plus de médicament à bord.'],
      bords: [{ cote: 'seul', verbe: 'Dormir', puces: [repas], choisir: () => envoyer(passer.action) }],
    };
  }
  const nom = courant.id === null ? 'Nettoyer le radeau\u00a0?' : `Soigner ${courant.nom}\u00a0?`;
  return {
    type: `Avant la nuit · ${meds} médicament${meds > 1 ? 's' : ''}`, art: 'nuit', titre: nom, aide: base.aide,
    recit: [courant.id === null ? 'Les maladies sont fréquentes à bord.' : `${courant.etat}. Peut mourir cette nuit.`, repas.texte],
    bords: [
      // La pile finie, la carte « Dormir » annonce le repas : la nuit n'est jamais passée d'office.
      { cote: 'g', verbe: 'Pas ce soir', ton: 'non', choisir: () => { local.ignores.add(courant.id); changer(); } },
      { cote: 'd', verbe: courant.id === null ? 'Nettoyer' : 'Soigner', ton: 'oui', puces: [{ texte: '−1 médicament', ton: 'mauvais' }],
        choisir: () => envoyer({ type: 'SOIGNER', id: courant.id }, { apres: () => local.ignores.add(courant.id) }) },
    ],
  };
}

/** Pile des victimes tirées : « arrêter » envoie le nombre accepté, après confirmation. */
function sacrifices(vue, { envoyer, changer, local }) {
  const e = vue.ecran;
  const prev = e.sacrifices;
  const max = prev.length - 1;
  const n = local.sacrifies;
  const morts = (k) => ({ texte: `${prev[k].total} mort${prev[k].total > 1 ? 's' : ''} en tout`, ton: 'mauvais' });
  const envoi = () => envoyer({ type: 'SACRIFIER', nombre: local.sacrifies });
  // Cartes graves : ni réplique, ni humour, ni vert, ni rouge.
  const base = { grave: true, aide: e.aides.join(' '), type: 'La faim', art: 'faim' };
  if (local.confirmation) {
    return {
      ...base, titre: `${n} personne${n > 1 ? 's' : ''}. C'est irréversible.`,
      recit: [`Tués par votre décision : ${prev[n].n}. Morts de faim ensuite : ${prev[n].faim}.`],
      bords: [{ cote: 'g', verbe: 'Revenir', choisir: () => { local.confirmation = false; local.sacrifies -= 1; changer(); } },
        { cote: 'd', verbe: 'Confirmer', puces: [morts(n)], choisir: envoi }],
    };
  }
  const v = e.victimes[n];
  const nom = v?.enfant ? v.nom.split(' ')[0] : v?.nom ?? 'un membre de l\'équipage';
  return {
    ...base, titre: `Sacrifier ${nom}\u00a0?`,
    recit: [v?.enfant ? `${nom} est une enfant.` : e.textes[0].split('. ')[0] + '.', 'C\'est irréversible.'],
    bords: [{ cote: 'g', verbe: n ? 'Arrêter là' : 'Ne tuer personne', puces: [morts(n)],
      choisir: () => { if (n) { local.confirmation = true; changer(); } else envoi(); } },
    { cote: 'd', verbe: 'Sacrifier', puces: [morts(n + 1)],
      choisir: () => { local.sacrifies = n + 1; local.confirmation = n + 1 >= max; changer(); } }],
  };
}

function fin(vue, { nav }, base) {
  const e = vue.ecran;
  const f = e.fin;
  const personne = !vue.bandeau.equipage;
  return {
    grave: personne, fete: f.victoire, gens: vue.scene.passagers,
    type: f.victoire ? 'Fin · victoire' : 'Fin', art: personne ? null : f.victoire ? 'victoire' : 'mouette', titre: e.titre,
    replique: personne || f.sobre ? '' : f.victoire ? 'Arrivés. Je dois revoir mes prévisions.' : 'La mer a gagné aux points.',
    recit: [f.cause, f.conseil], aide: base.aide,
    extra: [
      el('p', { class: 'fx resultats' }, f.chiffres.map((c) => el('span', {}, `${c.nom} : ${c.valeur}`)),
        el('span', { class: 'bon' }, `Expérience : +${f.xp}`)),
      liens(lien('Voir le détail', () => nav.detail(f.detail)), f.apprendre ? lien('Apprendre un bonus', nav.savoirs) : null),
    ],
    bords: [{ cote: 'g', verbe: 'Menu', choisir: nav.menu }, { cote: 'd', verbe: 'Rejouer', choisir: nav.nouvelle }],
  };
}
