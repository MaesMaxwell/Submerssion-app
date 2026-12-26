/**
 * Les six objets de rencontre posés sur la mer, un par vue lointaine (`loin:<rang>`,
 * illustrations.js). Chaînes SVG constantes. Repère : (0, 0) = ligne d'eau, au milieu ;
 * une soixantaine d'unités de large.
 */
const E = '#10222a';
const BOIS = '#a27a4a';
const plein = (d, c) => `<path d="${d}" fill="${c}" stroke="${E}" stroke-width="2" stroke-linejoin="round"/>`;
const trait = (d, c = E, l = 2.5) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${l}" stroke-linecap="round"/>`;

export const FLOTTANTS = [
  // Une barrique et son fanion.
  () => `${plein('M-18-16h36q9 13 0 26h-36q-9-13 0-26Z', BOIS)}${trait('M-21-7h42M-21 2h42', E, 2)}${trait('M4-16v-22')}${plein('M4-38l18 6-18 7Z', '#ffc928')}`,
  // Une bouteille qui accroche la lumière.
  () => `<g transform="rotate(-20)">${plein('M-22-8h28l8 4h12v10H14l-8 4h-28Z', '#8fc7ae')}${plein('M26-4h6v10h-6Z', BOIS)}</g>${trait('M-8-30v12M-14-24h12M18-22v8M14-18h8', '#f6f8f3')}`,
  // Une bouée dans un reste de brume.
  () => `<circle cy="-6" r="15" fill="none" stroke="#b4302a" stroke-width="9"/><circle cy="-6" r="15" fill="none" stroke="#f6f8f3" stroke-width="9" stroke-dasharray="12 11.6"/>${trait('M-34-14h30M6 2h28M-24 8h20', 'rgba(242,245,238,.8)', 5)}`,
  // Une porte à plat, avec sa poignée.
  () => `${plein('M-30 6l10-18h50L20 6Z', BOIS)}${trait('M-18 1l8-9h14l-7 9Zm22 0l8-9h10l-7 9Z', E, 1.5)}<circle cx="23" cy="-5" r="2.5" fill="#ffc928" stroke="${E}"/>`,
  // Des planches en file.
  () => [[-32, 4, 24], [-6, -6, 22], [16, 3, 18]].map(([x, y, l]) => plein(`M${x} ${y}l${l} -5 2 7-${l} 5Z`, BOIS)).join(''),
  // Une masse sombre, peut-être une coque.
  () => `${plein('M-34 8q10-30 38-28 22 2 30 28Z', '#46585c')}${trait('M-8-18v-18M-16-30l18-4', '#3a2b22', 3)}${trait('M-24 0h16M6-4h14', '#9fb0b4')}`,
];
