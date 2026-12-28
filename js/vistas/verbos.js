// Pestaña Verbos: buscador, mazos, listas por patrón, regulares por sonido de -ed y ficha de cada verbo.

import { crear, agregar, volver } from './comun.js';
import { enlace } from '../router.js';
import { cargarVerbos } from '../contenido.js';
import { agregarVerbosAlRepaso, tarjetasDeVerbos } from '../estudio.js';
import { buscarVerbos, estaDominado, PATRONES, SONIDOS_ED, REGLAS_ESCRITURA } from '../logica/verbos.js';
import { fichaVerbo, formasEnLinea, etiquetaPatron, botonAudio, EJEMPLOS_PATRON, textoRegla } from './tarjeta-verbo.js';
import { MODOS, GRUPOS } from './practica-verbos.js';

export const MAZOS = {
  1: { titulo: 'Mazo 1', detalle: 'Los 60 más usados' },
  2: { titulo: 'Mazo 2', detalle: 'Los 60 siguientes' },
  consulta: { titulo: 'Lista de consulta', detalle: 'Menos frecuentes: agrégalos uno por uno' }
};

const verbosDelGrupo = (irregulares, grupo) => irregulares
  .map((v, i) => Object.assign({ orden: i }, v))
  .filter((v) => (grupo === 'consulta' ? v.mazo === 0 : String(v.mazo) === String(grupo)));

const errorDeCarga = (contenedor, error) => {
  console.error(error);
  contenedor.replaceChildren(crear('p', { clase: 'error' }, 'No se pudieron cargar los verbos. Revisa tu conexión y vuelve a intentarlo.'));
};

// Botón para agregar uno o varios verbos al repaso. alTerminar se llama tras guardar.
const botonAgregar = (verbos, texto, alTerminar) => {
  const boton = crear('button', { type: 'button', clase: 'boton' }, texto);
  boton.addEventListener('click', () => {
    boton.disabled = true;
    agregarVerbosAlRepaso(verbos)
      .then((n) => alTerminar(n))
      .catch((e) => {
        console.error(e);
        boton.disabled = false;
        boton.textContent = 'No se pudo guardar. Intenta de nuevo.';
      });
  });
  return boton;
};

const itemVerbo = (v, tarjeta) => crear('li', {},
  crear('a', { href: enlace('verbos', 'v', v.base), clase: 'item-lectura item-verbo' },
    crear('span', { clase: 'item-titulo', lang: 'en' }, formasEnLinea(v)),
    crear('span', { clase: 'item-meta' }, v.significado),
    tarjeta ? crear('span', { clase: estaDominado(tarjeta) ? 'etiqueta etiqueta-dominado' : 'etiqueta' },
      estaDominado(tarjeta) ? '✓ Dominado' : 'En repaso') : null
  )
);

const itemRegular = (r) => crear('li', { clase: 'item-lectura item-verbo' },
  crear('span', { clase: 'item-titulo', lang: 'en' }, `${r.base} · ${r.pasado} · ${r.pasado}`),
  crear('span', { clase: 'item-meta' }, `${r.significado} · regular, -ed suena ${SONIDOS_ED[r.sonido].ipa}`)
);

// ---------- inicio ----------

const seccionBuscador = (datos, tarjetas) => {
  const resultados = crear('ul', { clase: 'lista-lecturas resultados-busqueda', 'aria-live': 'polite' });
  // Los regulares también se buscan, con sus formas: worked encuentra work.
  const regularesComoVerbos = datos.regulares.map((r) => ({ base: r.base, pasado: [r.pasado], participio: [r.pasado], significado: r.significado, regular: r }));
  const campo = crear('input', {
    type: 'search', id: 'buscar-verbo', lang: 'en', autocomplete: 'off', autocapitalize: 'none',
    autocorrect: 'off', spellcheck: 'false', placeholder: 'bought, write, comprar…', enterkeyhint: 'search'
  });
  const pintar = () => {
    const q = campo.value;
    if (!q.trim()) {
      resultados.replaceChildren();
      return;
    }
    const encontrados = buscarVerbos(datos.irregulares, q).slice(0, 15)
      .map((v) => itemVerbo(v, tarjetas.get(v.base)))
      .concat(buscarVerbos(regularesComoVerbos, q).slice(0, 5).map((v) => itemRegular(v.regular)));
    resultados.replaceChildren(...(encontrados.length ? encontrados
      : [crear('li', { clase: 'nota' }, 'No encontré ese verbo. Prueba con otra forma (por ejemplo, "went" o "go").')]));
  };
  campo.addEventListener('input', pintar);
  return crear('section', { clase: 'buscador-verbos' },
    crear('label', { for: 'buscar-verbo', clase: 'etiqueta-campo' }, 'Busca por cualquier forma o por significado'),
    campo,
    resultados
  );
};

const seccionMazos = (datos, tarjetas, repintar) => crear('section', {},
  crear('h2', { clase: 'subtitulo' }, 'Mazos'),
  ['1', '2', 'consulta'].map((grupo) => {
    const verbos = verbosDelGrupo(datos.irregulares, grupo);
    const enRepaso = verbos.filter((v) => tarjetas.has(v.base));
    const dominados = enRepaso.filter((v) => estaDominado(tarjetas.get(v.base)));
    const faltan = verbos.filter((v) => !tarjetas.has(v.base));
    return crear('div', { clase: 'tarjeta tarjeta-mazo', dataset: { mazo: grupo } },
      crear('h3', {}, MAZOS[grupo].titulo),
      crear('p', { clase: 'nota' }, `${MAZOS[grupo].detalle} · ${verbos.length} verbos`),
      crear('p', {}, `En repaso: ${enRepaso.length} · Dominados: ${dominados.length}`),
      crear('div', { clase: 'acciones' },
        crear('a', { href: enlace('verbos', 'lista', grupo), clase: 'boton boton-secundario' }, 'Ver lista'),
        grupo !== 'consulta' && faltan.length
          ? botonAgregar(faltan, enRepaso.length ? `Agregar los ${faltan.length} que faltan` : 'Agregar al repaso', repintar)
          : null
      )
    );
  }),
  crear('p', { clase: 'nota' }, 'Los verbos del repaso aparecen en Hoy › Repaso según tu límite de tarjetas nuevas por día. ',
    'Un verbo queda dominado al llegar a la caja 5 después de escribir bien sus dos formas al menos una vez.')
);

const seccionPracticar = (tieneRepaso) => {
  let grupo = '1';
  const enlaces = crear('ul', { clase: 'lista-menu' });
  const pintarEnlaces = () => enlaces.replaceChildren(...Object.entries(MODOS).map(([modo, m]) => crear('li', {},
    crear('a', { href: enlace('verbos', 'practicar', modo, grupo) }, crear('span', {}, m.titulo), crear('small', {}, m.detalle))
  )));
  const opciones = Object.entries(GRUPOS).filter(([g]) => g !== 'repaso' || tieneRepaso);
  const selector = crear('fieldset', { clase: 'opciones-segmento filtro' },
    crear('legend', {}, 'Practicar con'),
    opciones.map(([valor, texto]) => crear('label', {},
      crear('input', {
        type: 'radio', name: 'grupo-practica', value: valor, checked: valor === grupo, clase: 'visualmente-oculto',
        onchange: () => { grupo = valor; pintarEnlaces(); }
      }),
      texto
    ))
  );
  pintarEnlaces();
  return crear('section', {},
    crear('h2', { clase: 'subtitulo' }, 'Practicar'),
    selector,
    enlaces,
    crear('p', { clase: 'nota' }, 'Rondas de 10 verbos. Lo que falles vuelve en la misma ronda. La práctica no cambia tu repaso.')
  );
};

const seccionPatrones = () => crear('section', {},
  crear('h2', { clase: 'subtitulo' }, 'Patrones de los irregulares'),
  crear('ul', { clase: 'lista-patrones' },
    ['AAA', 'ABB', 'ABA', 'ABC'].map((p) => crear('li', {},
      etiquetaPatron(p), ' ', crear('span', {}, PATRONES[p]), ': ', crear('span', { lang: 'en' }, EJEMPLOS_PATRON[p])
    ))
  ),
  crear('ul', { clase: 'lista-menu' },
    crear('li', {}, crear('a', { href: enlace('verbos', 'regulares') },
      crear('span', {}, 'Verbos regulares'), crear('small', {}, 'Los tres sonidos de -ed y las reglas de escritura')))
  )
);

export const vista = {
  titulo: 'Verbos',
  render(contenedor) {
    let activa = true;
    contenedor.append(crear('p', { clase: 'nota' }, 'Cargando…'));
    const pintar = () => Promise.all([cargarVerbos(), tarjetasDeVerbos().catch(() => new Map())])
      .then(([datos, tarjetas]) => {
        if (!activa) return;
        const busqueda = contenedor.querySelector('#buscar-verbo');
        const consulta = busqueda ? busqueda.value : '';
        contenedor.replaceChildren(
          seccionBuscador(datos, tarjetas),
          seccionMazos(datos, tarjetas, pintar),
          seccionPracticar(tarjetas.size > 0),
          seccionPatrones()
        );
        if (consulta) {
          const nuevo = contenedor.querySelector('#buscar-verbo');
          nuevo.value = consulta;
          nuevo.dispatchEvent(new Event('input'));
        }
      })
      .catch((error) => { if (activa) errorDeCarga(contenedor, error); });
    pintar();
    return () => { activa = false; };
  }
};

// ---------- lista de un mazo, por patrón ----------

export const vistaLista = {
  titulo: 'Verbos',
  render(contenedor, { grupo }) {
    let activa = true;
    contenedor.append(volver('#/verbos', 'Verbos'), crear('p', { clase: 'nota' }, 'Cargando…'));
    if (!MAZOS[grupo]) {
      contenedor.replaceChildren(volver('#/verbos', 'Verbos'), crear('p', {}, 'Esa lista no existe.'));
      return null;
    }
    const pintar = () => Promise.all([cargarVerbos(), tarjetasDeVerbos().catch(() => new Map())])
      .then(([datos, tarjetas]) => {
        if (!activa) return;
        const verbos = verbosDelGrupo(datos.irregulares, grupo);
        const faltan = verbos.filter((v) => !tarjetas.has(v.base));
        contenedor.replaceChildren();
        agregar(contenedor,
          volver('#/verbos', 'Verbos'),
          crear('h2', {}, MAZOS[grupo].titulo),
          crear('p', { clase: 'nota' }, `${MAZOS[grupo].detalle} · ${verbos.length} verbos, ordenados por uso dentro de cada patrón.`),
          grupo !== 'consulta' && faltan.length ? crear('div', { clase: 'acciones' },
            botonAgregar(faltan, `Agregar ${faltan.length === verbos.length ? 'el mazo' : `los ${faltan.length} que faltan`} al repaso`, pintar)) : null,
          Object.keys(PATRONES).map((p) => {
            const delPatron = verbos.filter((v) => v.patron === p);
            if (!delPatron.length) return null;
            return crear('section', { dataset: { patron: p } },
              crear('h3', { clase: 'subtitulo' }, etiquetaPatron(p), ' ', PATRONES[p], ` (${delPatron.length})`),
              crear('ul', { clase: 'lista-lecturas' }, delPatron.map((v) => itemVerbo(v, tarjetas.get(v.base))))
            );
          })
        );
      })
      .catch((error) => { if (activa) errorDeCarga(contenedor, error); });
    pintar();
    return () => { activa = false; };
  }
};

// ---------- regulares ----------

export const vistaRegulares = {
  titulo: 'Verbos regulares',
  render(contenedor) {
    let activa = true;
    contenedor.append(volver('#/verbos', 'Verbos'), crear('p', { clase: 'nota' }, 'Cargando…'));
    cargarVerbos().then(({ regulares }) => {
      if (!activa) return;
      const aviso = crear('p', { clase: 'aviso', hidden: true, role: 'status' });
      const alFallar = (m) => { aviso.textContent = m; aviso.hidden = false; };
      const fila = (r) => crear('li', { clase: 'item-regular' },
        crear('div', {},
          crear('span', { lang: 'en', clase: 'item-titulo' }, `${r.base} → ${r.pasado}`),
          crear('span', { clase: 'item-meta' }, ` ${r.significado}`),
          crear('p', { lang: 'en', clase: 'ejemplo' }, r.ejemplo),
          r.nota ? crear('p', { clase: 'nota' }, r.nota) : null
        ),
        botonAudio(`${r.base}, ${r.pasado}`, `Escuchar ${r.base}, ${r.pasado}`, alFallar)
      );
      contenedor.replaceChildren();
      agregar(contenedor,
        volver('#/verbos', 'Verbos'),
        crear('p', {}, 'El pasado y el participio de un verbo regular son iguales: se agrega -ed. Lo que cambia es cómo suena y, a veces, cómo se escribe.'),
        aviso,
        crear('h2', { clase: 'subtitulo' }, 'Cómo suena -ed'),
        Object.entries(SONIDOS_ED).map(([sonido, s]) => crear('section', { clase: 'tarjeta', dataset: { sonido } },
          crear('h3', {}, `${s.ipa} como en `, crear('span', { lang: 'en' }, s.ejemplo)),
          crear('p', { clase: 'nota' }, s.regla),
          crear('ul', { clase: 'lista-regulares' }, regulares.filter((r) => r.sonido === sonido).map(fila))
        )),
        crear('h2', { clase: 'subtitulo' }, 'Cómo se escribe'),
        crear('section', { clase: 'tarjeta' },
          crear('ul', { clase: 'lista-reglas' }, Object.keys(REGLAS_ESCRITURA).map((regla) => crear('li', { dataset: { regla } },
            crear('strong', {}, textoRegla(regla)),
            crear('span', { lang: 'en', clase: 'nota' }, ' ', regulares.filter((r) => r.regla === regla).map((r) => r.pasado).join(', '))
          )))
        )
      );
    }).catch((error) => { if (activa) errorDeCarga(contenedor, error); });
    return () => { activa = false; };
  }
};

// ---------- ficha de un verbo ----------

export const vistaVerbo = {
  titulo: 'Verbo',
  render(contenedor, { base }) {
    let activa = true;
    contenedor.append(volver('#/verbos', 'Verbos'), crear('p', { clase: 'nota' }, 'Cargando…'));
    const pintar = () => Promise.all([cargarVerbos(), tarjetasDeVerbos().catch(() => new Map())])
      .then(([datos, tarjetas]) => {
        if (!activa) return;
        const i = datos.irregulares.findIndex((v) => v.base === base);
        if (i < 0) {
          contenedor.replaceChildren(volver('#/verbos', 'Verbos'), crear('p', {}, 'No encontré ese verbo.'));
          return;
        }
        const verbo = Object.assign({ orden: i }, datos.irregulares[i]);
        const regular = verbo.comparaCon ? datos.regulares.find((r) => r.base === verbo.comparaCon) : null;
        const tarjeta = tarjetas.get(base);
        const grupo = verbo.mazo === 0 ? 'consulta' : String(verbo.mazo);
        contenedor.replaceChildren();
        agregar(contenedor,
          volver(enlace('verbos', 'lista', grupo), MAZOS[grupo].titulo),
          fichaVerbo(verbo, { regular, tarjeta }),
          tarjeta ? null : crear('div', { clase: 'acciones' }, botonAgregar([verbo], 'Agregar al repaso', pintar))
        );
      })
      .catch((error) => { if (activa) errorDeCarga(contenedor, error); });
    pintar();
    return () => { activa = false; };
  }
};
