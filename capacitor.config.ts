import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.xingya.kidslearning',
  appName: 'LilGoat',
  webDir: 'dist',
  // Matches the app background, so there is no white flash while the game loads.
  backgroundColor: '#12082B',
  plugins: {
    SystemBars: { hidden: true },
  },
}

export default config