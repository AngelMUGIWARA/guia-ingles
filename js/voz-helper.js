// Voz del propio teléfono con speechSynthesis (sección 6.3).
// - Debe iniciarse con un toque del usuario.
// - Las voces pueden cargar tarde: se espera el evento voiceschanged.
// - Si no hay voz en inglés, la app oculta el audio y explica cómo instalarla.

const sintesis = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);

let promesaVoces = null;

// Resuelve con las voces disponibles; espera hasta 2 s a que carguen.
export const cargarVoces = () => {
  if (promesaVoces) return promesaVoces;
  promesaVoces = new Promise((resolve) => {
    const s = sintesis();
    if (!s) {
      resolve([]);
      return;
    }
    const ya = s.getVoices();
    if (ya.length) {
      resolve(ya);
      return;
    }
    const listo = () => {
      s.removeEventListener('voiceschanged', listo);
      clearTimeout(limite);
      resolve(s.getVoices());
    };
    const limite = setTimeout(listo, 2000);
    s.addEventListener('voiceschanged', listo);
  });
  // Si no llegó ninguna, permitir volver a preguntar más tarde.
  promesaVoces.then((voces) => {
    if (!voces.length) promesaVoces = null;
  });
  return promesaVoces;
};

// Prefiere inglés de EE. UU., luego Reino Unido, luego cualquier inglés; las locales antes que las de red.
const puntaje = (voz) => {
  const idioma = voz.lang.replace('_', '-').toLowerCase();
  let p = 0;
  if (idioma === 'en-us') p += 30;
  else if (idioma === 'en-gb') p += 20;
  else if (idioma.startsWith('en')) p += 10;
  if (voz.localService) p += 5;
  if (voz.default) p += 1;
  return p;
};

export const vocesIngles = (voces) => voces.filter((v) => /^en([-_]|$)/i.test(v.lang));

export const mejorVozIngles = () => cargarVoces().then((voces) => {
  const ingles = vocesIngles(voces);
  if (!ingles.length) return null;
  return ingles.slice().sort((a, b) => puntaje(b) - puntaje(a))[0];
});

export const hayVozIngles = () => mejorVozIngles().then(Boolean);

export const detener = () => {
  const s = sintesis();
  if (s) s.cancel();
};

// Lee texto en inglés. Resuelve al terminar; rechaza si no hay voz.
export const hablar = (texto, velocidad = 0.9) => mejorVozIngles().then((voz) => new Promise((resolve, reject) => {
  const s = sintesis();
  if (!s || !voz) {
    reject(new Error('sin-voz'));
    return;
  }
  s.cancel();
  const frase = new SpeechSynthesisUtterance(texto);
  frase.voice = voz;
  frase.lang = voz.lang;
  frase.rate = velocidad;
  frase.onend = () => resolve();
  frase.onerror = (e) => (e.error === 'interrupted' || e.error === 'canceled' ? resolve() : reject(new Error(e.error)));
  s.speak(frase);
}));

export const AYUDA_SIN_VOZ = 'Tu teléfono no tiene una voz en inglés. En Android: Ajustes > Sistema > Idioma > Texto a voz, e instala el inglés. En iPhone: Ajustes > Accesibilidad > Contenido leído > Voces > Inglés.';
