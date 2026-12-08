-- 032: Coach brand colour (replaces the HC gold in the app for the coach and their clients).
-- Safe to run more than once.

alter table public.coach_brand add column if not exists brand_color text
    check (brand_color is null or brand_color ~ '^#[0-9a-fA-F]{6}$');

create or replace function public.brand_for(p_client uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
    v_me uuid := auth.uid();
    v_coach uuid;
    b public.coach_brand%rowtype;
    v_name text;
begin
    if v_me is null then
        return null;
    end if;
    if p_client is not null and p_client <> v_me then
        if not public.is_trainer_of(p_client) then
            return null;
        end if;
        v_coach := v_me;
    elsif public.is_trainer() then
        v_coach := v_me;
    else
        select tc.trainer_id into v_coach from public.trainer_clients tc
        where tc.client_id = v_me and tc.status = 'active'
        order by tc.created_at limit 1;
    end if;
    if v_coach is null then
        return null;
    end if;
    select * into b from public.coach_brand where trainer_id = v_coach;
    select full_name into v_name from public.profiles where id = v_coach;
    return jsonb_build_object('coach_id', v_coach, 'instagram', b.instagram, 'logo_path', b.logo_path,
                              'whatsapp', b.whatsapp, 'coach_name', v_name, 'brand_color', b.brand_color);
end;
$$;
revoke all on function public.brand_for(uuid) from public, anon;
grant execute on function public.brand_for(uuid) to authenticated;

-- Check: should show brand_color (empty until you choose a colour in My brand).
select brand_color from public.coach_brand;
