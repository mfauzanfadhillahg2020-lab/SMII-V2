import { Personnel, IEPKIndicator, IEPKScoreMap } from '../types';
import { getStatusByScore } from '../utils/leveling';

export const REGIONS = [
  { id: 'papua-tengah', name: 'Provinsi Papua Tengah' },
  { id: 'paniai', name: 'Kabupaten Paniai' },
  { id: 'mimika', name: 'Kabupaten Mimika' },
  { id: 'nabire', name: 'Kabupaten Nabire' },
  { id: 'dogiyai', name: 'Kabupaten Dogiyai' },
  { id: 'deiyai', name: 'Kabupaten Deiyai' },
  { id: 'intan-jaya', name: 'Kabupaten Intan Jaya' },
  { id: 'puncak', name: 'Kabupaten Puncak' },
  { id: 'puncak-jaya', name: 'Kabupaten Puncak Jaya' },
];

export const INDICATORS: IEPKIndicator[] = [
  {
    id: 1,
    title: 'Kebijakan Antikorupsi',
    description: 'Ketersediaan regulasi antikorupsi, komitmen formal pimpinan daerah, serta sosialisasi kebijakan pencegahan korupsi secara berkala.',
    bobot: 9.60,
  },
  {
    id: 2,
    title: 'Seperangkat Sistem Antikorupsi',
    description: 'Keberadaan instrumen, panduan, dan komite pengawas khusus pencegahan korupsi di lingkungan pemerintahan.',
    bobot: 7.20,
  },
  {
    id: 3,
    title: 'Dukungan Sumber Daya',
    description: 'Ketersediaan kecukupan anggaran pengawasan, sarana pengawasan, serta rasio jumlah investigator terhadap kerawanan kasus.',
    bobot: 7.20,
  },
  {
    id: 4,
    title: 'Power (Kuasa & Wewenang)',
    description: 'Independensi kelembagaan pengawasan, kewenangan melakukan pemeriksaan, audit kepatuhan, dan akses data tanpa intervensi.',
    bobot: 14.40,
  },
  {
    id: 5,
    title: 'Pembelajaran Antikorupsi',
    description: 'Pelaksanaan sosialisasi pencegahan, diklat integritas, bimbingan teknis antikorupsi bagi dinas maupun masyarakat sipil.',
    bobot: 9.60,
  },
  {
    id: 6,
    title: 'Asesmen dan Mitigasi Risiko Korupsi',
    description: 'Pemetaan berkala area rawan gratifikasi, penyuapan, benturan kepentingan, serta efektivitas mitigasi risiko korupsi.',
    bobot: 9.00,
  },
  {
    id: 7,
    title: 'Saluran Pelaporan Internal yang Efektif dan Kredibel',
    description: 'Whistleblowing System (WBS) yang aman, jaminan kerahasiaan identitas pelapor, serta jaminan perlindungan pelapor.',
    bobot: 3.60,
  },
  {
    id: 8,
    title: 'Kepemimpinan Etis',
    description: 'Role model atau ketauladanan pimpinan secara moral, ketepatan penyusunan dan kepatuhan pelaporan LHKPN/LHKASN.',
    bobot: 9.00,
  },
  {
    id: 9,
    title: 'Integritas Organisasional',
    description: 'Penerapan pakta integritas, kepatuhan pelaporan gratifikasi, dan tata kelola penanganan benturan kepentingan.',
    bobot: 7.20,
  },
  {
    id: 10,
    title: 'Iklim Etis Prinsip',
    description: 'Lingkungan kerja yang mengedepankan kepatuhan aturan hukum, keadilan organisasi, nilai integritas, dan kode etik profesi.',
    bobot: 7.20,
  },
  {
    id: 11,
    title: 'Investigasi',
    description: 'Pelaksanaan audit investigatif yang objektif, audit investigatif lanjut, auditor bersertifikasi forensik, dan sinergi APH.',
    bobot: 8.00,
  },
  {
    id: 12,
    title: 'Tindakan Korektif',
    description: 'Tindak lanjut rekomendasi hasil pemeriksaan, kepatuhan pembayaran ganti rugi, serta pemberian sanksi disiplin bagi pelanggar.',
    bobot: 8.00,
  },
];

export const INITIAL_PERSONNEL: Personnel[] = [
  {
    id: 'pers-1',
    nama: 'Yohanes Dogopia, S.Sos., M.AP.',
    nip: '197904122005011003',
    pangkat: 'Pembina Utama Muda (IV/c)',
    jabatan: 'Auditor Ahli Madya',
    jabatanStruktural: 'Korwas Bidang Investigasi',
    wilayahTugas: 'Provinsi Papua Tengah',
    sertifikasi: ['APIP', 'CFE', 'CFrA'],
    status: 'Aktif',
    email: 'yohanes.dogopia@papuatengah.go.id',
    telepon: '0811-4922-3011',
    jumlahKasus: 14,
    gender: 'L',
  },
  {
    id: 'pers-2',
    nama: 'Marta Gobay, S.E., Ak.',
    nip: '198509182010032002',
    pangkat: 'Pembina (IV/a)',
    jabatan: 'Auditor Ahli Madya',
    jabatanStruktural: 'Inspektur',
    wilayahTugas: 'Kabupaten Nabire',
    sertifikasi: ['CFE', 'CGCAE', 'APIP'],
    status: 'Aktif',
    email: 'marta.gobay@nabirekab.go.id',
    telepon: '0812-4011-8822',
    jumlahKasus: 19,
    gender: 'P',
  },
  {
    id: 'pers-3',
    nama: 'Fransiskus Tekege, S.H.',
    nip: '198811052014021001',
    pangkat: 'Penata (III/c)',
    jabatan: 'Auditor Ahli Muda',
    jabatanStruktural: 'Ketua Tim',
    wilayahTugas: 'Kabupaten Paniai',
    sertifikasi: ['CFrA', 'APIP'],
    status: 'Aktif',
    email: 'frans.tekege@paniaikab.go.id',
    telepon: '0821-9921-4455',
    jumlahKasus: 8,
    gender: 'L',
  },
  {
    id: 'pers-4',
    nama: 'Albertina Mote, S.E., M.Si.',
    nip: '198207152008012015',
    pangkat: 'Pembina Tingkat I (IV/b)',
    jabatan: 'Auditor Ahli Madya',
    jabatanStruktural: 'Irban 1',
    wilayahTugas: 'Kabupaten Mimika',
    sertifikasi: ['CFE', 'APIP', 'CRGP'],
    status: 'Aktif',
    email: 'albertina.mote@mimikakab.go.id',
    telepon: '0813-8821-9002',
    jumlahKasus: 23,
    gender: 'P',
  },
  {
    id: 'pers-5',
    nama: 'Yulianus Adii, S.IP.',
    nip: '199201302018041004',
    pangkat: 'Penata Muda Tingkat I (III/b)',
    jabatan: 'Auditor Ahli Pertama',
    jabatanStruktural: 'Anggota Tim',
    wilayahTugas: 'Kabupaten Dogiyai',
    sertifikasi: ['APIP'],
    status: 'Aktif',
    email: 'yulianus.adii@dogiyaikab.go.id',
    telepon: '0812-4009-7711',
    jumlahKasus: 5,
    gender: 'L',
  },
  {
    id: 'pers-6',
    nama: 'Zainal Abidin, S.E.',
    nip: '199003252015031002',
    pangkat: 'Penata (III/c)',
    jabatan: 'Auditor Ahli Muda',
    jabatanStruktural: 'Irban 2',
    wilayahTugas: 'Kabupaten Deiyai',
    sertifikasi: ['CFrA', 'APIP'],
    status: 'Aktif',
    email: 'zainal.abidin@deiyaikab.go.id',
    telepon: '0813-4401-2299',
    jumlahKasus: 11,
    gender: 'L',
  },
  {
    id: 'pers-7',
    nama: 'Nixon Songgonau, S.T.',
    nip: '198710102012041003',
    pangkat: 'Penata Tingkat I (III/d)',
    jabatan: 'Auditor Ahli Muda',
    jabatanStruktural: 'Anggota Tim',
    wilayahTugas: 'Kabupaten Intan Jaya',
    sertifikasi: ['APIP'],
    status: 'Tugas Belajar',
    email: 'nixon.songgonau@intanjayakab.go.id',
    telepon: '0822-4809-5566',
    jumlahKasus: 3,
    gender: 'L',
  },
  {
    id: 'pers-8',
    nama: 'Eunike Alom, S.Ak.',
    nip: '199405022020012003',
    pangkat: 'Penata Muda (III/a)',
    jabatan: 'Auditor Ahli Pertama',
    jabatanStruktural: 'Anggota Tim',
    wilayahTugas: 'Kabupaten Puncak',
    sertifikasi: ['APIP'],
    status: 'Aktif',
    email: 'eunike.alom@puncakkab.go.id',
    telepon: '0811-9022-4411',
    jumlahKasus: 4,
    gender: 'P',
  },
  {
    id: 'pers-9',
    nama: 'Semuel Wonda, S.H., M.H.',
    nip: '198402282009031003',
    pangkat: 'Pembina (IV/a)',
    jabatan: 'Auditor Ahli Madya',
    jabatanStruktural: 'Irbansus',
    wilayahTugas: 'Kabupaten Puncak Jaya',
    sertifikasi: ['CFE', 'APIP'],
    status: 'Aktif',
    email: 'semuel.wonda@puncakjayakab.go.id',
    telepon: '0811-3311-6655',
    jumlahKasus: 15,
    gender: 'L',
  }
];

// Helper functions to generate realistic leveling scores (scale 1.00 to 5.00)
// Mimika: High status (Level 4 - Berubah)
// Nabire: High status (Level 4 - Berubah)
// Papua Tengah: Moderate High (Level 4 - Berubah)
// Paniai: Moderate (Level 3 - Bekerja)
// Deiyai: Moderate (Level 3 - Bekerja)
// Dogiyai: Moderate-low (Level 3 - Bekerja)
// Puncak Jaya: Moderate-low (Level 2 - Belajar)
// Puncak: Low (Level 2 - Belajar)
// Intan Jaya: Low (Level 2 - Belajar)
const getBaseScore = (regionId: string, indicatorId: number): number => {
  const baseScores: { [key: string]: number } = {
    'papua-tengah': 78,
    'mimika': 82,
    'nabire': 80,
    'paniai': 62,
    'deiyai': 58,
    'dogiyai': 52,
    'puncak-jaya': 48,
    'puncak': 43,
    'intan-jaya': 35,
  };

  const base = baseScores[regionId] || 50;
  // Introduce variance based on indicatorId
  const variance = Math.sin((indicatorId * 7) + (regionId.length * 3)) * 12;
  const percentageScore = Math.min(100, Math.max(0, Math.round(base + variance)));
  
  // Convert percentage (0-100) to leveling score (1.00 - 5.00)
  // formula: 1.00 + (percentageScore * 4.00 / 100)
  const levelingScore = 1.00 + (percentageScore * 4.00) / 100.0;
  return parseFloat(levelingScore.toFixed(2));
};

const getBuktiDukung = (regionId: string, indicatorId: number): string => {
  const documents: { [indicator: number]: string[] } = {
    1: ['SK Pergub/Perbup Rencana Aksi Pencegahan Korupsi', 'Dokumen Pakta Integritas Pemerintah Daerah', 'Berita Acara Sosialisasi Regulasi Antikorupsi'],
    2: ['Pedoman Operasional Penanganan Pelanggaran (SOP)', 'SK Pembentukan Tim Satgas Pencegahan Korupsi', 'Sistem Pengendalian Intern Pemerintah (SPIP) Level 3'],
    3: ['DPA Badan Kepegawaian & Inspektorat Daerah', 'RKP Anggaran Operasional Khusus Investigasi', 'Daftar Sarana Pengawasan & Perangkat Digital Forensik'],
    4: ['Piagam Pengawasan Intern (Internal Audit Charter)', 'Perbup terkait Independensi APIP', 'SK Akses Sistem Informasi Keuangan Daerah Secara Penuh'],
    5: ['Program Kerja Pengawasan Tahunan (PKPT) Edukasi', 'Sertifikat Pelatihan Diklat Integritas Aparatur', 'Laporan Sosialisasi Kampanye Antikorupsi'],
    6: ['Dokumen Piagam/Register Risiko Korupsi Perangkat Daerah', 'Laporan Hasil Asesmen Mandiri Risiko Korupsi', 'Surat Edaran Tindakan Mitigasi Risiko Sektor Pengadaan'],
    7: ['Portal Online Whistleblowing System Pemda', 'SOP Perlindungan Pelapor Pelanggaran', 'Laporan Pengaduan Masyarakat dan Progress Tindak Lanjut'],
    8: ['Tanda Terima LHKPN KPK RI Tingkat Kepatuhan 100%', 'Pakta Keteladanan Moral Pimpinan', 'Dokumen Kode Etik Kepala Daerah dan Pimpinan OPD'],
    9: ['SK Unit Pengendali Gratifikasi (UPG)', 'Buku Register Pelaporan Penerimaan Gratifikasi KPK', 'Surat Edaran Pembatasan Benturan Kepentingan'],
    10: ['Laporan Survei Penilaian Integritas (SPI) KPK', 'Sertifikat Kepatuhan Standar Pelayanan Publik Ombudsman', 'Dokumen Sosialisasi Kode Etik Pegawai Negeri Sipil'],
    11: ['Laporan Hasil Audit Investigatif Tahunan', 'SOP Penugasan Investigasi Cepat (Quick Response)', 'Sertifikat Forensik Auditor (CFrA/CFE) Terdaftar'],
    12: ['Laporan Pemantauan Tindak Lanjut Rekomendasi (BPK & APIP)', 'SK Sanksi Disiplin Kepegawaian Pelanggaran Integritas', 'Bukti Setor Pengembalian Kerugian Ke Kas Daerah'],
  };

  const docs = documents[indicatorId] || ['Dokumen Pendukung Administrasi'];
  const index = Math.abs(regionId.charCodeAt(0) + indicatorId) % docs.length;
  return docs[index];
};

const getCatatan = (regionId: string, indicatorId: number, score: number): string => {
  const regionName = REGIONS.find(r => r.id === regionId)?.name || 'Kedaerahan';
  if (score >= 4.00) {
    return `Kondisi pada ${regionName} sangat baik. Dokumen legal sudah diundangkan dan aplikasi pendukung aktif sepenuhnya. Perlu pemeliharaan berkala.`;
  }
  if (score >= 2.50) {
    return `Sebagian prasyarat di ${regionName} sudah terpenuhi, namun implementasi rutin atau pengisian berkas pendukung masih belum lengkap atau perlu diperbaharui.`;
  }
  return `Mitigasi dan perangkat pendukung belum optimal di ${regionName}. Diperlukan asistensi intensif dari APIP Provinsi Papua Tengah/KPK RI serta perhatian serius dari Bupati/Sekda selaku pimpinan daerah.`;
};

export const PAPUA_TENGAH_LINKS: { [indicatorId: number]: string } = {
  1: 'https://drive.google.com/drive/folders/10OKyUJYFYhEHNjU5cnQpiDjYBx-Aihvp?usp=drive_link',
  2: 'https://drive.google.com/drive/folders/1-z77EcfDa0BeUWnxIoE4i22l25f2kOoi?usp=drive_link',
  3: 'https://drive.google.com/drive/folders/1M0CiG8HY8xdmjiE3JckXDK1wGwm6gLMj?usp=drive_link',
  4: 'https://drive.google.com/drive/folders/16MwFnS-bWJEsLgA6TX1nO0gtjrkBM3ET?usp=drive_link',
  5: 'https://drive.google.com/drive/folders/1lL8AEawWMif_Ohv77yGbegQe6c79u6Dp?usp=drive_link',
  6: 'https://drive.google.com/drive/folders/1LFXn7oBu9aNnl6FZ-JXfRV8AWtfojIgG?usp=drive_link',
  7: 'https://drive.google.com/drive/folders/1yglU8t2BVpxuqTUe69JMWLLICfH7nSzj?usp=drive_link',
  8: 'https://drive.google.com/drive/folders/1Y6oBnKSqsNqpvNGSXMalrHUPHHY_aiS3?usp=drive_link',
  9: 'https://drive.google.com/drive/folders/1zcIHqsWWnQmtZH_mQ3O-3YdiAIEwUT3b?usp=drive_link',
  10: 'https://drive.google.com/drive/folders/1n5rQ0M2YGGbcqI_KyCjKNGh_x0DzPqHo?usp=drive_link',
  11: 'https://drive.google.com/drive/folders/1yx_JHZV9H5mp5awNTArQwVfrmb9HtWuJ?usp=drive_link',
  12: 'https://drive.google.com/drive/folders/1xrtrpw-LUYrdiXSLsQeXEcPabA1Y-QQj?usp=drive_link',
};

// Compile initial scores map
export const generateInitialScores = (): IEPKScoreMap => {
  const scoreMap: IEPKScoreMap = {};

  INDICATORS.forEach(ind => {
    scoreMap[ind.id] = {};
    REGIONS.forEach(reg => {
      let linkDefault = '';
      if (reg.id === 'papua-tengah') {
        linkDefault = PAPUA_TENGAH_LINKS[ind.id] || '';
      }

      scoreMap[ind.id][reg.id] = {
        score: 0,
        buktiDukung: 'Tidak ada dokumen yang dicantumkan',
        status: 'Belum',
        catatan: '',
        gdriveLink: linkDefault,
        anggaranDiklat: '',
        anggaranPengawasan: '',
        tanggalUpdate: '-',
      };
    });
  });

  return scoreMap;
};
