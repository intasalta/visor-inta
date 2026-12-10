<!-- trunk-ignore-all(markdownlint/MD041) -->

# Guía de configuración de INTA Digital GEO (ID GEO)

[English version](en/configuration.md)

Esta guía explica cómo personalizar el visor **INTA Digital GEO (ID GEO)** (basado en **Argenmap v1.27.2**) editando los archivos `preferences.json` y `data.json` para configurar mapas base, capas temáticas, nodos regionales, geoprocesos, apariencia visual, vista inicial y demás parámetros de la plataforma.

> 🛠️ **Destinado a**: Desarrolladores y administradores de geoservicios con conocimientos básicos de JSON.
> 💡 **Recomendación**: Utiliza un editor con soporte de JSON (VS Code, WebStorm) y validación de sintaxis antes de desplegar cambios en producción.

> [!TIP]
> Si es la primera vez que configuras el visor o necesitas restaurar la configuración base, puedes tomar como referencia los archivos en `src/config/default/`. El visor recurre automáticamente a esos archivos por defecto si `src/config/preferences.json` o `src/config/data.json` no están disponibles o presentan errores de lectura.

> [!CAUTION]
>
> ### ⚠️ Advertencias importantes
>
> 1. **Sintaxis JSON válida**: Si la sintaxis de `data.json` o `preferences.json` es incorrecta (comas sobrantes, comentarios `//` en JSON real o llaves sin cerrar), el visor puede cargar parcialmente o usar los valores por defecto.
> 2. **Atributos de servicios OGC**: Verifica que los servicios **WMS** y **WMTS** respondan correctamente por **HTTPS**, tengan habilitado **CORS** si están en otro dominio y utilicen los atributos esperados por el visor (`host`, `servicio`, `version`, `seccion`, `tab`).
> 3. **Seguridad y recursos externos**: No incluyas credenciales, tokens privados ni rutas a backups (`.bak`, `.old`) en los archivos JSON públicos. Valida que las URLs de logos, íconos y leyendas existan y sean accesibles.

---

## 1. Ubicación de los archivos de configuración

Los archivos principales de configuración se encuentran en:

```text
src/config/preferences.json    → Configuración general, mapa inicial, tema, logos, geoprocesos y plugins.
src/config/data.json           → Mapas base, secciones temáticas (Capas), nodos regionales y agrupaciones.
src/config/default/            → Copias de respaldo / configuración predeterminada de fábrica.
```

---

## 2. Configuración de mapas base y capas (`data.json`)

### Estructura básica

El archivo `src/config/data.json` contiene un arreglo principal llamado **`items`**. El primer bloque define los **mapas base** (`"type": "basemap"`) y los bloques siguientes definen las **secciones de capas** (WMS o WMTS), organizadas por pestañas (`"tab"`).

> [!NOTE]
> En los fragmentos de ejemplo de esta guía se muestran comentarios explicativos (`// ...`) únicamente con fines didácticos. En los archivos `.json` reales (y en la carpeta `ejemplos_data_json/`) **no deben incluirse comentarios**.

```jsonc
{
  "items": [
    {
      "type": "basemap",
      "peso": 1,
      "nombre": "Mapas base",
      "short_abstract": "",
      "class": "",
      "seccion": "mapasbase",
      "capas": [
        {
          // Definición de un mapa base TMS / XYZ
        }
      ]
    },
    {
      // Sección de capas WMS o WMTS (ej. pestaña "Capas" o "Nodos Regionales")
    }
  ],
  "layers_joins": [
    {
      // Unión opcional de dos o más capas en un único botón del menú
    }
  ],
  "folders": {
    // Agrupación lógica opcional en subcarpetas dentro del menú
  },
  "template": "ign-geoportal-basic",
  "template_feature_info_exception": [
    // Lista opcional de campos/atributos a ocultar en consultas GetFeatureInfo
  ]
}
```

---

### Definir un mapa base (`type: "basemap"`)

Dentro del arreglo `"capas"` del primer bloque de `items`, cada objeto representa un mapa base disponible en el selector del visor.

> [!TIP]
> Si el servicio es **TMS** (como Argenmap del IGN), el parámetro vertical utiliza `{-y}` para invertir el eje Y respecto del estándar XYZ (`{y}`). En servicios XYZ estándar (Esri, Google) se usa `{z}/{y}/{x}` o `{x}&y={y}&z={z}` según la URL del proveedor.

#### Ejemplo de mapas base en ID GEO

```jsonc
{
  "titulo": "Argenmap", // Nombre visible en el selector de mapas base.
  "nombre": "argenmap", // Identificador interno único (minúsculas, sin espacios ni tildes).
  "servicio": "tms", // Tipo de servicio de teselas ("tms").
  "version": "1.0.0",
  "attribution": "<a href='https://www.ign.gob.ar/AreaServicios/Argenmap/IntroduccionV2' target='_blank'>Instituto Geográfico Nacional</a> + <a href='https://www.osm.org/copyright' target='_blank'>OpenStreetMap</a>",
  "host": "https://wms.ign.gob.ar/geoserver/gwc/service/tms/1.0.0/capabaseargenmap@EPSG%3A3857@png/{z}/{x}/{-y}.png",
  "legendImg": "src/styles/images/argenmap.png", // Miniatura del selector de mapa base.
  "peso": 10, // Orden de aparición (menor valor = más arriba).
  "selected": true, // Mapa base activo por defecto al iniciar el visor.
  "zoom": {
    "min": 3, // Zoom mínimo permitido en el mapa.
    "max": 21, // Zoom máximo permitido en el mapa.
    "nativeMin": 3, // Zoom mínimo nativo del servicio.
    "nativeMax": 21 // Zoom máximo nativo (por encima se reescala).
  },
  "isOpenWith": [] // Opcional: lista de capas WMS a activar automáticamente con este mapa base.
}
```

---

### Definir servicios WMS o WMTS y pestañas (`tab`)

A partir del segundo elemento de `"items"`, cada bloque conecta un servicio **WMS** (`"type": "wms"` o `"type": "wmslayer"`) o **WMTS** (`"type": "wmts"`). El visor consulta el documento `GetCapabilities` del servicio y construye automáticamente la sección en el panel lateral.

En **ID GEO**, el menú lateral utiliza dos pestañas principales:

1. **`Capas`** (`"id": "Capas"`, `"searcheable": true`): Coberturas temáticas nacionales agrupadas en secciones colapsables (Suelos, Agua, Agricultura, Clima y Meteorología, Ordenamiento Territorial, etc.).
2. **`Nodos Regionales`** (`"id": "Nodos"`, `"content": "Nodos Regionales"`, `"searcheable": false`, `"list_type": "combobox"`): Selector desplegable por centro regional o estación experimental del INTA (Salta y Jujuy, Tucumán Santiago del Estero, Entre Ríos, Patagonia Sur, etc.), con soporte integrado de descarga WFS (Shapefile `.zip` / KML).

#### Ejemplo de sección WMS con lista blanca (`allowed_layers`) y títulos de estilo (`style_titles`)

```jsonc
{
  "tab": {
    "id": "Capas", // Identificador de pestaña.
    "searcheable": true, // Habilita el filtro por buscador en esta pestaña.
    "content": "Capas" // Etiqueta visible de la pestaña.
  },
  "type": "wmslayer", // Admite "wms", "wmslayer" o "wmts".
  "peso": 62, // Orden vertical dentro de la pestaña.
  "nombre": "Infraestructura y Servicios", // Título de la sección desplegable.
  "short_abstract": "Unidades Inta, Laboratorios.", // Subtítulo descriptivo.
  "class": "", // Reservado para perfiles (profiles).
  "seccion": "estruc", // Identificador interno único de la sección. Si dos bloques comparten "seccion", se unifican.
  "servicio": "wms", // "wms" o "wmts".
  "version": "1.3.0", // Versión del protocolo ("1.3.0" para WMS, "1.0.0" para WMTS).
  "feature_info_format": "application/json", // Formato de respuesta para GetFeatureInfo.
  "host": "https://geo-backend.inta.gob.ar/geoserver/wms",
  "allowed_layers": [
    // Lista blanca: solo se muestran estas capas del GetCapabilities. Si se omite, se muestran todas.
    "geonode:laboratorios"
  ],
  "style_titles": {
    // Opcional: mapeo de nombres de estilo/capa a títulos legibles en leyendas y referencias.
    "geonode:laboratorios": "Laboratorios",
    "labora_t": "Tipos de laboratorios"
  },
  "customize_layers": {
    // Opcional: sobrescribe título, resumen o palabras clave de capas específicas.
    "geonode:laboratorios": {
      "new_title": "Red de Laboratorios INTA",
      "new_abstract": "Ubicación de laboratorios del INTA.",
      "new_keywords": "laboratorios,inta"
    }
  },
  "icons": {
    // Opcional: ícono personalizado por nombre de capa.
    "geonode:laboratorios": "src/config/default/styles/images/legends/satelite.svg"
  }
}
```

#### Ejemplo de sección en pestaña `Nodos Regionales` (`list_type: "combobox"`)

```jsonc
{
  "tab": {
    "id": "Nodos",
    "searcheable": false,
    "content": "Nodos Regionales",
    "list_type": "combobox"
  },
  "type": "wmslayer",
  "peso": 120,
  "nombre": "Región Salta y Jujuy",
  "short_abstract": "toda la info",
  "class": "",
  "seccion": "nodo1",
  "servicio": "wms",
  "version": "1.3.0",
  "host": "https://geo-nodo01.inta.gob.ar/geoserver/wms"
}
```

#### Ejemplo de sección WMTS

```jsonc
{
  "tab": {
    "id": "Capas",
    "searcheable": true,
    "content": "Capas"
  },
  "type": "wmts",
  "peso": 100,
  "nombre": "Mosaicos de Vuelos",
  "short_abstract": "Mosaicos aerofotogramétricos",
  "class": "",
  "seccion": "fotogrametria",
  "servicio": "wmts",
  "version": "1.0.0",
  "host": "https://imagenes.ign.gob.ar/geoserver/mosaicos_vuelos",
  "feature_info_format": "application/json"
}
```

---

### Unir dos capas en un mismo botón (`layers_joins`)

Permite activar de manera simultánea dos o más capas (por ejemplo, una capa base temática y una capa vectorial complementaria) mediante un único interruptor en el menú.

```jsonc
"layers_joins": [
  {
    "seccion": "Orden",
    "host": "https://geo-backend.inta.gob.ar/geoserver/wms",
    "layer": "geonode:usos_suelo",
    "joins": [
      {
        "seccion": "Orden",
        "host": "https://geo-backend.inta.gob.ar/geoserver/wms",
        "layer": "geonode:usos_suelo_cordoba"
      }
    ]
  }
]
```

---

## 3. Configuración general y apariencia (`preferences.json`)

El archivo `src/config/preferences.json` controla los parámetros de inicio del mapa, la identidad institucional, los colores de la interfaz, el buscador de localidades, los plugins excluidos y los geoprocesos disponibles.

### Estructura completa de referencia (ID GEO)

```jsonc
{
  "analytics_ids": [], // IDs de seguimiento (ej. Google Analytics). Vacío si no se utiliza.
  "table": {
    "isActive": false, // Muestra los resultados GetFeatureInfo en tabla en lugar de popup.
    "rowsLimit": 5 // Cantidad máxima de filas visibles en la tabla.
  },
  "charts": {
    "isActive": true // Habilita soporte de gráficos (D3.js) cuando las capas lo requieren.
  },
  "layer_options": {
    "isActive": false // Habilita opciones adicionales por capa en el menú.
  },
  "metaTags": {
    "title": "", // Título para metadatos al compartir.
    "description": "", // Descripción para metadatos.
    "image": "" // Imagen de previsualización.
  },
  "excluded_plugins": [
    "minimap" // Lista de claves de PLUGINS a deshabilitar (ver tabla más abajo).
  ],
  "mapConfig": {
    "center": {
      "latitude": -40, // Latitud inicial del centro del mapa.
      "longitude": -59 // Longitud inicial del centro del mapa.
    },
    "zoom": {
      "initial": 4, // Nivel de zoom al iniciar.
      "min": 3, // Zoom mínimo permitido.
      "max": 21 // Zoom máximo permitido.
    }
  },
  "showSearchBar": true, // Muestra el cuadro de filtro de capas en el menú lateral.
  "searchbar": {
    "isActive": true, // Habilita el buscador superior de localidades.
    "top": "5px",
    "left": "40%",
    "color_focus": "#008dc9",
    "background_color": "rgba(255, 255, 255, 0.7)",
    "strings": {
      "placeholder": "Buscar lugar..."
    }
  },
  "geocoder": {
    // Servicio de geocodificación de localidades (API IGN).
    "url": "https://api.ign.gob.ar/buscador/",
    "search": "search",
    "url_by_id": "places",
    "query": "q",
    "lang": "es",
    "limit": 5,
    "key": ""
  },
  "referencias": {
    "show": false, // Muestra un botón superior derecho con una imagen general de referencias.
    "icon": "src/config/default/styles/images/referencias.png",
    "image": "src/config/styles/images/legends/referencias.png",
    "width": "25px",
    "height": "31px"
  },
  "theme": {
    "headerBackground": "#157DB9", // Fondo de barra superior y cabeceras de paneles.
    "menuBackground": "#157DB9", // Fondo del menú lateral.
    "bodyBackground": "#0094d4", // Color de fondo general.
    "activeLayer": "#33b560", // Color de resaltado para capas y pestañas activas.
    "iconBar": "#4f4f4f", // Color de íconos del menú móvil.
    "btnColor": "#FFFFFF", // Color al pasar el cursor sobre botones.
    "textLegendMenu": "#FFFFFF",
    "textLegendMenuStyle": "",
    "textMenu": "#FFFFFF",
    "textMenuStyle": ""
  },
  "logo": {
    "title": "INTA",
    "src": "https://s3.inta.gob.ar/logos/svg/logo-blanco.svg",
    "height": "45px",
    "width": "",
    "style": "background-size: 160px;",
    "srcLogoMini": "https://s3.inta.gob.ar/logos/svg/logo-blanco.svg",
    "miniHeight": "",
    "miniWidth": "",
    "ministyle": "filter: drop-shadow(1px 1px 1px #103847); width: 105px; height: 38px;",
    "link": "https://argentina.gob.ar/inta"
  },
  "logoText": {
    "content": "ID GEO",
    "title": "INTA Digital GEO",
    "link": "https://geo.inta.gob.ar"
  },
  "title": "INTA Digital GEO", // Título de la pestaña del navegador (<title>).
  "website": "https://argentina.gob.ar/inta",
  "favicon": "https://s3.inta.gob.ar/logos/favicon.ico",
  "geoprocessing": {
    "isActive": true,
    "buttonTitle": "Geoprocesos",
    "buttonIcon": "fa fa-cog",
    "dialogTitle": "Geoprocesos",
    "strings": {
      "bounds": "Areas a procesar"
    },
    "availableProcesses": [
      {
        "name": "Curvas de Nivel",
        "geoprocess": "contour",
        "baseUrl": "https://imagenes.ign.gob.ar/geoserver/geoprocesos/ows?service=WPS&version=1.0.0",
        "layer": "alos_unificado",
        "namePrefix": "curvas_de_nivel_",
        "styles": {
          "line_color": "#e0b44c",
          "line_weight": 0.8,
          "d_line_m": 500,
          "d_line_color": "#967529",
          "d_weigth": 1,
          "smoothFactor": 1.7
        }
      },
      {
        "name": "Cota",
        "geoprocess": "waterRise",
        "namePrefix": "cota_",
        "layer": "geoprocesos:alos_unificado",
        "baseUrl": "https://imagenes.ign.gob.ar/geoserver/ows?service=WPS&version=1.0.0"
      },
      {
        "name": "Área de influencia",
        "geoprocess": "buffer",
        "namePrefix": "area_de_influencia_"
      },
      {
        "name": "Perfil de Elevación",
        "geoprocess": "elevationProfile",
        "namePrefix": "profile_"
      },
      {
        "name": "Recortar capa",
        "geoprocess": "clipLayer",
        "namePrefix": "recorte_"
      },
      {
        "name": "Paquete para QField / Campo",
        "geoprocess": "qfieldPackage",
        "namePrefix": "qfield_"
      }
    ]
  },
  "hillshade": {
    "addTo": ["argenmap", "argenmap_gris"], // Mapas base donde se habilita el botón de sombreado.
    "attribution": "sombra de montaña <a target='_blank' href='https://www.arcgis.com/home/item.html?id=1b243539f4514b6ba35e7d995890db1d'>©Esri</a>",
    "icon": "src/styles/images/mountains.svg",
    "name": "hillshade",
    "switchLabel": "Agregar sombra de montaña Esri",
    "url": "https://services.arcgisonline.com/arcgis/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}.png"
  },
  "strings": {
    "basemap_min_zoom": "Zoom mínimo de ",
    "basemap_max_zoom": " y máximo de ",
    "basemap_legend_button_text": "Ver leyenda del mapa",
    "delete_geometry": "Eliminar geometría"
  },
  "onInit": {
    "showToolbar": true, // Muestra la barra de herramientas al iniciar.
    "showLayerMenu": true // Abre automáticamente el panel lateral de capas en escritorio.
  }
}
```

### Plugins configurables mediante `excluded_plugins`

Las claves definidas en `src/js/utils/constants/constants.js` (`PLUGINS`) que pueden excluirse listando su nombre en `excluded_plugins` incluyen:

- `minimap` (excluido por defecto en ID GEO)
- `Draw`, `Measure`, `graticula`, `locate`, `ZoomHome`, `MousePosition`
- `FullScreen`, `screenShoter`, `pdfPrinter`
- `geoprocessing`, `loadLayer`, `consultData`, `helpTour`, `configTool`, `accessibility`

### Procesos disponibles en `geoprocessing.availableProcesses`

| `geoprocess` | Descripción |
| :--- | :--- |
| `contour` | Genera curvas de nivel mediante servicio WPS (`alos_unificado`). |
| `waterRise` | Calcula cota de elevación / anegamiento mediante WPS. |
| `buffer` | Genera áreas de influencia (*buffer*) en cliente usando Turf.js. |
| `elevationProfile` | Calcula el perfil topográfico de elevación a lo largo de una polilínea. |
| `clipLayer` | Recorta capas vectoriales WFS/locales o coberturas ráster WCS mediante polígono. |
| `qfieldPackage` | Exporta un paquete `.zip` offline listo para QField / QGIS (hasta 25.000 ha). |

---

## 4. Personalización visual (`src/config/styles`)

Para personalizar estilos CSS o imágenes sin modificar los archivos núcleo del visor, utiliza la carpeta `src/config/styles/` (tomando como plantilla `src/config/default/styles/`):

- `src/config/styles/css/main.css`: Reglas CSS personalizadas (sobrescriben `src/styles/css/main.css`).
- `src/config/styles/images/`: Logos, íconos y recursos gráficos referenciables desde los JSON.
- `src/config/styles/images/legends/`: Imágenes de leyenda locales asociadas automáticamente por nombre de capa.

---

## 5. Buenas prácticas y verificación

- 🧪 Valida siempre que `data.json` y `preferences.json` sean JSON estricto válido antes de publicar.
- 🔒 Usa URLs **HTTPS** en todos los geoservicios (WMS, WMTS, WFS, WCS, WPS) y recursos estáticos para evitar bloqueos por contenido mixto (*mixed content*).
- ♻️ Recarga el navegador limpiando caché (`Ctrl + F5`) tras editar los archivos de configuración.

---

## 6. Recursos adicionales y ejemplos de `data.json`

- [Índice de ejemplos de `data.json`](ejemplos_data_json/README.md)
- [Ejemplo para excluir capas (`allowed_layers`)](ejemplos_data_json/excluir_capas.json)
- [Ejemplo de mapa base híbrido (`isOpenWith`)](ejemplos_data_json/mapa_base_hibrido.json)
- [Ejemplo para renombrar capas y estilos (`customize_layers` / `style_titles`)](ejemplos_data_json/renombrar_datos_capas.json)
- [Ejemplo de sección combinando WMS y WMTS](ejemplos_data_json/seccion_dos_servicios_wms_wtms.json)
- [Ejemplo con pestañas y selector desplegable (`Capas` y `Nodos Regionales`)](ejemplos_data_json/tabs.json)
- [Ejemplo para unir dos capas en un botón (`layers_joins`)](ejemplos_data_json/unir_dos_capas.json)
- [Catálogo de funcionalidades (`features.md`)](features.md)
- [Versión del visor (`version`)](version)
