# Security Spec — DİZİYLE TÜRKÇE Public Aggregate Analytics

## 1. Data Invariants
- No personally identifiable information (PII) is stored in any Firestore collection (zero emails, names, IP addresses, device IDs, or user profiles).
- `/stats/site` holds only non-negative integers `totalVisits`, `totalVideoViews`, and server timestamp `updatedAt`.
- `/dailyStats/{dateKey}` keys must strictly match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$` and equal the document's `date` field.
- `/seriesStats/{seriesId}` and `/sceneStats/{sceneId}` document IDs must strictly match `^[a-zA-Z0-9_-]+$` (<= 100 chars) and equal the embedded identifier field (`seriesId` / `sceneId`).
- `level` must be one of `['A1', 'A2', 'B1', 'B2', 'C1']`.
- **Create invariant:** Every counter document must initialize strictly at `1` on exactly one counter and `0` on the other counter, with `updatedAt == request.time`.
- **Update invariant:** Every update may increment **exactly one** counter by **exactly `+1`**, leaving all other fields untouched and immutable, and must set `updatedAt == request.time`.
- **Delete invariant:** Client deletes are strictly forbidden on all analytics collections.
- **Default deny:** Every unlisted path (including `/test/connection` and arbitrary collections) is denied read/write.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Counter jump on create:** `POST /stats/site` with `{ totalVisits: 50000, totalVideoViews: 0, updatedAt: serverTimestamp }`
2. **Ghost field injection:** `POST /seriesStats/cukur` with `{ seriesId: "cukur", title: "Çukur", level: "B1", views: 1, completedCount: 0, updatedAt: serverTimestamp, isAdmin: true }`
3. **Counter jump on update:** `PATCH /seriesStats/cukur` setting `views` to `existing + 500`
4. **Counter decrement:** `PATCH /stats/site` setting `totalVisits` to `existing - 1`
5. **Dual-counter update:** `PATCH /dailyStats/2026-12-30` incrementing both `visits` and `videoViews` in one update
6. **Spoofed timestamp:** `POST /dailyStats/2026-12-30` with client-provided past timestamp `2020-01-01T00:00:00Z`
7. **ID poisoning:** `POST /seriesStats/` with a 500-char ID or invalid characters (`cukur;DROP TABLE`)
8. **Malformed date key:** `POST /dailyStats/not-a-date` with `{ date: "not-a-date", visits: 1, videoViews: 0, updatedAt: serverTimestamp }`
9. **Identity mutation:** `PATCH /seriesStats/cukur` attempting to change `title` or `level`
10. **Invalid CEFR level:** `POST /sceneStats/test_scene` with `{ level: "Z9" }`
11. **Value poisoning (type confusion):** `PATCH /sceneStats/test_scene` setting `views: "100"` (string instead of int)
12. **Destructive delete / unlisted path write:** `DELETE /stats/site` or `POST /admins/hacker` with `{ admin: true }`
