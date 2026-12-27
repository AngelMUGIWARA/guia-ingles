// Genera data/lecturas/indice.json a partir de las lecturas.
// Uso: node tools/indice.js   (el verificador falla si el índice no coincide)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carpeta = path.join(raiz, 'data', 'lecturas');

export const CAMPOS_INDICE = ['id', 'tema', 'nivel', 'titulo', 'minutos', 'enfoqueGramatical'];
const ORDEN_TEMAS = ['ciencia', 'cuentos', 'medio_ambiente'];
const ORDEN_NIVELES = ['A2+', 'B1', 'B1+'];

export const entradaDeIndice = (lectura) => Object.fromEntries(CAMPOS_INDICE.map((c) => [c, lectura[c]]));

export const ordenarIndice = (entradas) => entradas.slice().sort((a, b) =>
  ORDEN_NIVELES.indexOf(a.nivel) - ORDEN_NIVELES.indexOf(b.nivel)
  || ORDEN_TEMAS.indexOf(a.tema) - ORDEN_TEMAS.indexOf(b.tema)
  || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

export const generarIndice = (lecturas) => ordenarIndice(lecturas.map(entradaDeIndice));

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (esPrincipal) {
  const lecturas = fs.readdirSync(carpeta)
    .filter((f) => f.endsWith('.json') && f !== 'indice.json')
    .map((f) => JSON.parse(fs.readFileSync(path.join(carpeta, f), 'utf8')));
  const indice = generarIndice(lecturas);
  fs.writeFileSync(path.join(carpeta, 'indice.json'), JSON.stringify(indice, null, 2) + '\n');
  console.log(`data/lecturas/indice.json: ${indice.length} lecturas`);
}
