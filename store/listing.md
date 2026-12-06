# Chrome Web Store listing

## Nama

Ask AI - Baca Halaman

## Ringkasan

Baca halaman atau teks terpilih, lalu minta penjelasan AI. Mode gambar opsional. Pakai endpoint dan API key milikmu.

## Deskripsi

Ask AI - Baca Halaman membantu memahami isi halaman tanpa menyalin manual.

- Klik tombol melayang untuk membaca seluruh halaman, atau blok teks untuk hanya mengirim bagian itu.
- Aktifkan "Sertakan gambar" untuk mengirim maksimal 4 gambar dari konten utama, termasuk tangkapan layar area yang terlihat bila soal tertanam sebagai gambar.
- Konteks soal opsional: aktifkan untuk menyimpan soal dan jawaban sebelumnya secara lokal, lalu pakai lagi saat soal berikutnya. Hapus kapan saja lewat tombol "Hapus konteks".
- Panel jawaban bisa disalin, dibaca ulang, dan tombolnya digeser atau dibuat transparan.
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

- `storage`: Save the user's API settings, model, prompt, button style, position, and optional question context locally.
- `activeTab`: Read the active tab's text when the user clicks the extension popup or floating button.
- `host_permissions` (`https://*/*`, `http://*/*`): Show the floating button and read page content on any site the user chooses, and call the API endpoint the user configures. Page data is read only after a user action.

Remote code: No.

Data usage:

- Website content: page text, page title, up to 4 images when enabled, and saved question/answer context when the Context feature is enabled.
- Authentication information: the API key saved by the user.

Certifications: data is not sold, not used for unrelated purposes, not used for creditworthiness, and not used for personalized advertising.

## Test instructions

This extension requires a user-supplied OpenAI-compatible API endpoint and API key. No credentials are bundled.

1. Open the extension's Settings page.
2. Enter an API Base URL, API key, and model.
3. Open a normal web page, click the floating button, and check that the panel shows an answer.
4. Enable "Sertakan gambar" to test the image path.
5. Enable "Konteks", ask a question, then ask another and check that the saved context is used. Use "Hapus konteks" to clear it.
