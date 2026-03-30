const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Seeding new subjects...');

  const subjects = [
    {
      code: 'EC3351',
      name: 'Digital Electronics',
      shortName: 'DE',
      department: 'ECE',
      semester: 3,
      credits: 3,
      type: 'DEPARTMENT',
      subjectCategory: 'THEORY',
      theoryCredit: 3,
      labCredit: 0,
    },
    {
      code: 'EC3361',
      name: 'Electronic Devices and Circuits Lab',
      shortName: 'EDC LAB',
      department: 'ECE',
      semester: 3,
      credits: 2,
      type: 'DEPARTMENT',
      subjectCategory: 'LAB',
      theoryCredit: 0,
      labCredit: 2,
    },
    {
      code: 'CS3391',
      name: 'Object Oriented Programming',
      shortName: 'OOP',
      department: 'ECE',
      semester: 3,
      credits: 4,
      type: 'DEPARTMENT',
      subjectCategory: 'INTEGRATED',
      theoryCredit: 3,
      labCredit: 1,
    }
  ];

  try {
    for (const sub of subjects) {
      await prisma.subject.upsert({
        where: { code: sub.code },
        update: sub,
        create: sub,
      });
      console.log(`Upserted subject: ${sub.name} (${sub.code})`);
    }
    console.log('Successfully seeded all subjects.');
  } catch (error) {
    console.error('Error seeding subjects:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
