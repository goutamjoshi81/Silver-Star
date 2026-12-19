import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'net.silverstarindia.app',
  appName: 'Silver Star',
  webDir: 'dist',
  backgroundColor: '#ffffff',
  server: {
    androidScheme: 'http',
    cleartext: true,
  },
  ios: {
    backgroundColor: '#ffffff',
    contentInset: 'never',
    scrollEnabled: false,
  },
  plugins: {
    Geolocation: {},
    Camera: {},
  },
};

export default config;

