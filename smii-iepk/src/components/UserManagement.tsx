import React, { useState, useEffect } from 'react';
import { AppUser, Personnel, IEPKScoreMap } from '../types';
import { REGIONS } from '../data/initialData';
import { 
  UserPlus, 
  Trash2, 
  UserCheck, 
  Shield, 
  Building2, 
  Key, 
  AlertCircle,
  Users,
  Search,
  Lock,
  User,
  Edit2,
  X,
  Database,
  RefreshCw,
  Play,
  CheckCircle2,
  XCircle,
  FileSpreadsheet,
  Copy,
  Check,
  Download,
  Upload,
  ExternalLink,
  ChevronRight,
  Info
} from 'lucide-react';
import { initAuth, googleSignIn, logout } from '../utils/googleAuth';
import { searchSpreadsheets, createSpreadsheet, pushDataToSheets, pullDataFromSheets } from '../utils/googleSheetsApi';
import { User as FirebaseUser } from 'firebase/auth';

interface UserManagementProps {
  users: AppUser[];
  onAddUser: (newUser: AppUser) => void;
  onDeleteUser: (userId: string) => void;
  onUpdateUser: (updatedUser: AppUser) => void;
  currentUser: AppUser | null;
  personnelList: Personnel[];
  onSetPersonnelList: (list: Personnel[]) => void;
  scoresByYear: { [year: number]: IEPKScoreMap };
  onSetScoresByYear: (scores: { [year: number]: IEPKScoreMap }) => void;
  indicatorYears: { [indicatorId: number]: number };
  onSetIndicatorYears: (years: { [indicatorId: number]: number }) => void;
  onSetUsers: (users: AppUser[]) => void;
  onSetSpreadsheetId?: (id: string | null) => void;
  onAppsScriptUrlChange?: (url: string | null) => void;
}

export default function UserManagement({
  users,
  onAddUser,
  onDeleteUser,
  onUpdateUser,
  currentUser,
  personnelList,
  onSetPersonnelList,
  scoresByYear,
  onSetScoresByYear,
  indicatorYears,
  onSetIndicatorYears,
  onSetUsers,
  onSetSpreadsheetId,
  onAppsScriptUrlChange
}: UserManagementProps) {
  // Search state
  const [searchTerm, setSearchTerm] = useState('');
  
  // Form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'pemda'>('pemda');
  const [selectedRegionId, setSelectedRegionId] = useState<string>(REGIONS[0]?.id || '');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Edit State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editRole, setEditRole] = useState<'admin' | 'pemda'>('pemda');
  const [editRegionId, setEditRegionId] = useState('');
  const [editErrorMsg, setEditErrorMsg] = useState('');

  // Deletion State
  const [deleteConfirmationId, setDeleteConfirmationId] = useState<string | null>(null);

  // --- GOOGLE APPS SCRIPT DATABASE INTEGRATION STATES ---
  const [appsScriptUrl, setAppsScriptUrl] = useState(() => {
    return localStorage.getItem('smii_google_apps_script_url') || import.meta.env.VITE_GOOGLE_APPS_SCRIPT_URL || '';
  });
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  
  const [isSyncingPull, setIsSyncingPull] = useState(false);
  const [isSyncingPush, setIsSyncingPush] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [activeDocTab, setActiveDocTab] = useState<'setup' | 'format' | 'script'>('setup');

  // --- NATIVE DIRECT GOOGLE SYNC STATES ---
  const [integrationMode, setIntegrationMode] = useState<'direct' | 'script'>(() => {
    return (localStorage.getItem('smii_google_integration_mode') as 'direct' | 'script') || 
           (import.meta.env.VITE_GOOGLE_INTEGRATION_MODE as 'direct' | 'script') || 
           'direct';
  });
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [directSpreadsheetId, setDirectSpreadsheetId] = useState(() => {
    return localStorage.getItem('smii_direct_spreadsheet_id') || import.meta.env.VITE_DIRECT_SPREADSHEET_ID || '';
  });
  const [directSpreadsheetUrl, setDirectSpreadsheetUrl] = useState(() => {
    return localStorage.getItem('smii_direct_spreadsheet_url') || '';
  });
  const [userSpreadsheets, setUserSpreadsheets] = useState<any[]>([]);
  const [isSearchingSheets, setIsSearchingSheets] = useState(false);
  const [isCreatingSheet, setIsCreatingSheet] = useState(false);
  const [directSyncStatus, setDirectSyncStatus] = useState<string | null>(null);
  const [isDirectPulling, setIsDirectPulling] = useState(false);
  const [isDirectPushing, setIsDirectPushing] = useState(false);

  // Initialize Direct Google Auth state
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleAccessToken(token);
        // If logged in, fetch listing from drive automatically
        fetchDriveSpreadsheets(token);
      },
      () => {
        setGoogleUser(null);
        setGoogleAccessToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  const fetchDriveSpreadsheets = async (token: string) => {
    setIsSearchingSheets(true);
    try {
      const sheetsList = await searchSpreadsheets(token);
      setUserSpreadsheets(sheetsList);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSearchingSheets(false);
    }
  };

  const handleDirectLogin = async () => {
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleUser(res.user);
        setGoogleAccessToken(res.accessToken);
        fetchDriveSpreadsheets(res.accessToken);
      }
    } catch (err: any) {
      alert(`Gagal login dengan Google: ${err.message || err}`);
    }
  };

  const handleDirectLogout = async () => {
    await logout();
    setGoogleUser(null);
    setGoogleAccessToken(null);
    setUserSpreadsheets([]);
  };

  const handleCreateDirectSpreadsheet = async () => {
    if (!googleAccessToken) return;
    const confirmCreate = window.confirm(
      "Apakah Anda ingin membuat file Google Spreadsheet baru di Google Drive Anda untuk database IEPK?\n\nFile ini akan otomatis diinisialisasi dengan template tab-tab standar."
    );
    if (!confirmCreate) return;

    setIsCreatingSheet(true);
    setDirectSyncStatus('Membuat Spreadsheet Baru...');
    try {
      const sheet = await createSpreadsheet(googleAccessToken, 'Database Evaluasi IEPK Papua Tengah');
      setDirectSpreadsheetId(sheet.id);
      setDirectSpreadsheetUrl(sheet.webViewLink || '');
      localStorage.setItem('smii_direct_spreadsheet_id', sheet.id);
      localStorage.setItem('smii_direct_spreadsheet_url', sheet.webViewLink || '');
      if (onSetSpreadsheetId) {
        onSetSpreadsheetId(sheet.id);
      }
      
      // Auto-push current local state immediately!
      setDirectSyncStatus('Mengunggah data aktif ke spreadsheet baru...');
      await pushDataToSheets(googleAccessToken, sheet.id, {
        users,
        personnel: personnelList,
        scoresByYear,
        indicatorYears,
      });

      setDirectSyncStatus(`Spreadsheet berhasil dibuat! Terhubung: "Database Evaluasi IEPK Papua Tengah"`);
      alert(`SUKSES!\n\nSpreadsheet Baru "Database Evaluasi IEPK Papua Tengah" berhasil dibuat di Google Drive Anda.\n\nSemua data lokal aktif Anda telah diunggah ke dalamnya.`);
      
      // Refresh list
      fetchDriveSpreadsheets(googleAccessToken);
    } catch (err: any) {
      setDirectSyncStatus(`Gagal membuat spreadsheet: ${err.message || err}`);
      alert(`Gagal membuat spreadsheet: ${err.message || err}`);
    } finally {
      setIsCreatingSheet(false);
    }
  };

  const handleSelectSpreadsheet = (sheetId: string, sheetName: string, webLink?: string) => {
    setDirectSpreadsheetId(sheetId);
    const viewUrl = webLink || `https://docs.google.com/spreadsheets/d/${sheetId}/edit`;
    setDirectSpreadsheetUrl(viewUrl);
    localStorage.setItem('smii_direct_spreadsheet_id', sheetId);
    localStorage.setItem('smii_direct_spreadsheet_url', viewUrl);
    if (onSetSpreadsheetId) {
      onSetSpreadsheetId(sheetId);
    }
  };

  const handleDirectPull = async () => {
    if (!googleAccessToken || !directSpreadsheetId) return;
    const confirmImport = window.confirm(
      'PERINGATAN: Menarik data (PULL) akan menimpa SELURUH data lokal aplikasi yang aktif di browser ini (seperti Akun Pengguna, Daftar Personel, dan histori Nilai IEPK) dengan data di Google Spreadsheet terpilih!\n\nApakah Anda yakin ingin melanjutkan?'
    );
    if (!confirmImport) return;

    setIsDirectPulling(true);
    setDirectSyncStatus('Membaca & Memulihkan data dari Google Sheets...');
    try {
      const data = await pullDataFromSheets(googleAccessToken, directSpreadsheetId);
      
      let updateMsg = 'Sinkronisasi berhasil:';
      let itemCount = 0;

      if (data.users && data.users.length > 0) {
        onSetUsers(data.users);
        localStorage.setItem('smii_users', JSON.stringify(data.users));
        updateMsg += `\n• ${data.users.length} Akun Pengguna`;
        itemCount++;
      }
      if (data.personnelList && data.personnelList.length > 0) {
        onSetPersonnelList(data.personnelList);
        localStorage.setItem('smii_personnel_list', JSON.stringify(data.personnelList));
        updateMsg += `\n• ${data.personnelList.length} Personel Pengawas`;
        itemCount++;
      }
      if (data.scoresByYear && Object.keys(data.scoresByYear).length > 0) {
        onSetScoresByYear(data.scoresByYear);
        localStorage.setItem('smii_iepk_scores_map_by_year_v1', JSON.stringify(data.scoresByYear));
        updateMsg += `\n• Scoring IEPK Tahunan Berhasil Dimuat`;
        itemCount++;
      }
      if (data.indicatorYears && Object.keys(data.indicatorYears).length > 0) {
        onSetIndicatorYears(data.indicatorYears);
        localStorage.setItem('smii_indicator_years_v1', JSON.stringify(data.indicatorYears));
      }

      if (itemCount === 0) {
        throw new Error('Spreasheet kosong atau format data tab tidak dikenali. Pastikan sheet berisi tab "Users", "Personnel", "Scores" dengan baris header yang valid.');
      }

      setDirectSyncStatus('Seluruh data berhasil ditarik dari Google Sheets!');
      alert(`BERHASIL Sinkronisasi Tarik Data (PULL)!\n\n${updateMsg}\n\nSeluruh data aktif di browser Anda telah diperbarui.`);
    } catch (err: any) {
      setDirectSyncStatus(`Tarik data gagal: ${err.message || err}`);
      alert(`Gagal menarik data: ${err.message || err}`);
    } finally {
      setIsDirectPulling(false);
    }
  };

  const handleDirectPush = async () => {
    if (!googleAccessToken || !directSpreadsheetId) return;
    const confirmExport = window.confirm(
      'Apakah Anda yakin ingin Mengirim & Menimpa data di Google Spreadsheet terpilih dengan data lokal browser Anda?'
    );
    if (!confirmExport) return;

    setIsDirectPushing(true);
    setDirectSyncStatus('Mengunggah & Memperbarui baris data di Google Sheets...');
    try {
      await pushDataToSheets(googleAccessToken, directSpreadsheetId, {
        users,
        personnel: personnelList,
        scoresByYear,
        indicatorYears,
      });
      setDirectSyncStatus('Data berhasil didorong ke Google Sheets!');
      alert('SUKSES! Seluruh data lokal browser telah berhasil dikirim dan memperbarui file Google Spreadsheet Anda.');
    } catch (err: any) {
      setDirectSyncStatus(`Kirim data gagal: ${err.message || err}`);
      alert(`Gagal mengirim data: ${err.message || err}`);
    } finally {
      setIsDirectPushing(false);
    }
  };

  const handleToggleIntegrationMode = (mode: 'direct' | 'script') => {
    setIntegrationMode(mode);
    localStorage.setItem('smii_google_integration_mode', mode);
  };

  const downloadTableAsCSV = (tableName: 'Users' | 'Personnel' | 'Scores' | 'IndicatorYears') => {
    let headers: string[] = [];
    let rows: any[][] = [];
    let filename = `Template_Spreadsheet_${tableName}.csv`;

    if (tableName === 'Users') {
      headers = ['id', 'username', 'password', 'role', 'regionId'];
      rows = users.map(u => [
        u.id, 
        u.username, 
        u.password || '', 
        u.role, 
        u.regionId || ''
      ]);
    } else if (tableName === 'Personnel') {
      headers = ['id', 'nama', 'nip', 'pangkat', 'jabatan', 'jabatanStruktural', 'wilayahTugas', 'sertifikasi', 'status', 'email', 'telepon', 'jumlahKasus', 'gender'];
      rows = personnelList.map(p => [
        p.id,
        p.nama,
        p.nip || '',
        p.pangkat || '',
        p.jabatan || '',
        p.jabatanStruktural || '',
        p.wilayahTugas,
        JSON.stringify(p.sertifikasi || []),
        p.status,
        p.email || '',
        p.telepon || '',
        p.jumlahKasus || 0,
        p.gender || 'L'
      ]);
    } else if (tableName === 'Scores') {
      headers = ['year', 'indicatorId', 'regionId', 'score', 'buktiDukung', 'status', 'catatan', 'gdriveLink', 'anggaranDiklat', 'anggaranPengawasan', 'tanggalUpdate'];
      for (const yearStr in scoresByYear) {
        const year = Number(yearStr);
        const indicators = scoresByYear[yearStr];
        for (const indIdStr in indicators) {
          const indId = Number(indIdStr);
          const regions = indicators[indIdStr];
          for (const regId in regions) {
            const r = regions[regId];
            rows.push([
              year,
              indId,
              regId,
              r.score || 0,
              r.buktiDukung || 'Tidak ada dokumen yang dicantumkan',
              r.status || 'Belum',
              r.catatan || '',
              r.gdriveLink || '',
              r.anggaranDiklat || '',
              r.anggaranPengawasan || '',
              r.tanggalUpdate || '-'
            ]);
          }
        }
      }
    } else if (tableName === 'IndicatorYears') {
      headers = ['indicatorId', 'year'];
      for (const indId in indicatorYears) {
        rows.push([
          Number(indId),
          Number(indicatorYears[indId])
        ]);
      }
    }

    const escapeCSV = (val: any) => {
      if (val === null || val === undefined) return '';
      let str = String(val);
      if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        str = '"' + str.replace(/"/g, '""') + '"';
      }
      return str;
    };

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(escapeCSV).join(','))
    ].join('\n');

    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Trigger copied indicator fade-out
  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [copied]);

  const handleSaveUrl = (url: string) => {
    const cleanUrl = url.trim();
    setAppsScriptUrl(cleanUrl);
    localStorage.setItem('smii_google_apps_script_url', cleanUrl);
    if (onAppsScriptUrlChange) {
      onAppsScriptUrlChange(cleanUrl || null);
    }
  };

  const handleTestConnection = async () => {
    const urlClean = appsScriptUrl.trim();
    if (!urlClean) {
      setTestResult({ success: false, message: 'URL Apps Script Web App belum ditentukan!' });
      return;
    }
    
    // Check if it's the editor URL instead of /exec
    if (urlClean.includes('/edit') || urlClean.includes('/d/') || !urlClean.includes('/exec')) {
      setTestResult({
        success: false,
        message: 'Peringatan: URL yang Anda pasang adalah URL editor script atau dokumen spreadsheet, BUKAN URL Web App!\n\nSolusi: Buka kembali editor Google Apps Script Anda, klik "Deploy" di kanan atas -> Pilih "New deployment" -> Tipe deployment: "Web app" -> Pastikan bagian "Who has access" adalah "Anyone" -> Klik "Deploy", lalu salin Tautan/URL Web App yang diberikan (berakhiran "/exec").'
      });
      return;
    }

    setIsTestingConnection(true);
    setTestResult(null);
    try {
      // Standard fetch GET request with action parameter
      const targetUrl = `${urlClean}${urlClean.includes('?') ? '&' : '?'}action=test`;
      const res = await fetch(targetUrl);
      const data = await res.json();
      if (data && data.status === 'success') {
        setTestResult({
          success: true,
          message: data.message || 'Koneksi Berhasil! Google Apps Script siap memproses sinkronisasi data.'
        });
      } else {
        setTestResult({
          success: false,
          message: data && data.message ? data.message : 'Format respons Google Apps Script tidak sesuai.'
        });
      }
    } catch (e: any) {
      setTestResult({
        success: false,
        message: `Gagal berkomunikasi dengan Apps Script. Hal ini hampir selalu disebabkan oleh salah satu dari 2 kendala berikut:\n\n1. Otorisasi & Hak Akses (Wajib "Anyone"): Masuk ke menu "Deploy" -> "New deployment" pada Apps Script Anda. Pastikan opsi "Who has access" diatur ke "Anyone" (Siapa saja, tanpa login). Jika diatur ke "Only myself" atau akun internal, browser akan memblokir request karena masalah CORS/Login.\n\n2. Belum Di-Authorise: Saat pertama kali men-deploy web app, Google memerlukan izin akses spreadsheet. Pastikan Anda sudah memberikan izin (klik Advanced -> Go to ... (unsafe) -> Allow) agar API berjalan.\n\n3. Kode Baru Belum Di-update Versinya: Jika Anda baru saja mengedit Kode.gs, Anda perlu meluncurkan deployment versi baru dengan cara: Deploy -> Manage deployments -> Klik Edit (ikon pensil) -> Pilih "New version" di dropdown versi -> Klik Deploy.`
      });
    } finally {
      setIsTestingConnection(false);
    }
  };

  const handlePullData = async () => {
    if (!appsScriptUrl.trim()) {
      alert('Tentukan URL Google Apps Script terlebih dahulu!');
      return;
    }
    const confirmImport = window.confirm(
      'PERINGATAN: Menarik data (PULL) akan menimpa SELURUH data lokal aplikasi yang aktif saat ini (Daftar Pengguna, Daftar Personil, Nilai IEPK) dengan file database di Google Spreadsheet Anda!\n\nApakah Anda yakin ingin melanjutkan?'
    );
    if (!confirmImport) return;

    setIsSyncingPull(true);
    setSyncStatus('Menghubungkan & Membaca Google Spreadsheet...');
    try {
      const res = await fetch(appsScriptUrl.trim());
      const data = await res.json();
      
      if (data && data.status === 'success') {
        let updateMsg = 'Sinkronisasi berhasil:';
        
        if (data.users && Array.isArray(data.users) && data.users.length > 0) {
          onSetUsers(data.users);
          localStorage.setItem('smii_users', JSON.stringify(data.users));
          updateMsg += `\n• ${data.users.length} Akun Pengguna`;
        }
        if (data.personnelList && Array.isArray(data.personnelList)) {
          onSetPersonnelList(data.personnelList);
          localStorage.setItem('smii_personnel_list', JSON.stringify(data.personnelList));
          updateMsg += `\n• ${data.personnelList.length} Personel Pengawas`;
        }
        if (data.scoresByYear && typeof data.scoresByYear === 'object') {
          onSetScoresByYear(data.scoresByYear);
          localStorage.setItem('smii_iepk_scores_map_by_year_v1', JSON.stringify(data.scoresByYear));
          updateMsg += `\n• Scoring IEPK Tahunan Berhasil Dimuat`;
        }
        if (data.indicatorYears && typeof data.indicatorYears === 'object') {
          onSetIndicatorYears(data.indicatorYears);
          localStorage.setItem('smii_indicator_years_v1', JSON.stringify(data.indicatorYears));
        }
        
        setSyncStatus('Sinkronisasi Sukses! Data lokal bersumber dari Google Sheets.');
        alert(`BERHASIL Sinkronisasi Tarik Data (PULL)!\n\n${updateMsg}\n\nSeluruh item data di browser lokal ini telah diperbarui.`);
      } else {
        const errorDetail = data && data.message ? data.message : 'Format JSON respons tidak valid.';
        setSyncStatus(`Gagal Membaca: ${errorDetail}`);
        alert(`Gagal menarik data dari Google Spreadsheet:\n${errorDetail}`);
      }
    } catch (e: any) {
      setSyncStatus(`Gagal Menghubungkan: ${e.message || e}`);
      alert(`Gagal melakukan koneksi data. Detail: ${e.message || e}`);
    } finally {
      setIsSyncingPull(false);
    }
  };

  const handlePushData = async () => {
    if (!appsScriptUrl.trim()) {
      alert('Tentukan URL Google Apps Script terlebih dahulu!');
      return;
    }
    const confirmExport = window.confirm(
      'KONFIRMASI: Apakah Anda yakin ingin MENGIRIM / MENULIS seluruh data browser lokal saat ini ke Google Spreadsheet?\n\nIni akan menimpa / mengganti data lama di Spreadsheet Anda.'
    );
    if (!confirmExport) return;

    setIsSyncingPush(true);
    setSyncStatus('Menyiapkan payload data lokal...');
    try {
      const payload = {
        action: 'writeAll',
        users,
        personnelList,
        scoresByYear,
        indicatorYears
      };
      
      const res = await fetch(appsScriptUrl.trim(), {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      if (data && data.status === 'success') {
        setSyncStatus('Ekspor Berhasil! Spreadsheet telah di-update.');
        alert('BERHASIL Sinkronisasi Kirim Data (PUSH)!\n\nSeluruh data lokal yang aktif saat ini telah berhasil diekspor dan disimpan ke Google Spreadsheet Anda.');
      } else {
        const errorDetail = data && data.message ? data.message : 'Masalah pemrosesan script.';
        setSyncStatus(`Integrasi Gagal: ${errorDetail}`);
        alert(`Gagal menyimpan ke Spreadsheet:\n${errorDetail}`);
      }
    } catch (e: any) {
      setSyncStatus(`Gagal Mentransfer: ${e.message || e}`);
      alert(`Gagal mengirim data. Pastikan Apps Script Web App dikonfigurasi sebagai POST handler yang tepat. Detail: ${e.message || e}`);
    } finally {
      setIsSyncingPush(false);
    }
  };

  const openEditModal = (user: AppUser) => {
    setEditingUser(user);
    setEditUsername(user.username);
    setEditPassword(user.password);
    setEditRole(user.role);
    setEditRegionId(user.regionId || REGIONS[0]?.id || '');
    setEditErrorMsg('');
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditErrorMsg('');

    const cleanUsername = editUsername.trim().toLowerCase();
    const cleanPassword = editPassword.trim();

    if (!cleanUsername) {
      setEditErrorMsg('Username wajib diisi.');
      return;
    }

    if (cleanUsername.length < 3) {
      setEditErrorMsg('Username minimal berisi 3 karakter.');
      return;
    }

    if (!cleanPassword) {
      setEditErrorMsg('Password wajib diisi.');
      return;
    }

    if (cleanPassword.length < 4) {
      setEditErrorMsg('Password minimal berisi 4 karakter.');
      return;
    }

    const isDuplicate = users.some(u => 
      u.id !== editingUser.id && u.username.toLowerCase() === cleanUsername
    );
    if (isDuplicate) {
      setEditErrorMsg(`User dengan username "${cleanUsername}" sudah terdaftar.`);
      return;
    }

    const updatedUser: AppUser = {
      id: editingUser.id,
      username: editUsername.trim(),
      password: cleanPassword,
      role: editRole,
      ...(editRole === 'pemda' ? { regionId: editRegionId } : {})
    };

    onUpdateUser(updatedUser);
    setIsEditModalOpen(false);
    setEditingUser(null);
    setSuccessMsg(`Kredensial akun "${editUsername}" berhasil diperbarui.`);
  };

  const handleConfirmDeleteUser = () => {
    if (deleteConfirmationId) {
      onDeleteUser(deleteConfirmationId);
      setDeleteConfirmationId(null);
    }
  };

  // Handle addition
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanUsername = username.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanUsername) {
      setErrorMsg('Username wajib diisi.');
      return;
    }

    if (cleanUsername.length < 3) {
      setErrorMsg('Username minimal berisi 3 karakter.');
      return;
    }

    if (!cleanPassword) {
      setErrorMsg('Password wajib diisi.');
      return;
    }

    if (cleanPassword.length < 4) {
      setErrorMsg('Password minimal berisi 4 karakter.');
      return;
    }

    // Check if duplicate
    const isDuplicate = users.some(u => u.username.toLowerCase() === cleanUsername);
    if (isDuplicate) {
      setErrorMsg(`User dengan username "${cleanUsername}" sudah terdaftar.`);
      return;
    }

    // Prepare credentials
    const newUser: AppUser = {
      id: `usr-${Date.now()}`,
      username: username.trim(), // Keep original casing preference, but saved
      password: cleanPassword,
      role,
      ...(role === 'pemda' ? { regionId: selectedRegionId } : {})
    };

    onAddUser(newUser);
    setSuccessMsg(`User "${username}" (${role === 'admin' ? 'Administrator' : 'PEMDA'}) berhasil ditambahkan.`);
    
    // Clear form
    setUsername('');
    setPassword('');
    setRole('pemda');
    setSelectedRegionId(REGIONS[0]?.id || '');
  };

  // Get matching Region Name
  const getRegionName = (regionId?: string) => {
    if (!regionId) return '-';
    const found = REGIONS.find(r => r.id === regionId);
    return found ? found.name : regionId;
  };

  // Filtered users
  const filteredUsers = users.filter(usr => 
    usr.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
    usr.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
    getRegionName(usr.regionId).toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      
      {/* Column 1: Add User Form */}
      <div className="lg:col-span-1 bg-[#161B22] border border-[#30363D] rounded-xl p-5 shadow-lg text-left self-start">
        <div className="flex items-center gap-2 mb-4 border-b border-[#30363D] pb-3">
          <UserPlus size={18} className="text-[#C29E5E]" />
          <h3 className="font-serif font-bold text-white text-base">Tambah Akun Pengguna</h3>
        </div>

        {errorMsg && (
          <div className="bg-red-950/40 border border-red-500/30 rounded-lg p-3 text-red-400 text-xs flex items-start gap-2 mb-4">
            <AlertCircle size={14} className="shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-lg p-3 text-emerald-400 text-xs flex items-start gap-2 mb-4">
            <UserCheck size={14} className="shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5 font-mono">
              Username Login
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-500">
                <User size={13} />
              </span>
              <input 
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="cth: pemdanabire"
                className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg py-2 pl-9 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white transition-all font-mono"
              />
            </div>
            <p className="text-[9px] text-gray-500 mt-1 font-mono">Akan divalidasi keunikan nama penggunanya.</p>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5 font-mono">
              Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-500">
                <Lock size={13} />
              </span>
              <input 
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="password minimal 4 abjad"
                className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg py-2 pl-9 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white transition-all font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5 font-mono">
              Role / Hak Akses
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole('pemda')}
                className={`py-2 px-3 rounded-lg border text-xs font-bold font-mono transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  role === 'pemda' 
                    ? 'bg-[#C29E5E15] border-[#C29E5E] text-[#C29E5E]' 
                    : 'bg-[#0D1117] border-[#30363D] text-gray-400 hover:border-gray-600'
                }`}
              >
                <Building2 size={12} />
                <span>PEMDA</span>
              </button>
              <button
                type="button"
                onClick={() => setRole('admin')}
                className={`py-2 px-3 rounded-lg border text-xs font-bold font-mono transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  role === 'admin' 
                    ? 'bg-[#E25C3E15] border-red-500/50 text-red-400' 
                    : 'bg-[#0D1117] border-[#30363D] text-gray-400 hover:border-gray-600'
                }`}
              >
                <Shield size={12} />
                <span>ADMIN PUSAT</span>
              </button>
            </div>
          </div>

          {role === 'pemda' && (
            <div className="animate-fade-in">
              <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5 font-mono">
                Tagging Wilayah Kerja Daerah
              </label>
              <select
                value={selectedRegionId}
                onChange={(e) => setSelectedRegionId(e.target.value)}
                className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white transition-all font-serif"
              >
                {REGIONS.map(reg => (
                  <option key={reg.id} value={reg.id} className="font-sans">
                    {reg.name}
                  </option>
                ))}
              </select>
              <p className="text-[9.5px] text-gray-400 mt-1.5 leading-relaxed bg-[#C29E5E10] border border-[#C29E5E20] p-2 rounded">
                <strong>Otoritas Terkunci:</strong> Pengguna PEMDA daerah ini hanya akan dapat mengakses, melihat, dan memperbarui berkas Parameter IEPK khusus pada baris dan kolom <strong>{getRegionName(selectedRegionId)}</strong>.
              </p>
            </div>
          )}

          {role === 'admin' && (
            <div className="bg-red-950/20 border border-red-500/20 p-2.5 rounded-lg text-[9.5px] text-red-300 leading-normal animate-fade-in">
              <strong>Power Terbuka:</strong> Akun Administrator Pusat memiliki kontrol penuh atas seluruh 9 daerah kabupaten dan mengelola data personil pengawasan.
            </div>
          )}

          <button
            type="submit"
            className="w-full bg-[#C29E5E] hover:bg-[#b08e50] text-[#0B0E14] font-bold py-2 px-4 rounded-lg text-xs mt-2 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md"
          >
            <UserPlus size={14} />
            <span>Simpan Akun Pengguna</span>
          </button>

        </form>
      </div>

      {/* Column 2: Users Table View */}
      <div className="lg:col-span-2 bg-[#161B22] border border-[#30363D] rounded-xl p-5 shadow-lg text-left flex flex-col justify-between">
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#30363D] pb-3 gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Users size={18} className="text-[#C29E5E]" />
              <h3 className="font-serif font-bold text-white text-base">Arsip Kredensial Pengguna</h3>
              <span className="text-[10px] bg-[#30363D] text-gray-300 font-mono font-bold px-2 py-0.5 rounded-full shrink-0">
                {users.length} Akun
              </span>
            </div>

            {/* Simple Search */}
            <div className="relative sm:max-w-xs w-full">
              <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 text-gray-500">
                <Search size={12} />
              </span>
              <input 
                type="text"
                placeholder="Cari kata kunci..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-[#0D1117] border border-[#30363D] rounded-lg py-1 pl-8 pr-2.5 text-xs text-gray-200 focus:outline-none focus:border-[#C29E5E] font-mono"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#30363D] bg-[#0E131F]">
            <table className="min-w-full divide-y divide-[#30363D] table-auto">
              <thead>
                <tr className="bg-[#161B22]/60 text-gray-400 font-mono text-[9px] uppercase tracking-wider text-left">
                  <th className="px-4 py-2.5 font-bold">Username</th>
                  <th className="px-4 py-2.5 font-bold">Password</th>
                  <th className="px-4 py-2.5 font-bold">Hak Akses</th>
                  <th className="px-3 py-2.5 font-bold">Tag Daerah</th>
                  <th className="px-3 py-2.5 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#30363D] text-xs font-mono">
                {filteredUsers.map((usr) => {
                  const isCurrent = currentUser?.id === usr.id;
                  return (
                    <tr key={usr.id} className="hover:bg-gray-800/40 transition-colors">
                      <td className="px-4 py-3 font-semibold text-gray-100 flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${usr.role === 'admin' ? 'bg-red-500' : 'bg-emerald-400'}`}></span>
                        <span>{usr.username}</span>
                        {isCurrent && (
                          <span className="text-[8px] bg-sky-950 text-sky-400 border border-sky-500/20 font-bold px-1 py-0.2 rounded uppercase shrink-0">
                            Aktif
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-[11px] font-mono">
                        {usr.password || '••••••'}
                      </td>
                      <td className="px-4 py-3">
                        {usr.role === 'admin' ? (
                          <span className="text-[10px] text-red-400 bg-red-950/30 border border-red-500/20 font-bold px-2 py-0.5 rounded">
                            ADMIN PUSAT
                          </span>
                        ) : (
                          <span className="text-[10px] text-emerald-400 bg-emerald-950/30 border border-emerald-500/20 font-bold px-2 py-0.5 rounded">
                            PEMDA
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-[10.5px] font-serif font-medium text-gray-300">
                        {usr.role === 'admin' ? (
                          <span className="text-gray-500 font-mono italic">Semua Daerah (9/9)</span>
                        ) : (
                          <span className="text-[#C29E5E]">{getRegionName(usr.regionId)}</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openEditModal(usr)}
                            className="p-1.5 rounded text-gray-400 hover:text-[#C29E5E] hover:bg-[#C29E5E15] transition-colors cursor-pointer"
                            title="Ubah Akun Pengguna"
                          >
                            <Edit2 size={13} />
                          </button>
                          
                          <button
                            onClick={() => {
                              if (isCurrent) {
                                alert('Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif login.');
                                return;
                              }
                              if (usr.username.toLowerCase() === 'admin') {
                                alert('Akun master administrator bawaan sistem ("admin") tidak boleh dihapus untuk mencegah lockout.');
                                return;
                              }
                              setDeleteConfirmationId(usr.id);
                            }}
                            disabled={isCurrent || usr.username.toLowerCase() === 'admin'}
                            className={`p-1.5 rounded transition-colors ${
                              isCurrent || usr.username.toLowerCase() === 'admin'
                                ? 'opacity-30 cursor-not-allowed text-gray-650'
                                : 'text-gray-400 hover:text-red-400 hover:bg-red-950/20 cursor-pointer'
                            }`}
                            title="Hapus Akun Pengguna"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-gray-500 font-mono text-xs">
                      Tidak ditemukan kecocokan akun pengguna.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-4 bg-[#0D1117] border border-[#30363D] p-3.5 rounded-lg flex items-start gap-2.5">
          <AlertCircle size={15} className="text-gray-400 shrink-0 mt-0.5" />
          <p className="text-[10px] text-gray-500 leading-relaxed font-mono">
            <strong>Catatan Keamanan:</strong> Hak akses & password tersimpan di dalam LocalStorage di browser ini. Perubahan akun real-time membatasi langsung akses regional saat login kembali atau berganti sesi.
          </p>
        </div>

      </div>

      {/* Edit User Modal Dialog Overlay */}
      {isEditModalOpen && editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in font-sans">
          <div className="bg-[#161B22] border border-[#30363D] w-full max-w-md rounded-xl p-5 shadow-2xl text-left relative">
            <button
              onClick={() => {
                setIsEditModalOpen(false);
                setEditingUser(null);
              }}
              className="absolute top-4 right-4 text-gray-400 hover:text-white hover:bg-gray-800 p-1 rounded-lg transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>

            <div className="flex items-center gap-2 mb-4 border-b border-[#30363D] pb-3">
              <Edit2 size={16} className="text-[#C29E5E]" />
              <h3 className="font-serif font-bold text-white text-base">Ubah Kredensial Pengguna</h3>
            </div>

            {editErrorMsg && (
              <div className="bg-red-950/40 border border-red-500/30 rounded-lg p-3 text-red-400 text-xs flex items-start gap-2 mb-4 font-mono">
                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                <span>{editErrorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5 font-mono">
                  Username Login
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-405">
                    <User size={13} />
                  </span>
                  <input 
                    type="text"
                    required
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    placeholder="cth: pemdanabire"
                    className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg py-2 pl-9 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white transition-all font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5 font-mono">
                  Password Baru
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-405">
                    <Lock size={13} />
                  </span>
                  <input 
                    type="text"
                    required
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    placeholder="password minimal 4 abjad"
                    className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg py-2 pl-9 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white transition-all font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5 font-mono">
                  Role / Hak Akses
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditRole('pemda')}
                    className={`py-2 px-3 rounded-lg border text-xs font-bold font-mono transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      editRole === 'pemda' 
                        ? 'bg-[#C29E5E15] border-[#C29E5E] text-[#C29E5E]' 
                        : 'bg-[#0D1117] border-[#30363D] text-gray-400 hover:border-gray-605'
                    }`}
                  >
                    <Building2 size={12} />
                    <span>PEMDA</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditRole('admin')}
                    disabled={editingUser.username.toLowerCase() === 'admin'}
                    className={`py-2 px-3 rounded-lg border text-xs font-bold font-mono transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      editRole === 'admin' 
                        ? 'bg-[#E25C3E15] border-red-500/50 text-red-400' 
                        : 'bg-[#0D1117] border-[#30363D] text-gray-400 hover:border-gray-650'
                    }`}
                    title={editingUser.username.toLowerCase() === 'admin' ? "Role Super Admin bawaan tidak dapat diubah" : ""}
                  >
                    <Shield size={12} />
                    <span>ADMIN PUSAT</span>
                  </button>
                </div>
              </div>

              {editRole === 'pemda' && (
                <div className="animate-fade-in font-mono">
                  <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5">
                    Tagging Wilayah Kerja Daerah
                  </label>
                  <select
                    value={editRegionId}
                    onChange={(e) => setEditRegionId(e.target.value)}
                    className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white transition-all font-serif"
                  >
                    {REGIONS.map(reg => (
                      <option key={reg.id} value={reg.id} className="font-sans">
                        {reg.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-3 border-t border-[#30363D] font-mono">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingUser(null);
                  }}
                  className="flex-1 bg-[#161B22] border border-[#30363D] hover:bg-gray-800 text-gray-300 font-bold py-2 rounded-lg text-xs transition-all cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-[#C29E5E] hover:bg-[#b08e50] text-[#0B0E14] font-bold py-2 rounded-lg text-xs transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <UserCheck size={13} />
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Delete Confirmation Modal */}
      {deleteConfirmationId && (() => {
        const targetUser = users.find(u => u.id === deleteConfirmationId);
        return (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in animate-duration-150">
            <div className="bg-[#161B22] rounded-xl shadow-2xl border border-rose-500/20 max-w-sm w-full overflow-hidden text-left">
              <div className="bg-rose-950/20 border-b border-rose-500/20 px-5 py-4 flex items-center justify-between font-mono">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-rose-450">
                  Konfirmasi Hapus Pengguna
                </h4>
                <button 
                  onClick={() => setDeleteConfirmationId(null)}
                  className="text-gray-400 hover:text-white"
                >
                  <X size={17} />
                </button>
              </div>
              <div className="p-5 space-y-4">
                <p className="text-xs text-gray-300 leading-relaxed">
                  Apakah Anda benar-benar yakin ingin menghapus akun pengguna berikut dari sistem? Tindakan ini <strong className="text-rose-400 font-bold">tidak dapat dibatalkan</strong>.
                </p>
                {targetUser && (
                  <div className="bg-[#0D1117] border border-[#30363D] p-3 rounded-lg text-xs space-y-1 font-mono">
                    <p className="font-bold text-white">Nama Pengguna: {targetUser.username}</p>
                    <p className="text-gray-500 font-mono text-[10px]">Peran: {targetUser.role.toUpperCase()}</p>
                    {targetUser.regionId && (
                      <p className="text-gray-400 text-[11px] font-sans">
                        Wilayah: {REGIONS.find(r => r.id === targetUser.regionId)?.name || targetUser.regionId}
                      </p>
                    )}
                  </div>
                )}
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button 
                    type="button"
                    onClick={() => setDeleteConfirmationId(null)}
                    className="px-3 py-1.5 bg-[#0D1117] hover:bg-[#1C2128] border border-[#30363D] rounded-lg font-bold text-gray-400 text-xs cursor-pointer transition-colors"
                  >
                    Batal
                  </button>
                  <button 
                    type="button"
                    onClick={handleConfirmDeleteUser}
                    className="px-3 py-1.5 bg-rose-650 hover:bg-rose-700 text-white rounded-lg font-bold text-xs shadow-sm cursor-pointer transition-colors"
                  >
                    Ya, Hapus Akun
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* GOOGLE SPREADSHEET (APPS SCRIPT) INTEGRATION MODULE */}
      <div className="lg:col-span-3 bg-[#111622] rounded-xl border-2 border-[#C29E5E30] p-6 text-left mt-8 relative overflow-hidden shadow-xl">
        {/* Subtle decorative background glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#C29E5E]/5 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
        <div className="absolute -bottom-10 -left-10 w-48 h-48 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>

        {/* Title & Badge */}
        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[#30363D] pb-4 gap-4 relative z-10">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#C29E5E15] text-[#C29E5E] rounded-lg border border-[#C29E5E30]">
              <Database size={22} className="animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif font-bold text-white text-lg">Integrasi Google Spreadsheet (Cloud Database)</h3>
                <span className="text-[9px] font-mono bg-[#C29E5E15] text-[#C29E5E] border border-[#C29E5E35] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                  Apps Script v1.0
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-1">
                Gunakan Google Spreadsheet sebagai database pusat penyimpanan permanen Anda secara gratis via Google Apps Script Web App.
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2 font-mono text-[10px]">
            <span className="text-gray-400">Status Database:</span>
            {appsScriptUrl.trim() ? (
              <span className="flex items-center gap-1 bg-emerald-950/40 text-emerald-400 border border-emerald-500/20 px-2.5 py-1 rounded font-bold">
                <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping"></span>
                Terkonfigurasi
              </span>
            ) : (
              <span className="flex items-center gap-1 bg-gray-900 text-gray-500 border border-[#30363D] px-2.5 py-1 rounded font-bold">
                Belum Terhubung
              </span>
            )}
          </div>
        </div>

        {/* Integration Mode Selector */}
        <div className="flex flex-wrap gap-2 mt-4 relative z-10 border-b border-[#30363D] pb-3">
          <button
            type="button"
            onClick={() => handleToggleIntegrationMode('direct')}
            className={`px-4 py-2 text-xs font-serif font-bold rounded-lg transition-all focus:outline-none cursor-pointer flex items-center gap-2 border ${
              integrationMode === 'direct'
                ? 'bg-[#C29E5E]/15 text-[#C29E5E] border-[#C29E5E]/45'
                : 'bg-[#161B22] text-gray-400 border-transparent hover:text-gray-200'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Metode 1: Integrasi Akun Google (Rekomendasi - Instan & Cepat)
          </button>
          <button
            type="button"
            onClick={() => handleToggleIntegrationMode('script')}
            className={`px-4 py-2 text-xs font-serif font-bold rounded-lg transition-all focus:outline-none cursor-pointer flex items-center gap-2 border ${
              integrationMode === 'script'
                ? 'bg-[#C29E5E]/15 text-[#C29E5E] border-[#C29E5E]/45'
                : 'bg-[#161B22] text-gray-400 border-transparent hover:text-gray-200'
            }`}
          >
            <span>🛠️</span>
            Metode 2: Google Apps Script Web App (Manual - Kontrol Script)
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mt-6 relative z-10">
          {/* LEFT: Configure & Actions (Col-span-2) */}
          <div className="lg:col-span-2 space-y-5">
            {integrationMode === 'direct' ? (
              // --- DIRECT GOOGLE WORKSPACE SYNC ---
              <div className="space-y-4">
                {/* Auth Login Box */}
                <div className="bg-[#161B22] border border-[#30363D] rounded-xl p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-[#30363D] pb-2">
                    <h4 className="text-xs font-bold text-gray-200">Sesi Akun Google</h4>
                    <span className="text-[9px] px-1.5 py-0.5 rounded font-mono bg-emerald-950 text-emerald-400 border border-emerald-500/20">NATIVE</span>
                  </div>

                  {!googleUser ? (
                    <div className="space-y-3">
                      <p className="text-[10.5px] text-gray-400 leading-relaxed">
                        Hubungkan akun Google Drive & Google Sheets Anda untuk sinkronisasi satu-klik dan unggah langsung berkas bukti dukung.
                      </p>
                      <button
                        type="button"
                        onClick={handleDirectLogin}
                        className="w-full py-2 px-4 bg-white hover:bg-gray-100 text-gray-900 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer border border-gray-300"
                      >
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
                          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22c-.87-2.6-2.3-4.53-2.3-4.53z" fill="#FBBC05"/>
                          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                        </svg>
                        <span>Masuk dengan Akun Google</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2.5 bg-[#0D1117] p-2.5 rounded-lg border border-[#30363D]">
                        {googleUser.photoURL ? (
                          <img src={googleUser.photoURL} alt="Google Avatar" className="w-8 h-8 rounded-full border border-gray-600" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="w-8 h-8 bg-indigo-950/25 text-[#9EC9FF] rounded-full border border-indigo-500/20 flex items-center justify-center font-bold font-mono text-xs uppercase">
                            {googleUser.email ? googleUser.email.slice(0, 2) : 'G'}
                          </div>
                        )}
                        <div className="flex-1 min-w-0 flex flex-col">
                          <p className="font-bold text-white text-[11px] truncate">{googleUser.displayName || 'Akun Google'}</p>
                          <p className="text-[9.5px] text-gray-500 truncate">{googleUser.email}</p>
                        </div>
                        <button
                          type="button"
                          onClick={handleDirectLogout}
                          className="px-2 py-1 bg-red-950/20 hover:bg-red-900/30 border border-red-500/25 text-red-400 hover:text-red-300 rounded text-[9.5px] font-bold cursor-pointer transition-colors"
                        >
                          Keluar
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Target Google Sheets Box */}
                {googleUser && (
                  <div className="bg-[#161B22] border border-[#30363D] rounded-xl p-4 shadow-sm space-y-4">
                    <div className="flex items-center justify-between border-b border-[#30363D] pb-1.5">
                      <h4 className="text-xs font-bold text-gray-200">GSheets Target</h4>
                      <button
                        type="button"
                        onClick={handleCreateDirectSpreadsheet}
                        disabled={isCreatingSheet}
                        className="px-2 py-1 bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/25 text-emerald-400 text-[10px] font-mono font-bold rounded flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        {isCreatingSheet ? <RefreshCw size={11} className="animate-spin" /> : <span>✨ Buat Baru</span>}
                      </button>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-[9.5px] font-mono text-[#C29E5E] uppercase tracking-wider mb-1.5">
                          Hubungkan ke Spreadsheet Google Drive Anda
                        </label>
                        <select
                          value={directSpreadsheetId}
                          onChange={(e) => {
                            const selectedOption = e.target.options[e.target.selectedIndex];
                            const webLink = selectedOption.getAttribute('data-link') || '';
                            const text = selectedOption.text;
                            handleSelectSpreadsheet(e.target.value, text, webLink);
                          }}
                          className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs text-white focus:outline-none"
                        >
                          <option value="">-- Pilih spreadsheet dari Google Drive Anda --</option>
                          {userSpreadsheets.map(sheet => (
                            <option key={sheet.id} value={sheet.id} data-link={sheet.webViewLink}>
                              {sheet.name}
                            </option>
                          ))}
                        </select>
                        {isSearchingSheets && (
                          <div className="flex items-center gap-1.5 text-[10px] text-gray-400 mt-1">
                            <RefreshCw size={10} className="animate-spin" />
                            <span>Memindai Google Drive Anda...</span>
                          </div>
                        )}
                      </div>

                      {directSpreadsheetId && (
                        <div className="bg-[#0D1117] border border-[#30363D] p-2.5 rounded-lg text-[10.5px] space-y-1">
                          <p className="text-gray-400 truncate">ID: <span className="font-mono text-gray-300">{directSpreadsheetId}</span></p>
                          {directSpreadsheetUrl && (
                            <a
                              href={directSpreadsheetUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#C29E5E] hover:underline inline-flex items-center gap-1 text-[10px] font-semibold"
                            >
                              <span>Buka File Spreadsheet ↗</span>
                              <ExternalLink size={10} />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Direct Actions Panel */}
                {googleUser && directSpreadsheetId && (
                  <div className="bg-[#161B22] border border-[#30363D] rounded-xl p-4 space-y-4">
                    <div className="border-b border-[#30363D] pb-1.5">
                      <h4 className="text-xs font-bold text-gray-200">Aksi Integrasi Langsung</h4>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={handleDirectPull}
                        disabled={isDirectPulling || isDirectPushing}
                        className="py-2.5 px-3 bg-[#0D1117] hover:bg-emerald-950/20 border border-[#30363D] text-emerald-450 text-xs font-bold font-mono rounded-lg transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {isDirectPulling ? (
                          <RefreshCw size={16} className="animate-spin text-emerald-400" />
                        ) : (
                          <Download size={16} className="text-emerald-400" />
                        )}
                        <span>TARIK DATA (PULL)</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDirectPush}
                        disabled={isDirectPulling || isDirectPushing}
                        className="py-2.5 px-3 bg-[#0D1117] hover:bg-[#C29E5E]/10 border border-[#30363D] text-[#C29E5E] text-xs font-bold font-mono rounded-lg transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {isDirectPushing ? (
                          <RefreshCw size={16} className="animate-spin" />
                        ) : (
                          <Upload size={16} />
                        )}
                        <span>KIRIM DATA (PUSH)</span>
                      </button>
                    </div>

                    {directSyncStatus && (
                      <div className="bg-[#0D1117] border border-[#30363D] p-2.5 rounded-lg text-[10px] font-mono text-gray-400 text-center animate-fade-in">
                        <span className="text-[#C29E5E] font-bold">Status:</span> <span className="text-gray-300">{directSyncStatus}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              // --- MANUAL GOOGLE APPS SCRIPT PATHWAY (PREVIOUS IMPLEMENTATION) ---
              <div className="space-y-5">
                {/* Input URL Box */}
                <div className="bg-[#161B22] border border-[#30363D] rounded-xl p-4 shadow-sm">
                  <label className="block text-[10px] font-mono font-bold text-[#C29E5E] uppercase tracking-wider mb-2">
                    URL Google Apps Script Web App
                  </label>
                  <textarea
                    value={appsScriptUrl}
                    onChange={(e) => handleSaveUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                    rows={2}
                    className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-[#C29E5E] font-mono leading-relaxed transition-all resize-none"
                  />
                  <p className="text-[9.5px] text-gray-500 mt-1.5 leading-relaxed">
                    Mekanisme penyimpanan tersinkronisasi dua arah. Web URL di atas otomatis tersimpan di memory browser Anda.
                  </p>
                </div>

                {/* Test Connection Button Panel */}
                <div className="bg-[#161B22] border border-[#30363D] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-gray-200">Uji Diagnostik Jalur Koneksi</h4>
                    <button
                      type="button"
                      onClick={handleTestConnection}
                      disabled={isTestingConnection || !appsScriptUrl.trim()}
                      className="px-3 py-1.5 bg-[#C29E5E] hover:bg-[#b08e50] disabled:bg-gray-800 disabled:text-gray-500 text-[#0B0E14] text-xs font-bold font-mono rounded-lg transition-all flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {isTestingConnection ? (
                        <>
                          <RefreshCw size={12} className="animate-spin" />
                          <span>Menguji...</span>
                        </>
                      ) : (
                        <>
                          <Play size={12} fill="currentColor" />
                          <span>Uji Koneksi</span>
                        </>
                      )}
                    </button>
                  </div>

                  {testResult && (
                    <div className={`p-3 rounded-lg border text-xs leading-relaxed font-mono transition-all animate-fade-in ${
                      testResult.success 
                        ? 'bg-emerald-950/20 border-emerald-500/20 text-emerald-300' 
                        : 'bg-rose-950/20 border-rose-500/20 text-rose-300'
                    }`}>
                      <div className="flex items-center gap-1.5 font-bold mb-1">
                        {testResult.success ? (
                          <CheckCircle2 size={14} className="text-emerald-400" />
                        ) : (
                          <XCircle size={14} className="text-rose-400" />
                        )}
                        <span>{testResult.success ? 'KONEKSI INTEGRASI SUKSES' : 'KONEKSI GAGAL'}</span>
                      </div>
                      <p className="text-[10.5px]">{testResult.message}</p>
                    </div>
                  )}
                </div>

                {/* Two-Way Sync Actions */}
                <div className="bg-[#161B22] border border-[#30363D] rounded-xl p-4 space-y-4">
                  <div className="border-b border-[#30363D] pb-2">
                    <h4 className="text-xs font-bold text-gray-200">Sinkronisasi Database 2-Arah</h4>
                    <p className="text-[10px] text-gray-500 mt-0.5">Lakukan pencadangan atau pemulihan berkas secara instan.</p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={handlePullData}
                      disabled={isSyncingPull || isSyncingPush || !appsScriptUrl.trim()}
                      className="py-2.5 px-3 bg-[#0D1117] hover:bg-emerald-950/20 border border-[#30363D] text-emerald-450 text-xs font-bold font-mono rounded-lg transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {isSyncingPull ? (
                        <RefreshCw size={16} className="animate-spin text-emerald-400" />
                      ) : (
                        <Download size={16} className="text-emerald-400" />
                      )}
                      <span>TARIK DATA (PULL)</span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePushData}
                      disabled={isSyncingPull || isSyncingPush || !appsScriptUrl.trim()}
                      className="py-2.5 px-3 bg-[#0D1117] hover:bg-[#C29E5E]/10 border border-[#30363D] text-[#C29E5E] text-xs font-bold font-mono rounded-lg transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {isSyncingPush ? (
                        <RefreshCw size={16} className="animate-spin" />
                      ) : (
                        <Upload size={16} />
                      )}
                      <span>KIRIM DATA (PUSH)</span>
                    </button>
                  </div>

                  {syncStatus && (
                    <div className="bg-[#0D1117] border border-[#30363D] p-2.5 rounded-lg text-[10px] font-mono text-gray-400 text-center animate-fade-in">
                      <span className="text-gray-500 font-bold">Status:</span> <span className="text-gray-300">{syncStatus}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Developer Docs / Details (Col-span-3) */}
          <div className="lg:col-span-3 bg-[#0D1117] border border-[#30363D] rounded-xl flex flex-col overflow-hidden">
            {/* Documentation Tabs */}
            <div className="bg-[#161B22] border-b border-[#30363D] px-3 pt-2 flex gap-1">
              <button
                type="button"
                onClick={() => setActiveDocTab('setup')}
                className={`px-4 py-2 text-xs font-serif font-bold rounded-t-lg transition-all focus:outline-none cursor-pointer ${
                  activeDocTab === 'setup'
                    ? 'bg-[#0D1117] text-[#C29E5E] border-t-2 border-t-[#C29E5E]'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                1. Cara Setup
              </button>
              <button
                type="button"
                onClick={() => setActiveDocTab('format')}
                className={`px-4 py-2 text-xs font-serif font-bold rounded-t-lg transition-all focus:outline-none cursor-pointer ${
                  activeDocTab === 'format'
                    ? 'bg-[#0D1117] text-[#C29E5E] border-t-2 border-t-[#C29E5E]'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                2. Format Database
              </button>
              <button
                type="button"
                onClick={() => setActiveDocTab('script')}
                className={`px-4 py-2 text-xs font-serif font-bold rounded-t-lg transition-all focus:outline-none cursor-pointer ${
                  activeDocTab === 'script'
                    ? 'bg-[#0D1117] text-[#C29E5E] border-t-2 border-t-[#C29E5E]'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                3. Kode Apps Script (.gs)
              </button>
            </div>

            {/* Tap Panel Content */}
            <div className="p-4 flex-1 text-xs leading-relaxed overflow-y-auto max-h-[350px]">
              
              {activeDocTab === 'setup' && (
                <div className="space-y-3.5 text-gray-300">
                  <h4 className="font-serif font-bold text-base text-white border-b border-[#30363D] pb-1.5 text-[#C29E5E]">
                    Panduan Setup Google Spreadsheet Database
                  </h4>
                  <p className="text-[11px] text-gray-400 leading-normal">
                    Ikuti 5 langkah mudah berikut untuk mengaktifkan sinkronisasi cloud database di program Anda:
                  </p>
                  <ol className="list-decimal pl-4 space-y-2 font-medium">
                    <li>
                      <strong className="text-white">Buat Spreadsheet Baru:</strong> Buka <a href="https://sheets.new" target="_blank" rel="noreferrer" className="text-indigo-400 hover:underline inline-flex items-center gap-0.5">sheets.new <span className="text-[10px]">↗</span></a> pada akun Google Drive Anda.
                    </li>
                    <li>
                      <strong className="text-white">Buka Apps Script:</strong> Pada Google Sheets, navigasikan ke menu <strong className="text-gray-100">Ekstensi (Extensions)</strong> &rarr; pilih <strong className="text-gray-100">Apps Script</strong>.
                    </li>
                    <li>
                      <strong className="text-white">Tempel Kode Node:</strong> Hapus kode default di workspace editor, buka tab <strong className="text-[#C29E5E] font-mono">3. Kode Apps Script (.gs)</strong> di atas, salin kode lengkapnya kemudian simpan.
                    </li>
                    <li>
                      <strong className="text-white">Deploy Aplikasi Web:</strong> Klik <strong className="text-gray-100">Deploy</strong> &rarr; <strong className="text-gray-100">New deployment</strong>. Pilih tipe <strong className="text-gray-100">Web app</strong>. Atur bagian <strong className="text-emerald-400">"Who has access"</strong> ke <strong className="text-emerald-400">"Anyone"</strong>. Klik "Deploy".
                    </li>
                    <li>
                      <strong className="text-white">Hubungkan:</strong> Salin link <strong className="text-gray-100">Web app URL</strong> yang diberikan oleh Google, lalu rekatkan ke kolom <strong className="text-white">URL Apps Script Web App</strong> di sebelah kiri.
                    </li>
                  </ol>
                  <div className="bg-[#161B22] p-2.5 rounded border border-[#30363D] text-[10px] text-gray-400 font-mono">
                    💡 <strong>Tips Keamanan:</strong> Jangan membagikan file Spreadsheet Anda sembarangan. Google Sheets ini bertindak sebagai database private utama Anda.
                  </div>
                </div>
              )}

              {activeDocTab === 'format' && (
                <div className="space-y-4">
                  <div className="border-b border-[#30363D] pb-1.5 flex items-center justify-between">
                    <h4 className="font-serif font-bold text-base text-[#C29E5E]">
                      Skema Format Header Tabel Spreadsheet & Unduh Template
                    </h4>
                    <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded font-mono font-bold uppercase">
                      4 Sheets Wajib
                    </span>
                  </div>
                  <p className="text-[11.5px] text-gray-400">
                    Gunakan tombol di bawah untuk mengunduh berkas data lokal aktif Anda dalam format spreadsheet (.csv). Anda dapat membuka berkas tersebut di Excel dan langsung menyalin isinya ke lembar kerja Google Sheets Anda.
                  </p>

                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <button
                      type="button"
                      onClick={() => downloadTableAsCSV('Users')}
                      className="py-2 px-3 bg-[#161B22] hover:bg-emerald-950/20 border border-[#30363D] text-white hover:text-[#C29E5E] text-xs font-mono font-bold rounded-lg flex items-center justify-between gap-1.5 transition-all cursor-pointer"
                    >
                      <span>1. Unduh Users.csv</span>
                      <Download size={14} className="text-[#C29E5E]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTableAsCSV('Personnel')}
                      className="py-2 px-3 bg-[#161B22] hover:bg-emerald-950/20 border border-[#30363D] text-white hover:text-[#C29E5E] text-xs font-mono font-bold rounded-lg flex items-center justify-between gap-1.5 transition-all cursor-pointer"
                    >
                      <span>2. Unduh Personnel.csv</span>
                      <Download size={14} className="text-[#C29E5E]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTableAsCSV('Scores')}
                      className="py-2 px-3 bg-[#161B22] hover:bg-emerald-950/20 border border-[#30363D] text-white hover:text-[#C29E5E] text-xs font-mono font-bold rounded-lg flex items-center justify-between gap-1.5 transition-all cursor-pointer"
                    >
                      <span>3. Unduh Scores.csv</span>
                      <Download size={14} className="text-[#C29E5E]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTableAsCSV('IndicatorYears')}
                      className="py-2 px-3 bg-[#161B22] hover:bg-emerald-950/20 border border-[#30363D] text-white hover:text-[#C29E5E] text-xs font-mono font-bold rounded-lg flex items-center justify-between gap-1.5 transition-all cursor-pointer"
                    >
                      <span>4. Unduh IndicatorYears.csv</span>
                      <Download size={14} className="text-[#C29E5E]" />
                    </button>
                  </div>

                  <div className="space-y-3 font-mono text-[10.5px]">
                    <div className="bg-[#161B22] p-2.5 rounded-lg border border-[#30363D]">
                      <span className="text-emerald-400 font-bold block mb-1">Sheet 1: Users (Pengguna)</span>
                      <p className="text-gray-400 mb-1">Menyimpan arsip akun password log-in dan tagging region.</p>
                      <code className="bg-black text-[#C29E5E] px-2 py-1 rounded block mt-1 overflow-x-auto text-[10px] whitespace-nowrap">
                        id | username | password | role | regionId
                      </code>
                    </div>

                    <div className="bg-[#161B22] p-2.5 rounded-lg border border-[#30363D]">
                      <span className="text-emerald-400 font-bold block mb-1">Sheet 2: Personnel (SDM Pengawas)</span>
                      <p className="text-gray-400 mb-1">Daftar personil pengawas APIP se-Papua Tengah beserta kompetensinya.</p>
                      <code className="bg-black text-[#C29E5E] px-2 py-1 rounded block mt-1 overflow-x-auto text-[10px] whitespace-nowrap">
                        id | nama | nip | pangkat | jabatan | jabatanStruktural | wilayahTugas | sertifikasi | status | email | telepon | jumlahKasus | gender
                      </code>
                    </div>

                    <div className="bg-[#161B22] p-2.5 rounded-lg border border-[#30363D]">
                      <span className="text-emerald-400 font-bold block mb-1">Sheet 3: Scores (Nilai Indeks IEPK)</span>
                      <p className="text-gray-400 mb-1">Histori nilai akhir indeks IEPK dari 12 parameter pada setiap kabupaten.</p>
                      <code className="bg-black text-[#C29E5E] px-2 py-1 rounded block mt-1 overflow-x-auto text-[10px] whitespace-nowrap">
                        year | indicatorId | regionId | score | buktiDukung | status | catatan | gdriveLink | anggaranDiklat | anggaranPengawasan | tanggalUpdate
                      </code>
                    </div>

                    <div className="bg-[#161B22] p-2.5 rounded-lg border border-[#30363D]">
                      <span className="text-emerald-400 font-bold block mb-1">Sheet 4: IndicatorYears (Target Tahun)</span>
                      <p className="text-gray-400 mb-1">Mengunci target tahun evaluasi pengerjaan masing-masing parameter IEPK.</p>
                      <code className="bg-black text-[#C29E5E] px-2 py-1 rounded block mt-1 overflow-x-auto text-[10px] whitespace-nowrap">
                        indicatorId | year
                      </code>
                    </div>
                  </div>
                </div>
              )}

              {activeDocTab === 'script' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-[#30363D] pb-1.5">
                    <h4 className="font-serif font-bold text-base text-[#C29E5E]">
                      Kode Google Apps Script (.gs)
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        const code = document.getElementById('apps-script-code-block')?.innerText;
                        if (code) {
                          navigator.clipboard.writeText(code);
                          setCopied(true);
                        }
                      }}
                      className="px-2.5 py-1 bg-gray-800 hover:bg-gray-700 text-gray-200 hover:text-white text-[10px] font-mono font-bold rounded flex items-center gap-1 cursor-pointer transition-all border border-[#30363D]"
                    >
                      {copied ? (
                        <>
                          <Check size={11} className="text-emerald-400" />
                          <span>Tersalin!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={11} />
                          <span>Salin Kode</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-gray-400">
                    Buka editor Google Apps Script Anda, tempel seluruh baris kode berikut ini, lalu klik <strong className="text-white">Save</strong> dan <strong className="text-white">Deploy</strong>:
                  </p>

                  <pre 
                    id="apps-script-code-block" 
                    className="bg-black text-[#9EC9FF] p-3 rounded-lg border border-[#30363D] font-mono text-[9px] overflow-x-auto max-h-[300px] whitespace-pre select-all text-left"
                  >
{`/* 
==================================================================================
GOOGLE APPS SCRIPT CODE - SISTEM MANAJEMEN INFORMASI IEPK
==================================================================================
Petunjuk Penyebaran:
1. Buka Google Sheets (Buat spreadsheet baru atau gunakan spreadsheet yang sudah ada).
2. Klik menu 'Extensions' -> 'Apps Script'.
3. Hapus semua kode bawaan di editor Apps Script, lalu paste kode di bawah ini.
4. Klik tombol simpan (ikon disket).
==================================================================================
*/

function doGet(e) {
  if (!e || !e.parameter) {
    return ContentService.createTextOutput("Koneksi Sukses! Kode Apps Script berhasil berjalan. Gunakan URL Web App ini di aplikasi klien Anda. Catatan: Jangan klik tombol 'Run/Jalankan' langsung dari editor Google Apps Script karena fungsi doGet memerlukan parameter query HTTP (event parameter) dari web.")
                         .setMimeType(ContentService.MimeType.TEXT);
  }
  
  var action = e.parameter.action;
  
  function jsonResponse(obj) {
    return ContentService.createTextOutput(JSON.stringify(obj))
                         .setMimeType(ContentService.MimeType.JSON);
  }
  
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    initSheetsIfNeeded(ss);
    
    if (action === "test") {
      return jsonResponse({
        status: "success",
        message: "Koneksi Berhasil! Google Apps Script terhubung dengan Spreadsheet: " + ss.getName()
      });
    }
    
    var data = {
      status: "success",
      users: readUsers(ss),
      personnelList: readPersonnel(ss),
      scoresByYear: readScores(ss),
      indicatorYears: readIndicatorYears(ss)
    };
    
    return jsonResponse(data);
    
  } catch (error) {
    return jsonResponse({
      status: "error",
      message: error.toString()
    });
  }
}

function doPost(e) {
  if (!e || !e.postData || !e.postData.contents) {
    return ContentService.createTextOutput("Metode POST dapat diakses dari aplikasi klien untuk mengirim payload data lokal.")
                         .setMimeType(ContentService.MimeType.TEXT);
  }

  function jsonResponse(obj) {
    return ContentService.createTextOutput(JSON.stringify(obj))
                         .setMimeType(ContentService.MimeType.JSON);
  }
  
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    initSheetsIfNeeded(ss);
    
    var payload = JSON.parse(e.postData.contents);
    var action = payload.action;
    
    if (action === "test") {
      return jsonResponse({
        status: "success",
        message: "Uji POST berhasil dilakukan! Apps Script dapat memproses payload JSON."
      });
    }

    if (action === "uploadFile") {
      var uploadResult = uploadFile(payload);
      return jsonResponse(uploadResult);
    }
    
    if (payload.users) {
      writeUsers(ss, payload.users);
    }
    if (payload.personnelList) {
      writePersonnel(ss, payload.personnelList);
    }
    if (payload.scoresByYear) {
      writeScores(ss, payload.scoresByYear);
    }
    if (payload.indicatorYears) {
      writeIndicatorYears(ss, payload.indicatorYears);
    }
    
    return jsonResponse({
      status: "success",
      message: "Sinkronisasi berhasil! Seluruh data Anda telah diperbarui di Google Spreadsheet."
    });
    
  } catch (error) {
    return jsonResponse({
      status: "error",
      message: error.toString()
    });
  }
}

function initSheetsIfNeeded(ss) {
  var sheets = {
    "Users": ["id", "username", "password", "role", "regionId"],
    "Personnel": ["id", "nama", "nip", "pangkat", "jabatan", "jabatanStruktural", "wilayahTugas", "sertifikasi", "status", "email", "telepon", "jumlahKasus", "gender"],
    "Scores": ["year", "indicatorId", "regionId", "score", "buktiDukung", "status", "catatan", "gdriveLink", "anggaranDiklat", "anggaranPengawasan", "tanggalUpdate"],
    "IndicatorYears": ["indicatorId", "year"]
  };
  
  for (var name in sheets) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.appendRow(sheets[name]);
      var headerRange = sheet.getRange(1, 1, 1, sheets[name].length);
      headerRange.setFontWeight("bold");
      headerRange.setBackground("#34495e");
      headerRange.setFontColor("#ffffff");
      sheet.setFrozenRows(1);
    }
  }
}

function readUsers(ss) {
  var sheet = ss.getSheetByName("Users");
  var values = sheet.getDataRange().getValues();
  var list = [];
  if (values.length <= 1) return list;
  for (var i = 1; i < values.length; i++) {
    list.push({
      id: String(values[i][0]),
      username: String(values[i][1]),
      password: String(values[i][2]),
      role: String(values[i][3]),
      regionId: values[i][4] ? String(values[i][4]) : undefined
    });
  }
  return list;
}

function readPersonnel(ss) {
  var sheet = ss.getSheetByName("Personnel");
  var values = sheet.getDataRange().getValues();
  var list = [];
  if (values.length <= 1) return list;
  for (var i = 1; i < values.length; i++) {
    var certs = [];
    if (values[i][7]) {
      try {
        certs = JSON.parse(values[i][7]);
      } catch(e) {
        certs = String(values[i][7]).split(",").map(function(s) { return s.trim(); }).filter(Boolean);
      }
    }
    list.push({
      id: String(values[i][0]),
      nama: String(values[i][1]),
      nip: String(values[i][2]),
      pangkat: String(values[i][3]),
      jabatan: String(values[i][4]),
      jabatanStruktural: values[i][5] ? String(values[i][5]) : undefined,
      wilayahTugas: String(values[i][6]),
      sertifikasi: certs,
      status: String(values[i][8]),
      email: String(values[i][9]),
      telepon: String(values[i][10]),
      jumlahKasus: Number(values[i][11]) || 0,
      gender: String(values[i][12])
    });
  }
  return list;
}

function readScores(ss) {
  var sheet = ss.getSheetByName("Scores");
  var values = sheet.getDataRange().getValues();
  var mapByYear = {};
  if (values.length <= 1) return mapByYear;
  for (var i = 1; i < values.length; i++) {
    var year = Number(values[i][0]);
    var indId = Number(values[i][1]);
    var regId = String(values[i][2]);
    
    if (!mapByYear[year]) {
      mapByYear[year] = {};
    }
    if (!mapByYear[year][indId]) {
      mapByYear[year][indId] = {};
    }
    
    mapByYear[year][indId][regId] = {
      score: Number(values[i][3]) || 0,
      buktiDukung: String(values[i][4]),
      status: String(values[i][5]),
      catatan: String(values[i][6]),
      gdriveLink: values[i][7] ? String(values[i][7]) : undefined,
      anggaranDiklat: values[i][8] ? String(values[i][8]) : undefined,
      anggaranPengawasan: values[i][9] ? String(values[i][9]) : undefined,
      tanggalUpdate: String(values[i][10])
    };
  }
  return mapByYear;
}

function readIndicatorYears(ss) {
  var sheet = ss.getSheetByName("IndicatorYears");
  var values = sheet.getDataRange().getValues();
  var map = {};
  if (values.length <= 1) return map;
  for (var i = 1; i < values.length; i++) {
    map[Number(values[i][0])] = Number(values[i][1]);
  }
  return map;
}

function writeUsers(ss, users) {
  var sheet = ss.getSheetByName("Users");
  sheet.clearContents();
  sheet.appendRow(["id", "username", "password", "role", "regionId"]);
  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    sheet.appendRow([
      u.id, 
      u.username, 
      u.password || "", 
      u.role, 
      u.regionId || ""
    ]);
  }
}

function writePersonnel(ss, list) {
  var sheet = ss.getSheetByName("Personnel");
  sheet.clearContents();
  sheet.appendRow(["id", "nama", "nip", "pangkat", "jabatan", "jabatanStruktural", "wilayahTugas", "sertifikasi", "status", "email", "telepon", "jumlahKasus", "gender"]);
  for (var i = 0; i < list.length; i++) {
    var p = list[i];
    sheet.appendRow([
      p.id,
      p.nama,
      p.nip || "",
      p.pangkat || "",
      p.jabatan || "",
      p.jabatanStruktural || "",
      p.wilayahTugas,
      JSON.stringify(p.sertifikasi || []),
      p.status,
      p.email || "",
      p.telepon || "",
      p.jumlahKasus || 0,
      p.gender || "L"
    ]);
  }
}

function writeScores(ss, scoresByYear) {
  var sheet = ss.getSheetByName("Scores");
  sheet.clearContents();
  sheet.appendRow(["year", "indicatorId", "regionId", "score", "buktiDukung", "status", "catatan", "gdriveLink", "anggaranDiklat", "anggaranPengawasan", "tanggalUpdate"]);
  for (var yearStr in scoresByYear) {
    var year = Number(yearStr);
    var indicators = scoresByYear[yearStr];
    for (var indIdStr in indicators) {
      var indId = Number(indIdStr);
      var regions = indicators[indIdStr];
      for (var regId in regions) {
        var r = regions[regId];
        sheet.appendRow([
          year,
          indId,
          regId,
          r.score || 0,
          r.buktiDukung || "Tidak ada dokumen yang dicantumkan",
          r.status || "Belum",
          r.catatan || "",
          r.gdriveLink || "",
          r.anggaranDiklat || "",
          r.anggaranPengawasan || "",
          r.tanggalUpdate || "-"
        ]);
      }
    }
  }
}

function writeIndicatorYears(ss, indicatorYears) {
  var sheet = ss.getSheetByName("IndicatorYears");
  sheet.clearContents();
  sheet.appendRow(["indicatorId", "year"]);
  for (var indId in indicatorYears) {
    sheet.appendRow([
      Number(indId),
      Number(indicatorYears[indId])
    ]);
  }
}

function uploadFile(payload) {
  try {
    // folderUrl berisi link GDrive Folder tujuan yang berbeda untuk tiap poin/indikator (diunggah dinamis)
    var folderId = payload.folderId || "";
    var folderUrl = payload.folderUrl || "";
    
    // Mengekstrak ID folder Google Drive tujuan yang dicantumkan admin
    if (!folderId && folderUrl) {
      var match = folderUrl.match(/[-\w]{25,}/);
      if (match) {
        folderId = match[0];
      }
    }
    
    var folder;
    if (folderId) {
      try {
        folder = DriveApp.getFolderById(folderId);
      } catch (e) {
        // Jika folder spesifik tidak ditemukan atau tidak diberi akses, simpan ke root Drive Anda
        folder = DriveApp.getRootFolder();
      }
    } else {
      folder = DriveApp.getRootFolder();
    }
    
    var base64Data = payload.data;
    var contentType = payload.mimeType || "application/octet-stream";
    var filename = payload.filename || "Uploaded_File";
    
    if (base64Data.indexOf(",") > -1) {
      base64Data = base64Data.split(",")[1];
    }
    
    var decoded = Utilities.base64Decode(base64Data);
    var blob = Utilities.newBlob(decoded, contentType, filename);
    
    var file = folder.createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {
      // ignore
    }
    
    return {
      status: "success",
      url: file.getUrl(),
      webViewLink: file.getUrl(),
      filename: filename
    };
  } catch (err) {
    return {
      status: "error",
      message: err.toString()
    };
  }
}`}
                  </pre>
                </div>
              )}

            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
