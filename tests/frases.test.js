import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  todasLasFrases, partirFrase, vecesClave, ejercicioOrdenar, ejercicioCompletar, ejercicioDialogo,
  fraseDelDia, frasesDelGrupo, alternarFavorita, FRASES_POR_SESION
} from '../js/logica/frases.js';
import { revisarCompletar, revisarOrdenar, partirHueco } from '../js/logica/gramatica.js';
import { diaCuenta } from '../js/logica/fechas.js';
import { validarRespaldo, crearRespaldo } from '../js/logica/formato-respaldo.js';

const situaciones = JSON.parse(fs.readFileSync(new URL('../data/frases.json', import.meta.url), 'utf8'));
const frases = todasLasFrases(situaciones);
const frase = (id) => frases.find((f) => f.id === id);

test('12 situaciones de 10 frases', () => {
  assert.deepEqual(situaciones.map((s) => s.id), ['presentarse', 'reuniones', 'aclaracion', 'avances',
    'ayuda', 'correos', 'llamadas', 'fechas', 'opinion', 'problemas', 'permiso', 'platica']);
  assert.equal(frases.length, 120);
  assert.ok(frases.every((f) => ['formal', 'neutral', 'informal'].includes(f.tono)));
  assert.ok(FRASES_POR_SESION <= 10);
});

test('ordenar: la frase se parte en palabras y su puntuación final', () => {
  assert.deepEqual(partirFrase('Nice to meet you.'), { palabras: ['Nice', 'to', 'meet', 'you'], final: '.' });
  assert.deepEqual(partirFrase('Hey, how\'s it going?'), { palabras: ['Hey,', 'how\'s', 'it', 'going'], final: '?' });
  const e = ejercicioOrdenar(frase('r01'));
  assert.equal(e.tipo, 'ordenar');
  assert.equal(e.traduccion, 'Empecemos.');
  assert.ok(revisarOrdenar(e, ['Let\'s', 'get', 'started']));
});

test('completar: la clave se vuelve hueco y se acepta sin mayúsculas', () => {
  const e = ejercicioCompletar(frase('p01'));
  assert.equal(e.oracion, 'Nice to ___ you.');
  assert.ok(revisarCompletar(e, ' MEET '));
  assert.equal(revisarCompletar(e, 'see'), false);
  // "everyone" al final, después de coma
  const e2 = ejercicioCompletar(frase('p08'));
  assert.deepEqual(partirHueco(e2.oracion), ['Good morning, ', '.']);
});

test('completar: cada clave aparece una sola vez como palabra completa', () => {
  frases.forEach((f) => assert.equal(vecesClave(f.en, f.clave), 1, `${f.id}: ${f.clave}`));
  assert.equal(vecesClave('Let me check the checklist.', 'check'), 1, 'no cuenta "checklist"');
  assert.equal(vecesClave("I'm here and I'm fine.", "I'm"), 2);
});

test('diálogo: la respuesta de ejemplo y dos distractores', () => {
  const e = ejercicioDialogo(frase('a01'));
  assert.equal(e.tipo, 'elegir');
  assert.equal(e.opciones.length, 3);
  assert.equal(e.opciones[e.correcta], 'Sure. I said the meeting is at four.');
  assert.ok(!/opci[oó]n [A-D]/.test(e.explicacion));
});

test('frase del día: la misma todo el día y distinta al día siguiente', () => {
  const a = fraseDelDia(frases, '2026-12-27');
  assert.equal(fraseDelDia(frases, '2026-12-27').id, a.id);
  assert.notEqual(fraseDelDia(frases, '2026-12-28').id, a.id);
  // En 40 días seguidos salen las 40 frases (paso 7, coprimo con 40).
  const vistas = new Set();
  for (let d = 1; d <= 40; d += 1) {
    const fecha = new Date(Date.UTC(2027, 0, d));
    vistas.add(fraseDelDia(frases, fecha.toISOString().slice(0, 10)).id);
  }
  assert.equal(vistas.size, 40);
  assert.equal(fraseDelDia([], '2026-12-27'), null);
});

test('grupos y favoritas', () => {
  assert.equal(frasesDelGrupo(situaciones, 'reuniones').length, 10);
  assert.equal(frasesDelGrupo(situaciones, 'todas').length, 120);
  assert.deepEqual(frasesDelGrupo(situaciones, 'favoritas', ['a02', 'p01']).map((f) => f.id), ['p01', 'a02']);
  assert.deepEqual(alternarFavorita(['p01'], 'a02'), ['p01', 'a02']);
  assert.deepEqual(alternarFavorita(['p01', 'a02'], 'p01'), ['a02']);
});

test('la actividad con frases se respalda y no cambia la racha (RN-12)', () => {
  const datos = { intentos: [], tarjetas: [], borradores: [], guardados: [], actividad: [{ fecha: '2026-12-27', quizzes: 0, tarjetas: 0, nuevas: 0, frases: 10 }], ajustes: [] };
  const respaldo = crearRespaldo(datos, '0.6.0', '2026-12-27T10:00:00.000Z');
  assert.deepEqual(validarRespaldo(JSON.parse(JSON.stringify(respaldo))).errores, []);
  const malo = JSON.parse(JSON.stringify(respaldo));
  malo.datos.actividad[0].frases = -1;
  assert.ok(validarRespaldo(malo).errores.some((e) => e.includes('contadores')));
  assert.equal(diaCuenta(datos.actividad[0]), false);
});
