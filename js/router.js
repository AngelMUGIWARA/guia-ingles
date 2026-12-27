// Router con hash: #/lecturas/env-01
// GitHub Pages devuelve 404 al recargar rutas normales, por eso se usa el hash.
//
// Cada ruta: { patron: 'lecturas/:id', vista: { titulo, render(contenedor, params) } }
// La pestaña activa es el primer segmento de la ruta.

export const RUTA_INICIAL = 'hoy';

// Convierte '#/lecturas/env-01?x' en ['lecturas', 'env-01'].
export const segmentos = (hash) => String(hash || '')
  .replace(/^#\/?/, '')
  .split('?')[0]
  .split('/')
  .filter((s) => s !== '')
  .map((s) => {
    try {
      return decodeURIComponent(s);
    } catch (e) {
      return s;
    }
  });

// Busca la ruta que coincide con el hash. Devuelve { ruta, params, pestana } o null.
export const resolver = (hash, rutas) => {
  const partes = segmentos(hash);
  if (partes.length === 0) return null;
  for (let i = 0; i < rutas.length; i += 1) {
    const patron = rutas[i].patron.split('/');
    if (patron.length !== partes.length) continue;
    const params = {};
    const coincide = patron.every((p, j) => {
      if (p.startsWith(':')) {
        params[p.slice(1)] = partes[j];
        return true;
      }
      return p === partes[j];
    });
    if (coincide) return { ruta: rutas[i], params, pestana: partes[0] };
  }
  return null;
};

export const enlace = (...partes) => '#/' + partes.map((p) => encodeURIComponent(p)).join('/');

// Conecta el router al navegador. alCambiar({ ruta, params, pestana, inicial }) se llama en cada cambio.
export const iniciarRouter = (rutas, alCambiar) => {
  let primera = true;
  const atender = () => {
    const encontrada = resolver(window.location.hash, rutas);
    if (!encontrada) {
      // Ruta vacía o desconocida: ir al inicio sin dejar entrada en el historial.
      // replace() dispara hashchange, que vuelve a llamar a atender().
      window.location.replace('#/' + RUTA_INICIAL);
      return;
    }
    alCambiar(Object.assign({ inicial: primera }, encontrada));
    primera = false;
  };
  window.addEventListener('hashchange', atender);
  atender();
};
