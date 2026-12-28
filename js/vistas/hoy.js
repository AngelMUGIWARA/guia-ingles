import { crear, menu, agregar } from './comun.js';
import { crearTarjetaInstalacion } from '../instalacion.js';
import { datosDeHoy } from '../estudio.js';
import { cargarIndice, cargarFrases, TEMAS } from '../contenido.js';
import { tarjetaFrase } from './frases.js';
import { todasLasFrases, fraseDelDia } from '../logica/frases.js';
import { cargarAjustes } from '../preferencias.js';
import { armarSesion, esNueva } from '../logica/srs.js';
import { sugerirLectura, resumenPorLectura } from '../logica/quiz.js';
import { fechaLocal, calcularRacha } from '../logica/fechas.js';
import { enlace } from '../router.js';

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

const tarjetaRepaso = (sesion) => {
  const nuevas = sesion.filter(esNueva).length;
  const repasos = sesion.length - nuevas;
  if (!sesion.length) {
    return crear('section', { clase: 'tarjeta' },
      crear('h2', {}, 'Repaso'),
      crear('p', {}, 'No tienes tarjetas pendientes hoy.'),
      crear('p', { clase: 'nota' }, 'Las preguntas que falles en los quizzes se convierten en tarjetas de repaso.')
    );
  }
  const partes = [];
  if (repasos) partes.push(plural(repasos, 'repaso', 'repasos'));
  if (nuevas) partes.push(plural(nuevas, 'nueva', 'nuevas'));
  return crear('section', { clase: 'tarjeta' },
    crear('h2', {}, 'Repaso'),
    crear('p', {}, crear('strong', {}, plural(sesion.length, 'tarjeta', 'tarjetas')), ` para hoy (${partes.join(' y ')}).`),
    crear('div', { clase: 'acciones' }, crear('a', { href: '#/hoy/repaso', clase: 'boton' }, 'Repasar'))
  );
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

const tarjetaLectura = (sugerida, resumen) => {
  if (!sugerida) return null;
  const previo = resumen[sugerida.id];
  return crear('section', { clase: 'tarjeta' },
    crear('h2', {}, previo ? 'Vuelve a intentar' : 'Lectura sugerida'),
    crear('p', { clase: 'item-titulo', lang: 'en' }, sugerida.titulo),
    crear('p', { clase: 'item-meta' }, `${TEMAS[sugerida.tema]} · ${sugerida.nivel} · ${sugerida.minutos} min`),
    previo ? crear('p', { clase: 'nota' }, `Tu mejor resultado fue ${previo.aciertos}/${previo.total}.`) : null,
    crear('div', { clase: 'acciones' }, crear('a', { href: enlace('lecturas', sugerida.id), clase: 'boton' }, 'Leer'))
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
        { href: '#/practica', titulo: 'Práctica', detalle: 'Gramática y frases de trabajo' }
      ])
    );

    Promise.all([datosDeHoy(), cargarIndice(), cargarAjustes(), cargarFrases().catch(() => [])]).then(([datos, indice, ajustes, situaciones]) => {
      if (!activa) return;
      const hoy = fechaLocal();
      const actividadHoy = datos.actividad.find((a) => a.fecha === hoy) || {};
      const sesion = armarSesion(datos.tarjetas, hoy, ajustes.nuevasPorDia, actividadHoy.nuevas || 0);
      const intentos = datos.intentos.slice().sort((a, b) => a.id - b.id);
      const racha = calcularRacha(datos.actividad, hoy);

      zona.replaceChildren();
      agregar(zona,
        racha.actual > 0
          ? crear('p', { clase: 'racha' }, `🔥 Racha: ${plural(racha.actual, 'día', 'días')}${racha.hoyCuenta ? '' : ' · estudia hoy para no perderla'}`)
          : null,
        tarjetaQuizAMedias(datos.borradores, indice),
        tarjetaRepaso(sesion),
        tarjetaLectura(sugerirLectura(indice, intentos), resumenPorLectura(intentos)),
        seccionFraseDelDia(situaciones, hoy)
      );
    }).catch((error) => {
      console.error(error);
      if (activa) zona.replaceChildren(crear('p', { clase: 'error' }, 'No se pudo cargar tu plan de hoy.'));
    });

    return () => {
      activa = false;
      if (instalacion) instalacion.quitar();
    };
  }
};
