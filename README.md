# Portfolio · Diego Delgado Lerma

Web-galería de Diego Delgado Lerma, periodista y fotógrafo. Estética de funcionalismo alemán / Bauhaus: tipografía Jost (heredera de Futura), retícula de 12 columnas, pared de galería y rojo-azul-amarillo solo como señal de categoría (triángulo amarillo = carreras, cuadrado rojo = conciertos, círculo azul = coberturas).

## Estructura

```
index.html                 web pública (una sola página + salas por colección: #/coleccion/<id>)
admin/index.html           panel de administración (misma tipografía y retícula)
content/content.json       TODO el contenido: portada, salas, colecciones, escritos, trayectoria, contacto
assets/css/site.css        sistema visual compartido
assets/css/admin.css       piezas propias del panel
assets/js/site.js          pinta la web a partir de content.json
assets/js/bauhaus3d.js     composición 3D de la portada (three.js por CDN; si falla queda un SVG)
assets/js/admin.js         editor + publicación en GitHub
assets/img/obra/           fotografías
```

Sin dependencias ni compilación: es HTML, CSS y JS estático. Vercel lo sirve tal cual.

## Probar en local

```sh
python -m http.server 4173
# web:   http://127.0.0.1:4173/
# panel: http://127.0.0.1:4173/admin/
```

## Cómo edita Diego la web

1. Entra en `/admin/`.
2. Edita en las pestañas: **portada**, **salas** (categorías; se pueden crear más), **colecciones** (series de fotos: arrastra varias a la vez, se reducen a 2000 px; elige portada, pies y orden), **escritos**, **trayectoria**, **contacto**.
3. Todo se guarda solo como borrador en su navegador. **Vista previa** abre la web con el borrador.
4. **Publicar** sube las fotos nuevas y `content.json` a GitHub en un único commit; Vercel redespliega en ~1 minuto.

La primera vez necesita un *fine-grained token* de GitHub con acceso solo a este repositorio y permiso **Contents: Read and write**. El token se guarda únicamente en su navegador (nunca en el repositorio). Sin token, el panel sigue sirviendo para editar y exportar una copia `.json`.

Por defecto el panel apunta a `bontay2003/portfolio-diego`, rama `main` (editable en la pestaña *publicar*, constante `GH_DEFAULTS` en `assets/js/admin.js`).

## Origen del contenido

- Trayectoria, formación, retrato y contacto: la web anterior de Diego (portfolio-diego-delgado.vercel.app).
- Escritos: sus 17 artículos firmados en El Generacional (página de autor `elgeneracionalpost.com/author/diegolerma277`), con entradilla original.
- Fotografías: solo las publicadas en El Generacional con crédito «Diego Delgado Lerma (@diegoodelgao)» (Israel B, Pignoise, La Plazuela).

### Pendiente

- Fotos de **carreras** (EnduroDesinquieto, motor) y de **coberturas**: las salas aparecen como «sala en montaje» hasta que se suban.
- Piezas de **Diario AS** e **Infoperiodistas**: sus webs bloquean la búsqueda automática; añadir los enlaces desde el panel. La gala de los Premios Nacionales del Marketing 2024 figura como «enlace pendiente».
