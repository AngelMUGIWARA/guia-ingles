# Guía de Inglés: instrucciones para Claude Code

PWA personal para estudiar inglés (A2+ a B1/B1+), publicada en GitHub Pages. El plan completo está en `PLAN.md`; trabaja **una fase a la vez** y no empieces la siguiente sin que se pida.

## Restricciones no negociables

1. **JavaScript Vanilla.** Sin React, Angular, Vue, Workbox, Dexie, PouchDB, idb ni ninguna otra dependencia, tampoco desde un CDN. Se permiten módulos ES nativos (`<script type="module">`).
2. **Prohibidas las funciones asíncronas con palabra clave y la espera con palabra clave**, también en `sw.js`, herramientas y pruebas. Solo `new Promise()`, `.then()`, `.catch()`, `.finally()` y `Promise.all()`. (Este archivo evita escribir esas dos palabras a propósito.)
3. **GitHub Pages con rutas relativas (`./`).** Nunca rutas que empiecen con `/`.
4. **Todo lo esencial funciona sin internet** después de la primera visita. Las APIs solo agregan contenido extra.

Además:

- `package.json` solo contiene `{"type":"module","private":true}`. Nada de dependencias ni scripts.
- Cachés, IndexedDB y `localStorage` siempre con prefijo `guia-ingles-`: todos los sitios de `usuario.github.io` comparten origen.
- Texto externo se inserta con `textContent`, nunca con `innerHTML`.
- Interfaz y explicaciones en español; contenido de estudio en inglés.

## Comandos

```sh
node tools/verificar.js   # verificador: sale con código 1 si encuentra errores
node --test               # pruebas (tests/*.test.js)
```

Ambos deben terminar en verde antes de cada commit.

## Regla de VERSION

**Sube `VERSION` en `sw.js` en cada cambio que se publique** (HTML, CSS, JS, iconos o `data/`). Sin eso, los teléfonos siguen usando la versión vieja del precaché.

Cada archivo nuevo en `js/`, `css/`, `icons/` o `data/` debe agregarse a `PRECACHE` en `sw.js`; el verificador falla si falta o si sobra alguno.

## Estructura de la app (Fase 1)

- `js/app.js` arranca todo y define la tabla `RUTAS`. Rutas con hash (`#/lecturas/:id`); la pestaña activa es el primer segmento.
- Cada vista exporta `vista = { titulo, render(contenedor, params) }`. `render` puede devolver una función de limpieza que se llama al salir.
- Construye el DOM con `crear()` y `agregar()` de `js/vistas/comun.js`. No uses `contenedor.append(null)`: escribe "null" en pantalla.
- `js/actualizacion.js`: registro del SW y aviso de actualización. Una vista que no debe interrumpirse (el quiz) llama a `bloquearRecarga('quiz')` al empezar y a `desbloquearRecarga('quiz')` al terminar.
- `js/instalacion.js`: botón de instalación (Android) y guía de iOS.
- Iconos: `node tools/iconos.js` los regenera en `icons/`.

## Datos (Fase 2)

- `js/db-helper.js`: única puerta a IndexedDB (`guia-ingles-db`). Escrituras resuelven en `tx.oncomplete`. `intentos` solo con `agregar()`; `guardar()` y `borrar()` lo rechazan (RN-08).
- `js/logica/srs.js` (RN-04/05/06) y `js/logica/fechas.js` (RN-12) son puras y tienen pruebas. Usa siempre `fechaLocal()`, nunca `toISOString().slice(0, 10)` (eso es UTC).
- En una sesión de repaso solo se guarda la **primera** respuesta a cada tarjeta (`responderEnSesion` devuelve `primera`); las reapariciones son práctica.
- `js/preferencias.js`: ajustes en el store `ajustes`. Tema y tamaño de texto se copian a `localStorage` para aplicarse antes de pintar.
- Respaldo: formato en `js/logica/formato-respaldo.js` (sube `VERSION_FORMATO` y agrega una migración si cambia el esquema); importar reemplaza todo en una sola transacción.

## Contenido

- Formato de lecturas y verbos: sección 7 de `PLAN.md`. Las lecturas van en `data/lecturas/<id>.json`.
- `evidencia` es una cita exacta del texto. Las explicaciones nunca nombran una opción por letra (las opciones se mezclan).
- El verificador revisa ids, rango de `correcta`, evidencia, tipos obligatorios (`idea_principal`, `inferencia`, `gramatica`), número de preguntas y número de palabras por nivel.

### Agregar una lectura

1. Crear `data/lecturas/<id>.json` (ids: `sci-NN`, `cue-NN`, `env-NN`).
2. `node tools/indice.js` para regenerar `data/lecturas/indice.json`.
3. Agregar el archivo a `PRECACHE` en `sw.js` y subir `VERSION`.
4. `node tools/verificar.js`.
5. `node tools/revisar-lecturas.js`: avisa (sin fallar) de gramática que A2+ no usa, opciones repetidas y respuestas correctas mucho más largas que los distractores. Esto último sí lo exige una prueba: alarga los distractores, no acortes la correcta.

Gramática por nivel (sección 3.1): en **A2+** no usar presente perfecto, voz pasiva (tampoco "is called"), condicionales ni oraciones de relativo (who/which/that). Las palabras del glosario deben aparecer en el texto; también marcan sus formas derivadas ("current" marca "currents").

## Verbos (Fase 4)

- `data/verbos-irregulares.json`: formas tomadas de `english-verbs-irregular` (ver `CREDITOS.md`); lo demás es propio. `mazo`: 1 (60 más usados), 2 (60 siguientes) o 0 (lista de consulta). El orden del archivo es el orden de uso: las tarjetas nuevas de un mazo entran en ese orden (`datos.orden`).
- La primera forma de `pasado` y de `participio` define el `patron` (AAA, ABB, ABA, ABC o AAB, solo *beat*); el verificador lo comprueba.
- Cada `ejemplo` está en pasado simple **con marcador de tiempo** (yesterday, last week, in 2015…): así, en "elegir la forma", *makes* o *think* no son también correctas. Si los distractores automáticos fallan, el verbo lleva `distractores` propios.
- Campos opcionales: `comparaCon` (debe existir en `verbos-regulares.json`), `nota`, `pronunciacion` y `audio` (lo que dice la voz: el pasado de *read* se lee "red").
- `data/verbos-regulares.json`: `sonido` (`t`, `d`, `id`) y `regla` (`ed`, `d`, `y_ied`, `y_ed`, `doble`); el verificador comprueba que `pasado` siga la regla.
- `js/logica/verbos.js` es pura: RN-10 (`revisarFormas`), RN-09 (`estaDominado`), búsqueda y distractores. Tarjetas `verbo:<base>`, tipo `verbo`; en el repaso se escriben las dos formas y solo un acierto completo marca `escritaBien`.
- La práctica de la pestaña Verbos no guarda nada; solo el repaso mueve tarjetas.
- Usa `reemplazar()` de `comun.js` en vez de `replaceChildren()` cuando algún hijo pueda ser `null`.

## Consejos de estructura (Fase 5)

- `data/gramatica.json`: lista ordenada; ids `g01`, `g02`… igual a `numero`. Cada consejo: `regla` (una línea), `formula`, 3 `ejemplos` (`en`, `es`), 2 `errores` (`mal`, `bien`, `explicacion`) y 5 `ejercicios` con al menos uno de cada tipo.
- Ejercicios: `elegir` (`pregunta`, `opciones`, `correcta`), `completar` (`instruccion`, `oracion` con un solo `___`, `respuestas` aceptadas) y `ordenar` (`traduccion`, `palabras` en el orden correcto, `final` con la puntuación, `alternativas` opcionales). Todos llevan `explicacion`.
- Un ejercicio fallado crea la tarjeta `gramatica:<consejo>:<ejercicio>` (RN-04). No cambies el id de un ejercicio publicado.
- Una pregunta de gramática de una lectura puede llevar `"consejo": "g03"` o `"verbo": "give"`; al fallarla, el resultado enlaza ahí. El verificador comprueba que existan.

## Frases de trabajo (Fase 6)

- `data/frases.json`: situaciones (`id` en minúsculas; `favoritas` y `todas` están reservados) con 10 frases cada una. Ids de frase únicos en todo el archivo (`p01`, `r01`…): las favoritas los guardan en el ajuste `frasesFavoritas`.
- Cada frase: `en` (termina en . ? o !, de 2 a 12 palabras para poder ordenarla), `es`, `tono` (`formal`, `neutral`, `informal`), `cuando`, `respuesta` (única en el archivo), 2 `distractores` (respuestas que no vienen al caso) y `clave` (palabra que aparece una sola vez en `en`; es el hueco de "completar").
- Los modos ordenar, completar y diálogo convierten la frase en un ejercicio de gramática (`js/logica/frases.js`) y usan `ejercicio-gramatica.js`. "Escuchar y repetir" es autoevaluado.
- Cada primera respuesta de una sesión suma 1 a `actividad.frases`. Las frases no crean tarjetas y no cuentan para la racha (RN-12).

## Explorar (Fase 7)

- `data/explorar.json`: 40 títulos exactos de Simple English Wikipedia (`titulo`, `es`, `tema`: `ciencia` o `medio_ambiente`). El verificador solo revisa la forma; **`node tools/explorar.js`** comprueba en línea que cada artículo exista, no redirija y tenga 1500 caracteres o más (necesita internet; va lento a propósito para no saturar la API).
- La red solo pasa por `js/api-helper.js`; los errores llegan con `.motivo` (`sin-conexion`, `no-existe`, `servicio`) y cada vista muestra un mensaje sin romper el resto. La lógica pura (URL, respuestas, mini quiz) está en `js/logica/explorar.js`.
- `sw.js`: Wikipedia con Network First (30 artículos, FIFO) y diccionario con Cache First y TTL de 30 días por `x-sw-timestamp` (300 palabras, FIFO), en la caché `guia-ingles-api`. Sin red, una copia vencida se usa igual.
- Guardar copia el artículo al store `guardados`; la vista lee primero de ahí, así funciona sin conexión.
- "Agregar al repaso" crea `palabra:<palabra>` (tipo `palabra`, autoevaluada) con el significado dentro de `datos`, porque el diccionario necesita internet.
- RN-14: cada artículo muestra fuente, licencia y el aviso de nivel no controlado; el mini quiz dice "Generado automáticamente" y no guarda nada.
- El verificador rechaza `.innerHTML`, `.outerHTML`, `.insertAdjacentHTML` y `document.write(` en `js/` y `sw.js`.

## Progreso y práctica tipo TOEFL (Fase 8)

- `js/logica/progreso.js` (pura, con pruebas): promedio por tipo de pregunta sobre **todas** las respuestas de todos los intentos; el tipo a practicar es el de menor % con al menos 3 respuestas. RN-07 usa solo el primer intento de cada lectura distinta del nivel. RN-13: se avisa cuando la actividad más vieja sin respaldar tiene 14 días o más; "Recordármelo en 3 días" guarda el ajuste `respaldoPospuesto`.
- Hoy: plan de 3 pasos (repaso, lectura y, alternando por día, un consejo o una situación de frases) con minutos estimados. Un paso queda listo con la actividad del día: `tarjetas`, un intento con `fechaLocal` de hoy, `gramatica` o `frases`.
- `actividad` tiene además los contadores `gramatica` (primera respuesta de cada ejercicio) y `toefl` (respuestas de la práctica). Ninguno cuenta para la racha (RN-12).
- `data/toefl.json`: contenido propio (nunca preguntas de ETS) para `completar` (párrafo con 8 a 12 `[palabras]`, primera oración completa), `construir` (`contexto`, `palabras`, `final`, `alternativas`), `escuchar` (`audio`, 4 `opciones`, `correcta`), `repetir` (7 frases `en`/`es` que crecen) y `diaria` (`formato`, `texto` en líneas, preguntas con `evidencia` exacta). El verificador lo revisa.
- Los resultados se suman en el ajuste `practicaToefl` (`{ tarea: { aciertos, total } }`). La práctica no crea tarjetas ni cuenta para el nivel, y la app no calcula un puntaje TOEFL.

Las tarjetas de quiz tienen id `quiz:<lecturaId>:<preguntaId>` y leen la pregunta del JSON al mostrarse: corregir una pregunta corrige también su tarjeta. No cambies el id de una pregunta publicada.

## Contenido completo (Fase 9)

- Hay 36 lecturas (12 por tema; 4 por nivel en cada tema), 20 consejos, 178 irregulares (mazos 1 y 2 de 60), 120 regulares y 12 situaciones de 10 frases. Las pruebas fijan estos números: al agregar contenido, actualízalas.
- Antes de publicar contenido: `node tools/verificar.js`, `node --test` y `node tools/revisar-lecturas.js` (avisos de gramática A2+ y de respuestas que se delatan por el largo).
- `tests/verbos.test.js` comprueba el sonido de -ed por la escritura; si un verbo se pronuncia distinto de como se escribe (close, use), agrégalo a `EXCEPCIONES`.
