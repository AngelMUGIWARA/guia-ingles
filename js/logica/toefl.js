// Práctica corta tipo TOEFL (sección 3.5). Contenido propio en data/toefl.json.
// La app no calcula un puntaje TOEFL: solo cuenta aciertos por tarea.

import { porcentaje } from './quiz.js';

export const TAREAS = {
  completar: {
    nombre: 'Complete the Words',
    titulo: 'Completa las palabras',
    descripcion: 'Un párrafo con palabras a medias: escribe las letras que faltan.'
  },
  construir: {
    nombre: 'Build a Sentence',
    titulo: 'Arma la respuesta',
    descripcion: 'Alguien te dice algo; ordena las palabras de tu respuesta.'
  },
  escuchar: {
    nombre: 'Listen and Choose a Response',
    titulo: 'Escucha y elige la respuesta',
    descripcion: 'Escucha una frase (sin verla) y elige la mejor respuesta.'
  },
  repetir: {
    nombre: 'Listen and Repeat',
    titulo: 'Escucha y repite',
    descripcion: 'Siete frases de una situación, cada vez más largas. Repítelas en voz alta.'
  },
  diaria: {
    nombre: 'Read in Daily Life',
    titulo: 'Lectura de la vida diaria',
    descripcion: 'Avisos, correos, mensajes y anuncios cortos con preguntas.'
  }
};

export const FORMATOS_DIARIA = { aviso: 'Aviso', correo: 'Correo', mensaje: 'Mensajes', anuncio: 'Anuncio' };

// ---------- Complete the Words ----------

const RE_HUECO = /\[([^\]]+)\]/g;

// Se ve la primera mitad de la palabra (la menor, si es impar) y se escribe el resto.
export const letrasVisibles = (palabra) => palabra.slice(0, Math.floor(palabra.length / 2));

// 'We [sleep] well.' → [{ texto: 'We ' }, { palabra: 'sleep', visible: 'sl', falta: 'eep', n: 0 }, { texto: ' well.' }]
export const partirCompletar = (texto) => {
  const trozos = [];
  let ultimo = 0;
  let n = 0;
  texto.replace(RE_HUECO, (todo, palabra, inicio) => {
    if (inicio > ultimo) trozos.push({ texto: texto.slice(ultimo, inicio) });
    const visible = letrasVisibles(palabra);
    trozos.push({ palabra, visible, falta: palabra.slice(visible.length), n });
    n += 1;
    ultimo = inicio + todo.length;
    return todo;
  });
  if (ultimo < texto.length) trozos.push({ texto: texto.slice(ultimo) });
  return trozos;
};

export const huecosDe = (texto) => partirCompletar(texto).filter((t) => t.palabra);

const limpiar = (s) => String(s || '').trim().toLowerCase();

// Acepta lo que falta ("eep") o la palabra completa ("sleep"), sin mayúsculas ni espacios extremos.
export const revisarHueco = (hueco, respuesta) => {
  const r = limpiar(respuesta);
  return r !== '' && (r === limpiar(hueco.falta) || r === limpiar(hueco.palabra));
};

// ---------- Build a Sentence ----------

// Lo convierte en un ejercicio "ordenar" de ejercicio-gramatica.js.
export const ejercicioConstruir = (item) => ({
  tipo: 'ordenar',
  instruccion: 'Ordena las palabras para responder:',
  palabras: item.palabras,
  final: item.final,
  alternativas: item.alternativas || [],
  explicacion: item.explicacion
});

// ---------- resultados ----------

// resultados: { tarea: { aciertos, total } } guardado en el ajuste practicaToefl. Devuelve uno nuevo.
export const sumarResultado = (resultados, tarea, aciertos, total) => {
  const copia = Object.assign({}, resultados || {});
  const previo = copia[tarea] || { aciertos: 0, total: 0 };
  copia[tarea] = { aciertos: previo.aciertos + aciertos, total: previo.total + total };
  return copia;
};

export const promediosToefl = (resultados) => {
  const r = {};
  Object.keys(TAREAS).forEach((t) => {
    const x = (resultados || {})[t] || { aciertos: 0, total: 0 };
    r[t] = { aciertos: x.aciertos, total: x.total, porcentaje: x.total ? porcentaje(x.aciertos, x.total) : null };
  });
  return r;
};
