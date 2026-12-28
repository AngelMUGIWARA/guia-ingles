import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  normalizar, esFormaValida, revisarFormas, estaDominado, idTarjetaDeVerbo, leerIdTarjetaVerbo,
  patronDe, pasadoRegular, regularizar, terceraPersona, gerundio, formaEnEjemplo, opcionesElegir,
  ejemploConHueco, buscarVerbos, PATRONES_PRINCIPALES
} from '../js/logica/verbos.js';
import { nuevaTarjeta, responder, crearSesion, responderEnSesion, actualDeSesion, sesionTerminada, armarSesion, CAJA_MAXIMA } from '../js/logica/srs.js';

const leer = (ruta) => JSON.parse(fs.readFileSync(new URL('../' + ruta, import.meta.url), 'utf8'));
const irregulares = leer('data/verbos-irregulares.json');
const regulares = leer('data/verbos-regulares.json');
const verbo = (base) => irregulares.find((v) => v.base === base);

// ---------- RN-10 ----------

test('RN-10: learnt y learned se aceptan, en pasado y participio', () => {
  const learn = verbo('learn');
  assert.deepEqual(revisarFormas(learn, 'learned', 'learned'), { pasado: true, participio: true, ambas: true });
  assert.deepEqual(revisarFormas(learn, 'learnt', 'learnt'), { pasado: true, participio: true, ambas: true });
  assert.deepEqual(revisarFormas(learn, 'learnt', 'learned'), { pasado: true, participio: true, ambas: true });
});

test('RN-10: got y gotten se aceptan como participio de get', () => {
  const get = verbo('get');
  assert.ok(revisarFormas(get, 'got', 'got').ambas);
  assert.ok(revisarFormas(get, 'got', 'gotten').ambas);
  assert.equal(revisarFormas(get, 'gotten', 'gotten').pasado, false, 'gotten no es pasado simple');
});

test('RN-10: ignora mayúsculas y espacios, pero no la ortografía', () => {
  const buy = verbo('buy');
  assert.ok(revisarFormas(buy, '  Bought ', 'BOUGHT').ambas);
  assert.ok(revisarFormas(buy, '\tbought\n', ' bought').ambas);
  assert.equal(revisarFormas(buy, 'buyed', 'bought').ambas, false);
  assert.equal(revisarFormas(buy, 'brought', 'bought').pasado, false);
  assert.equal(esFormaValida('', ['bought']), false, 'vacío no es correcto');
  assert.equal(esFormaValida(undefined, ['bought']), false);
  assert.equal(normalizar('  Hand   Fed '), 'hand fed');
});

test('RN-10: cada forma se revisa por separado', () => {
  const write = verbo('write');
  assert.deepEqual(revisarFormas(write, 'wrote', 'wrote'), { pasado: true, participio: false, ambas: false });
  assert.deepEqual(revisarFormas(write, 'written', 'written'), { pasado: false, participio: true, ambas: false });
});

// ---------- RN-09 ----------

test('RN-09: dominado solo con caja 5 y escrito bien al menos una vez', () => {
  const hoy = '2026-01-01';
  let t = nuevaTarjeta(idTarjetaDeVerbo('buy'), 'verbo', hoy, { base: 'buy' });
  // Cuatro aciertos sin escribir (por ejemplo, en una versión con tarjetas de ver): caja 5 pero no dominado.
  for (let i = 0; i < 4; i += 1) t = responder(t, true, hoy);
  assert.equal(t.caja, CAJA_MAXIMA);
  assert.equal(estaDominado(t), false);
  t = responder(t, true, hoy, { escritaBien: true });
  assert.equal(estaDominado(t), true);
});

test('RN-09: escrito bien pero sin llegar a la caja 5 no está dominado', () => {
  const hoy = '2026-01-01';
  let t = nuevaTarjeta('verbo:go', 'verbo', hoy, { base: 'go' });
  t = responder(t, true, hoy, { escritaBien: true });
  assert.equal(t.escritaBien, true);
  assert.equal(estaDominado(t), false);
});

test('RN-09: un error devuelve a la caja 1 y deja de estar dominado, pero recuerda que se escribió bien', () => {
  const hoy = '2026-01-01';
  let t = nuevaTarjeta('verbo:go', 'verbo', hoy, { base: 'go' });
  for (let i = 0; i < 4; i += 1) t = responder(t, true, hoy, { escritaBien: true });
  assert.ok(estaDominado(t));
  t = responder(t, false, hoy);
  assert.equal(t.caja, 1);
  assert.equal(estaDominado(t), false);
  assert.equal(t.escritaBien, true);
  assert.equal(estaDominado(null), false);
});

test('RN-09: un fallo no marca escritaBien aunque se pida', () => {
  const t = responder(nuevaTarjeta('verbo:go', 'verbo', '2026-01-01'), false, '2026-01-01', { escritaBien: true });
  assert.equal(t.escritaBien, false);
});

test('id de tarjeta de verbo', () => {
  assert.equal(idTarjetaDeVerbo('buy'), 'verbo:buy');
  assert.equal(leerIdTarjetaVerbo('verbo:buy'), 'buy');
  assert.equal(leerIdTarjetaVerbo('quiz:env-01:q1'), null);
});

// ---------- sesión: el verbo fallado vuelve ----------

test('un verbo fallado vuelve en la misma sesión y solo cuenta la primera respuesta', () => {
  let sesion = crearSesion(['buy', 'go', 'see', 'take', 'make']);
  let r = responderEnSesion(sesion, false); // buy fallado
  sesion = r.sesion;
  assert.equal(r.primera, true);
  const vistos = [];
  while (!sesionTerminada(sesion)) {
    const id = actualDeSesion(sesion);
    vistos.push(id);
    r = responderEnSesion(sesion, true);
    if (id === 'buy') assert.equal(r.primera, false, 'la reaparición es práctica');
    sesion = r.sesion;
  }
  assert.deepEqual(vistos, ['go', 'see', 'take', 'buy', 'make']);
});

test('las tarjetas nuevas de un mazo entran en orden de uso', () => {
  const hoy = '2026-01-01';
  const tarjetas = [
    nuevaTarjeta('verbo:arise', 'verbo', hoy, { base: 'arise', orden: 110 }),
    nuevaTarjeta('verbo:be', 'verbo', hoy, { base: 'be', orden: 0 }),
    nuevaTarjeta('verbo:go', 'verbo', hoy, { base: 'go', orden: 4 })
  ];
  assert.deepEqual(armarSesion(tarjetas, hoy, 5, 0).map((t) => t.id), ['verbo:be', 'verbo:go', 'verbo:arise']);
});

// ---------- patrones y regulares ----------

test('patrones de la sección 3.2', () => {
  assert.equal(patronDe('cut', 'cut', 'cut'), 'AAA');
  assert.equal(patronDe('buy', 'bought', 'bought'), 'ABB');
  assert.equal(patronDe('come', 'came', 'come'), 'ABA');
  assert.equal(patronDe('write', 'wrote', 'written'), 'ABC');
  assert.equal(patronDe('beat', 'beat', 'beaten'), 'AAB');
  assert.deepEqual(PATRONES_PRINCIPALES, ['AAA', 'ABB', 'ABA', 'ABC']);
});

test('read: se escribe igual pero suena distinto en pasado', () => {
  const read = verbo('read');
  assert.equal(read.patron, 'AAA');
  assert.deepEqual(read.pasado, ['read']);
  assert.notEqual(read.pronunciacion.base, read.pronunciacion.pasado);
  assert.equal(read.pronunciacion.pasado, '/rɛd/');
  assert.equal(read.audio.pasado, 'red', 'la voz dice "red" para el pasado');
  assert.match(read.nota, /igual/);
});

test('regla de escritura de regulares', () => {
  assert.equal(pasadoRegular('work', 'ed'), 'worked');
  assert.equal(pasadoRegular('live', 'd'), 'lived');
  assert.equal(pasadoRegular('study', 'y_ied'), 'studied');
  assert.equal(pasadoRegular('play', 'y_ed'), 'played');
  assert.equal(pasadoRegular('stop', 'doble'), 'stopped');
  assert.equal(pasadoRegular('prefer', 'doble'), 'preferred');
});

test('formas derivadas para distractores', () => {
  assert.equal(regularizar('buy'), 'buyed');
  assert.equal(regularizar('get'), 'getted');
  assert.equal(regularizar('make'), 'maked');
  assert.equal(regularizar('fly'), 'flied');
  assert.equal(terceraPersona('catch'), 'catches');
  assert.equal(terceraPersona('fly'), 'flies');
  assert.equal(terceraPersona('have'), 'has');
  assert.equal(gerundio('make'), 'making');
  assert.equal(gerundio('run'), 'running');
  assert.equal(gerundio('lie'), 'lying');
  assert.equal(gerundio('see'), 'seeing');
  assert.equal(gerundio('begin'), 'beginning');
});

test('elegir la forma: 3 distractores, ninguno es una forma correcta', () => {
  irregulares.forEach((v) => {
    const o = opcionesElegir(v);
    assert.ok(o, `${v.base}: el ejemplo usa el pasado`);
    assert.equal(o.distractores.length, 3, `${v.base}: ${o.distractores}`);
    assert.equal(new Set(o.distractores.concat(o.correcta)).size, 4, `${v.base}: opciones repetidas`);
    if (!v.distractores) o.distractores.forEach((d) => assert.ok(!v.pasado.includes(d), `${v.base}: ${d} también es correcto`));
    assert.ok(ejemploConHueco(v, o.correcta).includes('_____'));
  });
  assert.deepEqual(opcionesElegir(verbo('be')), { correcta: 'were', distractores: ['was', 'been', 'are'] });
  assert.equal(formaEnEjemplo({ ejemplo: 'Nothing here.', pasado: ['went'] }), null);
});

// ---------- buscador ----------

test('buscador: bought encuentra buy', () => {
  assert.equal(buscarVerbos(irregulares, 'bought')[0].base, 'buy');
  assert.equal(buscarVerbos(irregulares, 'BOUGHT ')[0].base, 'buy');
  assert.equal(buscarVerbos(irregulares, 'went')[0].base, 'go');
  assert.equal(buscarVerbos(irregulares, 'gotten')[0].base, 'get');
  assert.equal(buscarVerbos(irregulares, 'learnt')[0].base, 'learn');
  assert.equal(buscarVerbos(irregulares, 'written')[0].base, 'write');
});

test('buscador: la base exacta va primero, luego otras formas exactas', () => {
  // "lay" es la base de lay y el pasado de lie.
  assert.deepEqual(buscarVerbos(irregulares, 'lay').slice(0, 2).map((v) => v.base), ['lay', 'lie']);
  // "saw" es el pasado de see (el verbo saw, serrar, no está en la lista).
  assert.equal(buscarVerbos(irregulares, 'saw')[0].base, 'see');
});

test('buscador: por significado en español, sin importar acentos', () => {
  assert.ok(buscarVerbos(irregulares, 'comprar').some((v) => v.base === 'buy'));
  assert.ok(buscarVerbos(irregulares, 'ensenar').some((v) => v.base === 'teach'));
  assert.deepEqual(buscarVerbos(irregulares, '   '), []);
});

// ---------- datos ----------

test('datos: mazos de 60 y regulares con sus tres sonidos', () => {
  assert.equal(irregulares.filter((v) => v.mazo === 1).length, 60);
  assert.equal(irregulares.filter((v) => v.mazo === 2).length, 60);
  assert.ok(irregulares.filter((v) => v.mazo === 0).length > 0, 'hay lista de consulta');
  assert.equal(regulares.length, 120);
  ['t', 'd', 'id'].forEach((s) => assert.ok(regulares.filter((r) => r.sonido === s).length >= 8, s));
  const buy = verbo('buy');
  assert.equal(buy.comparaCon, 'purchase');
  assert.ok(regulares.some((r) => r.base === 'purchase'));
});

test('datos: sin formas arcaicas', () => {
  const todas = irregulares.flatMap((v) => v.pasado.concat(v.participio));
  ['bade', 'clad', 'slew', 'pled', 'hewn', 'awakened'].forEach((f) => assert.ok(!todas.includes(f), f));
  assert.deepEqual(verbo('forget').participio, ['forgotten']);
});

// El verificador no puede saber cómo suena un verbo; esta prueba lo aproxima por la escritura.
// Las excepciones se pronuncian distinto de como se escriben (close y use terminan en /z/).
test('datos: el sonido de -ed concuerda con la última letra del verbo', () => {
  const EXCEPCIONES = { close: 'd', use: 'd' };
  const porEscritura = (b) => {
    if (/(t|d|te|de)$/.test(b)) return 'id';
    if (/(p|k|ss|sh|ch|x|f|gh|ce|pe|ke|se)$/.test(b)) return 't';
    return 'd';
  };
  regulares.forEach((r) => assert.equal(r.sonido, EXCEPCIONES[r.base] || porEscritura(r.base), r.base));
});
