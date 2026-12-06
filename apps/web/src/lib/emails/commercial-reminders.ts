import { createHash } from 'node:crypto';
import { sendCommercialEmail } from '@/lib/email';
import { buildBillingNoticeEmail, type CommercialEmailLocale } from './commercial-templates';

export type DueReminderCandidate = {
  academyId: string;
  academyName?: string;
  templateKey: 'coverage_expiring' | 'invoice_due' | string;
  recipientEmail: string;
  locale?: string;
  dedupeKey: string;
  dueOn?: string | null;
  periodEnd?: string | null;
  amountMinor?: number;
};

export type ReminderDispatchResult = {
  remindersChecked: number;
  remindersSent: number;
  remindersSkipped: number;
};

export function hashRecipientEmail(email: string): string {
  return createHash('sha256').update(email.trim().toLowerCase(), 'utf8').digest('hex');
}

export function inferReminderLocale(locale: string | undefined, academyName: string): CommercialEmailLocale {
  if (locale === 'ar' || locale === 'en') return locale;
  return /\p{Script=Arabic}/u.test(academyName) ? 'ar' : 'en';
}

export function formatReminderAmount(amountMinor: number | undefined): string | undefined {
  if (typeof amountMinor !== 'number' || !Number.isFinite(amountMinor) || amountMinor <= 0) return undefined;
  return `${(amountMinor / 100).toFixed(2)} EGP`;
}

/**
 * Sends due bilingual billing reminders via Resend (respecting staging recipient
 * allowlists) and logs sent/failed outcomes via `x30_record_notification_v1`.
 */
export async function processDueBillingReminders(
  candidates: DueReminderCandidate[],
  deps: {
    env: Record<string, string | undefined>;
    recordNotification: (entry: {
      academyId: string;
      templateKey: string;
      recipientHash: string;
      providerMessageId: string | null;
      status: 'sent' | 'failed';
      dedupeKey: string;
    }) => Promise<void>;
    transport?: typeof fetch;
  },
): Promise<ReminderDispatchResult> {
  let remindersSent = 0;
  let remindersSkipped = 0;

  for (const item of candidates) {
    if (!item?.academyId || !item.recipientEmail || !item.dedupeKey) {
      remindersSkipped++;
      continue;
    }
    const kind = item.templateKey === 'coverage_expiring'
      ? 'coverage_expiring'
      : item.templateKey === 'invoice_due'
        ? 'invoice_due'
        : null;
    if (!kind) {
      remindersSkipped++;
      continue;
    }

    const academyName = (item.academyName ?? '').trim() || 'AcademyOS';
    const locale = inferReminderLocale(item.locale, academyName);
    const notice = buildBillingNoticeEmail({
      locale,
      kind,
      academyName,
      amountFormatted: formatReminderAmount(item.amountMinor),
      dateLabel: (kind === 'coverage_expiring' ? item.periodEnd : item.dueOn) ?? undefined,
    });
    const recipientHash = hashRecipientEmail(item.recipientEmail);

    try {
      const outcome = await sendCommercialEmail(
        deps.env,
        {
          to: item.recipientEmail,
          idempotencyKey: `academyos-cron-reminder/${item.dedupeKey}`,
          subject: notice.subject,
          text: notice.text,
          html: notice.html,
        },
        deps.transport,
      );

      if (!outcome.sent) {
        // Staging allowlist fence or unconfigured email: skip without poisoning DB dedupe.
        remindersSkipped++;
        continue;
      }

      await deps.recordNotification({
        academyId: item.academyId,
        templateKey: kind,
        recipientHash,
        providerMessageId: outcome.id ?? null,
        status: 'sent',
        dedupeKey: item.dedupeKey,
      });
      remindersSent++;
    } catch {
      try {
        await deps.recordNotification({
          academyId: item.academyId,
          templateKey: kind,
          recipientHash,
          providerMessageId: null,
          status: 'failed',
          dedupeKey: item.dedupeKey,
        });
      } catch {
        // Never allow logging failures to crash the rest of the cron run.
      }
      remindersSkipped++;
    }
  }

  return {
    remindersChecked: candidates.length,
    remindersSent,
    remindersSkipped,
  };
}
