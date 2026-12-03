# Sys

Ekstensi browser untuk membantu menjawab soal, termasuk soal bergambar.

Dua build dari kode yang sama: `asisten-belajar-ai.zip` (nama tampilan Ask AI - Baca Halaman) dan `asisten-belajar-ai-sys.zip` (nama tampilan Sys).

## Fitur

- Membaca teks halaman atau teks yang dipilih.
- Mode gambar: mengirim maksimal 4 gambar dari konten utama halaman, termasuk tangkapan layar area yang terlihat bila soal tertanam sebagai gambar.
- API Base URL default kosong; isi endpoint sendiri di Setelan.
- Model teks default `coa/deepseek-v4-1-flash-1017`; model gambar default `coa/gpt-6-luna`.
- Panel ringkas, tombol bisa digeser, mode transparan, dan sembunyikan total.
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

## Tes

```bash
npm test
```
