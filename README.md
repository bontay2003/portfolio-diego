# Portfolio · Diego Delgado Lerma

Web-galería de Diego Delgado Lerma, periodista y fotógrafo. Estética de funcionalismo alemán / Bauhaus: tipografía Jost (heredera de Futura), retícula de 12 columnas y pared de galería. La sección **Fotografía** es una sala oscura con portada a sangre y tres categorías (carreras, conciertos, coberturas); **Ver todas las fotografías en alta calidad** abre el archivo completo (`#/archivo`) con visor a 3000 px.

## Estructura

```
index.html                 web pública (inicio + #/fotografia/<categoría>, #/coleccion/<id>, #/archivo)
admin/index.html           panel de administración (misma tipografía y retícula)
content/content.json       TODO el contenido: portada, salas, colecciones, escritos, trayectoria, contacto
assets/css/site.css        sistema visual compartido
assets/css/admin.css       piezas propias del panel
assets/js/site.js          pinta la web a partir de content.json
assets/js/admin.js         editor + publicación en GitHub
assets/img/obra/           fotografías (hd/ = versiones de 3000 px para el archivo)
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
2. Edita en las pestañas: **Portada** (incluye la portada de Fotografía y un enlace opcional a un archivo externo), **Categorías** (con imagen de portada; se pueden crear más), **Colecciones** (arrastra varias fotos a la vez, se reducen a 2400 px; elige portada, pies y orden), **Trabajos** (marca hasta 6 como *destacados*: salen primero en el orden de la lista), **Trayectoria**, **Contacto**.
3. Todo se guarda solo como borrador en su navegador. **Vista previa** abre la web con el borrador.
4. **Publicar** sube las fotos nuevas y `content.json` a GitHub en un único commit; Vercel redespliega en ~1 minuto.

La primera vez necesita un *fine-grained token* de GitHub con acceso solo a este repositorio y permiso **Contents: Read and write**. El token se guarda únicamente en su navegador (nunca en el repositorio). Sin token, el panel sigue sirviendo para editar y exportar una copia `.json`.

Por defecto el panel apunta a `bontay2003/portfolio-diego`, rama `main` (editable en la pestaña *publicar*, constante `GH_DEFAULTS` en `assets/js/admin.js`).

## Origen del contenido

- Trayectoria, formación, retrato y contacto: la web anterior de Diego (portfolio-diego-delgado.vercel.app).
- Escritos: sus 17 artículos firmados en El Generacional (página de autor `elgeneracionalpost.com/author/diegolerma277`), con entradilla original.
- Fotografías: solo las publicadas en El Generacional con crédito a «Diego Delgado Lerma» / «@diegoodelgao» (85 encontradas en su biblioteca de medios, también en artículos firmados por otros redactores). Conciertos: La Plazuela, Israel B, Pignoise, Leiva, Enol, Vanesa Martín, Antonio Orozco, Diego 900. Coberturas: Red Bull Batalla 2024, concentración por Palestina (selección de 14 de 46), acampada por la vivienda en Sol, entrevista a Julieta.

### Pendiente

- Fotos de **carreras** (EnduroDesinquieto, motor): Instagram exige iniciar sesión para ver el perfil, así que no se pudieron descargar. Súbelas desde el panel (Colecciones → nueva colección en «Carreras»).
- Piezas de **Diario AS** e **Infoperiodistas**: sus webs bloquean la búsqueda automática; añadir los enlaces desde el panel. La gala de los Premios Nacionales del Marketing 2024 figura como «enlace pendiente».

## Formulario de peticiones

El formulario de Contacto valida nombre, correo y mensaje. Sin configurar nada, abre el programa de correo del visitante con la petición ya redactada para `contact.email`. Para que las peticiones lleguen solas, crea un formulario gratuito en Formspree y pega su enlace (`https://formspree.io/f/…`) en **Contacto → Servicio del formulario**.

## Trabajos destacados

Ni El Generacional ni el resto de medios publican visitas o interacciones por artículo, así que el orden de «destacados» lo decide Diego desde el panel. La selección inicial (entrevistas y grandes directos) es provisional.
