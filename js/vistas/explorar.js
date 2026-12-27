import { proximamente, volver } from './comun.js';

export const vista = {
  titulo: 'Explorar',
  render(contenedor) {
    contenedor.append(
      volver('#/mas', 'Más'),
      proximamente('Explorar',
        'Artículos de ciencia y medio ambiente de Simple English Wikipedia, con diccionario al tocar una palabra. Necesita internet, pero podrás guardar artículos.',
        7)
    );
  }
};
