begin;

alter table public.accounts
    add column if not exists auth_user_id uuid
        unique references auth.users(id) on delete set null;

alter table public.accounts
    alter column password_hash drop not null;

create or replace function public.link_auth_user_to_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_full_name text;
    v_first_name text;
    v_last_name text;
    v_account_id uuid;
begin
    if new.email is null then
        raise exception 'ParkMitra accounts require an email address';
    end if;

    v_full_name := nullif(trim(new.raw_user_meta_data ->> 'full_name'), '');
    if v_full_name is null then
        v_full_name := split_part(new.email, '@', 1);
    end if;

    v_first_name := split_part(v_full_name, ' ', 1);
    v_last_name := nullif(
        trim(substr(v_full_name, length(v_first_name) + 1)),
        ''
    );
    v_last_name := coalesce(v_last_name, v_first_name);

    update public.accounts
    set email = lower(trim(new.email)),
        first_name = v_first_name,
        last_name = v_last_name
    where auth_user_id = new.id
    returning id into v_account_id;

    if v_account_id is not null then
        return new;
    end if;

    insert into public.accounts (
        id,
        auth_user_id,
        role,
        first_name,
        last_name,
        email,
        password_hash
    )
    values (
        new.id,
        new.id,
        'user',
        v_first_name,
        v_last_name,
        lower(trim(new.email)),
        null
    )
    on conflict (email) do update
        set auth_user_id = excluded.auth_user_id,
            first_name = excluded.first_name,
            last_name = excluded.last_name
        where public.accounts.auth_user_id is null
           or public.accounts.auth_user_id = excluded.auth_user_id
    returning id into v_account_id;

    if v_account_id is null then
        raise exception 'Email is already linked to another authentication account';
    end if;

    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.link_auth_user_to_account();

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
    after update of email, raw_user_meta_data on auth.users
    for each row execute function public.link_auth_user_to_account();

commit;
