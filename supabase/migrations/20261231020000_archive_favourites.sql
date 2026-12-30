alter table public.letters add column favourite boolean not null default false;
create index favourite_archive on public.letters(mailbox, printed_at desc, id)
  where status='printed' and favourite;

create function public.archive_op(box text, owner_uid uuid, action text, args jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare mid uuid;
begin
  select id into mid from public.mailboxes where slug=box and owner_id=owner_uid;
  if not found then return '{"error":403}'; end if;
  if action='favourite' then
    update public.letters set favourite=(args->>'favourite')::boolean
      where mailbox=mid and status='printed' and id=(args->>'id')::uuid;
    if not found then return '{"error":404}'; end if;
    return '{}';
  elsif action='archive' then
    return jsonb_build_object('items',coalesce((select jsonb_agg(a) from (
      select id,printed_at,favourite from public.letters where mailbox=mid and status='printed'
        and (not coalesce((args->>'favourites')::boolean,false) or favourite)
      order by printed_at desc,id limit 20 offset (args->>'offset')::integer
    ) a),'[]'));
  end if;
  return '{"error":403}';
end $$;
revoke execute on function public.archive_op from public,anon,authenticated;
grant execute on function public.archive_op to service_role;
