// Run from repository root with @electric-sql/pglite 0.6.3 installed locally. Uses only an in-memory database.
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db = new PGlite();
const operatorId = '00000000-0000-4000-8000-000000000001',
  orderId = '00000000-0000-4000-8000-000000000002';
await db.exec(`create role service_role; create role anon; create role authenticated;
create table orders(id uuid default gen_random_uuid(),order_number text, guest_email text,status text, subtotal numeric, discount numeric, shipping_cost numeric, tax_amount numeric,total_amount numeric,currency text,shipping_address jsonb,shipping_method text,payment_status text,payment_method text,items jsonb,idempotency_key uuid,updated_at timestamptz);
`);
await db.exec(`alter table orders add primary key(id), add column paid_at timestamptz, add column created_at timestamptz default now(), add column provider_checkout_id text, add column provider_payment_id text, add column refunded_amount numeric default 0, add column tracking_number text,add column tracking_link text, add column carrier text;
create table admin_whitelist(user_id uuid,full_name text,email text,role text,active boolean);
insert into admin_whitelist values ('${operatorId}','Tester',null,'ADMIN',true);
create table custom_requests(status text);
insert into orders(id,order_number,payment_status,status,paid_at,payment_method,provider_checkout_id,provider_payment_id,currency,total_amount) values ('${orderId}','QA','PAID','PAID',now(),'STRIPE','cs_test_x','pi_QA','USD',21.50);`);
await db.exec(
  fs.readFileSync(
    'supabase/migrations/20261214010000_admin_fulfillment.sql',
    'utf8',
  ),
);
const advance = (from, to, track = '') =>
  db.query(
    `select admin_advance_order('${operatorId}','${orderId}','${from}','${to}','${track}')`,
  );
const metrics = async () =>
  (await db.query('select admin_metrics() v')).rows[0].v;
assert.equal((await metrics()).salesMonth, 0);
await assert.rejects(advance('PAID', 'PRINTING'), /stale/);
await db.exec(
  "update orders set provider_checkout_id='cs_live_QA',payment_status='PARTIALLY_REFUNDED',refunded_amount=2",
);
assert.equal((await metrics()).salesMonth, 19.5);
await assert.rejects(advance('PAID', 'PRINTING'), /stale/);
await db.exec(
  "update orders set payment_status='PAID',refunded_amount=0; update admin_whitelist set role='QUOTE_MANAGER'",
);
await assert.rejects(advance('PAID', 'PRINTING'), /inactive/);
await db.exec("update admin_whitelist set role='ADMIN'");
await assert.rejects(advance('PAID', 'SHIPPED'), /invalid step/);
await advance('PAID', 'PRINTING');
await assert.rejects(advance('PAID', 'PRINTING'), /stale/);
await advance('PRINTING', 'READY_TO_SHIP');
await assert.rejects(
  advance('READY_TO_SHIP', 'SHIPPED', 'test'),
  /invalid tracking/,
);
await db.exec(
  "insert into orders(tracking_number) values ('9300000000000000000000')",
);
await assert.rejects(
  advance('READY_TO_SHIP', 'SHIPPED', '9300000000000000000000'),
  /invalid tracking/,
);
await advance('READY_TO_SHIP', 'SHIPPED', '9400000000000000000000');
await advance('SHIPPED', 'DELIVERED');
const order = (await db.query('select * from fulfillment_queue')).rows[0];
assert.equal(order.bucket, 'done');
assert.equal(order.history.length, 4);
assert.equal(order.tracking_number, '9400000000000000000000');
assert.equal((await metrics()).aov, 21.5);
await db.exec(`insert into orders(payment_status,status,paid_at,payment_method,provider_checkout_id,provider_payment_id,currency,total_amount)
select 'PAID','PAID',now(),'STRIPE','cs_live_'||i,'pi_'||i,'USD',1 from generate_series(1,201) i;
insert into orders(tracking_number) values ('9500000000000000000000');`);
assert.equal((await metrics()).ordersActive, 201);
assert.equal((await metrics()).salesMonth, 222.5);
await db.exec('set role authenticated');
await assert.rejects(metrics(), /permission denied/);
await assert.rejects(
  db.query('select * from fulfillment_queue'),
  /permission denied/,
);
console.log('SQL checks passed');

await db.exec('reset role');
await db.exec(
  fs.readFileSync(
    'supabase/migrations/20261214020000_order_alerts.sql',
    'utf8',
  ),
);
const claim = async (id = 'null') =>
  (await db.query('select * from claim_order_alert(' + id + ')')).rows;
assert.equal((await claim()).length, 0);
await db.exec(
  "insert into orders(status,order_number,payment_method,payment_status,provider_payment_id,provider_checkout_id,paid_at) values('PAID','NEW','STRIPE','PAID','pi_x','cs_test_123',now())",
);
assert.equal((await claim()).length, 0);
await db.exec(
  "update orders set provider_checkout_id='cs_live_123',payment_status='PENDING' where order_number='NEW'",
);
assert.equal((await claim()).length, 0);
await db.exec(
  "update orders set payment_status='PAID' where order_number='NEW'",
);
const [one] = await claim();
assert.equal(one.order_number, 'NEW');
assert.equal((await claim("'" + one.id + "'")).length, 0);
await db.exec("update order_alerts set retry_at=now()-interval '1 minute'");
assert.equal((await claim())[0].attempt, 2);
await db.exec(
  "update order_alerts set accepted_at=now(),retry_at=now()-interval '1 minute'",
);
assert.equal((await claim()).length, 0);
await db.exec('set role authenticated');
await assert.rejects(claim(), /permission denied/);
console.log('Order email SQL checks passed');
