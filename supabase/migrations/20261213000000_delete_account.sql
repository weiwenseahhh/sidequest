-- Sidequest step 6: let people delete their own account from Settings.
--
-- delete_my_account() removes the signed-in person's sign-in record. Every
-- table's rows belong to that record and are set to go with it ("on delete
-- cascade"), so all of their clients, projects, dates and templates are
-- deleted too. It can only ever delete the person calling it: it uses
-- auth.uid(), never an id passed in, and signed-out visitors can't call it.
--
-- Run this once in the Supabase SQL editor, after the first migration.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.delete_my_account() from public;
revoke all on function public.delete_my_account() from anon;
grant execute on function public.delete_my_account() to authenticated;
