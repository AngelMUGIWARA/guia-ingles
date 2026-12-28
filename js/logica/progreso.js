// Progreso (Fase 8): promedio por tipo de pregunta, RN-07, RN-13, verbos y plan de Hoy.
// Funciones puras: reciben lo que hay en IndexedDB y devuelven números.

import { porcentaje } from './quiz.js';
import { estaDominado } from './verbos.js';
import { sumarDias, diasEntre, esFechaValida } from './fechas.js';

export const NIVELES = ['A2+', 'B1', 'B1+'];

export const TIPOS_PREGUNTA = {
  idea_principal: { nombre: 'Idea principal', consejo: 'Antes de responder, di en una frase de qué trata cada párrafo. La respuesta resume todo el texto, no un detalle.' },
  detalle: { nombre: 'Detalle', consejo: 'Busca en el texto la palabra clave de la pregunta y lee la oración completa donde aparece.' },
  vocabulario: { nombre: 'Vocabulario', consejo: 'Cambia la palabra por cada opción y lee la oración: la correcta no cambia el sentido.' },
  inferencia: { nombre: 'Inferencia', consejo: 'La respuesta no está escrita: se deduce. Descarta las opciones que el texto contradice o que van más allá de lo que dice.' },
  referencia: { nombre: 'Referencia (it, they…)', consejo: 'Busca hacia atrás el sustantivo más cercano que concuerde en número con it, they o them.' },
  gramatica: { nombre: 'Gramática', consejo: 'Repasa los consejos de estructura: la mayoría de errores vienen de ahí.' }
};

// Cada tipo de pregunta se parece a una tarea del TOEFL (sección 3.5).
export const TAREA_PARECIDA = {
  idea_principal: 'diaria', detalle: 'diaria', inferencia: 'diaria', referencia: 'diaria',
  vocabulario: 'completar', gramatica: 'construir'
};

// RN-07
export const LECTURAS_PARA_SUBIR = 5;
export const PROMEDIO_PARA_SUBIR = 80;
// Con menos respuestas que estas, un promedio dice poco.
export const MINIMO_RESPUESTAS = 3;

// ---------- promedio por tipo ----------

// Todas las respuestas de todos los intentos guardados. { tipo: { aciertos, total, porcentaje } }
export const promedioPorTipo = (intentos) => {
  const r = {};
  Object.keys(TIPOS_PREGUNTA).forEach((t) => { r[t] = { aciertos: 0, total: 0, porcentaje: null }; });
  (intentos || []).forEach((it) => (it.respuestas || []).forEach((d) => {
    if (!r[d.tipo]) r[d.tipo] = { aciertos: 0, total: 0, porcentaje: null };
    r[d.tipo].total += 1;
    if (d.acierto) r[d.tipo].aciertos += 1;
  }));
  Object.values(r).forEach((x) => { x.porcentaje = x.total ? porcentaje(x.aciertos, x.total) : null; });
  return r;
};

// Qué tipo conviene practicar: el de menor porcentaje entre los que tienen
// al menos MINIMO_RESPUESTAS. Empate: el que tiene más respuestas (dato más firme).
// Sin datos suficientes: null.
export const tipoParaPracticar = (promedios) => {
  const candidatos = Object.entries(promedios)
    .filter(([t, x]) => TIPOS_PREGUNTA[t] && x.total >= MINIMO_RESPUESTAS);
  if (!candidatos.length) return null;
  candidatos.sort((a, b) => a[1].porcentaje - b[1].porcentaje || b[1].total - a[1].total);
  const [tipo, datos] = candidatos[0];
  return Object.assign({ tipo }, datos);
};

export const resumenIntentos = (intentos) => {
  const lista = intentos || [];
  const aciertos = lista.reduce((s, i) => s + i.aciertos, 0);
  const total = lista.reduce((s, i) => s + i.total, 0);
  return {
    quizzes: lista.length,
    lecturas: new Set(lista.map((i) => i.lecturaId)).size,
    aciertos,
    total,
    porcentaje: total ? porcentaje(aciertos, total) : null
  };
};

// ---------- RN-07: subir de nivel ----------

// Primer intento de cada lectura distinta del nivel.
export const estadoNivel = (intentos, nivel) => {
  const primeros = new Map();
  (intentos || []).filter((i) => i.nivel === nivel && i.esPrimerIntento).forEach((i) => {
    if (!primeros.has(i.lecturaId)) primeros.set(i.lecturaId, i);
  });
  const lista = [...primeros.values()];
  const aciertos = lista.reduce((s, i) => s + i.aciertos, 0);
  const total = lista.reduce((s, i) => s + i.total, 0);
  const promedio = total ? porcentaje(aciertos, total) : null;
  const siguiente = NIVELES[NIVELES.indexOf(nivel) + 1] || null;
  return {
    nivel,
    lecturas: lista.length,
    promedio,
    faltan: Math.max(0, LECTURAS_PARA_SUBIR - lista.length),
    siguiente,
    sugerirSubir: Boolean(siguiente) && lista.length >= LECTURAS_PARA_SUBIR && promedio >= PROMEDIO_PARA_SUBIR
  };
};

// El nivel en que estudia: el más alto con algún intento; si no hay, A2+.
export const nivelActual = (intentos) => {
  const usados = new Set((intentos || []).map((i) => i.nivel));
  return NIVELES.slice().reverse().find((n) => usados.has(n)) || NIVELES[0];
};

// ---------- verbos (RN-09) ----------

export const resumenVerbos = (tarjetas, irregulares) => {
  const porBase = new Map((tarjetas || []).filter((t) => t.tipo === 'verbo' && t.datos).map((t) => [t.datos.base, t]));
  const mazos = [1, 2].map((m) => {
    const verbos = (irregulares || []).filter((v) => v.mazo === m);
    return {
      mazo: m,
      total: verbos.length,
      dominados: verbos.filter((v) => estaDominado(porBase.get(v.base))).length,
      enRepaso: verbos.filter((v) => porBase.has(v.base) && !estaDominado(porBase.get(v.base))).length
    };
  });
  return {
    mazos,
    dominados: mazos.reduce((s, m) => s + m.dominados, 0),
    enRepaso: mazos.reduce((s, m) => s + m.enRepaso, 0),
    total: mazos.reduce((s, m) => s + m.total, 0)
  };
};

// ---------- RN-13: recordatorio de respaldo ----------

export const DIAS_SIN_RESPALDO = 14;

const tuvoActividad = (r) => ['quizzes', 'tarjetas', 'nuevas', 'frases', 'gramatica', 'toefl'].some((c) => (r[c] || 0) > 0);

// Se avisa si la actividad más vieja que no entró en un respaldo tiene 14 días o más.
// ultimoRespaldo y pospuestoHasta: 'YYYY-MM-DD' o null.
export const necesitaRespaldo = (actividad, ultimoRespaldo, hoy, pospuestoHasta = null) => {
  if (pospuestoHasta && esFechaValida(pospuestoHasta) && hoy < pospuestoHasta) return null;
  const sinRespaldar = (actividad || [])
    .filter((r) => esFechaValida(r.fecha) && tuvoActividad(r))
    .filter((r) => !ultimoRespaldo || r.fecha > ultimoRespaldo)
    .map((r) => r.fecha)
    .sort();
  if (!sinRespaldar.length) return null;
  const dias = diasEntre(sinRespaldar[0], hoy);
  if (dias < DIAS_SIN_RESPALDO) return null;
  return { dias, diasConActividad: sinRespaldar.length, desde: sinRespaldar[0] };
};

export const DIAS_POSPONER_RESPALDO = 3;
export const posponerHasta = (hoy) => sumarDias(hoy, DIAS_POSPONER_RESPALDO);

// ---------- racha: últimos días ----------

// [{ fecha, cuenta, actividad }] de los últimos n días, del más viejo a hoy.
export const ultimosDias = (actividad, hoy, diaCuenta, n = 14) => {
  const porFecha = new Map((actividad || []).map((r) => [r.fecha, r]));
  return Array.from({ length: n }, (_, i) => {
    const fecha = sumarDias(hoy, i - n + 1);
    const r = porFecha.get(fecha);
    return { fecha, cuenta: diaCuenta(r), actividad: Boolean(r) && tuvoActividad(r) };
  });
};

// ---------- plan de Hoy ----------

export const MINUTOS_POR_TARJETA = 0.5;
export const MINUTOS_QUIZ = 4;
export const MINUTOS_CONSEJO = 6;
export const MINUTOS_SITUACION = 5;
export const MAX_TARJETAS_PLAN = 20;

// Número de día estable a partir de 'YYYY-MM-DD' (días desde 2026-01-01).
const numeroDeDia = (fecha) => diasEntre('2026-01-01', fecha);

// Días pares: un consejo de estructura; impares: una situación de frases.
// consejo: el que tiene más tarjetas sin dominar (cajas 1-2); si ninguno, rota por día.
export const elegirExtra = (hoy, consejos, situaciones, tarjetas) => {
  const n = numeroDeDia(hoy);
  const usarConsejo = consejos.length && (n % 2 === 0 || !situaciones.length);
  if (usarConsejo) {
    const flojas = new Map();
    (tarjetas || []).filter((t) => t.tipo === 'gramatica' && t.datos && t.caja <= 2).forEach((t) => {
      flojas.set(t.datos.consejoId, (flojas.get(t.datos.consejoId) || 0) + 1);
    });
    const masFlojo = consejos.slice().sort((a, b) => (flojas.get(b.id) || 0) - (flojas.get(a.id) || 0))[0];
    const consejo = masFlojo && flojas.get(masFlojo.id) ? masFlojo : consejos[Math.floor(n / 2) % consejos.length];
    return { tipo: 'consejo', consejo, repasar: Boolean(flojas.get(consejo.id)), minutos: MINUTOS_CONSEJO };
  }
  if (!situaciones.length) return null;
  return { tipo: 'situacion', situacion: situaciones[Math.floor(n / 2) % situaciones.length], minutos: MINUTOS_SITUACION };
};

// Minutos aproximados: repaso (hasta 20 tarjetas), lectura + quiz y el extra.
export const minutosDelPlan = (tarjetasHoy, lectura, extra) => Math.round(
  Math.min(tarjetasHoy, MAX_TARJETAS_PLAN) * MINUTOS_POR_TARJETA
  + (lectura ? (lectura.minutos || 3) + MINUTOS_QUIZ : 0)
  + (extra ? extra.minutos : 0)
);
