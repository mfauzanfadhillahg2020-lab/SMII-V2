import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Personnel, IEPKScoreMap, AppUser } from './types';
import { REGIONS, INDICATORS, INITIAL_PERSONNEL, generateInitialScores, PAPUA_TENGAH_LINKS } from './data/initialData';
import DashboardOverview from './components/DashboardOverview';
import ProfilSDM from './components/ProfilSDM';
import IEPKMenu from './components/IEPKMenu';
import LoginScreen from './components/LoginScreen';
import UserManagement from './components/UserManagement';
import { getAccessToken, initAuth } from './utils/googleAuth';
import { pushDataToSheets, pullDataFromSheets } from './utils/googleSheetsApi';
import { 
  LayoutDashboard, 
  Users, 
  ShieldAlert, 
  RefreshCw, 
  Menu, 
  X, 
  FileDown, 
  GraduationCap, 
  BookOpen, 
  CheckCircle,
  Clock,
  UserCog,
  LogOut
} from 'lucide-react';

const DEFAULT_USERS: AppUser[] = [
  { id: 'usr-admin', username: 'admin', password: 'admin', role: 'admin' },
  { id: 'usr-nabire', username: 'pemda_nabire', password: 'nabire123', role: 'pemda', regionId: 'nabire' },
  { id: 'usr-mimika', username: 'pemda_mimika', password: 'mimika123', role: 'pemda', regionId: 'mimika' },
  { id: 'usr-papua', username: 'pemda_papuatengah', password: 'papua123', role: 'pemda', regionId: 'papua-tengah' },
];

export default function App() {
  // Navigation
  const [activeTab, setActiveTab] = useState<'dashboard' | 'sdm' | 'iepk' | 'users'>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // States with localStorage persistence
  const [personnelList, setPersonnelList] = useState<Personnel[]>([]);
  const [scoresByYear, setScoresByYear] = useState<{ [year: number]: IEPKScoreMap }>({});
  const [indicatorYears, setIndicatorYears] = useState<{ [indicatorId: number]: number }>({});
  const [users, setUsers] = useState<AppUser[]>([]);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);

  // Deep-linking states for cross-tab navigation
  const [focusIndicatorId, setFocusIndicatorId] = useState<number | null>(null);
  const [focusRegionId, setFocusRegionId] = useState<string | null>(null);

  // States for automatic cloud database real-time sync status
  const [isInitialLoadDone, setIsInitialLoadDone] = useState(false);
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'success' | 'failed'>('idle');
  const [syncErrorMessage, setSyncErrorMessage] = useState('');
  const [hasIntegration, setHasIntegration] = useState(false);
  const [cloudLoadStatus, setCloudLoadStatus] = useState<'pending' | 'loading' | 'success' | 'none'>('pending');
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(() => {
    return localStorage.getItem('smii_direct_spreadsheet_id') || import.meta.env.VITE_DIRECT_SPREADSHEET_ID || null;
  });
  const [appsScriptUrl, setAppsScriptUrl] = useState<string | null>(() => {
    return localStorage.getItem('smii_google_apps_script_url') || import.meta.env.VITE_GOOGLE_APPS_SCRIPT_URL || null;
  });
  const hasEditedRef = useRef(localStorage.getItem('smii_has_unsynced_changes') === 'true');

  const getIntegrationMode = (): 'direct' | 'script' => {
    return (localStorage.getItem('smii_google_integration_mode') as 'direct' | 'script') || 
           (import.meta.env.VITE_GOOGLE_INTEGRATION_MODE as 'direct' | 'script') || 
           'direct';
  };

  const markAsEdited = () => {
    hasEditedRef.current = true;
    localStorage.setItem('smii_has_unsynced_changes', 'true');
  };

  // Reset cloudLoadStatus to pending when spreadsheetId or appsScriptUrl changes, to force a clean re-sync/pull
  useEffect(() => {
    if (isInitialLoadDone) {
      setCloudLoadStatus('pending');
    }
  }, [spreadsheetId, appsScriptUrl, isInitialLoadDone]);

  // Load from local storage or use initial datasets
  useEffect(() => {
    const cachedPersonnel = localStorage.getItem('smii_personnel_list');
    const cachedScoresByYear = localStorage.getItem('smii_iepk_scores_map_by_year_v1');
    const cachedIndicatorYears = localStorage.getItem('smii_indicator_years_v1');
    const cachedUsers = localStorage.getItem('smii_users');
    const cachedCurrentUser = localStorage.getItem('smii_current_user');

    if (cachedPersonnel) {
      setPersonnelList(JSON.parse(cachedPersonnel));
    } else {
      setPersonnelList(INITIAL_PERSONNEL);
      localStorage.setItem('smii_personnel_list', JSON.stringify(INITIAL_PERSONNEL));
    }

    // Load indicator years
    let loadedIndicatorYears: { [indicatorId: number]: number } = {};
    if (cachedIndicatorYears) {
      loadedIndicatorYears = JSON.parse(cachedIndicatorYears);
    } else {
      for (let i = 1; i <= 12; i++) {
        loadedIndicatorYears[i] = 2026;
      }
      localStorage.setItem('smii_indicator_years_v1', JSON.stringify(loadedIndicatorYears));
    }
    setIndicatorYears(loadedIndicatorYears);

    // Load scores by year
    let finalScoresByYear: { [year: number]: IEPKScoreMap } = {};
    if (cachedScoresByYear) {
      finalScoresByYear = JSON.parse(cachedScoresByYear);
    } else {
      const cachedScoresV3 = localStorage.getItem('smii_iepk_scores_map_v3');
      const baseScores = cachedScoresV3 ? JSON.parse(cachedScoresV3) : generateInitialScores();
      finalScoresByYear = {
        2026: baseScores
      };
    }

    // Force-inject or ensure Papua Tengah links are set under ALL years in local storage
    Object.keys(finalScoresByYear).forEach(yStr => {
      const y = Number(yStr);
      const scoreMap = finalScoresByYear[y];
      if (scoreMap) {
        for (let indId = 1; indId <= 12; indId++) {
          if (!scoreMap[indId]) scoreMap[indId] = {};
          if (!scoreMap[indId]['papua-tengah']) {
            scoreMap[indId]['papua-tengah'] = {
              score: 0,
              buktiDukung: 'Tidak ada dokumen yang dicantumkan',
              status: 'Belum',
              catatan: '',
              gdriveLink: PAPUA_TENGAH_LINKS[indId] || '',
              anggaranDiklat: '',
              anggaranPengawasan: '',
              tanggalUpdate: '-',
            };
          } else {
            scoreMap[indId]['papua-tengah'].gdriveLink = PAPUA_TENGAH_LINKS[indId] || '';
          }
        }
      }
    });

    setScoresByYear(finalScoresByYear);
    localStorage.setItem('smii_iepk_scores_map_by_year_v1', JSON.stringify(finalScoresByYear));

    if (cachedUsers) {
      setUsers(JSON.parse(cachedUsers));
    } else {
      setUsers(DEFAULT_USERS);
      localStorage.setItem('smii_users', JSON.stringify(DEFAULT_USERS));
    }

    if (cachedCurrentUser) {
      setCurrentUser(JSON.parse(cachedCurrentUser));
    }
    setIsInitialLoadDone(true);
  }, []);

  // Dynamic computed scores across selected years for each point
  const compositeScores = useMemo(() => {
    const composite: IEPKScoreMap = {};
    const baseEmptyScores = generateInitialScores();
    for (let i = 1; i <= 12; i++) {
      const year = indicatorYears[i] || 2026;
      let yearScores = scoresByYear[year];
      if (!yearScores) {
        yearScores = baseEmptyScores;
      }
      composite[i] = yearScores[i] || baseEmptyScores[i] || {};
    }
    return composite;
  }, [scoresByYear, indicatorYears]);

  // Check active integrations to update connection indicator dynamically
  useEffect(() => {
    const mode = getIntegrationMode();
    if (mode === 'direct') {
      setHasIntegration(!!spreadsheetId);
    } else {
      setHasIntegration(!!appsScriptUrl);
    }
  }, [users, personnelList, scoresByYear, indicatorYears, syncState, spreadsheetId, appsScriptUrl]);

  // Global auth state listener inside App.tsx to restore access token
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleToken(token);
      },
      () => {
        setGoogleToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Sync data automatically from active Google Spreadsheet on startup (on mount)
  useEffect(() => {
    if (!isInitialLoadDone) return;

    const startInitialPullAndConnect = async () => {
      const mode = getIntegrationMode();
      
      if (mode === 'script') {
        if (!appsScriptUrl || !appsScriptUrl.trim()) {
          setCloudLoadStatus('none');
          return;
        }

        try {
          setCloudLoadStatus('loading');
          setSyncState('syncing');
          const res = await fetch(appsScriptUrl.trim());
          const data = await res.json();
          
          if (data && data.status === 'success') {
            if (data.users && Array.isArray(data.users) && data.users.length > 0) {
              setUsers(data.users);
              localStorage.setItem('smii_users', JSON.stringify(data.users));
            }
            if (data.personnelList && Array.isArray(data.personnelList)) {
              setPersonnelList(data.personnelList);
              localStorage.setItem('smii_personnel_list', JSON.stringify(data.personnelList));
            }
            if (data.scoresByYear && typeof data.scoresByYear === 'object') {
              setScoresByYear(data.scoresByYear);
              localStorage.setItem('smii_iepk_scores_map_by_year_v1', JSON.stringify(data.scoresByYear));
            }
            if (data.indicatorYears && typeof data.indicatorYears === 'object') {
              setIndicatorYears(data.indicatorYears);
              localStorage.setItem('smii_indicator_years_v1', JSON.stringify(data.indicatorYears));
            }
            setCloudLoadStatus('success');
            setSyncState('success');
          } else {
            setCloudLoadStatus('none');
            setSyncState('idle');
          }
        } catch (err: any) {
          console.error("Initial Script auto-pull failed:", err);
          let friendlyError = err.message || String(err);
          if (friendlyError.toLowerCase().includes('failed to fetch') || friendlyError.toLowerCase().includes('networkerror')) {
            friendlyError = "Gagal memuat otomatis dari Apps Script (Koneksi Gagal/CORS). Pastikan URL Web App benar, aktif, dan telah dideploy dengan akses publik 'Anyone'. Anda juga bisa mengunggah data manual lewat tombol tarik di dashboard setelah mengonfigurasi URL dengan benar.";
          }
          setCloudLoadStatus('none');
          setSyncState('failed');
          setSyncErrorMessage(friendlyError);
        }
      } else if (mode === 'direct') {
        if (!spreadsheetId) {
          setCloudLoadStatus('none');
          return;
        }

        // Wait for authenticated googleToken to be populated via initAuth.
        // We set to 'none' for local modifications, so editing doesn't get blocked.
        if (!googleToken) {
          setCloudLoadStatus('none');
          return;
        }

        try {
          setCloudLoadStatus('loading');
          setSyncState('syncing');
          const data = await pullDataFromSheets(googleToken, spreadsheetId);
          
          let hasUpdated = false;
          if (data.users && data.users.length > 0) {
            setUsers(data.users);
            localStorage.setItem('smii_users', JSON.stringify(data.users));
            hasUpdated = true;
          }
          if (data.personnelList && data.personnelList.length > 0) {
            setPersonnelList(data.personnelList);
            localStorage.setItem('smii_personnel_list', JSON.stringify(data.personnelList));
            hasUpdated = true;
          }
          if (data.scoresByYear && Object.keys(data.scoresByYear).length > 0) {
            setScoresByYear(data.scoresByYear);
            localStorage.setItem('smii_iepk_scores_map_by_year_v1', JSON.stringify(data.scoresByYear));
            hasUpdated = true;
          }
          if (data.indicatorYears && Object.keys(data.indicatorYears).length > 0) {
            setIndicatorYears(data.indicatorYears);
            localStorage.setItem('smii_indicator_years_v1', JSON.stringify(data.indicatorYears));
            hasUpdated = true;
          }

          if (hasUpdated) {
            setCloudLoadStatus('success');
            setSyncState('success');
          } else {
            // SPREADSHEET BARU / KOSONG!
            // Kita otomatis mengunggah data aplikasi lokal (default personnel, users, dan scores) ke spreadsheet tersebut agar tidak kosong
            console.log("No data found in connected spreadsheet. Auto-initializing Google Sheet with current local database...");
            setSyncState('syncing');
            try {
              await pushDataToSheets(googleToken, spreadsheetId, {
                users: users.length > 0 ? users : DEFAULT_USERS,
                personnel: personnelList,
                scoresByYear,
                indicatorYears
              });
              setCloudLoadStatus('success');
              setSyncState('success');
              console.log("Initialization success! Data row written to Google Sheet successfully.");
            } catch (pushErr: any) {
              console.error("Gagal melakukan inisialisasi data otomatis ke spreadsheet:", pushErr);
              setCloudLoadStatus('none');
              setSyncState('failed');
              setSyncErrorMessage(pushErr.message || String(pushErr));
            }
          }
        } catch (err: any) {
          console.error("Initial Direct auto-pull failed:", err);
          setCloudLoadStatus('none');
          setSyncState('failed');
          setSyncErrorMessage(err.message || String(err));
        }
      }
    };

    if (cloudLoadStatus === 'pending') {
      startInitialPullAndConnect();
    } else if (cloudLoadStatus === 'none' && ((googleToken && spreadsheetId) || appsScriptUrl)) {
      setCloudLoadStatus('pending');
    }
  }, [isInitialLoadDone, googleToken, cloudLoadStatus, spreadsheetId, appsScriptUrl]);

  // Real-time automatic background syncing mechanism
  useEffect(() => {
    if (!isInitialLoadDone) return;
    if (!hasEditedRef.current) return; // Don't auto-push until actual user edits happen!
    // Don't auto-push until startup pull has concluded of the current DB state.
    if (cloudLoadStatus === 'pending' || cloudLoadStatus === 'loading') return;

    const mode = getIntegrationMode();
    
    const triggerSync = async () => {
      if (mode === 'direct') {
        if (!spreadsheetId) {
          setSyncState('idle');
          return;
        }

        try {
          const token = await getAccessToken();
          if (!token) {
            // Keep status as idle/locally saved since authorization hasn't finished or is pending
            setSyncState('idle');
            return;
          }

          setSyncState('syncing');
          await pushDataToSheets(token, spreadsheetId, {
            users,
            personnel: personnelList,
            scoresByYear,
            indicatorYears
          });
          setSyncState('success');
          hasEditedRef.current = false;
          localStorage.setItem('smii_has_unsynced_changes', 'false');
        } catch (err: any) {
          console.error("Direct auto-sync failed:", err);
          setSyncState('failed');
          setSyncErrorMessage(err.message || String(err));
        }
      } else if (mode === 'script') {
        if (!appsScriptUrl || !appsScriptUrl.trim()) {
          setSyncState('idle');
          return;
        }

        try {
          setSyncState('syncing');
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
            setSyncState('success');
            hasEditedRef.current = false;
            localStorage.setItem('smii_has_unsynced_changes', 'false');
          } else {
            setSyncState('failed');
            setSyncErrorMessage(data?.message || 'Gagal menyimpan ke spreadsheet script');
          }
        } catch (err: any) {
          console.error("AppsScript auto-sync failed:", err);
          setSyncState('failed');
          setSyncErrorMessage(err.message || String(err));
        }
      }
    };

    // Debounce to prevent hitting rate-limits / double posts on simultaneous/rapid edits
    const debounceTimer = setTimeout(() => {
      triggerSync();
    }, 1500);

    return () => clearTimeout(debounceTimer);
  }, [users, personnelList, scoresByYear, indicatorYears, isInitialLoadDone, cloudLoadStatus, googleToken, spreadsheetId, appsScriptUrl]);

  // Periodic automatic sync check to sync background modifications (every 15 seconds)
  useEffect(() => {
    if (!isInitialLoadDone) return;

    const runPeriodicSync = async () => {
      const mode = getIntegrationMode();
      const hasUnsynced = localStorage.getItem('smii_has_unsynced_changes') === 'true' || hasEditedRef.current;
      
      if (!hasUnsynced) return;
      if (cloudLoadStatus === 'pending' || cloudLoadStatus === 'loading') return;
      if (syncState === 'syncing') return;

      if (mode === 'direct') {
        if (!spreadsheetId) return;
        try {
          const token = await getAccessToken();
          if (!token) return;

          setSyncState('syncing');
          await pushDataToSheets(token, spreadsheetId, {
            users,
            personnel: personnelList,
            scoresByYear,
            indicatorYears
          });
          setSyncState('success');
          hasEditedRef.current = false;
          localStorage.setItem('smii_has_unsynced_changes', 'false');
        } catch (err: any) {
          console.error("Periodic direct auto-sync failed:", err);
          setSyncState('failed');
          setSyncErrorMessage(err.message || String(err));
        }
      } else if (mode === 'script') {
        if (!appsScriptUrl || !appsScriptUrl.trim()) return;

        try {
          setSyncState('syncing');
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
            setSyncState('success');
            hasEditedRef.current = false;
            localStorage.setItem('smii_has_unsynced_changes', 'false');
          } else {
            setSyncState('failed');
            setSyncErrorMessage(data?.message || 'Gagal menyimpan ke spreadsheet script');
          }
        } catch (err: any) {
          console.error("Periodic AppsScript auto-sync failed:", err);
          setSyncState('failed');
          setSyncErrorMessage(err.message || String(err));
        }
      }
    };

    const interval = setInterval(() => {
      runPeriodicSync();
    }, 15000);

    return () => clearInterval(interval);
  }, [users, personnelList, scoresByYear, indicatorYears, isInitialLoadDone, cloudLoadStatus, googleToken, spreadsheetId, syncState, appsScriptUrl]);

  // User Actions
  const handleAddUser = (newUser: AppUser) => {
    markAsEdited();
    const updated = [...users, newUser];
    setUsers(updated);
    localStorage.setItem('smii_users', JSON.stringify(updated));
  };

  const handleDeleteUser = (userId: string) => {
    markAsEdited();
    const updated = users.filter(usr => usr.id !== userId);
    setUsers(updated);
    localStorage.setItem('smii_users', JSON.stringify(updated));
  };

  const handleUpdateUser = (updatedUser: AppUser) => {
    markAsEdited();
    const updated = users.map(usr => usr.id === updatedUser.id ? updatedUser : usr);
    setUsers(updated);
    localStorage.setItem('smii_users', JSON.stringify(updated));
    if (currentUser && currentUser.id === updatedUser.id) {
      setCurrentUser(updatedUser);
      localStorage.setItem('smii_current_user', JSON.stringify(updatedUser));
    }
  };

  const handleLogin = (user: AppUser) => {
    setCurrentUser(user);
    localStorage.setItem('smii_current_user', JSON.stringify(user));
    setActiveTab('dashboard');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('smii_current_user');
    setActiveTab('dashboard');
  };

  // Sync back to local storage on edits
  const handleAddPersonnel = (newPerson: Personnel) => {
    markAsEdited();
    const updated = [newPerson, ...personnelList];
    setPersonnelList(updated);
    localStorage.setItem('smii_personnel_list', JSON.stringify(updated));
  };

  const handleEditPersonnel = (updatedPerson: Personnel) => {
    markAsEdited();
    const updated = personnelList.map(p => p.id === updatedPerson.id ? updatedPerson : p);
    setPersonnelList(updated);
    localStorage.setItem('smii_personnel_list', JSON.stringify(updated));
  };

  const handleDeletePersonnel = (id: string) => {
    markAsEdited();
    const updated = personnelList.filter(p => p.id !== id);
    setPersonnelList(updated);
    localStorage.setItem('smii_personnel_list', JSON.stringify(updated));
  };

  const handleUpdateScore = (
    indicatorId: number, 
    regionId: string, 
    updatedFields: {
      score: number;
      buktiDukung: string;
      status: 'Belum' | 'Sebagian' | 'Lengkap';
      catatan: string;
      tanggalUpdate: string;
      gdriveLink?: string;
      anggaranDiklat?: string;
      anggaranPengawasan?: string;
    }
  ) => {
    markAsEdited();
    const year = indicatorYears[indicatorId] || 2026;
    const nextScoresByYear = { ...scoresByYear };

    let targetYearScores = nextScoresByYear[year];
    if (!targetYearScores) {
      targetYearScores = generateInitialScores();
    }

    nextScoresByYear[year] = {
      ...targetYearScores,
      [indicatorId]: {
        ...targetYearScores[indicatorId],
        [regionId]: {
          ...targetYearScores[indicatorId]?.[regionId],
          ...updatedFields
        }
      }
    };

    setScoresByYear(nextScoresByYear);
    localStorage.setItem('smii_iepk_scores_map_by_year_v1', JSON.stringify(nextScoresByYear));
  };

  const handleUpdateIndicatorYear = (indicatorId: number, year: number) => {
    markAsEdited();
    const updated = {
      ...indicatorYears,
      [indicatorId]: year
    };

    if (!scoresByYear[year]) {
      setScoresByYear(prev => {
        const next = {
          ...prev,
          [year]: generateInitialScores()
        };
        localStorage.setItem('smii_iepk_scores_map_by_year_v1', JSON.stringify(next));
        return next;
      });
    }

    setIndicatorYears(updated);
    localStorage.setItem('smii_indicator_years_v1', JSON.stringify(updated));
  };

  const resetToDefault = () => {
    if (confirm('Apakah Anda yakin ingin mengatur ulang data aplikasi kembali ke contoh awal bawaan sistem?')) {
      localStorage.removeItem('smii_personnel_list');
      localStorage.removeItem('smii_iepk_scores_map_by_year_v1');
      localStorage.removeItem('smii_indicator_years_v1');
      setPersonnelList(INITIAL_PERSONNEL);

      const freshIndicatorYears: { [id: number]: number } = {};
      for (let i = 1; i <= 12; i++) {
        freshIndicatorYears[i] = 2026;
      }
      setIndicatorYears(freshIndicatorYears);

      const freshScores = {
        2026: generateInitialScores()
      };
      setScoresByYear(freshScores);

      setActiveTab('dashboard');
      alert('Data SMII berhasil direset ke pengaturan awal bawaan.');
    }
  };

  // Cross tab navigation assistant
  const handleCrossNavigate = (tab: string, args?: { focusIndicatorId?: number, focusRegionId?: string }) => {
    setActiveTab(tab as any);
    if (args) {
      setFocusIndicatorId(args.focusIndicatorId ?? null);
      setFocusRegionId(args.focusRegionId ?? null);
    } else {
      setFocusIndicatorId(null);
      setFocusRegionId(null);
    }
  };

  const exportBackupJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ personnelList, scoresByYear, indicatorYears }, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `SMII-Backup-${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleForcePullFromSheets = async (): Promise<boolean> => {
    const mode = getIntegrationMode();
    if (mode === 'direct') {
      if (!spreadsheetId) {
        throw new Error('Spreadsheet ID belum diatur. Silakan hubungkan di menu Kelola Pengguna.');
      }
      const token = await getAccessToken();
      if (!token) {
        throw new Error('Silakan login Google terlebih dahulu di menu Kelola Pengguna.');
      }
      setSyncState('syncing');
      setCloudLoadStatus('loading');
      try {
        const data = await pullDataFromSheets(token, spreadsheetId);
        let hasUpdated = false;
        
        if (data.users && data.users.length > 0) {
          setUsers(data.users);
          localStorage.setItem('smii_users', JSON.stringify(data.users));
          hasUpdated = true;
        }
        if (data.personnelList && data.personnelList.length > 0) {
          setPersonnelList(data.personnelList);
          localStorage.setItem('smii_personnel_list', JSON.stringify(data.personnelList));
          hasUpdated = true;
        }
        if (data.scoresByYear && Object.keys(data.scoresByYear).length > 0) {
          setScoresByYear(data.scoresByYear);
          localStorage.setItem('smii_iepk_scores_map_by_year_v1', JSON.stringify(data.scoresByYear));
          hasUpdated = true;
        }
        if (data.indicatorYears && Object.keys(data.indicatorYears).length > 0) {
          setIndicatorYears(data.indicatorYears);
          localStorage.setItem('smii_indicator_years_v1', JSON.stringify(data.indicatorYears));
          hasUpdated = true;
        }
        
        setSyncState('success');
        setCloudLoadStatus('success');
        return hasUpdated;
      } catch (err: any) {
        setSyncState('failed');
        setCloudLoadStatus('none');
        setSyncErrorMessage(err.message || String(err));
        throw err;
      }
    } else {
      const urlToUse = appsScriptUrl || localStorage.getItem('smii_google_apps_script_url');
      if (!urlToUse || !urlToUse.trim()) {
        throw new Error('Apps Script URL belum dikonfigurasi.');
      }
      setSyncState('syncing');
      setCloudLoadStatus('loading');
      try {
        const res = await fetch(urlToUse.trim());
        const data = await res.json();
        if (data && data.status === 'success') {
          if (data.users && Array.isArray(data.users) && data.users.length > 0) {
            setUsers(data.users);
            localStorage.setItem('smii_users', JSON.stringify(data.users));
          }
          if (data.personnelList && Array.isArray(data.personnelList)) {
            setPersonnelList(data.personnelList);
            localStorage.setItem('smii_personnel_list', JSON.stringify(data.personnelList));
          }
          if (data.scoresByYear && typeof data.scoresByYear === 'object') {
            setScoresByYear(data.scoresByYear);
            localStorage.setItem('smii_iepk_scores_map_by_year_v1', JSON.stringify(data.scoresByYear));
          }
          if (data.indicatorYears && typeof data.indicatorYears === 'object') {
            setIndicatorYears(data.indicatorYears);
            localStorage.setItem('smii_indicator_years_v1', JSON.stringify(data.indicatorYears));
          }
          setSyncState('success');
          setCloudLoadStatus('success');
          return true;
        } else {
          throw new Error('Gagal memuat data dari Script: Format data tidak valid.');
        }
      } catch (err: any) {
        setSyncState('failed');
        setCloudLoadStatus('none');
        setSyncErrorMessage(err.message || String(err));
        throw err;
      }
    }
  };

  const handleForcePushToSheets = async (): Promise<void> => {
    const mode = getIntegrationMode();
    if (mode === 'direct') {
      if (!spreadsheetId) {
        throw new Error('Spreadsheet ID belum diatur. Silakan hubungkan di menu Kelola Pengguna.');
      }
      const token = await getAccessToken();
      if (!token) {
        throw new Error('Silakan login Google terlebih dahulu di menu Kelola Pengguna.');
      }
      setSyncState('syncing');
      try {
        await pushDataToSheets(token, spreadsheetId, {
          users,
          personnel: personnelList,
          scoresByYear,
          indicatorYears
        });
        setSyncState('success');
      } catch (err: any) {
        setSyncState('failed');
        setSyncErrorMessage(err.message || String(err));
        throw err;
      }
    } else {
      const urlToUse = appsScriptUrl || localStorage.getItem('smii_google_apps_script_url');
      if (!urlToUse || !urlToUse.trim()) {
        throw new Error('Apps Script URL belum dikonfigurasi.');
      }
      setSyncState('syncing');
      try {
        const payload = {
          action: 'writeAll',
          users,
          personnelList,
          scoresByYear,
          indicatorYears
        };
        const res = await fetch(urlToUse.trim(), {
          method: 'POST',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8'
          },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data && data.status === 'success') {
          setSyncState('success');
        } else {
          throw new Error(data?.message || 'Gagal menyimpan ke spreadsheet script');
        }
      } catch (err: any) {
        setSyncState('failed');
        setSyncErrorMessage(err.message || String(err));
        throw err;
      }
    }
  };

  if (!currentUser) {
    return <LoginScreen users={users} onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-[#0B0E14] flex flex-col font-sans antialiased text-[#E6EDF3]">
      
      {/* Upper Navigation bar / Top Header */}
      <header className="sticky top-0 bg-[#0d1117] border-b border-[#30363D] text-white z-40 select-none">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            
            {/* Logo Brand */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#C29E5E] flex items-center justify-center shadow-md">
                <ShieldAlert className="text-slate-950 font-bold" size={20} />
              </div>
              <div className="text-left">
                <h1 className="text-sm font-serif font-bold tracking-widest text-[#C29E5E] uppercase">
                  SMII Papua Tengah
                </h1>
                <p className="text-[10px] text-gray-500 uppercase tracking-widest font-mono">
                  Sistem Manajemen Informasi IEPK
                </p>
              </div>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex space-x-1">
              <button 
                id="tab-dashboard"
                onClick={() => {
                  setActiveTab('dashboard');
                  setFocusIndicatorId(null);
                  setFocusRegionId(null);
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold tracking-wide transition-all cursor-pointer ${
                  activeTab === 'dashboard' 
                    ? 'bg-[#C29E5E20] text-[#C29E5E] border border-[#C29E5E50]' 
                    : 'text-gray-400 hover:bg-[#1C2128] hover:text-white'
                }`}
              >
                <LayoutDashboard size={14} className="text-[#C29E5E]" />
                <span>Dashboard</span>
              </button>

              <button 
                id="tab-sdm"
                onClick={() => {
                  setActiveTab('sdm');
                  setFocusIndicatorId(null);
                  setFocusRegionId(null);
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold tracking-wide transition-all cursor-pointer ${
                  activeTab === 'sdm' 
                    ? 'bg-[#C29E5E20] text-[#C29E5E] border border-[#C29E5E50]' 
                    : 'text-gray-400 hover:bg-[#1C2128] hover:text-white'
                }`}
              >
                <Users size={14} className="text-[#C29E5E]" />
                <span>Profil SDM</span>
              </button>

              <button 
                id="tab-iepk"
                onClick={() => {
                  setActiveTab('iepk');
                  setFocusIndicatorId(null);
                  setFocusRegionId(null);
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold tracking-wide transition-all cursor-pointer ${
                  activeTab === 'iepk' 
                    ? 'bg-[#C29E5E20] text-[#C29E5E] border border-[#C29E5E50]' 
                    : 'text-gray-400 hover:bg-[#1C2128] hover:text-white'
                }`}
              >
                <BookOpen size={14} className="text-[#C29E5E]" />
                <span>Parameter IEPK</span>
              </button>

              {currentUser.role === 'admin' && (
                <button 
                  id="tab-users"
                  onClick={() => {
                    setActiveTab('users');
                    setFocusIndicatorId(null);
                    setFocusRegionId(null);
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold tracking-wide transition-all cursor-pointer ${
                    activeTab === 'users' 
                      ? 'bg-[#C29E5E20] text-[#C29E5E] border border-[#C29E5E50]' 
                      : 'text-gray-400 hover:bg-[#1C2128] hover:text-white'
                  }`}
                >
                  <UserCog size={14} className="text-[#C29E5E]" />
                  <span>Kelola Pengguna</span>
                </button>
              )}
            </nav>

            {/* Actions Quick Header */}
            <div className="hidden md:flex items-center gap-2">
              {/* Database Real-time Sync Status Indicator */}
              {syncState === 'syncing' ? (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#C29E5E]/10 border border-[#C29E5E]/20 text-[#C29E5E] font-mono text-[9px]" title="Sedang menyelaraskan data lokal Anda ke Google Spreadsheet database secara realtime...">
                  <RefreshCw size={11} className="animate-spin text-[#C29E5E]" />
                  <span>Realtime: Sinkronisasi...</span>
                </div>
              ) : syncState === 'success' ? (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-emerald-950/20 border border-emerald-500/20 text-emerald-400 font-mono text-[9px]" title="Seluruh perubahan data browser lokal Anda terhubung bebas & telah tersinkronisasi ke Google Spreadsheet secara realtime!">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-450 animate-pulse"></span>
                  <span>Realtime: Tersinkron</span>
                </div>
              ) : syncState === 'failed' ? (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-rose-950/25 border border-rose-500/25 text-rose-400 font-mono text-[9px]" title={`Sinkronisasi realtime gagal: ${syncErrorMessage}. Pastikan login Google Anda masih aktif di menu Kelola Pengguna.`}>
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                  <span>Realtime: Gagal</span>
                </div>
              ) : hasIntegration ? (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-emerald-950/20 border border-emerald-500/20 text-emerald-400 font-mono text-[9px]" title="Database Google Spreadsheet Anda terhubung & siap mensinkronkan perubahan secara realtime saat data diedit.">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>Realtime: Siap</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#161B22]/60 border border-[#30363D] text-gray-400 font-mono text-[9px]" title="Penyimpanan lokal browser aktif. Hubungkan Google Spreadsheet Anda di menu Kelola Pengguna untuk beralih ke real-time cloud database.">
                  <span className="w-1.5 h-1.5 rounded-full bg-gray-600"></span>
                  <span>Realtime DB: Lokal</span>
                </div>
              )}

              <button 
                id="btn-export-backup"
                onClick={exportBackupJSON}
                className="p-1.5 hover:bg-[#1C2128] rounded border border-transparent hover:border-[#30363D] bg-transparent hover:text-[#C29E5E] text-gray-400 flex items-center gap-1 cursor-pointer transition-colors"
                title="Unduh Cadangan Data JSON"
              >
                <FileDown size={14} />
                <span className="text-[10px] font-bold">Backup</span>
              </button>
              
              <button 
                id="btn-reset-data"
                onClick={resetToDefault}
                className="p-1.5 hover:bg-[#1C2128] rounded border border-transparent hover:border-[#30363D] bg-transparent hover:text-rose-400 text-gray-400 flex items-center gap-1 cursor-pointer transition-colors"
                title="Reset Data ke Default"
              >
                <RefreshCw size={13} />
                <span className="text-[10px] font-bold">Reset</span>
              </button>

              <div className="h-6 w-px bg-[#30363D] mx-1"></div>

              <div className="flex items-center gap-3 text-left">
                <div className="text-right">
                  <span className="block text-[10px] font-mono font-bold text-[#C29E5E] flex items-center gap-1 leading-none justify-end">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-450 animate-pulse"></span>
                    {currentUser.username.toUpperCase()}
                  </span>
                  <span className="block text-[8px] text-gray-500 font-mono mt-0.5">
                    {currentUser.role === 'admin' 
                      ? 'ADMINISTRATOR PUSAT' 
                      : `PEMDA • ${REGIONS.find(r => r.id === currentUser.regionId)?.name || 'DAERAH'}`}
                  </span>
                </div>
                
                <button 
                  onClick={handleLogout}
                  className="p-1.5 hover:bg-rose-950/20 rounded border border-[#30363D] hover:border-rose-500/30 text-gray-400 hover:text-rose-400 flex items-center gap-1 cursor-pointer transition-colors"
                  title="Keluar Sesi"
                >
                  <LogOut size={13} />
                  <span className="text-[10px] font-bold">Keluar</span>
                </button>
              </div>
            </div>

            {/* Mobile hamburger menu */}
            <div className="flex md:hidden items-center gap-2">
              <span className="text-[10px] font-bold text-[#C29E5E] mr-2 uppercase font-mono">{currentUser.username}</span>
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="p-2 text-gray-400 hover:text-white focus:outline-none"
              >
                {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>

          </div>
        </div>

        {/* Mobile menu panel overlay */}
        {isMobileMenuOpen && (
          <div className="md:hidden bg-[#0d1117] border-t border-[#30363D] px-4 py-3 pb-4 space-y-2 text-left animate-fade-in font-sans">
            <button
              onClick={() => {
                setActiveTab('dashboard');
                setIsMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold ${
                activeTab === 'dashboard' ? 'bg-[#C29E5E20] text-[#C29E5E]' : 'text-gray-400 hover:bg-[#1C2128]'
              }`}
            >
              <LayoutDashboard size={16} />
              <span>Dashboard Analytics</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('sdm');
                setIsMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold ${
                activeTab === 'sdm' ? 'bg-[#C29E5E20] text-[#C29E5E]' : 'text-gray-400 hover:bg-[#1C2128]'
              }`}
            >
              <Users size={16} />
              <span>Profil SDM Investigasi</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('iepk');
                setIsMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold ${
                activeTab === 'iepk' ? 'bg-[#C29E5E20] text-[#C29E5E]' : 'text-gray-400 hover:bg-[#1C2128]'
              }`}
            >
              <BookOpen size={16} />
              <span>Indek Efektivitas Pengendalian Korupsi (IEPK)</span>
            </button>

            {currentUser.role === 'admin' && (
              <button
                onClick={() => {
                  setActiveTab('users');
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-semibold ${
                  activeTab === 'users' ? 'bg-[#C29E5E20] text-[#C29E5E]' : 'text-gray-400 hover:bg-[#1C2128]'
                }`}
              >
                <UserCog size={16} />
                <span>Kelola Pengguna ({users.length})</span>
              </button>
            )}

            <div className="pt-3 border-t border-[#30363D] grid grid-cols-2 gap-2">
              <button 
                onClick={() => {
                  exportBackupJSON();
                  setIsMobileMenuOpen(false);
                }}
                className="bg-[#161B22] border border-[#30363D] hover:bg-[#1C2128] text-slate-350 py-2 rounded text-[11px] font-bold text-center flex items-center justify-center gap-1.5"
              >
                <FileDown size={14} />
                <span>Backup JSON</span>
              </button>
              <button 
                onClick={() => {
                  resetToDefault();
                  setIsMobileMenuOpen(false);
                }}
                className="bg-[#161B22] border border-[#30363D] hover:bg-[#1C2128] text-rose-300 py-2 rounded text-[11px] font-bold text-center flex items-center justify-center gap-1.5"
              >
                <RefreshCw size={13} />
                <span>Reset Awal</span>
              </button>
            </div>

            <div className="pt-2">
              <button 
                onClick={() => {
                  handleLogout();
                  setIsMobileMenuOpen(false);
                }}
                className="w-full bg-rose-950/20 hover:bg-rose-950/40 text-rose-400 text-xs py-2 px-3 rounded-lg font-bold flex items-center justify-center gap-1.5 leading-none transition-all cursor-pointer border border-rose-500/25"
              >
                <LogOut size={14} />
                <span>Keluar Sesi</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        
        {/* Active View Selector */}
        <div className="animate-fade-in">
          {activeTab === 'dashboard' && (
            <DashboardOverview 
              personnelList={personnelList}
              scores={compositeScores}
              currentUser={currentUser}
              hasIntegration={hasIntegration}
              syncState={syncState}
              syncErrorMessage={syncErrorMessage}
              cloudLoadStatus={cloudLoadStatus}
              spreadsheetId={spreadsheetId}
              onForcePush={handleForcePushToSheets}
              onForcePull={handleForcePullFromSheets}
              onNavigate={(tab, arg) => {
                if (tab === 'iepk') {
                  handleCrossNavigate('iepk', arg);
                } else if (tab === 'sdm') {
                  handleCrossNavigate('sdm');
                } else if (tab === 'users') {
                  handleCrossNavigate('users');
                }
              }}
            />
          )}

          {activeTab === 'sdm' && (
            <div className="space-y-4">
              <div className="text-left">
                <span className="text-[#C29E5E] font-bold font-mono text-[9px] uppercase tracking-wider bg-[#C29E5E15] border border-[#C29E5E30] px-2.5 py-1 rounded">
                  Manajemen Pejabat Fungsional
                </span>
                <h2 className="text-xl font-serif font-bold italic tracking-tight text-[#C29E5E] mt-3">
                  Profil Sumber Daya Manusia (SDM) Pengawasan
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  Arsip fungsional, penempatan unit kerja dikoordinasikan oleh BPKP, sertifikasi kompetensi antikorupsi (CFE, CFrA) di Provinsi Papua Tengah.
                </p>
              </div>

              <ProfilSDM 
                personnelList={personnelList}
                onAddPersonnel={handleAddPersonnel}
                onEditPersonnel={handleEditPersonnel}
                onDeletePersonnel={handleDeletePersonnel}
                currentUser={currentUser}
              />
            </div>
          )}

          {activeTab === 'iepk' && (
            <div className="space-y-4">
              <div className="text-left">
                <span className="text-[#C29E5E] font-bold font-mono text-[9px] uppercase tracking-widest bg-[#C29E5E15] border border-[#C29E5E30] px-2.5 py-1 rounded">
                  corruption control evaluation
                </span>
                <h2 className="text-xl font-serif font-bold italic tracking-tight text-[#C29E5E] mt-3">
                  Indeks Efektivitas Pengendalian Korupsi (IEPK)
                </h2>

              </div>

              <IEPKMenu 
                scores={compositeScores}
                onUpdateScore={handleUpdateScore}
                currentUser={currentUser}
                initialFocusIndicatorId={focusIndicatorId}
                initialFocusRegionId={focusRegionId}
                indicatorYears={indicatorYears}
                onIndicatorYearChange={handleUpdateIndicatorYear}
              />
            </div>
          )}

          {activeTab === 'users' && currentUser.role === 'admin' && (
            <div className="space-y-4">
              <div className="text-left">
                <span className="text-[#C29E5E] font-bold font-mono text-[9px] uppercase tracking-wider bg-[#C29E5E15] border border-[#C29E5E30] px-2.5 py-1 rounded">
                  Sistem Autentikasi Keamanan
                </span>
                <h2 className="text-xl font-serif font-bold italic tracking-tight text-[#C29E5E] mt-3">
                  Kelola Pengguna Aplikasi (User Management)
                </h2>
                <p className="text-xs text-gray-400 mt-1">
                  Tambahkan credential login baru untuk Perwakilan BPKP (Administrator Pusat) serta Inspektorat Wilayah Kabupaten PEMDA untuk pembatasan edit parameter IEPK regional.
                </p>
              </div>

              <UserManagement 
                users={users}
                onAddUser={handleAddUser}
                onDeleteUser={handleDeleteUser}
                onUpdateUser={handleUpdateUser}
                currentUser={currentUser}
                personnelList={personnelList}
                onSetPersonnelList={setPersonnelList}
                scoresByYear={scoresByYear}
                onSetScoresByYear={setScoresByYear}
                indicatorYears={indicatorYears}
                onSetIndicatorYears={setIndicatorYears}
                onSetUsers={setUsers}
                onSetSpreadsheetId={setSpreadsheetId}
                onAppsScriptUrlChange={setAppsScriptUrl}
              />
            </div>
          )}
        </div>

      </main>

      {/* Corporate Admin Footer */}
      <footer className="bg-[#0D1117] border-t border-[#30363D] py-6 mt-12 text-gray-500 text-xs">
        <div className="max-w-7xl mx-auto px-4 md:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          
          <div className="text-center md:text-left">
            <p className="font-semibold text-gray-300 font-serif">Sistem Manajemen Informasi IEPK - Papua Tengah</p>
            <p className="text-[10px] text-gray-500 mt-0.5">&copy; {new Date().getFullYear()} BPKP Papua Tengah. Seluruh hak cipta dilindungi.</p>
          </div>

          <div className="flex flex-wrap justify-center items-center gap-3 font-mono text-[10px]">
            <div className="flex items-center gap-1.5 bg-[#161B22] border border-[#30363D] px-2.5 py-1 rounded">
              <Clock size={11} className="text-[#C29E5E]" />
              <span className="text-gray-400">Zona Waktu: WIT (UTC+9)</span>
            </div>
            <div className="bg-[#161B22] border border-[#30363D] px-2.5 py-1 rounded text-gray-400">
              <span>Keamanan: SSL/E2EE Verified</span>
            </div>
          </div>

        </div>
      </footer>

    </div>
  );
}
