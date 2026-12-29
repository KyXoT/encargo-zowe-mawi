// El libro: un álbum de tapa dura. Qué páginas tiene, cómo se dibuja cada una (igual en pantalla que en el PDF) y el lector que se hojea.
import { get, actualizar, leerFoto, listarFotos } from './estado.js';
import { retosActivos } from './fotos.js';
import { PARADAS, RETO_CERO, TEXTOS, LIBRO } from './historia.js';
import { gata, icono, fiesta, ruta, estampa } from './arte.js';
import { SITIOS, tramo } from './mapa.js';

// ======== Páginas ========
const hora = (ts) => new Date(ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const esPar = (n) => n % 2 === 0;
const proporcion = (f) => (f.ancho && f.alto ? f.ancho / f.alto : 1.5);
const HOJAS_LLENAS = 8; // fotos sueltas que caben en dos páginas enfrentadas

// Parte las fotos entre dos páginas de forma que se vean lo más grandes posible: de pie con de pie y apaisadas con apaisadas.
function enDos(lista) {
  const orden = [...lista].sort((a, b) => (proporcion(a) > 1) - (proporcion(b) > 1) || a.ts - b.ts);
  let mejor;
  for (let i = 1; i < orden.length; i++) {
    const partes = [orden.slice(0, i), orden.slice(i)];
    if (partes.some((p) => p.length > HOJAS_LLENAS / 2)) continue;
    const llena = partes.map((p) => filas(p.map(proporcion), 1810, 2300, 36).reduce((s, [, , w, h]) => s + w * h, 0));
    const nota = llena[0] + llena[1] + Math.min(...llena);
    if (!mejor || nota > mejor.nota) mejor = { nota, partes };
  }
  // La página que tenga la foto más temprana, a la izquierda
  return mejor.partes.sort((a, b) => Math.min(...a.map((f) => f.ts)) - Math.min(...b.map((f) => f.ts)));
}

// Pagina = { n, lado:'izq'|'der', tipo, leer:{titulo,sub,lineas:[[quien,texto]]}, ...lo que necesite su dibujo }
// Todo va de dos en dos (izquierda y derecha), así que lo que se enfrenta en pantalla se enfrenta también en papel.
export async function paginasLibro() {
  const e = get();
  const todas = await listarFotos();
  const fotos = new Map(todas.map((f) => [f.id, f]));
  const entrada = (reto) => {
    const foto = fotos.get(e.asignadas[reto.id]) || fotos.get(e.sellos[reto.id]?.fotoId);
    if (!foto) return null;
    const parada = PARADAS.find((p) => p.retos.some((r) => r.id === reto.id));
    const ts = e.sellos[reto.id]?.ts;
    return {
      id: reto.id, titulo: reto.titulo, pie: reto.pie, juntos: reto.juntos, foto, cuento: LIBRO.cuentos[reto.id],
      hora: ts && hora(ts), sitio: parada?.nombre,
      lugar: [parada?.nombre, ts && hora(ts)].filter(Boolean).join(' · '),
    };
  };
  const activos = retosActivos(e).filter((r) => r.id !== RETO_CERO.id);
  const entradas = [e.sellos[RETO_CERO.id] ? RETO_CERO : null, ...activos].map((r) => r && entrada(r)).filter(Boolean);
  const antes = entradas.find((x) => x.id === 'antes');
  const despues = entradas.find((x) => x.id === 'despues');
  const pareja = antes && despues;
  const relato = entradas.filter((x) => !(pareja && x === despues));
  const puestas = new Set(entradas.map((x) => x.foto.id));
  const sobran = todas.filter((f) => f.tipo === 'camara' && !puestas.has(f.id) && !(e.fuera || []).includes(f.id));

  const paginas = [];
  const poner = (tipo, datos = {}) => {
    const n = paginas.length + 1;
    paginas.push({ n, lado: esPar(n) ? 'izq' : 'der', tipo, leer: {}, ...datos });
  };
  // Fotos sin encargo: dos páginas enfrentadas, sin recortar ninguna.
  const galeria = (lista, frase = '') => {
    if (lista.length === 1) {
      poner('frase', { frase: frase || LIBRO.descartes, leer: { lineas: [['', frase || LIBRO.descartes]] } });
      poner('galeria', { fotos: lista });
      return;
    }
    const [a, b] = enDos(lista);
    poner('galeria', { fotos: a, frase, leer: { lineas: frase ? [['', frase]] : [] } });
    poner('galeria', { fotos: b });
  };

  poner('cubierta', { leer: { titulo: `${LIBRO.tapa}. ${LIBRO.titulo}` } });
  poner('guarda');
  poner('portadilla', { leer: { titulo: `${LIBRO.titulo}, ${LIBRO.subtitulo}` } });
  poner('lamina', { nombre: 'ventana', cy: 0.45 });
  poner('prologo', { leer: { lineas: [['', LIBRO.prologo]] } });
  poner('recorrido', { leer: { titulo: 'El recorrido', lineas: [['', LIBRO.mapa]] } });
  poner('mapa');

  const bolsa = [...sobran];
  let vuelta = 0;
  let anchas = 0;
  relato.forEach((x, i) => {
    const leer = { titulo: x.titulo, sub: x.lugar, lineas: [['', x.cuento], ...Object.entries(x.pie)] };
    const r = proporcion(x.foto);
    // Una apaisada sin nadie en el centro puede ocupar las dos páginas; si sale gente, el lomo le partiría la cara.
    if (r >= 1.3 && !x.juntos && anchas++ % 2 === 0) {
      poner('doble', { ...x, leer });
      poner('doble', { ...x, leer: {} });
    } else {
      const foto = ['foto', { ...x, modo: r <= 0.95 ? 'sangre' : ['banda', 'marco'][vuelta % 2], leer: {} }];
      const texto = ['cuento', { ...x, leer }];
      for (const [tipo, datos] of vuelta % 2 ? [texto, foto] : [foto, texto]) poner(tipo, datos);
      vuelta++;
    }
    // Las fotos sueltas van donde se hicieron, en cuanto hay bastantes para llenar dos páginas.
    const limite = relato[i + 1]?.foto.ts ?? Infinity;
    let hasta = bolsa.findIndex((f) => f.ts > limite);
    if (hasta < 0) hasta = bolsa.length;
    while (hasta >= 3 && i < relato.length - 1) {
      const cuantas = hasta <= HOJAS_LLENAS ? hasta : Math.min(HOJAS_LLENAS, Math.ceil(hasta / Math.ceil(hasta / HOJAS_LLENAS)));
      galeria(bolsa.splice(0, cuantas));
      hasta -= cuantas;
    }
  });
  if (pareja) {
    for (const x of [antes, despues]) poner('comparacion', { ...x, frase: x === despues ? LIBRO.antesDespues : '', leer: { titulo: x.titulo, sub: x.lugar, lineas: x === despues ? [['', LIBRO.antesDespues]] : [] } });
  }
  for (let primera = true; bolsa.length; primera = false) {
    const cuantas = Math.min(bolsa.length, HOJAS_LLENAS);
    galeria(bolsa.splice(0, cuantas), primera ? LIBRO.descartes : '');
  }
  poner('cierre', { leer: { sub: LIBRO.firma, lineas: [['', LIBRO.cierre]] } });
  poner('guarda');
  poner('contra', { leer: { lineas: [['', LIBRO.contra]] } });
  return paginas;
}

// ======== Dibujo ========
// Se dibuja en décimas de milímetro: la página con sangrado mide 2160 × 2760 y el corte está a 30 del borde (21 × 27 cm).
export const ANCHO = 2160;
export const ALTO = 2760;
const L = ANCHO;
const H = ALTO;
const S = 30; // sangrado
const FUERA = 190;
const LOMO = 230;
const C = {
  papel: '#fffefb', tinta: '#26221f', suave: '#8d857c', fino: '#e4dcd0',
  tapa: '#c93a2e', rosa: '#f8c9cb', crema: '#fff3df', pino: '#1d5a47', oro: '#f5bd45', noche: '#0e1a38',
};
const SERIF = '"Young Serif", "Iowan Old Style", Palatino, Georgia, serif';
const LETRA = '"Nunito", ui-rounded, system-ui, -apple-system, sans-serif';
const CARTEL = '"Anton", Impact, "Haettenschweiler", "Arial Narrow Bold", sans-serif';
const mano = (t) => `400 ${t}px ${SERIF}`;
const fina = (t) => `700 ${t}px ${LETRA}`;
const cartel = (t) => `400 ${t}px ${CARTEL}`;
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
      const r = await Promise.all([mano(40), fina(40), cartel(40)].map((f) => document.fonts.load(f, 'Añ¿?').catch(() => [])));
      if (r.every((x) => x.length)) { fuentesListas = true; return; }
      await espera(250);
    }
  };
  await Promise.race([intento(), espera(3500)]);
}

function huella(ctx, x, y, tam, giro, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(giro);
  ctx.scale(tam / 100, tam / 100);
  ctx.fillStyle = color;
  for (const [a, b, rx, ry, g] of [[0, 18, 29, 23, 0], [-36, -12, 11, 15, -0.4], [-13, -32, 12, 17, -0.1], [13, -32, 12, 17, 0.1], [36, -12, 11, 15, 0.4]]) {
    ctx.beginPath();
    ctx.ellipse(a, b, rx, ry, g, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}
function estrella(ctx, x, y, r, color, puntas = 5, k = 0.45) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < puntas * 2; i++) {
    const a = (i * Math.PI) / puntas - Math.PI / 2;
    const d = i % 2 ? r * k : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.fill();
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

function rotulo(ctx, texto, x, y, t, { color = C.tinta, alinear = 'left' } = {}) {
  ctx.font = mano(t);
  ctx.textAlign = alinear;
  ctx.fillStyle = color;
  ctx.fillText(texto, x, y);
  ctx.textAlign = 'left';
}

function parrafo(ctx, lineas, x, y, t, { fuente = mano, color = C.tinta, alinear = 'left', alto = 1.12 } = {}) {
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
    const p = cargarImagen(ruta(nombre));
    p.catch(() => fijas.delete(nombre)); // sin red ahora, quizá luego sí
    fijas.set(nombre, p);
  }
  return fijas.get(nombre).catch(() => null);
};
// Lámina que llena una caja, recortando lo que sobre. `cx` y `cy` dicen qué parte se conserva.
async function lamina(ctx, nombre, x, y, w, h, cx = 0.5, cy = 0.5) {
  const img = await fija(nombre);
  if (!img) return;
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const [sw, sh] = [w / k, h / k];
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (img.naturalWidth - sw) * cx, (img.naturalHeight - sh) * cy, sw, sh, x, y, w, h);
}
async function redonda(ctx, nombre, x, y, radio, aro = 10, color = C.oro) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radio, 0, 7);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.clip();
  await lamina(ctx, nombre, x - radio, y - radio, radio * 2, radio * 2);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x, y, radio, 0, 7);
  ctx.strokeStyle = color;
  ctx.lineWidth = aro;
  ctx.stroke();
}
const nombreEstampa = (id) => estampa(id).split('/').at(-1).replace('.webp', '');

// Una foto ya descodificada. Siempre hay que soltarla: en un iPhone cada una ocupa cerca de 100 MB.
async function abrirFoto(ref, rapida) {
  const guardada = rapida ? null : await leerFoto(ref.id).catch(() => null);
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
  const f = await abrirFoto(ref, ctx.rapida);
  if (!f) {
    ctx.fillStyle = '#efe7da';
    ctx.fillRect(x, y, w, h);
    huella(ctx, x + w / 2, y + h / 2, Math.min(w, h) * 0.3, 0, C.oro);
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

async function ponerGata(ctx, quien, x, y, w) {
  const img = await fija(quien);
  if (!img) return;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, x, y, w, (w * img.naturalHeight) / img.naturalWidth);
}
// ---- Piezas ----
const margenes = (p) => (p.lado === 'izq' ? [FUERA, L - LOMO] : [LOMO, L - FUERA]);

// Texto pequeño con las letras separadas, como los rótulos de las revistas.
function rotulito(ctx, texto, x, y, t, color = C.tapa, alinear = 'left') {
  ctx.font = `800 ${t}px ${LETRA}`;
  ctx.fillStyle = color;
  const letras = [...String(texto).toUpperCase()];
  const aire = t * 0.14;
  const ancho = letras.reduce((s, l) => s + ctx.measureText(l).width + aire, -aire);
  let xx = alinear === 'center' ? x - ancho / 2 : alinear === 'right' ? x - ancho : x;
  ctx.textAlign = 'left';
  for (const l of letras) { ctx.fillText(l, xx, y); xx += ctx.measureText(l).width + aire; }
}
function folio(ctx, p) {
  const izq = p.lado === 'izq';
  ctx.font = fina(44);
  ctx.fillStyle = C.suave;
  ctx.textAlign = izq ? 'left' : 'right';
  ctx.fillText(String(p.n - 2), izq ? FUERA : L - FUERA, H - 150);
  ctx.textAlign = 'left';
}
const lisa = (ctx, color) => { ctx.fillStyle = color; ctx.fillRect(0, 0, L, H); };

// Una gata sentada de espaldas, plana, de un color. (x, y) es el centro de su base; `k`, la escala; `m`, hacia dónde va la cola.
function gataPlana(ctx, x, y, k, m, { pelo, sombra, rayas, bufanda }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k * m, k);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = sombra;
  ctx.lineWidth = 19;
  ctx.beginPath();
  ctx.moveTo(34, -12);
  ctx.bezierCurveTo(92, -6, 98, -52, 74, -76);
  ctx.stroke();
  ctx.fillStyle = sombra;
  for (const l of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(l * 32, -138); ctx.lineTo(l * 30, -178); ctx.lineTo(l * 4, -158);
    ctx.fill();
  }
  ctx.fillStyle = pelo;
  ctx.beginPath();
  ctx.moveTo(-40, 0);
  ctx.bezierCurveTo(-62, -44, -40, -88, -24, -112);
  ctx.lineTo(24, -112);
  ctx.bezierCurveTo(40, -88, 62, -44, 40, 0);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -136, 35, 30, 0, 0, 7);
  ctx.fill();
  if (rayas) {
    ctx.strokeStyle = sombra;
    ctx.lineWidth = 6;
    for (const [w, yy] of [[17, -74], [23, -54], [26, -34]]) {
      ctx.beginPath(); ctx.moveTo(-w, yy); ctx.quadraticCurveTo(0, yy + 9, w, yy); ctx.stroke();
    }
    for (const xx of [-11, 0, 11]) { ctx.beginPath(); ctx.moveTo(xx, -160); ctx.lineTo(xx, -146); ctx.stroke(); }
  }
  ctx.fillStyle = bufanda;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-29, -116, 58, 15, 7) : ctx.rect(-29, -116, 58, 15);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-22, -106); ctx.lineTo(-8, -106); ctx.lineTo(-11, -66); ctx.lineTo(-27, -68);
  ctx.fill();
  ctx.restore();
}
// El dibujo de la tapa: el árbol de Sol y, delante, las dos.
function arbolYGatas(ctx, x, y, k) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillStyle = '#a92d24';
  ctx.beginPath(); ctx.ellipse(0, 6, 470, 46, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7b4a2d';
  ctx.fillRect(-34, -110, 68, 110);
  ctx.fillStyle = C.pino;
  for (const [w, a, b] of [[330, -90, -480], [262, -330, -690], [186, -560, -880]]) {
    ctx.beginPath();
    ctx.moveTo(0, b);
    ctx.lineTo(w, a);
    ctx.quadraticCurveTo(w / 2, a + 46, 0, a + 22);
    ctx.quadraticCurveTo(-w / 2, a + 46, -w, a);
    ctx.fill();
  }
  const luces = [[-40, -790, 0], [36, -712, 1], [-92, -640, 2], [6, -612, 0], [104, -596, 2], [-150, -478, 1], [-46, -512, 2], [62, -478, 0], [160, -424, 1],
    [-228, -196, 0], [-120, -330, 0], [-10, -372, 1], [116, -306, 2], [232, -178, 0]];
  for (const [a, b, c] of luces) { ctx.fillStyle = [C.oro, C.rosa, C.crema][c]; ctx.beginPath(); ctx.arc(a, b, 17, 0, 7); ctx.fill(); }
  estrella(ctx, 0, -900, 78, C.oro);
  gataPlana(ctx, -128, 20, 2.05, -1, { pelo: '#a8703f', sombra: '#6b4122', rayas: true, bufanda: C.oro });
  gataPlana(ctx, 128, 20, 1.95, 1, { pelo: '#fffaf0', sombra: '#cdbfb0', bufanda: C.oro });
  ctx.restore();
}

// Reparte las fotos en filas del mismo ancho sin recortarlas, con la combinación que más papel llena.
export function filas(razones, W, A, aire) {
  let mejor = null;
  const n = razones.length;
  for (let corte = 0; corte < 2 ** (n - 1); corte++) {
    const grupos = [[0]];
    for (let i = 1; i < n; i++) if (corte & (1 << (i - 1))) grupos.push([i]); else grupos.at(-1).push(i);
    const libre = A - aire * (grupos.length - 1);
    const altos = grupos.map((g) => (W - aire * (g.length - 1)) / g.reduce((s, i) => s + razones[i], 0));
    const k = Math.min(1, libre / altos.reduce((s, a) => s + a, 0));
    const area = grupos.reduce((s, g, j) => s + g.reduce((q, i) => q + razones[i], 0) * (altos[j] * k) ** 2, 0);
    // Que una no salga enorme y las demás minúsculas
    const menor = Math.min(...grupos.map((g, j) => Math.min(...g.map((i) => razones[i])) * (altos[j] * k) ** 2));
    const nota = area + menor * n;
    if (!mejor || nota > mejor.nota) mejor = { nota, grupos, altos: altos.map((a) => a * k) };
  }
  const cajas = [];
  const total = mejor.altos.reduce((s, a) => s + a, 0) + aire * (mejor.altos.length - 1);
  let y = (A - total) / 2;
  mejor.grupos.forEach((g, j) => {
    const a = mejor.altos[j];
    let x = (W - g.reduce((s, i) => s + razones[i] * a, 0) - aire * (g.length - 1)) / 2;
    for (const i of g) { cajas[i] = [x, y, razones[i] * a, a]; x += razones[i] * a + aire; }
    y += a + aire;
  });
  return cajas;
}

const DIBUJOS = {
  cubierta(ctx) {
    lisa(ctx, C.tapa);
    let t = 620;
    ctx.font = cartel(t);
    t *= 1500 / ctx.measureText(LIBRO.tapa).width;
    t = Math.min(t, 640);
    ctx.font = cartel(t);
    ctx.fillStyle = C.rosa;
    ctx.textAlign = 'center';
    const base = 270 + t * 0.86;
    ctx.fillText(LIBRO.tapa, L / 2, base);
    ctx.textAlign = 'left';
    rotulito(ctx, LIBRO.titulo, L / 2, base + 150, 78, C.crema, 'center');
    arbolYGatas(ctx, L / 2, H - 330, 1.42);
  },
  guarda(ctx) {
    lisa(ctx, C.rosa);
    for (let f = 0; f < 12; f++) {
      for (let c = 0; c < 10; c++) {
        const x = c * 250 + (f % 2 ? 125 : 0) - 40;
        const y = f * 250 + 20;
        if ((f + c) % 3) huella(ctx, x, y, 74, ((f * 7 + c * 5) % 9) / 9 - 0.5, '#eda3a5');
        else estrella(ctx, x, y, 40, C.tapa);
      }
    }
  },
  portadilla(ctx) {
    const m = (LOMO + L - FUERA) / 2;
    estrella(ctx, m, 760, 58, C.oro);
    rotulito(ctx, LIBRO.titulo.split(' ')[0], m, 1010, 74, C.tapa, 'center');
    rotulo(ctx, LIBRO.titulo.split(' ').at(-1), m, 1360, 400, { color: C.tinta, alinear: 'center' });
    parrafo(ctx, [LIBRO.subtitulo], m, 1450, 92, { alinear: 'center', color: C.tinta });
    parrafo(ctx, ['Fotos: mamá', 'Al volante: papá', 'Idea: Zowe y Mawi'], m, 2130, 62, { fuente: fina, alinear: 'center', color: C.suave, alto: 1.5 });
  },
  async lamina(ctx, p) { await lamina(ctx, p.nombre, 0, 0, L, H, p.cx, p.cy); },
  async prologo(ctx, p) {
    const [x0, x1] = margenes(p);
    const t = ajustar(ctx, LIBRO.prologo, x1 - x0 - 40, 104, 14);
    const alto = t.lineas.length * t.t * 1.42;
    const y = 1180 - alto / 2;
    rotulito(ctx, 'Érase una vez', x0, y - 130, 58);
    parrafo(ctx, t.lineas, x0, y, t.t, { alto: 1.42, color: C.tinta });
    await ponerGata(ctx, 'juntas', x1 - 640, H - 330 - 640 * (406 / 466), 640);
    folio(ctx, p);
  },
  // Las paradas, como un índice.
  recorrido(ctx, p) {
    const [x0, x1] = margenes(p);
    const e = get();
    const titulo = ajustar(ctx, 'El recorrido', x1 - x0, 210);
    rotulo(ctx, titulo.lineas[0], x0, 520, titulo.t, { color: C.tinta });
    const t = ajustar(ctx, LIBRO.mapa, x1 - x0, 90, 4);
    let y = 600 + parrafo(ctx, t.lineas, x0, 600, t.t, { alto: 1.4, color: C.tinta }) + 190;
    const paso = (H - 330 - y) / PARADAS.length;
    for (const x of PARADAS) {
      const ts = x.retos.map((r) => e.sellos[r.id]?.ts).filter(Boolean)[0];
      ctx.fillStyle = C.fino;
      ctx.fillRect(x0, y + paso * 0.36, x1 - x0, 3);
      ctx.font = `800 58px ${LETRA}`;
      ctx.fillStyle = C.tapa;
      ctx.fillText(ts ? hora(ts) : '·', x0, y);
      const n = ajustar(ctx, x.nombre, x1 - x0 - 260, 84);
      rotulo(ctx, n.lineas[0], x0 + 260, y, n.t, { color: C.tinta });
      y += paso;
    }
    folio(ctx, p);
  },
  async mapa(ctx, p) {
    // El plano llena la página; se recorta por los lados y los sitios se recolocan con él.
    const img = await fija('plano');
    const k = H / 510;
    const an = 680 * k;
    const quita = (x) => 0.445 * (x - 340) + 340; // los sitios se juntan hacia el centro para caber en vertical
    const px = (s) => quita(s.x) * k - (an - L) / 2;
    const py = (s) => (s.y - 246) * k * 1.42 + H / 2;
    if (img) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, -(an - L) / 2, 0, an, H);
    }
    ctx.fillStyle = 'rgba(12,23,53,.5)';
    ctx.fillRect(0, 0, L, H);
    ctx.strokeStyle = C.oro;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.setLineDash([2, 46]);
    const ids = PARADAS.map((x) => x.id);
    for (let i = 0; i + 1 < ids.length; i++) {
      const [s, q] = [SITIOS[ids[i]], SITIOS[ids[i + 1]]];
      const [a, b, c, d, f, g] = tramo({ x: px(s), y: py(s) }, { x: px(q), y: py(q) });
      ctx.beginPath(); ctx.moveTo(a, b); ctx.quadraticCurveTo(c, d, f, g); ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const id of ids.slice(0, -1)) {
      const s = SITIOS[id];
      await redonda(ctx, nombreEstampa(s.id), px(s), py(s), 150, 14, C.crema);
      ctx.font = `800 82px ${LETRA}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 22;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = C.noche;
      ctx.strokeText(s.nombre, px(s), py(s) + 250);
      ctx.fillStyle = '#fff';
      ctx.fillText(s.nombre, px(s), py(s) + 250);
      ctx.textAlign = 'left';
    }
  },
  async foto(ctx, p) {
    const r = proporcion(p.foto);
    if (p.modo === 'sangre') return ponerFoto(ctx, p.foto, 0, 0, L, H);
    if (p.modo === 'banda') {
      const h = Math.min(L / r, H - 700);
      return ponerFoto(ctx, p.foto, 0, (H - h) / 2 - 60, L, h);
    }
    const [w, h] = encajar(p.foto, L - 330, H - 600);
    return ponerFoto(ctx, p.foto, (L - w) / 2 + (p.lado === 'izq' ? -20 : 20), (H - h) / 2 - 60, w, h);
  },
  // La foto cruza el lomo: cada página dibuja su mitad.
  async doble(ctx, p) {
    const izq = p.lado === 'izq';
    const w = (L - 2 * S) * 2 + 2 * S;
    await ponerFoto(ctx, p.foto, izq ? 0 : -(L - 2 * S), 0, w, H);
    if (!izq) return;
    const [x0, x1] = margenes(p);
    const c = ajustar(ctx, p.cuento, x1 - x0, 88, 6);
    const t = ajustar(ctx, p.titulo, x1 - x0, 210, 2);
    const alto = t.lineas.length * t.t * 1.02 + 50 + c.lineas.length * c.t * 1.38;
    const y = H - 200 - alto;
    const velo = ctx.createLinearGradient(0, y - 700, 0, H);
    velo.addColorStop(0, 'rgba(10,12,22,0)');
    velo.addColorStop(0.45, 'rgba(10,12,22,.62)');
    velo.addColorStop(1, 'rgba(10,12,22,.88)');
    // El velo también se apaga hacia el lomo, para que no se note el corte entre las dos páginas.
    const tapa = document.createElement('canvas');
    tapa.width = 216; tapa.height = 276;
    const x = tapa.getContext('2d');
    x.scale(0.1, 0.1);
    x.fillStyle = velo;
    x.fillRect(0, 0, L, H);
    x.globalCompositeOperation = 'destination-in';
    const lado = x.createLinearGradient(L * 0.62, 0, L - S, 0);
    lado.addColorStop(0, '#000');
    lado.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = lado;
    x.fillRect(0, 0, L, H);
    ctx.drawImage(tapa, 0, 0, L, H);
    tapa.width = 0;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.55)';
    ctx.shadowBlur = 24 * ctx.getTransform().a;
    if (p.lugar) rotulito(ctx, p.lugar, x0, y - 70, 54, C.oro);
    t.lineas.forEach((l, i) => rotulo(ctx, l, x0, y + t.t * (0.8 + i * 1.02), t.t, { color: '#fff' }));
    parrafo(ctx, c.lineas, x0, y + t.lineas.length * t.t * 1.02 + 50, c.t, { alto: 1.38, color: '#fff' });
    ctx.restore();
  },
  async cuento(ctx, p) {
    const [x0, x1] = margenes(p);
    const w = x1 - x0;
    let y = 470;
    if (p.lugar) rotulito(ctx, p.lugar, x0, y, Math.min(56, (56 * 38) / Math.max(38, p.lugar.length)));
    const t = ajustar(ctx, p.titulo, w, 230, 2);
    y += 80;
    t.lineas.forEach((l, i) => rotulo(ctx, l, x0, y + t.t * (0.8 + i * 1.04), t.t, { color: C.tinta }));
    y += t.lineas.length * t.t * 1.04 + 80;
    // Lo que dicen las gatas, abajo, como dos bocadillos sin adornos.
    const notas = ['zowe', 'mawi'].filter((q) => p.pie?.[q]).map((q) => {
      const n = ajustar(ctx, p.pie[q], w - 330, 80, 4, fina);
      return { q, ...n, alto: Math.max(230, n.lineas.length * n.t * 1.3) };
    });
    let yy = H - 300 - notas.reduce((s, n) => s + n.alto, 0) - (notas.length - 1) * 60;
    ctx.fillStyle = C.tapa;
    ctx.fillRect(x0, yy - 110, 150, 9);
    let c;
    for (let t = 96; t > 60; t -= 3) {
      c = ajustar(ctx, p.cuento, w, t, 9);
      if (y + c.lineas.length * c.t * 1.45 < yy - 190) break;
    }
    parrafo(ctx, c.lineas, x0, y, c.t, { alto: 1.45, color: C.tinta });
    for (const n of notas) {
      await ponerGata(ctx, `cara-${n.q}`, x0, yy + (n.alto - 210) / 2, 262);
      parrafo(ctx, n.lineas, x0 + 330, yy + (n.alto - n.lineas.length * n.t * 1.3) / 2, n.t, { fuente: fina, alto: 1.3, color: C.tinta });
      yy += n.alto + 60;
    }
    folio(ctx, p);
  },
  async comparacion(ctx, p) {
    const [x0, x1] = margenes(p);
    const [w, h] = encajar(p.foto, x1 - x0, 1700);
    const y = 230 + (1700 - h) / 2;
    const x = p.lado === 'izq' ? x1 - w : x0; // las dos, arrimadas al lomo
    await ponerFoto(ctx, p.foto, x, y, w, h);
    if (p.hora) rotulito(ctx, p.hora, x, y + h + 130, 56);
    rotulo(ctx, p.titulo, x, y + h + 330, ajustar(ctx, p.titulo, w, 190).t, { color: C.tinta });
    if (p.frase) {
      const f = ajustar(ctx, p.frase, w, 80, 3);
      parrafo(ctx, f.lineas, x, y + h + 400, f.t, { alto: 1.4, color: C.suave });
    }
    folio(ctx, p);
  },
  async galeria(ctx, p) {
    const [x0, x1] = [p.lado === 'izq' ? 160 : 190, p.lado === 'izq' ? L - 190 : L - 160];
    let y0 = 190;
    if (p.frase) {
      const f = ajustar(ctx, p.frase, x1 - x0, 110, 2);
      y0 += parrafo(ctx, f.lineas, x0, 210, f.t, { alto: 1.25, color: C.tinta }) + 90;
    }
    const cajas = filas(p.fotos.map(proporcion), x1 - x0, H - 270 - y0, 36);
    for (const [i, foto] of p.fotos.entries()) {
      const [x, y, w, h] = cajas[i];
      await ponerFoto(ctx, foto, x0 + x, y0 + y, w, h);
    }
    folio(ctx, p);
  },
  frase(ctx, p) {
    const [x0, x1] = margenes(p);
    const t = ajustar(ctx, p.frase, x1 - x0, 170, 5);
    parrafo(ctx, t.lineas, x0, (H - t.lineas.length * t.t * 1.25) / 2, t.t, { alto: 1.25, color: C.tinta });
    folio(ctx, p);
  },
  async cierre(ctx, p) {
    const [x0, x1] = margenes(p);
    const t = ajustar(ctx, LIBRO.cierre, x1 - x0, 160, 6);
    const alto = parrafo(ctx, t.lineas, x0, 480, t.t, { alto: 1.28, color: C.tinta });
    const f = ajustar(ctx, LIBRO.firma, x1 - x0, 66, 1, fina);
    parrafo(ctx, f.lineas, x0, 480 + alto + 70, f.t, { fuente: fina, color: C.tapa });
    const w = 1240;
    await ponerGata(ctx, 'juntas-duermen', (x0 + x1 - w) / 2, H - 420 - w * (256 / 462), w);
  },
  contra(ctx) {
    lisa(ctx, C.tapa);
    gataPlana(ctx, L / 2 - 105, 1330, 1.7, -1, { pelo: '#a8703f', sombra: '#6b4122', rayas: true, bufanda: C.oro });
    gataPlana(ctx, L / 2 + 105, 1330, 1.62, 1, { pelo: '#fffaf0', sombra: '#cdbfb0', bufanda: C.oro });
    let y = 1500;
    for (const frase of LIBRO.contra.match(/[^.]+\.?/g) || []) {
      const t = ajustar(ctx, frase.trim(), 1300, 74, 3, fina);
      y += parrafo(ctx, t.lineas, L / 2, y, t.t, { fuente: fina, alinear: 'center', color: C.rosa, alto: 1.4 }) + 20;
    }
  },
};

// Una página (y una foto) cada vez, pida quien pida: así la pantalla y el PDF no se pelean por la memoria.
// Las pasadas rápidas (solo miniaturas) tienen su propia cola y no esperan a las buenas.
const colas = { buena: Promise.resolve(), rapida: Promise.resolve() };
export function dibujarPagina(pagina, canvas, px, { rapida = false } = {}) {
  const cual = rapida ? 'rapida' : 'buena';
  const turno = colas[cual].then(async () => {
    await cargarFuentes();
    canvas.width = px;
    canvas.height = Math.round((px * ALTO) / ANCHO);
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('No hay memoria para el lienzo');
    ctx.rapida = rapida;
    ctx.setTransform(px / L, 0, 0, canvas.height / H, 0, 0);
    ctx.textBaseline = 'alphabetic';
    lisa(ctx, C.papel);
    await DIBUJOS[pagina.tipo](ctx, pagina);
  });
  colas[cual] = turno.catch(() => {});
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
  entero: 'Ver el libro abierto',
  cerca: 'Acercar',
  pista: 'Pasa las hojas con el dedo. Toca en el centro para ver el libro entero.',
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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
    raiz.innerHTML = `${gata('juntas-duermen')}<p class="texto" role="alert">${esc(TEXTOS.errores.generico)}</p>
      <button type="button" class="btn">${esc(T.seguir)}</button>`;
    raiz.querySelector('.btn').onclick = () => montarLibro(el);
  };
  try {
    const lista = preparar();
    if (!get().libroAbierto) await descubrir(raiz, lista, vivo);
    else await lista;
    if (!vivo()) return;
    lector.montar({ frase: LIBRO.reveladora.at(-1) });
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
    await espera(350);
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

// El libro es siempre un libro abierto: tapas, taco de hojas y dos páginas. En vertical, la vista se acerca a una página
// y pasa a la de al lado cruzando el lomo; tocando en el centro se aleja y se ve entero. En apaisado se ve entero siempre.
const PASOS = 8; // tiras en las que se curva la hoja al pasar
function crearLector(raiz, paginas, vivo) {
  const N = paginas.length;
  const V = N / 2; // última pareja (0 es la tapa cerrada)
  let apaisado = false;
  let entero = false;
  let lado = 300;
  let vuelo = 6; // lo que la tapa sobresale de las hojas
  let taco = 6;
  let ancho = 390; // hueco disponible
  let n = 1; // página a la que se mira
  let cerrado = true;
  let mover = null; // { lo, hi, giro, k }
  let animando = null;
  const hojas = new Map(); // n -> { div, canvas, px }

  const amplio = () => apaisado || entero;
  const pareja = (m) => Math.floor(m / 2);
  const izq = (v) => (v > 0 ? 2 * v : 0);
  const der = (v) => (v < V ? 2 * v + 1 : 0);
  const esTapa = (m) => m === 1 || m === 2 || m >= N - 1;
  // Por dónde se pasa: de dos en dos con el libro entero; de cerca, de una en una y sin pararse en las guardas.
  const camino = () => paginas.map((p) => p.n).filter((m) => (amplio() ? m === 1 || esPar(m) : m !== 2 && m !== N - 1));
  const ajustada = (m) => (amplio() ? (m === 1 ? 1 : 2 * pareja(m)) : m === 2 ? 3 : m === N - 1 ? N - 2 : m);
  const vecina = (dir) => { const c = camino(); return c[c.indexOf(n) + dir]; };

  function medir() {
    const W = document.documentElement.clientWidth;
    const A = innerHeight;
    apaisado = W > A && W >= 600;
    ancho = apaisado ? W - 150 : W;
    const f = 2700 / 2100;
    lado = Math.max(170, Math.floor(apaisado ? Math.min((W - 190) / 2, (A - 40) / f, 720) : Math.min(W * 0.9, (A - 200) / f, 600)));
    vuelo = Math.max(4, Math.round(lado * 0.018));
    taco = Math.max(4, Math.round(lado * 0.02));
    raiz.classList.toggle('doble', apaisado);
    raiz.style.setProperty('--p', `${lado}px`);
    raiz.style.setProperty('--a', `${Math.round(lado * f)}px`);
    raiz.style.setProperty('--v', `${vuelo}px`);
    raiz.style.setProperty('--t', `${taco}px`);
  }
  const pixeles = () => Math.min(1500, Math.ceil(lado * (2160 / 2100) * Math.min(devicePixelRatio || 1, 3)));

  // ---- Páginas dibujadas ----
  function hoja(m) {
    if (!m || m > N) return null;
    let h = hojas.get(m);
    const px = pixeles();
    if (h && Math.abs(h.px - px) < px * 0.12) return h.div;
    const p = paginas[m - 1];
    if (!h) {
      h = { div: document.createElement('div') };
      h.div.className = 'pagina';
      h.div.setAttribute('role', 'img');
      h.div.setAttribute('aria-label', [p.leer.titulo, p.leer.sub, ...(p.leer.lineas || []).map((l) => l[1])].filter(Boolean).join('. ') || 'Foto');
      hojas.set(m, h);
    }
    h.px = px;
    const pasada = (rapida, tam) => {
      const canvas = document.createElement('canvas');
      return dibujarPagina(p, canvas, tam, { rapida }).then(() => {
        const sirve = hojas.get(m) === h && h.px === px && !(rapida && h.buena === px);
        if (!sirve) { canvas.width = canvas.height = 0; return; }
        const viejo = h.canvas;
        h.canvas = canvas;
        if (!rapida) h.buena = px;
        h.div.replaceChildren(canvas);
        h.div.classList.add('lista');
        if (mover?.giro && (m === der(pareja(mover.lo)) || m === izq(pareja(mover.hi)))) tiras();
        if (viejo) viejo.width = viejo.height = 0;
      });
    };
    // Primero con la miniatura, que es inmediata; la buena la sustituye en cuanto está.
    if (p.foto || p.fotos) pasada(true, Math.min(px, 700)).catch(() => {});
    pasada(false, px).catch(() => { h.px = 0; });
    return h.div;
  }
  function cercanas() {
    for (const d of [0, 1, -1, 2, 3, -2]) hoja(n + d > 0 ? n + d : 0);
    for (const [m, h] of hojas) {
      if (Math.abs(m - n) <= 5) continue;
      hojas.delete(m);
      h.div.remove();
      if (h.canvas) h.canvas.width = h.canvas.height = 0;
    }
  }

  const $ = (s) => raiz.querySelector(s);
  const llenar = (s, m) => {
    const d = hoja(m);
    const hueco = $(s);
    hueco.classList.toggle('vacio', !m);
    hueco.classList.toggle('dura', !!m && esTapa(m));
    if (d) { if (hueco.firstChild !== d || hueco.childNodes.length > 1) hueco.replaceChildren(d); } else hueco.replaceChildren();
  };

  // ---- Vista ----
  const vista = (m) => {
    const v = pareja(m);
    const x = amplio() ? (v === 0 ? -0.5 : v === V ? 0.5 : 0) : esPar(m) ? 0.5 : -0.5;
    return x * lado;
  };
  const escala = () => (entero && !apaisado ? (ancho - 22) / (2 * (lado + vuelo + taco)) : 1);
  function mirar(x, suave = false) {
    const t = $('.tomo');
    t.classList.toggle('suave', suave && !quieto());
    t.style.transform = `scale(${escala()}) translateX(${x}px)`;
  }
  // El taco de hojas adelgaza por un lado y engorda por el otro.
  function grosor(v) {
    const b = $('.bloque');
    b.classList.toggle('sin-izq', v === 0);
    b.classList.toggle('sin-der', v === V);
    const k = (v - 1) / Math.max(1, V - 2);
    b.style.setProperty('--ti', `${v > 1 ? 1 + (taco - 1) * k : 0}px`);
    b.style.setProperty('--td', `${v < V - 1 ? 1 + (taco - 1) * (1 - Math.max(0, k)) : 0}px`);
  }

  function pintar(suave = false) {
    const v = pareja(n);
    $('.giro').hidden = true;
    llenar('.lado-izq', izq(v));
    llenar('.lado-der', der(v));
    grosor(v);
    mirar(vista(n), suave);
    cercanas();
    const fin = n === N;
    const total = N - 4;
    const [a, b] = [n - 2, n - 1];
    $('.libro-cuenta').textContent = n === 1 || fin ? '' : amplio() ? (n === 2 ? `1 de ${total}` : n === N - 2 ? `${total} de ${total}` : `${a}-${b} de ${total}`) : `${a} de ${total}`;
    $('[data-ir="-1"]').disabled = n === 1;
    const sig = $('[data-ir="1"]');
    if (sig.classList.toggle('al-principio', fin) !== !sig.firstElementChild) sig.innerHTML = fin ? esc(T.otra) : icono('flecha');
    sig.setAttribute('aria-label', fin ? T.principio : T.siguiente);
    const lupa = $('[data-entero]');
    lupa.hidden = apaisado || n === 1 || fin;
    lupa.textContent = entero ? T.cerca : T.entero;
  }

  // ---- Pasar la hoja ----
  // La hoja que gira lleva delante la página derecha de `lo` y detrás la izquierda de `hi`, cortadas en tiras para que se curve.
  function tiras() {
    const delante = der(pareja(mover.lo));
    const detras = izq(pareja(mover.hi));
    const cuantas = mover.dura ? 1 : PASOS;
    const g = $('.giro');
    g.classList.toggle('dura', mover.dura);
    let caja = g;
    let lista = g.tiras;
    if (lista?.length !== cuantas) {
      g.replaceChildren();
      lista = g.tiras = [];
      for (let i = 0; i < cuantas; i++) {
        const t = document.createElement('div');
        t.className = i ? 'tira' : 'tira primera';
        t.style.width = i ? '100%' : `${100 / cuantas}%`;
        for (const c of ['frente', 'dorso']) {
          const cara = document.createElement('div');
          cara.className = `cara ${c}`;
          cara.append(document.createElement('canvas'));
          t.append(cara);
        }
        caja.append(t);
        lista.push(t);
        caja = t;
      }
    }
    lista.forEach((t, i) => {
      [delante, detras].forEach((m, c) => {
        const lienzo = t.children[c].firstChild;
        const origen = hojas.get(m)?.canvas;
        const x = lienzo.getContext('2d', { alpha: false });
        if (!origen?.width) {
          lienzo.width = lienzo.height = 8;
          x.fillStyle = m && paginas[m - 1].tipo === 'cubierta' ? C.tapa : C.papel;
          x.fillRect(0, 0, 8, 8);
          return;
        }
        const k = origen.width / 2160;
        // Cada tira lleva un poco de la siguiente (el píxel que la monta), para que no se vea la junta.
        const mas = cuantas > 1 ? (2100 / lado) * k : 0;
        const w = (2100 / cuantas) * k + mas;
        lienzo.width = Math.ceil(w);
        lienzo.height = Math.ceil(2700 * k);
        x.drawImage(origen, (30 + (c ? cuantas - 1 - i : i) * (2100 / cuantas)) * k - (c ? mas : 0), 30 * k, w, 2700 * k, 0, 0, lienzo.width, lienzo.height);
      });
    });
  }

  function empezar(dir) {
    const otra = vecina(dir);
    if (!otra) return false;
    const [lo, hi] = dir > 0 ? [n, otra] : [otra, n];
    const [va, vb] = [pareja(lo), pareja(hi)];
    mover = { lo, hi, dir, giro: va !== vb, k: dir > 0 ? 0 : 1, dura: va === 0 || vb === V };
    $('.tomo').classList.remove('suave');
    if (mover.giro) {
      llenar('.lado-izq', izq(va));
      llenar('.lado-der', der(vb));
      hoja(der(va)); hoja(izq(vb));
      grosor(dir > 0 ? Math.max(va, 1) : Math.min(vb, V - 1));
      $('.bloque').classList.toggle('sin-izq', va === 0);
      $('.bloque').classList.toggle('sin-der', vb === V);
      tiras();
      $('.giro').hidden = false;
    }
    doblar(mover.k);
    return true;
  }
  function doblar(k) {
    mover.k = k;
    mirar(vista(mover.lo) + (vista(mover.hi) - vista(mover.lo)) * k);
    if (!mover.giro) return;
    const { tiras: lista } = $('.giro');
    const comba = mover.dura ? 0 : 64 * Math.sin(Math.PI * k);
    const paso = lista.length > 1 ? comba / (lista.length - 1) : 0;
    const base = 180 * k - comba / 2;
    lista.forEach((t, i) => {
      t.style.transform = `rotateY(${-(i ? paso : base)}deg)`;
      // La sombra cambia poco a poco a lo ancho de cada tira: así no se ven los cortes
      const sombra = (j) => (Math.sin((Math.min(180, Math.max(0, base + paso * j)) * Math.PI) / 180) * 0.34).toFixed(3);
      t.style.setProperty('--s', sombra(i - 0.5));
      t.style.setProperty('--z', sombra(i + 0.5));
    });
    $('.tomo').style.setProperty('--sombra', Math.sin(Math.PI * k).toFixed(3));
  }
  function acabar(hasta, ritmo = 1) {
    const m = mover;
    return new Promise((ok) => {
      const desde = m.k;
      const dura = Math.max(140, (m.dura ? 900 : m.giro ? 640 : 330) * ritmo * Math.abs(hasta - desde));
      const t0 = performance.now();
      let cuadro;
      const fin = () => {
        cancelAnimationFrame(cuadro);
        animando = null;
        mover = null;
        n = hasta ? m.hi : m.lo;
        $('.tomo').style.setProperty('--sombra', 0);
        pintar();
        ok();
      };
      cuadro = requestAnimationFrame(function paso(t) {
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
    const prisa = !!animando;
    if (prisa) animando(); // se da por pasada la anterior
    if (dir > 0 && n === N) return prisa ? undefined : fundir(1); // que un toque de más no la devuelva al principio
    if (!vecina(dir)) return;
    if (quieto()) return fundir(vecina(dir));
    if (empezar(dir)) await acabar(dir > 0 ? 1 : 0);
  }
  function fundir(m) {
    n = m;
    pintar();
    const t = $('.escena');
    t.classList.remove('funde');
    void t.offsetWidth;
    t.classList.add('funde');
  }
  function alejar(si, m = n) {
    if (apaisado || n === 1 || n === N) return;
    animando?.();
    entero = si;
    n = ajustada(m);
    pintar(true);
  }

  // La tapa se abre con el libro entero a la vista y luego la vista se acerca a la primera página.
  async function abrir() {
    if (!cerrado) return;
    cerrado = false;
    actualizar((e) => { e.libroAbierto = Date.now(); });
    raiz.classList.remove('cerrado');
    $('.libro-frase')?.remove();
    medir();
    entero = !apaisado;
    pintar(true);
    if (!quieto()) await espera(420);
    if (!vivo()) return;
    await ir(1);
    if (!vivo() || apaisado) return;
    if (!quieto()) await espera(650);
    if (vivo() && entero && n === 2 && !mover) { alejar(false, 3); avisarGesto(); }
  }
  function avisarGesto() {
    const a = $('.libro-pista');
    a.textContent = T.pista;
    a.classList.add('ve');
    setTimeout(() => a.classList.remove('ve'), 5200);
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
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(ev.clientY - t.y)) return;
        if (!empezar(dx < 0 ? 1 : -1)) { t = null; return; }
        t.dir = mover.dir;
        t.x = ev.clientX; // para que no pegue un salto al arrancar
        try { escena.setPointerCapture(ev.pointerId); } catch {}
        return;
      }
      const largo = lado * escala() * (mover.giro ? (amplio() ? 1.6 : 0.95) : 0.95);
      const k = Math.min(1, Math.max(0, (-dx * t.dir) / largo));
      doblar(t.dir > 0 ? k : 1 - k);
    });
    const soltar = (ev, cancela) => {
      if (!t || ev.pointerId !== t.id) return;
      const s = t;
      t = null;
      const dx = ev.clientX - s.x;
      if (s.dir) {
        const andado = s.dir > 0 ? mover.k : 1 - mover.k;
        const rapido = (-dx * s.dir) / Math.max(1, ev.timeStamp - s.hora) > 0.3;
        const pasa = !cancela && (andado > 0.28 || rapido);
        acabar(pasa === s.dir > 0 ? 1 : 0);
      } else if (!cancela && Math.hypot(dx, ev.clientY - s.y) < 12) {
        if (cerrado) return abrir();
        const x = ev.clientX / document.documentElement.clientWidth;
        if (entero && !apaisado && n !== 1 && n !== N) return alejar(false, x < 0.5 ? n : n + 1); // tocar una página la acerca
        if (x > (apaisado ? 0.5 : 0.7)) { if (n < N) ir(1); } else if (x < (apaisado ? 0.5 : 0.3)) ir(-1);
        else alejar(true);
      } else if (!cancela && quieto() && !cerrado && Math.abs(dx) > 40) ir(dx < 0 ? 1 : -1);
    };
    escena.addEventListener('pointerup', (ev) => soltar(ev, false));
    escena.addEventListener('pointercancel', (ev) => soltar(ev, true));
  }

  const alTeclear = (ev) => {
    if (!vivo()) return removeEventListener('keydown', alTeclear);
    if (document.querySelector('dialog[open]') || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (cerrado) { if (ev.key === 'ArrowRight') abrir(); return; }
    if (ev.key === 'ArrowRight' && n < N) ir(1);
    else if (ev.key === 'ArrowLeft') ir(-1);
  };
  let reloj;
  const alCambiar = () => {
    clearTimeout(reloj);
    reloj = setTimeout(() => {
      if (!vivo()) return removeEventListener('resize', alCambiar);
      const antes = [apaisado, lado].join();
      const era = apaisado;
      medir();
      if ([apaisado, lado].join() === antes) return;
      if (era !== apaisado) { animando?.(); mover = null; if (apaisado) entero = false; }
      n = ajustada(n);
      pintar();
    }, 160);
  };

  return {
    // Dibuja ya las primeras páginas mientras hablan las gatas.
    adelantar(m) { medir(); for (let i = 1; i <= Math.min(N, m + 2); i++) hoja(i); },
    montar({ frase }) {
      medir();
      raiz.classList.add('cerrado');
      raiz.innerHTML = `
        <p class="titulo libro-frase" aria-live="polite">${esc(frase)}</p>
        <div class="escena"><div class="tomo">
          <div class="bloque" aria-hidden="true"><i class="tapa-izq"></i><i class="tapa-der"></i><i class="taco-izq"></i><i class="taco-der"></i></div>
          <div class="lado lado-izq"></div><div class="lado lado-der"></div>
          <div class="giro" aria-hidden="true" hidden></div>
        </div></div>
        <p class="libro-pista" aria-live="polite"></p>
        <button type="button" class="btn libro-abrir">${esc(T.abrir)}</button>
        <div class="libro-mandos">
          <button type="button" class="btn sec mini vuelta" data-ir="-1" aria-label="${T.anterior}">${icono('flecha')}</button>
          <span class="libro-centro"><span class="libro-cuenta" aria-live="polite"></span><button type="button" class="libro-lupa" data-entero></button></span>
          <button type="button" class="btn sec mini" data-ir="1" aria-label="${T.siguiente}">${icono('flecha')}</button>
        </div>`;
      raiz.querySelectorAll('[data-ir]').forEach((b) => { b.onclick = () => ir(Number(b.dataset.ir)); });
      $('[data-entero]').onclick = () => alejar(!entero);
      $('.libro-abrir').onclick = abrir;
      gestos();
      addEventListener('keydown', alTeclear);
      addEventListener('resize', alCambiar);
      scrollTo(0, 0);
      pintar();
    },
  };
}
