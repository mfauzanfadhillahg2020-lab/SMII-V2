export interface Personnel {
  id: string;
  nama: string;
  nip: string;
  pangkat: string; // e.g., Pembina Utama Madya (IV/d), Penata (III/c)
  jabatan: string; // e.g., Auditor Utama, Pengendali Teknis, Investigator Muda
  jabatanStruktural?: string; // e.g., Korwas Bidang Investigasi, Inspektur, etc.
  wilayahTugas: string; // Any of the 9 Papua Tengah regions
  sertifikasi: string[]; // e.g., ["CFE", "CFrA", "CGCAE"]
  status: 'Aktif' | 'Tugas Belajar' | 'Non-Aktif';
  email: string;
  telepon: string;
  jumlahKasus: number;
  gender: 'L' | 'P';
}

export interface RegionScore {
  regionId: string;
  regionName: string;
  score: number; // 0 - 100
  buktiDukung: string; // supporting document label
  status: 'Belum' | 'Sebagian' | 'Lengkap';
  catatan: string;
  tanggalUpdate: string;
}

export interface IEPKIndicator {
  id: number; // 1 to 12
  title: string;
  description: string;
  bobot: number; // weighting percentage, totals 100% across all 12
}

export interface IEPKScoreMap {
  [indicatorId: number]: {
    [regionId: string]: {
      score: number;
      buktiDukung: string;
      status: 'Belum' | 'Sebagian' | 'Lengkap';
      catatan: string;
      tanggalUpdate: string;
      gdriveLink?: string;
      anggaranDiklat?: string;
      anggaranPengawasan?: string;
    }
  }
}

export interface AppUser {
  id: string;
  username: string;
  password?: string;
  role: 'admin' | 'pemda';
  regionId?: string; // Optional, required when role is 'pemda'
}
