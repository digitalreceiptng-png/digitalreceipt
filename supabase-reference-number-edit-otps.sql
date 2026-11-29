-- Editing a receipt's reference number / custom label field (e.g. "House No.")
-- after generation requires two separate codes — one sent to the company
-- profile's email, one to its phone (SMS) — both entered before the pending
-- edit takes effect. Same pattern as receipt_name_edit_otps / receipt_item_edit_otps.
create table if not exists receipt_reference_edit_otps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  receipt_id uuid not null references receipts(id) on delete cascade,
  new_reference_number text not null,
  email_code_hash text,
  phone_code_hash text,
  attempts int not null default 0,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists receipt_reference_edit_otps_receipt_id_idx on receipt_reference_edit_otps(receipt_id);

-- Stores OTP hashes — service-role only, same treatment as admin_otps in
-- supabase-rls-fix.sql. The app never queries this table via anon/authenticated.
alter table receipt_reference_edit_otps enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where tablename = 'receipt_reference_edit_otps' and schemaname = 'public'
  ) then
    execute 'create policy "no_direct_access" on public.receipt_reference_edit_otps as restrictive for all to anon, authenticated using (false)';
  end if;
end $$;
