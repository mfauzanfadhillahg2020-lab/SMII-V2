import React, { useState, useMemo } from 'react';
import { Personnel, AppUser } from '../types';
import { REGIONS } from '../data/initialData';
import { Search, Plus, Filter, Mail, Phone, Award, UserX, UserCheck, ShieldCheck, Trash2, Edit2, X, Check, MapPin } from 'lucide-react';

interface ProfilSDMProps {
  personnelList: Personnel[];
  onAddPersonnel: (person: Personnel) => void;
  onEditPersonnel: (person: Personnel) => void;
  onDeletePersonnel: (id: string) => void;
  currentUser?: AppUser | null;
}

const AVAILABLE_CERTIFICATIONS = ['APIP', 'CFE', 'CFrA', 'CGCAE', 'CRGP', 'CISA', 'CIA'];
const PANGKAT_LIST = [
  'Pembina Utama (IV/e)',
  'Pembina Utama Madya (IV/d)',
  'Pembina Utama Muda (IV/c)',
  'Pembina Tingkat I (IV/b)',
  'Pembina (IV/a)',
  'Penata Tingkat I (III/d)',
  'Penata (III/c)',
  'Penata Muda Tingkat I (III/b)',
  'Penata Muda (III/a)',
  'Pengatur (II/c)'
];
const JABATAN_FUNGSIONAL_LIST = [
  'Auditor Ahli Madya',
  'Auditor Ahli Muda',
  'Auditor Ahli Pertama',
  'Auditor Penyelia',
  'Auditor Mahir',
  'Auditor Terampil'
];

const JABATAN_STRUKTURAL_LIST = [
  'Korwas Bidang Investigasi',
  'Inspektur',
  'Irban 1',
  'Irban 2',
  'Irban 3',
  'Irban 4',
  'Irban 5',
  'Irbansus',
  'Ketua Tim',
  'Anggota Tim'
];

export default function ProfilSDM({ personnelList, onAddPersonnel, onEditPersonnel, onDeletePersonnel, currentUser }: ProfilSDMProps) {
  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRegion, setSelectedRegion] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  
  // Selected Personnel for Detail View
  const [selectedPersonnel, setSelectedPersonnel] = useState<Personnel | null>(null);

  // Custom Delete Confirmation state
  const [deleteConfirmationId, setDeleteConfirmationId] = useState<string | null>(null);

  // Form states (Add/Edit modal)
  const [showModal, setShowModal] = useState<'add' | 'edit' | null>(null);
  const [formState, setFormState] = useState<Partial<Personnel>>({
    nama: '',
    nip: '',
    pangkat: PANGKAT_LIST[4],
    jabatan: JABATAN_FUNGSIONAL_LIST[2], // Default is 'Auditor Ahli Pertama'
    jabatanStruktural: JABATAN_STRUKTURAL_LIST[9], // Default is 'Anggota Tim'
    wilayahTugas: REGIONS[0].name,
    sertifikasi: ['APIP'],
    status: 'Aktif',
    email: '',
    telepon: '',
    jumlahKasus: 0,
    gender: 'L'
  });

  // Handle Search & Filter calculations
  const filteredPersonnel = useMemo(() => {
    let list = personnelList;
    if (currentUser?.role === 'pemda' && currentUser.regionId) {
      const pemdaRegion = REGIONS.find(r => r.id === currentUser.regionId);
      if (pemdaRegion) {
        list = list.filter(p => p.wilayahTugas === pemdaRegion.name);
      }
    }

    return list.filter(p => {
      const matchSearch = 
        p.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.nip.includes(searchTerm);
      
      const matchRegion = selectedRegion === '' || p.wilayahTugas === selectedRegion;
      const matchStatus = selectedStatus === '' || p.status === selectedStatus;

      return matchSearch && matchRegion && matchStatus;
    });
  }, [personnelList, searchTerm, selectedRegion, selectedStatus, currentUser]);

  // Set selected personnel for editing
  const handleOpenEdit = (p: Personnel, e: React.MouseEvent) => {
    e.stopPropagation(); // prevent opening details
    setFormState({ ...p });
    setShowModal('edit');
  };

  const handleOpenAdd = () => {
    const defaultRegion = currentUser?.role === 'pemda' && currentUser.regionId
      ? (REGIONS.find(r => r.id === currentUser.regionId)?.name || REGIONS[0].name)
      : REGIONS[0].name;

    setFormState({
      nama: '',
      nip: '',
      pangkat: PANGKAT_LIST[4],
      jabatan: JABATAN_FUNGSIONAL_LIST[2],
      jabatanStruktural: JABATAN_STRUKTURAL_LIST[9],
      wilayahTugas: defaultRegion,
      sertifikasi: ['APIP'],
      status: 'Aktif',
      email: '',
      telepon: '',
      jumlahKasus: 0,
      gender: 'L'
    });
    setShowModal('add');
  };

  const handleToggleCert = (cert: string) => {
    const current = formState.sertifikasi || [];
    if (current.includes(cert)) {
      setFormState({
        ...formState,
        sertifikasi: current.filter(c => c !== cert)
      });
    } else {
      setFormState({
        ...formState,
        sertifikasi: [...current, cert]
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.nama || !formState.nip) {
      alert('Nama dan NIP wajib diisi.');
      return;
    }

    if (showModal === 'add') {
      const newPerson: Personnel = {
        ...(formState as Personnel),
        id: `pers-${Date.now()}`
      };
      onAddPersonnel(newPerson);
    } else if (showModal === 'edit' && formState.id) {
      onEditPersonnel(formState as Personnel);
      if (selectedPersonnel?.id === formState.id) {
        setSelectedPersonnel(formState as Personnel);
      }
    }
    
    setShowModal(null);
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); // stop click propagates
    setDeleteConfirmationId(id);
  };

  const handleConfirmDelete = () => {
    if (deleteConfirmationId) {
      onDeletePersonnel(deleteConfirmationId);
      if (selectedPersonnel?.id === deleteConfirmationId) {
        setSelectedPersonnel(null);
      }
      setDeleteConfirmationId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 text-[#E6EDF3]">
      
      {/* Search and Filters panel */}
      <div className="lg:col-span-3 space-y-4">
        <div className="bg-[#161B22] p-4 rounded-xl border border-[#30363D] shadow-lg flex flex-col md:flex-row gap-3 items-center justify-between">
          
          {/* Left search */}
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-2.5 text-gray-500" size={17} />
            <input 
              id="m-search-sdm"
              type="text"
              placeholder="Cari berdasarkan nama atau NIP..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#0D1117] border border-[#30363D] rounded-lg pl-9 pr-4 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-[#C29E5E] focus:ring-1 focus:ring-[#C29E5E] focus:border-[#C29E5E]"
            />
          </div>

          {/* Filters Selects */}
          <div className="flex flex-wrap w-full md:w-auto items-center gap-2">
            <div className="flex items-center gap-1 text-gray-400 text-xs font-mono">
              <Filter size={14} className="text-[#C29E5E]" />
              <span>Saring:</span>
            </div>
            
            <select 
              id="m-filter-region"
              value={currentUser?.role === 'pemda' && currentUser.regionId ? (REGIONS.find(r => r.id === currentUser.regionId)?.name || '') : selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              disabled={currentUser?.role === 'pemda'}
              className="bg-[#0D1117] text-gray-300 border border-[#30363D] rounded-lg text-xs py-1.5 px-3 focus:outline-none focus:ring-1 focus:ring-[#C29E5E] focus:border-[#C29E5E] disabled:opacity-60"
            >
              {currentUser?.role === 'pemda' && currentUser.regionId ? (
                <option value={REGIONS.find(r => r.id === currentUser.regionId)?.name || ''}>
                  {REGIONS.find(r => r.id === currentUser.regionId)?.name || ''}
                </option>
              ) : (
                <>
                  <option value="">Semua Wilayah Kerja</option>
                  {REGIONS.map(reg => (
                    <option key={reg.id} value={reg.name}>{reg.name}</option>
                  ))}
                  {currentUser?.role === 'admin' && (
                    <option value="Perwakilan BPKP Papua Tengah">Perwakilan BPKP Papua Tengah</option>
                  )}
                </>
              )}
            </select>

            <select 
              id="m-filter-status"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-[#0D1117] text-gray-300 border border-[#30363D] rounded-lg text-xs py-1.5 px-3 focus:outline-none focus:ring-1 focus:ring-[#C29E5E] focus:border-[#C29E5E]"
            >
              <option value="">Semua Status</option>
              <option value="Aktif">Aktif</option>
              <option value="Tugas Belajar">Tugas Belajar</option>
              <option value="Non-Aktif">Non-Aktif</option>
            </select>

            {/* Add Personnel Button */}
            <button 
              id="btn-tambah-sdm"
              onClick={handleOpenAdd}
              className="bg-[#C29E5E] hover:bg-[#B38F50] text-[#0D1117] rounded-lg text-xs px-3.5 py-1.5 flex items-center gap-1.5 font-bold shadow-sm cursor-pointer ml-auto md:ml-0 transition-colors"
            >
              <Plus size={14} />
              <span>Tambah SDM</span>
            </button>
          </div>
        </div>

        {/* Personnel List Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPersonnel.length === 0 ? (
            <div className="col-span-full bg-[#161B22] p-12 text-center rounded-xl border border-[#30363D]">
              <UserX className="mx-auto text-gray-500 mb-2" size={40} />
              <h5 className="text-sm font-bold text-gray-300 font-serif">Data SDM Tidak Ditemukan</h5>
              <p className="text-xs text-gray-500 mt-1">Coba sesuaikan kata kunci pencarian atau filter wilayah tugas Anda.</p>
            </div>
          ) : (
            filteredPersonnel.map(person => {
              const bgAvatar = person.gender === 'L' ? 'bg-[#1C2D42] text-[#58A6FF]' : 'bg-[#3C1B20] text-[#FF7B72]';
              const nameInitials = person.nama.substring(0, 2).toUpperCase();
              const isSelected = selectedPersonnel?.id === person.id;

              return (
                <div 
                  key={person.id}
                  id={`card-sdm-${person.id}`}
                  onClick={() => setSelectedPersonnel(person)}
                  className={`bg-[#161B22] border text-left rounded-xl p-4 cursor-pointer hover:shadow-lg hover:border-gray-600 transition-all relative ${
                    isSelected ? 'ring-2 ring-[#C29E5E] border-transparent bg-[#1C2128]' : 'border-[#30363D]'
                  }`}
                >
                  <div className="flex gap-3">
                    {/* Circle Avatar */}
                    <div className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${bgAvatar}`}>
                      {nameInitials}
                    </div>

                    {/* Metadata summary */}
                    <div className="space-y-1 overflow-hidden min-w-0">
                      <h4 className="text-xs font-serif font-bold text-white truncate" title={person.nama}>
                        {person.nama}
                      </h4>
                      <p className="text-[10px] font-mono text-gray-500">NIP: {person.nip}</p>
                      <p className="text-[11px] font-semibold text-[#E6EDF3] truncate">
                        {person.jabatan}{person.jabatanStruktural ? ` • ${person.jabatanStruktural}` : ''}
                      </p>
                      
                      <div className="flex items-center gap-1 text-[11px] text-gray-400">
                        <MapPin size={11} className="text-[#C29E5E] shrink-0" />
                        <span className="truncate">{person.wilayahTugas}</span>
                      </div>
                    </div>
                  </div>

                  {/* Certifications and status pill bottom */}
                  <div className="mt-4 pt-3 border-t border-[#30363D] flex items-center justify-between flex-wrap gap-2 text-[10px]">
                    <div className="flex gap-1 overflow-x-auto max-w-full">
                      {person.sertifikasi.map(cert => (
                        <span key={cert} className="bg-[#C29E5E15] text-[#C29E5E] border border-[#C29E5E30] px-1.5 py-0.5 rounded font-mono font-bold">
                          {cert}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                      <span className={`px-2 py-0.5 rounded-full font-bold ${
                        person.status === 'Aktif' ? 'bg-[#14321A] text-[#58A6FF]' : 'bg-[#322314] text-amber-400'
                      }`}>
                        {person.status}
                      </span>
                      
                      {/* Quiet Edit/Delete buttons */}
                      <button 
                        onClick={(e) => handleOpenEdit(person, e)}
                        className="p-1 text-gray-500 hover:text-[#C29E5E] rounded hover:bg-[#1C2128] cursor-pointer transition-colors"
                        title="Edit Profil"
                      >
                        <Edit2 size={12} />
                      </button>
                      <button 
                        onClick={(e) => handleDelete(person.id, e)}
                        className="p-1 text-gray-500 hover:text-rose-450 rounded hover:bg-[#1C2128] cursor-pointer transition-colors"
                        title="Hapus Profil"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Column: Detailed View Panel (Desktop Only) */}
      <div className="hidden lg:block lg:col-span-1">
        {selectedPersonnel ? (
          <div className="bg-[#161B22] border border-[#30363D] rounded-xl p-5 shadow-lg sticky top-24 text-left space-y-4">
            <div className="flex justify-between items-start">
              <span className="text-[9px] uppercase font-mono font-bold text-[#C29E5E] bg-[#C29E5E15] border border-[#C29E5E30] tracking-wider px-2 py-0.5 rounded">
                Detail Pejabat
              </span>
              <button 
                onClick={() => setSelectedPersonnel(null)} 
                className="text-gray-500 hover:text-white transition-colors"
              >
                <X size={15} />
              </button>
            </div>

            <div className="text-center pt-2 pb-1">
              <div className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center font-bold text-lg mb-3 ${
                selectedPersonnel.gender === 'L' ? 'bg-[#1C2D42] text-[#58A6FF]' : 'bg-[#3C1B20] text-[#FF7B72]'
              }`}>
                {selectedPersonnel.nama.substring(0,2).toUpperCase()}
              </div>
              <h4 className="text-sm font-serif font-bold text-white leading-tight">
                {selectedPersonnel.nama}
              </h4>
              <p className="text-[10px] text-gray-500 font-mono mt-0.5">NIP {selectedPersonnel.nip}</p>
            </div>

            <div className="border-t border-[#30363D] pt-4 space-y-3.5 text-xs">
              <div>
                <span className="text-gray-500 block font-bold font-mono text-[9px] uppercase tracking-wider">Pangkat / Golongan</span>
                <span className="text-gray-200 font-medium">{selectedPersonnel.pangkat}</span>
              </div>

              <div>
                <span className="text-gray-500 block font-bold font-mono text-[9px] uppercase tracking-wider">Jabatan Fungsional</span>
                <span className="text-gray-200 font-medium">{selectedPersonnel.jabatan}</span>
              </div>

              {selectedPersonnel.jabatanStruktural && (
                <div>
                  <span className="text-gray-500 block font-bold font-mono text-[9px] uppercase tracking-wider">Jabatan Struktural</span>
                  <span className="text-gray-200 font-medium">{selectedPersonnel.jabatanStruktural}</span>
                </div>
              )}

              <div>
                <span className="text-gray-500 block font-bold font-mono text-[9px] uppercase tracking-wider">Wilayah Penugasan</span>
                <span className="text-gray-200 font-medium flex items-center gap-1.5 mt-0.5">
                  <MapPin size={13} className="text-[#C29E5E]" />
                  {selectedPersonnel.wilayahTugas}
                </span>
              </div>
              
              <div className="pt-2 border-t border-[#30363D] space-y-2">
                <span className="text-gray-500 block font-bold font-mono text-[9px] uppercase tracking-wider">Hubungi SDM</span>
                
                <div className="flex items-center gap-2 text-gray-300 hover:text-[#C29E5E] font-mono text-[11px] truncate transition-colors">
                  <Mail size={13} className="shrink-0 text-gray-500" />
                  <a href={`mailto:${selectedPersonnel.email}`}>{selectedPersonnel.email}</a>
                </div>

                <div className="flex items-center gap-2 text-gray-300 font-mono text-[11px]">
                  <Phone size={13} className="shrink-0 text-gray-500" />
                  <span>{selectedPersonnel.telepon}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#30363D]">
                <span className="text-gray-500 block font-bold font-mono text-[9px] uppercase mb-1.5 tracking-wider">Sertifikasi Keahlian Pengawasan</span>
                <div className="flex flex-wrap gap-1">
                  {selectedPersonnel.sertifikasi.map(cert => (
                    <div key={cert} className="flex items-center gap-1 bg-[#C29E5E15] text-[#C29E5E] text-[10px] font-bold font-mono px-2 py-0.5 border border-[#C29E5E30] rounded">
                      <ShieldCheck size={10} className="text-[#C29E5E]" />
                      <span>{cert}</span>
                    </div>
                  ))}
                  {selectedPersonnel.sertifikasi.length === 0 && (
                    <span className="text-gray-500 italic text-[11px]">Belum memiliki sertifikasi terdaftar</span>
                  )}
                </div>
              </div>

            </div>

            <div className="pt-2 text-center text-[10px] text-gray-500 italic">
              Profil dikoordinasikan oleh BPKP Perwakilan Provinsi Papua Tengah.
            </div>

          </div>
        ) : (
          <div className="bg-[#0D1117] border border-[#30363D] rounded-xl p-6 text-center border-dashed">
            <Plus className="mx-auto text-gray-550 mb-2 cursor-pointer border border-[#30363D] border-dashed p-1.5 rounded-full w-8 h-8 flex items-center justify-center bg-[#161B22] hover:bg-[#1C2128] text-[#C29E5E] transition-colors" onClick={handleOpenAdd} />
            <h5 className="text-xs font-bold text-gray-400 font-serif">Pejabat Belum Dipilih</h5>
            <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
              Klik salah satu kartu profil petugas investigator di sebelah kiri untuk menampilkan detail data biografi & keahlian lengkap mereka secara mendalam.
            </p>
          </div>
        )}
      </div>

      {/* Adaptive Mobile Drawer for Detailed View (Mobile & Tablet Only) */}
      {selectedPersonnel && (
        <div className="lg:hidden fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4 animate-fade-in animate-duration-200" onClick={() => setSelectedPersonnel(null)}>
          <div className="bg-[#161B22] border border-[#30363D] rounded-t-2xl sm:rounded-2xl max-w-md w-full p-5 shadow-2xl relative text-left space-y-4 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start">
              <span className="text-[9px] uppercase font-mono font-bold text-[#C29E5E] bg-[#C29E5E15] border border-[#C29E5E30] tracking-wider px-2 py-0.5 rounded">
                Detail Pejabat (Mobile)
              </span>
              <button 
                onClick={() => setSelectedPersonnel(null)} 
                className="text-gray-400 hover:text-white transition-colors bg-[#0D1117] p-1.5 rounded-full border border-[#30363D]"
              >
                <X size={16} />
              </button>
            </div>

            <div className="text-center pt-2 pb-1">
              <div className={`w-14 h-14 mx-auto rounded-full flex items-center justify-center font-bold text-lg mb-3 ${
                selectedPersonnel.gender === 'L' ? 'bg-[#1C2D42] text-[#58A6FF]' : 'bg-[#3C1B20] text-[#FF7B72]'
              }`}>
                {selectedPersonnel.nama.substring(0,2).toUpperCase()}
              </div>
              <h4 className="text-sm font-serif font-bold text-white leading-tight">
                {selectedPersonnel.nama}
              </h4>
              <p className="text-[10px] text-gray-500 font-mono mt-0.5">NIP {selectedPersonnel.nip}</p>
            </div>

            <div className="border-t border-[#30363D] pt-4 space-y-3.5 text-xs">
              <div>
                <span className="text-gray-500 block font-bold font-mono text-[9px] uppercase tracking-wider">Pangkat / Golongan</span>
                <span className="text-gray-200 font-medium">{selectedPersonnel.pangkat}</span>
              </div>

              <div>
                <span className="text-gray-500 block font-bold font-mono text-[9px] uppercase tracking-wider">Jabatan Fungsional</span>
                <span className="text-gray-200 font-medium">{selectedPersonnel.jabatan}</span>
              </div>

              {selectedPersonnel.jabatanStruktural && (
                <div>
                  <span className="text-gray-500 block font-bold font-mono text-[9px] uppercase tracking-wider">Jabatan Struktural</span>
                  <span className="text-gray-200 font-medium">{selectedPersonnel.jabatanStruktural}</span>
                </div>
              )}

              <div>
                <span className="text-gray-500 block font-bold font-mono text-[9px] uppercase tracking-wider">Wilayah Penugasan</span>
                <span className="text-gray-200 font-medium flex items-center gap-1.5 mt-0.5">
                  <MapPin size={13} className="text-[#C29E5E]" />
                  {selectedPersonnel.wilayahTugas}
                </span>
              </div>
              
              <div className="pt-2 border-t border-[#30363D] space-y-2">
                <span className="text-gray-500 block font-bold font-mono text-[9px] uppercase tracking-wider">Hubungi SDM</span>
                
                <div className="flex items-center gap-2 text-gray-300 hover:text-[#C29E5E] font-mono text-[11px] truncate transition-colors">
                  <Mail size={13} className="shrink-0 text-gray-500" />
                  <a href={`mailto:${selectedPersonnel.email}`}>{selectedPersonnel.email}</a>
                </div>

                <div className="flex items-center gap-2 text-gray-300 font-mono text-[11px]">
                  <Phone size={13} className="shrink-0 text-gray-500" />
                  <span>{selectedPersonnel.telepon}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#30363D]">
                <span className="text-gray-500 block font-bold font-mono text-[9px] uppercase mb-1.5 tracking-wider">Sertifikasi Keahlian Pengawasan</span>
                <div className="flex flex-wrap gap-1">
                  {selectedPersonnel.sertifikasi.map(cert => (
                    <div key={cert} className="flex items-center gap-1 bg-[#C29E5E15] text-[#C29E5E] text-[10px] font-bold font-mono px-2 py-0.5 border border-[#C29E5E30] rounded">
                      <ShieldCheck size={10} className="text-[#C29E5E]" />
                      <span>{cert}</span>
                    </div>
                  ))}
                  {selectedPersonnel.sertifikasi.length === 0 && (
                    <span className="text-gray-500 italic text-[11px]">Belum memiliki sertifikasi terdaftar</span>
                  )}
                </div>
              </div>

            </div>

            <div className="pt-4 border-t border-[#30363D]">
              <button 
                onClick={() => setSelectedPersonnel(null)}
                className="w-full text-center bg-[#1F2937] hover:bg-gray-700 font-bold font-mono text-xs py-2 rounded-lg text-gray-300 transition-colors"
              >
                Tutup Rincian
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal Window overlay */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-[#161B22] rounded-xl shadow-2xl border border-[#30363D] max-w-lg w-full overflow-hidden text-left">
            
            {/* Header */}
            <div className="bg-[#0D1117] border-b border-[#30363D] px-5 py-4 flex items-center justify-between">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#C29E5E]">
                {showModal === 'add' ? 'Tambah Profil Pejabat Investigatif Baru' : 'Edit Profil Pejabat'}
              </h4>
              <button 
                onClick={() => setShowModal(null)}
                className="text-gray-400 hover:text-white"
              >
                <X size={17} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto custom-scrollbar">
              
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold font-mono text-gray-400 uppercase mb-1">Nama Lengkap & Gelar *</label>
                  <input 
                    type="text"
                    required
                    value={formState.nama}
                    onChange={(e) => setFormState({ ...formState, nama: e.target.value })}
                    placeholder="Contoh: Edison Tabuni, S.H., M.H."
                    className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold font-mono text-gray-400 uppercase mb-1">NIP (Nomor Induk Pegawai) *</label>
                  <input 
                    type="text"
                    required
                    pattern="^[0-9]+$"
                    value={formState.nip}
                    onChange={(e) => setFormState({ ...formState, nip: e.target.value })}
                    placeholder="Contoh: 198901232015041002"
                    className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold font-mono text-gray-400 uppercase mb-1">Jenis Kelamin</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormState({ ...formState, gender: 'L' })}
                      className={`text-xs py-2 rounded-lg font-bold border transition-all ${
                        formState.gender === 'L' ? 'bg-[#1C2D42] border-[#58A6FF] text-[#58A6FF]' : 'bg-[#0D1117] border-[#30363D] text-gray-400'
                      }`}
                    >
                      Laki-laki
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormState({ ...formState, gender: 'P' })}
                      className={`text-xs py-2 rounded-lg font-bold border transition-all ${
                        formState.gender === 'P' ? 'bg-[#3C1B20] border-[#FF7B72] text-[#FF7B72]' : 'bg-[#0D1117] border-[#30363D] text-gray-400'
                      }`}
                    >
                      Perempuan
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold font-mono text-gray-400 uppercase mb-1">Pangkat & Golongan</label>
                  <select 
                    value={formState.pangkat}
                    onChange={(e) => setFormState({ ...formState, pangkat: e.target.value })}
                    className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] text-white rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E]"
                  >
                    {PANGKAT_LIST.map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                 <div>
                  <label className="block text-[10px] font-bold font-mono text-gray-400 uppercase mb-1">Jabatan Fungsional</label>
                  <select 
                    value={formState.jabatan || ''}
                    onChange={(e) => setFormState({ ...formState, jabatan: e.target.value })}
                    className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] text-white rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E]"
                  >
                    {JABATAN_FUNGSIONAL_LIST.map(j => (
                      <option key={j} value={j}>{j}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold font-mono text-gray-400 uppercase mb-1">Jabatan Struktural</label>
                  <select 
                    value={formState.jabatanStruktural || ''}
                    onChange={(e) => setFormState({ ...formState, jabatanStruktural: e.target.value })}
                    className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] text-[#E6EDF3] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E]"
                  >
                    <option value="">-- Tanpa Jabatan Struktural --</option>
                    {JABATAN_STRUKTURAL_LIST.filter(js => {
                      if (js === 'Korwas Bidang Investigasi') {
                        return currentUser?.role === 'admin';
                      }
                      return true;
                    }).map(js => (
                      <option key={js} value={js}>{js}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold font-mono text-gray-400 uppercase mb-1">Wilayah Tugas Resmi</label>
                  <select 
                    value={formState.wilayahTugas}
                    onChange={(e) => setFormState({ ...formState, wilayahTugas: e.target.value })}
                    disabled={currentUser?.role === 'pemda'}
                    className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] text-white rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] disabled:opacity-60"
                  >
                    {currentUser?.role === 'pemda' && currentUser.regionId ? (
                      <option value={REGIONS.find(r => r.id === currentUser.regionId)?.name || ''}>
                        {REGIONS.find(r => r.id === currentUser.regionId)?.name || ''}
                      </option>
                    ) : (
                      <>
                        {REGIONS.map(reg => (
                          <option key={reg.id} value={reg.name}>{reg.name}</option>
                        ))}
                        {currentUser?.role === 'admin' && (
                          <option value="Perwakilan BPKP Papua Tengah">Perwakilan BPKP Papua Tengah</option>
                        )}
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold font-mono text-gray-400 uppercase mb-1">Status Penugasan</label>
                  <select 
                    value={formState.status}
                    onChange={(e) => setFormState({ ...formState, status: e.target.value as any })}
                    className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] text-white rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E]"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Tugas Belajar">Tugas Belajar</option>
                    <option value="Non-Aktif">Non-Aktif</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold font-mono text-gray-400 uppercase mb-1">Email Resmi BPKP/Pemda</label>
                  <input 
                    type="email"
                    value={formState.email}
                    onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                    placeholder="edwin@papuatengah.go.id"
                    className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold font-mono text-gray-400 uppercase mb-1">Nomor Telepon/WA</label>
                  <input 
                    type="text"
                    value={formState.telepon}
                    onChange={(e) => setFormState({ ...formState, telepon: e.target.value })}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold font-mono text-gray-400 uppercase mb-1">Keterlibatan Kasus (Audit)</label>
                  <input 
                    type="number"
                    min="0"
                    value={formState.jumlahKasus}
                    onChange={(e) => setFormState({ ...formState, jumlahKasus: parseInt(e.target.value) || 0 })}
                    className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white font-mono"
                  />
                </div>
              </div>

              {/* Certifications (checkbox-like multi-toggle) */}
              <div>
                <label className="block text-[10px] font-bold font-mono text-gray-400 uppercase mb-2">Sertifikasi Keahlian Pengawas</label>
                <div className="flex flex-wrap gap-2">
                  {AVAILABLE_CERTIFICATIONS.map(cert => {
                    const isChecked = (formState.sertifikasi || []).includes(cert);
                    return (
                      <button
                        type="button"
                        key={cert}
                        onClick={() => handleToggleCert(cert)}
                        className={`text-xs px-3.5 py-1 rounded-full font-mono font-bold flex items-center gap-1.5 border transition-all ${
                          isChecked 
                            ? 'bg-[#C29E5E15] text-[#C29E5E] border-[#C29E5E] ring-1 ring-[#C29E5E]' 
                            : 'bg-[#0D1117] text-gray-500 border-[#30363D] hover:border-gray-600'
                        }`}
                      >
                        {isChecked && <Check size={12} className="text-[#C29E5E]" />}
                        <span>{cert}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-[#30363D] flex items-center justify-end gap-2 text-xs">
                <button 
                  type="button"
                  onClick={() => setShowModal(null)}
                  className="px-4 py-2 bg-[#0D1117] hover:bg-[#1C2128] border border-[#30363D] rounded-lg font-bold text-gray-400 cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  className="px-4 py-2 bg-[#C29E5E] hover:bg-[#B38F50] text-[#0D1117] rounded-lg font-bold shadow-sm cursor-pointer transition-colors"
                >
                  Simpan Perubahan
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Custom Delete Confirmation Modal */}
      {deleteConfirmationId && (() => {
        const targetPerson = personnelList.find(p => p.id === deleteConfirmationId);
        return (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in animate-duration-150">
            <div className="bg-[#161B22] rounded-xl shadow-2xl border border-rose-500/20 max-w-sm w-full overflow-hidden text-left">
              <div className="bg-rose-950/20 border-b border-rose-500/20 px-5 py-4 flex items-center justify-between">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-rose-400">
                  Konfirmasi Hapus SDM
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
                  Apakah Anda benar-benar yakin ingin menghapus data personil berikut dari database sistem? Tindakan ini <strong className="text-rose-400 font-bold">tidak dapat dibatalkan</strong>.
                </p>
                {targetPerson && (
                  <div className="bg-[#0D1117] border border-[#30363D] p-3 rounded-lg text-xs space-y-1">
                    <p className="font-bold text-white">{targetPerson.nama}</p>
                    <p className="text-gray-500 font-mono text-[10px]">NIP: {targetPerson.nip}</p>
                    <p className="text-gray-400 text-[11px]">{targetPerson.jabatan}</p>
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
                    onClick={handleConfirmDelete}
                    className="px-3 py-1.5 bg-rose-650 hover:bg-rose-700 text-white rounded-lg font-bold text-xs shadow-sm cursor-pointer transition-colors animate-pulse"
                  >
                    Ya, Hapus Permanen
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

    </div>
  );
}
