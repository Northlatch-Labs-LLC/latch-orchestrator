import React, { useState } from 'react';
import {
  User,
  Shield,
  Key,
  LogOut,
  Building,
  CheckCircle2,
  SlidersHorizontal,
  ChevronRight,
  Fingerprint,
  Server,
  Sun,
  Moon,
  Lock,
  Smartphone,
  ExternalLink,
  Laptop,
} from 'lucide-react';
import { HarnessClusterConfig, SecurityConfig, ThemeMode, UserAccount } from '../../types';
import { LatchLogo } from '../LatchLogo';

interface AccountSettingsViewProps {
  userAccount: UserAccount;
  onUpdateAccount: (account: Partial<UserAccount>) => void;
  securityConfig: SecurityConfig;
  onUpdateSecurity: (cfg: Partial<SecurityConfig>) => void;
  clusterConfig: HarnessClusterConfig;
  onUpdateCluster: (cfg: Partial<HarnessClusterConfig>) => void;
  theme: ThemeMode;
  onThemeToggle: () => void;
  onTriggerBiometricTest: () => void;
  onClose?: () => void;
}

export const AccountSettingsView: React.FC<AccountSettingsViewProps> = ({
  userAccount,
  onUpdateAccount,
  securityConfig,
  onUpdateSecurity,
  clusterConfig,
  onUpdateCluster,
  theme,
  onThemeToggle,
  onTriggerBiometricTest,
  onClose,
}) => {
  const [activeSection, setActiveSection] = useState<'profile' | 'security' | 'cluster'>('profile');
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(userAccount.name);
  const [email, setEmail] = useState(userAccount.email);
  const [org, setOrg] = useState(userAccount.organization);

  const [customEndpoint, setCustomEndpoint] = useState(clusterConfig.endpoint);
  const [customKey, setCustomKey] = useState(clusterConfig.apiKey);
  const [savedCluster, setSavedCluster] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateAccount({ name, email, organization: org });
    setIsEditing(false);
  };

  const handleSaveCluster = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCluster({ endpoint: customEndpoint, apiKey: customKey, isDemoMode: false, authMode: customKey ? 'operator' : 'demo' });
    setSavedCluster(true);
    setTimeout(() => setSavedCluster(false), 2000);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4 text-slate-100 pb-24">
      {/* Top Navigation Bar with Back Button */}
      {onClose && (
        <div className="flex items-center justify-between pb-1">
          <button
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-slate-300 hover:text-white hover:border-slate-700 transition cursor-pointer active:scale-95"
          >
            <span>← Back to Dashboard</span>
          </button>
          <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
            Latch Enterprise
          </span>
        </div>
      )}

      {/* Header Profile Card */}
      <div className="p-4 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 shadow-xl relative overflow-hidden">
        {/* Glow accent */}
        <div className="absolute top-0 right-0 w-28 h-28 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="flex items-center gap-3.5 mb-3">
          {/* Avatar with pixel logo accent */}
          <div className="relative">
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 p-0.5 shadow-md shadow-emerald-500/20">
              <div className="w-full h-full rounded-[14px] bg-slate-950 flex items-center justify-center font-bold text-emerald-400 text-lg font-mono">
                {userAccount.name.split(' ').map(n => n[0]).join('')}
              </div>
            </div>
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-slate-950 border-2 border-slate-900 flex items-center justify-center">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="font-bold text-base text-white truncate font-display">
                {userAccount.name}
              </h2>
            </div>
            <p className="text-xs text-slate-400 font-mono truncate">{userAccount.email}</p>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-[9px] font-bold">
                {userAccount.plan}
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                {userAccount.organization}
              </span>
            </div>
          </div>
        </div>

        {/* Section Tabs inside Account */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-950/80 border border-slate-800/80 text-xs">
          <button
            onClick={() => setActiveSection('profile')}
            className={`py-1.5 rounded-xl font-medium transition cursor-pointer ${
              activeSection === 'profile'
                ? 'bg-slate-800 text-white font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Profile
          </button>
          <button
            onClick={() => setActiveSection('security')}
            className={`py-1.5 rounded-xl font-medium transition cursor-pointer ${
              activeSection === 'security'
                ? 'bg-slate-800 text-white font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Biometrics
          </button>
          <button
            onClick={() => setActiveSection('cluster')}
            className={`py-1.5 rounded-xl font-medium transition cursor-pointer ${
              activeSection === 'cluster'
                ? 'bg-slate-800 text-white font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Cluster
          </button>
        </div>
      </div>

      {/* SECTION 1: PROFILE & PREFERENCES */}
      {activeSection === 'profile' && (
        <div className="space-y-3.5 animate-in fade-in duration-150">
          <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-xs text-white uppercase tracking-wider font-mono">
                User Details
              </h3>
              <button
                onClick={() => setIsEditing(!isEditing)}
                className="text-xs text-cyan-400 font-mono hover:text-cyan-300 font-medium cursor-pointer"
              >
                {isEditing ? 'Cancel' : 'Edit Info'}
              </button>
            </div>

            {isEditing ? (
              <form onSubmit={handleSaveProfile} className="space-y-2.5 text-xs">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Full Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Organization</label>
                  <input
                    type="text"
                    value={org}
                    onChange={e => setOrg(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition cursor-pointer"
                >
                  Save Profile Changes
                </button>
              </form>
            ) : (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-800/80">
                  <span className="text-slate-400">Role</span>
                  <span className="font-mono text-slate-200">{userAccount.role}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800/80">
                  <span className="text-slate-400">Organization</span>
                  <span className="font-mono text-slate-200">{userAccount.organization}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800/80">
                  <span className="text-slate-400">Active Mobile Sessions</span>
                  <span className="font-mono text-emerald-400">{userAccount.activeSessions} Online</span>
                </div>
              </div>
            )}
          </div>

          {/* Theme & Display Options */}
          <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800 space-y-3">
            <h3 className="font-bold text-xs text-white uppercase tracking-wider font-mono">
              Appearance
            </h3>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {theme === 'dark' ? (
                  <Moon className="w-4 h-4 text-cyan-400" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-400" />
                )}
                <div>
                  <p className="text-xs font-semibold text-slate-200">Theme Mode</p>
                  <p className="text-[10px] text-slate-400">OLED Dark / Enterprise Light</p>
                </div>
              </div>
              <button
                onClick={onThemeToggle}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold cursor-pointer border border-slate-700"
              >
                {theme === 'dark' ? 'Dark' : 'Light'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: BIOMETRIC SECURITY */}
      {activeSection === 'security' && (
        <div className="space-y-3.5 animate-in fade-in duration-150">
          <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <Fingerprint className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-xs text-white">Biometric Vault</h3>
                  <p className="text-[10px] text-slate-400 font-mono">FIDO2 / WebAuthn Hardware</p>
                </div>
              </div>
              <button
                onClick={onTriggerBiometricTest}
                className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-750 text-emerald-400 text-xs font-semibold font-mono border border-slate-700 transition cursor-pointer"
              >
                Test Sensor
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div>
                <p className="font-medium text-xs text-slate-200">Biometrics Enabled</p>
                <p className="text-[10px] text-slate-400">Face ID, Fingerprint, or Passkey</p>
              </div>
              <input
                type="checkbox"
                checked={securityConfig.biometricsEnabled}
                onChange={e => onUpdateSecurity({ biometricsEnabled: e.target.checked })}
                className="w-5 h-5 accent-emerald-500 rounded cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between border-t border-slate-800/80 pt-2.5">
              <div>
                <p className="font-medium text-xs text-slate-200">Critical Approval Biometrics</p>
                <p className="text-[10px] text-slate-400">Mandate biometric sign-off for P0 gates</p>
              </div>
              <input
                type="checkbox"
                checked={securityConfig.requireOnCriticalApproval}
                onChange={e => onUpdateSecurity({ requireOnCriticalApproval: e.target.checked })}
                className="w-5 h-5 accent-emerald-500 rounded cursor-pointer"
              />
            </div>

            <div className="border-t border-slate-800/80 pt-2.5">
              <label className="text-[11px] font-medium text-slate-400 block mb-1.5">
                Hardware Profile
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['fingerprint', 'face', 'passkey'] as const).map(type => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => onUpdateSecurity({ biometricType: type })}
                    className={`py-1.5 rounded-xl border text-[11px] font-medium capitalize transition cursor-pointer ${
                      securityConfig.biometricType === type
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-semibold'
                        : 'bg-slate-800 border-slate-750 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: CLUSTER SETTINGS */}
      {activeSection === 'cluster' && (
        <div className="space-y-3.5 animate-in fade-in duration-150">
          {/* Session: who the app is attached as. The app always opens in;
              operator sign-in is an explicit choice here, never a boot gate. */}
          <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-xs text-white">Session</h3>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                  {clusterConfig.isDemoMode ? 'Local mode — this device' : 'Signed in as operator'}
                </p>
              </div>
              {clusterConfig.isDemoMode ? (
                <button
                  type="button"
                  onClick={() => onUpdateCluster({ isDemoMode: false, authMode: 'signin' })}
                  className="px-3 py-1.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/20 text-xs font-mono font-medium transition cursor-pointer"
                >
                  Sign in as operator
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onUpdateCluster({ apiKey: '', isDemoMode: true, authMode: 'demo' })}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 hover:bg-rose-500/20 text-xs font-mono font-medium transition cursor-pointer"
                >
                  Sign out
                </button>
              )}
            </div>
          </div>
          <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center">
                  <Server className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-xs text-white">Latch Gateway</h3>
                  <p className="text-[10px] text-slate-400 font-mono">
                    {clusterConfig.isDemoMode ? 'latch.xlaunch.work' : 'Enterprise Endpoint'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const next = !clusterConfig.isDemoMode;
                  onUpdateCluster({
                    isDemoMode: next,
                    endpoint: next ? customEndpoint || 'https://latch.gridframes.app/api/v1' : customEndpoint,
                  });
                }}
                className={`px-2.5 py-1 rounded-xl text-xs font-mono font-medium transition cursor-pointer ${
                  clusterConfig.isDemoMode
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300 border border-slate-750'
                }`}
              >
                {clusterConfig.isDemoMode ? 'Demo Cluster' : 'Custom'}
              </button>
            </div>

            <form onSubmit={handleSaveCluster} className="space-y-2.5 text-xs">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">API Endpoint URL</label>
                <input
                  type="text"
                  value={customEndpoint}
                  onChange={e => setCustomEndpoint(e.target.value)}
                  disabled={clusterConfig.isDemoMode}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 font-mono text-xs text-white disabled:opacity-50"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Bearer API Token</label>
                <input
                  type="password"
                  value={customKey}
                  onChange={e => setCustomKey(e.target.value)}
                  disabled={clusterConfig.isDemoMode}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 font-mono text-xs text-white disabled:opacity-50"
                />
              </div>

              {!clusterConfig.isDemoMode && (
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {savedCluster ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Cluster Config Saved</span>
                    </>
                  ) : (
                    <span>Save Endpoint</span>
                  )}
                </button>
              )}
            </form>

            <div className="pt-1 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>Nodes: {clusterConfig.activeNodes}</span>
              <span className="text-emerald-400">Ping: {clusterConfig.lastPingMs}ms</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
