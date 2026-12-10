-- ======================== update_109_party_bc_loop.sql ========================
-- 喵喵小窩 更新 109（12/10）：修「跟其他小窩的朋友一起玩」房間裡的無限循環
--   問題：party_mine 每次都會 update party_members 的 cat／name（就算沒變），
--         party_members 的 AFTER UPDATE trigger（rt_bc_pmem，更新 95）就廣播「成員變了」給房間裡每個人，
--         每支手機收到就再呼叫 party_mine → 又 update → 又廣播……兩個人在同一間時請求越滾越多。
--         12/10 新主機的流量限制一天擋下約 1200 次 party_mine，都是這個循環。
--   這次：party_members 只有「真的有變」（進出房間、換貓、改名）才廣播，前端不用改，舊版 App 也一起好。
--   可以重複執行

drop trigger if exists rt_bc_pmem on public.party_members;
drop trigger if exists rt_bc_pmem_u on public.party_members;
create trigger rt_bc_pmem after insert or delete on public.party_members
  for each row execute function public.rt_party_bc();
create trigger rt_bc_pmem_u after update on public.party_members
  for each row when (old.* is distinct from new.*) execute function public.rt_party_bc();

select '房間廣播循環修好了（update_109）' as result;
