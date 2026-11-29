from fastapi.testclient import TestClient
from app.main import app
client = TestClient(app)

def test_health():
    assert client.get('/health').json()['status'] == 'ok'

def test_appointment_summary():
    response = client.post('/analytics/appointments', json={'appointments':[{'id':'a1','provider_id':'d1','patient_id':'p1','starts_at':'2026-12-01T10:00:00Z','ends_at':'2026-12-01T10:30:00Z','status':'CONFIRMED'}]})
    assert response.status_code == 200
    assert response.json()['average_duration_minutes'] == 30

def test_appointment_bad_duration():
    response = client.post('/analytics/appointments', json={'appointments':[{'id':'a1','provider_id':'d1','patient_id':'p1','starts_at':'2026-12-01T10:30:00Z','ends_at':'2026-12-01T10:00:00Z'}]})
    assert response.status_code == 422

def test_lab_turnaround():
    response = client.post('/analytics/labs', json={'samples':[{'id':'l1','test_name':'CBC','ordered_at':'2026-12-01T08:00:00Z','resulted_at':'2026-12-01T10:00:00Z','unit':'g/dL','reference_range':'12-16'}]})
    assert response.json()['average_turnaround_hours'] == 2

def test_population_validation():
    assert client.post('/analytics/population', json={'ages':[10,30,70]}).json()['population_count'] == 3
    assert client.post('/analytics/population', json={'ages':[140]}).status_code == 422
