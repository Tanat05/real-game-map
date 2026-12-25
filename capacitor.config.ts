/**
 * Capacitor configuration for packaging CraftNavi as a native iOS / Android app.
 * Run:
 *   npm install @capacitor/core @capacitor/cli @capacitor/geolocation
 *   npx cap add android
 *   npx cap add ios
 *   npm run build && npx cap sync
 */
const config = {
  appId: 'kr.craftnavi.app',
  appName: 'CraftNavi',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    Geolocation: {
      permissions: ['location', 'coarseLocation'],
    },
  },
};

export default config;
