const { withProjectBuildGradle } = require('@expo/config-plugins');

/**
 * Pins Firebase Android BoM to 34.19.0 for compatibility with
 * React Native 0.86 / Kotlin 2.1.20 (BoM 35.x requires Kotlin 2.4+ metadata).
 */
function withFirebaseBom(config) {
  return withProjectBuildGradle(config, (cfg) => {
    const contents = cfg.modResults.contents;
    if (!contents.includes("bom: '34.19.0'") && !contents.includes('bom: "34.19.0"')) {
      const snippet = `
project.ext {
  set('react-native', [
    versions: [
      firebase: [
        bom: '34.19.0',
      ],
    ],
  ])
}
`;
      cfg.modResults.contents = contents + snippet;
    }
    return cfg;
  });
}

module.exports = withFirebaseBom;
