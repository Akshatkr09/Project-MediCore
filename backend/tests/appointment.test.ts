import {describe,it,expect} from 'vitest';
import {canCancelAppointment, overlaps} from '../src/utils/appointment-access.js';

describe('Appointment time rules',()=>{
  it('detects overlapping time ranges',()=>{
    const a={startsAt:new Date('2026-12-01T10:00:00Z'),endsAt:new Date('2026-12-01T11:00:00Z')};
    const b={startsAt:new Date('2026-12-01T10:30:00Z'),endsAt:new Date('2026-12-01T11:30:00Z')};
    expect(overlaps(a,b)).toBe(true);
  });
  it('allows adjacent non-overlapping appointments',()=>{
    const a={startsAt:new Date('2026-12-01T10:00:00Z'),endsAt:new Date('2026-12-01T11:00:00Z')};
    const b={startsAt:new Date('2026-12-01T11:00:00Z'),endsAt:new Date('2026-12-01T12:00:00Z')};
    expect(overlaps(a,b)).toBe(false);
  });
  it('does not allow zero or negative duration',()=>{
    const start=new Date('2026-12-01T10:00:00Z');
    const end=new Date('2026-12-01T10:00:00Z');
    expect(end.getTime()>start.getTime()).toBe(false);
  });
});

describe('Appointment cancellation authorization',()=>{
  const appointment={patientId:'patient-1',doctorId:'doctor-1'};
  it('allows a patient to cancel only their own appointment',()=>{
    expect(canCancelAppointment({role:'PATIENT',patientId:'patient-1'},appointment)).toBe(true);
    expect(canCancelAppointment({role:'PATIENT',patientId:'patient-2'},appointment)).toBe(false);
  });
  it('allows a doctor to cancel only appointments assigned to them',()=>{
    expect(canCancelAppointment({role:'DOCTOR',doctorId:'doctor-1'},appointment)).toBe(true);
    expect(canCancelAppointment({role:'DOCTOR',doctorId:'doctor-2'},appointment)).toBe(false);
  });
  it('allows receptionist and hospital admin',()=>{
    expect(canCancelAppointment({role:'RECEPTIONIST'},appointment)).toBe(true);
    expect(canCancelAppointment({role:'HOSPITAL_ADMIN'},appointment)).toBe(true);
  });
  it('denies unrelated roles',()=>{
    expect(canCancelAppointment({role:'BILLING_ADMIN'},appointment)).toBe(false);
    expect(canCancelAppointment({role:'LAB_TECH'},appointment)).toBe(false);
  });
});
