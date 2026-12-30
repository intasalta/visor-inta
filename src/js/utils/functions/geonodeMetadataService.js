"use strict";

/**
 * Servicio centralizado para consultar metadatos y atributos amigables desde GeoNode API v2,
 * formatear atributos del popup / Ficha Rápida y mostrar un modal resumen de metadatos.
 */
(function (global) {
  const HIDDEN_TECH_KEYS = new Set(["bbox", "the_geom", "geom", "geometry", "shape", "wkb_geometry"]);
  const LOW_PRIORITY_ID_KEYS = new Set(["ogc_fid", "objectid", "fid", "gid", "id"]);

  class GeoNodeMetadataService {
    constructor() {
      // Caché por "baseUrl|layerName" -> Promise<DatasetMeta | null>
      this._cache = new Map();
      this._modalElem = null;
      this._onKeyDown = (e) => {
        if (e.key === "Escape") this.closeMetadataModal();
      };
    }

    /**
     * Extrae la URL base de GeoNode desde un host WMS/OWS.
     * Devuelve "" si el host no corresponde a un nodo GeoNode/GeoServer.
     */
    getGeoNodeBaseUrl(wmsUrl) {
      if (!wmsUrl || typeof wmsUrl !== "string") return "";
      const clean = wmsUrl.trim().split("?")[0];
      if (!clean.includes("inta.gob.ar") && !clean.includes("geonode")) {
        return "";
      }
      return clean
        .replace(/\/geoserver\/.*$/i, "")
        .replace(/\/gwc\/service\/.*$/i, "")
        .replace(/\/ows\/?$/i, "")
        .replace(/\/+$/, "");
    }

    /**
     * Construye la URL directa a la ficha completa de metadatos en GeoNode.
     */
    buildMetadataDetailUrl(wmsUrl, layerName) {
      const base = this.getGeoNodeBaseUrl(wmsUrl);
      if (!base || !layerName) return "";
      return `${base}/datasets/${layerName}/metadata_detail`;
    }

    /**
     * Obtiene y cachea metadatos + attribute_set desde GeoNode API v2.
     */
    getDatasetMeta(wmsUrl, layerName) {
      const base = this.getGeoNodeBaseUrl(wmsUrl);
      if (!base || !layerName) return Promise.resolve(null);

      const key = `${base}|${layerName}`;
      if (this._cache.has(key)) {
        return this._cache.get(key);
      }

      const promise = this._fetchDatasetMeta(base, layerName).catch(() => null);
      this._cache.set(key, promise);
      return promise;
    }

    async _fetchDatasetMeta(base, layerName) {
      const cleanName = layerName.includes(":") ? layerName.split(":")[1] : layerName;
      let listJson = await this._fetchJson(
        `${base}/api/v2/datasets/?filter{alternate}=${encodeURIComponent(layerName)}`,
        4500
      );

      let ds = listJson && Array.isArray(listJson.datasets) ? listJson.datasets[0] : null;
      if (!ds && cleanName !== layerName) {
        listJson = await this._fetchJson(
          `${base}/api/v2/datasets/?filter{name}=${encodeURIComponent(cleanName)}`,
          4500
        );
        ds = listJson && Array.isArray(listJson.datasets) ? listJson.datasets[0] : null;
      }

      if (!ds) return null;

      // Pedir detalle completo para obtener attribute_set (labels, visibilidad y orden)
      let detailDs = null;
      if (ds.pk) {
        const detailJson = await this._fetchJson(`${base}/api/v2/datasets/${ds.pk}/`, 4500);
        detailDs = detailJson && detailJson.dataset ? detailJson.dataset : null;
      }

      const merged = detailDs ? { ...ds, ...detailDs } : ds;
      const attrMap = this._buildAttributeMap(
        merged.attribute_set,
        merged.featureinfo_custom_template
      );

      const alternate = merged.alternate || layerName;
      const metadataDetailUrl = `${base}/datasets/${alternate}/metadata_detail`;

      return {
        pk: merged.pk || "",
        alternate,
        title: merged.title || "",
        subtype: merged.subtype || "",
        abstract: this._extractPlainText(merged.raw_abstract || merged.abstract || ""),
        purpose: this._extractPlainText(merged.raw_purpose || merged.purpose || ""),
        dataQuality: this._extractPlainText(
          merged.raw_data_quality_statement || merged.data_quality_statement || ""
        ),
        supplementalInfo: this._extractPlainText(
          merged.raw_supplemental_information || merged.supplemental_information || ""
        ),
        date: merged.date || merged.last_updated || "",
        attribution: this._extractPlainText(merged.attribution || ""),
        category:
          (merged.category && (merged.category.gn_description || merged.category.identifier)) || "",
        license: (merged.license && (merged.license.name || merged.license.identifier)) || "",
        detailUrl: merged.detail_url || "",
        metadataDetailUrl,
        attrMap,
      };
    }

    async _fetchJson(url, ms) {
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), ms) : null;
      try {
        const resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
        if (!resp.ok) return null;
        return await resp.json();
      } catch (e) {
        return null;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    _buildAttributeMap(attributeSet, customTemplate) {
      const map = {};

      // 1. Extraer etiquetas desde featureinfo_custom_template como base
      if (typeof customTemplate === "string" && customTemplate.includes("properties[")) {
        const rowRe =
          /<div[^>]*>\s*([^<]+?)\s*:?\s*<\/div>\s*<div[^>]*>\$\{properties\[['"]([^'"]+)['"]\]\}<\/div>/gi;
        let m;
        let idx = 0;
        while ((m = rowRe.exec(customTemplate)) !== null) {
          const rawLabel = (m[1] || "").trim().replace(/:$/, "");
          const attrKey = (m[2] || "").trim().toLowerCase();
          if (attrKey) {
            map[attrKey] = {
              label: rawLabel && rawLabel.toLowerCase() !== attrKey ? rawLabel : "",
              visible: true,
              order: idx++,
            };
          }
        }
      }

      // 2. Priorizar attribute_set oficial de GeoNode
      if (Array.isArray(attributeSet)) {
        attributeSet.forEach((a, i) => {
          if (!a || !a.attribute) return;
          const k = String(a.attribute).trim().toLowerCase();
          const label = typeof a.attribute_label === "string" ? a.attribute_label.trim() : "";
          const prev = map[k] || {};
          map[k] = {
            label: label || prev.label || "",
            visible: a.visible !== false,
            order: typeof a.display_order === "number" ? a.display_order : (prev.order ?? i),
          };
        });
      }

      return map;
    }

    /**
     * Formatea y ordena los atributos de un feature usando:
     * - Etiquetas y orden/visibilidad de GeoNode (attribute_set)
     * - Etiquetas/colores resueltos para ráster (RasterLegendResolver)
     * - Limpieza de campos vacíos, técnicos y decimales largos
     */
    formatAttributeEntries(properties, datasetMeta, resolvedRasterMeta = {}, excludedFields = []) {
      if (!properties || typeof properties !== "object") return [];

      const attrMap = datasetMeta && datasetMeta.attrMap ? datasetMeta.attrMap : {};
      const excludedSet = new Set(
        (Array.isArray(excludedFields) ? excludedFields : []).map((s) => String(s).toLowerCase())
      );

      const rawKeys = Object.keys(properties);
      const candidates = [];

      rawKeys.forEach((rawKey, idx) => {
        const lower = rawKey.toLowerCase();
        if (HIDDEN_TECH_KEYS.has(lower) || excludedSet.has(lower)) return;

        const rasterMatch = resolvedRasterMeta && resolvedRasterMeta[rawKey];
        const geoMeta = attrMap[lower];

        // Respetar visibilidad de GeoNode (salvo valor ráster resuelto)
        if (!rasterMatch && geoMeta && geoMeta.visible === false) return;

        const rawVal = properties[rawKey];
        if (!rasterMatch && this._isEmptyValue(rawVal)) return;

        const hasCustomLabel = Boolean(geoMeta && geoMeta.label);
        const isLowPriorityId = LOW_PRIORITY_ID_KEYS.has(lower) && !hasCustomLabel && !rasterMatch;

        const label = rasterMatch
          ? rasterMatch.fieldLabel
          : hasCustomLabel
          ? geoMeta.label
          : this._humanizeKey(rawKey);

        let plainValue = "";
        let htmlValue = "";
        let swatchColor = "";

        if (rasterMatch && typeof global.RasterLegendResolver !== "undefined") {
          plainValue = global.RasterLegendResolver.formatPlainText(rasterMatch);
          htmlValue = global.RasterLegendResolver.formatHtmlValue(rasterMatch);
          swatchColor = rasterMatch.color || "";
        } else {
          plainValue = this._formatScalarValue(rawVal);
          htmlValue = this._escapeHtml(plainValue);
        }

        const order =
          geoMeta && typeof geoMeta.order === "number"
            ? geoMeta.order
            : isLowPriorityId
            ? 10000 + idx
            : 1000 + idx;

        candidates.push({
          rawKey,
          label,
          plainValue,
          htmlValue,
          swatchColor,
          isRaster: Boolean(rasterMatch),
          isLowPriorityId,
          order,
        });
      });

      // Omitir IDs técnicos internos si existen atributos descriptivos reales
      const hasDescriptive = candidates.some((c) => !c.isLowPriorityId);
      const filtered = hasDescriptive
        ? candidates.filter((c) => !c.isLowPriorityId)
        : candidates;

      filtered.sort((a, b) => a.order - b.order);
      return filtered;
    }

    /**
     * Construye la tarjeta HTML moderna para el popup de Consultar Datos.
     */
    buildPopupCardHtml({
      idTxt,
      title,
      features,
      datasetMeta = null,
      resolvedMetaList = [],
      wmsUrl = "",
      layerName = "",
      excludedFields = [],
    }) {
      const displayTitle = title || (datasetMeta && datasetMeta.title) || "Información de capa";
      const hasGeoNode = Boolean(this.getGeoNodeBaseUrl(wmsUrl) && layerName);

      const featureBlocks = [];
      const plainSummaryLines = [`[${displayTitle}]`];

      (features || []).forEach((feature, fIdx) => {
        const metaForFeat = resolvedMetaList[fIdx] || {};
        const entries = this.formatAttributeEntries(
          feature && feature.properties ? feature.properties : {},
          datasetMeta,
          metaForFeat,
          excludedFields
        );

        if (entries.length === 0) return;

        const rowsHtml = entries
          .map((e) => {
            plainSummaryLines.push(`${e.label}: ${e.plainValue}`);
            return `
              <div class="fi-kv-row">
                <span class="fi-kv-key">${this._escapeHtml(e.label)}</span>
                <span class="fi-kv-val">${e.htmlValue}</span>
              </div>
            `;
          })
          .join("");

        featureBlocks.push(`
          <div class="fi-feature-block">
            ${features.length > 1 ? `<div class="fi-feature-subhdr">Elemento ${fIdx + 1}</div>` : ""}
            <div class="fi-kv-list">${rowsHtml}</div>
          </div>
        `);
      });

      const bodyContent =
        featureBlocks.length > 0
          ? featureBlocks.join("")
          : `<div class="fi-empty-msg">Sin atributos informados en este punto.</div>`;

      const copyAttr = this._escapeHtml(plainSummaryLines.join("\n"));

      return `
        <div class="featureInfo fi-card" id="featureInfoPopup${idTxt}">
          <div class="fi-card-header">
            <div class="fi-card-title" title="${this._escapeHtml(displayTitle)}">${this._escapeHtml(displayTitle)}</div>
            ${features && features.length > 1 ? `<span class="fi-count-pill">${features.length} elem.</span>` : ""}
          </div>
          <div class="fi-card-body">
            ${bodyContent}
          </div>
          <div class="fi-card-footer">
            <button type="button" class="fi-footer-btn" data-copy-text="${copyAttr}" onclick="window.GeoNodeMetadataService && window.GeoNodeMetadataService.copyCardFromBtn(this)" title="Copiar atributos al portapapeles">
              <i class="fa-regular fa-copy"></i> Copiar
            </button>
            ${
              hasGeoNode
                ? `<button type="button" class="fi-footer-btn fi-footer-btn-primary" data-wms="${this._escapeHtml(wmsUrl)}" data-layer="${this._escapeHtml(layerName)}" data-title="${this._escapeHtml(displayTitle)}" onclick="window.GeoNodeMetadataService && window.GeoNodeMetadataService.openMetadataFromBtn(this)" title="Ver resumen y enlace a metadatos en GeoNode">
                    <i class="fa-solid fa-circle-info"></i> Metadatos
                  </button>`
                : ""
            }
          </div>
        </div>
      `;
    }

    copyCardFromBtn(btn) {
      if (!btn) return;
      const txt = btn.getAttribute("data-copy-text") || "";
      if (!txt || !navigator.clipboard) return;
      navigator.clipboard
        .writeText(txt)
        .then(() => {
          const prev = btn.innerHTML;
          btn.innerHTML = '<i class="fa-solid fa-check"></i> Copiado';
          btn.classList.add("copied");
          setTimeout(() => {
            btn.innerHTML = prev;
            btn.classList.remove("copied");
          }, 1600);
        })
        .catch(() => {});
    }

    openMetadataFromBtn(btn) {
      if (!btn) return;
      this.openMetadataModal({
        wmsUrl: btn.getAttribute("data-wms") || "",
        layerName: btn.getAttribute("data-layer") || "",
        title: btn.getAttribute("data-title") || "",
      });
    }

    /**
     * Abre un modal compacto dentro del visor con el resumen de metadatos de GeoNode
     * y enlace directo al detalle completo (metadata_detail).
     */
    async openMetadataModal({ wmsUrl = "", layerName = "", title = "" } = {}) {
      this.closeMetadataModal();

      const displayTitle = title || layerName || "Metadatos de la capa";
      const directMetaUrl = this.buildMetadataDetailUrl(wmsUrl, layerName);

      const overlay = document.createElement("div");
      overlay.id = "gn-meta-overlay";
      overlay.className = "gn-meta-overlay";
      overlay.innerHTML = `
        <div class="gn-meta-dialog" role="dialog" aria-label="Metadatos de capa">
          <div class="gn-meta-header">
            <div class="gn-meta-hdr-title">
              <i class="fa-solid fa-circle-info"></i>
              <span>Metadatos de la capa</span>
            </div>
            <button type="button" class="gn-meta-close" id="gn-meta-close" title="Cerrar">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div class="gn-meta-body" id="gn-meta-body">
            <h4 class="gn-meta-layer-title">${this._escapeHtml(displayTitle)}</h4>
            <div class="gn-meta-loading">
              <i class="fa-solid fa-spinner fa-spin"></i> Consultando información en GeoNode...
            </div>
          </div>
          <div class="gn-meta-footer">
            <button type="button" class="gn-meta-btn-sec" id="gn-meta-cancel">Cerrar</button>
            ${
              directMetaUrl
                ? `<a class="gn-meta-btn-pri" id="gn-meta-open-full" href="${this._escapeHtml(directMetaUrl)}" target="_blank" rel="noopener noreferrer">
                    <i class="fa-solid fa-arrow-up-right-from-square"></i> Ver ficha completa en GeoNode
                  </a>`
                : ""
            }
          </div>
        </div>
      `;

      document.body.appendChild(overlay);
      this._modalElem = overlay;

      const closeBtn = document.getElementById("gn-meta-close");
      const cancelBtn = document.getElementById("gn-meta-cancel");
      if (closeBtn) closeBtn.onclick = () => this.closeMetadataModal();
      if (cancelBtn) cancelBtn.onclick = () => this.closeMetadataModal();
      overlay.onclick = (e) => {
        if (e.target === overlay) this.closeMetadataModal();
      };
      document.addEventListener("keydown", this._onKeyDown);

      const meta = await this.getDatasetMeta(wmsUrl, layerName);
      if (!this._modalElem || this._modalElem !== overlay) return;

      const body = document.getElementById("gn-meta-body");
      const fullLink = document.getElementById("gn-meta-open-full");
      if (fullLink && meta && (meta.metadataDetailUrl || meta.detailUrl)) {
        fullLink.href = meta.metadataDetailUrl || meta.detailUrl;
      }

      if (!body) return;
      if (!meta) {
        body.innerHTML = `
          <h4 class="gn-meta-layer-title">${this._escapeHtml(displayTitle)}</h4>
          <p class="gn-meta-empty">
            No se pudo recuperar el resumen automático desde la API de GeoNode para esta capa.
            ${directMetaUrl ? "Podés abrir la ficha completa directamente desde el botón inferior." : ""}
          </p>
        `;
        return;
      }

      const typeLabel =
        meta.subtype === "raster"
          ? "Cobertura Ráster"
          : meta.subtype === "vector"
          ? "Capa Vectorial"
          : "";
      const dateStr = meta.date ? this._formatDate(meta.date) : "";
      const chips = [typeLabel, meta.category, dateStr].filter(Boolean);

      const sections = [
        { label: "Resumen / Descripción", text: meta.abstract },
        { label: "Propósito", text: meta.purpose },
        { label: "Calidad del dato", text: meta.dataQuality },
        { label: "Información adicional", text: meta.supplementalInfo },
      ].filter((s) => Boolean(s.text));

      const sectionsHtml =
        sections.length > 0
          ? sections
              .map(
                (s) => `
              <div class="gn-meta-section">
                <div class="gn-meta-sec-label">${this._escapeHtml(s.label)}</div>
                <p class="gn-meta-abstract">${this._escapeHtml(s.text)}</p>
              </div>`
              )
              .join("")
          : `<p class="gn-meta-empty">Esta capa no tiene resumen, propósito ni información adicional cargada en GeoNode. Podés consultar la ficha completa desde el botón inferior.</p>`;

      const extraRows = [
        meta.attribution
          ? `<div class="gn-meta-grid-row"><span>Fuente / Atribución</span><strong>${this._escapeHtml(meta.attribution)}</strong></div>`
          : "",
        meta.license
          ? `<div class="gn-meta-grid-row"><span>Licencia</span><strong>${this._escapeHtml(meta.license)}</strong></div>`
          : "",
      ]
        .filter(Boolean)
        .join("");

      body.innerHTML = `
        <h4 class="gn-meta-layer-title">${this._escapeHtml(meta.title || displayTitle)}</h4>
        ${
          chips.length > 0
            ? `<div class="gn-meta-chips">${chips
                .map((c) => `<span class="gn-meta-chip">${this._escapeHtml(c)}</span>`)
                .join("")}</div>`
            : ""
        }
        ${sectionsHtml}
        ${extraRows ? `<div class="gn-meta-grid">${extraRows}</div>` : ""}
      `;
    }

    closeMetadataModal() {
      document.removeEventListener("keydown", this._onKeyDown);
      if (this._modalElem) {
        this._modalElem.remove();
        this._modalElem = null;
      }
    }

    _formatScalarValue(val) {
      if (val === null || val === undefined) return "";
      if (typeof val === "number") {
        if (!Number.isFinite(val)) return "";
        if (Number.isInteger(val)) return String(val);
        const abs = Math.abs(val);
        if (abs >= 1000) return val.toLocaleString("es-AR", { maximumFractionDigits: 2 });
        if (abs >= 1) return Number(val.toFixed(3)).toLocaleString("es-AR", { maximumFractionDigits: 3 });
        return Number(val.toFixed(4)).toLocaleString("es-AR", { maximumFractionDigits: 4 });
      }
      const str = String(val).trim();
      // Detectar strings numéricos largos tipo "0.160808331555712" sin alterar códigos con puntos "4.5.1"
      if (/^-?\d+\.\d{5,}$/.test(str)) {
        const num = Number(str);
        if (Number.isFinite(num)) return this._formatScalarValue(num);
      }
      return str;
    }

    _extractPlainText(raw) {
      if (!raw) return "";
      let text = String(raw);
      if (typeof document !== "undefined" && text.includes("<")) {
        const div = document.createElement("div");
        div.innerHTML = text;
        text = div.textContent || div.innerText || "";
      } else {
        text = text.replace(/<[^>]+>/g, " ");
      }
      text = text
        .replace(/&nbsp;/gi, " ")
        .replace(/\u00a0/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      const lower = text.toLowerCase();
      if (
        !text ||
        lower === "no information provided" ||
        lower === "none" ||
        lower === "null" ||
        lower === "sin información"
      ) {
        return "";
      }
      return text;
    }

    _formatDate(isoStr) {
      try {
        const d = new Date(isoStr);
        if (Number.isNaN(d.getTime())) return "";
        return d.toLocaleDateString("es-AR", { year: "numeric", month: "short", day: "numeric" });
      } catch (e) {
        return "";
      }
    }

    _isEmptyValue(val) {
      if (val === null || val === undefined) return true;
      if (typeof val === "string") {
        const t = val.trim();
        return t === "" || t.toLowerCase() === "null" || t.toLowerCase() === "none";
      }
      return false;
    }

    _humanizeKey(key) {
      const cleaned = String(key).replace(/_/g, " ").trim();
      if (!cleaned) return key;
      return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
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

  global.GeoNodeMetadataService = new GeoNodeMetadataService();
})(typeof window !== "undefined" ? window : globalThis);
