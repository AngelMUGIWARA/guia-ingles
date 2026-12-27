// Wrapper de IndexedDB con promesas (PLAN.md, sección 6.1).
//
// - Las escrituras se resuelven en tx.oncomplete, no en request.onsuccess:
//   solo entonces los datos están realmente guardados.
// - Nunca hacer fetch() dentro de una transacción: se cierra sola mientras espera.
// - "intentos" usa add(), nunca put() (RN-08: el historial no se edita).

import { STORES, NOMBRES_STORES } from './logica/formato-respaldo.js';

export const NOMBRE_DB = 'guia-ingles-db';
export const VERSION_DB = 1;

let conexion = null;

const crearEsquema = (db) => {
  if (!db.objectStoreNames.contains('intentos')) {
    const s = db.createObjectStore('intentos', { keyPath: 'id', autoIncrement: true });
    s.createIndex('lecturaId', 'lecturaId');
  }
  if (!db.objectStoreNames.contains('tarjetas')) {
    const s = db.createObjectStore('tarjetas', { keyPath: 'id' });
    s.createIndex('proximoRepaso', 'proximoRepaso');
  }
  ['borradores', 'guardados', 'actividad', 'ajustes'].forEach((nombre) => {
    if (!db.objectStoreNames.contains(nombre)) db.createObjectStore(nombre, { keyPath: STORES[nombre] });
  });
};

export const abrir = () => {
  if (conexion) return conexion;
  conexion = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Este navegador no permite guardar datos (IndexedDB no disponible).'));
      return;
    }
    const req = indexedDB.open(NOMBRE_DB, VERSION_DB);
    req.onupgradeneeded = () => crearEsquema(req.result);
    req.onsuccess = () => {
      const db = req.result;
      // Otra pestaña con una versión nueva necesita la base: soltarla.
      db.onversionchange = () => {
        db.close();
        conexion = null;
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('La base de datos está abierta en otra pestaña con una versión anterior. Ciérrala y vuelve a intentar.'));
  });
  // Si falla, permitir reintentar en la siguiente llamada.
  conexion.catch(() => {
    conexion = null;
  });
  return conexion;
};

// Ejecuta trabajo(tx) en una transacción y resuelve al completarse con lo que
// trabajo haya puesto en el objeto resultado.valor.
export const transaccion = (stores, modo, trabajo) => abrir().then((db) => new Promise((resolve, reject) => {
  const tx = db.transaction(stores, modo);
  const resultado = { valor: undefined };
  tx.oncomplete = () => resolve(resultado.valor);
  // En onerror, tx.error todavía puede ser null: el error real está en la petición que falló.
  tx.onerror = (evento) => reject(tx.error || (evento.target && evento.target.error) || new Error('Error en la transacción'));
  tx.onabort = (evento) => reject(tx.error || (evento.target && evento.target.error) || new Error('Transacción cancelada'));
  try {
    trabajo(tx, resultado);
  } catch (error) {
    tx.abort();
    reject(error);
  }
}));

export const obtener = (store, clave) => transaccion(store, 'readonly', (tx, r) => {
  const req = tx.objectStore(store).get(clave);
  req.onsuccess = () => {
    r.valor = req.result;
  };
});

export const obtenerTodos = (store) => transaccion(store, 'readonly', (tx, r) => {
  const req = tx.objectStore(store).getAll();
  req.onsuccess = () => {
    r.valor = req.result;
  };
});

export const obtenerPorIndice = (store, indice, rango) => transaccion(store, 'readonly', (tx, r) => {
  const req = tx.objectStore(store).index(indice).getAll(rango);
  req.onsuccess = () => {
    r.valor = req.result;
  };
});

export const guardar = (store, valor) => {
  if (store === 'intentos') return Promise.reject(new Error('Los intentos no se editan: usa agregar() (RN-08).'));
  return transaccion(store, 'readwrite', (tx, r) => {
    tx.objectStore(store).put(valor);
    r.valor = valor;
  });
};

// Inserta un registro nuevo. Falla si la clave ya existe. Resuelve con la clave.
export const agregar = (store, valor) => transaccion(store, 'readwrite', (tx, r) => {
  const req = tx.objectStore(store).add(valor);
  req.onsuccess = () => {
    r.valor = req.result;
  };
});

export const borrar = (store, clave) => {
  if (store === 'intentos') return Promise.reject(new Error('Los intentos no se borran uno por uno (RN-08).'));
  return transaccion(store, 'readwrite', (tx) => {
    tx.objectStore(store).delete(clave);
  });
};

export const contarTodo = () => transaccion(NOMBRES_STORES, 'readonly', (tx, r) => {
  r.valor = {};
  NOMBRES_STORES.forEach((store) => {
    const req = tx.objectStore(store).count();
    req.onsuccess = () => {
      r.valor[store] = req.result;
    };
  });
});

// Lee todos los stores en una sola transacción: una foto consistente para el respaldo.
export const leerTodo = () => transaccion(NOMBRES_STORES, 'readonly', (tx, r) => {
  r.valor = {};
  NOMBRES_STORES.forEach((store) => {
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => {
      r.valor[store] = req.result;
    };
  });
});

// Borra todo y escribe datos en UNA transacción: si algo falla, no cambia nada.
// datos: { store: [registros] }. Sin datos, solo borra.
export const reemplazarTodo = (datos) => transaccion(NOMBRES_STORES, 'readwrite', (tx) => {
  NOMBRES_STORES.forEach((store) => {
    const os = tx.objectStore(store);
    os.clear();
    ((datos && datos[store]) || []).forEach((registro) => os.add(registro));
  });
});

export const borrarTodo = () => reemplazarTodo(null);

// ---------- almacenamiento persistente (sección 6.3) ----------

export const estadoAlmacenamiento = () => {
  const storage = navigator.storage;
  if (!storage || !storage.persisted) return Promise.resolve({ disponible: false, persistente: false, uso: null, cuota: null });
  return Promise.all([
    storage.persisted(),
    storage.estimate ? storage.estimate().catch(() => ({})) : Promise.resolve({})
  ]).then(([persistente, estimado]) => ({
    disponible: true,
    persistente,
    uso: typeof estimado.usage === 'number' ? estimado.usage : null,
    cuota: typeof estimado.quota === 'number' ? estimado.quota : null
  }));
};

// Pide que el navegador no borre los datos por falta de espacio. Resuelve true si se concedió.
export const pedirPersistencia = () => {
  const storage = navigator.storage;
  if (!storage || !storage.persist) return Promise.resolve(false);
  return storage.persisted()
    .then((ya) => (ya ? true : storage.persist()))
    .catch(() => false);
};
