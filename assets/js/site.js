// Diego Delgado Lerma — render de la web pública a partir de content/content.json.
// En modo vista previa (?preview) lee el borrador que guarda el panel de administración.
//
// Rutas:  #/                      inicio
//         #/fotografia/<categoria> una categoría de fotografía (carreras, conciertos, coberturas…)
//         #/coleccion/<id>         una colección
//         #/archivo                todas las fotografías en alta calidad

const DRAFT_KEY = "ddl:draft";
const FEATURED_LIMIT = 6;

const main = document.getElementById("main");
let data = null;
let view = null;

const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function fmtDate(d = "") {
  const [y, m, day] = String(d).split("-");
  if (!y) return "";
  if (!m) return y;
  const mm = MONTHS[Number(m) - 1] || m;
  return day ? `${Number(day)} ${mm} ${y}` : `${mm} ${y}`;
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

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

// ---------- datos derivados ----------
const categories = () => data.categories || [];
const catName = (id) => categories().find((c) => c.id === id)?.name || id;
const collectionsOf = (id) => (data.collections || []).filter((c) => c.category === id);
const photosOf = (id) => collectionsOf(id).reduce((n, c) => n + (c.images?.length || 0), 0);
const coverOf = (col) => col?.images?.[Number(col.cover) || 0];
const categoryCover = (cat) => cat.cover || coverOf(collectionsOf(cat.id).find((c) => c.images?.length))?.src || "";
const allPhotos = (cat) =>
  (data.collections || [])
    .filter((c) => !cat || c.category === cat)
    .flatMap((c) => (c.images || []).map((img) => ({ ...img, col: c })));

function featured() {
  const f = data.site?.featured || {};
  const col = (data.collections || []).find((c) => c.id === f.collection) || (data.collections || []).find((c) => c.images?.length);
  if (!col) return null;
  return { col, img: col.images[Math.min(Number(f.image) || 0, col.images.length - 1)] };
}

const frameImg = (src, alt, eager = false) =>
  `<div class="exhibit-frame"><img src="${esc(src)}" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></div>`;

// ---------- iconos ----------
const ICONS = {
  instagram: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.75" y="2.75" width="18.5" height="18.5" rx="5.25" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.25" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.25" fill="currentColor"/></svg>`,
  linkedin: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>`,
  link: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" stroke-width="2"/></svg>`,
};
const iconFor = (label = "") => ICONS[label.toLowerCase().replace(/[^a-z]/g, "")] || ICONS.link;

// ---------- inicio ----------
function heroHTML() {
  const s = data.site || {};
  const [first, ...rest] = (s.name || "").split(" ");
  const f = featured();
  return `
  <section class="hero wrap" aria-labelledby="hero-name">
    <div class="grid">
      <h1 class="hero-name" id="hero-name"><span>${esc(first)}</span><span class="last">${esc(rest.join(" "))}</span></h1>
      <div class="hero-side">
        <p class="hero-role">${esc(s.role)}<br><span class="muted">${esc(s.location)}</span></p>
        <p class="hero-intro">${esc(s.intro)}</p>
        <ul class="legend" aria-label="Secciones">
          <li><a href="#fotografia">Fotografía<span class="count">${plural(allPhotos().length, "imagen", "imágenes")}</span></a></li>
          <li><a href="#trabajos">Trabajos periodísticos<span class="count">${(data.writing || []).length}</span></a></li>
          <li><a href="#contacto">Contacto y encargos<span class="count arrow">→</span></a></li>
        </ul>
      </div>
      ${f ? `<figure class="hero-feature">
        <a href="#/coleccion/${esc(f.col.id)}" aria-label="Ver la colección ${esc(f.col.title)}">${frameImg(f.img.src, f.img.caption, true)}</a>
        <figcaption class="cartela">
          <span class="k">Obra</span><span>${esc(f.col.title)} — ${esc(f.img.caption)}</span>
          <span class="k">Lugar</span><span>${esc(f.col.place)}${f.col.date ? ", " + esc(fmtDate(f.col.date)) : ""}</span>
        </figcaption>
      </figure>` : ""}
    </div>
  </section>`;
}

function photoTile(cat, { big = false } = {}) {
  const cover = categoryCover(cat);
  const nCol = collectionsOf(cat.id).length;
  const nPh = photosOf(cat.id);
  const meta = nPh ? `${plural(nCol, "colección", "colecciones")} · ${plural(nPh, "fotografía", "fotografías")}` : "Próximamente";
  return `<a class="ptile${cover ? "" : " ptile--empty"}${big ? " ptile--big" : ""}" href="#/fotografia/${esc(cat.id)}">
    ${cover ? `<img src="${esc(cover)}" alt="" loading="lazy" decoding="async">` : ""}
    <span class="ptile-text">
      <span class="ptile-name">${esc(cat.name)}</span>
      <span class="ptile-meta">${esc(meta)}</span>
    </span>
  </a>`;
}

function archiveLinks() {
  const ext = data.site?.archiveUrl;
  return `<div class="photo-actions">
    <a class="btn-line" href="#/archivo">Ver todas las fotografías en alta calidad <span class="arrow" aria-hidden="true">→</span></a>
    ${ext ? `<a class="btn-line btn-line--quiet" href="${esc(ext)}" target="_blank" rel="noopener">Archivo completo externo <span aria-hidden="true">↗</span></a>` : ""}
  </div>`;
}

function photographyHTML() {
  const s = data.site || {};
  const cover = s.photoCover || featured()?.img.src;
  const cats = categories();
  return `<section class="photo-section" id="fotografia" aria-labelledby="t-foto">
    <div class="photo-banner">
      ${cover ? `<img src="${esc(cover)}" alt="" loading="lazy" decoding="async">` : ""}
      <div class="wrap photo-banner-text">
        <h2 class="photo-title" id="t-foto">Fotografía</h2>
        <p>${esc(s.photoIntro || "Carreras, conciertos y coberturas: fotografía de pista, escenario y calle.")}</p>
      </div>
    </div>
    <div class="wrap photo-body">
      <div class="ptiles">${cats.map((c) => photoTile(c)).join("")}</div>
      ${archiveLinks()}
    </div>
  </section>`;
}

function entryHTML(w, compact = false) {
  const meta = `<span class="entry-where">${esc(w.outlet || "")}${w.section ? " · " + esc(w.section) : ""}${w.url ? "" : ' <span class="pending">Enlace pendiente</span>'}</span>`;
  const inner = `
    <span class="entry-date">${esc(fmtDate(w.date))}</span>
    <span class="entry-title">${esc(w.title)}${!compact && w.excerpt ? `<span class="entry-excerpt">${esc(w.excerpt)}</span>` : ""}</span>
    ${meta}`;
  const cls = `entry${compact ? " entry--compact" : ""}`;
  if (w.url)
    return `<li class="${cls}" data-cat="${esc(w.category)}"><a href="${esc(w.url)}" target="_blank" rel="noopener">${inner}<span class="entry-go" aria-hidden="true">↗</span><span class="sr-only">(se abre en ${esc(w.outlet || "otra web")})</span></a></li>`;
  return `<li class="${cls}" data-cat="${esc(w.category)}"><div>${inner}<span class="entry-go" aria-hidden="true"></span></div></li>`;
}

function worksHTML() {
  const all = data.writing || [];
  let top = all.filter((w) => w.featured).slice(0, FEATURED_LIMIT);
  if (!top.length) top = [...all].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, FEATURED_LIMIT);
  const byDate = [...all].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const chips = [
    `<button class="chip" type="button" data-filter="" aria-pressed="true">Todos <span class="n">${all.length}</span></button>`,
    ...categories().map((c) => `<button class="chip" type="button" data-filter="${esc(c.id)}" aria-pressed="false">${esc(c.name)} <span class="n">${all.filter((w) => w.category === c.id).length}</span></button>`),
  ].join("");
  return `<section class="section" id="trabajos" aria-labelledby="t-trabajos"><div class="wrap">
    <div class="section-head"><h2 class="section-title" id="t-trabajos">Trabajos periodísticos</h2>
    <p class="section-note">Una selección de crónicas, entrevistas y reportajes publicados. Cada título enlaza a la pieza original.</p></div>
    <ol class="index index--top">${top.map((w) => entryHTML(w)).join("")}</ol>
    <details class="all-works">
      <summary class="btn-line">Ver los ${all.length} trabajos <span class="arrow" aria-hidden="true">↓</span></summary>
      <div class="filters" role="group" aria-label="Filtrar trabajos por categoría">${chips}</div>
      <ol class="index" id="index">${byDate.map((w) => entryHTML(w, true)).join("")}</ol>
      <p class="index-empty" id="index-empty" hidden>Todavía no hay trabajos en esta categoría.</p>
    </details>
  </div></section>`;
}

function cvHTML() {
  const s = data.site || {};
  const job = (j) => `<article class="job"><div class="job-period">${esc(j.period)}</div><div>
      <h3 class="job-org">${esc(j.org)}</h3><p class="job-role">${esc(j.role)}</p>
      ${j.description ? `<p class="job-desc">${esc(j.description)}</p>` : ""}</div></article>`;
  const edu = (data.education || []).map(job).join("");
  return `<section class="section" id="trayectoria" aria-labelledby="t-cv"><div class="wrap">
    <div class="section-head"><h2 class="section-title" id="t-cv">Trayectoria</h2>
    <p class="section-note">Redacciones, medios y proyectos propios en los que ha trabajado.</p></div>
    <div class="cv">
      ${s.portrait ? `<figure class="cv-portrait">${frameImg(s.portrait, s.name)}</figure>` : ""}
      <div class="cv-list">
        <div class="cv-group"><h3 class="cv-group-title label">Experiencia</h3>${(data.experience || []).map(job).join("")}</div>
        ${edu ? `<div class="cv-group"><h3 class="cv-group-title label">Formación</h3>${edu}</div>` : ""}
      </div>
    </div>
  </div></section>`;
}

const REQUEST_TYPES = ["Cobertura fotográfica", "Crónica o redacción", "Entrevista", "Colaboración o contenido audiovisual", "Otro"];

function contactHTML() {
  const c = data.contact || {};
  const direct = [
    c.phone ? `<a class="direct" href="tel:${esc(c.phone.replace(/\s+/g, ""))}"><span class="label">Teléfono</span><span class="direct-v">${esc(c.phone)}</span></a>` : "",
    c.email ? `<a class="direct" href="mailto:${esc(c.email)}"><span class="label">Correo</span><span class="direct-v">${esc(c.email)}</span></a>` : "",
  ].join("");
  const social = (c.links || [])
    .map((l) => `<a class="social" href="${esc(l.url)}" target="_blank" rel="noopener me">${iconFor(l.label)}<span>${esc(l.label)}</span><span class="sr-only">: ${esc(l.handle)} (se abre en otra pestaña)</span></a>`)
    .join("");
  return `<section class="section contact" id="contacto" aria-labelledby="t-contacto"><div class="wrap">
    <div class="section-head"><h2 class="section-title" id="t-contacto">Contacto</h2>
    <p class="section-note">${esc(c.note || "Coberturas, crónicas, entrevistas y colaboraciones.")}</p></div>
    <div class="contact-grid">
      <div class="contact-direct">
        ${direct}
        <div class="socials">${social}</div>
      </div>
      <form class="request" id="request" novalidate>
        <h3 class="request-title">Hacer una petición</h3>
        <div class="rf">
          <label for="r-name">Nombre</label><input id="r-name" name="nombre" autocomplete="name" required>
        </div>
        <div class="rf">
          <label for="r-mail">Correo electrónico</label><input id="r-mail" name="email" type="email" autocomplete="email" required>
        </div>
        <div class="rf">
          <label for="r-type">Tipo de petición</label>
          <select id="r-type" name="tipo">${REQUEST_TYPES.map((t) => `<option>${esc(t)}</option>`).join("")}</select>
        </div>
        <div class="rf">
          <label for="r-date">Fecha del evento <span class="opt">(opcional)</span></label><input id="r-date" name="fecha" type="date">
        </div>
        <div class="rf rf--full">
          <label for="r-msg">Mensaje</label><textarea id="r-msg" name="mensaje" rows="5" required placeholder="Qué necesitas, dónde y para cuándo."></textarea>
        </div>
        <div class="hp" aria-hidden="true"><label>No rellenar<input name="_gotcha" tabindex="-1" autocomplete="off"></label></div>
        <div class="rf rf--full request-foot">
          <button class="btn-solid" type="submit">Enviar petición</button>
          <p class="request-note" id="r-status" role="status" aria-live="polite">Tus datos solo se usan para responderte.</p>
        </div>
      </form>
    </div>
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
  main.innerHTML = `<div class="reveal">${heroHTML()}</div>${photographyHTML()}${worksHTML()}${cvHTML()}${contactHTML()}${footerHTML()}`;
  bindFilters();
  bindRequest();
}

function pageHead(title, back, info = "") {
  return `<a class="back" href="${back.href}"><span class="arrow" aria-hidden="true">←</span> ${esc(back.label)}</a>
    <header class="room-head"><h1 class="room-title" id="room-t">${esc(title)}</h1>${info ? `<div class="room-info">${info}</div>` : ""}</header>`;
}

function renderCategory(id) {
  const cat = categories().find((c) => c.id === id);
  if (!cat) return renderMissing();
  view = `cat:${id}`;
  document.title = `Fotografía · ${cat.name} — ${data.site?.name}`;
  const cols = collectionsOf(id);
  const pieces = cols.length
    ? cols.map((col) => {
        const cover = coverOf(col);
        return `<a class="piece" href="#/coleccion/${esc(col.id)}">
          ${cover ? frameImg(cover.src, cover.caption) : `<div class="exhibit-frame"><div class="ph-empty"></div></div>`}
          <h2 class="piece-title">${esc(col.title)}</h2>
          <div class="piece-meta">${esc(col.place || "")}${col.date ? " · " + esc(fmtDate(col.date)) : ""} · ${plural(col.images?.length || 0, "fotografía", "fotografías")}</div>
        </a>`;
      }).join("")
    : `<div class="empty-wall"><strong>Próximamente</strong><span>Las fotografías de ${esc(cat.name.toLowerCase())} se publicarán aquí.</span></div>`;
  const others = categories().filter((c) => c.id !== id).map((c) => `<a href="#/fotografia/${esc(c.id)}">${esc(c.name)}</a>`).join(" · ");
  main.innerHTML = `<article class="room wrap" aria-labelledby="room-t">
    ${pageHead(cat.name, { href: "#fotografia", label: "Fotografía" }, `<p class="label muted" style="margin:0">Fotografía</p><p>${esc(cat.description || "")}</p><p class="cat-switch">Ver también: ${others}</p>`)}
    <div class="walls">${pieces}</div>
    ${cols.length ? archiveLinks() : ""}
  </article>${footerHTML()}`;
  window.scrollTo({ top: 0 });
}

function renderRoom(id) {
  const col = (data.collections || []).find((c) => c.id === id);
  if (!col) return renderMissing();
  view = `room:${id}`;
  document.title = `${col.title} — ${data.site?.name}`;
  const figs = (col.images || [])
    .map((img, i) => `<figure>
      <button type="button" data-open="${i}" aria-label="Ampliar fotografía ${i + 1}: ${esc(img.caption)}">${frameImg(img.src, img.caption, i < 2)}</button>
      <figcaption><span class="no">${String(i + 1).padStart(2, "0")}</span><span>${esc(img.caption)}<span class="credit">${esc(img.credit || data.site?.name)}</span></span></figcaption>
    </figure>`)
    .join("");
  const info = `<div class="cartela">
      <span class="k">Fotografía</span><span><a href="#/fotografia/${esc(col.category)}">${esc(catName(col.category))}</a></span>
      ${col.place ? `<span class="k">Lugar</span><span>${esc(col.place)}</span>` : ""}
      ${col.date ? `<span class="k">Fecha</span><span>${esc(fmtDate(col.date))}</span>` : ""}
      <span class="k">Imágenes</span><span>${col.images?.length || 0}</span>
      ${col.article ? `<span class="k">Publicado</span><span><a href="${esc(col.article)}" target="_blank" rel="noopener">Ver la publicación ↗</a></span>` : ""}
    </div>${col.description ? `<p>${esc(col.description)}</p>` : ""}`;
  main.innerHTML = `<article class="room wrap" aria-labelledby="room-t">
    ${pageHead(col.title, { href: `#/fotografia/${col.category}`, label: catName(col.category) }, info)}
    <div class="hang">${figs || `<div class="empty-wall"><strong>Colección vacía</strong><span>Aún no hay fotografías.</span></div>`}</div>
  </article>${footerHTML()}`;
  main.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => openViewer(col.images.map((im) => ({ ...im, col })), Number(b.dataset.open), b)));
  window.scrollTo({ top: 0 });
}

function renderArchive() {
  view = "archive";
  document.title = `Todas las fotografías — ${data.site?.name}`;
  const photos = allPhotos();
  const groups = categories()
    .filter((c) => photosOf(c.id))
    .map((c) => {
      const list = photos.filter((p) => p.col.category === c.id);
      return `<section class="arch-group" aria-labelledby="a-${esc(c.id)}">
        <h2 class="arch-title" id="a-${esc(c.id)}">${esc(c.name)} <span class="muted">${list.length}</span></h2>
        <div class="arch-grid">${list.map((p) => {
          const i = photos.indexOf(p);
          return `<button type="button" class="arch-item" data-open="${i}" aria-label="Ampliar: ${esc(p.caption)}"><img src="${esc(p.src)}" alt="${esc(p.caption)}" loading="lazy" decoding="async"></button>`;
        }).join("")}</div>
      </section>`;
    })
    .join("");
  const ext = data.site?.archiveUrl;
  main.innerHTML = `<article class="room wrap" aria-labelledby="room-t">
    ${pageHead("Todas las fotografías", { href: "#fotografia", label: "Fotografía" }, `<p style="margin:0">${plural(photos.length, "fotografía", "fotografías")}. Pulsa cualquiera para verla a pantalla completa y abrirla en alta calidad.</p>${ext ? `<p><a href="${esc(ext)}" target="_blank" rel="noopener">Archivo completo externo ↗</a></p>` : ""}`)}
    ${groups || `<div class="empty-wall"><strong>Próximamente</strong><span>Todavía no hay fotografías publicadas.</span></div>`}
  </article>${footerHTML()}`;
  main.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => openViewer(photos, Number(b.dataset.open), b)));
  window.scrollTo({ top: 0 });
}

function renderMissing() {
  view = "missing";
  main.innerHTML = `<div class="state"><h1>Esta página no existe</h1><p><a href="#/">Volver al inicio</a></p></div>`;
}

function bindFilters() {
  const chips = main.querySelectorAll(".chip");
  const entries = main.querySelectorAll("#index .entry");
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

// ---------- formulario de petición ----------
function bindRequest() {
  const form = main.querySelector("#request");
  if (!form) return;
  const status = form.querySelector("#r-status");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    let firstBad = null;
    form.querySelectorAll("[required]").forEach((el) => {
      const ok = el.value.trim() && (el.type !== "email" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim()));
      el.setAttribute("aria-invalid", String(!ok));
      if (!ok && !firstBad) firstBad = el;
    });
    if (firstBad) {
      status.textContent = firstBad.type === "email" ? "Revisa el correo electrónico: parece incompleto." : "Rellena nombre, correo y mensaje para enviar la petición.";
      status.className = "request-note is-error";
      firstBad.focus();
      return;
    }
    const fd = Object.fromEntries(new FormData(form));
    if (fd._gotcha) return; // spam
    delete fd._gotcha;
    const c = data.contact || {};
    const subject = `Petición: ${fd.tipo} — ${fd.nombre}`;
    const body = `Nombre: ${fd.nombre}\nCorreo: ${fd.email}\nTipo: ${fd.tipo}\nFecha del evento: ${fd.fecha || "—"}\n\n${fd.mensaje}`;
    const btn = form.querySelector("button[type=submit]");
    if (c.formEndpoint) {
      btn.disabled = true;
      status.className = "request-note";
      status.textContent = "Enviando…";
      try {
        const r = await fetch(c.formEndpoint, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ ...fd, _subject: subject }) });
        if (!r.ok) throw new Error(String(r.status));
        form.reset();
        status.className = "request-note is-ok";
        status.textContent = "Petición enviada. Te responderé lo antes posible.";
      } catch {
        status.className = "request-note is-error";
        status.innerHTML = `No se pudo enviar ahora mismo. Escríbeme a <a href="mailto:${esc(c.email)}">${esc(c.email)}</a>.`;
      } finally {
        btn.disabled = false;
      }
      return;
    }
    // Sin servicio de formularios configurado: se abre el correo con la petición preparada.
    location.href = `mailto:${encodeURIComponent(c.email || "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    status.className = "request-note is-ok";
    status.textContent = "Se ha abierto tu programa de correo con la petición preparada. Solo falta enviarla.";
  });
  form.addEventListener("input", (e) => { if (e.target.getAttribute("aria-invalid") === "true" && e.target.value.trim()) e.target.setAttribute("aria-invalid", "false"); });
}

// ---------- visor ----------
const viewer = document.getElementById("viewer");
const vImg = document.getElementById("viewer-img");
const vFull = document.getElementById("viewer-full");
let vState = null;
function showViewer(i) {
  const { list } = vState;
  const n = list.length;
  vState.i = (i + n) % n;
  const img = list[vState.i];
  vImg.classList.add("is-loading");
  vImg.onload = () => vImg.classList.remove("is-loading");
  vImg.src = img.full || img.src;
  vImg.alt = img.caption || "";
  vFull.href = img.full || img.src;
  document.getElementById("viewer-count").textContent = `${img.col?.title || ""} · ${vState.i + 1} / ${n}`;
  document.getElementById("viewer-caption").innerHTML = `${esc(img.caption)}<span class="credit">${esc(img.credit || data.site?.name)}</span>`;
}
function openViewer(list, i, opener) {
  vState = { list, i, opener };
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
    const f = [...viewer.querySelectorAll("button, a")];
    const idx = f.indexOf(document.activeElement);
    if (e.shiftKey && idx <= 0) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && idx === f.length - 1) { e.preventDefault(); f[0].focus(); }
  }
});

// ---------- enrutado ----------
function route() {
  const h = decodeURIComponent(location.hash);
  if (h.startsWith("#/coleccion/")) return renderRoom(h.slice(12));
  if (h.startsWith("#/fotografia/")) return renderCategory(h.slice(13));
  if (h === "#/archivo") return renderArchive();
  if (view !== "home") renderHome();
  if (h === "#/" || h === "") return window.scrollTo({ top: 0 });
  document.getElementById(h.slice(1))?.scrollIntoView();
}

load()
  .then((d) => {
    data = d;
    route();
    window.addEventListener("hashchange", route);
    if (isPreview) window.addEventListener("storage", (e) => { if (e.key === DRAFT_KEY) location.reload(); });
  })
  .catch((err) => {
    main.innerHTML = `<div class="state"><h1>No se pudo abrir el portfolio</h1><p>${esc(err.message)}. Recarga la página en unos segundos.</p></div>`;
  });
