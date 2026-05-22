import React, { useMemo, useState } from 'react';
import { Personnel, IEPKScoreMap, IEPKIndicator, AppUser } from '../types';
import { REGIONS, INDICATORS } from '../data/initialData';
import { getLevelInfoByScore } from '../utils/leveling';
import { 
  Users, 
  ShieldAlert, 
  Award, 
  FileSpreadsheet, 
  ArrowRight, 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle,
  Cloud,
  CloudOff,
  RefreshCw,
  Database,
  ExternalLink,
  ShieldCheck
} from 'lucide-react';

interface DashboardOverviewProps {
  personnelList: Personnel[];
  scores: IEPKScoreMap;
  currentUser?: AppUser | null;
  onNavigate: (tab: string, arg?: any) => void;
  // Google sheets integration props
  hasIntegration: boolean;
  syncState: 'idle' | 'syncing' | 'success' | 'failed';
  syncErrorMessage: string;
  cloudLoadStatus: 'pending' | 'loading' | 'success' | 'none';
  spreadsheetId: string | null;
  onForcePush: () => Promise<void>;
  onForcePull: () => Promise<boolean>;
}

export default function DashboardOverview({ 
  personnelList, 
  scores, 
  currentUser, 
  onNavigate,
  hasIntegration,
  syncState,
  syncErrorMessage,
  cloudLoadStatus,
  spreadsheetId,
  onForcePush,
  onForcePull
}: DashboardOverviewProps) {
  // Allowed regions based on currentUser role and regionId tagging
  const allowedRegions = useMemo(() => {
    if (currentUser?.role === 'pemda' && currentUser?.regionId) {
      return REGIONS.filter(reg => reg.id === currentUser.regionId);
    }
    return REGIONS;
  }, [currentUser]);

  const allowedRegionNames = useMemo(() => {
    return allowedRegions.map(reg => reg.name);
  }, [allowedRegions]);

  const filteredPersonnel = useMemo(() => {
    if (currentUser?.role === 'pemda') {
      return personnelList.filter(p => allowedRegionNames.includes(p.wilayahTugas));
    }
    return personnelList;
  }, [currentUser, personnelList, allowedRegionNames]);

  // 1. Calculate overall score per region
  const regionRankings = useMemo(() => {
    return allowedRegions.map(reg => {
      let totalWeightedScore = 0;
      let totalWeight = 0;

      INDICATORS.forEach(ind => {
        const indScore = scores[ind.id]?.[reg.id]?.score ?? 0;
        totalWeightedScore += indScore * ind.bobot;
        totalWeight += ind.bobot;
      });

      const overallScore = totalWeight > 0 ? parseFloat((totalWeightedScore / totalWeight).toFixed(2)) : 0;
      
      // Count statuses for this region
      let completeCount = 0;
      let partialCount = 0;
      let noneCount = 0;

      INDICATORS.forEach(ind => {
        const st = scores[ind.id]?.[reg.id]?.status ?? 'Belum';
        if (st === 'Lengkap') completeCount++;
        else if (st === 'Sebagian') partialCount++;
        else noneCount++;
      });

      return {
        id: reg.id,
        name: reg.name,
        score: overallScore,
        completeCount,
        partialCount,
        noneCount,
      };
    }).sort((a, b) => b.score - a.score);
  }, [scores, allowedRegions]);

  // 2. Average score for the entire province / selected region
  const averageProvincialScore = useMemo(() => {
    if (regionRankings.length === 0) return 0;
    const total = regionRankings.reduce((sum, item) => sum + item.score, 0);
    return parseFloat((total / regionRankings.length).toFixed(2));
  }, [regionRankings]);

  // 3. Count indicators total statuses
  const evidenceStats = useMemo(() => {
    let complete = 0;
    let partial = 0;
    let none = 0;

    INDICATORS.forEach(ind => {
      allowedRegions.forEach(reg => {
        const st = scores[ind.id]?.[reg.id]?.status ?? 'Belum';
        if (st === 'Lengkap') complete++;
        else if (st === 'Sebagian') partial++;
        else none++;
      });
    });

    const total = complete + partial + none;
    return {
      complete,
      partial,
      none,
      completePercent: total > 0 ? Math.round((complete / total) * 100) : 0,
      partialPercent: total > 0 ? Math.round((partial / total) * 100) : 0,
    };
  }, [scores, allowedRegions]);

  // 4. Group SDM by region / certification
  const sdmStats = useMemo(() => {
    const total = filteredPersonnel.length;
    const active = filteredPersonnel.filter(p => p.status === 'Aktif').length;
    
    // Count CFE, CFrA, APIP
    let cfeCount = 0;
    let cfraCount = 0;
    let apipCount = 0;

    filteredPersonnel.forEach(p => {
      if (p.sertifikasi.includes('CFE')) cfeCount++;
      if (p.sertifikasi.includes('CFrA')) cfraCount++;
      if (p.sertifikasi.includes('APIP')) apipCount++;
    });

    return { total, active, cfeCount, cfraCount, apipCount };
  }, [filteredPersonnel]);

  const provCategory = getLevelInfoByScore(averageProvincialScore);

  // Manual integration state feedback triggers
  const [actionPending, setActionPending] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const activeSpreadsheetId = spreadsheetId || localStorage.getItem('smii_direct_spreadsheet_id') || '';
  const activeSpreadsheetUrl = localStorage.getItem('smii_direct_spreadsheet_url') || `https://docs.google.com/spreadsheets/d/${activeSpreadsheetId}/edit`;

  const handleManualPush = async () => {
    setActionPending(true);
    setActionMessage(null);
    try {
      await onForcePush();
      setActionMessage({ type: 'success', text: 'Berhasil mengunggah & merekatkan seluruh data aplikasi Anda ke Google Spreadsheet database!' });
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err.message || String(err) });
    } finally {
      setActionPending(false);
    }
  };

  const handleManualPull = async () => {
    setActionPending(true);
    setActionMessage(null);
    try {
      const hasUpdated = await onForcePull();
      if (hasUpdated) {
        setActionMessage({ type: 'success', text: 'Berhasil menarik & memuat data terbaru dari Google Spreadsheet database ke aplikasi lokal!' });
      } else {
        setActionMessage({ type: 'success', text: 'Tarik data sukses! Database lokal Anda sudah sinkron & sama persis dengan Google Spreadsheet.' });
      }
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err.message || String(err) });
    } finally {
      setActionPending(false);
    }
  };

  // Custom SVG Chart rendering dimensions
  const chartHeight = 240;
  const maxScore = 100;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#0d1117] via-[#161B22] to-[#010409] rounded-2xl p-6 md:p-8 border border-[#30363D] shadow-xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#C29E5E] opacity-[0.03] rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-10 -left-10 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="max-w-3xl relative z-10">
          <span className="bg-[#C29E5E15] text-[#C29E5E] border border-[#C29E5E30] text-[10px] uppercase tracking-widest px-3 py-1 rounded-full font-mono font-bold">
            {currentUser?.role === 'pemda' ? `Portal PEMDA SMII • ${allowedRegions[0]?.name || ''}` : 'Portal Eksekutif SMII • Papua Tengah'}
          </span>
          <h2 className="text-2xl md:text-3xl font-serif font-bold italic tracking-wide mt-3 text-white">
            Sistem Manajemen Informasi IEPK
          </h2>
          <p className="text-gray-400 mt-2 text-xs md:text-sm leading-relaxed max-w-2xl font-sans">
            {currentUser?.role === 'pemda' 
              ? `Sektor pengawasan fungsional daerah, pendataan SDM, dan pemenuhan berkas evaluasi Indeks Efektivitas Pengendalian Korupsi (IEPK) terintegrasi pada wilayah terotoritasi Anda (${allowedRegions[0]?.name || ''}).`
              : 'Sistem pemantauan integritas pengawasan fungsional, tata kelola data SDM fungsional, dan evaluasi berkelanjutan Indeks Efektivitas Pengendalian Korupsi (IEPK) berdasarkan parameter ketetapan di Provinsi Papua Tengah beserta seluruh Kabupaten pilar.'}
          </p>
        </div>
      </div>

      {/* Google Sheets Database Integration Area */}
      {currentUser?.role !== 'pemda' && (
        <div id="sheets-integration-dashboard" className="bg-[#161B22] border border-[#30363D] rounded-xl p-5 shadow-lg relative overflow-hidden">
          {/* Subtle decorative background glow */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>
          <div className="absolute -bottom-10 -left-10 w-64 h-64 bg-amber-500/5 rounded-full blur-3xl pointer-events-none"></div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 z-10 relative">
            <div className="flex items-start gap-3.5">
              <div className={`p-3 rounded-xl flex items-center justify-center border ${
                hasIntegration 
                  ? 'bg-emerald-950/20 border-emerald-500/20 text-emerald-400' 
                  : 'bg-yellow-950/20 border-yellow-500/20 text-yellow-450'
              }`}>
                {hasIntegration ? <Cloud size={24} className="animate-pulse text-emerald-400" /> : <CloudOff size={24} className="text-yellow-400" />}
              </div>
              
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-white font-serif tracking-wide">
                    Integrasi Database Google Sheets
                  </h3>
                  {hasIntegration ? (
                    <span className="text-[9px] bg-emerald-500/10 text-emerald-400 font-mono font-bold px-2 py-0.5 rounded border border-emerald-500/20 uppercase tracking-widest">
                      Terhubung Cloud
                    </span>
                  ) : (
                    <span className="text-[9px] bg-yellow-500/10 text-yellow-500 font-mono font-bold px-2 py-0.5 rounded border border-yellow-500/20 uppercase tracking-widest">
                      Disimpan Lokal (Pemkab)
                    </span>
                  )}
                </div>
                
                <p className="text-xs text-gray-400 max-w-xl">
                  {hasIntegration 
                    ? `Sinkronisasi real-time cloud aktif. Seluruh perubahan pada data SDM dan Parameter IEPK diunggah secara otomatis ke Google Spreadsheet Anda.`
                    : `Aplikasi berjalan secara lokal (berbasis browser). Hubungkan spreadsheet untuk mencadangkan database Anda secara otomatis ke Google Drive fungsional.`}
                </p>

                {hasIntegration && activeSpreadsheetId && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1">
                    <div className="flex items-center gap-1.5 text-xs text-gray-450 bg-[#0d1c12]/40 px-2 py-1 rounded border border-emerald-950 font-mono text-[11px]">
                      <Database size={12} className="text-emerald-400" />
                      <span className="text-gray-400">Sheet ID:</span>
                      <span className="text-emerald-300 font-semibold max-w-[150px] md:max-w-xs truncate">{activeSpreadsheetId}</span>
                    </div>
                    
                    <a 
                      href={activeSpreadsheetUrl} 
                      target="_blank" 
                      rel="noreferrer" 
                      className="flex items-center gap-1 text-[11px] text-[#C29E5E] hover:text-[#e0b875] font-bold font-mono transition-all underline cursor-pointer"
                    >
                      Buka Spreadsheet <ExternalLink size={10} />
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start md:self-center">
              {hasIntegration ? (
                <>
                  <button
                    id="dashboard-btn-pull"
                    onClick={handleManualPull}
                    disabled={actionPending}
                    className="flex items-center gap-1.5 bg-[#1F2937] hover:bg-[#2F3E54] disabled:opacity-50 text-gray-200 hover:text-white px-3.5 py-2 rounded-lg text-xs font-bold border border-[#30363D] cursor-pointer transition-all active:scale-95 text-center leading-none shadow-md"
                    title="Unduh seluruh data langsung dari spreadsheet ke dashboard"
                  >
                    <RefreshCw size={12} className={actionPending ? 'animate-spin' : ''} />
                    <span>Tarik Data Sheet</span>
                  </button>

                  <button
                    id="dashboard-btn-push"
                    onClick={handleManualPush}
                    disabled={actionPending}
                    className="flex items-center gap-1.5 bg-[#C29E5E] hover:bg-[#D4B375] disabled:opacity-50 text-slate-950 font-bold px-3.5 py-2 rounded-lg text-xs transition-all active:scale-95 text-center leading-none shadow-md"
                    title="Unggah seluruh data dashboard ke spreadsheet secara paksa"
                  >
                    <Cloud size={13} className={actionPending ? 'animate-bounce' : ''} />
                    <span>Kirim Data Sheet</span>
                  </button>
                </>
              ) : (
                <button
                  id="dashboard-btn-connect"
                  onClick={() => onNavigate('users')}
                  className="flex items-center gap-1.5 bg-[#C29E5E] hover:bg-[#D4B375] text-slate-950 font-bold px-4 py-2.5 rounded-lg text-xs transition-all active:scale-95 text-center leading-none shadow-md border border-[#C29E5E]"
                >
                  <Database size={13} />
                  <span>Hubungkan Google Sheets</span>
                </button>
              )}
            </div>
          </div>

          {/* Realtime Live Sync State Alerts */}
          {syncState === 'syncing' && (
            <div className="mt-3.5 p-2 px-3 rounded bg-amber-500/5 border border-amber-500/20 text-xs text-amber-305 font-mono flex items-center gap-2.5">
              <RefreshCw size={13} className="animate-spin text-amber-450" />
              <span>Sedang mengunggah perubahan ke Google Sheets secara realtime...</span>
            </div>
          )}

          {actionPending && (
            <div className="mt-3.5 p-2 px-3 rounded bg-[#C29E5E]/10 border border-[#C29E5E]/20 text-xs text-[#C29E5E] font-mono flex items-center gap-2.5">
              <RefreshCw size={13} className="animate-spin" />
              <span>Memproses penyelarasan database Google Sheets fungsional. Silakan tunggu...</span>
            </div>
          )}

          {actionMessage && (
            <div className={`mt-3.5 p-3 rounded text-xs font-mono flex items-start gap-2.5 border ${
              actionMessage.type === 'success' 
                ? 'bg-[#0d1c12]/50 border-emerald-500/25 text-emerald-300' 
                : 'bg-[#1c0d0d]/50 border-rose-500/25 text-rose-300'
            }`}>
              <div className="mt-0.5">
                {actionMessage.type === 'success' 
                  ? <ShieldCheck size={14} className="text-emerald-450" /> 
                  : <AlertTriangle size={14} className="text-rose-450" />}
              </div>
              <div className="flex-1">
                {actionMessage.text}
              </div>
            </div>
          )}

          {syncState === 'failed' && syncErrorMessage && !actionMessage && (
            <div className="mt-3.5 p-3 rounded bg-[#1c0d0d]/50 border border-rose-500/25 text-xs text-rose-300 font-mono flex items-start gap-2.5">
              <div className="mt-0.5">
                <AlertTriangle size={14} className="text-rose-400" />
              </div>
              <div className="flex-1">
                Gagal menyelaraskan database secara otomatis: {syncErrorMessage}. <button onClick={() => onNavigate('users')} className="underline text-[#C29E5E] font-semibold">Cek Kredensial Google</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* Card 1: Provincial / Regional IEPK Index */}
        <div className="bg-[#161B22] p-5 rounded-xl border border-[#30363D] shadow-lg flex flex-col justify-between transition-colors hover:border-[#C29E5E40] group">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-mono font-bold text-gray-500 uppercase tracking-wider">
                {currentUser?.role === 'pemda' ? 'Indeks IEPK Daerah' : 'Rata-Rata Indeks IEPK'}
              </p>
              <h3 className="text-3xl font-serif font-bold text-[#E6EDF3] mt-1.5">
                {averageProvincialScore.toFixed(2)}{' '}
                <span className="text-xs text-gray-400 font-mono">/ 5.00</span>
              </h3>
            </div>
            <div className="p-3 bg-[#C29E5E15] rounded-lg text-[#C29E5E]">
              <Award size={20} />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#30363D] flex items-center justify-between">
            <span className={`text-[10px] px-2.5 py-0.5 rounded-md font-bold tracking-wide border font-mono ${provCategory.badgeColor}`}>
              {provCategory.label}
            </span>
            <button 
              onClick={() => onNavigate('iepk')}
              className="text-[11px] text-[#C29E5E] hover:text-white font-bold flex items-center gap-1 cursor-pointer transition-colors"
            >
              Rincian <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>

        {/* Card 2: Total SDM */}
        <div className="bg-[#161B22] p-5 rounded-xl border border-[#30363D] shadow-lg flex flex-col justify-between transition-colors hover:border-[#C29E5E40] group">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-mono font-bold text-gray-500 uppercase tracking-wider">
                {currentUser?.role === 'pemda' ? 'SDM Investigasi Daerah' : 'Total Investigasi / SDM'}
              </p>
              <h3 className="text-3xl font-serif font-bold text-[#E6EDF3] mt-1.5">{sdmStats.total} Orang</h3>
            </div>
            <div className="p-3 bg-[#1F2937] rounded-lg text-[#C29E5E]">
              <Users size={20} />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#30363D] flex items-center justify-between text-[11px] text-gray-400">
            <span>
              <strong className="text-gray-200">{sdmStats.active}</strong> Aktif &bull; <strong className="text-gray-200">{sdmStats.total - sdmStats.active}</strong> Tugas Belajar
            </span>
            <button 
              onClick={() => onNavigate('sdm')}
              className="text-[11px] text-[#C29E5E] hover:text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              Profil <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>

        {/* Card 4: Evidence Docs Progress */}
        <div className="bg-[#161B22] p-5 rounded-xl border border-[#30363D] shadow-lg flex flex-col justify-between transition-colors hover:border-[#C29E5E40] group">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-mono font-bold text-gray-500 uppercase tracking-wider">
                {currentUser?.role === 'pemda' ? 'Bukti Dukung Daerah' : 'Pemenuhan Bukti Dukung'}
              </p>
              <h3 className="text-3xl font-serif font-bold text-[#E6EDF3] mt-1.5">{evidenceStats.completePercent}%</h3>
            </div>
            <div className="p-3 bg-[#1F2937] rounded-lg text-[#C29E5E]">
              <FileSpreadsheet size={20} />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#30363D] space-y-2">
            <div className="w-full bg-[#0D1117] h-2 rounded-full overflow-hidden flex border border-[#30363D]">
              <div className="bg-emerald-500 h-full" style={{ width: `${evidenceStats.completePercent}%` }} />
              <div className="bg-amber-500 h-full" style={{ width: `${evidenceStats.partialPercent}%` }} />
            </div>
            <div className="flex justify-between text-[9px] font-mono text-gray-400">
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span> {evidenceStats.complete} L</span>
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block"></span> {evidenceStats.partial} S</span>
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-gray-600 inline-block"></span> {evidenceStats.none} B</span>
            </div>
          </div>
        </div>

      </div>

      {/* Main Data Section: Charts and Rankings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Visual Bar Chart (Custom dynamic SVG) */}
        <div className="lg:col-span-2 bg-[#161B22] border border-[#30363D] rounded-xl p-5 shadow-lg">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h4 className="text-sm font-bold text-white font-serif tracking-wide">
                {currentUser?.role === 'pemda' ? `Pencapaian Indeks IEPK - ${allowedRegions[0]?.name || ''}` : 'Pencapaian Indeks IEPK Wilayah Papua Tengah'}
              </h4>
              <p className="text-xs text-gray-400 mt-0.5">
                {currentUser?.role === 'pemda' 
                  ? 'Evaluasi nilai akhir gabungan 12 indikator (menyesuaikan tahun evaluasi terpilih pada menu IEPK)' 
                  : 'Komparasi nilai akhir gabungan 12 indikator (menyesuaikan tahun evaluasi terpilih pada menu IEPK)'}
              </p>
            </div>
            <span className="text-[9px] bg-[#0D1117] text-[#C29E5E] border border-[#30363D] px-2 py-1 rounded font-mono font-bold uppercase tracking-wider">
              {currentUser?.role === 'pemda' ? 'Daerah Terotoritasi' : '9 Wilayah Terdaftar'}
            </span>
          </div>

          {/* Svg Chart Container */}
          <div className="relative pt-2">
            <div className="flex flex-col space-y-3.5">
              {regionRankings.map((item, index) => {
                const levelData = getLevelInfoByScore(item.score);
                const barBgClass = 
                  levelData.level === 5 ? 'bg-emerald-500/95' :
                  levelData.level === 4 ? 'bg-sky-500/90' :
                  levelData.level === 3 ? 'bg-[#C29E5E]' :
                  levelData.level === 2 ? 'bg-amber-500/80' :
                  'bg-rose-500/80';
                return (
                  <div key={item.id} className="group flex items-center gap-3.5 text-xs">
                    {/* Rank Indicator */}
                    <span className="w-4 text-center font-mono font-bold text-gray-500">
                      {index + 1}
                    </span>
                    {/* Region Name Container */}
                    <div className="w-28 md:w-36 font-semibold text-gray-200 truncate font-mono">
                      {item.name}
                    </div>
                    {/* Horizontal Bar and Percent */}
                    <div className="flex-1 flex items-center gap-3">
                      <div className="flex-1 bg-[#0D1117] border border-[#30363D] h-5 rounded overflow-hidden relative shadow-inner">
                        <div 
                          className={`h-full ${barBgClass} rounded-r transition-all duration-500 group-hover:brightness-110 flex items-center justify-end pr-2`}
                          style={{ width: `${(item.score / 5.00) * 100}%` }}
                        >
                          {item.score > 0.75 && (
                            <span className="text-[9px] font-bold text-[#0D1117] leading-none font-mono">
                              {item.score.toFixed(2)}
                            </span>
                          )}
                        </div>
                        {item.score <= 0.75 && (
                          <span className="absolute left-2 top-1 text-[9px] font-bold text-[#C29E5E] leading-none font-mono">
                            {item.score.toFixed(2)}
                          </span>
                        )}
                      </div>
                      
                      {/* Detailed Document Ratio mini blocks */}
                      <div className="hidden md:flex gap-1.5">
                        <span className="text-[9px] px-1.5 py-0.5 bg-emerald-950/40 text-emerald-400 rounded-md font-bold font-mono border border-emerald-900/40" title="Dokumen Lengkap">
                          {item.completeCount}L
                        </span>
                        <span className="text-[9px] px-1.5 py-0.5 bg-amber-950/40 text-amber-400 rounded-md font-bold font-mono border border-amber-900/40" title="Dokumen Sebagian">
                          {item.partialCount}S
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Scale guide lines */}
            <div className="border-t border-[#30363D] mt-6 pt-3 flex justify-between text-[9px] text-gray-500 font-mono">
              <span className="w-28 md:w-36">Evaluasi Buruk (1.00)</span>
              <span>Belajar (2.00)</span>
              <span>Bekerja (3.00)</span>
              <span>Berubah (4.00)</span>
              <span className="text-[#C29E5E] font-semibold">Bersih (5.00)</span>
            </div>
          </div>
        </div>

        {/* Side Table: Rankings & Quick Diagnostic */}
        <div className="bg-[#161B22] border border-[#30363D] rounded-xl p-5 shadow-lg flex flex-col justify-between">
          <div>
            <h4 className="text-sm font-bold text-white font-serif mb-1 tracking-wide">
              {currentUser?.role === 'pemda' ? 'Status Mutu Keamanan Daerah' : 'Rekomendasi Mutu Investigasi'}
            </h4>
            <p className="text-xs text-gray-400 mb-4">
              {currentUser?.role === 'pemda' ? 'Status kepatuhan & tindakan korektif daerah Anda' : 'Daftar tindakan korektif & pendampingan prioritas daerah rawan'}
            </p>

            <div className="space-y-4 max-h-[310px] overflow-y-auto pr-1 custom-scrollbar">
              
              {/* Filter top and bottom */}
              <div className="space-y-3">
                {currentUser?.role === 'pemda' ? (
                  regionRankings.map((reg, idx) => (
                    reg.noneCount > 0 ? (
                      <div key={reg.id} className="p-3 bg-[#2A1418] border border-[#5C2329] rounded-lg flex items-start gap-2.5">
                        <div className="mt-0.5 text-rose-450">
                          <AlertTriangle size={15} />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h5 className="text-xs font-bold text-rose-100 font-mono">{reg.name}</h5>
                            <span className="text-[9px] font-mono font-bold bg-rose-950 text-rose-350 px-1.5 py-0.5 rounded border border-[#5C2329]">
                              Skor {reg.score.toFixed(2)}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-rose-250 mt-1 leading-relaxed">
                            Ditemukan <strong className="font-semibold text-white">{reg.noneCount} dari 12 instrumen</strong> belum memiliki bukti dukung dokumen antikorupsi sah.
                          </p>
                          <button 
                            onClick={() => {
                              onNavigate('iepk', { focusRegionId: reg.id });
                            }}
                            className="text-[10px] text-[#C29E5E] hover:text-white font-bold mt-2.5 inline-flex items-center gap-0.5 cursor-pointer transition-colors"
                          >
                            Intervensi IEPK <ArrowRight size={10} />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div key={reg.id} className="p-3 bg-[#112415] border border-[#1f4a27] rounded-lg flex items-start gap-2.5">
                        <div className="mt-0.5 text-emerald-400">
                          <CheckCircle size={15} />
                        </div>
                        <div>
                          <h5 className="text-xs font-bold text-emerald-250 font-serif">Integritas Paripurna</h5>
                          <p className="text-[10.5px] text-emerald-350 mt-1 leading-relaxed">
                            Seluruh 12 instrumen pengawasan daerah <strong className="font-semibold text-white">{reg.name}</strong> telah lengkap 100% dengan bukti dukung.
                          </p>
                        </div>
                      </div>
                    )
                  ))
                ) : (
                  <>
                    {regionRankings.slice(-3).reverse().map((reg, idx) => (
                      <div key={reg.id} className="p-3 bg-[#2A1418] border border-[#5C2329] rounded-lg flex items-start gap-2.5">
                        <div className="mt-0.5 text-rose-450">
                          <AlertTriangle size={15} />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h5 className="text-xs font-bold text-rose-100 font-mono">{reg.name}</h5>
                            <span className="text-[9px] font-mono font-bold bg-rose-950 text-rose-350 px-1.5 py-0.5 rounded border border-[#5C2329]">
                              Skor {reg.score.toFixed(2)}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-rose-250 mt-1 leading-relaxed">
                            Ditemukan <strong className="font-semibold text-white">{reg.noneCount} dari 12 instrumen</strong> belum memiliki bukti dukung dokumen antikorupsi sah.
                          </p>
                          <button 
                            onClick={() => {
                              onNavigate('iepk', { focusRegionId: reg.id });
                            }}
                            className="text-[10px] text-[#C29E5E] hover:text-white font-bold mt-2.5 inline-flex items-center gap-0.5 cursor-pointer transition-colors"
                          >
                            Intervensi IEPK <ArrowRight size={10} />
                          </button>
                        </div>
                      </div>
                    ))}

                    <div className="p-3 bg-[#112415] border border-[#1f4a27] rounded-lg flex items-start gap-2.5">
                      <div className="mt-0.5 text-emerald-400">
                        <CheckCircle size={15} />
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-emerald-250 font-serif">Arsip Percontohan Integritas</h5>
                        <p className="text-[10.5px] text-emerald-350 mt-1 leading-relaxed">
                          Kepatuhan terbaik dipimpin <strong className="font-semibold text-white">{regionRankings[0]?.name} (Skor {regionRankings[0]?.score.toFixed(2)})</strong>, dijadikan model perbandingan ketersediaan regulasi.
                        </p>
                      </div>
                    </div>
                  </>
                )}
              </div>

            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-[#30363D]">
            <span className="text-[10.5px] font-sans leading-relaxed text-gray-500 italic block">
              Nota Dinas: Reformasi birokrasi mewajibkan asisten daerah mendorong kualifikasi minimal berbobot Berubah (&ge;4.00) di seluruh wilayah.
            </span>
          </div>

        </div>

      </div>

      {/* Grid: Overview Information & Structural Framework IEPK */}
      <div className="bg-[#161B22] border border-[#30363D] rounded-xl p-5 shadow-lg">
        <div className="mb-5">
          <h4 className="text-sm font-bold text-white font-serif tracking-wide">12 Indikator Strategis Kesiapan Pengendalian Korupsi (IEPK)</h4>
          <p className="text-xs text-gray-400 mt-0.5">Instrumen evaluasi tata kelola pengendalian berdasarkan standar instansi pengawas pusat</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {INDICATORS.map(ind => (
            <div 
              key={ind.id} 
              className="p-3.5 bg-[#0D1117] hover:bg-[#1C2128] border border-[#30363D] hover:border-[#C29E5E40] rounded-lg transition-all cursor-pointer flex flex-col justify-between group"
              onClick={() => onNavigate('iepk', { focusIndicatorId: ind.id })}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 bg-[#1F2937] group-hover:bg-[#C29E5E] group-hover:text-slate-950 text-gray-400 rounded-full flex items-center justify-center font-mono text-[9px] font-bold transition-all">
                    {ind.id}
                  </span>
                  <h5 className="text-xs font-bold text-[#E6EDF3] truncate group-hover:text-[#C29E5E] transition-colors">{ind.title}</h5>
                </div>
                <p className="text-[10.5px] text-gray-400 mt-2.5 line-clamp-2 leading-relaxed">
                  {ind.description}
                </p>
              </div>
              <div className="mt-3.5 pt-2 border-t border-dashed border-[#30363D] flex justify-between items-center">
                <span className="text-[9px] font-mono font-bold text-gray-500 uppercase">Bobot: {ind.bobot}%</span>
                <span className="text-[10px] text-[#C29E5E] font-bold group-hover:text-white flex items-center gap-0.5 transition-colors">
                  Detail <ArrowRight size={10} className="group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
