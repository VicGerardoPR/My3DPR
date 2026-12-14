create table public.fulfillment_events (
 order_id uuid not null references public.orders(id),
 actor uuid not null, operator_name text not null,
 previous_status text not null, next_status text not null,
 tracking text unique, occurred_at timestamptz not null default now(),
 primary key(order_id,next_status)
);
alter table public.fulfillment_events enable row level security;
revoke all on public.fulfillment_events from public, anon, authenticated;
grant select,insert on public.fulfillment_events to service_role;

create view public.fulfillment_queue with (security_invoker=true) as
select o.id,order_number,guest_email,status,payment_status,subtotal,discount,shipping_cost,tax_amount,total_amount,
 currency,shipping_address,shipping_method,tracking_number,carrier,items,created_at,paid_at,refunded_amount,
 case when payment_status='PAID' and paid_at is not null and nullif(provider_payment_id,'') is not null and refunded_amount=0
 and status in ('PAID','PROCESSING','PRINTING','READY_TO_SHIP','SHIPPED') then 'active'
 when payment_status='PAID' and status='DELIVERED' and refunded_amount=0 then 'done'
 when payment_status='PENDING' and status in ('AWAITING_PAYMENT','PENDING') then 'waiting'
 when status in ('CANCELLED','FAILED') and paid_at is null then 'closed'
 else 'review' end as bucket,
 (select jsonb_agg(jsonb_build_object('operator',operator_name,'status',next_status,'date',occurred_at) order by occurred_at)
 from public.fulfillment_events e where e.order_id=o.id) as history
from public.orders o where payment_method='STRIPE' and left(provider_checkout_id,8)='cs_live_';
revoke all on public.fulfillment_queue from public, anon, authenticated;
grant select on public.fulfillment_queue to service_role;

create function public.admin_advance_order(p_actor uuid,p_id uuid,p_expected text,p_next text,p_tracking text)
returns void language plpgsql security invoker set search_path=public,pg_temp as $$
declare operator_label text; current_state text; code text;
begin
 select coalesce(full_name,email) into operator_label from public.admin_whitelist
 where user_id=p_actor and active and role in ('ADMIN','SUPER_ADMIN') for share;
 if not found then raise exception 'inactive operator'; end if;
 select status into current_state from public.orders where id=p_id for update;
 if current_state is distinct from p_expected or not exists (
 select 1 from public.fulfillment_queue where id=p_id and bucket='active')
 then raise exception 'stale order'; end if;
 if p_next is null or p_next is distinct from (case current_state
 when 'PAID' then 'PRINTING' when 'PROCESSING' then 'PRINTING' when 'PRINTING' then 'READY_TO_SHIP'
 when 'READY_TO_SHIP' then 'SHIPPED' when 'SHIPPED' then 'DELIVERED' end)
 then raise exception 'invalid step'; end if;
 if p_next='SHIPPED' then
 code:=upper(trim(p_tracking));
 if code is null or code !~ '^([0-9]{20,34}|[A-Z]{2}[0-9]{9}US)$' or
 exists(select 1 from public.orders where tracking_number=code) then raise exception 'invalid tracking'; end if;
 end if;
 insert into public.fulfillment_events(order_id,actor,operator_name,previous_status,next_status,tracking)
 values(p_id,p_actor,operator_label,current_state,p_next,code);
 update public.orders set status=p_next,updated_at=now(),
 tracking_number=coalesce(code,tracking_number),carrier=case when code is null then carrier else 'USPS' end,
 tracking_link=case when code is null then tracking_link else 'https://tools.usps.com/go/TrackConfirmAction?tLabels='||code end
 where id=p_id;
end $$;

create function public.admin_metrics() returns jsonb language sql stable security invoker set search_path=public,pg_temp as $$
with bounds as (select date_trunc('month',now() at time zone 'America/Puerto_Rico') at time zone 'America/Puerto_Rico' as start_month),
monthly as (select * from public.fulfillment_queue,bounds where paid_at>=start_month and paid_at<=now()
and payment_status in ('PAID','PARTIALLY_REFUNDED','REFUNDED') and currency='USD')
select jsonb_build_object(
 'salesMonth',coalesce(sum(total_amount-refunded_amount),0),'refunds',coalesce(sum(refunded_amount),0),
 'shipping',coalesce(sum(shipping_cost),0),'tax',coalesce(sum(tax_amount),0),'ordersTotal',count(*),
 'aov',coalesce(avg(total_amount-refunded_amount),0),
 'ordersActive',(select count(*) from public.fulfillment_queue where bucket='active'),
 'ordersPending',(select count(*) from public.fulfillment_queue where bucket='active' and status='PAID'),
 'ordersInProduction',(select count(*) from public.fulfillment_queue where bucket='active' and status in ('PRINTING','PROCESSING')),
 'ready',(select count(*) from public.fulfillment_queue where bucket='active' and status='READY_TO_SHIP'),
 'review',(select count(*) from public.fulfillment_queue where bucket='review'),
 'customQuotesPending',(select count(*) from public.custom_requests where status='SUBMITTED')
) from monthly $$;
revoke all on function public.admin_metrics(), public.admin_advance_order(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.admin_metrics(), public.admin_advance_order(uuid,uuid,text,text,text) to service_role;
notify pgrst,'reload schema';
