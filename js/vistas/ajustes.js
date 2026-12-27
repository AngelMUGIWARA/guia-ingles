import { crear, volver, agregar } from './comun.js';
import { crearTarjetaInstalacion, estadoInstalacion } from '../instalacion.js';
import { pedirVersion, buscarActualizacion, hayActualizacion } from '../actualizacion.js';

// El tema se guarda en localStorage (y no en IndexedDB) porque index.html
// lo aplica antes de pintar, y localStorage se lee sin esperar.
const CLAVE_TEMA = 'guia-ingles-tema';

const leerTema = () => {
  try {
    return localStorage.getItem(CLAVE_TEMA) || 'auto';
  } catch (e) {
    return 'auto';
  }
};

const guardarTema = (tema) => {
  if (tema === 'claro' || tema === 'oscuro') document.documentElement.dataset.tema = tema;
  else delete document.documentElement.dataset.tema;
  try {
    if (tema === 'auto') localStorage.removeItem(CLAVE_TEMA);
    else localStorage.setItem(CLAVE_TEMA, tema);
  } catch (e) { /* sin almacenamiento: el tema dura hasta cerrar la app */ }
};

const selectorTema = () => {
  const actual = leerTema();
  const opcion = (valor, texto) => crear('label', {},
    crear('input', { type: 'radio', name: 'tema', value: valor, checked: valor === actual, onchange: () => guardarTema(valor) }),
    texto
  );
  return crear('section', { clase: 'tarjeta' },
    crear('fieldset', { clase: 'opciones-segmento' },
      crear('legend', {}, 'Tema'),
      opcion('auto', 'Del sistema'),
      opcion('claro', 'Claro'),
      opcion('oscuro', 'Oscuro')
    )
  );
};

const seccionVersion = () => {
  const textoVersion = crear('span', {}, '…');
  const textoSinConexion = crear('p', { clase: 'nota' });
  const estado = crear('p', { clase: 'nota', role: 'status' });
  const boton = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'Buscar actualización');

  const enLinea = Boolean(navigator.serviceWorker && navigator.serviceWorker.controller);
  textoSinConexion.textContent = enLinea
    ? 'Lista para usarse sin conexión.'
    : 'Todavía no está guardada para usarse sin conexión. Vuelve a abrirla con internet.';

  pedirVersion().then((version) => {
    textoVersion.textContent = version || 'sin Service Worker';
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
      .catch(() => {
        estado.textContent = 'No se pudo buscar. Revisa tu conexión.';
      })
      .finally(() => {
        boton.disabled = false;
      });
  });

  return crear('section', { clase: 'tarjeta' },
    crear('h2', {}, 'Versión'),
    crear('p', {}, 'Versión ', textoVersion),
    textoSinConexion,
    crear('div', { clase: 'acciones' }, boton),
    estado
  );
};

export const vista = {
  titulo: 'Ajustes',
  render(contenedor) {
    const instalacion = crearTarjetaInstalacion();
    const yaInstalada = estadoInstalacion() === 'instalada';
    agregar(contenedor,
      volver('#/mas', 'Más'),
      selectorTema(),
      instalacion.elemento,
      yaInstalada ? crear('section', { clase: 'tarjeta' }, crear('h2', {}, 'Instalación'), crear('p', {}, 'La app está instalada en este dispositivo.')) : null,
      seccionVersion(),
      crear('p', { clase: 'nota' }, 'Tarjetas nuevas por día, velocidad de voz, tamaño de texto, almacenamiento y respaldo llegan en la Fase 2.')
    );
    return instalacion.quitar;
  }
};
