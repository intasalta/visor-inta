/**
 * Hub de Utilidades y Ficha Rápida ("¿Qué hay aquí / en mi lote?") para INTA Digital GEO.
 * Concentra utilidades pensadas para público general dentro de un único botón en #botonera.
 */
class QuickReportTool {
  constructor(hub) {
    this.hub = hub || null;
    this.modalElem = null;
    this.dialogElem = null;
    this.isMinimized = false;
    this.mode = "point"; // "point" | "polygon"
    this.isPickingPoint = false;
    this.isDrawingPolygon = false;

    this._pointMarker = null;
    this._drawLayer = null;
    this._drawPoints = [];
    this._drawTempLine = null;
    this._drawTempPoly = null;
    this._drawMarkers = [];
    this._drawHintElem = null;
    this._lastReport = null;

    this._onMapPointClick = this._handleMapPointClick.bind(this);
    this._onMapDrawClick = this._handleMapDrawClick.bind(this);
    this._onMapDrawDblClick = this._handleMapDrawDblClick.bind(this);
    this._onMapDrawMove = this._handleMapDrawMove.bind(this);
    this._onKeyDown = this._handleKeyDown.bind(this);
  }

  isOpen() {
    return Boolean(this.modalElem);
  }

  open() {
    if (this.modalElem) {
      if (this.isMinimized) this.toggleMinimize();
      return;
    }

    const overlay = document.createElement("div");
    overlay.id = "ficha-overlay";
    overlay.innerHTML = `
      <div class="ficha-dialog" id="ficha-dialog" role="dialog" aria-label="Ficha rápida territorial">
        <div class="ficha-header" id="ficha-header">
          <h3><i class="fa-solid fa-clipboard-list"></i> Ficha Rápida</h3>
          <div class="ficha-header-actions">
            <button type="button" class="ficha-hdr-btn" id="ficha-min-btn" title="Minimizar / Expandir">
              <i class="fa-solid fa-minus"></i>
            </button>
            <button type="button" class="ficha-hdr-btn" id="ficha-close-btn" title="Cerrar">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        <div class="ficha-tabs">
          <button type="button" class="ficha-tab-btn active" id="ficha-tab-point">
            <i class="fa-solid fa-location-dot"></i> En un punto
          </button>
          <button type="button" class="ficha-tab-btn" id="ficha-tab-poly">
            <i class="fa-solid fa-draw-polygon"></i> En un lote / zona
          </button>
        </div>
        <div class="ficha-body" id="ficha-body"></div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.modalElem = overlay;
    this.dialogElem = document.getElementById("ficha-dialog");
    this.isMinimized = false;

    this._makeDraggable(this.dialogElem, document.getElementById("ficha-header"));
    this._bindChromeEvents();
    this.renderBody();

    if (this.hub) this.hub.syncButtonState();
  }

  close() {
    this.stopPickingPoint();
    this.stopDrawingPolygon(true);
    this._clearTempGeometries();
    if (this.modalElem) {
      this.modalElem.remove();
      this.modalElem = null;
      this.dialogElem = null;
    }
    this._lastReport = null;
    if (this.hub) this.hub.syncButtonState();
  }

  toggleMinimize() {
    if (!this.dialogElem) return;
    this.isMinimized = !this.isMinimized;
    this.dialogElem.classList.toggle("minimized", this.isMinimized);
    const minBtn = document.getElementById("ficha-min-btn");
    if (minBtn) {
      minBtn.innerHTML = this.isMinimized
        ? '<i class="fa-solid fa-plus"></i>'
        : '<i class="fa-solid fa-minus"></i>';
    }
  }

  _bindChromeEvents() {
    const closeBtn = document.getElementById("ficha-close-btn");
    if (closeBtn) closeBtn.onclick = () => this.close();

    const minBtn = document.getElementById("ficha-min-btn");
    if (minBtn) minBtn.onclick = () => this.toggleMinimize();

    const tabPoint = document.getElementById("ficha-tab-point");
    const tabPoly = document.getElementById("ficha-tab-poly");
    if (tabPoint) {
      tabPoint.onclick = () => {
        if (this.mode === "point") return;
        this.stopDrawingPolygon(true);
        this.mode = "point";
        tabPoint.classList.add("active");
        if (tabPoly) tabPoly.classList.remove("active");
        this._lastReport = null;
        this.renderBody();
      };
    }
    if (tabPoly) {
      tabPoly.onclick = () => {
        if (this.mode === "polygon") return;
        this.stopPickingPoint();
        this.mode = "polygon";
        tabPoly.classList.add("active");
        if (tabPoint) tabPoint.classList.remove("active");
        this._lastReport = null;
        this.renderBody();
      };
    }
  }

  _makeDraggable(dialog, handle) {
    if (!dialog || !handle) return;
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let initLeft = 0;
    let initTop = 0;

    const getPoint = (ev) => {
      if (ev.touches && ev.touches[0]) {
        return { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
      }
      return { x: ev.clientX, y: ev.clientY };
    };

    const startDrag = (e) => {
      if (e.target.closest("button")) return;
      if (e.type === "touchstart" && e.cancelable) e.preventDefault();
      dragging = true;
      const pt = getPoint(e);
      startX = pt.x;
      startY = pt.y;
      const rect = dialog.getBoundingClientRect();
      initLeft = rect.left;
      initTop = rect.top;

      const overlay = dialog.parentElement || this.modalElem;
      if (overlay) {
        overlay.style.left = `${initLeft}px`;
        overlay.style.top = `${initTop}px`;
        overlay.style.right = "auto";
        overlay.style.bottom = "auto";
      }

      const onMove = (ev) => {
        if (!dragging || !overlay) return;
        if (ev.cancelable) ev.preventDefault();
        const cur = getPoint(ev);
        const maxL = Math.max(8, window.innerWidth - rect.width - 8);
        const maxT = Math.max(8, window.innerHeight - 50);
        const nl = Math.max(8, Math.min(maxL, initLeft + (cur.x - startX)));
        const nt = Math.max(8, Math.min(maxT, initTop + (cur.y - startY)));
        overlay.style.left = `${nl}px`;
        overlay.style.top = `${nt}px`;
      };

      const onUp = () => {
        dragging = false;
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("mouseup", onUp);
        document.removeEventListener("touchmove", onMove);
        document.removeEventListener("touchend", onUp);
      };

      document.addEventListener("mousemove", onMove);
      document.addEventListener("mouseup", onUp);
      document.addEventListener("touchmove", onMove, { passive: false });
      document.addEventListener("touchend", onUp);
    };

    handle.onmousedown = startDrag;
    handle.addEventListener("touchstart", startDrag, { passive: false });
  }

  _escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  _toDMS(deg, isLat) {
    const abs = Math.abs(deg);
    const d = Math.floor(abs);
    const mFloat = (abs - d) * 60;
    const m = Math.floor(mFloat);
    const s = ((mFloat - m) * 60).toFixed(1);
    const hemi = isLat ? (deg >= 0 ? "N" : "S") : (deg >= 0 ? "E" : "O");
    return `${d}° ${m}' ${s}" ${hemi}`;
  }

  _formatArea(m2) {
    if (!isFinite(m2) || m2 <= 0) return "0 m²";
    const ha = m2 / 10000;
    if (ha >= 100) {
      return `${(m2 / 1000000).toFixed(2)} km² (${ha.toFixed(1)} ha)`;
    }
    if (m2 >= 10000) {
      return `${ha.toFixed(2)} ha (${Math.round(m2).toLocaleString("es-AR")} m²)`;
    }
    return `${Math.round(m2).toLocaleString("es-AR")} m² (${ha.toFixed(3)} ha)`;
  }

  _formatDistance(km) {
    if (!isFinite(km) || km <= 0) return "0 m";
    if (km >= 1) return `${km.toFixed(2)} km`;
    return `${Math.round(km * 1000).toLocaleString("es-AR")} m`;
  }

  _buildShareLink(lat, lng) {
    const base = `${window.location.origin}${window.location.pathname}`;
    const zoom = window.mapa ? window.mapa.getZoom() : 12;
    const active = this._getActiveLayerNames();
    const params = new URLSearchParams();
    params.set("zoom", String(zoom));
    params.set("lat", lat.toFixed(5));
    params.set("lng", lng.toFixed(5));
    if (active.length > 0) {
      params.set("layers", active.join(","));
    }
    params.set("marker", `${lat.toFixed(5)},${lng.toFixed(5)}`);
    return `${base}?${params.toString()}`;
  }

  _getActiveLayerNames() {
    if (window.activeLayersOrderInstance && typeof window.activeLayersOrderInstance.getRawActiveLayers === "function") {
      return window.activeLayersOrderInstance.getRawActiveLayers();
    }
    if (window.overlayMaps) {
      return Object.keys(window.overlayMaps);
    }
    return [];
  }

  _getLayerTitle(layerName) {
    if (window.activeLayersOrderInstance && typeof window.activeLayersOrderInstance.getLayerMeta === "function") {
      const meta = window.activeLayersOrderInstance.getLayerMeta(layerName);
      if (meta && meta.title) return meta.title;
    }
    return layerName;
  }

  _formatFieldName(key) {
    const clean = String(key || "").replace(/_/g, " ").trim();
    return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : key;
  }

  _cleanProperties(props) {
    if (!props || typeof props !== "object") return [];
    const ignored = new Set(["bbox", "the_geom", "geom", "geometry", "shape", "ogc_fid"]);
    const exceptions =
      typeof templateFeatureInfoFieldException !== "undefined" && Array.isArray(templateFeatureInfoFieldException)
        ? templateFeatureInfoFieldException
        : [];
    const out = [];
    for (const k of Object.keys(props)) {
      if (ignored.has(k.toLowerCase()) || exceptions.includes(k)) continue;
      const v = props[k];
      if (v === null || v === undefined || String(v).trim() === "") continue;
      out.push({ key: this._formatFieldName(k), value: String(v) });
    }
    return out;
  }

  _clearTempGeometries() {
    if (window.mapa) {
      if (this._pointMarker && window.mapa.hasLayer(this._pointMarker)) {
        window.mapa.removeLayer(this._pointMarker);
      }
      if (this._drawLayer && window.mapa.hasLayer(this._drawLayer)) {
        window.mapa.removeLayer(this._drawLayer);
      }
    }
    this._pointMarker = null;
    this._drawLayer = null;
  }

  // =========================================================
  // MODO PUNTO
  // =========================================================

  startPickingPoint() {
    if (!window.mapa) return;
    this.stopDrawingPolygon(true);
    this.isPickingPoint = true;
    const container = window.mapa.getContainer();
    if (container) container.classList.add("mapa-ficha-pick");
    window.mapa.on("click", this._onMapPointClick);
    window.addEventListener("keydown", this._onKeyDown);
    this.renderBody();
  }

  stopPickingPoint() {
    this.isPickingPoint = false;
    if (window.mapa) {
      const container = window.mapa.getContainer();
      if (container) container.classList.remove("mapa-ficha-pick");
      window.mapa.off("click", this._onMapPointClick);
    }
    window.removeEventListener("keydown", this._onKeyDown);
  }

  async _handleMapPointClick(e) {
    if (!this.isPickingPoint || !e || !e.latlng) return;
    this.stopPickingPoint();

    const { lat, lng } = e.latlng;
    this._clearTempGeometries();

    if (typeof L !== "undefined" && window.mapa) {
      this._pointMarker = L.marker([lat, lng]).addTo(window.mapa);
    }

    this._renderLoading("Consultando ubicación y capas activas...");

    const [geoInfo, layerResults] = await Promise.all([
      this._fetchReverseLocation(lat, lng),
      this._queryLayersAtPoint(lat, lng),
    ]);

    this._lastReport = {
      kind: "point",
      lat,
      lng,
      geoInfo,
      layerResults,
    };

    this.renderBody();
  }

  async _fetchReverseLocation(lat, lng) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const url = `https://apis.datos.gob.ar/georef/api/ubicacion?lat=${encodeURIComponent(
        lat.toFixed(6),
      )}&lon=${encodeURIComponent(lng.toFixed(6))}`;
      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!resp.ok) return null;
      const data = await resp.json();
      if (!data || !data.ubicacion) return null;
      const u = data.ubicacion;
      return {
        provincia: u.provincia && u.provincia.nombre ? u.provincia.nombre : "",
        departamento: u.departamento && u.departamento.nombre ? u.departamento.nombre : "",
        municipio: u.municipio && u.municipio.nombre ? u.municipio.nombre : "",
      };
    } catch (err) {
      return null;
    }
  }

  async _queryLayersAtPoint(lat, lng) {
    const activeNames = this._getActiveLayerNames();
    const results = [];
    if (!window.mapa || activeNames.length === 0) return results;

    const point = window.mapa.latLngToContainerPoint([lat, lng]);

    const tasks = activeNames.map(async (layerName) => {
      const title = this._getLayerTitle(layerName);
      const features = [];

      // 1. Capa WMS / WMTS en overlayMaps
      const lyr = window.overlayMaps ? window.overlayMaps[layerName] : null;
      if (lyr && lyr._source && typeof lyr._source.getFeatureInfoParams === "function") {
        const wmsFeatures = await this._queryWmsAtPoint(lyr, layerName, point);
        wmsFeatures.forEach((p) => features.push(p));
      } else {
        // 2. Capa vectorial local (KML, GeoJSON, SHP)
        const vecFeatures = this._queryLocalVectorAtPoint(layerName, lat, lng);
        vecFeatures.forEach((p) => features.push(p));
      }

      if (features.length > 0) {
        results.push({ layerName, title, features });
      }
    });

    await Promise.all(tasks);
    return results;
  }

  async _queryWmsAtPoint(lyr, layerName, point) {
    try {
      const src = lyr._source;
      const wmsLayerName = lyr._name || layerName;
      const params = src.getFeatureInfoParams(point, [wmsLayerName]);
      params.info_format = "application/json";
      params.INFO_FORMAT = "application/json";
      params.feature_count = 5;
      const url = src._url + L.Util.getParamString(params, src._url);

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);

      if (!resp.ok) return [];
      const text = await resp.text();
      const rawObjects = this._parseFeatureInfoObjects(text);
      if (rawObjects.length === 0) return [];

      return await this._formatRawFeaturesWithMeta(
        rawObjects,
        src._url,
        wmsLayerName,
        src.options ? src.options.styles : "",
      );
    } catch (err) {
      return [];
    }
  }

  _parseFeatureInfoObjects(text) {
    const trimmed = (text || "").trim();
    if (!trimmed) return [];
    const list = [];

    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        const json = JSON.parse(trimmed);
        const feats = Array.isArray(json) ? json : (json.features || []);
        feats.forEach((f) => {
          const obj = f && f.properties ? f.properties : f;
          if (obj && typeof obj === "object") list.push(obj);
        });
        return list;
      } catch (e) {}
    }

    if (trimmed.startsWith("<")) {
      try {
        const xml = new DOMParser().parseFromString(trimmed, "text/xml");
        const fieldsNodes = xml.getElementsByTagName("FIELDS");
        for (let i = 0; i < fieldsNodes.length; i++) {
          const obj = {};
          const attrs = fieldsNodes[i].attributes;
          for (let j = 0; j < attrs.length; j++) {
            obj[attrs[j].name] = attrs[j].value;
          }
          if (Object.keys(obj).length > 0) list.push(obj);
        }
      } catch (e) {}
    }

    return list;
  }

  async _formatRawFeaturesWithMeta(rawObjects, wmsUrl, wmsLayerName, style) {
    if (!Array.isArray(rawObjects) || rawObjects.length === 0) return [];

    if (typeof window.GeoNodeMetadataService !== "undefined") {
      const dummyFeatures = rawObjects.map((props) => ({ properties: props }));
      const [enriched, datasetMeta] = await Promise.all([
        typeof window.RasterLegendResolver !== "undefined"
          ? window.RasterLegendResolver.enrichFeatures(dummyFeatures, {
              wmsUrl,
              layerName: wmsLayerName,
              style,
            })
          : Promise.resolve({ features: dummyFeatures, resolvedMeta: [] }),
        window.GeoNodeMetadataService.getDatasetMeta(wmsUrl, wmsLayerName),
      ]);

      return enriched.features
        .map((f, idx) => {
          const entries = window.GeoNodeMetadataService.formatAttributeEntries(
            f.properties,
            datasetMeta,
            enriched.resolvedMeta[idx] || {},
          );
          return entries.slice(0, 8).map((e) => ({
            key: e.label,
            value: e.plainValue,
            swatchColor: e.swatchColor || "",
          }));
        })
        .filter((arr) => arr.length > 0);
    }

    return rawObjects
      .map((obj) => this._cleanProperties(obj))
      .filter((arr) => arr.length > 0);
  }

  _queryLocalVectorAtPoint(layerName, lat, lng) {
    if (typeof turf === "undefined" || !window.activeLayersOrderInstance) return [];
    const vecLayers = window.activeLayersOrderInstance._getGroupLeafletLayers(layerName) || [];
    const pt = turf.point([lng, lat]);
    const tolKm = window.mapa ? Math.max(0.05, (40000 / Math.pow(2, window.mapa.getZoom())) * 0.5) : 0.25;
    const found = [];

    vecLayers.forEach((vLyr) => {
      if (!vLyr || typeof vLyr.toGeoJSON !== "function") return;
      try {
        const gj = vLyr.toGeoJSON();
        const feats = gj.type === "FeatureCollection" ? (gj.features || []) : [gj];
        feats.forEach((f) => {
          if (!f || !f.geometry) return;
          let hit = false;
          const gType = f.geometry.type;
          if (gType === "Polygon" || gType === "MultiPolygon") {
            hit = turf.booleanPointInPolygon(pt, f);
          } else if (gType === "LineString" || gType === "MultiLineString") {
            hit = turf.pointToLineDistance(pt, f, { units: "kilometers" }) <= tolKm;
          } else if (gType === "Point") {
            hit = turf.distance(pt, f, { units: "kilometers" }) <= tolKm;
          }
          if (hit) {
            const cleaned = this._cleanProperties(f.properties);
            if (cleaned.length > 0) found.push(cleaned);
          }
        });
      } catch (e) {}
    });

    return found.slice(0, 5);
  }

  // =========================================================
  // MODO POLÍGONO / LOTE
  // =========================================================

  _getExistingPolygons() {
    const items = [];
    const pushFeatureLayer = (lyr, sourceLabel) => {
      if (!lyr || typeof lyr.toGeoJSON !== "function") return;
      if (lyr === this._drawLayer) return;
      try {
        const gj = lyr.toGeoJSON();
        if (gj && gj.type === "Feature" && gj.geometry && /Polygon/i.test(gj.geometry.type)) {
          items.push({
            id: `l_${L.stamp(lyr)}`,
            label: `${sourceLabel} (${this._formatArea(typeof turf !== "undefined" ? turf.area(gj) : 0)})`,
            geojson: gj,
          });
        } else if (gj && gj.type === "FeatureCollection" && Array.isArray(gj.features)) {
          gj.features.forEach((f, idx) => {
            if (f && f.geometry && /Polygon/i.test(f.geometry.type)) {
              const nameProp =
                (f.properties && (f.properties.nombre || f.properties.name || f.properties.Name)) ||
                `${sourceLabel} #${idx + 1}`;
              items.push({
                id: `fc_${L.stamp(lyr)}_${idx}`,
                label: `${nameProp} (${this._formatArea(typeof turf !== "undefined" ? turf.area(f) : 0)})`,
                geojson: f,
              });
            }
          });
        }
      } catch (e) {}
    };

    if (typeof drawnItems !== "undefined" && drawnItems && drawnItems._layers) {
      Object.values(drawnItems._layers).forEach((lyr) => {
        pushFeatureLayer(lyr, lyr.name || "Polígono en mapa");
      });
    }

    return items;
  }

  startDrawingPolygon() {
    if (!window.mapa || typeof L === "undefined") return;
    this.stopPickingPoint();
    this.stopDrawingPolygon(true);
    this._clearTempGeometries();

    this.isDrawingPolygon = true;
    this._drawPoints = [];
    const container = window.mapa.getContainer();
    if (container) container.classList.add("mapa-ficha-pick");

    window.mapa.on("click", this._onMapDrawClick);
    window.mapa.on("dblclick", this._onMapDrawDblClick);
    window.mapa.on("mousemove", this._onMapDrawMove);
    window.addEventListener("keydown", this._onKeyDown);

    this._showDrawHint();
    this.renderBody();
  }

  stopDrawingPolygon(discardTemp) {
    this.isDrawingPolygon = false;
    if (window.mapa) {
      const container = window.mapa.getContainer();
      if (container) container.classList.remove("mapa-ficha-pick");
      window.mapa.off("click", this._onMapDrawClick);
      window.mapa.off("dblclick", this._onMapDrawDblClick);
      window.mapa.off("mousemove", this._onMapDrawMove);

      if (discardTemp) {
        if (this._drawTempLine && window.mapa.hasLayer(this._drawTempLine)) {
          window.mapa.removeLayer(this._drawTempLine);
        }
        if (this._drawTempPoly && window.mapa.hasLayer(this._drawTempPoly)) {
          window.mapa.removeLayer(this._drawTempPoly);
        }
        this._drawMarkers.forEach((m) => {
          if (window.mapa.hasLayer(m)) window.mapa.removeLayer(m);
        });
      }
    }
    this._drawTempLine = null;
    this._drawTempPoly = null;
    this._drawMarkers = [];
    window.removeEventListener("keydown", this._onKeyDown);

    if (this._drawHintElem) {
      this._drawHintElem.remove();
      this._drawHintElem = null;
    }
  }

  _showDrawHint() {
    if (this._drawHintElem) this._drawHintElem.remove();
    const hint = document.createElement("div");
    hint.className = "ficha-draw-hint";
    hint.innerHTML = `
      <span><i class="fa-solid fa-draw-polygon"></i> Hacé clic para marcar vértices del lote</span>
      <button type="button" id="ficha-finish-draw">Cerrar lote</button>
      <button type="button" id="ficha-cancel-draw">Cancelar</button>
    `;
    document.body.appendChild(hint);
    this._drawHintElem = hint;

    const fin = document.getElementById("ficha-finish-draw");
    if (fin) fin.onclick = () => this._finishDrawingPolygon();
    const can = document.getElementById("ficha-cancel-draw");
    if (can) {
      can.onclick = () => {
        this.stopDrawingPolygon(true);
        this.renderBody();
      };
    }
  }

  _handleMapDrawClick(e) {
    if (!this.isDrawingPolygon || !e || !e.latlng || !window.mapa) return;
    this._drawPoints.push(e.latlng);
    const marker = L.circleMarker(e.latlng, {
      radius: 4,
      color: "#157DB9",
      fillColor: "#ffffff",
      fillOpacity: 1,
      weight: 2,
    }).addTo(window.mapa);
    this._drawMarkers.push(marker);
    this._redrawTempPoly(e.latlng);
  }

  _handleMapDrawMove(e) {
    if (!this.isDrawingPolygon || this._drawPoints.length === 0 || !e || !e.latlng) return;
    this._redrawTempPoly(e.latlng);
  }

  _handleMapDrawDblClick(e) {
    if (!this.isDrawingPolygon) return;
    if (e && e.originalEvent) L.DomEvent.stop(e.originalEvent);
    this._finishDrawingPolygon();
  }

  _redrawTempPoly(cursorLatLng) {
    if (!window.mapa) return;
    const pts = cursorLatLng ? [...this._drawPoints, cursorLatLng] : [...this._drawPoints];

    if (this._drawTempLine && window.mapa.hasLayer(this._drawTempLine)) {
      window.mapa.removeLayer(this._drawTempLine);
    }
    if (this._drawTempPoly && window.mapa.hasLayer(this._drawTempPoly)) {
      window.mapa.removeLayer(this._drawTempPoly);
    }

    if (pts.length >= 3) {
      this._drawTempPoly = L.polygon(pts, {
        color: "#157DB9",
        weight: 2,
        dashArray: "5,5",
        fillColor: "#157DB9",
        fillOpacity: 0.18,
      }).addTo(window.mapa);
    } else if (pts.length >= 2) {
      this._drawTempLine = L.polyline(pts, {
        color: "#157DB9",
        weight: 2,
        dashArray: "5,5",
      }).addTo(window.mapa);
    }
  }

  async _finishDrawingPolygon() {
    if (this._drawPoints.length < 3) {
      this.stopDrawingPolygon(true);
      this.renderBody();
      return;
    }

    const pts = [...this._drawPoints];
    this.stopDrawingPolygon(true);

    if (typeof L !== "undefined" && window.mapa) {
      this._drawLayer = L.polygon(pts, {
        color: "#33b560",
        weight: 2.5,
        fillColor: "#33b560",
        fillOpacity: 0.18,
      }).addTo(window.mapa);
      await this.analyzePolygon(this._drawLayer.toGeoJSON());
    }
  }

  async analyzePolygon(polyGeoJSON) {
    if (!polyGeoJSON || typeof turf === "undefined") return;

    const areaM2 = turf.area(polyGeoJSON);
    let perimKm = 0;
    try {
      const line = turf.polygonToLine(polyGeoJSON);
      perimKm = turf.length(line, { units: "kilometers" });
    } catch (e) {}

    const centroidFeat = turf.centroid(polyGeoJSON);
    const [cLng, cLat] = centroidFeat.geometry.coordinates;

    this._renderLoading("Calculando superficie y consultando capas sobre el lote...");

    const [geoInfo, layerResults] = await Promise.all([
      this._fetchReverseLocation(cLat, cLng),
      this._queryLayersInPolygon(polyGeoJSON, cLat, cLng),
    ]);

    this._lastReport = {
      kind: "polygon",
      areaM2,
      perimKm,
      lat: cLat,
      lng: cLng,
      geoInfo,
      layerResults,
    };

    this.renderBody();
  }

  async _queryLayersInPolygon(polyGeoJSON, cLat, cLng) {
    const activeNames = this._getActiveLayerNames();
    const results = [];
    if (!window.mapa || activeNames.length === 0) return results;

    const bbox = typeof turf !== "undefined" ? turf.bbox(polyGeoJSON) : null;
    const centerPt = window.mapa.latLngToContainerPoint([cLat, cLng]);

    const tasks = activeNames.map(async (layerName) => {
      const title = this._getLayerTitle(layerName);
      const features = [];
      let note = "";

      const lyr = window.overlayMaps ? window.overlayMaps[layerName] : null;
      if (lyr && lyr._source) {
        // Intentar WFS GetFeature en el BBOX del lote y filtrar exactamente con Turf
        const wfsFeatures = await this._tryWfsInPolygon(lyr, layerName, bbox, polyGeoJSON);
        if (wfsFeatures.length > 0) {
          wfsFeatures.forEach((p) => features.push(p));
        } else {
          // Fallback: GetFeatureInfo en el centroide del lote
          const centerFeatures = await this._queryWmsAtPoint(lyr, layerName, centerPt);
          if (centerFeatures.length > 0) {
            centerFeatures.forEach((p) => features.push(p));
            note = "Centro del lote";
          }
        }
      } else if (typeof turf !== "undefined" && window.activeLayersOrderInstance) {
        const vecLayers = window.activeLayersOrderInstance._getGroupLeafletLayers(layerName) || [];
        vecLayers.forEach((vLyr) => {
          if (!vLyr || typeof vLyr.toGeoJSON !== "function") return;
          try {
            const gj = vLyr.toGeoJSON();
            const feats = gj.type === "FeatureCollection" ? (gj.features || []) : [gj];
            feats.forEach((f) => {
              if (f && f.geometry && turf.booleanIntersects(f, polyGeoJSON)) {
                const cleaned = this._cleanProperties(f.properties);
                if (cleaned.length > 0) features.push(cleaned);
              }
            });
          } catch (e) {}
        });
      }

      if (features.length > 0) {
        results.push({ layerName, title, features: features.slice(0, 6), note });
      }
    });

    await Promise.all(tasks);
    return results;
  }

  async _tryWfsInPolygon(lyr, layerName, bbox, polyGeoJSON) {
    if (!bbox || !lyr._source || !lyr._source._url) return [];
    try {
      const cleanHost = lyr._source._url.split("?")[0].replace(/\/wms\/?$/i, "/wfs");
      const typeName = lyr._name || layerName;
      const wfsUrl =
        `${cleanHost}?service=WFS&version=1.0.0&request=GetFeature` +
        `&typeName=${encodeURIComponent(typeName)}` +
        `&outputFormat=application/json&srsName=EPSG:4326` +
        `&bbox=${bbox.join(",")},EPSG:4326&maxFeatures=20`;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const resp = await fetch(wfsUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (!resp.ok) return [];

      const text = await resp.text();
      if (!text.trim().startsWith("{")) return [];
      const json = JSON.parse(text);
      const feats = json && Array.isArray(json.features) ? json.features : [];
      const matchedRaw = [];

      feats.forEach((f) => {
        if (!f || !f.geometry) return;
        try {
          if (typeof turf === "undefined" || turf.booleanIntersects(f, polyGeoJSON)) {
            if (f.properties && typeof f.properties === "object") {
              matchedRaw.push(f.properties);
            }
          }
        } catch (e) {}
      });

      return await this._formatRawFeaturesWithMeta(
        matchedRaw,
        lyr._source._url,
        typeName,
        lyr._source.options ? lyr._source.options.styles : "",
      );
    } catch (e) {
      return [];
    }
  }

  _handleKeyDown(e) {
    if (e.key === "Escape") {
      if (this.isPickingPoint) {
        this.stopPickingPoint();
        this.renderBody();
      }
      if (this.isDrawingPolygon) {
        this.stopDrawingPolygon(true);
        this.renderBody();
      }
    }
  }

  _renderLoading(msg) {
    const body = document.getElementById("ficha-body");
    if (!body) return;
    body.innerHTML = `
      <div class="ficha-loading">
        <i class="fa-solid fa-spinner fa-spin" style="font-size: 20px; color: var(--primary-color, #157DB9); margin-bottom: 6px;"></i>
        <div>${this._escapeHtml(msg)}</div>
      </div>
    `;
  }

  renderBody() {
    const body = document.getElementById("ficha-body");
    if (!body) return;

    let html = "";
    const activeCount = this._getActiveLayerNames().length;

    if (this.mode === "point") {
      html += `
        <div class="ficha-action-row">
          <button type="button" class="ficha-btn-primary ${this.isPickingPoint ? "picking" : ""}" id="ficha-pick-btn">
            <i class="fa-solid fa-crosshairs"></i>
            ${this.isPickingPoint ? "Hacé clic en el mapa... (Esc cancela)" : "Elegir punto en el mapa"}
          </button>
        </div>
      `;
    } else {
      const existingPolys = this._getExistingPolygons();
      html += `
        <div class="ficha-action-row">
          <button type="button" class="ficha-btn-primary ${this.isDrawingPolygon ? "picking" : ""}" id="ficha-draw-poly-btn">
            <i class="fa-solid fa-draw-polygon"></i>
            ${this.isDrawingPolygon ? "Dibujando lote en mapa..." : "Dibujar lote / zona"}
          </button>
        </div>
      `;
      if (existingPolys.length > 0) {
        html += `
          <div>
            <select class="ficha-polygon-select" id="ficha-existing-poly">
              <option value="">-- O seleccionar polígono existente en el mapa --</option>
              ${existingPolys
                .map((p) => `<option value="${this._escapeHtml(p.id)}">${this._escapeHtml(p.label)}</option>`)
                .join("")}
            </select>
          </div>
        `;
      }
    }

    if (activeCount === 0) {
      html += `
        <div class="ficha-hint warn">
          <i class="fa-solid fa-circle-info"></i>
          No hay capas temáticas activas. Activá capas desde el <strong>Menú de Capas</strong> para que aparezcan aquí (suelos, uso del suelo, etc.).
        </div>
      `;
    }

    if (!this._lastReport) {
      html += `
        <div class="ficha-hint">
          ${
            this.mode === "point"
              ? "Presioná <strong>Elegir punto en el mapa</strong> y hacé clic sobre cualquier lugar para obtener ubicación, coordenadas, enlace directo y los datos de las capas activas."
              : "Presioná <strong>Dibujar lote / zona</strong> para trazar un polígono y calcular hectáreas, perímetro y capas que lo atraviesan."
          }
        </div>
      `;
    } else {
      html += this._renderReportHtml(this._lastReport);
    }

    body.innerHTML = html;
    this._bindBodyEvents();
  }

  _renderReportHtml(rep) {
    const shareUrl = this._buildShareLink(rep.lat, rep.lng);
    const gmapsUrl = `https://www.google.com/maps?q=${rep.lat.toFixed(6)},${rep.lng.toFixed(6)}`;
    const dmsText = `${this._toDMS(rep.lat, true)}, ${this._toDMS(rep.lng, false)}`;
    const decText = `${rep.lat.toFixed(5)}, ${rep.lng.toFixed(5)}`;

    let locRows = "";
    if (rep.geoInfo) {
      if (rep.geoInfo.provincia) {
        locRows += `<span class="ficha-kv-key">Provincia:</span><span class="ficha-kv-val">${this._escapeHtml(rep.geoInfo.provincia)}</span>`;
      }
      if (rep.geoInfo.departamento) {
        locRows += `<span class="ficha-kv-key">Depto. / Partido:</span><span class="ficha-kv-val">${this._escapeHtml(rep.geoInfo.departamento)}</span>`;
      }
      if (rep.geoInfo.municipio) {
        locRows += `<span class="ficha-kv-key">Municipio:</span><span class="ficha-kv-val">${this._escapeHtml(rep.geoInfo.municipio)}</span>`;
      }
    }

    if (rep.kind === "polygon") {
      locRows += `
        <span class="ficha-kv-key">Superficie:</span><span class="ficha-kv-val"><strong>${this._escapeHtml(this._formatArea(rep.areaM2))}</strong></span>
        <span class="ficha-kv-key">Perímetro:</span><span class="ficha-kv-val">${this._escapeHtml(this._formatDistance(rep.perimKm))}</span>
      `;
    }

    locRows += `
      <span class="ficha-kv-key">${rep.kind === "polygon" ? "Centroide (GMS):" : "Coordenadas (GMS):"}</span>
      <span class="ficha-kv-val">${this._escapeHtml(dmsText)}</span>
      <span class="ficha-kv-key">Decimal:</span>
      <span class="ficha-kv-val">${this._escapeHtml(decText)}</span>
    `;

    let html = `
      <div class="ficha-summary-card">
        <div class="ficha-card-title">
          <span><i class="fa-solid fa-map-pin"></i> ${rep.kind === "polygon" ? "Resumen del Lote" : "Ubicación del Punto"}</span>
          <button type="button" class="ficha-btn-secondary" id="ficha-copy-summary" style="padding: 3px 8px; font-size: 11px;">
            <i class="fa-solid fa-copy"></i> Copiar ficha
          </button>
        </div>
        <div class="ficha-kv-grid">${locRows}</div>
        <div class="ficha-quick-links">
          <a class="ficha-btn-secondary" href="${this._escapeHtml(gmapsUrl)}" target="_blank" rel="noopener noreferrer">
            <i class="fa-solid fa-diamond-turn-right"></i> Cómo llegar
          </a>
          <button type="button" class="ficha-btn-secondary" id="ficha-copy-link" data-url="${this._escapeHtml(shareUrl)}">
            <i class="fa-solid fa-link"></i> Copiar enlace
          </button>
        </div>
      </div>
    `;

    html += `<div class="ficha-layers-section">`;
    if (rep.layerResults && rep.layerResults.length > 0) {
      rep.layerResults.forEach((lr) => {
        html += `
          <div class="ficha-layer-card">
            <div class="ficha-layer-card-hdr">
              <span>${this._escapeHtml(lr.title)}${lr.note ? ` <small style="font-weight:400; color:#64748b;">(${this._escapeHtml(lr.note)})</small>` : ""}</span>
              <span class="ficha-layer-count">${lr.features.length}</span>
            </div>
            <div class="ficha-layer-card-body">
              ${lr.features
                .map(
                  (feat) => `
                  <div class="ficha-feature-block">
                    <div class="ficha-kv-grid">
                      ${feat
                        .map((kv) => {
                          const swatch = kv.swatchColor
                            ? `<span class="ficha-kv-swatch" style="background:${this._escapeHtml(kv.swatchColor)};"></span>`
                            : "";
                          return `<span class="ficha-kv-key">${this._escapeHtml(kv.key)}:</span><span class="ficha-kv-val">${swatch}${this._escapeHtml(kv.value)}</span>`;
                        })
                        .join("")}
                    </div>
                  </div>
                `,
                )
                .join("")}
            </div>
          </div>
        `;
      });
    } else if (this._getActiveLayerNames().length > 0) {
      html += `
        <div class="ficha-hint">
          <i class="fa-solid fa-circle-info"></i>
          Ninguna de las capas activas devolvió datos en esta ubicación.
        </div>
      `;
    }
    html += `</div>`;

    return html;
  }

  _bindBodyEvents() {
    const pickBtn = document.getElementById("ficha-pick-btn");
    if (pickBtn) {
      pickBtn.onclick = () => {
        if (this.isPickingPoint) {
          this.stopPickingPoint();
          this.renderBody();
        } else {
          this.startPickingPoint();
        }
      };
    }

    const drawBtn = document.getElementById("ficha-draw-poly-btn");
    if (drawBtn) {
      drawBtn.onclick = () => {
        if (this.isDrawingPolygon) {
          this.stopDrawingPolygon(true);
          this.renderBody();
        } else {
          this.startDrawingPolygon();
        }
      };
    }

    const existSel = document.getElementById("ficha-existing-poly");
    if (existSel) {
      existSel.onchange = async (e) => {
        const id = e.target.value;
        if (!id) return;
        const match = this._getExistingPolygons().find((p) => p.id === id);
        if (match) {
          this._clearTempGeometries();
          await this.analyzePolygon(match.geojson);
        }
      };
    }

    const copyLinkBtn = document.getElementById("ficha-copy-link");
    if (copyLinkBtn) {
      copyLinkBtn.onclick = () => {
        const url = copyLinkBtn.getAttribute("data-url") || "";
        this._copyText(url, copyLinkBtn, '<i class="fa-solid fa-check"></i> Enlace copiado');
      };
    }

    const copySummaryBtn = document.getElementById("ficha-copy-summary");
    if (copySummaryBtn && this._lastReport) {
      copySummaryBtn.onclick = () => {
        const txt = this._buildPlainSummary(this._lastReport);
        this._copyText(txt, copySummaryBtn, '<i class="fa-solid fa-check"></i> Copiado');
      };
    }
  }

  _buildPlainSummary(rep) {
    const lines = ["INTA Digital GEO - Ficha Rápida"];
    if (rep.geoInfo) {
      const parts = [rep.geoInfo.municipio, rep.geoInfo.departamento, rep.geoInfo.provincia].filter(Boolean);
      if (parts.length > 0) lines.push(`Ubicación: ${parts.join(", ")}`);
    }
    if (rep.kind === "polygon") {
      lines.push(`Superficie: ${this._formatArea(rep.areaM2)}`);
      lines.push(`Perímetro: ${this._formatDistance(rep.perimKm)}`);
    }
    lines.push(`Coordenadas: ${rep.lat.toFixed(5)}, ${rep.lng.toFixed(5)}`);
    lines.push(`Enlace: ${this._buildShareLink(rep.lat, rep.lng)}`);

    if (rep.layerResults && rep.layerResults.length > 0) {
      lines.push("");
      rep.layerResults.forEach((lr) => {
        lines.push(`[${lr.title}]`);
        lr.features.forEach((feat, i) => {
          const kvText = feat.map((kv) => `${kv.key}: ${kv.value}`).join(" | ");
          lines.push(`  ${i + 1}. ${kvText}`);
        });
      });
    }
    return lines.join("\n");
  }

  _copyText(text, btn, doneHtml) {
    if (!navigator.clipboard || !text) return;
    navigator.clipboard.writeText(text).then(() => {
      const prev = btn.innerHTML;
      btn.innerHTML = doneHtml;
      setTimeout(() => {
        btn.innerHTML = prev;
      }, 1800);
    }).catch(() => {});
  }
}

class ShareTool {
  constructor(hub) {
    this.hub = hub || null;
    this.modalElem = null;
    this.dialogElem = null;
    this.isMinimized = false;
    this.includeMarker = true;
    this.includeLayers = true;
    this.pointLabel = "";
    this.markerLat = null;
    this.markerLng = null;
    this.isPickingPoint = false;
    this._previewMarker = null;

    this._onPickClick = this._handlePickClick.bind(this);
    this._onMapChange = this._refreshView.bind(this);
    this._onKeyDown = this._handleKeyDown.bind(this);
  }

  isOpen() {
    return Boolean(this.modalElem);
  }

  open() {
    if (this.modalElem) {
      if (this.isMinimized) this.toggleMinimize();
      return;
    }

    if (window.mapa && (this.markerLat === null || this.markerLng === null)) {
      const c = window.mapa.getCenter();
      this.markerLat = c.lat;
      this.markerLng = c.lng;
    }

    const overlay = document.createElement("div");
    overlay.id = "share-overlay";
    overlay.innerHTML = `
      <div class="ficha-dialog" id="share-dialog" role="dialog" aria-label="Compartir mapa o punto">
        <div class="ficha-header" id="share-header">
          <h3><i class="fa-solid fa-share-nodes"></i> Compartir mapa / punto</h3>
          <div class="ficha-header-actions">
            <button type="button" class="ficha-hdr-btn" id="share-min-btn" title="Minimizar / Expandir">
              <i class="fa-solid fa-minus"></i>
            </button>
            <button type="button" class="ficha-hdr-btn" id="share-close-btn" title="Cerrar">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        <div class="ficha-body" id="share-body"></div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.modalElem = overlay;
    this.dialogElem = document.getElementById("share-dialog");
    this.isMinimized = false;

    if (this.hub && this.hub.quickReport) {
      this.hub.quickReport._makeDraggable(this.dialogElem, document.getElementById("share-header"));
    }

    const closeBtn = document.getElementById("share-close-btn");
    if (closeBtn) closeBtn.onclick = () => this.close();
    const minBtn = document.getElementById("share-min-btn");
    if (minBtn) minBtn.onclick = () => this.toggleMinimize();

    if (window.mapa && typeof window.mapa.on === "function") {
      window.mapa.on("moveend zoomend layeradd layerremove", this._onMapChange);
    }

    this._syncPreviewMarker();
    this.renderBody();
    if (this.hub) this.hub.syncButtonState();
  }

  close() {
    this.stopPickingPoint();
    this._clearPreviewMarker();
    if (window.mapa && typeof window.mapa.off === "function") {
      window.mapa.off("moveend zoomend layeradd layerremove", this._onMapChange);
    }
    if (this.modalElem) {
      this.modalElem.remove();
      this.modalElem = null;
      this.dialogElem = null;
    }
    if (this.hub) this.hub.syncButtonState();
  }

  toggleMinimize() {
    if (!this.dialogElem) return;
    this.isMinimized = !this.isMinimized;
    this.dialogElem.classList.toggle("minimized", this.isMinimized);
    const minBtn = document.getElementById("share-min-btn");
    if (minBtn) {
      minBtn.innerHTML = this.isMinimized
        ? '<i class="fa-solid fa-plus"></i>'
        : '<i class="fa-solid fa-minus"></i>';
    }
  }

  _escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  _getCurrentLayersList() {
    const gm = typeof gestorMenu !== "undefined" ? gestorMenu : window.gestorMenu;
    if (gm && typeof gm.getActiveLayers === "function") {
      return gm.getActiveLayers().filter(Boolean);
    }
    if (window.activeLayersOrderInstance && typeof window.activeLayersOrderInstance.getRawActiveLayers === "function") {
      return window.activeLayersOrderInstance.getRawActiveLayers();
    }
    return [];
  }

  buildShareUrl() {
    const base = `${window.location.origin}${window.location.pathname}`;
    const zoom = window.mapa ? window.mapa.getZoom() : 4;
    const center = window.mapa ? window.mapa.getCenter() : { lat: -40, lng: -59 };
    const lat = this.includeMarker && this.markerLat !== null ? this.markerLat : center.lat;
    const lng = this.includeMarker && this.markerLng !== null ? this.markerLng : center.lng;

    const parts = [
      `zoom=${encodeURIComponent(String(zoom))}`,
      `lat=${encodeURIComponent(lat.toFixed(5))}`,
      `lng=${encodeURIComponent(lng.toFixed(5))}`,
    ];

    if (this.includeLayers) {
      const layers = this._getCurrentLayersList();
      if (layers.length > 0) {
        parts.push(`layers=${layers.map((l) => encodeURIComponent(l)).join(",")}`);
      }
    }

    if (this.includeMarker && this.markerLat !== null && this.markerLng !== null) {
      parts.push(`marker=${this.markerLat.toFixed(5)},${this.markerLng.toFixed(5)}`);
      const cleanLabel = (this.pointLabel || "").trim().slice(0, 80);
      if (cleanLabel) {
        parts.push(`label=${encodeURIComponent(cleanLabel)}`);
      }
    }

    return `${base}?${parts.join("&")}`;
  }

  _syncPreviewMarker() {
    this._clearPreviewMarker();
    if (!this.isOpen() || !this.includeMarker || !window.mapa || typeof L === "undefined") return;
    if (this.markerLat === null || this.markerLng === null) return;

    this._previewMarker = L.marker([this.markerLat, this.markerLng]).addTo(window.mapa);
    const lbl = (this.pointLabel || "").trim();
    if (lbl) {
      const box = document.createElement("div");
      box.style.fontWeight = "600";
      box.textContent = lbl;
      this._previewMarker.bindPopup(box);
    }
  }

  _clearPreviewMarker() {
    if (window.mapa && this._previewMarker && window.mapa.hasLayer(this._previewMarker)) {
      window.mapa.removeLayer(this._previewMarker);
    }
    this._previewMarker = null;
  }

  startPickingPoint() {
    if (!window.mapa) return;
    this.isPickingPoint = true;
    const c = window.mapa.getContainer();
    if (c) c.classList.add("mapa-ficha-pick");
    window.mapa.on("click", this._onPickClick);
    window.addEventListener("keydown", this._onKeyDown);
    this.renderBody();
  }

  stopPickingPoint() {
    this.isPickingPoint = false;
    if (window.mapa) {
      const c = window.mapa.getContainer();
      if (c) c.classList.remove("mapa-ficha-pick");
      window.mapa.off("click", this._onPickClick);
    }
    window.removeEventListener("keydown", this._onKeyDown);
  }

  _handlePickClick(e) {
    if (!this.isPickingPoint || !e || !e.latlng) return;
    this.stopPickingPoint();
    this.includeMarker = true;
    this.markerLat = e.latlng.lat;
    this.markerLng = e.latlng.lng;
    this._syncPreviewMarker();
    this.renderBody();
  }

  _handleKeyDown(e) {
    if (e.key === "Escape" && this.isPickingPoint) {
      this.stopPickingPoint();
      this.renderBody();
    }
  }

  _refreshView() {
    if (!this.isOpen()) return;
    const urlInput = document.getElementById("share-url-input");
    const waLink = document.getElementById("share-wa-btn");
    const url = this.buildShareUrl();
    if (urlInput) urlInput.value = url;
    if (waLink) waLink.href = this._buildWhatsAppUrl(url);
    this._renderQrCanvas(url);
  }

  _buildWhatsAppUrl(shareUrl) {
    const cleanLabel = (this.pointLabel || "").trim();
    const intro = cleanLabel
      ? `Mirá "${cleanLabel}" en INTA Digital GEO:`
      : "Te comparto esta ubicación en INTA Digital GEO:";
    return `https://wa.me/?text=${encodeURIComponent(`${intro} ${shareUrl}`)}`;
  }

  _renderQrCanvas(url) {
    const canvas = document.getElementById("share-qr-canvas");
    const errEl = document.getElementById("share-qr-error");
    const dlBtn = document.getElementById("share-qr-download");
    if (!canvas) return;

    if (typeof window.IdGeoQR === "undefined") {
      if (errEl) {
        errEl.style.display = "block";
        errEl.textContent = "Módulo QR no disponible.";
      }
      canvas.style.display = "none";
      if (dlBtn) dlBtn.style.display = "none";
      return;
    }

    try {
      window.IdGeoQR.renderToCanvas(canvas, url, 210);
      canvas.style.display = "block";
      if (errEl) errEl.style.display = "none";
      if (dlBtn) dlBtn.style.display = "inline-flex";
    } catch (e) {
      canvas.style.display = "none";
      if (dlBtn) dlBtn.style.display = "none";
      if (errEl) {
        errEl.style.display = "block";
        errEl.textContent = "El enlace supera el límite del QR; desactivá capas o usá Copiar enlace.";
      }
    }
  }

  renderBody() {
    const body = document.getElementById("share-body");
    if (!body) return;

    const url = this.buildShareUrl();
    const waUrl = this._buildWhatsAppUrl(url);
    const hasCoords = this.markerLat !== null && this.markerLng !== null;
    const coordsText = hasCoords ? `${this.markerLat.toFixed(5)}, ${this.markerLng.toFixed(5)}` : "Sin definir";
    const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

    body.innerHTML = `
      <div class="share-field">
        <label class="share-check-row">
          <input type="checkbox" id="share-chk-marker" ${this.includeMarker ? "checked" : ""} />
          <span>Incluir marcador de punto</span>
        </label>
        ${
          this.includeMarker
            ? `
          <div class="share-coords-badge">
            <span><i class="fa-solid fa-location-dot"></i> ${this._escapeHtml(coordsText)}</span>
            <span style="display:flex; gap:4px;">
              <button type="button" class="ficha-btn-secondary" id="share-pick-btn" style="padding:3px 7px; font-size:11px;">
                <i class="fa-solid fa-crosshairs"></i> ${this.isPickingPoint ? "Clic en mapa..." : "Elegir"}
              </button>
              <button type="button" class="ficha-btn-secondary" id="share-center-btn" style="padding:3px 7px; font-size:11px;" title="Usar centro actual del mapa">
                Centro
              </button>
            </span>
          </div>
          <input type="text" class="share-input" id="share-label-input" maxlength="80" placeholder="Nota o título opcional (ej: Lote 4 - Acceso)" value="${this._escapeHtml(this.pointLabel)}" />
        `
            : ""
        }
      </div>

      <div class="share-field">
        <label class="share-check-row">
          <input type="checkbox" id="share-chk-layers" ${this.includeLayers ? "checked" : ""} />
          <span>Incluir mapa base y capas activas</span>
        </label>
      </div>

      <div class="share-field">
        <span class="ficha-kv-key">Enlace para compartir</span>
        <div class="share-url-row">
          <input type="text" class="share-url-input" id="share-url-input" readonly value="${this._escapeHtml(url)}" />
          <button type="button" class="ficha-btn-primary" id="share-copy-btn" style="flex:0 0 auto; padding:7px 11px;">
            <i class="fa-solid fa-copy"></i> Copiar
          </button>
        </div>
      </div>

      <div class="share-channels-grid">
        <a class="share-btn-whatsapp" id="share-wa-btn" href="${this._escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer">
          <i class="fa-brands fa-whatsapp"></i> Enviar por WhatsApp
        </a>
        ${
          canNativeShare
            ? `<button type="button" class="ficha-btn-secondary" id="share-native-btn"><i class="fa-solid fa-arrow-up-from-bracket"></i> Compartir...</button>`
            : `<button type="button" class="ficha-btn-secondary" id="share-qr-download"><i class="fa-solid fa-download"></i> Descargar QR</button>`
        }
      </div>

      <div class="share-qr-box">
        <canvas class="share-qr-canvas" id="share-qr-canvas" width="210" height="210"></canvas>
        <div id="share-qr-error" class="ficha-hint warn" style="display:none; width:100%;"></div>
        <div class="share-qr-caption">Escaneá este QR desde un celular para abrir el mapa directamente.</div>
        ${
          canNativeShare
            ? `<button type="button" class="ficha-btn-secondary" id="share-qr-download"><i class="fa-solid fa-download"></i> Descargar QR (PNG)</button>`
            : ""
        }
      </div>
    `;

    this._bindBodyEvents();
    this._renderQrCanvas(url);
  }

  _bindBodyEvents() {
    const chkMarker = document.getElementById("share-chk-marker");
    if (chkMarker) {
      chkMarker.onchange = (e) => {
        this.includeMarker = Boolean(e.target.checked);
        if (this.includeMarker && window.mapa && (this.markerLat === null || this.markerLng === null)) {
          const c = window.mapa.getCenter();
          this.markerLat = c.lat;
          this.markerLng = c.lng;
        }
        if (!this.includeMarker) this.stopPickingPoint();
        this._syncPreviewMarker();
        this.renderBody();
      };
    }

    const chkLayers = document.getElementById("share-chk-layers");
    if (chkLayers) {
      chkLayers.onchange = (e) => {
        this.includeLayers = Boolean(e.target.checked);
        this._refreshView();
      };
    }

    const labelInput = document.getElementById("share-label-input");
    if (labelInput) {
      labelInput.oninput = (e) => {
        this.pointLabel = e.target.value || "";
        this._refreshView();
        if (this._previewMarker) {
          const lbl = this.pointLabel.trim();
          if (lbl) {
            const box = document.createElement("div");
            box.style.fontWeight = "600";
            box.textContent = lbl;
            this._previewMarker.bindPopup(box);
          } else {
            this._previewMarker.unbindPopup();
          }
        }
      };
    }

    const pickBtn = document.getElementById("share-pick-btn");
    if (pickBtn) {
      pickBtn.onclick = () => {
        if (this.isPickingPoint) {
          this.stopPickingPoint();
          this.renderBody();
        } else {
          this.startPickingPoint();
        }
      };
    }

    const centerBtn = document.getElementById("share-center-btn");
    if (centerBtn) {
      centerBtn.onclick = () => {
        if (!window.mapa) return;
        const c = window.mapa.getCenter();
        this.markerLat = c.lat;
        this.markerLng = c.lng;
        this._syncPreviewMarker();
        this.renderBody();
      };
    }

    const urlInput = document.getElementById("share-url-input");
    if (urlInput) {
      urlInput.onclick = () => urlInput.select();
    }

    const copyBtn = document.getElementById("share-copy-btn");
    if (copyBtn) {
      copyBtn.onclick = () => {
        const currentUrl = this.buildShareUrl();
        if (this.hub && this.hub.quickReport) {
          this.hub.quickReport._copyText(currentUrl, copyBtn, '<i class="fa-solid fa-check"></i> Copiado');
        }
      };
    }

    const dlBtn = document.getElementById("share-qr-download");
    if (dlBtn) {
      dlBtn.onclick = () => {
        const canvas = document.getElementById("share-qr-canvas");
        if (!canvas) return;
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = "mapa-idgeo-qr.png";
        a.click();
      };
    }

    const nativeBtn = document.getElementById("share-native-btn");
    if (nativeBtn && typeof navigator.share === "function") {
      nativeBtn.onclick = () => {
        const title = (this.pointLabel || "").trim() || "INTA Digital GEO";
        navigator.share({
          title,
          text: `Ubicación en ${title}`,
          url: this.buildShareUrl(),
        }).catch(() => {});
      };
    }
  }
}

class FieldMeasureTool {
  constructor(hub) {
    this.hub = hub || null;
    this.modalElem = null;
    this.dialogElem = null;
    this.isMinimized = false;
    this.mode = "area"; // "area" | "distance"
    this.isTapActive = true;
    this.points = []; // Array<{ lat, lng }>
    this.gpsMessage = "";

    this._shapeLayer = null;
    this._vertexMarkers = [];
    this._onMapTap = this._handleMapTap.bind(this);
  }

  isOpen() {
    return Boolean(this.modalElem);
  }

  open() {
    if (this.modalElem) {
      if (this.isMinimized) this.toggleMinimize();
      return;
    }

    const overlay = document.createElement("div");
    overlay.id = "field-measure-overlay";
    overlay.innerHTML = `
      <div class="ficha-dialog" id="field-measure-dialog" role="dialog" aria-label="Medir en campo">
        <div class="ficha-header" id="fm-header">
          <h3><i class="fa-solid fa-ruler-combined"></i> Medir en Campo</h3>
          <div class="ficha-header-actions">
            <button type="button" class="ficha-hdr-btn" id="fm-min-btn" title="Minimizar / Expandir">
              <i class="fa-solid fa-minus"></i>
            </button>
            <button type="button" class="ficha-hdr-btn" id="fm-close-btn" title="Cerrar">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        <div class="ficha-tabs">
          <button type="button" class="ficha-tab-btn ${this.mode === "area" ? "active" : ""}" id="fm-tab-area">
            <i class="fa-solid fa-draw-polygon"></i> Área (Hectáreas)
          </button>
          <button type="button" class="ficha-tab-btn ${this.mode === "distance" ? "active" : ""}" id="fm-tab-dist">
            <i class="fa-solid fa-route"></i> Distancia
          </button>
        </div>
        <div class="ficha-body" id="fm-body"></div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.modalElem = overlay;
    this.dialogElem = document.getElementById("field-measure-dialog");
    this.isMinimized = false;
    this.isTapActive = true;

    if (this.hub && this.hub.quickReport) {
      this.hub.quickReport._makeDraggable(this.dialogElem, document.getElementById("fm-header"));
    }

    this._bindChrome();
    this._syncMapListener();
    this._redraw();
    this.renderBody();

    if (this.hub) this.hub.syncButtonState();
  }

  close() {
    this.isTapActive = false;
    this._syncMapListener();
    this._clearLayers();
    this.points = [];
    this.gpsMessage = "";

    if (this.modalElem) {
      this.modalElem.remove();
      this.modalElem = null;
      this.dialogElem = null;
    }
    if (this.hub) this.hub.syncButtonState();
  }

  toggleMinimize() {
    if (!this.dialogElem) return;
    this.isMinimized = !this.isMinimized;
    this.dialogElem.classList.toggle("minimized", this.isMinimized);
    const minBtn = document.getElementById("fm-min-btn");
    if (minBtn) {
      minBtn.innerHTML = this.isMinimized
        ? '<i class="fa-solid fa-plus"></i>'
        : '<i class="fa-solid fa-minus"></i>';
    }
  }

  _bindChrome() {
    const closeBtn = document.getElementById("fm-close-btn");
    if (closeBtn) closeBtn.onclick = () => this.close();

    const minBtn = document.getElementById("fm-min-btn");
    if (minBtn) minBtn.onclick = () => this.toggleMinimize();

    const tabArea = document.getElementById("fm-tab-area");
    const tabDist = document.getElementById("fm-tab-dist");

    if (tabArea) {
      tabArea.onclick = () => {
        if (this.mode === "area") return;
        this.mode = "area";
        tabArea.classList.add("active");
        if (tabDist) tabDist.classList.remove("active");
        this._redraw();
        this.renderBody();
      };
    }

    if (tabDist) {
      tabDist.onclick = () => {
        if (this.mode === "distance") return;
        this.mode = "distance";
        tabDist.classList.add("active");
        if (tabArea) tabArea.classList.remove("active");
        this._redraw();
        this.renderBody();
      };
    }
  }

  _syncMapListener() {
    if (!window.mapa) return;
    const c = window.mapa.getContainer();
    window.mapa.off("click", this._onMapTap);
    if (this.isOpen() && this.isTapActive) {
      window.mapa.on("click", this._onMapTap);
      if (c) c.classList.add("mapa-ficha-pick");
    } else if (c) {
      c.classList.remove("mapa-ficha-pick");
    }
  }

  _handleMapTap(e) {
    if (!this.isOpen() || !this.isTapActive || !e || !e.latlng) return;
    this.points.push({ lat: e.latlng.lat, lng: e.latlng.lng });
    this._redraw();
    this.renderBody();
  }

  addGpsPoint() {
    if (!navigator.geolocation) {
      this.gpsMessage = "Tu navegador no soporta geolocalización GPS.";
      this.renderBody();
      return;
    }

    this.gpsMessage = "Obteniendo ubicación GPS...";
    this.renderBody();

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = Math.round(pos.coords.accuracy || 0);
        this.points.push({ lat, lng });
        this.gpsMessage = `Punto GPS agregado (±${acc} m de precisión).`;
        if (window.mapa) {
          window.mapa.panTo([lat, lng]);
        }
        this._redraw();
        this.renderBody();
      },
      (err) => {
        this.gpsMessage =
          err && err.code === 1
            ? "Permiso de ubicación denegado."
            : "No se pudo obtener la ubicación GPS.";
        this.renderBody();
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }

  undoPoint() {
    if (this.points.length === 0) return;
    this.points.pop();
    this._redraw();
    this.renderBody();
  }

  clearPoints() {
    this.points = [];
    this.gpsMessage = "";
    this._clearLayers();
    this.renderBody();
  }

  _clearLayers() {
    if (window.mapa) {
      if (this._shapeLayer && window.mapa.hasLayer(this._shapeLayer)) {
        window.mapa.removeLayer(this._shapeLayer);
      }
      this._vertexMarkers.forEach((m) => {
        if (window.mapa.hasLayer(m)) window.mapa.removeLayer(m);
      });
    }
    this._shapeLayer = null;
    this._vertexMarkers = [];
  }

  _redraw() {
    this._clearLayers();
    if (!window.mapa || typeof L === "undefined" || this.points.length === 0) return;

    const latlngs = this.points.map((p) => [p.lat, p.lng]);

    if (this.mode === "area" && latlngs.length >= 3) {
      this._shapeLayer = L.polygon(latlngs, {
        color: "#157DB9",
        weight: 2.5,
        fillColor: "#33b560",
        fillOpacity: 0.25,
      }).addTo(window.mapa);
    } else if (latlngs.length >= 2) {
      this._shapeLayer = L.polyline(latlngs, {
        color: "#157DB9",
        weight: 3,
      }).addTo(window.mapa);
    }

    latlngs.forEach((ll, idx) => {
      const m = L.circleMarker(ll, {
        radius: 6,
        color: "#157DB9",
        fillColor: idx === 0 ? "#33b560" : "#ffffff",
        fillOpacity: 1,
        weight: 2.5,
      }).addTo(window.mapa);
      this._vertexMarkers.push(m);
    });
  }

  _computeMetrics() {
    const n = this.points.length;
    let lengthKm = 0;
    let areaM2 = 0;
    let perimeterKm = 0;

    if (typeof turf !== "undefined") {
      if (n >= 2) {
        const lineCoords = this.points.map((p) => [p.lng, p.lat]);
        lengthKm = turf.length(turf.lineString(lineCoords), { units: "kilometers" });
      }
      if (this.mode === "area" && n >= 3) {
        const ring = this.points.map((p) => [p.lng, p.lat]);
        ring.push(ring[0]);
        const poly = turf.polygon([ring]);
        areaM2 = turf.area(poly);
        perimeterKm = turf.length(turf.lineString(ring), { units: "kilometers" });
      }
    }

    return { n, lengthKm, areaM2, perimeterKm };
  }

  _formatDist(km) {
    if (!isFinite(km) || km <= 0) return "0 m";
    return km >= 1 ? `${km.toFixed(2)} km` : `${Math.round(km * 1000).toLocaleString("es-AR")} m`;
  }

  renderBody() {
    const body = document.getElementById("fm-body");
    if (!body) return;

    const m = this._computeMetrics();
    let mainMetric = "";
    let subMetrics = "";

    if (this.mode === "area") {
      if (m.n < 3) {
        mainMetric = "0,00 ha";
        subMetrics = `<span>Marcá al menos 3 puntos (llevás ${m.n})</span>`;
      } else {
        const ha = m.areaM2 / 10000;
        const km2 = m.areaM2 / 1000000;
        mainMetric = `${ha.toFixed(2)} ha`;
        subMetrics = `
          <span><strong>Sup.:</strong> ${Math.round(m.areaM2).toLocaleString("es-AR")} m² (${km2.toFixed(3)} km²)</span>
          <span><strong>Perímetro:</strong> ${this._formatDist(m.perimeterKm)}</span>
          <span><strong>Puntos:</strong> ${m.n}</span>
        `;
      }
    } else {
      if (m.n < 2) {
        mainMetric = "0 m";
        subMetrics = `<span>Marcá al menos 2 puntos (llevás ${m.n})</span>`;
      } else {
        mainMetric = this._formatDist(m.lengthKm);
        subMetrics = `
          <span><strong>Metros:</strong> ${Math.round(m.lengthKm * 1000).toLocaleString("es-AR")} m</span>
          <span><strong>Puntos:</strong> ${m.n}</span>
        `;
      }
    }

    body.innerHTML = `
      <div class="fm-metrics-box">
        <div class="fm-main-metric">${mainMetric}</div>
        <div class="fm-sub-metrics">${subMetrics}</div>
      </div>

      <div class="fm-btn-grid">
        <button type="button" class="fm-touch-btn ${this.isTapActive ? "active-tap" : "primary"}" id="fm-tap-toggle">
          <i class="fa-solid fa-hand-pointer"></i>
          ${this.isTapActive ? "Tocando mapa..." : "Tocar mapa"}
        </button>
        <button type="button" class="fm-touch-btn gps" id="fm-gps-btn" title="Agregar punto con la ubicación GPS actual">
          <i class="fa-solid fa-location-crosshairs"></i> Usar mi GPS
        </button>
        <button type="button" class="fm-touch-btn" id="fm-undo-btn" ${m.n === 0 ? "disabled" : ""}>
          <i class="fa-solid fa-rotate-left"></i> Deshacer
        </button>
        <button type="button" class="fm-touch-btn" id="fm-clear-btn" ${m.n === 0 ? "disabled" : ""}>
          <i class="fa-solid fa-trash-can"></i> Limpiar
        </button>
      </div>

      ${
        this.gpsMessage
          ? `<div class="fm-gps-status"><i class="fa-solid fa-satellite-dish"></i> ${this._escapeHtml(this.gpsMessage)}</div>`
          : ""
      }

      <div class="ficha-action-row">
        <button type="button" class="ficha-btn-secondary" id="fm-copy-btn" style="flex:1;" ${
          (this.mode === "area" && m.n < 3) || (this.mode === "distance" && m.n < 2) ? "disabled" : ""
        }>
          <i class="fa-solid fa-copy"></i> Copiar resultado
        </button>
      </div>

      <div class="ficha-hint">
        Tocá directamente sobre el mapa para marcar vértices, o caminá el lote agregando puntos con <strong>Usar mi GPS</strong>.
      </div>
    `;

    this._bindBodyEvents(m);
  }

  _escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  _bindBodyEvents(m) {
    const tapBtn = document.getElementById("fm-tap-toggle");
    if (tapBtn) {
      tapBtn.onclick = () => {
        this.isTapActive = !this.isTapActive;
        this._syncMapListener();
        this.renderBody();
      };
    }

    const gpsBtn = document.getElementById("fm-gps-btn");
    if (gpsBtn) gpsBtn.onclick = () => this.addGpsPoint();

    const undoBtn = document.getElementById("fm-undo-btn");
    if (undoBtn) undoBtn.onclick = () => this.undoPoint();

    const clearBtn = document.getElementById("fm-clear-btn");
    if (clearBtn) clearBtn.onclick = () => this.clearPoints();

    const copyBtn = document.getElementById("fm-copy-btn");
    if (copyBtn) {
      copyBtn.onclick = () => {
        const lines = ["INTA Digital GEO - Medición en Campo"];
        if (this.mode === "area") {
          lines.push(`Superficie: ${(m.areaM2 / 10000).toFixed(2)} ha (${Math.round(m.areaM2).toLocaleString("es-AR")} m²)`);
          lines.push(`Perímetro: ${this._formatDist(m.perimeterKm)}`);
        } else {
          lines.push(`Distancia: ${this._formatDist(m.lengthKm)} (${Math.round(m.lengthKm * 1000)} m)`);
        }
        lines.push(`Puntos: ${m.n}`);
        if (this.hub && this.hub.quickReport) {
          this.hub.quickReport._copyText(lines.join("\n"), copyBtn, '<i class="fa-solid fa-check"></i> Copiado');
        }
      };
    }
  }
}

class SavedPlacesTool {
  constructor(hub) {
    this.hub = hub || null;
    this.storageKey = "idgeo_saved_places_v1";
    this.modalElem = null;
    this.dialogElem = null;
    this.isMinimized = false;
    this.filterText = "";
    this.editingId = null;
  }

  isOpen() {
    return Boolean(this.modalElem);
  }

  _loadPlaces() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  _savePlaces(list) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(list));
    } catch (e) {
      console.warn("No se pudieron guardar lugares en localStorage:", e);
    }
  }

  open() {
    if (this.modalElem) {
      if (this.isMinimized) this.toggleMinimize();
      this.renderBody();
      return;
    }

    const overlay = document.createElement("div");
    overlay.id = "saved-places-overlay";
    overlay.innerHTML = `
      <div class="ficha-dialog" id="saved-places-dialog" role="dialog" aria-label="Mis lugares guardados">
        <div class="ficha-header" id="sp-header">
          <h3><i class="fa-solid fa-star"></i> Mis Lugares Guardados</h3>
          <div class="ficha-header-actions">
            <button type="button" class="ficha-hdr-btn" id="sp-min-btn" title="Minimizar / Expandir">
              <i class="fa-solid fa-minus"></i>
            </button>
            <button type="button" class="ficha-hdr-btn" id="sp-close-btn" title="Cerrar">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        <div class="ficha-body" id="sp-body"></div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.modalElem = overlay;
    this.dialogElem = document.getElementById("saved-places-dialog");
    this.isMinimized = false;

    if (this.hub && this.hub.quickReport) {
      this.hub.quickReport._makeDraggable(this.dialogElem, document.getElementById("sp-header"));
    }

    const closeBtn = document.getElementById("sp-close-btn");
    if (closeBtn) closeBtn.onclick = () => this.close();
    const minBtn = document.getElementById("sp-min-btn");
    if (minBtn) minBtn.onclick = () => this.toggleMinimize();

    this.renderBody();
    if (this.hub) this.hub.syncButtonState();
  }

  close() {
    this.editingId = null;
    if (this.modalElem) {
      this.modalElem.remove();
      this.modalElem = null;
      this.dialogElem = null;
    }
    if (this.hub) this.hub.syncButtonState();
  }

  toggleMinimize() {
    if (!this.dialogElem) return;
    this.isMinimized = !this.isMinimized;
    this.dialogElem.classList.toggle("minimized", this.isMinimized);
    const minBtn = document.getElementById("sp-min-btn");
    if (minBtn) {
      minBtn.innerHTML = this.isMinimized
        ? '<i class="fa-solid fa-plus"></i>'
        : '<i class="fa-solid fa-minus"></i>';
    }
  }

  _escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  _getGestorMenu() {
    return typeof gestorMenu !== "undefined" ? gestorMenu : (window.gestorMenu || null);
  }

  _getAppConfig() {
    return typeof app !== "undefined" ? app : (window.app || null);
  }

  _normalizeBasemapKey(val) {
    if (!val) return "";
    if (typeof val === "string") return val;
    if (typeof val === "object") {
      return val.nombre || val.name || "";
    }
    return "";
  }

  _getCurrentBasemap() {
    const gm = this._getGestorMenu();
    if (gm) {
      if (typeof gm.getActiveBasemap === "function") {
        const bm = this._normalizeBasemapKey(gm.getActiveBasemap());
        if (bm) return bm;
      }
      if (gm.lastBaseMapSelected) {
        const bm = this._normalizeBasemapKey(gm.lastBaseMapSelected);
        if (bm) return bm;
      }
    }
    const sel = typeof selectedBasemap !== "undefined" ? selectedBasemap : window.selectedBasemap;
    return this._normalizeBasemapKey(sel);
  }

  _getActiveLayers() {
    if (window.activeLayersOrderInstance && typeof window.activeLayersOrderInstance.getRawActiveLayers === "function") {
      return window.activeLayersOrderInstance.getRawActiveLayers();
    }
    if (window.overlayMaps) {
      return Object.keys(window.overlayMaps);
    }
    return [];
  }

  _getBasemapTitle(rawKey) {
    const key = this._normalizeBasemapKey(rawKey);
    if (!key) {
      if (rawKey && typeof rawKey === "object" && rawKey.titulo) return rawKey.titulo;
      return "";
    }
    const appObj = this._getAppConfig();
    if (appObj && Array.isArray(appObj.items)) {
      const bmGroup = appObj.items.find((it) => it && it.type === "basemap" && Array.isArray(it.capas));
      if (bmGroup) {
        const match = bmGroup.capas.find((c) => c && c.nombre === key);
        if (match && match.titulo) return match.titulo;
      }
    }
    return key;
  }

  _resolveLayerId(gm, layerName) {
    if (!gm || !layerName) return null;
    if (typeof gm.getLayerIdByName === "function") {
      const direct = gm.getLayerIdByName(layerName);
      if (direct) return direct;
    }
    // Búsqueda flexible en itemsComposite por nombre, capa.nombre o sin prefijo de workspace
    const shortTarget = layerName.includes(":") ? layerName.split(":")[1] : layerName;
    if (gm.items) {
      for (const sec in gm.items) {
        const group = gm.items[sec];
        if (!group || !group.itemsComposite) continue;
        for (const k in group.itemsComposite) {
          const it = group.itemsComposite[k];
          if (!it) continue;
          const cname = (it.capa && it.capa.nombre) || "";
          if (
            it.nombre === layerName ||
            cname === layerName ||
            (shortTarget && (it.nombre === shortTarget || cname === shortTarget))
          ) {
            return typeof it.getId === "function" ? it.getId() : null;
          }
        }
      }
    }
    return null;
  }

  saveCurrentPlace(name, includeLayers) {
    if (!window.mapa) return;
    const list = this._loadPlaces();
    const center = window.mapa.getCenter();
    const zoom = window.mapa.getZoom();
    const cleanName = (name || "").trim() || `Lugar #${list.length + 1}`;
    const basemap = includeLayers ? this._getCurrentBasemap() : "";
    const layers = includeLayers ? this._getActiveLayers() : [];

    list.unshift({
      id: `sp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName.slice(0, 80),
      lat: Number(center.lat.toFixed(5)),
      lng: Number(center.lng.toFixed(5)),
      zoom,
      includeLayers: Boolean(includeLayers),
      basemap,
      layers,
      createdAt: new Date().toISOString(),
    });

    this._savePlaces(list);
    this.renderBody();
  }

  applyPlace(place) {
    if (!place || !window.mapa) return;
    window.mapa.setView([place.lat, place.lng], place.zoom || 12);

    const gm = this._getGestorMenu();
    if (place.includeLayers && gm) {
      // Restaurar mapa base si corresponde
      const savedBm = this._normalizeBasemapKey(place.basemap);
      if (savedBm && this._getCurrentBasemap() !== savedBm) {
        const bmId = this._resolveLayerId(gm, savedBm);
        if (bmId) {
          gm.muestraCapa(bmId);
        }
      }

      // Apagar capas activas que no están en el favorito
      const targetSet = new Set(Array.isArray(place.layers) ? place.layers : []);
      const currentActive = this._getActiveLayers();
      currentActive.forEach((lyrName) => {
        if (!targetSet.has(lyrName)) {
          if (window.activeLayersOrderInstance && typeof window.activeLayersOrderInstance.deactivateLayer === "function") {
            window.activeLayersOrderInstance.deactivateLayer(lyrName);
          } else {
            const id = this._resolveLayerId(gm, lyrName);
            if (id) gm.muestraCapa(id);
          }
        }
      });

      // Encender capas del favorito que no están activas
      const afterDeactivate = new Set(this._getActiveLayers());
      targetSet.forEach((lyrName) => {
        if (!afterDeactivate.has(lyrName)) {
          const id = this._resolveLayerId(gm, lyrName);
          if (id) {
            gm.muestraCapa(id);
          }
        }
      });

      // Sincronizar panel de capas activas y contador
      if (window.activeLayersOrderInstance) {
        setTimeout(() => {
          window.activeLayersOrderInstance.syncActiveLayersOrder();
          window.activeLayersOrderInstance.updateBadge();
          if (window.activeLayersOrderInstance.isPanelOpen()) {
            window.activeLayersOrderInstance.render();
          }
        }, 120);
      }
    }
  }

  deletePlace(id) {
    const list = this._loadPlaces().filter((p) => p.id !== id);
    this._savePlaces(list);
    if (this.editingId === id) this.editingId = null;
    this.renderBody();
  }

  renamePlace(id, newName) {
    const clean = (newName || "").trim().slice(0, 80);
    if (!clean) return;
    const list = this._loadPlaces().map((p) => (p.id === id ? { ...p, name: clean } : p));
    this._savePlaces(list);
    this.editingId = null;
    this.renderBody();
  }

  _formatDate(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleDateString("es-AR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch (e) {
      return "";
    }
  }

  renderBody() {
    const body = document.getElementById("sp-body");
    if (!body) return;

    const places = this._loadPlaces();
    const filter = (this.filterText || "").trim().toLowerCase();
    const filtered = filter
      ? places.filter((p) => (p.name || "").toLowerCase().includes(filter))
      : places;

    const activeCount = this._getActiveLayers().length;
    const bmTitle = this._getBasemapTitle(this._getCurrentBasemap());

    let listHtml = "";
    if (places.length === 0) {
      listHtml = `
        <div class="sp-empty">
          <i class="fa-regular fa-star" style="font-size: 24px; color: #94a3b8; margin-bottom: 6px;"></i>
          <div>Todavía no guardaste lugares favoritos.<br>Centrá el mapa en tu campo o zona de interés y tocá <strong>Guardar</strong>.</div>
        </div>
      `;
    } else if (filtered.length === 0) {
      listHtml = `<div class="sp-empty">Ningún lugar coincide con "${this._escapeHtml(this.filterText)}".</div>`;
    } else {
      listHtml = filtered
        .map((p) => {
          const isEditing = this.editingId === p.id;
          const layerCount = Array.isArray(p.layers) ? p.layers.length : 0;
          const bmBadge = p.includeLayers && p.basemap ? this._getBasemapTitle(p.basemap) : "";

          return `
            <div class="sp-card" data-sp-id="${this._escapeHtml(p.id)}">
              <div class="sp-card-top">
                ${
                  isEditing
                    ? `<div style="display:flex; gap:4px; flex:1;">
                        <input type="text" class="share-input sp-rename-input" data-id="${this._escapeHtml(p.id)}" value="${this._escapeHtml(p.name)}" maxlength="80" style="height:28px; font-size:12px;" />
                        <button type="button" class="sp-btn-go sp-rename-save" data-id="${this._escapeHtml(p.id)}">OK</button>
                        <button type="button" class="sp-btn-mini sp-rename-cancel">✕</button>
                      </div>`
                    : `<div class="sp-card-name"><i class="fa-solid fa-star" style="color:#eab308; margin-right:4px;"></i>${this._escapeHtml(p.name)}</div>`
                }
              </div>
              <div class="sp-card-meta">
                <span>${p.lat.toFixed(4)}, ${p.lng.toFixed(4)} (Zoom ${p.zoom})</span>
                ${p.createdAt ? `<span>${this._escapeHtml(this._formatDate(p.createdAt))}</span>` : ""}
              </div>
              ${
                p.includeLayers
                  ? `<div class="sp-card-meta">
                      ${bmBadge ? `<span class="sp-badge"><i class="fa-solid fa-map"></i> ${this._escapeHtml(bmBadge)}</span>` : ""}
                      <span class="sp-badge"><i class="fa-solid fa-layer-group"></i> ${layerCount} capa${layerCount === 1 ? "" : "s"}</span>
                    </div>`
                  : `<div class="sp-card-meta"><span class="sp-badge">Solo ubicación y zoom</span></div>`
              }
              <div class="sp-card-actions">
                <button type="button" class="sp-btn-go sp-go-btn" data-id="${this._escapeHtml(p.id)}">
                  <i class="fa-solid fa-location-arrow"></i> Ir al lugar
                </button>
                <button type="button" class="sp-btn-mini sp-share-btn" data-id="${this._escapeHtml(p.id)}" title="Compartir este lugar">
                  <i class="fa-solid fa-share-nodes"></i>
                </button>
                <button type="button" class="sp-btn-mini sp-edit-btn" data-id="${this._escapeHtml(p.id)}" title="Renombrar">
                  <i class="fa-solid fa-pen"></i>
                </button>
                <button type="button" class="sp-btn-mini danger sp-del-btn" data-id="${this._escapeHtml(p.id)}" title="Eliminar favorito">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </div>
            </div>
          `;
        })
        .join("");
    }

    body.innerHTML = `
      <div class="sp-save-box">
        <div class="sp-save-row">
          <input type="text" class="share-input" id="sp-new-name" maxlength="80" placeholder="Nombre (ej: Establecimiento Norte)" />
          <button type="button" class="ficha-btn-primary" id="sp-save-btn" style="flex:0 0 auto; padding:0 12px;">
            <i class="fa-solid fa-bookmark"></i> Guardar
          </button>
        </div>
        <label class="share-check-row">
          <input type="checkbox" id="sp-include-layers" checked />
          <span>Guardar mapa base (${this._escapeHtml(bmTitle || "actual")}) y capas activas (${activeCount})</span>
        </label>
      </div>

      ${
        places.length >= 4
          ? `<input type="search" class="sp-search-input" id="sp-filter-input" placeholder="Buscar en mis lugares..." value="${this._escapeHtml(this.filterText)}" />`
          : ""
      }

      <div class="sp-list">${listHtml}</div>

      <div class="ficha-hint" style="font-size:11px;">
        Se guardan localmente en este navegador sin necesidad de cuenta ni registro.
      </div>
    `;

    this._bindBodyEvents(places);
  }

  _bindBodyEvents(places) {
    const nameInput = document.getElementById("sp-new-name");
    const saveBtn = document.getElementById("sp-save-btn");
    const chkLayers = document.getElementById("sp-include-layers");

    const doSave = () => {
      const val = nameInput ? nameInput.value : "";
      const inc = chkLayers ? chkLayers.checked : true;
      this.saveCurrentPlace(val, inc);
    };

    if (saveBtn) saveBtn.onclick = doSave;
    if (nameInput) {
      nameInput.onkeydown = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          doSave();
        }
      };
    }

    const filterInput = document.getElementById("sp-filter-input");
    if (filterInput) {
      filterInput.oninput = (e) => {
        this.filterText = e.target.value || "";
        this.renderBody();
        const again = document.getElementById("sp-filter-input");
        if (again) {
          again.focus();
          again.setSelectionRange(again.value.length, again.value.length);
        }
      };
    }

    const body = document.getElementById("sp-body");
    if (!body) return;

    body.querySelectorAll(".sp-go-btn").forEach((btn) => {
      btn.onclick = () => {
        const p = places.find((item) => item.id === btn.getAttribute("data-id"));
        if (p) this.applyPlace(p);
      };
    });

    body.querySelectorAll(".sp-share-btn").forEach((btn) => {
      btn.onclick = () => {
        const p = places.find((item) => item.id === btn.getAttribute("data-id"));
        if (!p || !this.hub || !this.hub.shareTool) return;
        this.applyPlace(p);
        this.close();
        this.hub.shareTool.includeMarker = true;
        this.hub.shareTool.markerLat = p.lat;
        this.hub.shareTool.markerLng = p.lng;
        this.hub.shareTool.pointLabel = p.name;
        this.hub.shareTool.open();
      };
    });

    body.querySelectorAll(".sp-edit-btn").forEach((btn) => {
      btn.onclick = () => {
        this.editingId = btn.getAttribute("data-id");
        this.renderBody();
      };
    });

    body.querySelectorAll(".sp-rename-save").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute("data-id");
        const inp = body.querySelector(`.sp-rename-input[data-id="${CSS.escape(id)}"]`);
        if (inp) this.renamePlace(id, inp.value);
      };
    });

    body.querySelectorAll(".sp-rename-input").forEach((inp) => {
      inp.onkeydown = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this.renamePlace(inp.getAttribute("data-id"), inp.value);
        } else if (e.key === "Escape") {
          this.editingId = null;
          this.renderBody();
        }
      };
    });

    body.querySelectorAll(".sp-rename-cancel").forEach((btn) => {
      btn.onclick = () => {
        this.editingId = null;
        this.renderBody();
      };
    });

    body.querySelectorAll(".sp-del-btn").forEach((btn) => {
      btn.onclick = () => {
        this.deletePlace(btn.getAttribute("data-id"));
      };
    });
  }
}

class UtilitiesHub {
  constructor() {
    window.utilitiesHubInstance = this;
    this.panelElem = null;
    this.btnElem = null;
    this.dotElem = null;
    this.quickReport = new QuickReportTool(this);
    this.shareTool = new ShareTool(this);
    this.fieldMeasure = new FieldMeasureTool(this);
    this.savedPlaces = new SavedPlacesTool(this);
    this._bindSharedMarkerLabelOnInit();
  }

  _bindSharedMarkerLabelOnInit() {
    try {
      const params = new URLSearchParams(window.location.search);
      const label = (params.get("label") || "").trim();
      const markerParam = params.get("marker");
      if (!label || !markerParam) return;
      const [latStr, lngStr] = markerParam.split(",");
      const lat = parseFloat(latStr);
      const lng = parseFloat(lngStr);
      if (isNaN(lat) || isNaN(lng)) return;

      let tries = 0;
      const timer = setInterval(() => {
        tries++;
        if (window.mapa && window.mapa._layers) {
          const layers = Object.values(window.mapa._layers);
          const match = layers.find(
            (l) => l && typeof l.getLatLng === "function" && Math.abs(l.getLatLng().lat - lat) < 1e-4 && Math.abs(l.getLatLng().lng - lng) < 1e-4,
          );
          if (match) {
            const box = document.createElement("div");
            box.style.fontWeight = "600";
            box.textContent = label;
            match.bindPopup(box).openPopup();
            clearInterval(timer);
          }
        }
        if (tries > 25) clearInterval(timer);
      }, 300);
    } catch (e) {}
  }

  createComponent() {
    this._ensurePanel();
    this._ensureButton();
    this.render();
  }

  _ensureButton() {
    const botonera = document.getElementById("botonera");
    if (!botonera) return;

    let btn = document.getElementById("utilities-btn");
    if (!btn) {
      btn = document.createElement("button");
      btn.className = "ag-btn ag-btn-primary menu-section-btn";
      btn.id = "utilities-btn";
      btn.setAttribute("data-target", "utilities-panel");
      btn.setAttribute("aria-label", "Utilidades y herramientas rápidas");
      btn.setAttribute("title", "Utilidades");
      btn.innerHTML = `
        <i class="fa-solid fa-toolbox" aria-hidden="true"></i>
        <span id="util-btn-dot" class="util-btn-dot dot-hidden"></span>
      `;
      const loadBtn = document.getElementById("load-layer-btn");
      if (loadBtn && loadBtn.nextSibling) {
        botonera.insertBefore(btn, loadBtn.nextSibling);
      } else {
        botonera.appendChild(btn);
      }
    }

    if (!btn._util_bound) {
      btn._util_bound = true;
      btn.addEventListener("click", () => {
        setTimeout(() => this.render(), 15);
      });
    }

    this.btnElem = btn;
    this.dotElem = document.getElementById("util-btn-dot");
    this.syncButtonState();
  }

  _ensurePanel() {
    const menuContent = document.getElementById("menu-content");
    if (!menuContent) return;

    let panel = document.getElementById("utilities-panel");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "utilities-panel";
      panel.style.display = "none";
      menuContent.appendChild(panel);
    }

    this.panelElem = panel;
  }

  syncButtonState() {
    const active =
      this.quickReport.isOpen() ||
      this.shareTool.isOpen() ||
      this.fieldMeasure.isOpen() ||
      this.savedPlaces.isOpen();
    if (this.btnElem) {
      this.btnElem.classList.toggle("util-btn-active", active);
    }
    if (this.dotElem) {
      this.dotElem.classList.toggle("dot-hidden", !active);
    }
  }

  _openTool(targetTool) {
    if (this.panelElem) this.panelElem.style.display = "none";
    [this.quickReport, this.shareTool, this.fieldMeasure, this.savedPlaces].forEach((tool) => {
      if (tool !== targetTool && tool.isOpen()) {
        tool.close();
      }
    });
    targetTool.open();
  }

  render() {
    if (!this.panelElem) this._ensurePanel();
    if (!this.panelElem) return;

    const savedCount = this.savedPlaces._loadPlaces().length;

    this.panelElem.innerHTML = `
      <div class="util-header">
        <div>
          <h4 class="util-title"><i class="fa-solid fa-toolbox"></i> Utilidades</h4>
          <p class="util-subtitle">Herramientas rápidas para consulta territorial</p>
        </div>
        <button type="button" class="util-close-icon" id="util-close-btn" title="Cerrar">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <div class="util-menu-list">
        <button type="button" class="util-menu-item" id="util-open-ficha">
          <div class="util-item-icon"><i class="fa-solid fa-clipboard-list"></i></div>
          <div class="util-item-body">
            <div class="util-item-name">Ficha rápida</div>
            <div class="util-item-desc">¿Qué hay en este punto o lote? Muestra ubicación, hectáreas, capas activas, enlace directo y cómo llegar.</div>
          </div>
        </button>
        <button type="button" class="util-menu-item" id="util-open-share">
          <div class="util-item-icon"><i class="fa-solid fa-share-nodes"></i></div>
          <div class="util-item-body">
            <div class="util-item-name">Compartir mapa / punto</div>
            <div class="util-item-desc">Copia directa de enlace, envío por WhatsApp y código QR descargable con vista, capas y marcador.</div>
          </div>
        </button>
        <button type="button" class="util-menu-item" id="util-open-measure">
          <div class="util-item-icon"><i class="fa-solid fa-ruler-combined"></i></div>
          <div class="util-item-body">
            <div class="util-item-name">Medir en campo (táctil / GPS)</div>
            <div class="util-item-desc">Medí hectáreas y distancias tocando el mapa o marcando vértices con el GPS del celular.</div>
          </div>
        </button>
        <button type="button" class="util-menu-item" id="util-open-places">
          <div class="util-item-icon"><i class="fa-solid fa-star"></i></div>
          <div class="util-item-body">
            <div class="util-item-name">Mis lugares guardados${savedCount > 0 ? ` (${savedCount})` : ""}</div>
            <div class="util-item-desc">Guardá ubicaciones frecuentes con su zoom, mapa base y capas favoritas en este navegador.</div>
          </div>
        </button>
      </div>
      <div class="util-menu-footer">
        Podés minimizar o mover cada ventana mientras navegás el mapa.
      </div>
    `;

    const closeBtn = document.getElementById("util-close-btn");
    if (closeBtn) {
      closeBtn.onclick = (e) => {
        e.stopPropagation();
        this.panelElem.style.display = "none";
      };
    }

    const bindItem = (id, tool) => {
      const el = document.getElementById(id);
      if (el) {
        el.onclick = (e) => {
          e.stopPropagation();
          this._openTool(tool);
        };
      }
    };

    bindItem("util-open-ficha", this.quickReport);
    bindItem("util-open-share", this.shareTool);
    bindItem("util-open-measure", this.fieldMeasure);
    bindItem("util-open-places", this.savedPlaces);
  }
}

if (typeof document !== "undefined") {
  const initUtilities = () => {
    if (!window.utilitiesHubInstance) {
      new UtilitiesHub().createComponent();
    }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initUtilities);
  } else {
    setTimeout(initUtilities, 100);
  }
}
