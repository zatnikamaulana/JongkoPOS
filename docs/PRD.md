# Product Requirements Document (PRD): Aplikasi Kasir Desktop Lokal (Offline-First POS)

| Atribut | Detail |
| --- | --- |
| **Nama Produk** | KasirLokal POS (nama sementara) |
| **Versi Dokumen** | 1.0 (MVP) |
| **Platform Target** | Desktop (Utama: Windows 10/11 64-bit; Opsional: macOS & Linux) |
| **Arsitektur Data** | 100% Penyimpanan Lokal (Embedded Database SQLite) |
| **Status** | Draft Perencanaan |

---

## 1. Ringkasan Eksekutif & Tujuan Produk

### 1.1 Latar Belakang Masalah
Banyak pelaku UMKM (toko kelontong, minimarket mandiri, kafe, dan ritel kecil) membutuhkan sistem kasir di laptop yang stabil, cepat, dan mudah digunakan tanpa harus membayar biaya langganan bulanan atau bergantung pada koneksi internet yang sering tidak stabil.

### 1.2 Solusi yang Dibangun
Aplikasi kasir desktop berbasis installer mandiri. Saat pengguna menginstal dan membuka aplikasi pertama kali, sistem otomatis membentuk database lokal di penyimpanan internal laptop. Seluruh transaksi, manajemen stok, cetak struk, dan laporan berjalan secara offline dengan respons instan.

### 1.3 Target Pengguna
- **Pemilik Usaha (Admin):** Mengelola katalog barang, harga modal/jual, stok, laporan laba rugi, akun kasir, dan pencadangan data (backup).
- **Staf Kasir:** Melakukan transaksi penjualan harian, mencetak struk, dan menutup shift kas.

### 1.4 Metrik Keberhasilan (KPI)
- **Kecepatan Transaksi:** Waktu rata-rata proses checkout (dari scan hingga cetak struk) maksimal 15 detik.
- **Kemandirian Sistem:** 100% fitur inti berjalan tanpa internet dan tanpa instalasi server database tambahan (seperti XAMPP/MySQL).
- **Keandalan Data:** Nol data transaksi hilang saat listrik padam mendadak berkat transaksi atomik database lokal dan fitur auto-backup.

---

## 2. Ruang Lingkup Produk (Scope)

| Masuk Lingkup Versi 1.0 (In-Scope / MVP) | Di Luar Lingkup Versi 1.0 (Out-of-Scope / Fase Lanjut) |
| --- | --- |
| Instalasi 1-klik dengan inisialisasi SQLite otomatis | Sinkronisasi multi-cabang berbasis cloud secara real-time |
| Manajemen produk, kategori, harga modal/jual, dan stok | Integrasi payment gateway otomatis (QRIS dinamis API) |
| Transaksi kasir cepat (support barcode scanner & shortcut keyboard) | Aplikasi pendamping mobile (Android/iOS) |
| Cetak struk printer thermal (58mm / 80mm) | Manajemen resep bahan baku (bill of materials F&B kompleks) |
| Manajemen shift kasir (buka/tutup kas) | Akuntansi buku besar (general ledger) penuh |
| Laporan penjualan, laba kotor, dan ekspor CSV/Excel/PDF | Manajemen karyawan & penggajian (payroll) |
| Fitur Backup otomatis & manual serta Restore database lokal | Sinkronisasi jaringan lokal (LAN) antar beberapa laptop |

---

## 3. Peran Pengguna & Matriks Hak Akses

| Fitur / Modul | Pemilik Toko (Admin) | Kasir |
| --- | --- | --- |
| Transaksi Penjualan & Cetak Struk | Ya | Ya |
| Buka & Tutup Shift Kasir | Ya | Ya |
| Diskon Manual & Pembatalan (Void) Transaksi | Ya | Perlu PIN Admin |
| Lihat Daftar Produk & Stok | Ya | Hanya Baca |
| Tambah / Ubah / Hapus Produk & Harga Modal | Ya | Tidak |
| Penyesuaian Stok (Stock Opname / Stok Masuk) | Ya | Tidak |
| Laporan Penjualan Harian (Shift Sendiri) | Ya | Ya |
| Laporan Laba Rugi & Analitik Lengkap | Ya | Tidak |
| Kelola Akun Pengguna & Pengaturan Toko | Ya | Tidak |
| Backup & Restore Database | Ya | Hanya Backup |

---

## 4. Kebutuhan Fungsional (Functional Requirements)

Prioritas menggunakan skala: **P0** (Wajib ada di MVP), **P1** (Sangat disarankan di MVP), **P2** (Bisa menyusul).

### 4.1 Instalasi & Pengaturan Awal (First-Run Setup)
- **FR-01 (P0) — Inisialisasi Database Otomatis:** Saat pertama kali dijalankan setelah instalasi, aplikasi memeriksa keberadaan file `kasir.db` di direktori data pengguna. Jika belum ada, sistem otomatis membuat file database beserta seluruh skema tabelnya.
- **FR-02 (P0) — Wizard Pengaturan Awal:** Jika database masih kosong (belum ada akun Admin), aplikasi menampilkan layar persiapan awal untuk mengisi nama toko, alamat, nomor telepon (untuk kop struk), dan pembuatan akun Admin pertama.

### 4.2 Autentikasi & Manajemen Shift
- **FR-03 (P0) — Login Lokal:** Pengguna masuk menggunakan username dan password (atau PIN angka 6 digit untuk kecepatan kasir).
- **FR-04 (P1) — Buka & Tutup Shift:** Kasir memasukkan modal uang tunai awal di laci kas saat mulai bekerja. Saat tutup shift, kasir memasukkan total uang fisik yang dihitung; sistem otomatis menghitung selisih antara catatan sistem dan uang fisik.

### 4.3 Manajemen Produk & Inventaris
- **FR-05 (P0) — CRUD Produk:** Admin dapat menambah, mengubah, mengarsipkan, dan mencari produk dengan atribut: Kode/SKU, Barcode, Nama Produk, Kategori, Satuan (pcs, dus, kg), Harga Modal (HPP), Harga Jual, dan Jumlah Stok.
- **FR-06 (P0) — Pengurangan Stok Otomatis:** Setiap transaksi berhasil otomatis mengurangi stok produk terkait dan mencatat log pergerakan stok.
- **FR-07 (P1) — Pencatatan Stok Masuk & Penyesuaian:** Admin dapat menambah stok dari supplier atau melakukan penyesuaian stok (rusak/hilang/opname) disertai catatan alasan.
- **FR-08 (P1) — Peringatan Stok Menipis:** Produk yang jumlah stoknya berada di bawah batas minimum (`min_stock`) ditandai indikator visual pada dasbor.
- **FR-09 (P2) — Impor Produk Massal:** Admin dapat mengimpor daftar produk dari file `.csv` atau `.xlsx` agar tidak perlu menginput ratusan barang satu per satu.

### 4.4 Modul Transaksi Kasir (POS Screen)
- **FR-10 (P0) — Input Produk Cepat:** Mendukung input lewat barcode scanner USB/Bluetooth (otomatis menambah ke keranjang saat dipindai) serta pencarian instan berdasarkan nama atau kode barang.
- **FR-11 (P0) — Manajemen Keranjang:** Ubah jumlah barang (qty), hapus item, terapkan diskon per item atau diskon total transaksi (nominal Rp atau persentase).
- **FR-12 (P0) — Pembayaran & Kembalian:** Mendukung pembayaran Tunai (dilengkapi tombol nominal cepat seperti Uang Pas, Rp50.000, Rp100.000, dan kalkulasi kembalian otomatis) serta pencatatan Non-Tunai (QRIS Statis, Transfer Bank, Debit).
- **FR-13 (P1) — Tahan Transaksi (Hold / Pending):** Kasir dapat menunda transaksi pelanggan sementara (misal pelanggan mengambil barang tambahan) dan melayani pelanggan berikutnya, lalu memanggil kembali keranjang yang ditunda.
- **FR-14 (P1) — Pembatalan (Void) & Retur:** Pembatalan transaksi yang sudah selesai wajib menggunakan otorisasi PIN Admin; stok barang otomatis dikembalikan dan tercatat di log audit.

### 4.5 Cetak Struk & Integrasi Perangkat Keras
- **FR-15 (P0) — Cetak Struk Thermal:** Mendukung format struk kertas 58mm dan 80mm berisi kop toko, nomor nota, tanggal/jam, nama kasir, daftar item, subtotal, diskon, total bayar, kembalian, dan catatan kaki (footer).
- **FR-16 (P1) — Cetak Ulang & Pratinjau:** Kasir dapat melihat pratinjau struk di layar (atau menyimpan sebagai PDF jika belum memiliki printer) serta mencetak ulang struk dari riwayat transaksi dengan label `"COPY"`.
- **FR-17 (P1) — Pengaturan Printer Lokal:** Menu konfigurasi untuk memilih printer default dari sistem operasi dan tombol `"Tes Cetak"`.

### 4.6 Laporan & Ekspor Data
- **FR-18 (P0) — Ringkasan Dasbor:** Menampilkan omzet hari ini, jumlah transaksi, estimasi laba kotor harian, dan 5 produk terlaris.
- **FR-19 (P0) — Laporan Penjualan & Laba Rugi:** Filter berdasarkan rentang tanggal (hari ini, 7 hari, bulan ini, kustom) dengan rincian omzet, total diskon, total HPP (modal), dan laba bersih transaksi.
- **FR-20 (P1) — Riwayat Transaksi:** Daftar seluruh nota yang dapat dicari berdasarkan nomor nota atau rentang tanggal.
- **FR-21 (P1) — Ekspor Laporan:** Ekspor data laporan penjualan dan daftar stok ke format `.csv` / `.xlsx` dan `.pdf`.

### 4.7 Penyimpanan Lokal, Backup & Restore (Kritis)
- **FR-22 (P0) — Backup Manual 1-Klik:** Pengguna dapat menekan tombol `"Cadangkan Data"` dan memilih lokasi penyimpanan tujuan (misal Flashdisk, Drive D:, atau folder sinkronisasi Google Drive/OneDrive di laptop). File disimpan dengan format nama berpenanggalan, misalnya `backup_kasir_2026-12-02_2130.db`.
- **FR-23 (P0) — Auto-Backup Terjadwal:** Aplikasi otomatis membuat salinan cadangan ke folder lokal terpisah setiap kali shift ditutup atau saat aplikasi ditutup, dengan rotasi penyimpanan maksimal 14 file terakhir agar tidak memenuhi harddisk.
- **FR-24 (P0) — Restore Database Aman:** Admin dapat memulihkan file `.db` cadangan. Sebelum menimpa data aktif, sistem wajib memvalidasi struktur/integritas file cadangan dan membuat cadangan darurat dari database yang sedang berjalan.

---

## 5. Alur Pengguna Utama (Core User Flows)

### 5.1 Alur Instalasi & Pembukaan Pertama
1. Pengguna mengklik dua kali file installer (`KasirLokal-Setup.exe`).
2. Aplikasi terpasang di folder program sistem, lalu pengguna membuka aplikasi.
3. Sistem mendeteksi belum ada file database di folder data pengguna → membuat `kasir.db` secara senyap di latar belakang.
4. Layar Setup Wizard muncul → pengguna mengisi identitas toko dan akun Admin → masuk ke Dasbor Utama.

### 5.2 Alur Transaksi Kasir (Checkout)
1. Kasir login → membuka shift (input kas awal) → masuk ke Layar Kasir.
2. Kasir memindai barcode barang atau mengetik nama barang (fokus kursor selalu siap di kolom pencarian).
3. Barang masuk ke keranjang → kasir menyesuaikan jumlah atau diskon jika ada.
4. Kasir menekan tombol Bayar (`F2`) → memilih metode pembayaran dan memasukkan uang diterima.
5. Kasir menekan Selesai (`Enter`) → transaksi tersimpan ke SQLite (stok berkurang otomatis) → struk otomatis tercetak → keranjang kembali kosong untuk pelanggan berikutnya.

---

## 6. Arsitektur Teknis & Strategi Penyimpanan Lokal

### 6.1 Direktori Penyimpanan Database
Database dilarang disimpan di folder instalasi (seperti `C:\Program Files\`) karena sistem operasi membatasi hak tulis (write permission) di folder tersebut. Lokasi wajib mengikuti standar OS:
- **Windows:** `%APPDATA%\KasirLokal\data\kasir.db`
- **macOS:** `~/Library/Application Support/KasirLokal/data/kasir.db`
- **Linux:** `~/.config/KasirLokal/data/kasir.db`

### 6.2 Struktur Tabel Database Inti (Ringkasan)

| Nama Tabel | Fungsi Utama | Kolom Kunci |
| --- | --- | --- |
| `store_settings` | Identitas toko & konfigurasi struk | `id`, `store_name`, `address`, `phone`, `receipt_footer`, `printer_name` |
| `users` | Data akun Admin & Kasir | `id`, `username`, `password_hash`, `role`, `is_active` |
| `shifts` | Pencatatan buka/tutup laci kas | `id`, `user_id`, `opened_at`, `closed_at`, `opening_cash`, `closing_cash`, `expected_cash` |
| `categories` | Kategori barang | `id`, `name` |
| `products` | Katalog produk & stok aktif | `id`, `sku`, `barcode`, `name`, `category_id`, `cost_price`, `sell_price`, `stock`, `min_stock`, `is_active` |
| `transactions` | Header nota penjualan | `id`, `invoice_no`, `shift_id`, `user_id`, `subtotal`, `discount`, `total`, `payment_method`, `paid_amount`, `change_amount`, `status`, `created_at` |
| `transaction_items` | Rincian item per nota | `id`, `transaction_id`, `product_id`, `product_name_snapshot`, `cost_price_snapshot`, `sell_price_snapshot`, `qty`, `subtotal` |
| `stock_movements` | Log audit mutasi stok | `id`, `product_id`, `type` (`IN`, `OUT`, `ADJUST`, `VOID`), `qty_change`, `note`, `created_at` |

> **Catatan desain penting:** `transaction_items` wajib menyimpan salinan nama produk, harga modal, dan harga jual saat transaksi terjadi agar perubahan harga produk di masa depan tidak merusak laporan laba rugi historis.

### 6.3 Integritas & Ketahanan SQLite
- Aktifkan WAL Mode (`PRAGMA journal_mode = WAL;`) dan `PRAGMA foreign_keys = ON;` setiap kali koneksi database dibuka untuk meminimalkan risiko kerusakan file saat mati listrik dan menjaga konsistensi relasi data.
- Bungkus proses checkout (simpan nota + simpan item + potong stok + catat log stok) dalam satu SQLite Transaction (`BEGIN ... COMMIT`) agar tidak pernah terjadi data tersimpan sebagian.

---

## 7. Kebutuhan Non-Fungsional (NFR)

- **Performa:**
  - Waktu buka aplikasi (cold start) maksimal 3 detik pada laptop spesifikasi standar (RAM 4 GB, SSD/HDD).
  - Pencarian produk dari database berisi 10.000 SKU harus merespons di bawah 100 milidetik (wajib menggunakan database index pada kolom `barcode`, `sku`, dan `name`).
- **Kegunaan (Usability & Keyboard-First UX):**
  - Layar kasir harus bisa dioperasikan penuh menggunakan keyboard melalui pintasan standar (`F1` Fokus Cari, `F2` Bayar, `F4` Tahan Transaksi, `Esc` Batal).
  - Antarmuka mendukung resolusi layar laptop minimal 1366×768 piksel tanpa elemen yang terpotong.
- **Keamanan Lokal:**
  - Kata sandi dan PIN pengguna wajib di-hash (misalnya menggunakan Argon2, bcrypt, atau `crypto.scryptSync` dengan salt acak), tidak pernah disimpan sebagai teks biasa.
  - Validasi izin peran dilakukan di lapisan logika aplikasi (backend/main process), bukan hanya menyembunyikan tombol di tampilan.
- **Kemudahan Instalasi & Pembaruan:**
  - Dikemas dalam satu file installer (`.exe` / `.msi` untuk Windows).
  - Pembaruan versi aplikasi di masa depan tidak boleh menimpa file `kasir.db` yang sudah ada; perubahan struktur tabel ditangani melalui mekanisme database migration otomatis.

---

## 8. Tahapan Pengembangan (Roadmap)

| Fase | Target Utama | Keluaran (Deliverable) |
| --- | --- | --- |
| **Fase 1: Fondasi & Database** | Setup proyek desktop, koneksi SQLite + migrasi tabel, autentikasi lokal, dan First-Run Wizard. | Aplikasi bisa dibuka, membuat `kasir.db` di AppData, dan login Admin/Kasir. |
| **Fase 2: Inventaris & POS Core** | Modul CRUD Produk, layar kasir, scan barcode, perhitungan pembayaran, dan pemotongan stok atomik. | Alur transaksi penjualan dari awal hingga tersimpan berjalan lancar. |
| **Fase 3: Printer, Laporan & Backup** | Integrasi cetak struk 58mm/80mm, shift kasir, laporan laba rugi, ekspor CSV/PDF, serta Backup/Restore. | Fitur operasional harian toko lengkap dan aman dari kehilangan data. |
| **Fase 4: Packaging & Pengujian (UAT)** | Pengujian simulasi mati mendadak, uji coba 10.000 produk, uji printer thermal fisik, dan build installer `.exe`. | File installer siap didistribusikan dan dipasang di laptop kasir. |

---

## 9. Risiko Utama & Strategi Mitigasi

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| Laptop rusak, hilang, atau instal ulang Windows | Seluruh data penjualan dan stok hilang permanen. | Sediakan auto-backup harian, pengingat visual di aplikasi jika pengguna belum melakukan backup ke flashdisk dalam 7 hari, serta panduan mengarahkan folder backup ke direktori sinkronisasi (seperti Google Drive for Desktop). |
| Listrik padam / baterai habis saat transaksi | Potensi file database SQLite korup atau stok tidak sinkron. | Gunakan SQLite WAL mode dan transaksi atomik (`BEGIN`/`COMMIT`) pada setiap penulisan data. |
| Keragaman merek printer thermal kasir | Struk berantakan atau gagal mencetak di merek tertentu. | Sediakan dua mode cetak: mode cetak standar via driver Windows (paling kompatibel) dan mode ESC/POS langsung untuk kecepatan cetak maksimal. |
| Akses folder Program Files ditolak Windows | Aplikasi crash saat menyimpan transaksi pertama. | Arahkan seluruh file tulis (`kasir.db`, log, folder backup) mutlak ke direktori profil pengguna (`AppData`). |
