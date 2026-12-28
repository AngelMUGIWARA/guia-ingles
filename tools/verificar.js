// Verificador del proyecto. Solo usa módulos de Node.
// Uso: node tools/verificar.js   (código de salida 1 si encuentra errores)
//
// Revisa:
//  1. Que no aparezcan las palabras prohibidas de asincronía en .js ni .html.
//  2. Que package.json no tenga dependencias.
//  3. Que no haya scripts ni estilos externos, ni rutas que empiecen con "/".
//  4. Que el precaché de sw.js coincida con los archivos de js/, css/, icons/ y data/.
//  5. Que el contenido de data/ sea válido.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generarIndice } from './indice.js';
import { TIPOS_EJERCICIO, HUECO, FINALES } from '../js/logica/gramatica.js';
import { TONOS, MAX_PALABRAS_ORDENAR, partirFrase, vecesClave } from '../js/logica/frases.js';
import { TEMAS_EXPLORAR } from '../js/logica/explorar.js';
import { TAREAS, FORMATOS_DIARIA, huecosDe } from '../js/logica/toefl.js';
import { patronDe, pasadoRegular, formaEnEjemplo, SONIDOS_ED, REGLAS_ESCRITURA, PATRONES as PATRONES_VERBOS } from '../js/logica/verbos.js';

// Las palabras se arman por partes para que el verificador no se detecte a sí mismo.
const PROHIBIDAS = ['as' + 'ync', 'aw' + 'ait'];
const RE_PROHIBIDAS = new RegExp('\\b(' + PROHIBIDAS.join('|') + ')\\b', 'g');

const DIRS_IGNORADOS = new Set(['.git', 'node_modules']);
const DIRS_PRECACHE = ['js/', 'css/', 'icons/', 'data/'];
const RAIZ_PRECACHE = ['index.html', 'manifest.json'];
const CLAVES_DEPENDENCIAS = [
  'dependencies', 'devDependencies', 'peerDependencies',
  'optionalDependencies', 'bundledDependencies', 'bundleDependencies'
];

export const NIVELES = {
  'A2+': { min: 150, max: 220, preguntas: 6 },
  'B1': { min: 220, max: 320, preguntas: 7 },
  'B1+': { min: 320, max: 450, preguntas: 8 }
};
export const TEMAS = ['ciencia', 'cuentos', 'medio_ambiente'];
export const TIPOS_PREGUNTA = ['idea_principal', 'detalle', 'vocabulario', 'inferencia', 'referencia', 'gramatica'];
export const TIPOS_OBLIGATORIOS = ['idea_principal', 'inferencia', 'gramatica'];
export const PATRONES = Object.keys(PATRONES_VERBOS); // AAA, ABB, ABA, ABC y AAB (beat)
export const VERBOS_POR_MAZO = 60;
export const CONSEJO = { ejemplos: 3, errores: 2, ejercicios: 5 }; // sección 3.3
const RE_LETRA = /\bopci[oó]n\s+[A-D]\b|\bla\s+[A-D]\b(?!\w)/;
export const MAZOS = [0, 1, 2]; // 0 = lista de consulta

// ---------- utilidades ----------

const esOculto = (ruta) => ruta.split('/').some((parte) => parte.startsWith('.'));
const esExterna = (url) => /^(https?:)?\/\//i.test(url);
const esRaizAbsoluta = (url) => url.startsWith('/') && !url.startsWith('//');
const numeroDeLinea = (texto, indice) => texto.slice(0, indice).split('\n').length;
const esTextoNoVacio = (v) => typeof v === 'string' && v.trim() !== '';

export const contarPalabras = (texto) => (texto.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length;

// Devuelve rutas relativas con "/" de todos los archivos bajo raiz.
export const listarArchivos = (raiz, sub = '') => {
  const resultado = [];
  fs.readdirSync(path.join(raiz, sub), { withFileTypes: true }).forEach((entrada) => {
    const relativa = sub ? sub + '/' + entrada.name : entrada.name;
    if (entrada.isDirectory()) {
      if (!DIRS_IGNORADOS.has(entrada.name)) resultado.push(...listarArchivos(raiz, relativa));
    } else {
      resultado.push(relativa);
    }
  });
  return resultado;
};

// ---------- 1. asincronía prohibida ----------

export const revisarAsincronia = (ruta, texto) => {
  const errores = [];
  RE_PROHIBIDAS.lastIndex = 0;
  let m;
  while ((m = RE_PROHIBIDAS.exec(texto)) !== null) {
    errores.push(`${ruta}:${numeroDeLinea(texto, m.index)} usa la palabra prohibida "${m[1]}". Usa new Promise() y .then().`);
  }
  return errores;
};

// Texto externo siempre con textContent (Fase 7): la app no usa HTML en cadenas.
// Busca el uso (".innerHTML", "document.write("), no la palabra en un comentario.
const RE_HTML_INSEGURO = /\.(innerHTML|outerHTML|insertAdjacentHTML)\b|\bdocument\.(write(?:ln)?)\s*\(/g;
export const revisarHtmlInseguro = (ruta, texto) => {
  const errores = [];
  RE_HTML_INSEGURO.lastIndex = 0;
  let m;
  while ((m = RE_HTML_INSEGURO.exec(texto)) !== null) {
    errores.push(`${ruta}:${numeroDeLinea(texto, m.index)} usa ${m[1] || 'document.' + m[2]}. Inserta el texto con textContent o crear().`);
  }
  return errores;
};

// ---------- 2. dependencias ----------

export const revisarPackage = (texto) => {
  let pkg;
  try {
    pkg = JSON.parse(texto);
  } catch (e) {
    return [`package.json no es JSON válido: ${e.message}`];
  }
  const errores = [];
  CLAVES_DEPENDENCIAS.forEach((clave) => {
    const valor = pkg[clave];
    if (valor === undefined) return;
    const cantidad = Array.isArray(valor) ? valor.length : Object.keys(valor || {}).length;
    if (cantidad > 0) errores.push(`package.json declara "${clave}". El proyecto no admite dependencias.`);
  });
  return errores;
};

// ---------- 3. recursos externos y rutas absolutas ----------

const buscarTodos = (re, texto, grupo = 1) => {
  const resultado = [];
  let m;
  while ((m = re.exec(texto)) !== null) resultado.push({ valor: m[grupo], indice: m.index });
  return resultado;
};

export const revisarRutas = (ruta, texto) => {
  const errores = [];
  const ext = path.extname(ruta).toLowerCase();
  const reportar = (lista, comprobarExterna) => {
    lista.forEach(({ valor, indice }) => {
      const donde = `${ruta}:${numeroDeLinea(texto, indice)}`;
      if (comprobarExterna && esExterna(valor)) {
        errores.push(`${donde} carga un recurso externo (${valor}). Todo debe estar en el repositorio.`);
      } else if (esRaizAbsoluta(valor)) {
        errores.push(`${donde} usa una ruta que empieza con "/" (${valor}). Usa rutas relativas "./".`);
      }
    });
  };

  if (ext === '.html') {
    const scripts = buscarTodos(/<script\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi, texto);
    const links = buscarTodos(/<link\b[^>]*?\bhref\s*=\s*["']([^"']+)["']/gi, texto);
    reportar(scripts.concat(links), true);
    // El resto de atributos (enlaces <a>, imágenes) pueden ser externos, pero nunca "/...".
    const otros = buscarTodos(/\b(?:src|href|action|poster)\s*=\s*["']([^"']+)["']/gi, texto);
    reportar(otros, false);
    const estilos = buscarTodos(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, texto);
    estilos.forEach(({ valor }) => errores.push(...revisarRutas(ruta.replace(/\.html$/i, '.css'), valor)));
  } else if (ext === '.css') {
    const imports = buscarTodos(/@import\s+(?:url\()?\s*["']?([^"')\s;]+)/gi, texto);
    const urls = buscarTodos(/url\(\s*["']?([^"')]+?)["']?\s*\)/gi, texto);
    reportar(imports.concat(urls).filter(({ valor }) => !/^data:/i.test(valor)), true);
  } else if (ext === '.js') {
    const modulos = buscarTodos(/\b(?:import|export)\b[^'"`;]*?\bfrom\s*["']([^"']+)["']/g, texto)
      .concat(buscarTodos(/\bimport\s*["']([^"']+)["']/g, texto))
      .concat(buscarTodos(/\bimport\s*\(\s*["']([^"']+)["']/g, texto))
      .concat(buscarTodos(/\bimportScripts\s*\(\s*["']([^"']+)["']/g, texto));
    reportar(modulos.filter(({ valor }) => !valor.startsWith('node:')), true);
    const llamadas = buscarTodos(/\b(?:fetch|register|Request|URL|open)\s*\(\s*["']([^"']+)["']/g, texto);
    reportar(llamadas, false);
  } else if (ext === '.json' && path.basename(ruta) === 'manifest.json') {
    let manifest;
    try {
      manifest = JSON.parse(texto);
    } catch (e) {
      return [`${ruta} no es JSON válido: ${e.message}`];
    }
    const campos = [manifest.start_url, manifest.scope]
      .concat((manifest.icons || []).map((i) => i && i.src))
      .concat((manifest.screenshots || []).map((i) => i && i.src))
      .filter((v) => typeof v === 'string');
    campos.forEach((valor) => {
      if (esExterna(valor)) errores.push(`${ruta} apunta a un recurso externo (${valor}).`);
      else if (esRaizAbsoluta(valor)) errores.push(`${ruta} usa una ruta que empieza con "/" (${valor}).`);
    });
  }
  return [...new Set(errores)];
};

// ---------- 4. precaché del Service Worker ----------

export const extraerPrecache = (textoSw) => {
  const m = /\bPRECACHE\s*=\s*\[([\s\S]*?)\]/.exec(textoSw);
  if (!m) return null;
  return buscarTodos(/["']([^"']+)["']/g, m[1]).map(({ valor }) => valor);
};

// archivos: rutas relativas existentes en el proyecto.
export const revisarPrecache = (textoSw, archivos) => {
  const lista = extraerPrecache(textoSw);
  if (lista === null) return ['sw.js no declara la lista "const PRECACHE = [...]".'];

  const errores = [];
  const existentes = new Set(archivos);
  const listados = new Set();

  lista.forEach((entrada) => {
    if (!entrada.startsWith('./')) {
      errores.push(`sw.js: la entrada de precaché "${entrada}" debe empezar con "./".`);
      return;
    }
    const relativa = entrada.slice(2);
    if (listados.has(relativa)) errores.push(`sw.js: "${entrada}" aparece repetida en el precaché.`);
    listados.add(relativa);
    if (relativa !== '' && !existentes.has(relativa)) {
      errores.push(`sw.js: "${entrada}" está en el precaché pero el archivo no existe.`);
    }
  });

  archivos
    .filter((a) => !esOculto(a))
    .filter((a) => DIRS_PRECACHE.some((d) => a.startsWith(d)) || RAIZ_PRECACHE.includes(a))
    .forEach((a) => {
      if (!listados.has(a)) errores.push(`sw.js: falta "./${a}" en el precaché.`);
    });
  return errores;
};

// ---------- 5. contenido ----------

export const validarLectura = (lectura, nombre = 'lectura') => {
  const errores = [];
  const e = (msg) => errores.push(`${nombre}: ${msg}`);

  if (!lectura || typeof lectura !== 'object' || Array.isArray(lectura)) {
    e('no es un objeto');
    return errores;
  }
  if (!esTextoNoVacio(lectura.id)) e('falta "id"');
  if (!TEMAS.includes(lectura.tema)) e(`"tema" debe ser uno de ${TEMAS.join(', ')}`);
  const nivel = NIVELES[lectura.nivel];
  if (!nivel) e(`"nivel" debe ser uno de ${Object.keys(NIVELES).join(', ')}`);
  if (!esTextoNoVacio(lectura.titulo)) e('falta "titulo"');

  const parrafos = lectura.parrafos;
  if (!Array.isArray(parrafos) || parrafos.length === 0 || !parrafos.every(esTextoNoVacio)) {
    e('"parrafos" debe ser una lista de textos no vacíos');
    return errores;
  }
  const texto = parrafos.join(' ');
  const textoMinusculas = texto.toLowerCase();

  if (nivel) {
    const palabras = contarPalabras(texto);
    if (palabras < nivel.min || palabras > nivel.max) {
      e(`tiene ${palabras} palabras; el nivel ${lectura.nivel} pide de ${nivel.min} a ${nivel.max}`);
    }
  }

  if (lectura.glosario !== undefined) {
    if (!Array.isArray(lectura.glosario)) {
      e('"glosario" debe ser una lista');
    } else {
      const vistas = new Set();
      lectura.glosario.forEach((g, i) => {
        if (!g || !esTextoNoVacio(g.palabra) || !esTextoNoVacio(g.significado)) {
          e(`glosario[${i}] necesita "palabra" y "significado"`);
          return;
        }
        const clave = g.palabra.toLowerCase();
        if (vistas.has(clave)) e(`glosario: "${g.palabra}" está repetida`);
        vistas.add(clave);
        if (!textoMinusculas.includes(clave)) e(`glosario: "${g.palabra}" no aparece en el texto`);
      });
    }
  }

  const preguntas = lectura.preguntas;
  if (!Array.isArray(preguntas) || preguntas.length === 0) {
    e('"preguntas" debe ser una lista no vacía');
    return errores;
  }
  if (nivel && preguntas.length !== nivel.preguntas) {
    e(`tiene ${preguntas.length} preguntas; el nivel ${lectura.nivel} pide ${nivel.preguntas}`);
  }

  const ids = new Set();
  const tipos = new Set();
  preguntas.forEach((p, i) => {
    const donde = `pregunta ${p && p.id ? p.id : '#' + (i + 1)}`;
    if (!p || typeof p !== 'object') {
      e(`${donde} no es un objeto`);
      return;
    }
    if (!esTextoNoVacio(p.id)) e(`${donde}: falta "id"`);
    else if (ids.has(p.id)) e(`id de pregunta repetido: "${p.id}"`);
    ids.add(p.id);

    if (!TIPOS_PREGUNTA.includes(p.tipo)) e(`${donde}: tipo "${p.tipo}" no válido`);
    else tipos.add(p.tipo);

    if (!esTextoNoVacio(p.pregunta)) e(`${donde}: falta el texto de la pregunta`);

    if (!Array.isArray(p.opciones) || p.opciones.length < 2 || !p.opciones.every(esTextoNoVacio)) {
      e(`${donde}: "opciones" debe tener al menos 2 textos`);
    } else {
      const unicas = new Set(p.opciones.map((o) => o.trim().toLowerCase()));
      if (unicas.size !== p.opciones.length) e(`${donde}: hay opciones repetidas`);
      if (!Number.isInteger(p.correcta) || p.correcta < 0 || p.correcta >= p.opciones.length) {
        e(`${donde}: "correcta" (${p.correcta}) está fuera de rango 0-${p.opciones.length - 1}`);
      }
    }

    if (!esTextoNoVacio(p.explicacion)) e(`${donde}: falta "explicacion"`);
    else if (RE_LETRA.test(p.explicacion)) {
      e(`${donde}: la explicación menciona una opción por letra; las opciones se mezclan`);
    }

    if (!esTextoNoVacio(p.evidencia)) e(`${donde}: falta "evidencia"`);
    else if (!texto.includes(p.evidencia)) e(`${donde}: la evidencia no aparece tal cual en el texto: "${p.evidencia}"`);
  });

  TIPOS_OBLIGATORIOS.forEach((t) => {
    if (!tipos.has(t)) e(`falta al menos una pregunta de tipo "${t}"`);
  });
  return errores;
};

export const validarVerbosIrregulares = (verbos, nombre = 'verbos-irregulares.json', regulares = null) => {
  if (!Array.isArray(verbos)) return [`${nombre}: debe ser una lista`];
  const errores = [];
  const bases = new Set();
  const listaValida = (v) => Array.isArray(v) && v.length > 0 && v.every(esTextoNoVacio);
  const basesRegulares = regulares ? new Set(regulares.map((r) => r && r.base)) : null;
  verbos.forEach((v, i) => {
    const donde = `${nombre}: ${v && v.base ? v.base : '#' + (i + 1)}`;
    if (!v || !esTextoNoVacio(v.base)) {
      errores.push(`${donde}: falta "base"`);
      return;
    }
    if (bases.has(v.base)) errores.push(`${nombre}: verbo repetido "${v.base}"`);
    bases.add(v.base);
    const pasadoOk = listaValida(v.pasado);
    const participioOk = listaValida(v.participio);
    if (!pasadoOk) errores.push(`${donde}: "pasado" debe ser una lista no vacía`);
    if (!participioOk) errores.push(`${donde}: "participio" debe ser una lista no vacía`);
    if (pasadoOk && new Set(v.pasado).size !== v.pasado.length) errores.push(`${donde}: "pasado" tiene formas repetidas`);
    if (participioOk && new Set(v.participio).size !== v.participio.length) errores.push(`${donde}: "participio" tiene formas repetidas`);
    if (!PATRONES.includes(v.patron)) errores.push(`${donde}: patrón "${v.patron}" no válido`);
    else if (pasadoOk && participioOk && patronDe(v.base, v.pasado[0], v.participio[0]) !== v.patron) {
      errores.push(`${donde}: el patrón debe ser ${patronDe(v.base, v.pasado[0], v.participio[0])} según la primera forma de cada lista`);
    }
    if (!esTextoNoVacio(v.significado)) errores.push(`${donde}: falta "significado"`);
    if (!esTextoNoVacio(v.ejemplo)) errores.push(`${donde}: falta "ejemplo"`);
    else if (pasadoOk && !formaEnEjemplo(v)) errores.push(`${donde}: el ejemplo debe usar una forma del pasado`);
    if (!MAZOS.includes(v.mazo)) errores.push(`${donde}: "mazo" debe ser 1, 2 o 0 (consulta)`);
    if (v.comparaCon !== undefined && basesRegulares && !basesRegulares.has(v.comparaCon)) {
      errores.push(`${donde}: comparaCon "${v.comparaCon}" no está en verbos-regulares.json`);
    }
    if (v.distractores !== undefined && pasadoOk) {
      if (!listaValida(v.distractores) || v.distractores.length < 3) errores.push(`${donde}: "distractores" necesita al menos 3 formas`);
      else if (v.distractores.some((d) => d.toLowerCase() === formaEnEjemplo(v))) errores.push(`${donde}: un distractor es la respuesta correcta`);
    }
  });
  return errores;
};

// Mazo 1: los 60 más usados; mazo 2: los 60 siguientes (PLAN.md, Fase 4).
export const revisarMazos = (verbos, nombre = 'verbos-irregulares.json') => MAZOS.filter((m) => m > 0)
  .map((m) => [m, verbos.filter((v) => v && v.mazo === m).length])
  .filter(([, n]) => n !== VERBOS_POR_MAZO)
  .map(([m, n]) => `${nombre}: el mazo ${m} tiene ${n} verbos (deben ser ${VERBOS_POR_MAZO})`);

export const validarVerbosRegulares = (verbos, nombre = 'verbos-regulares.json', irregulares = null) => {
  if (!Array.isArray(verbos)) return [`${nombre}: debe ser una lista`];
  const errores = [];
  const bases = new Set();
  const basesIrregulares = irregulares ? new Set(irregulares.map((v) => v && v.base)) : new Set();
  verbos.forEach((v, i) => {
    const donde = `${nombre}: ${v && v.base ? v.base : '#' + (i + 1)}`;
    if (!v || !esTextoNoVacio(v.base)) {
      errores.push(`${donde}: falta "base"`);
      return;
    }
    if (bases.has(v.base)) errores.push(`${nombre}: verbo repetido "${v.base}"`);
    if (basesIrregulares.has(v.base)) errores.push(`${donde}: también está en verbos-irregulares.json`);
    bases.add(v.base);
    if (!Object.keys(SONIDOS_ED).includes(v.sonido)) errores.push(`${donde}: "sonido" debe ser t, d o id`);
    if (!Object.keys(REGLAS_ESCRITURA).includes(v.regla)) errores.push(`${donde}: regla "${v.regla}" no válida`);
    else if (v.pasado !== pasadoRegular(v.base, v.regla)) errores.push(`${donde}: con la regla "${v.regla}" el pasado es ${pasadoRegular(v.base, v.regla)}`);
    if (!esTextoNoVacio(v.significado)) errores.push(`${donde}: falta "significado"`);
    if (!esTextoNoVacio(v.ejemplo)) errores.push(`${donde}: falta "ejemplo"`);
    else if (!(v.ejemplo.toLowerCase().match(/[a-z]+/g) || []).includes(v.pasado)) errores.push(`${donde}: el ejemplo debe usar "${v.pasado}"`);
  });
  return errores;
};

// ---------- consejos de estructura ----------

const ordenarSinMayusculas = (palabras) => palabras.map((p) => p.toLowerCase()).sort().join('\u0000');

const validarEjercicio = (ej, donde) => {
  const errores = [];
  const e = (msg) => errores.push(`${donde}: ${msg}`);
  if (!TIPOS_EJERCICIO.includes(ej.tipo)) {
    e(`tipo "${ej.tipo}" no válido`);
    return errores;
  }
  if (!esTextoNoVacio(ej.explicacion)) e('falta "explicacion"');
  else if (RE_LETRA.test(ej.explicacion)) e('la explicación menciona una opción por letra; las opciones se mezclan');
  if (ej.tipo === 'elegir') {
    if (!esTextoNoVacio(ej.pregunta)) e('falta "pregunta"');
    if (!Array.isArray(ej.opciones) || ej.opciones.length < 2 || !ej.opciones.every(esTextoNoVacio)) e('necesita al menos 2 opciones');
    else {
      if (new Set(ej.opciones.map((o) => o.trim().toLowerCase())).size !== ej.opciones.length) e('hay opciones repetidas');
      if (!Number.isInteger(ej.correcta) || ej.correcta < 0 || ej.correcta >= ej.opciones.length) e(`"correcta" (${ej.correcta}) fuera de rango`);
    }
  }
  if (ej.tipo === 'completar') {
    if (!esTextoNoVacio(ej.instruccion)) e('falta "instruccion"');
    if (!esTextoNoVacio(ej.oracion) || ej.oracion.split(HUECO).length !== 2) e(`"oracion" debe tener un solo hueco ${HUECO}`);
    if (!Array.isArray(ej.respuestas) || !ej.respuestas.length || !ej.respuestas.every(esTextoNoVacio)) e('"respuestas" debe ser una lista no vacía');
  }
  if (ej.tipo === 'ordenar') {
    if (!esTextoNoVacio(ej.traduccion)) e('falta "traduccion"');
    if (!Array.isArray(ej.palabras) || ej.palabras.length < 3 || !ej.palabras.every((p) => esTextoNoVacio(p) && !/\s/.test(p))) {
      e('"palabras" necesita al menos 3 palabras sin espacios');
    } else {
      if (!FINALES.includes(ej.final)) e(`"final" debe ser ${FINALES.join(' ')}`);
      if (/[.?!]$/.test(ej.palabras[ej.palabras.length - 1])) e('la puntuación final va en "final", no en la última palabra');
      (ej.alternativas || []).forEach((alt, i) => {
        if (!Array.isArray(alt) || ordenarSinMayusculas(alt) !== ordenarSinMayusculas(ej.palabras)) e(`la alternativa ${i + 1} no usa las mismas palabras`);
      });
    }
  }
  return errores;
};

export const validarGramatica = (consejos, nombre = 'gramatica.json') => {
  if (!Array.isArray(consejos)) return [`${nombre}: debe ser una lista`];
  const errores = [];
  const ids = new Set();
  consejos.forEach((c, i) => {
    const donde = `${nombre}: ${c && c.id ? c.id : '#' + (i + 1)}`;
    const e = (msg) => errores.push(`${donde}: ${msg}`);
    if (!c || !/^g\d\d$/.test(c.id)) {
      errores.push(`${donde}: el id debe ser gNN`);
      return;
    }
    if (ids.has(c.id)) e('id repetido');
    ids.add(c.id);
    if (c.numero !== i + 1) e(`"numero" debe ser ${i + 1} (el orden de la lista)`);
    if (c.id !== 'g' + String(i + 1).padStart(2, '0')) e(`el id debe ser g${String(i + 1).padStart(2, '0')}`);
    ['titulo', 'regla', 'formula'].forEach((campo) => { if (!esTextoNoVacio(c[campo])) e(`falta "${campo}"`); });
    if (!Array.isArray(c.ejemplos) || c.ejemplos.length !== CONSEJO.ejemplos || !c.ejemplos.every((x) => x && esTextoNoVacio(x.en) && esTextoNoVacio(x.es))) {
      e(`necesita ${CONSEJO.ejemplos} ejemplos con "en" y "es"`);
    }
    if (!Array.isArray(c.errores) || c.errores.length !== CONSEJO.errores
      || !c.errores.every((x) => x && esTextoNoVacio(x.mal) && esTextoNoVacio(x.bien) && esTextoNoVacio(x.explicacion) && x.mal !== x.bien)) {
      e(`necesita ${CONSEJO.errores} errores típicos con "mal", "bien" y "explicacion"`);
    }
    if (!Array.isArray(c.ejercicios) || c.ejercicios.length !== CONSEJO.ejercicios) {
      e(`necesita ${CONSEJO.ejercicios} ejercicios`);
      return;
    }
    const idsEj = new Set();
    c.ejercicios.forEach((ej, j) => {
      const dondeEj = `${donde} ${ej && ej.id ? ej.id : '#' + (j + 1)}`;
      if (!ej || !esTextoNoVacio(ej.id)) {
        errores.push(`${dondeEj}: falta "id"`);
        return;
      }
      if (idsEj.has(ej.id)) errores.push(`${dondeEj}: id repetido`);
      idsEj.add(ej.id);
      errores.push(...validarEjercicio(ej, dondeEj));
    });
    TIPOS_EJERCICIO.forEach((t) => {
      if (!c.ejercicios.some((ej) => ej && ej.tipo === t)) e(`falta al menos un ejercicio de tipo "${t}"`);
    });
  });
  return errores;
};

// Una pregunta de lectura puede enlazar a un consejo ("consejo": "g03") o a un verbo ("verbo": "give").
export const revisarEnlacesLecturas = (lecturas, consejos, irregulares) => {
  const idsConsejos = new Set((consejos || []).map((c) => c && c.id));
  const bases = new Set((irregulares || []).map((v) => v && v.base));
  const errores = [];
  lecturas.forEach((l) => (l.preguntas || []).forEach((p) => {
    if (!p) return;
    if (p.consejo !== undefined && !idsConsejos.has(p.consejo)) errores.push(`${l.id} ${p.id}: el consejo "${p.consejo}" no existe en gramatica.json`);
    if (p.verbo !== undefined && !bases.has(p.verbo)) errores.push(`${l.id} ${p.id}: el verbo "${p.verbo}" no está en verbos-irregulares.json`);
  }));
  return errores;
};

// ---------- frases de trabajo ----------

export const FRASES_POR_SITUACION = 10; // sección 3.4

export const validarFrases = (situaciones, nombre = 'frases.json') => {
  if (!Array.isArray(situaciones)) return [`${nombre}: debe ser una lista`];
  const errores = [];
  const idsSituacion = new Set();
  const idsFrase = new Set();
  const respuestas = new Map();
  situaciones.forEach((s, i) => {
    const donde = `${nombre}: ${s && s.id ? s.id : '#' + (i + 1)}`;
    if (!s || !/^[a-z]+$/.test(s.id || '')) {
      errores.push(`${donde}: el id debe ser una palabra en minúsculas`);
      return;
    }
    if (s.id === 'favoritas' || s.id === 'todas') errores.push(`${donde}: "${s.id}" está reservado`);
    if (idsSituacion.has(s.id)) errores.push(`${donde}: id repetido`);
    idsSituacion.add(s.id);
    if (!esTextoNoVacio(s.titulo)) errores.push(`${donde}: falta "titulo"`);
    if (!esTextoNoVacio(s.descripcion)) errores.push(`${donde}: falta "descripcion"`);
    if (!Array.isArray(s.frases) || s.frases.length !== FRASES_POR_SITUACION) {
      errores.push(`${donde}: necesita ${FRASES_POR_SITUACION} frases`);
      return;
    }
    s.frases.forEach((f, j) => {
      const dondeF = `${donde} ${f && f.id ? f.id : '#' + (j + 1)}`;
      const e = (msg) => errores.push(`${dondeF}: ${msg}`);
      if (!f || !esTextoNoVacio(f.id)) {
        errores.push(`${dondeF}: falta "id"`);
        return;
      }
      if (idsFrase.has(f.id)) e('id repetido (debe ser único en todo el archivo)');
      idsFrase.add(f.id);
      ['en', 'es', 'cuando', 'respuesta', 'clave'].forEach((campo) => { if (!esTextoNoVacio(f[campo])) e(`falta "${campo}"`); });
      if (!Object.keys(TONOS).includes(f.tono)) e(`tono "${f.tono}" no válido (formal, neutral o informal)`);
      if (esTextoNoVacio(f.en)) {
        if (!/[.?!]$/.test(f.en)) e('"en" debe terminar en . ? o !');
        const n = partirFrase(f.en).palabras.length;
        if (n < 2 || n > MAX_PALABRAS_ORDENAR) e(`"en" tiene ${n} palabras; para ordenarla debe tener de 2 a ${MAX_PALABRAS_ORDENAR}`);
        if (esTextoNoVacio(f.clave) && vecesClave(f.en, f.clave) !== 1) e(`la clave "${f.clave}" debe aparecer una sola vez, como palabra completa`);
      }
      if (!Array.isArray(f.distractores) || f.distractores.length !== 2 || !f.distractores.every(esTextoNoVacio)) e('necesita 2 "distractores"');
      else if (f.distractores.includes(f.respuesta)) e('un distractor es igual a la respuesta');
      if (esTextoNoVacio(f.respuesta)) {
        if (respuestas.has(f.respuesta)) e(`la respuesta repite la de ${respuestas.get(f.respuesta)}`);
        respuestas.set(f.respuesta, f.id);
      }
    });
  });
  return errores;
};

// ---------- práctica tipo TOEFL ----------

export const TOEFL = { huecos: [8, 12], palabras: [3, 12], frasesRepetir: 7, opciones: 4, preguntasDiaria: [2, 4] };

const mismasPalabras = (a, b) => a.length === b.length
  && a.map((x) => x.toLowerCase()).sort().join('|') === b.map((x) => x.toLowerCase()).sort().join('|');
const cuentaPalabras = (t) => t.trim().split(/\s+/).length;

export const validarToefl = (datos, nombre = 'toefl.json') => {
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) return [`${nombre}: debe ser un objeto con una lista por tarea`];
  const errores = [];
  Object.keys(TAREAS).forEach((tarea) => {
    const lista = datos[tarea];
    if (!Array.isArray(lista) || !lista.length) {
      errores.push(`${nombre}: falta la tarea "${tarea}"`);
      return;
    }
    const ids = new Set();
    lista.forEach((it, i) => {
      const donde = `${nombre}: ${tarea} ${it && it.id ? it.id : '#' + (i + 1)}`;
      const e = (m) => errores.push(`${donde}: ${m}`);
      if (!it || !esTextoNoVacio(it.id)) {
        e('falta "id"');
        return;
      }
      if (ids.has(it.id)) e('id repetido');
      ids.add(it.id);
      if (it.explicacion !== undefined && RE_LETRA.test(it.explicacion)) e('la explicación nombra una opción por letra');
      if (tarea === 'completar') {
        if (!esTextoNoVacio(it.titulo) || !esTextoNoVacio(it.texto)) {
          e('faltan "titulo" o "texto"');
          return;
        }
        const huecos = huecosDe(it.texto);
        if (huecos.length < TOEFL.huecos[0] || huecos.length > TOEFL.huecos[1]) e(`tiene ${huecos.length} palabras para completar; deben ser de ${TOEFL.huecos[0]} a ${TOEFL.huecos[1]}`);
        huecos.filter((h) => !/^[A-Za-z]{2,}$/.test(h.palabra)).forEach((h) => e(`"[${h.palabra}]" debe ser una sola palabra de 2 letras o más`));
        if (/\[/.test(it.texto.split(/(?<=[.!?])\s/)[0])) e('la primera oración va completa (sin huecos), como en el examen');
      } else if (tarea === 'construir') {
        if (!esTextoNoVacio(it.contexto)) e('falta "contexto"');
        if (!Array.isArray(it.palabras) || it.palabras.length < TOEFL.palabras[0] || it.palabras.length > TOEFL.palabras[1]) e(`"palabras" debe tener de ${TOEFL.palabras[0]} a ${TOEFL.palabras[1]}`);
        if (!FINALES.includes(it.final)) e('"final" debe ser . ? o !');
        if (!esTextoNoVacio(it.explicacion)) e('falta "explicacion"');
        (it.alternativas || []).forEach((alt) => { if (!Array.isArray(alt) || !mismasPalabras(alt, it.palabras || [])) e('una alternativa no usa las mismas palabras'); });
      } else if (tarea === 'escuchar') {
        if (!esTextoNoVacio(it.audio)) e('falta "audio"');
        if (!Array.isArray(it.opciones) || it.opciones.length !== TOEFL.opciones || new Set(it.opciones).size !== TOEFL.opciones) e(`necesita ${TOEFL.opciones} opciones distintas`);
        else if (!Number.isInteger(it.correcta) || it.correcta < 0 || it.correcta >= it.opciones.length) e('"correcta" fuera de rango');
        if (!esTextoNoVacio(it.explicacion)) e('falta "explicacion"');
      } else if (tarea === 'repetir') {
        if (!esTextoNoVacio(it.titulo) || !esTextoNoVacio(it.situacion)) e('faltan "titulo" o "situacion"');
        if (!Array.isArray(it.frases) || it.frases.length !== TOEFL.frasesRepetir) {
          e(`necesita ${TOEFL.frasesRepetir} frases`);
          return;
        }
        it.frases.forEach((f, j) => {
          if (!f || !esTextoNoVacio(f.en) || !esTextoNoVacio(f.es)) e(`la frase ${j + 1} necesita "en" y "es"`);
          else if (j > 0 && esTextoNoVacio(it.frases[j - 1].en) && cuentaPalabras(f.en) < cuentaPalabras(it.frases[j - 1].en)) e(`la frase ${j + 1} es más corta que la anterior (deben crecer)`);
        });
      } else if (tarea === 'diaria') {
        if (!FORMATOS_DIARIA[it.formato]) e(`formato "${it.formato}" no válido (${Object.keys(FORMATOS_DIARIA).join(', ')})`);
        if (!esTextoNoVacio(it.titulo) || !Array.isArray(it.texto) || !it.texto.every(esTextoNoVacio)) {
          e('faltan "titulo" o "texto" (lista de líneas)');
          return;
        }
        const completo = it.texto.join(' ');
        if (!Array.isArray(it.preguntas) || it.preguntas.length < TOEFL.preguntasDiaria[0] || it.preguntas.length > TOEFL.preguntasDiaria[1]) {
          e(`necesita de ${TOEFL.preguntasDiaria[0]} a ${TOEFL.preguntasDiaria[1]} preguntas`);
          return;
        }
        const idsP = new Set();
        it.preguntas.forEach((p) => {
          const eP = (m) => e(`${p && p.id ? p.id : '?'}: ${m}`);
          if (!p || !esTextoNoVacio(p.id) || idsP.has(p.id)) eP('id vacío o repetido');
          else idsP.add(p.id);
          if (!esTextoNoVacio(p.pregunta)) eP('falta "pregunta"');
          if (!Array.isArray(p.opciones) || p.opciones.length !== TOEFL.opciones || new Set(p.opciones).size !== TOEFL.opciones) eP(`necesita ${TOEFL.opciones} opciones distintas`);
          else if (!Number.isInteger(p.correcta) || p.correcta < 0 || p.correcta >= p.opciones.length) eP('"correcta" fuera de rango');
          if (!esTextoNoVacio(p.explicacion)) eP('falta "explicacion"');
          else if (RE_LETRA.test(p.explicacion)) eP('la explicación nombra una opción por letra');
          if (!esTextoNoVacio(p.evidencia) || !completo.includes(p.evidencia)) eP('la "evidencia" debe ser una cita exacta del texto');
        });
      }
    });
  });
  return errores;
};

// ---------- explorar ----------

export const ARTICULOS_EXPLORAR = 40; // Fase 7

// Solo revisa la forma. Que cada artículo exista y tenga texto se comprueba en línea con tools/explorar.js.
export const validarExplorar = (lista, nombre = 'explorar.json') => {
  if (!Array.isArray(lista)) return [`${nombre}: debe ser una lista`];
  const errores = [];
  if (lista.length !== ARTICULOS_EXPLORAR) errores.push(`${nombre}: tiene ${lista.length} artículos; deben ser ${ARTICULOS_EXPLORAR}`);
  const vistos = new Set();
  lista.forEach((a, i) => {
    const donde = `${nombre}: ${a && a.titulo ? a.titulo : '#' + (i + 1)}`;
    if (!a || !esTextoNoVacio(a.titulo)) {
      errores.push(`${donde}: falta "titulo"`);
      return;
    }
    if (a.titulo !== a.titulo.trim() || /[#<>[\]{}|_]/.test(a.titulo)) errores.push(`${donde}: título no válido (usa espacios, no guiones bajos)`);
    if (vistos.has(a.titulo)) errores.push(`${donde}: título repetido`);
    vistos.add(a.titulo);
    if (!esTextoNoVacio(a.es)) errores.push(`${donde}: falta "es" (título en español)`);
    if (!Object.keys(TEMAS_EXPLORAR).includes(a.tema)) errores.push(`${donde}: tema "${a.tema}" no válido (${Object.keys(TEMAS_EXPLORAR).join(', ')})`);
  });
  return errores;
};

// Revisa todos los JSON de data/. leer(ruta) devuelve el texto de un archivo.
export const revisarContenido = (archivos, leer) => {
  const errores = [];
  const parsear = (ruta) => {
    try {
      return { ok: true, valor: JSON.parse(leer(ruta)) };
    } catch (err) {
      errores.push(`${ruta} no es JSON válido: ${err.message}`);
      return { ok: false };
    }
  };

  const idsLecturas = new Map();
  const lecturasLeidas = [];
  archivos
    .filter((a) => /^data\/lecturas\/[^/]+\.json$/.test(a) && a !== 'data/lecturas/indice.json')
    .forEach((ruta) => {
      const r = parsear(ruta);
      if (!r.ok) return;
      errores.push(...validarLectura(r.valor, ruta));
      if (r.valor && typeof r.valor === 'object') lecturasLeidas.push(r.valor);
      const id = r.valor && r.valor.id;
      if (typeof id === 'string') {
        if (idsLecturas.has(id)) errores.push(`${ruta}: id "${id}" repetido (también en ${idsLecturas.get(id)})`);
        idsLecturas.set(id, ruta);
        if (path.posix.basename(ruta, '.json') !== id) errores.push(`${ruta}: el archivo debe llamarse ${id}.json`);
      }
    });

  const otros = {};
  archivos
    .filter((a) => a.startsWith('data/') && a.endsWith('.json') && !a.startsWith('data/lecturas/'))
    .forEach((ruta) => {
      const r = parsear(ruta);
      if (r.ok) otros[ruta] = r.valor;
    });
  const irregulares = otros['data/verbos-irregulares.json'];
  const regulares = otros['data/verbos-regulares.json'];
  if (irregulares !== undefined) {
    errores.push(...validarVerbosIrregulares(irregulares, 'data/verbos-irregulares.json', Array.isArray(regulares) ? regulares : null));
    if (Array.isArray(irregulares)) errores.push(...revisarMazos(irregulares, 'data/verbos-irregulares.json'));
  }
  if (otros['data/toefl.json'] !== undefined) errores.push(...validarToefl(otros['data/toefl.json'], 'data/toefl.json'));
  if (otros['data/explorar.json'] !== undefined) errores.push(...validarExplorar(otros['data/explorar.json'], 'data/explorar.json'));
  if (otros['data/frases.json'] !== undefined) errores.push(...validarFrases(otros['data/frases.json'], 'data/frases.json'));
  const consejos = otros['data/gramatica.json'];
  if (consejos !== undefined) errores.push(...validarGramatica(consejos, 'data/gramatica.json'));
  errores.push(...revisarEnlacesLecturas(lecturasLeidas,
    Array.isArray(consejos) ? consejos : [], Array.isArray(irregulares) ? irregulares : []));
  if (regulares !== undefined) {
    errores.push(...validarVerbosRegulares(regulares, 'data/verbos-regulares.json', Array.isArray(irregulares) ? irregulares : null));
  }
  if (archivos.includes('data/lecturas/indice.json')) {
    const r = parsear('data/lecturas/indice.json');
    if (r.ok) errores.push(...revisarIndice(r.valor, lecturasLeidas));
  } else if (lecturasLeidas.length) {
    errores.push('Falta data/lecturas/indice.json. Genéralo con: node tools/indice.js');
  }
  return errores;
};

// El índice debe ser exactamente el que genera tools/indice.js.
export const revisarIndice = (indice, lecturas) => {
  const esperado = generarIndice(lecturas);
  if (JSON.stringify(indice) === JSON.stringify(esperado)) return [];
  return ['data/lecturas/indice.json no coincide con las lecturas. Regéneralo con: node tools/indice.js'];
};

// ---------- todo junto ----------

export const verificarProyecto = (raiz) => {
  const archivos = listarArchivos(raiz);
  const leer = (ruta) => fs.readFileSync(path.join(raiz, ruta), 'utf8');
  const errores = [];

  archivos
    .filter((a) => /\.(js|html)$/i.test(a))
    .forEach((a) => errores.push(...revisarAsincronia(a, leer(a))));

  archivos
    .filter((a) => /\.(js|html)$/i.test(a) && !a.startsWith('tools/') && !a.startsWith('tests/'))
    .forEach((a) => errores.push(...revisarHtmlInseguro(a, leer(a))));

  if (archivos.includes('package.json')) errores.push(...revisarPackage(leer('package.json')));
  else errores.push('Falta package.json.');

  archivos
    .filter((a) => /\.(js|html|css)$/i.test(a) || a === 'manifest.json')
    .filter((a) => !a.startsWith('tools/') && !a.startsWith('tests/'))
    .forEach((a) => errores.push(...revisarRutas(a, leer(a))));

  if (archivos.includes('sw.js')) errores.push(...revisarPrecache(leer('sw.js'), archivos));
  else errores.push('Falta sw.js.');

  errores.push(...revisarContenido(archivos, leer));
  return { archivos: archivos.length, errores };
};

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (esPrincipal) {
  const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const { archivos, errores } = verificarProyecto(raiz);
  if (errores.length > 0) {
    console.error(`Verificador: ${errores.length} error(es) en ${archivos} archivos revisados.\n`);
    errores.forEach((msg) => console.error('  ✗ ' + msg));
    process.exitCode = 1;
  } else {
    console.log(`Verificador: todo correcto (${archivos} archivos revisados).`);
  }
}
