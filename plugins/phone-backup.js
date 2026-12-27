const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs'), path = require('path');
/** What Android copies to the owner's Google account and to a new phone.
 *  expo-secure-store's own rules name only the settings folder, which leaves every workout out. Here everything goes along, except the sign-in key,
 *  which cannot be read on another phone, and map files and the app's own daily copies, which are large: past 25 MB Android skips the whole backup. */
const NO = [['sharedpref', 'SecureStore'], ['file', 'maps/'], ['file', 'copies/'], ['file', 'mbgl-offline.db'], ['file', 'mbgl-offline.db-journal'], ['file', 'mbgl-offline.db-wal'], ['file', 'mbgl-offline.db-shm']].map(([d, p]) => `<exclude domain="${d}" path="${p}"/>`).join('\n    ');
const OLD = `<?xml version="1.0" encoding="utf-8"?>\n<full-backup-content>\n    ${NO}\n</full-backup-content>\n`, NEW = `<?xml version="1.0" encoding="utf-8"?>\n<data-extraction-rules>\n  <cloud-backup>\n    ${NO}\n  </cloud-backup>\n  <device-transfer>\n    ${NO}\n  </device-transfer>\n</data-extraction-rules>\n`;
module.exports = config => withDangerousMod(withAndroidManifest(config, c => {
  Object.assign(c.modResults.manifest.application[0].$, { 'android:allowBackup': 'true', 'android:fullBackupContent': '@xml/halfset_backup', 'android:dataExtractionRules': '@xml/halfset_backup_rules' }); return c;
}), ['android', c => { const d = path.join(c.modRequest.platformProjectRoot, 'app/src/main/res/xml'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'halfset_backup.xml'), OLD); fs.writeFileSync(path.join(d, 'halfset_backup_rules.xml'), NEW); return c; }]);
