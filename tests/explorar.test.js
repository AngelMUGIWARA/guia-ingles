import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  urlArticuloApi, urlArticuloWeb, interpretarWikipedia, dividirArticulo, trozosDeTexto, normalizarPalabra,
  oracionConPalabra, urlDiccionario, formaBaseDe, interpretarDiccionario, oraciones, generarQuiz, TEMAS_EXPLORAR
} from '../js/logica/explorar.js';
import { generador } from '../js/logica/quiz.js';

// Respuestas reducidas con la forma real de las APIs (probadas en la Fase 7).
const TEXTO = 'The water cycle is the cycle that water goes through on Earth.\n\n\n== Overview ==\n'
  + 'Water is essential for life as we know it. It is present throughout the Solar System, and was part of the Earth from its formation. '
  + 'The source of the water was the same as the source of the rock.\n\n\n== Processes ==\n\n\n=== Evaporation ===\n'
  + 'The cycle starts when water underground evaporates. Evaporation means the sun heats the water until it turns into vapor. '
  + 'Plants also release water vapor from their leaves during the warm months.\n\n\n== Related pages ==\nRain\nCloud\n';
const WIKI = { batchcomplete: true, query: { pages: [{ pageid: 4056, ns: 0, title: 'Water cycle', extract: TEXTO }] } };
const WIKI_FALTA = { batchcomplete: true, query: { pages: [{ ns: 0, title: 'Zzqqx', missing: true }] } };
const fuente = (palabra) => ({ url: 'https://en.wiktionary.org/wiki/' + palabra, license: { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' } });
const sentido = (definition, extra = {}) => Object.assign({ definition, tags: [], examples: [], quotes: [], synonyms: [], antonyms: [], translations: [], subsenses: [] }, extra);
const HOUSE = {
  word: 'house',
  entries: [
    { language: { code: 'en', name: 'English' }, partOfSpeech: 'noun', pronunciations: [{ type: 'ipa', text: '/haʊs/', tags: ['UK'] }, { type: 'ipa', text: '/hʌʊs/', tags: ['General American'] }],
      senses: [sentido('A structure built or serving as an abode of human beings.', { examples: ['This is my house.'] }), sentido('A container.')] },
    { language: { code: 'en', name: 'English' }, partOfSpeech: 'verb', pronunciations: [],
      senses: [sentido('To keep within a structure.', { translations: [{ language: { code: 'ast', name: 'Asturian' }, word: 'atroxar' }, { language: { code: 'es', name: 'Spanish' }, word: 'almacenar' }] }),
        sentido('To admit to residence.', { translations: [{ language: { code: 'es', name: 'Spanish' }, word: 'alojar' }, { language: { code: 'es', name: 'Spanish' }, word: 'almacenar' }] })] }
  ],
  source: fuente('house')
};
const WENT = { word: 'went', entries: [{ language: { code: 'en' }, partOfSpeech: 'verb', pronunciations: [], senses: [sentido('simple past of go', { tags: ['form of', 'past'] })] }], source: fuente('went') };
const VACIA = { word: 'zzqqx', entries: [], source: { url: 'https://en.wiktionary.org', license: {} } };

test('la lista de Explorar: 40 títulos, 20 por tema', () => {
  const lista = JSON.parse(fs.readFileSync(new URL('../data/explorar.json', import.meta.url), 'utf8'));
  assert.equal(lista.length, 40);
  Object.keys(TEMAS_EXPLORAR).forEach((t) => assert.equal(lista.filter((a) => a.tema === t).length, 20, t));
});

test('URL de Wikipedia con origin=* y título codificado', () => {
  const url = urlArticuloApi('Water cycle');
  assert.ok(url.startsWith('https://simple.wikipedia.org/w/api.php?'));
  assert.ok(url.includes('origin=*') && url.includes('explaintext=1') && url.includes('redirects=1'));
  assert.ok(url.endsWith('titles=Water%20cycle'));
  assert.equal(urlArticuloWeb('Water cycle'), 'https://simple.wikipedia.org/wiki/Water_cycle');
});

test('Wikipedia: artículo existente y faltante', () => {
  const a = interpretarWikipedia(WIKI);
  assert.equal(a.titulo, 'Water cycle');
  assert.ok(a.texto.startsWith('The water cycle'));
  assert.equal(a.url, 'https://simple.wikipedia.org/wiki/Water_cycle');
  assert.equal(interpretarWikipedia(WIKI_FALTA), null);
  assert.equal(interpretarWikipedia({}), null);
  assert.equal(interpretarWikipedia(null), null);
});

test('dividir el artículo: títulos, párrafos y sin secciones de enlaces', () => {
  const bloques = dividirArticulo(TEXTO);
  assert.deepEqual(bloques.filter((b) => b.tipo === 'titulo').map((b) => b.texto), ['Overview', 'Evaporation'], '"Processes" no tiene párrafo propio');
  assert.equal(bloques.find((b) => b.texto === 'Evaporation').nivel, 3);
  assert.ok(!bloques.some((b) => b.texto === 'Rain' || b.texto === 'Related pages'));
  assert.equal(bloques[0].tipo, 'parrafo');
});

test('trozos: las palabras se pueden tocar y el resto queda igual', () => {
  const trozos = trozosDeTexto("It's 25%, isn't it?");
  assert.deepEqual(trozos.filter((t) => t.palabra).map((t) => t.palabra), ["It's", "isn't", 'it']);
  assert.equal(trozos.map((t) => t.palabra || t.texto).join(''), "It's 25%, isn't it?");
  assert.deepEqual(trozosDeTexto('...'), [{ texto: '...' }]);
});

test('palabra para el diccionario', () => {
  assert.equal(normalizarPalabra('Earth’s'), 'earth');
  assert.equal(normalizarPalabra('Volcanoes'), 'volcanoes');
  assert.equal(normalizarPalabra("isn't"), "isn't");
  assert.equal(urlDiccionario('House'), 'https://freedictionaryapi.com/api/v1/entries/en/house?translations=true');
  assert.equal(oracionConPalabra('The sun heats it. Plants release vapor.', 'Plants'), 'Plants release vapor.');
  assert.equal(oracionConPalabra('Nothing here.', 'cloud'), null);
});

test('diccionario: acepciones, IPA americana y traducciones al español sin repetir', () => {
  const e = interpretarDiccionario(HOUSE);
  assert.equal(e.palabra, 'house');
  assert.equal(e.ipa, '/hʌʊs/');
  assert.equal(e.acepciones.length, 3);
  assert.deepEqual(e.acepciones[0], { tipo: 'noun', definicion: 'A structure built or serving as an abode of human beings.', ejemplo: 'This is my house.' });
  assert.equal(e.acepciones[2].tipo, 'verb');
  assert.deepEqual(e.traducciones, ['almacenar', 'alojar']);
  assert.equal(e.fuente, 'https://en.wiktionary.org/wiki/house');
  assert.equal(interpretarDiccionario(VACIA), null);
  assert.equal(interpretarDiccionario({}), null);
});

test('diccionario: una forma ("went") lleva a su base', () => {
  assert.equal(formaBaseDe(WENT), 'go');
  assert.equal(formaBaseDe(HOUSE), null);
  assert.equal(formaBaseDe(VACIA), null);
  assert.equal(interpretarDiccionario(WENT).acepciones.length, 0, 'no muestra "simple past of go" como acepción');
});

test('oraciones', () => {
  assert.deepEqual(oraciones('One two. Three four? Five six! e.g. seven'), ['One two.', 'Three four?', 'Five six! e.g. seven']);
});

test('mini quiz: huecos con palabras del propio artículo', () => {
  const preguntas = generarQuiz(TEXTO, generador(7));
  assert.ok(preguntas.length >= 2 && preguntas.length <= 5, String(preguntas.length));
  const palabras = new Set(TEXTO.toLowerCase().match(/[a-z]+/g));
  preguntas.forEach((p) => {
    assert.equal((p.oracion.match(/_____/g) || []).length, 1);
    assert.equal(p.opciones.length, 4);
    assert.equal(new Set(p.opciones).size, 4);
    assert.ok(p.opciones.includes(p.correcta));
    p.opciones.forEach((o) => assert.ok(palabras.has(o), o));
    // Ningún distractor completa también la oración original.
    p.opciones.filter((o) => o !== p.correcta).forEach((o) => assert.ok(!new RegExp(`\\b${o}\\b`).test(p.oracion), o));
    assert.ok(TEXTO.replace(/\s+/g, ' ').includes(p.oracion.replace('_____', p.correcta)));
  });
  assert.equal(new Set(preguntas.map((p) => p.correcta)).size, preguntas.length, 'respuestas distintas');
  assert.deepEqual(generarQuiz(TEXTO, generador(7)), preguntas, 'misma semilla, mismo quiz');
});

test('mini quiz: nunca un hueco dentro de una palabra con guion', () => {
  const texto = 'A single 14-million-year-old specimen was found near the river. '.repeat(1) + 'Scientists studied several ancient rivers carefully. Glaciers moved enormous stones across valleys slowly. Farmers planted different seeds every spring season.';
  generarQuiz(texto, generador(3), 10).forEach((p) => assert.ok(!/-_____|_____-/.test(p.oracion), p.oracion));
});

test('mini quiz: texto sin suficientes palabras', () => {
  assert.deepEqual(generarQuiz('Short.', generador(1)), []);
});
