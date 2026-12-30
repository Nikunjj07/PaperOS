-- Provision only the verified PaperOS account. Other deployments seed their own owner.
insert into public.mailboxes (owner_id, slug)
select id, 'home'
from auth.users
where email_confirmed_at is not null
  and encode(sha256(convert_to(id::text, 'UTF8')), 'hex') =
      'c6aad376be384adf47b917360b42ea2069b0ce95f715cc13ffa46b0927e197ed'
on conflict (slug) do nothing;
