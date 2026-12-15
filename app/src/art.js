/* Trade Tools illustrations: original line-and-wood drawings in the app palette.
   Put <div data-art="measure"></div> anywhere and this fills it in. */
(() => {
  const W = 'var(--wood,#d9b77c)', I = 'var(--ink,#1c1915)', R = 'var(--red,#c63b22)', P = 'var(--artbg,var(--ply,#e8cf9f))', C = 'var(--card,#fff)', S = 'var(--soft,#6b6257)';
  const svg = (inner, label) => `<svg viewBox="0 0 160 110" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block">${inner}</svg>`;
  const phone = (x, y) => `<rect x="${x}" y="${y}" width="34" height="62" rx="6" fill="${I}"/><rect x="${x + 3}" y="${y + 6}" width="28" height="50" rx="2" fill="${C}"/>`;
  const art = {
    measure: svg(`<rect x="8" y="8" width="104" height="94" rx="4" fill="${P}"/><rect x="26" y="34" width="30" height="68" fill="${W}" stroke="${I}" stroke-width="2"/>
<path d="M18 22h84" stroke="${R}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 7"/><circle cx="18" cy="22" r="4" fill="${R}"/><circle cx="102" cy="22" r="4" fill="${R}"/>
${phone(104, 36)}<path d="M110 52h22" stroke="${R}" stroke-width="2.5" stroke-linecap="round"/><circle cx="110" cy="52" r="2.5" fill="${R}"/><circle cx="132" cy="52" r="2.5" fill="${R}"/><rect x="109" y="62" width="24" height="9" rx="2" fill="${I}"/><text x="121" y="69" font-size="6.5" font-weight="700" text-anchor="middle" fill="#fff" font-family="Archivo,sans-serif">2,400</text>`, 'A phone measuring a wall'),
    plan: svg(`<rect x="22" y="12" width="116" height="86" fill="none"/>
<rect x="22" y="12" width="116" height="7" fill="${W}" stroke="${I}" stroke-width="1.6"/><rect x="22" y="91" width="40" height="7" fill="${W}" stroke="${I}" stroke-width="1.6"/><rect x="98" y="91" width="40" height="7" fill="${W}" stroke="${I}" stroke-width="1.6"/>
${[22, 40, 62, 98, 116, 131].map(x => `<rect x="${x}" y="19" width="7" height="72" fill="${W}" stroke="${I}" stroke-width="1.6"/>`).join('')}
<rect x="69" y="19" width="29" height="7" fill="${R}"/><rect x="69" y="26" width="29" height="65" fill="none" stroke="${R}" stroke-width="2" stroke-dasharray="4 3"/>
<rect x="29" y="52" width="11" height="6" fill="${W}" stroke="${I}" stroke-width="1.4"/><rect x="47" y="52" width="15" height="6" fill="${W}" stroke="${I}" stroke-width="1.4"/><rect x="105" y="52" width="11" height="6" fill="${W}" stroke="${I}" stroke-width="1.4"/><rect x="123" y="52" width="8" height="6" fill="${W}" stroke="${I}" stroke-width="1.4"/>
<path d="M22 106h116" stroke="${S}" stroke-width="1.4"/><path d="M22 103v6M138 103v6" stroke="${S}" stroke-width="1.4"/>`, 'A stud wall frame with a door opening'),
    cut: svg([[10, [44, 30, 18]], [38, [60, 34]], [66, [28, 28, 28, 14]], [94, [48, 24]]].map(([y, ps]) => {
      let x = 10; const total = 140; let g = `<rect x="10" y="${y}" width="${total}" height="16" rx="2" fill="${P}" stroke="${I}" stroke-width="1.4"/>`;
      ps.forEach(w => { g += `<rect x="${x}" y="${y}" width="${w}" height="16" fill="${W}" stroke="${I}" stroke-width="1.4"/>`; x += w + 2; });
      return g;
    }).join('').replace(/<rect x="10" y="94"/, `<rect x="10" y="94"`) + ``, 'Timber lengths cut into pieces with offcuts'),
    quote: svg(`<rect x="34" y="6" width="92" height="98" rx="5" fill="${C}" stroke="${I}" stroke-width="2"/><rect x="34" y="6" width="92" height="20" rx="5" fill="${R}"/><rect x="34" y="18" width="92" height="8" fill="${R}"/>
<text x="44" y="19" font-size="9" font-weight="700" fill="#fff" font-family="Archivo,sans-serif">QUOTE</text>
${[38, 50, 62].map(y => `<rect x="44" y="${y}" width="46" height="4" rx="2" fill="${P}"/><rect x="100" y="${y}" width="16" height="4" rx="2" fill="${W}"/>`).join('')}
<path d="M44 76h72" stroke="${I}" stroke-width="1.6"/><text x="44" y="92" font-size="9" font-weight="700" fill="${I}" font-family="Archivo,sans-serif">Total</text><rect x="84" y="82" width="32" height="14" rx="3" fill="${I}"/><text x="100" y="92" font-size="8" font-weight="700" text-anchor="middle" fill="#fff" font-family="Archivo,sans-serif">£ •••</text>
<circle cx="126" cy="26" r="13" fill="${P}" stroke="${I}" stroke-width="1.8"/><path d="M120 26l4 4 8-9" stroke="${I}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`, 'A quote document with a total'),
    paid: svg(`<circle cx="80" cy="55" r="38" fill="${P}" stroke="${I}" stroke-width="2"/><circle cx="80" cy="55" r="29" fill="none" stroke="${I}" stroke-width="1.4" stroke-dasharray="3 3"/>
<text x="80" y="68" font-size="38" font-weight="700" text-anchor="middle" fill="${I}" font-family="Archivo,sans-serif">£</text>
<circle cx="122" cy="26" r="14" fill="${R}"/><path d="M115 26l5 5 9-10" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`, 'A pound coin with a tick'),
    photo: svg(`<rect x="8" y="8" width="144" height="94" rx="4" fill="${P}"/><rect x="22" y="30" width="30" height="72" fill="${W}" stroke="${I}" stroke-width="2"/>
<rect x="96" y="38" width="26" height="36" fill="${C}" stroke="${I}" stroke-width="1.8"/><text x="109" y="60" font-size="9" font-weight="700" text-anchor="middle" fill="${S}" font-family="Archivo,sans-serif">A4</text>
${[[96, 38], [122, 38], [122, 74], [96, 74]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#2f7d32"/>`).join('')}
<path d="M22 20h30" stroke="${R}" stroke-width="2.5" stroke-linecap="round"/><circle cx="22" cy="20" r="3" fill="${R}"/><circle cx="52" cy="20" r="3" fill="${R}"/>`, 'A wall photo with an A4 sheet for scale'),
    level: svg(`<rect x="10" y="38" width="140" height="34" rx="8" fill="${W}" stroke="${I}" stroke-width="2.4"/><rect x="58" y="46" width="44" height="18" rx="9" fill="${C}" stroke="${I}" stroke-width="1.8"/><circle cx="80" cy="55" r="6" fill="${R}"/><path d="M69 46v18M91 46v18" stroke="${I}" stroke-width="1.6"/>
<circle cx="26" cy="55" r="3" fill="${I}"/><circle cx="134" cy="55" r="3" fill="${I}"/>`, 'A spirit level with the bubble centred'),
    'empty-jobs': svg(`<path d="M30 40h34l8 10h58v46H30z" fill="${P}" stroke="${I}" stroke-width="2.2" stroke-linejoin="round"/><path d="M30 56h100" stroke="${I}" stroke-width="1.6"/><circle cx="118" cy="30" r="14" fill="${R}"/><path d="M118 23v14M111 30h14" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`, 'An empty job folder'),
    'empty-quotes': svg(`<rect x="44" y="10" width="72" height="92" rx="5" fill="${C}" stroke="${I}" stroke-width="2" stroke-dasharray="5 4"/>${[34, 46, 58].map(y => `<rect x="54" y="${y}" width="${y === 58 ? 30 : 52}" height="4" rx="2" fill="${P}"/>`).join('')}<circle cx="116" cy="88" r="14" fill="${R}"/><path d="M110 88h12M116 82v12" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`, 'An empty quote')
  };
  window.TTArt = art;
  const fill = () => document.querySelectorAll('[data-art]').forEach(el => { if (art[el.dataset.art]) el.innerHTML = art[el.dataset.art]; });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill); else fill();
})();
