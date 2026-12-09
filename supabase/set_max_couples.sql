-- 調整「最多幾個有在用的小窩」上限（只算單人小窩＋2 人以上的小窩，還在等另一半的不算）
-- 要改成別的數字，就把下面的 4000 改掉再跑（12/9 新主機：4000）。跑完最後一行會顯示現在的數字。
update public.app_settings set value = 4000 where key = 'max_couples';
select '上限改成 ' || (select value from public.app_settings where key = 'max_couples') || '，現在有在用的小窩 ' || public.nest_active_count() as result;
