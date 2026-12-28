// Wikipedia y diccionario (PLAN.md, sección 4). Todo lo que viene de la red pasa por aquí.
// Los errores llegan como Error con .motivo: 'sin-conexion', 'no-existe' o 'servicio'.
// El Service Worker guarda copias (sección 6.2); esta capa solo pide y valida.

import {
  urlArticuloApi, interpretarWikipedia, urlDiccionario, interpretarDiccionario, formaBaseDe, normalizarPalabra
} from './logica/explorar.js';

const ESPERA_MS = 15000;

const fallo = (motivo, detalle) => {
  const e = new Error(detalle || motivo);
  e.motivo = motivo;
  return e;
};

// fetch con límite de tiempo. Un error de red se vuelve 'sin-conexion'.
const pedirJson = (url) => new Promise((resolve, reject) => {
  const reloj = setTimeout(() => reject(fallo('sin-conexion', 'La red tardó demasiado')), ESPERA_MS);
  fetch(url)
    .then((r) => {
      if (r.status === 404) throw fallo('no-existe');
      if (!r.ok) throw fallo('servicio', 'HTTP ' + r.status);
      return r.json().catch(() => { throw fallo('servicio', 'Respuesta no válida'); });
    })
    .then(resolve, (e) => reject(e.motivo ? e : fallo('sin-conexion', e.message)))
    .finally(() => clearTimeout(reloj));
});

// Resuelve con { titulo, texto, url }.
export const buscarArticulo = (titulo) => pedirJson(urlArticuloApi(titulo)).then((json) => {
  const articulo = interpretarWikipedia(json);
  if (!articulo) throw fallo('no-existe');
  return articulo;
});

// Resuelve con la entrada del diccionario. Si la palabra es solo una forma
// ("went", "currents"), busca también la base y devuelve { ..., base }.
export const definir = (palabra) => {
  const buscada = normalizarPalabra(palabra);
  if (!buscada) return Promise.reject(fallo('no-existe'));
  return pedirJson(urlDiccionario(buscada)).then((json) => {
    const base = formaBaseDe(json);
    const propia = interpretarDiccionario(json);
    if (base && base !== buscada) {
      return pedirJson(urlDiccionario(base)).then((jsonBase) => {
        const entrada = interpretarDiccionario(jsonBase);
        if (!entrada) throw fallo('no-existe');
        return Object.assign(entrada, { forma: buscada, explicacionForma: json.entries[0].senses[0].definition });
      });
    }
    if (!propia || (!propia.acepciones.length && !propia.traducciones.length)) throw fallo('no-existe');
    return propia;
  });
};

export const MENSAJES = {
  'sin-conexion': 'Sin conexión. Esta parte necesita internet; el resto de la app funciona igual.',
  'no-existe': 'No se encontró.',
  servicio: 'El servicio no respondió bien. Intenta más tarde; el resto de la app funciona igual.'
};
export const mensajeDeError = (error) => MENSAJES[error && error.motivo] || MENSAJES.servicio;
