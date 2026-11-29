-- 唯讀檢查：站長小窩還在不在、有幾個人、最近有沒有小窩被刪（不改任何資料）
select 'owner' as what, c.id::text, '' as info, c.created_at,
       (select count(*) from public.members m where m.couple_id = c.id) as people,
       (select max(m.updated_at) from public.members m where m.couple_id = c.id) as last_seen
  from public.couples c where c.is_owner
union all
select 'deleted_today', d.couple_id::text, d.mode || ' / ' || coalesce(d.reason,''), d.at, d.n, d.last_at
  from public.couple_dellog d where d.at > now() - interval '1 day'
order by 1, 4 desc;
