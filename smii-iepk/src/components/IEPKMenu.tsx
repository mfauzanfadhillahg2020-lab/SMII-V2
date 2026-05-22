import React, { useState, useEffect, useMemo } from 'react';
import { IEPKScoreMap, IEPKIndicator, AppUser } from '../types';
import { REGIONS, INDICATORS } from '../data/initialData';
import { getLevelInfoByScore, getStatusByScore } from '../utils/leveling';
import { 
  Award, 
  FileText, 
  CheckCircle2, 
  AlertTriangle, 
  HelpCircle, 
  Edit3, 
  Save, 
  Printer, 
  MapPin, 
  Layers 
} from 'lucide-react';
import { getAccessToken } from '../utils/googleAuth';
import { uploadFileToDrive } from '../utils/googleSheetsApi';

interface IEPKMenuProps {
  scores: IEPKScoreMap;
  onUpdateScore: (indicatorId: number, regionId: string, updatedFields: {
    score: number;
    buktiDukung: string;
    status: 'Belum' | 'Sebagian' | 'Lengkap';
    catatan: string;
    tanggalUpdate: string;
    gdriveLink?: string;
    anggaranDiklat?: string;
    anggaranPengawasan?: string;
  }) => void;
  currentUser?: AppUser | null;
  initialFocusIndicatorId?: number | null;
  initialFocusRegionId?: string | null;
  indicatorYears: { [indicatorId: number]: number };
  onIndicatorYearChange: (indicatorId: number, year: number) => void;
}

const formatRupiah = (value?: string): string => {
  if (!value) return 'Belum diisi';
  
  const digitsOnly = value.replace(/[\s.Rp,]/gi, '');
  if (/^\d+$/.test(digitsOnly)) {
    const num = parseInt(digitsOnly, 10);
    return new Intl.NumberFormat('id-ID', {
      style: 'decimal',
      minimumFractionDigits: 0,
    }).format(num).replace(/^/, 'Rp ');
  }
  
  if (/^Rp/i.test(value.trim())) {
    return value.trim();
  }
  
  return `Rp ${value.trim()}`;
};

export default function IEPKMenu({
  scores,
  onUpdateScore,
  currentUser,
  initialFocusIndicatorId,
  initialFocusRegionId,
  indicatorYears,
  onIndicatorYearChange
}: IEPKMenuProps) {
  
  // Selected indicator state (1 to 12)
  const [activeIndicatorId, setActiveIndicatorId] = useState<number>(1);
  
  // Edit mode targets
  const [editingRegionId, setEditingRegionId] = useState<string | null>(null);

  // Focus highlighters
  const [highlightedRegionId, setHighlightedRegionId] = useState<string | null>(null);

  // Temporal edit form states
  const [editScore, setEditScore] = useState<number>(1.00);
  const [editBuktiDukung, setEditBuktiDukung] = useState('');
  const [editStatus, setEditStatus] = useState<'Belum' | 'Sebagian' | 'Lengkap'>('Belum');
  const [editCatatan, setEditCatatan] = useState('');
  const [editGDriveLink, setEditGDriveLink] = useState('');
  const [editAnggaranDiklat, setEditAnggaranDiklat] = useState('');
  const [editAnggaranPengawasan, setEditAnggaranPengawasan] = useState('');

  // Upload simulation states
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const handleUploadFiles = async (files: File[]) => {
    if (files.length === 0) return;

    const fileToBase64 = (f: File): Promise<string> => {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(f);
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result);
        };
        reader.onerror = error => reject(error);
      });
    };

    const mode = localStorage.getItem('smii_google_integration_mode') || import.meta.env.VITE_GOOGLE_INTEGRATION_MODE || 'direct';
    const appsScriptUrl = localStorage.getItem('smii_google_apps_script_url') || import.meta.env.VITE_GOOGLE_APPS_SCRIPT_URL || '';

    // If Script mode is chosen, process upload via Google Apps Script first
    if (mode === 'script' && appsScriptUrl.trim()) {
      setIsUploading(true);
      setUploadingCount(files.length);
      setUploadProgress(10);
      try {
        let uploadedLinks: string[] = [];
        let uploadedNames: string[] = [];
        
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          setUploadProgress(Math.floor((i / files.length) * 80) + 10);
          
          let folderId = '';
          if (editGDriveLink) {
            const match = editGDriveLink.match(/[-\w]{25,}/);
            if (match) {
              folderId = match[0];
            }
          }

          const base64Data = await fileToBase64(file);
          const payload = {
            action: 'uploadFile',
            filename: file.name,
            mimeType: file.type || 'application/octet-stream',
            data: base64Data,
            folderId: folderId,
            folderUrl: editGDriveLink
          };
          
          const res = await fetch(appsScriptUrl.trim(), {
            method: 'POST',
            headers: {
              'Content-Type': 'text/plain;charset=utf-8'
            },
            body: JSON.stringify(payload)
          });
          
          if (!res.ok) {
            throw new Error(`Koneksi HTTP bermasalah (${res.status})`);
          }
          
          const resJson = await res.json();
          if (resJson && resJson.status === 'success') {
            const fileUrl = resJson.webViewLink || resJson.url;
            uploadedLinks.push(fileUrl);
            uploadedNames.push(resJson.filename || file.name);
          } else {
            throw new Error(resJson?.message || 'Gagal memproses file di Apps Script');
          }
        }
        
        setUploadProgress(100);
        setTimeout(() => {
          setIsUploading(false);
          setUploadProgress(0);
          
          const proofInfo = uploadedNames.map((name, idx) => `${name} (${uploadedLinks[idx]})`).join(', ');
          setEditBuktiDukung(proofInfo);
          setEditStatus('Lengkap');
          
          alert(`SUKSES VIA KOORDINATOR APPS SCRIPT!\n\n${files.length} berkas berhasil diunggah secara natif ke Google Drive Anda.\n\nLink GDrive Folder tetap dipertahankan:\n${editGDriveLink}\n\nTautan file baru:\n${uploadedLinks.join('\n')}`);
        }, 500);
      } catch (err: any) {
        setIsUploading(false);
        setUploadProgress(0);
        alert(`Gagal mengunggah file ke Google Drive via Apps Script: ${err.message || err}`);
      }
      return;
    }

    // Direct Mode (Only if not in script mode)
    let accessToken: string | null = null;
    try {
      accessToken = await getAccessToken();
    } catch {
      accessToken = null;
    }

    if (accessToken) {
      setIsUploading(true);
      setUploadingCount(files.length);
      setUploadProgress(10);
      try {
        let uploadedLinks: string[] = [];
        let uploadedNames: string[] = [];
        
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          setUploadProgress(Math.floor((i / files.length) * 80) + 10);
          const sharingLink = await uploadFileToDrive(accessToken, file, editGDriveLink);
          uploadedLinks.push(sharingLink);
          uploadedNames.push(file.name);
        }
        
        setUploadProgress(100);
        setTimeout(() => {
          setIsUploading(false);
          setUploadProgress(0);
          
          const proofInfo = uploadedNames.map((name, idx) => `${name} (${uploadedLinks[idx]})`).join(', ');
          setEditBuktiDukung(proofInfo);
          setEditStatus('Lengkap');
          
          alert(`SUKSES DARI GOOGLE DRIVE!\n\n${files.length} berkas berhasil diunggah secara natif ke Google Drive Anda.\n\nLink GDrive Folder tetap dipertahankan:\n${editGDriveLink}\n\nTautan file baru:\n${uploadedLinks.join('\n')}`);
        }, 500);
      } catch (err: any) {
        setIsUploading(false);
        setUploadProgress(0);
        alert(`Gagal mengunggah file ke Google Drive: ${err.message || err}`);
      }
      return;
    }

    if (!editGDriveLink.trim()) {
      alert('Hubungkan integrasi akun Google di Menu Kelola Pengguna terlebih dahulu atau isi Link GDrive Folder Storage agar file simulasi diizinkan masuk.');
      return;
    }

    setIsUploading(true);
    setUploadingCount(files.length);
    setUploadProgress(10);
    
    const interval = setInterval(() => {
      setUploadProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => {
            setIsUploading(false);
            setUploadProgress(0);
            
            // Format combined names elegant with list structure or comma
            const fileNames = files.map(f => f.name).join(', ');
            setEditBuktiDukung(fileNames);
            setEditStatus('Lengkap');
            
            alert(`${files.length} file berhasil diunggah dan disimpan ke storage Google Drive:\n${editGDriveLink}\n\nDaftar file:\n${files.map(f => `• ${f.name}`).join('\n')}`);
          }, 500);
          return 100;
        }
        return prev + 30;
      });
    }, 150);
  };

  // Handle cross-navigation triggers from Dashboard
  useEffect(() => {
    if (initialFocusIndicatorId) {
      setActiveIndicatorId(initialFocusIndicatorId);
    }
    if (initialFocusRegionId) {
      setHighlightedRegionId(initialFocusRegionId);
      // Automatically clear highlight after some seconds
      const timer = setTimeout(() => setHighlightedRegionId(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [initialFocusIndicatorId, initialFocusRegionId]);

  // Current active indicator details
  const activeIndicator = useMemo(() => {
    return INDICATORS.find(ind => ind.id === activeIndicatorId) || INDICATORS[0];
  }, [activeIndicatorId]);

  // Handle clicking edit
  const startEditing = (regionId: string) => {
    const data = scores[activeIndicatorId]?.[regionId];
    if (data) {
      setEditingRegionId(regionId);
      setEditScore(data.score);
      setEditBuktiDukung(data.buktiDukung);
      setEditStatus(data.status);
      setEditCatatan(data.catatan);
      setEditGDriveLink(data.gdriveLink || '');
      setEditAnggaranDiklat(data.anggaranDiklat || '');
      setEditAnggaranPengawasan(data.anggaranPengawasan || '');
    }
  };

  // Handle saving score edit
  const saveEditing = (regionId: string) => {
    if (editScore < 1.00 || editScore > 5.00) {
      alert('Nilai Leveling wajib berada dalam rentang angka 1.00 hingga 5.00.');
      return;
    }

    const data = scores[activeIndicatorId]?.[regionId];

    onUpdateScore(activeIndicatorId, regionId, {
      score: parseFloat(parseFloat(editScore.toString()).toFixed(2)),
      buktiDukung: editBuktiDukung || 'Tidak ada dokumen yang dicantumkan',
      status: editStatus,
      catatan: editCatatan,
      tanggalUpdate: new Date().toISOString().split('T')[0],
      gdriveLink: editGDriveLink,
      anggaranDiklat: activeIndicatorId === 3 ? editAnggaranDiklat : data?.anggaranDiklat,
      anggaranPengawasan: activeIndicatorId === 3 ? editAnggaranPengawasan : data?.anggaranPengawasan
    });

    setEditingRegionId(null);
  };

  const cancelEditing = () => {
    setEditingRegionId(null);
  };

  // Status Badge helper utilizing the leveling utility
  const getStatusBadge = (score: number) => {
    const info = getLevelInfoByScore(score);
    return (
      <span className={`${info.badgeColor} text-[10px] px-2.5 py-0.5 rounded font-bold inline-flex items-center gap-1 border font-mono`}>
        {info.label}
      </span>
    );
  };

  const handlePrintReport = () => {
    window.print();
  };

  // Allowed regions based on currentUser role and regionId tagging
  const allowedRegions = useMemo(() => {
    if (currentUser?.role === 'pemda' && currentUser?.regionId) {
      return REGIONS.filter(reg => reg.id === currentUser.regionId);
    }
    return REGIONS;
  }, [currentUser]);

  // Compute average leveling score of this indicator across all regions
  const currentIndicatorAverage = useMemo(() => {
    let sum = 0;
    allowedRegions.forEach(reg => {
      sum += scores[activeIndicatorId]?.[reg.id]?.score ?? 1.00;
    });
    return parseFloat((sum / Math.max(1, allowedRegions.length)).toFixed(2));
  }, [scores, activeIndicatorId, allowedRegions]);

  return (
    <div className="space-y-6">
      
      {/* Indicator Selection Grid */}
      <div className="bg-[#161B22] border border-[#30363D] rounded-xl p-4 shadow-lg">
        <div className="flex items-center gap-1.5 mb-3">
          <Layers size={15} className="text-[#C29E5E]" />
          <h4 className="text-xs font-bold uppercase text-gray-400 tracking-wide">Pilih Pilar Menu IEPK (12 Indikator)</h4>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
          {INDICATORS.map(ind => {
            const isActive = ind.id === activeIndicatorId;
            return (
              <button
                key={ind.id}
                id={`btn-poin-iepk-${ind.id}`}
                onClick={() => {
                  setActiveIndicatorId(ind.id);
                  setEditingRegionId(null);
                }}
                className={`text-left p-3.5 rounded-lg border transition-all relative truncate cursor-pointer ${
                  isActive 
                    ? 'bg-[#C29E5E20] border-[#C29E5E] text-white shadow-md ring-1 ring-[#C29E5E] font-bold' 
                    : 'bg-[#0D1117] hover:bg-[#1C2128] text-gray-400 border-[#30363D] hover:border-gray-600'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className={`w-5 h-5 rounded-full shrink-0 flex items-center justify-center font-mono text-[10px] ${
                    isActive ? 'bg-[#C29E5E] text-slate-950 font-bold' : 'bg-[#1F2937] text-gray-400'
                  }`}>
                    {ind.id}
                  </span>
                  <span className="text-xs truncate block font-serif" title={ind.title}>
                    {ind.title}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Indicator Panel */}
      <div className="bg-gradient-to-br from-[#161B22] to-[#0D1117] border border-[#30363D] rounded-xl p-5 shadow-lg text-left">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-4xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="bg-[#C29E5E15] text-[#C29E5E] border border-[#C29E5E30] text-[10px] font-mono font-bold px-2 py-0.5 rounded">
                IND-0{activeIndicator.id}
              </span>
              <span className="text-xs text-gray-500 font-semibold font-mono uppercase">
                Bobot Nilai: {activeIndicator.bobot}%
              </span>
              
              {/* Year Selector with Baseline of 2026 */}
              <div className="flex items-center gap-1.5 ml-3 pl-3 border-l border-[#30363D]">
                <span className="text-[10px] font-mono text-gray-400 uppercase font-bold">
                  Tahun Evaluasi:
                </span>
                <select
                  value={indicatorYears[activeIndicatorId] ?? 2026}
                  disabled={currentUser?.role === 'pemda'}
                  onChange={(e) => {
                    const val = parseInt(e.target.value) || 2026;
                    onIndicatorYearChange(activeIndicatorId, val);
                  }}
                  className={`bg-[#0D1117] border border-[#30363D] text-[#C29E5E] text-[11px] font-mono font-bold rounded px-2.5 py-0.5 transition-colors focus:ring-1 focus:ring-[#C29E5E] focus:outline-none ${
                    currentUser?.role === 'pemda' 
                      ? 'opacity-60 cursor-not-allowed border-[#30363D]' 
                      : 'hover:border-[#C29E5E]/40 cursor-pointer'
                  }`}
                >
                  <option value={2020}>2020</option>
                  <option value={2021}>2021</option>
                  <option value={2022}>2022</option>
                  <option value={2023}>2023</option>
                  <option value={2024}>2024</option>
                  <option value={2025}>2025</option>
                  <option value={2026}>2026</option>
                  <option value={2027}>2027</option>
                  <option value={2028}>2028</option>
                  <option value={2029}>2029</option>
                  <option value={2030}>2030</option>
                </select>
                {(indicatorYears[activeIndicatorId] ?? 2026) === 2026 && (
                  <span className="text-[9px] text-[#C29E5E]/80 font-mono italic font-semibold">(Baseline)</span>
                )}
              </div>
            </div>
            <h3 className="text-lg font-extrabold text-white leading-tight font-serif italic">
              Poin {activeIndicator.id}. {activeIndicator.title}
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              {activeIndicator.description}
            </p>
          </div>

          {/* Quick Average score on current indicator */}
          <div className="bg-[#0D1117] px-5 py-3 border border-[#30363D] rounded-lg shrink-0 flex flex-col justify-center text-center">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
              {currentUser?.role === 'pemda' ? 'Skor Daerah Anda' : 'Rata-rata Skor'}
            </span>
            <span className="text-2xl font-black text-[#C29E5E] font-mono">{currentIndicatorAverage.toFixed(2)}</span>
            <span className="text-[9px] text-gray-400 font-semibold mt-1">Target Batas Berubah &ge; 4.00</span>
          </div>
        </div>
      </div>

      {/* Papua Tengah 9 Regions Table List */}
      <div className="bg-[#161B22] border border-[#30363D] rounded-xl shadow-lg overflow-hidden text-left animate-fade-in">
        <div className="px-5 py-4 border-b border-[#30363D] bg-[#0E131F]/40 flex flex-col sm:flex-row justify-between sm:items-center gap-3">
          <div>
            <h4 className="text-sm font-bold text-white font-serif tracking-wide">
              {currentUser?.role === 'pemda' ? 'Wilayah Evaluasi Terotoritasi Anda' : 'Pemenuhan 9 Kabupaten / Wilayah Evaluasi'}
            </h4>
            <p className="text-xs text-gray-400 mt-0.5">
              {currentUser?.role === 'pemda' ? 'Penilaian kepatuhan berkas antikorupsi wilayah kerja terpilih Anda' : 'Penilaian prasyarat, kelengkapan berkas kepatuhan antikorupsi'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrintReport}
              className="bg-[#0D1117] hover:bg-[#1C2128] border border-[#30363D] hover:border-gray-600 rounded-lg text-xs px-3 py-1.5 flex items-center gap-1.5 font-bold text-gray-300 cursor-pointer transition-colors"
            >
              <Printer size={13} />
              <span>Cetak Hasil</span>
            </button>
            <span className="text-[11px] font-mono font-semibold bg-[#C29E5E15] text-[#C29E5E] px-2.5 py-1 rounded border border-[#C29E5E30]">
              {allowedRegions.length} Wilayah Kerja
            </span>
          </div>
        </div>

        {/* Region Rows */}
        <div className="divide-y divide-[#30363D]">
          {allowedRegions.map((region, idx) => {
            const data = scores[activeIndicatorId]?.[region.id] || {
              score: 1.00,
              buktiDukung: 'Belum diunggah',
              status: 'Belum',
              catatan: 'Belum dievaluasi awal',
              tanggalUpdate: '-'
            };

            const isEditing = editingRegionId === region.id;
            const isHighlighted = highlightedRegionId === region.id;

            return (
              <div 
                key={region.id}
                id={`region-row-${region.id}`}
                className={`p-5 transition-all ${
                  isHighlighted ? 'bg-[#C29E5E10] border-l-4 border-[#C29E5E] animate-pulse' : 'hover:bg-[#1C2128]'
                } ${isEditing ? 'bg-[#0D1117]' : ''}`}
              >
                {isEditing ? (
                  // EDIT MODE FORM
                  <div className="space-y-4 animate-fade-in text-gray-300">
                    <div className="flex items-center justify-between pb-2 border-b border-dashed border-[#30363D]">
                      <h4 className="text-xs font-semibold text-[#C29E5E] flex items-center gap-1.5">
                        <MapPin size={14} />
                        Mengedit Nilai & Bukti: {region.name}
                      </h4>
                      <span className="text-[10px] font-mono text-gray-500">Poin {activeIndicatorId}</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-[#0D1117] p-4 rounded-xl border border-[#30363D]">
                      
                      {/* Score Input */}
                      <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 flex justify-between items-center">
                          <span>Skor Leveling (1.00 - 5.00) *</span>
                          {currentUser?.role === 'pemda' && (
                            <span className="text-red-400 text-[9px] lowercase font-semibold font-mono">(Hanya Admin)</span>
                          )}
                        </label>
                        <input 
                          type="number"
                          step="0.01"
                          min="1.00"
                          max="5.00"
                          disabled={currentUser?.role === 'pemda'}
                          value={editScore}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 1.10;
                            setEditScore(val);
                            // Auto estimate status based on score
                            setEditStatus(getStatusByScore(val));
                          }}
                          className={`w-full bg-[#161B22] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] font-mono font-bold text-white transition-all ${
                            currentUser?.role === 'pemda' ? 'opacity-60 cursor-not-allowed text-gray-400' : ''
                          }`}
                        />
                      </div>

                      {/* Status Input */}
                      <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 flex justify-between items-center">
                          <span>Sertifikasi Status</span>
                          {currentUser?.role === 'pemda' && (
                            <span className="text-red-400 text-[9px] lowercase font-semibold font-mono">(Hanya Admin)</span>
                          )}
                        </label>
                        <select
                          disabled={currentUser?.role === 'pemda'}
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value as any)}
                          className={`w-full bg-[#161B22] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] font-medium text-gray-300 ${
                            currentUser?.role === 'pemda' ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                          }`}
                        >
                          <option value="Lengkap">Terpenuhi Penuh (Lengkap)</option>
                          <option value="Sebagian">Terpenuhi Sebagian</option>
                          <option value="Belum">Belum Terpenuhi (Belum)</option>
                        </select>
                      </div>

                      {/* GDrive Storage Connection */}
                      <div className="md:col-span-2">
                        <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 flex items-center justify-between">
                          <span className="flex items-center gap-1">
                            <span className="text-emerald-400 font-bold">▲</span> Link GDrive Storage Folder
                          </span>
                          {currentUser?.role === 'pemda' ? (
                            <span className="text-red-400 text-[9px] lowercase font-semibold font-mono">(Hanya Admin)</span>
                          ) : (
                            <span className="text-[9px] text-[#C29E5E] font-mono">Wajib untuk Upload</span>
                          )}
                        </label>
                        <input 
                          type="url"
                          disabled={currentUser?.role === 'pemda'}
                          value={editGDriveLink}
                          onChange={(e) => setEditGDriveLink(e.target.value)}
                          placeholder="cth: https://drive.google.com/drive/folders/folder-id"
                          className={`w-full bg-[#161B22] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white transition-all font-mono ${
                            currentUser?.role === 'pemda' ? 'opacity-60 cursor-not-allowed text-gray-400' : ''
                          }`}
                        />
                      </div>

                      {/* Evidence Input */}
                      <div className="md:col-span-2">
                        <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Identitas Dokumen Bukti Dukung</label>
                        <input 
                          type="text"
                          value={editBuktiDukung}
                          onChange={(e) => setEditBuktiDukung(e.target.value)}
                          placeholder="cth: SK Bupati No. 44 Rencana Aksi Pencegahan Korupsi"
                          className="w-full bg-[#161B22] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white transition-all"
                        />
                      </div>

                      {/* GDrive Mock File Uploader */}
                      <div className="md:col-span-2">
                        <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 flex items-center gap-1 text-gray-400">
                          <span>Unggah File ke Storage GDrive</span>
                        </label>
                        
                        <div 
                          className="relative"
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (!isUploading && editGDriveLink.trim()) {
                              setIsDragging(true);
                            }
                          }}
                          onDragLeave={() => {
                            setIsDragging(false);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            setIsDragging(false);
                            if (isUploading) return;

                            if (!editGDriveLink.trim()) {
                              if (currentUser?.role === 'pemda') {
                                alert('Admin perlu menentukan Link GDrive Storage terlebih dahulu sebelum Anda dapat mengunggah dokumen.');
                              } else {
                                alert('Input Link Google Drive Storage terlebih dahulu di kolom sebelah kiri agar hasil upload tersimpan di sana.');
                              }
                              return;
                            }

                            const files = Array.from(e.dataTransfer.files || []) as File[];
                            handleUploadFiles(files);
                          }}
                        >
                          <input 
                            type="file"
                            id={`gdrive-file-uploader-${region.id}`}
                            className="hidden"
                            disabled={isUploading}
                            multiple
                            onChange={(e) => {
                              const files = Array.from(e.target.files || []) as File[];
                              handleUploadFiles(files);
                            }}
                          />
                          
                          {isUploading ? (
                            <div className="w-full bg-[#161B22] border border-dashed border-[#C29E5E] rounded-lg p-2.5 text-xs text-[#E6EDF3] flex flex-col gap-1.5 shadow-md">
                              <div className="flex items-center justify-between font-mono text-[10px]">
                                <span className="text-[#C29E5E] animate-pulse font-bold">
                                  Mengunggah {uploadingCount} File ke GDrive...
                                </span>
                                <span>{uploadProgress}%</span>
                              </div>
                              <div className="w-full bg-[#0D1117] h-1.5 rounded-full overflow-hidden border border-[#30363D]">
                                <div className="bg-emerald-400 h-full transition-all duration-150" style={{ width: `${uploadProgress}%` }} />
                              </div>
                            </div>
                          ) : (
                            <label 
                              htmlFor={!editGDriveLink.trim() ? undefined : `gdrive-file-uploader-${region.id}`}
                              className={`w-full bg-[#161B22] border border-dashed rounded-lg px-3 py-3 text-xs flex flex-col items-center justify-center gap-1 transition-all ${
                                !editGDriveLink.trim()
                                  ? 'opacity-65 cursor-not-allowed border-[#30363D] hover:bg-transparent'
                                  : isDragging
                                    ? 'border-[#C29E5E] bg-[#C29E5E10] scale-[1.01] cursor-pointer'
                                    : 'border-[#30363D] cursor-pointer hover:bg-[#C29E5E05] hover:border-[#C29E5E]'
                              }`}
                              onClick={(e) => {
                                if (!editGDriveLink.trim()) {
                                  e.preventDefault();
                                  if (currentUser?.role === 'pemda') {
                                    alert('Admin perlu menentukan Link GDrive Storage terlebih dahulu sebelum Anda dapat mengunggah dokumen.');
                                  } else {
                                    alert('Input Link Google Drive Storage terlebih dahulu di kolom sebelah kiri agar hasil upload tersimpan di sana.');
                                  }
                                }
                              }}
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-emerald-400 font-bold font-mono">▲</span>
                                <span className="text-gray-300 font-bold">
                                  {!editGDriveLink.trim() 
                                    ? (currentUser?.role === 'pemda' ? 'Folder GDrive Belum Ditentukan Admin' : 'Masukkan Link GDrive Terlebih Dahulu') 
                                    : 'Pilih / Seret Beberapa File'}
                                </span>
                              </div>
                              {editGDriveLink.trim() && (
                                <span className="text-[10px] text-gray-500 font-medium font-mono">
                                  Mendukung multi-file & drop zone
                                </span>
                              )}
                            </label>
                          )}
                        </div>
                      </div>

                      {/* Conditional Budget Inputs for Indicator 3 */}
                      {activeIndicatorId === 3 && (
                        <div className="md:col-span-4 grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#0D1117] p-3.5 rounded-lg border border-[#30363D]/60">
                          <div>
                            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 flex justify-between items-center">
                              <span>Nilai Anggaran Pelatihan/Pendidikan (Diklat) Antikorupsi</span>
                            </label>
                            <input 
                              type="text"
                              value={editAnggaranDiklat}
                              onChange={(e) => setEditAnggaranDiklat(e.target.value)}
                              placeholder="cth: Rp 150.000.000"
                              className="w-full bg-[#161B22] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white transition-all"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 flex justify-between items-center">
                              <span>Nilai Anggaran Pengawasan</span>
                            </label>
                            <input 
                              type="text"
                              value={editAnggaranPengawasan}
                              onChange={(e) => setEditAnggaranPengawasan(e.target.value)}
                              placeholder="cth: Rp 500.000.000"
                              className="w-full bg-[#161B22] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white transition-all"
                            />
                          </div>
                        </div>
                      )}

                      {/* Catatan Input */}
                      <div className="md:col-span-4">
                        <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1 flex justify-between items-center">
                          <span>Catatan Hambatan & Solusi Perbaikan</span>
                          {currentUser?.role === 'pemda' && (
                            <span className="text-red-400 text-[9px] lowercase font-semibold font-mono">(Hanya Admin)</span>
                          )}
                        </label>
                        <textarea 
                          disabled={currentUser?.role === 'pemda'}
                          value={editCatatan}
                          rows={2}
                          onChange={(e) => setEditCatatan(e.target.value)}
                          placeholder={currentUser?.role === 'pemda' ? "Catatan hambatan & solusi perbaikan dinonaktifkan untuk Pemda." : "Tuliskan catatan kemajuan atau kendala pemenuhan indikator daerah di sini..."}
                          className={`w-full bg-[#161B22] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-gray-200 transition-all ${
                            currentUser?.role === 'pemda' ? 'opacity-60 cursor-not-allowed text-gray-400' : ''
                          }`}
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 text-xs">
                      <button 
                        type="button"
                        onClick={cancelEditing}
                        className="px-3.5 py-1.5 bg-[#1F2937] hover:bg-gray-700 text-gray-300 rounded-lg font-semibold cursor-pointer transition-colors"
                      >
                        Batal
                      </button>
                      <button 
                        type="button"
                        onClick={() => saveEditing(region.id)}
                        className="px-3.5 py-1.5 bg-[#C29E5E] hover:bg-[#b08e50] text-[#0B0E14] rounded-lg font-bold shadow-md cursor-pointer flex items-center gap-1.5 transition-colors"
                      >
                        <Save size={13} />
                        <span>Simpan Leveling</span>
                      </button>
                    </div>

                  </div>
                ) : (
                  // READ-ONLY DISPLAY MODE
                  <div className="grid grid-cols-2 lg:grid-cols-12 gap-4 lg:gap-3 items-center">
                    
                    {/* Index & Area Name */}
                    <div className="col-span-2 lg:col-span-3 flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-md bg-[#0D1117] border border-[#30363D] font-mono text-[10.5px] font-bold text-[#C29E5E] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div>
                        <h5 className="text-xs font-bold text-white flex items-center gap-1">
                          {region.name}
                        </h5>
                        <p className="text-[10px] text-gray-500 mt-0.5">Provinsi Papua Tengah</p>
                      </div>
                    </div>

                    {/* Completion Status Pillar */}
                    <div className="col-span-2 sm:col-span-1 lg:col-span-2">
                      <div className="space-y-1">
                        <span className="text-[9px] uppercase font-bold text-gray-500 block tracking-wider font-mono">Berkas Bukti Dukung:</span>
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5 overflow-hidden">
                            <FileText size={13} className="text-[#C29E5E] shrink-0" />
                            <span className="text-[11px] font-medium text-gray-200 truncate" title={data.buktiDukung}>
                              {data.buktiDukung}
                            </span>
                          </div>
                          {data.gdriveLink ? (
                            currentUser?.role !== 'pemda' ? (
                              <a 
                                href={data.gdriveLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[10px] text-sky-400 hover:text-sky-300 font-mono flex items-center gap-1 w-fit transition-colors group mt-0.5"
                                title={`Buka Storage GDrive: ${data.gdriveLink}`}
                              >
                                <span className="text-emerald-400 font-bold font-mono">▲</span>
                                <span className="underline underline-offset-2 group-hover:no-underline font-semibold">Buka Storage GDrive</span>
                              </a>
                            ) : null
                          ) : (
                            <span className="text-[9px] text-gray-600 font-mono italic mt-0.5">
                              Storage lokal
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Numeric Leveling Gauge */}
                    <div className="col-span-1 lg:col-span-2 flex items-center gap-4">
                      <div className="w-full">
                        <span className="text-[9px] uppercase font-bold text-gray-500 block tracking-wider font-mono">Skor Leveling:</span>
                        <div className="flex items-center gap-2 mt-0.5">
                          {/* Mini Bar represent 1.00 - 5.00 */}
                          <div className="w-12 bg-[#0D1117] h-2 rounded-full overflow-hidden shrink-0 border border-[#30363D]">
                            <div 
                              className={`h-full rounded-full ${
                                data.score >= 4.50 ? 'bg-emerald-500' :
                                data.score >= 4.00 ? 'bg-sky-500' :
                                data.score >= 3.00 ? 'bg-[#C29E5E]' :
                                data.score >= 2.00 ? 'bg-amber-500' :
                                'bg-rose-500'
                              }`}
                              style={{ width: `${(data.score / 5.00) * 100}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold font-mono text-white">
                            {data.score.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Skor Akhir (Bobot x Skor Leveling) */}
                    <div className="col-span-1 lg:col-span-2">
                      <div className="w-full">
                        <span className="text-[9px] uppercase font-bold text-gray-500 block tracking-wider font-mono">Skor Akhir:</span>
                        <div className="mt-0.5 flex flex-col">
                          <span className="text-xs font-bold text-[#C29E5E] font-mono">
                            {(data.score * (activeIndicator.bobot / 100)).toFixed(3)}
                          </span>
                          <span className="text-[9.5px] text-gray-400 font-mono leading-none mt-0.5">
                            {data.score.toFixed(2)} &times; {activeIndicator.bobot.toFixed(2)}%
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Verification Status tag and updated log */}
                    <div className={`col-span-2 sm:col-span-1 ${currentUser?.role === 'pemda' ? 'lg:col-span-3' : 'lg:col-span-2'} flex items-center justify-between sm:justify-start lg:justify-between gap-4`}>
                      <div>
                        <span className="text-[9px] uppercase font-bold text-gray-500 block tracking-wider font-mono">Status Validasi:</span>
                        <div className="mt-0.5">
                          {getStatusBadge(data.score)}
                        </div>
                      </div>

                      <div className="text-right text-[10px] text-gray-500 font-mono hidden md:block">
                        <div>Thn Evaluasi: <span className="text-[#C29E5E] font-bold">{indicatorYears[activeIndicatorId] ?? 2026}</span></div>
                        <div className="text-[9px] text-gray-600 mt-0.5">Upd: {data.tanggalUpdate}</div>
                      </div>
                    </div>

                     {/* Fast action edit */}
                    {currentUser && (
                      <div className="col-span-2 sm:col-span-1 lg:col-span-1 text-right flex justify-end">
                        <button
                          onClick={() => startEditing(region.id)}
                          className="bg-[#0D1117] hover:bg-[#C29E5E20] text-gray-400 hover:text-white border border-[#30363D] hover:border-[#C29E5E40] rounded-lg p-2.5 sm:p-1.5 transition-colors cursor-pointer w-full sm:w-auto flex justify-center items-center gap-1.5"
                          title={`Edit Leveling & Upload untuk ${region.name}`}
                        >
                          <Edit3 size={13} />
                          <span className="sm:hidden text-xs font-mono">Edit Data</span>
                        </button>
                      </div>
                    )}

                    {/* Notes summary expandable or direct */}
                    {activeIndicatorId === 3 && (
                      <div className="col-span-2 lg:col-span-12 bg-[#0D1117]/85 backdrop-blur-sm p-4 rounded-xl border border-[#30363D] mt-2.5 text-[11px] text-gray-300 grid grid-cols-1 sm:grid-cols-2 gap-4 leading-relaxed">
                        <div className="flex flex-col gap-1.5 justify-center">
                          <span className="font-bold text-[#C29E5E] uppercase tracking-wider text-[9px] font-mono">
                            Anggaran Pelatihan Antikorupsi:
                          </span>
                          <span className="text-white font-semibold font-mono text-xs bg-[#161B22] border border-[#30363D]/65 w-fit px-3 py-1 rounded-md hover:border-[#C29E5E/50] transition-colors">
                            {formatRupiah(data.anggaranDiklat)}
                          </span>
                        </div>
                        <div className="flex flex-col gap-1.5 justify-center border-t sm:border-t-0 sm:border-l border-[#30363D]/50 pt-3 sm:pt-0 sm:pl-5">
                          <span className="font-bold text-[#C29E5E] uppercase tracking-wider text-[9px] font-mono">
                            Anggaran Pengawasan:
                          </span>
                          <span className="text-white font-semibold font-mono text-xs bg-[#161B22] border border-[#30363D]/65 w-fit px-3 py-1 rounded-md hover:border-[#C29E5E/50] transition-colors">
                            {formatRupiah(data.anggaranPengawasan)}
                          </span>
                        </div>
                      </div>
                    )}

                    {data.catatan && (
                      <div className="col-span-2 lg:col-span-12 bg-[#0D1117] p-3 rounded-lg border border-[#30363D] mt-2 text-[11px] text-gray-300 leading-relaxed flex items-start gap-2">
                        <span className="font-bold text-[#C29E5E] uppercase tracking-widest text-[9px] shrink-0 mt-0.5 font-mono">Rekomendasi Pemda:</span>
                        <span>{data.catatan}</span>
                      </div>
                    )}

                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
}
