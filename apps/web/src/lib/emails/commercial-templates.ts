export type CommercialEmailLocale = 'en' | 'ar';

export type CommercialEmailPayload = {
  subject: string;
  text: string;
  html: string;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function wrapHtml(locale: CommercialEmailLocale, title: string, bodyLines: string[]): string {
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const paragraphs = bodyLines.map(line => `<p style="margin:0 0 12px;line-height:1.6;">${escapeHtml(line)}</p>`).join('');
  return `<!doctype html><html lang="${locale}" dir="${dir}"><body style="font-family:system-ui,-apple-system,sans-serif;color:#111827;background:#f9fafb;padding:24px;"><div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:24px;"><h1 style="font-size:18px;margin:0 0 16px;">${escapeHtml(title)}</h1>${paragraphs}</div></body></html>`;
}

export function buildDemoVerificationEmail(input: {
  locale: CommercialEmailLocale;
  code: string;
  expiresMinutes: number;
}): CommercialEmailPayload {
  const ar = input.locale === 'ar';
  const subject = ar
    ? 'رمز التحقق لتحويل العرض التجريبي — AcademyOS'
    : 'Your AcademyOS demo conversion verification code';
  const title = ar ? 'تأكيد البريد الإلكتروني' : 'Verify your email address';
  const lines = ar
    ? [
        `رمز التحقق الخاص بك هو: ${input.code}`,
        `ينتهي هذا الرمز خلال ${input.expiresMinutes} دقيقة ويُستخدم مرة واحدة فقط.`,
        'لن يتم نسخ أي بيانات تجريبية إلى أكاديميتك الحقيقية.',
      ]
    : [
        `Your verification code is: ${input.code}`,
        `This single-use code expires in ${input.expiresMinutes} minutes.`,
        'No fictional demo data will be copied into your real academy.',
      ];
  return { subject, text: lines.join('\n\n'), html: wrapHtml(input.locale, title, lines) };
}

export function buildBillingNoticeEmail(input: {
  locale: CommercialEmailLocale;
  kind: 'invoice_issued' | 'invoice_due' | 'settlement_confirmed' | 'coverage_expiring' | 'plan_change_acceptance';
  academyName: string;
  amountFormatted?: string;
  dateLabel?: string;
}): CommercialEmailPayload {
  const ar = input.locale === 'ar';
  const name = input.academyName.trim() || 'AcademyOS';
  if (input.kind === 'settlement_confirmed') {
    const subject = ar ? `تم اعتماد الدفع — ${name}` : `Payment confirmed — ${name}`;
    const lines = ar
      ? [`تم اعتماد دفعة الاشتراك لأكاديمية ${name}.`, `مدفوع حتى: ${input.dateLabel ?? '—'}`]
      : [`Your subscription payment for ${name} has been confirmed.`, `Paid through: ${input.dateLabel ?? '—'}`];
    return { subject, text: lines.join('\n\n'), html: wrapHtml(input.locale, subject, lines) };
  }
  if (input.kind === 'coverage_expiring') {
    const subject = ar ? `تذكير بقرب انتهاء التغطية — ${name}` : `Subscription coverage expiring soon — ${name}`;
    const lines = ar
      ? [`تنتهي التغطية المدفوعة لأكاديمية ${name} في ${input.dateLabel ?? '—'}.`, 'يمكنك اختيار مدة الدفع المسبق التالية من صفحة خطة الأكاديمية.']
      : [`Paid coverage for ${name} ends on ${input.dateLabel ?? '—'}.`, 'You can choose your next prepaid term from the Academy Plan page.'];
    return { subject, text: lines.join('\n\n'), html: wrapHtml(input.locale, subject, lines) };
  }
  if (input.kind === 'invoice_due') {
    const subject = ar ? `تذكير بسداد الفاتورة — ${name}` : `Payment reminder — ${name}`;
    const lines = ar
      ? [`تستحق فاتورة اشتراك أكاديمية ${name} بقيمة ${input.amountFormatted ?? '—'} بتاريخ ${input.dateLabel ?? '—'}.`, 'يمكنك إتمام الدفع اليدوي المسبق من صفحة خطة الأكاديمية.']
      : [`An open subscription invoice for ${name} (${input.amountFormatted ?? '—'}) is due on ${input.dateLabel ?? '—'}.`, 'You can submit Manual Prepaid payment proof from the Academy Plan page.'];
    return { subject, text: lines.join('\n\n'), html: wrapHtml(input.locale, subject, lines) };
  }
  if (input.kind === 'plan_change_acceptance') {
    const subject = ar ? `مطلوب موافقة على تغيير الخطة — ${name}` : `Action required: review plan change — ${name}`;
    const lines = ar
      ? [`يوجد تغيير مقترح لخطة ${name} يسري في ${input.dateLabel ?? '—'}.`, 'تبقى اتفاقيتك الحالية كما هي حتى توافق صراحةً.']
      : [`A plan change has been proposed for ${name} effective ${input.dateLabel ?? '—'}.`, 'Your current agreement remains unchanged unless you explicitly accept.'];
    return { subject, text: lines.join('\n\n'), html: wrapHtml(input.locale, subject, lines) };
  }
  const subject = ar ? `فاتورة جديدة — ${name}` : `New invoice issued — ${name}`;
  const lines = ar
    ? [`صدرت فاتورة اشتراك جديدة لأكاديمية ${name} بقيمة ${input.amountFormatted ?? '—'}.`, `تاريخ الاستحقاق: ${input.dateLabel ?? '—'}`]
    : [`A new subscription invoice has been issued for ${name} (${input.amountFormatted ?? '—'}).`, `Due date: ${input.dateLabel ?? '—'}`];
  return { subject, text: lines.join('\n\n'), html: wrapHtml(input.locale, subject, lines) };
}
