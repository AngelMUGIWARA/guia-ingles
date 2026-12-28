// Un ejercicio de un consejo de estructura: elegir, completar u ordenar palabras.
// Lo usan la práctica de cada consejo y el repaso.
// alResponder(acierto) se llama una sola vez, al revisar.

import { crear, reemplazar } from './comun.js';
import { generador, nuevaSemilla, ordenMezclado } from '../logica/quiz.js';
import { revisarCompletar, revisarOrdenar, mezclarPalabras, oracionOrdenada, partirHueco } from '../logica/gramatica.js';

const VUELVE = 'Volverá en unos momentos para practicarlo otra vez.';

const mensajeResultado = (acierto, correcta, explicacion) => [
  crear('p', { clase: acierto ? 'exito' : 'error' }, acierto ? '✓ Correcto' : `✗ Incorrecto. ${VUELVE}`),
  acierto ? null : crear('p', {}, 'Respuesta: ', crear('strong', { lang: 'en' }, correcta)),
  crear('p', {}, explicacion)
];

// ---------- elegir ----------

const elegir = (ej, alResponder, aleatorio) => {
  const orden = ordenMezclado(ej.opciones.length, aleatorio);
  const lista = crear('div', { clase: 'opciones-repaso' });
  const resultado = crear('div', { 'aria-live': 'polite' });
  orden.forEach((i) => {
    const boton = crear('button', { type: 'button', clase: 'opcion opcion-boton', lang: 'en' }, ej.opciones[i]);
    boton.addEventListener('click', () => {
      const acierto = i === ej.correcta;
      lista.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      boton.classList.add(acierto ? 'opcion-bien' : 'opcion-mal');
      if (!acierto) lista.children[orden.indexOf(ej.correcta)].classList.add('opcion-bien');
      reemplazar(resultado, mensajeResultado(acierto, ej.opciones[ej.correcta], ej.explicacion));
      alResponder(acierto);
    });
    lista.append(boton);
  });
  return {
    elemento: crear('div', {}, crear('h2', { clase: 'pregunta-texto', lang: 'en' }, ej.pregunta), lista, resultado),
    enfocar: () => lista.querySelector('button').focus()
  };
};

// ---------- completar ----------

const completar = (ej, alResponder) => {
  const [antes, despues] = partirHueco(ej.oracion);
  const campo = crear('input', {
    type: 'text', lang: 'en', clase: 'campo-hueco', autocomplete: 'off', autocapitalize: 'none',
    autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'Palabra que falta'
  });
  const revisar = crear('button', { type: 'submit', clase: 'boton' }, 'Revisar');
  const noSe = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'No lo sé');
  const resultado = crear('div', { 'aria-live': 'polite' });
  let respondido = false;
  const terminar = (acierto) => {
    if (respondido) return;
    respondido = true;
    campo.readOnly = true;
    revisar.disabled = true;
    noSe.disabled = true;
    campo.classList.add(acierto ? 'campo-bien' : 'campo-mal');
    const completa = antes + ej.respuestas[0] + despues;
    reemplazar(resultado, mensajeResultado(acierto, completa, ej.explicacion));
    alResponder(acierto);
  };
  const formulario = crear('form', { clase: 'ejercicio-completar', novalidate: true },
    crear('p', { lang: 'en', clase: 'oracion-hueco' }, antes, campo, despues),
    crear('div', { clase: 'acciones' }, revisar, noSe)
  );
  formulario.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!campo.value.trim()) {
      campo.focus();
      return;
    }
    terminar(revisarCompletar(ej, campo.value));
  });
  noSe.addEventListener('click', () => terminar(false));
  return {
    elemento: crear('div', {}, crear('p', { clase: 'nota' }, ej.instruccion), formulario, resultado),
    enfocar: () => campo.focus()
  };
};

// ---------- ordenar: solo con toques ----------

const ordenar = (ej, alResponder, aleatorio) => {
  const orden = mezclarPalabras(ej, aleatorio);
  const respuesta = crear('div', { clase: 'respuesta-ordenar', 'aria-label': 'Tu oración', 'aria-live': 'polite' });
  const banco = crear('div', { clase: 'banco-palabras', 'aria-label': 'Palabras disponibles' });
  const revisar = crear('button', { type: 'button', clase: 'boton', disabled: true }, 'Revisar');
  const borrar = crear('button', { type: 'button', clase: 'boton boton-secundario', disabled: true }, 'Borrar');
  const resultado = crear('div', { 'aria-live': 'polite' });
  const elegidas = []; // índices de palabras en el orden tocado
  let respondido = false;

  const vacio = crear('span', { clase: 'nota ayuda-ordenar' }, 'Toca las palabras en orden.');
  const fichasBanco = orden.map((i) => {
    const ficha = crear('button', { type: 'button', clase: 'ficha-palabra', lang: 'en', dataset: { indice: String(i) } }, ej.palabras[i]);
    ficha.addEventListener('click', () => {
      if (respondido || elegidas.includes(i)) return;
      elegidas.push(i);
      pintar();
      const siguiente = fichasBanco.find((f) => !f.disabled);
      if (siguiente) siguiente.focus();
      else revisar.focus();
    });
    return ficha;
  });
  banco.append(...fichasBanco);

  // Tocar una palabra de la respuesta la regresa al banco.
  const pintar = () => {
    reemplazar(respuesta, elegidas.length ? elegidas.map((i, pos) => {
      const ficha = crear('button', {
        type: 'button', clase: 'ficha-palabra ficha-elegida', lang: 'en', disabled: respondido,
        'aria-label': `${ej.palabras[i]}, quitar`
      }, ej.palabras[i]);
      ficha.addEventListener('click', () => {
        if (respondido) return;
        elegidas.splice(pos, 1);
        pintar();
      });
      return ficha;
    }) : vacio, elegidas.length ? crear('span', { clase: 'final-oracion', lang: 'en' }, ej.final) : null);
    fichasBanco.forEach((f) => {
      const usada = elegidas.includes(Number(f.dataset.indice));
      f.disabled = respondido || usada;
      f.classList.toggle('usada', usada);
    });
    revisar.disabled = respondido || elegidas.length !== ej.palabras.length;
    borrar.disabled = respondido || elegidas.length === 0;
  };

  borrar.addEventListener('click', () => {
    elegidas.length = 0;
    pintar();
    fichasBanco[0].focus();
  });
  revisar.addEventListener('click', () => {
    if (respondido) return;
    const palabras = elegidas.map((i) => ej.palabras[i]);
    const acierto = revisarOrdenar(ej, palabras);
    respondido = true;
    pintar();
    respuesta.classList.add(acierto ? 'respuesta-bien' : 'respuesta-mal');
    reemplazar(resultado, mensajeResultado(acierto, oracionOrdenada(ej), ej.explicacion));
    alResponder(acierto);
  });
  pintar();

  return {
    elemento: crear('div', {},
      crear('p', { clase: 'nota' }, ej.instruccion || 'Ordena las palabras para decir:'),
      ej.traduccion ? crear('p', { clase: 'traduccion' }, ej.traduccion) : null,
      respuesta,
      banco,
      crear('div', { clase: 'acciones' }, revisar, borrar),
      resultado
    ),
    enfocar: () => fichasBanco[0].focus()
  };
};

const TIPOS = { elegir, completar, ordenar };

// Devuelve { elemento, enfocar }.
export const crearEjercicio = (ejercicio, alResponder, aleatorio = generador(nuevaSemilla())) => {
  const tipo = TIPOS[ejercicio.tipo];
  if (!tipo) return { elemento: crear('p', { clase: 'error' }, 'Este tipo de ejercicio no se puede mostrar.'), enfocar: () => null };
  return tipo(ejercicio, alResponder, aleatorio);
};
