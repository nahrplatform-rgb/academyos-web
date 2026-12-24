'use client';

import {useState, type ReactNode} from 'react';
import {Button, Input, Select} from './ui/controls';

// The current APIs return bounded pages. Never search a revealed recipient,
// count unseen appointments or use a filtered row as the server cursor.
export default function AppointmentDirectory<T extends {id: string; state: string; display_name?: string}>({
    ar, trainer, items, more, hasPrevious, busy, editing, error, invite, row, page, onFilter,
}: {
    ar: boolean; trainer: boolean; items: T[]; more: boolean; hasPrevious: boolean;
    busy: boolean; editing: boolean; error: boolean; invite: ReactNode;
    row: (item: T) => ReactNode; page: (after?: string) => void; onFilter: () => void;
}) {
    const t = (en: string, arabic: string) => ar ? arabic : en;
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState('');
    const term = query.trim().normalize('NFKC').toLowerCase();
    const filtered = items.filter(item => (!status || item.state === status) &&
        (!term || item.display_name?.normalize('NFKC').toLowerCase().includes(term)));
    const title = t('Saved appointments', 'التعيينات المحفوظة');
    const search = t('Search trainers on this page', 'البحث عن مدرب في هذه الصفحة');
    const disabled = busy || editing;
    return <section className="journey-card apex-directory-card appointment-directory">
        <div className="section-heading"><h2>{title}</h2>{invite}</div>
        {(items.length > 0 || hasPrevious) && <div className="appointment-filters">
            {trainer && <Input type="search" aria-label={search} placeholder={search} value={query} disabled={disabled}
                onChange={event => {setQuery(event.target.value); onFilter();}}/>}
            <Select aria-label={t('Appointment status', 'حالة التعيين')} value={status} disabled={disabled}
                onChange={event => {setStatus(event.target.value); onFilter();}}>
                <option value="">{t('All statuses', 'كل الحالات')}</option>
                <option value="pending">{t('Pending', 'قيد الانتظار')}</option>
                <option value="accepted">{t('Accepted', 'مقبولة')}</option>
                <option value="revoked">{t('Revoked', 'ملغاة')}</option>
                <option value="expired">{t('Expired', 'منتهية الصلاحية')}</option>
                <option value="ended">{t('Ended', 'منتهية')}</option>
            </Select>
            <span role="status">{ar ? `${filtered.length} من ${items.length} في هذه الصفحة` : `${filtered.length} of ${items.length} on this page`}</span>
        </div>}
        {!error && !items.length && <p>{t('No appointments on this page.',trainer?'لا توجد تعيينات في هذه الصفحة.':'لا توجد دعوات في هذه الصفحة.')}</p>}
        {items.length>0 && filtered.length===0 && <p>{t('No matches on this page.', 'لا توجد نتائج في هذه الصفحة.')}</p>}
        {filtered.length>0 && <table className="workspace-table" aria-busy={busy}>
            <caption className="visually-hidden">{title}</caption>
            <thead><tr><th>{t('Appointment','التعيين')}</th><th>{t('Current state','الحالة الحالية')}</th><th>{t('Actions','الإجراءات')}</th></tr></thead>
            <tbody>{filtered.map(row)}</tbody>
        </table>}
        {(more || hasPrevious) && <div className="journey-actions">
            {hasPrevious && <Button disabled={disabled} onClick={()=>page()}>{t('First page','الصفحة الأولى')}</Button>}
            {more && items.length>0 && <Button disabled={disabled} onClick={()=>page(items.at(-1)?.id)}>{t('Next page','الصفحة التالية')}</Button>}
        </div>}
    </section>;
}
