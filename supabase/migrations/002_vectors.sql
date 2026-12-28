begin;
create extension if not exists vector;
alter table public.memories add column embedding vector;
create function public.copy_embedding() returns trigger language plpgsql
set search_path=public,extensions,pg_catalog as $$
begin
  select (m->>'vector')::vector into new.embedding
  from public.projects p, jsonb_array_elements(p.payload->'memories') m
  where p.id=new.project_id and p.owner_id=new.owner_id and m->>'id'=new.id::text
    and jsonb_array_length(m->'vector')>0;
  return new;
end;
$$;
revoke all on function public.copy_embedding() from public,anon,authenticated;
create trigger populate_embedding before insert on public.memories
for each row execute function public.copy_embedding();
commit;
