const { withProjectBuildGradle } = require('@expo/config-plugins');

/**
 * Pins Firebase Android BoM to 34.19.0 across all subprojects for compatibility
 * with React Native 0.86 / Kotlin 2.1.20 (BoM 35.x requires Kotlin 2.4+ metadata).
 * Uses resolutionStrategy.eachDependency because @react-native-firebase/*
 * subprojects overwrite project.ext['react-native'] with BoM 35.2.0.
 */
function withFirebaseBom(config) {
  return withProjectBuildGradle(config, (cfg) => {
    const contents = cfg.modResults.contents;
    if (!contents.includes("details.useVersion '34.19.0'")) {
      const snippet = `
allprojects {
  configurations.all {
    resolutionStrategy.eachDependency { details ->
      if (details.requested.group == 'com.google.firebase' && details.requested.name == 'firebase-bom') {
        details.useVersion '34.19.0'
        details.because 'Expo SDK 57 / RN 0.86 uses Kotlin 2.1.20; Firebase BoM 35.x requires Kotlin 2.4+'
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
