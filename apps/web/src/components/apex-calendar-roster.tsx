'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { CalendarSession } from '@/lib/experience-projections';
import { formatCount } from '@/lib/experience-format';
import type { DatePlan } from '@/lib/planning';
import { WorkspaceReadFailure } from '@/lib/workspace-read-owner';

export default function CalendarRoster({ item, locale, base, offline, read }: {
  item: CalendarSession;
  locale: string;
  base: string;
  offline: boolean;
  read: (item: CalendarSession, after: string | null, signal: AbortSignal) => Promise<DatePlan>;
}) {
  const ar = locale === 'ar';
  const [after, setAfter] = useState<string | null>(null);
  const [result, setResult] = useState<{ after: string | null; plan: DatePlan } | { after: string | null; error: string } | null>(null);
  const [revision, setRevision] = useState(0);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const rosterRef = useRef<HTMLUListElement>(null);
  const playerHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (playerId) playerHeading.current?.focus({ preventScroll: true }); }, [playerId]);
  useEffect(() => {
    if (offline) return;
    const controller = new AbortController();
    read(item, after, controller.signal).then(plan => {
      if (!controller.signal.aborted && plan.program === item.program && plan.day === item.day) setResult({ after, plan });
      else if (!controller.signal.aborted) setResult({ after, error: 'unavailable' });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ after, error: error instanceof WorkspaceReadFailure ? error.code : 'unavailable' });
    });
    return () => controller.abort();
  }, [item, after, offline, read, revision]);
  if (offline) return <p>{ar ? 'اتصل بالإنترنت لفتح القائمة لهذا التاريخ.' : 'Connect to open the roster for this date.'}</p>;
  if (!result || result.after !== after) return <p role="status">{ar ? 'جارٍ التحقق من القائمة…' : 'Checking the roster…'}</p>;
  if ('error' in result) return <p role="alert">
    {ar ? 'تعذر فتح القائمة.' : 'Could not open the roster.'}{' '}
    <button type="button" className="ax-button" onClick={() => { setResult(null); setRevision(value => value + 1); }}>{ar ? 'إعادة المحاولة' : 'Retry'}</button>
  </p>;
  const { plan } = result;
  const player = plan.players.find(person => person.id === playerId);
  if (player) return <div className="ax-roster-player">
    <button type="button" className="ax-button" onClick={() => {
      setPlayerId(null);
      requestAnimationFrame(() => rosterRef.current?.querySelector<HTMLButtonElement>(`[data-roster-player="${CSS.escape(player.id)}"]`)?.focus());
    }}>{ar ? 'العودة إلى القائمة' : 'Back to roster'}</button>
    <div className="ax-roster-person">
      <span className="ax-avatar" aria-hidden="true">{player.name.trim().slice(0, 1)}</span>
      <div><h3 ref={playerHeading} tabIndex={-1}>{player.name}</h3><p className="ax-muted">{ar ? 'لاعب في هذه القائمة' : 'Player on this roster'}</p></div>
    </div>
    <Link className="ax-button ax-full" prefetch={false} href={`${base}/players/${player.id}`}>{ar ? 'فتح ملف اللاعب' : 'Open player profile'}</Link>
  </div>;
  return <>
    <p className="ax-muted">{ar ? 'القائمة المخططة' : 'Planned roster'} · <bdi>{formatCount(locale, plan.count)}</bdi></p>
    {plan.players.length
      ? <ul className="ax-roster" ref={rosterRef}>{plan.players.map(player => <li key={player.id}>
        <button type="button" className="ax-related" data-roster-player={player.id} onClick={() => setPlayerId(player.id)}>
          <span className="ax-avatar" aria-hidden="true">{player.name.trim().slice(0, 1)}</span>
          <span>{player.name}</span><span aria-hidden="true">›</span>
        </button>
      </li>)}</ul>
      : <p>{ar ? 'لا يوجد لاعبون في هذه الصفحة.' : 'No players on this page.'}</p>}
    <div className="ax-pagination">
      {after && <button type="button" className="ax-button" onClick={() => setAfter(null)}>{ar ? 'الصفحة الأولى' : 'First page'}</button>}
      {plan.more && plan.players.length > 0 && <button type="button" className="ax-button" onClick={() => setAfter(plan.players.at(-1)?.id ?? null)}>{ar ? 'لاعبون آخرون' : 'More players'}</button>}
    </div>
  </>;
}
