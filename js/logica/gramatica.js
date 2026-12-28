// Ejercicios de los consejos de estructura. Funciones puras, sin DOM ni IndexedDB.
// Tipos: elegir (opción múltiple), completar (escribir la palabra que falta)
// y ordenar (armar la oración tocando palabras).

export const TIPOS_EJERCICIO = ['elegir', 'completar', 'ordenar'];
export const HUECO = '___';
export const FINALES = ['.', '?', '!'];

// Como RN-10: sin importar mayúsculas, espacios ni el tipo de apóstrofo,
// y sin el punto final que alguien escriba por costumbre.
export const normalizarRespuesta = (texto) => String(texto === undefined || texto === null ? '' : texto)
  .replace(/[\u2018\u2019\u02bc]/g, "'")
  .trim()
  .replace(/[.?!]+$/, '')
  .trim()
  .toLowerCase()
  .replace(/\s+/g, ' ');

export const revisarCompletar = (ejercicio, texto) => {
  const r = normalizarRespuesta(texto);
  return r !== '' && ejercicio.respuestas.some((v) => normalizarRespuesta(v) === r);
};

// [antes, después] del hueco.
export const partirHueco = (oracion) => {
  const i = oracion.indexOf(HUECO);
  return i < 0 ? [oracion, ''] : [oracion.slice(0, i), oracion.slice(i + HUECO.length)];
};

// ---------- ordenar ----------

const igualesSinMayusculas = (a, b) => a.length === b.length && a.every((p, i) => p.toLowerCase() === b[i].toLowerCase());

// elegidas: las palabras en el orden que se tocaron.
export const revisarOrdenar = (ejercicio, elegidas) => [ejercicio.palabras]
  .concat(ejercicio.alternativas || [])
  .some((orden) => igualesSinMayusculas(orden, elegidas));

export const oracionOrdenada = (ejercicio, palabras = ejercicio.palabras) => palabras.join(' ') + (ejercicio.final || '');

// Orden de las fichas: mezclado y nunca igual a una respuesta correcta.
// aleatorio() devuelve un número en [0, 1).
export const mezclarPalabras = (ejercicio, aleatorio) => {
  const n = ejercicio.palabras.length;
  const esCorrecto = (orden) => revisarOrdenar(ejercicio, orden.map((i) => ejercicio.palabras[i]));
  for (let intento = 0; intento < 20; intento += 1) {
    const orden = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i -= 1) {
      const j = Math.floor(aleatorio() * (i + 1));
      [orden[i], orden[j]] = [orden[j], orden[i]];
    }
    if (!esCorrecto(orden)) return orden;
  }
  // Muy improbable: rotar una posición.
  return Array.from({ length: n }, (_, i) => (i + 1) % n);
};

// ---------- tarjetas (RN-04) ----------

export const idTarjetaDeEjercicio = (consejoId, ejercicioId) => `gramatica:${consejoId}:${ejercicioId}`;

export const leerIdTarjetaGramatica = (id) => {
  const m = /^gramatica:([^:]+):([^:]+)$/.exec(String(id));
  return m ? { consejoId: m[1], ejercicioId: m[2] } : null;
};
