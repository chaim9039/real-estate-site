// יוצר dist/seed.sql עם התוכן ההתחלתי. ברירת המחדל: source/data.json. לא דורס תוכן שכבר קיים במסד.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const D = JSON.parse(fs.readFileSync(process.argv[2] || path.join(here, '..', 'source', 'data.json'), 'utf8'));
const q = s => `'${s.replace(/'/g, "''")}'`;
fs.writeFileSync(path.join(here, 'dist', 'seed.sql'), `INSERT INTO content (json, by, at) SELECT ${q(JSON.stringify(D))}, 'seed', ${q(new Date().toISOString())} WHERE NOT EXISTS (SELECT 1 FROM content);\n`);
console.log('dist/seed.sql');
