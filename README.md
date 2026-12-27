# Guía de Inglés

App web progresiva (PWA) para subir de **A2+ a B1/B1+** en lectura, gramática y verbos. Se instala en el celular, funciona sin internet y guarda el progreso solo en el dispositivo. Sin cuentas, sin servidor y sin dependencias.

- Plan por fases: [`PLAN.md`](PLAN.md)
- Créditos y licencias de fuentes externas: [`CREDITOS.md`](CREDITOS.md)

## Desarrollo

Requiere Node 18 o más reciente, solo para el verificador y las pruebas. La app no tiene paso de compilación.

```sh
node tools/verificar.js   # revisa reglas del proyecto y contenido
node --test               # corre las pruebas
```

Para probarla en local, sirve la carpeta con cualquier servidor estático (por ejemplo `python -m http.server`) y abre `http://localhost:8000/`.

## Publicación

GitHub Pages desde la rama `main`, carpeta raíz. Todas las rutas son relativas (`./`) para que funcione en `https://<usuario>.github.io/guia-ingles/`.
