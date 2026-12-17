# Security Specification — Bendahara Barang SDN Tangerang 6

## 1. Data Invariants
1. **Workspace Isolation**: Setiap subkoleksi inventaris hanya dapat diakses oleh pemilik workspace (`workspaceId == request.auth.uid`) atau admin terverifikasi (`khoirul.fajri208@admin.sd.belajar.id`) pada workspace sekolah `sdn-tangerang-6`.
2. **Verified Identity**: Seluruh operasi baca/tulis mewajibkan `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `ownerId` dan `createdAt` tidak boleh berubah setelah pembuatan dokumen, dan timestamp server (`request.time`) wajib digunakan untuk `createdAt` dan `updatedAt`.
4. **Strict Schema & Bounds**: Setiap field string memiliki batas panjang maksimum, angka stok/kuantitas/harga divalidasi bertipe numerik non-negatif, dan tidak ada field bayangan (*shadow fields*) yang diperbolehkan.
5. **Terminal State Lock**: Dokumen pengadaan dengan status `selesai` atau `ditolak` terkunci dari perubahan lebih lanjut oleh non-admin.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write pada `/workspaces/sdn-tangerang-6/items/item-1`. -> `PERMISSION_DENIED`
2. Unverified email (`email_verified: false`) dengan email admin mencoba menulis item. -> `PERMISSION_DENIED`
3. Shadow field injection (`isAdmin: true` atau `extraFlag: 1`) saat membuat `InventoryItem`. -> `PERMISSION_DENIED`
4. Identity spoofing (`ownerId` diisi UID pengguna lain) saat `create` transaksi. -> `PERMISSION_DENIED`
5. ID poisoning (`itemId` > 128 karakter atau mengandung karakter ilegal `/../`). -> `PERMISSION_DENIED`
6. Negative stock injection (`stock: -50`) pada `InventoryItem`. -> `PERMISSION_DENIED`
7. Client timestamp spoofing (`createdAt` tidak sama dengan `request.time`). -> `PERMISSION_DENIED`
8. Mutasi field imutabel (`ownerId` atau `createdAt` diubah pada `update`). -> `PERMISSION_DENIED`
9. State shortcut / modifikasi pengadaan yang sudah berstatus terminal `selesai` oleh non-admin. -> `PERMISSION_DENIED`
10. Cross-workspace scraping (`list` pada `/workspaces/otherUid/items`). -> `PERMISSION_DENIED`
11. Unbounded string / DoW payload (`notes` > 300 karakter atau `content` > 4000 karakter). -> `PERMISSION_DENIED`
12. Privilege escalation menulis ke `/admins/{uid}` dari klien. -> `PERMISSION_DENIED`
