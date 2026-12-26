const { withGradleProperties } = require('expo/config-plugins');
/** The Android code shrinker removed parts that are only started by name: first the screenshot reader, then the 3D view, which crashed the app.
 *  It saves a few megabytes and its mistakes only show on a real phone, so it stays off. */
module.exports = config => withGradleProperties(config, c => {
  for (const key of ['android.enableMinifyInReleaseBuilds', 'android.enableShrinkResourcesInReleaseBuilds']) { c.modResults = c.modResults.filter(x => x.key !== key); c.modResults.push({ type: 'property', key, value: 'false' }); }
  return c;
});
