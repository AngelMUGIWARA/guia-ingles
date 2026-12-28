// Quiz de una lectura.
// RN-01 no se califica con preguntas sin responder (se indica cuáles faltan).
// RN-02 se puede volver al texto sin perder respuestas.
// RN-03 al calificar: respuesta correcta, explicación y la frase del texto que la justifica.
// RN-04 cada error crea (o reinicia) una tarjeta de repaso.
// RN-08 cada calificación es un intento nuevo e inalterable.
// RN-11 cada respuesta se guarda al momento y el quiz se retoma al volver.

import { crear, agregar, volver } from './comun.js';
import { enlaceAyuda } from './gramatica.js';
import { cargarLectura } from '../contenido.js';
import { leerBorrador, guardarBorrador, registrarIntento } from '../estudio.js';
import { ordenesDelIntento, nuevaSemilla, preguntasFaltantes, porcentaje } from '../logica/quiz.js';
import { bloquearRecarga, desbloquearRecarga } from '../actualizacion.js';
import { crearTextoLectura } from './texto-lectura.js';
import { enlace } from '../router.js';

const MOTIVO_BLOQUEO = 'quiz';
const letra = (n) => String(n);

const listaNumeros = (numeros) => (numeros.length === 1
  ? `la pregunta ${numeros[0]}`
  : `las preguntas ${numeros.slice(0, -1).join(', ')} y ${numeros[numeros.length - 1]}`);

// ---------- resultados (RN-03) ----------

const pintarResultados = (contenedor, lectura, resultado, alRepetir) => {
  const pct = porcentaje(resultado.aciertos, resultado.total);
  const fallos = resultado.detalle.filter((d) => !d.acierto).length;
  const preguntasPorId = new Map(lectura.preguntas.map((p) => [p.id, p]));

  const tarjetas = resultado.detalle.map((d, i) => {
    const p = preguntasPorId.get(d.pregunta);
    return crear('article', { clase: 'tarjeta resultado ' + (d.acierto ? 'resultado-bien' : 'resultado-mal') },
      crear('p', { clase: 'resultado-marca' }, d.acierto ? '✓ Correcta' : '✗ Incorrecta', crear('span', { clase: 'nota' }, ` · Pregunta ${i + 1}`)),
      crear('h3', { lang: 'en' }, p.pregunta),
      d.acierto
        ? crear('p', {}, 'Tu respuesta: ', crear('strong', { lang: 'en' }, p.opciones[d.elegida]))
        : [
          crear('p', {}, 'Tu respuesta: ', crear('span', { lang: 'en', clase: 'tachada' }, p.opciones[d.elegida])),
          crear('p', {}, 'Correcta: ', crear('strong', { lang: 'en' }, p.opciones[p.correcta]))
        ],
      crear('p', {}, p.explicacion),
      crear('blockquote', { lang: 'en', clase: 'evidencia' }, '“' + p.evidencia + '”'),
      d.acierto ? null : enlaceAyuda(p)
    );
  });

  const repetir = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'Repetir quiz');
  repetir.addEventListener('click', alRepetir);

  contenedor.replaceChildren();
  agregar(contenedor,
    volver(enlace('lecturas', lectura.id), 'Lectura'),
    crear('section', { clase: 'tarjeta marcador', role: 'status', tabindex: '-1' },
      crear('p', { clase: 'marcador-numero' }, `${resultado.aciertos} de ${resultado.total}`),
      crear('p', {}, `${pct} % · ${resultado.esPrimerIntento ? 'Primer intento' : `Intento ${resultado.numeroIntento}`}`),
      fallos
        ? crear('p', { clase: 'nota' }, fallos === 1
          ? 'La pregunta que fallaste ya está en tu repaso.'
          : `Las ${fallos} preguntas que fallaste ya están en tu repaso.`)
        : crear('p', { clase: 'nota' }, '¡Todas correctas!')
    ),
    tarjetas,
    crear('div', { clase: 'acciones acciones-final' },
      repetir,
      crear('a', { href: '#/lecturas', clase: 'boton' }, 'Más lecturas')
    )
  );
  window.scrollTo(0, 0);
  contenedor.querySelector('.marcador').focus({ preventScroll: true });
};

// ---------- quiz ----------

export const vista = {
  titulo: 'Quiz',
  render(contenedor, { id }) {
    let activa = true;
    let quitarTexto = null;
    bloquearRecarga(MOTIVO_BLOQUEO);

    const iniciar = (borrador) => {
      const lectura = estado.lectura;
      const respuestas = Object.assign({}, borrador ? borrador.respuestas : {});
      const semilla = borrador && borrador.semilla ? borrador.semilla : nuevaSemilla();
      const ordenes = ordenesDelIntento(lectura.preguntas, semilla);
      bloquearRecarga(MOTIVO_BLOQUEO);

      // ----- panel de texto (RN-02) -----
      if (quitarTexto) quitarTexto();
      const texto = crearTextoLectura(lectura);
      quitarTexto = texto.quitar;
      const panelTexto = crear('section', { id: 'panel-texto', clase: 'panel-quiz', hidden: true, 'aria-label': 'Texto' },
        crear('h2', { lang: 'en' }, lectura.titulo), texto.elemento);

      // ----- preguntas -----
      const progreso = crear('p', { clase: 'nota progreso-quiz', 'aria-live': 'polite' });
      const aviso = crear('div', { role: 'alert' });
      const conjuntos = new Map();

      const actualizarProgreso = () => {
        const n = lectura.preguntas.length - preguntasFaltantes(lectura.preguntas, respuestas).length;
        progreso.textContent = `${n} de ${lectura.preguntas.length} respondidas`;
      };

      const preguntas = lectura.preguntas.map((p, i) => {
        const opciones = ordenes[p.id].map((indiceOriginal, pos) => crear('label', { clase: 'opcion' },
          crear('input', {
            type: 'radio',
            name: 'p-' + p.id,
            value: indiceOriginal,
            checked: respuestas[p.id] === indiceOriginal,
            onchange: () => {
              respuestas[p.id] = indiceOriginal;
              conjunto.classList.remove('falta');
              actualizarProgreso();
              guardarBorrador(lectura.id, respuestas, semilla).catch((e) => console.error('No se guardó el borrador', e));
            }
          }),
          crear('span', { clase: 'opcion-letra', 'aria-hidden': 'true' }, letra(pos + 1)),
          crear('span', { lang: 'en' }, p.opciones[indiceOriginal])
        ));
        const conjunto = crear('fieldset', { clase: 'pregunta', id: 'pregunta-' + p.id },
          crear('legend', {}, crear('span', { clase: 'nota' }, `Pregunta ${i + 1} de ${lectura.preguntas.length}`), crear('span', { clase: 'pregunta-texto', lang: 'en' }, p.pregunta)),
          opciones
        );
        conjuntos.set(p.id, conjunto);
        return conjunto;
      });

      const calificarBoton = crear('button', { type: 'button', clase: 'boton boton-ancho' }, 'Calificar');
      calificarBoton.addEventListener('click', () => {
        const faltan = preguntasFaltantes(lectura.preguntas, respuestas);
        if (faltan.length) {
          // RN-01
          faltan.forEach((n) => conjuntos.get(lectura.preguntas[n - 1].id).classList.add('falta'));
          aviso.replaceChildren(crear('p', { clase: 'advertencia' }, `Antes de calificar, responde ${listaNumeros(faltan)}.`));
          const primera = conjuntos.get(lectura.preguntas[faltan[0] - 1].id);
          primera.scrollIntoView({ block: 'center' });
          const radio = primera.querySelector('input');
          if (radio) radio.focus({ preventScroll: true });
          return;
        }
        calificarBoton.disabled = true;
        registrarIntento(lectura, respuestas)
          .then((resultado) => {
            if (!activa) return;
            desbloquearRecarga(MOTIVO_BLOQUEO);
            if (quitarTexto) quitarTexto();
            pintarResultados(contenedor, lectura, resultado, () => iniciar(null));
          })
          .catch((error) => {
            console.error(error);
            calificarBoton.disabled = false;
            aviso.replaceChildren(crear('p', { clase: 'error' }, 'No se pudo guardar el resultado. Tus respuestas siguen aquí; intenta de nuevo.'));
          });
      });

      const panelPreguntas = crear('section', { id: 'panel-preguntas', clase: 'panel-quiz', 'aria-label': 'Preguntas' },
        progreso, preguntas, aviso, calificarBoton);

      // ----- selector Texto / Preguntas -----
      const pestana = (texto, panel, activo) => crear('button', {
        type: 'button', role: 'tab', 'aria-controls': panel.id, 'aria-selected': activo ? 'true' : 'false', clase: 'pestana-quiz'
      }, texto);
      const botonTexto = pestana('Texto', panelTexto, false);
      const botonPreguntas = pestana('Preguntas', panelPreguntas, true);
      const mostrar = (verTexto) => {
        panelTexto.hidden = !verTexto;
        panelPreguntas.hidden = verTexto;
        botonTexto.setAttribute('aria-selected', verTexto ? 'true' : 'false');
        botonPreguntas.setAttribute('aria-selected', verTexto ? 'false' : 'true');
        window.scrollTo(0, 0);
      };
      botonTexto.addEventListener('click', () => mostrar(true));
      botonPreguntas.addEventListener('click', () => mostrar(false));

      contenedor.replaceChildren(
        volver(enlace('lecturas', lectura.id), 'Lectura'),
        crear('div', { clase: 'selector-quiz', role: 'tablist', 'aria-label': 'Ver' }, botonTexto, botonPreguntas),
        panelTexto,
        panelPreguntas
      );
      actualizarProgreso();
    };

    const estado = { lectura: null };
    contenedor.append(crear('p', { clase: 'nota' }, 'Cargando…'));
    Promise.all([cargarLectura(id), leerBorrador(id).catch(() => null)])
      .then(([lectura, borrador]) => {
        if (!activa) return;
        estado.lectura = lectura;
        iniciar(borrador || null);
      })
      .catch((error) => {
        console.error(error);
        desbloquearRecarga(MOTIVO_BLOQUEO);
        if (activa) contenedor.replaceChildren(crear('p', { clase: 'error' }, 'No se pudo abrir este quiz.'));
      });

    return () => {
      activa = false;
      desbloquearRecarga(MOTIVO_BLOQUEO);
      if (quitarTexto) quitarTexto();
    };
  }
};
