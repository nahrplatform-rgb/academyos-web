import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Document, Font, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer';

export type PrepaidDocumentInput = {
  academyName: string;
  invoice: {
    id: string; planVersion: number; months: number; monthlyPrice: number; amount: number;
    paid: number; cash: number; credit: number; issuedOn: string; due: string; expiresOn: string;
    start: string; end: string; state: 'due' | 'pending' | 'paid' | 'expired' | 'superseded';
    transferredOn: string | null; settlementId: string | null;
  };
  lines: { kind: string; code: string; name: string; quantity: number; price: number; amount: number; month: string; start: string; end: string }[];
};

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 10, color: '#19212e', lineHeight: 1.5 },
  title: { fontSize: 19, marginBottom: 15 },
  notice: { color: '#8a5700', marginBottom: 12 },
  heading: { fontSize: 12, marginTop: 14, marginBottom: 4 },
  row: { gap: 12, justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: '#cbd5e1' },
  label: { flex: 1 }, value: { maxWidth: '65%' }, numeric: { direction: 'ltr' },
  line: {
    gap: 10, alignItems: 'center', paddingVertical: 5, borderBottomWidth: 0.5, borderBottomColor: '#cbd5e1',
  },
  lineName: { fontSize: 11 },
  lineDates: { color: '#475569', direction: 'ltr' },
  lineDetails: { flex: 1 },
  rate: { width: 101 },
  amount: { width: 70 },
});
let fontsReady = false;
function font() {
  if (!fontsReady) {
    const relative = 'src/assets/payslip/NotoSansArabic-Regular.ttf';
    let bytes: Buffer;
    try { bytes = readFileSync(join(process.cwd(), relative)); }
    catch { bytes = readFileSync(join(process.cwd(), 'apps/web', relative)); }
    Font.register({ family: 'Prepaid Arabic', src: `data:font/ttf;base64,${bytes.toString('base64')}` });
    fontsReady = true;
  }
  return 'Prepaid Arabic';
}

export async function renderPrepaidDocument(input: PrepaidDocumentInput, locale: 'en' | 'ar', kind: 'invoice' | 'receipt') {
  const { invoice, lines } = input;
  if (kind === 'receipt' && (invoice.state !== 'paid' || !invoice.settlementId)) {
    throw new Error('A confirmed settlement is required for a receipt');
  }
  const ar = locale === 'ar';
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const money = (amount: number) => (amount / 100).toFixed(2);
  const states = {
    due: t('Due', 'مستحقة'), pending: t('Pending', 'قيد المراجعة'), paid: t('Paid', 'مدفوعة'),
    expired: t('Expired', 'منتهية'), superseded: t('Superseded', 'استُبدلت'),
  };
  const items: Record<string, string> = {
    extra_programs: t('Extra programs', 'برامج إضافية'),
    extra_storage: t('Extra storage', 'مساحة تخزين إضافية'),
    advanced_analytics: t('Advanced analytics', 'تحليلات متقدمة'),
  };
  const row = (label: string, value: string, numeric = false) => (
    <View key={label} wrap={false} style={[styles.row, { flexDirection: ar ? 'row-reverse' : 'row' }]}>
      <Text style={styles.label}>{label}</Text><Text style={numeric ? [styles.value, styles.numeric] : styles.value}>{value}</Text>
    </View>
  );
  const title = kind === 'invoice' ? t('Prepaid invoice', 'فاتورة الدفع المسبق') : t('Settlement receipt', 'إيصال التسوية');
  return renderToBuffer(<Document title={title}>
    <Page size="A4" style={[styles.page, { fontFamily: font(), direction: ar ? 'rtl' : 'ltr', textAlign: ar ? 'right' : 'left' }]}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.notice}>{t('Fictional document · Fictional units', 'مستند افتراضي · وحدات افتراضية')}</Text>
      {row(t('Academy', 'الأكاديمية'), input.academyName)}
      {row(t('Invoice ID', 'رقم الفاتورة'), invoice.id, true)}
      {row(t('Status', 'الحالة'), states[invoice.state])}
      {row(t('Plan version', 'إصدار الخطة'), String(invoice.planVersion), true)}
      {row(t('Term (months)', 'المدة (بالأشهر)'), String(invoice.months), true)}
      {row(t('Monthly price', 'السعر الشهري'), money(invoice.monthlyPrice), true)}
      {row(t('Service period', 'فترة الخدمة'), `${invoice.start} / ${invoice.end}`, true)}
      {row(t('Issued on', 'تاريخ الإصدار'), invoice.issuedOn, true)}
      {row(t('Due date', 'تاريخ الاستحقاق'), invoice.due, true)}
      {row(t('Payment claim deadline', 'آخر موعد لتقديم طلب الدفع'), invoice.expiresOn, true)}
      {kind === 'receipt' && invoice.settlementId && row(t('Settlement ID', 'رقم التسوية'), invoice.settlementId, true)}
      {kind === 'receipt' && invoice.transferredOn && row(t('Transfer date', 'تاريخ التحويل'), invoice.transferredOn, true)}
      <View wrap={false}>
        <Text style={styles.heading}>{t('Amount summary', 'ملخص المبالغ')}</Text>
        {row(t('Total', 'الإجمالي'), money(invoice.amount), true)}
        {kind === 'receipt' && row(t('Cash confirmed', 'النقد المؤكد'), money(invoice.cash), true)}
        {kind === 'receipt' && row(t('Unapplied credit', 'الرصيد الدائن غير المستخدم'), money(invoice.credit), true)}
        {row(t('Applied to invoice', 'المبلغ المخصص للفاتورة'), money(invoice.paid), true)}
        {row(t('Balance due', 'الرصيد المستحق'), money(invoice.state === 'superseded' ? 0 : invoice.amount - invoice.paid), true)}
      </View>
      <Text style={styles.heading} minPresenceAhead={55}>{t('Invoice lines', 'بنود الفاتورة')}</Text>
      <View style={[styles.line, { flexDirection: ar ? 'row-reverse' : 'row' }]} wrap={false}>
        <Text style={styles.lineDetails}>{t('Item and service dates', 'البند وتواريخ الخدمة')}</Text>
        <Text style={styles.rate}>{t('Qty × monthly price', 'الكمية × السعر الشهري')}</Text>
        <Text style={styles.amount}>{t('Amount', 'المبلغ')}</Text>
      </View>
      {lines.map(line => <View key={`${line.code}:${line.month}:${line.start}`}
        style={[styles.line, { flexDirection: ar ? 'row-reverse' : 'row' }]} wrap={false}>
        <View style={styles.lineDetails}>
          <Text style={styles.lineName}>{line.kind === 'plan' ? t('Plan', 'الخطة') : items[line.code] ?? line.name}</Text>
          <Text style={styles.lineDates}>{line.start} / {line.end}</Text>
        </View>
        <Text style={[styles.rate, styles.numeric]}>{line.quantity} × {money(line.price)}</Text>
        <Text style={[styles.amount, styles.numeric]}>{money(line.amount)}</Text>
      </View>)}
    </Page>
  </Document>);
}
