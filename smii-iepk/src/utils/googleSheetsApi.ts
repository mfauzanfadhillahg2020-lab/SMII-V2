import { AppUser, Personnel, IEPKScoreMap } from '../types';

interface SpreadsheetInfo {
  id: string;
  name: string;
  webViewLink?: string;
}

/**
 * Search the user's Google Drive for spreadsheets
 */
export async function searchSpreadsheets(accessToken: string): Promise<SpreadsheetInfo[]> {
  const query = encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
  const url = `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=modifiedTime+desc&fields=files(id,name,webViewLink)&pageSize=20`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal mencari file di Google Drive: ${errText}`);
  }

  const data = await res.json();
  return data.files || [];
}

/**
 * Create a new backup spreadsheet and set up the 4 default sheets/tabs
 */
export async function createSpreadsheet(accessToken: string, title: string): Promise<SpreadsheetInfo> {
  // 1. Create spreadsheet with default metadata
  const createUrl = 'https://sheets.googleapis.com/v4/spreadsheets';
  const createRes = await fetch(createUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title },
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Gagal membuat spreadsheet baru: ${errText}`);
  }

  const spreadsheet = await createRes.json();
  const spreadsheetId = spreadsheet.spreadsheetId;

  // 2. Initialize default worksheets: Users, Personnel, Scores, IndicatorYears
  // By default, a spreadsheet is created with "Sheet1". We will add our sheets, then delete standard "Sheet1" if needed,
  // or we can just add our sheets.
  const batchUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`;
  const batchRes = await fetch(batchUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        { addSheet: { properties: { title: 'Users' } } },
        { addSheet: { properties: { title: 'Personnel' } } },
        { addSheet: { properties: { title: 'Scores' } } },
        { addSheet: { properties: { title: 'IndicatorYears' } } },
      ],
    }),
  });

  if (!batchRes.ok) {
    const errText = await batchRes.text();
    // Non-blocking error if sheet creation failed, we proceed since they might be added on push
    console.warn(`Pemberitahuan inisialisasi sheet: ${errText}`);
  }

  return {
    id: spreadsheetId,
    name: title,
    webViewLink: spreadsheet.spreadsheetUrl,
  };
}

/**
 * Push offline local state data directly into the selected Google Spreadsheet
 */
export async function pushDataToSheets(
  accessToken: string,
  spreadsheetId: string,
  data: {
    users: AppUser[];
    personnel: Personnel[];
    scoresByYear: { [year: number]: IEPKScoreMap };
    indicatorYears: { [indicatorId: number]: number };
  }
) {
  // Format tables in sheets
  // Tab 1: Users
  const userRows = [
    ['id', 'username', 'password', 'role', 'regionId'],
    ...data.users.map(u => [u.id, u.username, u.password || '', u.role, u.regionId || ''])
  ];

  // Tab 2: Personnel
  const personnelRows = [
    ['id', 'nama', 'nip', 'pangkat', 'jabatan', 'jabatanStruktural', 'wilayahTugas', 'sertifikasi', 'status', 'email', 'telepon', 'jumlahKasus', 'gender'],
    ...data.personnel.map(p => [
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
    ])
  ];

  // Tab 3: Scores
  const scoreRows = [
    ['year', 'indicatorId', 'regionId', 'score', 'buktiDukung', 'status', 'catatan', 'gdriveLink', 'anggaranDiklat', 'anggaranPengawasan', 'tanggalUpdate']
  ];
  for (const yearStr in data.scoresByYear) {
    const year = Number(yearStr);
    const indicators = data.scoresByYear[yearStr];
    for (const indIdStr in indicators) {
      const indId = Number(indIdStr);
      const regions = indicators[indIdStr];
      for (const regId in regions) {
        const r = regions[regId];
        scoreRows.push([
          String(year),
          String(indId),
          regId,
          String(r.score || 0),
          r.buktiDukung || '',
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

  // Tab 4: IndicatorYears
  const indicatorYearRows = [
    ['indicatorId', 'year']
  ];
  for (const indId in data.indicatorYears) {
    indicatorYearRows.push([indId, String(data.indicatorYears[indId])]);
  }

  // Helper to clear and write a sheet
  const uploadSheetData = async (sheetName: string, rows: (string | number)[][]) => {
    // 1. Confirm the tab exists by attempting to clear it. If it fails, add the sheet first.
    // Properly URL-encode range parameters
    const encodedClearRange = encodeURIComponent(`${sheetName}!A1:Z5000`);
    const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodedClearRange}:clear`;
    let reqRes = await fetch(clearUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!reqRes.ok) {
      // Create sheet tab dynamically if missing
      const addSheetUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`;
      await fetch(addSheetUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [{ addSheet: { properties: { title: sheetName } } }]
        }),
      });
    }

    // 2. Put values
    const encodedPutRange = encodeURIComponent(`${sheetName}!A1`);
    const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodedPutRange}?valueInputOption=USER_ENTERED`;
    const res = await fetch(updateUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: `${sheetName}!A1`,
        majorDimension: 'ROWS',
        values: rows,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gagal menulis data ke tab ${sheetName}: ${errText}`);
    }
  };

  // Run in parallel
  await Promise.all([
    uploadSheetData('Users', userRows),
    uploadSheetData('Personnel', personnelRows),
    uploadSheetData('Scores', scoreRows),
    uploadSheetData('IndicatorYears', indicatorYearRows),
  ]);
}

/**
 * Retrieve data from a Google Spreadsheet and reconstruct local states
 */
export async function pullDataFromSheets(accessToken: string, spreadsheetId: string) {
  const fetchSheetData = async (sheetName: string): Promise<any[][] | null> => {
    const encodedFetchRange = encodeURIComponent(`${sheetName}!A1:Z5000`);
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodedFetchRange}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
      console.warn(`Gagal memuat tab ${sheetName}. Kemungkinan tab belum ada.`);
      return null;
    }

    const data = await res.json();
    return data.values || null;
  };

  // Fetch sheet lists
  const [usersRaw, personnelRaw, scoresRaw, yearsRaw] = await Promise.all([
    fetchSheetData('Users'),
    fetchSheetData('Personnel'),
    fetchSheetData('Scores'),
    fetchSheetData('IndicatorYears'),
  ]);

  const output: {
    users?: AppUser[];
    personnelList?: Personnel[];
    scoresByYear?: { [year: number]: IEPKScoreMap };
    indicatorYears?: { [indicatorId: number]: number };
  } = {};

  // Parse Users Tab
  if (usersRaw && usersRaw.length > 1) {
    const headers = usersRaw[0];
    const userList: AppUser[] = [];
    for (let i = 1; i < usersRaw.length; i++) {
      const row = usersRaw[i];
      if (!row || row.length === 0) continue;
      const u: any = {};
      headers.forEach((h, colIndex) => {
        u[h] = row[colIndex] !== undefined ? row[colIndex] : '';
      });
      if (u.id) {
        userList.push({
          id: u.id,
          username: u.username,
          password: u.password,
          role: u.role || 'pemda',
          regionId: u.regionId || undefined,
        });
      }
    }
    if (userList.length > 0) output.users = userList;
  }

  // Parse Personnel Tab
  if (personnelRaw && personnelRaw.length > 1) {
    const headers = personnelRaw[0];
    const pList: Personnel[] = [];
    for (let i = 1; i < personnelRaw.length; i++) {
      const row = personnelRaw[i];
      if (!row || row.length === 0) continue;
      const p: any = {};
      headers.forEach((h, colIndex) => {
        p[h] = row[colIndex] !== undefined ? row[colIndex] : '';
      });
      if (p.id && p.nama) {
        let certs: string[] = [];
        try {
          certs = JSON.parse(p.sertifikasi);
        } catch {
          certs = p.sertifikasi ? String(p.sertifikasi).split(',') : [];
        }

        pList.push({
          id: p.id,
          nama: p.nama,
          nip: p.nip || '',
          pangkat: p.pangkat || '',
          jabatan: p.jabatan || '',
          jabatanStruktural: p.jabatanStruktural || p.jabatanStruktura || '',
          wilayahTugas: p.wilayahTugas || 'papua-tengah',
          sertifikasi: Array.isArray(certs) ? certs : [],
          status: p.status === 'Aktif' || p.status === 'Tugas Belajar' || p.status === 'Non-Aktif' ? p.status : 'Aktif',
          email: p.email || '',
          telepon: p.telepon || '',
          jumlahKasus: p.jumlahKasus ? Number(p.jumlahKasus) : 0,
          gender: p.gender === 'P' ? 'P' : 'L',
        });
      }
    }
    if (pList.length > 0) output.personnelList = pList;
  }

  // Parse Scores Tab
  if (scoresRaw && scoresRaw.length > 1) {
    const headers = scoresRaw[0];
    const scoresByYr: { [year: number]: IEPKScoreMap } = {};

    for (let i = 1; i < scoresRaw.length; i++) {
      const row = scoresRaw[i];
      if (!row || row.length === 0) continue;
      const s: any = {};
      headers.forEach((h, colIndex) => {
        s[h] = row[colIndex] !== undefined ? row[colIndex] : '';
      });

      const yr = Number(s.year);
      const indId = Number(s.indicatorId);
      const regId = s.regionId;

      if (isNaN(yr) || isNaN(indId) || !regId) continue;

      if (!scoresByYr[yr]) {
        scoresByYr[yr] = {};
      }
      if (!scoresByYr[yr][indId]) {
        scoresByYr[yr][indId] = {};
      }

      scoresByYr[yr][indId][regId] = {
        score: s.score !== '' ? Number(s.score) : undefined,
        buktiDukung: s.buktiDukung || '',
        status: s.status === 'Belum' || s.status === 'Sebagian' || s.status === 'Lengkap' ? s.status : 'Belum',
        catatan: s.catatan || '',
        gdriveLink: s.gdriveLink || '',
        anggaranDiklat: s.anggaranDiklat || '',
        anggaranPengawasan: s.anggaranPengawasan || '',
        tanggalUpdate: s.tanggalUpdate || '-',
      };
    }
    if (Object.keys(scoresByYr).length > 0) output.scoresByYear = scoresByYr;
  }

  // Parse IndicatorYears Tab
  if (yearsRaw && yearsRaw.length > 1) {
    const headers = yearsRaw[0];
    const indYears: { [indicatorId: number]: number } = {};
    for (let i = 1; i < yearsRaw.length; i++) {
      const row = yearsRaw[i];
      if (!row || row.length === 0) continue;
      const indicatorId = Number(row[0]);
      const targetYear = Number(row[1]);
      if (!isNaN(indicatorId) && !isNaN(targetYear)) {
        indYears[indicatorId] = targetYear;
      }
    }
    if (Object.keys(indYears).length > 0) output.indicatorYears = indYears;
  }

  return output;
}

/**
 * Upload an evidence file to Google Drive and return its accessible share link
 */
export async function uploadFileToDrive(accessToken: string, file: File, folderUrl?: string): Promise<string> {
  // 1. Upload file binary data to Drive media upload endpoint
  const uploadUrl = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=media';
  
  const uploadRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': file.type || 'application/octet-stream',
    },
    body: file,
  });

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Gagal mengunggah media file: ${errText}`);
  }

  const result = await uploadRes.json();
  const fileId = result.id;

  // Extract folder ID if folderUrl is provided
  let folderId = '';
  let removeParentsArg = '';
  if (folderUrl) {
    const match = folderUrl.match(/[-\w]{25,}/);
    if (match) {
      folderId = match[0];
    }
  }

  if (folderId) {
    try {
      const fileInfoRes = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=parents`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (fileInfoRes.ok) {
        const fileInfo = await fileInfoRes.json();
        if (fileInfo.parents && fileInfo.parents.length > 0) {
          removeParentsArg = `&removeParents=${fileInfo.parents.join(',')}`;
        }
      }
    } catch (e) {
      console.warn('Gagal mengambil data parent file:', e);
    }
  }

  // 2. Rename file (give it its original name) & move to selected folder using metadata patch
  const queryParams = folderId ? `?addParents=${folderId}${removeParentsArg}` : '';
  const metadataUrl = `https://www.googleapis.com/drive/v3/files/${fileId}${queryParams}`;
  const metadataRes = await fetch(metadataUrl, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: file.name,
    }),
  });

  if (!metadataRes.ok) {
    console.warn('Gagal mengubah nama/folder unggahan file di Google Drive.');
  }

  // 3. Set permission so that anyone with link can read
  const permissionUrl = `https://www.googleapis.com/drive/v3/files/${fileId}/permissions`;
  const permissionRes = await fetch(permissionUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      role: 'reader',
      type: 'anyone',
    }),
  });

  if (!permissionRes.ok) {
    console.warn('Gagal menetapkan izin akses publik "Anyone with the link can view".');
  }

  // 4. Retrieve files details to acquire webViewLink
  const fieldsUrl = `https://www.googleapis.com/drive/v3/files/${fileId}?fields=webViewLink`;
  const fieldsRes = await fetch(fieldsUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (fieldsRes.ok) {
    const fileFields = await fieldsRes.json();
    return fileFields.webViewLink || `https://drive.google.com/file/d/${fileId}/view?usp=drivesdk`;
  }

  return `https://drive.google.com/file/d/${fileId}/view?usp=drivesdk`;
}
