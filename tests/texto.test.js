import { test } from 'node:test';
import assert from 'node:assert/strict';
import { segmentarConGlosario } from '../js/logica/texto.js';

const unir = (trozos) => trozos.map((t) => t.texto).join('');

test('marca palabras del glosario sin perder texto', () => {
  const texto = 'Ocean currents are like rivers inside the sea, and they carried it.';
  const trozos = segmentarConGlosario(texto, ['current', 'wave']);
  assert.equal(unir(trozos), texto);
  assert.deepEqual(trozos.filter((t) => t.palabra), [{ texto: 'currents', palabra: 'current' }]);
});

test('ignora mayúsculas y marca todas las apariciones', () => {
  const trozos = segmentarConGlosario('Waves and a wave. WAVE!', ['wave']);
  assert.deepEqual(trozos.filter((t) => t.palabra).map((t) => t.texto), ['Waves', 'wave', 'WAVE']);
});

test('no marca palabras que solo contienen la del glosario al final o en medio', () => {
  const trozos = segmentarConGlosario('Microwaves and ashes. A crash.', ['wave', 'ash']);
  assert.deepEqual(trozos.filter((t) => t.palabra).map((t) => t.texto), ['ashes']);
});

test('prefiere la entrada más larga', () => {
  const trozos = segmentarConGlosario('The shoemaker made shoes.', ['shoe', 'shoemaker']);
  assert.deepEqual(trozos.filter((t) => t.palabra).map((t) => t.palabra), ['shoemaker', 'shoe']);
});

test('sin glosario devuelve el texto completo', () => {
  assert.deepEqual(segmentarConGlosario('Hola.', []), [{ texto: 'Hola.' }]);
  assert.deepEqual(segmentarConGlosario('Hola.', undefined), [{ texto: 'Hola.' }]);
});

test('escapa caracteres especiales del glosario', () => {
  const trozos = segmentarConGlosario('C++ and c.', ['c++']);
  assert.equal(unir(trozos), 'C++ and c.');
});
