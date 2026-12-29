-- CREATE OR REPLACE retains the original function privileges on staging.
-- Keep the signed Owner checks and close the default PUBLIC execute grant.
revoke execute on function public.b21_bulk_renew_due_v1(uuid,uuid,date) from public, anon;
grant execute on function public.b21_bulk_renew_due_v1(uuid,uuid,date) to authenticated;
