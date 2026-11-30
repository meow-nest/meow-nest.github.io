-- 喵喵小窩 更新 96：再省硬碟讀寫（11/30 晚上 check_io 看到的）
--   1. 遊戲存檔的廣播（更新 95）以前把整份存檔（最多 20KB）一起放進 realtime.messages，
--      一下午就寫了 68MB。現在存檔超過 1KB 只廣播「哪個遊戲、第幾版」，手機收到再自己讀一次。
--   2. 成員只改了 updated_at（在線時間）時不廣播（以前每次都讓全小窩的手機重抓成員名單）。
--      已讀（last_read）、名字、貓、加入離開照樣廣播。
--   3. 開新小窩檢查上限時，「有在用的小窩」數量 60 秒內重用上次算的結果（以前每開一個都把整個小窩表掃一遍）。
--   可以重複執行。

create or replace function public.rt_couple_bc() returns trigger
language plpgsql security definer set search_path = public as $$
declare cid uuid; pl jsonb;
begin
  if TG_TABLE_NAME = 'messages' then
    cid := NEW.couple_id; pl := jsonb_build_object('t', 'msg', 'r', to_jsonb(NEW));
  elsif TG_TABLE_NAME = 'game_state' then
    cid := NEW.couple_id;
    if octet_length(NEW.state::text) <= 1000 then
      pl := jsonb_build_object('t', 'st', 'g', NEW.game, 'v', NEW.version, 's', NEW.state);
    else
      pl := jsonb_build_object('t', 'st', 'g', NEW.game, 'v', NEW.version);   -- 太大：手機自己讀
    end if;
  else
    if TG_OP = 'UPDATE' and (to_jsonb(NEW) - 'updated_at') = (to_jsonb(OLD) - 'updated_at') then
      return null;   -- 只有在線時間變了，不用通知大家
    end if;
    cid := coalesce(NEW.couple_id, OLD.couple_id); pl := jsonb_build_object('t', 'mem');
  end if;
  if cid is not null then
    begin
      perform realtime.send(pl, 'db', 'couple-' || cid::text, true);
    exception when others then null;
    end;
  end if;
  return null;
end $$;
revoke all on function public.rt_couple_bc() from public, anon, authenticated;

-- 房間存檔也一樣：太大就只說第幾版
create or replace function public.rt_party_bc() returns trigger
language plpgsql security definer set search_path = public as $$
declare rid uuid; pl jsonb;
begin
  if TG_TABLE_NAME = 'party_rooms' then
    rid := NEW.id;
    pl := case when octet_length(NEW.state::text) <= 1000
      then jsonb_build_object('t', 'st', 'v', NEW.version, 's', NEW.state)
      else jsonb_build_object('t', 'st', 'v', NEW.version) end;
  else
    rid := coalesce(NEW.room_id, OLD.room_id); pl := jsonb_build_object('t', 'mem');
  end if;
  if rid is not null then
    begin
      perform realtime.send(pl, 'db', 'party-' || rid::text, true);
    exception when others then null;
    end;
  end if;
  return null;
end $$;
revoke all on function public.rt_party_bc() from public, anon, authenticated;

-- 有在用的小窩數量：60 秒內重用
create table if not exists public.nest_count_cache (id int primary key default 1, n int not null, at timestamptz not null);
alter table public.nest_count_cache enable row level security;
revoke all on public.nest_count_cache from public, anon, authenticated;

create or replace function public.nest_active_cached() returns int
language plpgsql security definer set search_path = public as $$
declare c record; n int;
begin
  select * into c from nest_count_cache where id = 1;
  if c.at is not null and c.at > now() - interval '60 seconds' then return c.n; end if;
  n := nest_active_count();
  insert into nest_count_cache(id, n, at) values (1, n, now()) on conflict (id) do update set n = excluded.n, at = excluded.at;
  return n;
end $$;
revoke all on function public.nest_active_cached() from public, anon, authenticated;

create or replace function public.limit_couples() returns trigger
language plpgsql security definer set search_path = public as $$
declare mx int;
begin
  select value into mx from app_settings where key = 'max_couples';
  if mx is not null and nest_active_cached() >= mx then raise exception 'site_full'; end if;
  return new;
end $$;

select '省硬碟更新好了（更新 96）' as result;
