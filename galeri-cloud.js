const UPLOAD_URL = "https://amanah-galeri.sullstore-bro.workers.dev";

import { app, db } from "./firebase-init.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  collection,
  doc,
  onSnapshot,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const photos = collection(db, "gallery");
const admin = document.body.dataset.page === "admin";
const $ = (selector, root = document) => root.querySelector(selector);

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

async function originalPhotos() {
  let root = document;

  if (admin) {
    const response = await fetch("./galeri.html");
    if (!response.ok) throw Error("Gagal membaca galeri.html.");
    root = new DOMParser().parseFromString(await response.text(), "text/html");
  }

  return [...root.querySelectorAll(".masonry [data-gallery]")].map((card, i) => ({
    id: "awal-" + (i + 1),
    title: card.dataset.gallery,
    year: card.dataset.year,
    url: $("img", card).getAttribute("src"),
    description: "",
    revision: 0
  }));
}

function watch(original, render, fail) {
  return onSnapshot(photos, snapshot => {
    const rows = new Map(original.map(row => [row.id, row]));

    for (const item of snapshot.docs) {
      const data = item.data();
      if (data.removed) rows.delete(item.id);
      else rows.set(item.id, { ...data, id: item.id });
    }

    render([...rows.values()].sort((a, b) =>
      Number(b.year) - Number(a.year) || a.title.localeCompare(b.title, "id")
    ));
  }, fail);
}

function nodeImage(row) {
  const img = element("img");
  img.src = row.url;
  img.alt = row.title;
  img.loading = "lazy";
  return img;
}

function publicGallery(original) {
  const grid = $(".masonry");
  const dialog = element("dialog");
  dialog.className = "modal";
  dialog.setAttribute("aria-labelledby", "galeri-judul");

  const close = element("button", "Tutup");
  close.type = "button";
  close.className = "quiet";
  close.onclick = () => dialog.close();

  const detail = element("div");
  dialog.append(close, detail);
  document.body.append(dialog);

  let opened = null;

  dialog.onclose = () => {
    const trigger = [...grid.children].find(node => node.dataset.photo === opened);
    trigger?.focus();
    opened = null;
  };

  function show(row) {
    const img = nodeImage(row);
    img.className = "lightphoto";

    const title = element("h2", row.title);
    title.id = "galeri-judul";
    detail.replaceChildren(img, title, element("small", row.year), element("p", row.description));
  }

  watch(original, rows => {
    const intro = $(".inner-hero p");
    if (intro) intro.textContent = "Pilih foto untuk melihat tahun dan cerita perjalanannya.";

    const cards = rows.map(row => {
      const button = element("button");
      button.type = "button";
      button.dataset.photo = row.id;
      button.className = "gallery-photo";

      const caption = element("span");
      caption.append(element("small", row.year), element("b", row.title));
      button.append(nodeImage(row), caption);

      button.onclick = () => {
        opened = row.id;
        show(row);
        dialog.showModal();
      };

      return button;
    });

    grid.replaceChildren(...(cards.length ? cards : [element("p", "Belum ada foto di galeri.")]));

    if (dialog.open) {
      const row = rows.find(item => item.id === opened);
      if (row) show(row);
      else dialog.close();
    }
  }, error => console.error("[Galeri publik]", error));
}

async function upload(file) {
  const user = getAuth(app).currentUser;
  if (!user) throw Error("Silakan login kembali ke dashboard.");

  const response = await fetch(UPLOAD_URL, {
    method: "POST",
    headers: { Authorization: "Bearer " + await user.getIdToken() },
    body: file,
    credentials: "omit",
    redirect: "error"
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || !data.url || !data.publicId) {
    throw Error(data.error || "Upload gagal. Periksa alamat Worker dan koneksi, lalu coba lagi.");
  }

  return { url: data.url, publicId: data.publicId };
}

async function savePhoto(before, fields, remove = false) {
  const ref = before ? doc(photos, before.id) : doc(photos);

  await runTransaction(db, async transaction => {
    const current = await transaction.get(ref);
    const revision = current.exists() ? (current.data().revision ?? 0) : 0;

    if (before && (revision !== (before.revision ?? 0) || current.data()?.removed)) {
      throw Error("Foto berubah di perangkat lain. Pilih Batal, lalu buka kembali fotonya.");
    }

    if (remove && !ref.id.startsWith("awal-")) {
      transaction.delete(ref);
    } else {
      transaction.set(ref, { ...fields, revision: revision + 1, removed: remove });
    }
  });
}

function adminGallery(original) {
  const menu = element("button", "Galeri");
  menu.dataset.view = "Galeri";
  $("#sidebar .sidenav").append(menu);

  const panel = element("section");
  panel.dataset.panel = "Galeri";
  panel.hidden = true;
  panel.className = "panel";
  panel.innerHTML = `
    <div class="panel-heading">
      <h2>Galeri perjalanan</h2>
      <button type="button" class="secondary" id="g-new">+ Tambah Foto</button>
    </div>
    <form hidden id="g-form">
      <fieldset style="display:grid;gap:12px;border:0;padding:0;margin:1em 0;min-width:0">
        <legend id="g-mode"></legend>
        <img hidden id="g-preview" alt="Pratinjau foto"
             style="width:150px;max-height:140px;object-fit:contain">
        <label>Pilih atau ganti foto dari perangkat (JPG, PNG, WebP · maks. 8 MB)
          <input type="file" id="g-file" accept="image/jpeg,image/png,image/webp">
        </label>
        <label>Judul foto<input name="title" maxlength="120" required></label>
        <label>Tahun<input name="year" type="number" min="1900" max="2100" required></label>
        <label>Deskripsi<textarea name="description" maxlength="2000" rows="3"></textarea></label>
        <div>
          <button class="btn primary" type="submit">Selesai</button>
          <button class="quiet" id="g-cancel" type="button">Batal</button>
        </div>
      </fieldset>
    </form>
    <p role="status" aria-live="polite" id="g-status"></p>
    <div id="g-list"></div>`;

  $("#desk .workspace").append(panel);

  const form = $("#g-form", panel);
  const status = $("#g-status", panel);
  const preview = $("#g-preview", panel);
  const fileInput = $("#g-file", panel);
  const titleInput = form.elements.namedItem("title");

  let editing = null;
  let selected = null;
  let stop;
  let active = false;
  let busy = false;
  let generation = 0;
  let localURL = "";
  let pendingFile = null;

  function clearFile() {
    if (localURL) URL.revokeObjectURL(localURL);
    localURL = "";
    pendingFile = null;
    fileInput.value = "";
  }

  function message(text) {
    status.textContent = text;
  }

  function fail(error) {
    console.error("[Galeri admin]", error);
    message(error.code === "permission-denied"
      ? "Akses ditolak. Periksa Rules gallery dan UID akun."
      : error.message);
  }

  function hideForm() {
    generation++;
    form.hidden = true;
    form.reset();
    clearFile();
    editing = null;
    selected = null;
  }

  function setPreview(url) {
    preview.hidden = !url;
    if (url) preview.src = url;
    else preview.removeAttribute("src");
  }

  function edit(row) {
    if (busy) return;
    generation++;
    clearFile();

    editing = row;
    selected = row ? { url: row.url, publicId: row.publicId || "" } : null;
    $("#g-mode", panel).textContent = row ? "Edit foto" : "Tambah foto";
    titleInput.value = row?.title || "";
    form.elements.year.value = row?.year || new Date().getFullYear();
    form.elements.description.value = row?.description || "";
    setPreview(selected?.url);
    form.hidden = false;
    message("");
    titleInput.focus();
  }

  $("#g-new", panel).onclick = () => {
    if (busy) return;
    edit(null);
    fileInput.click();
  };

  $("#g-cancel", panel).onclick = hideForm;

  fileInput.onchange = () => {
    const file = fileInput.files[0];
    if (!file) return;

    if (file.size === 0 || file.size > 8 * 1024 * 1024) {
      clearFile();
      setPreview(selected?.url);
      message("Pilih foto berukuran 1 byte sampai 8 MB.");
      return;
    }

    if (localURL) URL.revokeObjectURL(localURL);
    pendingFile = file;
    localURL = URL.createObjectURL(file);
    setPreview(localURL);

    if (!titleInput.value.trim()) {
      titleInput.value = file.name.replace(/\.[^.]+$/, "").slice(0, 120) || "Foto perjalanan";
    }

    message("Foto siap. Klik Selesai untuk menayangkannya.");
  };

  async function commit(before, fields, remove) {
    if (busy || !active) return;

    busy = true;
    const session = generation;
    const fieldset = $("fieldset", form);
    fieldset.disabled = true;

    try {
      if (!remove && pendingFile) {
        message("Mengunggah foto…");
        const asset = await upload(pendingFile);
        if (generation !== session || !active) return;
        selected = asset;
        clearFile();
        setPreview(asset.url);
      }

      message("Menyimpan galeri…");
      await savePhoto(before, remove ? {} : { ...selected, ...fields }, remove);

      if (session === generation) {
        hideForm();
        message(remove ? "Foto dihapus dari galeri website." : "Foto tersimpan.");
      }
    } catch (error) {
      if (session === generation) fail(error);
    } finally {
      busy = false;
      fieldset.disabled = false;
    }
  }

  form.onsubmit = event => {
    event.preventDefault();
    const title = titleInput.value.trim();

    if (!title || (!selected && !pendingFile)) {
      message("Isi judul dan pilih foto terlebih dahulu.");
      return;
    }

    commit(editing, {
      title,
      year: form.elements.year.value,
      description: form.elements.description.value.trim()
    }, false);
  };

  function render(rows) {
    const list = $("#g-list", panel);
    list.replaceChildren();
    if (!rows.length) list.append(element("p", "Belum ada foto. Pilih + Tambah Foto."));

    for (const row of rows) {
      const line = element("div");
      line.className = "summary-line";
      line.style.flexWrap = "wrap";

      const img = nodeImage(row);
      img.style.cssText = "width:70px;height:54px;object-fit:cover;border-radius:6px";
      const name = element("b", row.title + " · " + row.year);

      const change = element("button", "Edit");
      change.className = "quiet";
      change.onclick = () => edit(row);

      const del = element("button", "Hapus");
      del.className = "quiet";
      del.onclick = () => {
        if (!busy && confirm('Hapus "' + row.title + '" dari galeri website?')) {
          commit(row, {}, true);
        }
      };

      line.append(img, name, change, del);
      list.append(line);
    }
  }

  function sync() {
    const visible = !$("#desk").hidden && !panel.hidden;
    if (visible === active) return;
    active = visible;

    if (active) {
      message("Memuat galeri…");
      stop = watch(original, rows => {
        if (status.textContent === "Memuat galeri…") message("");
        render(rows);
      }, fail);
    } else {
      stop?.();
      hideForm();
      $("#g-list", panel).replaceChildren();
    }
  }

  const observer = new MutationObserver(sync);
  for (const node of [$("#desk"), panel]) {
    observer.observe(node, { attributes: true, attributeFilter: ["hidden"] });
  }
  sync();
}

originalPhotos().then(admin ? adminGallery : publicGallery).catch(error => {
  console.error("[Galeri]", error);
  const target = admin ? $("#desk .workspace") : $(".masonry");
  target?.prepend(element("p", "Galeri gagal dimuat. Periksa galeri.html dan koneksi internet."));
});