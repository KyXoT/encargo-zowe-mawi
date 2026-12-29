// Motor: pinta en <main id="app"> la pantalla que toca según el estado. Todo lo que hay que recordar vive en el estado
// (incluido `ui`, el punto exacto dentro de cada fase), así que recargar o bloquear el móvil no pierde nada.
import { cargar, get, actualizar, releer, reiniciar, comprobarGuardado } from './estado.js';
import { RETO_CERO, PARADAS, CARTAS, VALOR_CARTAS, TEXTOS as T } from './historia.js';
import {
  progreso, buscarReto, esCarta, paradaHecha, proxima, atras, retomar, olvidarMarca,
  valorDe, puntosCartas, faltanPuntos, avanzar, sellar, cambiarCarta,
} from './fotos.js';
import { gata, icono, medalla, sello, fiesta, caricias, ruta as img } from './arte.js';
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
const dice = (texto, { quien = texto.includes('Zowe') ? 'mawi' : 'zowe', pose = quien } = {}) =>
  `<div class="bocadillo ${quien}">${gata(pose)}<p><b>${quien === 'zowe' ? 'Zowe' : 'Mawi'}</b>${esc(texto)}</p></div>`;
// Lámina a todo lo ancho con el título encima.
const ESCENAS = {
  'muneco-inicio': 'muneco', arenal: 'arenal', 'plaza-mayor': 'mayor', sol: 'sol', metropolis: 'metropolis',
  'gran-via': 'granvia', callao: 'callao', 'muneco-final': 'muneco',
};
const lamina = (escena, titulo, sub = '') => `<figure class="lamina"><img src="${img(`e-${escena}`)}" alt="" width="1080" height="810">
    <figcaption>${sub ? `<span>${esc(sub)}</span>` : ''}${h1(titulo)}</figcaption></figure>`;
const puntos = (n) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;

const volverAtras = `<button type="button" class="atras" data-hacer="atras" aria-label="Volver atrás">${icono('atras')}</button>`;
function cabecera(e) {
  // Repasando pantallas anteriores: un toque para volver al punto en el que se estaba.
  const repaso = e.marca ? `<div class="repaso">${boton('retomar', 'Volver a donde estaba', { clase: 'sec mini', icon: 'flecha' })}</div>` : '';
  if (e.fase !== 'ruta') return `<header class="barra">${volverAtras}${corazon}</header>${repaso}`;
  const { hechos, total } = progreso(e);
  const marcador = e.ui?.perdonadas ? '' : `${puntosCartas(e)}/${VALOR_CARTAS}`;
  return `<header class="barra">${volverAtras}${corazon}<span class="progreso">${esc(T.ruta.progreso(hechos, total))}<progress max="${total}" value="${hechos}" aria-hidden="true"></progress></span>
    <button type="button" class="btn sec mini" data-hacer="verCartas" aria-label="${esc(T.ruta.cartasTitulo)}: ${puntosCartas(e)} de ${puntos(VALOR_CARTAS)}">${e.ui?.perdonadas ? icono('check') : medalla('salchicha')}<span>${marcador}</span></button></header>${repaso}`;
}

const mapa = (e) => {
  const llegada = e.llegada || e.ui?.final;
  const hechas = PARADAS.filter((x) => paradaHecha(e, x)).map((x) => x.id);
  return `<div class="mapa">${svgMapa({
    paradas: PARADAS, actual: PARADAS[e.parada].id, hechas, saltadas: e.saltadas,
    reveladas: [...new Set([...hechas, ...(llegada ? [PARADAS[e.parada].id] : [])])],
  })}</div>`;
};

// Encargo completo: lo que piden, el truco y el botón para darlo por hecho. Las fotos se quedan en la cámara hasta el final.
function tarjetaReto(e, reto, { extra = '' } = {}) {
  const hecho = e.sellos[reto.id];
  return `<section class="tarjeta reto ${hecho ? 'hecho' : ''}" aria-labelledby="t-${reto.id}">
    <div class="cabeza">${medalla(reto.id)}<div><h2 class="titulo" id="t-${reto.id}">${esc(reto.titulo)}</h2>
      ${reto.valor ? `<span class="chapa">${puntos(reto.valor)}</span>` : ''}${reto.juntos ? '<span class="chapa roja">Foto juntos</span>' : ''}</div>${hecho ? `<span class="visto">${icono('check')}</span>` : ''}</div>
    ${hecho ? p(reto.sello) : `${p(reto.encargo)}<details class="truco"><summary>Un truco para la foto</summary><p>${esc(reto.truco)}</p></details>${extra}
    ${boton('hecha', T.ruta.botonHecha, { id: reto.id, icon: 'camara' })}`}
    ${hecho ? boton('deshacer', T.ruta.botonDeshacer, { id: reto.id, clase: 'texto-solo' }) : ''}
  </section>`;
}

// ---- Pantallas ----
function portada(e) {
  const pies = e.ui?.borrar
    ? `${p('Se borra todo lo que habéis hecho, también las fotos subidas aquí. No se puede deshacer.')}${boton('borrarTodo', 'Sí, borrar y empezar')}${boton('atras', 'Mejor no', { clase: 'sec' })}`
    : e.marca
      ? `${boton('retomar', 'Seguir donde estábamos')}${boton('empezar', 'Verlo desde el principio', { clase: 'sec' })}${boton('borrar', 'Empezar de cero', { clase: 'texto-solo' })}`
      : `${p(T.portada.entradilla)}${boton('empezar', T.portada.boton)}`;
  return `<div class="ventana" aria-hidden="true"><img src="${img('ventana')}" alt="" width="756" height="1344"><img class="parpados" src="${img('ventana-cierra')}" alt="" width="310" height="160"></div>
    <div class="cubierta"><h1 class="titulo" tabindex="-1" aria-label="${esc(T.app.nombre)}"><small>El encargo de</small>Zowe y Mawi</h1></div>
    <div class="pie">${pies}</div>${corazon}`;
}

function prologo(e) {
  const paso = e.ui?.paso || 0;
  const frase = T.prologo[paso];
  if (frase) {
    const nombre = { zowe: 'Zowe', mawi: 'Mawi', juntas: 'Mawi y Zowe' }[frase.gata];
    return `${cabecera(e)}<div class="charla ${frase.gata}">
        <div class="globo"><b>${nombre}</b><h1 tabindex="-1">${esc(frase.texto)}</h1></div>${gata(frase.pose || frase.gata)}</div>
      ${pie(`<div class="pasos" aria-hidden="true">${T.prologo.map((_, i) => `<i class="${i === paso ? 'aqui' : i < paso ? 'visto' : ''}"></i>`).join('')}</div>`, boton('seguirPrologo', 'Seguir', { icon: 'flecha' }))}`;
  }
  const hecho = e.sellos[RETO_CERO.id];
  return `${cabecera(e)}${h1('El primer encargo')}${gata('mawi-acecha', { clase: 'media' })}${tarjetaReto(e, RETO_CERO)}
    ${hecho ? pie(boton('seguirSello', 'Seguir', { id: RETO_CERO.id, icon: 'flecha' })) : ''}`;
}

const carta = (c, { accion, elegida = false, pulsable = true }) => `
  <button type="button" class="carta ${elegida ? 'elegida' : ''}" data-hacer="${accion}" data-id="${c.id}" ${pulsable ? `aria-pressed="${elegida}"` : ''}>
    ${medalla(c.id)}<span><strong>${esc(c.titulo)}</strong>${esc(c.encargo)}<small>${puntos(c.valor)}</small></span></button>`;

function viaje(e) {
  const faltan = Math.max(0, VALOR_CARTAS - valorDe(e.cartas));
  if (!e.ui?.cartasListas || faltan) {
    return `${cabecera(e)}${h1(T.cartas.titulo)}${p(T.cartas.texto)}
      <div class="rejilla-cartas">${CARTAS.map((c) => carta(c, { accion: 'elegirCarta', elegida: e.cartas.includes(c.id) })).join('')}</div>
      <div class="pie"><p class="nota">${esc(T.cartas.faltan(faltan))}</p>
        <button type="button" class="btn" data-hacer="cartasListas" ${faltan ? 'disabled' : ''}>${esc(T.cartas.boton)}</button></div>`;
  }
  return `${cabecera(e)}${h1(T.viaje.titulo)}<div class="aire">${gata('juntas-duermen')}</div>${p(T.viaje.texto)}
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

// Alguna pista con otra postura, para que no estén siempre sentadas.
const POSE_PISTA = { arenal: { pose: 'mawi-acecha' }, 'gran-via': { pose: 'zowe-manta' }, metropolis: { pose: 'mawi-salta' } };

function pista(e, parada) {
  const enRuta = PARADAS.filter((x) => !e.saltadas.includes(x.id));
  // Con el atajo, a Callao se llega por otra calle.
  const atajo = parada.id === 'callao' && ['metropolis', 'gran-via'].every((id) => e.saltadas.includes(id));
  const facil = (atajo && T.ruta.pistaAtajo) || parada.pistaFacil;
  return `${cabecera(e)}${h1(e.parada === 0 ? 'Primera pista' : 'Siguiente pista')}
    ${p(`Parada ${enRuta.indexOf(parada) + 1} de ${enRuta.length}`, 'nota')}
    ${dice(parada.pista, POSE_PISTA[parada.id])}
    ${e.ui?.facil ? `<div class="tarjeta facil" id="facil">${p(facil)}</div>` : ''}
    ${mapa(e)}
    ${pie(boton('llegar', T.ruta.botonLlegar), e.ui?.facil ? '' : boton('pista', T.ruta.botonPista, { clase: 'sec', icon: 'pista' }))}`;
}

function enParada(e, parada) {
  return `${cabecera(e)}${lamina(ESCENAS[parada.id], parada.nombre, `Parada ${PARADAS.filter((x) => !e.saltadas.includes(x.id)).indexOf(parada) + 1}`)}
    ${dice(parada.llegada)}
    ${paradaHecha(e, parada) ? '' : p(T.ruta.aviso, 'nota')}
    ${parada.retos.map((r) => tarjetaReto(e, r)).join('')}
    ${boton('verMapa', T.ruta.mapa, { clase: 'sec mini', icon: 'mapa' })}
    ${paradaHecha(e, parada) || e.marca ? pie(boton('siguiente', proxima(e) < 0 ? 'Terminar la ruta' : T.ruta.botonSiguiente, { icon: 'flecha' })) : ''}`;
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

const final = (e) => `${cabecera(e)}${h1(T.final.titulo)}${gata('juntas-fiesta', { clase: 'salta' })}
  ${faltanPuntos(e) ? dice(T.final.perdon) : ''}
  ${p(T.final.texto)}${mapa(e)}${pie(boton('terminar', T.final.boton))}`;

function selloPuesto(e, reto) {
  const parada = PARADAS[e.parada];
  const ultimoDeParada = e.fase === 'ruta' && !esCarta(reto.id) && paradaHecha(e, parada);
  const texto = esCarta(reto.id) ? 'Volver a la ruta'
    : ultimoDeParada && proxima(e) >= 0 ? T.ruta.botonSiguiente : 'Seguir';
  return `${cabecera(e)}${sello(reto.id)}${h1(reto.titulo)}
    ${dice(reto.sello, POSE_SELLO[reto.id])}
    ${pie(boton('seguirSello', texto, { id: reto.id, icon: 'flecha' }), boton('deshacer', T.ruta.botonDeshacer, { id: reto.id, clase: 'texto-solo' }))}`;
}
const POSE_SELLO = {
  corazon: { pose: 'zowe-corazon' }, 'selfi-sol': { pose: 'zowe-corazon' }, antes: { pose: 'zowe-manta' }, copo: { pose: 'mawi-salta' },
  sombras: { pose: 'mawi-acecha' }, gorro: { pose: 'mawi-bola' }, castanas: { pose: 'zowe-manta' }, despues: { pose: 'zowe-estira' },
};

// ---- Pintar ----
const PANTALLAS = { portada, prologo, viaje, ruta };
const MODULOS = {
  subida: async (el) => (await import('./subida.js')).montarSubida(el, { alTerminar: () => ir((e) => { e.fase = 'libro'; limpiar(e); }) }),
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

const limpiar = (e, ui = {}) => { e.ui = { perdonadas: e.ui?.perdonadas, ...ui }; };
function ir(cambio, opciones = {}) {
  actualizar((e) => { e.ui ??= {}; cambio(e); olvidarMarca(e); });
  if (!opciones.quieto && !opciones.atras) apuntar();
  pintar(opciones);
}

// ---- Botón o gesto «atrás» del móvil ----
// Cada pantalla deja una entrada en el historial; al retroceder, se vuelve a la pantalla anterior en vez de salir de la página.
let entrada = history.state?.n || 0;
function apuntar() {
  try { history.pushState({ n: entrada + 1 }, ''); entrada += 1; } catch {}
}
const ocupada = () => app.querySelector('.subida-proceso'); // a medio subir fotos no se sale
function retroceder() {
  if (!ocupada()) ir((e) => atras(e, T.prologo.length), { atras: true });
}
addEventListener('popstate', (ev) => {
  const n = ev.state?.n || 0;
  const haciaAtras = n < entrada;
  entrada = n;
  if (!haciaAtras) return;
  const abierto = document.querySelector('dialog[open]');
  if (abierto) abierto.close();
  else if (ocupada()) apuntar();
  else retroceder();
});

let reloj;
function avisar(texto) {
  const el = document.getElementById('aviso');
  el.className = 'aviso';
  el.textContent = texto;
  el.hidden = false;
  const quitar = () => { el.hidden = true; el.textContent = ''; };
  el.onclick = quitar;
  clearTimeout(reloj);
  reloj = setTimeout(quitar, 9000);
}

// ---- Acciones de los botones ----
const ACCIONES = {
  empezar: () => ir((e) => { e.fase = 'prologo'; limpiar(e, { paso: 0 }); }),
  atras: retroceder,
  retomar: () => ir(retomar),
  borrar: () => ir((e) => { e.ui.borrar = true; }),
  borrarTodo: async () => {
    try { await reiniciar(); } catch (error) { console.error(error); avisar(T.errores.generico); }
    pintar();
  },
  seguirPrologo: () => ir((e) => { e.ui.paso = (e.ui.paso || 0) + 1; }),
  elegirCarta: (id) => ir((e) => {
    e.cartas = e.cartas.includes(id) ? e.cartas.filter((c) => c !== id) : [...e.cartas, id];
  }, { quieto: true }),
  cartasListas: () => ir((e) => { e.ui.cartasListas = true; }),
  volverACartas: () => ir((e) => { e.ui.cartasListas = false; }),
  aparcado: () => ir((e) => {
    e.fase = 'ruta'; e.inicio ??= Date.now(); e.llegada = false;
    if (e.marca) e.parada = Math.max(0, PARADAS.findIndex((x) => !e.saltadas.includes(x.id)));
    limpiar(e);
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
  hecha: (id) => {
    ir((e) => { sellar(e, id, { ts: Date.now() }); e.ui.sello = id; });
    fiesta(document.body);
  },
  deshacer: (id) => ir((e) => { delete e.sellos[id]; delete e.ui.sello; }),
  seguirSello: (id) => ir((e) => {
    delete e.ui.sello;
    if (id === RETO_CERO.id) { e.fase = 'viaje'; limpiar(e); }
    else if (esCarta(id)) { delete e.ui.vista; }
    else if (paradaHecha(e, PARADAS[e.parada])) avanzar(e);
  }),
  terminar: () => ir((e) => { e.fase = 'subida'; limpiar(e); }),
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
caricias(app);
comprobarGuardado().then((bien) => {
  if (!bien) avisar('Este navegador no deja guardar la partida. Abre el enlace en Safari o en Chrome, sin modo incógnito.');
});
// Si se ha seguido jugando en otra pestaña, esta se pone al día al volver.
const ponerAlDia = () => { if (!document.hidden && !ocupada() && releer()) pintar(); };
document.addEventListener('visibilitychange', ponerAlDia);
addEventListener('storage', ponerAlDia);
if ('serviceWorker' in navigator) {
  const habia = navigator.serviceWorker.controller;
  // Versión nueva: se recarga sola, salvo si se están subiendo las fotos. La partida está guardada.
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia && get().fase !== 'subida') location.reload(); });
  const registrar = () => navigator.serviceWorker.register('sw.js').then((r) => {
    // Al volver al juego, aunque llevara horas abierto, se mira si hay algo nuevo.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
    addEventListener('pageshow', (ev) => { if (ev.persisted) r.update().catch(() => {}); });
  }).catch(() => {});
  if (document.readyState === 'complete') registrar(); else addEventListener('load', registrar);
}
