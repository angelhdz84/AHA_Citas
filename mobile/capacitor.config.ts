import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ahacitas.app',
  appName: 'AHA Citas',
  webDir: 'www',
  android: {
    allowMixedContent: false
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_sample',
      iconColor: '#6A2C55',
      presentationOptions: ['banner', 'list', 'sound']
    }
  }
};

export default config;
