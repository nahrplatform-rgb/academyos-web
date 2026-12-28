import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { signProof } from "./onboarding";

export const DATABASE_ORIGIN = "https://snpphkenmvmhpjstbeul.supabase.co";
const reads = new Set(["x21_workspace_transfer_v1", "x20_register_download_v1", "x16_owner_current_calendar_v1", "x15_owner_home_v1", "x15_trainer_home_v1", "x15_guardian_home_v1", "x15_owner_calendar_v1", "x15_trainer_calendar_v1", "x15_guardian_calendar_v1", "m1_context_v1", "m1_platform_list_v1", "m1_setup_v1", "m1_operation_v1", "my_academy_memberships_v1", "i2_people_v1", "i2_candidates_v1", "i2_profile_v1", "g3_owner_list_v1", "g3_links_v1", "t4_owner_list_v1", "t4_profile_v1", "p5_list_v1", "p5_preview_v1", "p5_read_v1", "p5_dates_v1", "q6_read_v1", "q6_candidates_v1", "q6_review_v1", "q6_review_v2", "r7_list_v1", "r7_read_v1", "s8_read_v1", "s8_jobs_v1", "s8_owner_dates_v1", "s8_schedule_v1", "s8_roster_v1", "t9_read_v1", "t9_review_v1", "a10_roster_v1", "a10_history_v1", "b11_links_v1", "b11_schedule_v1", "b11_detail_v1", "c12_context_v1", "c12_list_v1", "c12_detail_v1", "c12_history_v1", "q13_context_v1", "q13_sessions_v1", "q13_card_v1", "q13_resolve_v1", "e14_context_v1", "e14_sessions_v1", "e14_roster_v1", "e14_queue_v1", "e14_detail_v1", "e14_history_v1", "e14_links_v1", "e14_family_list_v1", "e14_family_detail_v1"]);
const writes = new Set(["x21_workspace_key_v1", "x23_owner_register_key_v2", "x19_owner_register_key_v1", "x20_register_dispatch_v1", "m1_create_v1", "m1_save_setup_v1", "m1_manage_invitation_v1", "bootstrap_identity_v1", "i2_register_v1", "i2_register_v2", "i2_operation_v1", "g3_command_v1", "g3_operation_v1", "g3_set_visibility_v1", "t4_command_v1", "t4_operation_v1", "p5_create_v1", "p5_step_v1", "p5_operation_v1", "q6_save_v1", "q6_save_v2", "q6_operation_v1", "r7_create_v1", "r7_change_v1", "r7_operation_v1", "s8_create_v1", "s8_change_v1", "s8_operation_v1", "t9_save_v1", "t9_operation_v1", "a10_mark_v1", "a10_register_v1", "a10_operation_v1", "c12_submit_v1", "c12_decide_v1", "c12_operation_v1", "q13_card_change_v1", "q13_window_change_v1", "q13_capture_v1", "q13_operation_v1", "e14_command_v1", "e14_operation_v1"]);
reads.add("i2_private_profile_v1");
reads.add("i2_private_profile_v2");
reads.add("i2_archived_people_v1");
reads.add("i2_find_member_v1");
reads.add("i2_private_photo_v1");
writes.add("i2_save_private_photo_v1");
writes.add("i2_save_private_profile_v1");
writes.add("i2_correct_player_names_v1");
writes.add("i2_save_private_profile_v2");
writes.add("i2_set_player_archived_v1");
for (const name of ["f21_players_v1", "f21_payers_v1", "f21_grants_v1", "f21_preview_v1", "f21_statement_v1",
  "f21_generation_preview_v1", "f21_generation_read_v1"]) reads.add(name);
writes.add("f21_command_v1");
writes.add("f21_operation_v1");
writes.add("f21_generation_start_v1");
writes.add("f21_generation_process_v1");
reads.add("c22_context_v1");
reads.add("c22_period_context_v1");
reads.add("c22_payslip_v1");
reads.add("c22_staff_context_v1");
writes.add("c22_staff_command_v1");
writes.add("c22_command_v1");
writes.add("c22_operation_v1");
reads.add("x23_context_v1");
writes.add("x23_command_v1");
writes.add("x23_operation_v1");
reads.add("x30_commercial_audit");
reads.add("x30_demo_context");
reads.add("x30_plan_change_context");
reads.add("x30_benefit_migration_context");
reads.add("x30_commercial_completion_context");
writes.add("x30_create_demo");
writes.add("x30_use_invitation");
writes.add("x30_demo_issue_verification_v1");
writes.add("x30_demo_confirm_verification_v1");
writes.add("x30_convert_demo_v2");
writes.add("x30_build_export_payload_v1");
writes.add("x30_set_catalog_provider_ids_v1");
writes.add("x30_prepare_demo_delivery");
writes.add("x30_set_demo_delivery");
writes.add("x30_demo_lifecycle_v1");
writes.add("x30_plan_change_v1");
writes.add("x30_benefit_migration_v1");
writes.add("x30_convert_demo");
writes.add("x30_commercial_completion_v1");
reads.add("x_appearance_get_v1");
writes.add("x_appearance_save_v1");
reads.add("support_list_tickets_v1");
reads.add("support_list_messages_v1");
reads.add("support_operation_v1");
writes.add("support_create_ticket_v1");
writes.add("support_reply_v1");
writes.add("support_resolve_v1");
writes.add("support_reopen_v1");
reads.add("p26_list_v1");
reads.add("p26_owner_overview_v1");
reads.add("p26_operation_v1");
writes.add("p26_submit_v1");
writes.add("p26_withdraw_v1");
writes.add("p26_subsystem_update_v1");
writes.add("p26_decide_v1");
reads.add("t4_staff_details_v1");
reads.add("t4_my_permissions_v1");
reads.add("o2_readiness_v1");
reads.add("o2_ops_context_v1");
writes.add("o2_save_branch_v1");
writes.add("o2_save_facility_v1");
writes.add("o2_save_extra_session_v1");
writes.add("o2_cancel_extra_session_v1");
reads.add("p5_waitlist_list_v1");
writes.add("t4_update_profile_v1");
writes.add("t4_update_profile_v2");
writes.add("t4_reactivate_v1");
writes.add("p5_update_v1");
writes.add("p5_update_v2");
writes.add("p5_archive_v1");
writes.add("p5_delete_v1");
writes.add("p5_waitlist_manage_v1");
writes.add("i2_save_player_demographics_v1");
reads.add("b21_desk_context_v1");
reads.add("b21_direct_report_v1");
reads.add("b21_guardian_proofs_v1");
writes.add("b21_program_v1");
writes.add("b21_save_plan_v1");
writes.add("b21_save_offer_v1");
writes.add("b21_set_self_pay_v1");
writes.add("b21_assign_subscription_v1");
writes.add("b21_freeze_subscription_v1");
writes.add("b21_submit_proof_v1");
writes.add("b21_review_proof_v1");
writes.add("b21_save_payment_settings_v1");
writes.add("b21_manage_subscription_v1");
writes.add("b21_direct_entry_v1");
writes.add("b21_direct_entry_v2");
writes.add("b21_direct_operation_v1");
writes.add("b21_bulk_renew_due_v1");

export class GatewayError extends Error {
  constructor(public code: "denied" | "limited" | "unavailable", public http: number) { super(code); }
}
export function gatewayRequest(input: string | URL | Request, init?: RequestInit) {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  const method = init?.method?.toUpperCase() ?? (input instanceof Request ? input.method : "GET");
  if (url.origin !== DATABASE_ORIGIN || url.search || method !== "POST" || !url.pathname.startsWith("/rest/v1/rpc/")) throw new GatewayError("denied", 403);
  const name = url.pathname.slice("/rest/v1/rpc/".length);
  let mutating = writes.has(name);
  if (name === "m1_invitation_v1" || name === "g3_invitation_v1" || name === "t4_invitation_v1") {
    if (typeof init?.body !== "string") throw new GatewayError("denied", 403);
    const args = JSON.parse(init.body);
    mutating = (name === "g3_invitation_v1" || name === "t4_invitation_v1") ? args.act !== "review" : args.accept_op !== null && args.accept_op !== undefined;
  } else if (!mutating && !reads.has(name)) throw new GatewayError("denied", 403);
  return { target: `${method}:/rpc/${name}`, mutating };
}

// Server-only caller supplies the key getter and shared external limiter. No
// proof is minted when the limiter denies, times out or throws.
export function gatewayFetch(subject: string, key: () => string, allowed: (mutating: boolean, target: string) => Promise<boolean>, send: typeof fetch = fetch): typeof fetch {
  return async (input, init) => {
    const { target, mutating } = gatewayRequest(input, init);
    if (!await allowed(mutating, target)) throw new GatewayError("limited", 429);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set("x-academyos-gateway", JSON.stringify(signProof("gateway", target, subject, [], key())));
    return send(input, { ...init, headers, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000) });
  };
}

export function exchangeNetworkKey(headers: Headers, key: string, hosted: boolean) {
  const ip = hosted ? headers.get("x-vercel-forwarded-for") : "local-development";
  if (!ip || (hosted && !isIP(ip))) throw new GatewayError("unavailable", 503);
  return createHmac("sha256", key).update(`exchange-network:v1:${ip.toLowerCase()}`).digest("hex");
}
