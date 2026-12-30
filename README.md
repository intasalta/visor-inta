<div align="center">
  <img width="320" src="src/styles/images/intageo.png" alt="INTA Digital GEO" />
  <h1>INTA Digital GEO (ID GEO)</h1>
  <p><strong>Visor Geoespacial Oficial del Instituto Nacional de Tecnología Agropecuaria</strong></p>
  <p>
    <a href="https://github.com/intasalta/visor-inta" target="_blank" rel="noopener noreferrer">
      <img src="https://img.shields.io/badge/GitHub-intasalta%2Fvisor--inta-157DB9?style=flat&logo=github" alt="Repositorio GitHub" />
    </a>
    <img src="https://img.shields.io/badge/ID%20GEO-v2.0.0%20(30%2F12%2F2026)-157DB9?style=flat" alt="Versión ID GEO" />
    <img src="https://img.shields.io/badge/Base-Argenmap%20v1.27.2-0284c7?style=flat" alt="Argenmap" />
    <img src="https://img.shields.io/badge/OGC-WMS%20%7C%20WFS%20%7C%20WCS-33b560?style=flat" alt="OGC" />
    <img src="https://img.shields.io/badge/Seguridad-Auditor%C3%ADa%20Aprobada-success?style=flat&logo=shield" alt="Seguridad" />
  </p>
</div>

---

## 🌐 Descripción General

**INTA Digital GEO (ID GEO)** es una plataforma geoespacial interactiva desarrollada sobre la base tecnológica de código abierto **Argenmap v1.27.2** (creada por el **Instituto Geográfico Nacional - IGN**), especialmente adaptada y extendida para centralizar, visualizar, consultar y analizar la producción de datos geográficos de los diferentes nodos y Estaciones Experimentales del **INTA** en toda la República Argentina.

El visor integra capas de recursos naturales, suelos, cobertura y uso del suelo, clima, biodiversidad, emergencias ambientales y ordenamiento territorial, consumiendo servicios interoperables **WMS**, **WFS** y **WCS** bajo estándares de la **Infraestructura de Datos Espaciales de la República Argentina (IDERA)** y del **Open Geospatial Consortium (OGC)**.

---

## 🚀 Funcionalidades y Mejoras Incorporadas

### 1. 📦 Paquete para QField / Campo y Geoprocesos
* **Paquete para QField / Campo (`IQFieldPackage.js`)**: Exportación directa desde el menú de Geoprocesos de proyectos `.zip` listos para uso offline en **QField** (Android/iOS) y **QGIS**. Incluye recorte espacial automático mediante polígono dibujado (límite de seguridad de hasta **25.000 ha**), soporte para capas vectoriales (WFS / KML / GeoJSON) y coberturas ráster del catálogo **WCS de INTA**, generación de proyecto `proyecto_qfield.qgs` con rutas relativas, estilos `.qml` preconfigurados y mapas base satelitales/IGN. Ventana flotante arrastrable, redimensionable y minimizable.
* **Recorte espacial y análisis en línea**: Curvas de Nivel, Cota, Área de influencia (*Buffer*), Perfil de Elevación y Recorte espacial (*Clip*) integrados en `src/js/components/geoprocessing/`.

---

### 2. 🔄 Capas Activas y Orden de Superposición (TOC con Drag & Drop)
* **Acceso directo**: Botón dedicado en la barra lateral izquierda (`fa-arrow-down-up-across-line`), ubicado inmediatamente después del menú temático.
* **Soporte unificado de capas**: Gestiona simultáneamente capas del catálogo oficial (**WMS/WMTS**), servicios **WMS externos** agregados por URL y **archivos locales** cargados (**KML**, **GeoJSON**, **GPX**, **Shapefile `.zip`**, **WKT**, **TopoJSON**, **GeoTIFF**).
* **Badge contador en tiempo real**: Indicador numérico dinámico que muestra cuántas capas se encuentran activas en el mapa.
* **Reordenamiento real por arrastrar y soltar (Drag & Drop)**: Permite reordenar visualmente las capas activas arrastrando las tarjetas (`⋮⋮`). Aplica el orden exacto de superposición mediante panes dedicados de Leaflet (`alo-order-pane-*` con `zIndex` creciente) junto con el reordenamiento de subcapas GeoServer (`_subLayers` en `L.WMS.Source`), respetando correctamente la precedencia entre capas WMS y KML/vectoriales.
* **Control de opacidad persistente**: Deslizador individual por capa (de 0% a 100%) cuyo valor configurado persiste visualmente y en el mapa al cerrar y reabrir el panel (incluyendo soporte en `leaflet.wms.js` para capas WMS).
* **Ocultamiento, centrado y eliminación**: Controles por capa para centrar el mapa, ocultar/mostrar temporalmente o quitarla sincronizadamente del mapa y del menú principal.
* **Leyendas y simbología cartográfica**: Extracción e inserción automática de gráficos de leyenda (`GetLegendGraphic`) con sistema de detección en cascada compatible con servidores GeoServer y GeoNode, más simbología vectorial.
* **Fijación de panel (Pin)**: Posibilidad de mantener el panel abierto de forma flotante o acoplarlo con el comportamiento general del menú.

---

### 3. 🔍 Búsqueda Avanzada por Atributos y Consulta Alfanumérica
* **Acceso**: Botón en la botonera lateral izquierda (`fa-filter`).
* **Soporte multicapa**: Consulta capas vectoriales y servicios WFS/WMS (como Suelos, Desmontes, etc.) activos en el mapa.
* **Constructor de filtros lógicos**: Creación de múltiples condiciones combinadas mediante operadores `AND` (cumplir todas) u `OR` (cumplir alguna).
* **Búsqueda en "Todos los campos" (`__all__`)**: Permite ingresar términos (ej: `Haplumbreptes` o años como `2025`) sin necesidad de conocer de antemano el nombre exacto de la columna. El evaluador analiza dinámicamente los tipos de datos de GeoServer (`xsd:string`, `xsd:int`, `xsd:date`, etc.) para construir consultas CQL seguras sin provocar excepciones de casteo (`ClassCastException`).
* **Filtros espaciales integrados**:
  * 🌐 **Toda la capa**: Búsqueda global a nivel nacional o provincial.
  * 👁️ **Vista actual del mapa**: Restringe los resultados a la extensión visible en pantalla utilizando la cláusula espacial `BBOX(the_geom, ..., 'EPSG:4326')`.
  * 📐 **Dibujar recuadro**: Herramienta interactiva para trazar con el mouse un rectángulo geográfico específico sobre el mapa, con soporte de cancelación mediante la tecla `Escape`.
* **Visualización y descarga**:
  * Resaltado vectorial sobre el mapa con auto-zoom centrado (`fitBounds`).
  * Visualización en tabla interactiva con paginación y búsqueda.
  * Descarga directa de los resultados filtrados en formato **GeoJSON** y **KML**.

---

### 4. 🎯 Localizador por Coordenadas (GMS y Decimales) y Buscador de Lugares
* **Acceso**: Barra superior de herramientas (`fa-location-crosshairs`) y buscador de localidades (`#searchbar`).
* **Buscador de localidades mejorado**: Despliegue del listado de resultados debajo de la caja de búsqueda sin solapamientos visuales sobre el campo de entrada.
* **Soporte de formatos**:
  * **Grados, Minutos y Segundos (GMS)** con selector de hemisferio (Norte/Sur, Este/Oeste).
  * **Grados Decimales (DD)** para latitud y longitud con validación numérica estricta.
* **Sincronización bidireccional**: Al escribir en un formato se calcula y completa automáticamente el otro en tiempo real.
* **Posicionamiento**: Colocación de marcador interactivo animado con efecto de pulso, centrado con auto-zoom y ficha emergente con botón de copia rápida al portapapeles.

---

### 5. 🔎 Zoom por Ventana (+ y -) (Box Zoom)
* **Acceso**: Barra superior de herramientas mediante dos botones independientes:
  * `fa-magnifying-glass-plus`: Zoom Ventana Acercar (+).
  * `fa-magnifying-glass-minus`: Zoom Ventana Alejar (-).
* **Interacción fluida**: Trazado de recuadro interactivo sobre el mapa con recuadro punteado (*marquee* visual) y cursor en cruz.
* **Cancelación**: Soporte para cancelar la operación en cualquier momento pulsando la tecla `Escape`.
* **Diseño estandarizado**: Dimensiones alineadas al estándar de Leaflet (`26px × 26px`) para garantizar uniformidad visual con el resto de la barra.

---

### 6. 🖨️ Módulo de Impresión y Exportación Cartográfica a PDF
* **Acceso**: Barra superior de herramientas (`fa-print`).
* **Vista previa interactiva en tiempo real**: Panel modal con previsualización fiel del documento y rasterización automática de geometrías vectoriales (`<svg>` a `<canvas>` vía `Path2D`) para capturar correctamente polígonos, líneas, marcadores, teselas WMS y capas base sin bloqueos de carga ni pérdida de controles de Leaflet al cerrar.
* **Aprovechamiento total de página (Sin franjas blancas)**: El mapa llena el 100% del marco cartográfico tanto en orientación **Horizontal (Landscape)** como **Vertical (Portrait)** mediante recorte proporcional (`cropCanvasToRatio`). Botones de orientación activos con texto e ícono de alto contraste (`#ffffff` sobre `#33b560`).
* **Referencias dinámicas (WMS + WMS Externos + KML/Vectoriales)**: Inclusión automática de leyendas de servicios WMS agregados manualmente y simbología de capas vectoriales/KML, con cálculo dinámico de altura y división equilibrada automática en 1 o 2 columnas según el espacio disponible, más aviso orientativo al superar 6 capas activas.
* **Personalización cartográfica**: Título, subtítulo institucional, escala gráfica, fecha/hora, marco cartográfico, logotipo institucional y formatos estándar (A4, A3, Carta, Oficio).

---

### 7. 📐 Optimización de la Barra de Herramientas
* **Ubicación de "Medir distancias y áreas"**: Se ubicó estratégicamente en el extremo izquierdo de la barra superior horizontal (`.leaflet-top.leaflet-left`). Al expandirse para realizar mediciones, el panel se despliega hacia el espacio abierto del mapa hacia la izquierda, **sin empujar ni desalinear el resto de las herramientas**.
* **Secuencia ordenada y estable**:
  1. 📐 **Medir distancias y áreas** (`.leaflet-control-measure`)
  2. 🎯 **Localizar por coordenadas** (`#coordinateLocator`)
  3. 🔍 **Zoom Ventana +** (`#boxZoomIn`)
  4. 🔎 **Zoom Ventana -** (`#boxZoomOut`)
  5. 🌐 **Cuadrícula** (`.leaflet-control-customgraticule`)
  6. ⛶ **Pantalla completa** (`#fullscreen`)
  7. 📷 **Captura de pantalla** (`#screenShoter`)
  8. 🖨️ **Imprimir a PDF** (`#pdfPrinter`)
  9. 🖱️ **Consultar datos** (`#consultData`)
* **Observador DOM (`MutationObserver`)**: Mantiene el orden de los controles de manera indestructible ante cargas asincrónicas de plugins.

---

### 8. 📱 Adaptabilidad Responsive y Persistencia de Controles Inferiores
* **Corrección de comportamiento con zoom del navegador**: Se eliminó la regla CSS restrictiva (`@media (max-height: 600px)`) que ocultaba los controles inferiores.
* **Visibilidad garantizada**: Tanto el acceso a **"Acerca de ID GEO"** (esquina inferior izquierda) como los botones de control de zoom y escala (esquina inferior derecha) se mantienen plenamente visibles y operativos incluso al aplicar niveles altos de zoom en el navegador (120%, 150%, 175%).

---

### 9. 🏛️ Identidad Institucional, "Acerca" y "Funciones"
* **Branding institucional**: Incorporación del logotipo oficial de **INTA Digital GEO** en el encabezado y ventanas modales.
* **Separación clara en el modal institucional (`src/js/components/about/`)**:
  * **Acerca**: Presenta la descripción institucional de **ID GEO**, el badge de versión propia (`v2.0.0 (30/12/2026)` leída desde `src/docs/version`, con respaldo `IDGEO_VERSION`) junto a la etiqueta `Base Argenmap v1.27.2` y el acceso al repositorio oficial.
  * **Funciones**: Carga dinámicamente desde `src/docs/features.md` el detalle organizado de todas las herramientas, geoprocesos y mejoras del visor.
* **Repositorio oficial**: Enlace directo y actualizado al repositorio de código fuente en GitHub:
  🔗 [https://github.com/intasalta/visor-inta](https://github.com/intasalta/visor-inta)

---

### 10. ↔️ Cortina Deslizante (Swipe)
* **Acceso directo (`src/js/components/layerSwipe/`)**: Botón `#swipe-btn` en la barra lateral izquierda (`#botonera`), debajo de *Capas activas y orden de superposición*.
* **Tres modos de comparación**:
  * **Capa vs. Capa**: Compara dos capas activas en el mapa.
  * **Capa vs. Mapa base**: Contrasta una capa activa frente al mapa base actual o elegido.
  * **Mapa base vs. Mapa base**: Compara dos mapas base en simultáneo sobre la misma extensión geográfica.
* **Orientación flexible y soporte multicapa**: Permite alternar entre división **Vertical** u **Horizontal**, intercambiar lados e incluso comparar capas vectoriales/GeoJSON y WMS activas sincronizando dinámicamente los recortes (`clip`) durante desplazamientos y zoom.

---

### 11. 🧰 Menú Desplegable de Utilidades para Público General
* **Acceso agrupado (`src/js/components/utilities/`)**: Botón `#utilities-btn` en la botonera izquierda que centraliza herramientas ciudadanas y de campo en ventanas flotantes **arrastrables, minimizables y compatibles con mouse y pantallas táctiles**:
  * **📋 Ficha rápida (*¿Qué hay aquí / en mi lote?*)**: Permite marcar un punto o dibujar/seleccionar un lote para consultar ubicación administrativa (provincia/departamento/localidad), coordenadas (GMS y Decimal), superficie en hectáreas, resumen de todas las capas activas superpuestas (`GetFeatureInfo` / propiedades vectoriales), copia rápida, enlace compartible y acceso directo a Google Maps (*Cómo llegar*).
  * **🔗 Compartir mapa / punto**: Genera enlaces permanentes con centro, zoom, capas activas y un marcador con nota opcional; incluye copia al portapapeles, envío directo por WhatsApp y generación local de código **QR** descargable en PNG (`qrcode.js`, sin servicios externos).
  * **📍 Medir en campo (táctil / GPS)**: Optimizada para celulares y tabletas en terreno. Calcula hectáreas, m², perímetro y distancias marcando vértices con el dedo sobre el mapa o capturando puntos directamente con el GPS del dispositivo. Adicionalmente, la herramienta estándar de medición (`Measure`) quedó habilitada también en dispositivos móviles.
  * **⭐ Mis lugares guardados**: Favoritos persistentes localmente en el navegador (`localStorage`) guardando coordenadas, zoom, mapa base seleccionado y capas activas, con restauración completa al ir al lugar, edición de nombre y enlace compartible.

---

### 12. 🧭 Ordenamiento de Botonera, Uniformidad Multi-Navegador y Legibilidad UI
* **Secuencia unificada de la botonera izquierda (`#botonera`)**: Capas → Mapas Base → Capas Activas y Orden → Cortina Deslizante (Swipe) → Agregar Capas → Utilidades → Búsqueda por Atributos → Geoprocesos → Accesibilidad → Ayuda.
* **Uniformidad cross-browser en barra superior**: Botones estandarizados en Chrome, Edge y Firefox (`32px × 32px` en escritorio, `36px × 36px` en móviles) con espaciado homogéneo y controles responsivos.
* **Legibilidad y visualización independiente de `rem`**: Corrección de estilos en `attributeSearch` y `pdfPrinter` reemplazando unidades `rem` (afectadas por `html { font-size: 10px }` de Bootstrap 3) por tamaños explícitos en `px`, ampliación de diálogos/previsualizaciones, soporte de arrastre táctil y botón de impresión visible también en notebooks/tablets con zoom (`> 768px`).
* **Recorrido guiado actualizado (`helpTourData.json`)**: El asistente interactivo del botón **Ayuda** incluye ahora las herramientas de la botonera (Mapas Base, Capas Activas, Swipe, Utilidades, Búsqueda por Atributos, Geoprocesos, Accesibilidad) y los controles superiores (Localizador por Coordenadas y Zoom por Ventana).

---

### 13. 📚 Documentación Técnica Bilingüe (`src/docs/`)
* Documentación completa en español e inglés (`src/docs/configuration.md`, `src/docs/en/configuration.md`, `src/docs/README.md`, `src/docs/en/README.md`, `src/docs/version`), catálogo de funciones (`features.md`, `en/features.md`) y ejemplos listos para usar de `data.json` en `src/docs/ejemplos_data_json/`.

---

### 14. 🎨 Traducción Automática de Rásters, Popup Inteligente y Metadatos GeoNode
* **Resolución automática de códigos ráster (`rasterLegendResolver.js`)**: Al consultar capas ráster WMS (campañas de cultivos, humedales, precipitaciones, temperaturas, etc.) mediante **Consultar Datos** o **Ficha rápida**, interpreta el píxel consultado contra el estilo del servidor (`GetLegendGraphic` JSON con respaldo `GetStyles` SLD XML) soportando valores discretos, intervalos OGC (`intervals`) y rampas continuas (`ramp`), mostrando etiqueta legible, muestra de color y código original sin requerir configuración manual por capa.
* **Nombres reales de atributos y metadatos desde GeoNode (`geonodeMetadataService.js`)**: Consulta y cachea la API pública v2 de GeoNode (`/api/v2/datasets/`) para recuperar `attribute_label`, orden (`display_order`) y visibilidad (`visible`) aunque no impacten en GeoServer.
* **Popup renovado en tarjeta (`main.css`, `consultData.js`, `map.js`)**: Cabecera institucional, grilla de 2 columnas con filas alternadas, ocultamiento de campos vacíos/técnicos internos, redondeo automático de decimales largos, paginador entre capas (`Anterior | 1 / N | Siguiente`), botón **Copiar** y enlace **`ℹ️ Metadatos`**.
* **Modal resumen de metadatos**: Disponible desde el **Menú de Capas** (`entities.js`), **Capas Activas** (`activeLayersOrder.js`) y el **Popup de consulta**, mostrando resumen, propósito, calidad del dato, información adicional (autores/notas), fecha, tipo y enlace directo a la ficha completa (`metadata_detail`) en GeoNode.

---

## 🛡️ Mejoras de Seguridad y Endurecimiento Corporativo (Security Hardening)

Esta versión ha sido sometida a un proceso integral de saneamiento y mitigación de vulnerabilidades para cumplir con los estándares de seguridad de la información exigidos en entornos de servidores empresariales e institucionales:

### 1. Eliminación de Ejecución Dinámica de Código (`eval()`) — CWE-95
* **Problema resuelto**: Se eliminaron las llamadas a `eval(this.callback)` en `src/js/entities.js`, reemplazándolas por resolución directa y segura de funciones en el objeto global `window[this.callback]`.
* **Impacto**: El conteo de llamadas `eval()` en todo el código fuente es estrictamente **0**, erradicando vectores de ejecución remota de código en cliente (DOM RCE).

### 2. Desacople Total del Módulo de Login GeoServer — CWE-287 / CWE-319
* **Problema resuelto**: Siendo un visor de consulta y lectura pública, la plantilla base de Argenmap incluía un componente inactivo de autenticación (`login.js`, `login.css`, `#login-wrapper`) que realizaba llamadas a endpoints administrativos de GeoServer (`/geoserver/rest/security/self/password`) y transmitía contraseñas mediante Basic Auth.
* **Impacto**: Se removió por completo el componente y sus dependencias del DOM, anulando cualquier alerta de escaneo estático (SAST) por APIs administrativas expuestas. Se preservaron los elementos espaciadores del encabezado para mantener la estabilidad visual.

### 3. Alojamiento Local de Dependencias y Soberanía Tecnológica (Zero CDN Failure)
* **Problema resuelto**: Bootstrap 3.3.7 se descargaba dinámicamente desde un servidor de documentación externo (`getbootstrap.com/docs/...`), lo que introducía riesgos de indisponibilidad y bloqueos por políticas de integridad (SRI).
* **Impacto**: Se migraron los archivos oficiales a la infraestructura local del proyecto (`dist/css/bootstrap.min.css` y `dist/js/bootstrap.min.js`), sirviendo las fuentes *Glyphicons* de manera nativa desde `dist/fonts/`. La plataforma no depende de CDNs de terceros para su diseño principal.

### 4. Actualización de Dependencias para Mitigar CVEs (SCA)
* **Problema resuelto**: La versión heredada `marked.js 2.0.0` presentaba vulnerabilidades públicas de Cross-Site Scripting y ReDoS (CVE-2022-21680 y CVE-2022-21681).
* **Impacto**: Se utiliza `marked v4.3.0` alojado localmente (`dist/js/marked.min.js`) para renderizar de forma segura el catálogo de funcionalidades (`src/docs/features.md`) en la pestaña **Funciones**, junto con respaldo seguro en `about.js`.

### 5. Mitigación de Cross-Site Scripting en Carga de Archivos (DOM XSS) — CWE-79
* **Problema resuelto**: Al subir capas externas (Shapefiles, KML, GeoJSON), los nombres de archivos y capas se renderizaban mediante `.innerHTML`.
* **Impacto**: Se actualizaron las funciones de renderizado en `src/js/components/openfiles/openfiles.js` utilizando `.textContent`, garantizando que cualquier nombre de archivo o metadato con caracteres HTML maliciosos sea neutralizado.

### 6. Estabilización Geométrica, Flexbox y Buscador del Navbar
* **Problema resuelto**: Corrección del desfasaje vertical/horizontal en `#searchbar` y posicionamiento de `.search-bar-list` (`top: 100%; left: 0; z-index: 1600`) para que el listado de localidades buscadas se muestre debajo sin tapar la caja de búsqueda.

### 7. Prevención de Exposición de Información Sensible (Information Disclosure)
* **Problema resuelto**: Se excluyeron del despliegue productivo más de 25 archivos de respaldo históricos (`src/config/backups/*.bak_*`), copias antiguas de scripts y diagramas de desarrollo, reduciendo la superficie de ataque del servidor web.

---

## 📂 Estructura de Componentes en Producción

```text
con_seguridad/
├── index.html                          # Punto de entrada seguro y depurado
├── SEGURIDAD_DEPLOYMENT.md             # Guía de cabeceras HTTP para SysAdmins
├── dist/
│   ├── css/
│   │   └── bootstrap.min.css           # Bootstrap 3.3.7 alojado localmente
│   ├── js/
│   │   └── bootstrap.min.js            # Bootstrap JS alojado localmente
│   └── fonts/                          # Glyphicons, FontAwesome y tipografías
└── src/
    ├── docs/
    │   ├── README.md                   # Índice de documentación (ES)
    │   ├── configuration.md            # Guía de configuración (ES)
    │   ├── features.md                 # Listado estructurado de funciones (ES)
    │   ├── version                     # Versión de referencia documental
    │   ├── ejemplos_data_json/         # Ejemplos prácticos de data.json
    │   └── en/                         # Documentación y funciones en inglés
    ├── config/
    │   ├── data.json                   # Catálogo jerárquico de capas y geoservicios
    │   ├── preferences.json            # Configuración general y parámetros
    │   └── default/                    # Estilos y simbologías predeterminadas
    ├── styles/
    │   └── css/main.css                # Estilos globales y reglas de maquetación
    └── js/
        ├── app.js                      # Inicialización centralizada
        ├── entities.js                 # Modelo de capas (libre de eval)
        ├── map/                        # Lógica cartográfica Leaflet
        ├── plugins/                    # Plugins espaciales y de formato
        ├── utils/                      # Utilidades, constantes y resolvers (rasterLegendResolver, geonodeMetadataService)
        └── components/
            ├── activeLayersOrder/      # TOC, panes z-index y Drag & Drop
            ├── layerSwipe/             # Cortina deslizante comparativa (Swipe)
            ├── utilities/              # Hub de Utilidades (Ficha, Compartir/QR, Medir campo, Favoritos)
            ├── attributeSearch/        # Búsqueda por atributos y espacial
            ├── coordinateLocator/      # Localizador GMS y Decimal
            ├── boxZoom/                # Zoom por Ventana
            ├── geoprocessing/          # Geoprocesos y Paquete QField (IQFieldPackage)
            ├── pdfPrinter/             # Módulo de exportación PDF y vista previa
            ├── openfiles/              # Carga de capas locales (sanitizada)
            ├── help/                   # Recorrido guiado interactivo (Ayuda)
            ├── toolbar/                # Gestión de herramientas
            └── about/                  # Ventana institucional (Acerca y Funciones)
```

---

## 🛠️ Tecnologías y Librerías

* **Motor Cartográfico**: [Leaflet 1.6.0](https://leafletjs.com/)
* **Plataforma Base**: [Argenmap v1.27.2](https://github.com/ign-argentina/argenmap) (IGN Argentina)
* **Framework y Estilos**: Bootstrap 3.3.7 (Local), jQuery 3.7.0, FontAwesome 6, Boxicons
* **Análisis Espacial en Navegador**: Turf.js
* **Interoperabilidad OGC**: WMS 1.1.1 / 1.3.0, WFS 1.0.0 / 2.0.0, WCS, WPS
* **Exportación Cartográfica**: jsPDF, html2canvas, JSZip

---

## 🌐 Configuración Recomendada de Servidor Web (Nginx / Apache)

Para obtener la máxima calificación en análisis de seguridad (A+ en Mozilla Observatory), se recomienda configurar las siguientes cabeceras en el servidor web:

```apache
# Cabeceras de Seguridad HTTP
Header always set X-Content-Type-Options "nosniff"
Header always set X-Frame-Options "SAMEORIGIN"
Header always set Referrer-Policy "strict-origin-when-cross-origin"
Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"
Header always set Permissions-Policy "geolocation=(self), microphone=(), camera=()"
```

---

## 📄 Créditos y Licencia

Desarrollado y mantenido por el equipo geoespacial del **Instituto Nacional de Tecnología Agropecuaria (INTA)**, adaptando la plataforma **Argenmap** del **Instituto Geográfico Nacional (IGN)**. Código abierto bajo licencia MIT / Apache 2.0.
