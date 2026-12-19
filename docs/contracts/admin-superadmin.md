# Admin superadmin contract

Pagination dashboard (20 Oktober 2026): GET /audit-logs memakai perPage existing (maks. 100); FE default 25 dan opsi 10/20/25/50/100. Koleksi admin dan role tetap dikirim utuh dan dipaginasi client-side. Tidak menambah pagination server atau mengubah bentuk respons kedua koleksi. Footer bersama menampilkan Tampilkan + selector + total di kiri, nomor/ellipsis + panah prev/next di kanan; tanpa tombol first/last. Default API dan envelope existing tetap.

RBAC tahap C–E: otorisasi endpoint admin mengikuti matriks permission di `admin-rbac.md`, menggantikan pembatasan role admin/superadmin yang disebut pada bagian historis dokumen ini. Permission kurang menghasilkan 403 `{ message: "Anda tidak memiliki izin untuk melakukan tindakan ini.", code: "permission_denied" }`. Login/session/refresh/aktivasi undangan sudah mengembalikan role + permissions efektif dan can legacy konservatif. Guard halaman/sidebar/tombol dashboard memakai permission (E); UI/API kelola role masih tahap F. Statistik lintas modul dashboard tetap mengikuti perilaku existing sampai keputusan penyaringan dikonfirmasi.

Status: **di MySQL (langkah 17)** untuk artboard 12a-12c dan 13a-13c: pengaturan, kelola admin, undangan admin, dan log. Diimplementasi di `bbb-api` dan dipakai `web-dashboard`; salinan identik di kedua repo. Auth, envelope, dan error mengikuti `admin-auth.md` dan `frontend-api.md`. Akun admin, undangan, audit log, dan pengaturan memakai MySQL (langkah 10, 12, 17); pengaturan tersimpan di `app_settings`.

Semua endpoint di bawah, kecuali undangan, butuh sesi **superadmin**: tanpa sesi `401`, admin biasa `403 { message: "Hanya superadmin yang bisa mengakses halaman ini." }`. Menyembunyikan menu hanya kemudahan; API yang memutuskan.

| Method | URL | Result |
| --- | --- | --- |
| `GET` | `/api/admin/settings` | `AdminSettings` |
| `PUT` | `/api/admin/settings` | `AdminSettingsInput` -> `AdminSettings` |
| `GET` | `/api/admin/admins` | `{ items: AdminAccount[] }` |
| `POST` | `/api/admin/admins` | `{ name, email }` -> `AdminAccount & { invitationPath }` (`201`) |
| `POST` | `/api/admin/admins/{id}/deactivate` | -> `AdminAccount`; `422` bila diri sendiri atau bukan aktif |
| `POST` | `/api/admin/admins/{id}/activate` | -> `AdminAccount`; `422` bila bukan nonaktif |
| `POST` | `/api/admin/admins/{id}/resend-invitation` | -> `AdminAccount & { invitationPath }`; `422` bila bukan `invited` |
| `DELETE` | `/api/admin/admins/{id}/invitation` | `204`; membatalkan undangan admin berstatus `invited`. Semua link lama menjadi tidak valid, email bisa diundang ulang, dan pembatalan dicatat di log. Izin `admin-invite` dan batas pengelolaan role sama dengan kirim ulang. `422` bila akun sudah diaktifkan dan `404` bila ID tidak ada. |
| `GET` | `/api/admin/audit-logs?type&page&perPage` | `{ items: AuditLogEntry[], meta, types }` |
| `GET` | `/api/admin/invitations/{token}` | `{ name, email, role, invitedBy }` (tanpa sesi) |
| `POST` | `/api/admin/invitations/{token}/accept` | `{ password }` -> `AdminSession` dan sesi admin dimulai (tanpa sesi sebelumnya) |

## Pengaturan

```ts
interface AdminSettings {
    registrationCloseMinutes: number; // member bisa mendaftar sampai N menit sebelum acara
    cancellationCloseMinutes: number; // member bisa membatalkan sampai N menit sebelum acara
    attendanceOpenMinutes: number; // member bisa mengisi kode absensi mulai N menit sebelum acara (bawaan 30); tidak boleh lebih besar dari registrationCloseMinutes
    attendanceCloseAfterMinutes: number; // batas presensi setelah acara berakhir (bawaan 360 menit; 0–10080)
    engagedWindowMonths: number; // "Terlibat" = hadir minimal 1 kegiatan dalam N bulan terakhir
    adminWhatsapp: string | null; // 628...
    whatsappGroupUrl: string | null; // harus diawali https://chat.whatsapp.com/
    faqContent: string; // HTML dari editor teks (tebal, miring, garis bawah, judul, daftar, link); API membersihkannya
    privacyPolicyContent: string; // sama; isi Kebijakan Data Pribadi
    rulesSummary: string; // Aturan Komunitas sebagai HTML dari editor teks; teks biasa lama dibaca sebagai paragraf. Maks 30.000 karakter
    rulesVersion: number; // naik 1 setiap ringkasan aturan berubah
    updatedBy: string;
    updatedAt: string;
}
type AdminSettingsInput = Omit<AdminSettings, 'rulesVersion' | 'updatedBy' | 'updatedAt'>;
```

Batas menit 0-10080, bulan 1-24. **`attendanceOpenMinutes` tidak boleh lebih besar dari `registrationCloseMinutes`** (absensi tidak dibuka lebih awal daripada penutupan pendaftaran; sama besar boleh): `422` pada `attendanceOpenMinutes` "Waktu buka absensi tidak boleh lebih besar dari batas member mendaftar (N menit)." Field ini boleh tidak dikirim (klien lama): nilai tersimpan dipertahankan dan tetap dicek terhadap `registrationCloseMinutes` yang dikirim; bila batas mendaftar diturunkan di bawah nilai tersimpan, `422` jatuh pada `registrationCloseMinutes` "Batas member mendaftar tidak boleh lebih kecil dari waktu buka absensi (N menit)." Perubahan dicatat di log: "Absensi dibuka N menit sebelum kegiatan". `registrationCloseMinutes` dipakai `registration.closesAt` kegiatan (admin, member, halaman publik) dan `cancellationCloseMinutes` batas batal member; `engagedWindowMonths` dibaca dashboard; `adminWhatsapp` jadi tombol WhatsApp admin; `whatsappGroupUrl` dan `rulesSummary`/`rulesVersion` tampil di layar member. Kolom opsional yang dikosongkan (atau hanya spasi) disimpan sebagai `null`; `rulesSummary` di-trim. Belum pernah diubah admin: bawaan 60/60/6, kolom opsional `null`, `rulesSummary` kosong, `rulesVersion` 1, `updatedBy` = `"Sistem"`. `updatedBy`/`updatedAt` = perubahan terakhir pada salah satu kolom di atas. `rulesVersion` naik 1 hanya bila `rulesSummary` benar-benar berubah. Tiap kolom yang berubah dicatat sebagai satu baris log ("Ubah pengaturan").

## Kelola admin

```ts
interface AdminAccount {
    id: string;
    name: string;
    email: string;
    role: { value: 'superadmin' | 'admin'; label: string };
    status: { value: 'active' | 'inactive' | 'invited'; label: string };
    isCurrentUser: boolean;
    actions: { canDeactivate: boolean; canActivate: boolean; canResendInvitation: boolean; canCancelInvitation: boolean; canChangeRole: boolean };
}
```

- Undangan selalu membuat peran `admin`. Email harus unik di antara admin (`422` "Email sudah terdaftar sebagai admin."). Undangan berlaku 7 hari dan sekali pakai. Admin yang masih `invited` bisa dikirimi ulang undangan (keputusan owner 10 Nov 2026): link baru 7 hari diterbitkan dan diemailkan, audit log mencatatnya, link lama tidak dibatalkan (biasanya sudah kedaluwarsa); izin yang dipakai `admin-invite`.
- Admin yang keluar dinonaktifkan, bukan dihapus. Superadmin tidak bisa menonaktifkan dirinya sendiri. Admin nonaktif tidak bisa masuk (`422` pada `email`) dan sesinya berhenti.
- Email undangan **belum dikirim** (provider email belum ada), jadi respons pembuatan memuat `invitationPath` (`/invitation?token=...`) agar link bisa dibuka manual; hapus bagian ini saat email nyata aktif. Email admin dicek unik tanpa memperhatikan huruf besar/kecil dan disimpan huruf kecil; nama tanpa spasi tepi. Akun admin tidak pernah dihapus, hanya dinonaktifkan: nonaktif berlaku di request berikutnya admin itu. Hanya admin `active` yang bisa dinonaktifkan, hanya `inactive` yang bisa diaktifkan kembali (admin `invited` belum bisa keduanya).

## Undangan

- Link di email membuka `/invitation?token=...` di dashboard; halaman membaca token sekali, menghapusnya dari URL, dan menyimpannya hanya di memori.
- Token yang tidak bisa dipakai dibalas `422 { message, code, adminWhatsappUrl }` dengan `code` `token_expired`, `token_used`, atau `token_invalid`; `adminWhatsappUrl` (`https://api.whatsapp.com/send/?phone=...&text=` atau `null`) berasal dari Pengaturan.
- Token berupa 64 karakter acak; hanya hash SHA-256 yang disimpan. Berlaku 7 hari (tepat pada waktu kedaluwarsa sudah mati) dan sekali pakai; memakai satu link mengakhiri semua link lain untuk admin yang sama. Urutan penolakan: tidak dikenal atau admin tidak ada `token_invalid`, sudah dipakai `token_used`, admin tidak lagi berstatus diundang `token_invalid`, lewat waktu `token_expired`. Link dibuka tanpa sesi apa pun; penerima tidak perlu sesi pengundang. Token ajaib `expired`/`used` dari fase dummy sudah tidak ada: tokennya sembarang string tidak dikenal menjadi `token_invalid`.
- Password minimal 8 karakter. Setelah aktif, admin masuk dengan email dan password (desain 13b menyebut juga Google; belum dibuat karena login admin hanya email + password).

## Log

```ts
interface AuditLogEntry {
    id: string;
    at: string; // ISO 8601 UTC
    actor: string; // nama admin
    type: { value: 'export' | 'settings' | 'admins' | 'members' | 'events'; label: string }; // Ekspor data, Ubah pengaturan, Kelola admin, Kelola member, Kelola kegiatan
    detail: string; // kalimat Indonesia siap tampil
}
```

Terbaru di atas (waktu tercatat, lalu urutan pencatatan di detik yang sama), hanya baca (tidak ada endpoint tulis; `POST`/`PUT`/`PATCH`/`DELETE` dijawab `405`). Query: `type` (salah satu dari `types`; nilai tak dikenal memberi daftar kosong), `page`, `perPage` (default 20, minimal 1, maks. 100). `types` selalu berisi lima tipe dalam urutan tetap, meski belum ada entri. Yang dicatat: ekspor member/peserta (dengan filter dan jumlah baris), perubahan pengaturan (satu entri per kolom yang berubah, tidak ada entri bila tidak ada perubahan), pembuatan/penonaktifan/pengaktifan admin, penonaktifan/pengaktifan kembali member, serta pengelolaan kegiatan. Log kegiatan meliputi membuat, mengubah/menerbitkan, menggandakan, membatalkan, menutup, menambah peserta oleh admin, dan mengubah tanda kehadiran. Entri ditulis dalam transaksi yang sama dengan aksinya (aksi yang ditolak atau gagal tidak meninggalkan entri). `actor` adalah nama admin saat aksi terjadi dan tidak berubah bila admin diganti namanya atau dihapus.

## Terbuka

- Layar lupa password admin tidak ada di desain; kalimat "Pakai Lupa password di halaman masuk" pada 13c tidak ditampilkan.
- Daftar admin tidak punya aksi kirim ulang undangan; admin berstatus "Diundang" yang undangannya hilang perlu dibuat ulang setelah fitur itu diputuskan.
