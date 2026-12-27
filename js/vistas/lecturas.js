import { crear, agregar, volver } from './comun.js';
import { cargarIndice, cargarLectura, TEMAS, NIVELES } from '../contenido.js';
import { datosDeHoy } from '../estudio.js';
import { resumenPorLectura } from '../logica/quiz.js';
import { crearTextoLectura } from './texto-lectura.js';
import { enlace } from '../router.js';

// Los filtros se recuerdan mientras la app está abierta.
const filtros = { tema: 'todos', nivel: 'todos' };

const errorDeCarga = (contenedor, error) => {
  console.error(error);
  contenedor.replaceChildren(
    crear('p', { clase: 'error' }, 'No se pudo cargar el contenido.'),
    crear('p', { clase: 'nota' }, 'Si es tu primera visita, abre la app con internet una vez para guardarla en el teléfono.')
  );
};

const etiquetaResultado = (resumen, borrador) => {
  if (borrador) return crear('span', { clase: 'etiqueta etiqueta-curso' }, 'Quiz a medias');
  if (resumen) return crear('span', { clase: 'etiqueta' }, `Mejor: ${resumen.aciertos}/${resumen.total} (${resumen.porcentaje} %)`);
  return crear('span', { clase: 'etiqueta etiqueta-nueva' }, 'Nueva');
};

const grupoFiltro = (nombre, leyenda, opciones, alCambiar) => crear('fieldset', { clase: 'opciones-segmento filtro' },
  crear('legend', { clase: 'visualmente-oculto' }, leyenda),
  Object.entries(opciones).map(([valor, texto]) => crear('label', {},
    crear('input', {
      type: 'radio', name: nombre, value: valor, checked: filtros[nombre] === valor, clase: 'visualmente-oculto',
      onchange: () => { filtros[nombre] = valor; alCambiar(); }
    }),
    texto
  ))
);

// ---------- lista ----------

export const vista = {
  titulo: 'Lecturas',
  render(contenedor) {
    contenedor.append(crear('p', { clase: 'nota' }, 'Cargando…'));
    Promise.all([cargarIndice(), datosDeHoy().catch(() => ({ intentos: [], borradores: [] }))])
      .then(([indice, datos]) => {
        const resumen = resumenPorLectura(datos.intentos);
        const enCurso = new Set(datos.borradores.map((b) => b.lecturaId));
        const lista = crear('ul', { clase: 'lista-lecturas' });
        const conteo = crear('p', { clase: 'nota', role: 'status' });

        const pintarLista = () => {
          const visibles = indice.filter((l) => (filtros.tema === 'todos' || l.tema === filtros.tema)
            && (filtros.nivel === 'todos' || l.nivel === filtros.nivel));
          conteo.textContent = visibles.length === 1 ? '1 lectura' : `${visibles.length} lecturas`;
          lista.replaceChildren(...visibles.map((l) => crear('li', {},
            crear('a', { href: enlace('lecturas', l.id), clase: 'item-lectura' },
              crear('span', { clase: 'item-titulo', lang: 'en' }, l.titulo),
              crear('span', { clase: 'item-meta' }, `${TEMAS[l.tema]} · ${l.nivel} · ${l.minutos} min`),
              etiquetaResultado(resumen[l.id], enCurso.has(l.id))
            )
          )));
          if (!visibles.length) {
            lista.append(crear('li', { clase: 'nota' }, 'Todavía no hay lecturas con estos filtros.'));
          }
        };

        contenedor.replaceChildren(
          grupoFiltro('tema', 'Tema', Object.assign({ todos: 'Todos' }, TEMAS), pintarLista),
          grupoFiltro('nivel', 'Nivel', Object.assign({ todos: 'Todos' }, Object.fromEntries(NIVELES.map((n) => [n, n]))), pintarLista),
          conteo,
          lista
        );
        pintarLista();
      })
      .catch((error) => errorDeCarga(contenedor, error));
  }
};

// ---------- una lectura ----------

export const vistaLectura = {
  titulo: 'Lectura',
  render(contenedor, { id }) {
    let quitarTexto = null;
    let activa = true;
    contenedor.append(volver('#/lecturas', 'Lecturas'), crear('p', { clase: 'nota' }, 'Cargando…'));

    Promise.all([cargarLectura(id), datosDeHoy().catch(() => ({ intentos: [], borradores: [] }))])
      .then(([lectura, datos]) => {
        if (!activa) return;
        const resumen = resumenPorLectura(datos.intentos.filter((i) => i.lecturaId === id))[id];
        const borrador = datos.borradores.find((b) => b.lecturaId === id);
        const texto = crearTextoLectura(lectura);
        quitarTexto = texto.quitar;

        const respondidas = borrador ? Object.keys(borrador.respuestas).length : 0;
        contenedor.replaceChildren();
        agregar(contenedor,
          volver('#/lecturas', 'Lecturas'),
          crear('header', { clase: 'cabecera-lectura' },
            crear('h2', { lang: 'en' }, lectura.titulo),
            crear('p', { clase: 'item-meta' }, `${TEMAS[lectura.tema]} · ${lectura.nivel} · ${lectura.minutos} min · ${lectura.enfoqueGramatical}`),
            resumen ? crear('p', { clase: 'nota' }, `Tu mejor resultado: ${resumen.aciertos}/${resumen.total} (${resumen.porcentaje} %) en ${resumen.intentos} ${resumen.intentos === 1 ? 'intento' : 'intentos'}.`) : null
          ),
          crear('p', { clase: 'nota' }, 'Toca las palabras subrayadas para ver su significado.'),
          texto.elemento,
          lectura.glosario && lectura.glosario.length ? crear('section', { clase: 'tarjeta glosario' },
            crear('h3', {}, 'Glosario'),
            crear('dl', {}, lectura.glosario.map((g) => [crear('dt', { lang: 'en' }, g.palabra), crear('dd', {}, g.significado)]))
          ) : null,
          crear('div', { clase: 'acciones acciones-final' },
            crear('a', { href: enlace('lecturas', id, 'quiz'), clase: 'boton' },
              borrador ? `Continuar quiz (${respondidas} de ${lectura.preguntas.length})` : `Empezar quiz (${lectura.preguntas.length} preguntas)`)
          )
        );
      })
      .catch((error) => {
        if (activa) errorDeCarga(contenedor, error);
      });

    return () => {
      activa = false;
      if (quitarTexto) quitarTexto();
    };
  }
};
