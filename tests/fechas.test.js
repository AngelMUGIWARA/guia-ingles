import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fechaLocal, esFechaValida, sumarDias, diasEntre, diaCuenta, calcularRacha } from '../js/logica/fechas.js';

test('fechaLocal usa la fecha local, no UTC (RN-12)', () => {
  // 23:30 hora local del 26 de diciembre: en UTC podría ser ya el 27.
  const noche = new Date(2026, 11, 26, 23, 30);
  assert.equal(fechaLocal(noche), '2026-12-26');
  const madrugada = new Date(2026, 11, 27, 0, 15);
  assert.equal(fechaLocal(madrugada), '2026-12-27');
  assert.equal(fechaLocal(new Date(2026, 0, 5, 12)), '2026-01-05');
});

test('esFechaValida rechaza formatos y fechas imposibles', () => {
  assert.ok(esFechaValida('2026-02-28'));
  assert.ok(esFechaValida('2028-02-29'));
  assert.ok(!esFechaValida('2026-02-29'));
  assert.ok(!esFechaValida('2026-13-01'));
  assert.ok(!esFechaValida('2026-1-01'));
  assert.ok(!esFechaValida('ayer'));
  assert.ok(!esFechaValida(null));
});

test('sumarDias cruza meses, años y años bisiestos', () => {
  assert.equal(sumarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(sumarDias('2028-02-28', 1), '2028-02-29');
  assert.equal(sumarDias('2026-03-01', -1), '2026-02-28');
  assert.equal(sumarDias('2026-12-26', 16), '2027-01-11');
  assert.throws(() => sumarDias('2026-02-30', 1), RangeError);
});

test('sumarDias no se desvía con el cambio de horario', () => {
  // Fechas de cambio de horario en México, EE. UU. y Europa.
  assert.equal(sumarDias('2026-03-07', 1), '2026-03-08');
  assert.equal(sumarDias('2026-03-28', 2), '2026-03-30');
  assert.equal(sumarDias('2026-10-31', 2), '2026-11-02');
});

test('diasEntre', () => {
  assert.equal(diasEntre('2026-12-26', '2027-01-11'), 16);
  assert.equal(diasEntre('2026-12-26', '2026-12-25'), -1);
});

test('RN-12: un día cuenta con un quiz o con 10 tarjetas', () => {
  assert.ok(diaCuenta({ fecha: '2026-12-26', quizzes: 1, tarjetas: 0 }));
  assert.ok(diaCuenta({ fecha: '2026-12-26', quizzes: 0, tarjetas: 10 }));
  assert.ok(!diaCuenta({ fecha: '2026-12-26', quizzes: 0, tarjetas: 9 }));
  assert.ok(!diaCuenta({ fecha: '2026-12-26' }));
  assert.ok(!diaCuenta(null));
});

test('RN-12: racha actual incluye hoy y sigue viva si hoy aún no cuenta', () => {
  const act = [
    { fecha: '2026-12-23', quizzes: 1 },
    { fecha: '2026-12-24', tarjetas: 12 },
    { fecha: '2026-12-25', quizzes: 2 }
  ];
  // Hoy (26) todavía no cuenta: la racha de 3 días sigue viva.
  assert.deepEqual(calcularRacha(act, '2026-12-26'), { actual: 3, mejor: 3, hoyCuenta: false });
  // Al terminar algo hoy sube a 4.
  const conHoy = act.concat({ fecha: '2026-12-26', quizzes: 1 });
  assert.deepEqual(calcularRacha(conHoy, '2026-12-26'), { actual: 4, mejor: 4, hoyCuenta: true });
  // Si pasa un día completo sin estudiar, se rompe.
  assert.equal(calcularRacha(act, '2026-12-27').actual, 0);
});

test('RN-12: días que no cuentan rompen la racha; la mejor racha se conserva', () => {
  const act = [
    { fecha: '2026-12-01', quizzes: 1 },
    { fecha: '2026-12-02', quizzes: 1 },
    { fecha: '2026-12-03', quizzes: 1 },
    { fecha: '2026-12-04', tarjetas: 5 },
    { fecha: '2026-12-05', quizzes: 1 },
    { fecha: '2026-12-06', quizzes: 1 }
  ];
  assert.deepEqual(calcularRacha(act, '2026-12-06'), { actual: 2, mejor: 3, hoyCuenta: true });
  assert.deepEqual(calcularRacha([], '2026-12-06'), { actual: 0, mejor: 0, hoyCuenta: false });
});

test('RN-12: estudiar a las 23:30 cuenta para ese mismo día', () => {
  const noche = fechaLocal(new Date(2026, 11, 25, 23, 30));
  const act = [{ fecha: noche, quizzes: 1 }];
  assert.equal(calcularRacha(act, '2026-12-25').hoyCuenta, true);
});
