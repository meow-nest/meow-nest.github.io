-- 喵喵小窩 更新 95：即時更新改成「資料庫有變動時主動廣播」（減輕資料庫負擔）
--   以前每支手機都用 postgres_changes 請資料庫「盯著」messages、game_state、members（房間是 party_rooms、party_members），
--   每有一筆變動，Realtime 要幫每一支在盯的手機各檢查一次權限 → 人一多資料庫記憶體、CPU 就爆（11/30 凌晨當掉）。
--   現在改成：表格有變動時，trigger 用 realtime.send 往那個小窩（或房間）的私人頻道廣播一次，
--   手機只要收聽頻道就好，權限只在加入頻道時檢查一次。
--   前端看到 rt_db_ver() 存在才會改用新方式；這個 SQL 沒跑之前，前端照舊用 postgres_changes，不會壞。
--   可以重複執行。

create or replace function public.rt_db_ver() returns int language sql immutable as $$ select 1 $$;
revoke all on function public.rt_db_ver() from public, anon;
grant execute on function public.rt_db_ver() to authenticated;

-- 小窩：聊天訊息（新增）、遊戲存檔（新增／更新）、成員（任何變動）
create or replace function public.rt_couple_bc() returns trigger
language plpgsql security definer set search_path = public as $$
declare cid uuid; pl jsonb;
begin
  if TG_TABLE_NAME = 'messages' then
    cid := NEW.couple_id; pl := jsonb_build_object('t', 'msg', 'r', to_jsonb(NEW));
  elsif TG_TABLE_NAME = 'game_state' then
    cid := NEW.couple_id; pl := jsonb_build_object('t', 'st', 'g', NEW.game, 'v', NEW.version, 's', NEW.state);
  else
    cid := coalesce(NEW.couple_id, OLD.couple_id); pl := jsonb_build_object('t', 'mem');
  end if;
  if cid is not null then
    begin
      perform realtime.send(pl, 'db', 'couple-' || cid::text, true);
    exception when others then null;   -- 廣播失敗不能讓存檔、傳訊息失敗
    end;
  end if;
  return null;
end $$;
revoke all on function public.rt_couple_bc() from public, anon, authenticated;

drop trigger if exists rt_bc_msg on public.messages;
create trigger rt_bc_msg after insert on public.messages for each row execute function public.rt_couple_bc();
drop trigger if exists rt_bc_state on public.game_state;
create trigger rt_bc_state after insert or update on public.game_state for each row execute function public.rt_couple_bc();
drop trigger if exists rt_bc_mem on public.members;
create trigger rt_bc_mem after insert or update or delete on public.members for each row execute function public.rt_couple_bc();

-- 跟其他小窩一起玩的房間：房間存檔（更新）、房間成員（任何變動）
create or replace function public.rt_party_bc() returns trigger
language plpgsql security definer set search_path = public as $$
declare rid uuid; pl jsonb;
begin
  if TG_TABLE_NAME = 'party_rooms' then
    rid := NEW.id; pl := jsonb_build_object('t', 'st', 'v', NEW.version, 's', NEW.state);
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

drop trigger if exists rt_bc_room on public.party_rooms;
create trigger rt_bc_room after update of state, version on public.party_rooms for each row execute function public.rt_party_bc();
drop trigger if exists rt_bc_pmem on public.party_members;
create trigger rt_bc_pmem after insert or update or delete on public.party_members for each row execute function public.rt_party_bc();

select '即時更新改成資料庫主動廣播了（大家更新網站後就會用新方式）' as result;
