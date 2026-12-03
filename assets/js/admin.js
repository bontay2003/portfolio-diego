// Panel de administración de la web de Diego Delgado Lerma.
// Edita content/content.json con un borrador local (localStorage) y publica
// en GitHub con un único commit (fotos nuevas + content.json). Vercel redespliega solo.

const DRAFT_KEY = "ddl:draft";
const PUB_KEY = "ddl:published-stamp";
const GH_KEY = "ddl:github";
const GH_DEFAULTS = { owner: "bontay2003", repo: "portfolio-diego", branch: "main", token: "" };
const MAX_SIDE = 2400;
const JPEG_Q = 0.84;

const panel = document.getElementById("panel");
const tabsEl = document.getElementById("tabs");
const statusEl = document.getElementById("status");

let data = null;
let tab = "portada";
const openItems = new Set(); // rutas de <details> abiertos

// ---------- utilidades ----------
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slug = (s = "") =>
  String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "sin-titulo";
const uniqueId = (base, list) => {
  let id = slug(base), n = 2;
  while (list.some((x) => x.id === id)) id = `${slug(base)}-${n++}`;
  return id;
};
const imgSrc = (s = "") => (/^(data:|blob:|https?:|\/)/.test(s) ? s : `../${s}`);

function getPath(path) { return path.split(".").reduce((o, k) => (o == null ? o : o[k]), data); }
function setPath(path, value) {
  const keys = path.split(".");
  const last = keys.pop();
  const target = keys.reduce((o, k) => (o[k] ??= /^\d+$/.test(k) ? [] : {}), data);
  target[last] = value;
}

let toastTimer;
function toast(msg, error = false) {
  let t = document.querySelector(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
  t.textContent = msg;
  t.classList.toggle("is-error", error);
  t.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("is-on"), error ? 6000 : 3200);
}

// ---------- borrador ----------
function isDirty() { return String(data?.updatedAt || "") !== String(localStorage.getItem(PUB_KEY) || ""); }
function paintStatus() {
  const dirty = isDirty();
  statusEl.textContent = dirty ? "Cambios sin publicar" : "Todo publicado";
  statusEl.className = `status label ${dirty ? "is-dirty" : "is-ok"}`;
}
function save() {
  data.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
  } catch {
    toast("El borrador no cabe en el navegador (demasiadas fotos nuevas). Publica ahora para guardarlas.", true);
  }
  paintStatus();
}

async function load() {
  let published = null;
  try {
    const r = await fetch("../content/content.json", { cache: "no-cache" });
    if (r.ok) published = await r.json();
  } catch { /* sin conexión: se usará el borrador */ }
  let draft = null;
  try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); } catch { /* borrador corrupto */ }
  if (draft && (!published || String(draft.updatedAt || "") >= String(published.updatedAt || ""))) return draft;
  if (published) {
    if (!localStorage.getItem(PUB_KEY)) localStorage.setItem(PUB_KEY, String(published.updatedAt || ""));
    return published;
  }
  throw new Error("No se pudo leer content/content.json");
}

// ---------- campos ----------
function field(def, path) {
  const v = getPath(path) ?? "";
  const id = `f-${path.replace(/\./g, "-")}`;
  const cls = def.width === "full" ? "field field--full" : def.width === "third" ? "field field--third" : "field";
  const hint = def.hint ? `<span class="hint" id="${id}-h">${esc(def.hint)}</span>` : "";
  const desc = def.hint ? ` aria-describedby="${id}-h"` : "";
  const req = def.required ? " required" : "";
  if (def.type === "checkbox")
    return `<div class="${cls} check"><input type="checkbox" id="${id}" data-path="${path}"${v ? " checked" : ""}${desc}><label for="${id}">${esc(def.label)}</label>${hint}</div>`;
  if (def.type === "textarea")
    return `<div class="${cls}"><label for="${id}">${esc(def.label)}</label><textarea id="${id}" data-path="${path}"${desc}>${esc(v)}</textarea>${hint}</div>`;
  if (def.type === "select") {
    const opts = def.options().map((o) => `<option value="${esc(o.value)}"${String(o.value) === String(v) ? " selected" : ""}>${esc(o.label)}</option>`).join("");
    return `<div class="${cls}"><label for="${id}">${esc(def.label)}</label><select id="${id}" data-path="${path}"${def.rerender ? " data-rerender" : ""}${desc}>${opts}</select>${hint}</div>`;
  }
  if (def.type === "image")
    return `<div class="${cls}"><span class="flabel">${esc(def.label)}</span><div class="img-field">
      ${v ? `<img class="thumb" src="${esc(imgSrc(v))}" alt="">` : `<div class="thumb thumb--empty">Sin imagen</div>`}
      <div class="img-controls">
        <input class="input" id="${id}" data-path="${path}" value="${/^data:/.test(v) ? "" : esc(v)}" placeholder="${/^data:/.test(v) ? "Imagen nueva: se subirá al publicar" : "assets/img/… o https://…"}" aria-label="${esc(def.label)} (ruta o URL)">
        <span class="btn btn--sm upload">Subir archivo<input type="file" accept="image/*" data-upload="${path}" aria-label="Subir ${esc(def.label)}"></span>
      </div></div>${hint}</div>`;
  return `<div class="${cls}"><label for="${id}">${esc(def.label)}</label><input class="input" id="${id}" type="${def.type || "text"}" data-path="${path}" value="${esc(v)}"${def.placeholder ? ` placeholder="${esc(def.placeholder)}"` : ""}${req}${desc}>${hint}</div>`;
}
const fields = (defs, base) => `<div class="fields">${defs.map((d) => field(d, `${base}.${d.key}`)).join("")}</div>`;

const catOptions = () => (data.categories || []).map((c) => ({ value: c.id, label: c.name }));

// ---------- listas ----------
function list(path, cfg) {
  const items = getPath(path) || [];
  const rows = items
    .map((item, i) => {
      const p = `${path}.${i}`;
      const open = openItems.has(p) ? " open" : "";
      return `<details class="item" data-item="${p}"${open}>
        <summary><span class="chev" aria-hidden="true">›</span><span class="sum-title" data-sum="${p}">${esc(cfg.title(item) || "sin título")}</span>${item.featured ? '<span class="sum-star">Destacado</span>' : ""}<span class="sum-meta">${esc(cfg.meta?.(item) || "")}</span></summary>
        <div class="item-body">
          ${fields(cfg.fields, p)}
          ${cfg.extra ? cfg.extra(item, p) : ""}
          <div class="item-tools">
            <button class="btn btn--sm" type="button" data-act="up" data-path="${path}" data-i="${i}"${i === 0 ? " disabled" : ""}>Subir</button>
            <button class="btn btn--sm" type="button" data-act="down" data-path="${path}" data-i="${i}"${i === items.length - 1 ? " disabled" : ""}>Bajar</button>
            <button class="btn btn--sm btn--danger" type="button" data-act="del" data-path="${path}" data-i="${i}">Eliminar</button>
          </div>
        </div>
      </details>`;
    })
    .join("");
  return `<div class="items">${rows || `<p class="empty-note">${esc(cfg.empty)}</p>`}</div>
    <div class="add-row"><button class="btn" type="button" data-act="add" data-path="${path}">${esc(cfg.addLabel)}</button></div>`;
}

const LISTS = {
  categories: {
    title: (c) => c.name, meta: (c) => `${(data.collections || []).filter((x) => x.category === c.id).length} colecciones · ${(data.writing || []).filter((x) => x.category === c.id).length} escritos`,
    fields: [{ key: "name", label: "Nombre de la categoría", required: true }, { key: "description", label: "Descripción breve" }, { key: "cover", label: "Imagen de portada (opcional)", type: "image", width: "full", hint: "Si la dejas vacía se usa la portada de su primera colección." }],
    empty: "No hay categorías.", addLabel: "+ Nueva categoría",
    create: () => ({ id: uniqueId("nueva-categoria", data.categories), name: "Nueva categoría", description: "", cover: "" }),
    canDelete: (c) => {
      const n = (data.collections || []).filter((x) => x.category === c.id).length + (data.writing || []).filter((x) => x.category === c.id).length;
      return n ? `Mueve antes a otra categoría sus ${n} piezas.` : "";
    },
  },
  collections: {
    title: (c) => c.title, meta: (c) => `${(data.categories || []).find((k) => k.id === c.category)?.name || "sin categoría"} · ${c.images?.length || 0} fotos`,
    fields: [
      { key: "title", label: "Título", required: true },
      { key: "category", label: "Categoría", type: "select", options: catOptions },
      { key: "place", label: "Lugar", placeholder: "Movistar Arena, Madrid" },
      { key: "date", label: "Fecha", placeholder: "2025-04", hint: "AAAA-MM-DD, AAAA-MM o AAAA" },
      { key: "article", label: "Enlace al texto (opcional)", type: "url", width: "full", placeholder: "https://…" },
      { key: "description", label: "Texto de la colección", type: "textarea", width: "full" },
    ],
    extra: (c, p) => photos(c, p),
    empty: "Todavía no hay colecciones.", addLabel: "+ Nueva colección",
    create: () => ({ id: uniqueId("nueva-coleccion", data.collections), title: "", category: data.categories?.[0]?.id || "", place: "", date: "", description: "", article: "", cover: 0, images: [] }),
  },
  writing: {
    title: (w) => w.title, meta: (w) => `${w.outlet || ""} · ${w.date || "sin fecha"}`,
    fields: [
      { key: "title", label: "Titular", required: true, width: "full" },
      { key: "outlet", label: "Medio", placeholder: "El Generacional" },
      { key: "section", label: "Sección", placeholder: "Música" },
      { key: "date", label: "Fecha", width: "third", placeholder: "2025-04-04", hint: "AAAA-MM-DD" },
      { key: "category", label: "Categoría", type: "select", options: catOptions, width: "third" },
      { key: "url", label: "Enlace", type: "url", width: "third", placeholder: "https://…", hint: "Sin enlace aparece como «pendiente»" },
      { key: "excerpt", label: "Entradilla", type: "textarea", width: "full", hint: "En la web se recorta a dos líneas." },
      { key: "featured", label: "Destacado: aparece en la selección principal (máximo 6, en el orden de esta lista)", type: "checkbox", width: "full" },
    ],
    empty: "Todavía no hay trabajos.", addLabel: "+ Nuevo trabajo",
    create: () => ({ id: uniqueId("nuevo-escrito", data.writing), title: "", outlet: "", section: "", date: new Date().toISOString().slice(0, 10), category: data.categories?.[0]?.id || "", url: "", excerpt: "", featured: false }),
  },
  experience: {
    title: (j) => j.org, meta: (j) => j.period,
    fields: [
      { key: "org", label: "Medio o empresa", required: true },
      { key: "role", label: "Puesto" },
      { key: "period", label: "Periodo", placeholder: "Febrero 2025 – Actualidad" },
      { key: "description", label: "Descripción", type: "textarea", width: "full" },
    ],
    empty: "Sin experiencia añadida.", addLabel: "+ Nuevo puesto",
    create: () => ({ id: uniqueId("puesto", data.experience), org: "", role: "", period: "", description: "" }),
  },
  education: {
    title: (j) => j.org, meta: (j) => j.period,
    fields: [{ key: "org", label: "Centro", required: true }, { key: "role", label: "Titulación" }, { key: "period", label: "Periodo" }],
    empty: "Sin formación añadida.", addLabel: "+ Nueva formación",
    create: () => ({ id: uniqueId("formacion", data.education), org: "", role: "", period: "" }),
  },
  "contact.links": {
    title: (l) => l.label, meta: (l) => l.handle,
    fields: [{ key: "label", label: "Red o web", placeholder: "Instagram", hint: "«Instagram» y «LinkedIn» muestran su logotipo." }, { key: "handle", label: "Texto visible", placeholder: "@usuario" }, { key: "url", label: "Enlace", type: "url", width: "full" }],
    empty: "Sin enlaces.", addLabel: "+ Nuevo enlace",
    create: () => ({ label: "", handle: "", url: "" }),
  },
};

function photos(col, p) {
  const cover = Number(col.cover) || 0;
  const imgs = (col.images || [])
    .map((img, j) => `<div class="photo${j === cover ? " is-cover" : ""}">
      <img src="${esc(imgSrc(img.src))}" alt="" loading="lazy">
      <span class="no">${String(j + 1).padStart(2, "0")}${j === cover ? " · Portada" : ""}</span>
      <input class="input" data-path="${p}.images.${j}.caption" value="${esc(img.caption)}" placeholder="Pie de foto" aria-label="Pie de foto ${j + 1}">
      <input class="input" data-path="${p}.images.${j}.credit" value="${esc(img.credit)}" placeholder="Autor" aria-label="Autor de la foto ${j + 1}">
      <div class="row">
        <button class="btn btn--sm" type="button" data-act="cover" data-path="${p}" data-i="${j}"${j === cover ? " disabled" : ""}>Portada</button>
        <button class="btn btn--sm" type="button" data-act="up" data-path="${p}.images" data-i="${j}"${j === 0 ? " disabled" : ""} aria-label="Mover foto ${j + 1} antes">←</button>
        <button class="btn btn--sm" type="button" data-act="down" data-path="${p}.images" data-i="${j}"${j === col.images.length - 1 ? " disabled" : ""} aria-label="Mover foto ${j + 1} después">→</button>
        <button class="btn btn--sm btn--danger" type="button" data-act="del" data-path="${p}.images" data-i="${j}">Quitar</button>
      </div>
    </div>`)
    .join("");
  return `<div class="field field--full" style="margin-top:22px"><span class="flabel">Fotografías (${col.images?.length || 0})</span>
    <div class="photos">${imgs}</div>
    <div class="dropzone" data-drop="${p}">
      <span>Arrastra aquí las fotos o elige varias a la vez. Se reducen a ${MAX_SIDE}px antes de subirlas.</span>
      <span class="btn upload">Añadir fotografías<input type="file" accept="image/*" multiple data-photos="${p}" aria-label="Añadir fotografías a la colección"></span>
    </div></div>`;
}

// ---------- pestañas ----------
const TABS = [
  { id: "portada", label: "Portada", count: () => "", render: renderSite },
  { id: "categorias", label: "Categorías", count: () => data.categories?.length, render: () => head("Categorías de fotografía", "Carreras, conciertos y coberturas ordenan las fotografías y los trabajos. Puedes añadir más y ponerles imagen de portada.") + list("categories", LISTS.categories) },
  { id: "colecciones", label: "Colecciones", count: () => data.collections?.length, render: () => head("Colecciones", "Cada colección es una serie de fotografías dentro de una categoría. Elige la categoría, sube las fotos y escribe sus pies.") + list("collections", LISTS.collections) },
  { id: "trabajos", label: "Trabajos", count: () => data.writing?.length, render: () => head("Trabajos periodísticos", "Marca como «destacado» los que más interés hayan tenido: salen primero, en el orden de esta lista (usa subir y bajar). El listado completo se ordena solo por fecha.") + list("writing", LISTS.writing) },
  { id: "trayectoria", label: "Trayectoria", count: () => (data.experience?.length || 0) + (data.education?.length || 0), render: () => head("Trayectoria", "Experiencia profesional y formación, en el orden en que quieres que aparezcan.") + `<h2 class="label" style="margin:0 0 14px">Experiencia</h2>` + list("experience", LISTS.experience) + `<h2 class="label" style="margin:48px 0 14px">Formación</h2>` + list("education", LISTS.education) },
  { id: "contacto", label: "Contacto", count: () => "", render: renderContact },
  { id: "publicar", label: "Publicar", count: () => "", render: renderPublish },
];

function head(title, help) {
  return `<div class="panel-head"><div><h1 class="panel-title">${esc(title)}</h1><p class="panel-help">${esc(help)}</p></div></div>`;
}

function renderSite() {
  data.site ??= {};
  data.site.featured ??= {};
  const cols = (data.collections || []).filter((c) => c.images?.length);
  const fcol = cols.find((c) => c.id === data.site.featured.collection) || cols[0];
  return head("Portada", "Nombre, presentación, retrato, la fotografía destacada de la entrada y la portada de la sección de fotografía.") +
    fields([
      { key: "name", label: "Nombre completo", required: true },
      { key: "role", label: "Profesión" },
      { key: "location", label: "Ciudad" },
      { key: "intro", label: "Presentación", type: "textarea", width: "full", hint: "Dos o tres líneas. Aparece junto al nombre." },
      { key: "portrait", label: "Retrato (trayectoria)", type: "image", width: "full" },
      { key: "photoCover", label: "Portada de la sección Fotografía", type: "image", width: "full", hint: "Mejor una foto horizontal." },
      { key: "photoIntro", label: "Frase de la sección Fotografía", width: "full", placeholder: "Carreras, conciertos y coberturas: fotografía de pista, escenario y calle." },
      { key: "archiveUrl", label: "Archivo externo de fotos (opcional)", type: "url", width: "full", placeholder: "https://… (Google Drive, Flickr, Pixieset…)", hint: "Si lo rellenas aparece el enlace «Archivo completo externo» junto a «Ver todas las fotografías»." },
    ], "site") +
    `<h2 class="label" style="margin:40px 0 14px">Fotografía destacada</h2>` +
    `<div class="fields">${field({ key: "collection", label: "Colección", type: "select", rerender: true, options: () => cols.map((c) => ({ value: c.id, label: c.title })) }, "site.featured.collection")}
     ${field({ key: "image", label: "Fotografía", type: "select", options: () => (fcol?.images || []).map((im, j) => ({ value: j, label: `${j + 1}. ${im.caption}`.slice(0, 80) })) }, "site.featured.image")}</div>`;
}

function renderContact() {
  data.contact ??= { links: [] };
  return head("Contacto", "Teléfono, correo, redes y el formulario de peticiones.") +
    fields([
      { key: "email", label: "Correo electrónico", type: "email" },
      { key: "phone", label: "Teléfono (opcional)", type: "tel" },
      { key: "note", label: "Frase de contacto (opcional)", width: "full", placeholder: "Coberturas fotográficas, crónicas, entrevistas y colaboraciones." },
      { key: "formEndpoint", label: "Servicio del formulario (opcional)", type: "url", width: "full", placeholder: "https://formspree.io/f/…", hint: "Sin rellenar, el formulario abre el correo del visitante con la petición preparada. Con un enlace de Formspree (gratuito) las peticiones llegan directamente a tu correo." },
    ], "contact") +
    `<h2 class="label" style="margin:40px 0 14px">Redes y enlaces</h2>` + list("contact.links", LISTS["contact.links"]);
}

function ghConfig() {
  try { return { ...GH_DEFAULTS, ...JSON.parse(localStorage.getItem(GH_KEY) || sessionStorage.getItem(GH_KEY) || "{}") }; }
  catch { return { ...GH_DEFAULTS }; }
}
function renderPublish() {
  const g = ghConfig();
  const pending = countPendingUploads();
  return head("Publicar", "Publicar guarda todos los cambios en el repositorio de GitHub. Vercel reconstruye la web en un minuto aproximadamente.") +
    `<div class="gh">
      <div class="note"><strong>Primera vez:</strong> crea un token en GitHub → Settings → Developer settings → Fine-grained tokens, con acceso solo a este repositorio y permiso <strong>Contents: Read and write</strong>. Pégalo abajo. Se guarda únicamente en este navegador.
      <ol><li>Edita en las pestañas; todo se guarda solo como borrador.</li><li>Revisa con «vista previa».</li><li>Pulsa «publicar».</li></ol></div>
      <form id="gh-form" class="fields">
        <div class="field field--third"><label for="gh-owner">Usuario u organización</label><input class="input" id="gh-owner" name="owner" value="${esc(g.owner)}" required></div>
        <div class="field field--third"><label for="gh-repo">Repositorio</label><input class="input" id="gh-repo" name="repo" value="${esc(g.repo)}" required></div>
        <div class="field field--third"><label for="gh-branch">Rama</label><input class="input" id="gh-branch" name="branch" value="${esc(g.branch)}" required></div>
        <div class="field field--full"><label for="gh-token">Token de GitHub</label><input class="input" id="gh-token" name="token" type="password" autocomplete="off" value="${esc(g.token)}" placeholder="github_pat_…" required></div>
        <div class="field field--full"><label style="text-transform:none;letter-spacing:0;font-weight:400;display:flex;gap:10px;align-items:center"><input type="checkbox" name="remember" ${localStorage.getItem(GH_KEY) ? "checked" : ""}> Recordar en este navegador</label></div>
        <div class="field field--full" style="flex-direction:row;gap:10px;flex-wrap:wrap">
          <button class="btn" type="button" id="gh-test">Probar conexión</button>
          <button class="btn btn--ink" type="submit">Publicar ahora${pending ? ` (${pending} ${pending === 1 ? "foto nueva" : "fotos nuevas"})` : ""}</button>
        </div>
      </form>
      <ul class="log" id="log"></ul>
    </div>`;
}

function render() {
  tabsEl.innerHTML = TABS.map((t) => {
    const n = t.count();
    return `<li><button class="tab" type="button" data-tab="${t.id}"${t.id === tab ? ' aria-current="page"' : ""}>${t.label}<span class="n">${n ?? ""}</span></button></li>`;
  }).join("");
  panel.innerHTML = TABS.find((t) => t.id === tab).render();
  paintStatus();
}

// ---------- eventos ----------
tabsEl.addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab]");
  if (!b) return;
  tab = b.dataset.tab;
  history.replaceState(null, "", `#${tab}`);
  render();
  panel.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
});

panel.addEventListener("toggle", (e) => {
  const d = e.target.closest?.("[data-item]");
  if (!d || e.target !== d) return;
  d.open ? openItems.add(d.dataset.item) : openItems.delete(d.dataset.item);
}, true);

panel.addEventListener("input", (e) => {
  const el = e.target;
  if (!el.dataset.path || el.type === "file") return;
  let v = el.type === "checkbox" ? el.checked : el.value;
  if (el.dataset.path.endsWith(".image") || el.dataset.path.endsWith(".cover")) v = Number(v);
  setPath(el.dataset.path, v);
  // título en vivo en el resumen
  const itemPath = el.dataset.path.split(".").slice(0, -1).join(".");
  const sum = panel.querySelector(`[data-sum="${CSS.escape(itemPath)}"]`);
  if (sum) {
    const listPath = itemPath.split(".").slice(0, -1).join(".");
    const cfg = LISTS[listPath];
    if (cfg) sum.textContent = cfg.title(getPath(itemPath)) || "sin título";
  }
  if (el.required) el.setAttribute("aria-invalid", String(!String(v).trim()));
  if (el.type === "checkbox") { save(); render(); return; }
  save();
});

panel.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.rerender !== undefined) { setPath("site.featured.image", 0); save(); render(); return; }
  // nombre definitivo para colecciones/escritos nuevos a partir del título
  const m = el.dataset.path?.match(/^(collections|writing|categories)\.(\d+)\.(title|name)$/);
  if (m) {
    const item = data[m[1]][Number(m[2])];
    if (/^(nueva-|nuevo-)/.test(item.id) && el.value.trim()) {
      const others = data[m[1]].filter((x) => x !== item);
      const old = item.id;
      item.id = uniqueId(el.value, others);
      if (m[1] === "categories") for (const k of ["collections", "writing"]) (data[k] || []).forEach((x) => { if (x.category === old) x.category = item.id; });
      if (m[1] === "collections" && data.site?.featured?.collection === old) data.site.featured.collection = item.id;
      save();
    }
  }
  if (el.dataset.upload) handleSingleUpload(el);
  if (el.dataset.photos) handlePhotos(el.dataset.photos, el.files);
  if (el.matches("select[data-path]")) render();
});

panel.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const { act, path } = b.dataset;
  const i = Number(b.dataset.i);
  const arr = getPath(path);
  if (act === "add") {
    const cfg = LISTS[path];
    const item = cfg.create();
    if (!arr) setPath(path, []);
    getPath(path).push(item);
    const idx = getPath(path).length - 1;
    openItems.add(`${path}.${idx}`);
    save(); render();
    panel.querySelector(`[data-item="${path}.${idx}"] input, [data-item="${path}.${idx}"] textarea`)?.focus();
    return;
  }
  if (act === "cover") { setPath(`${path}.cover`, i); save(); render(); return; }
  if (act === "up" || act === "down") {
    const j = act === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    fixCoverAfterMove(path, i, j);
    remapOpen(path, i, j);
    save(); render();
    return;
  }
  if (act === "del") {
    const cfg = LISTS[path];
    const blocked = cfg?.canDelete?.(arr[i]);
    if (blocked) { toast(blocked, true); return; }
    if (b.dataset.armed !== "1") {
      b.dataset.armed = "1";
      b.textContent = "¿Seguro? Pulsa otra vez";
      setTimeout(() => { if (b.isConnected) { b.dataset.armed = ""; b.textContent = path.endsWith(".images") ? "Quitar" : "Eliminar"; } }, 3500);
      return;
    }
    arr.splice(i, 1);
    if (path.endsWith(".images")) {
      const col = getPath(path.replace(/\.images$/, ""));
      if ((Number(col.cover) || 0) >= arr.length) col.cover = Math.max(0, arr.length - 1);
      else if ((Number(col.cover) || 0) > i) col.cover -= 1;
    }
    openItems.clear();
    save(); render();
    toast("Eliminado del borrador.");
  }
});

function fixCoverAfterMove(path, i, j) {
  if (!path.endsWith(".images")) return;
  const col = getPath(path.replace(/\.images$/, ""));
  const c = Number(col.cover) || 0;
  if (c === i) col.cover = j; else if (c === j) col.cover = i;
}
function remapOpen(path, i, j) {
  const a = `${path}.${i}`, b = `${path}.${j}`;
  const ha = openItems.has(a), hb = openItems.has(b);
  openItems.delete(a); openItems.delete(b);
  if (ha) openItems.add(b);
  if (hb) openItems.add(a);
}

// arrastrar y soltar fotos
panel.addEventListener("dragover", (e) => { const z = e.target.closest("[data-drop]"); if (z) { e.preventDefault(); z.classList.add("is-over"); } });
panel.addEventListener("dragleave", (e) => e.target.closest?.("[data-drop]")?.classList.remove("is-over"));
panel.addEventListener("drop", (e) => {
  const z = e.target.closest("[data-drop]");
  if (!z) return;
  e.preventDefault();
  z.classList.remove("is-over");
  handlePhotos(z.dataset.drop, e.dataTransfer.files);
});

// ---------- imágenes ----------
async function shrink(file) {
  if (!file.type.startsWith("image/")) throw new Error(`${file.name} no es una imagen`);
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return c.toDataURL("image/jpeg", JPEG_Q);
}
async function handleSingleUpload(input) {
  const f = input.files?.[0];
  if (!f) return;
  try { setPath(input.dataset.upload, await shrink(f)); save(); render(); toast("Imagen lista. Se subirá al publicar."); }
  catch (err) { toast(err.message, true); }
}
async function handlePhotos(colPath, files) {
  const list = [...(files || [])];
  if (!list.length) return;
  const col = getPath(colPath);
  col.images ??= [];
  statusEl.textContent = `Preparando ${list.length} fotos…`;
  let ok = 0;
  for (const f of list) {
    try {
      col.images.push({ src: await shrink(f), caption: f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "), credit: `${data.site?.name || ""}` });
      ok++;
    } catch (err) { toast(err.message, true); }
  }
  openItems.add(colPath);
  save(); render();
  toast(`${ok} ${ok === 1 ? "foto añadida" : "fotos añadidas"}. Escribe sus pies y publica.`);
}

// ---------- publicar en GitHub (un solo commit) ----------
function collectUploads() {
  const out = [];
  const stamp = Date.now().toString(36);
  const walk = (node, trail) => {
    if (Array.isArray(node)) node.forEach((v, i) => walk(v, [...trail, i]));
    else if (node && typeof node === "object") Object.entries(node).forEach(([k, v]) => walk(v, [...trail, k]));
    else if (typeof node === "string" && node.startsWith("data:image/")) {
      let base = trail[0] === "collections" ? data.collections[trail[1]].id : trail[0] === "site" ? "retrato" : "imagen";
      out.push({ trail, dataUrl: node, path: `assets/img/obra/${slug(base)}-${stamp}-${out.length + 1}.jpg` });
    }
  };
  walk(data, []);
  return out;
}
const countPendingUploads = () => collectUploads().length;

function b64utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function gh(g, method, url, body) {
  const r = await fetch(`https://api.github.com/repos/${encodeURIComponent(g.owner)}/${encodeURIComponent(g.repo)}${url}`, {
    method,
    headers: { Authorization: `Bearer ${g.token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) {
    const msg = r.status === 401 ? "el token no es válido o ha caducado"
      : r.status === 403 ? "el token no tiene permiso de escritura (Contents: Read and write)"
      : r.status === 404 ? "no se encuentra el repositorio o la rama; revisa usuario, repositorio y rama"
      : r.status === 409 || r.status === 422 ? "el repositorio cambió mientras publicabas; vuelve a pulsar publicar"
      : `GitHub respondió ${r.status}`;
    throw new Error(msg);
  }
  return r.status === 204 ? null : r.json();
}

function readGhForm() {
  const f = document.getElementById("gh-form");
  const fd = new FormData(f);
  const g = { owner: fd.get("owner").trim(), repo: fd.get("repo").trim(), branch: fd.get("branch").trim(), token: fd.get("token").trim() };
  const store = fd.get("remember") ? localStorage : sessionStorage;
  (store === localStorage ? sessionStorage : localStorage).removeItem(GH_KEY);
  store.setItem(GH_KEY, JSON.stringify(g));
  return g;
}

function log(msg, err = false) {
  const l = document.getElementById("log");
  if (!l) return;
  const li = document.createElement("li");
  li.textContent = msg;
  if (err) li.className = "err";
  l.append(li);
}

async function publish() {
  if (tab !== "publicar") { tab = "publicar"; render(); }
  const g = readGhForm();
  if (!g.token) { toast("Falta el token de GitHub.", true); document.getElementById("gh-token").focus(); return; }
  const btns = document.querySelectorAll("#publish, #gh-form button");
  btns.forEach((b) => (b.disabled = true));
  document.getElementById("log").innerHTML = "";
  try {
    log("Conectando con GitHub…");
    const ref = await gh(g, "GET", `/git/ref/heads/${encodeURIComponent(g.branch)}`);
    const parent = ref.object.sha;
    const commit = await gh(g, "GET", `/git/commits/${parent}`);
    const uploads = collectUploads();
    const tree = [];
    for (const [n, u] of uploads.entries()) {
      log(`Subiendo foto ${n + 1} de ${uploads.length}…`);
      const blob = await gh(g, "POST", "/git/blobs", { content: u.dataUrl.split(",")[1], encoding: "base64" });
      tree.push({ path: u.path, mode: "100644", type: "blob", sha: blob.sha });
    }
    // sustituir las imágenes por su ruta definitiva
    const next = structuredClone(data);
    for (const u of uploads) {
      const last = u.trail.at(-1);
      u.trail.slice(0, -1).reduce((o, k) => o[k], next)[last] = u.path;
    }
    next.updatedAt = new Date().toISOString();
    const json = JSON.stringify(next, null, 2) + "\n";
    const jblob = await gh(g, "POST", "/git/blobs", { content: b64utf8(json), encoding: "base64" });
    tree.push({ path: "content/content.json", mode: "100644", type: "blob", sha: jblob.sha });
    log("Creando la versión…");
    const t = await gh(g, "POST", "/git/trees", { base_tree: commit.tree.sha, tree });
    const c = await gh(g, "POST", "/git/commits", { message: `Contenido: actualización desde el panel${uploads.length ? ` (+${uploads.length} fotos)` : ""}`, tree: t.sha, parents: [parent] });
    await gh(g, "PATCH", `/git/refs/heads/${encodeURIComponent(g.branch)}`, { sha: c.sha });
    data = next;
    localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    localStorage.setItem(PUB_KEY, data.updatedAt);
    log("Publicado. La web se actualizará en un minuto aproximadamente.");
    toast("Publicado. Vercel está reconstruyendo la web.");
    paintStatus();
  } catch (err) {
    log(`No se pudo publicar: ${err.message}. Tus cambios siguen guardados en el borrador.`, true);
    toast(`No se pudo publicar: ${err.message}`, true);
  } finally {
    btns.forEach((b) => (b.disabled = false));
  }
}

document.getElementById("publish").addEventListener("click", publish);
panel.addEventListener("submit", (e) => { if (e.target.id === "gh-form") { e.preventDefault(); publish(); } });
panel.addEventListener("click", async (e) => {
  if (e.target.id !== "gh-test") return;
  const g = readGhForm();
  try {
    const r = await gh(g, "GET", "");
    if (!r.permissions?.push) throw new Error("el token puede leer pero no escribir en el repositorio");
    log(`Conexión correcta con ${r.full_name}.`);
    toast("Conexión correcta.");
  } catch (err) { log(`Conexión fallida: ${err.message}.`, true); toast(err.message, true); }
});

// ---------- copia de seguridad ----------
document.getElementById("export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `content-${new Date().toISOString().slice(0, 10)}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
document.getElementById("import").addEventListener("change", async (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!d.site || !Array.isArray(d.categories)) throw new Error("el archivo no tiene el formato de la web");
    data = d; save(); render(); toast("Copia importada como borrador.");
  } catch (err) { toast(`No se pudo importar: ${err.message}`, true); }
  e.target.value = "";
});
document.getElementById("discard").addEventListener("click", async (e) => {
  const b = e.currentTarget;
  if (b.dataset.armed !== "1") { b.dataset.armed = "1"; b.textContent = "¿Seguro? Pulsa otra vez"; setTimeout(() => { b.dataset.armed = ""; b.textContent = "Descartar borrador"; }, 3500); return; }
  localStorage.removeItem(DRAFT_KEY);
  b.dataset.armed = ""; b.textContent = "Descartar borrador";
  data = await load(); render(); toast("Borrador descartado: vuelves a la versión publicada.");
});

// ---------- arranque ----------
load()
  .then((d) => {
    data = d;
    const h = location.hash.slice(1);
    if (TABS.some((t) => t.id === h)) tab = h;
    render();
  })
  .catch((err) => { panel.innerHTML = `<div class="state"><h1>No se pudo cargar</h1><p>${esc(err.message)}.</p></div>`; });
