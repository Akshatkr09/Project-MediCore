import {Router} from 'express';
import {prisma} from '../utils/prisma.js';
import {allow} from '../middleware/auth.js';

export const adminRouter=Router();

adminRouter.get('/overview',allow('HOSPITAL_ADMIN'),async(_req,res,next)=>{
  try {
    const [patients,appointments,doctors,labs,invoices,recent]=await Promise.all([
      prisma.patient.count(),
      prisma.appointment.count(),
      prisma.doctor.count(),
      prisma.labOrder.count({where:{status:{in:['ORDERED','COLLECTED','PROCESSING']}}}),
      prisma.invoice.aggregate({where:{status:{in:['ISSUED','OVERDUE']}},_sum:{amount:true}}),
      prisma.appointment.findMany({take:5,orderBy:{startsAt:'desc'},include:{patient:true,doctor:true}})
    ]);
    res.json({data:{patients,appointments,doctors,pendingLabs:labs,outstandingAmount:Number(invoices._sum.amount||0),recentAppointments:recent}});
  } catch(e) { next(e); }
});

adminRouter.get('/audit',allow('HOSPITAL_ADMIN'),async(_req,res,next)=>{
  try {
    const data=await prisma.auditLog.findMany({take:100,orderBy:{createdAt:'desc'},include:{actor:{select:{name:true,email:true,role:true}}}});
    res.json({data});
  } catch(e) { next(e); }
});

// Department directory is available to operational and clinical staff only.
adminRouter.get('/departments',allow('HOSPITAL_ADMIN','RECEPTIONIST','DOCTOR','NURSE'),async(_req,res,next)=>{
  try {
    res.json({data:await prisma.department.findMany({include:{doctors:true}})});
  } catch(e) { next(e); }
});
