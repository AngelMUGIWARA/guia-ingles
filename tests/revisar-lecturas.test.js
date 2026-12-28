import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { revisarLectura, correctaDelatora } from '../tools/revisar-lecturas.js';

const carpeta = new URL('../data/lecturas/', import.meta.url);
const lecturas = fs.readdirSync(carpeta).filter((f) => f.endsWith('.json') && f !== 'indice.json')
  .map((f) => JSON.parse(fs.readFileSync(new URL(f, carpeta), 'utf8')));

const base = (extra = {}) => ({
  nivel: 'A2+',
  parrafos: ['The sun warms the water every day.'],
  preguntas: [{ id: 'q1', tipo: 'detalle', opciones: ['one', 'two', 'three', 'four'], correcta: 0 }],
  ...extra
});

test('revisar-lecturas: un texto A2+ sencillo no da avisos', () => {
  assert.deepEqual(revisarLectura(base()), []);
});

test('revisar-lecturas: señala gramática que A2+ no usa', () => {
  const avisos = revisarLectura(base({ parrafos: ['It has grown a lot. The bridge was built in 1930. The man who lives here is kind. If it rains, we stay home.'] }));
  ['presente perfecto', 'voz pasiva', 'relativo', 'condicional'].forEach((n) => assert.ok(avisos.some((a) => a.includes(n)), n));
  assert.deepEqual(revisarLectura(base({ nivel: 'B1', parrafos: ['The man who lives here is kind.'] })), []);
});

test('revisar-lecturas: correcta delatora, opciones repetidas y "all of the above"', () => {
  assert.ok(correctaDelatora({ tipo: 'detalle', correcta: 0, opciones: ['a very long and complete answer here', 'short', 'tiny', 'small'] }));
  assert.equal(correctaDelatora({ tipo: 'gramatica', correcta: 0, opciones: ['a very long and complete answer here', 'short', 'tiny', 'small'] }), false);
  const l = base({ preguntas: [{ id: 'q1', tipo: 'detalle', correcta: 0, opciones: ['Same', 'same', 'All of the above', 'other'] }] });
  const avisos = revisarLectura(l);
  assert.ok(avisos.some((a) => a.includes('repetidas')));
  assert.ok(avisos.some((a) => a.includes('above')));
});

test('ninguna lectura delata su respuesta correcta por el largo', () => {
  lecturas.forEach((l) => l.preguntas.forEach((p) => assert.equal(correctaDelatora(p), false, `${l.id} ${p.id}`)));
});

test('36 lecturas: 4 por nivel en cada tema (sección 3)', () => {
  assert.equal(lecturas.length, 36);
  ['ciencia', 'cuentos', 'medio_ambiente'].forEach((tema) => ['A2+', 'B1', 'B1+'].forEach((nivel) =>
    assert.equal(lecturas.filter((l) => l.tema === tema && l.nivel === nivel).length, 4, `${tema} ${nivel}`)));
});
