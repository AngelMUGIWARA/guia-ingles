// Service Worker de Guía de Inglés.
// Fase 0: solo declara VERSION y la lista de precaché, que el verificador
// compara contra los archivos reales. Aún no se registra desde index.html;
// la estrategia de caché completa (sección 6.2 de PLAN.md) llega en la Fase 1.
//
// Sube VERSION en cada cambio publicado.

const VERSION = '0.0.1';
const CACHE_SHELL = 'guia-ingles-shell-' + VERSION;

const PRECACHE = [
  './',
  './index.html',
  './css/estilos.css'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_SHELL).then((cache) =>
      cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })))
    )
  );
});
