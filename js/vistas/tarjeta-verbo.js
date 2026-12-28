// Tarjeta de un verbo irregular, con su comparación con un regular (sección 3.2).
// La usan la pestaña Verbos y el repaso.

import { crear, reemplazar } from './comun.js';
import { iconoAudio } from './texto-lectura.js';
import { hablar, detener, AYUDA_SIN_VOZ } from '../voz-helper.js';
import { cargarAjustes } from '../preferencias.js';
import { PATRONES, SONIDOS_ED, REGLAS_ESCRITURA, estaDominado, revisarFormas } from '../logica/verbos.js';
import { CAJA_MAXIMA } from '../logica/srs.js';

export const EJEMPLOS_PATRON = {
  AAA: 'cut · cut · cut',
  ABB: 'buy · bought · bought',
  ABA: 'come · came · come',
  ABC: 'write · wrote · written',
  AAB: 'beat · beat · beaten'
};

export const formasEnLinea = (v) => [v.base, v.pasado.join(' / '), v.participio.join(' / ')].join(' · ');

export const etiquetaPatron = (patron) => crear('span', { clase: 'etiqueta etiqueta-patron', title: PATRONES[patron] }, patron);

// Lo que dice la voz para una forma. "read" en pasado se pronuncia como "red".
const textoAudio = (verbo, forma, valor) => (verbo.audio && verbo.audio[forma]) || valor;

let velocidad = 0.9;
cargarAjustes().then((a) => { velocidad = a.velocidadVoz; }).catch(() => null);

// Botón que lee un texto en inglés. alFallar recibe el mensaje de ayuda si no hay voz.
export const botonAudio = (texto, etiqueta, alFallar) => {
  const boton = crear('button', { type: 'button', clase: 'boton-icono boton-audio', 'aria-label': etiqueta }, iconoAudio());
  boton.addEventListener('click', () => {
    detener();
    boton.classList.add('sonando');
    hablar(texto, velocidad)
      .catch(() => { if (alFallar) alFallar(AYUDA_SIN_VOZ); })
      .finally(() => boton.classList.remove('sonando'));
  });
  return boton;
};

const estadoTarjeta = (tarjeta) => {
  if (!tarjeta) return null;
  if (estaDominado(tarjeta)) return crear('span', { clase: 'etiqueta etiqueta-dominado' }, '✓ Dominado');
  return crear('span', { clase: 'etiqueta' }, `En repaso · caja ${tarjeta.caja} de ${CAJA_MAXIMA}`);
};

const filaForma = (verbo, nombre, clave, valores, pronunciacion, alFallar) => crear('tr', {},
  crear('th', { scope: 'row' }, nombre),
  crear('td', { lang: 'en', clase: 'forma' },
    valores.join(' / '),
    pronunciacion ? crear('span', { clase: 'ipa' }, ' ' + pronunciacion) : null
  ),
  crear('td', { clase: 'celda-audio' },
    botonAudio(valores.map((v) => textoAudio(verbo, clave, v)).join(', '), `Escuchar ${nombre.toLowerCase()}: ${valores.join(', ')}`, alFallar))
);

// Tabla de formas de un irregular.
export const tablaFormas = (verbo, alFallar) => {
  const p = verbo.pronunciacion || {};
  return crear('table', { clase: 'tabla-formas' },
    crear('tbody', {},
      filaForma(verbo, 'Base', 'base', [verbo.base], p.base, alFallar),
      filaForma(verbo, 'Pasado', 'pasado', verbo.pasado, p.pasado, alFallar),
      filaForma(verbo, 'Participio', 'participio', verbo.participio, p.participio, alFallar)
    )
  );
};

const columnaComparacion = (titulo, base, pasado, participio, extra) => crear('div', { clase: 'columna-comparacion' },
  crear('h4', {}, titulo),
  crear('p', { lang: 'en', clase: 'forma' }, base),
  crear('p', { lang: 'en', clase: 'forma' }, pasado),
  crear('p', { lang: 'en', clase: 'forma' }, participio),
  extra
);

// Comparación lado a lado: irregular frente a un regular de significado parecido o contrario.
export const comparacion = (verbo, regular) => crear('section', { clase: 'comparacion', 'aria-label': 'Comparación con un verbo regular' },
  crear('h3', {}, 'Compáralo con un regular'),
  crear('div', { clase: 'columnas-comparacion' },
    columnaComparacion('Irregular', verbo.base, verbo.pasado[0], verbo.participio[0],
      crear('p', { clase: 'nota' }, verbo.significado)),
    columnaComparacion('Regular', regular.base, regular.pasado, regular.pasado,
      crear('p', { clase: 'nota' }, regular.significado, crear('br'), `-ed suena ${SONIDOS_ED[regular.sonido].ipa}`))
  ),
  crear('p', { lang: 'en', clase: 'ejemplo' }, regular.ejemplo),
  regular.nota ? crear('p', { clase: 'nota' }, regular.nota) : null
);

// Tarjeta completa. opciones: { regular, tarjeta, titulo: 'h2' | 'h3' }
export const fichaVerbo = (verbo, opciones = {}) => {
  const aviso = crear('p', { clase: 'aviso', hidden: true, role: 'status' });
  const alFallar = (mensaje) => {
    aviso.textContent = mensaje;
    aviso.hidden = false;
  };
  const todas = [verbo.base].concat(verbo.pasado.map((f) => textoAudio(verbo, 'pasado', f)), verbo.participio.map((f) => textoAudio(verbo, 'participio', f)));
  return crear('article', { clase: 'tarjeta ficha-verbo' },
    crear('header', { clase: 'cabecera-verbo' },
      crear(opciones.titulo || 'h2', { lang: 'en' }, verbo.base),
      botonAudio(todas.join(', '), `Escuchar las tres formas de ${verbo.base}`, alFallar)
    ),
    crear('p', { clase: 'significado' }, verbo.significado),
    crear('p', {},
      etiquetaPatron(verbo.patron), ' ',
      crear('span', { clase: 'nota' }, PATRONES[verbo.patron]), ' ',
      estadoTarjeta(opciones.tarjeta)
    ),
    tablaFormas(verbo, alFallar),
    verbo.nota ? crear('p', { clase: 'nota-verbo' }, verbo.nota) : null,
    crear('p', { clase: 'ejemplo' },
      crear('span', { lang: 'en' }, verbo.ejemplo), ' ',
      botonAudio(verbo.ejemplo, 'Escuchar el ejemplo', alFallar)
    ),
    opciones.regular ? comparacion(verbo, opciones.regular) : null,
    aviso
  );
};

// Explicación corta de una regla de escritura de regulares.
export const textoRegla = (regla) => `${REGLAS_ESCRITURA[regla].titulo} (${REGLAS_ESCRITURA[regla].ejemplo})`;

// ---------- ejercicio: escribir las formas (RN-10) ----------

const campoForma = (etiqueta, nombre) => {
  const input = crear('input', {
    type: 'text', name: nombre, lang: 'en', autocomplete: 'off', autocapitalize: 'none',
    autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'next'
  });
  return { input, elemento: crear('label', { clase: 'campo campo-forma' }, crear('span', {}, etiqueta), input) };
};

const marcaCampo = (campo, bien, formas) => {
  campo.input.readOnly = true;
  campo.elemento.classList.add(bien ? 'campo-bien' : 'campo-mal');
  campo.elemento.append(crear('span', { clase: bien ? 'exito' : 'error' },
    bien ? '✓' : '✗ ', bien ? null : crear('span', { lang: 'en' }, formas.join(' / '))));
};

// Pide el pasado y el participio. alResponder(acierto, { escritaBien }) se llama una vez.
// Mayúsculas y espacios no cuentan; cualquier variante válida es correcta (learned / learnt).
export const ejercicioEscribir = (verbo, alResponder) => {
  const pasado = campoForma('Pasado', 'pasado');
  const participio = campoForma('Participio', 'participio');
  const resultado = crear('div', { 'aria-live': 'polite' });
  const revisar = crear('button', { type: 'submit', clase: 'boton' }, 'Revisar');
  const noSe = crear('button', { type: 'button', clase: 'boton boton-secundario' }, 'No lo sé');
  let respondido = false;

  const terminar = (r) => {
    if (respondido) return;
    respondido = true;
    revisar.disabled = true;
    noSe.disabled = true;
    marcaCampo(pasado, r.pasado, verbo.pasado);
    marcaCampo(participio, r.participio, verbo.participio);
    reemplazar(resultado,
      crear('p', { clase: r.ambas ? 'exito' : 'error' }, r.ambas
        ? '✓ Correcto'
        : '✗ Hay que repasarlo: este verbo volverá en unos momentos.'),
      crear('p', { lang: 'en', clase: 'forma-completa' }, formasEnLinea(verbo)),
      verbo.nota ? crear('p', { clase: 'nota-verbo' }, verbo.nota) : null,
      crear('p', { lang: 'en', clase: 'ejemplo' }, verbo.ejemplo)
    );
    alResponder(r.ambas, { escritaBien: r.ambas });
  };

  const formulario = crear('form', { clase: 'ejercicio-escribir', novalidate: true },
    pasado.elemento,
    participio.elemento,
    crear('div', { clase: 'acciones' }, revisar, noSe)
  );
  formulario.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!pasado.input.value.trim() && document.activeElement === pasado.input) {
      participio.input.focus();
      return;
    }
    terminar(revisarFormas(verbo, pasado.input.value, participio.input.value));
  });
  pasado.input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      participio.input.focus();
    }
  });
  noSe.addEventListener('click', () => terminar({ pasado: false, participio: false, ambas: false }));

  return {
    elemento: crear('div', {},
      crear('p', { clase: 'nota' }, 'Escribe el pasado y el participio de:'),
      crear('h2', { lang: 'en', clase: 'verbo-pregunta' }, verbo.base),
      crear('p', { clase: 'significado' }, verbo.significado),
      formulario,
      resultado
    ),
    enfocar: () => pasado.input.focus()
  };
};
