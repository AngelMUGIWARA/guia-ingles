// Registro del Service Worker y aviso de actualización (PLAN.md, sección 6.2).
//
// Cuando hay una versión nueva, el SW nuevo queda en espera y se muestra
// "Hay una actualización". Solo se aplica cuando el usuario toca el botón,
// y nunca mientras haya algo que no se debe interrumpir (por ejemplo, un quiz):
// esas vistas llaman a bloquearRecarga('quiz') y desbloquearRecarga('quiz').

let registro = null;
let enEspera = null;
let solicitada = false;
const bloqueos = new Set();

const el = (id) => document.getElementById(id);

const pintarAviso = () => {
  const aviso = el('aviso-actualizacion');
  if (!aviso) return;
  aviso.hidden = !enEspera;
  const bloqueada = bloqueos.size > 0;
  el('boton-actualizar').disabled = bloqueada;
  el('aviso-actualizacion-texto').textContent = bloqueada
    ? 'Hay una actualización. Podrás aplicarla al terminar.'
    : 'Hay una actualización.';
};

const marcarEnEspera = (trabajador) => {
  enEspera = trabajador;
  pintarAviso();
};

export const hayActualizacion = () => Boolean(enEspera);

export const aplicarActualizacion = () => {
  if (!enEspera || bloqueos.size > 0) return false;
  solicitada = true;
  enEspera.postMessage({ tipo: 'activar' });
  return true;
};

export const bloquearRecarga = (motivo) => {
  bloqueos.add(motivo);
  pintarAviso();
};

export const desbloquearRecarga = (motivo) => {
  bloqueos.delete(motivo);
  pintarAviso();
};

export const buscarActualizacion = () => (registro ? registro.update() : Promise.resolve());

export const registrarServiceWorker = () => {
  if (!('serviceWorker' in navigator)) return Promise.resolve(null);

  el('boton-actualizar').addEventListener('click', aplicarActualizacion);

  // El SW nuevo tomó el control: recargar solo si el usuario lo pidió.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (solicitada) window.location.reload();
  });

  return navigator.serviceWorker
    .register('./sw.js', { scope: './', updateViaCache: 'none' })
    .then((reg) => {
      registro = reg;
      // Ya había una versión esperando de una visita anterior.
      if (reg.waiting && navigator.serviceWorker.controller) marcarEnEspera(reg.waiting);

      reg.addEventListener('updatefound', () => {
        const nuevo = reg.installing;
        if (!nuevo) return;
        nuevo.addEventListener('statechange', () => {
          // Sin controller es la primera instalación: no hay nada que actualizar.
          if (nuevo.state === 'installed' && navigator.serviceWorker.controller) marcarEnEspera(nuevo);
        });
      });

      // Al volver a la app, buscar una versión nueva.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
      return reg;
    })
    .catch((error) => {
      console.warn('No se pudo registrar el Service Worker:', error);
      return null;
    });
};

// Pregunta su versión al SW que controla la página. Resuelve null si no hay o no responde.
export const pedirVersion = () => new Promise((resolve) => {
  const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
  if (!sw) {
    resolve(null);
    return;
  }
  const canal = new MessageChannel();
  const limite = setTimeout(() => resolve(null), 2000);
  canal.port1.onmessage = (evento) => {
    clearTimeout(limite);
    resolve(evento.data && evento.data.version ? evento.data.version : null);
  };
  sw.postMessage({ tipo: 'version' }, [canal.port2]);
});
