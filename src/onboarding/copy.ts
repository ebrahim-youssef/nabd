import type { Question } from './types'

export const NATIVE_ONBOARDING_COPY = {
  notificationsDenied: 'رُفض إذن التنبيهات. يمكنك تفعيلها لاحقًا من إعدادات الهاتف.',
} as const

export const QUESTIONS: Question[] = [
  {
    id: 'prayers',
    prompt: 'كيف حالك مع الصلوات الخمس؟',
    options: [
      { id: 'always', label: 'أُصلّيها كلَّها في وقتها', score: 2 },
      { id: 'mostly', label: 'أُصلّيها وقد يفوتني بعضها', score: 1 },
      { id: 'struggling', label: 'أُجاهد نفسي عليها', score: 0 },
    ],
  },
  {
    id: 'quran',
    prompt: 'كم تقرأ من القرآن يوميًا؟',
    options: [
      { id: 'hizb', label: 'حزبًا أو أكثر', score: 2 },
      { id: 'pages', label: 'صفحات قليلة', score: 1 },
      { id: 'rarely', label: 'لا أقرأ بانتظام', score: 0 },
    ],
  },
  {
    id: 'adhkar',
    prompt: 'هل تواظب على أذكار الصباح والمساء؟',
    options: [
      { id: 'daily', label: 'أواظب عليها يوميًا', score: 2 },
      { id: 'sometimes', label: 'أحيانًا', score: 1 },
      { id: 'rarely', label: 'نادرًا', score: 0 },
    ],
  },
] as const

export const COPY = {
  welcomeBody:
    'نبض رفيقك اليوميّ للوِرد: تتعهّد بوِردٍ يناسبك، تعلّم عليه يومًا بيوم، وتحاسب نفسك بإحصاءاتٍ تُريك أين أنت وأين تحتاج أن تجتهد.',
  welcomePoints: [
    'وِرد يومي على قدر حالك — صلوات وقرآن وأذكار وتطوّع',
    'مواقيت الصلاة وتنبيهاتها على جهازك',
    'إحصاءات ومحاسبة: ما التزمت به، وما فاتك، وأين تتقدّم',
  ],
  welcomeStart: 'ساعدني في اختيار وِردي',
  welcomeSkip: 'ابدأ مباشرة',
  welcomeSkipHint: 'نبدأ بأخف وِرد، وتغيّره متى شئت من الإعدادات.',
  title: 'أهلًا بك في نبض',
  intro: 'أجب عن ثلاثة أسئلة قصيرة لنقترح عليك وِردًا يناسب حالك.',
  back: 'رجوع',
  questionNumbers: ['السؤال ١ من ٣', 'السؤال ٢ من ٣', 'السؤال ٣ من ٣'],
  recommended: 'مقترح',
  submit: 'اقترح لي وِردًا',
  recommendationTitle: 'نقترح لك هذا المستوى',
  otherLevels: 'أو اختر مستوى آخر:',
  customizeLater: 'يمكنك تخصيص وِردك لاحقًا من الإعدادات.',
  confirm: 'متابعة',
  seedError: 'تعذّر إنشاء الوِرد. يُرجى المحاولة مرّة أخرى.',
  permissionsTitle: 'خطوة أخيرة',
  locationHeading: 'الموقع — لمواقيت الصلاة',
  locationBody:
    'تُحسب المواقيت على جهازك، وبدون الموقع لن تظهر. لا يخرج موقع تقريبي منه إلا إن فعّلت إشعار العدّ التنازلي.',
  locationButton: 'تفعيل الموقع',
  locationGranted: 'تم تفعيل الموقع ✓',
  notificationsHeading: 'التنبيهات — اختياري',
  notificationsBody: 'نُنبّهك قبل الأذان وعنده وعند الإقامة. تغيّر التفاصيل لاحقًا من الإعدادات.',
  notificationsToggle: 'تفعيل تنبيهات الصلاة',
  notificationsDenied: 'رفضتَ إذن التنبيهات، يمكنك تفعيله لاحقًا من إعدادات الجهاز.',
  momentBefore: 'قبل الأذان بربع ساعة',
  momentAdhan: 'عند الأذان',
  momentIqamah: 'عند الإقامة',
  momentMorningAdhkar: 'تذكير أذكار الصباح',
  momentEveningAdhkar: 'تذكير أذكار المساء',
  powerTitle: 'حماية التنبيهات',
  powerBody:
    'بعض الأجهزة توقف التطبيقات في الخلفية لتوفير البطارية، فقد لا يصلك الأذان والتطبيق مغلق. فعّل الحماية لتصل التنبيهات في وقتها.',
  powerSteps: [
    'اضغط «تفعيل الحماية» ثم اسمح لنبض بتجاهل توفير البطارية',
    'إن لم يظهر الإذن: الإعدادات ← البطارية ← نبض ← «غير مُقيَّد»',
    'على بعض الأجهزة (شاومي/أوبو/هواوي): فعّل «التشغيل التلقائي» لنبض',
  ],
  powerStepNumbers: ['١', '٢', '٣'],
  powerButton: 'تفعيل الحماية',
  finish: 'لاحقًا — ابدأ وِردي',
} as const
