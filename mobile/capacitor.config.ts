import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ahacitas.app',
  appName: 'AHA Citas',
  webDir: 'www',
  android: {
    allowMixedContent: false
  }
};

export default config;
