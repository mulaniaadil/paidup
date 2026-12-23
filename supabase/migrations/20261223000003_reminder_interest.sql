-- Adds the reminder Claude drafts, and optional interest on late payment.
-- Both are private to the supplier: get_public_case does not return either.

alter table public.payment_cases
  add column reminder_message text check (length(reminder_message) <= 2000),
  add column late_interest_rate numeric(5,2) check (late_interest_rate > 0 and late_interest_rate <= 100);

drop view public.case_overview;
create view public.case_overview with (security_invoker = on) as
select c.*,
  c.amount - c.amount_paid as outstanding,
  case when c.status in ('paid','closed') then 0
       else greatest(public.today_ist() - c.due_date, 0) end as days_overdue,
  (c.status not in ('paid','closed') and c.amount > c.amount_paid
    and (c.due_date < public.today_ist() or k.commitment_status = 'missed')) as is_overdue,
  k.promised_date, k.commitment_status, k.recorded_by as promise_recorded_by,
  r.created_at as last_response_at,
  -- Simple interest on what was unpaid each day after the due date: the balance still
  -- open, plus each late payment up to the day it arrived. Stops when the case is paid.
  case when c.late_interest_rate is null then null else round(c.late_interest_rate / 36500 * (
    (c.amount - c.amount_paid) * case when c.status in ('paid','closed') then 0
      else greatest(public.today_ist() - c.due_date, 0) end
    + coalesce((select sum(p.amount * greatest(p.payment_date - c.due_date, 0))
        from public.payment_records p where p.case_id = c.id), 0)), 2) end as interest_accrued
from public.payment_cases c
left join lateral (select * from public.payment_commitments p
  where p.case_id = c.id order by p.created_at desc limit 1) k on true
left join lateral (select b.created_at from public.buyer_responses b
  where b.case_id = c.id order by b.created_at desc limit 1) r on true;
revoke all on public.case_overview from anon, authenticated;
grant select on public.case_overview to authenticated;
grant all on public.case_overview to service_role;

create or replace function public.create_payment_case(p_supplier uuid, p_case jsonb, p_evidence jsonb, p_actor public.actor_type)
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
    due_date_override, amount, currency, description, purchase_order_number, internal_notes,
    reminder_message, late_interest_rate)
  values (p_supplier, trim(p_case->>'supplier_name'), nullif(p_case->>'supplier_contact',''),
    nullif(p_case->>'supplier_email',''), nullif(p_case->>'supplier_phone',''),
    trim(p_case->>'buyer_name'), nullif(p_case->>'buyer_contact',''), nullif(p_case->>'buyer_email',''),
    nullif(p_case->>'buyer_phone',''), trim(p_case->>'invoice_number'),
    (p_case->>'invoice_date')::date, (p_case->>'due_date')::date,
    coalesce((p_case->>'due_date_override')::boolean, false), (p_case->>'amount')::numeric,
    coalesce(nullif(p_case->>'currency',''),'INR'), trim(p_case->>'description'),
    nullif(p_case->>'purchase_order_number',''), nullif(p_case->>'internal_notes',''),
    nullif(trim(p_case->>'reminder_message'),''), nullif(p_case->>'late_interest_rate','')::numeric)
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

create or replace function public.update_payment_case(p_supplier uuid, p_case uuid, p_patch jsonb, p_actor public.actor_type)
returns void language plpgsql set search_path = public as $$
declare c payment_cases; n payment_cases; o jsonb; w jsonb; k text; changes jsonb := '{}'; labels text[] := '{}';
  allowed text[] := array['supplier_name','supplier_contact','supplier_email','supplier_phone','buyer_name',
    'buyer_contact','buyer_email','buyer_phone','invoice_number','invoice_date','due_date','due_date_override',
    'amount','currency','description','purchase_order_number','internal_notes','reminder_message','late_interest_rate'];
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
    purchase_order_number=n.purchase_order_number, internal_notes=n.internal_notes,
    reminder_message=n.reminder_message, late_interest_rate=n.late_interest_rate, updated_at=now()
  where id = p_case;
  perform log_event(p_case, p_actor, p_supplier::text, 'case_edited',
    'Edited ' || array_to_string(labels, ', '), changes);
exception when unique_violation then
  raise exception 'Another open case already uses this buyer and invoice number.';
end $$;
