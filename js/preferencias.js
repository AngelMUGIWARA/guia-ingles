// Ajustes del usuario: se guardan en IndexedDB (store "ajustes") para que viajen
// en el respaldo. Tema y tamaño de texto también se copian a localStorage
// porque index.html los aplica antes de pintar, y localStorage se lee sin esperar.

import { obtenerTodos, guardar } from './db-helper.js';
import { limitarNuevasPorDia, NUEVAS_POR_DIA } from './logica/srs.js';

export const VELOCIDAD_VOZ = { min: 0.6, max: 1.2, paso: 0.1 };
export const TAMANOS_TEXTO = { normal: 'Normal', grande: 'Grande', 'muy-grande': 'Muy grande' };
export const TEMAS = { auto: 'Del sistema', claro: 'Claro', oscuro: 'Oscuro' };

export const POR_DEFECTO = {
  nuevasPorDia: NUEVAS_POR_DIA.porDefecto,
  velocidadVoz: 0.9,
  tamanoTexto: 'normal',
  tema: 'auto',
  ultimoRespaldo: null,
  respaldoPospuesto: null
};

const ESPEJO_LOCAL = { tema: 'guia-ingles-tema', tamanoTexto: 'guia-ingles-texto' };

const leerLocal = (clave) => {
  try {
    return localStorage.getItem(clave);
  } catch (e) {
    return null;
  }
};

const escribirLocal = (clave, valor) => {
  try {
    if (valor === null) localStorage.removeItem(clave);
    else localStorage.setItem(clave, valor);
  } catch (e) { /* sin localStorage: solo se pierde el aplicado antes de pintar */ }
};

// Corrige valores fuera de rango (por ejemplo, de un respaldo editado a mano).
export const normalizar = (clave, valor) => {
  switch (clave) {
    case 'nuevasPorDia': return limitarNuevasPorDia(valor);
    case 'velocidadVoz': {
      const v = Number(valor);
      if (!Number.isFinite(v)) return POR_DEFECTO.velocidadVoz;
      return Math.round(Math.min(VELOCIDAD_VOZ.max, Math.max(VELOCIDAD_VOZ.min, v)) * 10) / 10;
    }
    case 'tamanoTexto': return TAMANOS_TEXTO[valor] ? valor : POR_DEFECTO.tamanoTexto;
    case 'tema': return TEMAS[valor] ? valor : POR_DEFECTO.tema;
    default: return valor;
  }
};

export const aplicarVisuales = (ajustes) => {
  const raiz = document.documentElement;
  if (ajustes.tema === 'claro' || ajustes.tema === 'oscuro') raiz.dataset.tema = ajustes.tema;
  else delete raiz.dataset.tema;
  if (ajustes.tamanoTexto && ajustes.tamanoTexto !== 'normal') raiz.dataset.texto = ajustes.tamanoTexto;
  else delete raiz.dataset.texto;
};

const sincronizarEspejo = (ajustes) => {
  escribirLocal(ESPEJO_LOCAL.tema, ajustes.tema === 'auto' ? null : ajustes.tema);
  escribirLocal(ESPEJO_LOCAL.tamanoTexto, ajustes.tamanoTexto === 'normal' ? null : ajustes.tamanoTexto);
};

// Resuelve con todos los ajustes, con valores por defecto donde falten.
export const cargarAjustes = () => obtenerTodos('ajustes')
  .catch(() => [])
  .then((registros) => {
    const ajustes = Object.assign({}, POR_DEFECTO);
    // La Fase 1 guardaba el tema solo en localStorage: se respeta si la base no lo tiene.
    const temaLocal = leerLocal(ESPEJO_LOCAL.tema);
    if (temaLocal) ajustes.tema = temaLocal;
    registros.forEach((r) => {
      ajustes[r.clave] = r.valor;
    });
    Object.keys(ajustes).forEach((clave) => {
      ajustes[clave] = normalizar(clave, ajustes[clave]);
    });
    return ajustes;
  });

export const guardarAjuste = (clave, valor) => {
  const limpio = normalizar(clave, valor);
  if (ESPEJO_LOCAL[clave]) {
    if (clave === 'tema') {
      escribirLocal(ESPEJO_LOCAL.tema, limpio === 'auto' ? null : limpio);
      aplicarVisuales({ tema: limpio, tamanoTexto: document.documentElement.dataset.texto || 'normal' });
    } else {
      escribirLocal(ESPEJO_LOCAL.tamanoTexto, limpio === 'normal' ? null : limpio);
      aplicarVisuales({ tema: document.documentElement.dataset.tema || 'auto', tamanoTexto: limpio });
    }
  }
  return guardar('ajustes', { clave, valor: limpio }).then(() => limpio);
};

// Al borrar todos los datos, la copia en localStorage también se va.
export const olvidarEspejo = () => {
  Object.values(ESPEJO_LOCAL).forEach((clave) => escribirLocal(clave, null));
};

// Tras importar un respaldo: aplicar y copiar a localStorage lo que trae.
export const recargarVisuales = () => cargarAjustes().then((ajustes) => {
  sincronizarEspejo(ajustes);
  aplicarVisuales(ajustes);
  return ajustes;
});
