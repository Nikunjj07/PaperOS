-- Usage stays off letters. Only the service role can read the counters.
alter table public.invitations
  add column daily_limit integer default 3 check (daily_limit between 1 and 20),
  add column weekly_limit integer check (weekly_limit between 1 and 140),
  add column total_limit integer check (total_limit > 0),
  add column sent_today integer not null default 0,
  add column sent_week integer not null default 0,
  add column sent_total integer not null default 0,
  add column last_sent_on date;

create index mailbox_submissions on public.letters(mailbox,created_at);
-- A transaction may wait on the mailbox lock across midnight.
alter table public.letters alter column created_at set default clock_timestamp();

create or replace function public.mail_op(box text, owner_uid uuid, action text, args jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
  mid uuid;
  t timestamptz;
  today date;
  week_start date;
  accepted_on date;
  retry_at timestamptz;
  reason text;
  n integer;
  weekly integer;
  sender public.invitations;
  new_id uuid;
  result jsonb;
begin
  if action not in ('invite','invitations','replace','revoke','redeem','access','reserve','send','limits') then
    return paperos_internal.mail_op(box,owner_uid,action,args);
  end if;
  select id into mid from public.mailboxes where slug=box and owner_id=owner_uid for update;
  if not found then return '{"error":403}'; end if;
  t:=clock_timestamp();
  today:=(t at time zone 'Asia/Kolkata')::date;
  week_start:=today-(extract(isodow from today)::integer-1);
  if action='invitations' then
    return jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object(
      'id',id,'label',label,'created',created_at,'expires',expires_at,
      'dailyLimit',daily_limit,'weeklyLimit',weekly_limit,'totalLimit',total_limit,
      'status',case when revoked_at is not null then 'Revoked'
                    when expires_at<=t then 'Expired'
                    when redeemed_at is not null then 'Redeemed' else 'Pending' end
    ) order by created_at desc) from public.invitations where mailbox=mid),'[]'));
  end if;
  if action='limits' then
    update public.invitations set daily_limit=(args->>'dailyLimit')::integer,
      weekly_limit=(args->>'weeklyLimit')::integer,total_limit=(args->>'totalLimit')::integer
      where mailbox=mid and id=(args->>'id')::uuid and revoked_at is null;
    if not found then return '{"error":409}'; end if;
    return '{}';
  end if;
  if action in ('replace','revoke') then
    update public.invitations set revoked_at=t,session_hash=null
      where mailbox=mid and id=(args->>'id')::uuid and revoked_at is null
      returning * into sender;
    if not found then return '{"error":409}'; end if;
    if action='revoke' then return '{}'; end if;
  end if;
  if action in ('invite','replace') then
    -- Replacing a lost code must not grant another day's allowance.
    if action='invite' then
      sender.label:=args->>'label';
      -- Omitted daily limit selects the default; explicit null removes the cap.
      sender.daily_limit:=case when args ? 'dailyLimit' then (args->>'dailyLimit')::integer else 3 end;
      sender.weekly_limit:=(args->>'weeklyLimit')::integer;
      sender.total_limit:=(args->>'totalLimit')::integer;
    end if;
    insert into public.invitations(mailbox,label,code_hash,daily_limit,weekly_limit,total_limit,
      sent_today,sent_week,sent_total,last_sent_on)
      values(mid,sender.label,args->>'codeHash',sender.daily_limit,sender.weekly_limit,sender.total_limit,
        coalesce(sender.sent_today,0),coalesce(sender.sent_week,0),coalesce(sender.sent_total,0),sender.last_sent_on)
      returning id into new_id;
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
  select * into sender from public.invitations where mailbox=mid and
    session_hash=args->>'sessionHash' and revoked_at is null and expires_at>t;
  if action='access' then
    if not found then return '{"allowed":false}'; end if;
    return jsonb_build_object('allowed',true,'dailyLimit',sender.daily_limit,
      'weeklyLimit',sender.weekly_limit,'totalLimit',sender.total_limit);
  end if;
  if not found then return '{"error":403}'; end if;

  -- A retry of an accepted request succeeds even after reaching the cap.
  if exists(select from public.letters where mailbox=mid and request_id=(args->>'key')::uuid)
    then return '{"duplicate":true}'; end if;
  n:=case when sender.last_sent_on=today then sender.sent_today else 0 end;
  weekly:=case when sender.last_sent_on>=week_start then sender.sent_week else 0 end;
  -- Null limits are disabled. Report the longest applicable restriction first.
  if sender.sent_total>=sender.total_limit then
    return '{"error":429,"reason":"total"}';
  elsif weekly>=sender.weekly_limit then
    reason:='weekly';
  elsif n>=sender.daily_limit then
    reason:='daily';
  elsif (select count(*) from public.letters where mailbox=mid and
         created_at >= (today::timestamp at time zone 'Asia/Kolkata'))>=20 then
    reason:='mailbox';
  end if;
  if reason is not null then
    retry_at:=(case when reason='weekly' then week_start+7 else today+1 end)::timestamp at time zone 'Asia/Kolkata';
    return jsonb_build_object('error',429,'reason',reason,'retryAfter',ceil(extract(epoch from retry_at-t)));
  end if;

  -- Check both before upload and at final insert. Only a committed insert counts.
  result:=paperos_internal.mail_op(box,owner_uid,action,args-'sessionHash');
  if action='send' and result='{}'::jsonb then
    -- Retain only the calendar date for resets, even when the insert crosses midnight.
    select (created_at at time zone 'Asia/Kolkata')::date into strict accepted_on
      from public.letters where mailbox=mid and request_id=(args->>'key')::uuid;
    update public.invitations set
      sent_today=case when accepted_on=today then n+1 else 1 end,
      sent_week=case when accepted_on<week_start+7 then weekly+1 else 1 end,
      sent_total=sent_total+1,last_sent_on=accepted_on where id=sender.id;
  end if;
  return result;
end $$;
