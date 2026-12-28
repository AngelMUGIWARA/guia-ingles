// Comprueba en línea que los artículos de data/explorar.json existan en
// Simple English Wikipedia y tengan texto suficiente. Necesita internet.
// Uso: node tools/explorar.js [archivo.json]   (código de salida 1 si alguno falla)
//
// No forma parte de tools/verificar.js porque este no debe depender de la red.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { urlArticuloApi, interpretarWikipedia, MIN_CARACTERES_ARTICULO } from '../js/logica/explorar.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const archivo = process.argv[2] ? path.resolve(process.argv[2]) : path.join(raiz, 'data/explorar.json');
const lista = JSON.parse(fs.readFileSync(archivo, 'utf8'));
const PAUSA_MS = 2000; // ser amables con la API: limita las consultas seguidas
const ESPERA_LIMITE_MS = 30000;
const REINTENTOS = 3;

const espera = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// Si la API pide calma (responde texto en vez de JSON, o 429), espera y reintenta.
const consultar = (titulo, intento = 1) => fetch(urlArticuloApi(titulo), { headers: { 'User-Agent': 'guia-ingles-pwa (revisión de contenido)' } })
  .then((r) => r.text().then((texto) => ({ estado: r.status, texto })))
  .then(({ estado, texto }) => {
    const limitado = estado === 429 || /too many requests/i.test(texto.slice(0, 200));
    if (limitado && intento < REINTENTOS) {
      console.log(`      (la API pide calma; espero ${ESPERA_LIMITE_MS / 1000} s)`);
      return espera(ESPERA_LIMITE_MS).then(() => consultar(titulo, intento + 1));
    }
    return JSON.parse(texto);
  });

const revisar = (item) => consultar(item.titulo)
  .then((json) => {
    const articulo = interpretarWikipedia(json);
    if (!articulo) return { item, ok: false, detalle: 'no existe' };
    const n = articulo.texto.length;
    const redirige = articulo.titulo !== item.titulo ? ` (redirige a "${articulo.titulo}")` : '';
    return { item, ok: n >= MIN_CARACTERES_ARTICULO && !redirige, detalle: `${n} caracteres${redirige}` };
  })
  .catch((e) => ({ item, ok: false, detalle: 'error: ' + e.message }));

// Uno por uno: la API solo da el texto completo de un artículo por consulta.
const resultados = [];
lista.reduce((cadena, item) => cadena
  .then(() => revisar(item))
  .then((r) => {
    resultados.push(r);
    console.log(`${r.ok ? 'OK   ' : 'FALLA'} ${item.titulo.padEnd(28)} ${r.detalle}`);
    return espera(PAUSA_MS);
  }), Promise.resolve())
  .then(() => {
    const fallas = resultados.filter((r) => !r.ok);
    console.log(`\n${resultados.length - fallas.length}/${resultados.length} artículos con al menos ${MIN_CARACTERES_ARTICULO} caracteres.`);
    process.exit(fallas.length ? 1 : 0);
  });
