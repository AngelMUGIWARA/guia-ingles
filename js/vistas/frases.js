import { proximamente, volver } from './comun.js';

export const vista = {
  titulo: 'Frases de trabajo',
  render(contenedor) {
    contenedor.append(
      volver('#/practica', 'Práctica'),
      proximamente('Frases de trabajo',
        'Frases por situación con traducción, tono y audio, y práctica para ordenar, completar y repetir en voz alta.',
        6)
    );
  }
};
