// Fechas como texto 'YYYY-MM-DD'. Funciones puras, sin DOM ni IndexedDB.
//
// RN-12: se usa la fecha LOCAL del teléfono, no UTC, para que estudiar de
// noche no cuente como el día siguiente. Una vez convertida a texto, la
// aritmética se hace en UTC para no depender de husos ni horario de verano.

const RE_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_DIA = 86400000;

const dosDigitos = (n) => String(n).padStart(2, '0');

// Fecha local de un Date (por defecto, ahora).
export const fechaLocal = (fecha = new Date()) =>
  `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;

export const esFechaValida = (texto) => {
  const m = RE_FECHA.exec(String(texto));
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
};

const aMs = (texto) => {
  if (!esFechaValida(texto)) throw new RangeError(`Fecha inválida: ${texto}`);
  const [a, m, d] = texto.split('-').map(Number);
  return Date.UTC(a, m - 1, d);
};

const deMs = (ms) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${dosDigitos(d.getUTCMonth() + 1)}-${dosDigitos(d.getUTCDate())}`;
};

export const sumarDias = (texto, dias) => deMs(aMs(texto) + dias * MS_DIA);

// Días de a hasta b (positivo si b es posterior).
export const diasEntre = (a, b) => Math.round((aMs(b) - aMs(a)) / MS_DIA);

// ---------- RN-12: racha ----------

export const QUIZZES_PARA_CONTAR = 1;
export const TARJETAS_PARA_CONTAR = 10;

// Un día cuenta al terminar un quiz o 10 tarjetas.
export const diaCuenta = (registro) => Boolean(registro)
  && ((registro.quizzes || 0) >= QUIZZES_PARA_CONTAR || (registro.tarjetas || 0) >= TARJETAS_PARA_CONTAR);

// actividad: registros { fecha, quizzes, tarjetas }. hoy: 'YYYY-MM-DD' local.
// La racha sigue viva si hoy todavía no cuenta pero ayer sí.
export const calcularRacha = (actividad, hoy) => {
  const contados = new Set((actividad || []).filter(diaCuenta).map((r) => r.fecha).filter(esFechaValida));

  let actual = 0;
  let dia = contados.has(hoy) ? hoy : sumarDias(hoy, -1);
  while (contados.has(dia)) {
    actual += 1;
    dia = sumarDias(dia, -1);
  }

  let mejor = 0;
  let seguidos = 0;
  let anterior = null;
  [...contados].sort().forEach((fecha) => {
    seguidos = anterior !== null && diasEntre(anterior, fecha) === 1 ? seguidos + 1 : 1;
    mejor = Math.max(mejor, seguidos);
    anterior = fecha;
  });

  return { actual, mejor, hoyCuenta: contados.has(hoy) };
};
