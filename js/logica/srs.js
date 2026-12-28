// Repaso espaciado con 5 cajas (sistema Leitner). Funciones puras: reciben y
// devuelven objetos nuevos, sin tocar IndexedDB ni el DOM.
//
// RN-04  Cada error crea una tarjeta; si ya existe, vuelve a la caja 1 sin duplicarse.
// RN-05  Cajas con repaso a 1, 2, 4, 8 y 16 días. Acierto: sube una caja.
//        Error: vuelve a la caja 1. La tarjeta fallada reaparece en la misma sesión.
// RN-06  Máximo de tarjetas nuevas al día (10 por defecto, de 5 a 30). Vencidas primero.
//
// Una tarjeta es "nueva" mientras no se haya respondido nunca (aciertos + errores = 0).
// En una sesión solo cuenta para la caja la PRIMERA respuesta a cada tarjeta;
// las reapariciones de una tarjeta fallada son práctica y no la suben de caja.

import { sumarDias } from './fechas.js';

export const INTERVALOS = [1, 2, 4, 8, 16]; // días de espera en las cajas 1 a 5
export const CAJA_MAXIMA = INTERVALOS.length;
export const NUEVAS_POR_DIA = { min: 5, max: 30, porDefecto: 10 };
export const REAPARECE_DESPUES_DE = 3; // tarjetas que pasan antes de volver a ver la fallada

export const intervaloDeCaja = (caja) => INTERVALOS[Math.min(Math.max(caja, 1), CAJA_MAXIMA) - 1];

export const esNueva = (tarjeta) => (tarjeta.aciertos || 0) + (tarjeta.errores || 0) === 0;

export const limitarNuevasPorDia = (n) => {
  const numero = Math.round(Number(n));
  if (!Number.isFinite(numero)) return NUEVAS_POR_DIA.porDefecto;
  return Math.min(NUEVAS_POR_DIA.max, Math.max(NUEVAS_POR_DIA.min, numero));
};

// datos: información para mostrar la tarjeta (verbo, pregunta, etc.).
export const nuevaTarjeta = (id, tipo, hoy, datos) => ({
  id,
  tipo,
  caja: 1,
  proximoRepaso: hoy,
  aciertos: 0,
  errores: 0,
  escritaBien: false,
  creada: hoy,
  datos: datos === undefined ? null : datos
});

// Aplica una respuesta. opciones.escritaBien marca que se escribieron bien
// ambas formas (lo usa RN-09 en verbos).
export const responder = (tarjeta, acierto, hoy, opciones = {}) => {
  const caja = acierto ? Math.min(tarjeta.caja + 1, CAJA_MAXIMA) : 1;
  return Object.assign({}, tarjeta, {
    caja,
    proximoRepaso: sumarDias(hoy, intervaloDeCaja(caja)),
    aciertos: (tarjeta.aciertos || 0) + (acierto ? 1 : 0),
    errores: (tarjeta.errores || 0) + (acierto ? 0 : 1),
    escritaBien: Boolean(tarjeta.escritaBien || (acierto && opciones.escritaBien)),
    ultimoRepaso: hoy
  });
};

// RN-04: un error fuera del repaso (por ejemplo, en un quiz).
// existente: la tarjeta guardada con ese id, o null.
export const registrarError = (existente, id, tipo, hoy, datos) => {
  if (!existente) return nuevaTarjeta(id, tipo, hoy, datos);
  return responder(datos === undefined ? existente : Object.assign({}, existente, { datos }), false, hoy);
};

const porVencimiento = (a, b) => (a.proximoRepaso < b.proximoRepaso ? -1 : a.proximoRepaso > b.proximoRepaso ? 1 : a.caja - b.caja);
// Mismo día de creación: manda datos.orden (los verbos de un mazo entran del más usado al menos usado).
const ordenDe = (t) => (t.datos && Number.isFinite(t.datos.orden) ? t.datos.orden : Infinity);
const porCreacion = (a, b) => {
  if ((a.creada || '') !== (b.creada || '')) return (a.creada || '') < (b.creada || '') ? -1 : 1;
  const oa = ordenDe(a);
  const ob = ordenDe(b);
  return oa === ob ? 0 : oa < ob ? -1 : 1;
};

// RN-06: tarjetas para la sesión de hoy. Primero los repasos vencidos
// (los más atrasados antes), después las nuevas hasta el límite del día.
// nuevasHechasHoy: cuántas nuevas ya se estudiaron hoy (store actividad).
export const armarSesion = (tarjetas, hoy, nuevasPorDia = NUEVAS_POR_DIA.porDefecto, nuevasHechasHoy = 0) => {
  const vencidas = tarjetas.filter((t) => !esNueva(t) && t.proximoRepaso <= hoy).sort(porVencimiento);
  const cupo = Math.max(0, limitarNuevasPorDia(nuevasPorDia) - nuevasHechasHoy);
  const nuevas = tarjetas.filter((t) => esNueva(t) && t.proximoRepaso <= hoy).sort(porCreacion).slice(0, cupo);
  return vencidas.concat(nuevas);
};

// ---------- cola de una sesión (RN-05: la fallada reaparece) ----------

export const crearSesion = (ids) => ({ cola: ids.slice(), respondidas: [] });

export const sesionTerminada = (sesion) => sesion.cola.length === 0;

export const actualDeSesion = (sesion) => (sesion.cola.length ? sesion.cola[0] : null);

// Responde la tarjeta actual. Devuelve { sesion, id, primera }:
// primera indica si es la primera respuesta a esa tarjeta en la sesión,
// la única que debe guardarse con responder().
export const responderEnSesion = (sesion, acierto) => {
  if (sesionTerminada(sesion)) throw new Error('La sesión ya terminó');
  const [id, ...resto] = sesion.cola;
  const primera = !sesion.respondidas.includes(id);
  const cola = resto.slice();
  // Fallada: vuelve a la cola después de unas cuantas tarjetas (o al final si quedan pocas).
  if (!acierto) cola.splice(Math.min(REAPARECE_DESPUES_DE, cola.length), 0, id);
  return {
    sesion: { cola, respondidas: primera ? sesion.respondidas.concat(id) : sesion.respondidas },
    id,
    primera
  };
};
