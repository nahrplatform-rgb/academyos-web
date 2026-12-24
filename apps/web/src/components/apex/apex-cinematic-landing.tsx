'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';

type SportKey = 'football' | 'swimming';

type WorkflowStep = {
  title: string;
  value: string;
  note: string;
  stage: string;
};

type WorkflowDefinition = {
  id: string;
  tab: string;
  kicker: string;
  title: string;
  description: string;
  steps: readonly [WorkflowStep, WorkflowStep, WorkflowStep, WorkflowStep];
};

type EcosystemNode = {
  id: string;
  label: string;
  detail: string;
  color: string;
  x: number;
  y: number;
};

type Props = {
  locale: string;
  ready: boolean;
};

const CHAPTER_PROGRESS = [0, 0.27, 0.56, 0.88] as const;

export default function ApexCinematicLanding({ locale, ready }: Props) {
  const ar = locale === 'ar';
  const filmRef = useRef<HTMLElement | null>(null);
  const reducedMotionAnchorRef = useRef<number | null>(null);
  const [filmProgress, setFilmProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [sport, setSport] = useState<SportKey>('football');
  const [workflowIndex, setWorkflowIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [activeNodeId, setActiveNodeId] = useState('scheduling');
  const [previewPreset, setPreviewPreset] = useState<'signature' | 'hybrid' | 'midnight'>('signature');

  useLayoutEffect(() => {
    if (!reducedMotion || reducedMotionAnchorRef.current === null) return;
    window.scrollTo({ top: reducedMotionAnchorRef.current, behavior: 'instant' });
    reducedMotionAnchorRef.current = null;
  }, [reducedMotion]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      if (mq.matches) {
        setReducedMotion(true);
        setPlaying(false);
      }
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    let raf = 0;
    const updateProgress = () => {
      raf = 0;
      const el = filmRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = el.offsetHeight - window.innerHeight;
      if (scrollable <= 0) return;
      const raw = Math.min(1, Math.max(0, -rect.top / scrollable));
      setFilmProgress(raw);
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(updateProgress);
    };
    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (!playing || reducedMotion) return;
    const timer = window.setInterval(() => {
      setStepIndex((prev) => (prev + 1) % 4);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [playing, reducedMotion]);

  const chapter = useMemo(() => {
    if (filmProgress >= 0.78) return 3;
    if (filmProgress >= 0.48) return 2;
    if (filmProgress >= 0.2) return 1;
    return 0;
  }, [filmProgress]);

  const story = ar ? [
    ['رياضات مختلفة.', 'نظام واحد متكامل.', 'نظّم التدريب واللاعبين والمدربين والماليات في مكان واحد لكل الأعمار والمستويات.'],
    ['كل حركة.', 'هدف أكبر.', 'رياضتان وطموح واحد: مساعدة كل رياضي على التقدّم.'],
    ['وراء كل رياضي.', 'منظومة تشغيل متكاملة.', 'تجتمع الحصص والأفراد والموارد والسجلات في تجربة واحدة.'],
    ['تعرّف على', 'AcademyOS.', 'أبيكس سيجنتشر. تجربة التشغيل وراء اللعبة.'],
  ] : [
    ['Different sports.', 'One powerful system.', 'Manage training, athletes, coaches and finances in one connected workspace, for every age and every level.'],
    ['Every movement.', 'A greater purpose.', 'Two disciplines. One ambition: helping every athlete move forward.'],
    ['Behind every athlete.', 'An entire operation.', 'Sessions, people, resources and records converge into one connected experience.'],
    ['Meet', 'AcademyOS.', 'Apex Signature. The operating experience behind the game.'],
  ];
  const [headline, emphasis, description] = story[chapter];
  const chapters = useMemo(
    () =>
      ar
        ? [
            { label: '01 / البداية', target: CHAPTER_PROGRESS[0] },
            { label: '02 / الحركة', target: CHAPTER_PROGRESS[1] },
            { label: '03 / التكامل', target: CHAPTER_PROGRESS[2] },
            { label: '04 / أبيكس', target: CHAPTER_PROGRESS[3] },
          ]
        : [
            { label: '01 / Origins', target: CHAPTER_PROGRESS[0] },
            { label: '02 / Motion', target: CHAPTER_PROGRESS[1] },
            { label: '03 / Connected', target: CHAPTER_PROGRESS[2] },
            { label: '04 / Apex', target: CHAPTER_PROGRESS[3] },
          ],
    [ar],
  );

  const workflows = useMemo<Record<SportKey, readonly WorkflowDefinition[]>>(
    () => ({
      football: [
        {
          id: 'scheduling',
          tab: ar ? '01 الجدولة' : '01 Scheduling',
          kicker: ar ? 'كرة القدم / الجدولة' : 'Football / Scheduling',
          title: ar ? 'حصة تدريبية، من الفكرة إلى الجدول.' : 'A session, from idea to schedule.',
          description: ar
            ? 'رحلة متصلة واحدة تحفظ سياق المجموعة والملعب والمدرب.'
            : 'A single connected journey, with squad, pitch, and coach context preserved.',
          steps: [
            {
              title: ar ? 'اختيار المجموعة' : 'Select squad',
              value: ar ? 'تحت 14 · ملعب 1' : 'U14 · Pitch 1',
              note: ar ? 'تحديد الفئة العمرية وسعة الحصة.' : 'Assign age group, pitch slot, and capacity.',
              stage: ar ? 'مسودة' : 'Draft',
            },
            {
              title: ar ? 'تعيين المدرب' : 'Assign coach',
              value: ar ? 'كابتن عمر · متاح' : 'Coach Omar · Ready',
              note: ar ? 'التحقق من توفر المدرب دون تعارض.' : 'Confirm coach availability without overlap.',
              stage: ar ? 'جاهز' : 'Ready',
            },
            {
              title: ar ? 'نشر الأسبوع' : 'Publish week',
              value: ar ? 'الثلاثاء 17:30' : 'Tue 17:30',
              note: ar ? 'مشاركة الجدول مع المدربين وأولياء الأمور.' : 'Share confirmed sessions with staff and families.',
              stage: ar ? 'مراجعة' : 'Review',
            },
            {
              title: ar ? 'تحديث فوري' : 'Live sync',
              value: ar ? 'تغيير ملعب مسجل' : 'Pitch swap logged',
              note: ar ? 'أي تعديل في الحصة يظهر بوضوح للجميع.' : 'Dated session changes stay traceable.',
              stage: ar ? 'محدّث' : 'Updated',
            },
          ],
        },
        {
          id: 'attendance',
          tab: ar ? '02 الحضور' : '02 Attendance',
          kicker: ar ? 'كرة القدم / الحضور' : 'Football / Attendance',
          title: ar ? 'سجل حضور ميداني واضح وسريع.' : 'Field register built for matchday pace.',
          description: ar
            ? 'توثيق الحضور بالأسماء أو رمز الاستجابة مع حفظ التعديلات المراجَعة.'
            : 'Capture squad attendance directly or via QR with audited corrections.',
          steps: [
            {
              title: ar ? 'فتح السجل' : 'Open register',
              value: ar ? 'قائمة تحت 14' : 'U14 Roster',
              note: ar ? 'عرض اللاعبين المسجلين في الحصة المحددة.' : 'Load enrolled athletes for the active pitch session.',
              stage: ar ? 'مسودة' : 'Draft',
            },
            {
              title: ar ? 'رصد الحضور' : 'Mark check-ins',
              value: ar ? 'تأكيد / غياب / تأخير' : 'Present / Late / Absent',
              note: ar ? 'تسجيل الحالة بنقرة واحدة أو مسح البطاقة.' : 'One-tap status capture or player card QR scan.',
              stage: ar ? 'جاهز' : 'Ready',
            },
            {
              title: ar ? 'طلبات التصحيح' : 'Correction queue',
              value: ar ? 'مراجعة مشرف' : 'Supervisor review',
              note: ar ? 'توثيق أي طلب تعديل لاحق مع سببه.' : 'Review attendance adjustment requests cleanly.',
              stage: ar ? 'مراجعة' : 'Review',
            },
            {
              title: ar ? 'اعتماد السجل' : 'Final record',
              value: ar ? 'سجل الحصة محفوظ' : 'Register saved',
              note: ar ? 'تحديث سجل التقدم دون تكرار عند انقطاع الشبكة.' : 'Idempotent save protects offline captures.',
              stage: ar ? 'محدّث' : 'Updated',
            },
          ],
        },
        {
          id: 'development',
          tab: ar ? '03 التطوير' : '03 Development',
          kicker: ar ? 'كرة القدم / التطوير' : 'Football / Development',
          title: ar ? 'ملاحظات المهارات مرتبطة بكل حصة.' : 'Skill milestones tied to real sessions.',
          description: ar
            ? 'متابعة الجوانب الفنية والبدنية لكل لاعب ومشاركتها بوضوح مع ولي الأمر.'
            : 'Track technical and tactical notes with calm family visibility.',
          steps: [
            {
              title: ar ? 'اختيار المعيار' : 'Pick focus area',
              value: ar ? 'التحكم بالكرة' : 'Ball mastery',
              note: ar ? 'معايير تطوير منظمة حسب المرحلة العمرية.' : 'Structured evaluation cues by age band.',
              stage: ar ? 'مسودة' : 'Draft',
            },
            {
              title: ar ? 'تدوين الملاحظة' : 'Coach feedback',
              value: ar ? 'تقدّم ملحوظ' : 'Steady progress',
              note: ar ? 'ملاحظات مركّزة بعد الحصة التدريبية.' : 'Concise coach observation linked to session date.',
              stage: ar ? 'جاهز' : 'Ready',
            },
            {
              title: ar ? 'مراجعة الملف' : 'Athlete profile',
              value: ar ? 'ملخص دوري' : 'Term snapshot',
              note: ar ? 'تجميع التقييمات في مسار نمو متكامل.' : 'Combine milestones across the training cycle.',
              stage: ar ? 'مراجعة' : 'Review',
            },
            {
              title: ar ? 'مشاركة العائلة' : 'Family view',
              value: ar ? 'بوابة ولي الأمر' : 'Guardian portal',
              note: ar ? 'عرض التطور للآباء بصيغة واضحة ومحترمة.' : 'Clear progress summary for guardians.',
              stage: ar ? 'محدّث' : 'Updated',
            },
          ],
        },
        {
          id: 'finance',
          tab: ar ? '04 المالية' : '04 Finance',
          kicker: ar ? 'كرة القدم / الشؤون المالية' : 'Football / Finance',
          title: ar ? 'تنظيم الفواتير دون تعقيد محاسبي.' : 'Clear academy billing without spreadsheet noise.',
          description: ar
            ? 'فصل دقيق بين اشتراك الأكاديمية، تحصيل العائلات، ومستحقات المدربين.'
            : 'Clean separation across family billing, receivables, and coach payouts.',
          steps: [
            {
              title: ar ? 'خطة الرسوم' : 'Fee schedule',
              value: ar ? 'دورة تدريبية' : 'Training cycle',
              note: ar ? 'ربط الخطة بالمجموعة التدريبية المعتمدة.' : 'Align billing cycle to active squad enrollment.',
              stage: ar ? 'مسودة' : 'Draft',
            },
            {
              title: ar ? 'إصدار الفاتورة' : 'Issue statement',
              value: ar ? 'مراجعة مسودة' : 'Draft check',
              note: ar ? 'تأكيد البيانات والفترات قبل الاعتماد.' : 'Verify period and terms before publishing.',
              stage: ar ? 'جاهز' : 'Ready',
            },
            {
              title: ar ? 'متابعة السداد' : 'Payment status',
              value: ar ? 'سجل موثق' : 'Audited ledger',
              note: ar ? 'تسجيل المدفوعات والملاحظات مع حماية التكرار.' : 'Idempotent payment recording with full audit trail.',
              stage: ar ? 'مراجعة' : 'Review',
            },
            {
              title: ar ? 'تسوية المدرب' : 'Coach ledger',
              value: ar ? 'حسب الحصص' : 'Session-linked',
              note: ar ? 'ربط المستحقات بالحصص الفعلية المنفذة.' : 'Keep trainer compensation linked to delivered sessions.',
              stage: ar ? 'محدّث' : 'Updated',
            },
          ],
        },
      ],
      swimming: [
        {
          id: 'scheduling',
          tab: ar ? '01 الجدولة' : '01 Scheduling',
          kicker: ar ? 'السباحة / الجدولة' : 'Swimming / Scheduling',
          title: ar ? 'تنسيق الحارات والمستويات بدقة.' : 'Pool lanes and levels coordinated cleanly.',
          description: ar
            ? 'توزيع المسارات والأوقات حسب مستوى السباحة والمرحلة العمرية.'
            : 'Assign lanes, coaches, and age bands in one unified calendar.',
          steps: [
            {
              title: ar ? 'اختيار الحارة' : 'Allocate lane',
              value: ar ? 'حارة 3 · مسبح 25م' : 'Lane 3 · 25m Pool',
              note: ar ? 'تحديد مستوى المجموعة وسعة المسبح.' : 'Match lane capacity to swimmer level.',
              stage: ar ? 'مسودة' : 'Draft',
            },
            {
              title: ar ? 'تعيين المدرب' : 'Assign instructor',
              value: ar ? 'كابتن ليلى · جاهز' : 'Coach Layla · Ready',
              note: ar ? 'تأكيد إشراف المدرب على الحارة المحددة.' : 'Confirm lane supervision without schedule clashes.',
              stage: ar ? 'جاهز' : 'Ready',
            },
            {
              title: ar ? 'جدولة الأسبوع' : 'Publish lanes',
              value: ar ? 'الأربعاء 18:00' : 'Wed 18:00',
              note: ar ? 'إظهار الحصص في جدول المدرب وولي الأمر.' : 'Sync confirmed lane times to coach and family views.',
              stage: ar ? 'مراجعة' : 'Review',
            },
            {
              title: ar ? 'تعديل مرن' : 'Lane update',
              value: ar ? 'حارة بديلة موثقة' : 'Lane shift logged',
              note: ar ? 'تحديث فوري لأي تغيير في المسبح.' : 'Preserve change history when pool slots shift.',
              stage: ar ? 'محدّث' : 'Updated',
            },
          ],
        },
        {
          id: 'attendance',
          tab: ar ? '02 الحضور' : '02 Attendance',
          kicker: ar ? 'السباحة / الحضور' : 'Swimming / Attendance',
          title: ar ? 'تحضير السباحين عند حافة المسبح.' : 'Poolside check-in designed for quick turns.',
          description: ar
            ? 'سجل حضور موثوق يعمل بسلاسة على الهاتف أو الجهاز اللوحي.'
            : 'Fast roster verification on mobile or tablet at poolside.',
          steps: [
            {
              title: ar ? 'قائمة الحارة' : 'Lane roster',
              value: ar ? 'المستوى الفضي' : 'Silver Level',
              note: ar ? 'تحميل أسماء السباحين المسجلين بالحارة.' : 'Load swimmers registered for the current lane slot.',
              stage: ar ? 'مسودة' : 'Draft',
            },
            {
              title: ar ? 'تأكيد الوصول' : 'Verify arrival',
              value: ar ? 'بطاقة QR / يدوي' : 'QR / Manual mark',
              note: ar ? 'مسح سريع عند الدخول أو تحديد مباشر.' : 'Scan member card or tap directly in the register.',
              stage: ar ? 'جاهز' : 'Ready',
            },
            {
              title: ar ? 'مراجعة الغياب' : 'Follow-up notes',
              value: ar ? 'سجل منظم' : 'Audit ready',
              note: ar ? 'توثيق الأعذار والتعويض ضمن الصلاحيات.' : 'Capture notes and exception reviews cleanly.',
              stage: ar ? 'مراجعة' : 'Review',
            },
            {
              title: ar ? 'حفظ آمن' : 'Protected save',
              value: ar ? 'متزامن بالكامل' : 'Synced safely',
              note: ar ? 'حماية التسجيل عند ضعف الإشارة قرب المسبح.' : 'Recoverable submission even in weak signal areas.',
              stage: ar ? 'محدّث' : 'Updated',
            },
          ],
        },
        {
          id: 'development',
          tab: ar ? '03 التطوير' : '03 Development',
          kicker: ar ? 'السباحة / التطوير' : 'Swimming / Development',
          title: ar ? 'تدرّج المهارات من أول سباحة إلى المنافسة.' : 'Stroke progression from first glide to laps.',
          description: ar
            ? 'متابعة إتقان السباحات والانتقال بين المستويات بوضوح.'
            : 'Track stroke technique and level milestones with clarity.',
          steps: [
            {
              title: ar ? 'تقييم الأسلوب' : 'Stroke check',
              value: ar ? 'السباحة الحرة' : 'Freestyle form',
              note: ar ? 'ملاحظات واضحة حول التنفس والدوران.' : 'Record breathing cadence and turn notes.',
              stage: ar ? 'مسودة' : 'Draft',
            },
            {
              title: ar ? 'إنجاز المستوى' : 'Level milestone',
              value: ar ? 'انتقال مقترح' : 'Advancement cue',
              note: ar ? 'توثيق جاهزية السباح للانتقال للمستوى التالي.' : 'Log readiness for the next swimming band.',
              stage: ar ? 'جاهز' : 'Ready',
            },
            {
              title: ar ? 'سجل السباح' : 'Swimmer timeline',
              value: ar ? 'مسار موثق' : 'Progress log',
              note: ar ? 'عرض التقدم عبر الفصول التدريبية.' : 'Keep historical evaluations organized per athlete.',
              stage: ar ? 'مراجعة' : 'Review',
            },
            {
              title: ar ? 'اطلاع ولي الأمر' : 'Family update',
              value: ar ? 'ملخص واضح' : 'Guardian summary',
              note: ar ? 'تحديث بسيط يوضح نقاط القوة والخطوة التالية.' : 'Share constructive milestones with parents.',
              stage: ar ? 'محدّث' : 'Updated',
            },
          ],
        },
        {
          id: 'finance',
          tab: ar ? '04 المالية' : '04 Finance',
          kicker: ar ? 'السباحة / الشؤون المالية' : 'Swimming / Finance',
          title: ar ? 'إدارة مالية موحدة لكل مجموعات المسبح.' : 'Unified billing across pool levels and seasons.',
          description: ar
            ? 'شفافية تامة في الفواتير والدفعات دون خلط بين المحافظ.'
            : 'Consistent statements and coach tracking without mixed ledgers.',
          steps: [
            {
              title: ar ? 'حساب العضوية' : 'Program link',
              value: ar ? 'اشتراك فصلي' : 'Term enrollment',
              note: ar ? 'ربط الفاتورة بمجموعة السباحة الفعلية.' : 'Tie invoices to active swimming group enrollment.',
              stage: ar ? 'مسودة' : 'Draft',
            },
            {
              title: ar ? 'مراجعة التفاصيل' : 'Verify invoice',
              value: ar ? 'دون رسوم خفية' : 'Clear line items',
              note: ar ? 'عرض التواريخ والتفاصيل قبل الإرسال.' : 'Review dates and terms before confirming.',
              stage: ar ? 'جاهز' : 'Ready',
            },
            {
              title: ar ? 'تأكيد التحصيل' : 'Receipt log',
              value: ar ? 'إيصال مسجل' : 'Audited receipt',
              note: ar ? 'حفظ كل عملية بسجل غير قابل للعبث.' : 'Every confirmation stays traceable in the ledger.',
              stage: ar ? 'مراجعة' : 'Review',
            },
            {
              title: ar ? 'ملخص التشغيل' : 'Operational view',
              value: ar ? 'صورة شاملة' : 'Aligned picture',
              note: ar ? 'اتساق كامل بين الجداول والحضور والمالية.' : 'Schedule, attendance, and billing stay aligned.',
              stage: ar ? 'محدّث' : 'Updated',
            },
          ],
        },
      ],
    }),
    [ar],
  );

  const ecosystemNodes = useMemo<readonly EcosystemNode[]>(
    () =>
      ar
        ? [
            {
              id: 'scheduling',
              label: 'الجدولة',
              detail: 'ربط الحصص والملاعب والحارات والمدربين في تقويم تشغيلي واحد.',
              color: '#9ecaed',
              x: 19,
              y: 25,
            },
            {
              id: 'attendance',
              label: 'الحضور',
              detail: 'سجل حضور ميداني ومراجعة التصحيحات وبطاقات QR مع حماية العمل الميداني.',
              color: '#d9f36b',
              x: 81,
              y: 25,
            },
            {
              id: 'people',
              label: 'اللاعبون والطاقم',
              detail: 'ملفات موحدة للاعبين وأولياء الأمور والمدربين بصلاحيات محددة لكل دور.',
              color: '#d9c8f2',
              x: 16,
              y: 72,
            },
            {
              id: 'development',
              label: 'التطوير',
              detail: 'ملاحظات المهارات والتقييمات المرتبطة بالحصص مع رؤية واضحة للعائلة.',
              color: '#ff693d',
              x: 84,
              y: 72,
            },
            {
              id: 'finance',
              label: 'الفوترة والمالية',
              detail: 'إدارة واضحة للفواتير والتحصيل ومستحقات المدربين في دفتر منضبط.',
              color: '#e9d49b',
              x: 50,
              y: 88,
            },
          ]
        : [
            {
              id: 'scheduling',
              label: 'Scheduling',
              detail: 'Connect sessions, pitches or lanes, and coaching staff in one planning context.',
              color: '#9ecaed',
              x: 19,
              y: 25,
            },
            {
              id: 'attendance',
              label: 'Attendance',
              detail: 'Field-ready registers, QR card capture, and supervised correction queues.',
              color: '#d9f36b',
              x: 81,
              y: 25,
            },
            {
              id: 'people',
              label: 'Players & Staff',
              detail: 'Verified memberships across owners, coaches, athletes, and guardians.',
              color: '#d9c8f2',
              x: 16,
              y: 72,
            },
            {
              id: 'development',
              label: 'Development',
              detail: 'Session-linked skill observations and constructive milestones for families.',
              color: '#ff693d',
              x: 84,
              y: 72,
            },
            {
              id: 'finance',
              label: 'Billing & Finance',
              detail: 'Structured statements, audited payments, and transparent trainer compensation.',
              color: '#e9d49b',
              x: 50,
              y: 88,
            },
          ],
    [ar],
  );

  const pillars = useMemo(
    () =>
      ar
        ? [
            {
              num: '01',
              title: 'الأكاديمية والأعضاء',
              desc: 'هوية واحدة للأكاديمية، فروع منظمة، وإدارة دعوات وصلاحيات المدربين وأولياء الأمور.',
              tag: 'الهيكل والعضوية',
            },
            {
              num: '02',
              title: 'الجداول والحضور',
              desc: 'تخطيط البرامج والمجموعات، تعديلات الجلسات المؤرخة، ورصد الحضور الميداني وQR.',
              tag: 'التشغيل اليومي',
            },
            {
              num: '03',
              title: 'الشؤون المالية',
              desc: 'فصل واضح بين رسوم العائلات ومستحقات المدربين وإدارة الباقات والالتزامات.',
              tag: 'انضباط مالي',
            },
            {
              num: '04',
              title: 'التقييمات والتواصل',
              desc: 'توثيق تطور اللاعبين، متابعة التغذية الراجعة، وتذاكر دعم منظمة داخل الأكاديمية.',
              tag: 'متابعة الرياضي',
            },
          ]
        : [
            {
              num: '01',
              title: 'Academy & people',
              desc: 'Verified academy setup, branch structure, and role-scoped invitations for staff and families.',
              tag: 'Foundation & access',
            },
            {
              num: '02',
              title: 'Scheduling & attendance',
              desc: 'Program planning, dated session changes, QR cards, and field-ready attendance registers.',
              tag: 'Daily operations',
            },
            {
              num: '03',
              title: 'Finance & billing',
              desc: 'Separated ledgers for family collections, trainer compensation, and platform billing.',
              tag: 'Financial clarity',
            },
            {
              num: '04',
              title: 'Evaluations & communication',
              desc: 'Coach skill feedback, guardian progress portals, and structured support threads.',
              tag: 'Athlete journey',
            },
          ],
    [ar],
  );

  const roles = useMemo(
    () =>
      ar
        ? [
            {
              key: 'coach',
              badge: 'المدرب',
              title: 'تحضير الحصة، والتركيز على الميدان.',
              desc: 'جدول اليوم، سجل الحضور، وملاحظات التطوير في متناول اليد دون قوائم مزدحمة.',
            },
            {
              key: 'owner',
              badge: 'مالك الأكاديمية',
              title: 'رؤية تشغيلية شاملة مع تفويض منضبط.',
              desc: 'إدارة الفروع والرياضات والصلاحيات والمالية من لوحة متصلة قابلة للتخصيص.',
            },
            {
              key: 'guardian',
              badge: 'ولي الأمر',
              title: 'قرب دائم من مسيرة الرياضي.',
              desc: 'مواعيد التدريب، سجل الحضور، وتحديثات التطور في بوابة عائلية واضحة.',
            },
          ]
        : [
            {
              key: 'coach',
              badge: 'Coach',
              title: 'Prepare the session, focus on coaching.',
              desc: 'Today’s schedule, poolside or pitchside register, and skill notes without clerical friction.',
            },
            {
              key: 'owner',
              badge: 'Academy Owner',
              title: 'See the connected operational picture.',
              desc: 'Coordinate branches, sports, staff permissions, and billing from one customizable workspace.',
            },
            {
              key: 'guardian',
              badge: 'Guardian',
              title: 'Stay close to the athlete’s journey.',
              desc: 'Session calendars, attendance confirmations, and skill milestones in a calm family portal.',
            },
          ],
    [ar],
  );

  const activeWorkflow = workflows[sport][workflowIndex] ?? workflows[sport][0];
  const activeStep = activeWorkflow.steps[stepIndex] ?? activeWorkflow.steps[0];
  const activeNode = ecosystemNodes.find((n) => n.id === activeNodeId) ?? ecosystemNodes[0];

  function handleChapterSelect(targetProgress: number) {
    setFilmProgress(targetProgress);
    const el = filmRef.current;
    if (!el || reducedMotion || el.offsetHeight <= window.innerHeight) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const scrollable = Math.max(0, el.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: top + scrollable * targetProgress,
      behavior: 'smooth',
    });
  }

  function selectSportWorkflow(nextSport: SportKey) {
    setSport(nextSport);
    setStepIndex(0);
    setPlaying(false);
    const section = document.getElementById('workflows');
    if (section) {
      section.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  }

  const percent = Math.round(filmProgress * 100);
  const filmStyle = { '--film-p': filmProgress.toFixed(3) } as CSSProperties;

  return (
    <div
      className="app-scene apex-landing"
      lang={locale}
      dir={ar ? 'rtl' : 'ltr'}
      data-motion={reducedMotion ? 'reduced' : 'full'}
    >
      <a className="skip-link" href="#main-landing">
        {ar ? 'تخطي إلى المحتوى' : 'Skip to content'}
      </a>

      <header className="apex-landing-top">
        <Link className="apex-brand" href={`/${locale}`} aria-label={ar ? 'الرئيسية AcademyOS' : 'AcademyOS home'}>
          <span className="apex-brand-mark" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/academy-mark.svg" alt="" width={18} height={18} />
          </span>
          <span className="apex-brand-text">
            AcademyOS <small>APEX</small>
          </span>
        </Link>

        <nav className="apex-landing-nav" aria-label={ar ? 'التنقل الرئيسي' : 'Main navigation'}>
          <a href="#sports">{ar ? 'الرياضات' : 'Sports'}</a>
          <a href="#workflows">{ar ? 'التجربة' : 'Experience'}</a>
          <a href="#connected">{ar ? 'النظام المتكامل' : 'Connected system'}</a>
          <a href="#pillars">{ar ? 'القدرات' : 'Capabilities'}</a>
        </nav>

        <div className="apex-landing-actions">
          {/* A document transition keeps Back to a fragment and its original document language together. */}
          <a className="apex-lang-btn" href={ar ? '/en' : '/ar'} hrefLang={ar ? 'en' : 'ar'}>
            {ar ? 'English' : 'العربية'}
          </a>
          {ready ? (
            <Link className="button apex-cta" href={`/${locale}/sign-in`}>
              <span>{ar ? 'تسجيل الدخول' : 'Sign in'}</span>
              <span aria-hidden="true">↗</span>
            </Link>
          ) : (
            <span className="apex-setup-badge" role="status">
              {ar ? 'جارٍ الإعداد' : 'Setup in progress'}
            </span>
          )}
        </div>
      </header>

      <main id="main-landing" tabIndex={-1}>
        <section
          ref={filmRef}
          id="film"
          className="apex-film"
          style={filmStyle}
          aria-label={ar ? 'العرض الافتتاحي المتحكم به بالتمرير' : 'Scroll-controlled opening film'}
        >
          <div className="apex-film-stage" data-chapter={chapter}>
            <div className="apex-film-backdrop" aria-hidden="true">
              <div className="apex-film-image" />
            </div>

            <div className="apex-film-copy">
              <p className="apex-eyebrow">
                {ar ? 'أبيكس سيجنتشر / كرة القدم + السباحة' : 'Apex Signature / Football + Swimming'}
              </p>
              <h1>{headline} <span>{emphasis}</span></h1>
              <p className="apex-film-sub">{description}</p>

              <div className="apex-age-pills" aria-label={ar ? 'الفئات العمرية' : 'Age groups'}>
                <span>{ar ? 'أطفال' : 'Children'}</span>
                <span>{ar ? 'ناشئون' : 'Teenagers'}</span>
                <span>{ar ? 'كبار' : 'Adults'}</span>
              </div>

              <div className="apex-film-cta-row">
                {ready ? (
                  <>
                    <Link className="button apex-cta" href={`/${locale}/sign-in`}>
                      <span>{ar ? 'تسجيل الدخول' : 'Sign in'}</span>
                      <span aria-hidden="true">{ar ? '←' : '→'}</span>
                    </Link>
                    <a className="apex-cta-ghost" href="#workflows">
                      {ar ? 'استكشف التجربة' : 'Explore experience'}
                    </a>
                  </>
                ) : (
                  <>
                    <p className="notice apex-film-notice">
                      {ar
                        ? 'تسجيل الدخول غير متاح حتى يكتمل الإعداد.'
                        : 'Sign-in is unavailable until setup is complete.'}
                    </p>
                    <a className="apex-cta-ghost" href="#workflows">
                      {ar ? 'استكشف التجربة' : 'Explore experience'}
                    </a>
                  </>
                )}
              </div>
            </div>

            <div className="apex-film-scenes">
              <div className="apex-sport-pair" aria-hidden="true">
                <span>{ar ? 'كرة القدم / 01' : 'Football / 01'}</span>
                <span>{ar ? 'السباحة / 02' : 'Swimming / 02'}</span>
              </div>
              <div className="apex-film-reveal" aria-hidden="true">
              <div className="apex-screen-frame">
                <div className="apex-frame-bar">
                  <span className="apex-frame-dots">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="apex-frame-label">
                    {chapters[chapter]?.label} · {ar ? 'معاينة اصطناعية' : 'Synthetic preview'}
                  </span>
                </div>
                <div className="apex-frame-body">
                  <div className="apex-frame-rail">
                    <span className="is-active" />
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="apex-frame-canvas">
                    <div className="apex-frame-hero">
                      <small>{ar ? 'التشغيل المتصل' : 'Connected Operations'}</small>
                      <strong>{sport === 'football' ? (ar ? 'ملاعب كرة القدم' : 'Football Arenas') : ar ? 'مسارات السباحة' : 'Swimming Lanes'}</strong>
                    </div>
                    <div className="apex-frame-cards">
                      <div className="apex-frame-tile is-glacier">
                        <small>{ar ? 'الجدولة' : 'Schedule'}</small>
                        <strong>{ar ? 'حصص نشطة' : 'Active blocks'}</strong>
                      </div>
                      <div className="apex-frame-tile is-champagne">
                        <small>{ar ? 'الحضور' : 'Attendance'}</small>
                        <strong>{ar ? 'رصد ميداني' : 'Live register'}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

              <small className="apex-still-credit">{ar ? 'صور توضيحية مُولّدة' : 'Concept motion / generated stills'}</small>
            </div>

            <div className="apex-film-controls">
              <div
                className="apex-film-track"
                role="progressbar"
                aria-label={ar ? 'تقدم العرض' : 'Film progress'}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
              >
                <div className="apex-film-fill" style={{ width: `${percent}%` }} />
              </div>

              <div className="apex-film-chapters" role="group" aria-label={ar ? 'فصول العرض' : 'Film chapters'}>
                {chapters.map((item, idx) => (
                  <button
                    key={item.label}
                    type="button"
                    aria-pressed={chapter === idx}
                    className={chapter === idx ? 'is-active' : undefined}
                    onClick={() => handleChapterSelect(item.target)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="apex-film-meta">
                <span className="apex-scroll-note">
                  {reducedMotion ? chapters[chapter].label : ar ? `التمرير للتشغيل · ${percent}%` : `Scroll to play · ${percent}%`}
                </span>
                <button
                  type="button"
                  className="apex-motion-btn"
                  aria-pressed={reducedMotion}
                  onClick={() => {
                    const next = !reducedMotion;
                    if (next) {
                      setPlaying(false);
                      const film = filmRef.current;
                      reducedMotionAnchorRef.current = film
                        ? film.getBoundingClientRect().top + window.scrollY
                        : null;
                      setReducedMotion(true);
                    } else {
                      setReducedMotion(false);
                    }
                  }}
                >
                  {ar ? (reducedMotion ? 'تفعيل الحركة' : 'تقليل الحركة') : reducedMotion ? 'Motion reduced' : 'Reduce motion'}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section id="sports" className="apex-section apex-arenas">
          <div className="apex-wrap">
            <div className="apex-arenas-head">
              <div>
                <p className="apex-eyebrow">{ar ? '01 / ساحتان رياضيتان' : '01 / Two arenas'}</p>
                <h2>
                  {ar ? 'تخصصات مختلفة.' : 'Different disciplines.'}{' '}
                  <em>{ar ? 'وطموح مشترك.' : 'Shared ambition.'}</em>
                </h2>
              </div>
              <p className="apex-lede">
                {ar
                  ? 'كرة القدم والسباحة هما نقطة الانطلاق. من الأطفال في أول خطوة إلى الناشئين والكبار، كل رياضي ينتمي إلى نظام واحد مترابط.'
                  : 'Football and swimming are our starting point. From children discovering sport to teenagers advancing and adults training with purpose, every athlete fits in one system.'}
              </p>
            </div>

            <div className="apex-arena-grid">
              <div className="apex-arena-card is-football">
                <span className="apex-arena-index">SPORT / 01</span>
                <h3>{ar ? 'كرة القدم.' : 'Football.'}</h3>
                <p>
                  {ar
                    ? 'ابنِ أسبوع التدريب حول المجموعات والمدربين وتطور اللاعبين داخل الملعب.'
                    : 'Build the training week around squads, coaches, pitch slots, and player development.'}
                </p>
                <button type="button" className="apex-arena-link" onClick={() => selectSportWorkflow('football')}>
                  <span>{ar ? 'استعرض مسار كرة القدم' : 'Explore football workflow'}</span>
                  <span aria-hidden="true">{ar ? '←' : '→'}</span>
                </button>
                <svg className="apex-arena-svg" viewBox="0 0 350 220" fill="none" aria-hidden="true">
                  <rect x="20" y="15" width="310" height="190" rx="12" fill="#152d43" stroke="#9ecaed" strokeOpacity="0.5" />
                  <path d="M175 15v190M20 65h65v90H20m310-90h-65v90h65" stroke="#9ecaed" strokeOpacity="0.45" />
                  <circle cx="175" cy="110" r="34" stroke="#9ecaed" strokeOpacity="0.45" />
                  <g fill="#ff693d">
                    <circle cx="70" cy="110" r="6" />
                    <circle cx="128" cy="61" r="6" />
                    <circle cx="128" cy="160" r="6" />
                    <circle cx="190" cy="110" r="6" />
                    <circle cx="258" cy="57" r="6" />
                    <circle cx="258" cy="162" r="6" />
                  </g>
                  <path
                    d="M70 110 128 61 190 110 258 57M70 110 128 160 190 110 258 162"
                    stroke="#ff693d"
                    strokeDasharray="4 5"
                    strokeOpacity="0.8"
                  />
                  <circle cx="190" cy="110" r="20" stroke="#d9f36b" strokeOpacity="0.7" />
                </svg>
              </div>

              <div className="apex-arena-card is-swimming">
                <span className="apex-arena-index">SPORT / 02</span>
                <h3>{ar ? 'السباحة.' : 'Swimming.'}</h3>
                <p>
                  {ar
                    ? 'اربط مسارات السباحة والمدربين وتقدم كل سباح من المهارات الأولى إلى الإتقان.'
                    : 'Connect swimming lanes, instructors, and each athlete’s progression across levels.'}
                </p>
                <button type="button" className="apex-arena-link" onClick={() => selectSportWorkflow('swimming')}>
                  <span>{ar ? 'استعرض مسار السباحة' : 'Explore swimming workflow'}</span>
                  <span aria-hidden="true">{ar ? '←' : '→'}</span>
                </button>
                <svg className="apex-arena-svg" viewBox="0 0 350 220" fill="none" aria-hidden="true">
                  <rect x="20" y="15" width="310" height="190" rx="12" fill="#184366" stroke="#9ecaed" strokeOpacity="0.7" />
                  <g stroke="#9ecaed" strokeWidth="2.5" strokeDasharray="7 6" opacity="0.75">
                    <path d="M20 55h310M20 92h310M20 129h310M20 166h310" />
                  </g>
                  <g fill="#d9f36b">
                    <circle cx="96" cy="74" r="6" />
                    <circle cx="164" cy="110" r="6" />
                    <circle cx="232" cy="148" r="6" />
                  </g>
                  <path d="M62 74h170M96 110h175M62 148h210" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="2" />
                </svg>
              </div>
            </div>
          </div>
        </section>

        <section id="workflows" className="apex-section apex-workflows">
          <div className="apex-wrap">
            <div className="apex-workflow-head">
              <div>
                <p className="apex-eyebrow">{ar ? '02 / تجربة مترابطة' : '02 / Product in motion'}</p>
                <h2>{ar ? 'شاهد سير العمل. لا مجرد واجهات.' : 'See the work. Not just the software.'}</h2>
                <p className="apex-lede">
                  {ar
                    ? 'تتبع الحصة من الجدولة إلى الحضور والتطوير والمالية. اختر الرياضة وشغّل كل مسار توضيحي.'
                    : 'Follow a session from scheduling to attendance, development, and finance. Choose a sport and step through each illustrative workflow.'}
                </p>
              </div>

              <div className="apex-sport-switch" role="group" aria-label={ar ? 'اختيار الرياضة' : 'Choose sport'}>
                <button
                  type="button"
                  aria-pressed={sport === 'football'}
                  onClick={() => {
                    setSport('football');
                    setStepIndex(0);
                  }}
                >
                  {ar ? 'كرة القدم' : 'Football'}
                </button>
                <button
                  type="button"
                  aria-pressed={sport === 'swimming'}
                  onClick={() => {
                    setSport('swimming');
                    setStepIndex(0);
                  }}
                >
                  {ar ? 'السباحة' : 'Swimming'}
                </button>
              </div>
            </div>

            <div className="apex-workflow-tabs" role="tablist" aria-label={ar ? 'اختيار المسار' : 'Choose workflow'}>
              {workflows[sport].map((wf, idx) => (
                <button
                  key={wf.id}
                  type="button"
                  role="tab"
                  id={`workflow-tab-${idx}`}
                  aria-controls="workflow-content"
                  tabIndex={workflowIndex === idx ? 0 : -1}
                  aria-selected={workflowIndex === idx}
                  onKeyDown={event => {
                    const count = workflows[sport].length;
                    const delta = ar ? -1 : 1;
                    const next = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 :
                      event.key === 'ArrowRight' ? (idx + delta + count) % count :
                      event.key === 'ArrowLeft' ? (idx - delta + count) % count : null;
                    if (next === null) return;
                    event.preventDefault();
                    const tab = document.getElementById(`workflow-tab-${next}`);
                    tab?.click();
                    tab?.focus();
                  }}
                  onClick={() => {
                    setWorkflowIndex(idx);
                    setStepIndex(0);
                  }}
                >
                  {wf.tab}
                </button>
              ))}
            </div>

            <div className="apex-workflow-box" id="workflow-content" role="tabpanel" aria-labelledby={`workflow-tab-${workflowIndex}`}>
              <div className="apex-workflow-visual">
                <div className="apex-demo-mock">
                  <div className="apex-demo-mock-head">
                    <span>AcademyOS · {activeWorkflow.kicker}</span>
                    <span className="apex-demo-pill">{activeStep.stage}</span>
                  </div>
                  <div className="apex-demo-mock-rows">
                    {activeWorkflow.steps.map((s, idx) => (
                      <div key={s.title} className={`apex-demo-mock-row${idx === stepIndex ? ' is-active' : ''}`}>
                        <span>0{idx + 1}</span>
                        <strong>{s.title}</strong>
                        <small>{s.value}</small>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="apex-demo-overlay" aria-live="polite">
                  <div className="apex-demo-micro">
                    {activeWorkflow.kicker} · {ar ? `الخطوة 0${stepIndex + 1}` : `Step 0${stepIndex + 1}`}
                  </div>
                  <strong>{activeStep.value}</strong>
                  <p>{activeStep.note}</p>
                  <div className="apex-demo-bar">
                    <i style={{ width: `${((stepIndex + 1) / 4) * 100}%` }} />
                  </div>
                  <div className="apex-live-flow" aria-label={ar ? 'حالة المسار التوضيحي' : 'Illustrative workflow state'}>
                    {activeWorkflow.steps.map((s, idx) => (
                      <span key={s.stage} className={idx <= stepIndex ? 'is-done' : undefined}>
                        {s.stage}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="apex-workflow-side">
                <span className="apex-side-kicker">{activeWorkflow.kicker}</span>
                <h3>{activeWorkflow.title}</h3>
                <p>{activeWorkflow.description}</p>

                <div className="apex-phase-list">
                  {activeWorkflow.steps.map((s, idx) => (
                    <button
                      key={s.title}
                      type="button"
                      className={idx === stepIndex ? 'is-current' : undefined}
                      onClick={() => {
                        setStepIndex(idx);
                        setPlaying(false);
                      }}
                    >
                      <span className="apex-phase-num">0{idx + 1}</span>
                      <span>{s.title}</span>
                    </button>
                  ))}
                </div>

                <div className="apex-player-controls">
                  <button
                    type="button"
                    aria-pressed={playing}
                    disabled={reducedMotion}
                    onClick={() => setPlaying((p) => !p)}
                  >
                    {playing ? (ar ? 'إيقاف مؤقت' : 'Pause workflow') : ar ? 'تشغيل المسار' : 'Play workflow'}
                  </button>
                  <button
                    type="button"
                    className="is-step"
                    aria-label={ar ? 'الخطوة السابقة' : 'Previous workflow step'}
                    onClick={() => {
                      setPlaying(false);
                      setStepIndex((prev) => (prev + 3) % 4);
                    }}
                  >
                    {ar ? '→' : '←'}
                  </button>
                  <button
                    type="button"
                    className="is-step"
                    aria-label={ar ? 'الخطوة التالية' : 'Next workflow step'}
                    onClick={() => {
                      setPlaying(false);
                      setStepIndex((prev) => (prev + 1) % 4);
                    }}
                  >
                    {ar ? '←' : '→'}
                  </button>
                </div>
              </div>
            </div>

            <p className="apex-demo-caption">
              {ar
                ? 'معاينة توضيحية ببيانات افتراضية بالكامل. لا تمثل أكاديمية حقيقية أو أسعاراً أو ادعاءات أداء معتمدة.'
                : 'Synthetic illustrative preview with example labels only. Not a live academy, pricing schedule, or verified customer claim.'}
            </p>
          </div>
        </section>

        <section id="connected" className="apex-section apex-ecosystem">
          <div className="apex-wrap">
            <p className="apex-eyebrow">{ar ? '03 / نظام واحد مترابط' : '03 / One connected system'}</p>
            <h2>
              {ar ? 'كل سجل، جزء من صورة أكبر.' : 'Every record. Part of something bigger.'}
            </h2>
            <p className="apex-lede">
              {ar
                ? 'اختر أي وحدة لتستكشف كيف ترتبط بباقي الأكاديمية في تجربة تشغيلية واحدة.'
                : 'Select a module to explore how it connects to the rest of the academy in one coherent operating workspace.'}
            </p>

            <div className="apex-eco-box">
              <svg className="apex-eco-svg" viewBox="0 0 780 410" preserveAspectRatio="none" aria-hidden="true">
                <ellipse
                  cx="390"
                  cy="205"
                  rx="280"
                  ry="152"
                  stroke="#919dc9"
                  strokeOpacity="0.2"
                  strokeDasharray="5 8"
                  fill="none"
                />
                {ecosystemNodes.map((node) => {
                  const active = node.id === activeNode.id;
                  return (
                    <line
                      key={node.id}
                      x1="390"
                      y1="205"
                      x2={(node.x / 100) * 780}
                      y2={(node.y / 100) * 410}
                      stroke={active ? node.color : '#8da0d0'}
                      strokeOpacity={active ? 0.9 : 0.25}
                      strokeWidth={active ? 2.5 : 1.5}
                    />
                  );
                })}
              </svg>

              <div className="apex-eco-center">
                <span className="apex-brand-mark" aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/academy-mark.svg" alt="" width={20} height={20} />
                </span>
                <b>AcademyOS</b>
              </div>

              <div className="apex-eco-nodes">
                {ecosystemNodes.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    className="apex-eco-node"
                    style={
                      {
                        '--node-color': node.color,
                        left: `${node.x}%`,
                        top: `${node.y}%`,
                      } as CSSProperties
                    }
                    aria-pressed={activeNode.id === node.id}
                    onClick={() => setActiveNodeId(node.id)}
                  >
                    <i aria-hidden="true" />
                    <span>{node.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="apex-eco-detail" aria-live="polite">
              <strong>{activeNode.label}</strong>
              <p>{activeNode.detail}</p>
            </div>
          </div>
        </section>

        <section id="pillars" className="apex-section apex-pillars">
          <div className="apex-wrap">
            <div className="apex-pillars-head">
              <div>
                <p className="apex-eyebrow">{ar ? '04 / القدرات الأساسية' : '04 / Core capabilities'}</p>
                <h2>
                  {ar
                    ? 'ما الذي يجمعه أكاديمي أو إس؟'
                    : 'A home for every part of your academy'}
                </h2>
              </div>
              <span className="apex-pillars-status">
                {ar ? 'معاينة التأسيس والتجربة' : 'Foundation & staging'}
              </span>
            </div>

            <div className="apex-pillars-grid">
              {pillars.map((pillar) => (
                <article key={pillar.num} className="apex-pillar-card">
                  <div className="apex-pillar-top">
                    <span className="apex-module-num">{pillar.num}</span>
                    <span className="apex-pillar-tag">{pillar.tag}</span>
                  </div>
                  <h3>{pillar.title}</h3>
                  <p>{pillar.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="people-story" className="apex-section apex-personal">
          <div className="apex-wrap">
            <div className="apex-personal-split">
              <div>
                <p className="apex-eyebrow">{ar ? '05 / استوديو المظهر والأدوار' : '05 / Personalization & roles'}</p>
                <h2>{ar ? 'مصمم للتركيز. ومخصص لك.' : 'Built for focus. Designed for you.'}</h2>
                <p className="apex-lede">
                  {ar
                    ? 'يمنحك Apex Signature مظهره الموحد على سطح المكتب والهاتف، مع تجربة واضحة لكل دور داخل الأكاديمية.'
                    : 'Apex Signature brings calm surfaces and focused controls to desktop and mobile, tailored to every role in your academy.'}
                </p>

                <div className="apex-studio-chips" role="group" aria-label={ar ? 'أمثلة أنماط المظهر' : 'Appearance preset preview'}>
                  <button
                    type="button"
                    aria-pressed={previewPreset === 'signature'}
                  className={previewPreset === 'signature' ? 'is-selected' : undefined}
                    onClick={() => setPreviewPreset('signature')}
                  >
                    {ar ? 'سيجنتشر' : 'Signature'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={previewPreset === 'hybrid'}
                  className={previewPreset === 'hybrid' ? 'is-selected' : undefined}
                    onClick={() => setPreviewPreset('hybrid')}
                  >
                    {ar ? 'هايبرد' : 'Hybrid'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={previewPreset === 'midnight'}
                  className={previewPreset === 'midnight' ? 'is-selected' : undefined}
                    onClick={() => setPreviewPreset('midnight')}
                  >
                    {ar ? 'ليلي' : 'Midnight'}
                  </button>
                </div>

                <div className="apex-personal-cta">
                  {ready ? (
                    <Link className="button apex-cta" href={`/${locale}/sign-in`}>
                      <span>{ar ? 'ابدأ من حسابك' : 'Continue to sign in'}</span>
                      <span aria-hidden="true">↗</span>
                    </Link>
                  ) : (
                    <a className="apex-cta-ghost is-light" href="#workflows">
                      {ar ? 'العودة إلى المسارات' : 'Revisit workflows'}
                    </a>
                  )}
                </div>
              </div>

              <div className={`apex-studio-card is-${previewPreset}`}>
                <div className="apex-studio-card-head">
                  <small>{ar ? 'معاينة المظهر' : 'Apex Signature Studio'}</small>
                  <div className="apex-swatches-row" aria-hidden="true">
                    <span style={{ background: '#191c26' }} />
                    <span style={{ background: '#2656e8' }} />
                    <span style={{ background: '#9ecaed' }} />
                    <span style={{ background: '#d9c8f2' }} />
                    <span style={{ background: '#e9d49b' }} />
                  </div>
                </div>
                <p>
                  {ar
                    ? 'واجهة تدعم العربية والإنجليزية بالكامل، وتكيف الكثافة والتباين والشفافية حسب تفضيل المستخدم.'
                    : 'Full EN/AR directionality with configurable density, glass depth, contrast, and carbon or light rail.'}
                </p>
              </div>
            </div>

            <div className="apex-roles-grid">
              {roles.map((role) => (
                <div key={role.key} className="apex-role-card">
                  <span className="apex-role-pill">{role.badge}</span>
                  <h3>{role.title}</h3>
                  <p>{role.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="apex-landing-footer">
        <div className="apex-wrap apex-footer-inner">
          <span className="apex-brand-text">
            AcademyOS <small>APEX</small>
          </span>
          <small>
            {ar
              ? 'هذه نسخة تأسيسية وتجريبية. لا توجد ادعاءات عملاء حقيقية أو أسعار معتمدة أو تقارير عوائد استثمارية.'
              : 'Foundation & staging preview. No real customer claims, invented pricing, testimonials, or ROI claims.'}
          </small>
        </div>
      </footer>
    </div>
  );
}
