import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearRespaldo, validarRespaldo, leerRespaldo, nombreArchivo, FORMATO, VERSION_FORMATO } from '../js/logica/formato-respaldo.js';

const datosEjemplo = () => ({
  intentos: [{ id: 1, lecturaId: 'env-01', nivel: 'A2+', respuestas: [0, 1, 2, 1, 3, 1], aciertos: 6, total: 6, esPrimerIntento: true, fecha: '2026-12-26T20:00:00.000Z' }],
  tarjetas: [{ id: 'verbo:buy', tipo: 'verbo', caja: 2, proximoRepaso: '2026-12-28', aciertos: 1, errores: 0, escritaBien: false }],
  borradores: [{ lecturaId: 'sci-01', respuestas: { q1: 2 }, actualizado: '2026-12-26T20:00:00.000Z' }],
  guardados: [{ titulo: 'Water cycle', texto: 'Water...', url: 'https://simple.wikipedia.org/wiki/Water_cycle', fecha: '2026-12-26' }],
  actividad: [{ fecha: '2026-12-26', quizzes: 1, tarjetas: 4, nuevas: 2 }],
  ajustes: [{ clave: 'nuevasPorDia', valor: 12 }]
});

test('un respaldo recién creado es válido y trae el resumen', () => {
  const r = crearRespaldo(datosEjemplo(), '0.2.0', '2026-12-26T20:00:00.000Z');
  assert.equal(r.formato, FORMATO);
  assert.equal(r.version, VERSION_FORMATO);
  const v = validarRespaldo(r);
  assert.equal(v.ok, true, v.errores.join('\n'));
  assert.deepEqual(v.resumen.conteos, { intentos: 1, tarjetas: 1, borradores: 1, guardados: 1, actividad: 1, ajustes: 1 });
  assert.equal(v.resumen.app, '0.2.0');
});

test('ida y vuelta por JSON conserva todo', () => {
  const r = crearRespaldo(datosEjemplo(), '0.2.0', '2026-12-26T20:00:00.000Z');
  const leido = leerRespaldo(JSON.stringify(r));
  assert.equal(leido.ok, true);
  assert.deepEqual(leido.respaldo, r);
});

test('un respaldo vacío es válido', () => {
  assert.equal(validarRespaldo(crearRespaldo({}, null, '2026-12-26T20:00:00.000Z')).ok, true);
});

test('rechaza archivos dañados o ajenos', () => {
  assert.equal(leerRespaldo('{"formato": "guia-ingles-resp').ok, false);
  assert.equal(leerRespaldo('').ok, false);
  assert.equal(leerRespaldo('[]').ok, false);
  assert.equal(leerRespaldo('{"formato":"otra-app","version":1,"datos":{}}').ok, false);
  assert.equal(leerRespaldo('{"formato":"otra-app"}').respaldo, null);
});

test('rechaza respaldos de una versión de formato más nueva', () => {
  const r = crearRespaldo(datosEjemplo(), '9.0.0', '2026-12-26T20:00:00.000Z');
  r.version = VERSION_FORMATO + 1;
  const v = validarRespaldo(r);
  assert.equal(v.ok, false);
  assert.match(v.errores[0], /más nueva/);
});

test('rechaza registros inválidos', () => {
  const casos = [
    (d) => { d.tarjetas[0].caja = 6; },
    (d) => { d.tarjetas[0].proximoRepaso = '2026-02-30'; },
    (d) => { d.intentos[0].id = 'uno'; },
    (d) => { d.intentos[0].aciertos = 9; },
    (d) => { d.actividad[0].fecha = 'hoy'; },
    (d) => { d.ajustes.push({ valor: 1 }); },
    (d) => { d.tarjetas.push(Object.assign({}, d.tarjetas[0])); },
    (d) => { d.tarjetas = 'no es lista'; },
    (d) => { d.extra = []; }
  ];
  casos.forEach((modificar, i) => {
    const d = datosEjemplo();
    modificar(d);
    const r = crearRespaldo(d, '0.2.0', '2026-12-26T20:00:00.000Z');
    if (d.extra) r.datos.extra = d.extra;
    if (typeof d.tarjetas === 'string') r.datos.tarjetas = d.tarjetas;
    assert.equal(validarRespaldo(r).ok, false, `caso ${i + 1} debió rechazarse`);
  });
});

test('nombre de archivo con la fecha local', () => {
  assert.equal(nombreArchivo('2026-12-26'), 'guia-ingles-respaldo-2026-12-26.json');
});
