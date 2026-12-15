-- 喵喵小窩 更新 119：家人版默契大考驗（3 個人以上的家人小窩）
--   家人 3 人以上時，默契大考驗改成「跟目前選的家人兩人一組」答題（跟其他雙人遊戲一樣換對象），
--   存檔是 game_state 'moqi:<uid前8碼>-<uid前8碼>'。兩個人選一樣，伺服器就幫全家的小魚乾 +1，
--   全家一天共用 20 條上限（跟兩人小窩一樣記在 'moqi' 存檔的 hd）。
--   配對存檔裡的 hearts 前端改不了（伺服器一律改回 0）；只能改自己的答案。可以重複跑。

-- 幫全家 +1（一天最多 20，跟原本的默契大考驗共用上限）
create or replace function public.moqi_family_award(p_cid uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare st jsonb; td text := lv_today()::text; cnt int := 0; h int := 0;
begin
  select state into st from game_state where couple_id = p_cid and game = 'moqi' for update;
  if st is not null then
    if (st->'hd'->>'d') = td and jsonb_typeof(st->'hd'->'n') = 'number' then cnt := (st->'hd'->>'n')::int; end if;
    if jsonb_typeof(st->'hearts') = 'number' then h := floor((st->>'hearts')::numeric)::int; end if;
  end if;
  if cnt >= 20 then return false; end if;
  perform set_config('meow.lvbonus', '1', true);   -- 跳過 moqi_guard（這是伺服器自己加的）
  if st is null then
    insert into game_state (couple_id, game, state) values (p_cid, 'moqi',
      jsonb_build_object('hearts', 1, 'round', 0, 'ans', '{}'::jsonb, 'hd', jsonb_build_object('d', td, 'n', 1)))
    on conflict (couple_id, game) do nothing;
  else
    update game_state set state = jsonb_set(jsonb_set(state, '{hearts}', to_jsonb(h + 1)), '{hd}', jsonb_build_object('d', td, 'n', cnt + 1)),
      version = version + 1, updated_at = now()
    where couple_id = p_cid and game = 'moqi';
  end if;
  perform set_config('meow.lvbonus', '', true);
  return true;
end $$;
revoke all on function public.moqi_family_award(uuid) from public, anon, authenticated;

-- 配對存檔的檢查
create or replace function public.moqi_pair_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); sfx text; pa text; pb text; ua uuid; ub uuid; ors int; nrs int; u text; a jsonb; b jsonb;
begin
  if new.game not like 'moqi:%' or jsonb_typeof(new.state) <> 'object' then return new; end if;
  if me is null then return new; end if;
  sfx := substr(new.game, 6); pa := split_part(sfx, '-', 1); pb := split_part(sfx, '-', 2);
  if length(pa) <> 8 or length(pb) <> 8 or pa >= pb then raise exception 'bad_pair'; end if;
  select user_id into ua from members where couple_id = new.couple_id and left(user_id::text, 8) = pa limit 1;
  select user_id into ub from members where couple_id = new.couple_id and left(user_id::text, 8) = pb limit 1;
  if ua is null or ub is null or me not in (ua, ub) then raise exception 'not_yours'; end if;
  -- 小魚乾不存在配對存檔裡
  new.state := jsonb_set(new.state, '{hearts}', '0'::jsonb);
  ors := case when tg_op = 'UPDATE' and jsonb_typeof(old.state->'round') = 'number' then (old.state->>'round')::int else 0 end;
  nrs := case when jsonb_typeof(new.state->'round') = 'number' then (new.state->>'round')::int else 0 end;
  if tg_op = 'UPDATE' and nrs = ors then
    -- 同一題：只能改自己的答案
    for u in select x from jsonb_object_keys(case when jsonb_typeof(new.state->'ans') = 'object' then new.state->'ans' else '{}' end) x loop
      if u <> me::text and (new.state->'ans'->u) is distinct from (old.state->'ans'->u) then raise exception 'not_yours'; end if;
    end loop;
  end if;
  -- 換下一題：上一題兩個人都答了、而且一樣 → 全家 +1
  if tg_op = 'UPDATE' and nrs = ors + 1 then
    a := old.state->'ans'->(ua::text); b := old.state->'ans'->(ub::text);
    if a is not null and b is not null and (a->>'r') = ors::text and (b->>'r') = ors::text and (a->>'c') is not distinct from (b->>'c') then
      perform moqi_family_award(new.couple_id);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists moqi_pair_guard on public.game_state;
create trigger moqi_pair_guard before insert or update of state on public.game_state for each row execute function public.moqi_pair_guard();
revoke all on function public.moqi_pair_guard() from public, anon, authenticated;

select '家人版默契大考驗好了（update_119）' as result;
