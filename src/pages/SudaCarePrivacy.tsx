import React, { useState } from 'react';

type Lang = 'en' | 'ar';

const EFFECTIVE_DATE = '2026-11-23';

interface Block {
  title: string;
  items: string[];
}

const CONTENT: Record<Lang, { heading: string; effective: string; intro: string; blocks: Block[] }> = {
  en: {
    heading: 'SudaCare Privacy Policy',
    effective: `Effective date: ${EFFECTIVE_DATE}`,
    intro:
      'SudaCare ("the App") is the patient app of the Sudarad teleradiology platform, operated by T2h2Soft, Sudan ("we", "us"). Contact: support@sudarad.io.',
    blocks: [
      {
        title: '1. Information we collect',
        items: [
          'Identity and contact details you give us when you register: national ID number, full name, date of birth, sex, phone number and email address. You may also upload identity or medical documents (photos or files) to your profile.',
          'Health information: imaging studies (for example CT, MRI, X-ray), radiology reports and report PDFs that your imaging center releases to you; appointment, home-visit and second-opinion requests; reviews you write about centers.',
          'Location: device location, only when you allow it, to show nearby imaging centers on the map. We do not track your location in the background.',
          'Camera and photos: only when you choose to take or select a photo to upload a document.',
          'Device and technical data: a push-notification token (Firebase Cloud Messaging), app version, operating system, IP address and diagnostic logs, for notifications, security and reliability.',
          'Biometrics: if you enable app lock, fingerprint or face verification is performed by your device. We never receive or store your biometric data.',
        ],
      },
      {
        title: '2. How we use it',
        items: [
          'To create and secure your account; show the studies and reports released to you; let you book appointments, request home visits and second opinions, and share reports; send reminders, notifications and sign-in codes; keep the service secure and working; and meet legal record-keeping duties.',
          'We do not sell your data and do not use health data for advertising.',
        ],
      },
      {
        title: '3. When a study becomes visible',
        items: ['A study appears in the App only after the imaging center that performed it explicitly releases it to you.'],
      },
      {
        title: '4. Sharing',
        items: [
          'Imaging centers and doctors involved in your care, as needed for the appointments, home visits and second opinions you request.',
          'People you choose: you can create a time-limited link (24, 48 or 72 hours) to share one report. You can revoke it at any time.',
          'Service providers acting for us: Google Cloud (hosting, database, file storage, Healthcare API for imaging), primarily in the Doha (me-central1) region; Firebase Cloud Messaging for notifications; and email/SMS providers that deliver sign-in codes.',
          'Where required by law.',
        ],
      },
      {
        title: '5. Security',
        items: [
          'Data is encrypted in transit (TLS), access to patient data is restricted by role, and sensitive identifiers are stored encrypted. No system is perfectly secure.',
        ],
      },
      {
        title: '6. Retention and account deletion',
        items: [
          'We keep your account while it is active. Clinical records may have to be kept for as long as law and medical record-keeping rules require.',
          'To delete your account: in the App go to Settings → "Request account deletion", or email support@sudarad.io from the address on your account. We verify the request and delete or anonymize your personal account data within 30 days, except records we are legally required to keep.',
        ],
      },
      {
        title: '7. Your rights',
        items: [
          'You may ask to access, correct or delete your personal information by emailing support@sudarad.io. You may withdraw location, camera and notification permissions at any time in your device settings.',
        ],
      },
      {
        title: '8. Children',
        items: ['The App is intended for adults. A parent or guardian may use it for a child they are responsible for.'],
      },
      { title: '9. Changes', items: ['We will post updates on this page and change the effective date.'] },
    ],
  },
  ar: {
    heading: 'سياسة الخصوصية لتطبيق سودا كير',
    effective: `تاريخ السريان: ${EFFECTIVE_DATE}`,
    intro:
      'سودا كير ("التطبيق") هو تطبيق المريض في منصة سودارد للأشعة عن بُعد، وتشغّله شركة T2h2Soft في السودان ("نحن"). للتواصل: support@sudarad.io',
    blocks: [
      {
        title: '1. المعلومات التي نجمعها',
        items: [
          'بيانات الهوية والاتصال عند التسجيل: الرقم الوطني، الاسم الكامل، تاريخ الميلاد، الجنس، رقم الهاتف والبريد الإلكتروني. ويمكنك رفع وثائق هوية أو وثائق طبية (صور أو ملفات) إلى ملفك.',
          'المعلومات الصحية: فحوصات الأشعة (مقطعية، رنين، أشعة سينية)، وتقارير الأشعة وملفات PDF التي يفرج عنها مركز الأشعة لك؛ وطلبات المواعيد والزيارات المنزلية والرأي الطبي الثاني؛ وتقييماتك للمراكز.',
          'الموقع: موقع جهازك عند السماح بذلك فقط، لعرض مراكز الأشعة القريبة على الخريطة. لا نتتبع موقعك في الخلفية.',
          'الكاميرا والصور: فقط عندما تختار التقاط صورة أو اختيارها لرفع وثيقة.',
          'بيانات الجهاز والبيانات التقنية: رمز الإشعارات (Firebase Cloud Messaging)، إصدار التطبيق ونظام التشغيل وعنوان IP وسجلات التشخيص، للإشعارات والأمان والموثوقية.',
          'البصمة/الوجه: إن فعّلت قفل التطبيق فالتحقق يتم داخل جهازك، ولا نستلم بياناتك الحيوية ولا نخزنها.',
        ],
      },
      {
        title: '2. كيف نستخدمها',
        items: [
          'لإنشاء حسابك وتأمينه؛ وعرض الفحوصات والتقارير التي أُفرج عنها لك؛ وحجز المواعيد وطلب الزيارات المنزلية والرأي الثاني ومشاركة التقارير؛ وإرسال التذكيرات والإشعارات ورموز الدخول؛ وحماية الخدمة؛ والوفاء بالتزامات حفظ السجلات القانونية.',
          'لا نبيع بياناتك ولا نستخدم بياناتك الصحية في الإعلانات.',
        ],
      },
      {
        title: '3. متى يظهر الفحص؟',
        items: ['لا يظهر الفحص في التطبيق إلا بعد أن يفرج عنه مركز الأشعة الذي أجراه صراحةً.'],
      },
      {
        title: '4. المشاركة',
        items: [
          'مراكز الأشعة والأطباء المعنيون برعايتك، بالقدر اللازم للمواعيد والزيارات والآراء الثانية التي تطلبها.',
          'من تختارهم أنت: يمكنك إنشاء رابط محدد المدة (24 أو 48 أو 72 ساعة) لمشاركة تقرير واحد، وإلغاؤه في أي وقت.',
          'مزوّدو الخدمة الذين يعملون لصالحنا: Google Cloud (الاستضافة وقاعدة البيانات والتخزين وواجهة Healthcare API للصور) وغالباً في منطقة الدوحة (me-central1)، وFirebase Cloud Messaging للإشعارات، ومزوّدو البريد/الرسائل القصيرة الذين يوصلون رموز الدخول.',
          'عند الاقتضاء بموجب القانون.',
        ],
      },
      {
        title: '5. الأمان',
        items: ['تُشفَّر البيانات أثناء النقل (TLS)، ويُقيَّد الوصول إلى بيانات المرضى بحسب الصلاحيات، وتُخزَّن المعرّفات الحساسة مشفّرة. لا يوجد نظام آمن بالكامل.'],
      },
      {
        title: '6. الاحتفاظ وحذف الحساب',
        items: [
          'نحتفظ بحسابك ما دام نشطاً. وقد يلزم الاحتفاظ بالسجلات السريرية للمدة التي يقتضيها القانون وقواعد حفظ السجلات الطبية.',
          'لحذف حسابك: من التطبيق افتح الإعدادات ← "طلب حذف الحساب"، أو راسل support@sudarad.io من البريد المسجّل في حسابك. نتحقق من الطلب ونحذف بيانات حسابك الشخصية أو نجعلها مجهولة خلال 30 يوماً، عدا السجلات التي يلزمنا القانون بحفظها.',
        ],
      },
      {
        title: '7. حقوقك',
        items: ['يمكنك طلب الاطلاع على بياناتك أو تصحيحها أو حذفها بمراسلة support@sudarad.io. ويمكنك سحب أذونات الموقع والكاميرا والإشعارات في أي وقت من إعدادات جهازك.'],
      },
      { title: '8. الأطفال', items: ['التطبيق موجّه للبالغين، ويجوز لولي الأمر استخدامه لطفل مسؤول عنه.'] },
      { title: '9. التغييرات', items: ['سننشر أي تحديث في هذه الصفحة ونعدّل تاريخ السريان.'] },
    ],
  },
};

/** Public, static privacy policy for the SudaCare patient app (Play Store requires a public URL). */
const SudaCarePrivacy: React.FC = () => {
  const [lang, setLang] = useState<Lang>('ar');
  const c = CONTENT[lang];
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <div className="mx-auto max-w-3xl">
        <div className="mb-4 flex gap-2">
          {(['ar', 'en'] as Lang[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLang(l)}
              className={`rounded-lg px-3 py-1 text-sm ${lang === l ? 'bg-blue-600 text-white' : 'bg-white text-slate-700'}`}
            >
              {l === 'ar' ? 'العربية' : 'English'}
            </button>
          ))}
        </div>
        <div className="card space-y-6 p-6 sm:p-8">
          <h1 className="text-xl font-bold text-slate-900">{c.heading}</h1>
          <p className="text-xs font-semibold uppercase tracking-wide text-secondary-400">{c.effective}</p>
          <p className="text-sm leading-relaxed text-secondary-600">{c.intro}</p>
          {c.blocks.map((b) => (
            <section key={b.title} className="space-y-3">
              <h2 className="text-lg font-semibold text-slate-900">{b.title}</h2>
              <ul className="list-disc space-y-2 ps-5 text-sm leading-relaxed text-secondary-600">
                {b.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SudaCarePrivacy;
