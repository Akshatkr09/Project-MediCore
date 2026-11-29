# MediCore architecture

## Services
- **Next.js frontend**: role-oriented hospital workspace. It never owns authorization decisions.
- **Express API**: authoritative owner of users, patients, appointments, clinical records, billing, consent and audit events.
- **PostgreSQL**: relational system of record with foreign keys, uniqueness constraints and indexes.
- **FastAPI analytics**: bounded processing/reporting service. Accepts synthetic operational data and returns aggregate outputs; it does not diagnose or recommend treatment.
- **Redis**: provisioned for future queue/cache workflows.

## Trust boundaries
All API routes except health and login require a signed JWT. Each module applies role restrictions; patient record detail access additionally checks the relationship between the logged-in patient and requested record. Sensitive reads and mutations generate audit entries. Real deployment must use HTTPS, a managed secret store, restricted database networking, backups, retention policy, rate limiting, and security review.

## Appointment collision control
The Express booking endpoint performs an overlap query inside a database transaction: an existing active appointment conflicts when `existing.startsAt < requested.endsAt AND existing.endsAt > requested.startsAt`. For a production-grade concurrency guarantee, add a PostgreSQL exclusion constraint on a `tstzrange` per doctor (and migration/extension) or equivalent serialized lock strategy; the current application-level transaction alone can still race under concurrent requests.

## Known implementation boundaries
- No real FHIR server or email/SMS provider is wired in this starter. Integrations must be sandboxed and documented when added.
- Redis is provisioned but no queue worker is enabled yet.
- Consent entities exist, but consent-purpose gates must be added to each relevant clinical read before production claims.
- Demo password is for local synthetic-data use only and must be rotated/removed before deployment.
- Deployment, HTTPS, backup restore evidence and incident exercise still require environment-specific work.
