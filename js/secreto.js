// Menú de papá: se abre manteniendo pulsado 2 s cualquier corazón con `data-secreto`.
import { get, actualizar, reiniciar, listarFotos, comprobarGuardado } from './estado.js';
import { RETO_CERO, PARADAS, CARTAS, TEXTOS } from './historia.js';
import { avanzar, irA, saltarParadas, paradasAtajo, sellar, olvidarMarca } from './fotos.js';

const T = TEXTOS.secreto;
const ESPERA = 2000;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const opcion = (valor, texto) => `<option value="${valor}">${esc(texto)}</option>`;
const boton = (id, texto, clase = 'sec') => `<button type="button" class="btn ${clase}" data-secreta="${id}">${esc(texto)}</button>`;

let dialogo;
let repintar;
let avisar;
let archivo = null; // { blob, nombre } listo para compartir
let exportar; // js/exportar.js, cargado al generar
let generando = false;

export function montarSecreto(opciones) {
  ({ repintar, avisar } = opciones);
  dialogo = document.createElement('dialog');
  dialogo.className = 'dialogo';
  dialogo.setAttribute('aria-label', T.titulo);
  dialogo.innerHTML = `<h2 class="titulo">${esc(T.titulo)}</h2>
    <div data-zona="ruta"></div>
    <section class="tarjeta" data-zona="archivos">
      ${boton('pdf', T.pdf)}${boton('zip', T.originales)}
      <p class="nota" data-zona="avance" role="status"></p>
      ${boton('compartir', T.compartir, '')}
    </section>
    <p class="nota" data-zona="guardado" role="status"></p>
    <p class="nota" data-zona="version"></p>
    <div data-zona="reinicio"></div>
    ${boton('cerrar', T.cerrar, '')}`;
  document.body.append(dialogo);
  zona('compartir').hidden = true;
  dialogo.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-secreta]');
    if (b && !b.disabled) ACCIONES[b.dataset.secreta]?.();
  });
  escucharCorazon();
}
const zona = (n) => dialogo.querySelector(`[data-zona="${n}"],[data-secreta="${n}"]`);

// ---- Pulsación larga ----
function escucharCorazon() {
  let reloj;
  let origen;
  const soltar = () => { clearTimeout(reloj); reloj = null; };
  const corazon = (ev) => ev.target.closest?.('[data-secreto]');

  const estilo = document.createElement('style');
  estilo.textContent = '[data-secreto],[data-secreto] *{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;touch-action:none;-webkit-user-drag:none}'
    + '[data-secreto]{display:inline-flex;align-items:center;justify-content:center;min-width:52px;min-height:52px}';
  document.head.append(estilo);

  document.addEventListener('pointerdown', (ev) => {
    if (!corazon(ev) || !ev.isPrimary) return;
    soltar();
    origen = [ev.clientX, ev.clientY];
    reloj = setTimeout(() => { reloj = null; abrir(); }, ESPERA);
  });
  document.addEventListener('pointermove', (ev) => {
    if (reloj && Math.hypot(ev.clientX - origen[0], ev.clientY - origen[1]) > 40) soltar();
  });
  document.addEventListener('pointerup', soltar);
  document.addEventListener('pointercancel', soltar);
  // Sin esto, iOS saca la lupa o el menú de la imagen antes de los 2 s.
  document.addEventListener('touchstart', (ev) => { if (corazon(ev)) ev.preventDefault(); }, { passive: false });
  for (const tipo of ['contextmenu', 'selectstart', 'dragstart']) {
    document.addEventListener(tipo, (ev) => { if (corazon(ev)) ev.preventDefault(); });
  }
}

function abrir() {
  navigator.vibrate?.(40);
  refrescar();
  if (dialogo.open) return;
  if (dialogo.showModal) dialogo.showModal(); else dialogo.setAttribute('open', '');
  dialogo.scrollTop = 0;
}
function cerrar() {
  if (dialogo.close) dialogo.close(); else dialogo.removeAttribute('open');
}

// ---- Contenido según el estado ----
function destino(e) {
  if (e.fase !== 'ruta') return PARADAS[0];
  if (e.ui?.final) return PARADAS.at(-1);
  if (!e.llegada) return PARADAS[e.parada];
  return PARADAS.find((p, i) => i > e.parada && !e.saltadas.includes(p.id)) || PARADAS.at(-1);
}

function refrescar() {
  const e = get();
  zona('archivos').hidden = e.fase !== 'libro'; // antes de tiempo, delataría la sorpresa
  const p = destino(e);
  const enRuta = e.fase === 'ruta' && !e.ui?.final;
  const pendientes = [RETO_CERO, ...PARADAS.flatMap((x) => x.retos), ...CARTAS.filter((c) => e.cartas.includes(c.id))]
    .filter((r) => !e.sellos[r.id]);
  const enlace = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.mapa)}&travelmode=walking`;
  zona('ruta').innerHTML = `
    <section class="tarjeta">
      <p class="nota">Próxima parada, hacia las ${esc(p.hora)}</p>
      <p class="texto"><strong>${esc(p.nombre)}</strong><br>${esc(p.direccion)}</p>
      <a class="btn sec" href="${enlace}" target="_blank" rel="noopener">Ir a pie con Google Maps</a>
    </section>
    <section class="tarjeta">
      ${enRuta ? `<p class="nota">Ahora: ${esc(PARADAS[e.parada].nombre)}</p>${boton('saltar', T.saltar)}` : ''}
      ${paradasAtajo(e).length ? `${boton('atajo', T.atajo)}<p class="nota">Salta Metrópolis y Gran Vía: de Sol a Callao por Preciados.</p>` : ''}
      ${e.fase !== 'libro' ? boton('adelantar', T.adelantar) : ''}
      ${boton('perdonar', T.perdonar)}
    </section>
    <section class="tarjeta">
      <label class="nota" for="s-ir">Ir a cualquier punto</label>
      <select id="s-ir" style="${CAMPO}">
        ${opcion('portada', 'Portada')}${opcion('prologo', 'Prólogo')}${opcion('viaje', 'Viaje y encargos sueltos')}
        ${PARADAS.map((x, i) => opcion(`parada:${x.id}`, `${i + 1}. ${x.nombre}`)).join('')}
        ${opcion('final', 'Fin de la ruta')}${opcion('subida', 'Subir las fotos')}${opcion('libro', e.fase === 'libro' ? 'El libro' : 'La sorpresa')}
      </select>
      ${boton('ir', 'Ir')}
      ${pendientes.length ? `<label class="nota" for="s-reto">Dar un encargo por hecho</label>
      <select id="s-reto" style="${CAMPO}">${pendientes.map((r) => opcion(r.id, r.titulo)).join('')}</select>
      ${boton('darPorHecho', 'Dar por hecho')}` : ''}
    </section>`;
  zona('ruta').querySelector('#s-ir').value = e.fase === 'ruta'
    ? (e.ui?.final ? 'final' : `parada:${PARADAS[e.parada].id}`) : e.fase;
  pedirReinicio(false);
  contarGuardado(e);
}
// Lo que hay de verdad en este móvil, leído del almacén.
async function contarGuardado(e) {
  const p = zona('guardado');
  const versiones = (await globalThis.caches?.keys().catch(() => []) || []).filter((n) => /^encargo-v\d/.test(n)).map((n) => n.slice(9));
  zona('version').textContent = versiones.length ? `Versión ${versiones.join(' y ')}` : '';
  try {
    const [bien, fotos] = [await comprobarGuardado(), await listarFotos()];
    const hechos = Object.keys(e.sellos).length;
    const megas = fotos.reduce((s, f) => s + f.peso, 0) / 1e6;
    p.textContent = !bien ? 'Ojo: este navegador no deja guardar. Abre el enlace en Safari o Chrome, sin modo privado.'
      : !hechos && !fotos.length ? 'En este móvil no hay nada guardado: empieza desde el principio.'
        : `Guardado en este móvil: ${hechos} ${hechos === 1 ? 'encargo hecho' : 'encargos hechos'} y ${fotos.length} ${fotos.length === 1 ? 'foto' : 'fotos'}${fotos.length ? ` (${Math.max(1, Math.round(megas))} MB)` : ''}.`;
  } catch { p.textContent = 'No se ha podido leer lo guardado.'; }
}
const CAMPO = 'width:100%;min-height:52px;font:inherit;font-size:17px;margin:6px 0;padding:0 12px;color:var(--tinta);background:#fff;border:1.5px solid var(--borde);border-radius:12px';

function pedirReinicio(seguro) {
  zona('reinicio').innerHTML = seguro
    ? `<section class="tarjeta" role="alert"><p class="texto">Se borran la partida y todas las fotos guardadas en el juego. No se puede deshacer.</p>
        ${boton('confirmar', T.confirmar, '')}${boton('cancelar', T.cancelar)}</section>`
    : `${boton('principio', 'Verlo desde el principio, sin borrar')}${boton('reiniciar', T.reiniciar)}`;
}

function cambiar(fn) {
  actualizar((e) => { e.ui ??= {}; fn(e); olvidarMarca(e); });
  cerrar();
  repintar();
}

// Un paso adelante sin marcar nada como saltado: la foto de la cámara podrá ocupar su sitio al final.
function adelantar(e) {
  if (e.fase === 'ruta' && !e.ui.final) avanzar(e);
  else irA(e, { portada: 'prologo', prologo: 'viaje', viaje: `parada:${PARADAS[e.parada].id}`, ruta: 'subida', subida: 'libro' }[e.fase]);
}

const ACCIONES = {
  cerrar,
  saltar: () => cambiar((e) => saltarParadas(e, [PARADAS[e.parada].id])),
  atajo: () => cambiar((e) => saltarParadas(e, paradasAtajo(e))),
  adelantar: () => cambiar(adelantar),
  perdonar: () => cambiar((e) => { e.ui.perdonadas = true; }),
  principio: () => cambiar((e) => irA(e, 'portada')),
  ir: () => { const d = dialogo.querySelector('#s-ir').value; cambiar((e) => irA(e, d)); },
  darPorHecho: () => {
    const id = dialogo.querySelector('#s-reto').value;
    cambiar((e) => sellar(e, id, { ts: Date.now() }));
  },
  pdf: () => generar('generarPDF', 'navidades-2026-madrid.pdf'),
  zip: () => generar('generarZip', 'navidades-2026-fotos.zip'),
  compartir,
  reiniciar: () => pedirReinicio(true),
  cancelar: () => pedirReinicio(false),
  confirmar: async () => {
    try { await reiniciar(); } catch (error) {
      console.error(error);
      avisar(TEXTOS.errores.generico);
      cerrar();
      return;
    }
    archivo = null;
    zona('compartir').hidden = true;
    zona('avance').textContent = '';
    cerrar();
    repintar();
  },
};

// ---- PDF y originales ----
async function generar(funcion, nombre) {
  if (generando) return;
  generando = true;
  archivo = null;
  zona('compartir').hidden = true;
  zona('pdf').disabled = zona('zip').disabled = true;
  const avance = zona('avance');
  avance.textContent = 'Preparando… No bloquees el móvil.';
  // Si la pantalla se apaga, el móvil detiene el trabajo a medias.
  const vela = await navigator.wakeLock?.request('screen').catch(() => null);
  try {
    exportar ??= await import('./exportar.js');
    const blob = await exportar[funcion]((i, n) => { avance.textContent = `Preparando ${i} de ${n}… No bloquees el móvil.`; });
    archivo = { blob, nombre };
    avance.textContent = `Listo: ${nombre} (${Math.max(1, Math.round(blob.size / 1e6))} MB).`;
    zona('compartir').hidden = false;
  } catch (error) {
    console.error(error);
    avance.textContent = TEXTOS.errores.generico;
  } finally {
    generando = false;
    zona('pdf').disabled = zona('zip').disabled = false;
    vela?.release().catch(() => {});
  }
}

const RESULTADO = { compartido: 'Enviado.', descargado: 'Guardado en las descargas.', cancelado: 'No se ha enviado. Puedes volver a intentarlo.' };
async function compartir() {
  if (!archivo) return;
  try {
    // Sin nada que esperar antes: iOS exige que el toque sea reciente.
    zona('avance').textContent = RESULTADO[await exportar.compartir(archivo.blob, archivo.nombre)] || '';
  } catch (error) {
    console.error(error);
    zona('avance').textContent = TEXTOS.errores.generico;
  }
}
