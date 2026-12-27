// Escrituras de estudio: borradores de quiz, intentos, tarjetas y actividad del día.
// Cada operación compuesta va en UNA transacción para no dejar datos a medias.

import { transaccion, obtener, guardar, obtenerTodos, pedirPersistencia } from './db-helper.js';
import { fechaLocal } from './logica/fechas.js';
import { calificar, idTarjetaDePregunta } from './logica/quiz.js';
import { registrarError, responder, esNueva } from './logica/srs.js';

// ---------- borradores (RN-11) ----------

export const leerBorrador = (lecturaId) => obtener('borradores', lecturaId);

export const guardarBorrador = (lecturaId, respuestas, semilla) => guardar('borradores', {
  lecturaId,
  respuestas: Object.assign({}, respuestas),
  semilla,
  actualizado: new Date().toISOString()
});

export const leerBorradores = () => obtenerTodos('borradores');

// ---------- actividad (RN-12) ----------

const sumarActividad = (store, hoy, cambios) => {
  const req = store.get(hoy);
  req.onsuccess = () => {
    const registro = req.result || { fecha: hoy, quizzes: 0, tarjetas: 0, nuevas: 0 };
    Object.keys(cambios).forEach((campo) => {
      registro[campo] = (registro[campo] || 0) + cambios[campo];
    });
    store.put(registro);
  };
};

// Tras la primera actividad, pedir almacenamiento persistente (sección 6.3). Solo una vez.
const pedirPersistenciaUnaVez = () => obtener('ajustes', 'persistenciaPedida')
  .then((ya) => {
    if (ya && ya.valor) return null;
    return guardar('ajustes', { clave: 'persistenciaPedida', valor: true }).then(() => pedirPersistencia());
  })
  .catch(() => null);

// ---------- quiz (RN-03, RN-04, RN-08) ----------

// Califica y guarda: intento nuevo (add, nunca put), tarjetas de los errores,
// borrador eliminado y actividad del día. Todo o nada.
export const registrarIntento = (lectura, respuestas) => {
  const resultado = calificar(lectura, respuestas);
  const hoy = fechaLocal();
  const ahora = new Date().toISOString();
  const errores = resultado.detalle.filter((d) => !d.acierto);

  return transaccion(['intentos', 'tarjetas', 'borradores', 'actividad'], 'readwrite', (tx, r) => {
    const intentos = tx.objectStore('intentos');
    const tarjetas = tx.objectStore('tarjetas');
    r.valor = Object.assign({}, resultado, { tarjetasNuevas: 0, tarjetasReiniciadas: 0 });

    const previos = intentos.index('lecturaId').count(lectura.id);
    previos.onsuccess = () => {
      r.valor.esPrimerIntento = previos.result === 0;
      r.valor.numeroIntento = previos.result + 1;
      const alta = intentos.add({
        lecturaId: lectura.id,
        tema: lectura.tema,
        nivel: lectura.nivel,
        respuestas: resultado.detalle,
        aciertos: resultado.aciertos,
        total: resultado.total,
        esPrimerIntento: previos.result === 0,
        fecha: ahora,
        fechaLocal: hoy
      });
      alta.onsuccess = () => {
        r.valor.intentoId = alta.result;
      };
    };

    errores.forEach((d) => {
      const id = idTarjetaDePregunta(lectura.id, d.pregunta);
      const req = tarjetas.get(id);
      req.onsuccess = () => {
        if (req.result) r.valor.tarjetasReiniciadas += 1;
        else r.valor.tarjetasNuevas += 1;
        tarjetas.put(registrarError(req.result || null, id, 'quiz', hoy, { lecturaId: lectura.id, preguntaId: d.pregunta }));
      };
    });

    tx.objectStore('borradores').delete(lectura.id);
    sumarActividad(tx.objectStore('actividad'), hoy, { quizzes: 1 });
  }).then((valor) => {
    pedirPersistenciaUnaVez();
    return valor;
  });
};

export const intentosDeLectura = (lecturaId) => obtenerTodos('intentos')
  .then((todos) => todos.filter((i) => i.lecturaId === lecturaId));

// ---------- repaso (RN-05, RN-06) ----------

// Guarda la primera respuesta de una tarjeta en la sesión y la suma a la actividad.
export const registrarRepaso = (tarjeta, acierto, opciones) => {
  const hoy = fechaLocal();
  const actualizada = responder(tarjeta, acierto, hoy, opciones);
  return transaccion(['tarjetas', 'actividad'], 'readwrite', (tx, r) => {
    tx.objectStore('tarjetas').put(actualizada);
    sumarActividad(tx.objectStore('actividad'), hoy, { tarjetas: 1, nuevas: esNueva(tarjeta) ? 1 : 0 });
    r.valor = actualizada;
  }).then((valor) => {
    pedirPersistenciaUnaVez();
    return valor;
  });
};

// Todo lo que necesita la pantalla Hoy, en una sola lectura.
export const datosDeHoy = () => transaccion(['tarjetas', 'actividad', 'intentos', 'borradores'], 'readonly', (tx, r) => {
  r.valor = {};
  ['tarjetas', 'actividad', 'intentos', 'borradores'].forEach((store) => {
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => {
      r.valor[store] = req.result;
    };
  });
});
