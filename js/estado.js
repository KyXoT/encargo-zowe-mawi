// Estado del juego (localStorage) y almacén de fotos (IndexedDB). Todo se queda en este móvil.
const CLAVE = 'encargo-gatas-v1';
const inicial = () => ({
  version: 1,
  fase: 'portada', // portada | prologo | viaje | ruta | subida | libro
  parada: 0, // índice en PARADAS
  llegada: false, // true cuando ya ha pulsado «Ya estoy aquí» en la parada actual
  sellos: {}, // retoId -> { ts, fotoId }
  cartas: [], // ids de las cartas elegidas
  saltadas: [], // ids de paradas saltadas
  asignadas: {}, // retoId -> fotoId de la cámara
  inicio: null, // ts del comienzo de la ruta
});

let estado = inicial();
const oyentes = new Set();
const clon = (x) => JSON.parse(JSON.stringify(x));

// Lo guardado manda sobre la memoria: con dos pestañas abiertas, ninguna pisa a la otra. Devuelve si había algo distinto.
export function releer() {
  try {
    const texto = localStorage.getItem(CLAVE);
    const g = JSON.parse(texto);
    if (!g || g.version !== 1 || texto === JSON.stringify(estado)) return false;
    estado = { ...inicial(), ...g };
    return true;
  } catch { return false; }
}
let guardaBien = true;
// ¿Se puede guardar de verdad en este navegador?
export async function comprobarGuardado() {
  try {
    localStorage.setItem(`${CLAVE}-prueba`, '1');
    localStorage.removeItem(`${CLAVE}-prueba`);
    await abrir();
    return guardaBien;
  } catch { return false; }
}
export function cargar() {
  releer();
  navigator.storage?.persist?.().catch(() => {});
  return get();
}
export const get = () => clon(estado);
export function actualizar(fn) {
  if (guardaBien) releer(); // si no se pudo guardar, lo bueno está en la memoria
  const e = clon(estado);
  estado = fn(e) || e;
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); guardaBien = true; } catch { guardaBien = false; }
  oyentes.forEach((f) => f(get()));
  return get();
}
export function alCambiar(fn) { oyentes.add(fn); return () => oyentes.delete(fn); }
export async function reiniciar() {
  await tx('readwrite', (s) => s.clear());
  actualizar(() => inicial());
}

// ---- Fotos ----
let bd;
function abrir() {
  bd ??= new Promise((ok, mal) => {
    const r = indexedDB.open('encargo-gatas', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('fotos', { keyPath: 'id' });
    r.onsuccess = () => {
      r.result.onclose = () => { bd = undefined; };
      ok(r.result);
    };
    r.onerror = () => { bd = undefined; mal(r.error); };
  });
  return bd;
}
// Safari puede cortar la conexión con el móvil bloqueado: se abre otra y se repite una vez.
async function tx(modo, fn) {
  try { return await intento(modo, fn); } catch (error) {
    if (!['InvalidStateError', 'UnknownError', 'AbortError'].includes(error?.name)) throw error;
    bd = undefined;
    return intento(modo, fn);
  }
}
async function intento(modo, fn) {
  const db = await abrir();
  return new Promise((ok, mal) => {
    const t = db.transaction('fotos', modo);
    const p = fn(t.objectStore('fotos'));
    t.oncomplete = () => ok(p?.result);
    t.onerror = t.onabort = () => mal(t.error);
  });
}

// foto: { blob, tipo:'sello'|'camara', retoId?, ts, nombre, ancho, alto, mini(dataURL JPEG ~400px) }
export async function guardarFoto(foto) {
  const id = foto.id || `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  // Safari guarda mejor un ArrayBuffer que un Blob.
  const datos = await foto.blob.arrayBuffer();
  const { blob, ...resto } = foto;
  await tx('readwrite', (s) => s.put({ retoId: null, ...resto, id, datos, mime: blob.type || 'image/jpeg' }));
  return id;
}
const aFoto = (r) => {
  if (!r) return null;
  const { datos, mime, ...resto } = r;
  return { ...resto, mime, blob: new Blob([datos], { type: mime }) };
};
export const leerFoto = async (id) => (id ? aFoto(await tx('readonly', (s) => s.get(id))) : null);
// Lista sin los datos pesados, ordenada por hora.
export async function listarFotos(tipo) {
  let salida = [];
  await tx('readonly', (s) => {
    salida = [];
    s.openCursor().onsuccess = (ev) => {
      const c = ev.target.result;
      if (!c) return;
      const { datos, ...resto } = c.value;
      if (!tipo || resto.tipo === tipo) salida.push({ ...resto, peso: datos.byteLength });
      c.continue();
    };
  });
  return salida.sort((a, b) => a.ts - b.ts);
}
export async function borrarFoto(id) {
  await tx('readwrite', (s) => s.delete(id));
  actualizar((e) => {
    for (const k in e.asignadas) if (e.asignadas[k] === id) delete e.asignadas[k];
  });
}
// Pone (o quita, con null) una foto de la cámara en un reto. Una foto solo puede estar en un reto.
export function asignarFoto(retoId, fotoId) {
  actualizar((e) => {
    for (const k in e.asignadas) if (e.asignadas[k] === fotoId) delete e.asignadas[k];
    if (fotoId) e.asignadas[retoId] = fotoId; else delete e.asignadas[retoId];
  });
}
// La mejor foto de un reto: la de la cámara si la hay; si no, la del sello.
export async function fotoDeReto(retoId) {
  const camara = await leerFoto(estado.asignadas[retoId]);
  return camara || leerFoto(estado.sellos[retoId]?.fotoId);
}
