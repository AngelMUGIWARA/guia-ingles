// Progreso (Fase 8): racha, promedio por tipo de pregunta, nivel (RN-07),
// verbos dominados (RN-09), práctica tipo TOEFL y respaldo (RN-13).
// Todo sale de IndexedDB en el momento: coincide con los intentos guardados.

import { crear, reemplazar, volver, agregar } from './comun.js';
import { enlace } from '../router.js';
import { obtenerTodos } from '../db-helper.js';
import { cargarIndice, cargarVerbos } from '../contenido.js';
import { cargarAjustes } from '../preferencias.js';
import { leerResultadosToefl } from '../estudio.js';
import { fechaLocal, calcularRacha, diaCuenta } from '../logica/fechas.js';
import { sugerirLectura } from '../logica/quiz.js';
import {
  TIPOS_PREGUNTA, TAREA_PARECIDA, MINIMO_RESPUESTAS, LECTURAS_PARA_SUBIR, PROMEDIO_PARA_SUBIR,
  promedioPorTipo, tipoParaPracticar, resumenIntentos, estadoNivel, nivelActual, resumenVerbos, ultimosDias, necesitaRespaldo
} from '../logica/progreso.js';
import { TAREAS, promediosToefl } from '../logica/toefl.js';
import { avisoRespaldo } from './aviso-respaldo.js';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const nombreDia = (fecha) => new Date(fecha + 'T12:00:00').toLocaleDateString('es', { weekday: 'narrow' });

const barra = (pct) => crear('span', { clase: 'barra', 'aria-hidden': 'true' },
  crear('span', { clase: 'barra-relleno', style: `width: ${pct || 0}%` }));

const seccionRacha = (actividad, hoy) => {
  const racha = calcularRacha(actividad, hoy);
  const dias = ultimosDias(actividad, hoy, diaCuenta, 14);
  return crear('section', { clase: 'tarjeta' },
    crear('h2', {}, 'Racha'),
    crear('p', { clase: 'cifras' },
      crear('span', {}, crear('strong', { dataset: { cifra: 'racha' } }, String(racha.actual)), ' ', racha.actual === 1 ? 'día seguido' : 'días seguidos'),
      crear('span', {}, 'Mejor racha: ', crear('strong', {}, plural(racha.mejor, 'día', 'días')))),
    crear('ol', { clase: 'calendario', 'aria-label': 'Últimos 14 días' },
      dias.map((d) => crear('li', {
        clase: d.cuenta ? 'dia-cuenta' : d.actividad ? 'dia-poco' : '',
        title: d.fecha,
        'aria-label': `${d.fecha}: ${d.cuenta ? 'cuenta para la racha' : d.actividad ? 'estudiaste un poco' : 'sin estudio'}`
      }, nombreDia(d.fecha)))),
    crear('p', { clase: 'nota' }, racha.hoyCuenta
      ? 'Hoy ya cuenta. '
      : 'Hoy todavía no cuenta. ', 'Un día cuenta al terminar un quiz o repasar 10 tarjetas.')
  );
};

const seccionTipos = (intentos, indice) => {
  const resumen = resumenIntentos(intentos);
  const promedios = promedioPorTipo(intentos);
  const practicar = tipoParaPracticar(promedios);
  const filas = Object.entries(TIPOS_PREGUNTA).map(([tipo, info]) => {
    const x = promedios[tipo];
    return crear('tr', { dataset: { tipo }, clase: practicar && practicar.tipo === tipo ? 'fila-destacada' : null },
      crear('th', { scope: 'row' }, info.nombre),
      crear('td', {}, x.total ? `${x.aciertos}/${x.total}` : '—'),
      crear('td', { clase: 'celda-barra' }, x.total ? [barra(x.porcentaje), ` ${x.porcentaje} %`] : 'sin datos'));
  });
  let recomendacion;
  if (practicar) {
    const info = TIPOS_PREGUNTA[practicar.tipo];
    const tarea = TAREAS[TAREA_PARECIDA[practicar.tipo]];
    const lectura = sugerirLectura(indice, intentos);
    recomendacion = crear('div', { clase: 'recomendacion', dataset: { tipo: practicar.tipo } },
      crear('h3', {}, `Conviene practicar: ${info.nombre} (${practicar.porcentaje} %)`),
      crear('p', {}, info.consejo),
      crear('div', { clase: 'acciones' },
        practicar.tipo === 'gramatica'
          ? crear('a', { href: '#/practica/gramatica', clase: 'boton' }, 'Consejos de estructura')
          : lectura ? crear('a', { href: enlace('lecturas', lectura.id), clase: 'boton' }, 'Hacer una lectura') : null,
        crear('a', { href: enlace('practica', 'toefl', TAREA_PARECIDA[practicar.tipo]), clase: 'boton boton-secundario' }, tarea.titulo)));
  } else {
    recomendacion = crear('p', { clase: 'nota recomendacion' },
      `Cuando tengas al menos ${MINIMO_RESPUESTAS} respuestas de un tipo, aquí verás cuál conviene practicar. Haz un par de lecturas con su quiz.`);
  }
  return crear('section', { clase: 'tarjeta' },
    crear('h2', {}, 'Quizzes por tipo de pregunta'),
    crear('p', {},
      crear('strong', { dataset: { cifra: 'quizzes' } }, String(resumen.quizzes)), resumen.quizzes === 1 ? ' quiz' : ' quizzes',
      ' de ', crear('strong', { dataset: { cifra: 'lecturas' } }, String(resumen.lecturas)), resumen.lecturas === 1 ? ' lectura' : ' lecturas',
      resumen.total ? [' · promedio ', crear('strong', { dataset: { cifra: 'promedio' } }, `${resumen.porcentaje} %`)] : null),
    crear('table', { clase: 'tabla-tipos' },
      crear('thead', {}, crear('tr', {}, crear('th', { scope: 'col' }, 'Tipo'), crear('th', { scope: 'col' }, 'Aciertos'), crear('th', { scope: 'col' }, '%'))),
      crear('tbody', {}, filas)),
    crear('p', { clase: 'nota' }, 'Cuenta todas las respuestas de todos tus intentos.'),
    recomendacion
  );
};

const seccionNivel = (intentos, indice) => {
  const nivel = nivelActual(intentos);
  const e = estadoNivel(intentos, nivel);
  const haySiguiente = e.siguiente && indice.some((l) => l.nivel === e.siguiente);
  let mensaje;
  if (e.sugerirSubir) {
    mensaje = crear('p', { clase: 'exito' }, `¡Listo para ${e.siguiente}! `,
      haySiguiente ? crear('a', { href: '#/lecturas' }, `Prueba una lectura ${e.siguiente}`) : `Las lecturas ${e.siguiente} llegan en la siguiente entrega.`,
      ' Es una sugerencia: puedes seguir con cualquier nivel.');
  } else if (e.faltan > 0) {
    mensaje = crear('p', {}, `Te ${e.faltan === 1 ? 'falta' : 'faltan'} ${plural(e.faltan, 'lectura nueva', 'lecturas nuevas')} de ${nivel} para que la app pueda sugerir el siguiente nivel.`);
  } else {
    mensaje = crear('p', {}, `Tu promedio está por debajo de ${PROMEDIO_PARA_SUBIR} %. Repasa tus tarjetas y prueba lecturas nuevas: cuenta el primer intento de cada una.`);
  }
  return crear('section', { clase: 'tarjeta', dataset: { nivel } },
    crear('h2', {}, `Nivel ${nivel}`),
    crear('p', {}, 'Primer intento en ', crear('strong', { dataset: { cifra: 'lecturas-nivel' } }, String(e.lecturas)),
      ` de ${LECTURAS_PARA_SUBIR} lecturas`,
      e.promedio !== null ? [' · promedio ', crear('strong', { dataset: { cifra: 'promedio-nivel' } }, `${e.promedio} %`)] : null,
      ` (meta: ${PROMEDIO_PARA_SUBIR} %).`),
    barra(Math.min(100, (e.lecturas / LECTURAS_PARA_SUBIR) * 100)),
    mensaje,
    crear('p', { clase: 'nota' }, 'Los artículos de Explorar y la práctica tipo TOEFL no cuentan para el nivel.')
  );
};

const seccionVerbos = (tarjetas, irregulares) => {
  const v = resumenVerbos(tarjetas, irregulares);
  return crear('section', { clase: 'tarjeta' },
    crear('h2', {}, 'Verbos irregulares'),
    crear('p', {}, crear('strong', { dataset: { cifra: 'dominados' } }, String(v.dominados)), ` de ${v.total} dominados · ${v.enRepaso} en repaso`),
    v.mazos.map((m) => crear('p', { clase: 'fila-barra' },
      crear('span', {}, `Mazo ${m.mazo}: ${m.dominados}/${m.total}`), barra((m.dominados / (m.total || 1)) * 100))),
    crear('p', { clase: 'nota' }, 'Dominado: llegó a la caja 5 y lo escribiste bien con sus dos formas.'),
    crear('div', { clase: 'acciones' }, crear('a', { href: '#/verbos', clase: 'boton boton-secundario' }, 'Ir a verbos'))
  );
};

const seccionToefl = (resultados, actividad) => {
  const p = promediosToefl(resultados);
  const frases = actividad.reduce((s, r) => s + (r.frases || 0), 0);
  const gramatica = actividad.reduce((s, r) => s + (r.gramatica || 0), 0);
  return crear('section', { clase: 'tarjeta' },
    crear('h2', {}, 'Práctica'),
    crear('table', { clase: 'tabla-tipos' },
      crear('tbody', {}, Object.entries(TAREAS).map(([id, t]) => crear('tr', { dataset: { tarea: id } },
        crear('th', { scope: 'row', lang: 'en' }, t.nombre),
        crear('td', {}, p[id].total ? `${p[id].aciertos}/${p[id].total}` : '—'),
        crear('td', { clase: 'celda-barra' }, p[id].total ? [barra(p[id].porcentaje), ` ${p[id].porcentaje} %`] : 'sin datos'))))),
    crear('p', {}, `Ejercicios de gramática: ${gramatica} · frases de trabajo: ${frases}.`),
    crear('div', { clase: 'acciones' }, crear('a', { href: '#/practica/toefl', clase: 'boton boton-secundario' }, 'Práctica tipo TOEFL'))
  );
};

export const vista = {
  titulo: 'Progreso',
  render(contenedor) {
    let activa = true;
    contenedor.append(volver('#/mas', 'Más'), crear('p', { clase: 'nota' }, 'Cargando…'));
    Promise.all([
      obtenerTodos('intentos'), obtenerTodos('tarjetas'), obtenerTodos('actividad'),
      cargarIndice(), cargarVerbos(), cargarAjustes(), leerResultadosToefl().catch(() => ({}))
    ]).then(([intentos, tarjetas, actividad, indice, verbos, ajustes, toefl]) => {
      if (!activa) return;
      const hoy = fechaLocal();
      const ordenados = intentos.slice().sort((a, b) => a.id - b.id);
      const respaldo = necesitaRespaldo(actividad, ajustes.ultimoRespaldo, hoy);
      reemplazar(contenedor,
        volver('#/mas', 'Más'),
        respaldo ? avisoRespaldo(respaldo, hoy, () => null, false) : null,
        seccionRacha(actividad, hoy),
        seccionTipos(ordenados, indice),
        seccionNivel(ordenados, indice),
        seccionVerbos(tarjetas, verbos.irregulares),
        seccionToefl(toefl, actividad)
      );
      agregar(contenedor, crear('p', { clase: 'nota' },
        ajustes.ultimoRespaldo ? `Último respaldo: ${ajustes.ultimoRespaldo}. ` : 'Aún no exportas un respaldo. ',
        crear('a', { href: '#/mas/ajustes' }, 'Respaldo en Ajustes')));
    }).catch((error) => {
      console.error(error);
      if (activa) reemplazar(contenedor, volver('#/mas', 'Más'), crear('p', { clase: 'error' }, 'No se pudo cargar tu progreso.'));
    });
    return () => { activa = false; };
  }
};
