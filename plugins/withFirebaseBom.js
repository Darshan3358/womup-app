const { withProjectBuildGradle } = require('@expo/config-plugins');

const FIREBASE_BOM_VERSION = '34.12.0';

/**
 * Pins Firebase Android BoM to 34.12.0 across all subprojects for compatibility
 * with React Native 0.86 / Kotlin 2.1.20 (BoM 34.13.0+ ships firebase-auth
 * compiled with Kotlin 2.3.0+ metadata, and BoM 35.x requires Kotlin 2.4+).
 * Uses resolutionStrategy.eachDependency because @react-native-firebase/*
 * subprojects overwrite project.ext['react-native'] with BoM 35.2.0.
 */
function withFirebaseBom(config) {
  return withProjectBuildGradle(config, (cfg) => {
    const contents = cfg.modResults.contents;
    if (contents.includes("details.useVersion '34.19.0'")) {
      cfg.modResults.contents = contents.replace(/34\.19\.0/g, FIREBASE_BOM_VERSION);
    } else if (!contents.includes(`details.useVersion '${FIREBASE_BOM_VERSION}'`)) {
      const snippet = `
allprojects {
  configurations.all {
    resolutionStrategy.eachDependency { details ->
      if (details.requested.group == 'com.google.firebase' && details.requested.name == 'firebase-bom') {
        details.useVersion '${FIREBASE_BOM_VERSION}'
        details.because 'Expo SDK 57 / RN 0.86 uses Kotlin 2.1.20; Firebase BoM 34.13.0+ ships firebase-auth with Kotlin 2.3.0+ metadata'
      }
    }
  }
}
`;
      cfg.modResults.contents = contents + snippet;
    }
    return cfg;
  });
}

module.exports = withFirebaseBom;
