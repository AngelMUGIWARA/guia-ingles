// Sesión de repaso del día (RN-05, RN-06).
// Repasos vencidos primero, luego nuevas hasta el límite del día.
// La tarjeta fallada reaparece en la misma sesión; solo la primera respuesta se guarda.

import { crear, agregar, volver } from './comun.js';
import { datosDeHoy, registrarRepaso } from '../estudio.js';
import { cargarLectura, cargarVerbos, cargarGramatica } from '../contenido.js';
import { cargarAjustes } from '../preferencias.js';
import { armarSesion, crearSesion, responderEnSesion, actualDeSesion, sesionTerminada } from '../logica/srs.js';
import { leerIdTarjeta, ordenMezclado, generador, nuevaSemilla } from '../logica/quiz.js';
import { fechaLocal } from '../logica/fechas.js';
import { enlace } from '../router.js';
import { ejercicioEscribir, botonAudio } from './tarjeta-verbo.js';
import { crearEjercicio } from './ejercicio-gramatica.js';
import { enlaceAyuda } from './gramatica.js';
import { leerIdTarjetaGramatica } from '../logica/gramatica.js';

// Cada tipo de tarjeta sabe cargar su contenido. Las fases siguientes agregan más tipos.
const CARGADORES = {
  quiz: (tarjeta) => {
    const ids = leerIdTarjeta(tarjeta.id);
    if (!ids) return Promise.resolve(null);
    return cargarLectura(ids.lecturaId).then((lectura) => {
      const pregunta = lectura.preguntas.find((p) => p.id === ids.preguntaId);
      return pregunta ? { lectura, pregunta } : null;
    }).catch(() => null);
  },
  // Tarjeta gramatica:<consejo>:<ejercicio>. El ejercicio se lee del JSON al mostrarse.
  gramatica: (tarjeta) => {
    const ids = leerIdTarjetaGramatica(tarjeta.id);
    if (!ids) return Promise.resolve(null);
    return cargarGramatica().then((consejos) => {
      const consejo = consejos.find((c) => c.id === ids.consejoId);
      const ejercicio = consejo && consejo.ejercicios.find((e) => e.id === ids.ejercicioId);
      return ejercicio ? { consejo, ejercicio } : null;
    }).catch(() => null);
  },
  // Tarjeta palabra:<palabra>, agregada desde Explorar. Su significado viaja en datos
  // porque el diccionario necesita internet.
  palabra: (tarjeta) => Promise.resolve(tarjeta.datos && tarjeta.datos.palabra && tarjeta.datos.definicion ? { datos: tarjeta.datos } : null),
  // Tarjeta verbo:<base>. El verbo se lee del JSON al mostrarse.
  verbo: (tarjeta) => {
    const base = tarjeta.datos && tarjeta.datos.base;
    if (!base) return Promise.resolve(null);
    return cargarVerbos()
      .then(({ irregulares }) => {
        const verbo = irregulares.find((v) => v.base === base);
        return verbo ? { verbo } : null;
      })
      .catch(() => null);
  }
};

// RN-09: solo cuenta como escrita bien si se escribieron las dos formas.
const pintarTarjetaVerbo = (zona, { verbo }, alResponder) => {
  const ejercicio = ejercicioEscribir(verbo, alResponder);
  zona.replaceChildren(
    crear('p', { clase: 'nota' }, crear('a', { href: enlace('verbos', 'v', verbo.base) }, 'Verbo irregular')),
    ejercicio.elemento
  );
  ejercicio.enfocar();
};

const pintarTarjetaGramatica = (zona, { consejo, ejercicio }, alResponder) => {
  const e = crearEjercicio(ejercicio, alResponder);
  zona.replaceChildren(
    crear('p', { clase: 'nota' }, 'Del consejo ', crear('a', { href: enlace('practica', 'gramatica', consejo.id) }, `${consejo.numero}. ${consejo.titulo}`)),
    e.elemento
  );
  e.enfocar();
};

const pintarTarjetaQuiz = (zona, { lectura, pregunta }, alResponder) => {
  const aleatorio = generador(nuevaSemilla());
  const orden = ordenMezclado(pregunta.opciones.length, aleatorio);
  const opciones = crear('div', { clase: 'opciones-repaso' });
  const resultado = crear('div', { 'aria-live': 'polite' });

  orden.forEach((i) => {
    const boton = crear('button', { type: 'button', clase: 'opcion opcion-boton', lang: 'en' }, pregunta.opciones[i]);
    boton.addEventListener('click', () => {
      const acierto = i === pregunta.correcta;
      opciones.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      boton.classList.add(acierto ? 'opcion-bien' : 'opcion-mal');
      if (!acierto) opciones.children[orden.indexOf(pregunta.correcta)].classList.add('opcion-bien');
      resultado.replaceChildren(
        crear('p', { clase: acierto ? 'exito' : 'error' }, acierto ? '✓ Correcta' : '✗ Incorrecta: esta tarjeta volverá en unos momentos.'),
        crear('p', {}, pregunta.explicacion),
        crear('blockquote', { lang: 'en', clase: 'evidencia' }, '“' + pregunta.evidencia + '”')
      );
      if (!acierto) {
        const ayuda = enlaceAyuda(pregunta);
        if (ayuda) resultado.append(ayuda);
      }
      alResponder(acierto);
    });
    opciones.append(boton);
  });

  zona.replaceChildren(
    crear('p', { clase: 'nota' }, 'De la lectura ', crear('a', { href: enlace('lecturas', lectura.id), lang: 'en' }, lectura.titulo)),
    crear('h2', { clase: 'pregunta-texto', lang: 'en' }, pregunta.pregunta),
    opciones,
    resultado
  );
};

// Palabra de Explorar: autoevaluada. Primero la palabra y su oración; luego el significado.
const pintarTarjetaPalabra = (zona, { datos }, alResponder) => {
  const ver = crear('button', { type: 'button', clase: 'boton' }, 'Ver el significado');
  const respuesta = crear('div', { 'aria-live': 'polite' });
  ver.addEventListener('click', () => {
    ver.hidden = true;
    const bien = crear('button', { type: 'button', clase: 'boton' }, 'La sabía');
    const mal = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'No la sabía');
    const nota = crear('div', { 'aria-live': 'polite' });
    const elegir = (acierto) => {
      bien.disabled = true;
      mal.disabled = true;
      nota.replaceChildren(crear('p', { clase: acierto ? 'exito' : 'error' },
        acierto ? '✓ ¡Bien!' : 'Volverá en unos momentos para practicarla otra vez.'));
      alResponder(acierto);
    };
    bien.addEventListener('click', () => elegir(true));
    mal.addEventListener('click', () => elegir(false));
    agregar(respuesta,
      crear('p', { lang: 'en' }, datos.tipo ? crear('em', {}, datos.tipo + ' ') : null, datos.definicion),
      datos.traduccion ? crear('p', {}, 'En español: ', crear('strong', {}, datos.traduccion)) : null,
      crear('div', { clase: 'acciones' }, bien, mal),
      nota
    );
    bien.focus();
  });
  zona.replaceChildren(
    crear('p', { clase: 'nota' }, 'Palabra de Explorar',
      datos.articulo ? [' · ', crear('a', { href: enlace('mas', 'explorar', 'a', datos.articulo), lang: 'en' }, datos.articulo)] : ''),
    crear('div', { clase: 'cabecera-frase' },
      crear('h2', { clase: 'pregunta-texto frase-en', lang: 'en' }, datos.palabra),
      botonAudio(datos.palabra, `Escuchar ${datos.palabra}`)),
    datos.oracion ? crear('blockquote', { lang: 'en', clase: 'evidencia' }, '“' + datos.oracion + '”') : '',
    crear('p', { clase: 'nota' }, '¿Sabes qué significa?'),
    ver,
    respuesta
  );
  ver.focus();
};

// Cómo se muestra cada tipo de tarjeta.
const PINTORES = { quiz: pintarTarjetaQuiz, verbo: pintarTarjetaVerbo, gramatica: pintarTarjetaGramatica, palabra: pintarTarjetaPalabra };

export const vista = {
  titulo: 'Repaso',
  render(contenedor) {
    let activa = true;
    contenedor.append(volver('#/hoy', 'Hoy'), crear('p', { clase: 'nota' }, 'Cargando…'));

    Promise.all([datosDeHoy(), cargarAjustes()]).then(([datos, ajustes]) => {
      if (!activa) return;
      const hoy = fechaLocal();
      const actividadHoy = datos.actividad.find((a) => a.fecha === hoy) || {};
      const lista = armarSesion(datos.tarjetas, hoy, ajustes.nuevasPorDia, actividadHoy.nuevas || 0);
      const tarjetas = new Map(lista.map((t) => [t.id, t]));

      if (!lista.length) {
        contenedor.replaceChildren(
          volver('#/hoy', 'Hoy'),
          crear('section', { clase: 'tarjeta' },
            crear('h2', {}, 'No tienes repasos pendientes'),
            crear('p', {}, 'Cuando falles una pregunta o agregues verbos al repaso, aparecerán aquí en los días siguientes.'),
            crear('div', { clase: 'acciones' },
              crear('a', { href: '#/lecturas', clase: 'boton' }, 'Ir a lecturas'),
              crear('a', { href: '#/verbos', clase: 'boton boton-secundario' }, 'Ir a verbos'))
          )
        );
        return;
      }

      let sesion = crearSesion(lista.map((t) => t.id));
      let primerasBien = 0;
      let respondidas = 0;
      const contador = crear('p', { clase: 'nota', 'aria-live': 'polite' });
      const zona = crear('section', { clase: 'tarjeta tarjeta-repaso' });
      const siguiente = crear('button', { type: 'button', clase: 'boton boton-ancho', hidden: true }, 'Siguiente');

      const terminar = () => {
        contenedor.replaceChildren();
        agregar(contenedor,
          volver('#/hoy', 'Hoy'),
          crear('section', { clase: 'tarjeta marcador', tabindex: '-1' },
            crear('h2', {}, 'Repaso terminado'),
            crear('p', { clase: 'marcador-numero' }, `${primerasBien} de ${respondidas}`),
            crear('p', {}, 'correctas al primer intento.'),
            crear('p', { clase: 'nota' }, 'Las tarjetas que acertaste volverán en unos días; las que fallaste, mañana.')
          ),
          crear('div', { clase: 'acciones' }, crear('a', { href: '#/hoy', clase: 'boton' }, 'Volver a Hoy'))
        );
      };

      const mostrarActual = () => {
        if (!activa) return;
        if (sesionTerminada(sesion)) {
          terminar();
          return;
        }
        const id = actualDeSesion(sesion);
        const tarjeta = tarjetas.get(id);
        const pendientes = sesion.cola.length;
        contador.textContent = pendientes === 1 ? 'Última tarjeta' : `Quedan ${pendientes} tarjetas`;
        siguiente.hidden = true;
        const cargar = CARGADORES[tarjeta.tipo];
        (cargar ? cargar(tarjeta) : Promise.resolve(null)).then((contenido) => {
          if (!activa) return;
          if (!contenido) {
            // Contenido que ya no existe o de un tipo que esta versión no conoce: se salta sin cambiarla.
            sesion = responderEnSesion(sesion, true).sesion;
            mostrarActual();
            return;
          }
          PINTORES[tarjeta.tipo](zona, contenido, (acierto, opciones) => {
            const r = responderEnSesion(sesion, acierto);
            sesion = r.sesion;
            if (r.primera) {
              respondidas += 1;
              if (acierto) primerasBien += 1;
              registrarRepaso(tarjeta, acierto, opciones)
                .then((actualizada) => tarjetas.set(id, actualizada))
                .catch((e) => console.error('No se guardó el repaso', e));
            }
            siguiente.hidden = false;
            siguiente.focus();
          });
        });
      };

      siguiente.addEventListener('click', mostrarActual);
      contenedor.replaceChildren(volver('#/hoy', 'Hoy'), contador, zona, siguiente);
      mostrarActual();
    }).catch((error) => {
      console.error(error);
      if (activa) contenedor.replaceChildren(crear('p', { clase: 'error' }, 'No se pudo cargar el repaso.'));
    });

    return () => { activa = false; };
  }
};
