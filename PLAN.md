# Guía de Inglés: plan de la PWA por fases

App personal para subir de **A2+ a B1/B1+** en lectura, gramática y verbos, instalada en el celular y usable sin internet. Un solo usuario, sin cuentas, sin servidor, publicada en GitHub Pages.

**Cómo usar este archivo:** guárdalo como `PLAN.md` en la raíz del repositorio y pide a Claude Code una fase a la vez:

> Lee PLAN.md completo. Ejecuta solo la Fase N. Al terminar, corre el verificador y las pruebas, revisa cada criterio de aceptación y dime cuáles pasaron y cuáles no. No empieces la siguiente fase.

---

## 1. Restricciones no negociables

1. **JavaScript Vanilla.** Sin React, Angular, Vue, Workbox, Dexie, PouchDB, idb ni ninguna otra dependencia, tampoco desde un CDN. Se permiten módulos ES nativos (`<script type="module">`).
2. **Cero `async` / `await`**, también en `sw.js`, herramientas y pruebas. Solo `new Promise()`, `.then()`, `.catch()`, `.finally()` y `Promise.all()`.
3. **GitHub Pages con rutas relativas (`./`)**, probado en computadora, Android e iOS.
4. **Todo lo esencial funciona sin internet** después de la primera visita. Las APIs solo agregan contenido extra.

## 2. Decisiones de diseño

| Tema | Decisión | Motivo |
| --- | --- | --- |
| Lecturas principales | Archivos JSON dentro del repositorio, escritos por Claude Code para cada nivel | Las APIs gratuitas dan textos sin nivel controlado y sin quiz |
| APIs gratuitas | Módulo "Explorar" y diccionario al tocar una palabra | Aportan variedad sin que la app dependa de ellas |
| Verbos | Se genera un JSON una sola vez a partir de un paquete abierto | Los verbos no cambian, así que consultarlos en línea no aporta nada |
| Audio | Voz del propio teléfono (`speechSynthesis`) | Gratis y sin archivos de audio |
| Progreso | IndexedDB en el celular, con respaldo manual en JSON | No hay servidor y el respaldo evita perder el avance |
| Idioma | Interfaz y explicaciones en español, contenido en inglés | A nivel A2+ la regla se entiende mejor en español |

### Qué se retoma de CheckIn Águila y qué no

- **Se retoma:** App Shell, `manifest.json`, guía de instalación en iOS, wrapper de IndexedDB con promesas, caché con TTL y límite FIFO, y reglas de negocio numeradas.
- **Se deja fuera:** Background Sync y patrón Outbox (no hay servidor al cual sincronizar), GPS, cámara, roles y tablero de supervisión.

## 3. Contenido

| Módulo | Contenido final | Primera entrega |
| --- | --- | --- |
| Lecturas | 36: 12 de ciencia, 12 cuentos, 12 de medio ambiente | 9 (3 por tema, nivel A2+) |
| Verbos irregulares | Lista completa para consulta y mazos por frecuencia | Los 60 más usados |
| Verbos regulares | 120 más usados, con regla de escritura y pronunciación de `-ed` | 40 |
| Gramática | 20 consejos de estructura con ejercicios | 8 |
| Frases de trabajo | 12 situaciones con 10 frases cada una | 4 situaciones |

### 3.1 Lecturas

| Nivel | Palabras | Gramática permitida | Preguntas |
| --- | --- | --- | --- |
| `A2+` | 150 a 220 | Presente, pasado simple, futuro con *will / going to*, comparativos | 6 |
| `B1` | 220 a 320 | Lo anterior más presente perfecto, pasiva simple, primer condicional, relativas | 7 |
| `B1+` | 320 a 450 | Lo anterior más segundo condicional, pasado perfecto, conectores de contraste | 8 |

Cada tema lleva 4 lecturas por nivel. Temas sugeridos:

- **Ciencia:** ciclo del agua, por qué dormimos, volcanes, el corazón, abejas, la Luna y las mareas, vacunas, imanes, dinosaurios, el cerebro y la memoria, energía solar, agujeros negros.
- **Cuentos:** versiones propias de relatos de dominio público (Esopo, hermanos Grimm, Andersen, leyendas) y algunos originales. No copiar adaptaciones modernas, que sí tienen derechos.
- **Medio ambiente:** plástico en el mar, deforestación, escasez de agua, calidad del aire, reciclaje, cambio climático, especies en peligro, comida desperdiciada, basura electrónica, incendios forestales, transporte limpio, arrecifes de coral.

Cada quiz combina estos tipos: `idea_principal`, `detalle`, `vocabulario`, `inferencia`, `referencia` (a qué se refiere *it* o *they*) y `gramatica`. Debe haber al menos una de idea principal, una de inferencia y una de gramática.

### 3.2 Verbos en tarjetas de comparación

- **Tarjeta:** base, pasado, participio, significado, ejemplo y botón de audio. Muestra lado a lado un irregular y un regular de significado parecido o contrastante, por ejemplo `buy / bought / bought` frente a `purchase / purchased / purchased`.
- **Irregulares agrupados por patrón**, que es más fácil que memorizar en orden alfabético:
  - `AAA`: *cut, cut, cut*
  - `ABB`: *buy, bought, bought*
  - `ABA`: *come, came, come*
  - `ABC`: *write, wrote, written*
- **Regulares agrupados por sonido de `-ed`:** /t/ *worked*, /d/ *played*, /ɪd/ *wanted*. Incluir las reglas de escritura (*study, studied*; *stop, stopped*).
- **Modos:** ver tarjeta, escribir las formas, elegir la forma correcta en una oración y clasificar por patrón.

### 3.3 Consejos de estructura

Ordenados por los errores más comunes de quien habla español. Los primeros 8 forman la primera entrega.

1. El sujeto siempre va: *It is raining*, no *Is raining*.
2. La `-s` de tercera persona: *She works*.
3. Preguntas y negaciones con *do / does / did*, y el verbo en forma base.
4. El adjetivo va antes del sustantivo y no lleva plural: *big houses*.
5. *Have* y *be*: *I am 25 years old*, *I am hungry*.
6. Presente simple y presente continuo.
7. Pasado simple y presente perfecto.
8. *In, on, at* para tiempo y lugar.
9. Artículos *a, an, the* y cuándo no usarlos.
10. Contables e incontables: *much, many, a few, a little*.
11. Comparativos y superlativos.
12. Modales: *can, should, must, have to, might*.
13. Verbo con *-ing* o con *to*: *enjoy working*, *want to work*.
14. Condicionales cero, primero y segundo.
15. Relativas: *who, which, that, where*.
16. Voz pasiva.
17. Preguntas indirectas: *Could you tell me where it is?*
18. Conectores: *however, although, because of, so*.
19. Falsos cognados: *actually, assist, realize, attend*.
20. Phrasal verbs frecuentes.

Cada consejo incluye regla en una línea, fórmula, 3 ejemplos correctos, 2 errores típicos corregidos y 5 ejercicios.

### 3.4 Frases de trabajo

Situaciones: saludar y presentarse, reuniones, pedir ayuda, pedir aclaración, dar avances, correos, llamadas y videollamadas, acordar fechas, dar una opinión o desacuerdo amable, explicar un problema, pedir permiso o ausencia, y plática casual. Cada frase lleva traducción, tono (`formal`, `neutral`, `informal`), cuándo usarla y un ejemplo de respuesta.

Práctica: ordenar palabras, completar la frase, elegir la respuesta adecuada en un diálogo corto y escuchar y repetir en voz alta.

### 3.5 Relación con el TOEFL

El TOEFL iBT cambió el 21 de enero de 2026: usa escala de 1 a 6, y Reading y Listening se adaptan al nivel. Según la [tabla de ETS](https://ets.org/toefl/institutions/ibt/score-scale-update.html), A2 equivale a 2 o 2.5 y B1 a 3 o 3.5. Material anterior a esa fecha practica un formato que ya no existe.

Las [tareas oficiales](https://www.ets.org/content/dam/ets-org/pdfs/toefl/toefl-ibt-test-specifications-2026.pdf) que la app practica son *Complete the Words*, *Read in Daily Life*, *Read an Academic Passage*, *Build a Sentence*, *Listen and Choose a Response* y *Listen and Repeat*. La app no calcula un puntaje TOEFL, porque no podría hacerlo de forma confiable.

## 4. Fuentes externas

| Fuente | Uso | Detalles |
| --- | --- | --- |
| Simple English Wikipedia | Artículos en "Explorar" | Sin clave. Requiere `origin=*` para llamarla [desde el navegador](https://www.mediawiki.org/wiki/API:Cross-site_requests). Mostrar crédito, enlace al artículo y licencia CC BY-SA |
| [FreeDictionaryAPI.com](https://freedictionaryapi.com) | Significado y traducción al tocar una palabra | Sin clave, permite CORS, 1,000 consultas por hora. Exige enlace a Wiktionary y crédito visible a FreeDictionaryAPI.com |
| Paquete npm [`english-verbs-irregular`](https://npmjs.com/package/english-verbs-irregular) | Origen de la lista de irregulares | Apache-2.0. La versión 3.4.0 trae 569 entradas, con verbos derivados y formas alternativas. No trae traducción, frecuencia ni ejemplos |
| [Gutendex](https://github.com/garethbjohnson/gutendex) | Opcional: buscar títulos de cuentos de dominio público al escribir contenido | No usar dentro de la app: su autor pide servidor propio para uso real |

```text
https://simple.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=extracts&explaintext=1&redirects=1&origin=*&titles=Water%20cycle
https://freedictionaryapi.com/api/v1/entries/en/{palabra}?translations=true
```

> **Pendiente de comprobar:** estas dos URL se armaron a partir de la documentación y no se han llamado todavía. La Fase 7 empieza por probarlas.

## 5. Reglas de negocio

| Regla | Descripción |
| --- | --- |
| **RN-01 Quiz completo** | No se puede calificar un quiz con preguntas sin responder. La app indica cuáles faltan. |
| **RN-02 Texto disponible** | Durante el quiz se puede volver al texto sin perder respuestas, igual que en el examen real. |
| **RN-03 Explicación obligatoria** | Al calificar, cada pregunta muestra la respuesta correcta, una explicación en español y la frase del texto que la justifica. |
| **RN-04 El error se convierte en repaso** | Cada respuesta incorrecta crea una tarjeta de repaso. Si ya existe, la regresa a la caja 1, sin duplicarla. |
| **RN-05 Repaso espaciado** | Las tarjetas pasan por 5 cajas con repaso a 1, 2, 4, 8 y 16 días. Un acierto sube una caja y un error regresa a la caja 1. La tarjeta fallada reaparece en la misma sesión. |
| **RN-06 Carga diaria limitada** | Máximo 10 tarjetas nuevas al día (ajustable de 5 a 30). Los repasos vencidos van primero. |
| **RN-07 Subir de nivel** | Con promedio de 80 % o más en el primer intento de 5 lecturas distintas de un nivel, la app sugiere el siguiente. Es una sugerencia: ninguna lectura se bloquea. |
| **RN-08 Historial inalterable** | Los intentos se guardan con fecha del sistema y no se editan. Repetir un quiz crea otro intento. |
| **RN-09 Verbo dominado** | Un verbo está dominado cuando su tarjeta llega a la caja 5 y se acertó al menos una vez escribiendo ambas formas. |
| **RN-10 Respuestas justas** | Al escribir se ignoran mayúsculas y espacios extremos, y se acepta cualquier variante válida (*learned / learnt*, *got / gotten*). |
| **RN-11 Avance protegido** | Un quiz a medias se guarda en cada respuesta y se retoma al volver a abrir la app. |
| **RN-12 Racha por día local** | Un día cuenta al terminar un quiz o 10 tarjetas. Se usa la fecha local del teléfono, no UTC, para que estudiar de noche no cuente como mañana. |
| **RN-13 Recordatorio de respaldo** | Si pasan 14 días con actividad y sin exportar, la app muestra un aviso discreto. |
| **RN-14 Contenido externo identificado** | Los textos de internet muestran fuente y licencia, y advierten que su nivel no está controlado. No cuentan para RN-07. |

## 6. Arquitectura

```text
guia-ingles/
├── index.html
├── manifest.json
├── sw.js
├── .nojekyll
├── package.json            # solo {"type":"module","private":true}, sin dependencias
├── CLAUDE.md
├── PLAN.md
├── CREDITOS.md
├── css/estilos.css
├── icons/                  # 192, 512, 512 maskable, apple-touch-icon 180
├── js/
│   ├── app.js              # arranque, registro del SW, instalación
│   ├── router.js           # rutas con hash: #/lecturas/id
│   ├── db-helper.js        # wrapper de IndexedDB
│   ├── contenido.js        # carga los JSON
│   ├── api-helper.js       # Wikipedia y diccionario
│   ├── voz-helper.js       # speechSynthesis
│   ├── respaldo.js
│   ├── logica/             # funciones puras, sin DOM ni IndexedDB
│   │   ├── srs.js  quiz.js  verbos.js  fechas.js
│   └── vistas/
│       ├── hoy.js  lecturas.js  quiz.js  verbos.js  gramatica.js
│       ├── frases.js  explorar.js  progreso.js  ajustes.js
├── data/
│   ├── lecturas/indice.json  lecturas/<id>.json
│   ├── verbos-irregulares.json  verbos-regulares.json
│   ├── gramatica.json  frases.json  explorar.json
├── tests/                  # node --test
└── tools/verificar.js
```

Navegación inferior con 5 pestañas: **Hoy, Lecturas, Verbos, Práctica** (gramática y frases) y **Más** (explorar, progreso, ajustes). Las rutas usan hash porque GitHub Pages devuelve 404 al recargar rutas normales.

### 6.1 IndexedDB: base `guia-ingles-db`

| Store | Clave | Campos principales |
| --- | --- | --- |
| `intentos` | `id` autoincremental | `lecturaId`, `nivel`, `respuestas[]`, `aciertos`, `total`, `esPrimerIntento`, `fecha`. Índice por `lecturaId` |
| `tarjetas` | `id` como `verbo:buy` o `quiz:sci-01:q3` | `tipo`, `caja`, `proximoRepaso` (`YYYY-MM-DD`), `aciertos`, `errores`, `escritaBien`. Índice por `proximoRepaso` |
| `borradores` | `lecturaId` | `respuestas`, `actualizado` |
| `guardados` | `titulo` | `texto`, `url`, `fecha` |
| `actividad` | `fecha` (`YYYY-MM-DD`) | `quizzes`, `tarjetas`, `nuevas` |
| `ajustes` | `clave` | `valor` |

```js
const abrir = () => new Promise((resolve, reject) => {
  const req = indexedDB.open('guia-ingles-db', 1);
  req.onupgradeneeded = () => { /* crear stores e índices */ };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

const guardar = (store, valor) => abrir().then((db) => new Promise((resolve, reject) => {
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(valor);
  tx.oncomplete = () => resolve(valor);
  tx.onerror = () => reject(tx.error);
  tx.onabort = () => reject(tx.error);
}));
```

- Resolver las escrituras en `tx.oncomplete`, no en `request.onsuccess`.
- No hacer `fetch` dentro de una transacción: se cierra sola mientras espera.
- `intentos` usa `add()`, nunca `put()` (RN-08).

### 6.2 Service Worker

| Recurso | Estrategia |
| --- | --- |
| App Shell y `data/` | Precaché y Cache First. Todo se renueva al cambiar `VERSION` |
| Wikipedia | Network First con respaldo en caché, máximo 30 artículos (FIFO) |
| Diccionario | Cache First con TTL de 30 días mediante `x-sw-timestamp`, máximo 300 palabras (FIFO) |

- Cachés con nombre `guia-ingles-shell-<VERSION>` y `guia-ingles-api`.
- **Al activar, borrar solo cachés que empiecen con `guia-ingles-`.** Todos los sitios de `usuario.github.io` comparten origen, así que borrar las demás rompería otras PWA de la misma cuenta. Por lo mismo, no usar nombres genéricos en IndexedDB ni en `localStorage`.
- Registrar con `{ updateViaCache: 'none' }` y precargar con `new Request(url, { cache: 'reload' })` para no guardar archivos viejos de la caché HTTP.
- Con una versión nueva, mostrar "Hay una actualización" y aplicarla cuando el usuario toque el botón. No recargar a mitad de un quiz.

### 6.3 Particularidades del celular

- **iOS no tiene botón automático de instalación.** Mostrar la guía Compartir, luego Agregar a inicio.
- **En iOS, la app instalada y Safari [no comparten datos](https://bugs.webkit.org/show_bug.cgi?id=181849).** Avisar que primero se instala y después se estudia.
- Pedir `navigator.storage.persist()` tras la primera actividad y mostrar en Ajustes si fue concedido.
- `speechSynthesis` debe iniciarse con un toque, y las voces pueden cargar tarde (`voiceschanged`). Si no hay voz en inglés, ocultar el audio y explicar cómo instalarla.
- Botones de al menos 44 px, texto de lectura de 18 px o más, modo oscuro y `env(safe-area-inset-bottom)`.

## 7. Formato de una lectura

Este ejemplo es la referencia de calidad para las demás:

```json
{
  "id": "env-01",
  "tema": "medio_ambiente",
  "nivel": "A2+",
  "titulo": "The Bottle That Traveled the Ocean",
  "minutos": 2,
  "enfoqueGramatical": "Pasado simple",
  "parrafos": [
    "Last summer, Maya visited a small beach with her family. She wanted to swim, but she saw plastic bottles on the sand. One bottle had a label in a different language, and nobody in her family understood it.",
    "Maya showed the bottle to her uncle. He worked at a science center, and he explained that the bottle came from another country. Ocean currents are like rivers inside the sea, and they carried it for many months.",
    "Plastic is a serious problem because it does not disappear quickly. The sun and the waves break it into very small pieces called microplastics. Fish and birds sometimes eat them because they look like food.",
    "The next day, Maya and her cousins cleaned the beach. They filled twelve bags in three hours. \"We did not save the whole ocean,\" Maya said, \"but this beach is safer today.\" Now the family returns every month, and their neighbors help too."
  ],
  "glosario": [
    { "palabra": "label", "significado": "etiqueta" },
    { "palabra": "current", "significado": "corriente (de agua)" },
    { "palabra": "wave", "significado": "ola" },
    { "palabra": "neighbor", "significado": "vecino" }
  ],
  "preguntas": [
    {
      "id": "q1",
      "tipo": "idea_principal",
      "pregunta": "What is the text mainly about?",
      "opciones": ["A family that finds plastic and decides to help", "A trip to another country", "How to learn a new language", "The best beaches for swimming"],
      "correcta": 0,
      "explicacion": "Todo el texto gira en torno al plástico que encuentra Maya y a lo que hace su familia. Las otras opciones usan palabras del texto, pero no son su tema.",
      "evidencia": "The next day, Maya and her cousins cleaned the beach."
    },
    {
      "id": "q2",
      "tipo": "detalle",
      "pregunta": "How did the bottle arrive at the beach?",
      "opciones": ["Maya's uncle brought it", "Ocean currents carried it", "A bird dropped it", "A tourist left it there"],
      "correcta": 1,
      "explicacion": "El tío explica que las corrientes marinas llevaron la botella durante muchos meses.",
      "evidencia": "Ocean currents are like rivers inside the sea, and they carried it for many months."
    },
    {
      "id": "q3",
      "tipo": "referencia",
      "pregunta": "In paragraph 3, what does \"them\" refer to in \"Fish and birds sometimes eat them\"?",
      "opciones": ["The waves", "The birds", "The microplastics", "The bottles' labels"],
      "correcta": 2,
      "explicacion": "\"Them\" retoma el sustantivo plural de la oración anterior: los pedazos pequeños llamados microplastics.",
      "evidencia": "The sun and the waves break it into very small pieces called microplastics."
    },
    {
      "id": "q4",
      "tipo": "vocabulario",
      "pregunta": "The word \"serious\" in paragraph 3 is closest in meaning to:",
      "opciones": ["funny", "important and bad", "very small", "new"],
      "correcta": 1,
      "explicacion": "\"A serious problem\" es un problema grave.",
      "evidencia": "Plastic is a serious problem because it does not disappear quickly."
    },
    {
      "id": "q5",
      "tipo": "inferencia",
      "pregunta": "What can we infer about the neighbors?",
      "opciones": ["They moved to another city", "They sell plastic bottles", "They do not like the beach", "They also care about the beach"],
      "correcta": 3,
      "explicacion": "El texto no lo dice directamente, pero si los vecinos ayudan cada mes es porque la playa les importa.",
      "evidencia": "Now the family returns every month, and their neighbors help too."
    },
    {
      "id": "q6",
      "tipo": "gramatica",
      "pregunta": "Choose the correct sentence.",
      "opciones": ["Maya didn't saved the ocean.", "Maya didn't save the ocean.", "Maya don't saved the ocean.", "Maya not saved the ocean."],
      "correcta": 1,
      "explicacion": "Después de \"didn't\" el verbo va en forma base, porque \"did\" ya indica el pasado.",
      "evidencia": "We did not save the whole ocean"
    }
  ]
}
```

La app mezcla el orden de las opciones, así que las explicaciones nunca deben decir "la opción A". El campo `evidencia` debe ser una cita exacta del texto.

Formato de un verbo irregular. Las formas son listas para cumplir RN-10:

```json
{ "base": "get", "pasado": ["got"], "participio": ["got", "gotten"], "patron": "ABB",
  "significado": "obtener, conseguir", "ejemplo": "I got your email yesterday.",
  "mazo": 1, "comparaCon": "receive" }
```

---

## 8. Fases

Cada fase termina con un commit, el verificador y las pruebas en verde, y el sitio publicado y funcionando.

### Fase 0. Base del repositorio y publicación

**Antes de empezar (Angel):** crear en GitHub un repositorio **público** llamado `guia-ingles`. El plan gratuito de GitHub [solo permite Pages en repositorios públicos](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). El código será visible, pero el progreso se queda en el celular.

- [ ] Crear la estructura de carpetas, `.nojekyll`, `package.json`, `README.md` y `CREDITOS.md`.
- [ ] Crear `CLAUDE.md` con las restricciones de la sección 1, los comandos de prueba y la regla de subir `VERSION` en cada cambio publicado.
- [ ] Crear `tools/verificar.js`, solo con módulos de Node, que falle si encuentra:
  - `async` o `await` en `.js` o `.html` (el propio verificador arma esas palabras por partes para no detectarse);
  - dependencias en `package.json`, scripts o estilos externos, o rutas que empiecen con `/`;
  - un archivo de `js/`, `css/`, `icons/` o `data/` ausente en el precaché de `sw.js`, o uno listado que no exista;
  - contenido inválido: ids repetidos, `correcta` fuera de rango, `evidencia` que no aparezca en el texto, tipos de pregunta faltantes o longitud fuera del rango del nivel.
- [ ] Publicar un `index.html` mínimo: Settings, Pages, rama `main`, carpeta raíz.

**Aceptación:** `https://<usuario>.github.io/guia-ingles/` abre en computadora y celular. Al agregar un `await` de prueba, el verificador falla.

### Fase 1. App Shell instalable y sin conexión

- [ ] Diseño para celular, navegación inferior, router con hash, modo claro y oscuro.
- [ ] `manifest.json` con `start_url: "./index.html"`, `scope: "./"`, `display: "standalone"` e iconos PNG.
- [ ] `sw.js` con precaché, limpieza por prefijo y aviso de actualización (sección 6.2).
- [ ] Botón de instalación con `beforeinstallprompt` en Android y guía visual en iOS. Ambos se ocultan si ya está instalada.

**Aceptación:** se instala en el celular, abre en modo avión, todas las pestañas navegan sin conexión y no hay errores 404 en consola. Al publicar una versión nueva aparece el aviso y se aplica al tocarlo.

### Fase 2. Datos locales, repaso y respaldo

- [ ] `db-helper.js` con los stores de la sección 6.1.
- [ ] `logica/srs.js` y `logica/fechas.js` como funciones puras, con pruebas de RN-05, RN-06 y RN-12.
- [ ] Exportar respaldo con `navigator.share` si admite archivos, o con descarga normal si no.
- [ ] Importar respaldo: validar formato y versión, mostrar resumen, pedir confirmación y reemplazar todo en una sola transacción.
- [ ] Ajustes: tarjetas nuevas al día, velocidad de voz, tamaño de texto, tema, estado del almacenamiento y versión.

**Aceptación:** exportar, borrar los datos e importar devuelve el mismo estado. Un archivo dañado se rechaza sin tocar lo existente.

### Fase 3. Lecturas y quiz

- [ ] Lista con filtro por tema y nivel, y mejor resultado de cada lectura.
- [ ] Vista de lectura con glosario al tocar palabras marcadas y audio por párrafo.
- [ ] Quiz con RN-01, RN-02, RN-03, RN-04, RN-08 y RN-11.
- [ ] Escribir 9 lecturas A2+, 3 por tema. La de la sección 7 es una de ellas.
- [ ] Primera versión de "Hoy": lectura sugerida y tarjetas pendientes.

**Aceptación:** en modo avión se lee, se responde y se califica. Al cerrar la app a mitad del quiz y volver, las respuestas siguen ahí. Un error aparece como tarjeta de repaso.

**Punto de revisión:** Angel lee 2 o 3 lecturas y dice si el nivel le queda bien antes de escribir más.

### Fase 4. Verbos

- [ ] Generar `verbos-irregulares.json` a partir del paquete de la sección 4. Quitar formas arcaicas y duplicadas, revisar variantes y agregar patrón, significado y ejemplo. El paquete no se instala en el proyecto: solo se toma el dato y se acredita en `CREDITOS.md`.
- [ ] Mazo 1: los 60 más usados. Mazo 2: los siguientes 60. El resto queda en la lista de consulta y se puede agregar al repaso.
- [ ] Escribir 40 regulares con sonido de `-ed` y regla de escritura.
- [ ] Tarjetas de comparación, los 4 modos de la sección 3.2 y buscador por cualquier forma: escribir *bought* encuentra *buy*.
- [ ] Pruebas de RN-09 y RN-10.

**Aceptación:** *learnt* y *learned* se aceptan. Los verbos fallados vuelven en la misma sesión. *Read* muestra que se escribe igual pero suena distinto en pasado.

### Fase 5. Consejos de estructura

- [ ] Vista de consejos con regla, fórmula, ejemplos y errores típicos.
- [ ] Ejercicios de elegir, completar y ordenar palabras. Los errores entran al repaso (RN-04).
- [ ] Contenido de los consejos 1 a 8.
- [ ] Al fallar una pregunta de gramática en una lectura, enlazar al consejo correspondiente.

**Aceptación:** los 8 consejos funcionan sin conexión y ordenar palabras se puede hacer solo con toques.

### Fase 6. Frases para el trabajo

- [ ] Frases por situación, con tono, audio y favoritos.
- [ ] Los modos de práctica de la sección 3.4. En escuchar y repetir, el usuario se autoevalúa: no se usa reconocimiento de voz, porque su soporte varía entre teléfonos.
- [ ] Contenido de 4 situaciones: presentarse, reuniones, pedir aclaración y dar avances.
- [ ] "Frase del día" en la pantalla Hoy.

**Aceptación:** una sesión de 10 frases se completa en modo avión y actualiza la actividad del día.

### Fase 7. Explorar y diccionario

- [ ] **Primero, probar las dos URL de la sección 4 desde el navegador** y confirmar formato y CORS. Si una falla, avisar a Angel y seguir con la otra.
- [ ] `data/explorar.json` con 40 títulos revisados de ciencia y medio ambiente. Comprobar que cada artículo exista y tenga texto suficiente.
- [ ] Artículo con botón Guardar, fuente y licencia (RN-14).
- [ ] Mini quiz automático de completar huecos con palabras del propio artículo, marcado como generado automáticamente.
- [ ] Al tocar cualquier palabra: significado, traducción si existe, audio y "Agregar al repaso".
- [ ] Cachés de la sección 6.2 con TTL y FIFO.
- [ ] Insertar textos externos con `textContent`, nunca con `innerHTML`.

**Aceptación:** sin conexión se ven los artículos guardados y un mensaje claro en los demás. Un fallo de la API no afecta al resto de la app.

### Fase 8. Progreso y práctica tipo TOEFL

- [ ] "Hoy" definitivo: repasos, una lectura y un consejo o situación, con duración aproximada de 15 a 20 minutos.
- [ ] Progreso: racha, promedio por tipo de pregunta, verbos dominados y sugerencia de nivel (RN-07).
- [ ] Recordatorio de respaldo (RN-13).
- [ ] Práctica corta: *Complete the Words*, *Build a Sentence*, *Listen and Choose a Response* y *Listen and Repeat*, con contenido propio. No copiar preguntas de ETS.
- [ ] Lecturas de *Read in Daily Life*: avisos, correos y mensajes cortos.

**Aceptación:** el progreso coincide con los intentos guardados, y la app indica qué tipo de pregunta conviene practicar.

### Fase 9. Contenido completo y revisión final

- [ ] Completar el contenido de la sección 3 en tandas de 6 lecturas o 4 consejos, con un commit por tanda.
- [ ] Revisar cada lectura: una sola respuesta correcta, distractores creíbles, datos científicos verificados y gramática del nivel.
- [ ] Revisar accesibilidad: contraste, foco visible, etiquetas y uso con teclado.
- [ ] Prueba final en un teléfono físico Android y en un iPhone, si hay uno disponible:
  1. Instalar la app y activar modo avión.
  2. Hacer una lectura con quiz, 10 tarjetas y 5 frases.
  3. Cerrar la app por completo, abrirla y confirmar que todo se guardó.
  4. Quitar el modo avión, abrir un artículo de Explorar y guardarlo.
  5. Exportar el respaldo e importarlo en otro navegador.

**Aceptación:** los 5 pasos pasan en cada teléfono probado, y el verificador termina sin errores.

---

## 9. Riesgos

| Riesgo | Qué se hace |
| --- | --- |
| Perder el avance por borrar datos o cambiar de teléfono | Respaldo exportable, `storage.persist()` y RN-13 |
| Una API cambia o desaparece | Solo afecta a Explorar y al diccionario |
| La app se queda en una versión vieja | `VERSION` en `sw.js`, aviso de actualización y versión visible en Ajustes |
| Lecturas muy fáciles o difíciles | Punto de revisión en la Fase 3 antes de escribir el resto |
| Contenido con errores | Verificador automático en cada fase y revisión en la Fase 9 |

## 10. Supuestos por confirmar

- La meta es llegar a B1/B1+ y después apuntar al TOEFL. Si hay fecha de examen, conviene adelantar la Fase 8.
- Las frases de trabajo son de oficina en general. Si se indica el área, se adaptan en la Fase 6.
- La app funciona desde la Fase 3. Las fases 4 a 8 se pueden reordenar, salvo que la 8 usa datos de las anteriores.
