import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  revisarAsincronia, revisarPackage, revisarRutas, revisarPrecache, extraerPrecache,
  validarLectura, validarVerbosIrregulares, validarVerbosRegulares, revisarMazos, validarGramatica, revisarEnlacesLecturas, validarFrases, validarExplorar, revisarHtmlInseguro, validarToefl, verificarProyecto, contarPalabras
} from '../tools/verificar.js';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, '..');
const ejemplo = () => JSON.parse(fs.readFileSync(path.join(aqui, 'fixtures', 'env-01.json'), 'utf8'));

// Las palabras prohibidas se arman por partes, igual que en el verificador.
const PA = 'as' + 'ync';
const PB = 'aw' + 'ait';

test('el proyecto actual pasa el verificador', () => {
  const { errores } = verificarProyecto(raiz);
  assert.deepEqual(errores, []);
});

test('detecta las palabras prohibidas y su línea', () => {
  const codigo = `const a = 1;\nconst b = () => { ${PB} fetch('./x'); };\n${PA} function f() {}`;
  const errores = revisarAsincronia('js/prueba.js', codigo);
  assert.equal(errores.length, 2);
  assert.match(errores[0], /js\/prueba\.js:2/);
  assert.match(errores[1], /js\/prueba\.js:3/);
});

test('no confunde palabras que solo contienen las prohibidas', () => {
  assert.deepEqual(revisarAsincronia('a.js', 'const asynchronous = 1; const awaiting = 2;'), []);
});

test('package.json sin dependencias pasa y con dependencias falla', () => {
  assert.deepEqual(revisarPackage('{"type":"module","private":true}'), []);
  assert.equal(revisarPackage('{"dependencies":{"dexie":"^4.0.0"}}').length, 1);
  assert.equal(revisarPackage('{"devDependencies":{"vite":"^5"}}').length, 1);
  assert.equal(revisarPackage('no es json').length, 1);
});

test('detecta scripts y estilos externos en HTML y CSS', () => {
  const html = '<script src="https://cdn.example.com/react.js"></script>\n<link rel="stylesheet" href="//fonts.example.com/a.css">';
  assert.equal(revisarRutas('index.html', html).length, 2);
  assert.equal(revisarRutas('css/a.css', '@import url("https://x.com/a.css");').length, 1);
  assert.equal(revisarRutas('js/a.js', "import x from 'https://esm.sh/dexie';").length, 1);
});

test('permite enlaces <a> externos pero no rutas que empiezan con "/"', () => {
  assert.deepEqual(revisarRutas('index.html', '<a href="https://freedictionaryapi.com">crédito</a>'), []);
  assert.equal(revisarRutas('index.html', '<a href="/lecturas">x</a>').length, 1);
  assert.equal(revisarRutas('index.html', '<script type="module" src="/js/app.js"></script>').length, 1);
  assert.equal(revisarRutas('js/app.js', "navigator.serviceWorker.register('/sw.js');").length, 1);
  assert.equal(revisarRutas('css/a.css', 'body { background: url(/icons/a.png); }').length, 1);
  assert.equal(revisarRutas('manifest.json', '{"start_url":"/index.html","scope":"./"}').length, 1);
  assert.deepEqual(revisarRutas('js/app.js', "import { abrir } from './db-helper.js';"), []);
});

test('precaché: detecta archivos faltantes y entradas inexistentes', () => {
  const sw = "const PRECACHE = [\n  './',\n  './index.html',\n  './js/app.js',\n  './js/fantasma.js'\n];";
  assert.deepEqual(extraerPrecache(sw), ['./', './index.html', './js/app.js', './js/fantasma.js']);
  const archivos = ['index.html', 'sw.js', 'js/app.js', 'css/estilos.css', 'data/.gitkeep', 'tests/x.test.js'];
  const errores = revisarPrecache(sw, archivos);
  assert.equal(errores.length, 2);
  assert.ok(errores.some((e) => e.includes('fantasma.js') && e.includes('no existe')));
  assert.ok(errores.some((e) => e.includes('css/estilos.css') && e.includes('falta')));
});

test('precaché: exige rutas relativas y sin repetidos', () => {
  const sw = "const PRECACHE = ['./index.html', '/js/app.js', './index.html'];";
  const errores = revisarPrecache(sw, ['index.html', 'js/app.js']);
  assert.ok(errores.some((e) => e.includes('debe empezar con "./"')));
  assert.ok(errores.some((e) => e.includes('repetida')));
});

test('la lectura de ejemplo de PLAN.md es válida', () => {
  assert.deepEqual(validarLectura(ejemplo(), 'env-01'), []);
  assert.equal(contarPalabras("Maya's uncle didn't go."), 4);
});

test('detecta correcta fuera de rango', () => {
  const l = ejemplo();
  l.preguntas[0].correcta = 4;
  assert.ok(validarLectura(l).some((e) => e.includes('fuera de rango')));
});

test('detecta evidencia que no aparece en el texto', () => {
  const l = ejemplo();
  l.preguntas[1].evidencia = 'Ocean currents are like rivers in the sky.';
  assert.ok(validarLectura(l).some((e) => e.includes('evidencia')));
});

test('detecta ids de pregunta repetidos', () => {
  const l = ejemplo();
  l.preguntas[2].id = 'q1';
  assert.ok(validarLectura(l).some((e) => e.includes('repetido')));
});

test('detecta tipos de pregunta obligatorios faltantes', () => {
  const l = ejemplo();
  l.preguntas[4].tipo = 'detalle';
  assert.ok(validarLectura(l).some((e) => e.includes('"inferencia"')));
});

test('detecta longitud fuera del rango del nivel', () => {
  const corta = ejemplo();
  corta.parrafos = corta.parrafos.slice(0, 2);
  assert.ok(validarLectura(corta).some((e) => e.includes('palabras')));
  const nivelB1 = ejemplo();
  nivelB1.nivel = 'B1';
  const errores = validarLectura(nivelB1);
  assert.ok(errores.some((e) => e.includes('palabras')));
  assert.ok(errores.some((e) => e.includes('7')));
});

test('detecta explicaciones que nombran la opción por letra', () => {
  const l = ejemplo();
  l.preguntas[0].explicacion = 'La opción A es la correcta.';
  assert.ok(validarLectura(l).some((e) => e.includes('letra')));
});

const verboValido = (cambios) => Object.assign({
  base: 'get', pasado: ['got'], participio: ['got', 'gotten'], patron: 'ABB',
  significado: 'obtener', ejemplo: 'I got your email yesterday.', mazo: 0
}, cambios);

test('verbos irregulares: un verbo completo pasa', () => {
  assert.deepEqual(validarVerbosIrregulares([verboValido()]), []);
});

test('verbos irregulares: detecta repetidos y patrones inválidos', () => {
  const verbos = [
    verboValido(),
    verboValido(),
    verboValido({ base: 'cut', pasado: [], participio: ['cut'], patron: 'XYZ', ejemplo: 'I cut it.' })
  ];
  const errores = validarVerbosIrregulares(verbos);
  assert.equal(errores.length, 3, errores.join('\n'));
});

test('verbos irregulares: patrón incoherente, ejemplo sin pasado, mazo y comparación', () => {
  const errores = validarVerbosIrregulares([
    verboValido({ patron: 'ABC' }),
    verboValido({ base: 'go', pasado: ['went'], participio: ['gone'], patron: 'ABC', ejemplo: 'I go to school.' }),
    verboValido({ base: 'see', pasado: ['saw'], participio: ['seen'], patron: 'ABC', ejemplo: 'I saw it yesterday.', mazo: 3 }),
    verboValido({ base: 'buy', pasado: ['bought'], participio: ['bought'], patron: 'ABB', ejemplo: 'I bought it.', comparaCon: 'purchase' })
  ], 'v.json', [{ base: 'work' }]);
  assert.ok(errores.some((e) => e.includes('get') && e.includes('ABB')));
  assert.ok(errores.some((e) => e.includes('go') && e.includes('ejemplo')));
  assert.ok(errores.some((e) => e.includes('see') && e.includes('mazo')));
  assert.ok(errores.some((e) => e.includes('purchase')));
});

test('verbos irregulares: cada mazo debe tener 60 verbos', () => {
  const errores = revisarMazos([verboValido({ mazo: 1 })]);
  assert.equal(errores.length, 2, 'mazo 1 con 1 y mazo 2 con 0');
  assert.ok(errores.some((e) => e.includes('mazo 1') && e.includes('60')));
});

test('verbos regulares: sonido, regla y ejemplo', () => {
  assert.deepEqual(validarVerbosRegulares([
    { base: 'study', pasado: 'studied', sonido: 'd', regla: 'y_ied', significado: 'estudiar', ejemplo: 'She studied a lot.' }
  ]), []);
  const errores = validarVerbosRegulares([
    { base: 'stop', pasado: 'stoped', sonido: 't', regla: 'doble', significado: 'parar', ejemplo: 'It stoped.' },
    { base: 'want', pasado: 'wanted', sonido: 'x', regla: 'ed', significado: 'querer', ejemplo: 'I want it.' }
  ], 'r.json', [{ base: 'want' }]);
  assert.ok(errores.some((e) => e.includes('stopped')));
  assert.ok(errores.some((e) => e.includes('sonido')));
  assert.ok(errores.some((e) => e.includes('"wanted"')));
  assert.ok(errores.some((e) => e.includes('irregulares')));
});

const consejoValido = () => ({
  id: 'g01', numero: 1, titulo: 'T', regla: 'R', formula: 'F',
  ejemplos: [{ en: 'a', es: 'a' }, { en: 'b', es: 'b' }, { en: 'c', es: 'c' }],
  errores: [{ mal: 'x', bien: 'y', explicacion: 'z' }, { mal: 'x2', bien: 'y2', explicacion: 'z' }],
  ejercicios: [
    { id: 'e1', tipo: 'elegir', pregunta: 'P', opciones: ['a', 'b'], correcta: 0, explicacion: 'E' },
    { id: 'e2', tipo: 'elegir', pregunta: 'P', opciones: ['a', 'b'], correcta: 1, explicacion: 'E' },
    { id: 'e3', tipo: 'completar', instruccion: 'I', oracion: 'I ___ it.', respuestas: ['do'], explicacion: 'E' },
    { id: 'e4', tipo: 'completar', instruccion: 'I', oracion: '___ it.', respuestas: ['Do'], explicacion: 'E' },
    { id: 'e5', tipo: 'ordenar', traduccion: 'T', palabras: ['I', 'like', 'it'], final: '.', explicacion: 'E' }
  ]
});

test('gramática: un consejo completo pasa', () => {
  assert.deepEqual(validarGramatica([consejoValido()]), []);
});

test('gramática: detecta conteos, hueco, puntuación, alternativas y letras', () => {
  const c = consejoValido();
  c.ejemplos.pop();
  c.ejercicios[0].explicacion = 'Es la opción B.';
  c.ejercicios[2].oracion = 'I do it.';
  c.ejercicios[4].palabras = ['I', 'like', 'it.'];
  c.ejercicios[4].alternativas = [['It', 'I', 'love']];
  const errores = validarGramatica([c]);
  ['ejemplos', 'letra', 'hueco', 'puntuación', 'alternativa'].forEach((t) => assert.ok(errores.some((e) => e.includes(t)), t + '\n' + errores.join('\n')));
});

test('gramática: cada consejo necesita los tres tipos y el orden g01, g02…', () => {
  const c = consejoValido();
  c.ejercicios[4] = Object.assign({}, c.ejercicios[0], { id: 'e5' });
  c.id = 'g02';
  const errores = validarGramatica([c]);
  assert.ok(errores.some((e) => e.includes('"ordenar"')));
  assert.ok(errores.some((e) => e.includes('g01')));
});

test('lecturas: consejo y verbo enlazados deben existir', () => {
  const lecturas = [{ id: 'x-01', preguntas: [{ id: 'q6', consejo: 'g09' }, { id: 'q7', verbo: 'buy' }, { id: 'q8', verbo: 'flyy' }] }];
  const errores = revisarEnlacesLecturas(lecturas, [{ id: 'g01' }], [{ base: 'buy' }]);
  assert.equal(errores.length, 2, errores.join('\n'));
});

const situacionValida = () => ({
  id: 'prueba', titulo: 'T', descripcion: 'D',
  frases: Array.from({ length: 10 }, (_, i) => ({
    id: `x${i}`, en: `Nice to meet you ${i}.`, es: 'Mucho gusto.', tono: 'neutral', cuando: 'C', clave: 'meet',
    respuesta: `Reply ${i}.`, distractores: [`No ${i}.`, `Never ${i}.`]
  }))
});

test('frases: una situación completa pasa', () => {
  assert.deepEqual(validarFrases([situacionValida()]), []);
});

test('frases: tono, clave, puntuación, distractores, respuestas repetidas y largo', () => {
  const s = situacionValida();
  s.frases[0].tono = 'amable';
  s.frases[1].clave = 'see';
  s.frases[2].en = 'Nice to meet you';
  s.frases[3].distractores = ['Reply 3.', 'No.'];
  s.frases[4].respuesta = 'Reply 5.';
  s.frases[6].en = 'One two three four five six seven eight nine ten eleven twelve meet.';
  const errores = validarFrases([s]);
  ['tono', 'clave', 'terminar', 'distractor', 'repite', 'palabras'].forEach((t) => assert.ok(errores.some((e) => e.includes(t)), t + '\n' + errores.join('\n')));
});

test('frases: 10 por situación y ids reservados', () => {
  const s = situacionValida();
  s.id = 'todas';
  s.frases.pop();
  const errores = validarFrases([s]);
  assert.ok(errores.some((e) => e.includes('reservado')));
  assert.ok(errores.some((e) => e.includes('10 frases')));
});

const listaExplorar = () => Array.from({ length: 40 }, (_, i) => ({ titulo: `Topic ${i}`, es: `Tema ${i}`, tema: i % 2 ? 'ciencia' : 'medio_ambiente' }));

test('explorar: una lista de 40 válida pasa', () => {
  assert.deepEqual(validarExplorar(listaExplorar()), []);
});

test('explorar: número, títulos repetidos o con guion bajo, tema y traducción', () => {
  const lista = listaExplorar();
  lista[1].titulo = 'Topic 0';
  lista[2].titulo = 'Water_cycle';
  lista[3].tema = 'cuentos';
  delete lista[4].es;
  lista.pop();
  const errores = validarExplorar(lista);
  ['deben ser 40', 'repetido', 'guiones bajos', 'tema', '"es"'].forEach((t) => assert.ok(errores.some((e) => e.includes(t)), t + '\n' + errores.join('\n')));
});

test('HTML inseguro: se detecta y el texto normal pasa', () => {
  const malo = 'el.' + 'inner' + 'HTML = texto;\nel.insertAdjacent' + 'HTML("beforeend", x);\ndocument.write("x");';
  const errores = revisarHtmlInseguro('js/x.js', malo);
  assert.equal(errores.length, 3);
  assert.ok(errores[2].includes('document.write'));
  assert.ok(errores[0].startsWith('js/x.js:1'));
  assert.deepEqual(revisarHtmlInseguro('js/x.js', 'el.textContent = texto; // crear() nunca usa inner' + 'HTML'), []);
});

const toeflValido = () => ({
  completar: [{ id: 'c1', titulo: 'T', texto: 'First sentence is whole. ' + Array.from({ length: 8 }, (_, i) => `[word${'s'.repeat(i)}x]`).join(' ').replace(/\d/g, '') + '.' }],
  construir: [{ id: 'b1', contexto: 'Hi?', palabras: ['I', 'am', 'fine'], final: '.', explicacion: 'E', alternativas: [['am', 'I', 'fine']] }],
  escuchar: [{ id: 'l1', audio: 'Hi.', opciones: ['a1', 'b1', 'c1', 'd1'], correcta: 0, explicacion: 'E' }],
  repetir: [{ id: 'r1', titulo: 'T', situacion: 'S', frases: Array.from({ length: 7 }, (_, i) => ({ en: 'go '.repeat(i + 1).trim() + '.', es: 'x' })) }],
  diaria: [{ id: 'd1', formato: 'aviso', titulo: 'T', texto: ['The shop opens at nine.'], preguntas: [1, 2].map((n) => ({ id: 'q' + n, pregunta: 'When?', opciones: ['9', '10', '11', '12'], correcta: 0, explicacion: 'E', evidencia: 'opens at nine' })) }]
});

test('toefl: datos válidos pasan', () => {
  assert.deepEqual(validarToefl(toeflValido()), []);
});

test('toefl: huecos, primera oración, alternativas, opciones, frases que crecen y evidencia', () => {
  const d = toeflValido();
  d.completar[0].texto = 'First [sentence] has a gap. [ab] [cd].';
  d.construir[0].alternativas = [['I', 'am', 'good']];
  d.escuchar[0].opciones = ['a', 'a', 'b', 'c'];
  d.repetir[0].frases[3].en = 'go.';
  d.diaria[0].preguntas[0].evidencia = 'opens at ten';
  d.diaria[0].preguntas[1].explicacion = 'Es la opción B.';
  const errores = validarToefl(d);
  ['de 8 a 12', 'primera oración', 'alternativa', 'opciones distintas', 'más corta', 'cita exacta', 'por letra']
    .forEach((t) => assert.ok(errores.some((e) => e.includes(t)), t + '\n' + errores.join('\n')));
  delete d.escuchar;
  assert.ok(validarToefl(d).some((e) => e.includes('falta la tarea "escuchar"')));
});
