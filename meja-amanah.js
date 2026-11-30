const rp = n => "Rp" + n.toLocaleString("id-ID");
const normal = s => String(s ?? "").toLowerCase().replace(/umrah/g, "umroh").replace(/standard/g, "standar");
const cities = [["Makkah", /makkah|mekkah|mekah/i], ["Madinah", /madinah|medina/i]];
const months = "januari februari maret april mei juni juli agustus september oktober november desember".split(" ");

function dateLabel(p) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.departureDate)) return "";
  const d = new Date(p.departureDate + "T00:00:00Z");
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10) !== p.departureDate) return "";
  return d.toLocaleDateString("id-ID", {day:"numeric", month:"long", year:"numeric", timeZone:"UTC"});
}

const urutan = ["pertama", "kedua", "ketiga", "keempat", "kelima", "keenam", "ketujuh", "kedelapan", "kesembilan", "kesepuluh"];
const daftarPaket = data => (data.packages || []).filter(p => p && typeof p.name === "string" && p.name.trim());
const hasPrice = p => typeof p.price === "number" && Number.isFinite(p.price) && p.price >= 0;
const harga = p => hasPrice(p) ? "mulai " + rp(p.price) : "harga belum tercantum";
const ringkas = p => [p.name, harga(p), p.duration, dateLabel(p)].filter(Boolean).join(" · ");

function pilihanNomor(q) {
  const angka = q.match(/(?:\b(?:nomor|no\.?|pilihan|yang|paket)\s+(?:ke[- ]?)?|\bke-|^\s*)(\d+)\b(?![.,]\d|\s*(?:juta|jt|hari|orang|jamaah|jemaah))/);
  if (angka && !/^20\d\d$/.test(angka[1])) return Number(angka[1]);
  const kata = q.split(/\W+/).find(w => urutan.includes(w));
  return kata ? urutan.indexOf(kata) + 1 : null;
}

function balas(teks, data, ingat) {
  const q = normal(teks);
  if (/\b(kuota|kursi|slot|dp|visa|cicilan|refund|booking|petugas|admin|whatsapp)\b/.test(q))
    return "Untuk pertanyaan itu, petugas cabang bisa mengecek informasi terbaru.";
  if (/alamat|lokasi kantor/.test(q)) return data.settings?.alamat || "Alamat cabang belum tercantum.";
  if (/^(halo|hai|assalamu.?alaikum)[.! ]*$/.test(q)) return "Selamat datang di Amanah. Mau cari paket berdasarkan bulan atau anggaran?";
  if (/makasih|terima kasih/.test(q)) return "Sama-sama. Kalau ada paket lain yang ingin dibandingkan, sebutkan namanya saja.";
  if (/\d+\s*(orang|jamaah|jemaah)|berdua|bertiga/.test(q)) return "Harga di katalog adalah harga mulai. Petugas cabang dapat memastikan total rombongan sesuai pilihan kamar.";
  if (data.status?.packages !== "live") return "Saya sedang menunggu katalog cabang. Coba tanyakan lagi setelah koneksinya aktif.";
  const all = daftarPaket(data);
  if (!all.length) return "Cabang belum menerbitkan paket di katalog.";
  const namaUtuh = all.filter(p => q.includes(normal(p.name)));
  const palingSpesifik = namaUtuh.filter(p => !namaUtuh.some(lain =>
    lain !== p && normal(lain.name) !== normal(p.name) && normal(lain.name).includes(normal(p.name))));
  const named = palingSpesifik.length && !/banding|beda|\bvs\b/.test(q) ? palingSpesifik : all.filter(p => {
    const keys = normal(p.name).split(/\W+/).filter(w => w && !["umroh","paket","haji","plus","dan"].includes(w));
    return q.includes(normal(p.name)) || (keys.length && keys.every(w => q.split(/\W+/).includes(w)));
  });
  const range = q.match(/(\d+(?:[,.]\d+)?)\s*(?:jt|juta)?\s*(?:sampai|hingga|[-–])\s*(\d+(?:[,.]\d+)?)\s*(?:jt|juta)/);
  const prev = ingat.ids.map(id => all.find(p => p.id === id)).filter(Boolean);
  const nomor = pilihanNomor(q);
  const ordinal = !named.length && nomor !== null;
  const dipilih = ordinal && all.find(p => p.id === ingat.nomor?.[nomor - 1]);
  if (ordinal && !dipilih) return "Pilihan itu belum ada atau sudah dihapus. Ketuk Lihat paket untuk daftar terbaru.";
  const amount = q.match(/(\d+(?:[,.]\d+)?)\s*(?:juta|jt)\b/) || q.match(/(?:rp\s*)?(\d{1,3}(?:\.\d{3}){2,}|\d{6,})\b/);
  const budget = range ? Number(range[2].replace(",","."))*1e6 : amount ? (/juta|jt/.test(amount[0]) ? Number(amount[1].replace(",","."))*1e6 : Number(amount[1].replace(/\./g,""))) : null;
  const month = months.findIndex(m => q.includes(m));
  const year = q.match(/\b20\d{2}\b/)?.[0];
  const city = cities.find(([,re]) => re.test(q));
  const detail = /menit|jalan kaki/.test(q) ? "waktu jalan kaki" : /jarak|meter|dekat|jauh/.test(q) ? "jarak ke masjid" : /bintang/.test(q) ? "kelas bintang" : "";
  const hotel = /hotel|penginapan|nginep|menginap/.test(q) || (ingat.hotel && (city || detail || ordinal || named.length) && !/harga|jadwal|berangkat|fasilitas|banding|beda|jelas|jelasin|detail|rinci|isinya|isi paket|semua paket|daftar paket/.test(q));
  const banding = /banding|beda|\bvs\b/.test(q);
  const hemat = /murah|hemat/.test(q);
  const jenis = q.match(/\b(umroh|haji)\b/)?.[1];
  const penjelasan = /jelas|jelasin|detail|rinci|isinya|isi paket/.test(q);
  const mintaDaftar = /semua paket|daftar paket|paket apa saja|paket apa aja|ada berapa paket/.test(q);
  const konteks = !mintaDaftar && (hotel || banding || penjelasan || /tadi|itu|nya|kapan|kenapa|mengapa|berapa hari/.test(q));
  if (!named.length && !ordinal && budget === null && month < 0 && !year && !jenis && !konteks && !hemat && !/paket|jadwal|harga|fasilitas|durasi/.test(q))
    return "Saya bisa cek harga, hotel, fasilitas, atau jadwal dari katalog. Paket apa yang ingin Anda bahas?";
  if (konteks && !named.length && !ordinal && ingat.ids.length && !prev.length &&
      budget === null && month < 0 && !year && !jenis) {
    ingat.ids = []; ingat.hotel = false;
    return "Paket yang tadi dibahas sudah tidak ada di katalog. Ketuk Lihat paket untuk pilihan yang tersedia.";
  }
  let rows = named.length ? named : ordinal ? [dipilih] :
    (konteks && prev.length && budget === null && month < 0 && !year && !jenis ? prev : all);
  if (jenis) rows = rows.filter(p => normal(p.name+" "+p.categoryId+" "+(data.categories?.find(c=>c.id===p.categoryId)?.name || "")).includes(jenis));
  if (month >= 0 || year) rows = rows.filter(p => dateLabel(p) && (month<0 || Number(p.departureDate.slice(5,7))===month+1) && (!year || p.departureDate.startsWith(year)));
  const atas = /di\s*atas|lebih dari/.test(q);
  if (budget !== null) rows = rows.filter(p => hasPrice(p) && (range ? p.price>=Number(range[1].replace(",","."))*1e6 && p.price<=budget : atas ? p.price>budget : /di\s*bawah|kurang dari/.test(q) ? p.price<budget : p.price<=budget));
  if (/terbaru|baru (?:ditambah|diterbitkan)|paling baru/.test(q) && rows.length) {
    const tanggalTambah = p => p.createdAt?.toMillis?.() ?? (Number.isFinite(p.createdAt?.seconds) ? p.createdAt.seconds * 1000 : NaN);
    const waktu = rows.map(tanggalTambah);
    if (!waktu.every(Number.isFinite)) return "Tanggal penambahan sebagian paket belum tercatat. Ketuk Lihat paket untuk melihat katalog yang tersedia.";
    const terakhir = Math.max(...waktu);
    rows = rows.filter(p => tanggalTambah(p) === terakhir);
  }
  if (hemat || budget !== null) rows = rows.filter(hasPrice).sort((a,b)=>a.price-b.price);
  if (!rows.length) { ingat.ids=[]; ingat.hotel=false; ingat.batas=null; return "Belum ada paket di katalog yang cocok. Mau coba bulan atau anggaran lain?"; }
  if (banding && rows.length > 2) return "Paket mana yang ingin dibandingkan? Sebutkan dua nama dari katalog.";
  if (hemat && !banding) rows = rows.slice(0,1);
  if (!ordinal && (rows.length > 1 || mintaDaftar || !ingat.nomor?.length)) ingat.nomor = rows.map(p => p.id);
  const batas = budget ?? (konteks && !named.length ? ingat.batas : null);
  ingat.batas = atas ? null : batas;
  ingat.ids = rows.map(p=>p.id);
  const p = rows[0];
  if (hotel) {
    const lokasi = city || (detail && ingat.hotel ? ingat.kota : null);
    ingat.hotel=true; ingat.kota=lokasi;
    if (rows.length>1 && !banding) return "Mau cek hotel paket yang mana?\n"+rows.map((r,i)=>(i+1)+". "+r.name).join("\n");
    return rows.map(r => {
      const kalimat = (lokasi?[lokasi]:cities).map(([nama,re])=>{
        const entries=(r.facilities || []).filter(f=>re.test(f) && /hotel|akomodasi|penginapan/i.test(f) && !/hotel\s+[ab]\s*\(contoh\)/i.test(f));
        if (!entries.length) return "Nama hotel di "+nama+" belum dicantumkan cabang.";
        const info=entries.map(f=>f.replace(/^(hotel|akomodasi|penginapan)\s+(makkah|mekkah|mekah|madinah|medina)\s*:\s*/i,"")).join(" · ");
        let hasil="Di "+nama+", penginapannya "+info+".";
        const pola=detail==="waktu jalan kaki" ? /\d+\s*menit/i : detail==="kelas bintang" ? /bintang\s*[1-5]|[1-5]\s*bintang/i : /\d+\s*(km|meter|m)\b/i;
        if (detail && !pola.test(info)) hasil+=" Katalog belum mencantumkan "+detail+" untuk hotel itu.";
        return hasil;
      });
      return r.name+"\n"+kalimat.join("\n");
    }).join("\n\n");
  }
  ingat.hotel=false; ingat.kota=null;
  if (banding && rows.length===1) return "Mau membandingkan "+p.name+" dengan paket apa? Sebutkan kedua namanya.";
  if (banding) {
    const [a,b]=rows;
    const beda=hasPrice(a)&&hasPrice(b) ? (a.price===b.price?"Harga mulainya sama.":(a.price<b.price?a.name:b.name)+" lebih hemat "+rp(Math.abs(a.price-b.price))+".") : "";
    return rows.map(r=>ringkas(r)+(r.facilities?.length?"\n"+r.facilities.join(" · "):"")).join("\n\n")+(beda?"\n\n"+beda:"");
  }
  if (/fasilitas|termasuk/.test(q)) return rows.map(r=>r.name+"\n"+(r.facilities?.join("\n")||"Fasilitas belum dirinci cabang.")).join("\n\n");
  if (/kapan|jadwal|tanggal|keberangkatan/.test(q)) return rows.map(r=>r.name+" — "+(dateLabel(r)||"tanggal belum diumumkan")+".").join("\n");
  if (rows.length > 1 || mintaDaftar) {
    return "Ada " + rows.length + " paket" + (rows.length === all.length ? " di katalog cabang" : " yang cocok") + ".\n\n" +
      rows.map((r,i) => (i+1) + ". " + ringkas(r)).join("\n") +
      "\n\nMau tahu isinya? Sebutkan nomor atau nama paket.";
  }
  let hasil=p.name+" ditawarkan "+harga(p)+(p.duration?" untuk perjalanan "+p.duration:"")+".";
  if (ingat.batas!=null && hasPrice(p) && p.price<ingat.batas) hasil+=" Harga mulainya "+rp(ingat.batas-p.price)+" di bawah anggaran "+rp(ingat.batas)+".";
  else if (hemat) hasil+=" Ini pilihan dengan harga mulai terendah yang cocok dengan pencarian Anda.";
  if (dateLabel(p)) hasil+=" Jadwal berangkatnya "+dateLabel(p)+".";
  if (p.description) hasil += "\n\n" + p.description;
  if (penjelasan || ordinal || named.length) {
    const fasilitas = (p.facilities || []).filter(f => typeof f === "string" && f.trim());
    hasil += fasilitas.length ? "\n\nFasilitas yang tercantum\n• " + fasilitas.join("\n• ") : "\n\nFasilitas paket ini belum dirinci cabang.";
  }
  return hasil;
}

let terbaru;
let perbaruiDaftar;
export function pasangMeja(data) {
  terbaru = data;
  if (document.getElementById("meja-amanah")) {
    perbaruiDaftar?.();
    return;
  }
  const host=document.createElement("div");
  host.id="meja-amanah";
  document.body.append(host);
  const root=host.attachShadow({mode:"open"});
  root.innerHTML=`
  <style>
  :host{font:15px/1.5 system-ui;color:#382923}*{box-sizing:border-box}
  button,input,a{font:inherit}button{cursor:pointer}
  .buka{position:fixed;z-index:920;border:1px solid #ae7765;color:#fff8e8;background:#781b29;padding:10px 16px;font-weight:700;box-shadow:0 4px 16px #35101733}
  dialog{position:fixed;margin:0;width:min(380px,calc(100vw - 20px));height:min(550px,85dvh);padding:0;border:1px solid #bfa584;border-radius:14px;background:#fff9ed;color:#382923}
  dialog[open]{display:flex;flex-direction:column}dialog::backdrop{background:#24151044}
  header{background:#781b29;color:#fff7e5;padding:14px 16px;display:flex;align-items:center;justify-content:space-between}h2{font:26px Georgia;margin:0}small{font-size:12px}
  header button{background:transparent;border:1px solid #c88;color:white;border-radius:50%;width:36px;height:36px}
  .daftar{align-self:flex-start;margin:4px 12px;padding:6px 12px;border:1px solid #ceb69c;border-radius:20px;background:#fffaf0;color:#751e2a;font-size:13px}
  .chat{flex:1;overflow:auto;padding:12px;background:repeating-linear-gradient(0deg,transparent 0 29px,#b89d711a 29px 30px)}
  p{white-space:pre-wrap;overflow-wrap:anywhere;background:#fffcf5;border-left:3px solid #ae8951;padding:9px 12px;border-radius:3px 10px 10px 3px;margin:0 12px 10px 0}
  .saya{margin:0 0 10px auto;width:fit-content;max-width:90%;background:#eddcc8;border:0}
  form{display:flex;gap:6px;padding:10px;border-top:1px dashed #c9b392}input{min-width:0;flex:1;padding:9px;font-size:16px;border:1px solid #cabba7;border-radius:5px}
  form button{border:0;border-radius:5px;background:#781b29;color:white;padding:8px 12px}a{padding:0 12px 10px;color:#781b29;font-size:13px}[hidden]{display:none}
  .buka {
  left: auto;
  right: max(14px, env(safe-area-inset-right));
  bottom: max(16px, env(safe-area-inset-bottom));
  border-radius: 22px 22px 6px 22px;
}
dialog {
  inset: auto max(10px, env(safe-area-inset-right))
         max(10px, env(safe-area-inset-bottom)) auto;
  transform-origin: bottom right;
}
@media (prefers-reduced-motion: no-preference) {
  .buka, .chat p { animation: amanahNaik 180ms ease-out; }
  .buka { transition: transform 140ms ease; }
  .buka:active { transform: scale(.96); }
  dialog[open] { animation: amanahBuka 220ms ease-out; }
  @keyframes amanahNaik {
    from { opacity: 0; transform: translateY(6px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes amanahBuka {
    from { opacity: 0; transform: translateY(10px) scale(.97); }
    to { opacity: 1; transform: none; }
  }
}
</style>
  <button class="buka" aria-haspopup="dialog">Tanya Amanah</button>
  <dialog aria-labelledby="nama"><header><div><h2 id="nama">Meja Amanah</h2><small>Asisten otomatis · Subulussalam</small></div><button type="button" aria-label="Tutup">×</button></header>
  <div class="chat" role="log" aria-live="polite"></div>
  <button type="button" class="daftar">Lihat paket</button>
  <form><input aria-label="Pertanyaan" placeholder="Tanya paket, hotel, jadwal…" maxlength="400" required><button>Kirim</button></form>
  <a hidden target="_blank" rel="noopener noreferrer">Lanjut ke WhatsApp cabang ↗</a></dialog>`;
  const get=s=>root.querySelector(s), panel=get("dialog"), log=get(".chat");
  const ingat={ids:[]};
  const daftar=get(".daftar");
  perbaruiDaftar=()=>{
    const aktif = terbaru.status?.packages === "live";
    daftar.disabled = !aktif;
    daftar.textContent = aktif ? "Lihat paket (" + daftarPaket(terbaru).length + ")" :
      terbaru.status?.packages === "loading" ? "Memuat katalog…" : "Katalog belum terhubung";
  };
  perbaruiDaftar();
  daftar.onclick=()=>{
    pesan("Lihat semua paket",true);
    pesan(balas("Lihat semua paket",terbaru,ingat));
    kontak();
  };
  function pesan(text,mine=false) {
    const p=document.createElement("p");
    if(mine) p.className="saya";
    p.textContent=text; log.append(p); log.scrollTop=log.scrollHeight;
  }
  function kontak(tanya="") {
    const wa=get("a");
    const nomor=String(terbaru.settings?.whatsapp||"").replace(/[\s()+-]/g,"").replace(/^0/,"62");
    wa.hidden=terbaru.status?.settings!=="live" || !/^[1-9]\d{7,14}$/.test(nomor);
    if(!wa.hidden) wa.href="https://wa.me/"+nomor+"?text="+encodeURIComponent("Assalamu’alaikum, saya ingin bertanya. "+tanya);
    else wa.removeAttribute("href");
  }
  pesan("Assalamu’alaikum. Ada anggaran atau bulan keberangkatan yang sudah Anda pikirkan?");
  get(".buka").onclick=()=>{kontak();panel.showModal();};
  get("header button").onclick=()=>panel.close();
  get("form").onsubmit=e=>{
    e.preventDefault();
    const input=get("input"), q=input.value.trim();
    if(!q) return;
    input.value=""; pesan(q,true); pesan(balas(q,terbaru,ingat)); kontak(q);
  };
}

