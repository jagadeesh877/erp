const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.join(__dirname, 'src/prisma/dev.db');
const sqliteDb = new sqlite3.Database(dbPath);
sqliteDb.all("SELECT name FROM sqlite_master WHERE type='table'", [], (err, rows) => {
    if (err) console.error(err);
    else {
        console.log('Tables found:');
        rows.forEach(r => console.log(r.name));
    }
    sqliteDb.close();
});
