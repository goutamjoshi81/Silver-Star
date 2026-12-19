let permissionRequested = false;

export async function requestAppNotificationPermission(): Promise<void> {
  if (permissionRequested) return;
  permissionRequested = true;
  try {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        await Notification.requestPermission().catch(() => {});
      }
    }
  } catch {
    // Ignore gracefully
  }
}

export async function triggerDeviceAppNotification(title: string, body: string): Promise<void> {
  try {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(title || 'Silver Star Alert', {
        body: body || '',
        icon: '/silverstar-icon-1024.png',
      });
    }
  } catch {
    // Ignore gracefully
  }
}
