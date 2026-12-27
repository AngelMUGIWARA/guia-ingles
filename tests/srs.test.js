import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  INTERVALOS, nuevaTarjeta, responder, registrarError, armarSesion, esNueva, limitarNuevasPorDia,
  crearSesion, responderEnSesion, sesionTerminada, actualDeSesion
} from '../js/logica/srs.js';

const HOY = '2026-12-26';

test('RN-05: las cajas usan 1, 2, 4, 8 y 16 días', () => {
  assert.deepEqual(INTERVALOS, [1, 2, 4, 8, 16]);
});

test('RN-05: cada acierto sube una caja y programa el repaso según la caja nueva', () => {
  let t = nuevaTarjeta('verbo:buy', 'verbo', HOY);
  assert.equal(t.caja, 1);
  const esperado = [[2, '2026-12-28'], [3, '2026-12-30'], [4, '2027-01-03'], [5, '2027-01-11'], [5, '2027-01-11']];
  esperado.forEach(([caja, fecha]) => {
    t = responder(t, true, HOY);
    assert.equal(t.caja, caja);
    assert.equal(t.proximoRepaso, fecha);
  });
  assert.equal(t.aciertos, 5);
});

test('RN-05: un error regresa a la caja 1 con repaso al día siguiente', () => {
  let t = nuevaTarjeta('verbo:go', 'verbo', HOY);
  t = responder(responder(responder(t, true, HOY), true, HOY), true, HOY);
  assert.equal(t.caja, 4);
  t = responder(t, false, HOY);
  assert.equal(t.caja, 1);
  assert.equal(t.proximoRepaso, '2026-12-27');
  assert.equal(t.errores, 1);
});

test('responder no modifica la tarjeta original', () => {
  const t = nuevaTarjeta('a', 'verbo', HOY);
  responder(t, true, HOY);
  assert.equal(t.caja, 1);
  assert.equal(t.aciertos, 0);
});

test('escritaBien se queda en verdadero una vez logrado', () => {
  let t = nuevaTarjeta('a', 'verbo', HOY);
  t = responder(t, true, HOY, { escritaBien: true });
  assert.equal(t.escritaBien, true);
  t = responder(t, false, HOY);
  assert.equal(t.escritaBien, true);
  assert.equal(responder(nuevaTarjeta('b', 'verbo', HOY), false, HOY, { escritaBien: true }).escritaBien, false);
});

test('RN-04: un error crea la tarjeta o la regresa a la caja 1 sin duplicarla', () => {
  const nueva = registrarError(null, 'quiz:env-01:q3', 'quiz', HOY, { pregunta: 'x' });
  assert.equal(nueva.id, 'quiz:env-01:q3');
  assert.equal(nueva.caja, 1);
  assert.ok(esNueva(nueva));

  const avanzada = Object.assign({}, nueva, { caja: 4, aciertos: 3, proximoRepaso: '2027-01-05' });
  const otraVez = registrarError(avanzada, 'quiz:env-01:q3', 'quiz', HOY);
  assert.equal(otraVez.id, avanzada.id);
  assert.equal(otraVez.caja, 1);
  assert.equal(otraVez.errores, 1);
  assert.equal(otraVez.aciertos, 3);
});

test('RN-06: tarjetas nuevas limitadas a 10 por defecto', () => {
  const tarjetas = Array.from({ length: 25 }, (_, i) => nuevaTarjeta('n' + i, 'verbo', HOY));
  assert.equal(armarSesion(tarjetas, HOY).length, 10);
  assert.equal(armarSesion(tarjetas, HOY, 20).length, 20);
});

test('RN-06: el límite se ajusta de 5 a 30', () => {
  assert.equal(limitarNuevasPorDia(2), 5);
  assert.equal(limitarNuevasPorDia(50), 30);
  assert.equal(limitarNuevasPorDia(12), 12);
  assert.equal(limitarNuevasPorDia('abc'), 10);
  const tarjetas = Array.from({ length: 40 }, (_, i) => nuevaTarjeta('n' + i, 'verbo', HOY));
  assert.equal(armarSesion(tarjetas, HOY, 1).length, 5);
  assert.equal(armarSesion(tarjetas, HOY, 99).length, 30);
});

test('RN-06: descuenta las nuevas que ya se estudiaron hoy', () => {
  const tarjetas = Array.from({ length: 25 }, (_, i) => nuevaTarjeta('n' + i, 'verbo', HOY));
  assert.equal(armarSesion(tarjetas, HOY, 10, 7).length, 3);
  assert.equal(armarSesion(tarjetas, HOY, 10, 12).length, 0);
});

test('RN-06: los repasos vencidos van primero y no cuentan en el límite', () => {
  const nuevas = Array.from({ length: 12 }, (_, i) => nuevaTarjeta('n' + i, 'verbo', HOY));
  const vencidas = [
    Object.assign(nuevaTarjeta('v1', 'verbo', '2026-12-01'), { caja: 3, aciertos: 2, proximoRepaso: '2026-12-26' }),
    Object.assign(nuevaTarjeta('v2', 'verbo', '2026-12-01'), { caja: 2, aciertos: 1, proximoRepaso: '2026-12-20' })
  ];
  const futura = Object.assign(nuevaTarjeta('f', 'verbo', '2026-12-01'), { caja: 4, aciertos: 3, proximoRepaso: '2026-12-30' });
  const sesion = armarSesion(nuevas.concat(vencidas, [futura]), HOY);
  assert.equal(sesion.length, 12);
  assert.deepEqual(sesion.slice(0, 2).map((t) => t.id), ['v2', 'v1']);
  assert.ok(!sesion.some((t) => t.id === 'f'));
});

test('RN-05: la tarjeta fallada reaparece en la misma sesión', () => {
  let s = crearSesion(['a', 'b', 'c', 'd', 'e']);
  let r = responderEnSesion(s, false); // falla "a"
  assert.equal(r.id, 'a');
  assert.equal(r.primera, true);
  s = r.sesion;
  assert.deepEqual(s.cola, ['b', 'c', 'd', 'a', 'e']);

  ['b', 'c', 'd'].forEach((id) => {
    r = responderEnSesion(s, true);
    assert.equal(r.id, id);
    s = r.sesion;
  });
  assert.equal(actualDeSesion(s), 'a');
  r = responderEnSesion(s, true);
  assert.equal(r.id, 'a');
  assert.equal(r.primera, false, 'la reaparición no debe volver a guardarse');
  s = responderEnSesion(r.sesion, true).sesion;
  assert.ok(sesionTerminada(s));
});

test('RN-05: si se vuelve a fallar, sigue reapareciendo hasta acertar', () => {
  let s = crearSesion(['a']);
  for (let i = 0; i < 3; i += 1) {
    const r = responderEnSesion(s, false);
    assert.equal(r.id, 'a');
    s = r.sesion;
    assert.deepEqual(s.cola, ['a']);
  }
  s = responderEnSesion(s, true).sesion;
  assert.ok(sesionTerminada(s));
  assert.throws(() => responderEnSesion(s, true));
});
