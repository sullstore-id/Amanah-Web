import { brand, esc, configured, getAPI, listen, bannerText } from "./script.js";
import {
  defaultSettings,
  defaultPackages,
  defaultCategories,
  money,
  configMessage,
} from "./data-default.js";

// GANTI PASSWORD INI sebelum publish. Gate antarmuka ini untuk pengujian.

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
let model = { packages: [], categories: [], settings: {}, status: {} },
  stop = () => {},
  view = "Dashboard";
let initialized = false,
  busy = false,
  dirty = false,
  remoteContact = "",
  editing = null;

function toast(msg, fail = false) {
  const t = document.createElement("div");
  t.className = "toast" + (fail ? " fail" : "");
  t.textContent = msg;
  $(".toasts").append(t);
  setTimeout(() => {
    t.classList.add("out");
    setTimeout(() => t.remove(), 250);
  }, 4200);
}
function report(e) {
  console.error("[Amanah admin]", e);
  return e?.message || "Operasi gagal. Periksa koneksi dan Firestore Rules.";
}
function showBanner(msg) {
  $("#notice").textContent = msg;
  $("#notice").hidden = !msg;
}
$$(".brand-host").forEach((el) => (el.innerHTML = brand()));
if (!configured) showBanner(configMessage);
function toggleDrawer(open) {
  $("#desk").classList.toggle("drawer-open", open);
  $("#drawer").setAttribute("aria-expanded", String(open));
  $(".scrim").hidden = !open;
  if (open) $("#sidebar [data-view]").focus();
}
function selectView(name) {
  view = name;
  $("#view-title").textContent = name;
  $$("[data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== name));
  $$(".sidenav [data-view]").forEach((b) => {
    if (b.dataset.view === name) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  toggleDrawer(false);
}
const online = () => ["categories", "packages", "settings"].every((k) => model.status[k] === "live");
const catName = (id) => model.categories.find((c) => c.id === id)?.name || "Kategori lainnya";
const options = (rows) =>
  rows.map((r) => '<option value="' + esc(r.id) + '">' + esc(r.name) + "</option>").join("");
function setOptions(el, html) {
  if (!el || el._html === html) return;
  const value = el.value;
  el.innerHTML = html;
  el._html = html;
  if ([...el.options].some((o) => o.value === value)) el.value = value;
}
function contactValues() {
  return Object.fromEntries(
    Object.keys(defaultSettings).map((k) => [k, model.settings[k] ?? defaultSettings[k]]),
  );
}
function fillContacts() {
  const fields = contactValues(),
    form = $("#settingsform");
  Object.entries(fields).forEach(([k, v]) => (form.elements.namedItem(k).value = v));
  remoteContact = JSON.stringify(fields);
  dirty = false;
  $("#settings-conflict").hidden = true;
}
function rows() {
  const { packages, categories } = model,
    term = $("#search").value.trim().toLocaleLowerCase("id"),
    filter = $("#filter").value;
  const actions = (k, id) =>
    '<div class="row-actions"><button data-edit="' +
    k +
    '" data-id="' +
    esc(id) +
    '">Edit</button><button data-delete="' +
    k +
    '" data-id="' +
    esc(id) +
    '">Hapus</button></div>';
  $("#packrows").innerHTML =
    packages
      .filter(
        (p) => (!filter || p.categoryId === filter) && p.name.toLocaleLowerCase("id").includes(term),
      )
      .map(
        (p) =>
          "<tr><td>" +
          esc(p.name) +
          "</td><td>" +
          esc(catName(p.categoryId)) +
          "</td><td>" +
          money(p.price) +
          "</td><td>" +
          esc(p.duration) +
          "</td><td>" +
          (p.featured ? "Ya" : "Tidak") +
          "</td><td>" +
          actions("package", p.id) +
          "</td></tr>",
      )
      .join("") || '<tr><td colspan="6">Tidak ada paket yang cocok.</td></tr>';
  $("#catrows").innerHTML =
    categories
      .map(
        (c) =>
          "<tr><td>" +
          esc(c.name) +
          "</td><td>" +
          packages.filter((p) => p.categoryId === c.id).length +
          "</td><td>" +
          esc(c.order) +
          "</td><td>" +
          actions("category", c.id) +
          "</td></tr>",
      )
      .join("") || '<tr><td colspan="4">Belum ada kategori.</td></tr>';
}
function render(data) {
  const bad = (k) => ["error", "demo"].includes(data.status[k]);
  model = {
    ...data,
    packages: bad("packages") ? defaultPackages : data.packages,
    categories: bad("categories") ? defaultCategories : data.categories,
  };
  const active = online(),
    error = Object.values(data.status).includes("error");
  $("#status").textContent = !configured
    ? "🟡 Mode contoh"
    : error
      ? "🔴 Error Firestore"
      : active
        ? "🟢 Real-time aktif"
        : "🟡 Menghubungkan";
  $("#sync-hint").textContent = active
    ? "Data tersinkron real-time ke semua pengunjung"
    : !configured
      ? "Pratinjau dashboard dengan data contoh."
      : "Menunggu sinkronisasi dari server.";
  showBanner(bannerText(data.status));
  $$("[data-setting=namaCabang]").forEach(
    (el) => (el.textContent = model.settings.namaCabang || defaultSettings.namaCabang),
  );
  const counts = [
    [model.packages.length, "Total paket"],
    [model.categories.length, "Kategori"],
    [model.packages.filter((p) => p.featured).length, "Paket unggulan"],
  ];
  $("#metrics").innerHTML = counts
    .map(([v, t]) => '<div class="metric"><span>' + t + "</span><b>" + v + "</b></div>")
    .join("");
  $("#overview").innerHTML =
    model.packages
      .filter((p) => p.featured)
      .map(
        (p) =>
          '<div class="summary-line"><div><b>' +
          esc(p.name) +
          "</b><small>" +
          esc(catName(p.categoryId)) +
          " · " +
          esc(p.duration) +
          "</small></div><b>" +
          money(p.price) +
          "</b></div>",
      )
      .join("") ||
    "<p>Belum ada paket unggulan. Tambahkan paket atau gunakan Seed Data Default di Pengaturan.</p>";
  setOptions($("#filter"), '<option value="">Semua kategori</option>' + options(model.categories));
  rows();
  if (!dirty) fillContacts();
  else $("#settings-conflict").hidden = JSON.stringify(contactValues()) === remoteContact;
  $("#resume").hidden = !model.settings.catalogJob;
  if (editing?.kind === "package")
    setOptions($("#editform [name=categoryId]"), options(model.categories));
  if (editing?.kind === "remove-category")
    setOptions(
      $("#editform [name=target]"),
      '<option value="">Pilih kategori tujuan</option>' +
        options(model.categories.filter((c) => c.id !== editing.id)),
    );
  if (active && !initialized && !model.settings.catalogJob) {
    initialized = true;
    getAPI()
      .then((api) => api.ensureCategories())
      .catch((e) => {
        initialized = false;
        toast(report(e), true);
      });
  }
}
function enter() {
  $("#login").hidden = true;
  $("#desk").hidden = false;
  selectView("Dashboard");
  initialized = false;
  stop();
  stop = listen(render);
}

import { app } from "./firebase-init.js";
import {
  getAuth,
  setPersistence,
  browserSessionPersistence,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const auth = getAuth(app);
const adminUID = new Set([
  "kwWKFLnRvjarQuGzr15eBrAl6EW2",
  "BGPuMYEIHrXcvDDfbJnrGtImhi43",
  "DwkuNEzWfAQgx8haLOTZKBSbspW2"
]);

const formLogin = $("#loginform");
const pesanLogin = $("#login-error");

async function logout() {
  if (busy) return;
  try {
    await signOut(auth);
  } catch {
    toast("Gagal keluar. Coba klik Logout lagi.", true);
  }
}

formLogin.onsubmit = async (event) => {
  event.preventDefault();
  const tombol = formLogin.querySelector("button");
  tombol.disabled = true;
  pesanLogin.textContent = "Sedang masuk…";

  try {
    await setPersistence(auth, browserSessionPersistence);
    await signInWithEmailAndPassword(
      auth,
      $("#admin-email").value.trim(),
      $("#password").value
    );
  } catch (error) {
    console.error("[Login admin]", error.code);
    pesanLogin.textContent = error.code === "auth/network-request-failed"
      ? "Koneksi gagal. Periksa internet lalu coba lagi."
      : "Gagal masuk. Periksa email dan password.";
  } finally {
    tombol.disabled = false;
  }
};

onAuthStateChanged(auth, async (user) => {
  if (user && adminUID.has(user.uid)) {
    pesanLogin.textContent = "";
    $("#password").value = "";
    enter();
    return;
  }

  stop();
  if ($("#editor").open) $("#editor").close();
  $("#desk").hidden = true;
  $("#login").hidden = false;
  $("#password").value = "";
  dirty = false;

  if (user) {
    pesanLogin.textContent = "Akun ini tidak punya akses admin.";
    await signOut(auth);
  }
});
$("#drawer").onclick = () => toggleDrawer(!$("#desk").classList.contains("drawer-open"));
$(".scrim").onclick = () => toggleDrawer(false);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#desk").classList.contains("drawer-open")) {
    toggleDrawer(false);
    $("#drawer").focus();
  }
});
$("#filter").onchange = rows;
$("#search").oninput = rows;
$("#settingsform").oninput = () => (dirty = true);
$("#reload-settings").onclick = fillContacts;
const input = (label, name, value = "", attrs = "") =>
  "<label>" + label + '<input name="' + name + '" value="' + esc(value) + '" ' + attrs + "></label>";
function facility(value = "") {
  return (
    '<div class="fac-row"><input name="facility" aria-label="Nama fasilitas" maxlength="180" value="' +
    esc(value) +
    '"><button class="icon-button" type="button" data-remove-fac aria-label="Hapus fasilitas">×</button></div>'
  );
}
function showForm(kind, title, html, submit, meta = {}) {
  editing = { kind, ...meta };
  $("#editor-title").textContent = title;
  $("#fields").innerHTML = html;
  $("#form-error").textContent = "";
  $("#submit-edit").textContent = submit;
  if (!$("#editor").open) $("#editor").showModal();
  $("#fields input, #fields select, #fields textarea")?.focus();
}
const unggahanSampul = new WeakMap();

function pilihSampulPaket(record) {
  const form = document.querySelector("#editform");
  const kotak = document.createElement("label");
  kotak.className = "wide";
  kotak.innerHTML = 'Foto atau brosur paket<input type="file" name="sampulFile" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG, atau WebP · Maksimal 8 MB</small><img hidden alt="Pratinjau sampul paket" style="max-width:100%;max-height:180px;object-fit:contain;align-self:start">';
  form.querySelector(".formgrid").append(kotak);
  const input = kotak.querySelector("input");
  const gambar = kotak.querySelector("img");
  let pratinjau = "";
  function bersihkan() {
    if (pratinjau) URL.revokeObjectURL(pratinjau);
    pratinjau = "";
  }
  function tampilkan(url) {
    gambar.hidden = !url;
    if (url) gambar.src = url;
    else gambar.removeAttribute("src");
  }
  tampilkan(record.coverUrl);
  input.addEventListener("change", () => {
    bersihkan();
    const file = input.files[0];
    let pesan = "";
    if (file && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) pesan = "Pilih gambar JPG, PNG, atau WebP.";
    else if (file && file.size > 8 * 1024 * 1024) pesan = "Ukuran foto melebihi 8 MB.";
    input.setCustomValidity(pesan);
    if (pesan) input.reportValidity();
    if (file && !pesan) pratinjau = URL.createObjectURL(file);
    tampilkan(pratinjau || record.coverUrl);
  });
  document.querySelector("#editor").addEventListener("close", bersihkan, { once: true });
}

async function unggahSampulPaket(file) {
  if (unggahanSampul.has(file)) return unggahanSampul.get(file);
  const [{ app }, { getAuth }] = await Promise.all([
    import("./firebase-init.js"),
    import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js")
  ]);
  const user = getAuth(app).currentUser;
  if (!user) throw Error("Silakan login kembali dengan akun admin untuk mengunggah foto.");
  const response = await fetch("https://amanah-galeri.sullstore-bro.workers.dev/", {
    method: "POST",
    headers: { Authorization: "Bearer " + await user.getIdToken() },
    body: file,
    credentials: "omit",
    redirect: "error"
  });
  const asset = await response.json().catch(() => ({}));
  if (!response.ok || !/^https:\/\/res\.cloudinary\.com\//.test(asset.url || "")) {
    throw Error(asset.error || "Foto gagal diunggah. Periksa koneksi lalu klik Simpan paket lagi.");
  }
  unggahanSampul.set(file, asset.url);
  return asset.url;
}

function openItem(kind, id) {
  const record = (kind === "package" ? model.packages : model.categories).find((r) => r.id === id);
  if (id && !record) return toast("Data sudah dihapus.", true);
  const r = record || {},
    isPackage = kind === "package",
    title = (id ? "Edit " : "Tambah ") + (isPackage ? "paket" : "kategori");
  if (!isPackage) {
    showForm(
      kind,
      title,
      '<div class="formgrid">' +
        input("Nama kategori", "name", r.name, "required maxlength=100") +
        input("Urutan", "order", r.order ?? 1, "required type=number step=1") +
        "</div>",
      "Simpan kategori",
      { id, record },
    );
    return;
  }
  const markup =
    '<div class="formgrid">' +
    input("Nama paket", "name", r.name, "required maxlength=150") +
    '<label>Kategori<select name="categoryId" required>' +
    options(model.categories) +
    '</select></label><label>Harga (Rupiah)<input name="price" type="number" min="0" max="9007199254740991" step="1" required value="' +
    esc(r.price ?? "") +
    '"><small id="price-preview">' +
    money(r.price || 0) +
    "</small></label>" +
    input("Durasi", "duration", r.duration, 'required maxlength="80" placeholder="9 hari"') +
    input("Tanggal keberangkatan", "departureDate", r.departureDate || "", 'type="date" max="9999-12-31"') +
    '<label class="wide">Deskripsi<textarea name="description" rows="3" maxlength="2500" required>' +
    esc(r.description) +
    '</textarea></label><fieldset class="wide faclist"><legend>Fasilitas</legend><div id="facrows">' +
    (r.facilities?.length ? r.facilities : [""]).map(facility).join("") +
    '</div><button class="secondary" type="button" data-add-fac>+ Tambah fasilitas</button></fieldset>' +
    input("Urutan", "order", r.order ?? 1, "required type=number step=1") +
    '<label class="checklabel"><input name="featured" type="checkbox" ' +
    (r.featured ? "checked" : "") +
    ">Paket unggulan (featured)</label></div>";
  showForm(kind, title, markup, "Simpan paket", { id, record });
  pilihSampulPaket(r);
  if (!id) pasangPembacaBrosurAmanah();
  if (id) $("#editform [name=categoryId]").value = r.categoryId;
  $("#editform [name=price]").oninput = (e) =>
    ($("#price-preview").textContent = money(e.target.value || 0));
  if (!model.categories.length)
    $("#form-error").textContent = "Tambahkan kategori sebelum menyimpan paket.";
}
function confirmDelete(kind, id) {
  const item = (kind === "package" ? model.packages : model.categories).find((r) => r.id === id);
  if (!item) return;
  let html = "<p>Hapus <b>" + esc(item.name) + "</b> dari katalog cabang?</p>";
  if (kind === "category") {
    const count = model.packages.filter((p) => p.categoryId === id).length;
    if (count)
      html +=
        "<p>" +
        count +
        ' paket masih menggunakan kategori ini. Pilih kategori tujuan untuk memindahkannya sebelum menghapus.</p><label>Pindahkan paket ke<select name="target" required><option value="">Pilih kategori tujuan</option>' +
        options(model.categories.filter((c) => c.id !== id)) +
        "</select></label>";
    if (count && model.categories.length < 2)
      html += "<p>Tambahkan kategori tujuan terlebih dahulu.</p>";
  }
  showForm("remove-" + kind, "Hapus " + (kind === "package" ? "paket" : "kategori"), html, "Hapus", {
    id,
  });
}
function guard(maintenance = false) {
  if (!configured) throw Error("Isi firebase-config.js untuk menyimpan perubahan.");
  if (!online()) throw Error("Tunggu hingga koneksi Firestore aktif.");
  if (!maintenance && model.settings.catalogJob)
    throw Error("Lanjutkan pemeliharaan katalog dari Pengaturan terlebih dahulu.");
}
async function perform(work, message, inside = false, maintenance = false) {
  if (busy) return;
  busy = true;
  const submit = $("#submit-edit");
  submit.disabled = true;
  try {
    guard(maintenance);
    const api = await getAPI();
    await work(api);
    if (inside) $("#editor").close();
    toast(message);
  } catch (e) {
    const msg = report(e);
    if (inside) $("#form-error").textContent = msg;
    else toast(msg, true);
  } finally {
    busy = false;
    submit.disabled = false;
  }
}
$("#settingsform").onsubmit = (e) => {
  e.preventDefault();
  if (!$("#settings-conflict").hidden) return toast("Muat nilai terbaru sebelum menyimpan.", true);
  const data = Object.fromEntries(new FormData(e.target));
  data.whatsapp = data.whatsapp.replace(/[\s()+-]/g, "").replace(/^0/, "62");
  if (!/^[1-9]\d{7,14}$/.test(data.whatsapp))
    return toast("Gunakan nomor WhatsApp aktif, misalnya 6281234567890.", true);
  if (!data.namaCabang.trim() || !data.alamat.trim())
    return toast("Nama cabang dan alamat harus diisi.", true);
  perform(async (api) => {
    await api.updateSettings(data);
    fillContacts();
  }, "Pengaturan cabang berhasil disimpan.");
};
$("#editform").onsubmit = (e) => {
  e.preventDefault();
  if (!editing || busy) return;
  const { kind, id, record } = editing,
    fd = new FormData(e.target),
    val = (k) => String(fd.get(k) || "").trim();
  if (kind === "reset-first") {
    showForm(
      "reset-final",
      "Konfirmasi terakhir",
      "<p>Seluruh paket dan kategori akan dihapus dari Firestore. Ketik <b>RESET</b> untuk melanjutkan.</p>" +
        input("Konfirmasi", "confirm", "", "required autocomplete=off"),
      "Hapus semua paket dan kategori",
    );
    return;
  }
  if (kind === "reset-final") {
    if (val("confirm") !== "RESET") {
      $("#form-error").textContent = "Ketik RESET untuk mengonfirmasi.";
      return;
    }
    return perform((api) => api.resetCatalog(), "Seluruh paket dan kategori berhasil dihapus.", true);
  }
  if (kind.startsWith("remove-"))
    return perform(
      (api) =>
        kind === "remove-package" ? api.deletePackage(id) : api.deleteCategory(id, val("target")),
      (kind === "remove-package" ? "Paket" : "Kategori") + " berhasil dihapus.",
      true,
    );
  const isPackage = kind === "package",
    data = { name: val("name"), order: Number(val("order")) };
  if (!data.name || !Number.isSafeInteger(data.order)) {
    $("#form-error").textContent = "Isi nama dan urutan berupa bilangan bulat.";
    return;
  }
  if (isPackage) {
    Object.assign(data, {
      categoryId: val("categoryId"),
      price: Number(val("price")),
      duration: val("duration"),
      departureDate: val("departureDate"),
      description: val("description"),
      facilities: fd
        .getAll("facility")
        .map((s) => s.trim())
        .filter(Boolean),
      featured: fd.has("featured"),
    });
    if (!data.duration || !data.description || !Number.isSafeInteger(data.price) || data.price < 0) {
      $("#form-error").textContent = "Periksa durasi, harga, dan deskripsi paket.";
      return;
    }
  }
  if (id) {
    const current = (isPackage ? model.packages : model.categories).find((x) => x.id === id);
    if (JSON.stringify(record) !== JSON.stringify(current)) {
      $("#form-error").textContent =
        "Data ini diubah admin lain. Tutup formulir lalu buka kembali untuk menggunakan nilai terbaru.";
      return;
    }
  }
  const method = (id ? "update" : "add") + (isPackage ? "Package" : "Category");
  perform(
    async (api) => {
      const foto = isPackage && fd.get("sampulFile");
      if (foto && foto.size) {
        const tombol = document.querySelector("#submit-edit");
        const label = tombol.textContent;
        tombol.textContent = "Mengunggah foto…";
        try {
          data.coverUrl = await unggahSampulPaket(foto);
        } finally {
          tombol.textContent = label;
        }
        if (id && JSON.stringify(record) !== JSON.stringify(model.packages.find(p => p.id === id))) {
          throw Error("Paket berubah saat foto diunggah. Buka kembali paket untuk melihat perubahan terbaru.");
        }
      }
      return id ? api[method](id, data) : api[method](data);
    },
    (isPackage ? "Paket" : "Kategori") + " berhasil " + (id ? "diubah." : "ditambahkan."),
    true,
  );
};
const closeEditor = () => {
  if (!busy) $("#editor").close();
};
$("#editor").oncancel = (e) => {
  if (busy) e.preventDefault();
};
$("#editor").onclose = () => (editing = null);
$("#close-editor").onclick = closeEditor;
$("#cancel").onclick = closeEditor;
$("#seed").onclick = () =>
  perform((api) => api.seedDefaults(), "Data default berhasil ditambahkan ke Firestore.");
$("#reset").onclick = () =>
  showForm(
    "reset-first",
    "Reset semua data?",
    "<p>Seluruh paket dan kategori akan dihapus untuk semua pengunjung. Tindakan ini memerlukan konfirmasi kedua.</p>",
    "Lanjutkan",
  );
$("#resume").onclick = () =>
  perform((api) => api.resumeMaintenance(), "Pemeliharaan katalog selesai.", false, true);
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.view) selectView(b.dataset.view);
  if (b.hasAttribute("data-logout")) logout();
  if (b.dataset.new) openItem(b.dataset.new);
  if (b.dataset.edit) openItem(b.dataset.edit, b.dataset.id);
  if (b.dataset.delete) confirmDelete(b.dataset.delete, b.dataset.id);
  if (b.hasAttribute("data-add-fac")) {
    $("#facrows").insertAdjacentHTML("beforeend", facility());
    $("#facrows .fac-row:last-child input").focus();
  }
  if (b.hasAttribute("data-remove-fac")) b.closest(".fac-row").remove();
});
// Pembaca brosur Amanah
function pasangPembacaBrosurAmanah() {
  const form = document.querySelector("#editform");
  const cover = form.querySelector('[name="sampulFile"]');
  if (!cover || !form.querySelector("#facrows")) return;
  const label = cover.closest("label");
  const panel = document.createElement("section");
  panel.className = "wide";
  panel.style.cssText = "padding:14px;border:1px solid #ddc6a8;border-radius:12px;background:#fffcf6;display:grid;gap:8px";
  panel.innerHTML = '<strong>Isi paket dari brosur</strong><small>Pilih brosur untuk dibaca AI. Gambar ini juga menjadi sampul paket.</small><p role="status" aria-live="polite" style="margin:0"></p><select hidden aria-label="Pilih paket pada brosur"></select><div><button hidden class="secondary" type="button" data-retry>Baca lagi</button> <button hidden class="secondary" type="button" data-manual>Isi manual</button></div>';
  form.querySelector(".formgrid").prepend(panel);
  // Brosur hanya dipakai untuk mengisi form lewat AI.
cover.removeAttribute("name");
label.firstChild.textContent = "Brosur untuk dibaca AI";
panel.querySelector("small").textContent =
  "Pilih brosur untuk mengisi rincian paket secara otomatis.";
panel.insertBefore(label, panel.querySelector("p"));

// Sediakan pilihan gambar tersendiri untuk sampul.
pilihSampulPaket({});
const sampul = form.querySelector('[name="sampulFile"]');
sampul.closest("label").firstChild.textContent = "Foto sampul paket (opsional)";
  const status = panel.querySelector("p"), choose = panel.querySelector("select");
  const retry = panel.querySelector("[data-retry]"), manual = panel.querySelector("[data-manual]");
  const url = "https://amanah-galeri.sullstore-bro.workers.dev/baca-brosur";
  const names = ["name","categoryId","price","duration","departureDate","description","facility"];
  const control = name => form.elements.namedItem(name);
  function value(name) {
    return name === "facility" ? JSON.stringify([...form.querySelectorAll('[name="facility"]')].map(e => e.value)) : control(name).value;
  }
  function set(name, val) {
    if (name === "facility") {
      form.querySelector("#facrows").innerHTML = JSON.parse(val).map(v => facility(v)).join("");
    } else {
      control(name).value = val;
      control(name).dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
  const original = new Map(names.map(n => [n,value(n)]));
  const edited = new Set(), autofilled = new Map();
  const life = new AbortController();
  let request, results = [], blocked = false, internal = false;
  function markEdit(event) {
    if (internal) return;
    const n = event.target.name;
    if (names.includes(n)) edited.add(n);
    if (event.target.closest("[data-add-fac],[data-remove-fac]")) edited.add("facility");
  }
  for (const event of ["input","change","click"]) {
    form.addEventListener(event, e => {
      if (event !== "click" || e.target.closest("[data-add-fac],[data-remove-fac]")) markEdit(e);
    }, {signal:life.signal});
  }
  function clearDraft() {
    internal = true;
    try {
      for (const [name, last] of autofilled) {
        if (!edited.has(name) && value(name) === last) set(name, original.get(name));
      }
      autofilled.clear();
    } finally { internal = false; }
  }
  function apply(p) {
    clearDraft();
    const options = [...control("categoryId").options].filter(o =>
      p.category && o.textContent.trim().toLowerCase().replace(/^paket\s+/, "").replace(/umrah/g, "umroh") === p.category.toLowerCase()
    );
    const fields = {...p, price:p.price ?? "", categoryId:options.length === 1 ? options[0].value : "",
      facility:JSON.stringify(p.facilities.length ? p.facilities : [""])};
    internal = true;
    try {
      for (const name of names) {
        if (edited.has(name)) continue;
        set(name,String(fields[name] ?? ""));
        autofilled.set(name,value(name));
      }
    } finally { internal = false; }
    const missing = [["name","nama"],["categoryId","kategori"],["price","harga"],["duration","durasi"],["description","deskripsi"]]
      .filter(([key])=>!value(key)).map(([,label])=>label);
    status.textContent = [p.note, missing.length ? "Lengkapi " + missing.join(", ") + "." : "",
      !value("departureDate") ? "Tanggal berangkat belum lengkap." : "",
      "Cocokkan harga, tanggal dan fasilitas dengan brosur, lalu klik Simpan paket."].filter(Boolean).join(" ");
    blocked = false;
  }
  form.addEventListener("submit", event => {
    if (blocked) { event.preventDefault(); event.stopImmediatePropagation(); status.scrollIntoView({block:"center"}); }
  }, {capture:true,signal:life.signal});
  async function read() {
    request?.abort();
    const task = new AbortController();
    request = task;
    clearDraft();
    choose.hidden = retry.hidden = manual.hidden = true;
    choose.replaceChildren();
    results = [];
    status.textContent = "";
    blocked = false;
    const file = cover.files[0];
    if (!file || !cover.validity.valid) return;
    blocked = true;
    manual.hidden = false;
    status.textContent = "Sedang membaca brosur…";
    const active = () => cover.isConnected && !task.signal.aborted && request === task && cover.files[0] === file;
    const timeout = setTimeout(() => {
      if (!active()) return;
      task.abort(); blocked = false; retry.hidden = false; manual.hidden = true;
      status.textContent = "Belum ada jawaban dari AI. Coba lagi atau isi manual.";
    }, 90000);
    try {
      // Worker versi lama menerima POST di sembarang path. Periksa versi sebelum mengirim gambar.
      const ping = await fetch(url,{signal:task.signal, cache:"no-store",redirect:"error"});
      if (!ping.ok || (await ping.json()).feature !== "brosur-v1") throw Error("Pembaca brosur belum terpasang di Worker. Form tetap bisa diisi manual.");
      const [{app},{getAuth}] = await Promise.all([import("./firebase-init.js"),import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js")]);
      const user = getAuth(app).currentUser;
      if (!user) throw Error("Login kembali sebagai admin untuk membaca brosur.");
      const token = await user.getIdToken();
      if (!active()) return;
      const res = await fetch(url,{method:"POST",body:file,headers:{Authorization:"Bearer "+token},signal:task.signal,redirect:"error"});
      const data = await res.json();
      if (!res.ok || !data.packages?.length) throw Error(data.error || "Paket belum terbaca.");
      if (!active()) return;
      results = data.packages;
      if (results.length === 1) { apply(results[0]); manual.hidden = true; }
      else {
        choose.add(new Option("Pilih paket atau jadwal…",""));
        results.forEach((p,i) => choose.add(new Option([p.name || "Paket "+(i+1),p.departureDate,p.price && "Rp"+p.price.toLocaleString("id-ID")].filter(Boolean).join(" · "),String(i))));
        choose.hidden = false;
        status.textContent = "Ada "+results.length+" pilihan. Pilih satu untuk formulir ini.";
      }
    } catch (err) {
      if (!active()) return;
      blocked = false; retry.hidden = false; manual.hidden = true;
      status.textContent = err instanceof TypeError ? "Koneksi ke pembaca brosur gagal. Coba lagi atau isi manual." : err.message;
    } finally { clearTimeout(timeout); }
  }
  choose.onchange = () => {
    if (choose.value === "") { clearDraft(); blocked = true; status.textContent = "Pilih satu paket atau klik Isi manual."; }
    else apply(results[Number(choose.value)]);
  };
  manual.onclick = () => {
    request?.abort(); clearDraft(); blocked = false;
    choose.hidden = manual.hidden = true; retry.hidden = false; status.textContent = "Silakan isi paket secara manual.";
  };
  retry.onclick = read;
  cover.addEventListener("change", read);
  document.querySelector("#editor").addEventListener("close", () => {
    request?.abort(); life.abort(); cover.removeEventListener("change",read);
  }, {once:true});
}
