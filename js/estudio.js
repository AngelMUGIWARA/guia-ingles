// Escrituras de estudio: borradores de quiz, intentos, tarjetas y actividad del día.
// Cada operación compuesta va en UNA transacción para no dejar datos a medias.

import { transaccion, obtener, guardar, borrar, obtenerTodos, pedirPersistencia } from './db-helper.js';
import { fechaLocal } from './logica/fechas.js';
import { calificar, idTarjetaDePregunta } from './logica/quiz.js';
import { registrarError, responder, esNueva, nuevaTarjeta } from './logica/srs.js';
import { idTarjetaDeVerbo } from './logica/verbos.js';
import { idTarjetaDeEjercicio } from './logica/gramatica.js';
import { sumarResultado } from './logica/toefl.js';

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

// ---------- verbos (RN-09) ----------

// Agrega al repaso los verbos que todavía no tienen tarjeta, en el orden dado
// (el de la lista, por uso). Las que ya existen no se tocan. Resuelve con cuántas se crearon.
export const agregarVerbosAlRepaso = (verbos) => {
  const hoy = fechaLocal();
  return transaccion(['tarjetas'], 'readwrite', (tx, r) => {
    const tarjetas = tx.objectStore('tarjetas');
    r.valor = 0;
    verbos.forEach((v) => {
      const id = idTarjetaDeVerbo(v.base);
      const req = tarjetas.get(id);
      req.onsuccess = () => {
        if (req.result) return;
        tarjetas.put(nuevaTarjeta(id, 'verbo', hoy, { base: v.base, orden: v.orden }));
        r.valor += 1;
      };
    });
  });
};

// Tarjetas de verbos por base: Map('buy' → tarjeta).
export const tarjetasDeVerbos = () => obtenerTodos('tarjetas').then((todas) => new Map(
  todas.filter((t) => t.tipo === 'verbo' && t.datos && t.datos.base).map((t) => [t.datos.base, t])
));

// ---------- consejos de estructura (RN-04) ----------

// Un ejercicio fallado crea su tarjeta o, si ya existe, la regresa a la caja 1.
export const registrarErrorGramatica = (consejoId, ejercicioId) => {
  const hoy = fechaLocal();
  const id = idTarjetaDeEjercicio(consejoId, ejercicioId);
  return transaccion(['tarjetas'], 'readwrite', (tx, r) => {
    const tarjetas = tx.objectStore('tarjetas');
    const req = tarjetas.get(id);
    req.onsuccess = () => {
      r.valor = registrarError(req.result || null, id, 'gramatica', hoy, { consejoId, ejercicioId });
      tarjetas.put(r.valor);
    };
  }).then((valor) => {
    pedirPersistenciaUnaVez();
    return valor;
  });
};

// ---------- frases de trabajo ----------

// Suma una frase practicada a la actividad del día (solo la primera respuesta de cada frase).
export const registrarFrase = () => {
  const hoy = fechaLocal();
  return transaccion(['actividad'], 'readwrite', (tx) => {
    sumarActividad(tx.objectStore('actividad'), hoy, { frases: 1 });
  }).then(() => {
    pedirPersistenciaUnaVez();
  });
};

// Suma un ejercicio de gramática a la actividad del día (primera respuesta de cada uno).
export const registrarGramatica = () => transaccion(['actividad'], 'readwrite', (tx) => {
  sumarActividad(tx.objectStore('actividad'), fechaLocal(), { gramatica: 1 });
});

// ---------- práctica tipo TOEFL ----------

const CLAVE_TOEFL = 'practicaToefl';

export const leerResultadosToefl = () => obtener('ajustes', CLAVE_TOEFL)
  .then((r) => (r && r.valor && typeof r.valor === 'object' ? r.valor : {}));

// Suma aciertos y total de una tarea y la actividad del día, en una sola transacción.
export const registrarToefl = (tarea, aciertos, total) => {
  const hoy = fechaLocal();
  return transaccion(['ajustes', 'actividad'], 'readwrite', (tx, r) => {
    const ajustes = tx.objectStore('ajustes');
    const req = ajustes.get(CLAVE_TOEFL);
    req.onsuccess = () => {
      r.valor = sumarResultado(req.result ? req.result.valor : {}, tarea, aciertos, total);
      ajustes.put({ clave: CLAVE_TOEFL, valor: r.valor });
    };
    sumarActividad(tx.objectStore('actividad'), hoy, { toefl: total });
  }).then((valor) => {
    pedirPersistenciaUnaVez();
    return valor;
  });
};

const CLAVE_FAVORITAS = 'frasesFavoritas';

export const leerFavoritas = () => obtener('ajustes', CLAVE_FAVORITAS)
  .then((r) => (r && Array.isArray(r.valor) ? r.valor : []));

// Agrega o quita una frase de favoritas en una sola transacción. Resuelve con la lista nueva.
export const cambiarFavorita = (id) => transaccion(['ajustes'], 'readwrite', (tx, r) => {
  const store = tx.objectStore('ajustes');
  const req = store.get(CLAVE_FAVORITAS);
  req.onsuccess = () => {
    const actual = req.result && Array.isArray(req.result.valor) ? req.result.valor : [];
    r.valor = actual.includes(id) ? actual.filter((x) => x !== id) : actual.concat(id);
    store.put({ clave: CLAVE_FAVORITAS, valor: r.valor });
  };
});

// ---------- explorar (RN-14) ----------

// Artículos guardados para leer sin conexión. Clave: título.
export const leerGuardados = () => obtenerTodos('guardados')
  .then((todos) => todos.sort((a, b) => (a.fecha < b.fecha ? 1 : -1)));
export const leerGuardado = (titulo) => obtener('guardados', titulo);
export const guardarArticulo = (articulo) => guardar('guardados', {
  titulo: articulo.titulo, texto: articulo.texto, url: articulo.url, fecha: new Date().toISOString()
}).then((valor) => {
  pedirPersistenciaUnaVez();
  return valor;
});
export const quitarArticulo = (titulo) => borrar('guardados', titulo);

export const idTarjetaDePalabra = (palabra) => 'palabra:' + palabra.toLowerCase();

// "Agregar al repaso" desde el diccionario. La tarjeta guarda el significado
// para poder repasarla sin conexión. Si ya existe, no se toca. Resuelve con true si se creó.
export const agregarPalabraAlRepaso = (datos) => {
  const hoy = fechaLocal();
  const id = idTarjetaDePalabra(datos.palabra);
  return transaccion(['tarjetas'], 'readwrite', (tx, r) => {
    const tarjetas = tx.objectStore('tarjetas');
    const req = tarjetas.get(id);
    req.onsuccess = () => {
      r.valor = !req.result;
      if (r.valor) tarjetas.put(nuevaTarjeta(id, 'palabra', hoy, datos));
    };
  }).then((creada) => {
    pedirPersistenciaUnaVez();
    return creada;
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
