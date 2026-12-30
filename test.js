/**
 * Unit tests for tax calculation engine.
 * Run: node --experimental-vm-modules test.js
 * Or simply: node test.js (uses dynamic import)
 *
 * Test cases derived from PMK 168/2023 examples + manual calculation.
 * [!] Verify expected values against official DJP examples before deploy.
 */

import { simulasiTHP, grossUp } from './app.js';
import { TAX_CONFIG } from './tax-config.js';

let passed = 0, failed = 0;

function assert(label, actual, expected, tolerance = 1000) {
  const diff = Math.abs(actual - expected);
  if (diff <= tolerance) {
    passed++;
    console.log(`  PASS: ${label} = ${actual.toLocaleString('id-ID')} (expected ${expected.toLocaleString('id-ID')})`);
  } else {
    failed++;
    console.error(`  FAIL: ${label} = ${actual.toLocaleString('id-ID')} (expected ${expected.toLocaleString('id-ID')}, diff ${diff.toLocaleString('id-ID')})`);
  }
}

// === Test 1: Gaji 10jt, K/0 ===
console.log('\n--- Test 1: Gaji 10jt, K/0 (Kategori B) ---');
{
  const r = simulasiTHP({ gajiBruto: 10_000_000, ptkpStatus: 'K/0', jkkGroup: 0 });

  // BPJS employee: Kes 1% (100K) + JHT 2% (200K) + JP 1% (100.4K)
  assert('BPJS Kes karyawan', r.bpjs.employee.kes, 100_000);
  assert('JHT karyawan', r.bpjs.employee.jht, 200_000);
  // 10M < JP cap 10,042,300, so no cap: 10M * 1% = 100K
  assert('JP karyawan', r.bpjs.employee.jp, 100_000, 1);

  // Bruto TER = 10jt + JKK(0.24%=24K) + JKM(0.3%=30K) + BPJSKes employer(4%=400K) = 10,454,000
  assert('Bruto TER', r.brutoTER, 10_454_000, 1000);

  // K/0 = Kategori B. Bruto 10,454,000 -> between 9,200,001-10,750,000 -> TER 1.5%
  assert('TER rate', r.terRate * 10000, 150, 0); // 1.50% = 150 basis points

  // PPh monthly = 10,454,000 * 1.5% = 156,810
  assert('PPh 21 bulanan', r.pph21Monthly, 156_810, 1);

  // THP = 10,000,000 - 156,810 - 100,000 - 200,000 - 100,423 = 9,442,767
  assert('Take-Home Pay', r.takeHomePay, 9_442_767, 2000);

  // PTKP K/0 = 58,500,000
  assert('PTKP', r.ptkpAmount, 58_500_000, 0);

  console.log(`  PKP: ${r.pkp.toLocaleString('id-ID')}, PPh setahun: ${r.pph21Setahun.toLocaleString('id-ID')}`);
  console.log(`  PPh Desember: ${r.pph21Desember.toLocaleString('id-ID')}`);
}

// === Test 2: Gaji 5jt, TK/0 (di bawah threshold TER, PPh = 0) ===
console.log('\n--- Test 2: Gaji 5jt, TK/0 ---');
{
  const r = simulasiTHP({ gajiBruto: 5_000_000, ptkpStatus: 'TK/0', jkkGroup: 0 });

  // Bruto TER = 5jt + JKK(12K) + JKM(15K) + BPJSKes(200K) = 5,227,000
  // TK/0 Kategori A, threshold 0% = <= 5,400,000 -> TER 0%
  assert('TER rate (should be 0)', r.terRate * 10000, 0, 0);
  assert('PPh 21 bulanan', r.pph21Monthly, 0, 0);
  assert('Take-Home Pay', r.takeHomePay, 5_000_000 - r.totalEmployeeBPJS, 1);
}

// === Test 3: Gaji 20jt, TK/0 ===
console.log('\n--- Test 3: Gaji 20jt, TK/0 (Kategori A) ---');
{
  const r = simulasiTHP({ gajiBruto: 20_000_000, ptkpStatus: 'TK/0', jkkGroup: 0 });

  // Bruto TER = 20jt + JKK(48K) + JKM(60K) + BPJSKes(480K, capped at 12jt) = 20,588,000
  // TK/0 Kategori A, 19,750,001 - 24,150,000 -> TER 9%
  assert('TER rate', r.terRate * 10000, 900, 0);

  // BPJS Kes capped at 12jt salary
  assert('BPJS Kes karyawan (capped)', r.bpjs.employee.kes, 120_000);
  assert('BPJS Kes employer (capped)', r.bpjs.employer.kes, 480_000);

  // JP capped at wageCap
  assert('JP karyawan (capped)', r.bpjs.employee.jp, 100_423, 1);

  console.log(`  THP: ${r.takeHomePay.toLocaleString('id-ID')}`);
  console.log(`  PPh setahun: ${r.pph21Setahun.toLocaleString('id-ID')}, Des: ${r.pph21Desember.toLocaleString('id-ID')}`);
}

// === Test 4: Progressive tax brackets ===
console.log('\n--- Test 4: Progressive tax bracket verification ---');
{
  // PKP 60jt -> 60M * 5% = 3M
  const r1 = simulasiTHP({ gajiBruto: 15_000_000, ptkpStatus: 'TK/0', jkkGroup: 0 });
  // PKP should be around: (15M+employer BPJS)*12 - biayaJabatan - JHT - JP - PTKP(54M)
  console.log(`  Gaji 15jt TK/0: PKP=${r1.pkp.toLocaleString('id-ID')}, PPh=${r1.pph21Setahun.toLocaleString('id-ID')}`);
}

// === Test 5: Gross-up ===
console.log('\n--- Test 5: Gross-Up (target THP 8jt, K/0) ---');
{
  const r = grossUp(8_000_000, 'K/0', 0);
  // Gross-up should find a bruto that yields ~8M THP
  const diff = Math.abs(r.thpRataPerBulan - 8_000_000);
  assert('Gross-up THP accuracy', diff, 0, 5000);
  console.log(`  Gross needed: ${r.grossNeeded.toLocaleString('id-ID')}`);
  console.log(`  Actual THP: ${r.thpRataPerBulan.toLocaleString('id-ID')}`);
}

// === Test 6: Config sanity ===
console.log('\n--- Test 6: Config sanity checks ---');
{
  assert('PTKP TK/0', TAX_CONFIG.ptkp['TK/0'], 54_000_000, 0);
  assert('PTKP K/3', TAX_CONFIG.ptkp['K/3'], 72_000_000, 0);
  assert('TER A entries', TAX_CONFIG.terA.length, 44, 0);
  assert('TER B entries', TAX_CONFIG.terB.length, 39, 0);
  assert('TER C entries', TAX_CONFIG.terC.length, 40, 0);
  assert('TER A last rate', TAX_CONFIG.terA[TAX_CONFIG.terA.length - 1][1], 34, 0);
  assert('TER B last rate', TAX_CONFIG.terB[TAX_CONFIG.terB.length - 1][1], 33, 0);
  assert('TER C last rate', TAX_CONFIG.terC[TAX_CONFIG.terC.length - 1][1], 32, 0);

  // Verify TER tables are monotonically increasing
  let monotonic = true;
  for (const table of [TAX_CONFIG.terA, TAX_CONFIG.terB, TAX_CONFIG.terC]) {
    for (let i = 1; i < table.length; i++) {
      if (table[i][0] !== Infinity && table[i][0] <= table[i-1][0]) { monotonic = false; break; }
      if (table[i][1] < table[i-1][1]) { monotonic = false; break; }
    }
  }
  assert('TER tables monotonic', monotonic ? 1 : 0, 1, 0);
}

// === Summary ===
console.log(`\n${'='.repeat(40)}`);
console.log(`Results: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
