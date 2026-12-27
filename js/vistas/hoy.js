import { crear, menu, agregar } from './comun.js';
import { crearTarjetaInstalacion } from '../instalacion.js';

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

export const vista = {
  titulo: 'Hoy',
  render(contenedor) {
    const instalacion = instalacionOculta() ? null : crearTarjetaInstalacion(ocultarInstalacion);

    agregar(contenedor,
      crear('section', { clase: 'tarjeta' },
        crear('h2', {}, 'Tu plan de hoy'),
        crear('p', {}, 'Aquí aparecerán tus repasos pendientes, una lectura sugerida y un consejo o una situación de trabajo: unos 15 a 20 minutos al día.'),
        crear('span', { clase: 'etiqueta' }, 'Próximamente · Fase 3')
      ),
      instalacion ? instalacion.elemento : null,
      crear('h2', {}, 'Empieza por aquí'),
      menu([
        { href: '#/lecturas', titulo: 'Lecturas', detalle: 'Ciencia, cuentos y medio ambiente, con quiz' },
        { href: '#/verbos', titulo: 'Verbos', detalle: 'Irregulares y regulares en tarjetas' },
        { href: '#/practica', titulo: 'Práctica', detalle: 'Gramática y frases de trabajo' }
      ])
    );
    return instalacion ? instalacion.quitar : undefined;
  }
};
