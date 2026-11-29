import {Router} from 'express';
import {prisma} from '../utils/prisma.js';
import {allow} from '../middleware/auth.js';

export const fhirRouter=Router();

// Minimal FHIR R4-shaped exports for synthetic demo data; this is not a full FHIR server.
fhirRouter.get('/Patient/:id',allow('DOCTOR','NURSE','RECEPTIONIST','HOSPITAL_ADMIN'),async(req,res,next)=>{
  try {
    const p=await prisma.patient.findUnique({where:{id:String(req.params.id)}});
    if(!p) return res.status(404).json({resourceType:'OperationOutcome',issue:[{severity:'error',code:'not-found',diagnostics:'Patient not found'}]});
    res.json({
      resourceType:'Patient',
      id:p.id,
      identifier:[{use:'usual',system:'urn:medicore:mrn',value:p.mrn}],
      name:[{family:p.lastName,given:[p.firstName]}],
      birthDate:p.dateOfBirth.toISOString().slice(0,10),
      telecom:[p.phone?{system:'phone',value:p.phone}:null,p.email?{system:'email',value:p.email}:null].filter(Boolean)
    });
  } catch(e) { next(e); }
});

fhirRouter.get('/Appointment',allow('DOCTOR','NURSE','RECEPTIONIST','HOSPITAL_ADMIN'),async(_req,res,next)=>{
  try {
    const rows=await prisma.appointment.findMany({take:100,include:{patient:true,doctor:true}});
    res.json({
      resourceType:'Bundle',type:'searchset',total:rows.length,
      entry:rows.map(a=>({resource:{
        resourceType:'Appointment',id:a.id,status:a.status.toLowerCase(),
        start:a.startsAt.toISOString(),end:a.endsAt.toISOString(),description:a.reason,
        participant:[{actor:{reference:`Patient/${a.patientId}`}},{actor:{display:a.doctor.name}}]
      }}))
    });
  } catch(e) { next(e); }
});

fhirRouter.get('/Encounter',allow('DOCTOR','NURSE','RECEPTIONIST','HOSPITAL_ADMIN'),async(req,res,next)=>{
  try {
    const where:any={};
    if(req.user!.role==='DOCTOR' && req.user!.doctorId) where.doctorId=req.user!.doctorId;
    const rows=await prisma.encounter.findMany({where,take:100,include:{patient:true,doctor:true}});
    res.json({
      resourceType:'Bundle',type:'searchset',total:rows.length,
      entry:rows.map(e=>({resource:{
        resourceType:'Encounter',id:e.id,status:e.status.toLowerCase(),
        subject:{reference:`Patient/${e.patientId}`},
        participant:[{individual:{display:e.doctor.name}}],
        period:{start:e.startedAt.toISOString(),...(e.endedAt?{end:e.endedAt.toISOString()}:{})},
        ...(e.chiefComplaint?{reasonCode:[{text:e.chiefComplaint}]}:{})
      }}))
    });
  } catch(e) { next(e); }
});

fhirRouter.get('/Observation',allow('DOCTOR','NURSE','LAB_TECH','HOSPITAL_ADMIN'),async(_req,res,next)=>{
  try {
    const rows=await prisma.labOrder.findMany({where:{status:'COMPLETED'},take:100});
    res.json({
      resourceType:'Bundle',type:'searchset',total:rows.length,
      entry:rows.map(x=>({resource:{
        resourceType:'Observation',id:x.id,status:'final',code:{text:x.testName},
        subject:{reference:`Patient/${x.patientId}`},
        effectiveDateTime:x.resultedAt?.toISOString(),valueString:x.resultValue,
        valueQuantity:x.unit?{value:Number(x.resultValue),unit:x.unit}:undefined,
        referenceRange:x.referenceRange?[{text:x.referenceRange}]:undefined
      }}))
    });
  } catch(e) { next(e); }
});
