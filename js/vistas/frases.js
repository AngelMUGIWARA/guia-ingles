// Frases de trabajo: situaciones, frases con tono, audio y favoritas, y práctica en 4 modos (sección 3.4).
// En "escuchar y repetir" el usuario se autoevalúa: no se usa reconocimiento de voz.
// Cada frase respondida por primera vez en una sesión suma a la actividad del día.

import { crear, volver, reemplazar } from './comun.js';
import { enlace } from '../router.js';
import { cargarFrases } from '../contenido.js';
import { leerFavoritas, cambiarFavorita, registrarFrase } from '../estudio.js';
import { bloquearRecarga, desbloquearRecarga } from '../actualizacion.js';
import { crearSesion, responderEnSesion, actualDeSesion, sesionTerminada } from '../logica/srs.js';
import { generador, nuevaSemilla, ordenMezclado } from '../logica/quiz.js';
import {
  TONOS, FRASES_POR_SESION, todasLasFrases, frasesDelGrupo,
  ejercicioOrdenar, ejercicioCompletar, ejercicioDialogo
} from '../logica/frases.js';
import { crearEjercicio } from './ejercicio-gramatica.js';
import { botonAudio } from './tarjeta-verbo.js';

const RUTA_LISTA = '#/practica/frases';
const MOTIVO_BLOQUEO = 'practica-frases';

export const MODOS = {
  repetir: { titulo: 'Escuchar y repetir', detalle: 'Escucha, repite en voz alta y evalúate' },
  ordenar: { titulo: 'Ordenar palabras', detalle: 'Arma la frase tocando las palabras' },
  completar: { titulo: 'Completar la frase', detalle: 'Escribe la palabra que falta' },
  dialogo: { titulo: 'Elegir la respuesta', detalle: 'Qué contestar en un diálogo corto' }
};

const errorDeCarga = (contenedor, error, atras) => {
  console.error(error);
  contenedor.replaceChildren(atras, crear('p', { clase: 'error' }, 'No se pudieron cargar las frases. Revisa tu conexión y vuelve a intentarlo.'));
};

export const etiquetaTono = (tono) => crear('span', { clase: `etiqueta etiqueta-tono tono-${tono}` }, TONOS[tono]);

// Aviso que aparece si el teléfono no tiene voz en inglés.
const avisoVoz = () => {
  const aviso = crear('p', { clase: 'aviso', hidden: true, role: 'status' });
  return { aviso, alFallar: (m) => { aviso.textContent = m; aviso.hidden = false; } };
};

const botonFavorita = (frase, favoritas, alCambiar) => {
  const marcada = () => favoritas.includes(frase.id);
  const boton = crear('button', { type: 'button', clase: 'boton-icono boton-favorita' });
  const pintar = () => {
    boton.textContent = marcada() ? '★' : '☆';
    boton.setAttribute('aria-pressed', marcada() ? 'true' : 'false');
    boton.setAttribute('aria-label', marcada() ? `Quitar de favoritas: ${frase.en}` : `Agregar a favoritas: ${frase.en}`);
  };
  boton.addEventListener('click', () => {
    boton.disabled = true;
    cambiarFavorita(frase.id)
      .then((lista) => {
        favoritas.splice(0, favoritas.length, ...lista);
        pintar();
        if (alCambiar) alCambiar();
      })
      .catch((e) => console.error('No se guardó la favorita', e))
      .finally(() => { boton.disabled = false; });
  });
  pintar();
  return boton;
};

// Tarjeta de una frase. La usan la situación y la pantalla Hoy.
export const tarjetaFrase = (frase, opciones = {}) => {
  const { aviso, alFallar } = avisoVoz();
  return crear('article', { clase: 'tarjeta tarjeta-frase', dataset: { frase: frase.id } },
    crear('div', { clase: 'cabecera-frase' },
      crear(opciones.titulo || 'h3', { lang: 'en', clase: 'frase-en' }, frase.en),
      botonAudio(frase.en, `Escuchar: ${frase.en}`, alFallar),
      opciones.favoritas ? botonFavorita(frase, opciones.favoritas, opciones.alCambiar) : null
    ),
    crear('p', { clase: 'frase-es' }, frase.es),
    crear('p', {}, etiquetaTono(frase.tono), ' ', crear('span', { clase: 'nota' }, frase.cuando)),
    crear('p', { clase: 'respuesta-ejemplo' },
      crear('span', { clase: 'nota' }, 'Te pueden responder: '),
      crear('span', { lang: 'en' }, frase.respuesta), ' ',
      botonAudio(frase.respuesta, `Escuchar la respuesta: ${frase.respuesta}`, alFallar)
    ),
    aviso
  );
};

// ---------- lista de situaciones ----------

export const vista = {
  titulo: 'Frases de trabajo',
  render(contenedor) {
    let activa = true;
    const atras = () => volver('#/practica', 'Práctica');
    contenedor.append(atras(), crear('p', { clase: 'nota' }, 'Cargando…'));
    Promise.all([cargarFrases(), leerFavoritas().catch(() => [])]).then(([situaciones, favoritas]) => {
      if (!activa) return;
      let grupo = situaciones[0].id;
      const grupos = Object.fromEntries(situaciones.map((s) => [s.id, s.titulo]));
      if (favoritas.length) grupos.favoritas = `Favoritas (${favoritas.length})`;
      grupos.todas = 'Todas';
      const enlaces = crear('ul', { clase: 'lista-menu' });
      const pintarEnlaces = () => enlaces.replaceChildren(...Object.entries(MODOS).map(([modo, m]) => crear('li', {},
        crear('a', { href: enlace('practica', 'frases', 'practicar', modo, grupo) }, crear('span', {}, m.titulo), crear('small', {}, m.detalle))
      )));
      pintarEnlaces();
      reemplazar(contenedor,
        atras(),
        crear('p', {}, 'Frases para la oficina, con traducción, tono y audio. Toca la estrella para guardar tus favoritas.'),
        crear('h2', { clase: 'subtitulo' }, 'Situaciones'),
        crear('ul', { clase: 'lista-lecturas' }, situaciones.map((s) => crear('li', {},
          crear('a', { href: enlace('practica', 'frases', s.id), clase: 'item-lectura item-situacion' },
            crear('span', { clase: 'item-titulo' }, s.titulo),
            crear('span', { clase: 'item-meta' }, `${s.frases.length} frases · ${s.descripcion}`)
          )
        ))),
        crear('h2', { clase: 'subtitulo' }, 'Practicar'),
        crear('fieldset', { clase: 'opciones-segmento filtro' },
          crear('legend', {}, 'Practicar con'),
          Object.entries(grupos).map(([valor, texto]) => crear('label', {},
            crear('input', {
              type: 'radio', name: 'grupo-frases', value: valor, checked: valor === grupo, clase: 'visualmente-oculto',
              onchange: () => { grupo = valor; pintarEnlaces(); }
            }),
            texto
          ))
        ),
        enlaces,
        crear('p', { clase: 'nota' }, `Sesiones de ${FRASES_POR_SESION} frases. Lo que falles vuelve en la misma sesión.`)
      );
    }).catch((error) => { if (activa) errorDeCarga(contenedor, error, atras()); });
    return () => { activa = false; };
  }
};

// ---------- una situación ----------

export const vistaSituacion = {
  titulo: 'Frases de trabajo',
  render(contenedor, { id }) {
    let activa = true;
    const atras = () => volver(RUTA_LISTA, 'Frases de trabajo');
    contenedor.append(atras(), crear('p', { clase: 'nota' }, 'Cargando…'));
    Promise.all([cargarFrases(), leerFavoritas().catch(() => [])]).then(([situaciones, favoritas]) => {
      if (!activa) return;
      const s = situaciones.find((x) => x.id === id);
      if (!s) {
        contenedor.replaceChildren(atras(), crear('p', {}, 'No encontré esa situación.'));
        return;
      }
      reemplazar(contenedor,
        atras(),
        crear('header', { clase: 'cabecera-lectura' }, crear('h2', {}, s.titulo), crear('p', { clase: 'nota' }, s.descripcion)),
        s.frases.map((f) => tarjetaFrase(f, { favoritas })),
        crear('div', { clase: 'acciones acciones-final' },
          crear('a', { href: enlace('practica', 'frases', 'practicar', 'repetir', s.id), clase: 'boton' }, 'Practicar estas frases'))
      );
    }).catch((error) => { if (activa) errorDeCarga(contenedor, error, atras()); });
    return () => { activa = false; };
  }
};

// ---------- práctica ----------

// Escuchar y repetir: el usuario se autoevalúa. alResponder(acierto) una vez.
const ejercicioRepetir = (frase, alResponder) => {
  const { aviso, alFallar } = avisoVoz();
  const bien = crear('button', { type: 'button', clase: 'boton' }, 'Me salió bien');
  const otraVez = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'Necesito practicarla');
  const resultado = crear('div', { 'aria-live': 'polite' });
  const responder = (acierto) => {
    bien.disabled = true;
    otraVez.disabled = true;
    reemplazar(resultado, crear('p', { clase: acierto ? 'exito' : 'nota' },
      acierto ? '✓ ¡Bien!' : 'Volverá en unos momentos para repetirla otra vez.'));
    alResponder(acierto);
  };
  bien.addEventListener('click', () => responder(true));
  otraVez.addEventListener('click', () => responder(false));
  const escuchar = botonAudio(frase.en, `Escuchar: ${frase.en}`, alFallar);
  return {
    elemento: crear('div', {},
      crear('p', { clase: 'nota' }, '1. Escucha la frase. 2. Repítela en voz alta. 3. Di cómo te salió.'),
      crear('div', { clase: 'cabecera-frase' }, crear('h2', { lang: 'en', clase: 'frase-en' }, frase.en), escuchar),
      crear('p', { clase: 'frase-es' }, frase.es),
      crear('p', {}, etiquetaTono(frase.tono)),
      aviso,
      crear('div', { clase: 'acciones' }, bien, otraVez),
      resultado
    ),
    enfocar: () => escuchar.focus()
  };
};

const CREADORES = {
  repetir: (frase, alResponder) => ejercicioRepetir(frase, alResponder),
  ordenar: (frase, alResponder, aleatorio) => crearEjercicio(ejercicioOrdenar(frase), alResponder, aleatorio),
  completar: (frase, alResponder, aleatorio) => crearEjercicio(ejercicioCompletar(frase), alResponder, aleatorio),
  dialogo: (frase, alResponder, aleatorio) => {
    const e = crearEjercicio(ejercicioDialogo(frase), alResponder, aleatorio);
    return { elemento: crear('div', {}, crear('p', { clase: 'nota' }, 'Alguien te dice esto. ¿Qué contestas?'), e.elemento), enfocar: e.enfocar };
  }
};

export const vistaPractica = {
  titulo: 'Practicar frases',
  render(contenedor, { modo, grupo }) {
    let activa = true;
    const atras = () => volver(RUTA_LISTA, 'Frases de trabajo');
    if (!MODOS[modo]) {
      contenedor.append(atras(), crear('p', {}, 'Ese modo de práctica no existe.'));
      return null;
    }
    contenedor.append(atras(), crear('p', { clase: 'nota' }, 'Cargando…'));

    const iniciar = (situaciones, favoritas) => {
      const aleatorio = generador(nuevaSemilla());
      const candidatas = frasesDelGrupo(situaciones, grupo, favoritas);
      if (!candidatas.length) {
        contenedor.replaceChildren(atras(), crear('section', { clase: 'tarjeta' },
          crear('h2', {}, 'No hay frases para practicar'),
          crear('p', {}, grupo === 'favoritas' ? 'Todavía no marcas frases favoritas: toca la estrella de una frase.' : 'Elige otra situación.')));
        return;
      }
      const elegidas = ordenMezclado(candidatas.length, aleatorio).map((i) => candidatas[i]).slice(0, FRASES_POR_SESION);
      const porId = new Map(elegidas.map((f) => [f.id, f]));
      let sesion = crearSesion(elegidas.map((f) => f.id));
      let primerasBien = 0;
      bloquearRecarga(MOTIVO_BLOQUEO);

      const contador = crear('p', { clase: 'nota', 'aria-live': 'polite' });
      const zona = crear('section', { clase: 'tarjeta tarjeta-repaso tarjeta-ejercicio', dataset: { modo } });
      const siguiente = crear('button', { type: 'button', clase: 'boton boton-ancho', hidden: true }, 'Siguiente');

      const terminar = () => {
        desbloquearRecarga(MOTIVO_BLOQUEO);
        reemplazar(contenedor,
          atras(),
          crear('section', { clase: 'tarjeta marcador', tabindex: '-1' },
            crear('h2', {}, 'Sesión terminada'),
            crear('p', { clase: 'marcador-numero' }, `${primerasBien} de ${elegidas.length}`),
            crear('p', {}, modo === 'repetir' ? 'frases que te salieron bien al primer intento.' : 'correctas al primer intento.'),
            crear('p', { clase: 'nota' }, `Practicaste ${elegidas.length} frases: ya cuentan en tu actividad de hoy.`)
          ),
          crear('div', { clase: 'acciones' },
            crear('button', { type: 'button', clase: 'boton', onclick: () => iniciar(situaciones, favoritas) }, 'Otra sesión'),
            crear('a', { href: RUTA_LISTA, clase: 'boton boton-secundario' }, 'Volver a frases')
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
        const frase = porId.get(actualDeSesion(sesion));
        const pendientes = sesion.cola.length;
        contador.textContent = `${MODOS[modo].titulo} · ${pendientes === 1 ? 'última frase' : `quedan ${pendientes}`}`;
        siguiente.hidden = true;
        const ejercicio = CREADORES[modo](frase, (acierto) => {
          const r = responderEnSesion(sesion, acierto);
          sesion = r.sesion;
          if (r.primera) {
            if (acierto) primerasBien += 1;
            registrarFrase().catch((e) => console.error('No se guardó la actividad', e));
          }
          siguiente.hidden = false;
          siguiente.focus();
        }, aleatorio);
        zona.replaceChildren(ejercicio.elemento);
        ejercicio.enfocar();
      };

      siguiente.addEventListener('click', mostrarActual);
      contenedor.replaceChildren(atras(), contador, zona, siguiente);
      mostrarActual();
    };

    Promise.all([cargarFrases(), leerFavoritas().catch(() => [])])
      .then(([situaciones, favoritas]) => { if (activa) iniciar(situaciones, favoritas); })
      .catch((error) => { if (activa) errorDeCarga(contenedor, error, atras()); });

    return () => {
      activa = false;
      desbloquearRecarga(MOTIVO_BLOQUEO);
    };
  }
};
