-- Catatan pribadi User untuk warung favoritnya. Boleh kosong.
-- IF NOT EXISTS pada kolom didukung MariaDB bawaan XAMPP, jadi file ini aman dijalankan ulang.
ALTER TABLE favorite
  ADD COLUMN IF NOT EXISTS note VARCHAR(200) NULL;
