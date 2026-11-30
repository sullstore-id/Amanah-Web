import {
  defaultPackages,
  defaultCategories,
  defaultSettings,
  stories,
  money,
  configMessage,
} from "./data-default.js";
import { firebaseConfig } from "./firebase-config.js";

export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const paths = {
  menu: "M3 6h18M7 12h14M3 18h18",
  close: "M5 5l14 14M19 5L5 19",
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  chat: '<path d="M20 11.5a8.5 8.5 0 0 1-12.4 7.6L3 20.5l1.4-4.2A8.5 8.5 0 1 1 20 11.5Z"/><path d="M8.1 7.3c-.9 2.9 2.7 6.9 5.8 7.2.8 0 1.4-.7 1.6-1.5l-2.1-1-.8.8c-1.5-.6-2.5-1.7-3-3l.7-.9-.9-1.8Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  users:
    '<circle cx="9" cy="7" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2M16 4a3.5 3.5 0 0 1 0 7m2 2a6 6 0 0 1 4 6v1"/>',
  mosque:
    "M2 21h20M4 21v-9h3v9m10 0v-9h3v9M7 14h10m-10 0c0-4 5-5 5-9 0 4 5 5 5 9M4 9l1.5-3L7 9m10 0 1.5-3L20 9M10 21v-3a2 2 0 0 1 4 0v3",
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/>',
  book: "M12 6C8 3 4 4 2 5v14c4-2 7-1 10 1 3-2 6-3 10-1V5c-2-1-6-2-10 1v14",
  check: "m5 12 4 4L19 6",
  chevron: "m6 9 6 6 6-6",
  star: "m12 2 2.9 6 6.6 1-4.8 4.7 1.1 6.6L12 17l-5.8 3.3 1.1-6.6L2.5 9l6.6-1Z",
  bag: '<rect x="4" y="6" width="16" height="15" rx="3"/><path d="M9 6V3h6v3M8 9v9m8-9v9"/>',
  phone: "M6 3 3 6c0 7 8 15 15 15l3-3-5-4-2 2c-3-1-5-3-6-6l2-2Z",
  mail: '<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>',
  expand: "M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5",
  shield: "m12 2 8 4v5c0 5-4 9-8 11-4-2-8-6-8-11V6Zm-4 9 3 3 5-6",
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
};
export function icon(k) {
  const d = paths[k] || paths.compass;
  return (
    '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
    (d.startsWith("<") ? d : '<path d="' + d + '"/>') +
    "</svg>"
  );
}
export const logo =
  '<img class="mark amanah-logo" src="./assets/logo-amanah.png" alt="" />';
export function brand() {
  return (
    '<a class="brand" href="index.html" aria-label="Amanah Travel, beranda">' +
    logo +
    '<span><b>Amanah Travel</b><small data-setting="namaCabang">' +
    defaultSettings.namaCabang +
    "</small></span></a>"
  );
}
export const configured = Object.values(firebaseConfig).every(
  (x) => typeof x === "string" && x.trim() && !x.startsWith("ISI_"),
);
let apiPromise;
export function getAPI() {
  if (!configured) return Promise.reject(Error(configMessage));
  return (apiPromise ??= import("./firebase-init.js").catch((e) => {
    apiPromise = null;
    throw e;
  }));
}
export function listen(render) {
  const data = { packages: [], categories: [], settings: {} },
    status = { packages: "loading", categories: "loading", settings: "loading" };
  const subs = [],
    keys = Object.keys(data);
  let active = true;
  function emit() {
    if (active) render({ ...data, status: { ...status } });
  }
  const err = (k, e) => {
    console.error("[Amanah Firestore] " + k, e);
    status[k] = "error";
    data[k] = k === "settings" ? {} : [];
    emit();
  };
  if (!configured) {
    console.error("[Amanah Firestore]", configMessage);
    keys.forEach((k) => (status[k] = "demo"));
    emit();
    return () => {};
  }
  emit();
  getAPI()
    .then((api) => {
      if (!active) return;
      keys.forEach((k) =>
        subs.push(
          api["subscribe" + k[0].toUpperCase() + k.slice(1)](
            (v, meta) => {
              data[k] = v;
              status[k] = meta.fromCache ? "cache" : meta.hasPendingWrites ? "loading" : "live";
              emit();
            },
            (e) => err(k, e),
          ),
        ),
      );
    })
    .catch((e) => keys.forEach((k) => err(k, e)));
  return () => {
    active = false;
    subs.forEach((fn) => fn());
  };
}
export function bannerText(status) {
  const modes = Object.values(status);
  if (modes.includes("demo")) return configMessage;
  if (modes.includes("error"))
    return "Koneksi Firestore bermasalah. Bagian yang terdampak menampilkan data default. Periksa koneksi dan aturan akses.";
  if (modes.includes("cache"))
    return "Menunggu koneksi ke Firestore. Untuk sementara ditampilkan data contoh atau salinan terakhir.";
  return "";
}
const $ = (s) => document.querySelector(s);
const photo = (id) =>
  ({
    "umroh-reguler": "makkah",
    "umroh-premium": "madinah",
    "haji-khusus": "menara",
    "ziarah-madinah": "nabawi",
  })[id] || "makkah";
let model = { packages: defaultPackages, categories: defaultCategories, settings: defaultSettings };
let hash = readHash(),
  detailId = null,
  dialogKind = "";
function readHash() {
  try {
    return decodeURIComponent(location.hash.slice(1));
  } catch {
    return "";
  }
}
function waURL(name = "") {
  return (
    "https://wa.me/" +
    String(model.settings.whatsapp || defaultSettings.whatsapp).replace(/[^\dX]/g, "") +
    "?text=" +
    encodeURIComponent(
      "Assalamu’alaikum, saya ingin berkonsultasi tentang " +
        (name || "perjalanan umroh dan haji") +
        " di " +
        model.settings.namaCabang +
        ".",
    )
  );
}
function mountShell() {
  $("header").innerHTML =
    '<div class="nav-row shell">' +
    brand() +
    '<div class="nav-right"><span class="nav-location">' +
    icon("pin") +
    ' Subulussalam, Aceh</span><button id="opennav" class="menu-button" aria-label="Buka menu navigasi" aria-expanded="false" aria-controls="navdialog">Menu <i class="bars"><i></i><i></i></i></button></div></div>';
  document.body.insertAdjacentHTML(
    "beforeend",
    '<dialog id="navdialog" aria-label="Navigasi utama"><div class="nav-row shell">' +
      brand() +
      '<button class="menu-button" id="closenav" aria-label="Tutup menu">Tutup <i class="bars active"><i></i><i></i></i></button></div><nav class="nav-list"><a href="index.html">Beranda</a><button id="subtoggle" aria-controls="subnav" aria-expanded="false">Daftar Harga ' +
      icon("chevron") +
      '</button><div id="subnav" inert></div><a href="tentangkami.html">Tentang Kami</a><a href="testimoni.html">Testimoni</a><a href="galeri.html">Galeri</a></nav></dialog><dialog id="publicmodal" class="modal"><button class="icon-button modal-x" aria-label="Tutup dialog">' +
      icon("close") +
      '</button><div id="modalbody"></div></dialog>',
  );
  $("footer").innerHTML =
    '<div class="shell footgrid"><div>' +
    brand() +
    '<p data-setting="alamat"></p></div><div><strong>Jelajahi</strong><a href="daftarharga.html">Paket & Harga</a><a href="tentangkami.html">Tentang Kami</a><a href="testimoni.html">Testimoni</a><a href="galeri.html">Galeri</a></div><div><strong>Hubungi cabang</strong><a data-wa>WhatsApp cabang</a><span data-setting="email"></span><span data-setting="telepon"></span><small>Media sosial resmi belum dicantumkan.</small></div></div><div class="shell copyright">© 2025 Amanah Travel Indonesia — Cabang Kota Subulussalam</div><div id="firebase-banner" role="status" hidden></div>';
  const nav = $("#navdialog"),
    toggle = $("#opennav"),
    sub = $("#subtoggle");
  toggle.onclick = () => {
    nav.showModal();
    document.body.classList.add("locked");
    toggle.setAttribute("aria-expanded", "true");
  };
  function close() {
    if (!nav.open || nav.classList.contains("closing")) return;
    nav.classList.add("closing");
    setTimeout(() => nav.close(), 220);
  }
  $("#closenav").onclick = close;
  nav.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  nav.onclick = (e) => {
    if (e.target === nav || e.target.closest("#subnav a")) close();
  };
  nav.onclose = () => {
    nav.classList.remove("closing");
    document.body.classList.remove("locked");
    toggle.setAttribute("aria-expanded", "false");
    toggle.focus();
  };
  sub.onclick = () => {
    const yes = sub.getAttribute("aria-expanded") !== "true";
    sub.setAttribute("aria-expanded", yes);
    $("#subnav").inert = !yes;
  };
  const modal = $("#publicmodal");
  modal.querySelector("button").onclick = () => modal.close();
  modal.onclick = (e) => {
    if (e.target === modal) modal.close();
  };
  modal.onclose = () => {
    detailId = null;
    dialogKind = "";
    document.body.classList.remove("locked");
  };
}
function openDialog(kind, html, label) {
  const d = $("#publicmodal");
  dialogKind = kind;
  d.setAttribute("aria-label", label);
  $("#modalbody").innerHTML = html;
  if (!d.open) d.showModal();
  document.body.classList.add("locked");
}
function refreshSettings() {
  document.querySelectorAll("[data-setting]").forEach((el) => {
    const k = el.dataset.setting;
    el.textContent =
      model.settings[k] ||
      { email: "Email belum dicantumkan", telepon: "Telepon belum dicantumkan" }[k] ||
      "";
  });
  document.querySelectorAll("[data-wa]").forEach((a) => {
    a.href = waURL(a.dataset.wa);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  });
}
function categoryLabel(id) {
  return model.categories.find((c) => c.id === id)?.name || "Kategori lainnya";
}
function badgeKeberangkatan(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";

  const date = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return "";
  }

  const label = date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  });

  return `<time class="pack-date" datetime="${value}" aria-label="Keberangkatan ${label}">${label}</time>`;
}
function urlSampulPaket(p) {
  return typeof p.coverUrl === "string" && p.coverUrl.startsWith("https://res.cloudinary.com/") ? esc(p.coverUrl) : "";
}
function packContent(p, home) {
  const sampul = urlSampulPaket(p);
  const id = esc(p.id),
    title = esc(p.name),
    cat = esc(categoryLabel(p.categoryId)),
    desc = esc(p.description);
  return (
    '<div class="pack-image">' +
    (sampul
      ? '<img loading="lazy" style="width:100%;height:100%;object-fit:contain" src="' + sampul + '" alt="Sampul ' + title + '">'
      : '<img loading="lazy" src="assets/' + photo(p.id) + '.webp" alt="Ilustrasi perjalanan ' + title + '">') +
    (p.featured ? '<span class="featured">' + icon("star") + " Paling diminati</span>" : "") +
    badgeKeberangkatan(p.departureDate) +
    '</div><div class="pack-body"><div class="pack-meta"><span>' +
    cat +
    "</span><span>" +
    icon("clock") +
    esc(p.duration) +
    "</span></div><h3>" +
    title +
    "</h3><p>" +
    desc +
    "</p>" +
    (!home
      ? '<ul class="facilities">' +
        (p.facilities || []).map((f) => "<li>" + icon("check") + esc(f) + "</li>").join("") +
        "</ul>"
      : "") +
    '<div class="pack-bottom"><span><small>Mulai dari</small><b>' +
    money(p.price) +
    '</b></span><button class="detail" data-detail="' +
    id +
    '">Detail</button></div>' +
    (!home
      ? '<a class="btn primary full" data-wa="' +
        title +
        '">' +
        icon("chat") +
        "Konsultasi via WhatsApp</a>"
      : "") +
    "</div>"
  );
}
function renderPacks() {
  const grid = $("#packages");
  if (!grid) return;
  const home = document.body.dataset.page === "home";
  const list = home
    ? model.packages.filter((p) => p.featured).slice(0, 3)
    : model.packages.filter((p) => !hash || hash === p.categoryId);
  const before = new Map([...grid.children].map((c) => [c, c.getBoundingClientRect()]));
  const wanted = new Set(list.map((p) => p.id));
  const origin = grid.getBoundingClientRect();
  grid.querySelectorAll("[data-key]").forEach((el) => {
    if (!wanted.has(el.dataset.key) && !el.classList.contains("leaving")) {
      const r = before.get(el);
      Object.assign(el.style, {
        position: "absolute",
        left: r.left - origin.left + "px",
        top: r.top - origin.top + "px",
        width: r.width + "px",
      });
      el.inert = true;
      el.classList.add("leaving");
      setTimeout(() => {
        if (el.classList.contains("leaving")) el.remove();
      }, 190);
    }
  });
  let prev = null;
  list.forEach((p) => {
    let el = [...grid.children].find((x) => x.dataset.key === p.id);
    const fresh = !el;
    if (fresh) {
      el = document.createElement("article");
      el.className = "pack";
      el.dataset.key = p.id;
    }
    if (el.classList.contains("leaving")) {
      el.removeAttribute("style");
      el.inert = false;
    }
    el.classList.remove("leaving");
    el.classList.toggle("highlight", !!p.featured);
    const content = packContent(p, home);
    if (el._content !== content) {
      el.innerHTML = content;
      el._content = content;
      if (!fresh && !reduced()) el.animate([{ opacity: 0.55 }, { opacity: 1 }], 240);
    }
    if (el.previousElementSibling !== prev || fresh)
      grid.insertBefore(el, prev ? prev.nextElementSibling : grid.firstElementChild);
    prev = el;
    if (fresh && !reduced())
      el.animate(
        [
          { opacity: 0, transform: "translateY(10px)" },
          { opacity: 1, transform: "none" },
        ],
        330,
      );
  });
  if (!reduced())
    before.forEach((r, el) => {
      if (!el.isConnected || el.classList.contains("leaving")) return;
      const n = el.getBoundingClientRect(),
        dx = r.left - n.left,
        dy = r.top - n.top;
      if (dx || dy)
        el.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }], 280);
    });
  $("#empty").hidden = !!list.length;
}
function showDetails() {
  const p = model.packages.find((x) => x.id === detailId);
  if (!p) {
    openDialog(
      "detail",
      "<h2>Paket sudah dihapus</h2><p>Pilihan lain tersedia di daftar harga.</p>",
      "Paket sudah dihapus",
    );
    return;
  }
  openDialog(
    "detail",
    (urlSampulPaket(p)
      ? '<a target="_blank" rel="noopener noreferrer" href="' + urlSampulPaket(p) + '" aria-label="Buka sampul ' + esc(p.name) + ' ukuran penuh"><img src="' + urlSampulPaket(p) + '" alt="Sampul ' + esc(p.name) + '" style="display:block;width:100%;max-height:60vh;object-fit:contain;margin-bottom:1rem"></a>'
      : "") +
    '<span class="eyebrow">' +
      esc(categoryLabel(p.categoryId)) +
      "</span><h2>" +
      esc(p.name) +
      '</h2><div class="price">' +
      money(p.price) +
      "</div><p>" +
      icon("clock") +
      " " +
      esc(p.duration) +
      "</p><p>" +
      esc(p.description) +
      '</p><ul class="facilities">' +
      (p.facilities || []).map((f) => "<li>" + icon("check") + esc(f) + "</li>").join("") +
      '</ul><a class="btn primary" data-wa="' +
      esc(p.name) +
      '">' +
      icon("chat") +
      " Konsultasi via WhatsApp</a>",
    p.name,
  );
  refreshSettings();
}
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function render(data) {
  const bad = (k) => ["demo", "error"].includes(data.status[k]);
  model.settings = { ...defaultSettings, ...data.settings };
  model.categories =
    bad("categories") || (!data.categories.length && !data.settings.categoriesInitialized)
      ? defaultCategories
      : data.categories;
  model.packages =
    bad("packages") || (!data.packages.length && !data.settings.packagesInitialized)
      ? defaultPackages
      : data.packages;
  const navHTML =
    '<a href="daftarharga.html">Semua paket</a>' +
    model.categories
      .map((c) => '<a href="daftarharga.html#' + encodeURIComponent(c.id) + '">' + esc(c.name) + "</a>")
      .join("");
  if ($("#subnav")._html !== navHTML) {
    $("#subnav").innerHTML = navHTML;
    $("#subnav")._html = navHTML;
  }
  const tabs = $("#tabs");
  if (tabs) {
    const t = [{ id: "", name: "Semua" }, ...model.categories]
      .map(
        (c) =>
          '<a href="' +
          (c.id ? "#" + encodeURIComponent(c.id) : "daftarharga.html") +
          '" data-tab="' +
          esc(c.id) +
          '" ' +
          (hash === c.id ? 'aria-current="true"' : "") +
          ">" +
          esc(c.name) +
          "</a>",
      )
      .join("");
    if (tabs._html !== t) {
      tabs.innerHTML = t;
      tabs._html = t;
    }
  }
  renderPacks();
  if (dialogKind === "detail") showDetails();
  refreshSettings();
  const b = $("#firebase-banner");
  b.textContent = bannerText(data.status);
  b.hidden = !b.textContent;
  const categoryCount = document.querySelector("[data-category-count]");
  if (categoryCount) {
    categoryCount.dataset.count = String(model.categories.length);
    categoryCount.textContent = model.categories.length;
  }
  const sample = $("#sample-note");
  if (sample) sample.hidden = !(model.packages === defaultPackages);
}
function story(s) {
  return (
    '<article class="story"><div class="stars" aria-label="' +
    s[3] +
    ' dari 5 bintang">' +
    ("★".repeat(s[3]) + "☆".repeat(5 - s[3])) +
    "</div><blockquote>“" +
    esc(s[2]) +
    '”</blockquote><div class="person"><i>' +
    esc(
      s[0]
        .split(" ")
        .map((x) => x[0])
        .slice(0, 2)
        .join(""),
    ) +
    "</i><span><b>" +
    esc(s[0]) +
    "</b><small>" +
    esc(s[1]) +
    '</small></span></div><small class="story-tag">Jamaah Cabang Subulussalam</small></article>'
  );
}
function initPublic() {
  mountShell();
  let latest;
  if ($("#stories"))
    $("#stories").innerHTML = (document.body.dataset.page === "home" ? stories.slice(0, 3) : stories)
      .map(story)
      .join("");
  listen((data) => {
    latest = data;
    render(data);
    import("./meja-amanah.js")
      .then(m => m.pasangMeja(data))
      .catch(e => console.error("[Meja Amanah]", e));
  });

  window.addEventListener("hashchange", () => {
    hash = readHash();
    if (latest) render(latest);
  });
  document.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-tab]"),
      detail = e.target.closest("[data-detail]"),
      wa = e.target.closest("[data-wa]"),
      g = e.target.closest("[data-gallery]");
    if (tab) {
      e.preventDefault();
      hash = tab.dataset.tab;
      history.pushState(null, "", "daftarharga.html" + (hash ? "#" + encodeURIComponent(hash) : ""));
      render(latest);
    }
    if (detail) {
      detailId = detail.dataset.detail;
      showDetails();
    }
    if (wa && !/^\d{8,15}$/.test(String(model.settings.whatsapp))) {
      e.preventDefault();
      openDialog(
        "contact",
        '<div class="round-icon">' +
          icon("chat") +
          '</div><h2>Hubungi cabang</h2><p>Nomor WhatsApp cabang belum dicantumkan. Silakan hubungi kantor untuk informasi perjalanan.</p><b data-setting="namaCabang"></b><p data-setting="alamat"></p><span data-setting="telepon"></span>',
        "Konsultasi cabang",
      );
      refreshSettings();
    }
    if (g) {
      openDialog(
        "photo",
        '<img class="lightphoto" src="' +
          esc(g.querySelector("img").getAttribute("src")) +
          '" alt="' +
          esc(g.querySelector("img").alt) +
          '"><h2>' +
          esc(g.dataset.gallery) +
          "</h2><p>Foto ilustrasi koleksi " +
          esc(g.dataset.year) +
          "</p>",
        g.dataset.gallery,
      );
    }
  });
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        target.classList.add("seen");
        observer.unobserve(target);
        if (target.dataset.count) {
          const end = Number(target.dataset.count),
            start = performance.now();
          const step = (t) => {
            const p = reduced() ? 1 : Math.min(1, (t - start) / 780);
            target.textContent =
              Math.round(end * (1 - (1 - p) ** 3)).toLocaleString("id-ID") +
              (target.dataset.suffix || "");
            if (p < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }
      }),
    { threshold: 0.08 },
  );
  document.querySelectorAll(".reveal,[data-count]").forEach((el) => observer.observe(el));
  const hero = $(".hero");
  if (hero) {
    const slides = [
      ["hero", "Masjidil Haram", "Makkah Al-Mukarramah"],
      ["madinah", "Kubah Hijau", "Madinah Al-Munawwarah"],
      ["nabawi", "Masjid Nabawi", "Madinah Al-Munawwarah"],
    ];
    document.querySelectorAll("[data-slide]").forEach(
      (b, i) =>
        (b.onclick = () => {
          const [src, title, city] = slides[i];
          $("#heroimg").src = "assets/" + src + ".webp";
          $("#heroimg").alt = title;
          $("#scene-title").textContent = title;
          $("#scene-city").textContent = city;
          $("#slide-number").textContent = "0" + (i + 1);
          document
            .querySelectorAll("[data-slide]")
            .forEach((x, j) => x.setAttribute("aria-pressed", String(i === j)));
        }),
    );
  }
  function scroll() {
    document.querySelector("header").classList.toggle("scrolled", scrollY > 18);
    if (hero && !reduced() && scrollY < 900)
      hero.style.setProperty("--parallax", Math.min(scrollY * 0.13, 60) + "px");
  }
  scroll();
  addEventListener("scroll", scroll, { passive: true });
}
if (document.body.dataset.page !== "admin") initPublic();


// Gerak beranda Amanah v1
if (document.body.dataset.page === "home") {
  const hero = document.querySelector(".hero");
  const photo = hero.querySelector("#heroimg");
  const slides = [...hero.querySelectorAll("[data-slide]")];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const pause = document.createElement("button");
  pause.type = "button";
  pause.style.cssText = "margin-left:6px;color:inherit;font-size:1rem;min-width:32px";
  hero.querySelector(".slide-controls").append(pause);

  let playing = !motion.matches, visible = false, timer, fading;
  function schedule() {
    clearTimeout(timer);
    pause.textContent = playing ? "Ⅱ" : "▷";
    pause.setAttribute("aria-label", playing ? "Jeda tayangan foto" : "Putar tayangan foto");
    if (playing && visible && !document.hidden && !document.querySelector("dialog[open]")) {
      timer = setTimeout(() => {
        const i = slides.findIndex(b => b.getAttribute("aria-pressed") === "true");
        slides[(i + 1) % slides.length].click();
      }, 6000);
    }
  }

  for (const button of slides) {
    const select = button.onclick;
    button.onclick = event => {
      if (button.getAttribute("aria-pressed") !== "true") {
        fading?.remove();
        if (!motion.matches && photo.complete && photo.naturalWidth) {
          const old = photo.cloneNode(false);
          old.removeAttribute("id");
          old.alt = "";
          old.setAttribute("aria-hidden", "true");
          photo.after(old);
          fading = old;
          old.animate([{opacity:1}, {opacity:0}], {
            duration:950, fill:"forwards"
          }).onfinish = () => old.remove();
        }
        select.call(button, event);
      }
      schedule();
    };
  }

  pause.onclick = () => { playing = !playing; schedule(); };
  motion.onchange = () => { playing = !motion.matches; schedule(); };
  document.addEventListener("visibilitychange", schedule);
  new MutationObserver(schedule).observe(document.body, {
    subtree:true, attributes:true, attributeFilter:["open"]
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(hero);
  hero.addEventListener("focusin", event => {
    if (event.target !== pause && event.target.matches(":focus-visible")) {
      playing = false;
      schedule();
    }
  });
  schedule();

  const grid = document.querySelector("#packages");
  const watched = new WeakSet();
  const reveal = new IntersectionObserver(entries => {
    const arriving = entries.filter(e => e.isIntersecting);
    arriving.forEach(({target}, i) => {
      reveal.unobserve(target);
      if (!motion.matches) target.animate(
        [{opacity:0, translate:"0 28px"}, {opacity:1, translate:"0 0"}],
        {duration:650, delay:Math.min(i,2)*130, easing:"ease-out", fill:"backwards"}
      );
    });
  }, {threshold:0.1});

  function watchCards() {
    for (const card of grid.querySelectorAll(".pack")) {
      if (!watched.has(card)) {
        watched.add(card);
        reveal.observe(card);
      }
    }
  }
  watchCards();
  new MutationObserver(watchCards).observe(grid, {childList:true});
}
 function pasangTombolPengunjung() {
  if (document.body.dataset.page === "admin") return;
  if (document.getElementById("tombol-pengunjung")) return;

  const wadah = document.createElement("div");
  wadah.id = "tombol-pengunjung";
  wadah.innerHTML = `
    <button type="button" class="tombol-bulat" data-musik
      aria-label="Putar musik" aria-pressed="false" title="Putar musik">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9h4l5-4v14l-5-4H3z"></path>
        <g data-ikon-diam><path d="m16 9 6 6m0-6-6 6"></path></g>
        <g data-ikon-bunyi style="display:none">
          <path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"></path>
        </g>
      </svg>
    </button>

    <button type="button" class="tombol-bulat" data-ke-atas
      aria-label="Kembali ke atas" title="Kembali ke atas" hidden>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20V4m-7 7 7-7 7 7"></path>
      </svg>
    </button>
  `;
  document.body.append(wadah);

  const panah = wadah.querySelector("[data-ke-atas]");
let hubungkan;
try {
  hubungkan = window.parent.hubungkanSpeakerAmanah;
} catch {
  // Live Preview bisa menggunakan bingkai dengan asal berbeda.
}

if (typeof hubungkan === "function") {
  hubungkan(wadah.querySelector("[data-musik]"));
} else {
  const halaman = location.pathname.split("/").pop() || "index.html";
  const tujuan = new URL("./pemutar.html", location.href);
  tujuan.searchParams.set("buka", halaman + location.search + location.hash);
  location.replace(tujuan.href);
  return;
}

  function cekPosisiHalaman() {
    panah.hidden = window.scrollY < 120;
  }

  window.addEventListener("scroll", cekPosisiHalaman, { passive: true });
  window.addEventListener("pageshow", cekPosisiHalaman);
  cekPosisiHalaman();

  panah.addEventListener("click", () => {
    const kurangiGerakan = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    window.scrollTo({ top: 0, behavior: kurangiGerakan ? "instant" : "smooth" });
  });
}

pasangTombolPengunjung();