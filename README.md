# API MakMur

REST API untuk MakMur, aplikasi Android pencari tempat makan murah di sekitar kampus. Dibuat dengan Node.js, Express 5, dan MySQL.

| Repo | Isi |
|---|---|
| **0108_API_MakMur** (halaman ini) | REST API dan database |
| [0108_MakMur](https://github.com/Noryy17/0108_MakMur) | Aplikasi Android, tampilan, dan panduan |

## Mulai

Perlu Node.js 20 atau lebih baru dan MySQL dari XAMPP yang sudah menyala. Unduh repo ini, lalu masuk ke foldernya:

```powershell
git clone https://github.com/Noryy17/0108_API_MakMur.git
cd 0108_API_MakMur
```

Setelah itu jalankan berurutan:

| Urutan | Perintah | Kegunaan |
|---|---|---|
| 1 | `npm.cmd ci` | Memasang paket sesuai `package-lock.json` |
| 2 | `npm.cmd run setup` | Membuat `.env` dan kunci JWT acak. `.env` yang sudah ada tidak diubah |
| 3 | `npm.cmd run db:init` | Membuat database dan tabel yang belum ada. Data lama tidak dihapus |
| 4 | `npm.cmd run db:seed:catalog` | Mengisi dua warung contoh. Boleh dilewati |
| 5 | `npm.cmd start` | Menyalakan server di <http://127.0.0.1:3007/api/health> |

Setelah pemasangan pertama, cukup nyalakan MySQL lalu jalankan `npm.cmd start`. Tekan Ctrl+C untuk berhenti.

### Isi `.env`

| Nama | Keterangan |
|---|---|
| `PORT` | Port API. Aplikasi Android memakai 3007 |
| `DB_HOST`, `DB_PORT` | Alamat MySQL. Contohnya 3307, bawaan XAMPP 3306 |
| `DB_USER`, `DB_PASSWORD` | Akun MySQL. Beri tanda kutip kalau password mengandung `#` |
| `DB_NAME` | Nama database, biasanya `makmur` |
| `JWT_SECRET` | Kunci token, minimal 32 karakter. Diisi otomatis oleh `setup` |

File `.env` hanya untuk laptopmu dan tidak ikut ke Git.

### Menjadikan akun sebagai Admin

Daftarkan akunnya lewat aplikasi, lalu jalankan:

```powershell
npm.cmd run admin:grant -- email@contoh.com
```

Tidak ada endpoint untuk ini, jadi hanya pemegang laptop server yang bisa melakukannya.

## Susunan database

```mermaid
erDiagram
  user ||--o{ favorite : menyimpan
  user ||--o{ submission : mengirim
  place ||--o{ favorite : disimpan
  place ||--o{ menu : punya
  menu ||--o{ menu_category : diberi
  category ||--o{ menu_category : dipakai
  user {
    int user_id PK
    string email UK
    string password_hash
    enum role
  }
  place {
    int place_id PK
    string name
    string address
    string photo_url
    string opening_hours
  }
  menu {
    int menu_id PK
    int place_id FK
    string name
    int price
    string photo_url
    date verified_at
  }
  category {
    int category_id PK
    string name
    enum type
  }
  menu_category {
    int menu_id PK
    int category_id PK
  }
  favorite {
    int favorite_id PK
    int user_id FK
    int place_id FK
  }
  submission {
    int submission_id PK
    int user_id FK
    enum type
    enum status
  }
```

## Daftar endpoint

Alamat dasarnya `http://127.0.0.1:3007/api`. Dari emulator Android, alamatnya `http://10.0.2.2:3007/api`. HP fisik memakai `http://127.0.0.1:3007/api` lewat `adb reverse`. Rute User dan Admin memerlukan header `Authorization: Bearer <accessToken>`.

| Metode | Rute | Akses | Kegunaan |
|---|---|---|---|
| GET | `/health` | Umum | Memeriksa server dan database |
| POST | `/auth/register` | Umum | Mendaftar akun User |
| POST | `/auth/login` | Umum | Masuk dan menerima dua token |
| POST | `/auth/refresh` | Umum | Menukar refresh token dengan pasangan baru |
| GET | `/auth/me` | User | Data akun yang sedang masuk |
| POST | `/auth/logout` | User | Mengakhiri sesi |
| GET | `/places` | Umum | Daftar tempat makan |
| GET | `/places/:id` | Umum | Detail dan semua menunya |
| GET | `/places/search` | Umum | Mencari dan memfilter. Parameter: `q`, `taste`, `serving`, `maxPrice` |
| GET | `/favorites` | User | Daftar favorit |
| PUT, DELETE | `/favorites/:placeId` | User | Menyimpan atau menghapus favorit |
| POST | `/submissions` | User | Mengirim usulan warung, saran, atau kritik |
| POST | `/admin/places` | Admin | Menambah tempat makan |
| PUT, DELETE | `/admin/places/:id` | Admin | Mengubah tempat makan, atau menghapusnya beserta menu dan favoritnya |
| POST | `/admin/places/:id/menus` | Admin | Menambah menu |
| PUT, DELETE | `/admin/menus/:id` | Admin | Mengubah atau menghapus menu |
| GET, POST | `/admin/categories` | Admin | Melihat dan menambah kategori |
| PUT, DELETE | `/admin/categories/:id` | Admin | Mengubah atau menghapus kategori |
| POST | `/admin/photos` | Admin | Mengunggah foto JPG atau PNG, maksimal 5 MB |
| GET | `/admin/submissions` | Admin | Daftar pengajuan |
| GET | `/admin/submissions/:id` | Admin | Detail pengajuan |
| PUT | `/admin/submissions/:id/status` | Admin | Menandai `reviewed` atau `pending` |

`maxPrice` hanya menerima 15000, 25000, atau 35000. Foto yang diunggah bisa dibuka lewat `/uploads/<nama file>`, tanpa awalan `/api`.

Kiriman yang salah dijawab dengan status 400. Bentuknya sama di semua rute, dan `errors` hanya ada kalau kesalahannya bisa ditunjuk per kolom:

```json
{
  "message": "Periksa kembali isian kamu.",
  "errors": { "price": "Pesan untuk kolom harga" }
}
```

Status lain yang dipakai: 401 belum masuk atau sesi berakhir, 403 bukan Admin, 404 data tidak ada, 409 data ganda atau masih dipakai.

## Isi folder `src`

| File | Tugas |
|---|---|
| `server.js`, `config.js`, `db.js` | Menyalakan server, membaca `.env`, dan membuka koneksi MySQL |
| `auth.js`, `session.js`, `validation.js` | Akun, token, pemeriksaan hak akses, dan validasi data akun |
| `catalog.js`, `catalog-search.js`, `place-summary.js` | Daftar, detail, pencarian, dan ringkasan kartu warung |
| `favorites.js`, `submissions.js` | Favorit dan pengajuan pengguna |
| `admin.js`, `catalog-validation.js`, `transaction.js` | Pengelolaan data oleh Admin |
| `photos.js` | Menyimpan foto dan membersihkan file yang tidak dipakai lagi |
| `setup.js`, `init-db.js`, `seed-catalog.js`, `make-admin.js` | Perintah npm di atas |

Kata sandi disimpan sebagai hash bcrypt. Semua masukan pengguna dikirim ke MySQL secara terpisah dari perintah SQL-nya, sehingga tidak bisa mengubah isi perintah.

## Progres

Kode ini awalnya satu repo dengan aplikasi Android, lalu dipisah pada 27 Desember 2026. Riwayat commit sejak 15 Desember ikut dibawa ke sini. Push bertahapnya bisa dilihat di [aktivitas repo aplikasi](https://github.com/Noryy17/0108_MakMur/activity).

| Pertemuan | Dikerjakan | Yang dibuat |
|---|---|---|
| 13 (10 Des) | 15 Des | Tabel `user`, daftar, masuk, refresh token, dan keluar (`auth.js`, `session.js`, `validation.js`), koleksi Postman akun |
| 14 (17 Des) | 21 Des | Tabel katalog (`002_catalog.sql`), data contoh (`seed-catalog.js`), daftar dan detail tempat makan (`catalog.js`) |
| 15 (24 Des) | 24 Des | Pencarian dan filter (`catalog-search.js`), rute Admin (`admin.js`), pengangkatan Admin (`make-admin.js`), tes otomatis pertama |
| | 27 Des | Favorit (`favorites.js`), pengajuan (`submissions.js`), foto (`photos.js`), tes tambahan, dan koleksi Postman Admin |
| 16 (31 Des) | | Presentasi |

Pertemuan 9 sampai 12 dan progres tampilannya ada di [README aplikasi](https://github.com/Noryy17/0108_MakMur#progres).

## Pengujian

```powershell
npm.cmd test
```

Ada 34 tes. MySQL harus menyala, tetapi server tidak perlu. Tes membuat database `makmur_test`, menyalakan servernya sendiri di port 3017, lalu membersihkannya lagi. Database `makmur` tidak disentuh.

### Postman

Import dua file di folder `postman`, lalu jalankan dengan **Run collection** sambil server menyala. Jalankan semua permintaan berurutan, satu putaran saja.

| Koleksi | Isi | Persiapan |
|---|---|---|
| `MakMur-Auth` | 17 permintaan, 29 pemeriksaan | Tidak ada |
| `MakMur-Katalog-Admin` | 39 permintaan, 59 pemeriksaan | Isi `adminEmail` dan `adminPassword` di tab Variables, kolom Current value |

Status 400, 401, 403, 404, dan 409 memang diharapkan pada beberapa permintaan. Koleksi kedua menghapus lagi tempat makan, kategori, dan menu yang dibuatnya. Setiap putaran meninggalkan satu akun dummy, dan koleksi kedua juga meninggalkan satu pengajuan dummy.

Masuk lewat Postman mengakhiri sesi akun yang sama di aplikasi, karena satu akun hanya punya satu sesi aktif.

## Kalau ada kendala

| Pesan | Yang diperiksa |
|---|---|
| `ECONNREFUSED` | MySQL di XAMPP sudah menyala dan `DB_PORT` benar |
| `ER_ACCESS_DENIED_ERROR` | `DB_USER` dan `DB_PASSWORD` sesuai dengan MySQL |
| `EADDRINUSE` | Server lama masih menyala di terminal lain. Tutup dulu |
| `ER_BAD_FIELD_ERROR` atau `ER_NO_SUCH_TABLE` | Jalankan `npm.cmd run db:init`, lalu nyalakan ulang server |
| PowerShell menolak `npm` | Ketik `npm.cmd` seperti contoh di atas |
