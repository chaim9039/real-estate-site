// מריץ את שתי הבדיקות במקביל. צריך Microsoft Edge ו-npm run build לפני כן
const { spawn } = require('child_process'), path = require('path');
const run = f => new Promise(ok => spawn(process.execPath, [path.join(__dirname, f)], { stdio: 'inherit' }).on('exit', ok));
Promise.all(['main.cjs', 'reviews.cjs'].map(run)).then(c => process.exit(c.some(Boolean) ? 1 : 0));
