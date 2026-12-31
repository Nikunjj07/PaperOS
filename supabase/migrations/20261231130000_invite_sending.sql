-- Keep the existing queue implementation outside the exposed API schema.
create schema paperos_internal;
revoke all on schema paperos_internal from public,anon,authenticated;
grant usage on schema paperos_internal to service_role;
alter function public.mail_op(text,uuid,text,jsonb) set schema paperos_internal;

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  mailbox uuid not null references public.mailboxes on delete cascade,
  label text not null check (length(label) between 1 and 60),
  code_hash text not null check (code_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  session_hash text check (session_hash ~ '^[a-f0-9]{64}$'),
  unique(mailbox,code_hash),
  unique(mailbox,session_hash)
);
alter table public.invitations enable row level security;
revoke all on public.invitations from public,anon,authenticated;
grant select,insert,update,delete on public.invitations to service_role;

create function public.mail_op(box text, owner_uid uuid, action text, args jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
  mid uuid;
  t timestamptz;
  n integer;
  invite_label text;
  new_id uuid;
  allowed boolean;
begin
  if action not in ('invite','invitations','replace','revoke','redeem','access','reserve','send') then
    return paperos_internal.mail_op(box,owner_uid,action,args);
  end if;
  -- Redemption, revocation and the final queue insert share the mailbox lock.
  select id into mid from public.mailboxes where slug=box and owner_id=owner_uid for update;
  if not found then return '{"error":403}'; end if;
  t:=clock_timestamp();
  if action='invitations' then
    return jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object(
      'id',id,'label',label,'created',created_at,'expires',expires_at,
      'status',case when revoked_at is not null then 'Revoked'
                    when expires_at<=t then 'Expired'
                    when redeemed_at is not null then 'Redeemed' else 'Pending' end
    ) order by created_at desc) from public.invitations where mailbox=mid),'[]'));
  end if;
  if action in ('replace','revoke') then
    update public.invitations set revoked_at=t,session_hash=null
      where mailbox=mid and id=(args->>'id')::uuid and revoked_at is null
      returning label into invite_label;
    if not found then return '{"error":409}'; end if;
    if action='revoke' then return '{}'; end if;
  end if;
  if action in ('invite','replace') then
    insert into public.invitations(mailbox,label,code_hash)
      values(mid,coalesce(invite_label,args->>'label'),args->>'codeHash') returning id into new_id;
    return jsonb_build_object('id',new_id);
  end if;
  if action='redeem' then
    delete from public.intake where expires<=t and fingerprint like 'invite:%';
    insert into public.intake values('invite:'||mid::text||':'||(args->>'fingerprint'),1,t+interval '15 minutes')
      on conflict(fingerprint) do update set hits=public.intake.hits+1 returning hits into n;
    if n>10 then return '{"error":429}'; end if;
    update public.invitations set redeemed_at=t, expires_at=t+interval '365 days',
      session_hash=args->>'sessionHash'
      where mailbox=mid and code_hash=args->>'codeHash' and redeemed_at is null
        and revoked_at is null and args->>'sessionHash' is not null;
    if not found then return '{"error":403}'; end if;
    return '{}';
  end if;
  select exists(select from public.invitations where mailbox=mid and
    session_hash=args->>'sessionHash' and revoked_at is null and expires_at>t) into allowed;
  if action='access' then return jsonb_build_object('allowed',allowed); end if;
  if not allowed then return '{"error":403}'; end if;
  return paperos_internal.mail_op(box,owner_uid,action,args-'sessionHash');
end $$;
revoke execute on function public.mail_op from public,anon,authenticated;
grant execute on function public.mail_op to service_role;
