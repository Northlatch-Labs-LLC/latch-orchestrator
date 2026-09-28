import React, { useState, useEffect } from 'react';
import { Fingerprint, Scan, ShieldCheck, KeyRound, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { BiometricService } from '../services/biometrics';
import { SecurityConfig } from '../types';

interface BiometricModalProps {
  isOpen: boolean;
  title?: string;
  reason?: string;
  onSuccess: () => void;
  onCancel?: () => void;
  isDismissable?: boolean;
  securityConfig: SecurityConfig;
}

export const BiometricModal: React.FC<BiometricModalProps> = ({
  isOpen,
  title = 'Biometric Authorization Required',
  reason = 'Authenticate with device biometrics to authorize this enterprise orchestration action.',
  onSuccess,
  onCancel,
  isDismissable = true,
  securityConfig,
}) => {
  const [scanning, setScanning] = useState(false);
  const [authSuccess, setAuthSuccess] = useState(false);
  const [showPinFallback, setShowPinFallback] = useState(false);
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setAuthSuccess(false);
      setErrorMsg('');
      setPin('');
      setShowPinFallback(false);
      // Auto trigger scan on open
      handleBiometricScan();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleBiometricScan = async () => {
    setScanning(true);
    setErrorMsg('');

    try {
      // Small simulated biometric delay for natural feel
      await new Promise(resolve => setTimeout(resolve, 800));
      const res = await BiometricService.authenticate(reason);

      if (res.success) {
        setAuthSuccess(true);
        setScanning(false);
        setTimeout(() => {
          onSuccess();
        }, 500);
      } else {
        setScanning(false);
        setErrorMsg('Biometric verification failed. Please try again or use PIN.');
      }
    } catch {
      setScanning(false);
      setErrorMsg('Biometric sensor unavailable. Please use PIN.');
    }
  };

  const handlePinSubmit = () => {
    if (BiometricService.verifyPin(pin)) {
      setAuthSuccess(true);
      setTimeout(() => {
        onSuccess();
      }, 400);
    } else {
      setErrorMsg('Invalid PIN. Default PIN is 1234.');
      setPin('');
    }
  };

  const handlePinKey = (num: string) => {
    if (pin.length < 4) {
      const next = pin + num;
      setPin(next);
      if (next.length === 4) {
        if (BiometricService.verifyPin(next)) {
          setAuthSuccess(true);
          setTimeout(() => {
            onSuccess();
          }, 400);
        } else {
          setErrorMsg('Invalid PIN. (Default: 1234)');
          setTimeout(() => setPin(''), 600);
        }
      }
    }
  };

  const handleDeletePin = () => {
    setPin(prev => prev.slice(0, -1));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl p-6 text-slate-100 flex flex-col items-center text-center relative overflow-hidden">
        {/* Subtle decorative security grid background */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#10B981_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

        {/* Enterprise FIPS Compliance Badge */}
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-slate-700/80 text-[11px] font-mono text-emerald-400 mb-4">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>FIPS 140-3 Hardware Enclave</span>
        </div>

        <h3 className="text-lg font-bold tracking-tight text-white mb-1">{title}</h3>
        <p className="text-xs text-slate-400 mb-6 px-2 leading-relaxed">{reason}</p>

        {authSuccess ? (
          <div className="py-8 flex flex-col items-center animate-in zoom-in-95 duration-200">
            <div className="w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-500 flex items-center justify-center text-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.3)]">
              <CheckCircle2 className="w-10 h-10 animate-pulse" />
            </div>
            <p className="mt-4 font-semibold text-emerald-400 text-sm">Authenticated Successfully</p>
          </div>
        ) : !showPinFallback ? (
          /* Biometric Touch / Face Scanner View */
          <div className="flex flex-col items-center w-full">
            <button
              onClick={handleBiometricScan}
              disabled={scanning}
              className="relative w-28 h-28 rounded-3xl bg-slate-800/80 border-2 border-slate-700 hover:border-emerald-500 flex items-center justify-center transition-all cursor-pointer group mb-4 active:scale-95"
            >
              {/* Pulsing radar ring */}
              {scanning && (
                <>
                  <div className="absolute inset-0 rounded-3xl border-2 border-emerald-500 biometric-ring pointer-events-none" />
                  <div className="absolute inset-0 rounded-3xl border border-cyan-400 biometric-ring [animation-delay:0.5s] pointer-events-none" />
                </>
              )}

              {securityConfig.biometricType === 'face' ? (
                <Scan
                  className={`w-12 h-12 transition-colors ${
                    scanning ? 'text-cyan-400 animate-pulse' : 'text-slate-300 group-hover:text-emerald-400'
                  }`}
                />
              ) : (
                <Fingerprint
                  className={`w-12 h-12 transition-colors ${
                    scanning ? 'text-emerald-400 animate-pulse' : 'text-slate-300 group-hover:text-emerald-400'
                  }`}
                />
              )}
            </button>

            <p className="text-xs font-medium text-slate-300 mb-1">
              {scanning
                ? 'Verifying Biometric Signature...'
                : `Tap sensor to use ${securityConfig.biometricType === 'face' ? 'Face ID' : 'Touch ID / Fingerprint'}`}
            </p>
            <p className="text-[11px] text-slate-500 font-mono">
              WebAuthn FIDO2 Public Key Challenge
            </p>

            {errorMsg && (
              <div className="mt-3 flex items-center gap-1.5 text-xs text-rose-400">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-slate-800 w-full flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setShowPinFallback(true);
                  setErrorMsg('');
                }}
                className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition py-2 px-3 rounded-lg hover:bg-slate-800"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Use PIN Fallback</span>
              </button>

              {isDismissable && onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="text-xs text-slate-500 hover:text-slate-300 py-2 px-3"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        ) : (
          /* PIN Fallback View */
          <div className="w-full flex flex-col items-center">
            {/* PIN Dots indicator */}
            <div className="flex gap-4 mb-6">
              {[0, 1, 2, 3].map(i => (
                <div
                  key={i}
                  className={`w-3.5 h-3.5 rounded-full border-2 transition-all ${
                    i < pin.length
                      ? 'bg-emerald-400 border-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                      : 'border-slate-700 bg-slate-800'
                  }`}
                />
              ))}
            </div>

            {errorMsg && (
              <p className="text-xs text-rose-400 mb-3">{errorMsg}</p>
            )}

            {/* Custom Mobile Keypad */}
            <div className="grid grid-cols-3 gap-2 w-full max-w-[240px] mb-4">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handlePinKey(num)}
                  className="h-12 rounded-2xl bg-slate-800/80 hover:bg-slate-750 active:bg-emerald-500/20 active:text-emerald-400 text-lg font-semibold text-slate-200 transition-all cursor-pointer"
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowPinFallback(false)}
                className="h-12 rounded-2xl text-xs text-slate-400 hover:text-white flex items-center justify-center"
              >
                Bio
              </button>
              <button
                type="button"
                onClick={() => handlePinKey('0')}
                className="h-12 rounded-2xl bg-slate-800/80 hover:bg-slate-750 text-lg font-semibold text-slate-200 flex items-center justify-center"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleDeletePin}
                className="h-12 rounded-2xl text-xs text-slate-400 hover:text-rose-400 flex items-center justify-center"
              >
                Del
              </button>
            </div>

            <p className="text-[11px] text-slate-500 font-mono mb-2">Default PIN: 1234</p>

            {isDismissable && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="text-xs text-slate-500 hover:text-slate-300 py-1"
              >
                Cancel
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
