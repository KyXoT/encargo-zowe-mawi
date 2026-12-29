// Sin red después de la primera carga. Sube VERSION al publicar cambios.
const VERSION = 'encargo-v6';
const FUENTES = 'encargo-fuentes-v1';
// La misma URL que en index.html.
const HOJA = 'https://fonts.googleapis.com/css2?family=Anton&family=Young+Serif&family=Nunito:wght@400;700;800&display=swap';
const ARCHIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/estilo.css', 'css/libro.css',
  ...['app', 'estado', 'fotos', 'secreto', 'arte', 'mapa', 'historia', 'subida', 'libro', 'exportar'].map((n) => `js/${n}.js`),
  ...['icono-180', 'icono-192', 'icono-512'].map((n) => `img/${n}.png`),
  ...'cara-mawi cara-zowe e-arenal e-callao e-granvia e-libro e-mayor e-metropolis e-muneco e-sol juntas juntas-cierra juntas-duermen juntas-fiesta m-angeles m-antes m-arbol m-castanas m-chofer m-churros m-copo m-corazon m-feo m-gato m-gorro m-raton m-reflejo m-reyes m-salchicha m-selfi-sol m-silueta m-sombras mawi mawi-acecha mawi-bola mawi-cierra mawi-duerme mawi-habla mawi-salta plano ventana ventana-cierra zowe zowe-cierra zowe-corazon zowe-duerme zowe-estira zowe-manta zowe-mira'.split(' ').map((n) => `img/${n}.webp`),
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
      // La versión en la dirección evita que un servidor intermedio dé un fichero viejo.
      const res = await fetch(`${ruta}?${VERSION}`, { cache: 'reload', signal: globalThis.AbortSignal?.timeout?.(30000) });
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
    let vieja = false;
    for (const nombre of await caches.keys()) {
      if (/^encargo-v[1-5]$/.test(nombre)) vieja = true;
      if (nombre.startsWith('encargo-') && nombre !== VERSION && nombre !== FUENTES) await caches.delete(nombre);
    }
    await self.clients.claim();
    // Hasta la v5, la página podía quedarse abierta con lo antiguo: se vuelve a cargar desde aquí.
    // Sin esperarla: la carga no puede empezar hasta que esto termine.
    if (vieja) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
  })());
});

async function copiaDe(clave) {
  try {
    const res = await (await caches.open(VERSION)).match(clave, { ignoreSearch: true, ignoreVary: true });
    // Safari no admite una respuesta redirigida en una navegación.
    return res?.redirected ? new Response(res.body, res) : res;
  } catch {}
}

// La copia primero: abre al instante y sin cobertura. Lo nuevo llega al cambiar VERSION, que instala otra copia entera.
async function copiaPrimero(request) {
  const clave = request.url.split(/[?#]/)[0];
  const copia = await copiaDe(clave);
  if (copia) return copia;
  let res;
  try { res = await fetch(request); } catch {}
  if (res?.ok) { await guardar(VERSION, clave, res.clone()); return res; }
  return (request.mode === 'navigate' && await copiaDe('index.html')) || res || Response.error();
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(fuente(request).catch(() => Response.error()));
  } else if (url.origin === self.location.origin && url.href.startsWith(self.registration.scope)) {
    e.respondWith(copiaPrimero(request));
  }
});
