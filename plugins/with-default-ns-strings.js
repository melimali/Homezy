// Lint (MissingDefaultResource) release derlemesini düşürüyor: locales/*.json
// Android'e values-b+xx/strings.xml olarak yazılıyor ama varsayılan values/ içinde yok.
const { withStringsXml } = require('expo/config-plugins');
const KEYS = [
  'NSCameraUsageDescription',
  'NSPhotoLibraryUsageDescription',
  'NSLocationWhenInUseUsageDescription',
  'NSUserTrackingUsageDescription',
];
module.exports = (config) =>
  withStringsXml(config, (cfg) => {
    const en = require('../locales/en.json');
    const res = cfg.modResults.resources;
    res.string = res.string || [];
    for (const k of KEYS) {
      if (en[k] && !res.string.some((s) => s.$.name === k)) {
        res.string.push({ $: { name: k }, _: en[k] });
      }
    }
    return cfg;
  });
