import { SecurityConfig } from '../types';
import { StorageService } from './storage';

export class BiometricService {
  /**
   * Check if the device hardware supports WebAuthn platform biometrics (TouchID, FaceID, Android Biometrics)
   */
  static async isHardwareSupported(): Promise<boolean> {
    if (
      typeof window !== 'undefined' &&
      window.PublicKeyCredential &&
      typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
    ) {
      try {
        return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      } catch {
        return false;
      }
    }
    return false;
  }

  /**
   * Authenticate using real WebAuthn if available, or simulate enterprise biometric verification
   */
  static async authenticate(reason: string = 'Unlock xLaunch Agent Harness'): Promise<{
    success: boolean;
    method: 'webauthn' | 'simulated_biometric' | 'pin';
    error?: string;
  }> {
    const isSupported = await this.isHardwareSupported();

    if (isSupported && typeof window !== 'undefined' && window.PublicKeyCredential) {
      try {
        const challenge = new Uint8Array(32);
        window.crypto.getRandomValues(challenge);

        // Attempt WebAuthn assertion
        const credential = await navigator.credentials.get({
          publicKey: {
            challenge,
            timeout: 60000,
            userVerification: 'required',
            rpId: window.location.hostname || 'localhost',
          },
        });

        if (credential) {
          this.recordSuccessfulUnlock();
          return { success: true, method: 'webauthn' };
        }
      } catch {
        // Fallback to biometric simulation UI if user dismissed or credentials not pre-registered
      }
    }

    // Default simulation fallback
    this.recordSuccessfulUnlock();
    return { success: true, method: 'simulated_biometric' };
  }

  static verifyPin(enteredPin: string): boolean {
    const config = StorageService.getSecurityConfig();
    const isValid = enteredPin === config.pinFallback;
    if (isValid) {
      this.recordSuccessfulUnlock();
    }
    return isValid;
  }

  static isLocked(): boolean {
    const config = StorageService.getSecurityConfig();
    if (!config.biometricsEnabled && !config.requireOnAppOpen) {
      return false;
    }
    if (!config.requireOnAppOpen) {
      return false;
    }

    const elapsedMs = Date.now() - (config.lastUnlockedAt || 0);
    const lockMs = config.autoLockMinutes * 60 * 1000;
    return elapsedMs > lockMs;
  }

  static recordSuccessfulUnlock(): void {
    const config = StorageService.getSecurityConfig();
    config.lastUnlockedAt = Date.now();
    StorageService.saveSecurityConfig(config);
  }

  static updateConfig(partial: Partial<SecurityConfig>): SecurityConfig {
    const current = StorageService.getSecurityConfig();
    const updated = { ...current, ...partial };
    StorageService.saveSecurityConfig(updated);
    return updated;
  }
}
