### 1. Gestión de Capas y Catálogo
- **Catálogo temático dual:** Organización del menú de capas en pestañas separadas para coberturas temáticas nacionales (**Capas**) e información generada por estaciones experimentales y centros regionales (**Nodos Regionales**).
- **Capas activas y orden de superposición:** Panel interactivo con reordenamiento dinámico mediante arrastrar y soltar (Drag & Drop), compatibilidad con capas del catálogo, servicios WMS externos y archivos cargados (KML, GeoJSON, Shapefile, GeoTIFF), ajuste persistente de opacidad, ocultamiento temporal, centrado automático y contador en tiempo real.
- **Cortina deslizante (Swipe):** Herramienta de comparación visual interactiva (vertical u horizontal) desde la botonera izquierda para contrastar capas activas entre sí, capas activas frente al mapa base o mapas base entre sí.
- **Leyendas flotantes:** Ventana independiente para visualizar simbología y referencias completas de cada capa activa.
- **Mapas base:** Selector de cartografía oficial, satelital e híbrida (Argenmap, IGN, Google Satellite/Hybrid, OpenStreetMap, Esri).
- **Buscador de capas y localidades:** Filtro rápido por texto dentro del panel de capas y buscador superior de localidades con listado desplegable ordenado.

### 2. Consulta y Búsqueda de Información
- **Identificación en mapa (Popup inteligente):** Consulta de atributos mediante clic directo o utilizando una geometría dibujada como filtro espacial (compatible con capas WMS/WFS, recortes y archivos locales). Presenta la información en una tarjeta clara con paginador entre capas, decimales formateados, ocultamiento de campos vacíos, copia rápida al portapapeles y modal de **Metadatos** conectado con GeoNode.
- **Traducción automática de rásters y atributos GeoNode:** Al consultar píxeles de coberturas ráster (cultivos, humedales, clima, etc.), traduce automáticamente los códigos numéricos utilizando la leyenda/SLD del servidor (`GetLegendGraphic` / `GetStyles`) junto con su muestra de color; además recupera desde la API de GeoNode los títulos amigables, orden y visibilidad real de los atributos vectoriales.
- **Metadatos integrados en el visor:** Botón **`ℹ️ Metadatos`** accesible desde el menú de capas, el panel de **Capas activas** y el popup de consulta para visualizar resumen, propósito, calidad del dato, información adicional y fecha, con enlace directo a la ficha completa en GeoNode.
- **Utilidades — Ficha rápida ("¿Qué hay aquí / en mi lote?"):** Menú desplegable en la barra lateral que concentra herramientas para público general. Permite hacer clic en un punto o dibujar/seleccionar un lote para obtener ubicación administrativa, coordenadas (GMS y Decimal), superficie en hectáreas, resumen de todas las capas activas superpuestas, copia de ficha, enlace compartible y acceso directo a Google Maps (*Cómo llegar*).
- **Utilidades — Compartir mapa / punto:** Generación de enlace compartible con vista, zoom, capas activas y marcador con nota opcional, copia directa al portapapeles, envío por WhatsApp y código QR local descargable en PNG.
- **Utilidades — Medir en campo (táctil / GPS):** Herramienta optimizada para celulares y trabajo a campo que calcula hectáreas, m², perímetro y distancias marcando puntos con el dedo o registrando vértices con el GPS del dispositivo.
- **Utilidades — Mis lugares guardados:** Gestión de ubicaciones frecuentes en el navegador (`localStorage`) guardando vista, zoom, mapa base y capas favoritas, con acceso directo, renombrado y compartido.
- **Búsqueda avanzada por atributos:** Constructor de filtros lógicos múltiples (`AND` / `OR`), búsqueda en *"Todos los campos"*, filtros espaciales (capa completa, vista actual o recuadro dibujado), resaltado en el mapa con auto-zoom y descarga directa en KML o GeoJSON.

### 3. Herramientas de Dibujo, Medición y Geoprocesos
- **Dibujo y edición:** Creación de puntos, líneas, polígonos, rectángulos, círculos y etiquetas de texto editables, personalización de estilos y descarga de geometrías en GeoJSON.
- **Medición y grilla:** Cálculo interactivo de distancias y superficies en escritorio y celulares, más visualización de grilla de coordenadas.
- **Geoprocesos en línea:** Generación de **Curvas de Nivel**, **Cota**, **Área de influencia (Buffer)**, **Perfil de Elevación** y **Recorte espacial (Clip)** de capas vectoriales y ráster WCS.
- **Paquete para Campo (QField / QGIS):** Exportación de proyectos comprimidos (`.zip`) listos para uso offline en campo, con recorte espacial automático (hasta 25.000 ha), rutas relativas, estilos QML preconfigurados e inclusión de mapa base satelital.

### 4. Interoperabilidad (Carga de Datos Externos)
- **Servicios web estándar:** Conexión directa a capas externas mediante URL (WMS y WMTS).
- **Archivos locales:** Importación y visualización directa de datos en formatos KML, GeoJSON, GPX, Shapefile comprimido (`.zip`), WKT (`.txt` / `.wkt`), TopoJSON (`.json`) y GeoTIFF.

### 5. Navegación, Ubicación y Salida Gráfica
- **Localizador por coordenadas (GMS / Decimal):** Posicionamiento exacto ingresando coordenadas en Grados, Minutos y Segundos o Grados Decimales, más copiado de coordenadas desde el cursor.
- **Control de vista y geolocalización:** Herramientas de zoom por recuadro (`+` y `-`), vista en pantalla completa y ubicación GPS del usuario.
- **Impresión y exportación a PDF:** Generación de mapas cartográficos en PDF con vista previa en tiempo real, título y subtítulo configurables, orientación vertical/horizontal sin franjas blancas, formatos de hoja (A4, A3, Carta, Oficio), escala gráfica, norte, marco y bloque de referencias dinámicas en 1 o 2 columnas balanceadas (incluyendo leyendas WMS y simbología KML/vectorial).
- **Captura rápida y enlace compartible:** Exportación inmediata en imagen PNG y generación dinámica de URL conservando vista, zoom y capas activas.

### 6. Accesibilidad y Soporte
- **Interfaz adaptable y ayuda:** Panel de opciones de accesibilidad visual, guía interactiva de uso integrada (actualizada con todas las herramientas) e indicador visible de la versión instalada en **Acerca de**.
