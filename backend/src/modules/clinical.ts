import {Router} from 'express';import {z} from 'zod';import {prisma} from '../utils/prisma.js';import {allow} from '../middleware/auth.js';
export const clinicalRouter=Router();
clinicalRouter.get('/encounters',async(req,res,next)=>{try{const where:any={};if(req.user!.role==='PATIENT')where.patientId=req.user!.patientId;if(req.user!.role==='DOCTOR')where.doctorId=req.user!.doctorId;const data=await prisma.encounter.findMany({where,include:{patient:true,doctor:true,diagnoses:true,prescriptions:true,labOrders:true},orderBy:{startedAt:'desc'},take:100});res.json({data})}catch(e){next(e)}});
clinicalRouter.post('/encounters',allow('DOCTOR'),async(req,res,next)=>{try{const body=z.object({patientId:z.string(),appointmentId:z.string().optional(),chiefComplaint:z.string().max(1000).optional(),clinicalNotes:z.string().max(10000).optional()}).parse(req.body);const row=await prisma.encounter.create({data:{...body,doctorId:req.user!.doctorId!}});await prisma.auditLog.create({data:{actorId:req.user!.id,action:'ENCOUNTER_CREATE',resource:'Encounter',resourceId:row.id}});res.status(201).json({data:row})}catch(e){next(e)}});
clinicalRouter.post('/encounters/:id/diagnoses',allow('DOCTOR'),async(req,res,next)=>{try{const body=z.object({code:z.string().optional(),description:z.string().min(2)}).parse(req.body);const encounter=await prisma.encounter.findUnique({where:{id:String(req.params.id)}});if(!encounter||encounter.doctorId!==req.user!.doctorId)return res.status(404).json({error:{code:'NOT_FOUND',message:'Encounter not found'}});const row=await prisma.diagnosis.create({data:{...body,encounterId:encounter.id}});res.status(201).json({data:row})}catch(e){next(e)}});
clinicalRouter.post('/encounters/:id/prescriptions',allow('DOCTOR'),async(req,res,next)=>{try{const body=z.object({medication:z.string().min(1),dosage:z.string().min(1),frequency:z.string().min(1),duration:z.string().optional(),instructions:z.string().optional()}).parse(req.body);const enc=await prisma.encounter.findUnique({where:{id:String(req.params.id)}});if(!enc||enc.doctorId!==req.user!.doctorId)return res.status(404).json({error:{code:'NOT_FOUND',message:'Encounter not found'}});const data=await prisma.prescription.create({data:{...body,encounterId:enc.id}});await prisma.auditLog.create({data:{actorId:req.user!.id,action:'PRESCRIPTION_CREATE',resource:'Prescription',resourceId:data.id}});res.status(201).json({data})}catch(e){next(e)}});
clinicalRouter.get('/labs',allow('HOSPITAL_ADMIN','DOCTOR','NURSE','LAB_TECH','RECEPTIONIST'),async(_req,res,next)=>{try{res.json({data:await prisma.labOrder.findMany({include:{patient:true},orderBy:{orderedAt:'desc'},take:100})})}catch(e){next(e)}});
clinicalRouter.post('/labs',allow('HOSPITAL_ADMIN','DOCTOR','NURSE'),async(req,res,next)=>{try{const body=z.object({patientId:z.string(),encounterId:z.string().optional(),testName:z.string().min(2)}).parse(req.body);const data=await prisma.labOrder.create({data:body});await prisma.auditLog.create({data:{actorId:req.user!.id,action:'LAB_ORDER_CREATE',resource:'LabOrder',resourceId:data.id}});res.status(201).json({data})}catch(e){next(e)}});
// Lab workflow: ORDERED -> COLLECTED -> PROCESSING -> COMPLETED.
clinicalRouter.patch('/labs/:id/status',allow('LAB_TECH','HOSPITAL_ADMIN'),async(req,res,next)=>{try{
 const body=z.object({status:z.enum(['COLLECTED','PROCESSING'])}).parse(req.body);
 const current=await prisma.labOrder.findUnique({where:{id:String(req.params.id)}});
 if(!current)return res.status(404).json({error:{code:'NOT_FOUND',message:'Lab order not found'}});
 const allowed=(current.status==='ORDERED'&&body.status==='COLLECTED')||(current.status==='COLLECTED'&&body.status==='PROCESSING');
 if(!allowed)return res.status(409).json({error:{code:'INVALID_LAB_TRANSITION',message:`Cannot move lab order from ${current.status} to ${body.status}` }});
 const row=await prisma.labOrder.update({where:{id:current.id},data:{status:body.status}});
 await prisma.auditLog.create({data:{actorId:req.user!.id,action:`LAB_${body.status}`,resource:'LabOrder',resourceId:row.id}});
 res.json({data:row});
}catch(e){next(e)}});
clinicalRouter.patch('/labs/:id/result',allow('LAB_TECH','HOSPITAL_ADMIN'),async(req,res,next)=>{try{
 const body=z.object({resultValue:z.string().trim().min(1).max(2000),unit:z.string().max(100).optional(),referenceRange:z.string().max(200).optional()}).parse(req.body);
 const current=await prisma.labOrder.findUnique({where:{id:String(req.params.id)}});
 if(!current)return res.status(404).json({error:{code:'NOT_FOUND',message:'Lab order not found'}});
 if(current.status!=='PROCESSING')return res.status(409).json({error:{code:'INVALID_LAB_TRANSITION',message:'Start processing before entering a result'}});
 const row=await prisma.labOrder.update({where:{id:current.id},data:{...body,status:'COMPLETED',resultedAt:new Date()}});
 await prisma.auditLog.create({data:{actorId:req.user!.id,action:'LAB_RESULT_UPDATE',resource:'LabOrder',resourceId:row.id}});
 res.json({data:row});
}catch(e){next(e)}});
