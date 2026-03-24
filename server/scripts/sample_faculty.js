const sqlite3 = require('sqlite3').verbose();
const backupPath = 'c:/Users/JAGADEESH/OneDrive/Desktop/erp/CollegeErp/server/src/prisma/backups/dev (3).db';
const db = new sqlite3.Database(backupPath);
db.all("SELECT username, fullName, role FROM User WHERE role='FACULTY' LIMIT 5", (err, rows) => {
    if (err) console.error(err);
    else console.log('Sample Faculty:', rows);
    db.close();
});
