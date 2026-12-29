import 'dotenv/config';
import bcrypt from 'bcryptjs';
import prisma from './db.config';

const seedSuperAdmin = async () => {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME;

  if (!adminEmail || !adminPassword || !adminName) {
    throw new Error(
      'ADMIN_EMAIL, ADMIN_PASSWORD, and ADMIN_NAME must be set in the environment',
    );
  }

  const hashedPassword = await bcrypt.hash(adminPassword, 10);

  await prisma.administrator.upsert({
    where: { email: adminEmail },
    update: { name: adminName, password: hashedPassword, is_active: true },
    create: {
      name: adminName,
      email: adminEmail,
      password: hashedPassword,
      is_active: true,
    },
  });

  process.stdout.write('Super admin seeded successfully.\n');
};

const run = async () => {
  const command = process.argv[2];

  if (command !== 'seed-super-admin') {
    process.stdout.write(
      'Usage: tsx src/db/seedSuperAdmin.ts seed-super-admin\n',
    );
    return;
  }

  await seedSuperAdmin();
};

run()
  .catch((error) => {
    process.stderr.write(`Seed process failed: ${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
