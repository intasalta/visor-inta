/**
 * Represents a utility class to get data from various sources.
 */
class DataGetter {
  constructor() { }

  /**
   * Loads the content of a Markdown file from the specified URL and selects the specified lines.
   * @param {string} url - The URL of the Markdown file.
   * @param {number} from - The index of the first line to select.
   * @param {number} to - The index of the last line to select.
   * @returns {Promise<string>} - A promise that resolves with the selected text from the Markdown file.
   */
  loadMD(url, from, to) {
    return fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.text();
      })
      .then((markdown) => {
        const html =
          typeof marked !== "undefined" && typeof marked.parse === "function"
            ? marked.parse(markdown)
            : typeof marked === "function"
            ? marked(markdown)
            : markdown;
        const lines = html.split("\n");
        const selectedLines = lines.slice(from, to);
        return selectedLines.join("\n");
      })
      .catch((error) => {
        console.error("Error loading the Markdown file:", error);
        return "";
      });
  }

  /**
   * Fetches data from the specified source URL using the fetch API.
   * @param {string} source - The URL of the data source.
   * @returns {Promise<any>} - A promise that resolves with the fetched data or null if an error occurs.
   */
  async fetchData(source) {
    try {
      const response = await fetch(source);

      if (!response.ok) {
        throw new Error(`An error has occurred: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error(`Failed to fetch data from ${source}:`, error);
      return null;
    }
  }
}

/**
 * Represents the About Us section.
 */
class AboutUs {
  constructor() {
    this.imgInDisplay = -1;
    this.thereIsAImg = false;
    this.contributors = [];
    this.tabs = [
      {
        name: "Acerca",
        id: "load-readme",
      },
      {
        name: "Funciones",
        id: "load-functions",
      }/* ,
      {
        name: 'Colaboradores',
        id: 'load-colaboradores',
      } */,
    ];
    this.dataGetter = new DataGetter();
    this.check();
  }

  /**
   * Creates the About Us modal and its content.
   */
  createModalAbout() {
    const principalContainer = new AboutUsModal();
    principalContainer.createElement(this.tabs);

    this.addReadmeContent();
    this.addFunctionsContent();
    //this.addContributorsContent();
  }

  /* *
   * Adds the contributors content to the contributors container.

  addContributorsContent() {
    this.contributors.sort((a, b) => a.login.localeCompare(b.login));
    this.contributors.forEach((contributor, i) => {
      if (contributor.login.toLowerCase() === "dependabot[bot]") {
        return;
      }
      const card = document.createElement('div');
      card.className = "contributor-card";
      card.title = "Visitar GitHub";
      card.addEventListener('click', () => {
        this.goTo(contributor.html_url);
      });

      const presentImg = document.createElement('img');
      presentImg.src = contributor.avatar_url;

      const userName = document.createElement('p');
      userName.innerHTML = contributor.login;

      presentImg.className = "contributor-img";
      userName.className = "contributor-user";

      card.appendChild(presentImg);
      card.appendChild(userName);

      const contributorContainer = document.getElementById("contributors-container");
      contributorContainer.appendChild(card);
    });
  }
 */

  /**
   * Renders Markdown text to HTML using marked v4+ / legacy or a lightweight fallback.
   * @param {string} markdown
   * @returns {string}
   */
  _renderMarkdown(markdown) {
    if (!markdown) return "";
    if (typeof marked !== "undefined") {
      if (typeof marked.parse === "function") return marked.parse(markdown);
      if (typeof marked === "function") return marked(markdown);
    }
    return markdown
      .split(/\r?\n/)
      .map((line) => {
        const t = line.trim();
        if (!t) return "";
        if (t.startsWith("### ")) return `<h3>${t.slice(4)}</h3>`;
        if (t.startsWith("- ")) {
          return `<ul><li>${t.slice(2).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")}</li></ul>`;
        }
        return `<p>${t.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")}</p>`;
      })
      .join("\n")
      .replace(/<\/ul>\s*<ul>/g, "");
  }

  /**
   * Adds the functions content to the functions container.
   */
  addFunctionsContent() {
    const functionsContainer = document.getElementById("functions-container");
    if (functionsContainer) {
      functionsContainer.innerHTML =
        '<div style="padding: 20px; text-align: center; color: #64748b;">Cargando funcionalidades...</div>';
    }

    fetch("src/docs/features.md?v=20261230b")
      .then((response) => {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.text();
      })
      .then((markdown) => {
        if (!markdown) return;
        const html = this._renderMarkdown(markdown);
        const container = document.getElementById("functions-container");
        if (container) {
          const wrapper = document.createElement("div");
          wrapper.className = "features-content-wrapper";
          wrapper.style.margin = "10px 20px 20px 20px";
          wrapper.style.lineHeight = "1.5";
          wrapper.style.textAlign = "left";
          wrapper.innerHTML = html;
          container.innerHTML = "";
          container.appendChild(wrapper);
        }
      })
      .catch((error) => {
        console.error("Error loading functions:", error);
        const container = document.getElementById("functions-container");
        if (container) {
          container.innerHTML =
            '<div style="padding: 20px; color: #b91c1c;">No se pudo cargar el listado de funcionalidades.</div>';
        }
      });
  }

  /**
   * Adds the readme content to the readme container.
   */
  addReadmeContent() {
    const innerReadmeText = document.createElement("div");
    innerReadmeText.style.margin = "20px 25px";
    innerReadmeText.style.lineHeight = "1.6";
    innerReadmeText.style.textAlign = "justify";

    const initialVersion =
      typeof IDGEO_VERSION !== "undefined" ? IDGEO_VERSION : "v2.0.0 (30/12/2026)";
    const baseVersion =
      typeof IDGEO_BASE_VERSION !== "undefined" ? IDGEO_BASE_VERSION : "Base Argenmap v1.27.2";

    innerReadmeText.innerHTML = `
      <h3 style="margin-top: 0; color: var(--primary-color, #157DB9); text-align: center; font-weight: bold;">INTA Digital GEO (ID GEO)</h3>
      <div class="about-version-row">
        <span class="about-version-badge" title="Versión actual de INTA Digital GEO">
          <i class="fa-solid fa-code-branch"></i>
          <span>ID GEO <strong id="about-version-text">${initialVersion}</strong></span>
        </span>
        <span class="about-base-badge" title="Plataforma base tecnológica">
          <i class="fa-solid fa-layer-group"></i>
          <span>${baseVersion}</span>
        </span>
      </div>
      <p style="margin-top: 15px; font-size: 14px; color: #333;">
        <strong>ID GEO</strong> es el visor geoespacial oficial del <strong>Instituto Nacional de Tecnología Agropecuaria (INTA)</strong>, desarrollado para centralizar, explorar y consultar la información geográfica producida por los distintos nodos y estaciones experimentales del INTA distribuidos en todo el territorio nacional.
      </p>
      <p style="margin-top: 15px; margin-bottom: 20px; font-size: 14px; color: #333;">
        Este desarrollo toma como base tecnológica la plataforma de código abierto <strong>Argenmap</strong> creada por el <strong>Instituto Geográfico Nacional (IGN)</strong>, incorporando extensiones analíticas, geoprocesos y adaptaciones específicas para el sector agropecuario, los recursos naturales y el ordenamiento territorial.
      </p>
      <p style="font-size: 13px; color: #475569; background: #f0f7fb; border-left: 3px solid var(--primary-color, #157DB9); padding: 10px 12px; border-radius: 4px;">
        <i class="fa-solid fa-circle-info" style="color: var(--primary-color, #157DB9); margin-right: 6px;"></i>
        Consultá la pestaña <strong>Funciones</strong> para ver el detalle completo de las herramientas, geoprocesos y mejoras incorporadas en el visor.
      </p>
    `;

    let readmeContainer = document.getElementById("readme-container");
    if (readmeContainer) {
      readmeContainer.prepend(innerReadmeText);
    }

    let linkRepo = document.getElementById("link-to-repo");
    if (linkRepo) {
      linkRepo.addEventListener("click", () => {
        this.goTo("https://github.com/intasalta/visor-inta");
      });
    }

    fetch("src/docs/version?v=20261230b")
      .then((response) => (response.ok ? response.text() : ""))
      .then((ver) => {
        const cleanVer = (ver || "").trim();
        const el = document.getElementById("about-version-text");
        if (el && cleanVer) {
          el.textContent = cleanVer;
        }
      })
      .catch(() => {});
  }

  /**
   * Navigates to the specified URL.
   * @param {string} url - The URL to navigate to.
   */
  goTo(url) {
    window.open(url, "_blank");
  }

  /**
   * Shows the specified tab.
   * @param {number} tabIndex - The index of the tab to show.
   */
  showTab(tabIndex) {
    const contentToDisplay = document.querySelectorAll(".content-about-tab");
    contentToDisplay.forEach((el) =>
      el.classList.add("content-about-deactivate"),
    );
    contentToDisplay[tabIndex].classList.remove("content-about-deactivate");

    const tabsToDisplay = document.querySelectorAll(".tab");
    tabsToDisplay.forEach((el) => el.classList.remove("tab-active"));
    tabsToDisplay[tabIndex].classList.add("tab-active");
  }

  /**
   * Toggles the visibility of the About Us modal.
   */
  toggleOpen() {
    if (!this.isVisible) {
      this.createModalAbout();
      this.showTab(0);
      this.isVisible = true;
    } else {
      const aboutPopup = document.getElementById("whole-about");
      if (aboutPopup) {
        aboutPopup.remove();
      }
      this.isVisible = false;
    }
  }

  /**
   * Añade un punto de notificación al elemento especificado solo si no se mostró antes.
   * @param {string} id - El ID del elemento al que se le agrega el punto de notificación.
   */
  addNoti(id) {
    if (document.getElementById("notification-dot")) return;
    localStorage.setItem("notificationDotShown", "true");
    const target = document.getElementById(id);
    if (target) {
      const dot = document.createElement("div");
      dot.className = "notification-dot";
      dot.id = "notification-dot";
      target.appendChild(dot);
    } else {
      this.waitForElementAndAddNoti(id);
    }
  }

  /**
   * Espera a que el elemento esté en el DOM y luego agrega el punto de notificación.
   * @param {string} id - El ID del elemento objetivo.
   */
  waitForElementAndAddNoti(id) {
    const targetNode = document.getElementById(id);
    if (targetNode) {
      this.addNoti(id);
      return;
    }
    const observer = new MutationObserver((mutations, obs) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.id === id) {
            this.addNoti(id);
            obs.disconnect();
            return;
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  /**
   * Verifica si hay funciones nuevas y muestra el dot solo la primera vez que hay un cambio.
   */
  check() {
    fetch("src/docs/features.md?v=20261230b")
      .then((response) => (response.ok ? response.text() : ""))
      .then((markdown) => {
        if (!markdown) return;
        const lines = markdown.split("\n").filter((l) => l.trim().startsWith("-"));
        const count = lines.length;
        const lastFunctionSeen = localStorage.getItem("lastFunctionSeen");
        const notificationDotShown = localStorage.getItem("notificationDotShown") === "true";
        if (lastFunctionSeen === null || parseInt(lastFunctionSeen, 10) < count) {
          if (!notificationDotShown || parseInt(lastFunctionSeen, 10) < count) {
            this.addNoti("developerLogo");
            localStorage.setItem("lastFunctionSeen", count);
            localStorage.setItem("notificationDotShown", "true");
          }
        }
      })
      .catch((err) => console.error(err));
  }
}

const modalAboutUs = new AboutUs();
const dataGetter = new DataGetter();

/*
(async function initializeAboutUs() {
    const contributorsData = await dataGetter.fetchData('https://api.github.com/repos/ign-argentina/argenmap/contributors');
    modalAboutUs.contributors = contributorsData;
})();
*/
