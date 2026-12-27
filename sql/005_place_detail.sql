-- Foto rumah makan untuk halaman detail. Boleh kosong.
-- IF NOT EXISTS pada kolom didukung MariaDB bawaan XAMPP, jadi file ini aman dijalankan ulang.
ALTER TABLE place
  ADD COLUMN IF NOT EXISTS photo_url VARCHAR(500) NULL;
