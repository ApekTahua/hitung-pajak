import { TAX_CONFIG as C } from './tax-config.js';

// === Calculation Engine (no DOM, Node-safe) ===

function getTerRate(bruto, ptkpStatus) {
  const kat = C.terKategori[ptkpStatus];
  const table = kat === 'A' ? C.terA : kat === 'B' ? C.terB : C.terC;
  for (const [cap, rate] of table) {
    if (bruto <= cap) return rate / 100;
  }
  return table[table.length - 1][1] / 100;
}

function calcBPJS(salary, jkkGroup = 0) {
  const kesBase = Math.min(salary, C.bpjsKes.wageCap);
  const jpBase = Math.min(salary, C.bpjsTK.jp.wageCap);
  const jkkRate = C.bpjsTK.jkk.groups[jkkGroup].rate;

  return {
    employer: {
      kes: Math.round(kesBase * C.bpjsKes.employerRate),
      jht: Math.round(salary * C.bpjsTK.jht.employerRate),
      jp:  Math.round(jpBase * C.bpjsTK.jp.employerRate),
      jkk: Math.round(salary * jkkRate),
      jkm: Math.round(salary * C.bpjsTK.jkm.employerRate),
    },
    employee: {
      kes: Math.round(kesBase * C.bpjsKes.employeeRate),
      jht: Math.round(salary * C.bpjsTK.jht.employeeRate),
      jp:  Math.round(jpBase * C.bpjsTK.jp.employeeRate),
    },
  };
}

function calcPPhProgressive(pkp) {
  if (pkp <= 0) return 0;
  let tax = 0, prev = 0;
  for (const { upper, rate } of C.pphBrackets) {
    const taxable = Math.min(pkp, upper) - prev;
    if (taxable <= 0) break;
    tax += taxable * rate;
    prev = upper;
  }
  return Math.round(tax);
}

export function simulasiTHP(opts) {
  const { gajiBruto, ptkpStatus, jkkGroup = 0, bulanTHR = false, jumlahTHR = 0 } = opts;

  const bpjs = calcBPJS(gajiBruto, jkkGroup);
  const totalEmployerBPJS = Object.values(bpjs.employer).reduce((a, b) => a + b, 0);
  const totalEmployeeBPJS = Object.values(bpjs.employee).reduce((a, b) => a + b, 0);

  const brutoTER = gajiBruto + bpjs.employer.jkk + bpjs.employer.jkm + bpjs.employer.kes;
  const brutoBulanIni = bulanTHR ? brutoTER + jumlahTHR : brutoTER;

  const terRate = getTerRate(brutoBulanIni, ptkpStatus);
  const pph21Monthly = Math.round(brutoBulanIni * terRate);

  const brutoRegularPerBulan = brutoTER;
  const brutoSetahun = brutoRegularPerBulan * 12 + jumlahTHR;

  const biayaJabatan = Math.min(brutoSetahun * C.biayaJabatan.rate, C.biayaJabatan.maxPerYear);
  const iuranJHTSetahun = bpjs.employee.jht * 12;
  const iuranJPSetahun = bpjs.employee.jp * 12;

  const neto = brutoSetahun - biayaJabatan - iuranJHTSetahun - iuranJPSetahun;
  const ptkpAmount = C.ptkp[ptkpStatus];
  const pkp = Math.max(0, Math.floor(neto - ptkpAmount));
  const pkpRounded = Math.floor(pkp / 1000) * 1000;
  const pph21Setahun = calcPPhProgressive(pkpRounded);

  const terRegular = getTerRate(brutoRegularPerBulan, ptkpStatus);
  const pph21RegularPerBulan = Math.round(brutoRegularPerBulan * terRegular);

  let pph21BulanTHR = 0;
  if (jumlahTHR > 0) {
    const brutoWithTHR = brutoRegularPerBulan + jumlahTHR;
    pph21BulanTHR = Math.round(brutoWithTHR * getTerRate(brutoWithTHR, ptkpStatus));
  }

  const totalPPhJanNovWithTHR = pph21RegularPerBulan * (jumlahTHR > 0 ? 10 : 11) + pph21BulanTHR;
  const pph21Desember = Math.max(0, pph21Setahun - totalPPhJanNovWithTHR);

  const thp = gajiBruto - pph21Monthly - totalEmployeeBPJS + (bulanTHR ? jumlahTHR : 0);

  return {
    gajiBruto, ptkpStatus, bpjs, totalEmployerBPJS, totalEmployeeBPJS,
    brutoTER: brutoBulanIni, terRate, pph21Monthly, takeHomePay: thp,
    brutoSetahun, biayaJabatan: Math.round(biayaJabatan),
    iuranJHTSetahun, iuranJPSetahun, netoSetahun: Math.round(neto),
    ptkpAmount, pkp: pkpRounded, pph21Setahun,
    pph21RegularPerBulan, pph21Desember,
    pph21RataPerBulan: Math.round(pph21Setahun / 12),
    thpRataPerBulan: Math.round(gajiBruto - (pph21Setahun / 12) - totalEmployeeBPJS),
  };
}

export function grossUp(desiredNet, ptkpStatus, jkkGroup = 0) {
  let lo = desiredNet, hi = desiredNet * 2;
  for (let i = 0; i < 50; i++) {
    const mid = Math.round((lo + hi) / 2);
    const net = simulasiTHP({ gajiBruto: mid, ptkpStatus, jkkGroup }).thpRataPerBulan;
    if (Math.abs(net - desiredNet) < 1000) return { grossNeeded: mid, ...simulasiTHP({ gajiBruto: mid, ptkpStatus, jkkGroup }) };
    if (net < desiredNet) lo = mid; else hi = mid;
  }
  const final = Math.round((lo + hi) / 2);
  return { grossNeeded: final, ...simulasiTHP({ gajiBruto: final, ptkpStatus, jkkGroup }) };
}
