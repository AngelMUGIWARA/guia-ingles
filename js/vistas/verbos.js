import { crear, proximamente } from './comun.js';

export const vista = {
  titulo: 'Verbos',
  render(contenedor) {
    contenedor.append(
      proximamente('Verbos en tarjetas',
        'Irregulares agrupados por patrón (cut-cut-cut, buy-bought-bought…) y regulares por el sonido de -ed, con repaso espaciado.',
        4),
      crear('p', { clase: 'nota' }, 'Podrás buscar por cualquier forma: escribir "bought" encontrará "buy".')
    );
  }
};
