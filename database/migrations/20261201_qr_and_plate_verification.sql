-- ============================================================
-- ParkMitra Migration: QR Code Check-In & Vehicle Plate Verification
-- Non-destructive, idempotent migration
-- ============================================================

begin;

-- 1. Extend public.bookings with QR & Plate Verification columns
alter table public.bookings
    add column if not exists qr_nonce uuid default gen_random_uuid(),
    add column if not exists expected_plate text,
    add column if not exists detected_plate text,
    add column if not exists plate_similarity numeric(5,2),
    add column if not exists is_plate_verified boolean not null default false,
    add column if not exists checked_in_at timestamptz,
    add column if not exists checked_out_at timestamptz;

update public.bookings
set qr_nonce = gen_random_uuid()
where qr_nonce is null;

-- Preserve existing status values while supporting checked_out lifecycle state
alter table public.bookings
    drop constraint if exists bookings_status_check;

alter table public.bookings
    add constraint bookings_status_check
    check (
        status in (
            'pending',
            'confirmed',
            'checked_in',
            'checked_out',
            'completed',
            'cancelled'
        )
    );

create index if not exists bookings_qr_nonce_idx
    on public.bookings(qr_nonce);

-- 2. Verification audit log table
create table if not exists public.booking_verification_logs (
    id bigint generated always as identity primary key,

    booking_id uuid not null
        references public.bookings(id)
        on delete cascade,

    owner_id uuid
        references public.accounts(id)
        on delete set null,

    event_type text not null
        check (
            event_type in (
                'qr_verified',
                'qr_duplicate_blocked',
                'plate_verified',
                'plate_mismatch',
                'plate_manual_confirmed',
                'checked_out'
            )
        ),

    detected_plate text,
    expected_plate text,
    similarity numeric(5,2),
    notes text,

    created_at timestamptz not null default now()
);

alter table public.booking_verification_logs
    drop constraint if exists booking_verification_logs_event_type_check;

alter table public.booking_verification_logs
    add constraint booking_verification_logs_event_type_check
    check (
        event_type in (
            'qr_verified',
            'qr_duplicate_blocked',
            'plate_verified',
            'plate_mismatch',
            'plate_unreadable',
            'plate_manual_confirmed',
            'checked_out'
        )
    );

create index if not exists booking_verification_logs_booking_idx
    on public.booking_verification_logs(booking_id, created_at desc);

create index if not exists booking_verification_logs_owner_idx
    on public.booking_verification_logs(owner_id, created_at desc);

alter table public.booking_verification_logs
    enable row level security;

revoke all on public.booking_verification_logs
    from anon, authenticated;

-- 3. Ensure Supabase Realtime works securely for authenticated drivers & owners
do $$
begin
    if exists (
        select 1 from pg_publication where pubname = 'supabase_realtime'
    ) and not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'bookings'
    ) then
        alter publication supabase_realtime add table public.bookings;
    end if;
end
$$;

grant select on public.bookings to authenticated;

drop policy if exists bookings_select_driver_or_owner on public.bookings;
create policy bookings_select_driver_or_owner
    on public.bookings
    for select
    to authenticated
    using (
        exists (
            select 1
            from public.accounts a
            where a.id = bookings.user_id
              and a.auth_user_id = auth.uid()
        )
        or exists (
            select 1
            from public.garages g
            join public.accounts a on a.id = g.owner_id
            where g.parking_id = bookings.parking_id
              and a.auth_user_id = auth.uid()
        )
    );

commit;
