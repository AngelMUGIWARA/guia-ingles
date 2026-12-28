// Arranque de la app: rutas, Service Worker e instalación.

import { iniciarRouter } from './router.js';
import { registrarServiceWorker } from './actualizacion.js';
import { iniciarInstalacion } from './instalacion.js';
import { cargarAjustes, aplicarVisuales } from './preferencias.js';
import { vista as hoy } from './vistas/hoy.js';
import { vista as lecturas, vistaLectura } from './vistas/lecturas.js';
import { vista as quiz } from './vistas/quiz.js';
import { vista as repaso } from './vistas/repaso.js';
import { vista as verbos, vistaLista as listaVerbos, vistaRegulares, vistaVerbo } from './vistas/verbos.js';
import { vista as practicaVerbos } from './vistas/practica-verbos.js';
import { vista as practica } from './vistas/practica.js';
import { vista as gramatica, vistaConsejo, vistaEjercicios } from './vistas/gramatica.js';
import { vista as frases, vistaSituacion, vistaPractica as practicaFrases } from './vistas/frases.js';
import { vista as toefl, vistaTarea as toeflTarea, vistaItem as toeflItem } from './vistas/toefl.js';
import { vista as mas } from './vistas/mas.js';
import { vista as explorar, vistaArticulo } from './vistas/explorar.js';
import { vista as progreso } from './vistas/progreso.js';
import { vista as ajustes } from './vistas/ajustes.js';

const NOMBRE_APP = 'Guía de Inglés';

export const RUTAS = [
  { patron: 'hoy', vista: hoy },
  { patron: 'hoy/repaso', vista: repaso },
  { patron: 'lecturas', vista: lecturas },
  { patron: 'lecturas/:id', vista: vistaLectura },
  { patron: 'lecturas/:id/quiz', vista: quiz },
  { patron: 'verbos', vista: verbos },
  { patron: 'verbos/lista/:grupo', vista: listaVerbos },
  { patron: 'verbos/regulares', vista: vistaRegulares },
  { patron: 'verbos/v/:base', vista: vistaVerbo },
  { patron: 'verbos/practicar/:modo/:grupo', vista: practicaVerbos },
  { patron: 'practica', vista: practica },
  { patron: 'practica/gramatica', vista: gramatica },
  { patron: 'practica/gramatica/:id', vista: vistaConsejo },
  { patron: 'practica/gramatica/:id/ejercicios', vista: vistaEjercicios },
  { patron: 'practica/frases', vista: frases },
  { patron: 'practica/frases/:id', vista: vistaSituacion },
  { patron: 'practica/frases/practicar/:modo/:grupo', vista: practicaFrases },
  { patron: 'practica/toefl', vista: toefl },
  { patron: 'practica/toefl/:tarea', vista: toeflTarea },
  { patron: 'practica/toefl/:tarea/:id', vista: toeflItem },
  { patron: 'mas', vista: mas },
  { patron: 'mas/explorar', vista: explorar },
  { patron: 'mas/explorar/a/:titulo', vista: vistaArticulo },
  { patron: 'mas/progreso', vista: progreso },
  { patron: 'mas/ajustes', vista: ajustes }
];

const principal = document.getElementById('vista');
const tituloBarra = document.getElementById('titulo-vista');
let limpiarVista = null;

const marcarPestana = (pestana) => {
  document.querySelectorAll('.navegacion a').forEach((a) => {
    if (a.dataset.pestana === pestana) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
};

const mostrar = ({ ruta, params, pestana, inicial }) => {
  if (typeof limpiarVista === 'function') limpiarVista();
  limpiarVista = null;

  const { vista } = ruta;
  tituloBarra.textContent = vista.titulo;
  document.title = vista.titulo + ' · ' + NOMBRE_APP;
  marcarPestana(pestana);

  const contenedor = document.createElement('div');
  contenedor.className = 'contenedor';
  principal.replaceChildren(contenedor);
  try {
    limpiarVista = vista.render(contenedor, params) || null;
  } catch (error) {
    console.error(error);
    contenedor.replaceChildren();
    const aviso = document.createElement('p');
    aviso.textContent = 'Algo salió mal al abrir esta sección. Intenta de nuevo.';
    contenedor.append(aviso);
  }

  window.scrollTo(0, 0);
  // Llevar el foco al contenido nuevo para lectores de pantalla y teclado.
  if (!inicial) principal.focus({ preventScroll: true });
};

// index.html ya aplicó tema y tamaño desde localStorage; aquí se confirma con IndexedDB.
cargarAjustes().then(aplicarVisuales);
iniciarInstalacion();
iniciarRouter(RUTAS, mostrar);
registrarServiceWorker();
