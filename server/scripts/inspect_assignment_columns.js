const sqlite3 = require('sqlite3').verbose();
const backupPath = 'c:/Users/JAGADEESH/OneDrive/Desktop/erp/CollegeErp/server/src/prisma/backups/dev (3).db';
const db = new sqlite3.Database(backupPath);
db.all("PRAGMA table_info(FacultyAssignment)", (err, rows) => {
    if (err) console.error(err);
    else console.log('Columns:', rows.map(r => r.name).join(', '));
    db.close();
});
