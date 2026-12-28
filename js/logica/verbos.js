// Lógica de verbos. Funciones puras, sin DOM ni IndexedDB.
//
// RN-09  Un verbo está dominado cuando su tarjeta llega a la caja 5 y se acertó
//        al menos una vez escribiendo ambas formas.
// RN-10  Al escribir se ignoran mayúsculas y espacios extremos, y se acepta
//        cualquier variante válida (learned / learnt, got / gotten).

import { CAJA_MAXIMA } from './srs.js';

export const PATRONES = {
  AAA: 'Las tres formas iguales',
  ABB: 'Pasado y participio iguales',
  ABA: 'El participio es igual a la base',
  ABC: 'Las tres formas distintas',
  AAB: 'El pasado es igual a la base'
};

// Los cuatro grupos de la sección 3.2; AAB (solo "beat") queda fuera del juego de clasificar.
export const PATRONES_PRINCIPALES = ['AAA', 'ABB', 'ABA', 'ABC'];

export const SONIDOS_ED = {
  t: { ipa: '/t/', ejemplo: 'worked', regla: 'Después de sonidos sordos: p, k, s, sh, ch, f, x.' },
  d: { ipa: '/d/', ejemplo: 'played', regla: 'Después de vocales y de los demás sonidos sonoros: b, g, l, m, n, r, v, z…' },
  id: { ipa: '/ɪd/', ejemplo: 'wanted', regla: 'Después de t o d: se agrega una sílaba.' }
};

export const REGLAS_ESCRITURA = {
  ed: { titulo: 'Agrega -ed', ejemplo: 'work → worked' },
  d: { titulo: 'Termina en -e: agrega solo -d', ejemplo: 'live → lived' },
  y_ied: { titulo: 'Consonante + y: cambia la y por -ied', ejemplo: 'study → studied' },
  y_ed: { titulo: 'Vocal + y: agrega -ed sin cambiar la y', ejemplo: 'play → played' },
  doble: { titulo: 'Consonante + vocal + consonante, con el acento al final: dobla la consonante', ejemplo: 'stop → stopped, prefer → preferred' }
};

// ---------- RN-10 ----------

export const normalizar = (texto) => String(texto === undefined || texto === null ? '' : texto)
  .trim()
  .toLowerCase()
  .replace(/\s+/g, ' ');

export const esFormaValida = (respuesta, formas) => {
  const r = normalizar(respuesta);
  return r !== '' && formas.some((f) => normalizar(f) === r);
};

// Revisa las dos formas escritas. ambas = las dos correctas (cuenta para RN-09).
export const revisarFormas = (verbo, pasado, participio) => {
  const r = {
    pasado: esFormaValida(pasado, verbo.pasado),
    participio: esFormaValida(participio, verbo.participio)
  };
  r.ambas = r.pasado && r.participio;
  return r;
};

// ---------- RN-09 ----------

export const estaDominado = (tarjeta) => Boolean(tarjeta) && tarjeta.caja === CAJA_MAXIMA && tarjeta.escritaBien === true;

export const idTarjetaDeVerbo = (base) => `verbo:${base}`;

export const leerIdTarjetaVerbo = (id) => {
  const m = /^verbo:(.+)$/.exec(String(id));
  return m ? m[1] : null;
};

// ---------- patrones ----------

export const patronDe = (base, pasado, participio) => {
  if (pasado === base && participio === base) return 'AAA';
  if (pasado === base) return 'AAB';
  if (participio === base) return 'ABA';
  if (pasado === participio) return 'ABB';
  return 'ABC';
};

// ---------- regulares: escritura del pasado ----------

const VOCALES = 'aeiou';
const esVocal = (c) => VOCALES.includes(c);

export const pasadoRegular = (base, regla) => {
  switch (regla) {
    case 'd': return base + 'd';
    case 'y_ied': return base.slice(0, -1) + 'ied';
    case 'doble': return base + base.slice(-1) + 'ed';
    default: return base + 'ed';
  }
};

// ---------- distractores para "elegir la forma" ----------

// El error típico de regularizar un verbo irregular (buy → buyed, get → getted).
export const regularizar = (base) => {
  if (base.endsWith('e')) return base + 'd';
  if (/[^aeiou]y$/.test(base)) return base.slice(0, -1) + 'ied';
  // Monosílabo consonante-vocal-consonante: se dobla (get → getted, run → runned).
  const c = base.slice(-3);
  const vocales = base.split('').filter(esVocal).length;
  if (vocales === 1 && c.length === 3 && !esVocal(c[0]) && esVocal(c[1]) && !esVocal(c[2]) && !'wxy'.includes(c[2])) {
    return base + c[2] + 'ed';
  }
  return base + 'ed';
};

const TERCERA_ESPECIAL = { be: 'is', have: 'has', do: 'does', go: 'goes' };

// Tercera persona del presente (she buys, he catches, it flies).
export const terceraPersona = (base) => {
  if (TERCERA_ESPECIAL[base]) return TERCERA_ESPECIAL[base];
  if (/(s|sh|ch|x|z|o)$/.test(base)) return base + 'es';
  if (/[^aeiou]y$/.test(base)) return base.slice(0, -1) + 'ies';
  return base + 's';
};

// Verbos de varias sílabas con el acento al final, que doblan la consonante.
const DOBLAN_GERUNDIO = new Set(['upset', 'reset', 'input', 'begin', 'forget', 'forbid', 'overrun', 'outrun', 'regret']);

export const gerundio = (base) => {
  if (base.endsWith('ie')) return base.slice(0, -2) + 'ying';
  if (base.endsWith('e') && !base.endsWith('ee') && base !== 'be') return base.slice(0, -1) + 'ing';
  if (base === 'quit') return 'quitting';
  if (DOBLAN_GERUNDIO.has(base)) return base + base.slice(-1) + 'ing';
  const c = base.slice(-3);
  const vocales = base.split('').filter(esVocal).length;
  if (vocales === 1 && c.length === 3 && !esVocal(c[0]) && esVocal(c[1]) && !esVocal(c[2]) && !'wxy'.includes(c[2])) {
    return base + c[2] + 'ing';
  }
  return base + 'ing';
};

// Forma del pasado que aparece en el ejemplo (la que se oculta en "elegir la forma").
export const formaEnEjemplo = (verbo) => {
  const palabras = verbo.ejemplo.toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g) || [];
  return verbo.pasado.find((f) => palabras.includes(f.toLowerCase())) || null;
};

// Opciones para completar el ejemplo: la forma correcta y 3 distractores que nunca son
// formas válidas del pasado. Si el verbo trae "distractores" propios, se usan esos.
export const opcionesElegir = (verbo) => {
  const correcta = formaEnEjemplo(verbo);
  if (!correcta) return null;
  // Los distractores propios se usan tal cual: en "We were…", "was" es un error aunque sea pasado de be.
  if (verbo.distractores && verbo.distractores.length) return { correcta, distractores: verbo.distractores.slice(0, 3) };
  const validas = new Set(verbo.pasado.map(normalizar));
  // Los ejemplos llevan un marcador de pasado (yesterday, last week…), así que la base
  // y la tercera persona son errores. "-ed" sin doblar es el último recurso (bet → beted).
  const candidatas = [regularizar(verbo.base), verbo.base, verbo.participio[0], terceraPersona(verbo.base), gerundio(verbo.base), verbo.base + 'ed'];
  const distractores = [];
  candidatas.forEach((c) => {
    const n = normalizar(c);
    if (!validas.has(n) && !distractores.map(normalizar).includes(n)) distractores.push(c);
  });
  return { correcta, distractores: distractores.slice(0, 3) };
};

// El ejemplo con la forma reemplazada por un hueco.
export const ejemploConHueco = (verbo, forma) => {
  const re = new RegExp(`\\b${forma.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  return verbo.ejemplo.replace(re, '_____');
};

// ---------- búsqueda ----------

const sinAcentos = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Busca por cualquier forma en inglés o por el significado en español
// (escribir "bought" encuentra "buy"). Orden: la base exacta, otra forma exacta,
// formas que empiezan con la consulta y, al final, significados.
export const buscarVerbos = (verbos, consulta) => {
  const q = normalizar(consulta);
  if (!q) return [];
  const qSin = sinAcentos(q);
  const puntuados = [];
  verbos.forEach((v) => {
    const formas = [v.base].concat(v.pasado, v.participio).map(normalizar);
    let rango = null;
    if (formas.includes(q)) rango = formas[0] === q ? 0 : 1;
    else if (formas.some((f) => f.startsWith(q))) rango = 2;
    else if (q.length >= 3 && sinAcentos(normalizar(v.significado)).includes(qSin)) rango = 3;
    if (rango !== null) puntuados.push({ v, rango });
  });
  return puntuados
    .sort((a, b) => a.rango - b.rango) // sort estable: dentro de cada rango queda el orden de la lista (por uso)
    .map((p) => p.v);
};
