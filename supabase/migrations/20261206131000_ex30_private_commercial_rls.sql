-- Defense in depth for private commercial tables accessed through signed RPCs.
alter table academy.platform_benefit_migrations enable row level security;
alter table academy.platform_demo_deliveries enable row level security;
alter table academy.platform_demo_invitations enable row level security;
alter table academy.platform_demo_lifecycle enable row level security;
alter table academy.platform_demo_prospects enable row level security;
alter table academy.platform_plan_change_requests enable row level security;

revoke all privileges on
  academy.platform_benefit_migrations,
  academy.platform_demo_deliveries,
  academy.platform_demo_invitations,
  academy.platform_demo_lifecycle,
  academy.platform_demo_prospects,
  academy.platform_plan_change_requests
from public, anon, authenticated;
