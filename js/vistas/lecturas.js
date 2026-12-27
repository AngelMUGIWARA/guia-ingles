import { crear, proximamente } from './comun.js';

export const vista = {
  titulo: 'Lecturas',
  render(contenedor) {
    contenedor.append(
      proximamente('Lecturas por nivel',
        'Textos de ciencia, cuentos y medio ambiente en niveles A2+, B1 y B1+, con glosario, audio y un quiz de comprensión.',
        3),
      crear('p', { clase: 'nota' }, 'Cada quiz explica la respuesta correcta y convierte tus errores en tarjetas de repaso.')
    );
  }
};
