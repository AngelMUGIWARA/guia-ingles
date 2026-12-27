import { proximamente, volver } from './comun.js';

export const vista = {
  titulo: 'Consejos de estructura',
  render(contenedor) {
    contenedor.append(
      volver('#/practica', 'Práctica'),
      proximamente('Consejos de estructura',
        'Cada consejo trae la regla en una línea, una fórmula, ejemplos, errores típicos corregidos y ejercicios.',
        5)
    );
  }
};
