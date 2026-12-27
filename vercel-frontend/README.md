# AbsensiQR Sekolah — Frontend Live Webcam (Vercel)

Folder ini adalah versi statis **AbsensiQR Sekolah** yang terhubung langsung ke backend **Google Apps Script Web App (`doPost`)** dan database **Google Spreadsheet** Anda. Karena dijalankan di **Vercel (HTTPS)** di luar sandbox `script.google.com`, fitur **Live Webcam** dapat langsung digunakan di laptop maupun HP.

## Cara Deploy Gratis di Vercel
1. Hubungkan proyek ini ke **GitHub** (klik tombol GitHub di chat).
2. Buka [vercel.com](https://vercel.com) → **Add New → Project** → pilih repository GitHub Anda.
3. Pada bagian **Root Directory**, klik **Edit** dan pilih folder **`vercel-frontend`**.
4. Framework Preset biarkan **Other** (tanpa perintah build), lalu klik **Deploy**.
5. Buka link `*.vercel.app` Anda → klik **Atur URL Apps Script** → tempel URL Web App (`https://script.google.com/macros/s/.../exec`) lalu simpan.

*(Opsional: Anda juga bisa langsung mengisi konstanta `DEFAULT_GAS_URL` di dalam `index.html` supaya guru di perangkat baru tidak perlu menempel URL lagi.)*
