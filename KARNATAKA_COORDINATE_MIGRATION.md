# Karnataka Coordinate Migration

## Transformation

The source plan provides WGS84 latitude/longitude values and Karnataka city
centers. It does not define a geodetic grid shift or datum for Sydney data,
so the migration script uses the Sydney reference frame only to preserve
backward-compatible coordinate offsets:

`target = target_city_center + (source - SYDNEY_REFERENCE)`

The result is rounded and checked against the Karnataka bounding box
`11.50–18.50` latitude and `74.00–78.60` longitude. For literal target
coordinates already in the plan, use the coordinates directly; do not run the
Sydney shift on them.

## Real-time synchronization

The search page polls the existing FastAPI search and Folium map endpoints every
30 seconds. Availability and booking conflicts are therefore refreshed without
new infrastructure or route changes.

## Validation

- Migration-plan parser:
  `python backend/scripts/migrate_coordinates.py --validate-only`
- Coordinate migration:
  `python backend/scripts/migrate_coordinates.py --input records.json --target-city Mysuru --output migrated.json`
- Python syntax:
  `python -m compileall -q backend`
- Frontend build:
  `cd frontend && npm run build`

Apply the database migration in the Supabase SQL Editor in this order:
1. Run `database/schema.sql`.
2. Run `database/seed.sql`.

The seed contains 18 garages across Mysuru, Bengaluru, Mangaluru, and
Hubballi, with bounded coordinates and Monday–Saturday availability.
