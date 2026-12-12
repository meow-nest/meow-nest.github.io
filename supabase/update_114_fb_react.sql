-- ======================== update_114_fb_react.sql ========================
-- 回報信箱的表情回應（像 IG 私訊）：站長可以對使用者說的話放一個表情、使用者也可以對站長的回覆放一個表情。
-- 表情存在 feedback.thread 那一句裡的 "r"（heart／thumb／paw／star／happy／cry），每一句只有對方能放一個，傳空的＝拿掉。
-- 站長對「最後一句」放表情（例如對方說謝謝）＝當作回覆了，自動標成已處理。表情不會發推播。
-- 新主機的 rpc-allowlist.json 要加 feedback_react、admin_feedback_react。

create or replace function public.fb_react_ok(p_r text) returns boolean
language sql immutable as $$ select p_r in ('heart','thumb','paw','star','happy','cry') $$;
revoke all on function public.fb_react_ok(text) from public, anon, authenticated;

-- 使用者：對站長的回覆放表情（p_i 從 0 開始）
create or replace function public.feedback_react(p_id bigint, p_i int, p_r text) returns json
language plpgsql security definer set search_path = public as $$
declare f record; v_r text := nullif(trim(coalesce(p_r, '')), '');
begin
  if v_r is not null and not fb_react_ok(v_r) then return json_build_object('error', 'bad'); end if;
  select * into f from feedback where id = p_id and user_id = auth.uid();
  if f.id is null then return json_build_object('error', 'not_found'); end if;
  if p_i is null or p_i < 0 or p_i >= jsonb_array_length(f.thread) or f.thread->p_i->>'by' is distinct from 'a' then return json_build_object('error', 'bad_i'); end if;
  update feedback set thread = jsonb_set(thread, array[p_i::text],
    case when v_r is null then (thread->p_i) - 'r' else (thread->p_i) || jsonb_build_object('r', v_r) end) where id = p_id;
  return json_build_object('ok', true);
end $$;
revoke all on function public.feedback_react(bigint, int, text) from public, anon;
grant execute on function public.feedback_react(bigint, int, text) to authenticated;

-- 站長：對使用者說的話放表情
create or replace function public.admin_feedback_react(p_id bigint, p_i int, p_r text) returns json
language plpgsql security definer set search_path = public as $$
declare f record; v_r text := nullif(trim(coalesce(p_r, '')), ''); v_last boolean;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  if v_r is not null and not fb_react_ok(v_r) then return json_build_object('error', 'bad'); end if;
  select * into f from feedback where id = p_id;
  if f.id is null then return json_build_object('error', 'not_found'); end if;
  if p_i is null or p_i < 0 or p_i >= jsonb_array_length(f.thread) or f.thread->p_i->>'by' is distinct from 'u' then return json_build_object('error', 'bad_i'); end if;
  v_last := p_i = jsonb_array_length(f.thread) - 1;
  update feedback set thread = jsonb_set(thread, array[p_i::text],
      case when v_r is null then (thread->p_i) - 'r' else (thread->p_i) || jsonb_build_object('r', v_r) end),
    done = case when v_r is not null and v_last then true else done end,
    wip = case when v_r is not null and v_last then false else wip end
  where id = p_id;
  return json_build_object('ok', true);
end $$;
revoke all on function public.admin_feedback_react(bigint, int, text) from public, anon;
grant execute on function public.admin_feedback_react(bigint, int, text) to authenticated;

select '回報信箱加上表情回應' as result;
