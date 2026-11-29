import {Router} from 'express';
import {z} from 'zod';
import {randomUUID} from 'node:crypto';
import {prisma} from '../utils/prisma.js';
import {allow} from '../middleware/auth.js';

export const billingRouter=Router();

const billingRoles=['HOSPITAL_ADMIN','BILLING_ADMIN','RECEPTIONIST'] as const;
const financeRoles=['HOSPITAL_ADMIN','BILLING_ADMIN'] as const;

billingRouter.get('/',allow(...billingRoles),async(_req,res,next)=>{
 try{
  const data=await prisma.invoice.findMany({include:{patient:true},orderBy:{issuedAt:'desc'},take:100});
  res.json({data});
 }catch(e){next(e)}
});

billingRouter.post('/',allow(...financeRoles),async(req,res,next)=>{
 try{
  const b=z.object({
   patientId:z.string().min(1),
   amount:z.number().finite().positive().max(100000000),
   description:z.string().trim().max(500).optional(),
  }).parse(req.body);
  const patient=await prisma.patient.findUnique({where:{id:b.patientId},select:{id:true}});
  if(!patient)return res.status(404).json({error:{code:'PATIENT_NOT_FOUND',message:'Patient not found'}});
  const data=await prisma.invoice.create({
   data:{...b,invoiceNumber:`INV-${Date.now()}-${randomUUID().slice(0,6).toUpperCase()}`},
   include:{patient:true},
  });
  await prisma.auditLog.create({data:{actorId:req.user!.id,action:'INVOICE_CREATE',resource:'Invoice',resourceId:data.id,ipAddress:req.ip}});
  res.status(201).json({data});
 }catch(e){next(e)}
});

billingRouter.patch('/:id/pay',allow(...financeRoles),async(req,res,next)=>{
 try{
  const current=await prisma.invoice.findUnique({where:{id:String(req.params.id)}});
  if(!current)return res.status(404).json({error:{code:'INVOICE_NOT_FOUND',message:'Invoice not found'}});
  if(current.status==='PAID')return res.status(409).json({error:{code:'ALREADY_PAID',message:'Invoice is already paid'}});
  const data=await prisma.$transaction(async(tx)=>{
   const updated=await tx.invoice.updateMany({
    where:{id:current.id,status:{not:'PAID'}},
    data:{status:'PAID',paidAt:new Date()},
   });
   if(updated.count!==1)throw new Error('Invoice payment state changed; refresh and try again');
   return tx.invoice.findUniqueOrThrow({where:{id:current.id},include:{patient:true}});
  });
  await prisma.auditLog.create({data:{actorId:req.user!.id,action:'INVOICE_PAID_SIMULATED',resource:'Invoice',resourceId:data.id,ipAddress:req.ip,metadata:{amount:String(data.amount),currency:data.currency,simulation:true}}});
  res.json({data});
 }catch(e){next(e)}
});
