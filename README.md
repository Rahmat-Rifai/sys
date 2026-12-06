# Sys

Ekstensi browser untuk membantu menjawab soal, termasuk soal bergambar.

Dua build dari kode yang sama: `ask-ai-baca-halaman.zip` (nama tampilan Ask AI - Baca Halaman) dan `sys.zip` (nama tampilan Sys).

## Fitur

- Membaca teks halaman atau teks yang dipilih.
- Mode gambar: mengirim maksimal 4 gambar dari konten utama halaman, termasuk tangkapan layar area yang terlihat bila soal tertanam sebagai gambar.
- API Base URL default kosong; isi endpoint sendiri di Setelan.
- Model teks default `coa/deepseek-v4-1-flash-1017`; model gambar default `coa/gpt-6-luna`.
- Panel ringkas, tombol bisa digeser, mode transparan, dan sembunyikan total.
- Konteks soal opsional: saat aktif, soal dan jawaban AI disimpan lokal agar soal berikutnya bisa memakai konteks sebelumnya. Tombol `Hapus konteks` mengosongkan riwayat.
- API key disimpan lokal di browser.

## Pasang

1. Ekstrak folder proyek ini.
2. Buka halaman ekstensi browser, aktifkan Developer mode.
3. Pilih Load unpacked dan arahkan ke folder proyek.
4. Buka Setelan ekstensi, isi API Base URL, API Key, dan model.

## Setelan

- `Nama Model`: model untuk teks.
- `Model gambar (vision)`: model untuk gambar. Dipakai otomatis saat mode gambar aktif dan model teks tidak mendukung gambar.
- `Sertakan gambar`: ada di panel, default mati.
- `Konteks`: ada di panel, default mati. Saat aktif, riwayat soal dan jawaban disimpan lokal dan ikut dikirim saat soal berikutnya.

## Tes

```bash
npm test
```
