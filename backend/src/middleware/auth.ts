import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../utils/prisma.js';

export type Role = 'PATIENT'|'DOCTOR'|'RECEPTIONIST'|'NURSE'|'LAB_TECH'|'BILLING_ADMIN'|'HOSPITAL_ADMIN';
declare global { namespace Express { interface Request { user?: { id:string; role:Role; patientId?:string; doctorId?:string } } } }
const secret = () => { const s=process.env.JWT_SECRET; if(!s || s.length<32) throw new Error('JWT_SECRET must be configured with at least 32 characters'); return s; };
export function signToken(user:{id:string;role:Role}) { return jwt.sign({sub:user.id,role:user.role},secret(),{expiresIn:'8h',issuer:'medicore'}); }
export async function authenticate(req:Request,res:Response,next:NextFunction) {
 try { const header=req.headers.authorization; if(!header?.startsWith('Bearer ')) return res.status(401).json({error:{code:'UNAUTHENTICATED',message:'Authentication required'}});
 const payload=jwt.verify(header.slice(7),secret(),{issuer:'medicore'}) as jwt.JwtPayload;
 const user=await prisma.user.findUnique({where:{id:String(payload.sub)},include:{patient:true,doctor:true}});
 if(!user || !user.active) return res.status(401).json({error:{code:'INVALID_SESSION',message:'Session is no longer valid'}});
 req.user={id:user.id,role:user.role as Role,patientId:user.patient?.id,doctorId:user.doctor?.id}; next();
 } catch { return res.status(401).json({error:{code:'INVALID_TOKEN',message:'Invalid or expired session'}}); }
}
export const allow = (...roles:Role[]) => (req:Request,res:Response,next:NextFunction) => { if(!req.user) return res.status(401).json({error:{code:'UNAUTHENTICATED',message:'Authentication required'}}); if(!roles.includes(req.user.role)) return res.status(403).json({error:{code:'FORBIDDEN',message:'Insufficient permissions'}}); next(); };
