import { crear, menu, agregar } from './comun.js';
import { crearTarjetaInstalacion } from '../instalacion.js';
import { datosDeHoy } from '../estudio.js';
import { cargarIndice, cargarFrases, cargarGramatica, TEMAS } from '../contenido.js';
import { tarjetaFrase } from './frases.js';
import { todasLasFrases, fraseDelDia } from '../logica/frases.js';
import { cargarAjustes } from '../preferencias.js';
import { armarSesion, esNueva } from '../logica/srs.js';
import { sugerirLectura, resumenPorLectura } from '../logica/quiz.js';
import { fechaLocal, calcularRacha } from '../logica/fechas.js';
import { enlace } from '../router.js';
import {
  elegirExtra, minutosDelPlan, necesitaRespaldo, MINUTOS_POR_TARJETA, MAX_TARJETAS_PLAN, MINUTOS_QUIZ
} from '../logica/progreso.js';
import { avisoRespaldo } from './aviso-respaldo.js';

const CLAVE_INSTALACION_OCULTA = 'guia-ingles-instalacion-oculta';

const instalacionOculta = () => {
  try {
    return localStorage.getItem(CLAVE_INSTALACION_OCULTA) === 'si';
  } catch (e) {
    return false;
  }
};

const ocultarInstalacion = () => {
  try {
    localStorage.setItem(CLAVE_INSTALACION_OCULTA, 'si');
  } catch (e) { /* sin almacenamiento: se vuelve a mostrar la próxima vez */ }
};

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const tarjetaQuizAMedias = (borradores, indice) => {
  if (!borradores.length) return null;
  const ultimo = borradores.slice().sort((a, b) => (a.actualizado < b.actualizado ? 1 : -1))[0];
  const lectura = indice.find((l) => l.id === ultimo.lecturaId);
  if (!lectura) return null;
  return crear('section', { clase: 'tarjeta tarjeta-destacada' },
    crear('h2', {}, 'Continúa tu quiz'),
    crear('p', {}, crear('span', { lang: 'en' }, lectura.titulo), ` · ${plural(Object.keys(ultimo.respuestas).length, 'respuesta guardada', 'respuestas guardadas')}`),
    crear('div', { clase: 'acciones' }, crear('a', { href: enlace('lecturas', lectura.id, 'quiz'), clase: 'boton' }, 'Continuar'))
  );
};

const hecho = (texto) => crear('p', { clase: 'exito paso-hecho' }, '✓ ', texto);
const minutos = (n) => `≈ ${Math.max(1, Math.round(n))} min`;

// Paso 1: repaso (RN-05, RN-06).
const pasoRepaso = (sesion, actividadHoy) => {
  const nuevas = sesion.filter(esNueva).length;
  const repasos = sesion.length - nuevas;
  if (!sesion.length) {
    return crear('li', { clase: 'paso paso-listo', dataset: { paso: 'repaso' } },
      crear('h3', {}, 'Repaso'),
      (actividadHoy.tarjetas || 0) > 0
        ? hecho(`Repasaste ${plural(actividadHoy.tarjetas, 'tarjeta', 'tarjetas')} hoy.`)
        : crear('p', {}, 'No tienes tarjetas pendientes hoy.'),
      crear('p', { clase: 'nota' }, 'Las preguntas que falles se convierten en tarjetas de repaso.'));
  }
  const partes = [];
  if (repasos) partes.push(plural(repasos, 'repaso', 'repasos'));
  if (nuevas) partes.push(plural(nuevas, 'nueva', 'nuevas'));
  return crear('li', { clase: 'paso', dataset: { paso: 'repaso' } },
    crear('h3', {}, 'Repaso ', crear('span', { clase: 'nota' }, minutos(Math.min(sesion.length, MAX_TARJETAS_PLAN) * MINUTOS_POR_TARJETA))),
    crear('p', {}, crear('strong', {}, plural(sesion.length, 'tarjeta', 'tarjetas')), ` para hoy (${partes.join(' y ')}).`),
    crear('div', { clase: 'acciones' }, crear('a', { href: '#/hoy/repaso', clase: 'boton' }, 'Repasar')));
};

// Paso 2: una lectura con su quiz.
const pasoLectura = (sugerida, resumen, intentoDeHoy, indice) => {
  if (intentoDeHoy) {
    const hecha = indice.find((l) => l.id === intentoDeHoy.lecturaId);
    return crear('li', { clase: 'paso paso-listo', dataset: { paso: 'lectura' } },
      crear('h3', {}, 'Lectura'),
      hecho(['Hiciste ', crear('span', { lang: 'en' }, hecha ? hecha.titulo : intentoDeHoy.lecturaId), ` (${intentoDeHoy.aciertos}/${intentoDeHoy.total}).`]),
      sugerida ? crear('p', { clase: 'nota' }, '¿Quieres otra? ', crear('a', { href: enlace('lecturas', sugerida.id), lang: 'en' }, sugerida.titulo)) : null);
  }
  if (!sugerida) return null;
  const previo = resumen[sugerida.id];
  return crear('li', { clase: 'paso', dataset: { paso: 'lectura' } },
    crear('h3', {}, previo ? 'Vuelve a intentar' : 'Lectura sugerida', ' ', crear('span', { clase: 'nota' }, minutos((sugerida.minutos || 3) + MINUTOS_QUIZ))),
    crear('p', { clase: 'item-titulo', lang: 'en' }, sugerida.titulo),
    crear('p', { clase: 'item-meta' }, `${TEMAS[sugerida.tema]} · ${sugerida.nivel} · ${sugerida.minutos} min de lectura y su quiz`),
    previo ? crear('p', { clase: 'nota' }, `Tu mejor resultado fue ${previo.aciertos}/${previo.total}.`) : null,
    crear('div', { clase: 'acciones' }, crear('a', { href: enlace('lecturas', sugerida.id), clase: 'boton' }, 'Leer')));
};

// Paso 3: un consejo de estructura o una situación de frases (se alternan por día).
const pasoExtra = (extra, actividadHoy) => {
  if (!extra) return null;
  if (extra.tipo === 'consejo') {
    const c = extra.consejo;
    const listo = (actividadHoy.gramatica || 0) > 0;
    return crear('li', { clase: listo ? 'paso paso-listo' : 'paso', dataset: { paso: 'consejo' } },
      crear('h3', {}, 'Consejo de estructura ', crear('span', { clase: 'nota' }, minutos(extra.minutos))),
      crear('p', { clase: 'item-titulo' }, `${c.numero}. ${c.titulo}`),
      listo ? hecho(`Hiciste ${plural(actividadHoy.gramatica, 'ejercicio', 'ejercicios')} de gramática hoy.`)
        : crear('p', { clase: 'nota' }, extra.repasar ? 'Tienes errores pendientes de este consejo.' : c.regla),
      crear('div', { clase: 'acciones' },
        crear('a', { href: enlace('practica', 'gramatica', c.id, 'ejercicios'), clase: listo ? 'boton boton-secundario' : 'boton' }, 'Practicar'),
        crear('a', { href: enlace('practica', 'gramatica', c.id), clase: 'boton boton-secundario' }, 'Ver el consejo')));
  }
  const s = extra.situacion;
  const listo = (actividadHoy.frases || 0) > 0;
  return crear('li', { clase: listo ? 'paso paso-listo' : 'paso', dataset: { paso: 'situacion' } },
    crear('h3', {}, 'Frases de trabajo ', crear('span', { clase: 'nota' }, minutos(extra.minutos))),
    crear('p', { clase: 'item-titulo' }, s.titulo),
    listo ? hecho(`Practicaste ${plural(actividadHoy.frases, 'frase', 'frases')} hoy.`) : crear('p', { clase: 'nota' }, s.descripcion),
    crear('div', { clase: 'acciones' },
      crear('a', { href: enlace('practica', 'frases', 'practicar', 'ordenar', s.id), clase: listo ? 'boton boton-secundario' : 'boton' }, 'Practicar'),
      crear('a', { href: enlace('practica', 'frases', s.id), clase: 'boton boton-secundario' }, 'Ver las frases')));
};

const planDeHoy = (pasos, total) => {
  const visibles = pasos.filter(Boolean);
  const listos = visibles.filter((p) => p.classList.contains('paso-listo')).length;
  return crear('section', { clase: 'tarjeta plan-hoy' },
    crear('h2', {}, 'Tu plan de hoy'),
    crear('p', { clase: 'nota' }, `Unos ${total} minutos · ${listos} de ${visibles.length} listos`),
    crear('ol', { clase: 'pasos' }, visibles));
};

// Frase del día: la misma todo el día local.
const seccionFraseDelDia = (situaciones, hoy) => {
  const frase = fraseDelDia(todasLasFrases(situaciones), hoy);
  if (!frase) return null;
  const situacion = situaciones.find((s) => s.id === frase.situacion);
  return crear('section', { clase: 'frase-del-dia' },
    crear('h2', { clase: 'subtitulo' }, 'Frase del día'),
    tarjetaFrase(frase),
    crear('p', { clase: 'nota' }, 'De ', crear('a', { href: enlace('practica', 'frases', frase.situacion) }, situacion.titulo))
  );
};

export const vista = {
  titulo: 'Hoy',
  render(contenedor) {
    let activa = true;
    const instalacion = instalacionOculta() ? null : crearTarjetaInstalacion(ocultarInstalacion);
    const zona = crear('div', {}, crear('p', { clase: 'nota' }, 'Cargando…'));

    agregar(contenedor,
      zona,
      instalacion ? instalacion.elemento : null,
      crear('h2', { clase: 'subtitulo' }, 'Más para estudiar'),
      menu([
        { href: '#/lecturas', titulo: 'Lecturas', detalle: 'Ciencia, cuentos y medio ambiente, con quiz' },
        { href: '#/verbos', titulo: 'Verbos', detalle: 'Irregulares y regulares en tarjetas' },
        { href: '#/practica', titulo: 'Práctica', detalle: 'Gramática, frases de trabajo y práctica tipo TOEFL' }
      ])
    );

    const pintar = () => Promise.all([
      datosDeHoy(), cargarIndice(), cargarAjustes(), cargarFrases().catch(() => []), cargarGramatica().catch(() => [])
    ]).then(([datos, indice, ajustes, situaciones, consejos]) => {
      if (!activa) return;
      const hoy = fechaLocal();
      const actividadHoy = datos.actividad.find((a) => a.fecha === hoy) || {};
      const sesion = armarSesion(datos.tarjetas, hoy, ajustes.nuevasPorDia, actividadHoy.nuevas || 0);
      const intentos = datos.intentos.slice().sort((a, b) => a.id - b.id);
      const intentoDeHoy = intentos.filter((i) => i.fechaLocal === hoy).pop() || null;
      const racha = calcularRacha(datos.actividad, hoy);
      const sugerida = sugerirLectura(indice, intentos);
      const extra = elegirExtra(hoy, consejos, situaciones, datos.tarjetas);
      const respaldo = necesitaRespaldo(datos.actividad, ajustes.ultimoRespaldo, hoy, ajustes.respaldoPospuesto);
      const total = minutosDelPlan(sesion.length, intentoDeHoy ? null : sugerida, extra);

      zona.replaceChildren();
      agregar(zona,
        racha.actual > 0
          ? crear('p', { clase: 'racha' }, `🔥 Racha: ${plural(racha.actual, 'día', 'días')}${racha.hoyCuenta ? '' : ' · estudia hoy para no perderla'}`)
          : null,
        respaldo ? avisoRespaldo(respaldo, hoy) : null,
        tarjetaQuizAMedias(datos.borradores, indice),
        planDeHoy([
          pasoRepaso(sesion, actividadHoy),
          pasoLectura(sugerida, resumenPorLectura(intentos), intentoDeHoy, indice),
          pasoExtra(extra, actividadHoy)
        ], total),
        seccionFraseDelDia(situaciones, hoy)
      );
    }).catch((error) => {
      console.error(error);
      if (activa) zona.replaceChildren(crear('p', { clase: 'error' }, 'No se pudo cargar tu plan de hoy.'));
    });
    pintar();

    return () => {
      activa = false;
      if (instalacion) instalacion.quitar();
    };
  }
};
