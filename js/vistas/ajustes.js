import { crear, volver, agregar } from './comun.js';
import { crearTarjetaInstalacion, estadoInstalacion } from '../instalacion.js';
import { pedirVersion, buscarActualizacion, hayActualizacion } from '../actualizacion.js';
import {
  cargarAjustes, guardarAjuste, olvidarEspejo, recargarVisuales,
  VELOCIDAD_VOZ, TAMANOS_TEXTO, TEMAS
} from '../preferencias.js';
import { NUEVAS_POR_DIA } from '../logica/srs.js';
import { hayVozIngles, hablar, AYUDA_SIN_VOZ } from '../voz-helper.js';
import { borrarTodo, estadoAlmacenamiento, pedirPersistencia } from '../db-helper.js';
import {
  prepararRespaldo, puedeCompartir, compartir, descargar, marcarExportado,
  revisarArchivo, aplicarRespaldo
} from '../respaldo.js';

const NOMBRES_DATOS = {
  intentos: 'Intentos de quiz',
  tarjetas: 'Tarjetas de repaso',
  borradores: 'Quizzes a medias',
  guardados: 'Artículos guardados',
  actividad: 'Días con actividad',
  ajustes: 'Ajustes'
};

const formatearFecha = (texto) => {
  if (!texto) return 'nunca';
  const [a, m, d] = texto.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
};

const formatearBytes = (bytes) => {
  if (bytes === null || bytes === undefined) return 'desconocido';
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

const tarjeta = (titulo, ...hijos) => crear('section', { clase: 'tarjeta' }, crear('h2', {}, titulo), ...hijos);

const grupoRadios = (nombre, leyenda, opciones, actual, alCambiar) => crear('fieldset', { clase: 'opciones-segmento' },
  crear('legend', {}, leyenda),
  Object.entries(opciones).map(([valor, texto]) => crear('label', {},
    crear('input', { type: 'radio', name: nombre, value: valor, checked: valor === actual, onchange: () => alCambiar(valor) }),
    texto
  ))
);

// ---------- secciones ----------

const seccionEstudio = (ajustes) => {
  const salida = crear('output', { for: 'ajuste-nuevas' }, String(ajustes.nuevasPorDia));
  const rango = crear('input', {
    type: 'range', id: 'ajuste-nuevas', min: NUEVAS_POR_DIA.min, max: NUEVAS_POR_DIA.max, step: 1, value: ajustes.nuevasPorDia,
    oninput: () => { salida.textContent = rango.value; },
    onchange: () => guardarAjuste('nuevasPorDia', Number(rango.value))
  });
  return tarjeta('Estudio',
    crear('label', { clase: 'campo', for: 'ajuste-nuevas' }, 'Tarjetas nuevas al día: ', crear('strong', {}, salida)),
    rango,
    crear('p', { clase: 'nota' }, `De ${NUEVAS_POR_DIA.min} a ${NUEVAS_POR_DIA.max}. Los repasos pendientes siempre se muestran primero y no cuentan en este límite.`)
  );
};

const seccionLectura = (ajustes) => {
  const muestra = crear('p', { clase: 'texto-lectura muestra-lectura', lang: 'en' },
    'Last summer, Maya visited a small beach with her family.');

  const velocidad = crear('output', { for: 'ajuste-voz' }, ajustes.velocidadVoz.toFixed(1) + '×');
  const rango = crear('input', {
    type: 'range', id: 'ajuste-voz', min: VELOCIDAD_VOZ.min, max: VELOCIDAD_VOZ.max, step: VELOCIDAD_VOZ.paso, value: ajustes.velocidadVoz,
    oninput: () => { velocidad.textContent = Number(rango.value).toFixed(1) + '×'; },
    onchange: () => guardarAjuste('velocidadVoz', Number(rango.value))
  });
  const estadoVoz = crear('p', { clase: 'nota', role: 'status' });
  const probar = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'Probar voz');
  probar.addEventListener('click', () => {
    probar.disabled = true;
    hablar('Last summer, Maya visited a small beach with her family.', Number(rango.value))
      .catch(() => { estadoVoz.textContent = AYUDA_SIN_VOZ; })
      .finally(() => { probar.disabled = false; });
  });
  const bloqueVoz = crear('div', {},
    crear('label', { clase: 'campo', for: 'ajuste-voz' }, 'Velocidad de la voz: ', crear('strong', {}, velocidad)),
    rango,
    crear('div', { clase: 'acciones' }, probar)
  );
  hayVozIngles().then((hay) => {
    if (!hay) {
      bloqueVoz.hidden = true;
      estadoVoz.textContent = AYUDA_SIN_VOZ;
    }
  });

  return tarjeta('Lectura y voz',
    grupoRadios('tamano', 'Tamaño del texto de lectura', TAMANOS_TEXTO, ajustes.tamanoTexto, (v) => guardarAjuste('tamanoTexto', v)),
    muestra,
    bloqueVoz,
    estadoVoz
  );
};

const seccionTema = (ajustes) => crear('section', { clase: 'tarjeta' },
  grupoRadios('tema', 'Tema', TEMAS, ajustes.tema, (v) => guardarAjuste('tema', v))
);

const seccionRespaldo = (ajustes, refrescar) => {
  const estado = crear('div', { role: 'status', 'aria-live': 'polite' });
  const avisar = (texto, tipo = 'nota') => estado.replaceChildren(crear('p', { clase: tipo }, texto));
  const ultimo = crear('strong', {}, formatearFecha(ajustes.ultimoRespaldo));

  // ----- exportar -----
  const exportar = crear('button', { type: 'button', clase: 'boton' }, 'Exportar respaldo');
  const soloDescargar = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'Descargar archivo');

  const terminarExportacion = (resultado, fecha, nombre) => {
    if (resultado === 'cancelado') {
      avisar('Exportación cancelada.');
      return Promise.resolve();
    }
    return marcarExportado(fecha).then(() => {
      ultimo.textContent = formatearFecha(fecha);
      avisar(resultado === 'compartido'
        ? `Respaldo enviado: ${nombre}. Guárdalo fuera del teléfono (correo, Drive, etc.).`
        : `Respaldo descargado: ${nombre}.`, 'exito');
    });
  };

  const fallo = (error) => {
    console.error(error);
    avisar('No se pudo crear el respaldo. ' + (error && error.message ? error.message : ''), 'error');
  };

  exportar.addEventListener('click', () => {
    exportar.disabled = true;
    avisar('Preparando…');
    prepararRespaldo()
      .then(({ archivo, fecha }) => {
        if (!puedeCompartir(archivo)) return descargar(archivo).then((r) => terminarExportacion(r, fecha, archivo.name));
        return compartir(archivo)
          .then((r) => terminarExportacion(r, fecha, archivo.name))
          .catch((error) => {
            // Algunos navegadores exigen un toque "fresco" para compartir: ofrecer un segundo botón.
            if (error && error.name === 'NotAllowedError') {
              const otraVez = crear('button', { type: 'button', clase: 'boton' }, 'Compartir archivo');
              otraVez.addEventListener('click', () => {
                compartir(archivo).then((r) => terminarExportacion(r, fecha, archivo.name)).catch(fallo);
              });
              estado.replaceChildren(crear('p', { clase: 'nota' }, 'El respaldo está listo.'), crear('div', { clase: 'acciones' }, otraVez));
              return null;
            }
            throw error;
          });
      })
      .catch(fallo)
      .finally(() => { exportar.disabled = false; });
  });

  soloDescargar.addEventListener('click', () => {
    soloDescargar.disabled = true;
    prepararRespaldo()
      .then(({ archivo, fecha }) => descargar(archivo).then((r) => terminarExportacion(r, fecha, archivo.name)))
      .catch(fallo)
      .finally(() => { soloDescargar.disabled = false; });
  });

  // ----- importar -----
  const selector = crear('input', { type: 'file', id: 'archivo-respaldo', accept: 'application/json,.json', clase: 'visualmente-oculto' });
  const etiquetaImportar = crear('label', { for: 'archivo-respaldo', clase: 'boton boton-secundario' }, 'Importar respaldo');
  const panel = crear('div', { clase: 'panel-importar', hidden: true });

  const mostrarResumen = (revision) => {
    const { resumen, actuales, respaldo } = revision;
    const filas = Object.keys(NOMBRES_DATOS).map((store) => crear('tr', {},
      crear('th', { scope: 'row' }, NOMBRES_DATOS[store]),
      crear('td', {}, String(resumen.conteos[store] || 0)),
      crear('td', {}, String(actuales[store] || 0))
    ));
    const confirmar = crear('button', { type: 'button', clase: 'boton boton-peligro' }, 'Reemplazar mis datos');
    const cancelar = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'Cancelar');
    cancelar.addEventListener('click', () => {
      panel.hidden = true;
      avisar('Importación cancelada. Tus datos no cambiaron.');
    });
    confirmar.addEventListener('click', () => {
      confirmar.disabled = true;
      cancelar.disabled = true;
      aplicarRespaldo(respaldo)
        .then(() => pedirPersistencia())
        .then(() => refrescar('Respaldo importado. Tus datos se reemplazaron por los del archivo.'))
        .catch((error) => {
          console.error(error);
          panel.hidden = true;
          avisar('No se pudo importar. Tus datos no cambiaron.', 'error');
        });
    });

    const creado = resumen.creado ? new Date(resumen.creado) : null;
    panel.replaceChildren(
      crear('h3', {}, 'Revisa antes de importar'),
      crear('p', {}, 'Respaldo del ', crear('strong', {}, creado && !Number.isNaN(creado.getTime())
        ? creado.toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' })
        : 'fecha desconocida'), resumen.app ? ` (versión ${resumen.app})` : '', '.'),
      crear('table', { clase: 'tabla-resumen' },
        crear('thead', {}, crear('tr', {}, crear('th', {}, ''), crear('th', { scope: 'col' }, 'En el archivo'), crear('th', { scope: 'col' }, 'Ahora'))),
        crear('tbody', {}, filas)
      ),
      crear('p', { clase: 'advertencia' }, 'Esto reemplaza TODOS tus datos actuales por los del archivo.'),
      crear('div', { clase: 'acciones' }, confirmar, cancelar)
    );
    panel.hidden = false;
    estado.replaceChildren();
    confirmar.focus();
  };

  selector.addEventListener('change', () => {
    const archivo = selector.files && selector.files[0];
    selector.value = ''; // permite volver a elegir el mismo archivo
    panel.hidden = true;
    if (!archivo) return;
    avisar('Revisando el archivo…');
    revisarArchivo(archivo).then((revision) => {
      if (revision.ok) {
        mostrarResumen(revision);
        return;
      }
      estado.replaceChildren(
        crear('p', { clase: 'error' }, 'No se puede importar este archivo. Tus datos no se modificaron.'),
        crear('ul', { clase: 'nota' }, revision.errores.map((e) => crear('li', {}, e)))
      );
    });
  });

  return tarjeta('Respaldo',
    crear('p', {}, 'Tu avance solo vive en este teléfono. Exporta un respaldo de vez en cuando y guárdalo fuera de él.'),
    crear('p', { clase: 'nota' }, 'Último respaldo: ', ultimo, '.'),
    crear('div', { clase: 'acciones' }, exportar, soloDescargar, selector, etiquetaImportar),
    panel,
    estado
  );
};

const seccionAlmacenamiento = () => {
  const texto = crear('p', {}, 'Revisando…');
  const uso = crear('p', { clase: 'nota' });
  const estado = crear('p', { clase: 'nota', role: 'status' });
  const pedir = crear('button', { type: 'button', clase: 'boton boton-secundario', hidden: true }, 'Proteger mis datos');

  const pintar = (info) => {
    if (!info.disponible) {
      texto.textContent = 'Este navegador no informa el estado del almacenamiento.';
      return;
    }
    texto.replaceChildren('Protección contra borrado automático: ', crear('strong', {}, info.persistente ? 'concedida' : 'no concedida'));
    uso.textContent = 'Espacio usado por la app: ' + formatearBytes(info.uso) + '.';
    pedir.hidden = info.persistente;
  };

  pedir.addEventListener('click', () => {
    pedir.disabled = true;
    pedirPersistencia()
      .then((ok) => {
        estado.textContent = ok
          ? 'Listo: el navegador no borrará tus datos para liberar espacio.'
          : 'El navegador no lo concedió por ahora. Suele concederse al instalar la app y usarla seguido. El respaldo sigue siendo la protección más segura.';
        return estadoAlmacenamiento().then(pintar);
      })
      .finally(() => { pedir.disabled = false; });
  });

  estadoAlmacenamiento().then(pintar);
  return tarjeta('Almacenamiento', texto, uso, crear('div', { clase: 'acciones' }, pedir), estado);
};

const seccionBorrar = (refrescar) => {
  const abrir = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'Borrar todos mis datos');
  const confirmar = crear('button', { type: 'button', clase: 'boton boton-peligro' }, 'Sí, borrar todo');
  const cancelar = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'Cancelar');
  const confirmacion = crear('div', { hidden: true },
    crear('p', { clase: 'advertencia' }, 'Se borrarán tu progreso, tus tarjetas y tus ajustes de este teléfono. No se puede deshacer: exporta un respaldo antes.'),
    crear('div', { clase: 'acciones' }, confirmar, cancelar)
  );
  abrir.addEventListener('click', () => {
    abrir.hidden = true;
    confirmacion.hidden = false;
    cancelar.focus();
  });
  cancelar.addEventListener('click', () => {
    abrir.hidden = false;
    confirmacion.hidden = true;
  });
  confirmar.addEventListener('click', () => {
    confirmar.disabled = true;
    borrarTodo()
      .then(() => {
        olvidarEspejo();
        return recargarVisuales();
      })
      .then(() => refrescar('Se borraron todos tus datos de este teléfono.'))
      .catch((error) => {
        console.error(error);
        confirmar.disabled = false;
      });
  });
  return tarjeta('Borrar datos', abrir, confirmacion);
};

const seccionVersion = () => {
  const textoVersion = crear('span', {}, '…');
  const estado = crear('p', { clase: 'nota', role: 'status' });
  const boton = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'Buscar actualización');
  const controlada = Boolean(navigator.serviceWorker && navigator.serviceWorker.controller);

  pedirVersion().then((version) => {
    textoVersion.textContent = version || 'pendiente (vuelve a abrir la app)';
  });

  boton.addEventListener('click', () => {
    boton.disabled = true;
    estado.textContent = 'Buscando…';
    buscarActualizacion()
      .then(() => new Promise((resolve) => setTimeout(resolve, 1500)))
      .then(() => {
        estado.textContent = hayActualizacion()
          ? 'Hay una versión nueva: toca "Actualizar" arriba.'
          : 'Tienes la versión más reciente.';
      })
      .catch(() => { estado.textContent = 'No se pudo buscar. Revisa tu conexión.'; })
      .finally(() => { boton.disabled = false; });
  });

  return tarjeta('Versión',
    crear('p', {}, 'Versión ', textoVersion),
    crear('p', { clase: 'nota' }, controlada
      ? 'Lista para usarse sin conexión.'
      : 'Todavía no está guardada para usarse sin conexión. Vuelve a abrirla con internet.'),
    crear('div', { clase: 'acciones' }, boton),
    estado
  );
};

// ---------- vista ----------

export const vista = {
  titulo: 'Ajustes',
  render(contenedor) {
    let activa = true;
    let quitarInstalacion = null;

    const pintar = (mensaje) => {
      if (!activa) return;
      if (quitarInstalacion) quitarInstalacion();
      contenedor.replaceChildren(volver('#/mas', 'Más'), crear('p', { clase: 'nota' }, 'Cargando…'));

      cargarAjustes().then((ajustes) => {
        if (!activa) return;
        const instalacion = crearTarjetaInstalacion();
        quitarInstalacion = instalacion.quitar;
        const refrescar = (texto) => pintar(texto);
        contenedor.replaceChildren();
        agregar(contenedor,
          volver('#/mas', 'Más'),
          mensaje ? crear('p', { clase: 'aviso-local exito', role: 'status' }, mensaje) : null,
          seccionEstudio(ajustes),
          seccionLectura(ajustes),
          seccionTema(ajustes),
          seccionRespaldo(ajustes, refrescar),
          seccionAlmacenamiento(),
          instalacion.elemento,
          estadoInstalacion() === 'instalada' ? tarjeta('Instalación', crear('p', {}, 'La app está instalada en este dispositivo.')) : null,
          seccionVersion(),
          seccionBorrar(refrescar)
        );
        if (mensaje) window.scrollTo(0, 0);
      });
    };

    pintar(null);
    return () => {
      activa = false;
      if (quitarInstalacion) quitarInstalacion();
    };
  }
};
