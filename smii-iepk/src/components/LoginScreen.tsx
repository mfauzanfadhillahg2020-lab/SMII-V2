import React, { useState } from 'react';
import { AppUser } from '../types';
import { ShieldAlert, Lock, User, Key, Building2, HelpCircle } from 'lucide-react';

interface LoginScreenProps {
  users: AppUser[];
  onLogin: (user: AppUser) => void;
}

export default function LoginScreen({ users, onLogin }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanUsername = username.trim().toLowerCase();
    const cleanPassword = password.trim();

    // Find user
    const matchedUser = users.find(
      u => u.username.toLowerCase() === cleanUsername && u.password === cleanPassword
    );

    if (matchedUser) {
      onLogin(matchedUser);
    } else {
      setErrorMsg('Username atau password salah.');
    }
  };

  // Quick auto login helper
  const handleQuickLogin = (demoRole: 'admin' | 'nabire' | 'mimika') => {
    let targetUsername = '';
    let targetPassword = '';

    if (demoRole === 'admin') {
      targetUsername = 'admin';
      targetPassword = 'admin';
    } else if (demoRole === 'nabire') {
      targetUsername = 'pemda_nabire';
      targetPassword = 'nabire123';
    } else if (demoRole === 'mimika') {
      targetUsername = 'pemda_mimika';
      targetPassword = 'mimika123';
    }

    const matchedUser = users.find(
      u => u.username.toLowerCase() === targetUsername.toLowerCase() && u.password === targetPassword
    );

    if (matchedUser) {
      onLogin(matchedUser);
    } else {
      // In case they were deleted during live edit, let's craft them on the fly to login
      const fallbackUser: AppUser = {
        id: `usr-demo-${demoRole}`,
        username: targetUsername,
        password: targetPassword,
        role: demoRole === 'admin' ? 'admin' : 'pemda',
        regionId: demoRole === 'admin' ? undefined : demoRole
      };
      onLogin(fallbackUser);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0E14] flex flex-col items-center justify-center p-4 relative select-none">
      
      {/* Visual background ambient details */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[#C29E5E]/5 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-red-500/5 rounded-full blur-3xl pointer-events-none"></div>

      <div className="max-w-md w-full text-center space-y-6 relative z-10 animate-fade-in">
        
        {/* Upper Header Branding */}
        <div className="flex flex-col items-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#9c783c] to-[#C29E5E] flex items-center justify-center shadow-xl border border-[#C29E5E30]">
            <ShieldAlert className="text-slate-950 font-bold" size={32} />
          </div>
          <div>
            <h1 className="text-xl font-serif font-black tracking-widest text-[#C29E5E] uppercase">
              SMII PAPUA TENGAH
            </h1>
            <p className="text-[10.5px] text-gray-400 font-mono uppercase tracking-widest mt-1">
              Sistem Manajemen Informasi IEPK
            </p>
          </div>
        </div>

        {/* Secure Card Panel */}
        <div className="bg-[#161B22] border border-[#30363D] rounded-2xl p-6 shadow-2xl text-left space-y-5">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">Gerbang Autentikasi</h2>
            <p className="text-xs text-gray-400">Silakan masukkan username dan password akun pengawas Anda.</p>
          </div>

          {errorMsg && (
            <div className="bg-red-950/40 border border-red-500/30 rounded-lg p-3 text-red-300 text-xs flex items-start gap-2.5">
              <span className="text-red-400 font-bold mt-0.5">⚠️</span>
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5 font-mono">
                Username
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
                  placeholder="Masukkan username anda"
                  className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg py-2.5 pl-9 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white transition-all font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5 font-mono">
                Kata Sandi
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
                  placeholder="Masukkan kata sandi anda"
                  className="w-full bg-[#0D1117] border border-[#30363D] focus:border-[#C29E5E] rounded-lg py-2.5 pl-9 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-[#C29E5E] text-white transition-all font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-[#C29E5E] hover:bg-[#b08e50] text-[#0B0E14] font-bold py-2.5 px-4 rounded-lg text-xs mt-3 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-lg"
            >
              <Key size={13} />
              <span>Masuk Aplikasi</span>
            </button>
          </form>
        </div>

        {/* Agency signature */}
        <p className="text-[9px] text-gray-600 font-mono tracking-wider uppercase">
          BPKP Papua Tengah Perwakilan
        </p>

      </div>
    </div>
  );
}
