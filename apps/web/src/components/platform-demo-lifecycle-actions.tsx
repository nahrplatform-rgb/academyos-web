'use client';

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
  const act = (action: PlatformDemoLifecycleAction) => {
    if (!allowed) return;
    void run(action, crypto.randomUUID(), demo.academyId);
  };

  return <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
    {demo.status === 'active' && <Button type="button" disabled={!allowed} onClick={() => act('hold_demo')}>
      {t('Hold demo', 'إيقاف العرض')}
    </Button>}
    {demo.status === 'held' && <>
      {canReactivate && <Button type="button" disabled={!allowed} onClick={() => act('reactivate_demo')}>
        {t('Reactivate demo', 'إعادة تفعيل العرض')}
      </Button>}
      <Button type="button" disabled={!allowed} onClick={() => act('delete_demo')}>
        {t('Delete demo', 'حذف العرض')}
      </Button>
    </>}
  </div>;
}
