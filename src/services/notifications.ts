import { PushNotificationItem } from '../types';
import { StorageService } from './storage';

export class NotificationService {
  // Web Audio chime generator
  private static playAudioChime(severity: PushNotificationItem['severity'] = 'info') {
    try {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;
      if (severity === 'critical') {
        // High alert double beep
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.setValueAtTime(660, now + 0.1);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (severity === 'success') {
        // Pleasant rising chord
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.12); // E5
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.24); // G5
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
      } else {
        // Subtle ping
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, now);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      }
    } catch {
      // Audio autoplay policy or unavailable
    }
  }

  // Device vibration
  private static triggerVibration(severity: PushNotificationItem['severity']) {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        if (severity === 'critical') {
          navigator.vibrate([150, 80, 150, 80, 250]);
        } else {
          navigator.vibrate([80]);
        }
      } catch {
        // Ignore vibration restrictions
      }
    }
  }

  static async requestPermission(): Promise<NotificationPermission> {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'denied';
    }
    try {
      const permission = await Notification.requestPermission();
      return permission;
    } catch {
      return 'denied';
    }
  }

  static getPermissionStatus(): NotificationPermission {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'denied';
    }
    return Notification.permission;
  }

  static async sendPush(
    title: string,
    body: string,
    severity: PushNotificationItem['severity'] = 'info',
    options?: {
      taskId?: string;
      requiresBiometric?: boolean;
    }
  ): Promise<PushNotificationItem> {
    const item: PushNotificationItem = {
      id: 'notif-' + Date.now(),
      title,
      body,
      timestamp: 'Just now',
      severity,
      taskId: options?.taskId,
      requiresBiometric: options?.requiresBiometric,
      isRead: false,
    };

    // Store in internal history
    const existing = StorageService.getNotifications();
    StorageService.saveNotifications([item, ...existing.slice(0, 49)]);

    // Sound and vibration
    this.playAudioChime(severity);
    this.triggerVibration(severity);

    // Browser Web Push notification if allowed
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body,
          icon: '/icon.svg',
          badge: '/pwa-192x192.png',
          tag: options?.taskId || 'xlaunch_general',
        });
      } catch {
        // Notification constructor may fail inside some sandboxes, fallback safely
      }
    }

    return item;
  }
}
