import type {Request,Response,NextFunction} from 'express';
export function notFound(req:Request,res:Response){res.status(404).json({error:{code:'NOT_FOUND',message:`Route ${req.method} ${req.path} not found`}})}
export function errorHandler(err:unknown,_req:Request,res:Response,_next:NextFunction){console.error(err); const message=process.env.NODE_ENV==='production'?'Unexpected server error':err instanceof Error?err.message:'Unexpected server error';res.status(500).json({error:{code:'INTERNAL_ERROR',message}})}
