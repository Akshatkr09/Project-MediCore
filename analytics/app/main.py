from datetime import datetime, timezone
from typing import Optional
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="MediCore Analytics", version="1.0.0", description="Operational analytics for synthetic hospital data. Does not provide diagnosis or treatment recommendations.")

class Appointment(BaseModel):
    id: str
    provider_id: str
    patient_id: str
    starts_at: datetime
    ends_at: datetime
    status: str = "CONFIRMED"

class LabSample(BaseModel):
    id: str
    test_name: str
    ordered_at: datetime
    resulted_at: Optional[datetime] = None
    unit: Optional[str] = None
    reference_range: Optional[str] = None
    value: Optional[float] = None

class AppointmentBatch(BaseModel):
    appointments: list[Appointment] = Field(default_factory=list)

class LabBatch(BaseModel):
    samples: list[LabSample] = Field(default_factory=list)

@app.get("/health")
def health():
    return {"status": "ok", "service": "medicore-analytics", "timestamp": datetime.now(timezone.utc).isoformat()}

@app.post("/analytics/appointments")
def appointment_analytics(batch: AppointmentBatch):
    records = batch.appointments
    for item in records:
        if item.ends_at <= item.starts_at:
            raise HTTPException(422, detail=f"Appointment {item.id} has an invalid time range")
    active = [x for x in records if x.status.upper() not in {"CANCELLED", "NO_SHOW"}]
    durations = [(x.ends_at - x.starts_at).total_seconds() / 60 for x in active]
    counts: dict[str, int] = {}
    for item in active:
        counts[item.provider_id] = counts.get(item.provider_id, 0) + 1
    return {"total": len(records), "active": len(active), "cancelled_or_no_show": len(records)-len(active),
            "average_duration_minutes": round(sum(durations)/len(durations), 2) if durations else 0,
            "appointments_by_provider": counts}

@app.post("/analytics/labs")
def lab_analytics(batch: LabBatch):
    complete = [x for x in batch.samples if x.resulted_at]
    invalid = [x.id for x in complete if x.resulted_at < x.ordered_at]
    if invalid:
        raise HTTPException(422, detail=f"Result timestamp precedes order timestamp for: {', '.join(invalid)}")
    hours = [(x.resulted_at-x.ordered_at).total_seconds()/3600 for x in complete]
    return {"total_orders": len(batch.samples), "completed": len(complete), "pending": len(batch.samples)-len(complete),
            "average_turnaround_hours": round(sum(hours)/len(hours), 2) if hours else None,
            "missing_unit_count": sum(1 for x in batch.samples if not x.unit),
            "missing_reference_range_count": sum(1 for x in batch.samples if not x.reference_range)}

@app.post("/analytics/population")
def population_summary(payload: dict):
    ages = payload.get("ages", [])
    if not isinstance(ages, list) or any(not isinstance(x, (int, float)) or x < 0 or x > 120 for x in ages):
        raise HTTPException(422, detail="ages must be a list of numeric values between 0 and 120")
    bands = {"0-17": 0, "18-34": 0, "35-49": 0, "50-64": 0, "65+": 0}
    for age in ages:
        key = "0-17" if age < 18 else "18-34" if age < 35 else "35-49" if age < 50 else "50-64" if age < 65 else "65+"
        bands[key] += 1
    return {"population_count": len(ages), "age_bands": bands, "average_age": round(sum(ages)/len(ages), 1) if ages else None}
