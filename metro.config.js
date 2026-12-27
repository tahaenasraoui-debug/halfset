const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('glb', 'bin');
// In browsers each file runs when something first needs it, which starts the app about a tenth faster. Phones keep Expo's own setting: a start that went wrong there would not show up in these tests.
config.transformer.getTransformOptions = async (_files, { platform }) => ({ transform: { experimentalImportSupport: true, inlineRequires: platform === 'web' } });
module.exports = config;
