# Admin member management contract (DRAFT)

Audit edit profil (14 November 2026): penyimpanan profil yang mengubah data menulis satu entri tipe `members` di transaksi yang sama, memuat aktor, identitas member, dan nama field yang berubah (termasuk profil bacaan serta pilihan minat). Perubahan email digabung di entri yang sama dan tetap memuat alamat lama serta baru. Simpan tanpa perubahan, validasi gagal, atau transaksi rollback tidak meninggalkan entri. Catatan internal memakai endpoint terpisah dan tidak termasuk audit edit profil ini.

Pagination Member (30 Oktober 2026): GET /members menerima perPage default 100, maksimal 1000. FE memakai default 100 dengan opsi 100/250/500/1000, kembali page=1 saat ukuran/filter berubah. Ini khusus daftar Member; pilihan pagination tabel lain dan riwayat kegiatan pada detail member tidak berubah. Footer bersama menampilkan Tampilkan + selector + total di kiri, nomor/ellipsis + panah prev/next di kanan; tanpa tombol first/last. Envelope existing tetap.

Tambahan profil/minat member (20 Oktober 2026): [kontrak shared](member-reading-profile.md). Detail, options dan input create/edit mendapat tambahan opsional; list/CSV dan permission existing tetap.

RBAC tahap C–E: otorisasi endpoint admin mengikuti matriks permission di `admin-rbac.md`, menggantikan pembatasan role admin/superadmin yang disebut pada bagian historis dokumen ini. Permission kurang menghasilkan 403 `{ message: "Anda tidak memiliki izin untuk melakukan tindakan ini.", code: "permission_denied" }`. Login/session/refresh/aktivasi undangan sudah mengembalikan role + permissions efektif dan can legacy konservatif. Guard halaman/sidebar/tombol dashboard memakai permission (E); UI/API kelola role masih tahap F. Statistik lintas modul dashboard tetap mengikuti perilaku existing sampai keputusan penyaringan dikonfirmasi.

Status: **di MySQL** untuk artboard 9a-9e. Diimplementasi di `bbb-api` dan dipakai `web-dashboard`; salinan identik di kedua repo. Auth, envelope, dan error mengikuti `admin-auth.md` dan `frontend-api.md`. Semua endpoint butuh token admin (`401` tanpa token atau dengan token member; semua admin, bukan hanya superadmin). Data member memakai MySQL sejak langkah 11; `id` adalah UUID string. Hanya audit log ekspor yang masih dummy per sesi (langkah 12).

| Method | URL | Result |
| --- | --- | --- |
| `GET` | `/api/admin/members` | `{ items: MemberListItem[], meta, summary }` |
| `GET` | `/api/admin/members/options` | `MemberOptions` |
| `GET` | `/api/admin/members/export` | `text/csv` (filter sama dengan list, tanpa paginasi) |
| `POST` | `/api/admin/members` | `MemberCreateInput` -> `MemberDetail` (`201`) |
| `GET` | `/api/admin/members/{id}` | `MemberDetail` (`404` bila tidak ada) |
| `GET` | `/api/admin/members/{id}/history` | `{ items: MemberDetail['history'], meta }` (`404` bila member tidak ada) |
| `PUT` | `/api/admin/members/{id}` | `MemberEditInput` -> `MemberDetail` |
| `POST` | `/api/admin/members/{id}/deactivate` | -> `MemberDetail`; `422` bila sudah nonaktif |
| `POST` | `/api/admin/members/{id}/activate` | -> `MemberDetail`; `422` bila bukan nonaktif |
| `POST` | `/api/admin/members/{id}/reset-password` | -> `{ email }`; mengantrekan email berisi link atur ulang password (pengiriman nyata menunggu provider email) dan mematikan link reset lama yang belum dipakai; `422` bila member belum melengkapi data |
| `PUT` | `/api/admin/members/{id}/note` | `{ note }` -> `{ note }` (maks. 2000 karakter) |
| `DELETE` | `/api/admin/members/{id}` | -> `204`; menghapus member permanen (`404` bila tidak ada); izin `member-delete` |

Daftar wilayah memakai endpoint `/api/regions/*` yang sama dengan member.

## Hapus permanen

Permintaan owner 14 Nov 2026: member bisa dihapus tuntas supaya email dan nomor WhatsApp-nya bisa dipakai orang lain. `DELETE /api/admin/members/{id}` menghapus dalam satu transaksi akun masuk (token email dan tautan Google ikut hilang), profil, notifikasi, minat baca, **seluruh pendaftaran kegiatan beserta jawaban dan berkas unggahannya (termasuk riwayat hadir)**, dan permintaan keluar yang masih menunggu atau dibatalkan; permintaan keluar yang **sudah diputuskan tetap tersimpan** sebagai catatan teks (nama dan nomor anggota saat dihapus, tanggal, status, dan admin yang memutuskan) tanpa tautan ke member, dan keterangan yang ditulis member dikosongkan; foto profil dan berkas unggahan dihapus dari penyimpanan setelah commit. Tidak bisa dibatalkan dan tidak ada status yang dikecualikan; member lain dan kegiatannya tidak berubah, tetapi kursi yang dipakai member itu kembali kosong. Sesi yang masih aktif berhenti (`401`). Member yang pernah soft delete ikut terhapus sehingga nomor WhatsApp-nya juga bebas. Audit log tipe `members` mencatat `Menghapus permanen member {nama} ({nomor})` tanpa email dan nomor WhatsApp; baris ledger impor masterlist dipertahankan tanpa tautan ke member dan akun yang dihapus. Izin `member-delete` (bergantung pada `member-view`) hanya diberikan ke role superadmin sistem oleh migrasi; role lain harus diberi manual. Dashboard meminta konfirmasi lewat popup yang menyebut nama member dan jumlah riwayat kegiatan yang ikut terhapus (`statistics`), lalu mewajibkan admin mengetik nama member (huruf harus sama persis; spasi di tepi dan spasi ganda diabaikan) sebelum tombol hapus aktif. Pemeriksaan nama hanya di dashboard; API tidak menerima nama.

## List

Query: `search` (nama, email, nomor anggota, atau nomor WhatsApp; `%` dan `_` dicari apa adanya; pencarian tanpa huruf dianggap nomor telepon: yang diawali `0` atau `62` dicocokkan sebagai awal nomor `628...`, selain itu sebagai potongan nomor), `status` (status admin turunan; status tak dikenal tidak memfilter), `provinceCode`, `preference` (`online|offline|both|unset`), `attendance` (`attended|never`), `readingInterests` (id minat bacaan dari `readingProfileOptions.readingInterests`, dipisah koma; member cocok bila punya **salah satu** minat itu; id yang bukan UUID diabaikan dan semua tak valid berarti tanpa filter; berlaku juga untuk ekspor CSV), `sortBy` (`memberNumber|name|joinedAt|joinedCount|presentCount`, default `joinedAt`; `joinedCount` = jumlah kegiatan yang diikuti (pendaftaran tidak dibatalkan), `presentCount` = jumlah kegiatan yang dihadiri; nilai tak dikenal memakai default), `sortDirection` (`asc|desc`, default `desc`; selain `asc` memakai `desc`), `page` (minimal 1), `perPage` (default 100, minimal 1, maks. 1000). Nomor member kosong selalu di bawah saat diurutkan berdasarkan nomor; tie-breaker adalah ID dengan arah sama. `summary.activeTotal` menghitung semua member dengan status tersimpan `active`, `summary.total` semua member.

```ts
interface MemberListItem {
    id: string;
    memberNumber: string | null; // null sebelum data dilengkapi
    name: string;
    email: string; // alamat akun, ditampilkan di list dan CTA mailto; tidak mengirim email otomatis
    whatsapp: string; // digit internasional tanpa +, mis. 6281234567890 atau 4917781621395
    regency: string | null;
    province: string | null;
    preference: { value: string; label: string } | null; // null = "Belum diisi"
    status: { value: MemberAdminStatus; label: string };
    joinedEvents: number;
    attendedEvents: number;
    joinedAt: string;
}
type MemberAdminStatus = 'active' | 'exit_requested' | 'awaiting_data' | 'inactive';
// summary: { activeTotal: number; total: number } -> "1.248 member aktif dari 1.311 data"
```

`MemberOptions`: `statuses`, `preferences` (termasuk `unset`), `attendance`, `provinces` (`RegionOption[]`), `birthYearMin`, `birthYearMax` (usia minimal 17 tahun).

## Detail

```ts
interface MemberDetail {
    id: string;
    memberNumber: string | null;
    status: { value: MemberAdminStatus; label: string };
    name: string;
    birthYear: number;
    email: string;
    isEmailVerified: boolean;
    whatsapp: string;
    province: RegionOption | null;
    regency: RegionOption | null;
    district: (RegionOption & { postalCode: string | null }) | null;
    village: (RegionOption & { postalCode: string }) | null;
    postalCode: string;
    preference: { value: string; label: string } | null;
    whatsappGroupJoinedAt: string | null;
    signupMethod: { value: 'google' | 'email' | 'admin'; label: string };
    joinedAt: string;
    consent: { rulesVersion: string; acceptedAt: string } | null;
    statistics: { joined: number; attended: number; absent: number };
    history: { eventId: string; title: string; startsAt: string | null; status: { value: 'registered' | 'present' | 'absent'; label: string } }[];
    note: string;
    actions: { canEdit: boolean; canResetPassword: boolean; canDeactivate: boolean; canActivate: boolean; canDelete: boolean };
}
```

## Riwayat kegiatan

`GET /api/admin/members/{id}/history` membutuhkan `member-view` dan mencari di seluruh riwayat member. Query opsional `search` mencari judul, `status` menerima `registered`, `present`, atau `absent`, dan `dateFrom` / `dateTo` mencakup tanggal mulai kegiatan dalam WIB (`YYYY-MM-DD`). `page` minimal 1, `perPage` antara 1 dan 100 (default 25). Hasil diurutkan dari kegiatan terbaru, mengecualikan pendaftaran yang dibatalkan dan kegiatan yang dihapus. `meta` memuat `currentPage`, `lastPage`, `perPage`, dan `total` setelah filter. Respons detail member tetap menyertakan maksimal 50 riwayat terbaru dan angka statistik seluruh riwayat.

## Input

```ts
interface MemberEditInput {
    email?: string; // opsional; beda dari email sekarang = ganti email masuk
    name: string; // wajib
    birthYear: number; // wajib, usia minimal 17 tahun
    whatsapp: string; // wajib; Indonesia 628 + 8-12 digit, negara lain 8-15 digit dengan kode negara
    participationPreference: string | null; // opsional: online | offline | both
    provinceCode: string; // wajib
    regencyCode: string; // wajib, sesuai provinsi
    districtCode: string; // wajib, sesuai kabupaten/kota
    villageCode: string; // wajib, sesuai kecamatan
    postalCode: string; // wajib, 5 digit
}
interface MemberCreateInput extends MemberEditInput {
    email: string; // wajib, unik (422 "Email sudah terdaftar.")
    sendInvitation: boolean; // kirim email undangan agar member membuat password sendiri
    consentAcknowledged: boolean; // admin menyatakan member sudah menyetujui aturan
}
```

Nomor anggota, status, dan persetujuan yang tercatat tidak berubah lewat edit (field itu diabaikan bila dikirim); status diubah lewat endpoint deactivate/activate. Edit boleh mengirim `email` untuk mengganti email masuk member (keputusan owner 10 Nov 2026; tidak dikirim = email tetap): dinormalisasi huruf kecil, unik (`422 "Email sudah terdaftar."`), langsung berlaku dan status terverifikasi tetap (admin menjamin alamatnya). Saat email berubah, link verifikasi/atur ulang password yang belum dipakai dimatikan, akun Google yang tertaut tetap bisa dipakai (dicocokkan lewat ID Google), sesi aktif tidak dicabut, audit log mencatat email lama dan baru, dan email pemberitahuan diantrekan ke alamat lama dan baru. Edit berlaku untuk member berstatus apa pun, tidak melengkapi data member yang masih `awaiting_data`, dan ikut memperbarui nama akun. Nomor anggota (`BFF-xxxxx`) dibuat server saat disimpan (urutan transaksional), status awal `active`, `signupMethod` `admin`. Email dicek unik tanpa memperhatikan huruf besar/kecil dan disimpan huruf kecil (`422 "Email sudah terdaftar."`); WhatsApp dinormalisasi ke digit internasional tanpa `+` (`08...` jadi `628...`, `+49...` dan `0049...` diterima; nomor Indonesia harus nomor seluler `628...`, negara lain 8-15 digit) dan unik termasuk member yang sudah dihapus. Akun dibuat tanpa password: dengan `sendInvitation` email belum terverifikasi dan sebuah link atur password diantrekan (pengiriman nyata menunggu provider), tanpa itu email dianggap terverifikasi oleh admin. `consentAcknowledged: true` mencatat persetujuan dengan versi aturan terkini dan waktu sekarang; selain itu `consent` tetap `null`.

Penonaktifan mengubah status tersimpan menjadi `unsubscribed` (tampil `inactive`), membatalkan pendaftaran `registered` pada kegiatan yang belum berakhir (riwayat hadir tidak berubah, kursi kembali), dan dicatat ke audit log tipe `members`. Pengaktifan kembali (`inactive` -> `active`) tidak memulihkan pendaftaran. Permintaan keluar yang masih menunggu tidak diputuskan oleh penonaktifan; keputusannya tetap lewat layar Permintaan Keluar.

## Terbuka

- Status admin diturunkan dari status tersimpan: `unsubscribed` -> `inactive`, `migrated` -> `awaiting_data`, `exit_requested` tetap, dan `active` tetap `active`. `users.email_bounced_at` hanya histori pengiriman internal dan tidak mengubah status, filter, atau ringkasan keanggotaan sampai ada alur deliverability yang disepakati. `statistics.absent` kini jumlah pendaftaran berstatus `absent` (sebelumnya selisih ikut dan hadir), `history` memuat pendaftaran yang tidak dibatalkan dari yang terbaru, maksimal 50. `signupMethod` bernilai `legacy` (label "Data lama") untuk member impor yang belum punya metode daftar; nilai itu di luar union tiga nilai di atas dan hanya labelnya yang dipakai dashboard.
- Ekspor CSV memakai filter yang sama, tanpa paginasi, dan menambahkan `'` di depan sel yang diawali `=`, `+`, `-`, `@` supaya tidak dijalankan sebagai rumus di spreadsheet.
- Kegiatan, peserta, permintaan keluar, dan dashboard membaca member yang sama dari MySQL (langkah 13-18).
- Preferensi kegiatan dibuat opsional di form tambah/edit karena daftar menampilkan "Belum diisi".
