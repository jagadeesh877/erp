const sqlite3 = require('sqlite3').verbose();
const backupPath = 'c:/Users/JAGADEESH/OneDrive/Desktop/erp/CollegeErp/server/src/prisma/backups/dev (3).db';
const db = new sqlite3.Database(backupPath);
db.all("SELECT role, COUNT(*) as count FROM User GROUP BY role", (err, rows) => {
    if (err) console.error(err);
    else console.log('Roles:', rows);
    db.close();
});
