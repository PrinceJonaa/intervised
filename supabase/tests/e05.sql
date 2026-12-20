-- Run on an isolated Postgres or Supabase instance after the reporting migration.
begin;
set local role service_role;
insert into public.studio_commercial_versions(receipt,version,currency,quoted,accepted,invoiced,received,refunded,delivered,cancelled)
select 'test-e05',1,'USD',45000,true,45000,25000,0,false,false from generate_series(1,2)
on conflict do nothing;
do $$ begin
 if (select count(*) from public.studio_commercial_versions where receipt='test-e05')<>1 then raise exception 'Duplicate receipt'; end if;
end $$;
reset role;
do $$ declare r text; begin
 foreach r in array array['anon','authenticated'] loop
  if has_table_privilege(r,'public.studio_commercial_versions','SELECT,INSERT,UPDATE,DELETE') then raise exception 'Exposed role %',r; end if;
 end loop;
end $$;
rollback;
