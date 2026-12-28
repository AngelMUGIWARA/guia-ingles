// RN-13: aviso discreto cuando hay actividad sin respaldar desde hace 14 días o más.

import { crear } from './comun.js';
import { guardarAjuste } from '../preferencias.js';
import { posponerHasta, DIAS_POSPONER_RESPALDO } from '../logica/progreso.js';

// info: lo que devuelve necesitaRespaldo(). conPosponer: muestra "Recordármelo después".
export const avisoRespaldo = (info, hoy, alPosponer, conPosponer = true) => {
  const posponer = crear('button', { type: 'button', clase: 'boton-enlace' }, `Recordármelo en ${DIAS_POSPONER_RESPALDO} días`);
  const aviso = crear('aside', { clase: 'aviso aviso-respaldo', role: 'note', 'aria-label': 'Recordatorio de respaldo' },
    crear('p', {}, `Tienes ${info.diasConActividad === 1 ? '1 día' : `${info.diasConActividad} días`} de estudio sin respaldo desde hace ${info.dias} días. `,
      'Si se borra el navegador o cambias de teléfono, se perdería.'),
    crear('p', { clase: 'acciones' },
      crear('a', { href: '#/mas/ajustes', clase: 'boton boton-secundario' }, 'Exportar respaldo'),
      conPosponer ? posponer : null)
  );
  posponer.addEventListener('click', () => {
    posponer.disabled = true;
    guardarAjuste('respaldoPospuesto', posponerHasta(hoy))
      .then(() => {
        aviso.remove();
        if (alPosponer) alPosponer();
      })
      .catch((e) => {
        console.error(e);
        posponer.disabled = false;
      });
  });
  return aviso;
};
