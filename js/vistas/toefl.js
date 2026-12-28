// Práctica corta tipo TOEFL (Fase 8): cinco tareas con contenido propio.
// Guarda aciertos por tarea en el ajuste practicaToefl y suma actividad.toefl.
// No crea tarjetas ni cuenta para la racha (RN-12) ni para el nivel (RN-07).

import { crear, reemplazar, volver, menu, agregar } from './comun.js';
import { enlace } from '../router.js';
import { cargarToefl } from '../contenido.js';
import { registrarToefl, leerResultadosToefl } from '../estudio.js';
import { bloquearRecarga, desbloquearRecarga } from '../actualizacion.js';
import { crearSesion, responderEnSesion, actualDeSesion, sesionTerminada } from '../logica/srs.js';
import { generador, nuevaSemilla, ordenMezclado } from '../logica/quiz.js';
import {
  TAREAS, FORMATOS_DIARIA, partirCompletar, huecosDe, revisarHueco, ejercicioConstruir, promediosToefl
} from '../logica/toefl.js';
import { crearEjercicio } from './ejercicio-gramatica.js';
import { botonAudio } from './tarjeta-verbo.js';

const RUTA = '#/practica/toefl';
const MOTIVO_BLOQUEO = 'practica-toefl';
const atrasMenu = () => volver(RUTA, 'Práctica tipo TOEFL');

const guardar = (tarea, aciertos, total) => registrarToefl(tarea, aciertos, total)
  .catch((e) => console.error('No se guardó el resultado', e));

const avisoVoz = () => {
  const aviso = crear('p', { clase: 'aviso', hidden: true, role: 'status' });
  return { aviso, mostrar: (m) => { aviso.textContent = m; aviso.hidden = false; } };
};

const textoResultado = (x) => (x.total ? `Tu resultado: ${x.porcentaje} % (${x.aciertos} de ${x.total})` : 'Aún no practicas esta tarea');

const errorDeCarga = (contenedor, error) => {
  console.error(error);
  reemplazar(contenedor, atrasMenu(), crear('p', { clase: 'error' }, 'No se pudo cargar la práctica.'));
};

// ---------- menú ----------

export const vista = {
  titulo: 'Práctica tipo TOEFL',
  render(contenedor) {
    let activa = true;
    contenedor.append(volver('#/practica', 'Práctica'), crear('p', { clase: 'nota' }, 'Cargando…'));
    leerResultadosToefl().catch(() => ({})).then((resultados) => {
      if (!activa) return;
      const promedios = promediosToefl(resultados);
      reemplazar(contenedor,
        volver('#/practica', 'Práctica'),
        crear('p', {}, 'Tareas cortas con el formato del TOEFL iBT que se aplica desde enero de 2026. El contenido es propio: no son preguntas del examen.'),
        crear('p', { clase: 'nota' }, 'La app no calcula un puntaje TOEFL; solo cuenta tus aciertos en cada tarea.'),
        menu(Object.entries(TAREAS).map(([id, t]) => ({
          href: enlace('practica', 'toefl', id),
          titulo: `${t.titulo} · ${t.nombre}`,
          detalle: `${t.descripcion} ${textoResultado(promedios[id])}.`
        })))
      );
    });
    return () => { activa = false; };
  }
};

// ---------- listas de textos (completar, repetir, diaria) ----------

const LISTAS = {
  completar: (item) => ({ titulo: item.titulo, detalle: `${huecosDe(item.texto).length} palabras para completar` }),
  repetir: (item) => ({ titulo: item.titulo, detalle: item.situacion }),
  diaria: (item) => ({ titulo: item.titulo, detalle: `${FORMATOS_DIARIA[item.formato]} · ${item.preguntas.length} preguntas` })
};

// ---------- Build a Sentence y Listen and Choose a Response: sesión ----------

const itemConstruir = (item, alResponder, aleatorio) => {
  const ejercicio = crearEjercicio(ejercicioConstruir(item), alResponder, aleatorio);
  return {
    elemento: crear('div', {},
      crear('p', { clase: 'nota' }, 'Te dicen:'),
      crear('p', { clase: 'pregunta-texto contexto', lang: 'en' }, `“${item.contexto}”`),
      ejercicio.elemento),
    enfocar: ejercicio.enfocar
  };
};

const itemEscuchar = (item, alResponder, aleatorio) => {
  const { aviso, mostrar } = avisoVoz();
  const transcripcion = crear('p', { clase: 'pregunta-texto', lang: 'en', hidden: true }, `“${item.audio}”`);
  const escuchar = botonAudio(item.audio, 'Escuchar la frase', (m) => {
    mostrar(m + ' Mientras tanto, lee la frase.');
    transcripcion.hidden = false;
  });
  const orden = ordenMezclado(item.opciones.length, aleatorio);
  const lista = crear('div', { clase: 'opciones-repaso' });
  const resultado = crear('div', { 'aria-live': 'polite' });
  orden.forEach((i) => {
    const boton = crear('button', { type: 'button', clase: 'opcion opcion-boton', lang: 'en' }, item.opciones[i]);
    boton.addEventListener('click', () => {
      const acierto = i === item.correcta;
      lista.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      boton.classList.add(acierto ? 'opcion-bien' : 'opcion-mal');
      if (!acierto) lista.children[orden.indexOf(item.correcta)].classList.add('opcion-bien');
      transcripcion.hidden = false;
      reemplazar(resultado,
        crear('p', { clase: acierto ? 'exito' : 'error' }, acierto ? '✓ Correcto' : '✗ Incorrecto. Volverá en unos momentos.'),
        crear('p', {}, item.explicacion));
      alResponder(acierto);
    });
    lista.append(boton);
  });
  return {
    elemento: crear('div', {},
      crear('p', { clase: 'nota' }, 'Escucha la frase y elige la mejor respuesta. La frase se muestra al responder.'),
      crear('div', { clase: 'acciones' }, escuchar, crear('span', { 'aria-hidden': 'true' }, 'Escuchar')),
      aviso,
      transcripcion,
      lista,
      resultado),
    enfocar: () => escuchar.focus()
  };
};

// Escuchar y repetir: autoevaluado, sin reconocimiento de voz.
const itemRepetir = (item, alResponder) => {
  const { aviso, mostrar } = avisoVoz();
  const texto = crear('div', { hidden: true },
    crear('p', { clase: 'pregunta-texto', lang: 'en' }, item.en),
    crear('p', { clase: 'frase-es' }, item.es));
  const ver = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'Ver la frase');
  ver.addEventListener('click', () => { texto.hidden = false; ver.hidden = true; });
  const bien = crear('button', { type: 'button', clase: 'boton' }, 'Me salió bien');
  const mal = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'Necesito practicarla');
  const resultado = crear('div', { 'aria-live': 'polite' });
  const responder = (acierto) => {
    bien.disabled = true;
    mal.disabled = true;
    texto.hidden = false;
    ver.hidden = true;
    reemplazar(resultado, crear('p', { clase: acierto ? 'exito' : 'nota' }, acierto ? '✓ ¡Bien!' : 'Volverá en unos momentos para repetirla otra vez.'));
    alResponder(acierto);
  };
  bien.addEventListener('click', () => responder(true));
  mal.addEventListener('click', () => responder(false));
  const escuchar = botonAudio(item.en, 'Escuchar la frase', (m) => { mostrar(m); texto.hidden = false; ver.hidden = true; });
  return {
    elemento: crear('div', {},
      crear('p', { clase: 'nota' }, '1. Escucha. 2. Repite en voz alta sin ver el texto. 3. Revisa y di cómo te salió.'),
      crear('div', { clase: 'acciones' }, escuchar, ver),
      aviso,
      texto,
      crear('div', { clase: 'acciones' }, bien, mal),
      resultado),
    enfocar: () => escuchar.focus()
  };
};

const CREADORES = { construir: itemConstruir, escuchar: itemEscuchar, repetir: itemRepetir };

// Sesión genérica: el fallado vuelve; solo la primera respuesta se guarda.
const correrSesion = (contenedor, { tarea, items, atras, mezclar, encabezado, alRepetir }) => {
  const aleatorio = generador(nuevaSemilla());
  const elegidos = mezclar ? ordenMezclado(items.length, aleatorio).map((i) => items[i]) : items.slice();
  const porId = new Map(elegidos.map((x) => [x.id, x]));
  let sesion = crearSesion(elegidos.map((x) => x.id));
  let primerasBien = 0;
  bloquearRecarga(MOTIVO_BLOQUEO);

  const contador = crear('p', { clase: 'nota', 'aria-live': 'polite' });
  const zona = crear('section', { clase: 'tarjeta tarjeta-repaso tarjeta-ejercicio', dataset: { tarea } });
  const siguiente = crear('button', { type: 'button', clase: 'boton boton-ancho', hidden: true }, 'Siguiente');

  const terminar = () => {
    desbloquearRecarga(MOTIVO_BLOQUEO);
    reemplazar(contenedor,
      atras(),
      crear('section', { clase: 'tarjeta marcador', tabindex: '-1' },
        crear('h2', {}, 'Sesión terminada'),
        crear('p', { clase: 'marcador-numero' }, `${primerasBien} de ${elegidos.length}`),
        crear('p', {}, tarea === 'repetir' ? 'frases que te salieron bien al primer intento.' : 'correctas al primer intento.')),
      crear('div', { clase: 'acciones' },
        crear('button', { type: 'button', clase: 'boton', onclick: alRepetir }, 'Otra vez'),
        crear('a', { href: RUTA, clase: 'boton boton-secundario' }, 'Otras tareas'))
    );
    contenedor.querySelector('.marcador').focus();
  };

  const mostrarActual = () => {
    if (sesionTerminada(sesion)) {
      terminar();
      return;
    }
    const item = porId.get(actualDeSesion(sesion));
    const pendientes = sesion.cola.length;
    contador.textContent = `${TAREAS[tarea].nombre} · ${pendientes === 1 ? 'último' : `quedan ${pendientes}`}`;
    siguiente.hidden = true;
    const ejercicio = CREADORES[tarea](item, (acierto) => {
      const r = responderEnSesion(sesion, acierto);
      sesion = r.sesion;
      if (r.primera) {
        if (acierto) primerasBien += 1;
        guardar(tarea, acierto ? 1 : 0, 1);
      }
      siguiente.hidden = false;
      siguiente.focus();
    }, aleatorio);
    zona.replaceChildren(ejercicio.elemento);
    ejercicio.enfocar();
  };

  siguiente.addEventListener('click', mostrarActual);
  reemplazar(contenedor, atras(), encabezado || null, contador, zona, siguiente);
  mostrarActual();
};

// ---------- Complete the Words ----------

const pintarCompletar = (contenedor, item, lista) => {
  const huecos = [];
  const parrafo = crear('p', { clase: 'texto-lectura texto-completar', lang: 'en' },
    partirCompletar(item.texto).map((t) => {
      if (!t.palabra) return t.texto;
      const campo = crear('input', {
        type: 'text', clase: 'campo-letras', style: `width: ${t.falta.length + 1.5}ch`, autocomplete: 'off',
        autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', 'aria-label': `Termina la palabra que empieza con «${t.visible}»`
      });
      const correccion = crear('span', { clase: 'correccion', hidden: true }, t.palabra);
      huecos.push({ t, campo, correccion });
      return crear('span', { clase: 'hueco-palabra' }, t.visible, campo, correccion);
    }));
  const revisar = crear('button', { type: 'button', clase: 'boton' }, 'Revisar');
  const resultado = crear('div', { 'aria-live': 'polite' });
  const i = lista.indexOf(item);
  const otro = lista[(i + 1) % lista.length];
  revisar.addEventListener('click', () => {
    revisar.disabled = true;
    let aciertos = 0;
    huecos.forEach(({ t, campo, correccion }) => {
      const bien = revisarHueco(t, campo.value);
      if (bien) aciertos += 1;
      campo.readOnly = true;
      campo.classList.add(bien ? 'campo-bien' : 'campo-mal');
      correccion.hidden = bien;
    });
    desbloquearRecarga(MOTIVO_BLOQUEO);
    guardar('completar', aciertos, huecos.length);
    reemplazar(resultado,
      crear('p', { clase: 'marcador-numero' }, `${aciertos} de ${huecos.length}`),
      crear('p', { clase: 'nota' }, 'Las palabras que fallaste aparecen completas junto a tu respuesta.'),
      crear('div', { clase: 'acciones' },
        crear('a', { href: enlace('practica', 'toefl', 'completar', otro.id), clase: 'boton' }, 'Otro párrafo'),
        crear('a', { href: RUTA, clase: 'boton boton-secundario' }, 'Otras tareas')));
  });
  bloquearRecarga(MOTIVO_BLOQUEO);
  reemplazar(contenedor,
    volver(enlace('practica', 'toefl', 'completar'), TAREAS.completar.titulo),
    crear('h1', { lang: 'en' }, item.titulo),
    crear('p', { clase: 'nota' }, 'Escribe las letras que faltan en cada palabra (o la palabra completa).'),
    crear('section', { clase: 'tarjeta' }, parrafo),
    crear('div', { clase: 'acciones' }, revisar),
    resultado
  );
};

// ---------- Read in Daily Life ----------

const pintarDiaria = (contenedor, item) => {
  const aleatorio = generador(nuevaSemilla());
  let respondidas = 0;
  let aciertos = 0;
  const marcador = crear('p', { clase: 'nota', 'aria-live': 'polite' });
  const actualizar = () => {
    marcador.textContent = respondidas === item.preguntas.length
      ? `Resultado: ${aciertos} de ${item.preguntas.length}.`
      : `${item.preguntas.length - respondidas} por responder.`;
  };
  actualizar();
  const preguntas = item.preguntas.map((p, n) => {
    const orden = ordenMezclado(p.opciones.length, aleatorio);
    const lista = crear('div', { clase: 'opciones-repaso' });
    const resultado = crear('div', { 'aria-live': 'polite' });
    orden.forEach((i) => {
      const boton = crear('button', { type: 'button', clase: 'opcion opcion-boton', lang: 'en' }, p.opciones[i]);
      boton.addEventListener('click', () => {
        const acierto = i === p.correcta;
        lista.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        boton.classList.add(acierto ? 'opcion-bien' : 'opcion-mal');
        if (!acierto) lista.children[orden.indexOf(p.correcta)].classList.add('opcion-bien');
        respondidas += 1;
        if (acierto) aciertos += 1;
        guardar('diaria', acierto ? 1 : 0, 1);
        reemplazar(resultado,
          crear('p', { clase: acierto ? 'exito' : 'error' }, acierto ? '✓ Correcta' : '✗ Incorrecta'),
          crear('p', {}, p.explicacion),
          crear('blockquote', { lang: 'en', clase: 'evidencia' }, '“' + p.evidencia + '”'));
        actualizar();
      });
      lista.append(boton);
    });
    return crear('div', { clase: 'pregunta-quiz' },
      crear('p', { clase: 'nota' }, `Pregunta ${n + 1} de ${item.preguntas.length}`),
      crear('p', { clase: 'pregunta-texto', lang: 'en' }, p.pregunta),
      lista,
      resultado);
  });
  reemplazar(contenedor,
    volver(enlace('practica', 'toefl', 'diaria'), TAREAS.diaria.titulo),
    crear('section', { clase: `tarjeta texto-diario formato-${item.formato}`, lang: 'en' },
      crear('span', { clase: 'etiqueta', lang: 'es' }, FORMATOS_DIARIA[item.formato]),
      crear('h1', {}, item.titulo),
      item.encabezado ? crear('p', { clase: 'nota' }, item.encabezado) : null,
      item.texto.map((linea) => crear('p', {}, linea))),
    crear('section', { clase: 'tarjeta mini-quiz' }, preguntas, marcador),
    crear('div', { clase: 'acciones' }, crear('a', { href: enlace('practica', 'toefl', 'diaria'), clase: 'boton boton-secundario' }, 'Otro texto'))
  );
};

// ---------- rutas ----------

export const vistaTarea = {
  titulo: 'Práctica tipo TOEFL',
  render(contenedor, { tarea }) {
    let activa = true;
    if (!TAREAS[tarea]) {
      contenedor.append(atrasMenu(), crear('p', {}, 'Esa tarea no existe.'));
      return null;
    }
    contenedor.append(atrasMenu(), crear('p', { clase: 'nota' }, 'Cargando…'));
    cargarToefl().then((datos) => {
      if (!activa) return;
      const items = datos[tarea];
      if (LISTAS[tarea]) {
        reemplazar(contenedor,
          atrasMenu(),
          crear('h1', {}, TAREAS[tarea].titulo),
          crear('p', { clase: 'nota' }, crear('span', { lang: 'en' }, TAREAS[tarea].nombre), '. ', TAREAS[tarea].descripcion),
          menu(items.map((x) => Object.assign({ href: enlace('practica', 'toefl', tarea, x.id) }, LISTAS[tarea](x)))));
        return;
      }
      const iniciar = () => correrSesion(contenedor, {
        tarea, items, atras: atrasMenu, mezclar: true, alRepetir: iniciar,
        encabezado: crear('h1', {}, TAREAS[tarea].titulo)
      });
      iniciar();
    }).catch((e) => { if (activa) errorDeCarga(contenedor, e); });
    return () => {
      activa = false;
      desbloquearRecarga(MOTIVO_BLOQUEO);
    };
  }
};

export const vistaItem = {
  titulo: 'Práctica tipo TOEFL',
  render(contenedor, { tarea, id }) {
    let activa = true;
    contenedor.append(atrasMenu(), crear('p', { clase: 'nota' }, 'Cargando…'));
    cargarToefl().then((datos) => {
      if (!activa) return;
      const lista = LISTAS[tarea] ? datos[tarea] : null;
      const item = lista && lista.find((x) => x.id === id);
      if (!item) {
        reemplazar(contenedor, atrasMenu(), crear('p', {}, 'Ese ejercicio no existe.'));
        return;
      }
      if (tarea === 'completar') pintarCompletar(contenedor, item, lista);
      else if (tarea === 'diaria') pintarDiaria(contenedor, item);
      else {
        const atras = () => volver(enlace('practica', 'toefl', 'repetir'), TAREAS.repetir.titulo);
        const iniciar = () => correrSesion(contenedor, {
          tarea: 'repetir',
          items: item.frases.map((f, i) => Object.assign({ id: `${item.id}-${i + 1}` }, f)),
          atras,
          mezclar: false,
          alRepetir: iniciar,
          encabezado: agregar(crear('div', {}), crear('h1', {}, item.titulo), crear('p', {}, item.situacion))
        });
        iniciar();
      }
    }).catch((e) => { if (activa) errorDeCarga(contenedor, e); });
    return () => {
      activa = false;
      desbloquearRecarga(MOTIVO_BLOQUEO);
    };
  }
};
