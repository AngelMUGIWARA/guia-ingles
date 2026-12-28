// Utilidades de DOM compartidas por las vistas.
// crear() usa textContent para el texto, nunca innerHTML.

export const crear = (etiqueta, props, ...hijos) => {
  const el = document.createElement(etiqueta);
  Object.entries(props || {}).forEach(([clave, valor]) => {
    if (valor === undefined || valor === null || valor === false) return;
    if (clave === 'clase') el.className = valor;
    else if (clave === 'texto') el.textContent = valor;
    else if (clave === 'dataset') Object.assign(el.dataset, valor);
    else if (clave.startsWith('on') && typeof valor === 'function') el.addEventListener(clave.slice(2), valor);
    else el.setAttribute(clave, valor === true ? '' : String(valor));
  });
  hijos.flat(Infinity).forEach((hijo) => {
    if (hijo === null || hijo === undefined || hijo === false) return;
    el.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
  });
  return el;
};

// Como contenedor.append(), pero ignora null, undefined y false
// (append() los convertiría en el texto "null").
export const agregar = (contenedor, ...hijos) => {
  contenedor.append(...hijos.flat(Infinity).filter((h) => h !== null && h !== undefined && h !== false));
  return contenedor;
};

// Como contenedor.replaceChildren(), pero ignora null, undefined y false.
export const reemplazar = (contenedor, ...hijos) => {
  contenedor.replaceChildren();
  return agregar(contenedor, ...hijos);
};

// Tarjeta para un módulo que llega en una fase posterior.
export const proximamente = (titulo, descripcion, fase) => crear('section', { clase: 'tarjeta' },
  crear('h2', {}, titulo),
  crear('p', {}, descripcion),
  crear('span', { clase: 'etiqueta' }, 'Próximamente · Fase ' + fase)
);

// Lista de enlaces tipo menú: [{ href, titulo, detalle }]
export const menu = (opciones) => crear('ul', { clase: 'lista-menu' },
  opciones.map((o) => crear('li', {},
    crear('a', { href: o.href }, crear('span', {}, o.titulo), o.detalle ? crear('small', {}, o.detalle) : null)
  ))
);

export const volver = (href, texto) => crear('p', {}, crear('a', { href }, '‹ ' + texto));
