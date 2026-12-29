// El libro: qué páginas tiene, cómo se dibuja cada una (igual en pantalla que en el PDF) y el lector que se hojea.
import { get, actualizar, leerFoto, listarFotos } from './estado.js';
import { retosActivos } from './fotos.js';
import { PARADAS, CARTAS, RETO_CERO, TEXTOS, LIBRO } from './historia.js';
import { gata, icono, fiesta } from './arte.js';
import { svgMapa } from './mapa.js';

// ======== Páginas ========
const hora = (ts) => new Date(ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const esPar = (n) => n % 2 === 0;

// Pagina = { n, lado:'izq'|'der', tipo, leer:{titulo,sub,lineas:[[quien,texto]]}, ...lo que necesite su dibujo }
export async function paginasLibro() {
  const e = get();
  const todas = await listarFotos();
  const fotos = new Map(todas.map((f) => [f.id, f]));
  const fotoDe = (id) => fotos.get(e.asignadas[id]) || fotos.get(e.sellos[id]?.fotoId);
  const esCarta = new Set(CARTAS.map((c) => c.id));
  const entrada = (reto) => {
    const foto = fotoDe(reto.id);
    if (!foto) return null;
    const parada = PARADAS.find((p) => p.retos.some((r) => r.id === reto.id));
    const ts = e.sellos[reto.id]?.ts;
    return {
      id: reto.id, titulo: reto.titulo, pie: reto.pie, valor: reto.valor, juntos: reto.juntos, foto,
      lugar: [parada?.nombre, ts && hora(ts)].filter(Boolean).join(' · '),
    };
  };
  const entradas = retosActivos(e).map(entrada).filter(Boolean);
  const cartas = entradas.filter((x) => esCarta.has(x.id));
  const antes = entradas.find((x) => x.id === 'antes');
  const despues = entradas.find((x) => x.id === 'despues');
  const pareja = antes && despues;
  const retos = [e.sellos[RETO_CERO.id] && entrada(RETO_CERO), ...entradas.filter((x) => !esCarta.has(x.id) && !(pareja && x === despues))].filter(Boolean);

  const paginas = [];
  const poner = (tipo, datos = {}) => {
    const n = paginas.length + 1;
    paginas.push({ n, lado: esPar(n) ? 'izq' : 'der', tipo, leer: {}, ...datos });
  };
  const deReto = (x) => ({ ...x, leer: { titulo: x.titulo, sub: x.lugar, lineas: Object.entries(x.pie) } });

  poner('cubierta', { leer: { titulo: `${LIBRO.titulo}, ${LIBRO.subtitulo}` } });
  poner('prologo', { leer: { lineas: [['', LIBRO.prologo]] } });
  poner('mapa', { saltadas: e.saltadas, leer: { titulo: 'El recorrido', lineas: [['', LIBRO.mapa]] } });

  // Se turnan las composiciones que admite la proporción de cada foto.
  const vueltas = { h: 0, v: 0, c: 0 };
  let ultima = '';
  for (const x of retos) {
    const r = proporcion(x.foto);
    const clase = r >= 1.2 ? 'h' : r <= 0.8 ? 'v' : 'c';
    const lista = { h: ['sangre', 'celo', 'nota', 'marco'], v: ['sangre', 'nota', 'celo', 'marco'], c: ['celo', 'marco', 'nota'] }[clase];
    if (lista[vueltas[clase] % lista.length] === ultima) vueltas[clase]++;
    ultima = lista[vueltas[clase]++ % lista.length];
    poner('reto', { ...deReto(x), comp: ultima });
  }

  // Las páginas de respiro hacen que «antes y después» quede enfrentado y que el total sea par.
  if (pareja && esPar(paginas.length + cartas.length)) {
    poner('respiro', cartas.length
      ? { gata: 'mawi', titulo: TEXTOS.cartas.titulo, leer: { titulo: TEXTOS.cartas.titulo } } : { gata: 'mawi' });
  }
  for (const x of cartas) poner('carta', deReto(x));
  if (pareja) {
    poner('comparacion', { ...antes, frase: LIBRO.antesDespues, leer: { titulo: antes.titulo, sub: antes.lugar, lineas: [['', LIBRO.antesDespues]] } });
    poner('comparacion', deReto(despues));
  }

  const puestas = new Set([...entradas, ...retos].map((x) => x.foto.id));
  const sobran = todas.filter((f) => f.tipo === 'camara' && !puestas.has(f.id) && !(e.fuera || []).includes(f.id));
  const hojas = Math.ceil(sobran.length / 4);
  const portadilla = !esPar(paginas.length + hojas);
  if (portadilla) {
    poner('respiro', hojas
      ? { gata: 'juntas', titulo: LIBRO.descartes, leer: { lineas: [['', LIBRO.descartes]] } } : { gata: 'juntas' });
  }
  for (let i = 0, de = 0; i < hojas; i++) {
    const cuantas = Math.ceil((sobran.length - de) / (hojas - i));
    const frase = i === 0 && !portadilla ? LIBRO.descartes : '';
    poner('descartes', { fotos: sobran.slice(de, de += cuantas), frase, leer: { lineas: frase ? [['', frase]] : [] } });
  }
  poner('cierre', { leer: { sub: LIBRO.firma, lineas: [['', LIBRO.cierre]] } });
  poner('contra', { leer: { lineas: [['', LIBRO.contra]] } });
  return paginas;
}

const proporcion = (f) => (f.ancho && f.alto ? f.ancho / f.alto : 1.5);

// ======== Dibujo ========
// Se dibuja en décimas de milímetro: la página con sangrado mide 2160 y el corte está a 30 del borde.
const L = 2160;
const FUERA = 120; // margen exterior: 9 mm del corte
const LOMO = 180; // margen del lado que se cose
const C = { papel: '#fffdfa', rojo: '#f50a0a', linea: '#4a2c17', caramelo: '#b9824b', crema: '#f4e3d0', topo: '#7d6e67', rubor: '#f58a80' };
const MANO = '"Caveat Brush", "Marker Felt", "Chalkboard SE", "Comic Sans MS", cursive';
const LETRA = '"Nunito", ui-rounded, system-ui, -apple-system, sans-serif';
const mano = (t) => `400 ${t}px ${MANO}`;
const fina = (t) => `700 ${t}px ${LETRA}`;
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

const azar = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Si la hoja de estilos de las letras aún no ha llegado, se espera un poco; sin red, valen las del sistema.
let fuentesListas = false;
async function cargarFuentes() {
  if (fuentesListas || !document.fonts?.load) return;
  const intento = async () => {
    for (let i = 0; i < 8; i++) {
      const r = await Promise.all([mano(40), fina(40)].map((f) => document.fonts.load(f, 'Añ¿?').catch(() => [])));
      if (r.every((x) => x.length)) { fuentesListas = true; return; }
      await espera(250);
    }
  };
  await Promise.race([intento(), espera(3500)]);
}

// ---- Cera ----
const tintas = new Map();
function cera(ctx, color) {
  if (!tintas.has(color)) {
    const t = document.createElement('canvas');
    t.width = t.height = 320;
    const c = t.getContext('2d');
    c.fillStyle = color;
    c.fillRect(0, 0, 320, 320);
    c.globalCompositeOperation = 'destination-out';
    const r = azar(11);
    for (let i = 0; i < 1500; i++) {
      c.globalAlpha = 0.25 + r() * 0.6;
      c.beginPath();
      c.ellipse(r() * 320, r() * 320, 0.7 + r() * 2, 0.5 + r() * 1.1, -0.7, 0, 7);
      c.fill();
    }
    tintas.set(color, t);
  }
  return ctx.createPattern(tintas.get(color), 'repeat');
}

function trazo(ctx, puntos, ancho, color, r) {
  ctx.save();
  ctx.strokeStyle = cera(ctx, color);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [grosor, baile] of [[1, 0.22], [0.6, 0.6]]) {
    ctx.lineWidth = ancho * grosor;
    ctx.beginPath();
    let antes = null;
    for (const [x, y] of puntos) {
      const pasos = antes ? Math.max(1, Math.round(Math.hypot(x - antes[0], y - antes[1]) / 45)) : 1;
      for (let i = 1; i <= pasos; i++) {
        const k = i / pasos;
        const px = (antes ? antes[0] + (x - antes[0]) * k : x) + (r() - 0.5) * ancho * baile;
        const py = (antes ? antes[1] + (y - antes[1]) * k : y) + (r() - 0.5) * ancho * baile;
        if (antes) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      antes = [x, y];
    }
    ctx.stroke();
  }
  ctx.restore();
}

function marcoCera(ctx, x, y, w, h, ancho, color, r) {
  const s = () => r() * 14;
  trazo(ctx, [[x - s(), y], [x + w + s(), y]], ancho, color, r);
  trazo(ctx, [[x + w, y - s()], [x + w, y + h + s()]], ancho, color, r);
  trazo(ctx, [[x + w + s(), y + h], [x - s(), y + h]], ancho, color, r);
  trazo(ctx, [[x, y + h + s()], [x, y - s()]], ancho, color, r);
}

function huella(ctx, x, y, tam, giro, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(giro);
  ctx.scale(tam / 100, tam / 100);
  ctx.fillStyle = cera(ctx, color);
  for (const [a, b, rx, ry, g] of [[0, 18, 29, 23, 0], [-36, -12, 11, 15, -0.4], [-13, -32, 12, 17, -0.1], [13, -32, 12, 17, 0.1], [36, -12, 11, 15, 0.4]]) {
    ctx.beginPath();
    ctx.ellipse(a, b, rx, ry, g, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

function corazon(ctx, x, y, tam, r, lleno = false) {
  const p = [];
  for (let t = 0; t <= 40; t++) {
    const a = (t / 40) * Math.PI * 2;
    p.push([x + (tam / 34) * 16 * Math.sin(a) ** 3, y - (tam / 34) * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]);
  }
  if (lleno) {
    ctx.fillStyle = cera(ctx, C.rojo);
    ctx.beginPath();
    p.forEach(([a, b]) => ctx.lineTo(a, b));
    ctx.fill();
  }
  trazo(ctx, p, tam * 0.13, C.rojo, r);
}

function ronquido(ctx, x, y, tam) {
  ctx.save();
  ctx.fillStyle = C.linea;
  ctx.textAlign = 'center';
  [[0, 0, 0.7, -0.2], [0.55, -0.62, 1, 0.1], [1.3, -1.35, 0.8, 0.25]].forEach(([a, b, k, g]) => {
    ctx.save();
    ctx.translate(x + a * tam, y + b * tam);
    ctx.rotate(g);
    ctx.font = mano(tam * k);
    ctx.fillText('z', 0, 0);
    ctx.restore();
  });
  ctx.restore();
}

// ---- Letras ----
function partir(ctx, texto, ancho) {
  const lineas = [];
  for (const palabra of String(texto).split(/\s+/)) {
    const junta = lineas.length ? `${lineas.at(-1)} ${palabra}` : palabra;
    if (lineas.length && ctx.measureText(junta).width <= ancho) lineas[lineas.length - 1] = junta;
    else lineas.push(palabra);
  }
  return lineas;
}
// La letra más grande con la que el texto cabe en ese ancho y ese número de líneas, repartidas sin palabras viudas.
function ajustar(ctx, texto, ancho, tam, maxLineas = 1, fuente = mano) {
  for (let t = tam; ; t *= 0.96) {
    ctx.font = fuente(t);
    const lineas = partir(ctx, texto, ancho);
    const cabe = lineas.length <= maxLineas && lineas.every((l) => ctx.measureText(l).width <= ancho);
    if (!cabe && t > 26) continue;
    for (let a = ancho * 0.96; lineas.length > 1 && a > ancho * 0.5; a *= 0.96) {
      const otras = partir(ctx, texto, a);
      if (otras.length > lineas.length || otras.some((l) => ctx.measureText(l).width > a)) break;
      lineas.splice(0, lineas.length, ...otras);
    }
    return { t, lineas };
  }
}

function letrasCera(ctx, texto, x, y, t, { color = C.rojo, alinear = 'left', grosor = 0.035, baile = 0, r = azar(3) } = {}) {
  ctx.save();
  ctx.font = mano(t);
  ctx.textAlign = 'left';
  ctx.fillStyle = ctx.strokeStyle = cera(ctx, color);
  ctx.lineJoin = 'round';
  ctx.lineWidth = t * grosor;
  const ancho = ctx.measureText(texto).width;
  let x0 = alinear === 'center' ? x - ancho / 2 : alinear === 'right' ? x - ancho : x;
  const poner = (s, a, b) => { ctx.strokeText(s, a, b); ctx.fillText(s, a, b); };
  if (!baile) poner(texto, x0, y);
  else {
    for (const letra of texto) {
      const w = ctx.measureText(letra).width;
      ctx.save();
      ctx.translate(x0 + w / 2, y + (r() - 0.5) * t * 0.09 * baile);
      ctx.rotate((r() - 0.5) * 0.16 * baile);
      poner(letra, -w / 2, 0);
      ctx.restore();
      x0 += w;
    }
  }
  ctx.restore();
}

function parrafo(ctx, lineas, x, y, t, { fuente = mano, color = C.linea, alinear = 'left', alto = 1.12 } = {}) {
  ctx.font = fuente(t);
  ctx.fillStyle = color;
  ctx.textAlign = alinear;
  lineas.forEach((l, i) => ctx.fillText(l, x, y + t * 0.8 + i * t * alto));
  ctx.textAlign = 'left';
  return lineas.length * t * alto;
}

// ---- Imágenes ----
async function cargarImagen(src) {
  const img = new Image();
  img.src = src;
  await (img.decode ? img.decode().catch(() => new Promise((ok, mal) => {
    if (img.complete && img.naturalWidth) ok(); else { img.onload = ok; img.onerror = mal; }
  })) : new Promise((ok, mal) => { img.onload = ok; img.onerror = mal; }));
  return img;
}
const fijas = new Map();
const fija = (nombre) => {
  if (!fijas.has(nombre)) {
    const p = cargarImagen(new URL(`../img/${nombre}.png`, import.meta.url).href);
    p.catch(() => fijas.delete(nombre)); // sin red ahora, quizá luego sí
    fijas.set(nombre, p);
  }
  return fijas.get(nombre).catch(() => null);
};
async function dibujarSvg(ctx, svg, x, y, w, h) {
  let img;
  try { img = await cargarImagen(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`); } catch { return; }
  ctx.drawImage(img, x, y, w, h);
}

// Una foto ya descodificada. Siempre hay que soltarla: en un iPhone cada una ocupa cerca de 100 MB.
async function abrirFoto(ref) {
  const guardada = await leerFoto(ref.id).catch(() => null);
  if (guardada?.blob) {
    try {
      const b = await createImageBitmap(guardada.blob, { imageOrientation: 'from-image' });
      if (b.width && b.height) return { fuente: b, ancho: b.width, alto: b.height, soltar: () => b.close() };
    } catch {}
    const url = URL.createObjectURL(guardada.blob);
    try {
      const img = await cargarImagen(url);
      return { fuente: img, ancho: img.naturalWidth, alto: img.naturalHeight, soltar: () => { img.src = ''; URL.revokeObjectURL(url); } };
    } catch { URL.revokeObjectURL(url); }
  }
  try {
    const img = await cargarImagen(ref.mini);
    return { fuente: img, ancho: img.naturalWidth, alto: img.naturalHeight, soltar() {} };
  } catch { return null; }
}
// Llena la caja recortando lo justo; el recorte tira un poco hacia arriba, donde suelen estar las caras.
async function ponerFoto(ctx, ref, x, y, w, h) {
  const f = await abrirFoto(ref);
  if (!f) {
    ctx.fillStyle = C.crema;
    ctx.fillRect(x, y, w, h);
    huella(ctx, x + w / 2, y + h / 2, Math.min(w, h) * 0.3, 0, C.caramelo);
    return;
  }
  try {
    const k = Math.max(w / f.ancho, h / f.alto);
    const sw = Math.min(f.ancho, w / k);
    const sh = Math.min(f.alto, h / k);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(f.fuente, (f.ancho - sw) / 2, (f.alto - sh) * 0.42, sw, sh, x, y, w, h);
  } finally { f.soltar(); }
}
const encajar = (ref, w, h) => {
  const r = proporcion(ref);
  return r > w / h ? [w, w / r] : [h * r, h];
};

function celo(ctx, x, y, w, giro, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(giro);
  const h = 78;
  ctx.fillStyle = 'rgba(233,196,146,.74)';
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, -h / 2);
  for (let i = 1; i <= 6; i++) ctx.lineTo(w / 2 + (i % 2 ? -10 : 0) - r() * 4, -h / 2 + (h * i) / 6);
  ctx.lineTo(-w / 2, h / 2);
  for (let i = 5; i > 0; i--) ctx.lineTo(-w / 2 + (i % 2 ? 10 : 0) + r() * 4, -h / 2 + (h * i) / 6);
  ctx.fill();
  ctx.restore();
}

// Copia de papel con borde blanco, girada, con su celo. (cx, cy) es el centro; w y h, el tamaño de la foto.
async function pegada(ctx, ref, cx, cy, w, h, giro, r, { borde = 34, cintas = 'esquinas' } = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(giro);
  const a = w / 2 + borde;
  const b = h / 2 + borde;
  ctx.fillStyle = 'rgba(74,44,23,.13)';
  ctx.fillRect(-a + 10, -b + 14, a * 2, b * 2);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-a, -b, a * 2, b * 2);
  ctx.strokeStyle = 'rgba(74,44,23,.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(-a, -b, a * 2, b * 2);
  await ponerFoto(ctx, ref, -w / 2, -h / 2, w, h);
  if (cintas === 'esquinas') {
    celo(ctx, -a + 26, -b + 26, 250, -0.72, r);
    celo(ctx, a - 26, -b + 26, 250, 0.7, r);
  } else celo(ctx, (r() - 0.5) * w * 0.3, -b + 6, 280, (r() - 0.5) * 0.16, r);
  ctx.restore();
}

async function ponerGata(ctx, quien, x, y, w, { zeta = true } = {}) {
  const img = await fija(quien);
  if (!img) return;
  const h = (w * img.naturalHeight) / img.naturalWidth;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, x, y, w, h);
  if (zeta && quien === 'mawi') ronquido(ctx, x + w * 0.42, y - w * 0.03, w * 0.13); // el dibujo de las dos ya trae lo suyo
}
const ALTO = { zowe: 468 / 621, mawi: 452 / 645, juntas: 545 / 1192 };

// ---- Textos de cada reto ----
function medirComentario(ctx, quien, texto, w, t) {
  const encima = w < 740; // en una columna estrecha, la gata va encima de su frase
  const gw = encima ? Math.min(250, w * 0.55) : 210;
  const gh = gw * ALTO[quien];
  ctx.font = mano(t);
  const lineas = partir(ctx, texto, encima ? w : w - gw - 30);
  const tl = lineas.length * t * 1.08;
  return { quien, encima, gw, gh, lineas, t, alto: encima ? gh + 12 + tl : Math.max(gh, tl) };
}
async function ponerComentario(ctx, m, x, y) {
  await ponerGata(ctx, m.quien, x, y + (m.encima ? 0 : Math.max(0, (m.alto - m.gh) / 2)), m.gw, { zeta: false });
  const tl = m.lineas.length * m.t * 1.08;
  parrafo(ctx, m.lineas, m.encima ? x : x + m.gw + 30, m.encima ? y + m.gh + 12 : y + (m.alto - tl) / 2, m.t, { alto: 1.08 });
}
const pies = (p) => ['zowe', 'mawi'].filter((q) => p.pie?.[q]).map((q) => [q, p.pie[q]]);

// Todo en una columna: título, lugar y hora, y lo que opinan las gatas.
async function columna(ctx, p, x, y, w, h, { conTitulo = true, centrada = true } = {}) {
  let titulo, lugar, notas, total, k = 1;
  for (; ; k -= 0.04) {
    titulo = conTitulo ? ajustar(ctx, p.titulo, w, 150 * k, 4) : null;
    lugar = conTitulo && p.lugar ? ajustar(ctx, p.lugar, w, 46 * Math.max(k, 0.84), 3, fina) : null;
    notas = pies(p).map(([q, t]) => medirComentario(ctx, q, t, w, 82 * k));
    total = (titulo ? titulo.lineas.length * titulo.t * 0.95 : 0) + (lugar ? 26 + lugar.lineas.length * lugar.t * 1.2 : 0)
      + notas.reduce((s, n) => s + n.alto, 0) + notas.length * 64 * k;
    if (total <= h || k < 0.56) break;
  }
  let yy = y + (centrada ? Math.max(0, (h - total) / 2) : 0);
  if (titulo) {
    titulo.lineas.forEach((l, i) => letrasCera(ctx, l, x, yy + titulo.t * (0.74 + i * 0.95), titulo.t));
    yy += titulo.lineas.length * titulo.t * 0.95;
  }
  if (lugar) yy += 26 + parrafo(ctx, lugar.lineas, x, yy + 26, lugar.t, { fuente: fina, color: C.topo, alto: 1.2 });
  for (const n of notas) {
    yy += 64 * k;
    await ponerComentario(ctx, n, x, yy);
    yy += n.alto;
  }
}

// Lo mismo a lo ancho: título y hora arriba, las dos opiniones una junto a la otra.
async function banda(ctx, p, x, y, w, h, { conTitulo = true } = {}) {
  const m = (w - 70) / 2;
  let titulo, notas, cabeza, total, k = 1;
  for (; ; k -= 0.04) {
    titulo = conTitulo ? ajustar(ctx, p.titulo, w, 170 * k, 1) : null;
    cabeza = titulo ? titulo.t * 0.98 + (p.lugar ? 62 : 0) + 44 * k : 0;
    notas = pies(p).map(([q, t]) => medirComentario(ctx, q, t, m, 86 * k));
    total = cabeza + Math.max(0, ...notas.map((n) => n.alto));
    if (total <= h || k < 0.52) break;
  }
  let yy = y + Math.max(0, (h - total) / 2);
  if (titulo) {
    letrasCera(ctx, titulo.lineas[0], x, yy + titulo.t * 0.74, titulo.t);
    if (p.lugar) parrafo(ctx, ajustar(ctx, p.lugar, w, 46, 1, fina).lineas, x, yy + titulo.t * 0.98 + 6, 46, { fuente: fina, color: C.topo });
    yy += cabeza;
  }
  const alto = Math.max(0, ...notas.map((n) => n.alto));
  for (const [i, n] of notas.entries()) await ponerComentario(ctx, n, x + i * (m + 70), yy + (alto - n.alto) / 2);
}

// ---- Composiciones ----
const margenes = (p) => (p.lado === 'izq' ? [FUERA, L - LOMO] : [LOMO, L - FUERA]);
const vertical = (p) => proporcion(p.foto) <= 0.8;

const COMP = {
  // La foto llega hasta el borde del papel por tres lados. Sin apenas recorte: el resto de la página es para el texto.
  async sangre(ctx, p, r) {
    const [x0, x1] = margenes(p);
    const f = proporcion(p.foto);
    if (vertical(p)) {
      const w = Math.min(L * f, 1500);
      const izq = p.lado === 'izq';
      await ponerFoto(ctx, p.foto, izq ? L - w : 0, 0, w, L); // pegada al lomo; el texto, por fuera
      trazo(ctx, [[izq ? L - w : w, -20], [izq ? L - w : w, L + 20]], 15, C.linea, r);
      await columna(ctx, p, izq ? x0 : w + 70, 150, izq ? L - w - 70 - x0 : x1 - w - 70, L - 300);
    } else {
      const h = Math.min(L / f, 1500);
      await ponerFoto(ctx, p.foto, 0, 0, L, h);
      trazo(ctx, [[-20, h], [L + 20, h]], 15, C.linea, r);
      await banda(ctx, p, x0, h + 50, x1 - x0, L - FUERA - h - 60);
    }
  },
  async celo(ctx, p, r) {
    const [x0, x1] = margenes(p);
    const giro = (p.n % 4 < 2 ? 1 : -1) * 0.024;
    if (vertical(p)) {
      const [w, h] = encajar(p.foto, 1120, 1620);
      const izq = p.lado === 'izq'; // la foto, por fuera
      await pegada(ctx, p.foto, izq ? x0 + 50 + w / 2 : x1 - 50 - w / 2, L / 2, w, h, giro, r);
      const libre = x1 - x0 - w - 100 - 100;
      await columna(ctx, p, izq ? x1 - libre : x0, 180, libre, L - 360);
    } else {
      const m = (x0 + x1) / 2;
      const t = ajustar(ctx, p.titulo, x1 - x0, 210);
      letrasCera(ctx, t.lineas[0], m, 150 + t.t * 0.72, t.t, { alinear: 'center' });
      if (p.lugar) parrafo(ctx, [p.lugar], m, 156 + t.t * 0.98, 46, { fuente: fina, color: C.topo, alinear: 'center' });
      const arriba = 270 + t.t * 0.92;
      const [w, h] = encajar(p.foto, 1620, 1130);
      await pegada(ctx, p.foto, m, arriba + h / 2 + 34, w, h, giro, r);
      const y = arriba + h + 130;
      await banda(ctx, p, x0, y, x1 - x0, L - FUERA - y, { conTitulo: false });
    }
  },
  // La foto grande arriba y, montada sobre su esquina, una nota de papel con lo que dicen las gatas.
  async nota(ctx, p, r) {
    const [x0, x1] = margenes(p);
    const izq = p.lado === 'izq';
    const v = vertical(p);
    const f = proporcion(p.foto);
    let caja;
    if (v) {
      const w = Math.min(1240, (L - 260) * f);
      const h = w / f;
      const x = izq ? 0 : L - w; // sale por el borde de fuera
      await ponerFoto(ctx, p.foto, x, 0, w, h);
      marcoCera(ctx, izq ? -30 : x, -30, w + 30, h + 30, 13, C.linea, r);
      const xt = izq ? w + 70 : LOMO;
      const ancho = L - LOMO - w - 70;
      const t = ajustar(ctx, p.titulo, ancho, 170, 4);
      t.lineas.forEach((l, i) => letrasCera(ctx, l, xt, 190 + t.t * (0.74 + i * 0.95), t.t));
      let y = 190 + t.lineas.length * t.t * 0.95 + 26;
      if (p.lugar) {
        const l = ajustar(ctx, p.lugar, ancho, 46, 3, fina);
        y += parrafo(ctx, l.lineas, xt, y, l.t, { fuente: fina, color: C.topo, alto: 1.2 });
      }
      for (let i = 0, n = Math.floor((w - 160) / 190); i < n; i++) {
        huella(ctx, x + 140 + i * 190, (h + L - 30) / 2 + (i % 2 ? 42 : -42), 84, izq ? 1.5 : -1.5, i % 2 ? C.caramelo : C.topo);
      }
      caja = { w: ancho + 90, x: izq ? w - 50 : LOMO - 30, y: y + 90, h: L - 170 - y - 90 }; // pisa la foto 5 mm
    } else {
      const w = L - LOMO;
      const h = Math.min(w / f, 1380);
      await ponerFoto(ctx, p.foto, izq ? 0 : L - w, 0, w, h);
      marcoCera(ctx, izq ? -30 : L - w, -30, w + 30, h + 30, 13, C.linea, r);
      const ancho = 640;
      const xt = izq ? x0 : x1;
      const t = ajustar(ctx, p.titulo, ancho, 170, 3);
      const l = p.lugar ? ajustar(ctx, p.lugar, ancho, 46, 2, fina) : null;
      const alto = t.lineas.length * t.t * 0.95 + (l ? 24 + l.lineas.length * 56 : 0);
      let y = h + 40 + (L - FUERA - h - 40 - alto) / 2;
      t.lineas.forEach((s, i) => letrasCera(ctx, s, xt, y + t.t * (0.74 + i * 0.95), t.t, { alinear: izq ? 'left' : 'right' }));
      y += t.lineas.length * t.t * 0.95 + 24;
      if (l) parrafo(ctx, l.lineas, xt, y, l.t, { fuente: fina, color: C.topo, alto: 1.2, alinear: izq ? 'left' : 'right' });
      const ww = x1 - x0 - ancho - 60;
      caja = { w: ww, x: izq ? x1 - ww : x0, y: h - 60, h: L - FUERA - 20 - h + 60 };
    }
    // El papel se ajusta a lo que ocupa el texto.
    const dentro = caja.w - 110;
    let notas, alto;
    for (let t = 84; ; t -= 2) {
      notas = pies(p).map(([q, s]) => medirComentario(ctx, q, s, dentro, t));
      alto = notas.reduce((s, n) => s + n.alto, 0) + (notas.length - 1) * 44 + 130;
      if (alto <= caja.h || t < 42) break;
    }
    const y = caja.y + Math.max(0, (caja.h - alto) / 2) * 0.6;
    ctx.save();
    ctx.translate(caja.x + caja.w / 2, y + alto / 2);
    ctx.rotate((izq ? 1 : -1) * 0.018);
    ctx.translate(-caja.w / 2, -alto / 2);
    ctx.fillStyle = 'rgba(74,44,23,.14)';
    ctx.fillRect(10, 14, caja.w, alto);
    ctx.fillStyle = '#fbf1e4';
    ctx.fillRect(0, 0, caja.w, alto);
    marcoCera(ctx, 0, 0, caja.w, alto, 8, C.caramelo, r);
    let yy = 72;
    for (const n of notas) { await ponerComentario(ctx, n, 55, yy); yy += n.alto + 44; }
    celo(ctx, caja.w / 2, 4, 240, -0.05, r);
    ctx.restore();
  },
  // Marco pintado a cera y una gata dormida encima de la foto.
  async marco(ctx, p, r) {
    const [x0, x1] = margenes(p);
    const izq = p.lado === 'izq';
    const quien = esPar(p.n >> 1) ? 'juntas' : 'mawi'; // Zowe sola, en grande, enseña el corte del dibujo
    if (vertical(p)) {
      const [w, h] = encajar(p.foto, 1130, 1480);
      const x = izq ? x0 + 20 : x1 - 20 - w;
      const y = L - FUERA - 40 - h;
      await ponerFoto(ctx, p.foto, x, y, w, h);
      marcoCera(ctx, x - 12, y - 12, w + 24, h + 24, 24, C.rojo, r);
      const gw = quien === 'juntas' ? w * 0.72 : Math.min(500, w * 0.56);
      await ponerGata(ctx, quien, izq ? x + 50 : x + w - gw - 50, y - gw * ALTO[quien] + 22, gw);
      const libre = x1 - x0 - w - 100;
      await columna(ctx, p, izq ? x1 - libre : x0, 200, libre, L - 400);
    } else {
      const [w, h] = encajar(p.foto, x1 - x0 - 30, 1240);
      const x = (x0 + x1 - w) / 2;
      const y = 480;
      await ponerFoto(ctx, p.foto, x, y, w, h);
      marcoCera(ctx, x - 12, y - 12, w + 24, h + 24, 24, C.rojo, r);
      const gw = quien === 'juntas' ? 660 : 450;
      await ponerGata(ctx, quien, izq ? x1 - gw - 60 : x0 + 60, y - gw * ALTO[quien] + 22, gw);
      const libre = x1 - x0 - gw - 170;
      let t = ajustar(ctx, p.titulo, libre, 180);
      if (t.t < 132) t = ajustar(ctx, p.titulo, libre, 132, 2); // dos líneas más grandes se saldrían por arriba
      const xt = izq ? x0 : x1;
      const alto = t.lineas.length * t.t * 0.92 + 70;
      const yt = y - 40 - alto;
      t.lineas.forEach((l, i) => letrasCera(ctx, l, xt, yt + t.t * (0.74 + i * 0.92), t.t, { alinear: izq ? 'left' : 'right' }));
      if (p.lugar) parrafo(ctx, [p.lugar], xt, yt + alto - 58, 46, { fuente: fina, color: C.topo, alinear: izq ? 'left' : 'right' });
      await banda(ctx, p, x0, y + h + 60, x1 - x0, L - FUERA - y - h - 60, { conTitulo: false });
    }
  },
};

const DIBUJOS = {
  async cubierta(ctx, p, r) {
    const m = L / 2;
    const [a, ...b] = LIBRO.titulo.split(/\s+(?=\S+$)/);
    [a, ...b].forEach((linea, i) => {
      const t = ajustar(ctx, linea, 1640, i ? 420 : 430).t;
      letrasCera(ctx, linea, m, 520 + i * 370, t, { alinear: 'center', baile: 1, grosor: 0.05, r });
    });
    const s = ajustar(ctx, LIBRO.subtitulo, 1400, 128);
    parrafo(ctx, s.lineas, m, 985, s.t, { alinear: 'center' });
    await ponerGata(ctx, 'juntas', m - 880, 1210, 1760);
  },
  async prologo(ctx, p, r) {
    const [x0, x1] = margenes(p);
    const w = x1 - x0 - 220;
    const t = ajustar(ctx, LIBRO.prologo, w, 116, 9);
    const alto = t.lineas.length * t.t * 1.2;
    const y = 200 + Math.max(0, (1060 - alto) / 2);
    parrafo(ctx, t.lineas, x0 + 110, y, t.t, { alto: 1.2 });
    trazo(ctx, [[x0 + 40, y + 10], [x0 + 48, y + alto - 40]], 18, C.rojo, r);
    await ponerGata(ctx, 'mawi', (x0 + x1) / 2 - 430, 1420, 860);
  },
  async mapa(ctx, p) {
    const [x0, x1] = margenes(p);
    const m = (x0 + x1) / 2;
    letrasCera(ctx, 'El recorrido', m, 330, 210, { alinear: 'center' });
    const w = x1 - x0;
    const h = (w * 520) / 680;
    // `saltadas` no se pasa: en el libro el paseo está entero.
    await dibujarSvg(ctx, svgMapa({ paradas: PARADAS, actual: null, hechas: PARADAS.map((x) => x.id), saltadas: [], reveladas: PARADAS.map((x) => x.id), completo: true }), x0, 410, w, h);
    const t = ajustar(ctx, LIBRO.mapa, w - 160, 86, 3);
    parrafo(ctx, t.lineas, m, 1800, t.t, { alinear: 'center' });
  },
  async reto(ctx, p, r) { await COMP[p.comp](ctx, p, r); },
  // Encargos sueltos: como cromos, con su marco rojo y tantos corazones como puntos.
  async carta(ctx, p, r) {
    const [x0, x1] = margenes(p);
    const y0 = 150;
    const w = x1 - x0;
    const h = L - 300;
    ctx.fillStyle = '#fdf4e9';
    ctx.fillRect(x0, y0, w, h);
    marcoCera(ctx, x0, y0, w, h, 26, C.rojo, r);
    marcoCera(ctx, x0 + 42, y0 + 42, w - 84, h - 84, 7, C.caramelo, r);
    await dibujarSvg(ctx, icono(p.id), x0 + 85, y0 + 80, 210, 210);
    for (let i = 0; i < (p.valor || 1); i++) corazon(ctx, x1 - 150 - i * 125, y0 + 185, 92, r, true);
    const lado = 320; // hueco del icono
    const derecha = 110 + (p.valor || 1) * 125;
    let t = ajustar(ctx, p.titulo, w - lado - derecha, 170);
    if (t.t < 118) t = ajustar(ctx, p.titulo, w - lado - derecha, 118, 2);
    const alto = t.lineas.length * t.t * 0.92;
    const yt = y0 + 185 - (alto + 60) / 2;
    t.lineas.forEach((l, i) => letrasCera(ctx, l, x0 + lado, yt + t.t * (0.74 + i * 0.92), t.t));
    if (p.lugar) parrafo(ctx, [p.lugar], x0 + lado, yt + alto + 16, 46, { fuente: fina, color: C.topo });
    const arriba = y0 + 350;
    if (vertical(p)) {
      const [fw, fh] = encajar(p.foto, 1020, h - 450);
      const x = x0 + 100;
      const y = arriba + (h - 440 - fh) / 2;
      await ponerFoto(ctx, p.foto, x, y, fw, fh);
      marcoCera(ctx, x, y, fw, fh, 14, C.linea, r);
      await columna(ctx, p, x + fw + 70, arriba, w - fw - 260, h - 440, { conTitulo: false });
    } else {
      const [fw, fh] = encajar(p.foto, w - 200, 1060);
      const x = x0 + (w - fw) / 2;
      await ponerFoto(ctx, p.foto, x, arriba, fw, fh);
      marcoCera(ctx, x, arriba, fw, fh, 14, C.linea, r);
      const y = arriba + fh + 40;
      await banda(ctx, p, x0 + 100, y, w - 200, y0 + h - 75 - y, { conTitulo: false });
    }
  },
  async comparacion(ctx, p, r) {
    const [x0, x1] = margenes(p);
    const m = (x0 + x1) / 2;
    const t = ajustar(ctx, p.titulo, x1 - x0, 230);
    letrasCera(ctx, t.lineas[0], m, 310, t.t, { alinear: 'center' });
    if (p.lugar) parrafo(ctx, [p.lugar], m, 382, 46, { fuente: fina, color: C.topo, alinear: 'center' });
    const [w, h] = encajar(p.foto, 1640, 1160);
    await pegada(ctx, p.foto, m, 500 + 580 + 34, w, h, p.lado === 'izq' ? -0.014 : 0.014, r);
    if (p.frase) {
      const f = ajustar(ctx, p.frase, x1 - x0 - 200, 108, 2);
      parrafo(ctx, f.lineas, m, 1790 + (250 - f.lineas.length * f.t * 1.12) / 2, f.t, { alinear: 'center' });
    } else await banda(ctx, p, x0, 1750, x1 - x0, L - FUERA - 1750, { conTitulo: false });
  },
  async respiro(ctx, p, r) {
    const m = L / 2;
    const der = p.lado === 'der' ? 1 : -1;
    for (let i = 0; i < 9; i++) {
      const k = i / 8;
      huella(ctx, m + der * (-760 + k * 1520), 330 + Math.sin(k * 4) * 130 + (i % 2 ? 62 : -62), 92, der * (1.35 + Math.cos(k * 4) * 0.35), i % 2 ? C.caramelo : C.topo);
    }
    if (p.titulo) {
      const t = ajustar(ctx, p.titulo, 1500, 230, 3);
      const y = 900 - (t.lineas.length * t.t) / 2;
      t.lineas.forEach((l, i) => letrasCera(ctx, l, m, y + t.t * (0.74 + i), t.t, { alinear: 'center' }));
    } else corazon(ctx, m, 850, 200, r);
    const gw = p.gata === 'juntas' ? 1400 : 1040;
    await ponerGata(ctx, p.gata, m - gw / 2, 1270, gw);
  },
  async descartes(ctx, p, r) {
    const [x0, x1] = margenes(p);
    let y0 = 140;
    if (p.frase) {
      const t = ajustar(ctx, p.frase, x1 - x0 - 100, 120, 2);
      t.lineas.forEach((l, i) => letrasCera(ctx, l, (x0 + x1) / 2, y0 + t.t * (0.74 + i), t.t, { alinear: 'center' }));
      y0 += t.lineas.length * t.t + 40;
    }
    const W = x1 - x0;
    const H = L - 140 - y0;
    const f = p.fotos;
    const acostadas = f.every((x) => proporcion(x) > 1);
    // Cajas [x, y, ancho, alto] en fracciones de la zona útil
    const cajas = {
      1: [[0, 0, 1, 1]],
      2: acostadas ? [[0, 0, 0.92, 0.5], [0.08, 0.5, 0.92, 0.5]] : [[0, 0, 0.52, 0.86], [0.48, 0.14, 0.52, 0.86]],
      3: [[0, 0, 0.53, 0.52], [0.47, 0.04, 0.53, 0.52], [0.12, 0.52, 0.76, 0.48]],
      4: [[0, 0, 0.53, 0.52], [0.47, 0.02, 0.53, 0.52], [0, 0.48, 0.53, 0.52], [0.47, 0.49, 0.53, 0.51]],
    }[f.length];
    for (const [i, foto] of f.entries()) {
      const [a, b, c, d] = cajas[i];
      const [w, h] = encajar(foto, c * W - 76, d * H - 100);
      await pegada(ctx, foto, x0 + (a + c / 2) * W, y0 + (b + d / 2) * H + 14, w, h, (i % 2 ? 1 : -1) * (0.015 + r() * 0.028), r, { borde: 24, cintas: 'una' });
    }
  },
  async cierre(ctx, p, r) {
    const [x0, x1] = margenes(p);
    const m = (x0 + x1) / 2;
    const t = ajustar(ctx, LIBRO.cierre, 1480, 150, 4);
    const y = 230 + (560 - t.lineas.length * t.t * 1.12) / 2;
    parrafo(ctx, t.lineas, m, y, t.t, { alinear: 'center' });
    await ponerGata(ctx, 'juntas', m - 690, 900, 1380);
    const titulo = await fija('titulo');
    const s = ajustar(ctx, LIBRO.firma, 1000, 84);
    parrafo(ctx, s.lineas, m, 1660, s.t, { alinear: 'center' });
    huella(ctx, m - 600, 1840, 210, -0.2, C.caramelo);
    huella(ctx, m + 600, 1850, 210, 0.2, C.topo);
    if (titulo) ctx.drawImage(titulo, m - 400, 1770, 800, (800 * titulo.naturalHeight) / titulo.naturalWidth);
  },
  async contra(ctx, p, r) {
    const m = L / 2;
    corazon(ctx, m, 800, 170, r);
    let y = 1010;
    for (const frase of LIBRO.contra.match(/[^.]+\.?/g) || []) {
      const t = ajustar(ctx, frase.trim(), 1400, 100, 3);
      y += parrafo(ctx, t.lineas, m, y, t.t, { alinear: 'center' }) + 24;
    }
    for (let i = 0; i < 7; i++) huella(ctx, 480 + i * 200, 1800 + (i % 2 ? 45 : -45), 84, 1.5, i % 2 ? C.caramelo : C.topo);
  },
};

// Una página (y una foto) cada vez, pida quien pida: así la pantalla y el PDF no se pelean por la memoria.
let cola = Promise.resolve();
export function dibujarPagina(pagina, canvas, px) {
  const turno = cola.then(async () => {
    await cargarFuentes();
    canvas.width = canvas.height = px;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('No hay memoria para el lienzo');
    ctx.setTransform(px / L, 0, 0, px / L, 0, 0);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = C.papel;
    ctx.fillRect(0, 0, L, L);
    await DIBUJOS[pagina.tipo](ctx, pagina, azar(pagina.n * 97 + 5));
  });
  cola = turno.catch(() => {});
  return turno;
}

// ======== Lector ========
const T = {
  seguir: 'Sigue',
  abrir: 'Ábrelo',
  anterior: 'Página anterior',
  siguiente: 'Página siguiente',
  principio: 'Volver al principio',
  otra: 'Otra vez',
  pista: 'Pasa las páginas con el dedo',
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const SOBRA = 216 / 210; // el lienzo lleva sangrado; en pantalla se enseña ya cortado

export async function montarLibro(el) {
  const raiz = document.createElement('section');
  raiz.className = 'libro';
  el.replaceChildren(raiz);
  const vivo = () => raiz.isConnected;
  let lector;
  const preparar = async () => {
    const paginas = await paginasLibro();
    lector ??= crearLector(raiz, paginas, vivo);
    lector.adelantar(1);
    return paginas;
  };

  const fallo = (e) => {
    console.error(e);
    if (!vivo()) return;
    raiz.innerHTML = `${gata('juntas')}<p class="texto" role="alert">${esc(TEXTOS.errores.generico)}</p>
      <button type="button" class="btn">${esc(T.seguir)}</button>`;
    raiz.querySelector('.btn').onclick = () => montarLibro(el);
  };
  try {
    const lista = preparar();
    if (!get().libroAbierto) await descubrir(raiz, lista, vivo);
    else await lista;
    if (!vivo()) return;
    lector.montar({ cerrado: true, frase: LIBRO.reveladora.at(-1) });
  } catch (e) { fallo(e); }
}

// Las gatas confiesan, frase a frase, mientras las fotos de la tarde caen, se ordenan y acaban siendo un libro.
async function descubrir(raiz, lista, vivo) {
  const frases = LIBRO.reveladora.slice(0, -1); // la última va ya con el libro delante
  raiz.innerHTML = `<div class="rev">
      <div class="rev-fotos" aria-hidden="true"></div>
      <p class="titulo rev-frase" aria-live="polite"></p>
      ${gata('juntas')}
      <div class="pie"><button type="button" class="btn">${esc(T.seguir)}</button></div>
    </div>`;
  scrollTo(0, 0);
  const zona = raiz.querySelector('.rev-fotos');
  const frase = raiz.querySelector('.rev-frase');
  const boton = raiz.querySelector('.btn');
  const r = azar(29);

  let fotos = [];
  const cargadas = lista.then((paginas) => {
    const vistas = new Set();
    fotos = paginas.filter((p) => p.foto && !vistas.has(p.foto.id) && vistas.add(p.foto.id)).slice(0, 18).map((p) => {
      const img = document.createElement('img');
      img.src = p.foto.mini;
      img.alt = '';
      const k = proporcion(p.foto);
      return { img, juntos: p.juntos, w: k > 1 ? 118 : 118 * k, h: k > 1 ? 118 / k : 118 };
    });
    for (const f of fotos) {
      f.img.style.width = `${f.w}px`;
      f.img.style.transform = `translate(-50%,-50%) translate(${(r() - 0.5) * 300}px,-70vh) rotate(${(r() - 0.5) * 90}deg)`;
      zona.append(f.img);
    }
  });
  cargadas.catch(() => {}); // si falla, lo cuenta montarLibro al final

  const colocar = (paso) => {
    const W = zona.clientWidth;
    const H = zona.clientHeight;
    const mover = (f, x, y, giro, k, opaca = 1) => {
      f.img.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) rotate(${giro}deg) scale(${k})`;
      f.img.style.opacity = opaca;
    };
    const parejas = fotos.filter((f) => f.juntos).slice(0, 4);
    const cols = Math.ceil(Math.sqrt((fotos.length * W) / Math.max(H, 1)));
    const filas = Math.ceil(fotos.length / cols);
    fotos.forEach((f, i) => {
      f.img.style.transitionDelay = `${paso === 1 ? i * 110 : i * 25}ms`;
      if (paso === 1) mover(f, (r() - 0.5) * (W - 90), (r() - 0.5) * (H - 90), (r() - 0.5) * 34, 1);
      else if (paso === 2) {
        const [cw, ch] = [W / cols, H / filas];
        mover(f, ((i % cols) - (cols - 1) / 2) * cw, (Math.floor(i / cols) - (filas - 1) / 2) * ch, 0, Math.min((cw - 8) / f.w, (ch - 8) / f.h, 1.2));
      } else if (paso === 3 && parejas.length) {
        const j = parejas.indexOf(f);
        const n = parejas.length;
        const c = n > 1 ? 2 : 1;
        const l = Math.ceil(n / c);
        f.img.style.zIndex = j < 0 ? 0 : 1;
        if (j < 0) mover(f, 0, H, 0, 0.3, 0);
        else {
          mover(f, c === 1 || (j === n - 1 && n % 2) ? 0 : (j % 2 - 0.5) * W * 0.47, (Math.floor(j / c) - (l - 1) / 2) * (H / l),
            j % 2 ? 3 : -3, Math.min((W * 0.45) / f.w, (H / l - 10) / f.h));
        }
      } else if (paso === 9) mover(f, 0, H * 0.45, 0, 0.35, 0);
    });
  };

  for (let i = 0; i < frases.length && vivo(); i++) {
    frase.classList.remove('entra');
    void frase.offsetWidth; // reinicia la animación
    frase.textContent = frases[i];
    frase.classList.add('entra');
    if (i > 0) { await Promise.race([cargadas.catch(() => {}), espera(4000)]); colocar(i); }
    // Un instante para que no se salte la frase con un toque doble
    boton.disabled = true;
    await espera(quieto() ? 300 : 900);
    boton.disabled = false;
    await new Promise((ok) => {
      raiz.onclick = () => ok();
      const mirar = setInterval(() => { if (!vivo()) ok(); }, 500);
      raiz.addEventListener('click', () => clearInterval(mirar), { once: true });
    });
    raiz.onclick = null;
  }
  if (!vivo()) return;
  boton.disabled = true;
  colocar(9);
  frase.classList.add('sale');
  await espera(quieto() ? 50 : 900);
  await lista;
  if (vivo()) fiesta(document.body);
}

function crearLector(raiz, paginas, vivo) {
  const N = paginas.length;
  let doble = false;
  let lado = 300; // tamaño de la página en pantalla
  let vista = 0;
  let cerrado = true;
  let mover = null; // giro en marcha: { a, b, dir, k }
  let animando = null;
  const hojas = new Map(); // n -> { div, canvas, px }

  // De una en una: la vista v enseña la página v+1. En doble: 2v a la izquierda y 2v+1 a la derecha.
  const vistas = () => (doble ? N / 2 + 1 : N);
  const izq = (v) => (doble && v > 0 ? 2 * v : 0);
  const der = (v) => (doble ? (2 * v + 1 <= N ? 2 * v + 1 : 0) : v + 1);
  const primera = (v) => (doble ? Math.max(1, 2 * v) : v + 1);
  const vistaDe = (n) => (doble ? Math.floor(n / 2) : n - 1);

  function medir() {
    const W = document.documentElement.clientWidth;
    const H = innerHeight;
    doble = W > H && W >= 600;
    lado = Math.floor(doble ? Math.min((W - 152) / 2, H - 28, 760) : Math.min(W - 24, H - 250, 640));
    lado = Math.max(200, lado);
    raiz.classList.toggle('doble', doble);
    raiz.style.setProperty('--p', `${lado}px`);
  }
  const pixeles = () => Math.min(1500, Math.ceil(lado * SOBRA * Math.min(devicePixelRatio || 1, 3)));

  function hoja(n) {
    if (!n) return null;
    let h = hojas.get(n);
    const px = pixeles();
    if (h && Math.abs(h.px - px) < px * 0.12) return h.div;
    const p = paginas[n - 1];
    if (!h) {
      h = { div: document.createElement('div') };
      h.div.className = 'pagina';
      h.div.setAttribute('role', 'img');
      h.div.setAttribute('aria-label', `Página ${n}. ${[p.leer.titulo, p.leer.sub, ...(p.leer.lineas || []).map((l) => l[1])].filter(Boolean).join('. ')}`);
      hojas.set(n, h);
    }
    h.px = px;
    const canvas = document.createElement('canvas');
    dibujarPagina(p, canvas, px).then(() => {
      if (hojas.get(n) !== h || h.px !== px) { canvas.width = canvas.height = 0; return; }
      const viejo = h.canvas;
      h.canvas = canvas;
      h.div.replaceChildren(canvas);
      h.div.classList.add('lista');
      if (viejo) viejo.width = viejo.height = 0;
    }, () => { h.px = 0; }); // al volver a pasar por aquí se intenta otra vez
    return h.div;
  }
  // Solo se guardan las páginas cercanas; el resto devuelve su memoria.
  function cercanas(v) {
    for (const d of [0, 1, -1, ...(doble ? [] : [2])]) if (v + d >= 0 && v + d < vistas()) { hoja(izq(v + d)); hoja(der(v + d)); }
    for (const [n, h] of hojas) {
      if (Math.abs(vistaDe(n) - v) <= (doble ? 1 : 3)) continue;
      hojas.delete(n);
      h.div.remove();
      if (h.canvas) h.canvas.width = h.canvas.height = 0;
    }
  }

  const $ = (s) => raiz.querySelector(s);
  const llenar = (s, n) => {
    const d = hoja(n);
    const hueco = $(s);
    hueco.classList.toggle('vacio', !n);
    if (d) { if (hueco.firstChild !== d || hueco.childNodes.length > 1) hueco.replaceChildren(d); } else hueco.replaceChildren();
  };

  function pintar() {
    $('.giro').hidden = true;
    llenar('.lado-izq', izq(vista));
    llenar('.lado-der', der(vista));
    centrar(vista);
    cercanas(vista);
    const n = primera(vista);
    const fin = vista === vistas() - 1;
    $('.libro-cuenta').textContent = doble && izq(vista) && der(vista) ? `${n}-${n + 1} de ${N}` : `${n} de ${N}`;
    $('[data-ir="-1"]').disabled = vista === 0;
    const sig = $('[data-ir="1"]');
    if (sig.classList.toggle('al-principio', fin) !== !sig.firstElementChild) sig.innerHTML = fin ? esc(T.otra) : icono('flecha');
    sig.setAttribute('aria-label', fin ? T.principio : T.siguiente);
    const { leer } = paginas[n - 1];
    // En vertical la página se ve pequeña: lo que dicen las gatas se repite debajo, a tamaño de lectura.
    $('.libro-leer').innerHTML = doble || cerrado ? '' : (leer.lineas || []).filter(([q]) => q).map(([q, t]) =>
      `<p class="dice dice-${esc(q)}"><b>${q === 'zowe' ? 'Zowe' : 'Mawi'}</b> ${esc(t)}</p>`).join('')
      || (vista === 0 ? `<p class="dice">${esc(T.pista)}</p>` : '');
  }
  // Cerrado (o al final) solo se ve una tapa: se centra.
  const centrar = (v, suave = false) => {
    const m = $('.tomo');
    m.classList.toggle('suave', suave && !quieto());
    m.style.setProperty('--x', doble ? (v === 0 ? '-25%' : v === vistas() - 1 ? '25%' : '0%') : '0%');
  };

  // La hoja que gira lleva delante la derecha de `a` y detrás la izquierda de `b` (b = a + 1).
  function empezar(dir) {
    const a = dir > 0 ? vista : vista - 1;
    if (a < 0 || a + 1 >= vistas()) return false;
    mover = { a, b: a + 1, dir, k: dir > 0 ? 0 : 1 };
    llenar('.lado-izq', izq(a));
    llenar('.lado-der', der(a + 1));
    llenar('.frente', der(a));
    llenar('.dorso', izq(a + 1));
    $('.dorso').classList.toggle('vacio', !izq(a + 1) && doble);
    $('.giro').hidden = false;
    doblar(mover.k);
    return true;
  }
  function doblar(k) {
    mover.k = k;
    const g = $('.giro');
    g.style.transform = `rotateY(${-180 * k}deg)`;
    g.style.setProperty('--s', Math.sin(Math.PI * k).toFixed(3));
  }
  function acabar(hasta) {
    const m = mover;
    return new Promise((ok) => {
      const desde = m.k;
      const dura = Math.max(120, 620 * Math.abs(hasta - desde));
      const t0 = performance.now();
      centrar(hasta ? m.b : m.a, true);
      const fin = () => {
        cancelAnimationFrame(cuadro);
        animando = null;
        mover = null;
        vista = hasta ? m.b : m.a;
        pintar();
        ok();
      };
      let cuadro = requestAnimationFrame(function paso(t) {
        const k = Math.min(1, Math.max(0, (t - t0) / dura));
        if (k >= 1 || !vivo()) return fin();
        const s = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
        doblar(desde + (hasta - desde) * s);
        cuadro = requestAnimationFrame(paso);
      });
      animando = fin;
    });
  }
  async function ir(dir) {
    if (animando) animando(); // con prisa: se da por pasada la anterior
    if (dir > 0 && vista === vistas() - 1) return fundir(0);
    if (quieto()) return vista + dir >= 0 && fundir(vista + dir);
    if (empezar(dir)) await acabar(dir > 0 ? 1 : 0);
  }
  function fundir(v) {
    vista = v;
    pintar();
    const t = $('.tomo');
    t.classList.remove('funde');
    void t.offsetWidth;
    t.classList.add('funde');
  }

  function abrir() {
    if (!cerrado) return;
    cerrado = false;
    actualizar((e) => { e.libroAbierto = Date.now(); });
    raiz.classList.remove('cerrado');
    $('.libro-frase')?.remove();
    medir();
    pintar();
    ir(1);
  }

  function gestos() {
    const escena = $('.escena');
    let t = null;
    escena.addEventListener('pointerdown', (ev) => {
      if (!ev.isPrimary || ev.button) return;
      if (animando) animando();
      t = { x: ev.clientX, y: ev.clientY, hora: ev.timeStamp, dir: 0, id: ev.pointerId };
    });
    escena.addEventListener('pointermove', (ev) => {
      if (!t || ev.pointerId !== t.id || cerrado || quieto()) return;
      const dx = ev.clientX - t.x;
      if (!t.dir) {
        if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(ev.clientY - t.y)) return;
        if (!empezar(dx < 0 ? 1 : -1)) { t = null; return; }
        t.dir = mover.dir;
        try { escena.setPointerCapture(ev.pointerId); } catch {}
      }
      const k = Math.min(1, Math.max(0, (-dx * t.dir) / (lado * (doble ? 1.5 : 0.95))));
      doblar(t.dir > 0 ? k : 1 - k);
    });
    const soltar = (ev, cancela) => {
      if (!t || ev.pointerId !== t.id) return;
      const s = t;
      t = null;
      const dx = ev.clientX - s.x;
      if (s.dir) {
        const andado = s.dir > 0 ? mover.k : 1 - mover.k;
        const rapido = (-dx * s.dir) / Math.max(1, ev.timeStamp - s.hora) > 0.35;
        const pasa = !cancela && (andado > 0.32 || rapido);
        acabar(pasa === s.dir > 0 ? 1 : 0);
      } else if (!cancela && Math.hypot(dx, ev.clientY - s.y) < 12) {
        if (cerrado) return abrir();
        const caja = $('.tomo').getBoundingClientRect();
        const x = (ev.clientX - caja.left) / caja.width;
        if (x > 0.62 && vista < vistas() - 1) ir(1);
        else if (x < 0.38) ir(-1);
      } else if (!cancela && quieto() && !cerrado && Math.abs(dx) > 40) ir(dx < 0 ? 1 : -1);
    };
    escena.addEventListener('pointerup', (ev) => soltar(ev, false));
    escena.addEventListener('pointercancel', (ev) => soltar(ev, true));
  }

  const alTeclear = (ev) => {
    if (!vivo()) return removeEventListener('keydown', alTeclear);
    if (document.querySelector('dialog[open]') || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (cerrado) { if (ev.key === 'ArrowRight') abrir(); return; }
    if (ev.key === 'ArrowRight' && vista < vistas() - 1) ir(1);
    else if (ev.key === 'ArrowLeft') ir(-1);
  };
  let reloj;
  const alCambiar = () => {
    clearTimeout(reloj);
    reloj = setTimeout(() => {
      if (!vivo()) return removeEventListener('resize', alCambiar);
      const n = primera(vista);
      const antes = [doble, lado].join();
      const era = doble;
      medir();
      if ([doble, lado].join() === antes) return;
      if (era !== doble) { animando?.(); mover = null; }
      vista = vistaDe(n);
      pintar();
    }, 160);
  };

  return {
    // Dibuja ya las primeras páginas mientras hablan las gatas.
    adelantar(n) { medir(); for (let i = 1; i <= Math.min(N, n + 1); i++) hoja(i); },
    montar({ frase }) {
      medir();
      raiz.classList.add('cerrado');
      raiz.innerHTML = `
        <p class="titulo libro-frase" aria-live="polite">${esc(frase)}</p>
        <div class="escena"><div class="tomo">
          <div class="lado lado-izq"></div><div class="lado lado-der"></div>
          <div class="giro" hidden><div class="cara frente"></div><div class="cara dorso"></div></div>
        </div></div>
        <div class="libro-leer" aria-live="polite"></div>
        <button type="button" class="btn libro-abrir">${esc(T.abrir)}</button>
        <div class="libro-mandos">
          <button type="button" class="btn sec mini vuelta" data-ir="-1" aria-label="${T.anterior}">${icono('flecha')}</button>
          <span class="libro-cuenta" aria-live="polite"></span>
          <button type="button" class="btn sec mini" data-ir="1" aria-label="${T.siguiente}">${icono('flecha')}</button>
        </div>`;
      raiz.querySelectorAll('[data-ir]').forEach((b) => { b.onclick = () => ir(Number(b.dataset.ir)); });
      $('.libro-abrir').onclick = abrir;
      gestos();
      addEventListener('keydown', alTeclear);
      addEventListener('resize', alCambiar);
      scrollTo(0, 0);
      pintar();
    },
  };
}
