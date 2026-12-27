import { menu } from './comun.js';

export const vista = {
  titulo: 'Práctica',
  render(contenedor) {
    contenedor.append(menu([
      { href: '#/practica/gramatica', titulo: 'Consejos de estructura', detalle: 'Los errores más comunes de quien habla español' },
      { href: '#/practica/frases', titulo: 'Frases de trabajo', detalle: 'Reuniones, correos, avances y más' }
    ]));
  }
};
