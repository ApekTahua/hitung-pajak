# HitungPajak — Active Planning

## Status
**HitungPajak Tool 1 = BETA** di `pajak.apektahua.site`
- noindex/nofollow aktif (baris 8 di `index.html` dan `simulasi-thp.html`)
- robots.txt Disallow all
- Pending 1x spot-check manual: S1-S6 DJP, Lampiran PP 58/2023, cap JP 2026, status BPJS Kes/KRIS

## Noindex Removal Checklist
Setelah 4 verifikasi regulasi lolos:
1. `index.html` baris 8: ganti `noindex, nofollow` → `index, follow`
2. `simulasi-thp.html` baris 8: ganti `noindex, nofollow` → `index, follow`
3. `robots.txt`: ganti `Disallow: /` → `Allow: /`
4. `index.html`: ganti badge `Beta` → `Live`
5. Hapus `.beta-banner` div dari kedua HTML + CSS

## Pending Manual Verification (4 items)
1. Test S1-S6 di kalkulator.pajak.go.id (browser, CAPTCHA required)
2. PP 58/2023 lampiran TER tables (row-by-row vs tax-config.js terA/B/C)
3. JP BPJS Ketenagakerjaan wage cap 2025/2026 (current: 10,042,300 = 2024)
4. BPJS Kesehatan / KRIS status 2025/2026 (current: cap 12jt, rate 5%)

## Tools Backlog
- Tool 2: Karyawan vs Freelance / UMKM — not started
- Tool 3: Kalkulator PPh Final 0.5% UMKM — not started
