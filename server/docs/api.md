# MaintainIQ API

Base URL: `/api`. Auth is a JWT in an HTTP-only cookie (`token`); send requests with credentials.
Errors are `{ "message": string }` with 400 (validation), 401 (not logged in), 403 (wrong role), 404, 409 (duplicate), 429 (rate limited).

## Auth
| Method | Path | Access | Notes |
|---|---|---|---|
| POST | /auth/register | public | `{name,email,password}`. First user becomes admin, others technician. |
| POST | /auth/login | public | `{email,password}` |
| POST | /auth/logout | any | clears cookie |
| GET | /auth/me | auth | current user |

## Public (no login)
| Method | Path | Notes |
|---|---|---|
| GET | /public/assets/:publicId | Safe fields only: name, code, category, location, condition, status, service dates, recent public activity |
| POST | /public/assets/:publicId/triage | `{complaint}` → `{source:"ai"\|"fallback", title, category, priority, possibleCauses[], initialChecks[], recurringWarning, safetyNotice}`. Rate limited. |
| POST | /public/assets/:publicId/issues | multipart: `title, description, priority, category, reporterName, reporterEmail?, reporterPhone?, ai? (JSON), evidence[] (≤4)`. Returns `{issueNumber}`. Rate limited. Rejected for retired assets. |
| GET | /public/issues/:issueNumber | Status only |

## Internal (auth required)
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | /dashboard | any | Admin: all. Technician: own work. |
| GET | /users?role= | any | |
| PATCH | /users/:id/role | admin | |
| GET | /assets | any | `q,status,category,location,technician` |
| POST | /assets | admin | Unique `assetCode` (409 on duplicate). Generates immutable `publicId`. |
| GET | /assets/:id | any | Includes issues and full history |
| PUT | /assets/:id | admin | `publicId` cannot change, so the QR keeps working |
| DELETE | /assets/:id | admin | Soft retire |
| GET | /assets/:id/qr | any | `{url, qr (PNG data URL), orgName, asset}`; QR encodes only the public URL |
| GET | /issues | any | Technicians only ever receive issues assigned to them. Filters: `q,status,priority,technician,asset,open` |
| GET | /issues/:id | admin / assigned tech | |
| POST | /issues/:id/assign | admin | `{technicianId}` |
| POST | /issues/:id/transition | admin / assigned tech | `{to}`. Invalid transitions → 400. Resolving needs ≥1 maintenance record. Close/reopen are admin-only. |
| POST | /issues/:id/maintenance | admin / assigned tech | multipart: `workPerformed, inspectionFindings, parts (JSON), laborCost, timeSpentMinutes, completedAt, nextServiceDate, finalCondition, evidence[]`. Cost ≥ 0; next service ≥ completion date. Only while inspection/maintenance/waiting. |
| POST | /issues/:id/critical | admin / assigned tech | `{reason}`. Marks critical and sets asset Out of Service. |
| POST | /issues/:id/ai-summary | admin / assigned tech | AI service report and preventive recommendation (rule-based fallback) |

## Issue workflow
```
reported → assigned → inspection_started → maintenance_in_progress ⇄ waiting_for_parts
maintenance_in_progress → resolved → closed
resolved | closed → reopened → assigned | inspection_started
```
Asset status follows: reported/assigned → Issue Reported, inspection → Under Inspection, repair/parts → Under Maintenance, resolved → Operational, critical → Out of Service.
