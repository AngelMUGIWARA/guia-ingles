// Revisión de estilo de las lecturas: da AVISOS para que una persona los mire, no errores.
// El verificador comprueba la forma; esto busca pistas de contenido que una máquina solo puede sospechar.
// Uso: node tools/revisar-lecturas.js            (siempre termina con código 0)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carpeta = path.join(raiz, 'data', 'lecturas');

// Sección 3.1: en A2+ no hay presente perfecto, voz pasiva, condicionales ni oraciones de relativo.
// Son aproximaciones: "that" o "if" pueden ser legítimos, por eso solo avisan.
const PARTICIPIOS = 'been|gone|done|seen|made|taken|given|written|known|grown|called|used|built|found|eaten|born|[a-z]+ed';
export const SENALES_A2 = [
  { nombre: 'presente perfecto', re: new RegExp(`\\b(has|have|hasn't|haven't)\\s+(${PARTICIPIOS})\\b`, 'gi') },
  { nombre: 'voz pasiva', re: new RegExp(`\\b(is|are|was|were|be|been)\\s+(${PARTICIPIOS.replace('|[a-z]+ed', '')})\\b`, 'gi') },
  { nombre: 'relativo', re: /\b(who|which|whom|whose)\b/gi },
  { nombre: 'condicional', re: /\b(if|would)\b/gi }
];

// La respuesta correcta no debe delatarse por ser mucho más larga que las demás.
export const correctaDelatora = (p) => {
  if (p.tipo === 'gramatica') return false;
  const largos = p.opciones.map((o) => o.length);
  const otros = largos.filter((_, i) => i !== p.correcta);
  return largos[p.correcta] > Math.max(...otros) * 1.6;
};

export const revisarLectura = (l) => {
  const avisos = [];
  const texto = l.parrafos.join(' ');
  if (l.nivel === 'A2+') {
    SENALES_A2.forEach(({ nombre, re }) => {
      (texto.match(re) || []).forEach((m) => avisos.push(`A2+: posible ${nombre}: «${m}»`));
    });
  }
  l.preguntas.forEach((p) => {
    if (correctaDelatora(p)) avisos.push(`${p.id}: la respuesta correcta es mucho más larga que las demás`);
    const normal = p.opciones.map((o) => o.trim().toLowerCase());
    if (new Set(normal).size !== normal.length) avisos.push(`${p.id}: hay opciones repetidas`);
    if (p.opciones.some((o) => /\b(all|none) of the above\b/i.test(o))) avisos.push(`${p.id}: "all/none of the above" no funciona con opciones mezcladas`);
  });
  return avisos;
};

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (esPrincipal) {
  let total = 0;
  fs.readdirSync(carpeta).filter((f) => f.endsWith('.json') && f !== 'indice.json').sort().forEach((f) => {
    const avisos = revisarLectura(JSON.parse(fs.readFileSync(path.join(carpeta, f), 'utf8')));
    if (avisos.length) console.log(f + '\n' + avisos.map((a) => '  ! ' + a).join('\n'));
    total += avisos.length;
  });
  console.log(total ? `${total} aviso(s) para revisar a mano.` : 'Sin avisos.');
}
