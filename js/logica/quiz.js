// Lógica del quiz de lecturas. Funciones puras, sin DOM ni IndexedDB.
//
// Las respuestas se guardan con el índice ORIGINAL de la opción (el del JSON),
// no con la posición en pantalla: así el orden mezclado nunca cambia la calificación.

// ---------- orden de opciones ----------

// Generador pseudoaleatorio con semilla (mulberry32): el mismo intento
// muestra siempre el mismo orden, también al retomarlo (RN-11).
export const generador = (semilla) => {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const nuevaSemilla = () => Math.floor(Math.random() * 2147483647) + 1;

// Devuelve los índices originales en el orden en que se muestran.
export const ordenMezclado = (cantidad, aleatorio) => {
  const orden = Array.from({ length: cantidad }, (_, i) => i);
  for (let i = orden.length - 1; i > 0; i -= 1) {
    const j = Math.floor(aleatorio() * (i + 1));
    [orden[i], orden[j]] = [orden[j], orden[i]];
  }
  return orden;
};

// { q1: [2, 0, 3, 1], ... } para todas las preguntas de una lectura.
export const ordenesDelIntento = (preguntas, semilla) => {
  const aleatorio = generador(semilla);
  const ordenes = {};
  preguntas.forEach((p) => {
    ordenes[p.id] = ordenMezclado(p.opciones.length, aleatorio);
  });
  return ordenes;
};

// ---------- RN-01: quiz completo ----------

export const estaRespondida = (respuestas, pregunta) => Number.isInteger(respuestas[pregunta.id])
  && respuestas[pregunta.id] >= 0 && respuestas[pregunta.id] < pregunta.opciones.length;

// Números (1, 2, 3…) de las preguntas sin responder, en orden.
export const preguntasFaltantes = (preguntas, respuestas) => preguntas
  .map((p, i) => (estaRespondida(respuestas, p) ? null : i + 1))
  .filter((n) => n !== null);

// ---------- calificación (RN-03) ----------

export const calificar = (lectura, respuestas) => {
  const faltan = preguntasFaltantes(lectura.preguntas, respuestas);
  if (faltan.length) throw new Error('RN-01: faltan respuestas: ' + faltan.join(', '));
  const detalle = lectura.preguntas.map((p) => ({
    pregunta: p.id,
    tipo: p.tipo,
    elegida: respuestas[p.id],
    correcta: p.correcta,
    acierto: respuestas[p.id] === p.correcta
  }));
  const aciertos = detalle.filter((d) => d.acierto).length;
  return { aciertos, total: detalle.length, detalle };
};

export const porcentaje = (aciertos, total) => (total ? Math.round((aciertos / total) * 100) : 0);

// ---------- historial ----------

export const idTarjetaDePregunta = (lecturaId, preguntaId) => `quiz:${lecturaId}:${preguntaId}`;

// Separa 'quiz:env-01:q3' en { lecturaId: 'env-01', preguntaId: 'q3' }.
export const leerIdTarjeta = (id) => {
  const m = /^quiz:(.+):([^:]+)$/.exec(String(id));
  return m ? { lecturaId: m[1], preguntaId: m[2] } : null;
};

// Mejor resultado por lectura: { 'env-01': { aciertos, total, porcentaje, intentos } }
export const resumenPorLectura = (intentos) => {
  const resumen = {};
  intentos.forEach((it) => {
    const actual = resumen[it.lecturaId];
    const pct = porcentaje(it.aciertos, it.total);
    if (!actual) {
      resumen[it.lecturaId] = { aciertos: it.aciertos, total: it.total, porcentaje: pct, intentos: 1 };
      return;
    }
    actual.intentos += 1;
    if (pct > actual.porcentaje) Object.assign(actual, { aciertos: it.aciertos, total: it.total, porcentaje: pct });
  });
  return resumen;
};

// ---------- lectura sugerida ----------

const ORDEN_NIVELES = ['A2+', 'B1', 'B1+'];

// Sugiere la siguiente lectura: primero una sin leer del nivel indicado,
// alternando temas respecto a la última que se hizo; si ya leyó todas,
// la de peor resultado. indice: [{ id, tema, nivel }], intentos ordenados por fecha.
export const sugerirLectura = (indice, intentos, nivel = 'A2+') => {
  if (!indice.length) return null;
  const resumen = resumenPorLectura(intentos);
  const ultima = intentos.length ? intentos[intentos.length - 1].lecturaId : null;
  const temaUltimo = (indice.find((l) => l.id === ultima) || {}).tema;
  const delNivel = indice.filter((l) => l.nivel === nivel);
  const candidatas = delNivel.length ? delNivel : indice.slice().sort((a, b) => ORDEN_NIVELES.indexOf(a.nivel) - ORDEN_NIVELES.indexOf(b.nivel));

  const sinLeer = candidatas.filter((l) => !resumen[l.id]);
  if (sinLeer.length) {
    return sinLeer.find((l) => l.tema !== temaUltimo) || sinLeer[0];
  }
  return candidatas
    .filter((l) => l.id !== ultima || candidatas.length === 1)
    .slice()
    .sort((a, b) => resumen[a.id].porcentaje - resumen[b.id].porcentaje)[0];
};
