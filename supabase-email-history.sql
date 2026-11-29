-- Tracks every email address a receipt has been sent to, per receipt, so
-- previously-used addresses show up as one-click options next time instead
-- of being retyped from memory. Same pattern as receipt_sms_history.
create table if not exists receipt_email_history (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references receipts(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  email text not null,
  send_count int not null default 1,
  last_sent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (receipt_id, email)
);

create index if not exists receipt_email_history_receipt_id_idx on receipt_email_history(receipt_id);
