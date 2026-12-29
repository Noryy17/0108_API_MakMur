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
    string note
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
| GET | `/favorites` | User | Daftar favorit. Parameter pilihan: `q`, `maxPrice` |
| PUT, DELETE | `/favorites/:placeId` | User | Menyimpan atau menghapus favorit |
| PUT | `/favorites/:placeId/note` | User | Menulis, mengubah, atau mengosongkan catatan favorit |
| POST | `/submissions` | User | Mengirim usulan warung, saran, atau kritik |
| POST | `/admin/places` | Admin | Menambah tempat makan |
| PUT, DELETE | `/admin/places/:id` | Admin | Mengubah tempat makan, atau menghapusnya beserta menu dan favoritnya |
| POST | `/admin/places/:id/menus` | Admin | Menambah menu |
| PUT, DELETE | `/admin/menus/:id` | Admin | Mengubah atau menghapus menu |
| GET, POST | `/admin/categories` | Admin | Melihat dan menambah kategori |
| PUT, DELETE | `/admin/categories/:id` | Admin | Mengubah atau menghapus kategori |
| POST | `/admin/photos` | Admin | Mengunggah foto JPG atau PNG, maksimal 5 MB |
| GET | `/admin/submissions` | Admin | Daftar pengajuan |
| GET, DELETE | `/admin/submissions/:id` | Admin | Melihat detail atau menghapus pengajuan |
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

## Progress mingguan

Disusun dari riwayat commit. Klik kode di dalam kurung untuk melihat perubahannya.

Kode ini awalnya satu repo dengan aplikasi Android, lalu dipisah pada 27 Desember 2026. Riwayat commit sejak 15 Desember ikut dibawa ke sini. Push bertahapnya bisa dilihat di [aktivitas repo aplikasi](https://github.com/Noryy17/0108_MakMur/activity). Minggu 1 sampai 4 ada di [README aplikasi](https://github.com/Noryy17/0108_MakMur#progress-mingguan).

### Minggu 5, Pertemuan 13 (10–16 Desember 2026)

**15 Desember 2026**

- **Akun dan token** ([`4503bd3`](https://github.com/Noryy17/0108_API_MakMur/commit/4503bd3)): Versi pertama API, berisi semua yang dibutuhkan untuk akun.
  - Persiapan: `npm run setup` membuat `.env` dengan kunci JWT acak, lalu `npm run db:init` membuat database dan tabel `user`.
  - Cek server: `GET /api/health` memastikan API dan database sudah tersambung.
  - Daftar: nama, email, dan kata sandi diperiksa di server, lalu kata sandi di-hash dengan bcrypt. Email yang sudah dipakai ditolak dengan kode 409.
  - Role: akun baru selalu menjadi `user`. Pendaftaran yang mengirim role sendiri akan ditolak.
  - Masuk: email yang tidak terdaftar dan kata sandi yang salah mendapat pesan yang sama, yaitu "Email atau kata sandi salah."
  - Token: access token berlaku 15 menit dan refresh token 7 hari. Di database hanya disimpan hash refresh token.
  - Perbarui sesi: refresh token lama hanya bisa ditukar satu kali, walaupun permintaannya datang bersamaan.
  - Keluar: sesi dihapus di server, jadi token yang lama langsung tidak berlaku.
  - Koleksi Postman akun berisi 17 permintaan, termasuk kasus yang harus ditolak.

### Minggu 6, Pertemuan 14 (17–23 Desember 2026)

**21 Desember 2026**

- **Tabel katalog** ([`b85bf0a`](https://github.com/Noryy17/0108_API_MakMur/commit/b85bf0a)): `db:init` sekarang juga membuat tabel `place`, `category`, `menu`, dan `menu_category`.
  - Kategori dibagi dua jenis, yaitu rasa dan penyajian. Nama yang sama dalam satu jenis ditolak.
  - Satu menu bisa punya beberapa kategori lewat `menu_category`.
  - Setiap menu wajib punya tanggal verifikasi harga.
- **Data contoh** ([`dd71be2`](https://github.com/Noryy17/0108_API_MakMur/commit/dd71be2)): `npm run db:seed:catalog` mengisi dua warung contoh dengan lima menu.
  - Perintahnya aman dijalankan lagi karena data yang sudah ada tidak ditimpa.
- **Endpoint katalog** ([`4625730`](https://github.com/Noryy17/0108_API_MakMur/commit/4625730), [`3ccb83d`](https://github.com/Noryy17/0108_API_MakMur/commit/3ccb83d)): `GET /api/places` mengirim daftar tempat makan.
  - `GET /api/places/:id` mengirim satu tempat makan beserta menu dan kategorinya.
  - ID yang formatnya salah dijawab 400, dan tempat makan yang tidak ada dijawab 404.
  - Keduanya bisa dibuka tanpa login karena Guest juga boleh melihat katalog.

### Minggu 7, Pertemuan 15 (24–30 Desember 2026)

**24 Desember 2026**

- **Pencarian dan filter** ([`8745719`](https://github.com/Noryy17/0108_API_MakMur/commit/8745719)): `GET /api/places/search` mencari nama warung dan nama menu.
  - Filter yang tersedia adalah rasa, penyajian, dan harga maksimal Rp15.000, Rp25.000, atau Rp35.000.
  - Semua filter harus cocok pada menu yang sama, dan harga yang tepat di batas tetap ikut.
  - Nilai dari pengguna dikirim lewat parameter query, bukan digabung ke teks SQL, supaya aman dari SQL injection.
- **Admin** ([`b12716f`](https://github.com/Noryy17/0108_API_MakMur/commit/b12716f)): Tempat makan, kategori, dan menu bisa ditambah, diubah, dan dihapus.
  - Semua rute Admin diperiksa. Tanpa login dijawab 401, dan akun yang bukan Admin dijawab 403.
  - Menu dan kategorinya disimpan dalam satu transaksi. Kalau salah satu gagal, semuanya dibatalkan.
  - Role Admin hanya bisa diberikan dari laptop dengan `npm run admin:grant`.
  - Tes otomatis pertama dibuat, dan nama tesnya memakai kode kebutuhan dari SRS.

**27 Desember 2026**

- **Favorit** ([`1b709cb`](https://github.com/Noryy17/0108_API_MakMur/commit/1b709cb)): User bisa menyimpan, melihat, dan menghapus tempat makan favorit.
  - Pemilik favorit diambil dari sesi login, jadi favorit akun lain tidak bisa dibuka.
  - Permintaan yang sama boleh dikirim dua kali tanpa membuat data dobel.
- **Pengajuan** ([`a31a696`](https://github.com/Noryy17/0108_API_MakMur/commit/a31a696), [`7009902`](https://github.com/Noryy17/0108_API_MakMur/commit/7009902), [`9bb327c`](https://github.com/Noryy17/0108_API_MakMur/commit/9bb327c), [`ae62c6b`](https://github.com/Noryy17/0108_API_MakMur/commit/ae62c6b), [`b7a6d3d`](https://github.com/Noryy17/0108_API_MakMur/commit/b7a6d3d), [`a8f44e9`](https://github.com/Noryy17/0108_API_MakMur/commit/a8f44e9), [`a913bc6`](https://github.com/Noryy17/0108_API_MakMur/commit/a913bc6)): Tabel `submission` menyimpan usulan warung serta saran dan kritik.
  - Admin bisa melihat daftar, membuka detail, dan mengubah tanda sudah dicek.
  - Pengajuan yang belum dicek dikirim di urutan paling atas.
  - Usulan tidak otomatis masuk katalog.
- **Foto** ([`f8faf3b`](https://github.com/Noryy17/0108_API_MakMur/commit/f8faf3b), [`4ed1166`](https://github.com/Noryy17/0108_API_MakMur/commit/4ed1166), [`5132c83`](https://github.com/Noryy17/0108_API_MakMur/commit/5132c83), [`5e7b569`](https://github.com/Noryy17/0108_API_MakMur/commit/5e7b569), [`5e3386b`](https://github.com/Noryy17/0108_API_MakMur/commit/5e3386b), [`6eed7c8`](https://github.com/Noryy17/0108_API_MakMur/commit/6eed7c8)): Server hanya menerima JPG dan PNG, dan jenisnya dikenali dari isi file, bukan dari namanya.
  - Nama file dibuat acak, lalu fotonya disimpan di folder `uploads`.
  - Foto yang sudah tidak dipakai menu atau tempat makan mana pun ikut dihapus.
  - Tes foto memakai folder sementara supaya foto asli tidak tersentuh.
- **Hapus tempat makan** ([`c50a873`](https://github.com/Noryy17/0108_API_MakMur/commit/c50a873), [`de4d6c9`](https://github.com/Noryy17/0108_API_MakMur/commit/de4d6c9), [`c6deea8`](https://github.com/Noryy17/0108_API_MakMur/commit/c6deea8)): Sebelumnya tempat makan yang masih punya menu tidak bisa dihapus. Aturannya diubah supaya sesuai SRS.
  - Menu dan favoritnya ikut terhapus dalam satu transaksi, sedangkan pengajuan User tetap ada.
- **Postman** ([`b8b4af1`](https://github.com/Noryy17/0108_API_MakMur/commit/b8b4af1), [`4a75880`](https://github.com/Noryy17/0108_API_MakMur/commit/4a75880)): Koleksi Postman Admin berisi 39 permintaan untuk katalog, favorit, pengajuan, dan Admin.
- **README** ([`c757006`](https://github.com/Noryy17/0108_API_MakMur/commit/c757006), [`c629f91`](https://github.com/Noryy17/0108_API_MakMur/commit/c629f91)): Cara menjalankan API, susunan database, dan daftar endpoint ditulis lengkap.
- **Penyesuaian dengan SRS** ([`88be0e8`](https://github.com/Noryy17/0108_API_MakMur/commit/88be0e8), [`c680be7`](https://github.com/Noryy17/0108_API_MakMur/commit/c680be7), [`5fb9242`](https://github.com/Noryy17/0108_API_MakMur/commit/5fb9242), [`abd1e0f`](https://github.com/Noryy17/0108_API_MakMur/commit/abd1e0f), [`1d7dd79`](https://github.com/Noryy17/0108_API_MakMur/commit/1d7dd79)): Kolom jam buka dihapus karena tidak ada di SRS.

**28 Desember 2026**

Bagian ini dikerjakan setelah mendapat masukan supaya favorit dan pengajuan lebih lengkap.

- **Cari dan filter favorit** ([`30c1c1b`](https://github.com/Noryy17/0108_API_MakMur/commit/30c1c1b), [`6e9cf30`](https://github.com/Noryy17/0108_API_MakMur/commit/6e9cf30), [`842c00f`](https://github.com/Noryy17/0108_API_MakMur/commit/842c00f)): `GET /api/favorites` menerima `q` dan `maxPrice`.
  - Kata kunci dicocokkan dengan nama warung, alamat, catatan, dan nama menu, tetapi hanya di favorit milik akun yang login.
  - Kalau batas harga ikut dipakai, nama menu dan harganya harus cocok pada menu yang sama.
  - Daftar batas harga dipakai bersama oleh pencarian katalog dan favorit, jadi cukup diubah di satu tempat.
- **Catatan favorit** ([`1d4318f`](https://github.com/Noryy17/0108_API_MakMur/commit/1d4318f), [`4539713`](https://github.com/Noryy17/0108_API_MakMur/commit/4539713)): Tabel `favorite` mendapat kolom `note`, dan `PUT /api/favorites/:placeId/note` mengubah isinya.
  - `db:init` menambahkan kolomnya ke database lama tanpa menghapus data.
- **Hapus pengajuan** ([`5e735fb`](https://github.com/Noryy17/0108_API_MakMur/commit/5e735fb)): `DELETE /api/admin/submissions/:id` hanya bisa dipakai Admin.
- **Pengujian** ([`531eb2e`](https://github.com/Noryy17/0108_API_MakMur/commit/531eb2e), [`24c636d`](https://github.com/Noryy17/0108_API_MakMur/commit/24c636d), [`5b9e33e`](https://github.com/Noryy17/0108_API_MakMur/commit/5b9e33e)): Tiga tes otomatis dan lima permintaan Postman ditambahkan.

**29 Desember 2026**

- **Kolom `available` dihapus** ([`a33d3c0`](https://github.com/Noryy17/0108_API_MakMur/commit/a33d3c0), [`5959534`](https://github.com/Noryy17/0108_API_MakMur/commit/5959534)): Kolom di tabel `menu` ini sisa rancangan lama. Di SRS terakhir sudah tidak ada, dan nilainya tidak pernah diisi.
  - `db:init` juga menghapusnya dari database lama. Data menu yang lain tidak berubah.
- **Hasil minggu ini**: Semua endpoint yang dibutuhkan aplikasi sudah selesai, dan 37 tes otomatis lolos.

### Minggu 8, Pertemuan 16 (31 Desember 2026)

**31 Desember 2026**

- **Rencana presentasi**: Menjalankan API di laptop dan menunjukkan aplikasi mengambil data darinya.
  - Menjelaskan alur token, pemeriksaan role, dan hubungan antartabel.

## Pengujian

```powershell
npm.cmd test
```

Ada 37 tes. MySQL harus menyala, tetapi server tidak perlu. Tes membuat database `makmur_test`, menyalakan servernya sendiri di port 3017, lalu membersihkannya lagi. Database `makmur` tidak disentuh.

### Postman

Import dua file di folder `postman`, lalu jalankan dengan **Run collection** sambil server menyala. Jalankan semua permintaan berurutan, satu putaran saja.

| Koleksi | Isi | Persiapan |
|---|---|---|
| `MakMur-Auth` | 17 permintaan, 29 pemeriksaan | Tidak ada |
| `MakMur-Katalog-Admin` | 44 permintaan, 65 pemeriksaan | Isi `adminEmail` dan `adminPassword` di tab Variables, kolom Current value |

Status 400, 401, 403, 404, dan 409 memang diharapkan pada beberapa permintaan. Koleksi kedua menghapus lagi tempat makan, kategori, menu, dan pengajuan yang dibuatnya. Setiap putaran meninggalkan satu akun dummy.

Masuk lewat Postman mengakhiri sesi akun yang sama di aplikasi, karena satu akun hanya punya satu sesi aktif.

## Kalau ada kendala

| Pesan | Yang diperiksa |
|---|---|
| `ECONNREFUSED` | MySQL di XAMPP sudah menyala dan `DB_PORT` benar |
| `ER_ACCESS_DENIED_ERROR` | `DB_USER` dan `DB_PASSWORD` sesuai dengan MySQL |
| `EADDRINUSE` | Server lama masih menyala di terminal lain. Tutup dulu |
| `ER_BAD_FIELD_ERROR` atau `ER_NO_SUCH_TABLE` | Jalankan `npm.cmd run db:init`, lalu nyalakan ulang server |
| PowerShell menolak `npm` | Ketik `npm.cmd` seperti contoh di atas |
