const prisma = require('../src/lib/prisma');
const { calculateInternalMarks } = require('../src/services/markService');

async function main() {
    console.log("🔄 Recalculating Internal Marks...");

    const allMarks = await prisma.marks.findMany({
        include: { subject: true }
    });

    console.log(`Processing ${allMarks.length} records...`);

    let updatedCount = 0;

    for (const mark of allMarks) {
        try {
            const subjectType = mark.subject?.subjectCategory || 'THEORY';
            const result = calculateInternalMarks(mark, {}, subjectType);
            
            console.log(`Mark ID ${mark.id} (Subject: ${mark.subject?.code}): Old=${mark.internal}, New=${result.internal}`);

            if (Math.abs((mark.internal || 0) - result.internal) > 0.01) {
                await prisma.marks.update({
                    where: { id: mark.id },
                    data: { internal: parseFloat(result.internal) }
                });
                updatedCount++;
                console.log(`  -> Updated!`);
            }
        } catch (err) {
            console.error(`Failed to update Mark ID ${mark.id}:`, err.message);
        }
    }

    console.log(`✅ Success! Updated ${updatedCount} records with correct internal marks.`);
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
