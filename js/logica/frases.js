// Frases de trabajo: ejercicios a partir de cada frase y frase del día.
// Funciones puras, sin DOM ni IndexedDB. Los ejercicios usan el mismo formato
// que los de gramática, así se muestran con el mismo componente.

import { HUECO } from './gramatica.js';

export const TONOS = { formal: 'Formal', neutral: 'Neutral', informal: 'Informal' };
export const FRASES_POR_SESION = 10;
export const MAX_PALABRAS_ORDENAR = 12;

// Todas las frases, con la situación a la que pertenecen.
export const todasLasFrases = (situaciones) => situaciones.flatMap((s) => s.frases.map((f) => Object.assign({ situacion: s.id }, f)));

const escaparRegex = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const reClave = (clave) => new RegExp(`(^|[^A-Za-z'])(${escaparRegex(clave)})(?![A-Za-z'])`, 'gi');

// Cuántas veces aparece la clave como palabra completa.
export const vecesClave = (en, clave) => (en.match(reClave(clave)) || []).length;

// "Nice to meet you." → { palabras: ['Nice', 'to', 'meet', 'you'], final: '.' }
export const partirFrase = (en) => {
  const m = /^(.*?)([.?!])?$/.exec(en.trim());
  return { palabras: m[1].split(/\s+/).filter(Boolean), final: m[2] || '' };
};

export const ejercicioOrdenar = (frase) => Object.assign({ id: frase.id, tipo: 'ordenar', traduccion: frase.es },
  partirFrase(frase.en),
  { explicacion: `Cuándo usarla: ${frase.cuando}` });

export const ejercicioCompletar = (frase) => {
  let hecho = false;
  const oracion = frase.en.replace(reClave(frase.clave), (todo, antes) => {
    if (hecho) return todo;
    hecho = true;
    return antes + HUECO;
  });
  const original = (frase.en.match(reClave(frase.clave)) || [''])[0].replace(/^[^A-Za-z']/, '');
  return {
    id: frase.id,
    tipo: 'completar',
    instruccion: `Completa la frase: «${frase.es}»`,
    oracion,
    respuestas: [original || frase.clave],
    explicacion: `Cuándo usarla: ${frase.cuando}`
  };
};

// "Elegir la respuesta adecuada en un diálogo": la respuesta de ejemplo y dos que no vienen al caso.
export const ejercicioDialogo = (frase) => ({
  id: frase.id,
  tipo: 'elegir',
  pregunta: frase.en,
  opciones: [frase.respuesta].concat(frase.distractores),
  correcta: 0,
  explicacion: `«${frase.en.replace(/\.$/, '')}» significa «${frase.es.replace(/\.$/, '')}». La respuesta adecuada sigue esa conversación.`
});

// Frase del día: la misma durante todo el día local, y cambia al siguiente.
export const fraseDelDia = (frases, fecha) => {
  if (!frases.length) return null;
  const dias = Math.floor(Date.UTC(Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7)) - 1, Number(fecha.slice(8, 10))) / 86400000);
  // Paso coprimo con casi cualquier total, para no repetir el orden de la lista día tras día.
  const paso = 7;
  return frases[((dias * paso) % frases.length + frases.length) % frases.length];
};

// Frases de un grupo: id de situación, 'favoritas' o 'todas'.
export const frasesDelGrupo = (situaciones, grupo, favoritas = []) => {
  const todas = todasLasFrases(situaciones);
  if (grupo === 'todas') return todas;
  if (grupo === 'favoritas') return todas.filter((f) => favoritas.includes(f.id));
  return todas.filter((f) => f.situacion === grupo);
};

// Agrega o quita un id de la lista de favoritas (devuelve una lista nueva).
export const alternarFavorita = (favoritas, id) => (favoritas.includes(id)
  ? favoritas.filter((x) => x !== id)
  : favoritas.concat(id));
