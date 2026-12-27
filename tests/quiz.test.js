import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  generador, ordenMezclado, ordenesDelIntento, preguntasFaltantes, calificar, porcentaje,
  idTarjetaDePregunta, leerIdTarjeta, resumenPorLectura, sugerirLectura
} from '../js/logica/quiz.js';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const lectura = JSON.parse(fs.readFileSync(path.join(aqui, 'fixtures', 'env-01.json'), 'utf8'));
const todasBien = () => Object.fromEntries(lectura.preguntas.map((p) => [p.id, p.correcta]));

test('el orden mezclado es una permutación y se repite con la misma semilla (RN-11)', () => {
  const a = ordenesDelIntento(lectura.preguntas, 12345);
  const b = ordenesDelIntento(lectura.preguntas, 12345);
  assert.deepEqual(a, b);
  Object.values(a).forEach((orden) => assert.deepEqual(orden.slice().sort(), [0, 1, 2, 3]));
  const c = ordenesDelIntento(lectura.preguntas, 999);
  assert.notDeepEqual(a, c);
});

test('la mezcla no deja la respuesta correcta siempre en el mismo lugar', () => {
  const posiciones = new Set();
  for (let s = 1; s <= 40; s += 1) {
    const orden = ordenMezclado(4, generador(s));
    posiciones.add(orden.indexOf(0));
  }
  assert.equal(posiciones.size, 4);
});

test('RN-01: indica qué preguntas faltan', () => {
  assert.deepEqual(preguntasFaltantes(lectura.preguntas, {}), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(preguntasFaltantes(lectura.preguntas, { q1: 0, q3: 2, q6: 1 }), [2, 4, 5]);
  assert.deepEqual(preguntasFaltantes(lectura.preguntas, todasBien()), []);
  // Valores fuera de rango no cuentan como respuesta.
  assert.deepEqual(preguntasFaltantes(lectura.preguntas, Object.assign(todasBien(), { q2: 7 })), [2]);
});

test('RN-01: no se puede calificar un quiz incompleto', () => {
  assert.throws(() => calificar(lectura, { q1: 0 }), /RN-01/);
});

test('calificar cuenta aciertos con el índice original de la opción', () => {
  const r = calificar(lectura, todasBien());
  assert.equal(r.aciertos, 6);
  assert.equal(r.total, 6);
  const conErrores = Object.assign(todasBien(), { q2: 0, q5: 1 });
  const r2 = calificar(lectura, conErrores);
  assert.equal(r2.aciertos, 4);
  assert.deepEqual(r2.detalle.filter((d) => !d.acierto).map((d) => d.pregunta), ['q2', 'q5']);
  assert.equal(r2.detalle[1].tipo, 'detalle');
});

test('ids de tarjeta de quiz', () => {
  assert.equal(idTarjetaDePregunta('env-01', 'q3'), 'quiz:env-01:q3');
  assert.deepEqual(leerIdTarjeta('quiz:env-01:q3'), { lecturaId: 'env-01', preguntaId: 'q3' });
  assert.equal(leerIdTarjeta('verbo:buy'), null);
});

test('porcentaje', () => {
  assert.equal(porcentaje(5, 6), 83);
  assert.equal(porcentaje(0, 0), 0);
});

test('resumen por lectura guarda el mejor resultado y cuenta intentos', () => {
  const r = resumenPorLectura([
    { lecturaId: 'a', aciertos: 3, total: 6 },
    { lecturaId: 'a', aciertos: 5, total: 6 },
    { lecturaId: 'a', aciertos: 4, total: 6 },
    { lecturaId: 'b', aciertos: 6, total: 6 }
  ]);
  assert.deepEqual(r.a, { aciertos: 5, total: 6, porcentaje: 83, intentos: 3 });
  assert.equal(r.b.porcentaje, 100);
});

test('lectura sugerida: primero sin leer, alternando tema', () => {
  const indice = [
    { id: 'sci-01', tema: 'ciencia', nivel: 'A2+' },
    { id: 'sci-02', tema: 'ciencia', nivel: 'A2+' },
    { id: 'cue-01', tema: 'cuentos', nivel: 'A2+' },
    { id: 'b1-01', tema: 'ciencia', nivel: 'B1' }
  ];
  assert.equal(sugerirLectura(indice, []).id, 'sci-01');
  const tras = sugerirLectura(indice, [{ lecturaId: 'sci-01', aciertos: 6, total: 6 }]);
  assert.equal(tras.id, 'cue-01');
  const todas = [
    { lecturaId: 'sci-01', aciertos: 6, total: 6 },
    { lecturaId: 'cue-01', aciertos: 2, total: 6 },
    { lecturaId: 'sci-02', aciertos: 4, total: 6 }
  ];
  assert.equal(sugerirLectura(indice, todas).id, 'cue-01');
  assert.equal(sugerirLectura([], []), null);
  assert.equal(sugerirLectura(indice, [], 'B1').id, 'b1-01');
});
