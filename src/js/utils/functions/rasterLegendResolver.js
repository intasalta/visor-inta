"use strict";

/**
 * Resuelve dinámicamente códigos numéricos ráster de respuestas WMS GetFeatureInfo
 * consultando la leyenda del servidor (GetLegendGraphic JSON o fallback GetStyles SLD XML).
 * Funciona automáticamente para cualquier capa ráster del menú o WMS externo sin modificar código.
 */
(function (global) {
  const RASTER_KEY_RE = /^(gray_index|palette_index|band[_ ]?\d*|value|pixel_value|dn)$/i;
  const RGB_BAND_RE = /^(red|green|blue|alpha)[_ ]?band$/i;
  const NODATA_LABEL_RE = /^no\s*data$/i;

  class RasterLegendResolver {
    constructor() {
      // Caché por "host|layerName|style" -> Promise<ParsedColorMap | null>
      this._cache = new Map();
    }

    /**
     * Determina si un objeto properties contiene valores ráster candidatos a traducir.
     * @param {Object} properties
     * @returns {boolean}
     */
    hasRasterCandidate(properties) {
      if (!properties || typeof properties !== "object") return false;
      const keys = Object.keys(properties).filter((k) => k !== "bbox");
      if (keys.length === 0) return false;

      for (const k of keys) {
        if (RGB_BAND_RE.test(k)) continue;
        if (RASTER_KEY_RE.test(k) && this._toFiniteNumber(properties[k]) !== null) {
          return true;
        }
      }

      if (keys.length === 1 && !RGB_BAND_RE.test(keys[0])) {
        return this._toFiniteNumber(properties[keys[0]]) !== null;
      }

      return false;
    }

    /**
     * Enriquece una lista de GeoJSON features con metadata resuelta desde el estilo/leyenda.
     * Devuelve { features, resolvedMeta } sin mutar los objetos originales de entrada.
     * @param {Array} features
     * @param {Object} options - { wmsUrl, layerName, style }
     * @returns {Promise<{ features: Array, resolvedMeta: Array<Object> }>}
     */
    async enrichFeatures(features, options = {}) {
      if (!Array.isArray(features) || features.length === 0) {
        return { features: features || [], resolvedMeta: [] };
      }

      const hasCandidate = features.some((f) => this.hasRasterCandidate(f && f.properties ? f.properties : f));
      if (!hasCandidate) {
        return { features, resolvedMeta: features.map(() => ({})) };
      }

      const cmap = await this.getColorMap(options.wmsUrl, options.layerName, options.style);
      if (!cmap || !Array.isArray(cmap.entries) || cmap.entries.length === 0) {
        return { features, resolvedMeta: features.map(() => ({})) };
      }

      const resolvedMeta = [];
      const enrichedFeatures = features.map((f) => {
        const props = f && f.properties ? f.properties : null;
        const metaForFeat = {};
        if (!props) {
          resolvedMeta.push(metaForFeat);
          return f;
        }

        const keys = Object.keys(props).filter((k) => k !== "bbox");
        const nextProps = { ...props };

        keys.forEach((k) => {
          if (!this._isTargetProperty(k, keys, props[k])) return;
          const num = this._toFiniteNumber(props[k]);
          if (num === null) return;

          const match = this.matchValue(cmap, num);
          if (!match) return;

          metaForFeat[k] = match;
        });

        resolvedMeta.push(metaForFeat);
        return { ...f, properties: nextProps };
      });

      return { features: enrichedFeatures, resolvedMeta };
    }

    /**
     * Enriquece un array de pares [{ key, value }] (usado por Ficha Rápida).
     * @param {Array<{key: string, value: string}>} kvList
     * @param {Object} options - { wmsUrl, layerName, style }
     * @returns {Promise<Array<{key: string, value: string, swatchColor?: string}>>}
     */
    async enrichKeyValueList(kvList, options = {}) {
      if (!Array.isArray(kvList) || kvList.length === 0) return kvList || [];

      const propsObj = {};
      kvList.forEach((item) => {
        if (item && item.key) propsObj[item.key] = item.value;
      });
      if (!this.hasRasterCandidate(propsObj)) return kvList;

      const cmap = await this.getColorMap(options.wmsUrl, options.layerName, options.style);
      if (!cmap || !Array.isArray(cmap.entries) || cmap.entries.length === 0) {
        return kvList;
      }

      const keys = kvList.map((i) => i.key);
      return kvList.map((item) => {
        if (!this._isTargetProperty(item.key, keys, item.value)) return item;
        const num = this._toFiniteNumber(item.value);
        if (num === null) return item;

        const match = this.matchValue(cmap, num);
        if (!match) return item;

        return {
          key: match.fieldLabel,
          value: this.formatPlainText(match),
          swatchColor: match.color || "",
        };
      });
    }

    /**
     * Formatea el valor resuelto en texto plano (para portapapeles, WhatsApp, tablas).
     */
    formatPlainText(match) {
      if (!match) return "";
      const prefix = match.isExact ? "cód. " : "";
      return `${match.label} (${prefix}${match.rawFormatted})`;
    }

    /**
     * Formatea el valor resuelto en HTML seguro para popups y tarjetas.
     */
    formatHtmlValue(match) {
      if (!match) return "";
      const prefix = match.isExact ? "cód. " : "";
      const swatch = match.color
        ? `<span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${this._escapeHtml(match.color)};border:1px solid rgba(0,0,0,0.22);vertical-align:middle;margin-right:5px;"></span>`
        : "";
      return `${swatch}<strong>${this._escapeHtml(match.label)}</strong> <span style="color:#64748b;font-size:11px;">(${prefix}${this._escapeHtml(match.rawFormatted)})</span>`;
    }

    /**
     * Obtiene y cachea el ColorMap de la capa WMS desde GetLegendGraphic JSON o GetStyles SLD.
     */
    getColorMap(wmsUrl, layerName, styleName) {
      if (!wmsUrl || !layerName) return Promise.resolve(null);

      const cleanHost = this._normalizeWmsHost(wmsUrl);
      if (!cleanHost) return Promise.resolve(null);

      const cacheKey = `${cleanHost}|${layerName}|${styleName || ""}`;
      if (this._cache.has(cacheKey)) {
        return this._cache.get(cacheKey);
      }

      const promise = this._fetchColorMap(cleanHost, layerName, styleName).catch(() => null);
      this._cache.set(cacheKey, promise);
      return promise;
    }

    async _fetchColorMap(cleanHost, layerName, styleName) {
      // 1. Intentar GetLegendGraphic en JSON (estándar en GeoServer modernos)
      let legendUrl =
        `${cleanHost}?service=WMS&version=1.1.1&request=GetLegendGraphic` +
        `&format=application/json&layer=${encodeURIComponent(layerName)}`;
      if (styleName) {
        legendUrl += `&style=${encodeURIComponent(styleName)}`;
      }

      try {
        const jsonText = await this._fetchWithTimeout(legendUrl, 4500);
        if (jsonText && jsonText.trim().startsWith("{")) {
          const parsed = this._parseLegendJSON(JSON.parse(jsonText));
          if (parsed) return parsed;
        }
      } catch (e) {
        // Fallback a GetStyles
      }

      // 2. Fallback: WMS GetStyles (SLD XML)
      const sldUrl =
        `${cleanHost}?service=WMS&version=1.1.1&request=GetStyles` +
        `&layers=${encodeURIComponent(layerName)}`;

      try {
        const sldText = await this._fetchWithTimeout(sldUrl, 4500);
        if (sldText && !sldText.includes("ServiceException") && sldText.includes("<")) {
          return this._parseSldXML(sldText);
        }
      } catch (e) {
        // Sin acceso o sin CORS
      }

      return null;
    }

    async _fetchWithTimeout(url, ms) {
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), ms) : null;
      try {
        const resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
        if (!resp.ok) return null;
        return await resp.text();
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    _parseLegendJSON(data) {
      if (!data || !Array.isArray(data.Legend)) return null;

      for (const legendBlock of data.Legend) {
        const rules = Array.isArray(legendBlock && legendBlock.rules) ? legendBlock.rules : [];
        for (const rule of rules) {
          const symbolizers = Array.isArray(rule && rule.symbolizers) ? rule.symbolizers : [];
          for (const sym of symbolizers) {
            const cm = sym && sym.Raster && sym.Raster.colormap;
            if (cm && Array.isArray(cm.entries) && cm.entries.length > 0) {
              return this._buildColorMapModel(cm.type || "ramp", cm.entries);
            }
          }
        }
      }

      return null;
    }

    _parseSldXML(xmlText) {
      const doc = new DOMParser().parseFromString(xmlText, "text/xml");
      if (!doc || doc.getElementsByTagName("parsererror").length > 0) return null;

      const cmNodes = doc.getElementsByTagNameNS
        ? doc.getElementsByTagNameNS("*", "ColorMap")
        : doc.getElementsByTagName("ColorMap");

      const cmNode = cmNodes && cmNodes.length > 0
        ? cmNodes[0]
        : (doc.getElementsByTagName("sld:ColorMap")[0] || doc.getElementsByTagName("ColorMap")[0]);

      if (!cmNode) return null;

      const cmType = cmNode.getAttribute("type") || "ramp";
      const entryNodes = cmNode.getElementsByTagNameNS
        ? cmNode.getElementsByTagNameNS("*", "ColorMapEntry")
        : cmNode.getElementsByTagName("ColorMapEntry");

      const rawEntries = [];
      for (let i = 0; i < entryNodes.length; i++) {
        const node = entryNodes[i];
        rawEntries.push({
          quantity: node.getAttribute("quantity"),
          label: node.getAttribute("label"),
          color: node.getAttribute("color"),
          opacity: node.getAttribute("opacity"),
        });
      }

      return this._buildColorMapModel(cmType, rawEntries);
    }

    _buildColorMapModel(type, rawEntries) {
      const normalizedType = String(type || "ramp").toLowerCase();
      const entries = [];

      rawEntries.forEach((raw) => {
        if (!raw) return;
        const opacity = raw.opacity !== undefined && raw.opacity !== null ? Number(raw.opacity) : 1;
        if (opacity === 0) return;

        const q = this._toFiniteNumber(raw.quantity);
        if (q === null) return;

        const label = typeof raw.label === "string" ? raw.label.trim() : "";
        if (!label) return;

        // Descartar etiquetas sin texto descriptivo (ej: quantity="255", label="255")
        const rawQStr = String(raw.quantity).trim();
        if (label === rawQStr || (/^-?\d+(\.\d+)?$/.test(label) && Number(label) === q)) {
          return;
        }

        const isSentinel = NODATA_LABEL_RE.test(label) || Math.abs(q) >= 1e8;

        entries.push({
          quantity: q,
          label,
          color: typeof raw.color === "string" ? raw.color.trim() : "",
          isSentinel,
        });
      });

      if (entries.length === 0) return null;

      entries.sort((a, b) => a.quantity - b.quantity);

      const nonSentinel = entries.filter((e) => !e.isSentinel);
      const allIntegerQuantities =
        nonSentinel.length > 0 && nonSentinel.every((e) => Number.isInteger(e.quantity));

      return {
        type: normalizedType,
        entries,
        nonSentinel,
        allIntegerQuantities,
      };
    }

    /**
     * Coteja un valor numérico de píxel contra el ColorMap normalizado.
     * Soporta clases discretas (values / códigos enteros), intervalos (intervals) y rampas continuas (ramp).
     */
    matchValue(cmap, val) {
      if (!cmap || !Array.isArray(cmap.entries) || val === null || !Number.isFinite(val)) {
        return null;
      }

      const rawFormatted = this._formatRawNumber(val);

      // 1. Coincidencia exacta (cubre códigos discretos y valores sentinel NoData como 2147483647)
      const exact = cmap.entries.find((e) => Math.abs(val - e.quantity) <= 1e-4);
      if (exact) {
        return {
          label: exact.label,
          color: exact.color,
          rawValue: val,
          rawFormatted,
          isExact: !exact.isSentinel && (cmap.type === "values" || cmap.allIntegerQuantities),
          fieldLabel: exact.isSentinel ? "Estado" : (cmap.type === "values" || cmap.allIntegerQuantities ? "Clase" : "Valor"),
        };
      }

      if (cmap.type === "values") {
        return null;
      }

      const pool = cmap.nonSentinel.length > 0 ? cmap.nonSentinel : cmap.entries;
      if (pool.length === 0) return null;

      // 2. Modo intervals (estándar OGC SLD: entrada i cubre val < quantity_i)
      if (cmap.type === "intervals") {
        for (let i = 0; i < pool.length; i++) {
          if (val < pool[i].quantity) {
            return {
              label: pool[i].label,
              color: pool[i].color,
              rawValue: val,
              rawFormatted,
              isExact: false,
              fieldLabel: "Valor",
            };
          }
        }
        return null;
      }

      // 3. Modo ramp:
      // Si todos los cortes son códigos enteros (ej. cultivos cuyo SLD omitió type="values"),
      // no interpolar códigos no mapeados para evitar falsos positivos.
      if (cmap.allIntegerQuantities) {
        return null;
      }

      // Para rampas continuas (ej. humedales 0..1 con porcentaje): elegir corte más cercano dentro del dominio
      const minQ = pool[0].quantity;
      const maxQ = pool[pool.length - 1].quantity;
      const span = Math.max(Math.abs(maxQ - minQ), 1e-6);
      if (val < minQ - span * 0.25 || val > maxQ + span * 0.25) {
        return null;
      }

      let nearest = pool[0];
      let minDist = Math.abs(val - nearest.quantity);
      for (let i = 1; i < pool.length; i++) {
        const d = Math.abs(val - pool[i].quantity);
        if (d < minDist) {
          minDist = d;
          nearest = pool[i];
        }
      }

      return {
        label: nearest.label,
        color: nearest.color,
        rawValue: val,
        rawFormatted,
        isExact: false,
        fieldLabel: "Valor",
      };
    }

    _isTargetProperty(key, allKeys, rawVal) {
      if (!key || RGB_BAND_RE.test(key)) return false;
      if (RASTER_KEY_RE.test(key)) return this._toFiniteNumber(rawVal) !== null;
      return allKeys.length === 1 && this._toFiniteNumber(rawVal) !== null;
    }

    _toFiniteNumber(v) {
      if (v === null || v === undefined || typeof v === "boolean") return null;
      if (typeof v === "string" && v.trim() === "") return null;
      const num = Number(v);
      return Number.isFinite(num) ? num : null;
    }

    _formatRawNumber(val) {
      if (Number.isInteger(val)) return String(val);
      return String(Number(val.toFixed(4)));
    }

    _normalizeWmsHost(url) {
      if (!url || typeof url !== "string") return "";
      let clean = url.trim().split("?")[0];
      clean = clean.replace(/\/gwc\/service\/wmts\/?$/i, "/wms");
      return clean;
    }

    _escapeHtml(str) {
      if (str == null) return "";
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }
  }

  global.RasterLegendResolver = new RasterLegendResolver();
})(typeof window !== "undefined" ? window : globalThis);
