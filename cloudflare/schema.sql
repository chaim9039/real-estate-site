-- כל פרסום הוא שורה חדשה, כך שהגרסאות הקודמות נשמרות
CREATE TABLE IF NOT EXISTS content (id INTEGER PRIMARY KEY AUTOINCREMENT, json TEXT NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL);
-- מונים בלבד: יום, סוג, מפתח, כמות. אין כאן מידע על מבקרים
CREATE TABLE IF NOT EXISTS hits (day TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, kind, key)) WITHOUT ROWID;
-- ביקורות שלקוחות שלחו ומחכות לאישור. נמחקות מכאן כשמפרסמים או מוחקים בניהול
CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, name TEXT NOT NULL, text TEXT NOT NULL, at TEXT NOT NULL);
