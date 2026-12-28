import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  promedioPorTipo, tipoParaPracticar, resumenIntentos, estadoNivel, nivelActual, resumenVerbos,
  necesitaRespaldo, posponerHasta, ultimosDias, elegirExtra, minutosDelPlan, TIPOS_PREGUNTA
} from '../js/logica/progreso.js';
import { diaCuenta } from '../js/logica/fechas.js';

// Un intento como lo guarda registrarIntento(): respuestas = detalle de calificar().
const intento = (id, lecturaId, nivel, aciertosPorTipo, primero = true) => {
  const respuestas = [];
  Object.entries(aciertosPorTipo).forEach(([tipo, [bien, total]]) => {
    for (let i = 0; i < total; i += 1) respuestas.push({ pregunta: `q${respuestas.length + 1}`, tipo, acierto: i < bien });
  });
  return { id, lecturaId, nivel, respuestas, aciertos: respuestas.filter((r) => r.acierto).length, total: respuestas.length, esPrimerIntento: primero };
};

test('promedio por tipo: suma todas las respuestas de todos los intentos', () => {
  const intentos = [
    intento(1, 'sci-01', 'A2+', { idea_principal: [1, 1], inferencia: [0, 2], gramatica: [2, 3] }),
    intento(2, 'sci-01', 'A2+', { idea_principal: [1, 1], inferencia: [1, 2], gramatica: [3, 3] }, false)
  ];
  const p = promedioPorTipo(intentos);
  assert.deepEqual(p.idea_principal, { aciertos: 2, total: 2, porcentaje: 100 });
  assert.deepEqual(p.inferencia, { aciertos: 1, total: 4, porcentaje: 25 });
  assert.deepEqual(p.gramatica, { aciertos: 5, total: 6, porcentaje: 83 });
  assert.deepEqual(p.detalle, { aciertos: 0, total: 0, porcentaje: null });
  assert.deepEqual(Object.keys(p).sort(), Object.keys(TIPOS_PREGUNTA).sort());
  assert.deepEqual(resumenIntentos(intentos), { quizzes: 2, lecturas: 1, aciertos: 8, total: 12, porcentaje: 67 });
  assert.deepEqual(resumenIntentos([]), { quizzes: 0, lecturas: 0, aciertos: 0, total: 0, porcentaje: null });
});

test('qué practicar: el peor tipo con datos suficientes', () => {
  const p = promedioPorTipo([intento(1, 'a', 'A2+', { inferencia: [1, 4], vocabulario: [0, 2], gramatica: [2, 3] })]);
  const r = tipoParaPracticar(p);
  assert.equal(r.tipo, 'inferencia', 'vocabulario tiene 0 % pero solo 2 respuestas');
  assert.equal(r.porcentaje, 25);
  assert.equal(tipoParaPracticar(promedioPorTipo([])), null);
  // Empate: gana el de más respuestas.
  const e = promedioPorTipo([intento(1, 'a', 'A2+', { detalle: [1, 3], referencia: [2, 6] })]);
  assert.equal(tipoParaPracticar(e).tipo, 'referencia');
});

test('RN-07: 5 lecturas distintas en primer intento con 80 % o más', () => {
  const buenas = ['a', 'b', 'c', 'd', 'e'].map((id, i) => intento(i + 1, id, 'A2+', { detalle: [5, 6] }));
  let e = estadoNivel(buenas.slice(0, 4), 'A2+');
  assert.equal(e.sugerirSubir, false);
  assert.equal(e.faltan, 1);
  e = estadoNivel(buenas, 'A2+');
  assert.deepEqual([e.lecturas, e.promedio, e.sugerirSubir, e.siguiente], [5, 83, true, 'B1']);
  // Repetir una lectura no cuenta como otra lectura; los reintentos no cuentan.
  const conRepetida = buenas.slice(0, 4).concat(intento(9, 'a', 'A2+', { detalle: [6, 6] }, false));
  assert.equal(estadoNivel(conRepetida, 'A2+').lecturas, 4);
  // Promedio bajo.
  const flojas = buenas.slice(0, 4).concat(intento(6, 'f', 'A2+', { detalle: [0, 6] }));
  e = estadoNivel(flojas, 'A2+');
  assert.equal(e.lecturas, 5);
  assert.equal(e.promedio, 67, '(4 × 5 + 0) / 30');
  assert.equal(e.sugerirSubir, false);
  // Otro nivel no se mezcla; B1+ no tiene siguiente.
  assert.equal(estadoNivel(buenas, 'B1').lecturas, 0);
  assert.equal(estadoNivel(buenas.map((i) => Object.assign({}, i, { nivel: 'B1+' })), 'B1+').sugerirSubir, false);
  assert.equal(nivelActual([]), 'A2+');
  assert.equal(nivelActual([{ nivel: 'A2+' }, { nivel: 'B1' }]), 'B1');
});

test('verbos dominados por mazo (RN-09)', () => {
  const irregulares = [{ base: 'go', mazo: 1 }, { base: 'buy', mazo: 1 }, { base: 'swim', mazo: 2 }, { base: 'smite', mazo: 0 }];
  const tarjetas = [
    { tipo: 'verbo', caja: 5, escritaBien: true, datos: { base: 'go' } },
    { tipo: 'verbo', caja: 5, escritaBien: false, datos: { base: 'buy' } },
    { tipo: 'verbo', caja: 5, escritaBien: true, datos: { base: 'smite' } },
    { tipo: 'quiz', caja: 5, escritaBien: true, datos: { lecturaId: 'x' } }
  ];
  const v = resumenVerbos(tarjetas, irregulares);
  assert.deepEqual(v.mazos, [{ mazo: 1, total: 2, dominados: 1, enRepaso: 1 }, { mazo: 2, total: 1, dominados: 0, enRepaso: 0 }]);
  assert.deepEqual([v.dominados, v.enRepaso, v.total], [1, 1, 3]);
});

test('RN-13: aviso con actividad sin respaldar desde hace 14 días', () => {
  const act = (fecha, extra = { quizzes: 1 }) => Object.assign({ fecha, quizzes: 0, tarjetas: 0, nuevas: 0 }, extra);
  const actividad = [act('2026-12-01'), act('2026-12-10'), act('2026-12-14', { quizzes: 0 })];
  assert.equal(necesitaRespaldo(actividad, null, '2026-12-14'), null, '13 días: todavía no');
  assert.deepEqual(necesitaRespaldo(actividad, null, '2026-12-15'), { dias: 14, diasConActividad: 2, desde: '2026-12-01' });
  assert.equal(necesitaRespaldo(actividad, '2026-12-05', '2026-12-20'), null, 'lo respaldado no cuenta: quedan 10 días');
  assert.equal(necesitaRespaldo(actividad, '2026-12-05', '2026-12-24').desde, '2026-12-10');
  assert.equal(necesitaRespaldo([], null, '2027-06-01'), null, 'sin actividad no hay aviso');
  assert.equal(necesitaRespaldo([act('2026-12-01', { quizzes: 0, frases: 3 })], null, '2026-12-20').diasConActividad, 1, 'las frases también son actividad');
  // Posponer 3 días
  assert.equal(posponerHasta('2026-12-30'), '2027-01-02');
  assert.equal(necesitaRespaldo(actividad, null, '2026-12-20', '2026-12-22'), null);
  assert.notEqual(necesitaRespaldo(actividad, null, '2026-12-22', '2026-12-22'), null);
});

test('últimos 14 días para el calendario', () => {
  const dias = ultimosDias([{ fecha: '2026-12-28', quizzes: 1 }, { fecha: '2026-12-27', tarjetas: 3 }], '2026-12-28', diaCuenta);
  assert.equal(dias.length, 14);
  assert.equal(dias[0].fecha, '2026-12-15');
  assert.deepEqual(dias[13], { fecha: '2026-12-28', cuenta: true, actividad: true });
  assert.deepEqual(dias[12], { fecha: '2026-12-27', cuenta: false, actividad: true });
  assert.deepEqual(dias[11], { fecha: '2026-12-26', cuenta: false, actividad: false });
});

test('plan de Hoy: alterna consejo y situación, y prioriza el consejo con errores', () => {
  const consejos = [{ id: 'g01' }, { id: 'g02' }, { id: 'g03' }];
  const situaciones = [{ id: 'presentarse' }, { id: 'reuniones' }];
  const a = elegirExtra('2026-12-28', consejos, situaciones, []);
  const b = elegirExtra('2026-12-29', consejos, situaciones, []);
  assert.notEqual(a.tipo, b.tipo);
  assert.deepEqual(elegirExtra('2026-12-28', consejos, situaciones, []), a, 'el mismo todo el día');
  const diaConsejo = a.tipo === 'consejo' ? '2026-12-28' : '2026-12-29';
  const flojas = [{ tipo: 'gramatica', caja: 1, datos: { consejoId: 'g03' } }, { tipo: 'gramatica', caja: 5, datos: { consejoId: 'g02' } }];
  const r = elegirExtra(diaConsejo, consejos, situaciones, flojas);
  assert.equal(r.consejo.id, 'g03');
  assert.equal(r.repasar, true);
  assert.equal(elegirExtra('2026-12-29', consejos, [], []).tipo, 'consejo');
  assert.equal(elegirExtra('2026-12-29', [], [], []), null);
});

test('plan de Hoy: entre 15 y 20 minutos en un día normal', () => {
  const lectura = { minutos: 3 };
  const extra = { minutos: 6 };
  assert.equal(minutosDelPlan(10, lectura, extra), 18);
  assert.equal(minutosDelPlan(100, lectura, extra), 23, 'el repaso se estima con máximo 20 tarjetas');
  assert.equal(minutosDelPlan(0, null, null), 0);
});
