// Práctica de verbos en rondas de 10, con los modos de la sección 3.2:
// ver tarjeta, escribir las formas, elegir la forma en una oración y clasificar por patrón.
// El verbo fallado vuelve a la cola de la misma ronda (misma lógica que el repaso, RN-05).
// La práctica no guarda nada: el repaso espaciado se hace en Hoy › Repaso.

import { crear, agregar, volver, reemplazar } from './comun.js';
import { enlace } from '../router.js';
import { cargarVerbos } from '../contenido.js';
import { tarjetasDeVerbos } from '../estudio.js';
import { bloquearRecarga, desbloquearRecarga } from '../actualizacion.js';
import { crearSesion, responderEnSesion, actualDeSesion, sesionTerminada } from '../logica/srs.js';
import { generador, nuevaSemilla, ordenMezclado } from '../logica/quiz.js';
import { opcionesElegir, ejemploConHueco, PATRONES, PATRONES_PRINCIPALES } from '../logica/verbos.js';
import { tablaFormas, formasEnLinea, ejercicioEscribir, etiquetaPatron, EJEMPLOS_PATRON } from './tarjeta-verbo.js';

export const TAMANO_RONDA = 10;
const MOTIVO_BLOQUEO = 'practica-verbos';

export const MODOS = {
  tarjetas: { titulo: 'Ver tarjetas', detalle: 'Piensa las formas y voltea la tarjeta' },
  escribir: { titulo: 'Escribir las formas', detalle: 'Escribe el pasado y el participio' },
  elegir: { titulo: 'Elegir la forma', detalle: 'Completa una oración con el pasado correcto' },
  clasificar: { titulo: 'Clasificar por patrón', detalle: 'AAA, ABB, ABA o ABC' }
};

export const GRUPOS = { 1: 'Mazo 1', 2: 'Mazo 2', repaso: 'Mi repaso', todos: 'Todos' };

const mezclar = (lista, aleatorio) => ordenMezclado(lista.length, aleatorio).map((i) => lista[i]);

// ---------- cada modo pinta una tarjeta y llama a responder(acierto) una vez ----------

const resultado = (bien, textoBien, textoMal) => crear('p', { clase: bien ? 'exito' : 'error' },
  bien ? `✓ ${textoBien}` : `✗ ${textoMal}`);

const PINTORES = {
  tarjetas: (zona, verbo, responder) => {
    const reverso = crear('div', { hidden: true },
      tablaFormas(verbo),
      verbo.nota ? crear('p', { clase: 'nota-verbo' }, verbo.nota) : null,
      crear('p', { lang: 'en', clase: 'ejemplo' }, verbo.ejemplo)
    );
    const mostrar = crear('button', { type: 'button', clase: 'boton boton-ancho' }, 'Mostrar las formas');
    const loSabia = crear('button', { type: 'button', clase: 'boton' }, 'Lo sabía');
    const noLoSabia = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'No lo sabía');
    const botones = crear('div', { clase: 'acciones', hidden: true }, loSabia, noLoSabia);
    const mensaje = crear('div', { 'aria-live': 'polite' });
    mostrar.addEventListener('click', () => {
      mostrar.hidden = true;
      reverso.hidden = false;
      botones.hidden = false;
      loSabia.focus();
    });
    const elegir = (acierto) => {
      botones.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      reemplazar(mensaje, acierto ? resultado(true, '¡Bien!') : crear('p', { clase: 'error' }, 'Volverá en unos momentos.'));
      responder(acierto);
    };
    loSabia.addEventListener('click', () => elegir(true));
    noLoSabia.addEventListener('click', () => elegir(false));
    zona.replaceChildren(
      crear('p', { clase: 'nota' }, '¿Cuáles son el pasado y el participio?'),
      crear('h2', { lang: 'en', clase: 'verbo-pregunta' }, verbo.base),
      crear('p', { clase: 'significado' }, verbo.significado),
      mostrar, reverso, botones, mensaje
    );
    return mostrar;
  },

  escribir: (zona, verbo, responder) => {
    const ejercicio = ejercicioEscribir(verbo, (acierto) => responder(acierto));
    zona.replaceChildren(ejercicio.elemento);
    return { focus: ejercicio.enfocar };
  },

  elegir: (zona, verbo, responder, aleatorio) => {
    const { correcta, distractores } = opcionesElegir(verbo);
    const opciones = mezclar([correcta].concat(distractores), aleatorio);
    const lista = crear('div', { clase: 'opciones-repaso' });
    const mensaje = crear('div', { 'aria-live': 'polite' });
    opciones.forEach((opcion) => {
      const boton = crear('button', { type: 'button', clase: 'opcion opcion-boton', lang: 'en' }, opcion);
      boton.addEventListener('click', () => {
        const acierto = opcion === correcta;
        lista.querySelectorAll('button').forEach((b) => {
          b.disabled = true;
          if (b.textContent === correcta) b.classList.add('opcion-bien');
        });
        if (!acierto) boton.classList.add('opcion-mal');
        reemplazar(mensaje,
          resultado(acierto, 'Correcto', 'Incorrecto: este verbo volverá en unos momentos.'),
          crear('p', { lang: 'en', clase: 'ejemplo' }, verbo.ejemplo),
          crear('p', { lang: 'en', clase: 'forma-completa' }, formasEnLinea(verbo))
        );
        responder(acierto);
      });
      lista.append(boton);
    });
    zona.replaceChildren(
      crear('p', { clase: 'nota' }, `Completa con el pasado de `, crear('strong', { lang: 'en' }, verbo.base), ` (${verbo.significado}).`),
      crear('p', { lang: 'en', clase: 'pregunta-texto oracion-hueco' }, ejemploConHueco(verbo, correcta)),
      lista,
      mensaje
    );
    return lista.querySelector('button');
  },

  clasificar: (zona, verbo, responder) => {
    const lista = crear('div', { clase: 'opciones-repaso' });
    const mensaje = crear('div', { 'aria-live': 'polite' });
    PATRONES_PRINCIPALES.forEach((patron) => {
      const boton = crear('button', { type: 'button', clase: 'opcion opcion-boton', dataset: { patron } },
        etiquetaPatron(patron),
        crear('span', { clase: 'opcion-patron' }, PATRONES[patron], crear('small', { clase: 'nota', lang: 'en' }, EJEMPLOS_PATRON[patron])));
      boton.addEventListener('click', () => {
        const acierto = patron === verbo.patron;
        lista.querySelectorAll('button').forEach((b) => {
          b.disabled = true;
          if (b.dataset.patron === verbo.patron) b.classList.add('opcion-bien');
        });
        if (!acierto) boton.classList.add('opcion-mal');
        reemplazar(mensaje,
          resultado(acierto, `Correcto: ${verbo.patron}`, `Es ${verbo.patron}: ${PATRONES[verbo.patron].toLowerCase()}. Volverá en unos momentos.`),
          verbo.nota ? crear('p', { clase: 'nota-verbo' }, verbo.nota) : null
        );
        responder(acierto);
      });
      lista.append(boton);
    });
    zona.replaceChildren(
      crear('p', { clase: 'nota' }, '¿Qué patrón sigue este verbo?'),
      crear('p', { lang: 'en', clase: 'verbo-pregunta' }, formasEnLinea(verbo)),
      crear('p', { clase: 'significado' }, verbo.significado),
      lista,
      mensaje
    );
    return lista.querySelector('button');
  }
};

// Verbos de un grupo: '1', '2', 'repaso' (con tarjeta) o 'todos'.
const elegirVerbos = (irregulares, grupo, tarjetas, modo) => irregulares.filter((v) => {
  if (modo === 'clasificar' && !PATRONES_PRINCIPALES.includes(v.patron)) return false;
  if (modo === 'elegir' && !opcionesElegir(v)) return false;
  if (grupo === 'repaso') return tarjetas.has(v.base);
  if (grupo === 'todos') return true;
  return String(v.mazo) === grupo;
});

export const vista = {
  titulo: 'Practicar verbos',
  render(contenedor, { modo, grupo }) {
    let activa = true;
    const cabecera = () => volver('#/verbos', 'Verbos');
    if (!MODOS[modo] || !GRUPOS[grupo]) {
      contenedor.append(cabecera(), crear('p', {}, 'Ese modo de práctica no existe.'));
      return null;
    }
    contenedor.append(cabecera(), crear('p', { clase: 'nota' }, 'Cargando…'));

    const iniciar = (datos, tarjetas) => {
      const aleatorio = generador(nuevaSemilla());
      const candidatos = elegirVerbos(datos.irregulares, grupo, tarjetas, modo);
      if (!candidatos.length) {
        contenedor.replaceChildren(cabecera(), crear('section', { clase: 'tarjeta' },
          crear('h2', {}, 'No hay verbos para practicar'),
          crear('p', {}, grupo === 'repaso' ? 'Todavía no agregas verbos a tu repaso.' : 'Elige otro grupo.')));
        return;
      }
      const ronda = mezclar(candidatos, aleatorio).slice(0, TAMANO_RONDA);
      const porBase = new Map(ronda.map((v) => [v.base, v]));
      let sesion = crearSesion(ronda.map((v) => v.base));
      const falladas = [];
      let primerasBien = 0;
      bloquearRecarga(MOTIVO_BLOQUEO);

      const contador = crear('p', { clase: 'nota', 'aria-live': 'polite' });
      const zona = crear('section', { clase: 'tarjeta tarjeta-repaso', dataset: { modo } });
      const siguiente = crear('button', { type: 'button', clase: 'boton boton-ancho', hidden: true }, 'Siguiente');

      const terminar = () => {
        desbloquearRecarga(MOTIVO_BLOQUEO);
        contenedor.replaceChildren();
        agregar(contenedor,
          cabecera(),
          crear('section', { clase: 'tarjeta marcador', tabindex: '-1' },
            crear('h2', {}, 'Ronda terminada'),
            crear('p', { clase: 'marcador-numero' }, `${primerasBien} de ${ronda.length}`),
            crear('p', {}, 'correctos al primer intento.')
          ),
          falladas.length ? crear('section', { clase: 'tarjeta' },
            crear('h3', {}, 'Para repasar'),
            crear('ul', { clase: 'lista-falladas' }, falladas.map((v) => crear('li', {},
              crear('a', { href: enlace('verbos', 'v', v.base), lang: 'en' }, formasEnLinea(v)))))
          ) : null,
          crear('div', { clase: 'acciones' },
            crear('button', { type: 'button', clase: 'boton', onclick: () => iniciar(datos, tarjetas) }, 'Otra ronda'),
            crear('a', { href: '#/verbos', clase: 'boton boton-secundario' }, 'Volver a Verbos')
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
        const verbo = porBase.get(actualDeSesion(sesion));
        const pendientes = sesion.cola.length;
        contador.textContent = `${MODOS[modo].titulo} · ${pendientes === 1 ? 'último verbo' : `quedan ${pendientes}`}`;
        siguiente.hidden = true;
        const foco = PINTORES[modo](zona, verbo, (acierto) => {
          const r = responderEnSesion(sesion, acierto);
          sesion = r.sesion;
          if (r.primera) {
            if (acierto) primerasBien += 1;
            else falladas.push(verbo);
          }
          siguiente.hidden = false;
          siguiente.focus();
        }, aleatorio);
        if (foco && typeof foco.focus === 'function') foco.focus();
      };

      siguiente.addEventListener('click', mostrarActual);
      contenedor.replaceChildren(cabecera(), contador, zona, siguiente);
      mostrarActual();
    };

    Promise.all([cargarVerbos(), tarjetasDeVerbos().catch(() => new Map())])
      .then(([datos, tarjetas]) => { if (activa) iniciar(datos, tarjetas); })
      .catch((error) => {
        console.error(error);
        if (activa) contenedor.replaceChildren(cabecera(), crear('p', { clase: 'error' }, 'No se pudieron cargar los verbos.'));
      });

    return () => {
      activa = false;
      desbloquearRecarga(MOTIVO_BLOQUEO);
    };
  }
};
