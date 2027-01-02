-- Only the server can publish shared issues. No personal notes or mailbox data.
create table public.newspaper_issues (
  day date not null check(day >= date '2027-01-01'),
  edition text not null check(edition in ('Morning Post','Curious Times','Slow Times','Afternoon Nonsense')),
  city text not null,
  snapshot jsonb not null check (
    jsonb_typeof(snapshot)='object'
    and (snapshot #>> '{paper,edition}') is not distinct from edition
    and (snapshot #>> '{paper,day}') is not distinct from to_char(day,'YYYY-MM-DD')
    and not (snapshot ? 'notes' or (snapshot->'paper') ? 'notes')
  ),
  primary key(day,edition,city)
);
alter table public.newspaper_issues enable row level security;
revoke all on public.newspaper_issues from public,anon,authenticated,service_role;
grant select,insert on public.newspaper_issues to service_role;

-- Each manually approved strip needs its own transfer window. Never revive a
-- stale or already resolved print, even if a confirmation dialog was left open.
create function public.continue_strip(box text, owner_uid uuid, action text, args jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
  mid uuid;
  t timestamptz;
begin
  select id into mid from public.mailboxes where slug=box and owner_id=owner_uid for update;
  if not found then return '{"error":403}'; end if;
  t:=clock_timestamp();
  update public.letters set changed=t
    where mailbox=mid and token=(args->>'token')::uuid and status='printing'
      and content->>'format'='Newspaper' and action='continue'
      and changed>=t-interval '5 minutes';
  if not found then return '{"error":409}'; end if;
  return '{}';
end $$;
revoke execute on function public.continue_strip from public,anon,authenticated;
grant execute on function public.continue_strip to service_role;
