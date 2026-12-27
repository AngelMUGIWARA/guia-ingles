// Instalación de la app: botón con beforeinstallprompt (Android y escritorio)
// y guía visual en iOS, que no tiene botón automático. Todo se oculta si ya está instalada.

import { crear } from './vistas/comun.js';

let eventoInstalacion = null;
let instaladaAhora = false;
const oyentes = new Set();

const avisar = () => oyentes.forEach((fn) => fn(estadoInstalacion()));

export const estaInstalada = () => instaladaAhora
  || window.matchMedia('(display-mode: standalone)').matches
  || window.matchMedia('(display-mode: fullscreen)').matches
  || window.navigator.standalone === true;

// iPadOS se presenta como Mac, por eso también se revisa la pantalla táctil.
export const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// 'instalada' | 'disponible' (hay botón) | 'ios' (guía manual) | 'no-disponible'
export const estadoInstalacion = () => {
  if (estaInstalada()) return 'instalada';
  if (eventoInstalacion) return 'disponible';
  if (esIOS()) return 'ios';
  return 'no-disponible';
};

export const suscribirInstalacion = (fn) => {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
};

export const iniciarInstalacion = () => {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    eventoInstalacion = e;
    avisar();
  });
  window.addEventListener('appinstalled', () => {
    eventoInstalacion = null;
    instaladaAhora = true;
    avisar();
  });
  const modo = window.matchMedia('(display-mode: standalone)');
  if (modo.addEventListener) modo.addEventListener('change', avisar);
};

export const instalar = () => {
  if (!eventoInstalacion) return Promise.resolve('no-disponible');
  const evento = eventoInstalacion;
  evento.prompt();
  return evento.userChoice.then((eleccion) => {
    // El evento solo se puede usar una vez.
    eventoInstalacion = null;
    avisar();
    return eleccion.outcome;
  });
};

const iconoCompartir = () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icono-compartir');
  svg.setAttribute('aria-hidden', 'true');
  const ruta = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  ruta.setAttribute('d', 'M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1');
  svg.append(ruta);
  return svg;
};

const contenidoTarjeta = (estado, alDescartar) => {
  const descartar = alDescartar
    ? crear('button', { type: 'button', clase: 'boton boton-secundario', onclick: alDescartar }, 'Ahora no')
    : null;

  if (estado === 'disponible') {
    const boton = crear('button', { type: 'button', clase: 'boton' }, 'Instalar app');
    boton.addEventListener('click', () => {
      boton.disabled = true;
      instalar().finally(() => {
        boton.disabled = false;
      });
    });
    return [
      crear('h2', {}, 'Instala la app'),
      crear('p', {}, 'Así abre desde tu pantalla de inicio y funciona sin internet.'),
      crear('div', { clase: 'acciones' }, boton, descartar)
    ];
  }

  if (estado === 'ios') {
    return [
      crear('h2', {}, 'Instala la app en tu iPhone'),
      crear('ol', { clase: 'pasos' },
        crear('li', {}, 'Abre esta página en Safari.'),
        crear('li', {}, 'Toca el botón Compartir ', iconoCompartir(), ' en la barra del navegador.'),
        crear('li', {}, 'Elige ', crear('strong', {}, 'Agregar a inicio'), ' y luego ', crear('strong', {}, 'Agregar'), '.')
      ),
      crear('p', { clase: 'nota' },
        crear('strong', {}, 'Importante: '),
        'en iPhone, la app instalada y Safari no comparten datos. Instala primero y estudia desde la app, o tu avance se quedará en Safari.'
      ),
      descartar ? crear('div', { clase: 'acciones' }, descartar) : null
    ];
  }
  return [];
};

// Tarjeta que se actualiza sola cuando cambia el estado. Se oculta si no aplica.
// alDescartar es opcional: si se da, aparece el botón "Ahora no".
// Devuelve { elemento, quitar }: la vista llama a quitar() al salir.
export const crearTarjetaInstalacion = (alDescartar) => {
  const elemento = crear('section', { clase: 'tarjeta', 'aria-label': 'Instalación' });
  let descartada = false;
  const pintar = (estado) => {
    const hijos = contenidoTarjeta(estado, alDescartar ? () => {
      descartada = true;
      elemento.hidden = true;
      alDescartar();
    } : null).filter(Boolean);
    elemento.replaceChildren(...hijos);
    elemento.hidden = descartada || hijos.length === 0;
  };
  const quitar = suscribirInstalacion(pintar);
  pintar(estadoInstalacion());
  return { elemento, quitar };
};
