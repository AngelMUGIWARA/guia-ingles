import { test } from 'node:test';
import assert from 'node:assert/strict';
import { segmentos, resolver, enlace } from '../js/router.js';

const RUTAS = [
  { patron: 'hoy', vista: 'hoy' },
  { patron: 'lecturas', vista: 'lista' },
  { patron: 'lecturas/:id', vista: 'lectura' },
  { patron: 'mas/ajustes', vista: 'ajustes' }
];

test('segmentos separa el hash y quita la consulta', () => {
  assert.deepEqual(segmentos('#/lecturas/env-01?x=1'), ['lecturas', 'env-01']);
  assert.deepEqual(segmentos('#/'), []);
  assert.deepEqual(segmentos(''), []);
  assert.deepEqual(segmentos('#hoy'), ['hoy']);
  assert.deepEqual(segmentos('#/a%20b'), ['a b']);
});

test('resolver encuentra rutas fijas y la pestaña', () => {
  const r = resolver('#/mas/ajustes', RUTAS);
  assert.equal(r.ruta.vista, 'ajustes');
  assert.equal(r.pestana, 'mas');
  assert.deepEqual(r.params, {});
});

test('resolver extrae parámetros', () => {
  const r = resolver('#/lecturas/env-01', RUTAS);
  assert.equal(r.ruta.vista, 'lectura');
  assert.deepEqual(r.params, { id: 'env-01' });
  assert.equal(r.pestana, 'lecturas');
  assert.equal(resolver('#/lecturas', RUTAS).ruta.vista, 'lista');
});

test('resolver devuelve null con rutas vacías o desconocidas', () => {
  assert.equal(resolver('', RUTAS), null);
  assert.equal(resolver('#/', RUTAS), null);
  assert.equal(resolver('#/no-existe', RUTAS), null);
  assert.equal(resolver('#/lecturas/a/b', RUTAS), null);
});

test('enlace codifica cada segmento', () => {
  assert.equal(enlace('lecturas', 'env-01'), '#/lecturas/env-01');
  assert.equal(enlace('a b'), '#/a%20b');
});
