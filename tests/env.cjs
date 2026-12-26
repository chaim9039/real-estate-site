// הגדרות משותפות לבדיקות. הכול רץ מקומית, בלי גישה לאתר החי
const path = require('path'), fs = require('fs'), os = require('os'), { spawnSync } = require('child_process');
const cf = path.join(__dirname, '..', 'cloudflare');
const W = path.join(__dirname, '..', 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const tmp = process.env.TEST_TMP || fs.mkdtempSync(path.join(os.tmpdir(), 'site-test-'));
// בלי הדומיין, כי wrangler dev מתחזה אליו ואז בדיקות הכתובת נכשלות
const siteConfig = path.join(cf, 'wrangler.test.jsonc');
fs.writeFileSync(siteConfig, fs.readFileSync(path.join(cf, 'wrangler.site.jsonc'), 'utf8').replace(/^\s*"routes":.*\n/m, ''));
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', CI: '1', XDG_CONFIG_HOME: path.join(tmp, 'config'), WRANGLER_LOG_PATH: path.join(tmp, 'logs') };
const kill = k => process.platform === 'win32' ? spawnSync('taskkill', ['/T', '/F', '/PID', String(k.pid)]) : k.kill();
module.exports = { cf, W, tmp, env, siteConfig, kill };
