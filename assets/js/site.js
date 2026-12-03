// Diego Delgado Lerma — render de la web pública a partir de content/content.json.
// En modo vista previa (?preview) lee el borrador que guarda el panel de administración.

const DRAFT_KEY = "ddl:draft";
const KNOWN_MARKS = ["carreras", "conciertos", "coberturas"];

const main = document.getElementById("main");
let data = null;
let view = null; // "home" | "room"

const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const markClass = (id) => `mark mark--${KNOWN_MARKS.includes(id) ? id : "otra"}`;

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function fmtDate(d = "") {
  const [y, m, day] = String(d).split("-");
  if (!y) return "";
  if (!m) return y;
  const mm = MONTHS[Number(m) - 1] || m;
  return day ? `${Number(day)} ${mm} ${y}` : `${mm} ${y}`;
}

const isPreview = new URLSearchParams(location.search).has("preview");

async function load() {
  if (isPreview) {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) {
      try {
        const flag = document.createElement("div");
        flag.className = "preview-flag label";
        flag.textContent = "Vista previa del borrador";
        document.body.append(flag);
        return JSON.parse(raw);
      } catch { /* sigue con el publicado */ }
    }
  }
  const res = await fetch("content/content.json", { cache: "no-cache" });
  if (!res.ok) throw new Error(`content.json respondió ${res.status}`);
  return res.json();
}

// ---------- piezas ----------
const categories = () => data.categories || [];
const catName = (id) => categories().find((c) => c.id === id)?.name || id;
const collectionsOf = (id) => (data.collections || []).filter((c) => c.category === id);
const writingOf = (id) => (data.writing || []).filter((w) => !id || w.category === id);

function featured() {
  const f = data.site?.featured || {};
  const col = (data.collections || []).find((c) => c.id === f.collection) || (data.collections || []).find((c) => c.images?.length);
  if (!col) return null;
  const img = col.images[Math.min(Number(f.image) || 0, col.images.length - 1)];
  return { col, img };
}

function frameImg(src, alt, { eager = false, sizes = "" } = {}) {
  return `<div class="exhibit-frame"><img src="${esc(src)}" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"${sizes}></div>`;
}

function heroHTML() {
  const s = data.site || {};
  const [first, ...rest] = (s.name || "").split(" ");
  const f = featured();
  const legend = categories()
    .map((c) => {
      const n = collectionsOf(c.id).length + writingOf(c.id).length;
      return `<li><a href="#sala-${esc(c.id)}"><span class="${markClass(c.id)}" aria-hidden="true"></span>${esc(c.name)}<span class="count">${n} ${n === 1 ? "pieza" : "piezas"}</span></a></li>`;
    })
    .join("");
  return `
  <section class="hero wrap" aria-labelledby="hero-name">
    <div class="grid">
      <h1 class="hero-name" id="hero-name"><span>${esc(first)}</span><span class="last">${esc(rest.join(" "))}</span></h1>
      <div class="hero-side">
        <p class="hero-role">${esc(s.role)}<br><span class="muted">${esc(s.location)}</span></p>
        <p class="hero-intro">${esc(s.intro)}</p>
        <ul class="legend" aria-label="Categorías">${legend}</ul>
        <div class="bauhaus" id="bauhaus" aria-hidden="true">
          <svg viewBox="0 0 100 100"><circle cx="34" cy="38" r="20" fill="#1d4f9e"/><rect x="50" y="46" width="30" height="30" fill="#d42a1e"/><polygon points="30,86 48,56 66,86" fill="#f0b414"/></svg>
        </div>
      </div>
      ${
        f
          ? `<figure class="hero-feature">
        <a href="#/coleccion/${esc(f.col.id)}" aria-label="Ver la colección ${esc(f.col.title)}">${frameImg(f.img.src, f.img.caption, { eager: true })}</a>
        <figcaption class="cartela">
          <span class="k">Obra</span><span>${esc(f.col.title)} — ${esc(f.img.caption)}</span>
          <span class="k">Lugar</span><span>${esc(f.col.place)}${f.col.date ? ", " + esc(fmtDate(f.col.date)) : ""}</span>
          <span class="k">Autor</span><span>${esc(f.img.credit || s.name)}</span>
        </figcaption>
      </figure>`
          : ""
      }
    </div>
  </section>`;
}

function exhibitionHTML() {
  const salas = categories()
    .map((c) => {
      const cols = collectionsOf(c.id);
      const pieces = cols.length
        ? cols
            .map((col) => {
              const cover = col.images?.[Number(col.cover) || 0];
              const n = col.images?.length || 0;
              return `<a class="piece" href="#/coleccion/${esc(col.id)}">
            ${cover ? frameImg(cover.src, cover.caption) : `<div class="exhibit-frame"><div style="aspect-ratio:4/5;background:var(--wall-2)"></div></div>`}
            <h4 class="piece-title">${esc(col.title)}</h4>
            <div class="piece-meta">${esc(col.place || "")}${col.date ? " · " + esc(fmtDate(col.date)) : ""} · ${n} ${n === 1 ? "fotografía" : "fotografías"}</div>
          </a>`;
            })
            .join("")
        : `<div class="empty-wall"><strong>sala en montaje</strong><span>Las fotografías de ${esc(c.name.toLowerCase())} se colgarán aquí próximamente.</span></div>`;
      return `<section class="sala" id="sala-${esc(c.id)}" aria-labelledby="sala-t-${esc(c.id)}">
        <div class="sala-head">
          <h3 class="sala-name" id="sala-t-${esc(c.id)}"><span class="${markClass(c.id)}" aria-hidden="true"></span>${esc(c.name)}</h3>
          <p class="sala-desc">${esc(c.description || "")}</p>
          <span class="sala-count label muted">${cols.length} ${cols.length === 1 ? "colección" : "colecciones"}</span>
        </div>
        <div class="walls">${pieces}</div>
      </section>`;
    })
    .join("");
  return `<section class="section" id="exposicion" aria-labelledby="t-expo"><div class="wrap">
    <div class="section-head"><h2 class="section-title" id="t-expo">exposición</h2>
    <p class="section-note">Fotografía de escenario, pista y calle, ordenada en tres salas. Cada colección se abre como una sala propia.</p></div>
    ${salas}
  </div></section>`;
}

function entryHTML(w) {
  const where = `<span class="entry-where"><span class="${markClass(w.category)}" aria-hidden="true"></span>${esc(w.outlet || "")}${w.section ? " · " + esc(w.section) : ""}${w.url ? "" : ' <span class="pending">enlace pendiente</span>'}</span>`;
  const inner = `
    <span class="entry-date">${esc(fmtDate(w.date))}</span>
    <span class="entry-title">${esc(w.title)}${w.excerpt ? `<span class="entry-excerpt">${esc(w.excerpt)}</span>` : ""}</span>
    ${where}`;
  if (w.url)
    return `<li class="entry" data-cat="${esc(w.category)}"><a href="${esc(w.url)}" target="_blank" rel="noopener">${inner}<span class="entry-go" aria-hidden="true">↗</span><span class="sr-only">(se abre en ${esc(w.outlet || "otra web")})</span></a></li>`;
  return `<li class="entry" data-cat="${esc(w.category)}"><div>${inner}<span class="entry-go" aria-hidden="true"></span></div></li>`;
}

function writingHTML() {
  const all = [...(data.writing || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const chips = [
    `<button class="chip" type="button" data-filter="" aria-pressed="true">todo <span class="n">${all.length}</span></button>`,
    ...categories().map(
      (c) =>
        `<button class="chip" type="button" data-filter="${esc(c.id)}" aria-pressed="false"><span class="${markClass(c.id)}" aria-hidden="true"></span>${esc(c.name)} <span class="n">${writingOf(c.id).length}</span></button>`
    ),
  ].join("");
  return `<section class="section" id="escritos" aria-labelledby="t-escritos"><div class="wrap">
    <div class="section-head"><h2 class="section-title" id="t-escritos">escritos</h2>
    <p class="section-note">Crónicas, entrevistas, reportajes y noticias publicados en prensa. Cada título enlaza a la pieza original.</p></div>
    <div class="filters" role="group" aria-label="Filtrar escritos por categoría">${chips}</div>
    <ol class="index" id="index">${all.map(entryHTML).join("")}</ol>
    <p class="index-empty" id="index-empty" hidden>Todavía no hay escritos en esta categoría.</p>
  </div></section>`;
}

function cvHTML() {
  const s = data.site || {};
  const jobs = (data.experience || [])
    .map(
      (j) => `<article class="job"><div class="job-period">${esc(j.period)}</div><div>
        <h3 class="job-org">${esc(j.org)}</h3><p class="job-role">${esc(j.role)}</p>
        ${j.description ? `<p class="job-desc">${esc(j.description)}</p>` : ""}</div></article>`
    )
    .join("");
  const edu = (data.education || [])
    .map(
      (j) => `<article class="job"><div class="job-period">${esc(j.period)}</div><div>
        <h3 class="job-org">${esc(j.org)}</h3><p class="job-role">${esc(j.role)}</p></div></article>`
    )
    .join("");
  return `<section class="section" id="trayectoria" aria-labelledby="t-cv"><div class="wrap">
    <div class="section-head"><h2 class="section-title" id="t-cv">trayectoria</h2>
    <p class="section-note">Redacciones, medios y proyectos propios en los que ha trabajado.</p></div>
    <div class="cv">
      ${s.portrait ? `<figure class="cv-portrait">${frameImg(s.portrait, s.name)}<figcaption class="cartela"><span class="k">Retrato</span><span>${esc(s.name)}</span></figcaption></figure>` : ""}
      <div class="cv-list">
        <div class="cv-group"><h3 class="cv-group-title label">Experiencia</h3>${jobs}</div>
        ${edu ? `<div class="cv-group"><h3 class="cv-group-title label">Formación</h3>${edu}</div>` : ""}
      </div>
    </div>
  </div></section>`;
}

function contactHTML() {
  const c = data.contact || {};
  const links = (c.links || [])
    .map(
      (l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener me"><span class="ch-label label">${esc(l.label)}</span><span class="ch-handle">${esc(l.handle || l.url)}<span aria-hidden="true">↗</span></span></a></li>`
    )
    .join("");
  const phone = c.phone
    ? `<li><a href="tel:${esc(c.phone.replace(/\s+/g, ""))}"><span class="ch-label label">Teléfono</span><span class="ch-handle">${esc(c.phone)}<span aria-hidden="true">→</span></span></a></li>`
    : "";
  return `<section class="section contact" id="contacto" aria-labelledby="t-contacto"><div class="wrap">
    <div class="section-head"><h2 class="section-title" id="t-contacto">contacto</h2>
    <p class="section-note">${esc(c.note || "Encargos, coberturas, colaboraciones y entrevistas. Escribe directamente.")}</p></div>
    ${c.email ? `<a class="mail" href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ""}
    <ul class="channels">${links}${phone}</ul>
  </div></section>`;
}

function footerHTML() {
  const s = data.site || {};
  return `<footer class="site-footer"><div class="wrap">
    <span>© ${new Date().getFullYear()} ${esc(s.name)}. Fotografías y textos del autor salvo indicación.</span>
    <span>${esc(s.location || "")}</span>
  </div></footer>`;
}

// ---------- vistas ----------
function renderHome() {
  view = "home";
  document.title = `${data.site?.name} — ${data.site?.role}`;
  main.innerHTML = `<div class="reveal">${heroHTML()}</div>${exhibitionHTML()}${writingHTML()}${cvHTML()}${contactHTML()}${footerHTML()}`;
  bindFilters();
  startBauhaus();
}

function renderRoom(id) {
  const col = (data.collections || []).find((c) => c.id === id);
  if (!col) {
    view = "room";
    main.innerHTML = `<div class="state"><h1>esta sala no existe</h1><p><a href="#/">Volver a la exposición</a></p></div>`;
    return;
  }
  view = "room";
  document.title = `${col.title} — ${data.site?.name}`;
  const figs = (col.images || [])
    .map(
      (img, i) => `<figure>
      <button type="button" data-open="${i}" aria-label="Ampliar fotografía ${i + 1}: ${esc(img.caption)}">${frameImg(img.src, img.caption, { eager: i < 2 })}</button>
      <figcaption><span class="no">${String(i + 1).padStart(2, "0")}</span><span>${esc(img.caption)}<span class="credit">${esc(img.credit || data.site?.name)}</span></span></figcaption>
    </figure>`
    )
    .join("");
  main.innerHTML = `<article class="room wrap" aria-labelledby="room-t">
    <a class="back" href="#sala-${esc(col.category)}"><span class="arrow" aria-hidden="true">←</span> volver a ${esc(catName(col.category).toLowerCase())}</a>
    <header class="room-head">
      <h1 class="room-title" id="room-t">${esc(col.title)}</h1>
      <div class="room-info">
        <div class="cartela">
          <span class="k">Sala</span><span><span class="${markClass(col.category)}" aria-hidden="true"></span> ${esc(catName(col.category))}</span>
          ${col.place ? `<span class="k">Lugar</span><span>${esc(col.place)}</span>` : ""}
          ${col.date ? `<span class="k">Fecha</span><span>${esc(fmtDate(col.date))}</span>` : ""}
          <span class="k">Piezas</span><span>${col.images?.length || 0}</span>
          ${col.article ? `<span class="k">Texto</span><span><a href="${esc(col.article)}" target="_blank" rel="noopener">Leer la crónica ↗</a></span>` : ""}
        </div>
        ${col.description ? `<p>${esc(col.description)}</p>` : ""}
      </div>
    </header>
    <div class="hang">${figs || `<div class="empty-wall"><strong>colección vacía</strong><span>Aún no hay fotografías colgadas.</span></div>`}</div>
  </article>${footerHTML()}`;
  main.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => openViewer(col, Number(b.dataset.open), b)));
  window.scrollTo({ top: 0 });
}

function bindFilters() {
  const chips = main.querySelectorAll(".chip");
  const entries = main.querySelectorAll(".entry");
  const empty = main.querySelector("#index-empty");
  chips.forEach((chip) =>
    chip.addEventListener("click", () => {
      const f = chip.dataset.filter;
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
      let shown = 0;
      entries.forEach((e) => {
        const on = !f || e.dataset.cat === f;
        e.hidden = !on;
        if (on) shown++;
      });
      empty.hidden = shown > 0;
    })
  );
}

// ---------- visor ----------
const viewer = document.getElementById("viewer");
const vImg = document.getElementById("viewer-img");
let vState = null;
function showViewer(i) {
  const { col } = vState;
  const n = col.images.length;
  vState.i = (i + n) % n;
  const img = col.images[vState.i];
  vImg.classList.add("is-loading");
  vImg.onload = () => vImg.classList.remove("is-loading");
  vImg.src = img.src;
  vImg.alt = img.caption || "";
  document.getElementById("viewer-count").textContent = `${col.title} · ${vState.i + 1} / ${n}`;
  document.getElementById("viewer-caption").innerHTML = `${esc(img.caption)}<span class="credit">${esc(img.credit || data.site?.name)}</span>`;
}
function openViewer(col, i, opener) {
  vState = { col, i, opener };
  viewer.hidden = false;
  requestAnimationFrame(() => viewer.classList.add("is-open"));
  document.body.style.overflow = "hidden";
  showViewer(i);
  document.getElementById("viewer-close").focus();
}
function closeViewer() {
  viewer.classList.remove("is-open");
  document.body.style.overflow = "";
  setTimeout(() => (viewer.hidden = true), 350);
  vState?.opener?.focus();
  vState = null;
}
document.getElementById("viewer-close").addEventListener("click", closeViewer);
document.getElementById("viewer-prev").addEventListener("click", () => showViewer(vState.i - 1));
document.getElementById("viewer-next").addEventListener("click", () => showViewer(vState.i + 1));
viewer.addEventListener("click", (e) => { if (e.target.classList.contains("viewer-stage")) closeViewer(); });
document.addEventListener("keydown", (e) => {
  if (!vState) return;
  if (e.key === "Escape") closeViewer();
  if (e.key === "ArrowRight") showViewer(vState.i + 1);
  if (e.key === "ArrowLeft") showViewer(vState.i - 1);
  if (e.key === "Tab") {
    const f = [...viewer.querySelectorAll("button")];
    const idx = f.indexOf(document.activeElement);
    if (e.shiftKey && idx <= 0) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && idx === f.length - 1) { e.preventDefault(); f[0].focus(); }
  }
});

// ---------- composición 3D ----------
function startBauhaus() {
  const host = document.getElementById("bauhaus");
  if (!host) return;
  import("./bauhaus3d.js").then((m) => m.mount(host)).catch(() => { /* queda la composición SVG */ });
}

// ---------- enrutado ----------
function route() {
  const h = location.hash;
  if (h.startsWith("#/coleccion/")) return renderRoom(decodeURIComponent(h.slice(12)));
  if (view !== "home") renderHome();
  if (h === "#/" || h === "") return window.scrollTo({ top: 0 });
  const el = document.getElementById(h.slice(1));
  if (el) el.scrollIntoView();
}

load()
  .then((d) => {
    data = d;
    route();
    window.addEventListener("hashchange", route);
    if (isPreview) window.addEventListener("storage", (e) => { if (e.key === DRAFT_KEY) location.reload(); });
  })
  .catch((err) => {
    main.innerHTML = `<div class="state"><h1>no se pudo abrir la exposición</h1><p>${esc(err.message)}. Recarga la página en unos segundos.</p></div>`;
  });
