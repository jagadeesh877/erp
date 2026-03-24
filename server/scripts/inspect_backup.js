const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const backupPath = 'c:/Users/JAGADEESH/OneDrive/Desktop/erp/CollegeErp/server/src/prisma/backups/dev (3).db';
const db = new sqlite3.Database(backupPath);
db.all("SELECT name FROM sqlite_master WHERE type='table'", (err, rows) => {
    if (err) console.error(err);
    else console.log('Tables:', rows.map(r => r.name).join(', '));
    db.close();
});
