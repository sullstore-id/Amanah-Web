export const defaultCategories = [
  { id: "umroh", name: "Paket Umroh", order: 1 },
  { id: "haji", name: "Paket Haji", order: 2 },
  { id: "lainnya", name: "Paket Lainnya", order: 3 },
];
export const defaultSettings = {
  whatsapp: "6285211978532",
  namaCabang: "Cabang Kota Subulussalam",
  alamat: "Kota Subulussalam, Aceh, Indonesia",
  email: "",
  telepon: "085211978532",
};
export const defaultPackages = [
  {
    id: "umroh-reguler",
    name: "Umroh Reguler",
    categoryId: "umroh",
    price: 28500000,
    duration: "9 hari",
    description:
      "Rangkaian ibadah di Makkah dan Madinah dengan waktu yang seimbang untuk manasik, umroh, dan ziarah.",
    facilities: ["Tiket pesawat pulang-pergi", "Hotel & makan selama program", "Pendamping ibadah"],
    featured: true,
    order: 1,
  },
  {
    id: "umroh-premium",
    name: "Umroh Premium",
    categoryId: "umroh",
    price: 34900000,
    duration: "12 hari",
    description: "Waktu ibadah lebih panjang di dua kota suci dengan pilihan akomodasi dekat masjid.",
    facilities: ["Hotel dekat masjid", "Transportasi antarkota", "Bimbingan manasik"],
    featured: true,
    order: 2,
  },
  {
    id: "haji-khusus",
    name: "Haji Khusus",
    categoryId: "haji",
    price: 165000000,
    duration: "25 hari",
    description:
      "Contoh program pendampingan persiapan haji. Jadwal, kuota, biaya, dan penyelenggara perlu dikonfirmasi ke cabang.",
    facilities: ["Konsultasi persiapan", "Manasik haji", "Pendamping rombongan"],
    featured: true,
    order: 3,
  },
  {
    id: "ziarah-madinah",
    name: "Ziarah Madinah",
    categoryId: "lainnya",
    price: 4500000,
    duration: "3 hari",
    description: "Contoh program tambahan untuk mengenal tempat bersejarah di sekitar Madinah.",
    facilities: ["Transportasi lokal", "Pemandu ziarah", "Air minum selama tur"],
    featured: false,
    order: 4,
  },
];
export const stories = [
  [
    "Nur Aisyah",
    "Subulussalam",
    "Saya berangkat bersama ibu. Saat manasik, kami bisa bertanya pelan-pelan sampai ibu paham urutan ibadahnya.",
    5,
  ],
  [
    "Muhammad Ridwan",
    "Singkil",
    "Yang paling membantu itu penjelasan sebelum berangkat. Dari dokumen sampai isi koper, semuanya jadi lebih mudah saya siapkan.",
    5,
  ],
  [
    "Cut Rahmawati",
    "Meulaboh",
    "Rasanya tenang ada yang bisa ditanya saat pertama kali tiba di Madinah. Saya juga senang punya waktu untuk ibadah sendiri.",
    5,
  ],
  [
    "Siti Maryam",
    "Tapaktuan",
    "Lokasi berkumpul sesudah salat dijelaskan dengan jelas. Itu penting untuk saya yang baru pertama kali ikut rombongan.",
    5,
  ],
  [
    "Zulkifli",
    "Banda Aceh",
    "Saya suka sesi persiapan di cabang. Kami bisa saling kenal dengan teman sekamar sebelum hari keberangkatan.",
    4,
  ],
  [
    "Husna Dewi",
    "Blangpidie",
    "Dibantu memahami perbedaan pilihan kamar dan jadwal. Saya jadi lebih mudah memilih program untuk orang tua.",
    5,
  ],
  [
    "Abdul Hamid",
    "Langsa",
    "Catatan kecil tentang perlengkapan ihram sangat berguna. Saya bisa mengecek barang bersama istri dari rumah.",
    5,
  ],
  [
    "Yusnidar",
    "Sinabang",
    "Perjalanan ziarah di Madinah paling berkesan. Cerita pemandu membuat saya lebih memahami tempat yang kami kunjungi.",
    5,
  ],
];
export const money = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
export const sorted = (rows) =>
  [...rows].sort(
    (a, b) =>
      (Number(a.order) || 0) - (Number(b.order) || 0) ||
      String(a.name).localeCompare(String(b.name), "id") ||
      a.id.localeCompare(b.id),
  );
export const configMessage =
  "⚠️ Firebase belum dikonfigurasi. Isi firebase-config.js untuk mengaktifkan data real-time. Sementara menampilkan data default.";
