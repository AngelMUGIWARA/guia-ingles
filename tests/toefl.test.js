import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  TAREAS, letrasVisibles, partirCompletar, huecosDe, revisarHueco, ejercicioConstruir, sumarResultado, promediosToefl
} from '../js/logica/toefl.js';
import { revisarOrdenar } from '../js/logica/gramatica.js';
import { validarRespaldo, crearRespaldo } from '../js/logica/formato-respaldo.js';

const datos = JSON.parse(fs.readFileSync(new URL('../data/toefl.json', import.meta.url), 'utf8'));

test('las cinco tareas tienen contenido', () => {
  assert.deepEqual(Object.keys(TAREAS), ['completar', 'construir', 'escuchar', 'repetir', 'diaria']);
  Object.keys(TAREAS).forEach((t) => assert.ok(datos[t].length > 0, t));
  assert.equal(datos.construir.length, 10);
  assert.equal(datos.escuchar.length, 10);
  assert.equal(datos.diaria.length, 6);
});

test('Complete the Words: se ve la mitad menor y se escribe el resto', () => {
  assert.equal(letrasVisibles('sleep'), 'sl');
  assert.equal(letrasVisibles('enough'), 'eno');
  assert.equal(letrasVisibles('be'), 'b');
  const trozos = partirCompletar('While we [sleep], the brain [sorts] it.');
  assert.deepEqual(trozos, [
    { texto: 'While we ' }, { palabra: 'sleep', visible: 'sl', falta: 'eep', n: 0 }, { texto: ', the brain ' },
    { palabra: 'sorts', visible: 'so', falta: 'rts', n: 1 }, { texto: ' it.' }
  ]);
  assert.equal(trozos.map((t) => t.texto || t.palabra).join(''), 'While we sleep, the brain sorts it.');
  assert.equal(huecosDe(datos.completar[0].texto).length, 10);
});

test('Complete the Words: acepta lo que falta o la palabra completa', () => {
  const [h] = huecosDe('[They] go.');
  assert.equal(h.visible, 'Th');
  assert.ok(revisarHueco(h, 'ey'));
  assert.ok(revisarHueco(h, ' EY '));
  assert.ok(revisarHueco(h, 'they'));
  assert.equal(revisarHueco(h, ''), false);
  assert.equal(revisarHueco(h, 'em'), false);
});

test('Build a Sentence: ejercicio de ordenar con alternativas', () => {
  const item = datos.construir.find((b) => b.id === 'b04');
  const e = ejercicioConstruir(item);
  assert.equal(e.tipo, 'ordenar');
  assert.ok(e.instruccion);
  assert.equal(e.traduccion, undefined, 'el examen no da traducción');
  assert.ok(revisarOrdenar(e, ['I', 'have', 'not', 'finished', 'it', 'yet']));
  assert.ok(revisarOrdenar(e, ['I', 'have', 'not', 'yet', 'finished', 'it']));
  assert.equal(revisarOrdenar(e, ['I', 'have', 'finished', 'not', 'it', 'yet']), false);
});

test('resultados por tarea', () => {
  let r = sumarResultado({}, 'construir', 1, 1);
  r = sumarResultado(r, 'construir', 0, 1);
  r = sumarResultado(r, 'completar', 7, 10);
  assert.deepEqual(r, { construir: { aciertos: 1, total: 2 }, completar: { aciertos: 7, total: 10 } });
  const p = promediosToefl(r);
  assert.equal(p.construir.porcentaje, 50);
  assert.equal(p.completar.porcentaje, 70);
  assert.deepEqual(p.diaria, { aciertos: 0, total: 0, porcentaje: null });
  assert.deepEqual(sumarResultado(null, 'diaria', 1, 1), { diaria: { aciertos: 1, total: 1 } });
});

test('el respaldo acepta los contadores gramatica y toefl', () => {
  const d = { actividad: [{ fecha: '2026-12-28', quizzes: 0, tarjetas: 0, nuevas: 0, gramatica: 5, toefl: 12 }] };
  const r = crearRespaldo(d, '0.8.0', '2026-12-28T10:00:00.000Z');
  assert.deepEqual(validarRespaldo(JSON.parse(JSON.stringify(r))).errores, []);
  r.datos.actividad[0].toefl = 1.5;
  assert.ok(validarRespaldo(r).errores.some((e) => e.includes('contadores')));
});
