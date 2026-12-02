const { withAndroidManifest } = require("expo/config-plugins");

// Android 16 ignore le verrouillage d'orientation sur les écrans d'au moins
// 600 dp (tablettes) pour les applications qui ciblent l'API 36. Cette
// propriété rétablit le verrouillage portrait. Elle est temporaire : Android
// l'ignorera quand l'application ciblera l'API 37.
// https://developer.android.com/about/versions/16/behavior-changes-16
const PROPERTY = "android.window.PROPERTY_COMPAT_ALLOW_RESTRICTED_RESIZABILITY";

module.exports = function withPortraitOnTablets(config) {
  return withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];

    if (application) {
      const properties = (application.property ??= []);

      if (!properties.some((p) => p.$["android:name"] === PROPERTY)) {
        properties.push({
          $: { "android:name": PROPERTY, "android:value": "true" },
        });
      }
    }

    return config;
  });
};
