// Carga el contenido de data/. El Service Worker lo tiene en precaché,
// así que funciona sin conexión. Se guarda en memoria para no repetir lecturas.

export const TEMAS = { ciencia: 'Ciencia', cuentos: 'Cuentos', medio_ambiente: 'Medio ambiente' };
export const NIVELES = ['A2+', 'B1', 'B1+'];

const memoria = new Map();

const cargarJson = (ruta) => {
  if (memoria.has(ruta)) return memoria.get(ruta);
  const promesa = fetch(ruta).then((respuesta) => {
    if (!respuesta.ok) throw new Error(`No se pudo cargar ${ruta} (${respuesta.status})`);
    return respuesta.json();
  });
  memoria.set(ruta, promesa);
  promesa.catch(() => memoria.delete(ruta));
  return promesa;
};

export const cargarToefl = () => cargarJson('./data/toefl.json');

export const cargarExplorar = () => cargarJson('./data/explorar.json');

export const cargarIndice = () => cargarJson('./data/lecturas/indice.json');

// Verbos irregulares y regulares, en una sola promesa.
export const cargarVerbos = () => Promise.all([
  cargarJson('./data/verbos-irregulares.json'),
  cargarJson('./data/verbos-regulares.json')
]).then(([irregulares, regulares]) => ({ irregulares, regulares }));

// Consejos de estructura (gramática).
export const cargarGramatica = () => cargarJson('./data/gramatica.json');

// Frases de trabajo por situación.
export const cargarFrases = () => cargarJson('./data/frases.json');

export const cargarLectura = (id) => {
  if (!/^[a-z0-9-]+$/.test(id)) return Promise.reject(new Error('Lectura no válida'));
  return cargarJson(`./data/lecturas/${id}.json`);
};
