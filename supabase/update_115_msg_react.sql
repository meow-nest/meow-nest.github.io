-- ======================== update_115_msg_react.sql ========================
-- 聊天室的表情回應（像 IG）：每個人對每則訊息可以放一個表情（heart／thumb／paw／star／happy／cry），
-- 家人小窩每個人都能各放一個，畫面上合在一起顯示（例如 愛心 3）。再放同一個＝拿掉，放別的＝換掉。
-- 存在 msg_reacts（訊息收回／刪掉時跟著刪）。放好後用資料庫廣播 {t:"rx", m:訊息id, u:誰, r:表情或 null} 給小窩每支手機。
-- 新主機的 rpc-allowlist.json 要加 msg_react、msg_reacts。可以重複執行。

create table if not exists public.msg_reacts (
  msg_id bigint not null references public.messages(id) on delete cascade,
  user_id uuid not null,
  couple_id uuid not null,
  r text not null,
  at timestamptz not null default now(),
  primary key (msg_id, user_id)
);
create index if not exists msg_reacts_couple on public.msg_reacts(couple_id, msg_id);
alter table public.msg_reacts enable row level security;   -- 沒有 policy：只能用下面的函式讀寫

-- 放／換／拿掉表情（p_r 空的＝拿掉）
create or replace function public.msg_react(p_msg bigint, p_r text) returns json
language plpgsql security definer set search_path = public as $$
declare v_cid uuid := my_couple(); v_r text := nullif(trim(coalesce(p_r, '')), ''); m record;
begin
  if v_cid is null then return json_build_object('error', 'no_nest'); end if;
  if v_r is not null and v_r not in ('heart','thumb','paw','star','happy','cry') then return json_build_object('error', 'bad'); end if;
  select id, couple_id, sender, kind into m from messages where id = p_msg;
  if m.id is null or m.couple_id is distinct from v_cid then return json_build_object('error', 'not_found'); end if;
  if m.sender is null or m.kind not in ('text','sticker','image','voice','poke','letter') then return json_build_object('error', 'bad_kind'); end if;
  if v_r is null then
    delete from msg_reacts where msg_id = p_msg and user_id = auth.uid();
  else
    insert into msg_reacts(msg_id, user_id, couple_id, r) values (p_msg, auth.uid(), v_cid, v_r)
      on conflict (msg_id, user_id) do update set r = excluded.r, at = now();
  end if;
  begin
    perform realtime.send(jsonb_build_object('t', 'rx', 'm', p_msg, 'u', auth.uid(), 'r', v_r), 'db', 'couple-' || v_cid::text, true);
  exception when others then null;
  end;
  return json_build_object('ok', true);
end $$;
revoke all on function public.msg_react(bigint, text) from public, anon;
grant execute on function public.msg_react(bigint, text) to authenticated;

-- 讀一批訊息的表情（一次最多 300 則）→ [{m, u, r}]
create or replace function public.msg_reacts(p_ids bigint[]) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('m', x.msg_id, 'u', x.user_id, 'r', x.r) order by x.at), '[]'::json)
  from msg_reacts x
  where x.couple_id = my_couple() and x.msg_id = any (p_ids[1:300])
$$;
revoke all on function public.msg_reacts(bigint[]) from public, anon;
grant execute on function public.msg_reacts(bigint[]) to authenticated;

select '聊天室加上表情回應' as result;
