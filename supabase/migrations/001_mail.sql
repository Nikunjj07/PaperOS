create table public.mailboxes (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id),
 slug text not null unique,
 settings jsonb not null default '{}',
 created_at timestamptz not null default now()
);
create table public.letters (
 id uuid primary key default gen_random_uuid(),
 mailbox uuid not null references public.mailboxes,
 request_id uuid not null,
 content jsonb not null,
 created_at timestamptz not null default now(),
 available_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','claimed','printing','uncertain','printed')),
 token uuid, retrying boolean not null default false,
 changed timestamptz not null default now(),
 printed_at timestamptz,
 unique(mailbox,request_id)
);
create index queue on public.letters(mailbox,status,available_at,created_at,id);
create index archive on public.letters(mailbox,printed_at desc);
create unique index single_job on public.letters(mailbox) where status in ('claimed','printing','uncertain');
create table public.intake (
 fingerprint text primary key, hits integer not null, expires timestamptz not null
);
create table public.staging (
 path text primary key, created_at timestamptz not null default now()
);
alter table public.mailboxes enable row level security;
alter table public.letters enable row level security;
alter table public.intake enable row level security;
alter table public.staging enable row level security;
revoke all on public.mailboxes,public.letters,public.intake,public.staging from public,anon,authenticated;
grant select,insert,update,delete on public.mailboxes,public.letters,public.intake,public.staging to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('paperos','paperos',false,1500000,array['image/png']);

-- Only the server role may call this function. All writes serialize on one mailbox.
create function public.mail_op(box text, owner_uid uuid, action text, args jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
 m public.mailboxes; l public.letters; n integer; t timestamptz; stale jsonb;
begin
 select * into m from public.mailboxes where slug=box and owner_id=owner_uid for update;
 if not found then return '{"error":403}'; end if;
 t:=clock_timestamp();
 if action='prefs' then return m.settings; end if;
 if action='save' then
  update public.mailboxes set settings=args where id=m.id;
  return '{}';
 end if;
 if action in ('reserve','send') then
  if exists(select from public.letters where mailbox=m.id and request_id=(args->>'key')::uuid) then return '{"duplicate":true}'; end if;
  if m.settings->>'accepting'='false' then return '{"error":423}'; end if;
  if action='reserve' then
   delete from public.intake where expires<=t;
   insert into public.intake values(args->>'fingerprint',1,t+interval '1 hour')
    on conflict(fingerprint) do update set hits=public.intake.hits+1 returning hits into n;
   if n>(args->>'limit')::int then return '{"error":429}'; end if;
   select coalesce(jsonb_agg(path),'[]') into stale from
    (select path from public.staging where created_at<t-interval '1 hour' and path like owner_uid::text||'/%' limit 12) s;
   insert into public.staging(path) select jsonb_array_elements_text(args->'paths');
   return jsonb_build_object('settings',m.settings,'stale',stale);
  end if;
  if args->'settings'<>m.settings then return '{"error":409}'; end if;
  if (args->'content'->>'scheduled')::timestamptz<=t then return '{"error":422}'; end if;
  insert into public.letters(mailbox,request_id,content,available_at)
   values(m.id,(args->>'key')::uuid,args->'content',coalesce((args->'content'->>'scheduled')::timestamptz,t));
  delete from public.staging where path in (select jsonb_array_elements_text(args->'paths'));
  return '{}';
 end if;
 if action='cleanup' then
  delete from public.staging where path in (select jsonb_array_elements_text(args->'paths')) and created_at<t-interval '1 hour';
  return '{}';
 end if;
 if action='archive' then
  return jsonb_build_object('items',coalesce((select jsonb_agg(a) from (
   select id,printed_at from public.letters where mailbox=m.id and status='printed'
    order by printed_at desc,id limit 20 offset (args->>'offset')::integer
  ) a),'[]'));
 end if;
 if action='view' then
  select * into l from public.letters where mailbox=m.id and status='printed' and id=(args->>'id')::uuid;
  if not found then return '{"error":404}'; end if;
  return jsonb_build_object('content',l.content,'date',l.created_at);
 end if;
 update public.letters set status=case when retrying then 'uncertain' else 'pending' end,token=case when retrying then token end where mailbox=m.id and status='claimed' and changed<t-interval '2 minutes';
 update public.letters set status='uncertain' where mailbox=m.id and status='printing' and changed<t-interval '5 minutes';
 select * into l from public.letters where mailbox=m.id and status in ('claimed','printing','uncertain');
 if action='stats' then
  return (select jsonb_build_object(
    'available',count(*) filter(where status='pending' and available_at<=t),
    'scheduled',count(*) filter(where status='pending' and available_at>t),
    'printed',count(printed_at),'last',max(printed_at),'settings',m.settings,
    'active',l.status,'token',case when l.status='uncertain' then l.token end
  ) from public.letters where mailbox=m.id);
 end if;
 if action='claim' then
  if l.id is not null then return '{"error":409}'; end if;
  select * into l from public.letters where mailbox=m.id and status='pending' and available_at<=t
   order by available_at,created_at,id limit 1 for update;
  if not found then return '{"error":404}'; end if;
 elsif l.token is null or l.token is distinct from (args->>'token')::uuid then return '{"error":409}';
 end if;
 if action='claim' or (action='retry' and l.status='uncertain') then
  update public.letters set status='claimed',changed=t,retrying=(action='retry'),token=gen_random_uuid() where id=l.id returning * into l;
  return jsonb_build_object('content',l.content,'token',l.token,'date',l.created_at);
 elsif action='release' and l.status='claimed' then
  update public.letters set status=case when retrying then 'uncertain' else 'pending' end,token=case when retrying then token end where id=l.id;
 elsif action='start' and l.status='claimed' then
  update public.letters set status='printing',changed=t where id=l.id;
 elsif action='uncertain' and l.status='printing' then
  update public.letters set status='uncertain',changed=t where id=l.id;
 elsif action='confirm' and l.status in ('printing','uncertain') then
  update public.letters set status='printed',token=null,printed_at=t where id=l.id;
 else return '{"error":409}';
 end if;
 return '{}';
end $$;
revoke execute on function public.mail_op from public,anon,authenticated;
grant execute on function public.mail_op to service_role;
