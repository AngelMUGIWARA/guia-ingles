// Texto de una lectura con palabras del glosario tocables y audio por párrafo.
// Lo usan la vista de lectura y el panel "Texto" del quiz (RN-02).

import { crear } from './comun.js';
import { segmentarConGlosario } from '../logica/texto.js';
import { hayVozIngles, hablar, detener, AYUDA_SIN_VOZ } from '../voz-helper.js';
import { cargarAjustes } from '../preferencias.js';

const svg = (d) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', 'icono');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  s.append(p);
  return s;
};

export const iconoAudio = () => svg('M4 9v6h4l5 4V5L8 9H4zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12');

// Devuelve { elemento, quitar }.
export const crearTextoLectura = (lectura, opciones = {}) => {
  const conAudio = opciones.audio !== false;
  const significados = new Map((lectura.glosario || []).map((g) => [g.palabra, g.significado]));
  let velocidad = 0.9;
  cargarAjustes().then((a) => { velocidad = a.velocidadVoz; });

  // Panel inferior con el significado de la palabra tocada.
  const panelPalabra = crear('strong', { lang: 'en' });
  const panelSignificado = crear('span');
  const panelAudio = crear('button', { type: 'button', clase: 'boton-icono', 'aria-label': 'Escuchar la palabra' }, iconoAudio());
  const panelCerrar = crear('button', { type: 'button', clase: 'boton-icono', 'aria-label': 'Cerrar' }, '×');
  const panel = crear('div', { clase: 'panel-glosa', role: 'dialog', 'aria-label': 'Significado', hidden: true },
    crear('div', { clase: 'panel-glosa-texto' }, panelPalabra, panelSignificado),
    panelAudio,
    panelCerrar
  );
  let botonActivo = null;
  const cerrarPanel = () => {
    panel.hidden = true;
    if (botonActivo) {
      botonActivo.setAttribute('aria-expanded', 'false');
      botonActivo.focus();
      botonActivo = null;
    }
  };
  panelCerrar.addEventListener('click', cerrarPanel);
  panelAudio.addEventListener('click', () => {
    hablar(panelPalabra.textContent, velocidad).catch(() => {});
  });

  const abrirPanel = (boton, palabraVista, entrada) => {
    if (botonActivo) botonActivo.setAttribute('aria-expanded', 'false');
    botonActivo = boton;
    boton.setAttribute('aria-expanded', 'true');
    panelPalabra.textContent = palabraVista;
    panelSignificado.textContent = significados.get(entrada) || '';
    panel.hidden = false;
  };

  const botonesAudio = [];
  const parrafos = lectura.parrafos.map((texto, i) => {
    const p = crear('p', { clase: 'texto-lectura', lang: 'en' });
    segmentarConGlosario(texto, [...significados.keys()]).forEach((trozo) => {
      if (!trozo.palabra) {
        p.append(trozo.texto);
        return;
      }
      const boton = crear('button', { type: 'button', clase: 'glosa', 'aria-expanded': 'false', 'aria-haspopup': 'dialog' }, trozo.texto);
      boton.addEventListener('click', () => abrirPanel(boton, trozo.texto, trozo.palabra));
      p.append(boton);
    });
    const audio = crear('button', { type: 'button', clase: 'boton-icono boton-audio', 'aria-label': `Escuchar el párrafo ${i + 1}` }, iconoAudio());
    audio.addEventListener('click', () => {
      const yaSonando = audio.classList.contains('sonando');
      detener();
      botonesAudio.forEach((b) => b.classList.remove('sonando'));
      if (yaSonando) return;
      audio.classList.add('sonando');
      hablar(texto, velocidad)
        .catch(() => { avisoVoz.hidden = false; })
        .finally(() => audio.classList.remove('sonando'));
    });
    botonesAudio.push(audio);
    return crear('div', { clase: 'parrafo' }, conAudio ? audio : null, p);
  });

  const avisoVoz = crear('p', { clase: 'nota', hidden: true }, AYUDA_SIN_VOZ);
  if (conAudio) {
    hayVozIngles().then((hay) => {
      if (hay) return;
      botonesAudio.forEach((b) => { b.hidden = true; });
      panelAudio.hidden = true;
      avisoVoz.hidden = false;
    });
  } else {
    panelAudio.hidden = true;
  }

  const alTeclear = (e) => {
    if (e.key === 'Escape' && !panel.hidden) cerrarPanel();
  };
  document.addEventListener('keydown', alTeclear);

  const elemento = crear('div', { clase: 'texto' }, avisoVoz, parrafos, panel);
  return {
    elemento,
    quitar: () => {
      detener();
      document.removeEventListener('keydown', alTeclear);
    }
  };
};
