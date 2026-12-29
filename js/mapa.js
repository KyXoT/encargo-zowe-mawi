// Mapa ilustrado del paseo. Es un dibujo, no un plano: las distancias no son reales.
import { ruta, estampa, escapar } from './arte.js';

export const SITIOS = {
  'muneco-inicio': { x: 92, y: 178, nombre: 'Muñeco', id: 'antes' },
  arenal: { x: 172, y: 296, nombre: 'Arenal', id: 'raton' },
  'plaza-mayor': { x: 296, y: 366, nombre: 'Plaza Mayor', id: 'feo' },
  sol: { x: 420, y: 288, nombre: 'Sol', id: 'arbol' },
  metropolis: { x: 566, y: 212, nombre: 'Metrópolis', id: 'angeles' },
  'gran-via': { x: 404, y: 128, nombre: 'Gran Vía', id: 'copo' },
  callao: { x: 250, y: 124, nombre: 'Callao', id: 'silueta' },
};
SITIOS['muneco-final'] = SITIOS['muneco-inicio'];
const R = 38;

// Curva suave entre dos sitios, abombada hacia fuera del recorrido.
export function tramo(a, b) {
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, k = 0.2;
  return [a.x, a.y, mx + (b.y - a.y) * -k, my + (b.x - a.x) * k, b.x, b.y];
}

export function svgMapa({ paradas, actual = null, hechas = [], saltadas = [], reveladas = [] }) {
  const ids = paradas.map((p) => p.id);
  const iActual = ids.indexOf(actual);
  const vista = (id) => reveladas.includes(id) || hechas.includes(id) || saltadas.includes(id);
  let caminos = '', sitios = '';
  for (let i = 0; i + 1 < ids.length; i++) {
    const [x0, y0, cx, cy, x1, y1] = tramo(SITIOS[ids[i]], SITIOS[ids[i + 1]]);
    const andado = i < iActual || hechas.includes(ids[i + 1]);
    caminos += `<path class="camino${andado ? ' andado' : ''}" d="M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}"/>`;
  }
  // El muñeco es salida y meta: se pinta una vez.
  for (const id of ids.slice(0, -1)) {
    const s = SITIOS[id];
    const meta = id === 'muneco-inicio';
    const esActual = id === actual || (meta && actual === 'muneco-final');
    const hecha = hechas.includes(meta && iActual === ids.length - 1 ? 'muneco-final' : id);
    const ve = vista(id);
    sitios += `<g class="sitio${esActual ? ' actual' : ''}${saltadas.includes(id) ? ' saltado' : ''}" transform="translate(${s.x} ${s.y})">
      ${esActual ? `<circle class="onda" r="${R + 5}"/>` : ''}<circle class="fondo" r="${R}"/>
      ${ve ? `<image href="${estampa(s.id)}" x="${-R}" y="${-R}" width="${R * 2}" height="${R * 2}" clip-path="url(#redondo)"/>` : '<text class="duda" y="15">?</text>'}
      <circle class="aro" r="${R}"/>
      ${hecha && !esActual ? '<g transform="translate(27 -27)"><circle class="chapa" r="14"/><path class="ok" d="m-6 0 4 5 8-9"/></g>' : ''}
      ${ve ? `<text class="nombre" y="${R + 27}">${escapar(s.nombre)}</text>` : ''}</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" class="svg-mapa" viewBox="0 30 680 432" width="680" height="432" role="img" aria-label="Mapa del paseo circular: ${hechas.length} de ${ids.length} paradas hechas">
    <defs><clipPath id="redondo"><circle r="${R - 1}"/></clipPath></defs>
    <image href="${ruta('plano')}" x="0" y="0" width="680" height="510"/><rect class="velo" y="30" width="680" height="432"/>${caminos}${sitios}</svg>`;
}
