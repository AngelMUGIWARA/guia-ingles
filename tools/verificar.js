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
export const PATRONES = ['AAA', 'ABB', 'ABA', 'ABC'];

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
    else if (/\bopci[oó]n\s+[A-D]\b|\bla\s+[A-D]\b(?!\w)/.test(p.explicacion)) {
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

export const validarVerbosIrregulares = (verbos, nombre = 'verbos-irregulares.json') => {
  if (!Array.isArray(verbos)) return [`${nombre}: debe ser una lista`];
  const errores = [];
  const bases = new Set();
  const listaValida = (v) => Array.isArray(v) && v.length > 0 && v.every(esTextoNoVacio);
  verbos.forEach((v, i) => {
    const donde = `${nombre}: ${v && v.base ? v.base : '#' + (i + 1)}`;
    if (!v || !esTextoNoVacio(v.base)) {
      errores.push(`${donde}: falta "base"`);
      return;
    }
    if (bases.has(v.base)) errores.push(`${nombre}: verbo repetido "${v.base}"`);
    bases.add(v.base);
    if (!listaValida(v.pasado)) errores.push(`${donde}: "pasado" debe ser una lista no vacía`);
    if (!listaValida(v.participio)) errores.push(`${donde}: "participio" debe ser una lista no vacía`);
    if (!PATRONES.includes(v.patron)) errores.push(`${donde}: patrón "${v.patron}" no válido`);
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

  archivos
    .filter((a) => a.startsWith('data/') && a.endsWith('.json') && !a.startsWith('data/lecturas/'))
    .forEach((ruta) => {
      const r = parsear(ruta);
      if (r.ok && ruta === 'data/verbos-irregulares.json') errores.push(...validarVerbosIrregulares(r.valor, ruta));
    });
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
