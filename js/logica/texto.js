// Utilidades de texto puras.

const escaparRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Parte un texto en trozos, marcando las palabras del glosario.
// Encuentra también formas derivadas que empiezan igual: "current" marca "currents",
// "neighbor" marca "neighbors". Devuelve [{ texto, palabra? }], donde palabra es la
// entrada del glosario (tal como está escrita en el glosario).
export const segmentarConGlosario = (texto, palabras) => {
  const lista = (palabras || []).filter((p) => typeof p === 'string' && p.trim() !== '');
  if (!lista.length) return [{ texto }];
  const ordenadas = lista.slice().sort((a, b) => b.length - a.length);
  const re = new RegExp('\\b(' + ordenadas.map(escaparRegex).join('|') + ')[a-z]*', 'gi');
  const porMinusculas = new Map(lista.map((p) => [p.toLowerCase(), p]));

  const trozos = [];
  let desde = 0;
  let m;
  while ((m = re.exec(texto)) !== null) {
    if (m.index > desde) trozos.push({ texto: texto.slice(desde, m.index) });
    trozos.push({ texto: m[0], palabra: porMinusculas.get(m[1].toLowerCase()) });
    desde = m.index + m[0].length;
  }
  if (desde < texto.length) trozos.push({ texto: texto.slice(desde) });
  return trozos;
};
