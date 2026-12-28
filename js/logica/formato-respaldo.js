// Formato del archivo de respaldo y su validación. Funciones puras.
//
// {
//   "formato": "guia-ingles-respaldo",
//   "version": 1,                 // versión del FORMATO, no de la app
//   "app": "0.2.0",               // versión de la app que lo creó (informativa)
//   "creado": "2026-12-27T03:10:00.000Z",
//   "datos": { "intentos": [...], "tarjetas": [...], ... }
// }

import { esFechaValida } from './fechas.js';

export const FORMATO = 'guia-ingles-respaldo';
export const VERSION_FORMATO = 1;

// Store -> campo clave (sección 6.1 de PLAN.md).
export const STORES = {
  intentos: 'id',
  tarjetas: 'id',
  borradores: 'lecturaId',
  guardados: 'titulo',
  actividad: 'fecha',
  ajustes: 'clave'
};

export const NOMBRES_STORES = Object.keys(STORES);

const esTexto = (v) => typeof v === 'string' && v.trim() !== '';
const esEnteroNoNegativo = (v) => Number.isInteger(v) && v >= 0;
const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const esMarcaDeTiempo = (v) => esTexto(v) && !Number.isNaN(Date.parse(v));

// Cada validador devuelve el texto del problema, o '' si el registro está bien.
const VALIDADORES = {
  intentos: (r) => {
    if (!Number.isInteger(r.id) || r.id < 1) return '"id" debe ser un entero positivo';
    if (!esTexto(r.lecturaId)) return 'falta "lecturaId"';
    if (!Array.isArray(r.respuestas)) return '"respuestas" debe ser una lista';
    if (!esEnteroNoNegativo(r.aciertos) || !esEnteroNoNegativo(r.total) || r.aciertos > r.total) return '"aciertos" y "total" no son válidos';
    if (typeof r.esPrimerIntento !== 'boolean') return '"esPrimerIntento" debe ser verdadero o falso';
    if (!esMarcaDeTiempo(r.fecha)) return '"fecha" no es válida';
    return '';
  },
  tarjetas: (r) => {
    if (!esTexto(r.id)) return 'falta "id"';
    if (!esTexto(r.tipo)) return 'falta "tipo"';
    if (!Number.isInteger(r.caja) || r.caja < 1 || r.caja > 5) return '"caja" debe ir de 1 a 5';
    if (!esFechaValida(r.proximoRepaso)) return '"proximoRepaso" no es una fecha válida';
    if (!esEnteroNoNegativo(r.aciertos) || !esEnteroNoNegativo(r.errores)) return '"aciertos" y "errores" deben ser enteros';
    return '';
  },
  borradores: (r) => {
    if (!esTexto(r.lecturaId)) return 'falta "lecturaId"';
    if (!esObjeto(r.respuestas) && !Array.isArray(r.respuestas)) return '"respuestas" no es válido';
    return '';
  },
  guardados: (r) => {
    if (!esTexto(r.titulo)) return 'falta "titulo"';
    if (typeof r.texto !== 'string') return 'falta "texto"';
    return '';
  },
  actividad: (r) => {
    if (!esFechaValida(r.fecha)) return '"fecha" no es válida';
    if (!['quizzes', 'tarjetas', 'nuevas', 'frases', 'gramatica', 'toefl'].every((c) => r[c] === undefined || esEnteroNoNegativo(r[c]))) return 'contadores no válidos';
    return '';
  },
  ajustes: (r) => (esTexto(r.clave) ? '' : 'falta "clave"')
};

const MAX_ERRORES = 8;

// Devuelve { ok, errores[], resumen } donde resumen = { creado, app, conteos }.
export const validarRespaldo = (respaldo) => {
  const errores = [];
  const agregar = (msg) => {
    if (errores.length < MAX_ERRORES) errores.push(msg);
  };

  if (!esObjeto(respaldo) || respaldo.formato !== FORMATO) {
    return { ok: false, errores: ['El archivo no es un respaldo de Guía de Inglés.'], resumen: null };
  }
  if (!Number.isInteger(respaldo.version)) {
    return { ok: false, errores: ['El respaldo no indica su versión.'], resumen: null };
  }
  if (respaldo.version > VERSION_FORMATO) {
    return { ok: false, errores: ['El respaldo viene de una versión más nueva de la app. Actualiza la app y vuelve a intentarlo.'], resumen: null };
  }
  if (!esObjeto(respaldo.datos)) {
    return { ok: false, errores: ['El respaldo no trae datos.'], resumen: null };
  }

  const conteos = {};
  Object.keys(respaldo.datos).forEach((store) => {
    if (!STORES[store]) agregar(`Sección desconocida: "${store}".`);
  });
  NOMBRES_STORES.forEach((store) => {
    const registros = respaldo.datos[store] === undefined ? [] : respaldo.datos[store];
    if (!Array.isArray(registros)) {
      agregar(`"${store}" debe ser una lista.`);
      return;
    }
    conteos[store] = registros.length;
    const clave = STORES[store];
    const vistas = new Set();
    registros.forEach((r, i) => {
      if (!esObjeto(r)) {
        agregar(`${store} #${i + 1}: no es un registro.`);
        return;
      }
      const problema = VALIDADORES[store](r);
      if (problema) {
        agregar(`${store} #${i + 1}: ${problema}.`);
        return;
      }
      if (vistas.has(r[clave])) agregar(`${store}: "${r[clave]}" está repetido.`);
      vistas.add(r[clave]);
    });
  });

  return {
    ok: errores.length === 0,
    errores,
    resumen: { creado: respaldo.creado || null, app: respaldo.app || null, conteos }
  };
};

// datos: { store: [registros] } tal como salen de IndexedDB.
export const crearRespaldo = (datos, versionApp, creado) => {
  const copia = {};
  NOMBRES_STORES.forEach((store) => {
    copia[store] = Array.isArray(datos[store]) ? datos[store] : [];
  });
  return { formato: FORMATO, version: VERSION_FORMATO, app: versionApp || null, creado, datos: copia };
};

export const nombreArchivo = (fechaLocalTexto) => `guia-ingles-respaldo-${fechaLocalTexto}.json`;

// Lee el texto de un archivo y lo valida. Nunca lanza: devuelve el mismo formato que validarRespaldo.
export const leerRespaldo = (texto) => {
  let datos;
  try {
    datos = JSON.parse(texto);
  } catch (e) {
    return { ok: false, errores: ['El archivo está dañado o no es JSON.'], resumen: null, respaldo: null };
  }
  const resultado = validarRespaldo(datos);
  return Object.assign(resultado, { respaldo: resultado.ok ? datos : null });
};
