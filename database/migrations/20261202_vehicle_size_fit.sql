alter table public.user_profiles
    add column if not exists vehicle_size text not null default 'sedan';

alter table public.garages
    add column if not exists max_vehicle_size text not null default 'sedan',
    add column if not exists driveway_length_ft numeric(6,2),
    add column if not exists driveway_width_ft numeric(6,2);

alter table public.bookings
    add column if not exists vehicle_size text;

update public.bookings b
set vehicle_size = coalesce(up.vehicle_size, 'sedan')
from public.user_profiles up
where up.account_id = b.user_id
  and b.vehicle_size is null;

update public.bookings
set vehicle_size = 'sedan'

where vehicle_size is null;

alter table public.bookings
    alter column vehicle_size set default 'sedan',
    alter column vehicle_size set not null;

do $$
begin
    if not exists (
        select 1 from pg_constraint
        where conname = 'user_profiles_vehicle_size_check'
          and conrelid = 'public.user_profiles'::regclass
    ) then
        alter table public.user_profiles
            add constraint user_profiles_vehicle_size_check
            check (vehicle_size in ('two_wheeler', 'hatchback', 'sedan', 'suv'));
    end if;

    if not exists (
        select 1 from pg_constraint
        where conname = 'garages_max_vehicle_size_check'
          and conrelid = 'public.garages'::regclass
    ) then
        alter table public.garages
            add constraint garages_max_vehicle_size_check
            check (max_vehicle_size in ('two_wheeler', 'hatchback', 'sedan', 'suv'));
    end if;

    if not exists (
        select 1 from pg_constraint
        where conname = 'garages_driveway_length_ft_check'
          and conrelid = 'public.garages'::regclass
    ) then
        alter table public.garages
            add constraint garages_driveway_length_ft_check
            check (driveway_length_ft is null or driveway_length_ft > 0);
    end if;

    if not exists (
        select 1 from pg_constraint
        where conname = 'garages_driveway_width_ft_check'
          and conrelid = 'public.garages'::regclass
    ) then
        alter table public.garages
            add constraint garages_driveway_width_ft_check
            check (driveway_width_ft is null or driveway_width_ft > 0);
    end if;

    if not exists (
        select 1 from pg_constraint
        where conname = 'bookings_vehicle_size_check'
          and conrelid = 'public.bookings'::regclass
    ) then
        alter table public.bookings
            add constraint bookings_vehicle_size_check
            check (vehicle_size in ('two_wheeler', 'hatchback', 'sedan', 'suv'));
    end if;
end
$$;
