const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Ensure Metro resolves packages directly from project node_modules
config.resolver.nodeModulesPaths = [
  path.resolve(__dirname, 'node_modules'),
];

// Exclude nested sub-projects, native builds, and large data/report directories from Metro crawler & resolver
const defaultBlockList = Array.isArray(config.resolver.blockList)
  ? config.resolver.blockList
  : (config.resolver.blockList ? [config.resolver.blockList] : []);

const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const excludedDirs = [
  'Womup Admin',
  'Womup Rider',
  'Womup Store',
  'Womup Vendor',
  'Womup Admin.zip',
  'backend',
  'android',
  'ios',
  'dist',
  'docs',
  'scripts',
  'release-apks',
  'app-store-assets',
  'play-store-assets',
  'JSON DATA COMPARE',
  'SQLDATA INTO JSON',
  'womup_02_12_2026_json',
  'Z website womup',
  'Z website womup ',
];

config.resolver.blockList = [
  ...defaultBlockList,
  ...excludedDirs.map((dir) => new RegExp('^' + escapeRegExp(path.resolve(__dirname, dir)) + '([/\\\\].*)?$')),
  // Ignore Finder/iCloud duplicate conflict folders inside node_modules (e.g. "test 2", "lib 2")
  new RegExp('^' + escapeRegExp(path.resolve(__dirname, 'node_modules')) + '[/\\\\].* 2([/\\\\].*)?$'),
];

module.exports = config;
