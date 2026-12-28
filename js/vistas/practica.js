import { menu } from './comun.js';

export const vista = {
  titulo: 'Práctica',
  render(contenedor) {
    contenedor.append(menu([
      { href: '#/practica/gramatica', titulo: 'Consejos de estructura', detalle: '8 consejos para los errores más comunes de quien habla español' },
      { href: '#/practica/frases', titulo: 'Frases de trabajo', detalle: 'Presentarse, reuniones, pedir aclaración y dar avances' },
      { href: '#/practica/toefl', titulo: 'Práctica tipo TOEFL', detalle: 'Complete the Words, Build a Sentence, Listen and Choose, Listen and Repeat y Read in Daily Life' }
    ]));
  }
};
