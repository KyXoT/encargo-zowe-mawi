// Sin red después de la primera carga. Sube VERSION al publicar cambios.
const VERSION = 'encargo-v2';
const FUENTES = 'encargo-fuentes-v1';
const PLAZO = 2500;
let lentaHasta = 0; // con mala cobertura no se espera el plazo entero en cada fichero
// La misma URL que en index.html.
const HOJA = 'https://fonts.googleapis.com/css2?family=Caveat+Brush&family=Nunito:wght@400;700;800&display=swap';
const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/estilo.css', 'css/libro.css',
  ...['app', 'estado', 'fotos', 'secreto', 'arte', 'mapa', 'historia', 'subida', 'libro', 'exportar'].map((n) => `js/${n}.js`),
  ...['zowe', 'mawi', 'juntas', 'titulo', 'corazon', 'icono-180', 'icono-192', 'icono-512'].map((n) => `img/${n}.png`),
];

// Guardar nunca debe romper una respuesta (disco lleno, etc.).
async function guardar(cache, clave, res) {
  try { await (await caches.open(cache)).put(clave, res); } catch {}
}

// En modo cors si se puede, para no guardar respuestas opacas.
async function pedirFuente(peticion) {
  try { return await fetch(peticion.url || peticion, { mode: 'cors', credentials: 'omit' }); }
  catch { return fetch(peticion); }
}

async function fuente(peticion) {
  const url = peticion.url || peticion;
  let copia;
  try { copia = await (await caches.open(FUENTES)).match(url, { ignoreVary: true }); } catch {}
  // Una opaca no sirve para una petición cors.
  if (copia && !(copia.type === 'opaque' && peticion.mode === 'cors')) return copia;
  const res = await pedirFuente(peticion);
  if (res.ok || res.type === 'opaque') await guardar(FUENTES, url, res.clone());
  return res;
}

async function precargarFuentes() {
  const hoja = await fuente(HOJA);
  if (!hoja.ok) return;
  const urls = [...(await hoja.clone().text()).matchAll(/url\(\s*['"]?([^'")]+\.woff2)/g)];
  await Promise.allSettled(urls.map((m) => fuente(m[1])));
}

async function precargar() {
  await Promise.allSettled([
    ...ARCHIVOS.map(async (ruta) => {
      const res = await fetch(ruta, { cache: 'reload', signal: globalThis.AbortSignal?.timeout?.(30000) });
      if (res.ok) await guardar(VERSION, ruta, res);
    }),
    // Unas fuentes que no llegan no pueden dejar la instalación colgada.
    Promise.race([precargarFuentes(), new Promise((ok) => { setTimeout(ok, 10000); })]),
  ]);
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(precargar());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const nombre of await caches.keys()) {
      if (nombre.startsWith('encargo-') && nombre !== VERSION && nombre !== FUENTES) await caches.delete(nombre);
    }
    await self.clients.claim();
  })());
});

async function copiaDe(clave) {
  try {
    const res = await (await caches.open(VERSION)).match(clave, { ignoreSearch: true, ignoreVary: true });
    // Safari no admite una respuesta redirigida en una navegación.
    return res?.redirected ? new Response(res.body, res) : res;
  } catch {}
}

// Red primero; si falla, tarda o responde mal, la copia.
function redPrimero(e) {
  const { request } = e;
  const clave = request.url.split(/[?#]/)[0];
  const red = fetch(request, { cache: 'no-cache' }).catch(() => undefined);
  // Se actualiza la copia aunque la red llegue tarde.
  e.waitUntil(red.then((res) => res?.ok && guardar(VERSION, clave, res.clone())));
  e.respondWith((async () => {
    let reloj;
    const aTiempo = await Promise.race([red, new Promise((ok) => { reloj = setTimeout(ok, Date.now() < lentaHasta ? 200 : PLAZO, 'tarde'); })]);
    clearTimeout(reloj);
    if (aTiempo === 'tarde') lentaHasta = Date.now() + 60000;
    if (aTiempo?.ok) return aTiempo;
    const copia = await copiaDe(clave) || (request.mode === 'navigate' ? await copiaDe('index.html') : undefined);
    return copia || await red || Response.error();
  })());
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(fuente(request).catch(() => Response.error()));
  } else if (url.origin === self.location.origin && url.href.startsWith(self.registration.scope)) {
    redPrimero(e);
  }
});
