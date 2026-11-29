export type AppointmentActor = {
  role: string;
  patientId?: string;
  doctorId?: string;
};

export type AppointmentOwnership = {
  patientId: string;
  doctorId: string;
};

export function canCancelAppointment(
  actor: AppointmentActor,
  appointment: AppointmentOwnership,
): boolean {
  if (actor.role === "HOSPITAL_ADMIN" || actor.role === "RECEPTIONIST") return true;
  if (actor.role === "DOCTOR") return Boolean(actor.doctorId && actor.doctorId === appointment.doctorId);
  if (actor.role === "PATIENT") return Boolean(actor.patientId && actor.patientId === appointment.patientId);
  return false;
}

export function overlaps(
  a: { startsAt: Date; endsAt: Date },
  b: { startsAt: Date; endsAt: Date },
): boolean {
  return a.startsAt < b.endsAt && a.endsAt > b.startsAt;
}
