begin;

alter table public.garages
    add column if not exists archived_at timestamptz;

create index if not exists garages_active_owner_idx
    on public.garages(owner_id, parking_id)
    where archived_at is null;

commit;
