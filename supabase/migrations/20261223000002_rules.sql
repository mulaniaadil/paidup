-- Business rules. Exceptions raised here use SQLSTATE P0001 and their text is
-- safe to show to a user; the app hides every other database error.

create function public.log_event(p_case uuid, p_actor public.actor_type, p_actor_id text,
  p_type text, p_text text, p_meta jsonb default '{}') returns void
language sql set search_path = public as $$
  insert into activity_logs (case_id, actor_type, actor_id, event_type, event_description, metadata)
  values (p_case, p_actor, p_actor_id, p_type, p_text, coalesce(p_meta,'{}'));
$$;

create function public.owned_case(p_supplier uuid, p_case uuid) returns public.payment_cases
language plpgsql set search_path = public as $$
declare c payment_cases;
begin
  select * into c from payment_cases where id = p_case and supplier_id = p_supplier for update;
  if not found then raise exception 'Case not found.'; end if;
  return c;
end $$;

create function public.money_text(p_amount numeric, p_currency text) returns text
language sql immutable set search_path = public as
$$ select p_currency || ' ' || trim(to_char(p_amount, '999,999,999,990.00')) $$;

create function public.add_case_evidence(p_supplier uuid, p_case uuid, p_item jsonb, p_actor public.actor_type)
returns uuid language plpgsql set search_path = public as $$
declare c payment_cases; v_id uuid; v_visible boolean;
begin
  c := owned_case(p_supplier, p_case);
  if (select count(*) from evidence where case_id = p_case) >= 30 then
    raise exception 'A case can hold up to 30 evidence items.';
  end if;
  v_visible := coalesce((p_item->>'buyer_visible')::boolean, false);
  -- Chats added through Claude always start private. A person shares them in the app.
  if p_actor = 'claude' and p_item->>'type' = 'whatsapp' then v_visible := false; end if;
  insert into evidence (case_id, type, title, evidence_date, extracted_text, file_path, file_name, buyer_visible)
  values (p_case, (p_item->>'type')::evidence_type, trim(p_item->>'title'),
    nullif(p_item->>'date','')::date, nullif(p_item->>'extracted_text',''),
    p_item->>'file_path', p_item->>'file_name', v_visible)
  returning id into v_id;
  perform log_event(p_case, p_actor, p_supplier::text, 'evidence_added',
    'Evidence added: ' || trim(p_item->>'title') || case when v_visible then ' (buyer can see it)' else ' (private)' end);
  update payment_cases set updated_at = now() where id = p_case;
  return v_id;
end $$;

create function public.create_payment_case(p_supplier uuid, p_case jsonb, p_evidence jsonb, p_actor public.actor_type)
returns uuid language plpgsql set search_path = public as $$
declare v_id uuid; v_ref text; e jsonb;
begin
  select case_reference into v_ref from payment_cases
    where supplier_id = p_supplier and status <> 'closed'
      and lower(trim(buyer_name)) = lower(trim(p_case->>'buyer_name'))
      and lower(trim(invoice_number)) = lower(trim(p_case->>'invoice_number'));
  if found then
    raise exception 'Invoice % for % already has a case: %.', trim(p_case->>'invoice_number'), trim(p_case->>'buyer_name'), v_ref;
  end if;
  if (p_case->>'due_date')::date < (p_case->>'invoice_date')::date
     and not coalesce((p_case->>'due_date_override')::boolean, false) then
    raise exception 'The due date is before the invoice date.';
  end if;
  insert into payment_cases (supplier_id, supplier_name, supplier_contact, supplier_email, supplier_phone,
    buyer_name, buyer_contact, buyer_email, buyer_phone, invoice_number, invoice_date, due_date,
    due_date_override, amount, currency, description, purchase_order_number, internal_notes)
  values (p_supplier, trim(p_case->>'supplier_name'), nullif(p_case->>'supplier_contact',''),
    nullif(p_case->>'supplier_email',''), nullif(p_case->>'supplier_phone',''),
    trim(p_case->>'buyer_name'), nullif(p_case->>'buyer_contact',''), nullif(p_case->>'buyer_email',''),
    nullif(p_case->>'buyer_phone',''), trim(p_case->>'invoice_number'),
    (p_case->>'invoice_date')::date, (p_case->>'due_date')::date,
    coalesce((p_case->>'due_date_override')::boolean, false), (p_case->>'amount')::numeric,
    coalesce(nullif(p_case->>'currency',''),'INR'), trim(p_case->>'description'),
    nullif(p_case->>'purchase_order_number',''), nullif(p_case->>'internal_notes',''))
  returning id into v_id;
  perform log_event(v_id, p_actor, p_supplier::text, 'case_created',
    case when p_actor = 'claude' then 'Case created from Claude' else 'Case created' end);
  for e in select * from jsonb_array_elements(coalesce(p_evidence,'[]')) loop
    perform add_case_evidence(p_supplier, v_id, e, p_actor);
  end loop;
  return v_id;
exception when unique_violation then
  raise exception 'This invoice already has a case.';
end $$;

create function public.update_payment_case(p_supplier uuid, p_case uuid, p_patch jsonb, p_actor public.actor_type)
returns void language plpgsql set search_path = public as $$
declare c payment_cases; n payment_cases; o jsonb; w jsonb; k text; changes jsonb := '{}'; labels text[] := '{}';
  allowed text[] := array['supplier_name','supplier_contact','supplier_email','supplier_phone','buyer_name',
    'buyer_contact','buyer_email','buyer_phone','invoice_number','invoice_date','due_date','due_date_override',
    'amount','currency','description','purchase_order_number','internal_notes'];
begin
  c := owned_case(p_supplier, p_case);
  if c.status in ('paid','closed') then raise exception 'A % case cannot be edited.', c.status; end if;
  for k in select jsonb_object_keys(p_patch) loop
    if not k = any(allowed) then raise exception 'The field "%" cannot be edited.', k; end if;
  end loop;
  -- Empty text clears an optional field.
  select jsonb_object_agg(key, case when value = '""'::jsonb then 'null'::jsonb else value end)
    into p_patch from jsonb_each(p_patch);
  n := jsonb_populate_record(c, coalesce(p_patch,'{}'));
  -- What the buyer agreed to must not change underneath them.
  if c.status in ('confirmed','promised','promise_missed','partially_paid')
     and (n.amount, n.currency, n.invoice_number) is distinct from (c.amount, c.currency, c.invoice_number) then
    raise exception 'The buyer has already agreed to this invoice, so its number, amount and currency are locked.';
  end if;
  if n.due_date < n.invoice_date and not n.due_date_override then
    raise exception 'The due date is before the invoice date.';
  end if;
  o := to_jsonb(c); w := to_jsonb(n);
  foreach k in array allowed loop
    if o->k is distinct from w->k then
      changes := changes || jsonb_build_object(k, jsonb_build_object('from', o->k, 'to', w->k));
      if k <> 'due_date_override' then labels := labels || replace(k,'_',' '); end if;
    end if;
  end loop;
  if changes = '{}' then return; end if;
  update payment_cases set supplier_name=n.supplier_name, supplier_contact=n.supplier_contact,
    supplier_email=n.supplier_email, supplier_phone=n.supplier_phone, buyer_name=n.buyer_name,
    buyer_contact=n.buyer_contact, buyer_email=n.buyer_email, buyer_phone=n.buyer_phone,
    invoice_number=n.invoice_number, invoice_date=n.invoice_date, due_date=n.due_date,
    due_date_override=n.due_date_override, amount=n.amount, currency=n.currency, description=n.description,
    purchase_order_number=n.purchase_order_number, internal_notes=n.internal_notes, updated_at=now()
  where id = p_case;
  perform log_event(p_case, p_actor, p_supplier::text, 'case_edited',
    'Edited ' || array_to_string(labels, ', '), changes);
exception when unique_violation then
  raise exception 'Another open case already uses this buyer and invoice number.';
end $$;

create function public.set_evidence_visibility(p_supplier uuid, p_evidence uuid, p_visible boolean)
returns void language plpgsql set search_path = public as $$
declare e evidence;
begin
  select * into e from evidence where id = p_evidence;
  if not found then raise exception 'Evidence not found.'; end if;
  perform owned_case(p_supplier, e.case_id);
  update evidence set buyer_visible = p_visible where id = p_evidence;
  perform log_event(e.case_id, 'supplier', p_supplier::text, 'evidence_visibility',
    e.title || case when p_visible then ' is now visible to the buyer' else ' is now private' end);
end $$;

create function public.delete_evidence(p_supplier uuid, p_evidence uuid)
returns text language plpgsql set search_path = public as $$
declare e evidence;
begin
  select * into e from evidence where id = p_evidence;
  if not found then raise exception 'Evidence not found.'; end if;
  perform owned_case(p_supplier, e.case_id);
  delete from evidence where id = p_evidence;
  perform log_event(e.case_id, 'supplier', p_supplier::text, 'evidence_removed', 'Evidence removed: ' || e.title);
  return e.file_path;
end $$;

create function public.share_case(p_supplier uuid, p_case uuid, p_actor public.actor_type)
returns text language plpgsql set search_path = public as $$
declare c payment_cases;
begin
  c := owned_case(p_supplier, p_case);
  if c.status = 'closed' then raise exception 'Reopen this case before sharing it.'; end if;
  if c.status = 'draft' then
    update payment_cases set status = 'awaiting_buyer', updated_at = now() where id = p_case;
    perform log_event(p_case, p_actor, p_supplier::text, 'link_shared', 'Buyer link turned on');
  end if;
  return c.share_token;
end $$;

-- 'reset_link' makes the old link stop working; 'resend' asks the buyer again after a query is answered.
create function public.transition_case(p_supplier uuid, p_case uuid, p_action text)
returns void language plpgsql set search_path = public as $$
declare c payment_cases; v_status case_status;
begin
  c := owned_case(p_supplier, p_case);
  if p_action = 'resend' and c.status in ('info_requested','disputed') then
    update payment_cases set status = 'awaiting_buyer', updated_at = now() where id = p_case;
    perform log_event(p_case, 'supplier', p_supplier::text, 'query_answered', 'Query answered, waiting for the buyer again');
  elsif p_action = 'reset_link' and c.status not in ('draft','closed') then
    update payment_cases set share_token = replace(gen_random_uuid()::text || gen_random_uuid()::text,'-',''),
      updated_at = now() where id = p_case;
    perform log_event(p_case, 'supplier', p_supplier::text, 'link_reset', 'Buyer link replaced; the old link no longer works');
  elsif p_action = 'close' and c.status <> 'closed' then
    update payment_commitments set commitment_status = 'replaced', updated_at = now()
      where case_id = p_case and commitment_status = 'active';
    update payment_cases set status = 'closed', updated_at = now() where id = p_case;
    perform log_event(p_case, 'supplier', p_supplier::text, 'case_closed', 'Case closed');
  elsif p_action = 'reopen' and c.status = 'closed' then
    v_status := case when c.amount_paid >= c.amount then 'paid' when c.amount_paid > 0 then 'partially_paid' else 'draft' end;
    update payment_cases set status = v_status, updated_at = now() where id = p_case;
    perform log_event(p_case, 'supplier', p_supplier::text, 'case_reopened', 'Case reopened');
  else
    raise exception 'That is not possible while the case is %.', replace(c.status::text,'_',' ');
  end if;
exception when unique_violation then
  raise exception 'Another open case already uses this buyer and invoice number.';
end $$;

create function public.delete_draft_case(p_supplier uuid, p_case uuid)
returns setof text language plpgsql set search_path = public as $$
declare c payment_cases;
begin
  c := owned_case(p_supplier, p_case);
  if c.status <> 'draft' then raise exception 'Only a draft can be deleted. Close this case instead.'; end if;
  return query select file_path from evidence where case_id = p_case and file_path is not null;
  delete from payment_cases where id = p_case;
end $$;

create function public.set_commitment(p_case uuid, p_date date, p_actor public.actor_type)
returns date language plpgsql set search_path = public as $$
declare v_prev date;
begin
  if p_date is null or p_date < today_ist() then raise exception 'Choose today or a later date.'; end if;
  if p_date > today_ist() + 180 then raise exception 'Choose a date within the next 180 days.'; end if;
  select promised_date into v_prev from payment_commitments
    where case_id = p_case order by created_at desc limit 1;
  update payment_commitments set commitment_status = 'replaced', updated_at = now()
    where case_id = p_case and commitment_status = 'active';
  insert into payment_commitments (case_id, promised_date, previous_promised_date, recorded_by, created_at)
    values (p_case, p_date, v_prev, p_actor, clock_timestamp());
  update payment_cases set status = 'promised', updated_at = now() where id = p_case;
  return v_prev;
end $$;

create function public.submit_buyer_response(p_token text, p_type text, p_name text,
  p_message text default null, p_reason text default null, p_date date default null)
returns text language plpgsql set search_path = public as $$
declare c payment_cases; last buyer_responses; v_type text := p_type; v_prev date; v_text text;
begin
  select * into c from payment_cases where share_token = p_token for update;
  if not found or c.status in ('draft','closed') then raise exception 'This link is no longer active.'; end if;
  if c.status = 'paid' then raise exception 'This invoice is already marked as paid.'; end if;
  if p_type not in ('confirm','missing','promise') then raise exception 'Choose a response.'; end if;
  if p_type = 'missing' then
    if p_reason is null or p_reason not in ('po_missing','delivery_note_missing','invoice_correction',
      'quantity_mismatch','amount_mismatch','document_required','not_agreed','other') then
      raise exception 'Choose what is missing.';
    end if;
    if p_reason in ('quantity_mismatch','amount_mismatch','not_agreed') then v_type := 'dispute'; end if;
  end if;
  select * into last from buyer_responses where case_id = c.id order by created_at desc limit 1;
  -- A double tap or a page refresh is not a second response.
  if last.id is not null and last.created_at > now() - interval '2 minutes' and last.response_type = v_type
     and last.promised_payment_date is not distinct from (case when p_type='promise' then p_date end)
     and last.reason is not distinct from (case when p_type='missing' then p_reason end) then
    return c.status::text;
  end if;
  if (select count(*) from buyer_responses where case_id = c.id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many responses in a short time. Please try again later.';
  end if;
  if p_type = 'promise' then
    v_prev := set_commitment(c.id, p_date, 'buyer');
    v_text := trim(p_name) || ' promised payment on ' || to_char(p_date,'FMDD Mon YYYY')
      || case when v_prev is not null then ' (previously ' || to_char(v_prev,'FMDD Mon YYYY') || ')' else '' end;
  elsif v_type = 'confirm' then
    -- Confirming does not erase a promise, a missed promise or a part payment.
    update payment_cases set updated_at = now(), status = case
      when status in ('promised','promise_missed','partially_paid') then status
      when amount_paid > 0 then 'partially_paid' else 'confirmed' end where id = c.id;
    v_text := trim(p_name) || ' confirmed the invoice details';
  else
    update payment_cases set updated_at = now(),
      status = case when v_type = 'dispute' then 'disputed' else 'info_requested' end::case_status where id = c.id;
    v_text := trim(p_name) || case when v_type='dispute' then ' disputed the invoice: ' else ' asked for information: ' end
      || replace(p_reason,'_',' ');
  end if;
  insert into buyer_responses (case_id, response_type, buyer_name, message, reason, promised_payment_date, outstanding_at_response)
  values (c.id, v_type, trim(p_name), nullif(trim(p_message),''),
    case when p_type='missing' then p_reason end, case when p_type='promise' then p_date end, c.amount - c.amount_paid);
  perform log_event(c.id, 'buyer', trim(p_name), 'buyer_' || v_type, v_text,
    jsonb_build_object('message', nullif(trim(p_message),''), 'promised_date', p_date, 'previous_promised_date', v_prev));
  return (select status::text from payment_cases where id = c.id);
end $$;

create function public.record_supplier_promise(p_supplier uuid, p_case uuid, p_date date, p_note text, p_actor public.actor_type)
returns void language plpgsql set search_path = public as $$
declare c payment_cases; v_prev date;
begin
  c := owned_case(p_supplier, p_case);
  if c.status in ('paid','closed') then raise exception 'This case is already %.', c.status; end if;
  v_prev := set_commitment(p_case, p_date, p_actor);
  perform log_event(p_case, p_actor, p_supplier::text, 'promise_recorded',
    'Supplier recorded a promise for ' || to_char(p_date,'FMDD Mon YYYY')
    || case when v_prev is not null then ' (previously ' || to_char(v_prev,'FMDD Mon YYYY') || ')' else '' end,
    jsonb_build_object('note', p_note, 'previous_promised_date', v_prev));
end $$;

create function public.record_case_payment(p_supplier uuid, p_case uuid, p_amount numeric, p_date date, p_reference text, p_notes text)
returns void language plpgsql set search_path = public as $$
declare c payment_cases; v_left numeric;
begin
  c := owned_case(p_supplier, p_case);
  if c.status in ('paid','closed') then raise exception 'This case is already %.', c.status; end if;
  v_left := c.amount - c.amount_paid - p_amount;
  if p_amount <= 0 then raise exception 'Enter an amount above zero.'; end if;
  if v_left < 0 then raise exception 'That is more than the outstanding amount.'; end if;
  if p_date > today_ist() then raise exception 'The payment date cannot be in the future.'; end if;
  insert into payment_records (case_id, amount, payment_date, reference, notes)
    values (p_case, p_amount, p_date, nullif(trim(p_reference),''), nullif(trim(p_notes),''));
  update payment_cases set amount_paid = amount_paid + p_amount, updated_at = now(),
    status = case when v_left = 0 then 'paid' else 'partially_paid' end::case_status where id = p_case;
  if v_left = 0 then
    update payment_commitments set commitment_status = 'kept', updated_at = now()
      where case_id = p_case and commitment_status = 'active';
  end if;
  perform log_event(p_case, 'supplier', p_supplier::text, 'payment_recorded',
    'Payment recorded: ' || money_text(p_amount, c.currency)
    || case when v_left > 0 then ', ' || money_text(v_left, c.currency) || ' still due' else ', paid in full' end);
end $$;

-- Called before every read and by a daily cron, so a missed promise is never shown as live.
create function public.refresh_missed_promises(p_supplier uuid default null)
returns integer language plpgsql set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select k.id, k.case_id, k.promised_date from payment_commitments k
    join payment_cases c on c.id = k.case_id
    where k.commitment_status = 'active' and k.promised_date < today_ist() and c.amount > c.amount_paid
      and c.status not in ('paid','closed') and (p_supplier is null or c.supplier_id = p_supplier)
    for update of k skip locked
  loop
    update payment_commitments set commitment_status = 'missed', updated_at = now() where id = r.id;
    update payment_cases set status = 'promise_missed', updated_at = now() where id = r.case_id;
    perform log_event(r.case_id, 'system', null, 'promise_missed',
      'Promised date ' || to_char(r.promised_date,'FMDD Mon YYYY') || ' passed without payment');
    n := n + 1;
  end loop;
  return n;
end $$;

-- The only thing a buyer link can ever read.
create function public.get_public_case(p_token text) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'case_reference', c.case_reference, 'supplier_name', c.supplier_name, 'buyer_name', c.buyer_name,
    'invoice_number', c.invoice_number, 'invoice_date', c.invoice_date, 'due_date', c.due_date,
    'purchase_order_number', c.purchase_order_number, 'amount', c.amount, 'amount_paid', c.amount_paid,
    'outstanding', c.amount - c.amount_paid, 'currency', c.currency, 'description', c.description, 'status', c.status,
    'promised_date', (select promised_date from payment_commitments where case_id = c.id
       and commitment_status in ('active','missed') order by created_at desc limit 1),
    'evidence', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'type', e.type, 'title', e.title,
        'date', e.evidence_date, 'text', e.extracted_text, 'has_file', e.file_path is not null) order by e.uploaded_at)
      from evidence e where e.case_id = c.id and e.buyer_visible), '[]'),
    'last_response', (select jsonb_build_object('type', b.response_type, 'created_at', b.created_at)
      from buyer_responses b where b.case_id = c.id order by b.created_at desc limit 1))
  from payment_cases c where c.share_token = p_token and c.status not in ('draft','closed');
$$;

create function public.get_public_file(p_token text, p_evidence uuid) returns text
language sql stable set search_path = public as $$
  select e.file_path from evidence e join payment_cases c on c.id = e.case_id
  where c.share_token = p_token and c.status not in ('draft','closed') and e.id = p_evidence and e.buyer_visible;
$$;

-- Access control ----------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.payment_cases enable row level security;
alter table public.evidence enable row level security;
alter table public.buyer_responses enable row level security;
alter table public.payment_commitments enable row level security;
alter table public.payment_records enable row level security;
alter table public.activity_logs enable row level security;
alter table public.mcp_keys enable row level security;

create policy own_profile_read on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy own_cases on public.payment_cases for select to authenticated using (supplier_id = (select auth.uid()));
create policy own_keys on public.mcp_keys for select to authenticated using (supplier_id = (select auth.uid()));
do $$ declare t text; begin
  foreach t in array array['evidence','buyer_responses','payment_commitments','payment_records','activity_logs'] loop
    execute format('create policy own_rows on public.%I for select to authenticated using (exists
      (select 1 from public.payment_cases c where c.id = case_id and c.supplier_id = (select auth.uid())))', t);
  end loop;
end $$;

-- Signed-in users can only read; anonymous visitors get nothing. All writes use the server's key.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant select on public.profiles, public.payment_cases, public.evidence, public.buyer_responses,
  public.payment_commitments, public.payment_records, public.activity_logs, public.case_overview to authenticated;
grant select (id, supplier_id, label, key_hint, created_at, last_used_at, revoked_at) on public.mcp_keys to authenticated;
grant execute on function public.today_ist() to authenticated;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
-- History can be added to, never rewritten.
revoke update, truncate on public.activity_logs, public.buyer_responses from service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidence','evidence', false, 4194304, array['application/pdf','image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;
