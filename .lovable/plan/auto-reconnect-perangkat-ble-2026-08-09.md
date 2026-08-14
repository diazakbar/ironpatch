# Auto-reconnect perangkat BLE

## Kenapa ini terjadi

Koneksi Bluetooth dipegang oleh halaman web yang sedang terbuka. Begitu aplikasi ditutup (atau tab-nya dibuang sistem), halaman itu dihancurkan dan koneksi ikut mati. Ini perilaku bawaan Web Bluetooth, bukan bug — koneksi tidak bisa "hidup di latar belakang" tanpa aplikasi native.

Yang bisa dihilangkan adalah repotnya: sekarang setiap buka aplikasi kamu harus menekan Connect lalu memilih perangkat dari daftar popup. Itu bisa dipangkas jadi otomatis.

## Yang akan dibuat

1. Ingat perangkat terakhir
   - Setelah berhasil connect, ID dan nama perangkat disimpan di penyimpanan lokal.

2. Reconnect otomatis saat aplikasi dibuka
   - Saat halaman dimuat, aplikasi memeriksa perangkat yang sudah pernah diizinkan dan langsung menyambung ulang tanpa popup, kalau perangkat menyala dan dalam jangkauan.
   - Status berubah jadi "Menyambungkan ulang ke IRONPATCH-MN…" lalu "Terhubung".

3. Reconnect otomatis saat koneksi putus mendadak
   - Kalau perangkat sempat keluar jangkauan atau mati, aplikasi mencoba menyambung ulang beberapa kali dengan jeda bertambah (1s, 2s, 4s, maks ~5 kali), lalu berhenti dan menampilkan tombol Connect.
   - Percobaan dihentikan kalau pengguna menekan Disconnect.

4. Sambung ulang saat aplikasi kembali ke depan
   - Kalau aplikasi sempat diminimalkan dan koneksi terputus, saat dibuka lagi ia langsung mencoba menyambung sendiri.

5. Tombol "Lupakan perangkat"
   - Untuk mengganti ke unit ESP32 lain, tanpa harus bersihkan data browser.

## Catatan jujur

Reconnect tanpa popup memakai API izin perangkat Chrome. Di sebagian versi Chrome Android fitur ini perlu diaktifkan lewat flag `chrome://flags/#enable-web-bluetooth-new-permissions-backend`. Kalau tidak tersedia, aplikasi jatuh ke perilaku sekarang: tombol Connect dengan popup pemilihan perangkat — tanpa error. Status di layar akan menjelaskan mana yang sedang berlaku.

Pengukuran tetap berhenti saat aplikasi ditutup; hanya proses menyambung yang jadi otomatis.

## Detail teknis

- `src/lib/use-ble-monitor.ts`: simpan `device.id`/nama di localStorage; tambah `reconnect()` yang memakai `navigator.bluetooth.getDevices()` untuk mencari perangkat tersimpan, lalu `gatt.connect()` + resubscribe notifikasi; tambah backoff retry pada handler `gattserverdisconnected`; listener `visibilitychange` untuk retry saat app kembali aktif; ekspor `forgetDevice()` dan state `reconnecting`.
- UI dashboard: indikator status "Menyambungkan ulang…" dan aksi "Lupakan perangkat" di panel koneksi.
- Tidak ada perubahan protokol BLE: UUID, perintah `START`, parsing `BEAT`/`RES:` tetap sama.
