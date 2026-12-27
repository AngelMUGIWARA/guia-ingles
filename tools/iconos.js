// Genera los iconos PNG de la app sin dependencias (solo node:zlib y node:fs).
// Uso: node tools/iconos.js
//
// Dibujo: un libro abierto claro sobre fondo verde azulado. Todo el dibujo cabe
// en el círculo central del 80 %, la zona segura de los iconos "maskable".

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const FONDO = [15, 92, 77];
const PAGINA = [247, 243, 232];
const RENGLON = [150, 190, 180];
const MUESTRAS = 4; // supermuestreo por eje para suavizar bordes

// ---------- PNG ----------

const TABLA_CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

const crc32 = (buf) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = TABLA_CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const bloque = (tipo, datos) => {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  const tipoYDatos = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(tipoYDatos));
  return Buffer.concat([largo, tipoYDatos, crc]);
};

const codificarPng = (ancho, alto, rgb) => {
  const cabecera = Buffer.alloc(13);
  cabecera.writeUInt32BE(ancho, 0);
  cabecera.writeUInt32BE(alto, 4);
  cabecera[8] = 8; // bits por canal
  cabecera[9] = 2; // RGB, sin transparencia (iOS pinta de negro lo transparente)
  const filas = Buffer.alloc((ancho * 3 + 1) * alto);
  for (let y = 0; y < alto; y += 1) {
    const inicio = y * (ancho * 3 + 1);
    filas[inicio] = 0;
    rgb.copy(filas, inicio + 1, y * ancho * 3, (y + 1) * ancho * 3);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloque('IHDR', cabecera),
    bloque('IDAT', zlib.deflateSync(filas, { level: 9 })),
    bloque('IEND', Buffer.alloc(0))
  ]);
};

// ---------- dibujo ----------

const dentroDePoligono = (x, y, puntos) => {
  let dentro = false;
  for (let i = 0, j = puntos.length - 1; i < puntos.length; j = i, i += 1) {
    const [xi, yi] = puntos[i];
    const [xj, yj] = puntos[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
};

// Página izquierda; la derecha es su reflejo.
const PAGINA_IZQ = [[0.19, 0.31], [0.475, 0.37], [0.475, 0.73], [0.19, 0.67]];
const reflejar = (puntos) => puntos.map(([x, y]) => [1 - x, y]).reverse();

// Renglones de texto, paralelos al borde superior de cada página.
// El último es más corto y, como en un texto real, empieza a la izquierda.
const renglones = (derecha) => [0, 1, 2, 3].map((k) => {
  const pendiente = (0.37 - 0.31) / (0.475 - 0.19);
  const yIzq = (x) => 0.31 + pendiente * (x - 0.19) + 0.09 + k * 0.07;
  const yEn = derecha ? (x) => yIzq(1 - x) : yIzq;
  const g = 0.022;
  const x1 = derecha ? 0.57 : 0.24;
  const x2 = x1 + (k === 3 ? 0.12 : 0.19);
  return [[x1, yEn(x1)], [x2, yEn(x2)], [x2, yEn(x2) + g], [x1, yEn(x1) + g]];
});

const FIGURAS = [
  { color: PAGINA, puntos: PAGINA_IZQ },
  { color: PAGINA, puntos: reflejar(PAGINA_IZQ) },
  ...renglones(false).map((p) => ({ color: RENGLON, puntos: p })),
  ...renglones(true).map((p) => ({ color: RENGLON, puntos: p }))
];

const colorEn = (x, y) => {
  let color = FONDO;
  FIGURAS.forEach((f) => {
    if (dentroDePoligono(x, y, f.puntos)) color = f.color;
  });
  return color;
};

// escala < 1 encoge el dibujo hacia el centro (más margen para "maskable").
const dibujar = (tam, escala) => {
  const rgb = Buffer.alloc(tam * tam * 3);
  for (let py = 0; py < tam; py += 1) {
    for (let px = 0; px < tam; px += 1) {
      const suma = [0, 0, 0];
      for (let sy = 0; sy < MUESTRAS; sy += 1) {
        for (let sx = 0; sx < MUESTRAS; sx += 1) {
          const x = (px + (sx + 0.5) / MUESTRAS) / tam;
          const y = (py + (sy + 0.5) / MUESTRAS) / tam;
          const c = colorEn(0.5 + (x - 0.5) / escala, 0.5 + (y - 0.5) / escala);
          suma[0] += c[0];
          suma[1] += c[1];
          suma[2] += c[2];
        }
      }
      const i = (py * tam + px) * 3;
      const n = MUESTRAS * MUESTRAS;
      rgb[i] = Math.round(suma[0] / n);
      rgb[i + 1] = Math.round(suma[1] / n);
      rgb[i + 2] = Math.round(suma[2] / n);
    }
  }
  return codificarPng(tam, tam, rgb);
};

const ICONOS = [
  { archivo: 'icon-192.png', tam: 192, escala: 1 },
  { archivo: 'icon-512.png', tam: 512, escala: 1 },
  { archivo: 'icon-512-maskable.png', tam: 512, escala: 0.82 },
  { archivo: 'apple-touch-icon.png', tam: 180, escala: 0.92 }
];

const destino = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'icons');
ICONOS.forEach(({ archivo, tam, escala }) => {
  fs.writeFileSync(path.join(destino, archivo), dibujar(tam, escala));
  console.log('icons/' + archivo);
});
