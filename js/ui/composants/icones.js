/** Icônes maison, trait 2 px sur une grille de 24 (design/specs/01-comprendre.md). */
import { fond } from '../scene/pixels.js';

const NS = 'http://www.w3.org/2000/svg';

const CHEMINS = {
  vivres: 'M6 7h12v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM5 7h14M9 3h6v4M6 12h12',
  equipage: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.5 3.5-7 8-7s8 2.5 8 7',
  moral: 'M9 4h6M12 4v3M7 7h10l1 11H6zM5 21h14M12 11v3',
  jours: 'M8 3v18M8 5h7M8 9h4M8 13h7M8 17h4',
  refuge: 'M5 21V3M5 4h13l-3 4 3 4H5',
  ok: 'M4 12.5l5 5L20 6.5',
  attention: 'M12 3l10 18H2zM12 10v5M12 18v.5',
  danger: 'M8 3h8l5 5v8l-5 5H8l-5-5V8zM12 7v6M12 17v.5',
  blesse: 'M4 14L14 4a4 4 0 0 1 6 6L10 20a4 4 0 0 1-6-6zM9 11l4 4',
  objet: 'M4 20l9-9M13 11a5 5 0 0 0 7-6l-3 3-3-3 3-3a5 5 0 0 0-6 7',
  journal: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
  aide: 'M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18v.5',
  menu: 'M4 6h16M4 12h16M4 18h16',
  choix: 'M12 21v-8M12 13L5 6M12 13l7-7M5 11V6h5M14 6h5v5',
  combos: 'M9 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM15 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
  competences: 'M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 9v4M12 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  savoirs: 'M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 9v4M12 13a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
};

/**
 * Icône décorative : l'image en pixel art, sinon le SVG de secours.
 * Un nom inconnu donne une icône vide plutôt qu'une erreur.
 */
export function icone(nom) {
  const style = fond(`icones/${nom}`);
  if (style) {
    const span = document.createElement('span');
    span.className = 'icone px-icone';
    span.setAttribute('aria-hidden', 'true');
    span.setAttribute('style', style);
    return span;
  }
  const svg = document.createElementNS(NS, 'svg');
  const attrs = {
    class: 'icone', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2',
    'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'aria-hidden': 'true',
  };
  for (const [k, v] of Object.entries(attrs)) svg.setAttribute(k, v);
  const chemin = document.createElementNS(NS, 'path');
  chemin.setAttribute('d', CHEMINS[nom] ?? '');
  svg.append(chemin);
  return svg;
}
