import { proximamente, volver } from './comun.js';

export const vista = {
  titulo: 'Progreso',
  render(contenedor) {
    contenedor.append(
      volver('#/mas', 'Más'),
      proximamente('Progreso',
        'Tu racha de días, el promedio por tipo de pregunta, los verbos dominados y cuándo conviene subir de nivel.',
        8)
    );
  }
};
