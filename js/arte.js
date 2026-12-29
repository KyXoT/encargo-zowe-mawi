// Dibujos del juego: las gatas (que miran, parpadean y respiran), los iconos, el sello y el confeti.
export const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const ruta = (nombre) => new URL(`../img/${nombre}.webp`, import.meta.url).href;

// ---- Iconos ----
const PATA = '<path d="M12 12.4c-3 0-5.4 2.7-5.4 5 0 1.7 1.3 2.6 2.8 2.6 1 0 1.7-.5 2.6-.5s1.6.5 2.6.5c1.5 0 2.8-.9 2.8-2.6 0-2.3-2.4-5-5.4-5Z"/><ellipse cx="5.2" cy="11" rx="1.9" ry="2.5" transform="rotate(-24 5.2 11)"/><ellipse cx="9.3" cy="6.8" rx="2" ry="2.8" transform="rotate(-8 9.3 6.8)"/><ellipse cx="14.7" cy="6.8" rx="2" ry="2.8" transform="rotate(8 14.7 6.8)"/><ellipse cx="18.8" cy="11" rx="1.9" ry="2.5" transform="rotate(24 18.8 11)"/>';
const CORAZON = 'M12 20.5C5.5 16 2.8 12.5 2.8 8.9 2.8 6 5 4 7.5 4c1.9 0 3.5 1 4.5 2.8C13 5 14.6 4 16.5 4c2.5 0 4.7 2 4.7 4.9 0 3.6-2.7 7.1-9.2 11.6Z';
const INTERFAZ = {
  corazon: `<path d="${CORAZON}" fill="currentColor"/>`,
  camara: '<path d="M4 8h3l1.5-2.5h7L17 8h3a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 8Z"/><circle cx="12" cy="13.2" r="3.6"/>',
  mapa: '<path d="m3 6.5 6-2.5 6 2.5 6-2.5v13.5L15 20l-6-2.5L3 20ZM9 4v13.5M15 6.5V20"/>',
  pista: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  cerrar: '<path d="m6 6 12 12M18 6 6 18"/>',
  flecha: '<path d="M4 12h16m-6.5-6.5L20 12l-6.5 6.5"/>',
  atras: '<path d="m14.5 5-7 7 7 7"/>',
  cambiar: '<path d="M4 9a8 8 0 0 1 14-3l2 2m0-5v5h-5M20 15a8 8 0 0 1-14 3l-2-2m0 5v-5h5"/>',
  huella: `<g fill="currentColor" stroke="none">${PATA}</g>`,
};
// Los encargos llevan una estampa redonda; los botones, un icono de línea.
const ESTAMPA = { despues: 'antes', corazon: 'corazon' };
export const estampa = (id) => ruta(`m-${ESTAMPA[id] || id}`);
export function icono(id) {
  return `<svg xmlns="http://www.w3.org/2000/svg" class="icono icono-${escapar(id)}" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${INTERFAZ[id] || INTERFAZ.huella}</svg>`;
}
export const medalla = (id, clase = '') => `<img class="medalla ${clase}" src="${estampa(id)}" alt="" width="240" height="240" draggable="false">`;

// ---- Las gatas ----
const POSES = {
  zowe: ['Zowe te mira', 318, 444, ['cierra', 'mira']],
  mawi: ['Mawi te mira', 318, 428, ['cierra', 'habla']],
  juntas: ['Mawi y Zowe te miran', 466, 406, ['cierra']],
  'juntas-fiesta': ['Mawi y Zowe, con las patas en alto', 462, 378],
  'juntas-duermen': ['Mawi y Zowe, dormidas y acurrucadas', 464, 258, [], true],
  'zowe-duerme': ['Zowe, dormida hecha un ovillo', 418, 290, [], true],
  'zowe-estira': ['Zowe se despereza', 456, 440],
  'zowe-manta': ['Zowe se asoma bajo una manta roja', 476, 318],
  'zowe-corazon': ['Zowe abraza un corazón', 370, 456],
  'mawi-duerme': ['Mawi, dormida panza arriba', 454, 298, [], true],
  'mawi-acecha': ['Mawi, a punto de saltar', 428, 254],
  'mawi-salta': ['Mawi salta hacia ti', 472, 350],
  'mawi-bola': ['Mawi juega con una bola de Navidad', 408, 364],
};
export function gata(pose, { clase = '' } = {}) {
  const q = Object.hasOwn(POSES, pose) ? pose : 'juntas';
  const [alt, w, h, gestos = [], duerme] = POSES[q];
  const img = (n, c, a = '') => `<img class="${c}" src="${ruta(n)}" alt="${a}" width="${w}" height="${h}" draggable="false">`;
  return `<span class="gata gata-${q.split('-')[0]} pose-${q}${duerme ? ' duerme' : ''} ${escapar(clase)}" data-gata><span class="cuerpo">${img(q, 'base', alt)}${
    gestos.map((g) => img(`${q}-${g}`, `gesto ${g}`)).join('')}</span>${duerme ? '<span class="zzz" aria-hidden="true"><i>z</i><i>z</i><i>z</i></span>' : ''}</span>`;
}

// Al acariciarlas cierran los ojos, ronronean y sueltan corazones.
export function caricias(contenedor) {
  contenedor.addEventListener('pointerdown', (ev) => {
    const g = ev.target.closest('[data-gata]');
    if (!g) return;
    navigator.vibrate?.([18, 40, 18, 40, 18]);
    g.classList.remove('mimada');
    void g.offsetWidth;
    g.classList.add('mimada');
    clearTimeout(g.reloj);
    g.reloj = setTimeout(() => g.classList.remove('mimada'), 1500);
    if (!Element.prototype.animate) return;
    const caja = g.getBoundingClientRect();
    for (let i = 0; i < 3; i++) {
      const c = document.createElement('span');
      c.className = 'mimo';
      c.innerHTML = icono('corazon');
      c.style.cssText = `left:${ev.clientX - caja.left}px;top:${ev.clientY - caja.top}px`;
      g.append(c);
      c.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { opacity: 1, offset: 0.2 },
        { transform: `translate(${-50 + (i - 1) * 110}%,-${260 + i * 60}%) scale(1.1)`, opacity: 0 }],
      { duration: 1100 + i * 160, delay: i * 90, easing: 'ease-out', fill: 'both' }).onfinish = () => c.remove();
    }
  });
}

// ---- Sello ----
export const sello = (id) => `<div class="sello">${medalla(id)}<b>¡Conseguida!</b></div>`;

// ---- Confeti ----
export function fiesta(contenedor = document.body) {
  if (!contenedor || matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
  const capa = document.createElement('div');
  capa.className = 'fiesta';
  capa.setAttribute('aria-hidden', 'true');
  const colores = ['#f6c95c', '#ffe9b0', '#d8343a', '#f6c95c', '#fff8ea'];
  const W = innerWidth, H = innerHeight, al = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < 26; i++) {
    const s = document.createElement('span');
    const px = al(13, 26);
    s.style.cssText = `width:${px}px;height:${px}px;color:${colores[i % 5]}`;
    s.innerHTML = i % 3 === 0 ? icono('corazon') : i % 3 === 1 ? icono('huella') : '<i></i>';
    capa.append(s);
    const x0 = W / 2, y0 = H * 0.42, x1 = al(0, W), y1 = al(H * 0.03, H * 0.4), g = al(-260, 260);
    s.animate([
      { transform: `translate(${x0}px,${y0}px) scale(.3)`, opacity: 0, easing: 'cubic-bezier(.12,.7,.3,1)' },
      { transform: `translate(${x1}px,${y1}px) rotate(${g * 0.6}deg)`, opacity: 1, offset: 0.4, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: `translate(${x1 + al(-40, 40)}px,${H + 40}px) rotate(${g}deg)`, opacity: 1 },
    ], { duration: al(1500, 2100), delay: al(0, 120), fill: 'both' });
  }
  contenedor.append(capa);
  setTimeout(() => capa.remove(), 2350);
}
