import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/prisma.js';
import { allow } from '../middleware/auth.js';

export const patientsRouter = Router();

const patientSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  dateOfBirth: z.coerce.date(),
  phone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().email().max(254).optional().nullable().or(z.literal('')),
  sex: z.string().trim().max(30).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
});

const editablePatientSchema = patientSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'Provide at least one field to update' },
);

const STAFF_ROLES = ['HOSPITAL_ADMIN', 'RECEPTIONIST', 'DOCTOR', 'NURSE', 'BILLING_ADMIN', 'LAB_TECH'] as const;
const EDIT_ROLES = ['HOSPITAL_ADMIN', 'RECEPTIONIST'] as const;

patientsRouter.get(
  '/',
  allow(...STAFF_ROLES),
  async (req, res, next) => {
    try {
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
      const q = String(req.query.q || '').trim();
      const where = q ? {
        OR: [
          { firstName: { contains: q, mode: 'insensitive' as const } },
          { lastName: { contains: q, mode: 'insensitive' as const } },
          { mrn: { contains: q, mode: 'insensitive' as const } },
        ],
      } : {};
      const [items, total] = await Promise.all([
        prisma.patient.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' } }),
        prisma.patient.count({ where }),
      ]);
      res.json({ data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
    } catch (e) { next(e); }
  },
);

patientsRouter.get('/:id', async (req, res, next) => {
  try {
    const patient = await prisma.patient.findUnique({ where: { id: String(req.params.id) } });
    if (!patient) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient not found' } });

    const isStaff = (STAFF_ROLES as readonly string[]).includes(req.user!.role);
    if (!isStaff && req.user!.patientId !== patient.id) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You cannot access this patient record' } });
    }

    await prisma.auditLog.create({
      data: { actorId: req.user!.id, action: 'PATIENT_READ', resource: 'Patient', resourceId: patient.id, ipAddress: req.ip },
    });
    res.json({ data: patient });
  } catch (e) { next(e); }
});

patientsRouter.post('/', allow('HOSPITAL_ADMIN', 'RECEPTIONIST'), async (req, res, next) => {
  try {
    const data = patientSchema.parse(req.body);
    const patient = await prisma.patient.create({
      data: { ...data, email: data.email || null, mrn: `MC-${Date.now().toString().slice(-8)}` },
    });
    await prisma.auditLog.create({
      data: { actorId: req.user!.id, action: 'PATIENT_CREATE', resource: 'Patient', resourceId: patient.id, ipAddress: req.ip },
    });
    res.status(201).json({ data: patient });
  } catch (e) { next(e); }
});

patientsRouter.patch('/:id', allow(...EDIT_ROLES), async (req, res, next) => {
  try {
    const changes = editablePatientSchema.parse(req.body);
    const existing = await prisma.patient.findUnique({ where: { id: String(req.params.id) }, select: { id: true } });
    if (!existing) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Patient not found' } });

    const data = { ...changes, ...(changes.email === '' ? { email: null } : {}) };
    const patient = await prisma.patient.update({ where: { id: String(req.params.id) }, data });
    await prisma.auditLog.create({
      data: { actorId: req.user!.id, action: 'PATIENT_UPDATE', resource: 'Patient', resourceId: patient.id, ipAddress: req.ip },
    });
    res.json({ data: patient });
  } catch (e) { next(e); }
});
