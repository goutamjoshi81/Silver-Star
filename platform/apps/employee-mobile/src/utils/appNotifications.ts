import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

let permissionRequested = false;

export async function requestAppNotificationPermission(): Promise<void> {
  if (permissionRequested) return;
  permissionRequested = true;
  try {
    if (Capacitor.isNativePlatform()) {
      const check = await LocalNotifications.checkPermissions();
      if (check.display !== 'granted') {
        await LocalNotifications.requestPermissions();
      }
      if (Capacitor.getPlatform() === 'android') {
        await LocalNotifications.createChannel({
          id: 'silverstar_alerts',
          name: 'Silver Star Reminders & Alerts',
          description: 'Employee task reminders, client payment reminders, and live alerts',
          importance: 4,
          visibility: 1,
          vibration: true,
        }).catch(() => {});
      }
      return;
    }
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        await Notification.requestPermission().catch(() => {});
      }
    }
  } catch {
    // Ignore permission prompt failures gracefully
  }
}

export async function triggerDeviceAppNotification(title: string, body: string, idSeed?: string): Promise<void> {
  const safeTitle = title || 'Silver Star Alert';
  const safeBody = body || '';
  const numericId = Math.abs(
    String(idSeed || Date.now())
      .split('')
      .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7)
  ) % 2147483000 || 1001;

  try {
    if (Capacitor.isNativePlatform()) {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display === 'granted') {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: numericId,
              title: safeTitle,
              body: safeBody,
              channelId: 'silverstar_alerts',
              schedule: { at: new Date(Date.now() + 250) },
            },
          ],
        });
      }
      return;
    }
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(safeTitle, {
        body: safeBody,
        icon: '/silverstar-icon-1024.png',
      });
    }
  } catch {
    // Ignore runtime notification errors gracefully
  }
}
