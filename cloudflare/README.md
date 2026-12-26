# האתר ב-Cloudflare

שני שירותים שקוראים מאותו מסד נתונים:

- `winnett`: האתר הציבורי. קורא תוכן, סופר כניסות ומקבל ביקורות מלקוחות לתור. אין בו שום דרך לשנות תוכן שמוצג באתר.
- `winnett-admin`: הניהול. חסום לכולם עד שמחברים את Cloudflare Access.

התוכן והסטטיסטיקה נשמרים ב-D1, והקבצים שמעלים בניהול ב-KV. 200 הפרסומים האחרונים נשמרים בטבלה `content`. ביקורות שלקוחות שלחו מחכות בטבלה `reviews` עד שמאשרים ומפרסמים או מוחקים אותן בניהול.

כש-`schema.sql` משתנה, מריצים אותו שוב (שלב 4, בלי `seed.sql`) לפני שמעלים את השירותים. הוא רק מוסיף מה שחסר.

## בנייה
`node build.mjs` בונה את `dist` מתוך `source` ו-`media`. לא עורכים את `dist` ביד.

## העלאה ראשונה, מתוך התיקייה הזו
1. `npx wrangler login`, ואישור בדפדפן בחשבון של ישראל.
2. `npx wrangler d1 create winnett` ו-`npx wrangler kv namespace create MEDIA`. את שני המזהים מעתיקים לשני קובצי `wrangler.*.jsonc`.
3. `node build.mjs`, ואז `node seed.mjs <קובץ תוכן>`. לפני כן להשוות לאתר החי ב-claude.ai ולקחת ממנו את התוכן העדכני. מזהי הקבצים שם שונים, וצריך להמיר אותם לשמות שבתיקייה media.
4. `npx wrangler d1 execute winnett --remote -c wrangler.site.jsonc --file schema.sql`, ואותו דבר עם `dist/seed.sql`.
5. `npx wrangler deploy -c wrangler.admin.jsonc`, ואז להפעיל Cloudflare Access על הכתובת שלו: כניסה עם קוד למייל, רק למיילים שאושרו, חיבור לחודש.
6. למלא ב-`wrangler.admin.jsonc` את `TEAM_DOMAIN` (כולל https, בלי לוכסן בסוף), `POLICY_AUD` ו-`SITE_URL`, ולהעלות שוב.
7. למלא ב-`wrangler.site.jsonc` את `SITE_URL` ו-`ADMIN_URL`, ואז `npx wrangler deploy -c wrangler.site.jsonc`.
8. לבדוק שהניהול חסום בחלון פרטי.

`DEV_EMAIL` עוקף את הכניסה רק בכתובת localhost, לפיתוח. לא מגדירים אותו בהעלאה.
