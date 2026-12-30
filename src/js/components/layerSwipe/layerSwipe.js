/**
 * Cortina Deslizante (Swipe) para INTA Digital GEO.
 * Permite comparar de forma interactiva:
 *  - Capa activa <-> Capa activa (WMS, WMTS, GeoTIFF, KML, GeoJSON, SHP)
 *  - Capa activa <-> Mapa base (actual o cualquier mapa base configurado)
 *  - Mapa base <-> Mapa base
 */
class LayerSwipe {
  constructor() {
    window.layerSwipeInstance = this;
    this.isActive = false;
    this.isPinned = false;
    this.orientation = "vertical"; // "vertical" | "horizontal"
    this.ratio = 0.5; // 0..1
    this.leftTarget = "";
    this.rightTarget = "";

    this.panelElem = null;
    this.btnElem = null;
    this.dotElem = null;
    this.dividerElem = null;
    this.floatingPillElem = null;

    this._clippedElements = [];
    this._tempBasemaps = [];
    this._isDragging = false;
    this._isApplyingVisuals = false;
    this._layersChangedTimer = null;
    this._mapHooksAttached = false;
    this._panelObserverAttached = false;
    this._lastSig = "";
    this._lastKnownBasemapKey = "";

    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);
    this._onMapUpdate = this._updateClip.bind(this);
  }

  /**
   * Inicializa el componente en #botonera, #menu-content y engancha eventos del mapa.
   */
  createComponent() {
    this._ensurePanel();
    this._ensureButton();
    this._attachMapHooks();
    this.render();
  }

  _ensureButton() {
    const botonera = document.getElementById("botonera");
    if (!botonera) return;

    let btn = document.getElementById("swipe-btn");
    if (!btn) {
      btn = document.createElement("button");
      btn.className = "ag-btn ag-btn-primary menu-section-btn";
      btn.id = "swipe-btn";
      btn.setAttribute("data-target", "swipe-panel");
      btn.setAttribute("aria-label", "Cortina deslizante (Swipe)");
      btn.setAttribute("title", "Cortina Deslizante (Swipe)");
      btn.innerHTML = `
        <i class="fa-solid fa-table-columns" aria-hidden="true"></i>
        <span id="swipe-btn-dot" class="swipe-btn-dot dot-hidden"></span>
      `;

      const activeBtn = document.getElementById("active-layers-btn");
      if (activeBtn && activeBtn.nextSibling) {
        botonera.insertBefore(btn, activeBtn.nextSibling);
      } else {
        botonera.appendChild(btn);
      }
    }

    if (!btn._swipe_bound) {
      btn._swipe_bound = true;
      btn.addEventListener("click", () => {
        setTimeout(() => {
          this.render();
        }, 15);
      });
    }

    this.btnElem = btn;
    this.dotElem = document.getElementById("swipe-btn-dot");
    this._syncButtonState();
  }

  _ensurePanel() {
    const menuContent = document.getElementById("menu-content");
    if (!menuContent) return;

    let panel = document.getElementById("swipe-panel");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "swipe-panel";
      panel.style.display = "none";
      menuContent.appendChild(panel);
    }

    this.panelElem = panel;

    if (window.MutationObserver && !this._panelObserverAttached) {
      this._panelObserverAttached = true;
      const obs = new MutationObserver(() => {
        if (panel.style.display === "block") {
          this.render();
        }
      });
      obs.observe(panel, { attributes: true, attributeFilter: ["style"] });
    }
  }

  _attachMapHooks() {
    const scheduleChange = (e) => {
      if (this._isApplyingVisuals) return;
      if (e && e.layer && e.layer._isSwipeTempLayer) return;
      if (this._layersChangedTimer) clearTimeout(this._layersChangedTimer);
      this._layersChangedTimer = setTimeout(() => {
        this._layersChangedTimer = null;
        this._onLayersChanged();
      }, 180);
    };

    const tryAttach = () => {
      if (window.mapa && typeof window.mapa.on === "function" && !this._mapHooksAttached) {
        this._mapHooksAttached = true;
        this._lastKnownBasemapKey = this._getCurrentBasemapKey();
        this._lastSig = this._getActiveSignature();
        window.mapa.on("move zoom viewreset resize moveend zoomend", this._onMapUpdate);
        window.mapa.on("layeradd layerremove baselayerchange", scheduleChange);
      }
    };

    tryAttach();
    setTimeout(tryAttach, 600);
    setTimeout(tryAttach, 1800);

    setInterval(() => {
      if (this._isApplyingVisuals) return;
      const sig = this._getActiveSignature();
      if (sig !== this._lastSig) {
        this._lastSig = sig;
        this._onLayersChanged();
      }
    }, 900);
  }

  _getActiveSignature() {
    const active = this.getActiveLayerOptions().map((o) => o.value);
    const baseName = this._getCurrentBasemapKey();
    return `${active.join("|")}::${baseName}`;
  }

  _onLayersChanged() {
    if (this._isApplyingVisuals) return;

    if (this._suppressLayersChangedUntil && Date.now() < this._suppressLayersChangedUntil) {
      this._lastKnownBasemapKey = this._getCurrentBasemapKey();
      this._lastSig = this._getActiveSignature();
      if (this.panelElem && this.panelElem.style.display === "block") {
        this.render();
      }
      return;
    }

    const currentBmKey = this._getCurrentBasemapKey();
    const prevBmKey = this._lastKnownBasemapKey;
    if (prevBmKey && currentBmKey && currentBmKey !== prevBmKey) {
      // Si el usuario cambió el mapa base desde el menú lateral, actualizar el lado que apuntaba al mapa base activo previo
      const prevVal = `basemap:${prevBmKey}`;
      const newVal = `basemap:${currentBmKey}`;
      if (this.leftTarget === prevVal && this.rightTarget !== newVal) {
        this.leftTarget = newVal;
      } else if (this.rightTarget === prevVal && this.leftTarget !== newVal) {
        this.rightTarget = newVal;
      }
    }
    this._lastKnownBasemapKey = currentBmKey;
    this._lastSig = this._getActiveSignature();

    if (this.isActive) {
      const validValues = new Set([
        ...this.getActiveLayerOptions().map((o) => o.value),
        ...this.getBasemapOptions().map((o) => o.value),
      ]);
      if (!validValues.has(this.leftTarget) || !validValues.has(this.rightTarget) || this.leftTarget === this.rightTarget) {
        this.deactivate();
      } else {
        this._applySwipeVisuals();
      }
    }

    if (this.panelElem && this.panelElem.style.display === "block") {
      this.render();
    }
  }

  /**
   * Obtiene las capas activas disponibles desde ActiveLayersOrder o fallback global.
   */
  getActiveLayerOptions() {
    let names = [];
    if (window.activeLayersOrderInstance && typeof window.activeLayersOrderInstance.getRawActiveLayers === "function") {
      window.activeLayersOrderInstance.syncActiveLayersOrder();
      names = window.activeLayersOrderInstance.activeOrder.slice();
    } else if (window.overlayMaps) {
      names = Object.keys(window.overlayMaps);
    }

    return names.map((layerName) => {
      let title = layerName;
      if (window.activeLayersOrderInstance && typeof window.activeLayersOrderInstance.getLayerMeta === "function") {
        const meta = window.activeLayersOrderInstance.getLayerMeta(layerName);
        if (meta && meta.title) title = meta.title;
      }
      return {
        value: `layer:${layerName}`,
        key: layerName,
        label: title,
      };
    });
  }

  _getBasemapConfigs() {
    const appObj = typeof app !== "undefined" ? app : window.app;
    if (appObj && Array.isArray(appObj.items)) {
      const bmGroup = appObj.items.find((it) => it && it.type === "basemap" && Array.isArray(it.capas));
      if (bmGroup) return bmGroup.capas;
    }
    return [];
  }

  _getCurrentBasemapKey() {
    const gm = typeof gestorMenu !== "undefined" ? gestorMenu : window.gestorMenu;
    if (gm) {
      if (typeof gm.getActiveBasemap === "function") {
        const activeBm = gm.getActiveBasemap();
        if (activeBm) return typeof activeBm === "string" ? activeBm : (activeBm.nombre || "");
      }
      if (gm.lastBaseMapSelected) {
        return typeof gm.lastBaseMapSelected === "string" ? gm.lastBaseMapSelected : (gm.lastBaseMapSelected.nombre || "");
      }
    }
    const sel = typeof selectedBasemap !== "undefined" ? selectedBasemap : window.selectedBasemap;
    if (sel) return typeof sel === "string" ? sel : (sel.nombre || "");
    const configs = this._getBasemapConfigs();
    const defCfg = configs.find((c) => c && c.selected) || configs[0];
    return defCfg ? defCfg.nombre : "";
  }

  getBasemapOptions() {
    const configs = this._getBasemapConfigs();
    const currentKey = this._getCurrentBasemapKey();
    const list = [];

    configs.forEach((cfg) => {
      if (!cfg || !cfg.nombre) return;
      const baseTitle = cfg.titulo || cfg.nombre;
      const isCurrent = cfg.nombre === currentKey;
      list.push({
        value: `basemap:${cfg.nombre}`,
        key: cfg.nombre,
        title: baseTitle,
        isCurrent,
        label: isCurrent ? `${baseTitle} (Activo)` : baseTitle,
        config: cfg,
      });
    });

    // Ordenar dejando primero el mapa base activo para facilitar su selección
    list.sort((a, b) => (a.isCurrent === b.isCurrent ? 0 : a.isCurrent ? -1 : 1));
    return list;
  }

  _pickDefaultTargets(activeOpts, basemapOpts) {
    const currentKey = this._getCurrentBasemapKey();
    const currentBmValue = currentKey ? `basemap:${currentKey}` : (basemapOpts[0] ? basemapOpts[0].value : "");

    // Normalizar legado si existiera "__current__"
    if (this.leftTarget === "basemap:__current__") this.leftTarget = currentBmValue;
    if (this.rightTarget === "basemap:__current__") this.rightTarget = currentBmValue;

    const valid = new Set([
      ...activeOpts.map((o) => o.value),
      ...basemapOpts.map((o) => o.value),
    ]);

    if (this.leftTarget && this.rightTarget && valid.has(this.leftTarget) && valid.has(this.rightTarget)) {
      return;
    }

    if (activeOpts.length >= 2) {
      this.leftTarget = activeOpts[0].value;
      this.rightTarget = activeOpts[1].value;
    } else if (activeOpts.length === 1) {
      this.leftTarget = activeOpts[0].value;
      this.rightTarget = currentBmValue;
    } else {
      this.leftTarget = currentBmValue;
      const alt = basemapOpts.find((b) => !b.isCurrent) || basemapOpts[1] || basemapOpts[0];
      this.rightTarget = alt ? alt.value : currentBmValue;
    }
  }

  _escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  _buildSelectOptionsHtml(activeOpts, basemapOpts, selectedValue) {
    let html = "";
    if (activeOpts.length > 0) {
      html += `<optgroup label="Capas activas (${activeOpts.length})">`;
      activeOpts.forEach((opt) => {
        const sel = opt.value === selectedValue ? "selected" : "";
        html += `<option value="${this._escapeHtml(opt.value)}" ${sel}>${this._escapeHtml(opt.label)}</option>`;
      });
      html += `</optgroup>`;
    }

    html += `<optgroup label="Mapas base">`;
    basemapOpts.forEach((opt) => {
      const sel = opt.value === selectedValue ? "selected" : "";
      html += `<option value="${this._escapeHtml(opt.value)}" ${sel}>${this._escapeHtml(opt.label)}</option>`;
    });
    html += `</optgroup>`;
    return html;
  }

  /**
   * Renderiza el contenido del panel lateral de Cortina Deslizante.
   */
  render() {
    if (!this.panelElem) this._ensurePanel();
    if (!this.panelElem) return;

    const activeOpts = this.getActiveLayerOptions();
    const basemapOpts = this.getBasemapOptions();
    this._pickDefaultTargets(activeOpts, basemapOpts);

    const leftSideName = this.orientation === "vertical" ? "Izquierda" : "Arriba";
    const rightSideName = this.orientation === "vertical" ? "Derecha" : "Abajo";

    let bannerHtml = "";
    if (activeOpts.length === 0) {
      bannerHtml = `
        <div class="swipe-info-banner warning">
          <i class="fa-solid fa-circle-info"></i>
          Sin capas temáticas activas: compará <strong>Mapas base</strong> entre sí (el activo figura primero y al elegir otro se sincroniza en el visor).
        </div>
      `;
    } else if (activeOpts.length === 1) {
      bannerHtml = `
        <div class="swipe-info-banner">
          <i class="fa-solid fa-circle-info"></i>
          1 capa activa. Comparala contra el <strong>Mapa base (Activo)</strong> u otro mapa base (se activará automáticamente), o encendé otra capa.
        </div>
      `;
    } else {
      bannerHtml = `
        <div class="swipe-info-banner">
          <i class="fa-solid fa-layer-group"></i>
          ${activeOpts.length} capas activas listas para comparar entre sí o con cualquier mapa base.
        </div>
      `;
    }

    const sameSelection = this.leftTarget && this.leftTarget === this.rightTarget;

    this.panelElem.innerHTML = `
      <div class="swipe-header">
        <div class="swipe-header-info">
          <h4 class="swipe-title">
            <i class="fa-solid fa-table-columns"></i> Cortina Deslizante
          </h4>
          <p class="swipe-subtitle">Comparación visual de capas y mapas base</p>
        </div>
        <div class="swipe-header-actions">
          <button class="swipe-icon-btn ${this.isPinned ? "pinned" : ""}" id="swipe-btn-pin" title="${this.isPinned ? "Desfijar panel" : "Fijar panel en pantalla"}">
            <i class="fa-solid fa-thumbtack"></i>
          </button>
          <button class="swipe-icon-btn" id="swipe-btn-close" title="Cerrar panel">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      </div>

      <div class="swipe-body">
        ${bannerHtml}

        <div class="swipe-field">
          <label class="swipe-label" for="swipe-select-left">
            <span>Lado ${leftSideName}</span>
            <span class="swipe-side-badge left">${leftSideName}</span>
          </label>
          <select class="swipe-select" id="swipe-select-left">
            ${this._buildSelectOptionsHtml(activeOpts, basemapOpts, this.leftTarget)}
          </select>
        </div>

        <div class="swipe-swap-row">
          <button type="button" class="swipe-swap-btn" id="swipe-swap-btn" title="Invertir lados">
            <i class="fa-solid fa-right-left"></i> Invertir
          </button>
          <button type="button" class="swipe-orient-btn" id="swipe-orient-btn" title="Alternar orientación vertical/horizontal">
            <i class="fa-solid ${this.orientation === "vertical" ? "fa-arrows-left-right" : "fa-arrows-up-down"}"></i>
            ${this.orientation === "vertical" ? "Vertical" : "Horizontal"}
          </button>
        </div>

        <div class="swipe-field">
          <label class="swipe-label" for="swipe-select-right">
            <span>Lado ${rightSideName}</span>
            <span class="swipe-side-badge right">${rightSideName}</span>
          </label>
          <select class="swipe-select" id="swipe-select-right">
            ${this._buildSelectOptionsHtml(activeOpts, basemapOpts, this.rightTarget)}
          </select>
        </div>

        ${
          sameSelection
            ? `<div class="swipe-info-banner warning"><i class="fa-solid fa-triangle-exclamation"></i> Seleccioná dos elementos distintos para comparar.</div>`
            : ""
        }

        <div class="swipe-actions">
          <button type="button" class="swipe-btn-primary ${this.isActive ? "active-stop" : ""}" id="swipe-toggle-btn">
            <i class="fa-solid ${this.isActive ? "fa-stop" : "fa-play"}"></i>
            ${this.isActive ? "Desactivar Cortina" : "Activar Cortina"}
          </button>
          <button type="button" class="swipe-btn-secondary" id="swipe-reset-btn" title="Centrar divisor al 50%">
            50%
          </button>
        </div>
      </div>
    `;

    this._bindPanelEvents();
  }

  _bindPanelEvents() {
    const closeBtn = document.getElementById("swipe-btn-close");
    if (closeBtn) {
      closeBtn.onclick = (e) => {
        e.stopPropagation();
        if (this.panelElem) {
          this.panelElem.classList.remove("menuFixed");
          this.panelElem.style.display = "none";
        }
      };
    }

    const pinBtn = document.getElementById("swipe-btn-pin");
    if (pinBtn) {
      pinBtn.onclick = (e) => {
        e.stopPropagation();
        this.isPinned = !this.isPinned;
        pinBtn.classList.toggle("pinned", this.isPinned);
        pinBtn.title = this.isPinned ? "Desfijar panel" : "Fijar panel en pantalla";
        if (this.panelElem) {
          this.panelElem.classList.toggle("menuFixed", this.isPinned);
        }
      };
    }

    const leftSel = document.getElementById("swipe-select-left");
    const rightSel = document.getElementById("swipe-select-right");
    if (leftSel) {
      leftSel.onchange = (e) => {
        this.leftTarget = e.target.value;
        if (this.isActive) {
          if (this.leftTarget === this.rightTarget) {
            this.deactivate();
          } else {
            this._ensureActiveBasemapSynced();
            this._applySwipeVisuals();
          }
        }
        this.render();
      };
    }

    if (rightSel) {
      rightSel.onchange = (e) => {
        this.rightTarget = e.target.value;
        if (this.isActive) {
          if (this.leftTarget === this.rightTarget) {
            this.deactivate();
          } else {
            this._ensureActiveBasemapSynced();
            this._applySwipeVisuals();
          }
        }
        this.render();
      };
    }

    const swapBtn = document.getElementById("swipe-swap-btn");
    if (swapBtn) {
      swapBtn.onclick = () => {
        const tmp = this.leftTarget;
        this.leftTarget = this.rightTarget;
        this.rightTarget = tmp;
        if (this.isActive) {
          this._ensureActiveBasemapSynced();
          this._applySwipeVisuals();
        }
        this.render();
      };
    }

    const orientBtn = document.getElementById("swipe-orient-btn");
    if (orientBtn) {
      orientBtn.onclick = () => {
        this.orientation = this.orientation === "vertical" ? "horizontal" : "vertical";
        if (this.isActive) {
          this._applySwipeVisuals();
        }
        this.render();
      };
    }

    const toggleBtn = document.getElementById("swipe-toggle-btn");
    if (toggleBtn) {
      toggleBtn.onclick = () => {
        if (this.isActive) {
          this.deactivate();
        } else {
          this.activate();
        }
      };
    }

    const resetBtn = document.getElementById("swipe-reset-btn");
    if (resetBtn) {
      resetBtn.onclick = () => {
        this.ratio = 0.5;
        if (this.isActive) {
          this._updateClip();
        }
      };
    }
  }

  /**
   * Activa un mapa base en el visor usando gestorMenu para mantener sincronizado el selector y tilePane.
   */
  _activateBasemapInViewer(basemapKey) {
    if (!basemapKey || basemapKey === "__current__") return false;
    const currentKey = this._getCurrentBasemapKey();
    if (currentKey === basemapKey) return false;

    const gm = typeof gestorMenu !== "undefined" ? gestorMenu : window.gestorMenu;
    if (!gm || !gm.items) return false;

    let targetId = null;
    if (typeof gm.getLayerIdByName === "function") {
      targetId = gm.getLayerIdByName(basemapKey);
    }
    if (!targetId && gm.items.mapasbase && gm.items.mapasbase.itemsComposite) {
      for (const k in gm.items.mapasbase.itemsComposite) {
        const it = gm.items.mapasbase.itemsComposite[k];
        if (it && (it.nombre === basemapKey || (it.capa && it.capa.nombre === basemapKey))) {
          targetId = typeof it.getId === "function" ? it.getId() : null;
          break;
        }
      }
    }

    if (targetId && typeof gm.muestraCapa === "function") {
      this._suppressLayersChangedUntil = Date.now() + 600;
      gm.muestraCapa(targetId);
      this._lastSig = this._getActiveSignature();
      return true;
    }
    return false;
  }

  /**
   * Garantiza que si se compara contra un mapa base no activo, pase a activarse en el visor.
   * En modo Mapa base <-> Mapa base, si ninguno es el activo, activa el del lado Izquierdo/Arriba.
   */
  _ensureActiveBasemapSynced() {
    const sideA = this._parseTarget(this.leftTarget);
    const sideB = this._parseTarget(this.rightTarget);
    if (!sideA || !sideB) return;

    const currentKey = this._getCurrentBasemapKey();

    if (sideA.kind === "layer" && sideB.kind === "basemap") {
      if (sideB.key !== "__current__" && sideB.key !== currentKey) {
        this._activateBasemapInViewer(sideB.key);
      }
      return;
    }

    if (sideB.kind === "layer" && sideA.kind === "basemap") {
      if (sideA.key !== "__current__" && sideA.key !== currentKey) {
        this._activateBasemapInViewer(sideA.key);
      }
      return;
    }

    if (sideA.kind === "basemap" && sideB.kind === "basemap") {
      if (sideA.key !== "__current__" && sideB.key !== "__current__" && sideA.key !== currentKey && sideB.key !== currentKey) {
        this._activateBasemapInViewer(sideA.key);
      }
    }
  }

  /**
   * Activa la cortina deslizante sobre el mapa.
   */
  activate() {
    if (!window.mapa) return;
    if (!this.leftTarget || !this.rightTarget || this.leftTarget === this.rightTarget) {
      this.render();
      return;
    }

    this.isActive = true;
    this._ensureActiveBasemapSynced();
    this._syncButtonState();
    this._applySwipeVisuals();
    this.render();
  }

  /**
   * Desactiva la cortina deslizante y restaura todas las capas.
   */
  deactivate() {
    this.isActive = false;
    if (this._layersChangedTimer) {
      clearTimeout(this._layersChangedTimer);
      this._layersChangedTimer = null;
    }
    this._clearSwipeVisuals();
    this._isApplyingVisuals = false;
    this._syncButtonState();
    if (this.panelElem && this.panelElem.style.display === "block") {
      this.render();
    }
  }

  _syncButtonState() {
    if (this.btnElem) {
      this.btnElem.classList.toggle("swipe-btn-active", this.isActive);
    }
    if (this.dotElem) {
      this.dotElem.classList.toggle("dot-hidden", !this.isActive);
    }
  }

  _parseTarget(val) {
    if (!val) return null;
    if (val.startsWith("layer:")) {
      return { kind: "layer", key: val.slice(6), raw: val };
    }
    if (val.startsWith("basemap:")) {
      return { kind: "basemap", key: val.slice(8), raw: val };
    }
    return null;
  }

  _getTargetLabel(target) {
    if (!target) return "";
    if (target.kind === "layer") {
      const opt = this.getActiveLayerOptions().find((o) => o.key === target.key);
      return opt ? opt.label : target.key;
    }
    const bm = this.getBasemapOptions().find((o) => o.key === target.key);
    return bm ? (bm.title || bm.label) : target.key;
  }

  /**
   * Localiza el pane o elemento DOM asociado a una capa activa.
   */
  _resolveLayerPane(layerName) {
    if (!window.mapa) return null;

    if (window.activeLayersOrderInstance) {
      window.activeLayersOrderInstance.syncActiveLayersOrder();
      const idx = window.activeLayersOrderInstance.activeOrder.indexOf(layerName);
      if (idx !== -1) {
        const order = window.activeLayersOrderInstance.activeOrder;
        const bottomIndex = order.length - 1 - idx;
        const expectedPane = window.mapa.getPane(`alo-order-pane-${bottomIndex}`);
        if (expectedPane && expectedPane.childNodes.length > 0) {
          return expectedPane;
        }
        window.activeLayersOrderInstance.applyLayerOrder(order);
        const refreshedPane = window.mapa.getPane(`alo-order-pane-${bottomIndex}`);
        if (refreshedPane) return refreshedPane;
      }
    }

    const lyr = window.overlayMaps ? window.overlayMaps[layerName] : null;
    if (lyr) {
      const realOverlay = (lyr._source && lyr._source._overlay) || lyr._overlay || lyr;
      if (realOverlay && realOverlay.options && realOverlay.options.pane) {
        const p = window.mapa.getPane(realOverlay.options.pane);
        if (p) return p;
      }
      const dom =
        (realOverlay && typeof realOverlay.getContainer === "function" && realOverlay.getContainer()) ||
        (realOverlay && typeof realOverlay.getElement === "function" && realOverlay.getElement()) ||
        (realOverlay && realOverlay._container) ||
        null;
      if (dom) {
        return dom.closest(".leaflet-pane") || dom;
      }
    }

    return null;
  }

  _createTempBasemap(basemapKey, paneName, zIndex) {
    if (!window.mapa || typeof L === "undefined") return null;
    const configs = this._getBasemapConfigs();
    const targetKey = basemapKey === "__current__" ? this._getCurrentBasemapKey() : basemapKey;
    const cfg = configs.find((c) => c.nombre === targetKey);
    if (!cfg || !cfg.host) return null;

    let pane = window.mapa.getPane(paneName);
    if (!pane) {
      pane = window.mapa.createPane(paneName);
    }
    pane.style.zIndex = String(zIndex);
    pane.style.pointerEvents = "none";

    const zoomCfg = cfg.zoom || {};
    const tile = L.tileLayer(cfg.host, {
      pane: paneName,
      attribution: cfg.attribution || "",
      minZoom: zoomCfg.min ?? 3,
      maxZoom: zoomCfg.max ?? 21,
      minNativeZoom: zoomCfg.nativeMin ?? zoomCfg.min ?? 3,
      maxNativeZoom: zoomCfg.nativeMax ?? zoomCfg.max ?? 21,
    });
    tile._isSwipeTempLayer = true;

    tile.addTo(window.mapa);
    this._tempBasemaps.push({ tile, paneName });
    return pane;
  }

  _clearSwipeVisuals() {
    const prevApplying = this._isApplyingVisuals;
    this._isApplyingVisuals = true;
    try {
      this._clippedElements.forEach((entry) => {
        if (entry && entry.element) {
          entry.element.style.clip = "";
        }
      });
      this._clippedElements = [];

      this._tempBasemaps.forEach(({ tile, paneName }) => {
        try {
          if (window.mapa && tile && window.mapa.hasLayer(tile)) {
            window.mapa.removeLayer(tile);
          }
          const p = window.mapa && window.mapa.getPane(paneName);
          if (p) p.style.clip = "";
        } catch (e) {}
      });
      this._tempBasemaps = [];

      if (this.dividerElem && this.dividerElem.parentNode) {
        this.dividerElem.remove();
      }
      this.dividerElem = null;

      if (this.floatingPillElem && this.floatingPillElem.parentNode) {
        this.floatingPillElem.remove();
      }
      this.floatingPillElem = null;

      if (this._isDragging) {
        this._handlePointerUp();
      }
    } finally {
      this._isApplyingVisuals = prevApplying;
    }
  }

  _applySwipeVisuals() {
    if (this._layersChangedTimer) {
      clearTimeout(this._layersChangedTimer);
      this._layersChangedTimer = null;
    }
    this._isApplyingVisuals = true;
    try {
      this._clearSwipeVisuals();
      if (!this.isActive || !window.mapa) return;

      const sideA = this._parseTarget(this.leftTarget);
      const sideB = this._parseTarget(this.rightTarget);
      if (!sideA || !sideB || sideA.raw === sideB.raw) return;

      const currentKey = this._getCurrentBasemapKey();

      const setupSide = (target, sideTag, otherTarget) => {
        if (target.kind === "layer") {
          const paneEl = this._resolveLayerPane(target.key);
          if (paneEl) {
            this._clippedElements.push({ side: sideTag, element: paneEl });
          }
          return;
        }

        const isCurrentBasemap = target.key === "__current__" || (currentKey && target.key === currentKey);
        if (isCurrentBasemap) {
          // Si se compara con una capa, el mapa base activo queda sin recortar debajo de la capa.
          // Si se compara contra otro mapa base, recortamos tilePane a este lado.
          if (otherTarget.kind === "basemap") {
            const tilePane = window.mapa.getPane("tilePane");
            if (tilePane) {
              this._clippedElements.push({ side: sideTag, element: tilePane });
            }
          }
          return;
        }

        // Mapa base alternativo (ej. comparado contra el mapa base activo en Mapa base <-> Mapa base)
        const paneName = sideTag === "A" ? "swipe-basemap-left" : "swipe-basemap-right";
        const zIdx = otherTarget.kind === "layer" ? 390 : (sideTag === "A" ? 204 : 205);
        const bmPane = this._createTempBasemap(target.key, paneName, zIdx);
        if (bmPane) {
          this._clippedElements.push({ side: sideTag, element: bmPane });
        }
      };

      setupSide(sideA, "A", sideB);
      setupSide(sideB, "B", sideA);

      this._createDivider(sideA, sideB);
      this._createFloatingPill(sideA, sideB);
      this._updateClip();
    } finally {
      this._isApplyingVisuals = false;
    }
  }

  _createDivider(sideA, sideB) {
    const mapContainer = window.mapa.getContainer();
    if (!mapContainer) return;

    const div = document.createElement("div");
    div.className = `swipe-divider ${this.orientation}`;
    div.id = "swipe-divider";

    const labelA = this._escapeHtml(this._getTargetLabel(sideA));
    const labelB = this._escapeHtml(this._getTargetLabel(sideB));
    const iconCls = this.orientation === "vertical" ? "fa-arrows-left-right" : "fa-arrows-up-down";

    div.innerHTML = `
      <span class="swipe-edge-label side-a" title="${labelA}">${labelA}</span>
      <div class="swipe-handle" title="Arrastra para comparar"><i class="fa-solid ${iconCls}"></i></div>
      <span class="swipe-edge-label side-b" title="${labelB}">${labelB}</span>
    `;

    if (typeof L !== "undefined" && L.DomEvent) {
      L.DomEvent.disableClickPropagation(div);
      L.DomEvent.disableScrollPropagation(div);
    }

    const startDrag = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this._isDragging = true;
      div.classList.add("dragging");
      if (window.mapa && window.mapa.dragging) {
        window.mapa.dragging.disable();
      }
      window.addEventListener("mousemove", this._onPointerMove);
      window.addEventListener("mouseup", this._onPointerUp);
      window.addEventListener("touchmove", this._onPointerMove, { passive: false });
      window.addEventListener("touchend", this._onPointerUp);
    };

    div.addEventListener("mousedown", startDrag);
    div.addEventListener("touchstart", startDrag, { passive: false });

    mapContainer.appendChild(div);
    this.dividerElem = div;
  }

  _createFloatingPill(sideA, sideB) {
    const mapContainer = window.mapa.getContainer();
    if (!mapContainer) return;

    const pill = document.createElement("div");
    pill.className = "swipe-floating-pill";
    pill.id = "swipe-floating-pill";

    const labelA = this._escapeHtml(this._getTargetLabel(sideA));
    const labelB = this._escapeHtml(this._getTargetLabel(sideB));
    const sep = this.orientation === "vertical" ? "↔" : "↕";

    pill.innerHTML = `
      <i class="fa-solid fa-table-columns" style="color: var(--primary-color, #157DB9);"></i>
      <span class="swipe-pill-text" title="${labelA} ${sep} ${labelB}">
        <strong>${labelA}</strong> ${sep} <strong>${labelB}</strong>
      </span>
      <button type="button" class="swipe-pill-btn" id="swipe-pill-config" title="Cambiar capas de la cortina">Ajustar</button>
      <button type="button" class="swipe-pill-btn danger" id="swipe-pill-stop" title="Desactivar cortina">✕</button>
    `;

    if (typeof L !== "undefined" && L.DomEvent) {
      L.DomEvent.disableClickPropagation(pill);
    }

    mapContainer.appendChild(pill);
    this.floatingPillElem = pill;

    const cfgBtn = document.getElementById("swipe-pill-config");
    if (cfgBtn) {
      cfgBtn.onclick = (e) => {
        e.stopPropagation();
        if (this.panelElem) {
          document.querySelectorAll("#menu-content > div").forEach((el) => {
            if (el !== this.panelElem && !el.classList.contains("menuFixed")) {
              el.style.display = "none";
            }
          });
          this.panelElem.style.display = "block";
          this.render();
        }
      };
    }

    const stopBtn = document.getElementById("swipe-pill-stop");
    if (stopBtn) {
      stopBtn.onclick = (e) => {
        e.stopPropagation();
        this.deactivate();
      };
    }
  }

  _handlePointerMove(e) {
    if (!this._isDragging || !window.mapa) return;
    if (e.cancelable) e.preventDefault();

    const rect = window.mapa.getContainer().getBoundingClientRect();
    const clientX = e.touches && e.touches[0] ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches && e.touches[0] ? e.touches[0].clientY : e.clientY;

    if (this.orientation === "vertical") {
      const relX = Math.max(0, Math.min(rect.width, clientX - rect.left));
      this.ratio = rect.width > 0 ? relX / rect.width : 0.5;
    } else {
      const relY = Math.max(0, Math.min(rect.height, clientY - rect.top));
      this.ratio = rect.height > 0 ? relY / rect.height : 0.5;
    }

    this._updateClip();
  }

  _handlePointerUp() {
    this._isDragging = false;
    if (this.dividerElem) {
      this.dividerElem.classList.remove("dragging");
    }
    if (window.mapa && window.mapa.dragging) {
      window.mapa.dragging.enable();
    }
    window.removeEventListener("mousemove", this._onPointerMove);
    window.removeEventListener("mouseup", this._onPointerUp);
    window.removeEventListener("touchmove", this._onPointerMove);
    window.removeEventListener("touchend", this._onPointerUp);
  }

  _updateClip() {
    if (!this.isActive || !window.mapa) return;
    const size = window.mapa.getSize();
    if (!size || size.x <= 0 || size.y <= 0) return;

    const nw = window.mapa.containerPointToLayerPoint([0, 0]);
    const se = window.mapa.containerPointToLayerPoint([size.x, size.y]);

    if (this.orientation === "vertical") {
      const offsetX = Math.round(size.x * this.ratio);
      const clipX = nw.x + offsetX;
      if (this.dividerElem) {
        this.dividerElem.style.left = `${offsetX}px`;
        this.dividerElem.style.top = "0px";
      }
      this._clippedElements.forEach(({ side, element }) => {
        if (!element) return;
        element.style.clip =
          side === "A"
            ? `rect(${nw.y}px, ${clipX}px, ${se.y}px, ${nw.x}px)`
            : `rect(${nw.y}px, ${se.x}px, ${se.y}px, ${clipX}px)`;
      });
    } else {
      const offsetY = Math.round(size.y * this.ratio);
      const clipY = nw.y + offsetY;
      if (this.dividerElem) {
        this.dividerElem.style.top = `${offsetY}px`;
        this.dividerElem.style.left = "0px";
      }
      this._clippedElements.forEach(({ side, element }) => {
        if (!element) return;
        element.style.clip =
          side === "A"
            ? `rect(${nw.y}px, ${se.x}px, ${clipY}px, ${nw.x}px)`
            : `rect(${clipY}px, ${se.x}px, ${se.y}px, ${nw.x}px)`;
      });
    }
  }
}

if (typeof document !== "undefined") {
  const initSwipe = () => {
    if (!window.layerSwipeInstance) {
      new LayerSwipe().createComponent();
    }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSwipe);
  } else {
    setTimeout(initSwipe, 100);
  }
}
