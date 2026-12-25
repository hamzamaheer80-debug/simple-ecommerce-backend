# API Test Report

Run date: 2026-12-25. Command: `npm test`

**49 requests, 49 passed, 0 failed.**

| Test case | Method | Endpoint | Expected | Got | Result |
|---|---|---|---|---|---|
| Reconnects before querying users | POST | `/api/auth/login` | 401 | 401 | Pass |
| Register (role ignored) | POST | `/api/auth/register` | 201 | 201 | Pass |
| Register duplicate email | POST | `/api/auth/register` | 400 | 400 | Pass |
| Register missing fields | POST | `/api/auth/register` | 400 | 400 | Pass |
| Register second customer | POST | `/api/auth/register` | 201 | 201 | Pass |
| Login customer | POST | `/api/auth/login` | 200 | 200 | Pass |
| Login admin | POST | `/api/auth/login` | 200 | 200 | Pass |
| Login wrong password | POST | `/api/auth/login` | 401 | 401 | Pass |
| Profile | GET | `/api/auth/me` | 200 | 200 | Pass |
| Profile without token | GET | `/api/auth/me` | 401 | 401 | Pass |
| Profile with bad token | GET | `/api/auth/me` | 401 | 401 | Pass |
| Book without login | POST | `/api/shipments` | 401 | 401 | Pass |
| Book invalid data | POST | `/api/shipments` | 400 | 400 | Pass |
| Book shipment | POST | `/api/shipments` | 201 | 201 | Pass |
| Book second shipment | POST | `/api/shipments` | 201 | 201 | Pass |
| Track parcel (public) | GET | `/api/shipments/track/:trackingId` | 200 | 200 | Pass |
| Track unknown ID | GET | `/api/shipments/track/:trackingId` | 404 | 404 | Pass |
| My shipments | GET | `/api/shipments/my-shipments?status=Pending` | 200 | 200 | Pass |
| Other customer sees none | GET | `/api/shipments/my-shipments` | 200 | 200 | Pass |
| Invalid status filter | GET | `/api/shipments/my-shipments?status=Nope` | 400 | 400 | Pass |
| Cancel someone else's | PATCH | `/api/shipments/:id/cancel` | 404 | 404 | Pass |
| Cancel own Pending | PATCH | `/api/shipments/:id/cancel` | 200 | 200 | Pass |
| Cancel twice | PATCH | `/api/shipments/:id/cancel` | 400 | 400 | Pass |
| Create rider | POST | `/api/admin/riders` | 201 | 201 | Pass |
| Duplicate rider | POST | `/api/admin/riders` | 400 | 400 | Pass |
| List riders | GET | `/api/admin/riders` | 200 | 200 | Pass |
| Skip status steps | PATCH | `/api/admin/shipments/:id/status` | 400 | 400 | Pass |
| Picked Up | PATCH | `/api/admin/shipments/:id/status` | 200 | 200 | Pass |
| Cancel after pickup | PATCH | `/api/shipments/:id/cancel` | 400 | 400 | Pass |
| In Transit | PATCH | `/api/admin/shipments/:id/status` | 200 | 200 | Pass |
| Dispatch without rider | PATCH | `/api/admin/shipments/:id/status` | 400 | 400 | Pass |
| Assign rider | PATCH | `/api/admin/shipments/:id/assign-rider` | 200 | 200 | Pass |
| Out for Delivery | PATCH | `/api/admin/shipments/:id/status` | 200 | 200 | Pass |
| Get delivery OTP | GET | `/api/shipments/:id/otp` | 200 | 200 | Pass |
| Deliver without OTP | PATCH | `/api/admin/shipments/:id/status` | 400 | 400 | Pass |
| Deliver with wrong OTP | PATCH | `/api/admin/shipments/:id/status` | 400 | 400 | Pass |
| Deliver with correct OTP | PATCH | `/api/admin/shipments/:id/status` | 200 | 200 | Pass |
| Delete with unsettled COD | DELETE | `/api/admin/shipments/:id` | 400 | 400 | Pass |
| Settle COD | PATCH | `/api/admin/shipments/:id/settle-cod` | 200 | 200 | Pass |
| Settle COD twice | PATCH | `/api/admin/shipments/:id/settle-cod` | 400 | 400 | Pass |
| Customer on admin route | GET | `/api/admin/stats` | 403 | 403 | Pass |
| Admin route without token | GET | `/api/admin/stats` | 401 | 401 | Pass |
| Dashboard stats | GET | `/api/admin/stats` | 200 | 200 | Pass |
| All shipments with filters | GET | `/api/admin/shipments?status=Delivered&search=lahore&page=1&limit=10` | 200 | 200 | Pass |
| Invalid page number | GET | `/api/admin/shipments?page=0` | 400 | 400 | Pass |
| Delete shipment | DELETE | `/api/admin/shipments/:id` | 200 | 200 | Pass |
| Delete again | DELETE | `/api/admin/shipments/:id` | 404 | 404 | Pass |
| Invalid id | DELETE | `/api/admin/shipments/abc` | 400 | 400 | Pass |
| Unknown route | GET | `/api/nothing` | 404 | 404 | Pass |
