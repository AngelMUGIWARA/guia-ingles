// Consejos de estructura: lista, consejo (regla, fórmula, ejemplos, errores típicos) y ejercicios.
// En los ejercicios, el que se falla vuelve en la misma ronda y crea una tarjeta de repaso (RN-04).

import { crear, agregar, volver, reemplazar } from './comun.js';
import { enlace } from '../router.js';
import { cargarGramatica } from '../contenido.js';
import { registrarErrorGramatica, registrarGramatica } from '../estudio.js';
import { bloquearRecarga, desbloquearRecarga } from '../actualizacion.js';
import { crearSesion, responderEnSesion, actualDeSesion, sesionTerminada } from '../logica/srs.js';
import { crearEjercicio } from './ejercicio-gramatica.js';
import { botonAudio } from './tarjeta-verbo.js';

const MOTIVO_BLOQUEO = 'ejercicios-gramatica';
const RUTA_LISTA = '#/practica/gramatica';

const errorDeCarga = (contenedor, error, atras) => {
  console.error(error);
  contenedor.replaceChildren(atras, crear('p', { clase: 'error' }, 'No se pudieron cargar los consejos. Revisa tu conexión y vuelve a intentarlo.'));
};

// ---------- lista ----------

export const vista = {
  titulo: 'Consejos de estructura',
  render(contenedor) {
    let activa = true;
    contenedor.append(volver('#/practica', 'Práctica'), crear('p', { clase: 'nota' }, 'Cargando…'));
    cargarGramatica().then((consejos) => {
      if (!activa) return;
      contenedor.replaceChildren(
        volver('#/practica', 'Práctica'),
        crear('p', {}, 'Los errores más comunes de quien habla español, en orden. Cada consejo trae la regla, ejemplos, errores típicos y 5 ejercicios.'),
        crear('ul', { clase: 'lista-lecturas' }, consejos.map((c) => crear('li', {},
          crear('a', { href: enlace('practica', 'gramatica', c.id), clase: 'item-lectura item-consejo' },
            crear('span', { clase: 'item-titulo' }, `${c.numero}. ${c.titulo}`),
            crear('span', { clase: 'item-meta' }, c.regla)
          )
        )))
      );
    }).catch((error) => { if (activa) errorDeCarga(contenedor, error, volver('#/practica', 'Práctica')); });
    return () => { activa = false; };
  }
};

// ---------- un consejo ----------

export const vistaConsejo = {
  titulo: 'Consejo',
  render(contenedor, { id }) {
    let activa = true;
    const atras = () => volver(RUTA_LISTA, 'Consejos');
    contenedor.append(atras(), crear('p', { clase: 'nota' }, 'Cargando…'));
    cargarGramatica().then((consejos) => {
      if (!activa) return;
      const c = consejos.find((x) => x.id === id);
      if (!c) {
        contenedor.replaceChildren(atras(), crear('p', {}, 'No encontré ese consejo.'));
        return;
      }
      const aviso = crear('p', { clase: 'aviso', hidden: true, role: 'status' });
      const alFallar = (m) => { aviso.textContent = m; aviso.hidden = false; };
      const i = consejos.indexOf(c);
      const siguiente = consejos[i + 1];
      reemplazar(contenedor,
        atras(),
        crear('header', { clase: 'cabecera-lectura' },
          crear('p', { clase: 'nota' }, `Consejo ${c.numero} de ${consejos.length}`),
          crear('h2', {}, c.titulo)
        ),
        crear('section', { clase: 'tarjeta tarjeta-destacada regla' },
          crear('h3', {}, 'La regla'),
          crear('p', {}, c.regla),
          crear('p', { clase: 'formula', lang: 'en' }, c.formula)
        ),
        aviso,
        crear('section', { clase: 'tarjeta' },
          crear('h3', {}, 'Ejemplos'),
          crear('ul', { clase: 'lista-ejemplos' }, c.ejemplos.map((x) => crear('li', {},
            crear('div', {},
              crear('p', { lang: 'en', clase: 'ejemplo-en' }, x.en),
              crear('p', { clase: 'nota' }, x.es)
            ),
            botonAudio(x.en, `Escuchar: ${x.en}`, alFallar)
          )))
        ),
        crear('section', { clase: 'tarjeta' },
          crear('h3', {}, 'Errores típicos'),
          crear('ul', { clase: 'lista-errores' }, c.errores.map((x) => crear('li', {},
            crear('p', {}, crear('span', { clase: 'error', 'aria-hidden': 'true' }, '✗ '),
              crear('span', { clase: 'visualmente-oculto' }, 'Incorrecto: '),
              crear('span', { lang: 'en', clase: 'tachada' }, x.mal)),
            crear('p', {}, crear('span', { clase: 'exito', 'aria-hidden': 'true' }, '✓ '),
              crear('span', { clase: 'visualmente-oculto' }, 'Correcto: '),
              crear('strong', { lang: 'en' }, x.bien)),
            crear('p', { clase: 'nota' }, x.explicacion)
          )))
        ),
        crear('div', { clase: 'acciones acciones-final' },
          crear('a', { href: enlace('practica', 'gramatica', c.id, 'ejercicios'), clase: 'boton' }, `Practicar (${c.ejercicios.length} ejercicios)`),
          siguiente ? crear('a', { href: enlace('practica', 'gramatica', siguiente.id), clase: 'boton boton-secundario' }, 'Siguiente consejo') : null
        )
      );
    }).catch((error) => { if (activa) errorDeCarga(contenedor, error, atras()); });
    return () => { activa = false; };
  }
};

// ---------- ejercicios ----------

export const vistaEjercicios = {
  titulo: 'Ejercicios',
  render(contenedor, { id }) {
    let activa = true;
    const atras = () => volver(enlace('practica', 'gramatica', id), 'Consejo');
    contenedor.append(atras(), crear('p', { clase: 'nota' }, 'Cargando…'));

    const iniciar = (c, consejos) => {
      const porId = new Map(c.ejercicios.map((e) => [e.id, e]));
      let sesion = crearSesion(c.ejercicios.map((e) => e.id));
      let primerasBien = 0;
      const falladas = [];
      bloquearRecarga(MOTIVO_BLOQUEO);

      const contador = crear('p', { clase: 'nota', 'aria-live': 'polite' });
      const zona = crear('section', { clase: 'tarjeta tarjeta-repaso tarjeta-ejercicio' });
      const siguiente = crear('button', { type: 'button', clase: 'boton boton-ancho', hidden: true }, 'Siguiente');

      const terminar = () => {
        desbloquearRecarga(MOTIVO_BLOQUEO);
        const i = consejos.indexOf(c);
        const otro = consejos[i + 1];
        reemplazar(contenedor,
          atras(),
          crear('section', { clase: 'tarjeta marcador', tabindex: '-1' },
            crear('h2', {}, c.titulo),
            crear('p', { clase: 'marcador-numero' }, `${primerasBien} de ${c.ejercicios.length}`),
            crear('p', {}, 'correctos al primer intento.'),
            falladas.length
              ? crear('p', { clase: 'nota' }, `${falladas.length === 1 ? 'El ejercicio que fallaste está' : `Los ${falladas.length} ejercicios que fallaste están`} en tu repaso de mañana.`)
              : null
          ),
          crear('div', { clase: 'acciones' },
            crear('button', { type: 'button', clase: 'boton', onclick: () => iniciar(c, consejos) }, 'Otra vez'),
            otro ? crear('a', { href: enlace('practica', 'gramatica', otro.id), clase: 'boton boton-secundario' }, 'Siguiente consejo')
              : crear('a', { href: RUTA_LISTA, clase: 'boton boton-secundario' }, 'Ver consejos')
          )
        );
        const marcador = contenedor.querySelector('.marcador');
        if (marcador) marcador.focus();
      };

      const mostrarActual = () => {
        if (!activa) return;
        if (sesionTerminada(sesion)) {
          terminar();
          return;
        }
        const ej = porId.get(actualDeSesion(sesion));
        const pendientes = sesion.cola.length;
        contador.textContent = pendientes === 1 ? 'Último ejercicio' : `Quedan ${pendientes} ejercicios`;
        siguiente.hidden = true;
        const ejercicio = crearEjercicio(ej, (acierto) => {
          const r = responderEnSesion(sesion, acierto);
          sesion = r.sesion;
          if (r.primera) {
            registrarGramatica().catch((e) => console.error('No se guardó la actividad', e));
            if (acierto) primerasBien += 1;
            else {
              falladas.push(ej.id);
              registrarErrorGramatica(c.id, ej.id).catch((e) => console.error('No se guardó la tarjeta', e));
            }
          }
          siguiente.hidden = false;
          siguiente.focus();
        });
        zona.replaceChildren(ejercicio.elemento);
        ejercicio.enfocar();
      };

      siguiente.addEventListener('click', mostrarActual);
      contenedor.replaceChildren(atras(), crear('h2', { clase: 'titulo-ejercicios' }, c.titulo), contador, zona, siguiente);
      mostrarActual();
    };

    cargarGramatica().then((consejos) => {
      if (!activa) return;
      const c = consejos.find((x) => x.id === id);
      if (!c) {
        contenedor.replaceChildren(volver(RUTA_LISTA, 'Consejos'), crear('p', {}, 'No encontré ese consejo.'));
        return;
      }
      iniciar(c, consejos);
    }).catch((error) => { if (activa) errorDeCarga(contenedor, error, atras()); });

    return () => {
      activa = false;
      desbloquearRecarga(MOTIVO_BLOQUEO);
    };
  }
};

// Enlace de ayuda para una pregunta de gramática fallada en una lectura.
// Devuelve un elemento o null. El título del consejo se completa al cargar.
export const enlaceAyuda = (pregunta) => {
  if (pregunta.consejo) {
    const enlaceConsejo = crear('a', { href: enlace('practica', 'gramatica', pregunta.consejo) }, 'el consejo de estructura');
    cargarGramatica().then((consejos) => {
      const c = consejos.find((x) => x.id === pregunta.consejo);
      if (c) enlaceConsejo.textContent = `Consejo ${c.numero}: ${c.titulo}`;
    }).catch(() => null);
    return crear('p', { clase: 'enlace-ayuda' }, 'Repasa ', enlaceConsejo);
  }
  if (pregunta.verbo) {
    return crear('p', { clase: 'enlace-ayuda' }, 'Repasa el verbo ',
      crear('a', { href: enlace('verbos', 'v', pregunta.verbo), lang: 'en' }, pregunta.verbo));
  }
  return null;
};
