-- ============================================================
-- ParkMitra Karnataka seed data
-- ============================================================

begin;

insert into public.accounts (
    role, first_name, last_name, email, password_hash
)
values
    ('owner', 'Ramesh', 'Gowda', 'ramesh.owner@example.com', '43a0d17178a9d26c9e0fe9a74b0b45e38d32f27aed887a008a54bf6e033bf7b9'),
    ('owner', 'Priya', 'Hegde', 'priya.owner@example.com', '8ac22ad270f063c78075affaf65f1999703cd116583a41f5ae3e725b4d26bf06'),
    ('owner', 'Anand', 'Shetty', 'anand.owner@example.com', '63f4d75c2c7aba0c91d817e05cbf1cca115431116297414dddd5f7f68af5ce7f')
on conflict (email) do update set
    role = excluded.role,
    first_name = excluded.first_name,
    last_name = excluded.last_name,
    password_hash = excluded.password_hash;

insert into public.garages (
    parking_id, owner_id, parking_name, location, address,
    hourly_rate, score, is_open, max_vehicle_size,
    driveway_length_ft, driveway_width_ft, latitude, longitude,
    has_lighting, has_cctv, is_covered
)
values
    ('PARK-001', (select id from public.accounts where email = 'ramesh.owner@example.com'), 'Devaraja Market Covered Porch', 'Mysuru', 'Sayyaji Rao Rd, Devaraja Mohalla, Mysuru, Karnataka 570001', 25, 4.6, true, 'sedan', 15.0, 8.5, 12.3106, 76.6525, true, true, true),
    ('PARK-002', (select id from public.accounts where email = 'priya.owner@example.com'), 'Gokulam 3rd Stage House Driveway', 'Mysuru', 'Contour Rd, Gokulam 3rd Stage, Mysuru, Karnataka 570002', 20, 4.5, true, 'suv', 18.0, 9.5, 12.3274, 76.6285, true, true, false),
    ('PARK-003', (select id from public.accounts where email = 'anand.owner@example.com'), 'Saraswathipuram 1st Main Gate', 'Mysuru', '1st Main Rd, Saraswathipuram, Mysuru, Karnataka 570009', 25, 4.4, true, 'two_wheeler', 8.0, 5.0, 12.3016, 76.6347, true, false, true),
    ('PARK-004', (select id from public.accounts where email = 'ramesh.owner@example.com'), 'Vijayanagar 1st Stage Car Shed', 'Mysuru', 'Kalidasa Rd, Vijayanagar 1st Stage, Mysuru, Karnataka 570017', 15, 4.3, true, 'hatchback', 13.5, 7.0, 12.3365, 76.6186, true, true, true),
    ('PARK-005', (select id from public.accounts where email = 'priya.owner@example.com'), 'Kuvempunagar Udayaravi Driveway', 'Mysuru', 'Udayaravi Rd, Kuvempunagar, Mysuru, Karnataka 570023', 20, 4.2, true, 'sedan', 15.0, 8.0, 12.2886, 76.6264, true, false, false),
    ('PARK-006', (select id from public.accounts where email = 'ramesh.owner@example.com'), 'Indiranagar 100 Feet Rd Private Slot', 'Bengaluru', '12th Main Cross, 100 Feet Rd, Indiranagar, Bengaluru, Karnataka 560038', 55, 4.8, true, 'suv', 18.0, 9.5, 12.9784, 77.6408, true, true, true),
    ('PARK-007', (select id from public.accounts where email = 'priya.owner@example.com'), 'Koramangala 80 Feet Rd House Porch', 'Bengaluru', '4th Block, 80 Feet Rd, Koramangala, Bengaluru, Karnataka 560034', 50, 4.7, true, 'sedan', 15.5, 8.5, 12.9352, 77.6245, true, true, true),
    ('PARK-008', (select id from public.accounts where email = 'anand.owner@example.com'), 'Malleshwaram Sampige Rd Gate', 'Bengaluru', '8th Cross, Sampige Rd, Malleshwaram, Bengaluru, Karnataka 560003', 40, 4.6, true, 'hatchback', 13.5, 7.0, 13.0031, 77.5643, true, true, false),
    ('PARK-009', (select id from public.accounts where email = 'ramesh.owner@example.com'), 'Jayanagar 4th Block Basement Slot', 'Bengaluru', '11th Main Rd, Jayanagar 4th Block, Bengaluru, Karnataka 560011', 45, 4.5, true, 'suv', 18.0, 9.5, 12.9299, 77.5824, true, true, true),
    ('PARK-010', (select id from public.accounts where email = 'priya.owner@example.com'), 'HSR Layout 27th Main Driveway', 'Bengaluru', 'Sector 1, 27th Main Rd, HSR Layout, Bengaluru, Karnataka 560102', 35, 4.4, true, 'suv', 17.5, 9.0, 12.9121, 77.6446, true, false, true),
    ('PARK-011', (select id from public.accounts where email = 'anand.owner@example.com'), 'Hampankatta KS Rao Rd Basement', 'Mangaluru', 'KS Rao Rd, Hampankatta, Mangaluru, Karnataka 575001', 30, 4.6, true, 'suv', 18.0, 9.5, 12.8698, 74.8430, true, true, true),
    ('PARK-012', (select id from public.accounts where email = 'ramesh.owner@example.com'), 'Kadri Mallikatta House Driveway', 'Mangaluru', 'Kadri Temple Rd, Mallikatta, Mangaluru, Karnataka 575002', 25, 4.5, true, 'sedan', 15.0, 8.5, 12.8855, 74.8560, true, true, false),
    ('PARK-013', (select id from public.accounts where email = 'priya.owner@example.com'), 'Bejai MG Rd Shaded Porch', 'Mangaluru', 'MG Rd, Near Lalbagh, Bejai, Mangaluru, Karnataka 575004', 30, 4.4, true, 'sedan', 15.5, 8.5, 12.8897, 74.8414, true, true, true),
    ('PARK-014', (select id from public.accounts where email = 'anand.owner@example.com'), 'Kankanady Father Muller Rd Gate', 'Mangaluru', 'Father Muller Rd, Kankanady, Mangaluru, Karnataka 575002', 20, 4.3, true, 'two_wheeler', 8.0, 5.0, 12.8685, 74.8632, true, false, false),
    ('PARK-015', (select id from public.accounts where email = 'ramesh.owner@example.com'), 'Vidyanagar PB Road Driveway', 'Hubballi', 'PB Road, Near BVB Campus, Vidyanagar, Hubballi, Karnataka 580031', 20, 4.5, true, 'suv', 18.0, 9.5, 15.3692, 75.1217, true, true, true),
    ('PARK-016', (select id from public.accounts where email = 'priya.owner@example.com'), 'Deshpande Nagar House Porch', 'Hubballi', 'Deshpande Nagar Main Rd, Hubballi, Karnataka 580029', 25, 4.4, true, 'sedan', 15.0, 8.0, 15.3547, 75.1378, true, true, false),
    ('PARK-017', (select id from public.accounts where email = 'anand.owner@example.com'), 'Gokul Road Covered Slot', 'Hubballi', 'Gokul Rd, Near Urban Oasis Mall, Hubballi, Karnataka 580030', 30, 4.6, true, 'suv', 18.5, 10.0, 15.3617, 75.0849, true, true, true),
    ('PARK-018', (select id from public.accounts where email = 'ramesh.owner@example.com'), 'Keshwapur Kusugal Rd Gate', 'Hubballi', 'Kusugal Rd, Keshwapur, Hubballi, Karnataka 580023', 15, 4.2, true, 'hatchback', 13.5, 7.0, 15.3589, 75.1522, true, false, false)
on conflict (parking_id) do update set
    owner_id = excluded.owner_id,
    parking_name = excluded.parking_name,
    location = excluded.location,
    address = excluded.address,
    hourly_rate = excluded.hourly_rate,
    score = excluded.score,
    is_open = excluded.is_open,
    max_vehicle_size = excluded.max_vehicle_size,
    driveway_length_ft = excluded.driveway_length_ft,
    driveway_width_ft = excluded.driveway_width_ft,
    latitude = excluded.latitude,
    longitude = excluded.longitude,
    has_lighting = excluded.has_lighting,
    has_cctv = excluded.has_cctv,
    is_covered = excluded.is_covered;

insert into public.garage_availability (
    parking_id, day_of_week, start_time, end_time
)
select parking_id, day_of_week, '08:00'::time, '20:00'::time
from public.garages
cross join generate_series(0, 5) as day_of_week
where location in ('Mysuru', 'Bengaluru', 'Mangaluru', 'Hubballi')
on conflict do nothing;

commit;
