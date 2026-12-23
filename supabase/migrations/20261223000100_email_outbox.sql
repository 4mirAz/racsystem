-- PRD v2.23 (FR7.1): setiap notifikasi dalam sistem juga dihantar ke emel penerima.
-- Notifikasi dicipta oleh fungsi SQL, jadi server guna corak outbox: baris yang belum diemel
-- diambil oleh claim_email_outbox, dihantar melalui SMTP, kemudian emailed_at ditanda.
-- Selamat dijalankan semula.

alter table public.notifications
  add column if not exists emailed_at timestamptz,
  add column if not exists email_claimed_at timestamptz,
  add column if not exists email_attempts int not null default 0;

-- Notifikasi lama tidak dihantar (elak banjir emel bila ciri ini dihidupkan)
update public.notifications
   set emailed_at = created_at
 where emailed_at is null
   and created_at < now();

create index if not exists notifications_email_outbox_idx
  on public.notifications (created_at)
  where emailed_at is null;

-- Ambil sehingga p_limit notifikasi 24 jam terakhir yang belum diemel, belum dipegang
-- (atau pegangan lebih 5 minit, contohnya server berhenti semasa menghantar) dan cubaan kurang 3.
-- skip locked: dua flush serentak tidak ambil baris yang sama, jadi emel tidak dihantar dua kali.
create or replace function public.claim_email_outbox(p_limit int default 20)
returns table (
  id uuid,
  recipient_id uuid,
  type text,
  reservation_id uuid,
  title_ms text,
  title_en text,
  message_ms text,
  message_en text
)
language sql
volatile
security definer
set search_path = ''
as $$
  with picked as (
    select n.id
      from public.notifications n
     where n.emailed_at is null
       and n.email_attempts < 3
       and n.created_at > now() - interval '24 hours'
       and (n.email_claimed_at is null or n.email_claimed_at < now() - interval '5 minutes')
     order by n.created_at
     limit greatest(1, least(p_limit, 50))
     for update skip locked
  )
  update public.notifications n
     set email_claimed_at = now(),
         email_attempts = n.email_attempts + 1
    from picked
   where n.id = picked.id
  returning n.id, n.recipient_id, n.type, n.reservation_id,
            n.title_ms, n.title_en, n.message_ms, n.message_en;
$$;

-- Server sahaja (service role). Pengguna biasa tidak boleh panggil.
revoke all on function public.claim_email_outbox(int) from public, anon, authenticated;
grant execute on function public.claim_email_outbox(int) to service_role;
