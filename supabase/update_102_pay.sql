-- 喵喵小窩 更新 102：贊助的付款方式（收款碼／收款連結），站長在後台自己新增、修改、關掉
--  為什麼不放在前端倉庫：倉庫是公開的，推上去就會一直留在 GitHub 紀錄裡；放在資料庫，想撤掉就真的刪得掉，換碼也不用發布新版。
--  不存圖片：存 QR code 裡面的「內容文字」（用手機掃站長的收款碼就看得到那串字），前端自己畫成 QR code。
--  API：
--    pay_list()                                                        → [{id, label, qr, url, note}]，只列開著的，照 sort 排；有登入的人都能看
--    admin_pay_list()                                                  → 全部（含關著的），多 on、sort
--    admin_pay_save(p_id, p_label, p_qr, p_url, p_note, p_on, p_sort)  → {ok, id}／{error}；p_id 傳 null＝新增
--    admin_pay_delete(p_id)                                            → {ok}／{error}
--  限制：label（例如「街口支付」）1～12 字；qr 最多 1000 字；url 空白或 https:// 開頭、最多 500 字；note 最多 40 字；最多 10 個。
--  錯誤：too_long、bad_url（不是 https://）、empty（qr 和 url 都空白）、not_found、too_many；不是站長小窩 → 例外 not_owner。
--  ⚠ 跑在新主機的資料庫。可以重複執行。

create table if not exists public.pay_methods (
  id bigint generated always as identity primary key,
  label text not null check (char_length(label) between 1 and 12),
  qr text not null default '' check (char_length(qr) <= 1000),
  url text not null default '' check (char_length(url) <= 500 and (url = '' or url like 'https://%')),
  note text not null default '' check (char_length(note) <= 40),
  is_on boolean not null default true,
  sort int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pay_methods enable row level security;  -- 沒有 policy：只能透過函式

create or replace function public.pay_list() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', id, 'label', label, 'qr', qr, 'url', url, 'note', note) order by sort, id), '[]'::json)
    from pay_methods where is_on
$$;

create or replace function public.admin_pay_list() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  return coalesce((select json_agg(json_build_object('id', id, 'label', label, 'qr', qr, 'url', url, 'note', note, 'on', is_on, 'sort', sort, 'at', updated_at) order by sort, id) from pay_methods), '[]'::json);
end $$;

create or replace function public.admin_pay_save(p_id bigint, p_label text, p_qr text, p_url text, p_note text, p_on boolean, p_sort int) returns json
language plpgsql security definer set search_path = public as $$
declare l text := btrim(coalesce(p_label, '')); q text := btrim(coalesce(p_qr, '')); u text := btrim(coalesce(p_url, '')); n text := btrim(coalesce(p_note, '')); v_id bigint;
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  if l = '' or (q = '' and u = '') then return json_build_object('error', 'empty'); end if;
  if char_length(l) > 12 or char_length(q) > 1000 or char_length(u) > 500 or char_length(n) > 40 then return json_build_object('error', 'too_long'); end if;
  if u <> '' and u not like 'https://%' then return json_build_object('error', 'bad_url'); end if;
  if p_id is null then
    if (select count(*) from pay_methods) >= 10 then return json_build_object('error', 'too_many'); end if;
    insert into pay_methods (label, qr, url, note, is_on, sort) values (l, q, u, n, coalesce(p_on, true), coalesce(p_sort, 0)) returning id into v_id;
  else
    update pay_methods set label = l, qr = q, url = u, note = n, is_on = coalesce(p_on, is_on), sort = coalesce(p_sort, sort), updated_at = now()
     where id = p_id returning id into v_id;
    if v_id is null then return json_build_object('error', 'not_found'); end if;
  end if;
  return json_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.admin_pay_delete(p_id bigint) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not is_site_owner() then raise exception 'not_owner'; end if;
  delete from pay_methods where id = p_id;
  if not found then return json_build_object('error', 'not_found'); end if;
  return json_build_object('ok', true);
end $$;

revoke all on function public.pay_list() from public, anon;
revoke all on function public.admin_pay_list() from public, anon;
revoke all on function public.admin_pay_save(bigint, text, text, text, text, boolean, int) from public, anon;
revoke all on function public.admin_pay_delete(bigint) from public, anon;
grant execute on function public.pay_list() to authenticated;
grant execute on function public.admin_pay_list() to authenticated;
grant execute on function public.admin_pay_save(bigint, text, text, text, text, boolean, int) to authenticated;
grant execute on function public.admin_pay_delete(bigint) to authenticated;

select '更新 102：贊助的付款方式 🐾' as result;
