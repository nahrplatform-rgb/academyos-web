'use client';

import { useId } from 'react';
import { Button } from './ui/controls';

export type PlatformDemoLifecycleRecord = {
  academyId: string;
  status: 'active' | 'held' | 'deleted';
};

export type PlatformDemoLifecycleAction = 'hold_demo' | 'reactivate_demo' | 'delete_demo';

type Props = {
  demo: PlatformDemoLifecycleRecord;
  allowed: boolean;
  canReactivate: boolean;
  t: (english: string, arabic: string) => string;
  run: (action: PlatformDemoLifecycleAction, operation: string, academy: string) => void | Promise<unknown>;
};

/** State-specific controls; the parent owns operation journaling, recovery and refresh. */
export default function PlatformDemoLifecycleActions({ demo, allowed, canReactivate, t, run }: Props) {
  const descriptionId = useId();
  const act = (action: PlatformDemoLifecycleAction) => {
    if (!allowed ||
      (action === 'hold_demo' && demo.status !== 'active') ||
      (action === 'reactivate_demo' && (demo.status !== 'held' || !canReactivate)) ||
      (action === 'delete_demo' && demo.status !== 'held')) return;
    void run(action, crypto.randomUUID(), demo.academyId);
  };

  return <div className="apex-settlement-card" style={{ minWidth: 0, display: 'grid', gap: '0.65rem' }}>
    <p id={descriptionId} style={{ margin: 0, color: 'var(--muted)' }}>
      {demo.status === 'active' && t(
        'Holding pauses the preview and preserves the fictional snapshot.',
        'يوقف التعليق المعاينة ويحفظ البيانات الافتراضية.',
      )}
      {demo.status === 'held' && t(
        'Reactivation requires the preserved snapshot and does not give a prospect access or send a message. Deleting removes the snapshot and keeps the lifecycle audit.',
        'تتطلب إعادة التفعيل البيانات المحفوظة ولا تمنح المهتم صلاحية الوصول أو ترسل رسالة. يؤدي الحذف إلى إزالة البيانات الافتراضية مع الاحتفاظ بسجل العمليات.',
      )}
      {demo.status === 'deleted' && t(
        'The fictional snapshot has been deleted. The lifecycle audit is retained.',
        'حُذفت البيانات الافتراضية. يُحتفظ بسجل العمليات.',
      )}
      {demo.status === 'held' && !canReactivate && <> {t('Reactivation is currently unavailable.', 'إعادة التفعيل غير متاحة حالياً.')}</>}
    </p>
    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
      {demo.status === 'active' && <Button type="button" aria-describedby={descriptionId} disabled={!allowed} onClick={() => act('hold_demo')}>
        {t('Hold demo', 'إيقاف العرض')}
      </Button>}
      {demo.status === 'held' && <>
        {canReactivate && <Button type="button" aria-describedby={descriptionId} disabled={!allowed} onClick={() => act('reactivate_demo')}>
          {t('Reactivate demo', 'إعادة تفعيل العرض')}
        </Button>}
        <Button type="button" aria-describedby={descriptionId} disabled={!allowed} onClick={() => act('delete_demo')}>
          {t('Delete demo', 'حذف العرض')}
        </Button>
      </>}
    </div>
  </div>;
}
