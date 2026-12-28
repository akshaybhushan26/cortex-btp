begin;
create table public.projects (
  id uuid primary key,
  owner_id uuid not null references auth.users on delete cascade,
  revision bigint not null check (revision>0),
  payload jsonb not null,
  created_at timestamptz not null default now(),
  unique (owner_id,id),
  check (payload ?& array['id','revision','sessions','memories','name']
         and (payload->>'id')::uuid=id and (payload->>'revision')::bigint=revision)
);
create index projects_owner on public.projects(owner_id,created_at desc);
create table public.memories (
  id uuid not null, owner_id uuid not null, project_id uuid not null,
  subject text not null, category text not null, status text not null,
  content text not null, created_at timestamptz not null, updated_at timestamptz not null,
  search tsvector generated always as (to_tsvector('simple',subject||' '||content)) stored,
  primary key(owner_id,project_id,id),
  foreign key (owner_id,project_id) references public.projects(owner_id,id) on delete cascade
);
create unique index unique_decision on public.memories(owner_id,project_id,lower(subject))
  where status='confirmed' and category='decision';
create index memory_search on public.memories using gin(search);
alter table public.projects enable row level security;
alter table public.memories enable row level security;
revoke all on public.projects, public.memories from public,anon,authenticated;
grant select,insert,update,delete on public.projects to authenticated;
grant select on public.memories to authenticated;
create policy project_owner on public.projects for all to authenticated
  using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create policy memory_owner on public.memories for select to authenticated
  using (owner_id=(select auth.uid()));
create function public.project_index() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from public.memories where owner_id=new.owner_id and project_id=new.id;
  insert into public.memories(id,owner_id,project_id,subject,category,status,content,created_at,updated_at)
    select (m->>'id')::uuid,new.owner_id,new.id,m->>'subject',m->>'category',m->>'status',
           m->>'value',(m->>'created')::timestamptz,(m->>'updated')::timestamptz
    from jsonb_array_elements(new.payload->'memories') as m
    where m->>'status'<>'deleted';
  return new;
end;
$$;
revoke all on function public.project_index() from public,anon,authenticated;
create trigger project_index after insert or update of payload on public.projects
for each row execute function public.project_index();
commit;
