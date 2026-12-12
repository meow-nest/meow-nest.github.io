-- 唯讀檢查：有人點了別的小窩的邀請連結、再回到原本的小窩後，「我的貓、夾娃娃、貓貓的一生」等個人紀錄不見了。
-- 後台「接回帳號」找不到舊帳號時用（通常是舊帳號還留在 ta 誤點進去的那個小窩，或已經不在任何小窩但很久沒說話）。
-- 用法：把下面每段的 'XXXXXX' 換成那個小窩的邀請碼（邀請碼不要寫進倉庫），在新主機的資料庫跑。只有查詢，不會改任何東西。

-- 1. 這個小窩現在的成員
select '1 現在成員' as part, m.user_id, m.name, m.cat, m.created_at as joined
  from members m join couples c on c.id = m.couple_id
 where c.code = upper('XXXXXX')
 order by m.created_at;

-- 2. 在這個小窩說過話、但現在不是這個小窩成員的帳號：現在在哪裡（在別的小窩＝後台工具不能接，要用下面的做法）
with c as (select id from couples where code = upper('XXXXXX')),
olds as (
  select s.sender as uid, s.name, s.created_at as at from messages s, c where s.couple_id = c.id and s.sender is not null
  union all
  select g.uid, g.name, g.at from merge_gone g, c where g.couple_id = c.id
)
select '2 以前的帳號' as part, o.uid, (array_agg(o.name order by o.at desc))[1] as name, count(*) as msgs, max(o.at) as last_here,
       oc.code as now_in_code, oc.created_at as that_nest_created,
       (select g.state->>'mode' from game_state g where g.couple_id = oc.id and g.game = 'room') as that_mode,
       (select count(*) from members x where x.couple_id = oc.id) as that_members,
       om.created_at as joined_that_nest
  from olds o
  left join members om on om.user_id = o.uid
  left join couples oc on oc.id = om.couple_id
 where not exists (select 1 from members x, c where x.user_id = o.uid and x.couple_id = c.id)
 group by o.uid, oc.code, oc.created_at, oc.id, om.created_at
 order by max(o.at) desc
 limit 20;

-- 3. 這個小窩的存檔裡，每個帳號（以前的＋現在的）留下多少份資料（用 uid 前 8 碼找）
with c as (select id from couples where code = upper('XXXXXX')),
who as (
  select distinct s.sender as uid from messages s, c where s.couple_id = c.id and s.sender is not null
  union select m.user_id from members m, c where m.couple_id = c.id
  union select g.uid from merge_gone g, c where g.couple_id = c.id
)
select '3 存檔' as part, w.uid, left(w.uid::text, 8) as uid8,
       count(gs.game) as saves, string_agg(gs.game, ', ' order by gs.game) as games
  from who w cross join c
  left join game_state gs on gs.couple_id = c.id
   and (gs.game like '%' || left(w.uid::text, 8) || '%' or gs.state::text like '%' || left(w.uid::text, 8) || '%')
 group by w.uid
 order by saves desc;

-- 4. 這個邀請碼有沒有被刪過（刪掉又重開的話，舊存檔已經不在了）
select '4 刪除紀錄' as part, d.at, d.mode, d.n, d.names, d.created_at
  from couple_dellog d where d.code = upper('XXXXXX') order by d.at desc;

-- 找到舊帳號（舊）和現在的帳號（新）以後，接回的做法（要改資料，請確認過再跑）：
--   舊帳號還在別的小窩時，先把它移出那個小窩：
--     delete from members where user_id = '舊的 uid';
--     （那個小窩只剩它一個人、又不是站長小窩的話，可以一起刪掉空的小窩：
--      delete from couples c where c.code = '那個小窩的邀請碼' and not exists (select 1 from members m where m.couple_id = c.id) and not coalesce(c.is_owner,false);）
--   再接回：
--     select public.user_merge2('舊的 uid', '新的 uid');
