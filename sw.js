// Service Worker de Guía de Inglés (PLAN.md, sección 6.2).
//
// Sube VERSION en cada cambio publicado: así se descarga un precaché nuevo
// y la app muestra "Hay una actualización".

const VERSION = '0.6.0';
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
  './js/logica/fechas.js',
  './js/logica/srs.js',
  './js/logica/formato-respaldo.js',
  './js/logica/quiz.js',
  './js/logica/texto.js',
  './js/logica/verbos.js',
  './js/logica/gramatica.js',
  './js/logica/frases.js',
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
  './js/vistas/progreso.js',
  './js/vistas/ajustes.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png',
  './data/gramatica.json',
  './data/frases.json',
  './data/verbos-irregulares.json',
  './data/verbos-regulares.json',
  './data/lecturas/indice.json',
  './data/lecturas/sci-01.json',
  './data/lecturas/sci-02.json',
  './data/lecturas/sci-03.json',
  './data/lecturas/cue-01.json',
  './data/lecturas/cue-02.json',
  './data/lecturas/cue-03.json',
  './data/lecturas/env-01.json',
  './data/lecturas/env-02.json',
  './data/lecturas/env-03.json'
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

self.addEventListener('fetch', (event) => {
  const peticion = event.request;
  if (peticion.method !== 'GET') return;
  const url = new URL(peticion.url);
  // Las APIs externas se atienden en la Fase 7; por ahora van directo a la red.
  if (url.origin !== self.location.origin) return;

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
