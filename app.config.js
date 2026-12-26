/** The website serves the web app from a folder (WEB_BASE=/app). Every other build ignores this file. */
module.exports = ({ config }) => (process.env.WEB_BASE ? { ...config, experiments: { ...config.experiments, baseUrl: process.env.WEB_BASE } } : config);
