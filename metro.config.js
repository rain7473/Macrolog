const { createHash } = require('node:crypto');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);
// Expo inlines public values at transform time. Never reuse a local-only bundle for a cloud build.
const firebase = [
  process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST,
];
config.cacheVersion += '-' + createHash('sha256').update(JSON.stringify(firebase)).digest('hex');
module.exports = withNativeWind(config, { input: './global.css' });
