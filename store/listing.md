# Chrome Web Store listing

## Nama

Ask AI - Baca Halaman

## Ringkasan

Baca halaman atau teks terpilih, lalu minta penjelasan AI. Mode gambar opsional. Pakai endpoint dan API key milikmu.

## Deskripsi

Ask AI - Baca Halaman membantu memahami isi halaman tanpa menyalin manual.

- Klik ikon ekstensi untuk membuka popup, lalu tekan "Baca & jelaskan" untuk membaca seluruh halaman. Blok teks dulu jika hanya ingin mengirim bagian itu.
- Aktifkan "Sertakan gambar di halaman" untuk mengirim maksimal 4 gambar dari konten utama.
- Jawaban tampil di popup, bisa disalin, dan bisa dibuka di tab tersendiri.
- Bawa API sendiri: isi API Base URL, API Key, dan model di Setelan. Kompatibel dengan endpoint gaya OpenAI.
- API key dan setelan disimpan lokal di browser.

Tanpa API endpoint dan key, ekstensi tidak bisa menjawab. Tidak ada analitik atau iklan.

## Kategori

Productivity

## Bahasa

Indonesia

## URL

- Homepage: https://github.com/Rahmat-Rifai/sys
- Support: https://github.com/Rahmat-Rifai/sys/issues
- Privacy policy: https://github.com/Rahmat-Rifai/sys/blob/master/PRIVACY.md

## Privacy tab

Single purpose:

> Read the page or selected text at the user's request and send it to a user-configured AI API for an explanation.

Permission justifications:

- `storage`: Save the user's API settings, model, and prompt locally.
- `activeTab`: Read the active tab's text when the user clicks "Read & explain" in the popup.
- `host_permissions` (`https://*/*`, `http://*/*`): Read page content on any site the user chooses, and call the API endpoint the user configures. Page data is read only after a user action.

Remote code: No.

Data usage:

- Website content: page text, page title, and up to 4 images when enabled.
- Authentication information: the API key saved by the user.

Certifications: data is not sold, not used for unrelated purposes, not used for creditworthiness, and not used for personalized advertising.

## Test instructions

This extension requires a user-supplied OpenAI-compatible API endpoint and API key. No credentials are bundled.

1. Open the extension's Settings page.
2. Enter an API Base URL, API key, and model.
3. Open a normal web page, click the extension icon, and press "Baca & jelaskan".
4. Check that the answer appears in the popup, then try "Salin jawaban" and "Buka di tab".
5. Enable "Sertakan gambar di halaman" to test the image path.
