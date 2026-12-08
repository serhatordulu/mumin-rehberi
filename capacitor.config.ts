
import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mumin.rehberi',
  appName: 'Mümin Rehberi',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_mumin',
      iconColor: '#10b981'
    }
  }
};

export default config;
