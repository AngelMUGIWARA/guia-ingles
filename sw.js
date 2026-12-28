// Service Worker de Guía de Inglés (PLAN.md, sección 6.2).
//
// Sube VERSION en cada cambio publicado: así se descarga un precaché nuevo
// y la app muestra "Hay una actualización".

const VERSION = '0.9.10';
const PREFIJO = 'guia-ingles-';
const CACHE_SHELL = PREFIJO + 'shell-' + VERSION;
const CACHE_API = PREFIJO + 'api';

// App Shell y data/. El verificador comprueba que esta lista coincida con los archivos.
const PRECACHE = [
  './index.html',
  './manifest.json',
  './css/estilos.css',
  './js/app.js',
  './js/router.js',
  './js/actualizacion.js',
  './js/instalacion.js',
  './js/db-helper.js',
  './js/preferencias.js',
  './js/respaldo.js',
  './js/voz-helper.js',
  './js/contenido.js',
  './js/estudio.js',
  './js/api-helper.js',
  './js/logica/fechas.js',
  './js/logica/srs.js',
  './js/logica/formato-respaldo.js',
  './js/logica/quiz.js',
  './js/logica/texto.js',
  './js/logica/verbos.js',
  './js/logica/gramatica.js',
  './js/logica/frases.js',
  './js/logica/explorar.js',
  './js/logica/progreso.js',
  './js/logica/toefl.js',
  './js/vistas/comun.js',
  './js/vistas/hoy.js',
  './js/vistas/lecturas.js',
  './js/vistas/texto-lectura.js',
  './js/vistas/quiz.js',
  './js/vistas/repaso.js',
  './js/vistas/verbos.js',
  './js/vistas/tarjeta-verbo.js',
  './js/vistas/practica-verbos.js',
  './js/vistas/practica.js',
  './js/vistas/gramatica.js',
  './js/vistas/ejercicio-gramatica.js',
  './js/vistas/frases.js',
  './js/vistas/mas.js',
  './js/vistas/explorar.js',
  './js/vistas/toefl.js',
  './js/vistas/aviso-respaldo.js',
  './js/vistas/progreso.js',
  './js/vistas/ajustes.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png',
  './data/gramatica.json',
  './data/frases.json',
  './data/explorar.json',
  './data/toefl.json',
  './data/verbos-irregulares.json',
  './data/verbos-regulares.json',
  './data/lecturas/indice.json',
  './data/lecturas/sci-01.json',
  './data/lecturas/sci-02.json',
  './data/lecturas/sci-03.json',
  './data/lecturas/sci-04.json',
  './data/lecturas/sci-05.json',
  './data/lecturas/sci-06.json',
  './data/lecturas/sci-07.json',
  './data/lecturas/sci-08.json',
  './data/lecturas/sci-09.json',
  './data/lecturas/sci-10.json',
  './data/lecturas/sci-11.json',
  './data/lecturas/sci-12.json',
  './data/lecturas/cue-01.json',
  './data/lecturas/cue-02.json',
  './data/lecturas/cue-03.json',
  './data/lecturas/cue-04.json',
  './data/lecturas/cue-05.json',
  './data/lecturas/cue-06.json',
  './data/lecturas/cue-07.json',
  './data/lecturas/cue-08.json',
  './data/lecturas/cue-09.json',
  './data/lecturas/cue-10.json',
  './data/lecturas/cue-11.json',
  './data/lecturas/cue-12.json',
  './data/lecturas/env-01.json',
  './data/lecturas/env-02.json',
  './data/lecturas/env-03.json',
  './data/lecturas/env-04.json',
  './data/lecturas/env-05.json',
  './data/lecturas/env-06.json',
  './data/lecturas/env-07.json',
  './data/lecturas/env-08.json',
  './data/lecturas/env-09.json',
  './data/lecturas/env-10.json',
  './data/lecturas/env-11.json',
  './data/lecturas/env-12.json'
];

// cache: 'reload' evita guardar copias viejas de la caché HTTP del navegador.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_SHELL).then((cache) =>
      cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })))
    )
  );
  // Sin skipWaiting(): la versión nueva espera a que el usuario toque "Actualizar".
});

// Borrar solo cachés propias. Todos los sitios de usuario.github.io comparten origen,
// así que borrar cachés ajenas rompería otras PWA de la misma cuenta.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((nombres) => Promise.all(nombres
        .filter((n) => n.startsWith(PREFIJO) && n !== CACHE_SHELL && n !== CACHE_API)
        .map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const datos = event.data || {};
  if (datos.tipo === 'activar') {
    self.skipWaiting();
  } else if (datos.tipo === 'version' && event.ports[0]) {
    event.ports[0].postMessage({ version: VERSION });
  }
});

const desdeShell = (peticion) => caches.open(CACHE_SHELL).then((cache) => cache.match(peticion));

// ---------- APIs externas (caché guia-ingles-api) ----------

const API = {
  'simple.wikipedia.org': { maximo: 30 }, // Network First
  'freedictionaryapi.com': { maximo: 300, ttl: 30 * 24 * 60 * 60 * 1000 } // Cache First con TTL
};
const ESPERA_RED_MS = 10000;
const MARCA = 'x-sw-timestamp';

// Una copia de la respuesta con la hora en que se guardó.
const conMarca = (respuesta) => respuesta.clone().blob().then((cuerpo) => {
  const cabeceras = new Headers(respuesta.headers);
  cabeceras.set(MARCA, String(Date.now()));
  return new Response(cuerpo, { status: respuesta.status, statusText: respuesta.statusText, headers: cabeceras });
});

// FIFO: cache.keys() sale en orden de inserción, así que se borran las primeras de ese sitio.
const recortar = (cache, host, maximo) => cache.keys().then((claves) => {
  const delSitio = claves.filter((c) => new URL(c.url).hostname === host);
  return Promise.all(delSitio.slice(0, Math.max(0, delSitio.length - maximo)).map((c) => cache.delete(c)));
});

// Guarda solo respuestas correctas. Borrar antes de guardar la pasa al final de la fila.
const guardarApi = (peticion, respuesta, host) => {
  if (!respuesta || !respuesta.ok) return Promise.resolve();
  return Promise.all([caches.open(CACHE_API), conMarca(respuesta)])
    .then(([cache, copia]) => cache.delete(peticion)
      .then(() => cache.put(peticion, copia))
      .then(() => recortar(cache, host, API[host].maximo)))
    .catch(() => null);
};

const redConLimite = (peticion) => new Promise((resolve, reject) => {
  const reloj = setTimeout(() => reject(new Error('La red tardó demasiado')), ESPERA_RED_MS);
  fetch(peticion).then(resolve, reject).finally(() => clearTimeout(reloj));
});

const desdeApi = (peticion) => caches.open(CACHE_API).then((cache) => cache.match(peticion));

// Wikipedia: Network First; sin red, la última copia guardada.
const redPrimero = (event, host) => redConLimite(event.request)
  .then((respuesta) => {
    event.waitUntil(guardarApi(event.request, respuesta.clone(), host));
    return respuesta;
  })
  .catch((error) => desdeApi(event.request).then((copia) => {
    if (copia) return copia;
    throw error;
  }));

const vigente = (respuesta, ttl) => Date.now() - Number(respuesta.headers.get(MARCA) || 0) < ttl;

// Diccionario: Cache First mientras la copia tenga menos de 30 días.
// Una copia vencida se usa solo si no hay red.
const cachePrimero = (event, host) => desdeApi(event.request).then((copia) => {
  if (copia && vigente(copia, API[host].ttl)) return copia;
  return redConLimite(event.request)
    .then((respuesta) => {
      event.waitUntil(guardarApi(event.request, respuesta.clone(), host));
      return respuesta;
    })
    .catch((error) => {
      if (copia) return copia;
      throw error;
    });
});

self.addEventListener('fetch', (event) => {
  const peticion = event.request;
  if (peticion.method !== 'GET') return;
  const url = new URL(peticion.url);
  if (url.origin !== self.location.origin) {
    if (url.hostname === 'simple.wikipedia.org') event.respondWith(redPrimero(event, url.hostname));
    else if (url.hostname === 'freedictionaryapi.com') event.respondWith(cachePrimero(event, url.hostname));
    // Otros orígenes van directo a la red.
    return;
  }

  const raiz = new URL('./', self.location).pathname;
  const esPaginaInicial = peticion.mode === 'navigate'
    && (url.pathname === raiz || url.pathname === raiz + 'index.html');

  // App Shell: la página siempre sale del precaché; las rutas van en el hash.
  if (esPaginaInicial) {
    event.respondWith(desdeShell('./index.html').then((r) => r || fetch(peticion)));
    return;
  }

  // Cache First para el resto de archivos propios.
  event.respondWith(desdeShell(peticion).then((r) => r || fetch(peticion)));
});
