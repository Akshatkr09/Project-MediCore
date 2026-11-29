import {Router} from 'express';
import {z} from 'zod';
import {prisma} from '../utils/prisma.js';
import {allow} from '../middleware/auth.js';
import {canCancelAppointment} from '../utils/appointment-access.js';

export const appointmentsRouter=Router();

const createSchema=z.object({
  patientId:z.string(),
  doctorId:z.string(),
  startsAt:z.coerce.date(),
  endsAt:z.coerce.date(),
  reason:z.string().max(500).optional()
}).refine(v=>v.endsAt>v.startsAt,{message:'Appointment end must be after start',path:['endsAt']});

appointmentsRouter.get('/',allow('HOSPITAL_ADMIN','RECEPTIONIST','DOCTOR','NURSE','PATIENT'),async(req,res,next)=>{
  try {
    const page=Math.max(1,Number(req.query.page)||1);
    const limit=Math.min(100,Math.max(1,Number(req.query.limit)||20));
    const where:any={};
    if(req.user!.role==='PATIENT') {
      if(!req.user!.patientId) return res.status(403).json({error:{code:'FORBIDDEN',message:'Patient account is not linked to a patient record'}});
      where.patientId=req.user!.patientId;
    }
    if(req.user!.role==='DOCTOR') {
      if(!req.user!.doctorId) return res.status(403).json({error:{code:'FORBIDDEN',message:'Doctor account is not linked to a provider record'}});
      where.doctorId=req.user!.doctorId;
    }
    const [data,total]=await Promise.all([
      prisma.appointment.findMany({where,include:{patient:true,doctor:{include:{department:true}},encounter:true},orderBy:{startsAt:'asc'},skip:(page-1)*limit,take:limit}),
      prisma.appointment.count({where})
    ]);
    res.json({data,meta:{page,limit,total}});
  } catch(e) { next(e); }
});

appointmentsRouter.post('/',allow('HOSPITAL_ADMIN','RECEPTIONIST','DOCTOR'),async(req,res,next)=>{
  try {
    const input=createSchema.parse(req.body);
    if(input.startsAt<=new Date()) return res.status(400).json({error:{code:'INVALID_TIME',message:'Appointment must be in the future'}});
    if(req.user!.role==='DOCTOR' && !req.user!.doctorId) {
      return res.status(403).json({error:{code:'FORBIDDEN',message:'Doctor account is not linked to a provider record'}});
    }
    if(req.user!.role==='DOCTOR') input.doctorId=req.user!.doctorId!;
    const appointment=await prisma.$transaction(async tx=>{
      const doctor=await tx.doctor.findUnique({where:{id:input.doctorId}});
      const patient=await tx.patient.findUnique({where:{id:input.patientId}});
      if(!doctor||!patient) throw Object.assign(new Error('Patient or doctor does not exist'),{status:400});
      const conflict=await tx.appointment.findFirst({
        where:{doctorId:input.doctorId,status:{in:['REQUESTED','CONFIRMED','CHECKED_IN']},startsAt:{lt:input.endsAt},endsAt:{gt:input.startsAt}}
      });
      if(conflict) throw Object.assign(new Error('Doctor already has an appointment during this time'),{status:409});
      return tx.appointment.create({data:input,include:{patient:true,doctor:true}});
    });
    await prisma.auditLog.create({data:{actorId:req.user!.id,action:'APPOINTMENT_CREATE',resource:'Appointment',resourceId:appointment.id,ipAddress:req.ip}});
    res.status(201).json({data:appointment});
  } catch(e:any) {
    if(e?.status) return res.status(e.status).json({error:{code:e.status===409?'APPOINTMENT_CONFLICT':'INVALID_REFERENCE',message:e.message}});
    next(e);
  }
});

appointmentsRouter.patch('/:id/cancel',async(req,res,next)=>{
  try {
    const existing=await prisma.appointment.findUnique({where:{id:req.params.id}});
    if(!existing) return res.status(404).json({error:{code:'NOT_FOUND',message:'Appointment not found'}});
    if(!canCancelAppointment(req.user!,existing)) {
      return res.status(403).json({error:{code:'FORBIDDEN',message:'You are not allowed to cancel this appointment'}});
    }
    if(existing.status==='CANCELLED') return res.status(409).json({error:{code:'ALREADY_CANCELLED',message:'Appointment is already cancelled'}});
    const data=await prisma.appointment.update({where:{id:existing.id},data:{status:'CANCELLED'}});
    await prisma.auditLog.create({data:{actorId:req.user!.id,action:'APPOINTMENT_CANCEL',resource:'Appointment',resourceId:data.id,ipAddress:req.ip}});
    res.json({data});
  } catch(e) { next(e); }
});
