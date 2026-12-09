// Sign Google Play bundles with the upload key, when its password is set.
// scripts/build-play-bundle.sh reads the password from 1Password. APKs for
// the phone keep the debug key: a new key would need an uninstall, which
// deletes the alarms. The key itself is never in git.
const { withAppBuildGradle } = require('expo/config-plugins');

const SIGNING_CONFIG = `
        upload {
            storeFile file(System.getenv('ALARM_UPLOAD_STORE_FILE') ?: "\${System.getProperty('user.home')}/.android-keys/alarm-upload.jks")
            storePassword System.getenv('ALARM_UPLOAD_PASSWORD')
            keyAlias 'upload'
            keyPassword System.getenv('ALARM_UPLOAD_PASSWORD')
        }`;

const RELEASE_SIGNING =
  "signingConfig System.getenv('ALARM_UPLOAD_PASSWORD') ? signingConfigs.upload : signingConfigs.debug";

module.exports = function withUploadSigning(config) {
  return withAppBuildGradle(config, (config) => {
    let gradle = config.modResults.contents;
    if (gradle.includes('signingConfigs.upload')) return config;

    // Add the upload key after the debug key
    const debugKey = /(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/;
    if (!debugKey.test(gradle)) {
      throw new Error('withUploadSigning: could not find signingConfigs.debug');
    }
    gradle = gradle.replace(debugKey, `$1${SIGNING_CONFIG}`);

    // Release builds use it when the password is set
    const release = /(release\s*\{[^}]*?)signingConfig signingConfigs\.debug/;
    if (!release.test(gradle)) {
      throw new Error('withUploadSigning: could not find the release build type');
    }
    gradle = gradle.replace(release, `$1${RELEASE_SIGNING}`);

    config.modResults.contents = gradle;
    return config;
  });
};
