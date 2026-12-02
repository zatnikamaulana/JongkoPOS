# RULES - KasirLokal POS
1. Stack: Electron (electron-vite), React, TypeScript, Tailwind CSS, better-sqlite3, lucide-react.
2. Semua kode database WAJIB di Main Process (Electron) dan diakses Renderer (React) hanya melalui IPC yang aman di `preload`.
3. Lokasi database WAJIB di `path.join(app.getPath('userData'), 'data', 'kasir.db')`. Dilarang menyimpan di folder instalasi.
4. Setiap koneksi SQLite wajib menjalankan `PRAGMA journal_mode = WAL;` dan `PRAGMA foreign_keys = ON;`.
5. Setiap proses transaksi kasir (simpan nota, item, potong stok, log stok) wajib dalam satu SQLite Transaction atomik.
6. Bahasa antarmuka (UI) wajib Bahasa Indonesia yang rapi dan mudah dipahami kasir toko.
7. Jangan ubah fitur yang sudah jalan kecuali diminta. Kerjakan satu prompt sampai tuntas dan bisa dijalankan.
