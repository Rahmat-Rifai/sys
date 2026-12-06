# Kebijakan Privasi / Privacy Policy

Terakhir diperbarui: 6 Desember 2026

Ask AI - Baca Halaman membaca halaman atas permintaan pengguna dan mengirim teks (dan gambar, jika diaktifkan) ke API AI yang dikonfigurasi pengguna.

## Data yang diproses

- Teks halaman atau teks yang dipilih.
- Judul halaman.
- Maksimal 4 gambar dari halaman dan tangkapan layar area yang terlihat jika "Sertakan gambar" aktif.
- Soal dan jawaban AI sebelumnya yang tersimpan lokal jika fitur "Konteks" aktif.
- Alamat API, nama model, dan API key yang disimpan di Setelan.

## Cara penggunaan

Data halaman hanya dikirim saat pengguna menekan tombol melayang atau tombol "Baca & jelaskan" di popup. Data dikirim ke endpoint API yang diisi pengguna, bukan ke server milik pengembang. API key disimpan di `chrome.storage.local` dan hanya dipakai untuk header Authorization ke endpoint tersebut.

Jika fitur "Konteks" aktif, soal dan jawaban AI disimpan di `chrome.storage.local` agar bisa dikirim kembali sebagai konteks pada pertanyaan berikutnya. Tombol "Hapus konteks" menghapus riwayat tersebut. Menonaktifkan Konteks menghentikan pemakaian dan penambahan riwayat, tetapi riwayat tetap tersimpan sampai dihapus. Gambar tidak disimpan sebagai konteks.

## Yang tidak dilakukan

- Tidak ada analitik, iklan, atau pelacakan.
- Tidak menjual data pengguna.
- Tidak memakai data untuk penilaian kredit atau tujuan yang tidak terkait dengan fungsi ekstensi.
- Tidak membagikan data ke pihak lain selain endpoint API yang dipilih pengguna.

## Penyimpanan

Setelan, API key, posisi tombol, dan riwayat konteks tersimpan lokal di browser. Menghapus ekstensi atau data ekstensi akan menghapusnya. Penyimpanan di sisi penyedia API mengikuti kebijakan penyedia tersebut.

## Limited Use

Penggunaan informasi yang diterima dari Chrome API mengikuti Chrome Web Store User Data Policy, termasuk persyaratan Limited Use.

## Kontak

Buka issue di https://github.com/Rahmat-Rifai/sys/issues.

---

# Privacy Policy (English)

Last updated: December 6, 2026

Ask AI - Baca Halaman reads a page at the user's request and sends text (and images, when enabled) to the AI API configured by the user.

- Data processed: page text or selected text, page title, up to 4 page images and a screenshot of the visible page area when "Include images" is enabled, previous questions and AI answers saved locally when "Context" is enabled, and the API URL, model name, and API key saved in Settings.
- Page data is sent only when the user clicks the floating button or the "Read & explain" popup button. It goes to the API endpoint entered by the user, not to a developer server. The API key is stored in `chrome.storage.local` and used only in the Authorization header for that endpoint.
- When "Context" is enabled, questions and AI answers are stored in `chrome.storage.local` and sent back as context with later questions. The "Delete context" button removes that history. Disabling Context stops using and adding history, but the history stays saved until deleted. Images are not saved as context.
- No analytics, ads, or tracking. No selling or sharing of user data other than to the API endpoint chosen by the user. No use for creditworthiness or unrelated purposes.
- Settings, API key, button position, and context history are stored locally. Removing the extension or its data deletes them. Retention by the API provider is governed by that provider's policy.
- Use of information received from Chrome APIs adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements.

Contact: https://github.com/Rahmat-Rifai/sys/issues
