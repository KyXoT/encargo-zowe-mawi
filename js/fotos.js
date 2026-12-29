// Fotos (elegir, leer fecha, miniatura) y reglas de la ruta. Las reglas son funciones puras: reciben el estado y no tocan nada más.
import { PARADAS, CARTAS, RETO_CERO, VALOR_CARTAS } from './historia.js';

const LADO_MINI = 480;

// ---- Elegir fotos ----
let anterior = null; // selector abierto que quizá se canceló sin avisar (Safari antiguo)

// Hay que llamarla dentro de un toque: abre el selector en el acto. Si se cancela, devuelve [].
export function elegirFotos({ camara = false, varias = false } = {}) {
  anterior?.([]);
  return new Promise((ok) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (camara) input.setAttribute('capture', 'environment');
    input.multiple = varias && !camara;
    input.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;opacity:0';
    input.tabIndex = -1;
    input.setAttribute('aria-hidden', 'true');
    const fin = (ficheros) => {
      if (anterior === fin) anterior = null;
      input.remove();
      ok(ficheros);
    };
    anterior = fin;
    input.addEventListener('change', () => fin([...input.files]));
    input.addEventListener('cancel', () => fin([]));
    document.body.append(input); // iOS no dispara `change` si el input no está en la página
    input.click();
  });
}

// ---- Fecha EXIF ----
// Devuelve el ts de DateTimeOriginal (hora local de la cámara) o null. Admite un trozo inicial del JPEG.
export function leerFechaExif(buffer) {
  try {
    const v = new DataView(buffer);
    if (v.getUint16(0) !== 0xffd8) return null;
    let p = 2;
    while (p + 4 <= v.byteLength) {
      if (v.getUint8(p) !== 0xff) return null;
      const marca = v.getUint8(p + 1);
      if (marca === 0xff) { p += 1; continue; } // relleno
      if (marca === 0xda || marca === 0xd9) return null; // empiezan los píxeles
      const largo = v.getUint16(p + 2);
      if (largo < 2) return null;
      // «Exif\0\0» y después el bloque TIFF
      if (marca === 0xe1 && v.getUint32(p + 4) === 0x45786966 && v.getUint16(p + 8) === 0) return fechaTiff(v, p + 10);
      p += 2 + largo;
    }
  } catch {} // cabecera cortada o corrupta
  return null;
}

function fechaTiff(v, base) {
  const orden = v.getUint16(base);
  if (orden !== 0x4949 && orden !== 0x4d4d) return null;
  const le = orden === 0x4949;
  if (v.getUint16(base + 2, le) !== 42) return null;
  // Posición de la entrada con esa etiqueta dentro de un directorio, o 0
  const buscar = (dir, etiqueta) => {
    const n = v.getUint16(dir, le);
    for (let i = 0; i < n; i++) {
      const e = dir + 2 + i * 12;
      if (v.getUint16(e, le) === etiqueta) return e;
    }
    return 0;
  };
  const aExif = buscar(base + v.getUint32(base + 4, le), 0x8769);
  if (!aExif) return null;
  const e = buscar(base + v.getUint32(aExif + 8, le), 0x9003);
  if (!e || v.getUint32(e + 4, le) < 19) return null;
  const donde = base + v.getUint32(e + 8, le);
  let texto = '';
  for (let i = 0; i < 19; i++) texto += String.fromCharCode(v.getUint8(donde + i));
  const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/.exec(texto);
  if (!m) return null;
  const [a, mes, d, h, min, s] = m.slice(1).map(Number);
  if (a < 1990 || mes < 1 || mes > 12 || d < 1 || d > 31 || h > 23 || min > 59 || s > 59) return null;
  return new Date(a, mes - 1, d, h, min, s).getTime();
}

// ---- Preparar ----
// De una en una: dos fotos grandes descodificadas a la vez pueden tumbar Safari.
let cola = Promise.resolve();
export function prepararFoto(file) {
  const turno = cola.then(() => preparar(file));
  cola = turno.catch(() => {});
  return turno;
}

async function preparar(file) {
  const ts = leerFechaExif(await file.slice(0, 262144).arrayBuffer().catch(() => new ArrayBuffer(0)))
    || file.lastModified || Date.now();
  const { fuente, ancho, alto, soltar } = await descodificar(file);
  const lienzo = document.createElement('canvas');
  try {
    if (!ancho || !alto) throw new Error('foto vacía');
    const k = Math.min(1, LADO_MINI / Math.max(ancho, alto));
    lienzo.width = Math.max(1, Math.round(ancho * k));
    lienzo.height = Math.max(1, Math.round(alto * k));
    const c = lienzo.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(fuente, 0, 0, lienzo.width, lienzo.height);
    return { blob: file, mini: lienzo.toDataURL('image/jpeg', 0.8), ancho, alto, ts, nombre: file.name || 'foto.jpg' };
  } finally {
    soltar();
    lienzo.width = lienzo.height = 0; // iOS no libera el lienzo hasta que mide cero
  }
}

async function descodificar(file) {
  try {
    const b = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { fuente: b, ancho: b.width, alto: b.height, soltar: () => b.close() };
  } catch {} // navegador sin esa opción o formato que solo entiende <img>
  const url = URL.createObjectURL(file);
  const img = new Image();
  const soltar = () => { img.src = ''; URL.revokeObjectURL(url); };
  try {
    await new Promise((ok, mal) => {
      img.onload = ok;
      img.onerror = () => mal(new Error('foto ilegible'));
      img.src = url;
    });
  } catch (e) { soltar(); throw e; }
  return { fuente: img, ancho: img.naturalWidth, alto: img.naturalHeight, soltar };
}

// ---- Reglas de la ruta ----
export const esCarta = (id) => CARTAS.some((c) => c.id === id);
export const buscarReto = (id) => [RETO_CERO, ...PARADAS.flatMap((p) => p.retos), ...CARTAS].find((r) => r.id === id) || null;
export const paradaHecha = (e, parada) => parada.retos.every((r) => e.sellos[r.id]);

// Retos que cuentan: los de las paradas no saltadas (y los ya sellados de una saltada, para no perder su foto),
// con cada carta conseguida intercalada en el momento de la ruta en que se selló.
export function retosActivos(e) {
  const lista = PARADAS.flatMap((p) => p.retos.filter((r) => e.sellos[r.id] || !e.saltadas.includes(p.id)));
  const cartas = CARTAS.filter((c) => e.cartas.includes(c.id) && e.sellos[c.id])
    .sort((a, b) => e.sellos[a.id].ts - e.sellos[b.id].ts);
  for (const c of cartas) {
    let sitio = 0;
    lista.forEach((r, i) => { if (e.sellos[r.id] && e.sellos[r.id].ts <= e.sellos[c.id].ts) sitio = i + 1; });
    lista.splice(sitio, 0, c);
  }
  return lista;
}

export function progreso(e) {
  const activos = retosActivos(e);
  // Las cartas elegidas cuentan desde el principio, salvo que ya no hagan falta.
  const porCazar = e.ui?.perdonadas || !faltanPuntos(e) ? 0 : e.cartas.filter((id) => !e.sellos[id]).length;
  return { hechos: activos.filter((r) => e.sellos[r.id]).length, total: activos.length + porCazar };
}

export const valorDe = (ids) => CARTAS.filter((c) => ids.includes(c.id)).reduce((n, c) => n + c.valor, 0);
export const puntosCartas = (e) => valorDe(e.cartas.filter((id) => e.sellos[id]));
export const faltanPuntos = (e) => Math.max(0, VALOR_CARTAS - puntosCartas(e));

// Índice de la siguiente parada por hacer, o -1 si ya no queda ninguna.
export const siguienteParada = (e, desde = e.parada) => PARADAS.findIndex(
  (p, i) => i > desde && !e.saltadas.includes(p.id) && !paradaHecha(e, p));

// Las transiciones modifican el estado que reciben (van dentro de `actualizar`). `ui` guarda el punto exacto de la pantalla:
// { paso, cartasListas, facil, sello, vista, cambiando, final, perdonadas }.
// Repasando (hay `marca`) se pasa por todas las paradas, también por las hechas.
export const proxima = (e) => (e.marca
  ? PARADAS.findIndex((p, i) => i > e.parada && !e.saltadas.includes(p.id)) : siguienteParada(e));
export function avanzar(e) {
  const i = proxima(e);
  const { perdonadas } = e.ui || {};
  e.ui = { perdonadas };
  if (i < 0) e.ui.final = true;
  else { e.parada = i; e.llegada = false; }
}

export function sellar(e, retoId, { ts, fotoId = null }) {
  e.sellos[retoId] = { ts, fotoId };
}

export function saltarParadas(e, ids) {
  for (const p of PARADAS) if (ids.includes(p.id) && !e.saltadas.includes(p.id)) e.saltadas.push(p.id);
  if (e.fase === 'ruta' && !e.ui?.final && e.saltadas.includes(PARADAS[e.parada].id)) avanzar(e);
}

const ATAJO = ['metropolis', 'gran-via'];
export const paradasAtajo = (e) => PARADAS.filter(
  (p) => ATAJO.includes(p.id) && !e.saltadas.includes(p.id) && !paradaHecha(e, p)).map((p) => p.id);

// destino: 'parada:<id>' | 'final' | 'portada' | 'prologo' | 'viaje' | 'subida' | 'libro'
export function irA(e, destino, ahora = Date.now()) {
  recordar(e);
  const { perdonadas } = e.ui || {};
  e.ui = { perdonadas };
  if (destino.startsWith('parada:')) {
    const id = destino.slice(7);
    const i = PARADAS.findIndex((p) => p.id === id);
    if (i < 0) return;
    e.fase = 'ruta'; e.parada = i; e.llegada = false;
    e.saltadas = e.saltadas.filter((s) => s !== id);
  } else if (destino === 'final') {
    e.fase = 'ruta'; e.ui.final = true;
  } else e.fase = destino;
  if (e.fase === 'ruta') e.inicio ??= ahora;
}

// ---- Volver atrás ----
// Retroceder nunca borra nada: `marca` guarda el punto más lejano para poder retomarlo.
export function punto(e) {
  const ui = e.ui || {};
  return {
    portada: 0, prologo: 100 + Math.min(ui.paso || 0, 50), viaje: 200 + (ui.cartasListas ? 1 : 0),
    ruta: 300 + (ui.final ? 90 : e.parada * 2 + (e.llegada ? 1 : 0)), subida: 400, libro: 500,
  }[e.fase];
}
function recordar(e) {
  if (e.marca && punto(e.marca) >= punto(e)) return;
  const { sello, vista, cambiando, borrar, ...ui } = e.ui || {};
  e.marca = { fase: e.fase, parada: e.parada, llegada: e.llegada, ui };
}
// Al llegar otra vez al punto más lejano se acaba el repaso.
export function olvidarMarca(e) {
  if (e.marca && punto(e) >= punto(e.marca)) delete e.marca;
}
export function retomar(e) {
  if (!e.marca) return;
  const { perdonadas } = e.ui || {};
  Object.assign(e, e.marca);
  if (perdonadas) e.ui.perdonadas = true;
  delete e.marca;
  if (e.fase === 'ruta' && !e.ui.final && e.saltadas.includes(PARADAS[e.parada].id)) avanzar(e);
}
export function atras(e, pasosPrologo) {
  e.ui ??= {};
  const { ui } = e;
  for (const capa of ['sello', 'cambiando', 'vista', 'borrar']) if (ui[capa]) { delete ui[capa]; return; }
  if (e.fase === 'portada') return;
  recordar(e);
  const { perdonadas } = ui;
  const a = (fase, nueva = {}) => { e.fase = fase; e.ui = { perdonadas, ...nueva }; };
  const parada = PARADAS.reduce((n, p, i) => ((ui.final || i < e.parada) && !e.saltadas.includes(p.id) ? i : n), -1);
  if (e.fase === 'libro') a('subida');
  else if (e.fase === 'subida') a('ruta', { final: true });
  else if (e.fase === 'ruta' && e.llegada && !ui.final) e.llegada = false;
  else if (e.fase === 'ruta' && parada >= 0) { a('ruta'); e.parada = parada; e.llegada = true; }
  else if (e.fase === 'ruta') a('viaje', { cartasListas: true });
  else if (e.fase === 'viaje' && ui.cartasListas) a('viaje');
  else if (e.fase === 'viaje') a('prologo', { paso: pasosPrologo });
  else if (ui.paso) a('prologo', { paso: ui.paso - 1 });
  else a('portada');
}

// Cambia una carta no conseguida por otra que no esté elegida.
export function cambiarCarta(e, vieja, nueva) {
  const i = e.cartas.indexOf(vieja);
  if (i < 0 || e.sellos[vieja] || e.cartas.includes(nueva) || !esCarta(nueva)) return;
  e.cartas[i] = nueva;
}
