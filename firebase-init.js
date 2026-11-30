import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  getDocs,
  writeBatch,
  query,
  orderBy,
  where,
  limit,
  runTransaction,
  serverTimestamp,
  increment,
  getDocsFromServer,
  deleteField,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { defaultPackages, defaultCategories, defaultSettings, sorted } from "./data-default.js";

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
const packages = collection(db, "packages");
const categories = collection(db, "categories");
const config = doc(db, "settings", "config");
const stamp = serverTimestamp;
const list = (ref, cb, fail) =>
  onSnapshot(
    ref,
    { includeMetadataChanges: true },
    (snap) => {
      cb(
        sorted(snap.docs.filter((d) => !d.data().pendingCreate).map((d) => ({ ...d.data(), id: d.id }))),
        snap.metadata,
      );
    },
    fail,
  );
export const subscribePackages = (cb, fail) => list(packages, cb, fail);
export const subscribeCategories = (cb, fail) => list(categories, cb, fail);
export const subscribeSettings = (cb, fail) =>
  onSnapshot(config, { includeMetadataChanges: true }, (s) => cb(s.data() || {}, s.metadata), fail);
export const updateSettings = (data) =>
  setDoc(
    config,
    Object.fromEntries(Object.keys(defaultSettings).map((k) => [k, String(data[k] ?? "").trim()])),
    { merge: true },
  );

// Semua mutasi katalog membaca dokumen kontrol yang sama. Firestore mengulang
// transaksi jika admin lain melakukan reset, seed, atau mengubah relasi kategori.
function catalogEdit(work) {
  return runTransaction(db, async (tx) => {
    const state = (await tx.get(config)).data() || {};
    if (state.catalogJob) throw Error("Ada pemeliharaan katalog. Lanjutkan dari Pengaturan.");
    return work(tx, state);
  });
}
function touch(tx, fields = {}) {
  tx.set(config, { catalogRevision: increment(1), ...fields }, { merge: true });
}
async function requireDoc(tx, ref, msg) {
  const snap = await tx.get(ref);
  if (!snap.exists()) throw Error(msg);
  return snap;
}
// addDoc mengalokasikan ID. Pengunjung melihat paket setelah transaksi
// memastikan kategori masih ada, termasuk ketika dua admin bekerja bersamaan.
export async function addPackage(data) {
  const ref = await addDoc(packages, {
    ...data,
    pendingCreate: true,
    createdAt: stamp(),
    updatedAt: stamp(),
  });
  try {
    await catalogEdit(async (tx) => {
      await requireDoc(tx, ref, "Pembuatan paket terhenti karena katalog direset.");
      await requireDoc(
        tx,
        doc(categories, data.categoryId),
        "Kategori sudah dihapus. Pilih kategori lain.",
      );
      tx.update(ref, { pendingCreate: deleteField(), updatedAt: stamp() });
      touch(tx, { packagesInitialized: true });
    });
    return ref.id;
  } catch (error) {
    // Bersihkan hanya draf yang terbukti belum dipublikasikan.
    try {
      await runTransaction(db, async (tx) => {
        if ((await tx.get(ref)).data()?.pendingCreate) tx.delete(ref);
      });
    } catch (cleanupError) {
      console.error("[Amanah Firestore] Pembersihan draf tertunda", cleanupError);
    }
    throw error;
  }
}
export const updatePackage = (id, data) =>
  catalogEdit(async (tx) => {
    const ref = doc(packages, id);
    await requireDoc(
      tx,
      doc(categories, data.categoryId),
      "Kategori sudah dihapus. Pilih kategori lain.",
    );
    await requireDoc(tx, ref, "Paket sudah dihapus admin lain.");
    tx.update(ref, { ...data, updatedAt: stamp() });
    touch(tx, { packagesInitialized: true });
  });
export const deletePackage = (id) =>
  catalogEdit((tx) => {
    tx.delete(doc(packages, id));
    touch(tx, { packagesInitialized: true });
  });
export const addCategory = (data) =>
  catalogEdit((tx) => {
    const ref = doc(categories);
    tx.set(ref, { ...data, createdAt: stamp() });
    touch(tx, { categoriesInitialized: true });
    return ref.id;
  });
export const updateCategory = (id, data) =>
  catalogEdit(async (tx) => {
    const ref = doc(categories, id);
    await requireDoc(tx, ref, "Kategori sudah dihapus.");
    tx.update(ref, data);
    touch(tx, { categoriesInitialized: true });
  });
export async function ensureCategories() {
  // Pemulihan draf jika tab ditutup di antara addDoc dan transaksi publikasi.
  const abandoned = await getDocsFromServer(
    query(packages, where("pendingCreate", "==", true), limit(50)),
  );
  if (!abandoned.empty) {
    await runTransaction(db, async (tx) => {
      const docs = await Promise.all(abandoned.docs.map((d) => tx.get(d.ref)));
      for (const d of docs) {
        const row = d.data();
        if (row?.pendingCreate && row.createdAt?.toMillis() < Date.now() - 86400000) tx.delete(d.ref);
      }
    });
  }
  return catalogEdit(async (tx, state) => {
    if (state.categoriesInitialized) return;
    const existing = await getDocsFromServer(query(categories, limit(1)));
    if (existing.empty)
      for (const { id, ...row } of defaultCategories)
        tx.set(doc(categories, id), { ...row, createdAt: stamp() });
    touch(tx, { categoriesInitialized: true });
  });
}
export function seedDefaults() {
  return catalogEdit(async (tx, state) => {
    const rows = [
      ...defaultCategories.map((r) => [categories, r]),
      ...defaultPackages.map((r) => [packages, r]),
    ];
    const snapshots = await Promise.all(rows.map(([ref, r]) => tx.get(doc(ref, r.id))));
    rows.forEach(([ref, { id, ...data }], i) => {
      if (!snapshots[i].exists())
        tx.set(doc(ref, id), {
          ...data,
          createdAt: stamp(),
          ...(ref === packages ? { updatedAt: stamp() } : {}),
        });
    });
    const missing = Object.fromEntries(
      Object.entries(defaultSettings).filter(([k]) => state[k] === undefined),
    );
    touch(tx, { ...missing, categoriesInitialized: true, packagesInitialized: true });
  });
}

// Pekerjaan besar dipotong per 200 dokumen. Penanda ini bertahan saat tab ditutup.
export async function resumeMaintenance() {
  while (true) {
    const more = await runTransaction(db, async (tx) => {
      const current = (await tx.get(config)).data()?.catalogJob;
      if (!current) return false;
      const reset = current.type === "reset";
      const rows = await getDocsFromServer(
        reset
          ? query(packages, limit(200))
          : query(packages, where("categoryId", "==", current.source), limit(200)),
      );
      if (!rows.empty) {
        rows.forEach((d) =>
          reset
            ? tx.delete(d.ref)
            : tx.update(d.ref, { categoryId: current.target, updatedAt: stamp() }),
        );
        touch(tx);
        return true;
      }
      if (reset) {
        const cats = await getDocsFromServer(query(categories, limit(200)));
        if (!cats.empty) {
          cats.forEach((d) => tx.delete(d.ref));
          touch(tx);
          return true;
        }
      } else tx.delete(doc(categories, current.source));
      touch(tx, {
        catalogJob: deleteField(),
        categoriesInitialized: true,
        ...(reset ? { packagesInitialized: true } : {}),
      });
      return false;
    });
    if (!more) break;
  }
}
export async function deleteCategory(id, target = "") {
  await catalogEdit(async (tx) => {
    await requireDoc(tx, doc(categories, id), "Kategori sudah dihapus.");
    const used = await getDocsFromServer(query(packages, where("categoryId", "==", id), limit(1)));
    if (!used.empty && !target)
      throw Error("Kategori masih memiliki paket. Pilih kategori tujuan dahulu.");
    if (target) {
      if (target === id) throw Error("Kategori tujuan harus berbeda.");
      await requireDoc(tx, doc(categories, target), "Kategori tujuan sudah dihapus.");
    }
    if (used.empty) {
      tx.delete(doc(categories, id));
      touch(tx, { categoriesInitialized: true });
    } else touch(tx, { catalogJob: { type: "move", source: id, target } });
  });
  return resumeMaintenance();
}
export async function resetCatalog() {
  await catalogEdit((tx) =>
    touch(tx, { catalogJob: { type: "reset" }, packagesInitialized: true, categoriesInitialized: true }),
  );
  await resumeMaintenance();
}
