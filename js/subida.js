// Subida de las fotos de la cámara: procesar de una en una, repartir por hora y dejar corregir.
import { get, actualizar, guardarFoto, listarFotos, asignarFoto } from './estado.js';
import { prepararFoto, elegirFotos, retosActivos } from './fotos.js';
import { TEXTOS, RETO_CERO } from './historia.js';
import { gata, medalla, icono } from './arte.js';

// ---- Reparto (función pura) ----
const MIN = 60000;
const SIN_FOTO = 8 * MIN; // más lejos de esto, mejor dejar la foto del sello

const porHora = (a, b) => a.ts - b.ts
  || String(a.nombre ?? a.id).localeCompare(String(b.nombre ?? b.id), 'es', { numeric: true });

// Lo normal es disparar con la cámara y sellar con el móvil cerca de un minuto después: una foto posterior al sello cuesta más.
const distancia = (foto, sello, desfase) => {
  const d = foto - desfase - sello + MIN;
  return d <= 0 ? -d : d * 1.5;
};

// Empareja sellos y fotos (ambos en orden) sin cruces y con el menor coste. Puede dejar huecos en los dos lados.
function emparejar(sellos, fotos, desfase) {
  const S = sellos.length;
  const F = fotos.length;
  const m = F + 1;
  const coste = new Float64Array((S + 1) * m);
  const paso = new Uint8Array((S + 1) * m); // 0 salta foto, 1 salta sello, 2 pareja
  for (let i = 1; i <= S; i++) {
    for (let j = 0; j <= F; j++) {
      const k = i * m + j;
      coste[k] = coste[k - m] + SIN_FOTO;
      paso[k] = 1;
      if (!j) continue;
      const pareja = coste[k - m - 1] + distancia(fotos[j - 1].ts, sellos[i - 1].ts, desfase);
      if (pareja < coste[k]) { coste[k] = pareja; paso[k] = 2; }
      if (coste[k - 1] <= coste[k]) { coste[k] = coste[k - 1]; paso[k] = 0; }
    }
  }
  const pares = [];
  for (let i = S, j = F; i > 0;) {
    const p = paso[i * m + j];
    if (p === 2) pares.unshift([sellos[--i], fotos[--j]]);
    else if (p === 1) i--;
    else j--;
  }
  return { coste: coste[S * m + F], pares };
}

// fotos: [{id, ts, nombre?}] · retos: [{id, ts|null}] en orden de ruta · fijas: { retoId: fotoId|null } elegidas a mano
// -> { asignadas: {retoId: fotoId}, desfase (ms que adelanta el reloj de la cámara) | null, fiable }
export function repartir(fotos, retos, fijas = {}) {
  const orden = [...fotos].sort(porHora);
  const sellos = retos.filter((r) => r.ts).sort((a, b) => a.ts - b.ts);
  const usadas = new Set(Object.values(fijas).filter(Boolean));
  const libres = orden.filter((f) => !usadas.has(f.id));
  const pendientes = retos.filter((r) => !(r.id in fijas));
  const asignadas = {};
  for (const [r, f] of Object.entries(fijas)) if (f) asignadas[r] = f;
  if (!libres.length || !pendientes.length) return { asignadas, desfase: null, fiable: false };

  const posibles = Math.min(sellos.length, orden.length);
  const nota = (d) => ({ d, ...emparejar(sellos, orden, d) });
  const suficiente = (n) => posibles && n.pares.length >= Math.ceil(posibles * 0.6)
    && (n.coste - (sellos.length - n.pares.length) * SIN_FOTO) / n.pares.length < 4 * MIN;

  // Si el reloj de la cámara va bien, no hay que inventar nada.
  const enHora = nota(0);
  let mejor = enHora;
  const candidatos = new Set();
  for (const s of sellos) for (const f of orden) candidatos.add(Math.round((f.ts - s.ts) / 30000) * 30000);
  for (const d of candidatos) {
    const n = nota(d);
    if (n.coste < mejor.coste) mejor = n;
  }
  if (suficiente(enHora) && enHora.coste <= mejor.coste + sellos.length * 0.6 * MIN) mejor = enHora;

  // Con un desfase raro hace falta más prueba: varias fotos repartidas en el tiempo.
  const tramo = orden.at(-1).ts - orden[0].ts;
  const fiable = !!suficiente(mejor) && (mejor === enHora || (mejor.pares.length >= 4 && tramo > 10 * MIN));

  if (fiable) {
    const { pares } = emparejar(sellos.filter((s) => !(s.id in fijas)), libres, mejor.d);
    for (const [s, f] of pares) asignadas[s.id] = f.id;
    return { asignadas, desfase: mejor.d, fiable };
  }
  // Sin encaje: por orden, estirando si faltan o sobran.
  const n = Math.min(libres.length, pendientes.length);
  for (let i = 0; i < n; i++) {
    const en = (lista) => lista[n === 1 ? 0 : Math.round((i * (lista.length - 1)) / (n - 1))];
    asignadas[en(pendientes).id] = en(libres).id;
  }
  return { asignadas, desfase: null, fiable };
}

// ---- Pantalla ----
const T = TEXTOS.subida;
const PROPIOS = {
  mas: 'Añadir más fotos',
  cortada: 'Nos quedamos a medias. Elige otra vez todas las fotos: las que ya tenemos no se repiten.',
  delMovil: 'La del móvil',
  puesta: 'Está puesta aquí',
  guardadas: (n) => (n === 1 ? 'Tu foto está guardada en este móvil.' : `Tus ${n} fotos están guardadas en este móvil.`),
  perdidas: (n) => `${n === 1 ? 'Una foto no se ha guardado' : `${n} fotos no se han guardado`} bien. Elige otra vez todas: las que ya tenemos no se repiten.`,
  fuera: 'Si alguna no te gusta, tócala y la dejamos fuera.',
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hora = (ts) => new Date(ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const ceder = () => new Promise((ok) => setTimeout(ok, 0));

export const retosDelEncargo = (e) => [...(e.sellos[RETO_CERO.id] ? [RETO_CERO] : []), ...retosActivos(e).filter((r) => r.id !== RETO_CERO.id)];

function redistribuir(camara) {
  const e = get();
  const retos = retosDelEncargo(e).map((r) => ({ id: r.id, ts: e.sellos[r.id]?.ts || null }));
  const fijas = {};
  for (const id of e.tocados || []) if (retos.some((r) => r.id === id)) fijas[id] = e.asignadas[id] || null;
  const { asignadas } = repartir(camara, retos, fijas);
  actualizar((x) => { x.asignadas = asignadas; });
}

export async function montarSubida(el, { alTerminar } = {}) {
  let camara = [];
  let sellos = new Map();
  let aviso = '';

  const raiz = document.createElement('section');
  raiz.className = 'subida';
  el.replaceChildren(raiz);
  const $ = (s) => raiz.querySelector(s);

  async function releer() {
    const todas = await listarFotos();
    camara = todas.filter((f) => f.tipo === 'camara').sort(porHora);
    sellos = new Map(todas.filter((f) => f.tipo === 'sello').map((f) => [f.id, f]));
  }

  function inicio() {
    raiz.innerHTML = `
      <div class="subida-inicio">
        ${gata('juntas')}
        <h1 class="titulo">${esc(T.titulo)}</h1>
        <p class="texto">${esc(T.texto)}</p>
        <p class="nota subida-aviso" role="alert">${esc(aviso)}</p>
      </div>
      <div class="pie">
        <button type="button" class="btn" data-elegir>${esc(T.elegir)}</button>
      </div>`;
    $('[data-elegir]').onclick = elegir;
  }

  async function elegir() {
    const ficheros = await elegirFotos({ varias: true }); // dentro del toque: abre el selector en el acto
    if (ficheros.length) await procesar(ficheros);
  }

  async function procesar(ficheros) {
    raiz.innerHTML = `
      <div class="subida-proceso">
        ${gata('mawi-bola')}
        <p class="texto" role="status" data-cuenta></p>
        <div class="subida-progreso" role="progressbar" aria-valuemin="0" aria-valuemax="${ficheros.length}"><i></i></div>
        <img class="subida-ultima" alt="" hidden>
      </div>`;
    scrollTo(0, 0);
    let vela;
    navigator.wakeLock?.request('screen').then((v) => { vela = v; }, () => {});
    const vistas = new Set(camara.flatMap((f) => [f.rapida, `${f.nombre}|${f.peso}|${f.ts}`]));
    let fallos = 0;
    const nuevas = [];
    aviso = '';
    actualizar((x) => { x.subiendo = true; });
    for (const [i, file] of ficheros.entries()) {
      if (!raiz.isConnected) break;
      $('[data-cuenta]').textContent = T.procesando(i + 1, ficheros.length);
      const barra = $('.subida-progreso');
      barra.setAttribute('aria-valuenow', i);
      barra.firstElementChild.style.width = `${((i + 0.5) / ficheros.length) * 100}%`;
      const rapida = `${file.name}|${file.size}|${file.lastModified}|f`;
      if (vistas.has(rapida)) continue;
      try {
        const foto = await prepararFoto(file);
        const clave = `${foto.nombre}|${file.size}|${foto.ts}`;
        if (!vistas.has(clave)) {
          nuevas.push(await guardarFoto({ ...foto, tipo: 'camara', rapida }));
          const ultima = $('.subida-ultima');
          if (ultima) { ultima.src = foto.mini; ultima.hidden = false; }
        }
        vistas.add(rapida).add(clave);
      } catch (e) {
        if (e?.name === 'QuotaExceededError') { aviso = TEXTOS.errores.espacio; break; }
        fallos++;
      }
      await ceder();
    }
    vela?.release().catch(() => {});
    if (!raiz.isConnected) return;
    actualizar((x) => { delete x.subiendo; });
    if (fallos && !aviso) aviso = `${T.error} (${fallos} de ${ficheros.length})`;
    await releer();
    // Se comprueba leyendo del almacén, no fiándose de que se mandó guardar.
    const estan = new Set(camara.filter((f) => f.peso > 0).map((f) => f.id));
    const faltan = nuevas.filter((id) => !estan.has(id)).length;
    if (faltan) aviso = PROPIOS.perdidas(faltan);
    if (!camara.length) return inicio();
    redistribuir(camara);
    revision();
  }

  function revision() {
    const e = get();
    const retos = retosDelEncargo(e);
    const porId = new Map(camara.map((f) => [f.id, f]));
    const fotoDe = (id) => porId.get(e.asignadas[id]) || sellos.get(e.sellos[id]?.fotoId);
    const puestas = new Set(retos.map((r) => e.asignadas[r.id]));
    const sobran = camara.filter((f) => !puestas.has(f.id));
    const fuera = new Set(e.fuera || []);
    raiz.innerHTML = `
      <div class="subida-revision">
        <h1 class="titulo">${esc(T.titulo)}</h1>
        ${aviso ? `<p class="nota subida-aviso" role="alert">${esc(aviso)}</p>` : ''}
        ${camara.length ? `<p class="nota subida-guardadas" role="status">${icono('check')} ${esc(PROPIOS.guardadas(camara.length))}</p>` : ''}
        <p class="texto">${esc(camara.length ? `${T.revisar} ${T.tocaPara}` : T.tocaPara)}</p>
        <ul class="subida-rejilla">${retos.map((r) => {
          const f = fotoDe(r.id);
          return `<li><button type="button" class="subida-reto${f ? '' : ' vacio'}" data-reto="${esc(r.id)}">
            <span class="subida-marco">${f ? `<img src="${esc(f.mini)}" alt="" loading="lazy">` : `${medalla(r.id)}<em>${esc(T.sinFoto)}</em>`}</span>
            <b>${esc(r.titulo)}</b></button></li>`;
        }).join('')}</ul>
        ${sobran.length ? `<h2 class="titulo subida-sub">${esc(T.descartes)}</h2>
          <p class="texto">${esc(PROPIOS.fuera)}</p>
          <ul class="subida-sobran">${sobran.map((f) => `<li><button type="button" data-sobra="${esc(f.id)}" aria-pressed="${!fuera.has(f.id)}"
            aria-label="Foto de las ${hora(f.ts)}"><img src="${esc(f.mini)}" alt="" loading="lazy"></button></li>`).join('')}</ul>` : ''}
        <button type="button" class="btn sec" data-elegir>${esc(camara.length ? PROPIOS.mas : T.elegir)}</button>
      </div>
      <div class="pie"><button type="button" class="btn" data-fin>${esc(T.boton)}</button></div>`;
    raiz.querySelectorAll('[data-reto]').forEach((b) => { b.onclick = () => cambiar(b.dataset.reto); });
    raiz.querySelectorAll('[data-sobra]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.sobra;
        const dentro = b.getAttribute('aria-pressed') === 'false';
        b.setAttribute('aria-pressed', dentro);
        actualizar((x) => { x.fuera = (x.fuera || []).filter((y) => y !== id).concat(dentro ? [] : id); });
      };
    });
    $('[data-elegir]').onclick = elegir;
    $('[data-fin]').onclick = (ev) => {
      ev.currentTarget.disabled = true;
      actualizar((x) => { delete x.libroAbierto; }); // que el final se vea siempre desde el principio
      alTerminar?.();
    };
  }

  function cambiar(retoId) {
    const e = get();
    const retos = retosDelEncargo(e);
    const reto = retos.find((r) => r.id === retoId);
    const delMovil = sellos.get(e.sellos[retoId]?.fotoId);
    const duena = Object.fromEntries(Object.entries(e.asignadas).map(([r, f]) => [f, r]));
    const actual = e.asignadas[retoId] || '';
    const opcion = (id, f, rotulo) => `<li><button type="button" data-foto="${esc(id)}" ${id === actual ? 'aria-current="true"' : ''}>
      <img src="${esc(f.mini)}" alt="" loading="lazy"><span>${esc(rotulo)}</span></button></li>`;
    const d = document.createElement('dialog');
    d.className = 'dialogo subida-dialogo';
    d.setAttribute('aria-label', reto.titulo);
    d.innerHTML = `
      <header><h2 class="titulo">${esc(reto.titulo)}</h2>
        <button type="button" class="btn mini sec" data-cerrar>${esc(TEXTOS.secreto.cerrar)}</button></header>
      <ul class="subida-opciones">
        ${delMovil ? opcion('', delMovil, PROPIOS.delMovil) : ''}
        ${camara.map((f) => {
          const otro = duena[f.id] && retos.find((r) => r.id === duena[f.id]);
          return opcion(f.id, f, f.id === actual ? PROPIOS.puesta : otro ? otro.titulo : hora(f.ts));
        }).join('')}
      </ul>
      ${camara.length ? '' : `<p class="texto">${esc(T.texto)}</p>`}`;
    const cerrar = () => { d.close?.(); d.remove(); $(`[data-reto="${CSS.escape(retoId)}"]`)?.focus({ preventScroll: true }); };
    d.querySelector('[data-cerrar]').onclick = cerrar;
    d.addEventListener('cancel', (ev) => { ev.preventDefault(); cerrar(); });
    d.addEventListener('click', (ev) => { if (ev.target === d) cerrar(); });
    d.querySelectorAll('[data-foto]').forEach((b) => {
      b.onclick = () => {
        const nueva = b.dataset.foto;
        if (nueva !== actual) {
          const otro = duena[nueva]; // si la tenía otro encargo, se intercambian
          asignarFoto(retoId, nueva || null);
          if (otro && actual) asignarFoto(otro, actual);
          actualizar((x) => { x.tocados = [...new Set([...(x.tocados || []), retoId, ...(otro ? [otro] : [])])]; });
          const y = scrollY;
          revision();
          scrollTo(0, y);
        }
        cerrar();
      };
    });
    raiz.append(d);
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }

  try { await releer(); } catch { aviso = TEXTOS.errores.generico; }
  // Si se cortó a medias, lo ya subido sigue ahí; y si ha cambiado algún encargo, se vuelve a repartir (lo elegido a mano no se toca).
  if (get().subiendo) {
    aviso ||= PROPIOS.cortada;
    actualizar((x) => { delete x.subiendo; });
  }
  if (camara.length) redistribuir(camara);
  if (camara.length) revision(); else inicio();
}
