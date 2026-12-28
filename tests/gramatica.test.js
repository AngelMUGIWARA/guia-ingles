import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  normalizarRespuesta, revisarCompletar, partirHueco, revisarOrdenar, oracionOrdenada,
  mezclarPalabras, idTarjetaDeEjercicio, leerIdTarjetaGramatica, TIPOS_EJERCICIO
} from '../js/logica/gramatica.js';
import { generador } from '../js/logica/quiz.js';
import { registrarError, responder } from '../js/logica/srs.js';

const consejos = JSON.parse(fs.readFileSync(new URL('../data/gramatica.json', import.meta.url), 'utf8'));
const ejercicio = (consejo, id) => consejos.find((c) => c.id === consejo).ejercicios.find((e) => e.id === id);

test('consejos numerados en orden, cada uno con los tres tipos de ejercicio', () => {
  assert.equal(consejos.length, 12);
  consejos.forEach((c, i) => assert.equal(c.id, `g${String(i + 1).padStart(2, '0')}`));
  consejos.forEach((c) => {
    assert.equal(c.ejercicios.length, 5, c.id);
    TIPOS_EJERCICIO.forEach((t) => assert.ok(c.ejercicios.some((e) => e.tipo === t), `${c.id}: ${t}`));
  });
});

test('completar: ignora mayúsculas, espacios, apóstrofo curvo y punto final', () => {
  const e = ejercicio('g03', 'e4'); // don't / do not
  assert.ok(revisarCompletar(e, "don't"));
  assert.ok(revisarCompletar(e, '  DON’T '));
  assert.ok(revisarCompletar(e, 'do   not'));
  assert.ok(revisarCompletar(e, "don't."));
  assert.equal(revisarCompletar(e, 'doesn\'t'), false);
  assert.equal(revisarCompletar(e, ''), false);
  assert.equal(normalizarRespuesta('  Is Raining! '), 'is raining');
});

test('completar: el hueco parte la oración en dos', () => {
  assert.deepEqual(partirHueco('I was born ___ July.'), ['I was born ', ' July.']);
  assert.deepEqual(partirHueco('___ is ten kilometers.'), ['', ' is ten kilometers.']);
});

test('ordenar: la respuesta y sus alternativas, sin importar mayúsculas', () => {
  const e = ejercicio('g02', 'e5');
  assert.ok(revisarOrdenar(e, ['She', 'watches', 'movies', 'every', 'weekend']));
  assert.ok(revisarOrdenar(e, ['Every', 'weekend', 'she', 'watches', 'movies']));
  assert.ok(revisarOrdenar(e, ['every', 'weekend', 'She', 'watches', 'movies']), 'la mayúscula no cuenta');
  assert.equal(revisarOrdenar(e, ['She', 'movies', 'watches', 'every', 'weekend']), false);
  assert.equal(revisarOrdenar(e, ['She', 'watches', 'movies', 'every']), false, 'faltan palabras');
  assert.equal(oracionOrdenada(ejercicio('g03', 'e5')), 'Did you see the game last night?');
});

test('ordenar: las fichas nunca salen ya en un orden correcto', () => {
  consejos.flatMap((c) => c.ejercicios).filter((e) => e.tipo === 'ordenar').forEach((e) => {
    for (let semilla = 1; semilla <= 200; semilla += 1) {
      const orden = mezclarPalabras(e, generador(semilla));
      assert.deepEqual([...orden].sort((a, b) => a - b), e.palabras.map((_, i) => i), 'es una permutación');
      assert.equal(revisarOrdenar(e, orden.map((i) => e.palabras[i])), false, `${e.palabras.join(' ')} semilla ${semilla}`);
    }
  });
  // Con un generador que siempre da la identidad, se rota.
  const e = { palabras: ['a', 'b', 'c'] };
  assert.deepEqual(mezclarPalabras(e, () => 0.999999), [1, 2, 0]);
});

test('ordenar: palabras repetidas ("in … in") se pueden usar en cualquier ficha', () => {
  const e = ejercicio('g08', 'e5');
  assert.ok(revisarOrdenar(e, ['She', 'works', 'in', 'an', 'office', 'in', 'London']));
});

test('RN-04: un ejercicio fallado crea su tarjeta y, si ya existe, la regresa a la caja 1', () => {
  const id = idTarjetaDeEjercicio('g03', 'e2');
  assert.equal(id, 'gramatica:g03:e2');
  assert.deepEqual(leerIdTarjetaGramatica(id), { consejoId: 'g03', ejercicioId: 'e2' });
  assert.equal(leerIdTarjetaGramatica('verbo:buy'), null);
  const nueva = registrarError(null, id, 'gramatica', '2026-01-01', { consejoId: 'g03', ejercicioId: 'e2' });
  assert.equal(nueva.tipo, 'gramatica');
  assert.equal(nueva.caja, 1);
  const subida = responder(responder(nueva, true, '2026-01-01'), true, '2026-01-02');
  assert.equal(subida.caja, 3);
  const otraVez = registrarError(subida, id, 'gramatica', '2026-01-05');
  assert.equal(otraVez.caja, 1);
  assert.equal(otraVez.id, id);
});
