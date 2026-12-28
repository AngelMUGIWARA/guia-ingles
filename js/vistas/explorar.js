// Explorar: artículos de Simple English Wikipedia con diccionario al tocar una palabra.
// Todo el texto de internet entra con textContent (crear() nunca usa innerHTML).
// RN-14: se muestran fuente y licencia, y se avisa que el nivel no está controlado.

import { crear, reemplazar, volver } from './comun.js';
import { enlace } from '../router.js';
import { cargarExplorar } from '../contenido.js';
import { buscarArticulo, definir, mensajeDeError } from '../api-helper.js';
import { leerGuardados, leerGuardado, guardarArticulo, quitarArticulo, agregarPalabraAlRepaso } from '../estudio.js';
import {
  TEMAS_EXPLORAR, FUENTE_WIKIPEDIA, FUENTE_DICCIONARIO, urlArticuloWeb, dividirArticulo, trozosDeTexto,
  oracionConPalabra, generarQuiz
} from '../logica/explorar.js';
import { generador, nuevaSemilla, ordenMezclado } from '../logica/quiz.js';
import { botonAudio } from './tarjeta-verbo.js';

const hrefArticulo = (titulo) => enlace('mas', 'explorar', 'a', titulo);

const AVISO_NIVEL = 'Texto de internet: su nivel de inglés no está controlado y puede ser más difícil que las lecturas de la app. No cuenta para tu sugerencia de nivel.';

const enlaceExterno = (href, texto) => crear('a', { href, target: '_blank', rel: 'noopener noreferrer' }, texto);

// Aviso que cambia con la conexión. Devuelve { elemento, quitar }.
const avisoConexion = (texto) => {
  const aviso = crear('p', { clase: 'aviso', role: 'status' }, texto);
  const actualizar = () => { aviso.hidden = navigator.onLine !== false; };
  actualizar();
  window.addEventListener('online', actualizar);
  window.addEventListener('offline', actualizar);
  return {
    elemento: aviso,
    quitar: () => {
      window.removeEventListener('online', actualizar);
      window.removeEventListener('offline', actualizar);
    }
  };
};

// ---------- lista ----------

const itemArticulo = (titulo, detalle, guardado) => crear('li', {},
  crear('a', { href: hrefArticulo(titulo) },
    crear('span', { lang: 'en' }, titulo),
    crear('small', {}, detalle, guardado ? crear('span', { clase: 'etiqueta etiqueta-guardado' }, 'Guardado') : null)
  )
);

export const vista = {
  titulo: 'Explorar',
  render(contenedor) {
    let activa = true;
    const conexion = avisoConexion('Sin conexión: puedes abrir los artículos guardados. Los demás necesitan internet.');
    contenedor.replaceChildren(volver('#/mas', 'Más'), crear('p', {}, 'Cargando…'));
    Promise.all([cargarExplorar(), leerGuardados().catch(() => [])]).then(([lista, guardados]) => {
      if (!activa) return;
      const titulosGuardados = new Set(guardados.map((g) => g.titulo));
      const secciones = Object.entries(TEMAS_EXPLORAR).map(([tema, nombre]) => crear('section', {},
        crear('h2', {}, nombre),
        crear('ul', { clase: 'lista-menu' },
          lista.filter((a) => a.tema === tema).map((a) => itemArticulo(a.titulo, a.es, titulosGuardados.has(a.titulo))))
      ));
      reemplazar(contenedor,
        volver('#/mas', 'Más'),
        crear('p', {}, 'Artículos de ', crear('span', { lang: 'en' }, FUENTE_WIKIPEDIA.nombre),
          '. Toca cualquier palabra para ver su significado y agregarla al repaso.'),
        crear('p', { clase: 'nota' }, AVISO_NIVEL),
        conexion.elemento,
        guardados.length ? crear('section', {},
          crear('h2', {}, `Guardados (${guardados.length})`),
          crear('ul', { clase: 'lista-menu' }, guardados.map((g) => itemArticulo(g.titulo, 'Disponible sin conexión', false)))
        ) : null,
        secciones
      );
    }).catch((error) => {
      console.error(error);
      if (activa) reemplazar(contenedor, volver('#/mas', 'Más'), crear('p', { clase: 'error' }, 'No se pudo cargar la lista de artículos.'));
    });
    return () => {
      activa = false;
      conexion.quitar();
    };
  }
};

// ---------- diccionario ----------

// Panel inferior con el significado de la palabra tocada. Devuelve { elemento, abrir, cerrar }.
const crearPanelPalabra = (tituloArticulo) => {
  const cuerpo = crear('div', { clase: 'panel-palabra-cuerpo', 'aria-live': 'polite' });
  const cerrarBoton = crear('button', { type: 'button', clase: 'boton-icono', 'aria-label': 'Cerrar' }, '×');
  const titulo = crear('strong', { lang: 'en', clase: 'panel-palabra-titulo' });
  const zonaAudio = crear('span');
  const elemento = crear('div', { clase: 'panel-palabra', role: 'dialog', 'aria-label': 'Diccionario', hidden: true },
    crear('div', { clase: 'panel-palabra-cabecera' }, titulo, zonaAudio, cerrarBoton),
    cuerpo
  );
  let turno = 0;
  let origen = null;

  const cerrar = () => {
    turno += 1;
    elemento.hidden = true;
    if (origen) origen.classList.remove('palabra-activa');
    origen = null;
  };
  cerrarBoton.addEventListener('click', cerrar);

  // Que la palabra tocada no quede debajo del panel.
  const mantenerVisible = () => {
    if (!origen || elemento.hidden) return;
    const tapa = origen.getBoundingClientRect().bottom - elemento.getBoundingClientRect().top + 12;
    if (tapa > 0) window.scrollBy({ top: tapa, behavior: 'smooth' });
  };

  const creditos = () => crear('p', { clase: 'nota creditos' },
    'Definiciones de ', enlaceExterno(FUENTE_DICCIONARIO.urlDatos, FUENTE_DICCIONARIO.datos),
    ' (CC BY-SA 4.0) vía ', enlaceExterno(FUENTE_DICCIONARIO.url, FUENTE_DICCIONARIO.nombre), '.');

  const mostrarEntrada = (entrada, oracion) => {
    const primera = entrada.acepciones[0] || null;
    const agregarBoton = crear('button', { type: 'button', clase: 'boton' }, 'Agregar al repaso');
    agregarBoton.addEventListener('click', () => {
      agregarBoton.disabled = true;
      agregarPalabraAlRepaso({
        palabra: entrada.palabra,
        tipo: primera ? primera.tipo : '',
        definicion: primera ? primera.definicion : '',
        traduccion: entrada.traducciones.slice(0, 3).join(', '),
        oracion,
        articulo: tituloArticulo
      }).then((creada) => {
        agregarBoton.textContent = creada ? '✓ Agregada al repaso' : 'Ya estaba en tu repaso';
      }).catch((e) => {
        console.error(e);
        agregarBoton.disabled = false;
        agregarBoton.textContent = 'No se pudo guardar; intenta otra vez';
      });
    });
    reemplazar(cuerpo,
      entrada.forma ? crear('p', { clase: 'nota' }, crear('span', { lang: 'en' }, `${entrada.forma}: ${entrada.explicacionForma}`)) : null,
      entrada.ipa ? crear('p', { clase: 'ipa' }, entrada.ipa) : null,
      entrada.acepciones.length ? crear('ol', { clase: 'acepciones', lang: 'en' },
        entrada.acepciones.map((a) => crear('li', {}, a.tipo ? crear('em', {}, a.tipo + ' ') : null, a.definicion))) : null,
      crear('p', {}, entrada.traducciones.length
        ? ['En español: ', crear('strong', {}, entrada.traducciones.join(', '))]
        : 'El diccionario no trae traducción al español para esta palabra.'),
      primera ? agregarBoton : null,
      creditos()
    );
  };

  const abrir = (span, palabra, oracion) => {
    turno += 1;
    const miTurno = turno;
    if (origen) origen.classList.remove('palabra-activa');
    origen = span;
    span.classList.add('palabra-activa');
    titulo.textContent = palabra;
    reemplazar(zonaAudio, botonAudio(palabra, `Escuchar ${palabra}`));
    reemplazar(cuerpo, crear('p', { clase: 'nota' }, 'Buscando…'));
    elemento.hidden = false;
    definir(palabra)
      .then((entrada) => {
        if (miTurno !== turno) return;
        mostrarEntrada(entrada, oracion);
        mantenerVisible();
      })
      .catch((error) => {
        if (miTurno !== turno) return;
        const texto = error.motivo === 'no-existe'
          ? `El diccionario no tiene «${palabra}».`
          : error.motivo === 'sin-conexion'
            ? 'Sin conexión: el diccionario necesita internet. Las palabras que ya buscaste antes sí se ven.'
            : mensajeDeError(error);
        reemplazar(cuerpo, crear('p', { clase: 'nota' }, texto));
        mantenerVisible();
      });
    mantenerVisible();
  };

  return { elemento, abrir, cerrar };
};

// ---------- mini quiz ----------

const miniQuiz = (texto) => {
  const preguntas = generarQuiz(texto, generador(nuevaSemilla()));
  if (!preguntas.length) return null;
  let respondidas = 0;
  let aciertos = 0;
  const marcador = crear('p', { clase: 'nota', 'aria-live': 'polite' });
  const actualizar = () => {
    marcador.textContent = respondidas === preguntas.length
      ? `Resultado: ${aciertos} de ${preguntas.length}.`
      : `Aciertos: ${aciertos} de ${respondidas} (${preguntas.length - respondidas} por responder).`;
  };
  actualizar();
  const aleatorio = generador(nuevaSemilla());
  const bloques = preguntas.map((p, n) => {
    const orden = ordenMezclado(p.opciones.length, aleatorio);
    const lista = crear('div', { clase: 'opciones-repaso' });
    const resultado = crear('div', { 'aria-live': 'polite' });
    orden.forEach((i) => {
      const opcion = p.opciones[i];
      const boton = crear('button', { type: 'button', clase: 'opcion opcion-boton', lang: 'en' }, opcion);
      boton.addEventListener('click', () => {
        const acierto = opcion === p.correcta;
        lista.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        boton.classList.add(acierto ? 'opcion-bien' : 'opcion-mal');
        if (!acierto) [...lista.children].find((b) => b.textContent === p.correcta).classList.add('opcion-bien');
        respondidas += 1;
        if (acierto) aciertos += 1;
        reemplazar(resultado, crear('p', { clase: acierto ? 'exito' : 'error' },
          acierto ? '✓ Correcto' : ['✗ Era ', crear('strong', { lang: 'en' }, p.correcta)]));
        actualizar();
      });
      lista.append(boton);
    });
    return crear('div', { clase: 'pregunta-quiz' },
      crear('p', { clase: 'nota' }, `Pregunta ${n + 1}`),
      crear('p', { clase: 'pregunta-texto', lang: 'en' }, p.oracion),
      lista,
      resultado
    );
  });
  return crear('section', { clase: 'tarjeta mini-quiz' },
    crear('h2', {}, 'Mini quiz'),
    crear('span', { clase: 'etiqueta' }, 'Generado automáticamente'),
    crear('p', { clase: 'nota' }, 'La app quitó una palabra de algunas oraciones del artículo. Elige la que falta. Puede tener errores y no se guarda.'),
    bloques,
    marcador
  );
};

// ---------- artículo ----------

const cuerpoArticulo = (texto, panel) => {
  const bloques = dividirArticulo(texto);
  const elemento = crear('div', { clase: 'texto articulo', lang: 'en' },
    bloques.map((b) => {
      if (b.tipo === 'titulo') return crear(b.nivel <= 2 ? 'h2' : 'h3', {}, b.texto);
      return crear('p', { clase: 'texto-lectura' },
        trozosDeTexto(b.texto).map((t) => (t.palabra ? crear('span', { clase: 'palabra' }, t.palabra) : t.texto)));
    })
  );
  // Un solo escuchador para todas las palabras.
  elemento.addEventListener('click', (e) => {
    const span = e.target.closest('.palabra');
    if (!span) return;
    panel.abrir(span, span.textContent, oracionConPalabra(span.parentElement.textContent, span.textContent));
  });
  return elemento;
};

const botonGuardar = (articulo, guardadoInicial) => {
  let guardado = guardadoInicial;
  const boton = crear('button', { type: 'button', clase: 'boton boton-secundario' });
  const estado = crear('span', { clase: 'nota', role: 'status' });
  const pintar = () => {
    boton.textContent = guardado ? 'Quitar de guardados' : 'Guardar para leer sin conexión';
    boton.setAttribute('aria-pressed', String(guardado));
  };
  pintar();
  boton.addEventListener('click', () => {
    boton.disabled = true;
    (guardado ? quitarArticulo(articulo.titulo) : guardarArticulo(articulo))
      .then(() => {
        guardado = !guardado;
        estado.textContent = guardado ? ' ✓ Guardado: ya puedes leerlo sin conexión.' : ' Se quitó de guardados.';
        pintar();
      })
      .catch((e) => {
        console.error(e);
        estado.textContent = ' No se pudo guardar.';
      })
      .finally(() => { boton.disabled = false; });
  });
  return crear('div', { clase: 'acciones' }, boton, estado);
};

export const vistaArticulo = {
  titulo: 'Explorar',
  render(contenedor, { titulo }) {
    let activa = true;
    const panel = crearPanelPalabra(titulo);
    const atras = volver('#/mas/explorar', 'Explorar');

    const pintar = (articulo, guardado) => {
      const fecha = guardado && guardado.fecha ? new Date(guardado.fecha).toLocaleDateString('es') : null;
      reemplazar(contenedor,
        atras,
        crear('h1', { lang: 'en' }, articulo.titulo),
        crear('p', { clase: 'aviso aviso-externo' }, AVISO_NIVEL),
        crear('p', { clase: 'nota creditos' },
          'Fuente: «', enlaceExterno(articulo.url || urlArticuloWeb(articulo.titulo), articulo.titulo), '», ',
          FUENTE_WIKIPEDIA.nombre, '. Licencia ', enlaceExterno(FUENTE_WIKIPEDIA.urlLicencia, FUENTE_WIKIPEDIA.licencia),
          '. Se quitaron las referencias y las listas de enlaces.',
          fecha ? ` Guardado el ${fecha}.` : null),
        botonGuardar(articulo, Boolean(guardado)),
        cuerpoArticulo(articulo.texto, panel),
        miniQuiz(articulo.texto),
        panel.elemento
      );
    };

    const mostrarError = (error) => {
      const reintentar = crear('button', { type: 'button', clase: 'boton' }, 'Reintentar');
      reintentar.addEventListener('click', cargar);
      const sinRed = error.motivo === 'sin-conexion';
      reemplazar(contenedor,
        atras,
        crear('h1', { lang: 'en' }, titulo),
        crear('section', { clase: 'tarjeta' },
          crear('h2', {}, sinRed ? 'Sin conexión' : error.motivo === 'no-existe' ? 'Artículo no encontrado' : 'No se pudo abrir'),
          crear('p', {}, sinRed
            ? 'Este artículo no está guardado y no hay internet. Cuando tengas conexión, ábrelo y toca «Guardar para leer sin conexión».'
            : mensajeDeError(error)),
          crear('p', {}, 'Las lecturas, los verbos, la práctica y tus artículos guardados funcionan sin internet.'),
          crear('div', { clase: 'acciones' }, reintentar, crear('a', { href: '#/mas/explorar', clase: 'boton boton-secundario' }, 'Ver guardados'))
        )
      );
    };

    // Primero lo guardado (funciona sin conexión); si no está, la API.
    function cargar() {
      reemplazar(contenedor, atras, crear('h1', { lang: 'en' }, titulo), crear('p', { clase: 'nota' }, 'Cargando el artículo…'));
      leerGuardado(titulo).catch(() => null).then((guardado) => {
        if (!activa) return null;
        if (guardado) {
          pintar(guardado, guardado);
          return null;
        }
        return buscarArticulo(titulo).then((articulo) => {
          if (activa) pintar(articulo, null);
        });
      }).catch((error) => {
        if (activa) mostrarError(error);
      });
    }
    cargar();

    const alTeclear = (e) => {
      if (e.key === 'Escape') panel.cerrar();
    };
    document.addEventListener('keydown', alTeclear);
    return () => {
      activa = false;
      panel.cerrar();
      document.removeEventListener('keydown', alTeclear);
    };
  }
};
