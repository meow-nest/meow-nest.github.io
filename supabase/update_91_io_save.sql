-- update_91：省資料庫硬碟讀寫（Disk IO 快用完，網站變很卡）
-- 1. members 加 couple_id 索引：每次讀成員、即時通知檢查權限都會照小窩找成員，以前要整張表一列一列看（被看了 500 萬次）
-- 2. 股市K線（stock_history）加快取：以前每個人每次打開都要把好幾天的每分鐘價格全部讀一遍（硬碟讀寫最多的就是它），
--    現在同一檔、同一種K線在同一分鐘（日K／小時K 5 分鐘）內只算一次，其他人直接拿算好的
create index if not exists members_couple_idx on public.members (couple_id);

create table if not exists public.stock_hist_cache (
  sym text not null, r text not null, k bigint not null, data json not null,
  primary key (sym, r)
);
alter table public.stock_hist_cache enable row level security;   -- 沒有 policy：只有函式讀得到
revoke all on public.stock_hist_cache from anon, authenticated;

-- 原本算K線的函式改名成 stock_history_calc（只在第一次跑時改名）
do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'stock_history_calc') then
    alter function public.stock_history(text, text) rename to stock_history_calc;
  end if;
end $$;
revoke all on function public.stock_history_calc(text, text) from public, anon, authenticated;

create or replace function public.stock_history(p_sym text, p_range text) returns json
language plpgsql security definer set search_path = public as $$
declare lt bigint; key bigint; c stock_hist_cache; res json;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if p_sym is null or p_range is null or length(p_range) > 4 then raise exception 'bad_args'; end if;
  select max(t) into lt from stock_ticks;
  key := case when p_range in ('1m', 'tl', '5m', '3h') then coalesce(lt, 0) else coalesce(lt, 0) / 5 end;
  select * into c from stock_hist_cache where sym = p_sym and r = p_range;
  if found and c.k = key then return c.data; end if;
  res := stock_history_calc(p_sym, p_range);   -- 這裡面會檢查代號對不對
  insert into stock_hist_cache (sym, r, k, data) values (p_sym, p_range, key, res)
    on conflict (sym, r) do update set k = excluded.k, data = excluded.data;
  return res;
end $$;
revoke all on function public.stock_history(text, text) from public, anon;
grant execute on function public.stock_history(text, text) to authenticated;
