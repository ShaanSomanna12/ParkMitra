-- ============================================================
-- ParkMitra Migration: Host Verification & Driver Trust Profiles
-- Non-destructive, idempotent migration
-- ============================================================

begin;

create table if not exists public.host_profiles (
    account_id uuid primary key
        references public.accounts(id)
        on delete cascade,

    contact_phone text,
    emergency_contact_phone text,

    property_type text not null default 'independent_house'
        check (
            property_type in (
                'independent_house',
                'gated_compound',
                'villa',
                'apartment_stilt',
                'commercial_driveway'
            )
        ),

    ownership_status text not null default 'homeowner'
        check (
            ownership_status in (
                'homeowner',
                'authorized_tenant',
                'society_approved'
            )
        ),

    gov_id_type text
        check (
            gov_id_type is null
            or gov_id_type in (
                'aadhaar',
                'pan',
                'driving_licence',
                'voter_id'
            )
        ),

    gov_id_last4 text
        check (
            gov_id_last4 is null
            or gov_id_last4 ~ '^[A-Za-z0-9]{4}$'
        ),

    identity_confirmed boolean not null default false,
    address_proof_confirmed boolean not null default false,

    response_time_label text not null default 'Within 30 mins'
        check (
            response_time_label in (
                'Within 15 mins',
                'Within 30 mins',
                'Within 1 hr'
            )
        ),

    host_bio text,

    -- Trust & safety commitments visible to drivers
    is_resident_onsite boolean not null default true,
    has_gated_entry boolean not null default true,
    provides_qr_gate_check boolean not null default true,
    no_key_handover boolean not null default true,
    women_safe_well_lit boolean not null default true,
    cctv_recording_available boolean not null default false,

    updated_at timestamptz not null default now(),
    created_at timestamptz not null default now()
);

alter table public.host_profiles
    enable row level security;

revoke all on public.host_profiles
    from anon, authenticated;

commit;
