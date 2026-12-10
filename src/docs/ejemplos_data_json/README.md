# Ejemplos de configuración para `data.json`

[English guide](../en/configuration.md) | [Guía de configuración completa](../configuration.md)

Esta carpeta contiene ejemplos reales en formato JSON estricto adaptados a los servicios de **INTA Digital GEO (ID GEO)** para ilustrar distintas capacidades de `src/config/data.json`:

| Archivo | Propósito |
| :--- | :--- |
| [`excluir_capas.json`](excluir_capas.json) | Compara una sección WMS completa frente a una sección filtrada mediante `allowed_layers`. |
| [`mapa_base_hibrido.json`](mapa_base_hibrido.json) | Muestra cómo usar `isOpenWith` en un mapa base (Google Satellite) para activar automáticamente capas WMS superpuestas. |
| [`renombrar_datos_capas.json`](renombrar_datos_capas.json) | Muestra cómo personalizar título, resumen y palabras clave con `customize_layers`, y etiquetas de simbología con `style_titles`. |
| [`seccion_dos_servicios_wms_wtms.json`](seccion_dos_servicios_wms_wtms.json) | Combina un servicio WMS de INTA y un servicio WMTS del IGN dentro de una misma `seccion`. |
| [`tabs.json`](tabs.json) | Configura pestañas separadas (`Capas` buscable y `Nodos Regionales` con `list_type: "combobox"`). |
| [`unir_dos_capas.json`](unir_dos_capas.json) | Agrupa dos capas WMS en un único botón del menú lateral usando `layers_joins`. |
