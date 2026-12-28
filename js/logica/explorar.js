// Explorar: artículos de Simple English Wikipedia y diccionario de FreeDictionaryAPI.com.
// Funciones puras: arman URL e interpretan las respuestas. La red está en api-helper.js.

export const MIN_CARACTERES_ARTICULO = 1500;
export const TEMAS_EXPLORAR = { ciencia: 'Ciencia', medio_ambiente: 'Medio ambiente' };

export const FUENTE_WIKIPEDIA = {
  nombre: 'Simple English Wikipedia',
  licencia: 'CC BY-SA 4.0',
  urlLicencia: 'https://creativecommons.org/licenses/by-sa/4.0/'
};
export const FUENTE_DICCIONARIO = {
  nombre: 'FreeDictionaryAPI.com',
  url: 'https://freedictionaryapi.com',
  datos: 'Wiktionary',
  urlDatos: 'https://en.wiktionary.org/'
};

// ---------- Wikipedia ----------

export const urlArticuloApi = (titulo) => 'https://simple.wikipedia.org/w/api.php?action=query&format=json&formatversion=2'
  + '&prop=extracts&explaintext=1&redirects=1&origin=*&titles=' + encodeURIComponent(titulo);

export const urlArticuloWeb = (titulo) => 'https://simple.wikipedia.org/wiki/' + encodeURIComponent(titulo.replace(/ /g, '_'));

// Devuelve { titulo, texto, url } o null si el artículo no existe.
export const interpretarWikipedia = (json) => {
  const pagina = json && json.query && Array.isArray(json.query.pages) ? json.query.pages[0] : null;
  if (!pagina || pagina.missing || pagina.invalid || typeof pagina.extract !== 'string' || !pagina.extract.trim()) return null;
  return { titulo: pagina.title, texto: pagina.extract.trim(), url: urlArticuloWeb(pagina.title) };
};

// Secciones que no sirven para leer: listas de enlaces y fuentes.
const SECCIONES_FUERA = /^(references|related pages|other websites|further reading|notes|sources|gallery|see also|external links)$/i;

// Texto plano → [{ tipo: 'titulo' | 'parrafo', texto }]. Los títulos vienen como "== Algo ==".
export const dividirArticulo = (texto) => {
  const bloques = [];
  let omitir = false;
  String(texto).split(/\n+/).map((l) => l.trim()).filter(Boolean).forEach((linea) => {
    const m = /^(=+)\s*(.*?)\s*=+$/.exec(linea);
    if (m) {
      omitir = SECCIONES_FUERA.test(m[2]);
      if (!omitir && m[2]) bloques.push({ tipo: 'titulo', nivel: m[1].length, texto: m[2] });
      return;
    }
    if (!omitir) bloques.push({ tipo: 'parrafo', texto: linea });
  });
  // Un título sin párrafo después no aporta nada.
  return bloques.filter((b, i) => b.tipo !== 'titulo' || (bloques[i + 1] && bloques[i + 1].tipo === 'parrafo'));
};

// ---------- palabras ----------

// Parte un párrafo en trozos: palabras (que se pueden tocar) y lo demás.
// "It's 25°C, isn't it?" → [{ palabra: "It's" }, { texto: ' 25°C, ' }, ...]
const RE_PALABRA = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;
export const trozosDeTexto = (texto) => {
  const trozos = [];
  let ultimo = 0;
  texto.replace(RE_PALABRA, (palabra, inicio) => {
    if (inicio > ultimo) trozos.push({ texto: texto.slice(ultimo, inicio) });
    trozos.push({ palabra });
    ultimo = inicio + palabra.length;
    return palabra;
  });
  if (ultimo < texto.length) trozos.push({ texto: texto.slice(ultimo) });
  return trozos;
};

// Forma para buscar en el diccionario: minúsculas, sin posesivo ('s).
export const normalizarPalabra = (palabra) => String(palabra || '')
  .replace(/’/g, "'")
  .toLowerCase()
  .replace(/'s$/, '')
  .replace(/[^a-z'-]/g, '');

// La oración del texto donde aparece la palabra (para dar contexto en el repaso).
export const oracionConPalabra = (texto, palabra) => {
  const re = new RegExp(`\\b${palabra.replace(/[^A-Za-z']/g, '')}\\b`, 'i');
  return oraciones(texto).find((o) => re.test(o)) || null;
};

// ---------- diccionario ----------

export const urlDiccionario = (palabra) => 'https://freedictionaryapi.com/api/v1/entries/en/'
  + encodeURIComponent(normalizarPalabra(palabra)) + '?translations=true';

const esFormaDe = (sentido) => Array.isArray(sentido.tags) && sentido.tags.includes('form of');

// "simple past of go" → "go"; "plural of current" → "current".
export const formaBaseDe = (json) => {
  const entradas = (json && json.entries) || [];
  const sentidos = entradas.flatMap((e) => e.senses || []);
  if (!sentidos.length || !sentidos.every(esFormaDe)) return null;
  const m = /\bof\s+([A-Za-z'-]+)\s*$/.exec(sentidos[0].definition || '');
  return m ? m[1].toLowerCase() : null;
};

// Respuesta de la API → { palabra, ipa, acepciones: [{ tipo, definicion, ejemplo }], traducciones, fuente }
// o null si no hay entradas. Máximo `max` acepciones; se saltan las que solo dicen "past of…".
export const interpretarDiccionario = (json, max = 3) => {
  const entradas = (json && Array.isArray(json.entries)) ? json.entries.filter((e) => !e.language || e.language.code === 'en') : [];
  if (!entradas.length) return null;
  const ipa = entradas.flatMap((e) => e.pronunciations || []).find((p) => p.type === 'ipa' && /US|General American/.test((p.tags || []).join(' ')))
    || entradas.flatMap((e) => e.pronunciations || []).find((p) => p.type === 'ipa');
  const acepciones = [];
  const traducciones = [];
  entradas.forEach((e) => (e.senses || []).forEach((s) => {
    (s.translations || []).filter((t) => t.language && t.language.code === 'es' && t.word).forEach((t) => {
      if (!traducciones.includes(t.word)) traducciones.push(t.word);
    });
    if (esFormaDe(s) || acepciones.length >= max || !s.definition) return;
    acepciones.push({ tipo: e.partOfSpeech || '', definicion: s.definition, ejemplo: (s.examples || [])[0] || null });
  }));
  return {
    palabra: json.word,
    ipa: ipa ? ipa.text : null,
    acepciones,
    traducciones: traducciones.slice(0, 6),
    fuente: json.source && json.source.url ? json.source.url : 'https://en.wiktionary.org/wiki/' + encodeURIComponent(json.word)
  };
};

// ---------- mini quiz automático ----------

const VACIAS = new Set(('the a an and or but if of to in on at by for with from as is are was were be been being it its this that these those '
  + 'they them their there then than which who whom whose what when where why how not no can could will would should may might must '
  + 'have has had do does did also such some many much more most other into about over after before between because while very only '
  + 'other another each every all any both either neither one two three first second called used make made like often usually').split(' '));

export const oraciones = (texto) => String(texto)
  .replace(/\s+/g, ' ')
  .split(/(?<=[.!?])\s+(?=[A-Z])/)
  .map((o) => o.trim())
  .filter(Boolean);

// Palabras del artículo que sirven de respuesta: de 5 letras o más, sin mayúscula inicial
// (no nombres propios) y fuera de compuestos con guion o apóstrofo ("14-million-year-old").
const palabrasCandidatas = (oracion) => (oracion.match(/(?<![-'’\w])[a-z]{5,}(?![-'’\w])/g) || []).filter((p) => !VACIAS.has(p));

// Terminación gramatical aproximada: un distractor con la misma no se descarta por forma.
const terminacion = (p) => (/ing$/.test(p) ? 'ing' : /ed$/.test(p) ? 'ed' : /ly$/.test(p) ? 'ly' : /[^s]s$/.test(p) ? 's' : '');
export const parecido = (correcta, otra) => (terminacion(correcta) === terminacion(otra) ? 0 : 10)
  + Math.abs(correcta.length - otra.length);

// Hasta n preguntas de completar huecos con palabras del propio artículo.
// Cada una: { oracion (con ____), correcta, opciones[4] }. aleatorio() en [0, 1).
export const generarQuiz = (texto, aleatorio, n = 5) => {
  const parrafos = dividirArticulo(texto).filter((b) => b.tipo === 'parrafo').map((b) => b.texto);
  const todas = parrafos.flatMap(oraciones).filter((o) => {
    const palabras = o.split(' ').length;
    return palabras >= 8 && palabras <= 30 && /[.!?]$/.test(o) && !/[=|{}]/.test(o);
  });
  const vocabulario = [...new Set(todas.flatMap(palabrasCandidatas))];
  if (vocabulario.length < 4) return [];
  const mezclar = (lista) => {
    const copia = lista.slice();
    for (let i = copia.length - 1; i > 0; i -= 1) {
      const j = Math.floor(aleatorio() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  };
  const preguntas = [];
  const usadas = new Set();
  mezclar(todas).forEach((oracion) => {
    if (preguntas.length >= n) return;
    const candidatas = palabrasCandidatas(oracion).filter((p) => !usadas.has(p)
      && (oracion.match(new RegExp(`\\b${p}\\b`, 'g')) || []).length === 1);
    if (!candidatas.length) return;
    const correcta = mezclar(candidatas)[0];
    // Distractores: otras palabras del artículo que no aparecen en esta oración,
    // con la misma terminación y largo parecido.
    const otras = mezclar(vocabulario.filter((p) => p !== correcta && !new RegExp(`\\b${p}\\b`).test(oracion)))
      .sort((a, b) => parecido(correcta, a) - parecido(correcta, b));
    if (otras.length < 3) return;
    usadas.add(correcta);
    preguntas.push({
      oracion: oracion.replace(new RegExp(`\\b${correcta}\\b`), '_____'),
      correcta,
      opciones: mezclar([correcta].concat(otras.slice(0, 3)))
    });
  });
  return preguntas;
};
