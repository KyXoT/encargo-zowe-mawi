// Mapa del paseo. SVG autónomo: sin filtros, sin recursos externos y con los estilos en línea, para poder pintarlo en un canvas.
import { linea, relleno, rayado, ovalo, huella, dibujo, partir, escapar, LETRA } from './arte.js';

const LINEA = '#4a2c17', ROJO = '#f50a0a', PAPEL = '#fffdfa', CARAMELO = '#b9824b', CREMA = '#f4e3d0', TOPO = '#8e7f78', CARBON = '#3a322d', ORO = '#f2b632', PINO = '#5d8a4c';
const n = (x) => Math.round(x * 10) / 10;

// x, y: centro · dib: dibujo · tx, ty: primera línea del nombre · anc: alineación
const SITIOS = {
  muneco: { x: 90, y: 104, tx: 90, ty: 184, anc: 'middle' },
  arenal: { x: 232, y: 272, dib: 'raton', tx: 184, ty: 268, anc: 'end' },
  'plaza-mayor': { x: 256, y: 398, dib: 'feo', tx: 256, ty: 470, anc: 'middle' },
  sol: { x: 388, y: 312, dib: 'arbol', tx: 448, ty: 386, anc: 'middle' },
  metropolis: { x: 596, y: 222, dib: 'angeles', tx: 585, ty: 308, anc: 'middle' },
  'gran-via': { x: 458, y: 146, dib: 'copo', tx: 472, ty: 66, anc: 'middle' },
  callao: { x: 306, y: 150, dib: 'silueta', tx: 280, ty: 70, anc: 'middle' },
};
// Curva de cada tramo entre dos paradas seguidas (puntos de control de una bézier).
const TRAMOS = [
  ['muneco', 'arenal', 158, 156, 226, 176],
  ['arenal', 'plaza-mayor', 226, 320, 240, 350],
  ['plaza-mayor', 'sol', 330, 408, 352, 366],
  ['sol', 'metropolis', 466, 322, 516, 236],
  ['metropolis', 'gran-via', 572, 172, 520, 148],
  ['gran-via', 'callao', 410, 132, 356, 134],
  ['callao', 'muneco', 252, 146, 180, 88],
];
const RADIO = 38;
const sitioDe = (id) => (String(id).startsWith('muneco') ? 'muneco' : id);

function huellas([a, b, x1, y1, x2, y2], hecho) {
  const A = SITIOS[a], B = SITIOS[b], P = [];
  for (let i = 0; i <= 120; i++) {
    const t = i / 120, u = 1 - t;
    P.push([u ** 3 * A.x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * B.x, u ** 3 * A.y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * B.y]);
  }
  const libres = P.filter(([x, y]) => Math.hypot(x - A.x, y - A.y) > RADIO + 13 && Math.hypot(x - B.x, y - B.y) > RADIO + 13);
  let largo = 0;
  const s = libres.map((p, i) => (i ? (largo += Math.hypot(p[0] - libres[i - 1][0], p[1] - libres[i - 1][1])) : 0));
  const cuantas = Math.max(1, Math.round(largo / 24)), sal = [];
  for (let k = 0; k <= cuantas; k++) {
    const i = Math.min(libres.length - 2, Math.max(0, s.findIndex((v) => v >= (largo * k) / cuantas - .01)));
    const [x, y] = libres[i], [q, w] = libres[i + 1], g = Math.atan2(w - y, q - x), l = k % 2 ? 6 : -6;
    sal.push(huella(x - Math.sin(g) * l, y + Math.cos(g) * l, g * 180 / Math.PI + 90, hecho ? .98 : .74, hecho ? ROJO : '#a08a78'));
  }
  return sal.join('');
}

const MUNECO =
  linea('M17 43L5 34M8 36L4 38M47 43L59 33M56 35.5L60 37', 2.6, CARAMELO) +
  relleno(ovalo(32, 47, 16.5, 14.5), '#fff') + linea(ovalo(32, 47, 16.5, 14.5), 2.4) + rayado('M22 55q9 5 19 1', '#a9d2ec', 2.4, .9) +
  relleno(ovalo(32, 24, 11.5, 11), '#fff') + linea(ovalo(32, 24, 11.5, 11), 2.4) +
  `<path d="M26 61C26 47 38 47 38 61Z" fill="${CARBON}"/>` +
  `<circle cx="28" cy="22" r="1.7" fill="${CARBON}"/><circle cx="36.5" cy="22" r="1.7" fill="${CARBON}"/>` +
  relleno('M32 25L43 28L32 29Z', '#ee7d1a', 0, 0) + linea('M32 25L43 28L32 29Z', 1.3) +
  relleno('M20 32C27 36 37 36 44 32L45 37C38 41 26 41 19 37Z', ROJO) + linea('M20 32C27 36 37 36 44 32L45 37C38 41 26 41 19 37Z', 1.8) +
  relleno('M23 13L22 2C28 0 36 0 42 2L41 13Z', CARBON) + linea('M17 13.5C27 10.5 37 10.5 47 13.5', 3.4) + linea('M23 9.5Q32 7.5 41 9.5', 2.4, ROJO, .6);

const texto = (x, y, t, { c = LINEA, px = 27, anc = 'middle' } = {}) => {
  const b = `x="${x}" y="${y}" font-family="${LETRA}" font-size="${px}" text-anchor="${anc}"`;
  return `<text ${b} fill="${PAPEL}" stroke="${PAPEL}" stroke-width="7" stroke-linejoin="round" aria-hidden="true">${escapar(t)}</text><text ${b} fill="${c}">${escapar(t)}</text>`;
};

// Chapita en la esquina: dice el estado con un dibujo, no solo con el color.
const chapa = (x, y, d, c) => `<g transform="translate(${x} ${y})">${relleno(ovalo(0, 0, 14.5), c, 0, 0)}${linea(ovalo(0, 0, 14.5), 2.4, LINEA)}${linea(d, 4.4, PAPEL)}</g>`;
const HECHA = 'M-6.5 .5L-1.5 6L7 -6', SALTADA = 'M-5 -6L1.5 0L-5 6M2 -6L8 0L2 6';

const oso = `<g transform="translate(556 392)">${
  relleno('M58 96C56 78 60 62 54 44L62 42C66 60 66 80 70 96Z', CARAMELO)}${linea('M58 96C56 78 60 62 54 44M70 96C66 80 66 60 62 42', 3)}${
  relleno(ovalo(62, 26, 34, 25), PINO)}${linea(ovalo(62, 26, 34, 25), 3)}${rayado('M38 26l12 -12M46 40l22 -26M66 42l18 -18', '#3f6a36', 3, .6)}${
  [[48, 20], [66, 14], [80, 28], [60, 34], [44, 34]].map(([x, y]) => `<path d="${ovalo(x, y, 4)}" fill="${ROJO}"/>`).join('')}${
  relleno('M8 96C2 78 4 60 14 50C10 40 14 30 24 30C30 24 38 32 36 38L42 44C42 48 38 50 34 49L36 54L52 50L53 56L38 64C40 74 38 84 40 96H28L26 84L20 96Z', '#8a5a34')}${
  linea('M8 96C2 78 4 60 14 50C10 40 14 30 24 30C30 24 38 32 36 38L42 44C42 48 38 50 34 49L36 54L52 50L53 56L38 64C40 74 38 84 40 96H28L26 84L20 96Z', 3)}<circle cx="28" cy="39" r="2.2" fill="${CARBON}"/>${
  linea('M-6 98H86', 3.4)}</g>`;
const taxi = `<g transform="translate(348 210) rotate(-3)">${
  relleno('M2 26C2 18 10 17 16 16L24 4H48L58 16C68 17 72 19 71 30H3Z', '#fff')}<path d="M34 16L50 16L38 30H22Z" fill="${ROJO}"/>${linea('M2 26C2 18 10 17 16 16L24 4H48L58 16C68 17 72 19 71 30H3ZM17 16H57M36 5V16', 2.8)}${
  linea('M31 3H41', 5, PINO)}${[18, 56].map((x) => `<path d="${ovalo(x, 31, 7)}" fill="${CARBON}"/><circle cx="${x}" cy="31" r="2.6" fill="${PAPEL}"/>`).join('')}</g>`;
const palacio = `<g transform="translate(34 384)">${
  relleno('M4 84V34H30V22H84V34H110V84Z', CREMA)}${linea('M4 84V34H30V22H84V34H110V84ZM0 34H32M82 34H114M27 22H87', 3)}${
  relleno('M44 22L57 8L70 22Z', CARAMELO)}${linea('M44 22L57 8L70 22', 3)}${linea('M57 8V-10', 2.6)}${relleno('M58 -10L74 -6L58 -1Z', ROJO)}${
  linea('M14 46V56M24 46V56M38 34V44M50 34V44M64 34V44M76 34V44M90 46V56M100 46V56M14 66V76M24 66V76M90 66V76M100 66V76M38 56V66M76 56V66', 4.4, TOPO)}${relleno('M49 84V66C50 58 64 58 65 66V84Z', CARBON)}${linea('M-6 85H120', 3.4)}</g>`;
const copo = (x, y, r) => linea([0, 60, 120].map((a) => { const s = Math.sin(a * Math.PI / 180) * r, k = Math.cos(a * Math.PI / 180) * r; return `M${n(x - s)} ${n(y - k)}L${n(x + s)} ${n(y + k)}`; }).join(''), 2.6, '#7fb4d6');

export function svgMapa({ paradas = [], actual = null, hechas = [], saltadas = [], reveladas = [], completo = false } = {}) {
  const ids = paradas.map((p) => p.id);
  const idActual = typeof actual === 'number' ? ids[actual] : actual?.id ?? actual;
  const iActual = ids.indexOf(idActual);
  const vista = (id) => completo || reveladas.includes(id) || hechas.includes(id) || saltadas.includes(id);
  // Un tramo está andado cuando ya se ha llegado (o saltado) a la parada donde acaba.
  const andado = (i) => completo || i < iActual || hechas.includes(ids[i + 1]) || saltadas.includes(ids[i + 1]);

  const calles =
    `<path d="M20 58C120 92 180 108 300 142S500 130 596 214S640 256 650 262" fill="none" stroke="${CREMA}" stroke-width="30" stroke-linecap="round" opacity=".75"/>` +
    `<path d="M160 232C230 272 320 306 388 312S560 292 640 232M256 398C300 392 350 350 388 312M306 150C330 210 360 260 388 312M458 146C446 210 420 270 388 312" fill="none" stroke="${CREMA}" stroke-width="20" stroke-linecap="round" opacity=".6"/>` +
    rayado('M30 66C120 96 190 116 300 147S490 134 580 206M170 240C240 278 320 306 380 312S550 292 630 238', '#e6cdb0', 3, .6);

  let suelos = '', dibujos = '', nombres = '';
  for (const [clave, s] of Object.entries(SITIOS)) {
    const suyas = paradas.filter((p) => sitioDe(p.id) === clave);
    if (!suyas.length) continue;
    const meta = clave === 'muneco', ve = suyas.some((p) => vista(p.id));
    const ultima = suyas[suyas.length - 1], esActual = !completo && suyas.some((p) => p.id === idActual);
    const hecha = completo || hechas.includes(ultima.id), saltada = !hecha && saltadas.includes(ultima.id);
    const c = hecha || esActual ? ROJO : LINEA, borde = ovalo(s.x, s.y, RADIO);
    suelos += relleno(ovalo(s.x, s.y, RADIO + 5), PAPEL, 0, 0);
    dibujos += relleno(borde, ve ? (esActual ? '#fff1d6' : '#fff') : CREMA, 0, 0);
    if (ve) dibujos += `<g transform="translate(${n(s.x - 27.5)} ${n(s.y - 28)}) scale(.86)"${saltada ? ' opacity=".45"' : ''}>${meta ? MUNECO : dibujo(s.dib)}</g>`;
    else dibujos += texto(s.x, s.y + 17, '?', { px: 52, c: esActual ? ROJO : LINEA }).replace(PAPEL, CREMA).replace(PAPEL, CREMA);
    dibujos += saltada
      ? `<path d="${borde}" fill="none" stroke="${TOPO}" stroke-width="4" stroke-dasharray="9 8" stroke-linecap="round"/>`
      : linea(borde, esActual ? 6.5 : hecha ? 4.5 : 3.4, c, 1.6);
    if (esActual) {
      let r = '';
      for (let a = 0; a < 360; a += 30) { const u = Math.cos(a * Math.PI / 180), v = Math.sin(a * Math.PI / 180); r += `M${n(s.x + u * 46)} ${n(s.y + v * 46)}L${n(s.x + u * 54)} ${n(s.y + v * 54)}`; }
      dibujos += linea(r, 3.6, ROJO, 1.3);
    }
    if (hecha && !completo) dibujos += chapa(s.x + 28, s.y + 27, HECHA, ROJO);
    if (saltada) dibujos += chapa(s.x + 28, s.y + 27, SALTADA, TOPO);
    if (ve) {
      const l = partir(suyas[0].nombre || '', 14);
      // Los nombres de arriba crecen hacia arriba, para no pisar el dibujo.
      const y0 = s.ty < s.y && s.anc === 'middle' ? s.ty + 26 - (l.length - 1) * 26 : s.ty - (s.anc === 'end' ? (l.length - 2) * 13 : 0);
      l.forEach((t, i) => { nombres += texto(s.tx, y0 + i * 26, t, { anc: s.anc }); });
      if (meta) nombres += texto(s.tx, y0 + l.length * 26, 'salida y meta', { c: '#c40606', px: 24, anc: s.anc });
    }
  }
  const caminos = TRAMOS.map((t, i) => (i < paradas.length - 1 ? huellas(t, andado(i)) : '')).join('');
  const quedan = paradas.length - (completo ? paradas.length : hechas.length + saltadas.length);
  const voz = completo ? `Mapa del paseo: ${paradas.slice(0, -1).map((p) => p.nombre).join(', ')} y vuelta al principio`
    : `Mapa del paseo circular. Paradas pendientes: ${quedan}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="svg-mapa" viewBox="0 0 680 520" width="680" height="520" role="img" aria-label="${escapar(voz)}">` +
    calles + copo(200, 36, 9) + copo(600, 52, 8) + copo(640, 120, 10) + copo(38, 330, 9) + copo(470, 470, 9) + copo(24, 30, 8) +
    palacio + oso + taxi + suelos + caminos + dibujos + nombres + '</svg>';
}
