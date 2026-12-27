import { menu } from './comun.js';

export const vista = {
  titulo: 'Más',
  render(contenedor) {
    contenedor.append(menu([
      { href: '#/mas/explorar', titulo: 'Explorar', detalle: 'Artículos de Simple English Wikipedia' },
      { href: '#/mas/progreso', titulo: 'Progreso', detalle: 'Racha, resultados y verbos dominados' },
      { href: '#/mas/ajustes', titulo: 'Ajustes', detalle: 'Tema, instalación y versión' }
    ]));
  }
};
