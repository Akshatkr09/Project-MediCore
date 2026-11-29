import dotenv from 'dotenv';
import { resolve } from 'node:path';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

// npm workspace scripts execute from backend/, while the shared .env lives
// at the monorepo root. Load it explicitly before PrismaClient is created.
dotenv.config({ path: resolve(process.cwd(), '../.env') });

const db = new PrismaClient();

async function main() {
  const hash = await bcrypt.hash('MediCoreDemo#2026', 12);
  const admin = await db.user.upsert({
    where: { email: 'admin@medicore.local' },
    update: {},
    create: { email: 'admin@medicore.local', name: 'Hospital Administrator', passwordHash: hash, role: 'HOSPITAL_ADMIN' },
  });
  const reception = await db.user.upsert({
    where: { email: 'reception@medicore.local' },
    update: {},
    create: { email: 'reception@medicore.local', name: 'Reception Desk', passwordHash: hash, role: 'RECEPTIONIST' },
  });
  const docUser = await db.user.upsert({
    where: { email: 'doctor@medicore.local' },
    update: {},
    create: { email: 'doctor@medicore.local', name: 'Dr. Aditi Sharma', passwordHash: hash, role: 'DOCTOR' },
  });
  const lab = await db.user.upsert({
    where: { email: 'lab@medicore.local' },
    update: {},
    create: { email: 'lab@medicore.local', name: 'Lab Technician', passwordHash: hash, role: 'LAB_TECH' },
  });
  const billing = await db.user.upsert({
    where: { email: 'billing@medicore.local' },
    update: {},
    create: { email: 'billing@medicore.local', name: 'Billing Officer', passwordHash: hash, role: 'BILLING_ADMIN' },
  });
  const dept = await db.department.upsert({
    where: { name: 'General Medicine' },
    update: {},
    create: { name: 'General Medicine', description: 'General outpatient care' },
  });
  const doctor = await db.doctor.upsert({
    where: { userId: docUser.id },
    update: {},
    create: { name: 'Dr. Aditi Sharma', specialty: 'General Medicine', userId: docUser.id, departmentId: dept.id },
  });
  const patient = await db.patient.upsert({
    where: { mrn: 'MC-10000001' },
    update: {},
    create: { mrn: 'MC-10000001', firstName: 'Rohan', lastName: 'Verma', dateOfBirth: new Date('1998-04-12'), phone: '+91 9000000001', email: 'rohan@example.test' },
  });
  const startsAt = new Date(Date.now() + 86400000);
  startsAt.setHours(10, 0, 0, 0);
  const endsAt = new Date(startsAt.getTime() + 30 * 60000);
  await db.appointment.upsert({
    where: { id: 'demo-appointment' },
    update: {},
    create: { id: 'demo-appointment', patientId: patient.id, doctorId: doctor.id, startsAt, endsAt, reason: 'Routine consultation' },
  });
  await db.auditLog.create({
    data: { actorId: admin.id, action: 'DEMO_SEED', resource: 'System', metadata: { accounts: [reception.email, docUser.email, lab.email, billing.email] } },
  });
  console.log('Seed complete. Demo accounts share password: MediCoreDemo#2026');
}

main().catch((error) => {
  console.error('Database seed failed:', error);
  process.exitCode = 1;
}).finally(async () => {
  await db.$disconnect();
});
