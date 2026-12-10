<!-- trunk-ignore-all(markdownlint/MD041) -->

# INTA Digital GEO (ID GEO) Configuration Guide

[Versión en español](../configuration.md)

This guide explains how to customize the **INTA Digital GEO (ID GEO)** geospatial viewer (built on **Argenmap v1.27.2**) by editing `preferences.json` and `data.json` to configure basemaps, thematic layers, regional nodes, geoprocessing tools, visual theme, initial map extent, and general platform options.

> 🛠️ **Intended audience**: Developers and geoservice administrators with basic knowledge of JSON.
> 💡 **Recommendation**: Use an editor with JSON syntax highlighting and schema/lint validation (such as VS Code or WebStorm) before deploying changes to production.

> [!TIP]
> If you are configuring the viewer for the first time or need to restore factory settings, refer to the files inside `src/config/default/`. The viewer automatically falls back to those default files if `src/config/preferences.json` or `src/config/data.json` is missing or fails to parse.

> [!CAUTION]
>
> ### ⚠️ Important Warnings
>
> 1. **Valid JSON syntax**: If `data.json` or `preferences.json` contains syntax errors (trailing commas, `//` comments in actual JSON files, or unclosed braces), the viewer may load partially or revert to defaults.
> 2. **OGC service attributes**: Ensure **WMS** and **WMTS** endpoints are reachable over **HTTPS**, have **CORS** enabled when hosted on a different origin, and define the expected attributes (`host`, `servicio`, `version`, `seccion`, `tab`).
> 3. **Security & external assets**: Never store private credentials, tokens, or backup references (`.bak`, `.old`) in public JSON files. Verify that all logo, icon, and legend URLs exist and are reachable.

---

## 1. Configuration File Locations

The main configuration files live in:

```text
src/config/preferences.json    → General settings, initial map view, theme, logos, geoprocessing, and plugins.
src/config/data.json           → Basemaps, thematic sections (Capas), regional nodes, and layer groupings.
src/config/default/            → Default fallback configuration shipped with the viewer.
```

---

## 2. Basemaps and Layers Configuration (`data.json`)

### Basic Structure

The `src/config/data.json` file defines a top-level **`items`** array. The first block configures **basemaps** (`"type": "basemap"`), and the subsequent blocks define **layer sections** (WMS or WMTS), organized into menu tabs (`"tab"`).

> [!NOTE]
> Inline comments (`// ...`) in the snippets below are included for documentation purposes only. Real `.json` files (and the files in `ejemplos_data_json/`) must **not** contain comments.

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
          // TMS / XYZ basemap definition
        }
      ]
    },
    {
      // WMS or WMTS layer section (e.g., "Capas" or "Nodos Regionales" tab)
    }
  ],
  "layers_joins": [
    {
      // Optional binding of two or more layers under a single menu toggle
    }
  ],
  "folders": {
    // Optional logical subfolder grouping inside the layer menu
  },
  "template": "ign-geoportal-basic",
  "template_feature_info_exception": [
    // Optional list of attribute names to exclude from GetFeatureInfo popups
  ]
}
```

---

### Defining a Basemap (`type: "basemap"`)

Inside the `"capas"` array of the first item block, each object defines a basemap available in the viewer's basemap selector.

> [!TIP]
> For **TMS** services (such as IGN Argenmap), the vertical tile coordinate uses `{-y}` to invert the Y axis compared to standard XYZ (`{y}`). Standard XYZ services (Esri, Google) use `{z}/{y}/{x}` or `{x}&y={y}&z={z}` depending on the provider URL template.

#### ID GEO Basemap Example

```jsonc
{
  "titulo": "Argenmap", // Display name in the basemap selector.
  "nombre": "argenmap", // Unique internal identifier (lowercase, no spaces or accents).
  "servicio": "tms", // Tile service type ("tms").
  "version": "1.0.0",
  "attribution": "<a href='https://www.ign.gob.ar/AreaServicios/Argenmap/IntroduccionV2' target='_blank'>Instituto Geográfico Nacional</a> + <a href='https://www.osm.org/copyright' target='_blank'>OpenStreetMap</a>",
  "host": "https://wms.ign.gob.ar/geoserver/gwc/service/tms/1.0.0/capabaseargenmap@EPSG%3A3857@png/{z}/{x}/{-y}.png",
  "legendImg": "src/styles/images/argenmap.png", // Thumbnail image in the basemap selector.
  "peso": 10, // Vertical sort order (smaller values appear higher).
  "selected": true, // Default basemap active on startup.
  "zoom": {
    "min": 3, // Minimum allowed map zoom.
    "max": 21, // Maximum allowed map zoom.
    "nativeMin": 3, // Native minimum zoom supported by the service.
    "nativeMax": 21 // Native maximum zoom (tiles are overzoomed beyond this level).
  },
  "isOpenWith": [] // Optional: list of WMS layer names to activate automatically with this basemap.
}
```

---

### Defining WMS or WMTS Services and Tabs (`tab`)

Starting from the second entry in `"items"`, each block connects a **WMS** (`"type": "wms"` or `"type": "wmslayer"`) or **WMTS** (`"type": "wmts"`) service. The viewer queries the service's `GetCapabilities` document and builds the corresponding menu section automatically.

In **ID GEO**, the side layer menu uses two primary tabs:

1. **`Capas`** (`"id": "Capas"`, `"searcheable": true`): National thematic coverages grouped into collapsible sections (Soils, Water, Agriculture, Climate & Meteorology, Land Use Planning, etc.).
2. **`Nodos Regionales`** (`"id": "Nodos"`, `"content": "Nodos Regionales"`, `"searcheable": false`, `"list_type": "combobox"`): Dropdown selector per INTA regional center or experimental station (Salta y Jujuy, Tucumán Santiago del Estero, Entre Ríos, Patagonia Sur, etc.), with built-in WFS download support (Shapefile `.zip` / KML).

#### WMS Section Example with Allowlist (`allowed_layers`) and Style Titles (`style_titles`)

```jsonc
{
  "tab": {
    "id": "Capas", // Tab identifier.
    "searcheable": true, // Enables text search filtering for layers in this tab.
    "content": "Capas" // Visible tab label.
  },
  "type": "wmslayer", // Accepts "wms", "wmslayer", or "wmts".
  "peso": 62, // Vertical sort order within the tab.
  "nombre": "Infraestructura y Servicios", // Collapsible section title.
  "short_abstract": "Unidades Inta, Laboratorios.", // Descriptive subtitle.
  "class": "", // Reserved for profile filtering.
  "seccion": "estruc", // Unique internal section ID. Sharing the same "seccion" merges services into one accordion.
  "servicio": "wms", // "wms" or "wmts".
  "version": "1.3.0", // Protocol version ("1.3.0" for WMS, "1.0.0" for WMTS).
  "feature_info_format": "application/json", // Response format for GetFeatureInfo queries.
  "host": "https://geo-backend.inta.gob.ar/geoserver/wms",
  "allowed_layers": [
    // Allowlist: only these layers from GetCapabilities are displayed. Omit to show all layers.
    "geonode:laboratorios"
  ],
  "style_titles": {
    // Optional: maps style or layer names to human-readable labels in legends and print references.
    "geonode:laboratorios": "Laboratorios",
    "labora_t": "Tipos de laboratorios"
  },
  "customize_layers": {
    // Optional: overrides title, abstract, or keywords for specific layers.
    "geonode:laboratorios": {
      "new_title": "Red de Laboratorios INTA",
      "new_abstract": "Ubicación de laboratorios del INTA.",
      "new_keywords": "laboratorios,inta"
    }
  },
  "icons": {
    // Optional: custom icon per layer name.
    "geonode:laboratorios": "src/config/default/styles/images/legends/satelite.svg"
  }
}
```

#### `Nodos Regionales` Dropdown Section Example (`list_type: "combobox"`)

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

#### WMTS Section Example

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

### Joining Two Layers in a Single Button (`layers_joins`)

Allows toggling two or more layers simultaneously from a single menu button.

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

## 3. General Settings and Appearance (`preferences.json`)

The `src/config/preferences.json` file controls startup parameters, institutional branding, UI colors, place search, excluded plugins, and available geoprocessing tools.

### Full Reference Structure (ID GEO)

```jsonc
{
  "analytics_ids": [], // Tracking IDs (e.g., Google Analytics). Leave empty if unused.
  "table": {
    "isActive": false, // Displays GetFeatureInfo query results in a table instead of a popup.
    "rowsLimit": 5 // Maximum rows shown per table page.
  },
  "charts": {
    "isActive": true // Enables D3.js chart support when required by layers.
  },
  "layer_options": {
    "isActive": false // Enables extra per-layer options in the menu.
  },
  "metaTags": {
    "title": "", // OpenGraph / sharing title.
    "description": "", // OpenGraph / sharing description.
    "image": "" // Preview image URL.
  },
  "excluded_plugins": [
    "minimap" // List of PLUGINS keys to disable (see list below).
  ],
  "mapConfig": {
    "center": {
      "latitude": -40, // Initial map center latitude.
      "longitude": -59 // Initial map center longitude.
    },
    "zoom": {
      "initial": 4, // Initial zoom level.
      "min": 3, // Minimum allowed zoom level.
      "max": 21 // Maximum allowed zoom level.
    }
  },
  "showSearchBar": true, // Shows the layer filter input in the side menu.
  "searchbar": {
    "isActive": true, // Enables the top place-search bar.
    "top": "5px",
    "left": "40%",
    "color_focus": "#008dc9",
    "background_color": "rgba(255, 255, 255, 0.7)",
    "strings": {
      "placeholder": "Buscar lugar..."
    }
  },
  "geocoder": {
    // Place geocoding service (IGN API).
    "url": "https://api.ign.gob.ar/buscador/",
    "search": "search",
    "url_by_id": "places",
    "query": "q",
    "lang": "es",
    "limit": 5,
    "key": ""
  },
  "referencias": {
    "show": false, // Shows a top-right button opening a general reference image.
    "icon": "src/config/default/styles/images/referencias.png",
    "image": "src/config/styles/images/legends/referencias.png",
    "width": "25px",
    "height": "31px"
  },
  "theme": {
    "headerBackground": "#157DB9", // Top navbar and panel header background.
    "menuBackground": "#157DB9", // Side menu background.
    "bodyBackground": "#0094d4", // General page background color.
    "activeLayer": "#33b560", // Highlight color for active layers and tabs.
    "iconBar": "#4f4f4f", // Mobile navbar toggle icon color.
    "btnColor": "#FFFFFF", // Hover color for buttons.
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
  "title": "INTA Digital GEO", // Browser tab title (<title>).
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
    "addTo": ["argenmap", "argenmap_gris"], // Basemaps that display the hillshade overlay toggle.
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
    "showToolbar": true, // Displays the top toolbar on startup.
    "showLayerMenu": true // Opens the side layer menu automatically on desktop.
  }
}
```

### Plugins Configurable via `excluded_plugins`

Keys defined in `src/js/utils/constants/constants.js` (`PLUGINS`) that can be disabled by adding their key to `excluded_plugins` include:

- `minimap` (excluded by default in ID GEO)
- `Draw`, `Measure`, `graticula`, `locate`, `ZoomHome`, `MousePosition`
- `FullScreen`, `screenShoter`, `pdfPrinter`
- `geoprocessing`, `loadLayer`, `consultData`, `helpTour`, `configTool`, `accessibility`

### Processes Supported in `geoprocessing.availableProcesses`

| `geoprocess` | Description |
| :--- | :--- |
| `contour` | Generates contour lines via WPS (`alos_unificado`). |
| `waterRise` | Computes elevation / water-rise contours via WPS. |
| `buffer` | Creates client-side buffer polygons using Turf.js. |
| `elevationProfile` | Computes an elevation profile along a drawn polyline. |
| `clipLayer` | Clips WFS/local vector layers or WCS raster coverages using a drawn polygon. |
| `qfieldPackage` | Exports an offline `.zip` project package ready for QField / QGIS (up to 25,000 ha). |

---

## 4. Visual Customization (`src/config/styles`)

To customize CSS rules or graphical assets without altering core viewer files, use `src/config/styles/` (copying from `src/config/default/styles/` as a starting point):

- `src/config/styles/css/main.css`: Custom CSS overrides (on top of `src/styles/css/main.css`).
- `src/config/styles/images/`: Logos, icons, and custom graphics referenced from JSON configuration files.
- `src/config/styles/images/legends/`: Local legend images automatically matched by layer name.

---

## 5. Best Practices and Validation

- 🧪 Always validate that `data.json` and `preferences.json` are strict valid JSON before deploying.
- 🔒 Use **HTTPS** URLs for all OGC services (WMS, WMTS, WFS, WCS, WPS) and static assets to prevent mixed-content blocks.
- ♻️ Perform a hard reload (`Ctrl + F5`) in the browser after updating configuration files.

---

## 6. Additional Resources and `data.json` Examples

- [`data.json` examples index](../ejemplos_data_json/README.md)
- [Exclude / allowlist layers (`allowed_layers`)](../ejemplos_data_json/excluir_capas.json)
- [Hybrid basemap (`isOpenWith`)](../ejemplos_data_json/mapa_base_hibrido.json)
- [Rename layer metadata and style titles (`customize_layers` / `style_titles`)](../ejemplos_data_json/renombrar_datos_capas.json)
- [Combine WMS and WMTS in one section](../ejemplos_data_json/seccion_dos_servicios_wms_wtms.json)
- [Dual tabs and dropdown selector (`Capas` & `Nodos Regionales`)](../ejemplos_data_json/tabs.json)
- [Join two layers into one toggle (`layers_joins`)](../ejemplos_data_json/unir_dos_capas.json)
- [Feature catalog (`features.md`)](features.md)
- [Viewer version (`version`)](../version)
