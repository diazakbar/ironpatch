# Mengubah Web Menjadi APK Android (Tetap BLE)

## Tujuan

Membuat file `.apk` Android sungguhan dari web monitoring detak jantung ini, **tanpa merusak fitur connect BLE ke ESP32**.

## Kenapa TWA (dan bukan APK biasa)

Web ini menghubungkan ESP32 lewat **Web Bluetooth** (`navigator.bluetooth`).
API itu **tidak tersedia** di WebView Android yang dipakai aplikasi APK standar (Capacitor).
Trusted Web Activity (TWA) membungkus web app agar berjalan **di dalam Chrome**
(Custom Tab), sehingga `navigator.bluetooth` tetap ada dan BLE tetap bisa connect.
Ini jalur yang kamu pilih, dan sesuai prioritas: **BLE wajib tetap jalan**.

## Alur Kerja

1. **Jadikan situs PWA yang bisa di-install** (syarat wajib TWA):
   - Tambah `public/manifest.webmanifest` (nama, ikon, `display: standalone`, theme color).
   - Tambah ikon app (192×192 dan 512×512) di `public/`.
   - Tambah link manifest + `theme-color` di head `src/routes/__root.tsx`.
   - Tambah service worker via `vite-plugin-pwa` (`generateSW`) dengan registrasi
     yang **dilindungi**: hanya aktif di produksi & situs published, **tidak pernah
     di preview/dev/iframe**. Navigasi pakai `NetworkFirst`.
2. **Publish situs** (sudah public) supaya versi terbaru dengan manifest & SW live di
   `cardio-insight-kit.lovable.app`.
3. **Siapkan toolchain build Android di sandbox** (perlu unduh besar):
   - Java JDK 17, Android SDK cmdline-tools, platform + build-tools, Gradle.
   - Pasang `@bubblewrap/cli` (tool resmi Google untuk TWA).
4. **Buat proyek TWA dengan Bubblewrap**:
   - Tentukan package name unik (contoh `com.ironpatch.monitor`) — dipakai sekali,
     tidak bisa diubah belakangan.
   - Ikon launcher dari ikon app.
   - Generate signing keystore; ambil SHA-256 fingerprint sertifikat.
5. **Tambahkan digital asset link** `public/.well-known/assetlinks.json` berisi
   fingerprint keystore di atas → **publish ulang** situs.
   (Fingerprint baru bisa ditulis setelah keystore dibuat, jadi urutannya begini.)
6. **Build APK** dengan Bubblewrap (`bubblewrap build`) → APK bertanda tangan.
7. **Verifikasi**: pastikan fingerprint di assetlinks.json cocok dengan tanda tangan
   APK; salin `.apk` ke `/mnt/documents/` agar bisa diunduh user.

## Hasil Akhir

- File `.apk` bertanda tangan yang bisa di-sideload ke HP Android.
- Situs juga otomatis menjadi installable PWA (bonus: bisa di-install dari Chrome
  tanpa APK).

## Detail Teknis

- **File baru**: `public/manifest.webmanifest`, ikon `public/icon-192.png` &
  `public/icon-512.png`, `public/.well-known/assetlinks.json`, modul registrasi SW.
- **Dependency**: `vite-plugin-pwa` (dev dependency) + konfigurasi di `vite.config.ts`
  dengan `devOptions.enabled: false` dan `injectRegister: null`.
- **Package name**: ditentukan saat setup, contoh `com.ironpatch.monitor`.
- **Manifest TWA** mengarah ke `https://cardio-insight-kit.lovable.app/manifest.webmanifest`.

## Catatan & Risiko

- Build Android butuh unduh toolchain ±1 GB di sandbox; bisa memakan waktu tapi layak.
- **BLE di APK tidak bisa diverifikasi di sandbox** — harus dites di HP asli. TWA
  berjalan di Chrome, jadi `navigator.bluetooth` tersedia, tapi pengujian fisik tetap
  diperlukan.
- Install via sideload (aktifkan "Izinkan dari sumber tidak dikenal"); TWA butuh
  Chrome terpasang di HP.
- Mengganti keystore di masa depan akan memutus asset link sampai
  `assetlinks.json` diperbarui.
