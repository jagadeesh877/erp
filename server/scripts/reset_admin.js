/**
 * Reset admin credentials
 * Usage: node scripts/reset_admin.js
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
    const newUsername = 'admin';
    const newPassword = 'admin123';

    const hashed = await bcrypt.hash(newPassword, 10);

    // Try to find existing admin user
    const existing = await prisma.user.findFirst({ where: { role: 'ADMIN' } });

    if (existing) {
        const updated = await prisma.user.update({
            where: { id: existing.id },
            data: {
                username: newUsername,
                password: hashed,
                forcePasswordChange: false,
            },
        });
        console.log(`✅ Admin credentials reset successfully!`);
        console.log(`   Username: ${updated.username}`);
        console.log(`   Password: admin123`);
        console.log(`   Role:     ${updated.role}`);
    } else {
        // Create new admin user if none exists
        const created = await prisma.user.create({
            data: {
                username: newUsername,
                password: hashed,
                role: 'ADMIN',
                fullName: 'Administrator',
                forcePasswordChange: false,
            },
        });
        console.log(`✅ Admin user created successfully!`);
        console.log(`   Username: ${created.username}`);
        console.log(`   Password: admin123`);
        console.log(`   Role:     ${created.role}`);
    }
}

main()
    .catch(e => { console.error('❌ Error:', e.message); process.exit(1); })
    .finally(() => prisma.$disconnect());
