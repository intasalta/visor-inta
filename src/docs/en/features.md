### 1. Layer Management & Catalog
- **Dual thematic catalog:** Layer menu organized into separate tabs for national thematic coverages (**Capas**) and data produced by experimental stations and regional centers (**Nodos Regionales**).
- **Active layers & overlay order:** Interactive panel with Drag & Drop reordering, support for catalog layers, external WMS services, and uploaded files (KML, GeoJSON, Shapefile, GeoTIFF), persistent opacity sliders, temporary hide/show, zoom-to-layer, and a live active-layer counter.
- **Floating legends:** Independent window to inspect full symbology and references for each active layer.
- **Basemaps:** Selector for official, satellite, and hybrid cartography (Argenmap, IGN, Google Satellite/Hybrid, OpenStreetMap, Esri).
- **Layer & place search:** Quick text filter inside the layer panel and top place-name search bar with an aligned dropdown results list.

### 2. Data Query & Attribute Search
- **Map identification:** Query attributes by clicking directly on the map or using a drawn geometry as a spatial filter (compatible with WMS/WFS layers, clipped layers, and local files).
- **Advanced attribute search:** Multi-condition logical builder (`AND` / `OR`), *"All fields"* search, spatial filters (entire layer, current map view, or drawn bounding box), map highlighting with auto-zoom, and direct export to KML or GeoJSON.

### 3. Drawing, Measurement & Geoprocessing Tools
- **Drawing & editing:** Create points, lines, polygons, rectangles, circles, and editable text labels; customize styles; and download geometries as GeoJSON.
- **Measurement & graticule:** Interactive distance and area measurement, plus coordinate grid display.
- **Online geoprocessing:** Generate **Contour Lines**, **Elevation / Water Rise**, **Buffer**, **Elevation Profile**, and **Spatial Clip** for WFS/local vector layers and WCS raster coverages.
- **Field Package (QField / QGIS):** Export compressed offline project packages (`.zip`) ready for field use, featuring automatic spatial clipping (up to 25,000 ha), relative paths, preconfigured QML styles, and integrated satellite basemaps.

### 4. Interoperability (External Data Loading)
- **Standard web services:** Direct connection to external layers via URL (WMS and WMTS).
- **Local files:** Direct import and visualization of KML, GeoJSON, GPX, zipped Shapefile (`.zip`), WKT (`.txt` / `.wkt`), TopoJSON (`.json`), and GeoTIFF files.

### 5. Navigation, Location & Cartographic Output
- **Coordinate locator (DMS / Decimal):** Precise map positioning using Degrees, Minutes, and Seconds or Decimal Degrees, plus one-click cursor coordinate copying.
- **View controls & geolocation:** Box zoom (`+` and `-`), fullscreen mode, and GPS user location.
- **PDF printing & export:** Real-time print preview with configurable title and subtitle, landscape/portrait orientation with zero white margins, standard paper sizes (A4, A3, Letter, Legal), scale bar, north arrow, neatline frame, and balanced 1- or 2-column dynamic legend blocks (including WMS legends and KML/vector symbology).
- **Quick screenshot & shareable link:** Instant PNG map capture and dynamic URL generation preserving center, zoom, and active layers.

### 6. Accessibility & Support
- **Adaptive UI & help:** Visual accessibility options panel and built-in interactive user guide.
