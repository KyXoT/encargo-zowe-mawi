// Exportación: PDF para imprenta, ZIP de originales y compartir. Sin librerías.
import { paginasLibro, dibujarPagina } from './libro.js';
import { retosActivos } from './fotos.js';
import { RETO_CERO } from './historia.js';
import { get, leerFoto, listarFotos, fotoDeReto } from './estado.js';

const ceder = () => new Promise((ok) => setTimeout(ok, 0));

// ---- PDF ----
const pt = (mm) => +((mm * 72) / 25.4).toFixed(4);
const [AN, AL] = [pt(216), pt(276)]; // 210 × 270 mm + 3 mm de sangrado por lado
const CAJA = `[0 0 ${AN} ${AL}]`;
const CORTE = `[${pt(3)} ${pt(3)} ${pt(213)} ${pt(273)}]`;

export function montarPDF(paginas, { titulo = '' } = {}) {
  const partes = [];
  const offsets = [];
  let pos = 0;
  // Las cadenas son siempre ASCII: longitud = bytes. Los JPEG no se leen, basta su size.
  const poner = (...trozos) => {
    for (const t of trozos) {
      partes.push(t);
      pos += t.size ?? t.length;
    }
  };
  const objeto = (n, ...cuerpo) => {
    offsets[n] = pos;
    poner(`${n} 0 obj\n`, ...cuerpo, '\nendobj\n');
  };
  const flujo = (n, dic, datos) =>
    objeto(n, `<< ${dic}/Length ${datos.size ?? datos.length} >>\nstream\n`, datos, '\nendstream');
  const utf16 = Array.from({ length: titulo.length }, (_, i) =>
    titulo.charCodeAt(i).toString(16).padStart(4, '0')).join('');

  poner('%PDF-1.4\n', new Uint8Array([37, 226, 227, 207, 211, 10]));
  objeto(1, '<< /Type /Catalog /Pages 2 0 R >>');
  const hijos = paginas.map((_, i) => `${4 + i * 3} 0 R`).join(' ');
  objeto(2, `<< /Type /Pages /Count ${paginas.length} /Kids [${hijos}] >>`);
  objeto(3, `<< /Title <FEFF${utf16.toUpperCase()}> >>`);
  paginas.forEach(({ jpeg, ancho, alto }, i) => {
    const n = 4 + i * 3;
    objeto(n, `<< /Type /Page /Parent 2 0 R /MediaBox ${CAJA} /BleedBox ${CAJA} /TrimBox ${CORTE} ` +
      `/Resources << /XObject << /Im ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    flujo(n + 1, '', `q ${AN} 0 0 ${AL} 0 0 cm /Im Do Q`);
    flujo(n + 2, `/Type /XObject /Subtype /Image /Width ${ancho} /Height ${alto} ` +
      '/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode ', jpeg);
  });

  const xref = pos;
  const total = offsets.length;
  poner(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let n = 1; n < total; n++) poner(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
  poner(`trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(partes, { type: 'application/pdf' });
}

const TAMANOS = [2551, 2048, 1600, 1200]; // 2551 px de ancho = 216 mm a 300 ppp

export async function generarPDF(alAvanzar) {
  const paginas = await paginasLibro();
  const canvas = document.createElement('canvas');
  const hechas = [];
  let t = 0; // si el móvil no puede con un tamaño, ya no se vuelve a subir
  try {
    for (const [i, pagina] of paginas.entries()) {
      for (;;) {
        try {
          await dibujarPagina(pagina, canvas, TAMANOS[t]);
          const jpeg = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.92));
          if (!jpeg || jpeg.size < 2048) throw new Error('El móvil no ha podido generar la página');
          hechas.push({ jpeg, ancho: canvas.width, alto: canvas.height });
          break;
        } catch (e) {
          canvas.width = canvas.height = 0;
          if (++t >= TAMANOS.length) throw e;
          await ceder();
        }
      }
      alAvanzar?.(i + 1, paginas.length);
      await ceder();
    }
  } finally {
    canvas.width = canvas.height = 0;
  }
  return montarPDF(hechas, { titulo: 'Navidades 2026' });
}

// ---- ZIP (sin compresión, sin ZIP64) ----
const TABLA = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
const TROZO = 1 << 20;
const MAX_BYTES = 0xffffffff;

async function crc32(blob) {
  let c = ~0;
  for (let o = 0; o < blob.size; o += TROZO) {
    const b = new Uint8Array(await blob.slice(o, o + TROZO).arrayBuffer());
    for (let i = 0; i < b.length; i++) c = TABLA[(c ^ b[i]) & 255] ^ (c >>> 8);
  }
  return ~c >>> 0;
}

function fechaDos(fecha) {
  let d = new Date(fecha ?? Date.now());
  if (Number.isNaN(d.getTime())) d = new Date();
  if (d.getFullYear() < 1980) d = new Date(1980, 0, 1);
  if (d.getFullYear() > 2107) d = new Date(2107, 11, 31, 23, 59, 58);
  return [
    (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  ];
}

// Campos little-endian: cada par es [bytes, valor].
function registro(campos, nombre) {
  const largo = campos.reduce((s, [n]) => s + n, 0);
  const salida = new Uint8Array(largo + (nombre?.length ?? 0));
  const v = new DataView(salida.buffer);
  let o = 0;
  for (const [n, valor] of campos) {
    if (n === 2) v.setUint16(o, valor, true);
    else v.setUint32(o, valor, true);
    o += n;
  }
  if (nombre) salida.set(nombre, largo);
  return salida;
}

function nombreLibre(ruta, usados) {
  const limpia = String(ruta).replace(/\\/g, '/').replace(/[\u0000-\u001f\u007f]/g, '')
    .split('/').filter((p) => p && p !== '.' && p !== '..').join('/') || 'archivo';
  const [, base, ext = ''] = limpia.match(/^(.*?[^/])(\.[^./]*)?$/);
  let nombre = limpia;
  // Sin distinguir mayúsculas: al descomprimir en Mac o iPhone se pisarían.
  for (let k = 2; usados.has(nombre.toLowerCase()); k++) nombre = `${base}-${k}${ext}`;
  usados.add(nombre.toLowerCase());
  return nombre;
}

export async function montarZip(entradas) {
  const partes = [];
  const central = [];
  const usados = new Set();
  const codificador = new TextEncoder();
  let pos = 0;
  let tamCentral = 0;
  const comprobar = (bytes) => {
    if (bytes > MAX_BYTES) throw new Error('El ZIP pasa de 4 GB: hay demasiadas fotos para un solo archivo');
  };
  for await (const { nombre, blob, fecha } of entradas) {
    if (central.length >= 65535) throw new Error('El ZIP no admite más de 65535 archivos');
    const n = codificador.encode(nombreLibre(nombre, usados));
    comprobar(pos + 30 + n.length + blob.size + tamCentral + 46 + n.length);
    const [hora, dia] = fechaDos(fecha);
    // versión 20, bit 11 (UTF-8), método 0, hora, fecha, CRC, tamaños, longitudes
    const comun = [[2, 20], [2, 0x0800], [2, 0], [2, hora], [2, dia],
      [4, await crc32(blob)], [4, blob.size], [4, blob.size], [2, n.length], [2, 0]];
    const local = registro([[4, 0x04034b50], ...comun], n);
    const dir = registro([[4, 0x02014b50], [2, 20], ...comun, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]], n);
    partes.push(local, blob);
    central.push(dir);
    pos += local.length + blob.size;
    tamCentral += dir.length;
  }
  const fin = registro([[4, 0x06054b50], [2, 0], [2, 0], [2, central.length], [2, central.length],
    [4, tamCentral], [4, pos], [2, 0]]);
  return new Blob([...partes, ...central, fin], { type: 'application/zip' });
}

const EXT = { jpg: 'jpg', jpeg: 'jpg', png: 'png', heic: 'heic', heif: 'heic', webp: 'webp' };
const extDeNombre = (nombre) => EXT[/\.([a-z0-9]+)$/i.exec(nombre || '')?.[1].toLowerCase()];
// El nombre manda: estado.js apunta 'image/jpeg' cuando el móvil no da el tipo.
const extension = (f) => extDeNombre(f.nombre) || EXT[(f.mime || f.blob.type || '').split('/')[1]] || 'jpg';
const sanearId = (id) => String(id).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
const dos = (n) => String(n).padStart(2, '0');

function nombreOriginal(f) {
  const n = String(f.nombre || 'foto').normalize('NFC').split(/[/\\]/).pop()
    .replace(/[\u0000-\u001f\u007f:*?"<>|]/g, '').replace(/^\.+/, '').trim() || 'foto';
  return extDeNombre(n) ? n : `${n}.${extension(f)}`;
}

export async function generarZip(alAvanzar) {
  const estado = get();
  const conFoto = (id) => estado.asignadas[id] || estado.sellos[id]?.fotoId;
  const activos = retosActivos(estado);
  const retos = activos.filter((r) => conFoto(r.id));
  const chofer = !!estado.sellos[RETO_CERO.id] && !activos.some((r) => r.id === RETO_CERO.id);
  const incluidos = chofer ? [RETO_CERO, ...retos] : retos;
  const usadas = new Set(incluidos.map((r) => estado.asignadas[r.id]));
  const descartes = (await listarFotos('camara')).filter((f) => !usadas.has(f.id));
  const total = incluidos.length + descartes.length;

  // Generador: solo se lee una foto cuando el ZIP ha terminado con la anterior.
  async function* fotos() {
    let hechas = 0;
    async function* una(leer, nombrar) {
      let foto = null;
      try { foto = await leer(); } catch {}
      if (foto?.blob) yield { nombre: nombrar(foto), blob: foto.blob, fecha: foto.ts };
      alAvanzar?.(++hechas, total);
      await ceder();
    }
    let num = 0;
    for (const r of incluidos) {
      const esChofer = chofer && r === RETO_CERO;
      yield* una(() => fotoDeReto(r.id),
        (f) => `${esChofer ? '00-en-el-coche' : `${dos(++num)}-${sanearId(r.id)}`}.${extension(f)}`);
    }
    let d = 0;
    for (const { id } of descartes) {
      yield* una(() => leerFoto(id), (f) => `descartes/${dos(++d)}-${nombreOriginal(f)}`);
    }
  }
  return montarZip(fotos());
}

// ---- Compartir ----
function descargar(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'descargado';
}

export function compartir(blob, nombre) {
  // Nada de await antes de navigator.share: iOS exige un toque reciente.
  try {
    const files = [new File([blob], nombre, { type: blob.type })];
    if (navigator.canShare?.({ files })) {
      return navigator.share({ files }).then(
        () => 'compartido',
        (e) => (e?.name === 'AbortError' ? 'cancelado' : descargar(blob, nombre)),
      );
    }
  } catch {}
  return Promise.resolve().then(() => descargar(blob, nombre));
}
