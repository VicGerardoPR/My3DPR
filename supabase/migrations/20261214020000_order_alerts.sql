-- This table holds delivery state only. No trigger runs inside payment confirmation.
create table public.order_alerts (
  order_id uuid primary key references public.orders(id),
  attempts integer not null default 1,
  retry_at timestamptz not null default now() + interval '5 minutes',
  accepted_at timestamptz,
  message_id text unique,
  last_error text
);
create table public.order_alert_start (
  singleton boolean primary key default true check (singleton),
  enabled_at timestamptz not null default clock_timestamp()
);
insert into public.order_alert_start default values;
alter table public.order_alerts enable row level security;
alter table public.order_alert_start enable row level security;
revoke all on public.order_alerts,public.order_alert_start from public,anon,authenticated;
grant select,insert,update on public.order_alerts to service_role;
grant select on public.order_alert_start to service_role;

-- A webhook, a returning buyer and the scheduled retry can see the same payment.
-- Only the winner of the unique insert or expired lease receives work.
create function public.claim_order_alert(p_order uuid default null)
returns table(id uuid,order_number text,total_amount numeric,currency text,items jsonb,shipping_cost numeric,tax_amount numeric,attempt integer)
language sql security invoker set search_path=public,pg_temp as $$
  with candidate as (
    select o.id,o.order_number,o.total_amount,o.currency,o.items,o.shipping_cost,o.tax_amount
    from public.orders o left join public.order_alerts a on a.order_id=o.id
    where o.created_at >= (select enabled_at from public.order_alert_start where singleton)
      and (p_order is null or o.id=p_order)
      and o.payment_method='STRIPE' and left(o.provider_checkout_id,8)='cs_live_'
      and o.payment_status='PAID' and o.paid_at is not null and nullif(o.provider_payment_id,'') is not null
      and o.refunded_amount=0 and o.status not in ('CANCELLED','FAILED','REFUNDED')
      and a.accepted_at is null and (a.retry_at is null or a.retry_at<=now())
    order by o.paid_at,o.id limit 1
  ), claimed as (
    insert into public.order_alerts as delivery(order_id)
    select c.id from candidate c
    on conflict(order_id) do update set attempts=delivery.attempts+1,
      retry_at=now()+least(60,5*delivery.attempts)*interval '1 minute'
    where delivery.accepted_at is null and delivery.retry_at<=now()
    returning order_id,attempts
  )
  select c.id,c.order_number,c.total_amount,c.currency,c.items,c.shipping_cost,c.tax_amount,d.attempts
  from candidate c join claimed d on d.order_id=c.id
$$;
revoke all on function public.claim_order_alert(uuid) from public,anon,authenticated;
grant execute on function public.claim_order_alert(uuid) to service_role;
notify pgrst,'reload schema';
