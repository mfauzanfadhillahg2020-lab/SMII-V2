export interface LevelInfo {
  level: number;
  label: string;
  kategori: 'Bersih' | 'Berubah' | 'Bekerja' | 'Belajar' | 'Buruk';
  color: string;
  badgeColor: string;
  description: string;
}

export const getLevelInfoByScore = (score: number): LevelInfo => {
  if (score >= 4.50) {
    return {
      level: 5,
      label: 'Level 5 (Bersih)',
      kategori: 'Bersih',
      color: 'text-emerald-400',
      badgeColor: 'text-emerald-400 bg-emerald-950/40 border-emerald-900/60',
      description: 'Risiko korupsi terkelola efektif dengan budaya antikorupsi kuat dan berdampak nyata kepada kualitas birokrasi dan pelayanan publik'
    };
  }
  if (score >= 4.00) {
    return {
      level: 4,
      label: 'Level 4 (Berubah)',
      kategori: 'Berubah',
      color: 'text-sky-400',
      badgeColor: 'text-sky-400 bg-sky-950/40 border-sky-900/60',
      description: 'Risiko korupsi terkelola baik dengan SOP cegah-deteksi-respons berjalan konsisten dan telah membawa perubahan, yaitu budaya etis, kepedulian pegawai, dan integritas yang semakin tinggi'
    };
  }
  if (score >= 3.00) {
    return {
      level: 3,
      label: 'Level 3 (Bekerja)',
      kategori: 'Bekerja',
      color: 'text-[#C29E5E]',
      badgeColor: 'text-[#C29E5E] bg-[#C29E5E15] border-[#C29E5E30]',
      description: 'Risiko korupsi telah cukup terkelola dengan kebijakan dan prosedur cegah-deteksi-respons sudah berjalan, menjangkau seluruh kegiatan utama, cukup konsisten, termasuk adanya peningkatan partisipasi pegawai dalam sistem pencegahan dan deteksi korupsi'
    };
  }
  if (score >= 2.00) {
    return {
      level: 2,
      label: 'Level 2 (Belajar)',
      kategori: 'Belajar',
      color: 'text-amber-400',
      badgeColor: 'text-amber-500 bg-amber-950/30 border-amber-900/40',
      description: 'Risiko korupsi mulai terkelola dengan adanya kebijakan dan struktur, tetapi kegiatan-kegiatan cegah-deteksi-respons masih terbatas, parsial, dan kurang konsisten, serta masih cenderung seremonial dengan masih cukup banyak pembiaran terjadi'
    };
  }
  return {
    level: 1,
    label: 'Level 1 (Buruk)',
    kategori: 'Buruk',
    color: 'text-rose-400',
    badgeColor: 'text-rose-400 bg-rose-950/40 border-rose-900/60',
    description: 'Pengelolaan risiko korupsi cenderung diabaikan dengan banyaknya pembiaran (perilaku koruptif dianggap normal)'
  };
};

export const getStatusByScore = (score: number): 'Belum' | 'Sebagian' | 'Lengkap' => {
  if (score >= 4.00) return 'Lengkap';
  if (score >= 2.50) return 'Sebagian';
  return 'Belum';
};
