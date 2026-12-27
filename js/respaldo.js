// Exportar e importar el respaldo de todos los datos.
//
// Exportar: navigator.share con el archivo si el navegador lo admite; si no, descarga normal.
// Importar: se valida formato y versión, se muestra un resumen, se pide confirmación
// y se reemplaza todo en UNA transacción (si algo falla, no cambia nada).

import { leerTodo, reemplazarTodo, contarTodo } from './db-helper.js';
import { crearRespaldo, leerRespaldo, nombreArchivo } from './logica/formato-respaldo.js';
import { fechaLocal } from './logica/fechas.js';
import { guardarAjuste, recargarVisuales } from './preferencias.js';
import { pedirVersion } from './actualizacion.js';

export const TAMANO_MAXIMO = 20 * 1024 * 1024; // 20 MB

// Arma el archivo. La fecha de este respaldo ya va dentro, para que el archivo
// coincida exactamente con lo que quedará guardado al terminar de exportar.
export const prepararRespaldo = () => Promise.all([leerTodo(), pedirVersion()]).then(([datos, version]) => {
  const hoy = fechaLocal();
  const ajustes = (datos.ajustes || []).filter((a) => a.clave !== 'ultimoRespaldo');
  ajustes.push({ clave: 'ultimoRespaldo', valor: hoy });
  // Mismo orden que IndexedDB (por clave), para que el archivo sea idéntico a lo guardado.
  datos.ajustes = ajustes.sort((a, b) => (a.clave < b.clave ? -1 : a.clave > b.clave ? 1 : 0));
  const respaldo = crearRespaldo(datos, version, new Date().toISOString());
  const texto = JSON.stringify(respaldo, null, 1);
  const archivo = new File([texto], nombreArchivo(hoy), { type: 'application/json' });
  return { archivo, fecha: hoy };
});

export const puedeCompartir = (archivo) => {
  try {
    return Boolean(navigator.canShare && navigator.share && navigator.canShare({ files: [archivo] }));
  } catch (e) {
    return false;
  }
};

// Resuelve 'compartido' o 'cancelado'. Rechaza si el navegador no lo permitió.
export const compartir = (archivo) => navigator
  .share({ files: [archivo], title: 'Respaldo de Guía de Inglés' })
  .then(() => 'compartido')
  .catch((error) => {
    if (error && error.name === 'AbortError') return 'cancelado';
    throw error;
  });

export const descargar = (archivo) => {
  const url = URL.createObjectURL(archivo);
  const a = document.createElement('a');
  a.href = url;
  a.download = archivo.name;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return Promise.resolve('descargado');
};

export const marcarExportado = (fecha) => guardarAjuste('ultimoRespaldo', fecha);

const leerTexto = (archivo) => (archivo.text
  ? archivo.text()
  : new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(lector.result);
    lector.onerror = () => reject(lector.error);
    lector.readAsText(archivo);
  }));

// Lee y valida un archivo elegido por el usuario. Nunca toca la base de datos.
// Resuelve { ok, errores, resumen, respaldo, actuales }.
export const revisarArchivo = (archivo) => {
  if (!archivo) return Promise.resolve({ ok: false, errores: ['No se eligió ningún archivo.'] });
  if (archivo.size > TAMANO_MAXIMO) {
    return Promise.resolve({ ok: false, errores: ['El archivo es demasiado grande para ser un respaldo.'] });
  }
  return leerTexto(archivo)
    .then((texto) => leerRespaldo(texto))
    .catch(() => ({ ok: false, errores: ['No se pudo leer el archivo.'] }))
    .then((resultado) => (resultado.ok
      ? contarTodo().then((actuales) => Object.assign(resultado, { actuales }))
      : resultado));
};

// Reemplaza todos los datos por los del respaldo ya validado.
export const aplicarRespaldo = (respaldo) => reemplazarTodo(respaldo.datos).then(() => recargarVisuales());
