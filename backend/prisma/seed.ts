import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const hash = await bcrypt.hash('Admin123!', 10);
  await prisma.user.upsert({
    where: { email: 'admin@deaostudios.com' },
    update: {},
    create: {
      email: 'admin@deaostudios.com',
      password: hash,
      name: 'Admin',
      role: 'ADMIN',
    },
  });
  console.log('Seeded admin user: admin@deaostudios.com / Admin123!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
