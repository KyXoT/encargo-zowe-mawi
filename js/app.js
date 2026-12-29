// Motor: pinta en <main id="app"> la pantalla que toca según el estado. Todo lo que hay que recordar vive en el estado
// (incluido `ui`, el punto exacto dentro de cada fase), así que recargar o bloquear el móvil no pierde nada.
import { cargar, get, actualizar, guardarFoto, leerFoto, borrarFoto } from './estado.js';
import { RETO_CERO, PARADAS, CARTAS, VALOR_CARTAS, TEXTOS as T } from './historia.js';
import {
  prepararFoto, elegirFotos, progreso, buscarReto, esCarta, paradaHecha, siguienteParada,
  valorDe, puntosCartas, faltanPuntos, avanzar, sellar, cambiarCarta,
} from './fotos.js';
import { gata, icono, sello, fiesta } from './arte.js';
import { svgMapa } from './mapa.js';
import { montarSecreto } from './secreto.js';

const app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---- Piezas ----
const boton = (accion, texto, { id = '', clase = '', icon = '' } = {}) =>
  `<button type="button" class="btn ${clase}" data-hacer="${accion}" data-id="${id}">${icon ? icono(icon) : ''}<span>${esc(texto)}</span></button>`;
const h1 = (texto) => `<h1 class="titulo" tabindex="-1" style="outline:none">${esc(texto)}</h1>`;
const p = (texto, clase = 'texto') => `<p class="${clase}">${esc(texto)}</p>`;
const pie = (...botones) => `<div class="pie">${botones.join('')}</div>`;
const corazon = `<span class="corazon" data-secreto aria-hidden="true">${icono('corazon')}</span>`;
// Habla la gata a la que el texto no nombra: Mawi cuenta lo de Zowe y al revés.
const dice = (texto, quien = texto.includes('Zowe') ? 'mawi' : 'zowe') =>
  `<div class="bocadillo ${quien}">${gata(quien)}<p>${esc(texto)}</p></div>`;
const marcoFoto = (retoId, alt) => `<div class="foto" data-foto="${retoId}" data-alt="${esc(alt)}" hidden></div>`;
const puntos = (n) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;

function cabecera(e) {
  if (e.fase !== 'ruta') return `<header class="barra">${corazon}</header>`;
  const { hechos, total } = progreso(e);
  const marcador = e.ui?.perdonadas ? '' : `${puntosCartas(e)}/${VALOR_CARTAS}`;
  return `<header class="barra">${corazon}<span class="progreso">${esc(T.ruta.progreso(hechos, total))}<progress max="${total}" value="${hechos}" aria-hidden="true"></progress></span>
    <button type="button" class="btn sec mini" data-hacer="verCartas" aria-label="${esc(T.ruta.cartasTitulo)}: ${puntosCartas(e)} de ${puntos(VALOR_CARTAS)}">${icono(e.ui?.perdonadas ? 'check' : 'salchicha')}<span>${marcador}</span></button></header>`;
}

const mapa = (e) => {
  const llegada = e.llegada || e.ui?.final;
  const hechas = PARADAS.filter((x) => paradaHecha(e, x)).map((x) => x.id);
  return `<div class="mapa">${svgMapa({
    paradas: PARADAS, actual: PARADAS[e.parada].id, hechas, saltadas: e.saltadas,
    reveladas: [...new Set([...hechas, ...(llegada ? [PARADAS[e.parada].id] : [])])],
  })}</div>`;
};

// Encargo completo: lo que piden, el truco y los botones de foto.
function tarjetaReto(e, reto, { extra = '' } = {}) {
  const hecho = e.sellos[reto.id];
  return `<section class="tarjeta" aria-labelledby="t-${reto.id}">
    ${icono(reto.id)}<h2 class="titulo" id="t-${reto.id}">${esc(reto.titulo)}</h2>
    ${reto.valor ? p(puntos(reto.valor), 'nota') : ''}
    ${reto.juntos ? `<p class="nota"><strong>Foto juntos: salís los dos</strong></p>` : ''}
    ${p(reto.encargo)}
    ${hecho ? p(reto.sello, 'nota') : p(`Truco: ${reto.truco}`, 'nota')}
    ${extra}
    ${hecho ? marcoFoto(reto.id, reto.titulo) : ''}
    ${botonesFoto(reto.id, hecho)}
  </section>`;
}
const botonesFoto = (id, hecho) =>
  boton('camara', hecho ? T.ruta.botonRepetir : T.ruta.botonFoto, { id, icon: 'camara', clase: hecho ? 'sec' : '' })
  + boton('galeria', 'Elegirla de la galería', { id, clase: 'sec mini' });

// ---- Pantallas ----
function portada() {
  const nombre = T.app.nombre.replace(/\s*Zowe y Mawi\s*$/, '');
  return `${gata('juntas')}
    <h1 class="titulo" tabindex="-1" style="outline:none;text-align:center" aria-label="${esc(T.app.nombre)}">${esc(nombre)}<img src="img/titulo.png" alt="" style="display:block;width:min(78vw,320px);height:auto;margin:4px auto 0"></h1>
    ${p(T.app.subtitulo, 'nota')}
    ${p(T.portada.entradilla)}
    <div style="display:flex;justify-content:center">${corazon}</div>
    ${pie(boton('empezar', T.portada.boton))}`;
}

function prologo(e) {
  const paso = e.ui?.paso || 0;
  const frase = T.prologo[paso];
  if (frase) {
    const juntas = frase.gata === 'juntas';
    return `${cabecera(e)}${juntas ? gata('juntas') : ''}
      <div class="bocadillo ${juntas ? '' : frase.gata}" style="margin-block:auto">${juntas ? '' : gata(frase.gata)}
        <h1 tabindex="-1" style="outline:none;font-weight:700;font-size:21px">${esc(frase.texto)}</h1></div>
      ${pie(boton('seguirPrologo', 'Seguir', { icon: 'flecha' }))}`;
  }
  const hecho = e.sellos[RETO_CERO.id];
  return `${cabecera(e)}${h1('Encargo de prueba')}${gata('juntas')}${tarjetaReto(e, RETO_CERO)}
    ${hecho ? pie(boton('seguirSello', 'Seguir', { id: RETO_CERO.id, icon: 'flecha' })) : ''}`;
}

const carta = (c, { accion, elegida = false, pulsable = true }) => `
  <button type="button" class="carta ${elegida ? 'elegida' : ''}" data-hacer="${accion}" data-id="${c.id}" ${pulsable ? `aria-pressed="${elegida}"` : ''}>
    ${icono(c.id)}<strong>${esc(c.titulo)}</strong><span>${esc(c.encargo)}</span><small>${puntos(c.valor)}</small></button>`;

function viaje(e) {
  const faltan = Math.max(0, VALOR_CARTAS - valorDe(e.cartas));
  if (!e.ui?.cartasListas || faltan) {
    return `${cabecera(e)}${h1(T.cartas.titulo)}${p(T.cartas.texto)}
      <div class="rejilla-cartas">${CARTAS.map((c) => carta(c, { accion: 'elegirCarta', elegida: e.cartas.includes(c.id) })).join('')}</div>
      <div class="pie"><p class="nota">${esc(T.cartas.faltan(faltan))}</p>
        <button type="button" class="btn" data-hacer="cartasListas" ${faltan ? 'disabled' : ''}>${esc(T.cartas.boton)}</button></div>`;
  }
  return `${cabecera(e)}${h1(T.viaje.titulo)}${gata('juntas')}${p(T.viaje.texto)}
    ${pie(boton('aparcado', T.viaje.boton), boton('volverACartas', 'Cambiar los encargos', { clase: 'sec mini' }))}`;
}

function ruta(e) {
  const ui = e.ui || {};
  if (ui.vista === 'cartas') return vistaCartas(e);
  if (ui.vista === 'mapa') return `${cabecera(e)}${h1('El mapa')}${mapa(e)}${pie(boton('volver', 'Volver', { clase: 'sec' }))}`;
  if (ui.final) return final(e);
  const parada = PARADAS[e.parada];
  return e.llegada ? enParada(e, parada) : pista(e, parada);
}

function pista(e, parada) {
  const enRuta = PARADAS.filter((x) => !e.saltadas.includes(x.id));
  // Con el atajo, a Callao se llega por otra calle.
  const atajo = parada.id === 'callao' && ['metropolis', 'gran-via'].every((id) => e.saltadas.includes(id));
  const facil = (atajo && T.ruta.pistaAtajo) || parada.pistaFacil;
  return `${cabecera(e)}${h1(e.parada === 0 ? 'Primera pista' : 'Siguiente pista')}
    ${p(`Parada ${enRuta.indexOf(parada) + 1} de ${enRuta.length}`, 'nota')}
    ${dice(parada.pista)}
    ${e.ui?.facil ? `<div class="tarjeta" id="facil">${p(facil)}</div>` : ''}
    ${mapa(e)}
    ${pie(boton('llegar', T.ruta.botonLlegar), e.ui?.facil ? '' : boton('pista', T.ruta.botonPista, { clase: 'sec', icon: 'pista' }))}`;
}

function enParada(e, parada) {
  const antes = parada.retos.some((r) => r.id === 'despues') && e.sellos.antes?.fotoId
    ? `${p('Así posasteis en el antes. Repetidla:', 'nota')}${marcoFoto('antes', 'La foto del antes, para repetir la pose')}` : '';
  return `${cabecera(e)}${h1(parada.nombre)}
    ${dice(parada.llegada)}
    ${p(T.ruta.aviso, 'nota')}
    ${parada.retos.map((r) => tarjetaReto(e, r, { extra: r.id === 'despues' ? antes : '' })).join('')}
    ${boton('verMapa', T.ruta.mapa, { clase: 'sec mini', icon: 'mapa' })}
    ${paradaHecha(e, parada) ? pie(boton('siguiente', siguienteParada(e) < 0 ? 'Terminar la ruta' : T.ruta.botonSiguiente, { icon: 'flecha' })) : ''}`;
}

function vistaCartas(e) {
  const elegidas = CARTAS.filter((c) => e.cartas.includes(c.id));
  const cambiando = e.ui.cambiando;
  const libres = CARTAS.filter((c) => !e.cartas.includes(c.id));
  const faltan = VALOR_CARTAS - valorDe(e.cartas);
  const cambio = libres.length && (cambiando || faltan > 0);
  if (cambio) {
    return `${cabecera(e)}${h1(cambiando ? `¿Por cuál cambias «${buscarReto(cambiando).titulo}»?` : 'Elige otro encargo')}
      ${cambiando ? '' : p(T.cartas.faltan(faltan))}
      <div class="rejilla-cartas">${libres.map((c) => carta(c, { accion: 'ponerCarta', pulsable: false })).join('')}</div>
      ${pie(boton(cambiando ? 'dejarCambio' : 'volver', cambiando ? 'Me quedo con la que tengo' : 'Volver a la ruta', { clase: 'sec' }))}`;
  }
  const pendientes = faltanPuntos(e);
  return `${cabecera(e)}${h1(T.ruta.cartasTitulo)}
    ${p(e.ui.perdonadas ? 'Zowe y Mawi han perdonado los que falten. Los puedes cazar igual.' : T.cartas.faltan(pendientes))}
    ${p(T.ruta.aviso, 'nota')}
    ${elegidas.map((c) => tarjetaReto(e, c, {
      extra: e.sellos[c.id] || !libres.length ? '' : boton('cambiar', T.cartas.cambiar, { id: c.id, clase: 'sec mini', icon: 'cambiar' }),
    })).join('')}
    ${pie(boton('volver', 'Volver a la ruta', { clase: 'sec' }))}`;
}

const final = (e) => `${cabecera(e)}${h1(T.final.titulo)}${gata('juntas')}
  ${faltanPuntos(e) ? `${dice(T.final.perdon, 'mawi')}` : ''}
  ${p(T.final.texto)}${mapa(e)}${pie(boton('terminar', T.final.boton))}`;

function selloPuesto(e, reto) {
  const parada = PARADAS[e.parada];
  const ultimoDeParada = e.fase === 'ruta' && !esCarta(reto.id) && paradaHecha(e, parada);
  const texto = esCarta(reto.id) ? 'Volver a la ruta'
    : ultimoDeParada && siguienteParada(e) >= 0 ? T.ruta.botonSiguiente : 'Seguir';
  return `${cabecera(e)}${h1(reto.titulo)}
    ${marcoFoto(reto.id, reto.titulo)}
    ${sello('Conseguida')}
    ${dice(reto.sello)}
    ${pie(boton('seguirSello', texto, { id: reto.id, icon: 'flecha' }), boton('camara', T.ruta.botonRepetir, { id: reto.id, clase: 'sec mini', icon: 'camara' }))}`;
}

// ---- Pintar ----
const PANTALLAS = { portada, prologo, viaje, ruta };
const MODULOS = {
  subida: async (el) => (await import('./subida.js')).montarSubida(el, { alTerminar: () => ir((e) => { e.fase = 'libro'; e.ui = {}; }) }),
  libro: async (el) => (await import('./libro.js')).montarLibro(el, {}),
};
let turno = 0;

const voz = document.createElement('div'); // región fija: anuncia el progreso sin repetirlo en cada pantalla
voz.setAttribute('aria-live', 'polite');
voz.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
document.body.append(voz);

// `quieto`: misma pantalla con un cambio pequeño; conserva el desplazamiento y el foco.
function pintar({ quieto = false } = {}) {
  const e = get();
  const mio = ++turno;
  const altura = [app.scrollTop, window.scrollY];
  const { hacer, id } = document.activeElement?.dataset || {};
  app.dataset.fase = e.fase;

  if (MODULOS[e.fase]) return pintarModulo(e, mio);
  const reto = e.ui?.sello && e.sellos[e.ui.sello] && buscarReto(e.ui.sello);
  app.innerHTML = reto ? selloPuesto(e, reto) : PANTALLAS[e.fase](e);
  ponerFotos(e, mio);

  if (e.fase === 'ruta') {
    const { hechos, total } = progreso(e);
    const texto = T.ruta.progreso(hechos, total);
    if (voz.textContent !== texto) voz.textContent = texto;
  }
  if (quieto) {
    app.scrollTop = altura[0];
    window.scrollTo(0, altura[1]);
    if (hacer) app.querySelector(`[data-hacer="${hacer}"][data-id="${id}"]`)?.focus({ preventScroll: true });
  } else arriba();
}
function arriba() {
  app.scrollTop = 0;
  window.scrollTo(0, 0);
  app.querySelector('h1')?.focus({ preventScroll: true });
}

async function pintarModulo(e, mio) {
  app.innerHTML = `${cabecera(e)}<div class="modulo" style="flex:1 0 auto;display:flex;flex-direction:column"><p class="cargando">Un momento…</p></div>`;
  const hueco = app.querySelector('.modulo');
  try {
    await MODULOS[e.fase](hueco);
    if (mio === turno) arriba();
  } catch (error) {
    console.error(error);
    if (mio === turno) hueco.innerHTML = p(T.errores.generico) + boton('recargar', 'Volver a intentarlo');
  }
}

async function ponerFotos(e, mio) {
  for (const marco of app.querySelectorAll('[data-foto]')) {
    const foto = await leerFoto(e.sellos[marco.dataset.foto]?.fotoId).catch(() => null);
    if (mio !== turno) return;
    if (!foto?.mini) continue;
    const img = new Image();
    img.src = foto.mini;
    img.alt = marco.dataset.alt;
    marco.replaceChildren(img);
    marco.hidden = false;
  }
}

function ir(cambio, opciones) {
  actualizar((e) => { e.ui ??= {}; cambio(e); });
  pintar(opciones);
}

let reloj;
function avisar(texto) {
  const el = document.getElementById('aviso');
  el.style.cssText = 'position:fixed;z-index:50;left:16px;right:16px;top:calc(12px + env(safe-area-inset-top));padding:14px 16px;'
    + 'background:var(--papel);color:var(--linea);border:3px solid var(--linea);border-radius:16px;font-size:17px;font-weight:700';
  el.textContent = texto;
  el.hidden = false;
  const quitar = () => { el.hidden = true; el.style.display = 'none'; el.textContent = ''; };
  el.onclick = quitar;
  clearTimeout(reloj);
  reloj = setTimeout(quitar, 9000);
}

// ---- Foto y sello ----
const conLimite = (promesa, ms) => Promise.race([
  promesa, new Promise((_, mal) => { setTimeout(() => mal(new Error('tarda demasiado')), ms); })]);

let ocupada = false;
async function hacerFoto(retoId, camara) {
  if (ocupada) return;
  const [file] = await elegirFotos({ camara }); // debe abrirse dentro del toque
  if (!file || ocupada) return;
  ocupada = true;
  app.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  const pulsado = app.querySelector(`[data-hacer="${camara ? 'camara' : 'galeria'}"][data-id="${retoId}"] span`);
  if (pulsado) pulsado.textContent = 'Guardando la foto…';

  const previo = get().sellos[retoId];
  let foto = null;
  let fotoId = null;
  let problema = '';
  try {
    foto = await conLimite(prepararFoto(file), 25000);
    try {
      fotoId = await conLimite(guardarFoto({ ...foto, tipo: 'sello', retoId }), 20000);
    } catch (error) {
      console.error(error);
      problema = error?.name === 'QuotaExceededError' ? T.errores.espacio : T.errores.generico;
    }
  } catch (error) {
    console.error(error);
    problema = T.errores.foto;
  }
  // El reto se sella pase lo que pase. Si una repetición falla, se queda la foto que había.
  const conserva = !fotoId && previo?.fotoId;
  const ahora = Date.now();
  const { inicio } = get();
  // Una foto de la galería cuenta a su hora solo si es de esta ruta.
  const ts = !camara && foto && inicio && foto.ts >= inicio && foto.ts <= ahora ? foto.ts : ahora;
  ocupada = false;
  ir((e) => {
    sellar(e, retoId, conserva ? previo : { ts, fotoId });
    e.ui.sello = retoId;
  });
  if (problema) avisar(problema);
  else fiesta(app);
  if (fotoId && previo?.fotoId) borrarFoto(previo.fotoId).catch(() => {});
}

// ---- Acciones de los botones ----
const ACCIONES = {
  empezar: () => ir((e) => { e.fase = 'prologo'; e.ui = { paso: 0 }; }),
  seguirPrologo: () => ir((e) => { e.ui.paso = (e.ui.paso || 0) + 1; }),
  elegirCarta: (id) => ir((e) => {
    e.cartas = e.cartas.includes(id) ? e.cartas.filter((c) => c !== id) : [...e.cartas, id];
  }, { quieto: true }),
  cartasListas: () => ir((e) => { e.ui.cartasListas = true; }),
  volverACartas: () => ir((e) => { e.ui.cartasListas = false; }),
  aparcado: () => ir((e) => {
    e.fase = 'ruta'; e.inicio ??= Date.now(); e.llegada = false;
    e.ui = { perdonadas: e.ui.perdonadas };
  }),
  pista: () => {
    ir((e) => { e.ui.facil = true; }, { quieto: true });
    const el = document.getElementById('facil');
    if (el) { el.tabIndex = -1; el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' }); }
  },
  llegar: () => ir((e) => { e.llegada = true; }),
  siguiente: () => ir(avanzar),
  verCartas: () => ir((e) => { e.ui.vista = 'cartas'; delete e.ui.sello; delete e.ui.cambiando; }),
  verMapa: () => ir((e) => { e.ui.vista = 'mapa'; }),
  volver: () => ir((e) => { delete e.ui.vista; delete e.ui.cambiando; }),
  cambiar: (id) => ir((e) => { e.ui.cambiando = id; }),
  dejarCambio: () => ir((e) => { delete e.ui.cambiando; }),
  ponerCarta: (id) => ir((e) => {
    if (e.ui.cambiando) cambiarCarta(e, e.ui.cambiando, id);
    else e.cartas.push(id);
    delete e.ui.cambiando;
  }),
  camara: (id) => hacerFoto(id, true),
  galeria: (id) => hacerFoto(id, false),
  seguirSello: (id) => ir((e) => {
    delete e.ui.sello;
    if (id === RETO_CERO.id) { e.fase = 'viaje'; e.ui = {}; }
    else if (esCarta(id)) { delete e.ui.vista; }
    else if (paradaHecha(e, PARADAS[e.parada])) avanzar(e);
  }),
  terminar: () => ir((e) => { e.fase = 'subida'; e.ui = {}; }),
  recargar: () => location.reload(),
};
app.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-hacer]');
  if (b && !b.disabled) ACCIONES[b.dataset.hacer]?.(b.dataset.id);
});

// ---- Arranque ----
cargar();
montarSecreto({ repintar: () => pintar(), avisar });
pintar();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
