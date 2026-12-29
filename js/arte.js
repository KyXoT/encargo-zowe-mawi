// Dibujos del juego: todo con trazo de lápiz de cera, sin filtros SVG (nítido en iPhone y válido dentro de un canvas).
const LINEA = '#4a2c17', ROJO = '#f50a0a', GRANA = '#c40606', PAPEL = '#fffdfa', CARAMELO = '#b9824b', CARBON = '#3a322d',
  CREMA = '#f4e3d0', TOPO = '#8e7f78', RUBOR = '#f58a80', PIEL = '#fbdcc6', PINO = '#5d8a4c', PINO2 = '#3f6a36',
  ORO = '#f2b632', HIELO = '#7fb4d6', NOCHE = '#51627d', CACAO = '#6b3a1e';

const n = (x) => Math.round(x * 100) / 100;
const azar = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
export const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---- La caja de ceras ----
// Línea: un trazo limpio y otro algo más ancho, a trocitos, que le deja el canto rugoso de la cera.
export function linea(d, w = 2.4, c = LINEA, e = 1) {
  const g = [.7, 1.5, 1.2, .8, .4, 1.9, 1.5, .9].map((x) => n(x * e)).join(' ');
  return `<path d="${d}" fill="none" stroke="${c}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="${c}" stroke-width="${n(w + 1.1 * e)}" stroke-dasharray="${g}" stroke-linejoin="round"/>`;
}
// Relleno: un pelín fuera de su sitio, como cuando se colorea deprisa.
export const relleno = (d, c, dx = .5, dy = .5) => `<path d="${d}" fill="${c}" transform="translate(${dx} ${dy})"/>`;
// Rayado: pasadas de cera por encima del color.
export const rayado = (d, c, w = 1.6, o = .55) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="3.4 .5 2.1 .7 4.6 .4" opacity="${o}"/>`;
// Óvalo hecho a pulso.
export function ovalo(x, y, rx, ry = rx) {
  const r = azar(Math.round(x * 131 + y * 71 + rx * 17 + 7) || 1), N = 8, p = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 2 * Math.PI - 2, k = 1 + (r() - .5) * .09;
    p.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]);
  }
  let d = `M${n(p[0][0])} ${n(p[0][1])}`;
  for (let i = 0; i < N; i++) {
    const [a, b, c, e] = [-1, 0, 1, 2].map((j) => p[(i + j + N) % N]);
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return d + 'Z';
}
const forma = (d, c, w = 2.4, t = LINEA) => relleno(d, c) + linea(d, w, t);
const punto = (x, y, r = 1.3, c = CARBON) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const mancha = (x, y, r, c) => `<path d="${ovalo(x, y, r)}" fill="${c}"/>`;

// Huella de gata centrada en 0,0 y mirando hacia arriba (unos 20 de ancho).
const PATA = ovalo(-7.6, -2, 2.5, 3.3) + ovalo(-2.9, -7.4, 2.6, 3.5) + ovalo(3.2, -7.3, 2.6, 3.5) + ovalo(7.8, -1.7, 2.5, 3.3) +
  'M0 -1.6C3.4 -1.6 6.6 3.4 5.8 6.4C5.2 8.9 2.2 7.6 0 7.6C-2.2 7.6 -5.4 8.8 -5.9 6.3C-6.5 3.3 -3.3 -1.6 0 -1.6Z';
export const huella = (x, y, giro = 0, e = 1, c = ROJO, extra = '') =>
  `<path d="${PATA}" fill="${c}" transform="translate(${n(x)} ${n(y)}) rotate(${n(giro)}) scale(${e})" ${extra}/>`;

const CORAZON = 'M32 55C24 47 8 37 8 22.5C8 12.5 15 8 21 9.5C27 11 30 16 32 22C35 15 38.5 9.5 45 9.3C52 9 57 14.5 56 23C54.5 37 40 46 32 55Z';

// Persona con gorro: sirve para vosotros dos en todos los retos.
function cara(x, y, r, gorro, { ojos = 'abiertos', boca = 'recta', frio = false } = {}) {
  const X = (k) => n(x + r * k), Y = (k) => n(y + r * k);
  const g = `M${X(-1.08)} ${Y(-.2)}C${X(-1.15)} ${Y(-1.65)} ${X(1.1)} ${Y(-1.7)} ${X(1.08)} ${Y(-.22)}C${X(.4)} ${Y(-.42)} ${X(-.4)} ${Y(-.42)} ${X(-1.08)} ${Y(-.2)}Z`;
  const o = ojos === 'abiertos' ? punto(X(-.36), Y(.14), n(r * .12)) + punto(X(.36), Y(.14), n(r * .12))
    : linea(`M${X(-.56)} ${Y(.16)}Q${X(-.36)} ${Y(-.06)} ${X(-.16)} ${Y(.16)}M${X(.16)} ${Y(.16)}Q${X(.36)} ${Y(-.06)} ${X(.56)} ${Y(.16)}`, 1.3, CARBON, .4);
  const b = boca === 'recta' ? `M${X(-.16)} ${Y(.56)}H${X(.22)}` : `M${X(-.34)} ${Y(.46)}Q${X(0)} ${Y(.95)} ${X(.34)} ${Y(.46)}`;
  return forma(ovalo(x, y, r), PIEL, 2) + mancha(X(-.64), Y(.44), r * .2, RUBOR) + mancha(X(.64), Y(.44), r * .2, RUBOR) +
    o + linea(b, 1.3, CARBON, .25) + (frio ? mancha(X(0), Y(.3), r * .15, ROJO) : '') +
    forma(g, gorro, 2) + forma(ovalo(X(0), Y(-1.42), r * .3), PAPEL, 1.7);
}
const copito = (x, y, r, c = HIELO, w = 1.6) =>
  linea([0, 60, 120].map((a) => { const s = Math.sin(a * Math.PI / 180) * r, k = Math.cos(a * Math.PI / 180) * r; return `M${n(x - s)} ${n(y - k)}L${n(x + s)} ${n(y + k)}`; }).join(''), w, c, .5);
const vapor = (x, y) => linea(`M${x} ${y}q-3 -3 0 -6t0 -6`, 1.7, TOPO, .6);
const destellos = (d) => linea(d, 2, LINEA, .7);

const DIBUJOS = {
  // ---- Retos ----
  chofer: () =>
    forma('M12 62C12 47 21 40 32 40C43 40 52 47 52 62Z', ROJO) +
    forma(ovalo(32, 27, 12.5, 12), PIEL) +
    mancha(23.5, 32, 2.5, RUBOR) + mancha(40.5, 32, 2.5, RUBOR) +
    punto(27.5, 28, 1.5) + punto(36.5, 28, 1.5) + linea('M28 33.5Q32.5 37 37 32.8', 1.6, CARBON, .5) +
    forma('M17.5 19C13 10 22 7.5 32 7.5C42 7.5 51 10 46.5 19C37 16 27 16 17.5 19Z', CARBON) +
    forma('M17 21C26 16.5 38 16.5 47 21C46 26 41 23.5 32 23.5C23 23.5 18 26 17 21Z', TOPO, 2) + mancha(32, 12.3, 2.3, ORO) +
    linea(ovalo(32, 53, 15, 13), 4.8, LINEA) + linea('M18 53H46M32 53V65', 3.2) + mancha(32, 53, 3.6, CARAMELO) +
    forma(ovalo(17.5, 48, 4, 3.6), PIEL, 1.8) + forma(ovalo(46.5, 48, 4, 3.6), PIEL, 1.8),
  antes: () =>
    forma('M4 60C4 48 11 44 20 44C28 44 32 48 33 60Z', CARAMELO) + forma('M31 60C32 48 37 44 45 44C54 44 60 49 60 60Z', CREMA) +
    cara(20, 34, 11.5, ROJO) + cara(44.5, 34, 11.5, TOPO) + copito(32, 8, 5) + copito(5, 14, 3.2) + copito(59, 12, 3.2),
  despues: () =>
    forma('M4 60C4 48 11 44 20 44C28 44 32 48 33 60Z', CARAMELO) + forma('M31 60C32 48 37 44 45 44C54 44 60 49 60 60Z', CREMA) +
    `<g transform="rotate(9 21 34)">${cara(21, 35, 11.5, ROJO, { ojos: 'cerrados', boca: 'sonrisa', frio: true })}</g>` +
    `<g transform="rotate(-9 43 34)">${cara(43.5, 35, 11.5, TOPO, { ojos: 'cerrados', boca: 'sonrisa', frio: true })}</g>` +
    `<path d="${CORAZON}" fill="${ROJO}" transform="translate(22.5 -1) scale(.3)"/>`,
  raton: () => // Pérez, con la mercancía en brazos
    linea('M46 56C58 58 63 49 57 43', 2.6, RUBOR) +
    forma(ovalo(14, 14, 10.5), TOPO) + mancha(14.5, 15, 6, RUBOR) + forma(ovalo(50, 14, 10.5), TOPO) + mancha(49.5, 15, 6, RUBOR) +
    forma('M14 62C11 48 18 38 32 38C46 38 53 48 50 62Z', '#b3a59d') +
    forma('M32 7C43 7 49 15 47.5 25C46 33 38 39 32 39C26 39 18 33 16.5 25C15 15 21 7 32 7Z', '#b3a59d') +
    punto(25.5, 22, 2.1) + punto(38.5, 22, 2.1) + punto(26.2, 21.3, .7, PAPEL) + punto(39.2, 21.3, .7, PAPEL) +
    linea('M23 30L10 28M23 33L11 35M41 30L54 28M41 33L53 35', 1.2, LINEA, .5) + mancha(32, 30, 3.5, ROJO) +
    forma('M21 45C23 41.5 28 43 32 44C36 43 41 41.5 43 45C45 50 41 54 40 60C38.5 64 36 62 35.3 57C34.5 54 29.5 54 28.7 57C28 62 25.5 64 24 60C23 54 19 50 21 45Z', '#fff', 2.2) +
    forma(ovalo(19.5, 51, 4, 3), '#b3a59d', 1.7) + forma(ovalo(44.5, 51, 4, 3), '#b3a59d', 1.7),
  churros: () =>
    `<g transform="rotate(-14 25 20)">${forma('M20 4C20 1 29 1 29 4V36H20Z', CARAMELO)}${linea('M23 6V34M26.3 6V34', 1.2, CACAO, .6)}</g>` +
    `<g transform="rotate(16 39 20)">${forma('M35 6C35 3 44 3 44 6V36H35Z', '#d39a5a')}${linea('M38 8V34M41.3 8V34', 1.2, CACAO, .6)}</g>` +
    linea('M50 36C61 33 62 50 48 49', 3.4) +
    forma('M10 31H51C52 46 46 57 39 57H22C15 57 9 46 10 31Z', PAPEL) + forma(ovalo(30.5, 31, 20.5, 5), CACAO) +
    forma('M17 33C17 40 20 41 20 37C21 34 22 35 23 34Z', CACAO, 1.2, CACAO) +
    `<path d="${CORAZON}" fill="${ROJO}" transform="translate(22 38) scale(.26)"/>` + linea('M8 60.5H54', 2.6) + vapor(8, 24) + vapor(57, 26),
  feo: () => // una figurita horrorosa con mucha autoestima
    linea('M32 4.5V12M18 14L13 5M46 14L52 7', 2.2) + mancha(32, 4, 2.6, ORO) + mancha(12.5, 4.5, 3, ROJO) + mancha(52.5, 6, 3, ROJO) +
    forma('M31 10C45 9 57 19 55 34C54 50 44 58 33 58C19 58 9 48 10 32C10 20 19 11 31 10Z', '#a8b56a') +
    rayado('M15 42l9 9M15 34l6 6M48 47l-7 7M50 40l-5 5', PINO2, 1.8, .6) +
    forma(ovalo(23, 26, 8.5), PAPEL, 2) + forma(ovalo(43, 28, 5.6), PAPEL, 2) + punto(27.5, 28.5, 2.8) + punto(40, 29.5, 2) +
    linea('M13 15L27 18M38 21L51 17', 2.8) + forma('M33 29C40 34 40 40 33 40C27 40 28 34 33 29Z', RUBOR, 2) +
    forma('M17 43C27 48 39 47 49 42C46 53 23 55 17 43Z', CACAO, 2) + forma('M24 46L25 52L30 46.8Z', PAPEL, 1.2) + forma('M38 46.5L40.5 50L44 44.8Z', PAPEL, 1.2) +
    mancha(16, 37, 1.7, ROJO) + mancha(50, 36, 1.5, ROJO) + linea('M27 58L24 63M39 58L43 62.5', 2.6),
  arbol: () =>
    forma('M27 52H37V61H27Z', CARAMELO) +
    forma('M32 9C35 16 40 20 44 24L39.5 25C43 31 48 35 52 38.5L46 39.5C49 45 54 49 58 52.5C42 57 22 57 6 52.5C10 49 15 45 18 39.5L12 38.5C16 35 21 31 24.5 25L20 24C24 20 29 16 32 9Z', PINO) +
    rayado('M29 20l-5 6M35 20l5 7M22 33l-6 6M30 30l-9 13M40 33l6 7M20 44l-7 7M44 43l7 8M34 44l-3 9', PINO2, 2, .7) +
    linea('M23 27C29 31 36 30 41.5 25.5M16.5 41C27 46 38 44.5 47 38', 1.9, ORO, .6) +
    mancha(29, 24, 2.3, ROJO) + mancha(37, 34.5, 2.6, ROJO) + mancha(25, 36.5, 2.6, ORO) + mancha(43, 48.5, 2.8, ORO) + mancha(18, 50, 2.8, ROJO) + mancha(31, 49.5, 2.7, PAPEL) +
    forma('M32 1L34.3 6.3L40 7L35.7 10.7L37 16.5L32 13.3L27 16.5L28.3 10.7L24 7L29.7 6.3Z', ORO, 1.5),
  'selfi-sol': () =>
    destellos('M8 14L3 11M13 7L10 2M56 14L61 11M51 7L54 2') +
    `<g transform="rotate(-4 32 30)">${forma('M16 6C16 3 18 2 21 2H43C46 2 48 3 48 6V50C48 53 46 54 43 54H21C18 54 16 53 16 50Z', CARBON)}` +
    `${relleno('M19.5 7H44.5V46H19.5Z', '#ffe9b8', 0, 0)}<path d="M19.5 46V38C24 33 29 33 32 38C35 33 40 33 44.5 38V46Z" fill="${ROJO}"/>` +
    `${cara(26, 29, 6.6, ROJO, { boca: 'sonrisa' })}${cara(38.2, 28, 6.6, TOPO, { boca: 'sonrisa' })}${punto(32, 50, 1.7, PAPEL)}</g>` +
    forma('M44 62C38 58 40 47 46 44C51 42 53 46 50 49C55 47 57 52 53 54C56 55 56 59 52 60L50 64H44Z', PIEL, 2),
  angeles: () =>
    forma('M25 34C14 16 5 15 3 19C3 23 6 25 8 26C4 27 5 32 10 33C7 35 9 40 14 40C13 43 19 46 25 42Z', PAPEL) +
    forma('M39 34C50 16 59 15 61 19C61 23 58 25 56 26C60 27 59 32 54 33C57 35 55 40 50 40C51 43 45 46 39 42Z', PAPEL) +
    rayado('M8 21l11 13M12 31l9 5M56 21l-11 13M52 31l-9 5', HIELO, 1.8, .9) +
    forma('M32 31C38 31 41 38 43 45C45 52 47 56 49 60C38 63 26 63 15 60C17 56 19 52 21 45C23 38 26 31 32 31Z', CREMA) +
    linea('M20 53C28 56 36 56 44.5 53', 1.9, ORO, .6) +
    forma(ovalo(32, 23, 9.5), PIEL) + forma('M22 23C21 13 28 11.5 32 11.5C37 11.5 43 14 42 23C39 21 37 18 36 16.5C32 20 27 20 22 23Z', CARAMELO, 1.9) +
    linea('M26.5 25Q28.5 27 30 25M34 25Q36 27 37.8 25', 1.4, CARBON, .4) + linea('M30 29Q32 30.5 34 29', 1.2, CARBON, .4) +
    mancha(25, 28, 1.7, RUBOR) + mancha(39, 28, 1.7, RUBOR) + linea(ovalo(32, 6, 9, 3), 2.4, ORO) + `<path d="${CORAZON}" fill="${ROJO}" transform="translate(24.5 37) scale(.23)"/>`,
  copo: () => {
    let d = '';
    for (let i = 0; i < 6; i++) {
      const a = (i * 60 + 3) * Math.PI / 180, s = Math.sin(a), k = -Math.cos(a), P = (r, l) => `${n(32 + s * r + k * l)} ${n(32 + k * r - s * l)}`;
      d += `M32 32L${P(28, 0)}M${P(21, 6.5)}L${P(14.5, 0)}L${P(21, -6.5)}M${P(27, 4)}L${P(23, 0)}L${P(27, -4)}`;
    }
    return linea(d, 5.6, LINEA) + linea(d, 3, '#a9d2ec', .5) + mancha(32, 32, 4.5, ROJO);
  },
  silueta: () => // el chófer, de perfil, contra una pantalla de Callao
    forma('M3 6C20 4 44 4 61 6C62 20 62 34 61 47C44 49 20 49 3 47C2 34 2 20 3 6Z', '#ffd873', 3) +
    rayado('M9 38L34 11M8 24L20 11M46 40L57 28M44 26L56 13M12 43L22 33', '#fff', 2.6, .85) +
    destellos('M12 53L10 58M52 53L54 58') +
    `<path d="M14 64C14 50 20 44 27 42.5L27.5 38.5C21 36 19 29 21 23C19 21 19.5 18 22 16.5C27 13 36 13 40.5 16.5C42 18 42 20 41.5 21L49 23C50 24.5 49 25.5 47 25.5H41L41.5 28L44 31.5L41.8 32.5L42 34.5L40.8 35.5C41 38 40 39.5 36.5 39.5L36 42.5C44 44 49 50 49.5 64Z" fill="${CARBON}"/>` +
    linea('M22 22.5C28 20.5 35 20.5 41 22', 1.5, ORO, .5),

  // ---- Cartas ----
  salchicha: () => // más largo que un lunes; lleva la mostaza puesta
    linea('M4 38C.5 34 0 29 2.5 25.5', 2.8, CACAO) +
    forma('M6 47V54.5H11V47ZM12.5 47V53.5H17V47Z', CACAO, 1.8) + forma('M42 47V53.5H46.5V47ZM48 47V54.5H53V46Z', CACAO, 1.8) +
    forma('M3.5 43C2.5 37 5 35.5 10 35.5C22 36.5 34 36.5 43 35C46 32 45 26 46.5 22.5C48.5 18 54 17.5 56.5 20.5C57.5 23 59.5 24.5 63 25.3C66 26.5 65.5 31 61.5 31.5C58.5 32 56.5 31.5 55.5 32.5C56 39 55.5 45 53 48C50.5 50 44 49.5 38 49.5H9C5.5 49.5 4 47 3.5 43Z', CARAMELO) +
    rayado('M7.5 46.5C20 48 40 48.5 50 46', CACAO, 1.7, .6) +
    linea('M7 40l3 3.3l3 -4l3 4.2l3 -4l3 4.2l3 -4l3 4.2l3 -4l3 4.2l3 -4l3 4', 2.2, ORO, .5) +
    forma('M44 34.5C47.5 36.5 52 36.5 56 34.5L55.5 39C52 41 47.5 41 43.5 38.5Z', ROJO, 1.7) + forma('M46 39.5L43.5 46L48 46.5L49.5 40.5Z', ROJO, 1.7) +
    forma('M48.5 20C44 19 41 23.5 41.3 30C41.7 34 46 33.7 47.3 29.5C48.2 26.5 50 24 48.5 20Z', CACAO, 1.8) +
    forma(ovalo(54, 23, 2.4), PAPEL, 1) + punto(54.6, 23.4, 1.3) + mancha(64, 26.5, 2.2, CARBON) + linea('M57 29.5Q59.5 30 61.5 29', 1.1, CARBON, .4) +
    destellos('M22 29.5l-1 -5M29 29.5l1.5 -5'),
  gato: () =>
    forma('M9 60C6 41 16 34 32 34C48 34 58 41 55 60Z', CARAMELO) + rayado('M14 44l8 4M12 51l8 3M50 44l-8 4M52 51l-8 3', CARBON, 2.6, .85) +
    forma('M12 26C10 15 10 8 12 4.5C17 6 22 10 25 13C30 11.5 35 11.5 39 13C42 10 47 6 52 4.5C54 8 54 15 52 26C53 39 43 46 32 46C21 46 11 39 12 26Z', CARAMELO) +
    `<path d="M14.5 9.5L15.5 18L21 14ZM49.5 9.5L48.5 18L43 14Z" fill="${RUBOR}"/>` + rayado('M32 13v8M27.5 14v5M36.5 14v5M14 31l6 1M50 31l-6 1', CARBON, 2.5, .9) +
    forma(ovalo(23.5, 28, 5.6), '#dfe58f', 1.9) + forma(ovalo(40.5, 28, 5.6), '#dfe58f', 1.9) + punto(23.5, 28, 3) + punto(40.5, 28, 3) + punto(24.7, 26.7, 1, PAPEL) + punto(41.7, 26.7, 1, PAPEL) +
    `<path d="M29.5 34.5H34.5L32 37.5Z" fill="${ROJO}"/>` + linea('M32 37.5C32 41 28 41 27.5 39M32 37.5C32 41 36 41 36.5 39', 1.5, CARBON, .4) +
    linea('M18 36L5 34M18 39L6 42M46 36L59 34M46 39L58 42', 1.2, LINEA, .5) + forma(ovalo(23, 58, 6, 4), CREMA, 1.9) + forma(ovalo(41, 58, 6, 4), CREMA, 1.9),
  gorro: () =>
    forma('M10 44C10 26 18 8 34 7C45 6.5 54 14 57 30C52 28 49 25 46 23C48 31 50 38 51 44Z', ROJO) +
    rayado('M17 38C18 27 23 17 31 12M25 39C26 30 29 23 34 18M34 39C34 33 35 29 37 25', GRANA, 2.4, .75) + linea('M46 23C43 19 40 17 37 16.5', 1.8) +
    forma(ovalo(57, 35, 6), PAPEL, 2.2) +
    forma('M8 45C5 45 4 48 5.5 50C3.5 53 6 57.5 10 56.5C13 59.5 18 59 20 57C24 59.5 29 59.5 32 57C36 59.5 41 59 43 57C47 59 52 58.5 53 55.5C57 54.5 57 49.5 54 48.5C54 45 51 43 48 44C44 41.5 40 42 37 43.5C33 41 28 41.5 26 43.5C22 41.5 18 42 16 44C13 42.5 9 43 8 45Z', PAPEL) +
    rayado('M12 52q3 2 6 0M26 52q3 2 6 0M41 52q3 2 6 0', TOPO, 1.6, .6),
  castanas: () =>
    vapor(16, 14) + vapor(32, 12.5) + vapor(48, 14) +
    [[21, 25], [43, 25], [32, 20.5], [27, 29], [38, 29.5]].map(([x, y]) =>
      forma(`M${x} ${y - 7}C${x + 6} ${y - 5} ${x + 8.5} ${y} ${x + 6.5} ${y + 5}C${x + 3} ${y + 8} ${x - 3} ${y + 8} ${x - 6.5} ${y + 5}C${x - 8.5} ${y} ${x - 6} ${y - 5} ${x} ${y - 7}Z`, CACAO, 2) +
      `<path d="M${x - 5} ${y + 4}C${x - 2} ${y + 1.5} ${x + 2} ${y + 1.5} ${x + 5} ${y + 4}C${x + 2} ${y + 6.5} ${x - 2} ${y + 6.5} ${x - 5} ${y + 4}Z" fill="#dcb183"/>` + linea(`M${x - 3} ${y - 2}q1 -2 2.5 -2.5`, 1.2, '#dcb183', .4)).join('') +
    forma('M9 30C16 35 22 32 28 35C36 38 46 33 55 30L37 60C35 63.5 30 63.5 28 60Z', PAPEL) + forma('M40 35.5C45 34.5 50 32 55 30L37 60C35 62 33 62.5 31.5 62Z', ROJO, 2) +
    linea('M18 39.5L28 42M21 45L29.5 47', 1.5, TOPO, .6),
  reflejo: () => {
    const a = 'M32 3L38 12H35L41 20.5H36.5L44 30H20L27.5 20.5H23L29 12H26Z';
    return forma(a, PINO, 2.2) + linea('M32 30V34', 3.4, CARAMELO) + mancha(32, 3.5, 2.8, ORO) + mancha(30, 17, 1.7, ROJO) + mancha(36, 25, 1.9, ORO) + mancha(27, 26, 1.9, ROJO) +
      forma('M5 45C5 37 17 34 32 34C48 34 60 38 60 46C60 55 49 62 33 61.5C17 61.5 5 54 5 45Z', '#bcdcef') +
      `<path d="M21 38.5H43.5L37 44.5H41L36 50.5H38L33 58L28 50.5H30L24.5 44.5H28Z" fill="${PINO}" opacity=".8"/>` + mancha(35, 41.5, 1.7, ORO) + mancha(28, 41, 1.7, ROJO) + mancha(33, 57, 2, ORO) +
      linea('M12 45H20M45 48H54M15 51H23M41 55H48', 1.9, PAPEL, .6);
  },
  corazon: () => linea(CORAZON, 7.5, ROJO, 1.3),
  reyes: () =>
    forma('M11 34C6 50 16 62 32 62C48 62 58 50 53 34Z', PAPEL) + rayado('M16 44c1 6 4 10 8 13M24 48c0 5 2 9 4 11M48 44c-1 6 -4 10 -8 13M40 48c0 5 -2 9 -4 11', TOPO, 1.8, .65) +
    forma('M15 24H49C51 35 44 44 32 44C20 44 13 35 15 24Z', PIEL) + punto(25.5, 30.5, 1.8) + punto(38.5, 30.5, 1.8) + mancha(20.5, 36, 2.5, RUBOR) + mancha(43.5, 36, 2.5, RUBOR) +
    forma('M32 38C28 35 21 37 18 42C24 44 29 43.5 32 41.5C35 43.5 40 44 46 42C43 37 36 35 32 38Z', PAPEL, 1.9) + linea('M29.5 46Q32 48.5 34.5 46', 1.7, ROJO, .5) + mancha(32, 35, 2.3, RUBOR) +
    forma('M11 25L7 7L20 15L32 2.5L44 15L57 7L53 25C40 21.5 24 21.5 11 25Z', ORO) + rayado('M14 20l7 -3M26 18l6 -8M40 18l9 -3', '#c98a10', 2, .6) +
    mancha(32, 15, 3, ROJO) + mancha(19.5, 19, 2.1, HIELO) + mancha(44.5, 19, 2.1, PINO) + mancha(7, 6.5, 2.6, ROJO) + mancha(57, 6.5, 2.6, ROJO) + mancha(32, 3, 2.6, ROJO),
  sombras: () =>
    mancha(53, 10, 6, ORO) + linea('M53 1V0M43.5 10H41M46 3.5L44.5 2M46 17L44 19M60.5 17.5L62 19', 2, ORO, .6) +
    `<path d="M33 24C28 32 20 38 14 43C8 44 2 49 4 54C7 59 14 57 17 51C23 45 31 36 39 27ZM45 26C42 35 36 42 31 48C25 49 20 55 23 60C27 64 34 61 35.5 55C41 48 47 38 51 28Z" fill="${NOCHE}"/>` +
    rayado('M8 53L34 29M27 58L46 31', CARBON, 2.4, .6) + linea('M18.5 53.5L28 53', 4.5, NOCHE) +
    forma('M30 14C36 13 40 15 40 26H31C30 22 29 18 30 14Z', ROJO, 1.9) + forma(ovalo(34, 8.5, 5.2), PIEL, 1.9) + forma('M28.5 8C28 0 39 0 39.5 7C36 5.5 32 6 28.5 8Z', ROJO, 1.6) +
    forma('M43 18C49 17 52 20 52.5 29H43C42 25 42 21 43 18Z', CREMA, 1.9) + forma(ovalo(47, 13, 4.8), PIEL, 1.9) + forma('M42 12.5C41.5 5 52 5.5 52 12C49 10.5 45 11 42 12.5Z', TOPO, 1.6),
};

// ---- Interfaz: línea con el color del texto, para que valga sobre blanco y sobre rojo ----
const T = 'currentColor';
const INTERFAZ = {
  camara: () => linea('M8 20C7 17 9 16 12 16H20L24 9H40L44 16H52C56 16 57 18 57 21V48C57 52 55 53 51 53H13C9 53 7 52 7 48Z', 4.2, T) + linea(ovalo(32, 34, 11.5), 4.2, T) + linea('M27 32Q28 28.5 32 28', 3, T) + punto(49, 24, 2.7, T),
  mapa: () => linea('M7 14L23 8L41 15L57 9V49L41 56L23 49L7 55ZM23 8V49M41 15V56', 4, T) + huella(32, 32, 14, .62, T),
  pista: () => linea(ovalo(27, 26, 19), 4.8, T) + linea('M41.5 40.5L57 57', 7, T) + huella(27, 27, -8, 1.05, T),
  check: () => linea('M9 34C15 39 20 45 24 52C31 34 42 20 56 11', 8, T, 1.3),
  candado: () => linea('M12 29C24 27 40 27 52 29C54 38 54 48 51 57C38 59 26 59 13 57C10 48 10 38 12 29ZM20 28C17 2 47 2 44 28', 4.6, T) + huella(32, 43, 0, .9, T),
  cerrar: () => linea('M13 12C25 25 39 38 52 52M51 12C39 24 26 37 12 52', 7, T, 1.3),
  flecha: () => linea('M8 33C22 31 38 31 54 32M38 15C43 22 48 27 55 32C48 37 43 42 39 50', 6.5, T, 1.3),
  mas: () => linea('M32 9C31 24 33 40 32 55M9 32C24 31 40 33 55 32', 7, T, 1.3),
  cambiar: () => linea('M10 27C15 11 38 6 50 20M52 7V21L38 22M54 37C49 53 26 58 14 44M12 57V43L26 42', 5.2, T),
};

const NOMBRES = { ...DIBUJOS, ...INTERFAZ };
export function icono(id) {
  const ui = Object.hasOwn(INTERFAZ, id);
  const dentro = Object.hasOwn(NOMBRES, id) ? NOMBRES[id]() : huella(32, 33, 0, 2.4);
  return `<svg xmlns="http://www.w3.org/2000/svg" class="icono${ui ? ' ui' : ''} icono-${escapar(id)}" viewBox="-2 -2 68 68" width="68" height="68" color="${LINEA}" aria-hidden="true" focusable="false">${dentro}</svg>`;
}
export const dibujo = (id) => (DIBUJOS[id] ? DIBUJOS[id]() : huella(32, 33, 0, 2.4));

// ---- Las gatas ----
const GATAS = {
  zowe: ['zowe.png', 'Zowe, dormida hecha un ovillo', 621, 468],
  mawi: ['mawi.png', 'Mawi, dormida hecha un ovillo', 645, 452],
  juntas: ['juntas.png', 'Zowe y Mawi, dormidas una junto a la otra', 1192, 545],
};
export function gata(quien, { clase = '' } = {}) {
  const q = Object.hasOwn(GATAS, quien) ? quien : 'juntas';
  const [f, alt, w, h] = GATAS[q];
  return `<span class="gata gata-${q}${clase ? ' ' + escapar(clase) : ''}"><img src="${new URL('../img/' + f, import.meta.url).href}" alt="${alt}" width="${w}" height="${h}" draggable="false">` +
    `<span class="zzz" aria-hidden="true"><i>Z</i><i>z</i><i>z</i></span></span>`;
}

// ---- Sello ----
export const LETRA = "'Caveat Brush','Marker Felt','Chalkboard SE','Comic Sans MS',cursive";
export function partir(texto, max) {
  const r = [];
  for (const p of String(texto).trim().split(/\s+/)) {
    if (r.length && (r[r.length - 1] + ' ' + p).length <= max) r[r.length - 1] += ' ' + p; else r.push(p);
  }
  return r;
}
export function sello(texto = 'Conseguida') {
  const t = String(texto || 'Conseguida');
  const lineas = partir(t, t.length <= 14 ? 14 : t.length <= 44 ? 17 : 23);
  const largo = Math.max(...lineas.map((l) => l.length));
  const cuerpo = Math.min(50, 252 / (largo * .5)), alto = Math.round(92 + lineas.length * cuerpo * 1.02), H = alto + 16;
  const r = azar(t.length * 97 + 11), W = 320;
  const marco = (m) => `M${m + 24} ${m + 3}C${W * .4} ${m - 2} ${W * .7} ${m + 4} ${W - m - 22} ${m + 1}C${W - m - 4} ${m + 2} ${W - m} ${m + 10} ${W - m - 1} ${m + 26}C${W - m + 2} ${H * .45} ${W - m - 3} ${H * .7} ${W - m} ${H - m - 24}C${W - m - 1} ${H - m - 6} ${W - m - 9} ${H - m} ${W - m - 26} ${H - m - 1}C${W * .65} ${H - m + 3} ${W * .35} ${H - m - 3} ${m + 25} ${H - m}C${m + 6} ${H - m} ${m} ${H - m - 8} ${m + 1} ${H - m - 26}C${m - 2} ${H * .6} ${m + 3} ${H * .4} ${m} ${m + 25}C${m + 1} ${m + 8} ${m + 7} ${m + 3} ${m + 24} ${m + 3}Z`;
  let motas = '';
  for (let i = 0; i < 170; i++) {
    const x = r() * W, y = r() * H, s = .7 + r() * 1.7;
    motas += `M${n(x)} ${n(y)}l${n(s * 1.6)} ${n(-s * .6)}l${n(s * .5)} ${n(s)}l${n(-s * 1.5)} ${n(s * .6)}Z`;
  }
  const txt = lineas.map((l, i) => `<text x="${W / 2}" y="${n(84 + cuerpo * (.82 + i * 1.02))}" font-family="${LETRA}" font-size="${n(cuerpo)}" text-anchor="middle" fill="${ROJO}" stroke="${ROJO}" stroke-width=".8">${escapar(l)}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="sello" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapar(t)}">` +
    linea(marco(9), 7, ROJO, 1.7) + linea(marco(21), 2.2, ROJO, 1.3) + huella(W / 2, 57, -6, 2.5) + huella(W / 2 - 62, 60, -24, 1.3) + huella(W / 2 + 62, 60, 20, 1.3) +
    txt + `<path d="${motas}" fill="${PAPEL}"/></svg>`;
}

// ---- Fiesta ----
export function fiesta(contenedor = document.body) {
  if (!contenedor || matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) return;
  const capa = document.createElement('div');
  capa.className = 'fiesta';
  capa.setAttribute('aria-hidden', 'true');
  capa.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:60';
  const colores = [ROJO, ROJO, CARAMELO, ORO, RUBOR, TOPO, PINO];
  const W = innerWidth, H = innerHeight, al = (a, b) => a + Math.random() * (b - a);
  const pieza = (dentro, px) => {
    const s = document.createElement('span');
    s.style.cssText = `position:absolute;left:0;top:0;width:${px}px;height:${px}px;will-change:transform,opacity`;
    s.innerHTML = `<svg viewBox="0 0 64 64" width="100%" height="100%">${dentro}</svg>`;
    capa.append(s);
    return s;
  };
  for (let i = 0; i < 42; i++) {
    const c = colores[i % colores.length], px = al(18, 34), k = i % 6;
    const s = pieza(k === 0 ? linea(CORAZON, 9, ROJO, 1.5) : k === 1 ? huella(32, 32, 0, 2.6, c) : k === 2 ? linea('M10 40C18 10 28 60 36 30S50 20 56 34', 8, c, 1.6) : k === 3 ? `<path d="${ovalo(32, 32, 18)}" fill="${c}"/>` : linea('M12 46L50 18', 12, c, 2), px);
    const x0 = W / 2 + al(-50, 50), y0 = H * .52, x1 = al(-10, W), y1 = al(H * .04, H * .5), g = al(-300, 300);
    s.animate([
      { transform: `translate(${x0}px,${y0}px) rotate(0) scale(.3)`, opacity: 0, easing: 'cubic-bezier(.12,.7,.3,1)' },
      { opacity: 1, offset: .06, transform: `translate(${x0 + (x1 - x0) * .25}px,${y0 + (y1 - y0) * .3}px) rotate(${g * .2}deg) scale(1)`, easing: 'cubic-bezier(.12,.7,.3,1)' },
      { transform: `translate(${x1}px,${y1}px) rotate(${g * .7}deg) scale(1)`, opacity: 1, offset: .42, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: `translate(${x1 + al(-40, 40)}px,${H + 40}px) rotate(${g}deg) scale(1)`, opacity: 1 },
    ], { duration: al(1500, 2100), delay: al(0, 140), fill: 'both' });
  }
  // Una gata sonámbula cruza la pantalla dejando huellas.
  for (let i = 0; i < 9; i++) {
    const s = pieza(huella(32, 32, 78 + (i % 2) * 14, 2.7), 34);
    s.style.transform = `translate(${W * (i + .3) / 9}px,${H * .8 - i * 7 + (i % 2) * 24}px)`;
    s.animate([{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 1300, delay: 90 * i, fill: 'both' });
  }
  contenedor.append(capa);
  setTimeout(() => capa.remove(), 2350);
}
