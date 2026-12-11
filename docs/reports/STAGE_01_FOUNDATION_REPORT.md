# تقرير المرحلة 01: أساس المشروع

التاريخ: 2026-12-11 · الحالة: **منفَّذة ومتحقَّق منها تشغيلياً، بانتظار موافقة المالك** (لم تُغلق رسمياً). 18 بوابة ناجحة، وبوابتان (G04 التراخيص وG16 الأمان) **معلّقتان على قرارك**.

التقارير المكمّلة: [الاختبارات](STAGE_01_TEST_REPORT.md) · [الأمان](STAGE_01_SECURITY_REPORT.md) · [المراجعة](STAGE_01_REVIEW_REPORT.md)

## ما أُنجز

تطبيق يعمل من المتصفح إلى قاعدة البيانات، بلا أي وظيفة تجارية بعد: لا تسجيل دخول ولا منتجات ولا سلة ولا طلبات.

- تعديل الواجهة (DEC-040): PrimeNG ملغى ومحظور، وحلّ محلّه Bootstrap وng-bootstrap وBootstrap Icons. لم تُثبَّت أي حزمة PrimeNG في أي وقت. التفاصيل في [تقرير إغلاق المرحلة 03](PHASE_03_CLOSURE_REPORT.md) و[ADR-010](../architecture/adr/ADR-010-ui-foundation-bootstrap.md).
- ‏Backend بأربعة مشاريع وفق Clean Architecture، مع migration أولى تُنشئ المخطط كاملاً.
- ‏Frontend بثلاث لغات واتجاهين ومظهرين، وشاشة تحقق مؤقتة.
- اختبارات آلية على المستويات الثلاثة.

## النسخ المثبَّتة فعلياً

| الأداة / الحزمة | النسخة |
|---|---|
| Node.js / npm | 24.8.0 / 11.2.0 |
| .NET SDK / ASP.NET Core runtime | 10.0.300 / 10.0.12 |
| SQL Server | 2022 Developer، 16.0.1000.6 |
| Angular (framework / CLI و build) | 21.2.27 / 21.2.33 |
| TypeScript / rxjs | 5.9.3 / 7.8.2 |
| Bootstrap / ng-bootstrap / Bootstrap Icons / Popper | 5.3.9 / 20.0.0 / 1.13.2 / 2.11.8 |
| ngx-translate | 17.0.0 |
| sass / rtlcss | 1.109.0 / 4.4.0 |
| Vitest / jsdom / angular-eslint / ESLint | 4.1.12 / 29.1.1 / 21.4.0 / 9.39.5 |
| Playwright / axe-core | 1.66.0 / 4.14.1 |
| EF Core (SqlServer, Design, dotnet-ef) / Identity EF / OpenApi | 10.0.16 |
| xunit.v3 / Mvc.Testing | 4.0.4 / 10.0.16 |

كل النسخ مثبّتة بدقة، وملفات القفل محفوظة (`package-lock.json` و`packages.lock.json`). لم يُغيَّر أي إعداد عام ولم تُرقَّ أي أداة على النظام؛ الـ CLI العام (Angular 19) لم يُمس.

التوافق: ng-bootstrap 20.0.0 يشترط Angular ‏`^21.0.0` (النسخة 21 منه مخصصة لـ Angular 22). لا توجد تعارضات peer dependencies، ولم تُستخدم `--force` ولا `--legacy-peer-deps`. ملاحظة: npm 11.2.0 فيه خلل يمنع حلّ الاعتماديات، فولّدتُ ملف القفل بـ `npx npm@11.6.2` دون ترقية npm العام، ثم تحققت أن `npm ci` بنسخة النظام يعمل.

## البنية

```
backend/
  src/ECommerce.Domain           كيانات بلا أي اعتماديات
  src/ECommerce.Application      حالات الاستخدام والعقود (حالياً: فحص الصحة)
  src/ECommerce.Infrastructure   EF Core، التهيئة، الـ migrations، Identity
  src/ECommerce.Api              Controllers، الأخطاء، middleware، الإعداد
  tests/                         UnitTests (تشمل اتجاه الاعتماديات)، IntegrationTests
frontend/src/app/
  core/        api · i18n · theme
  shared/ui/   الشعار، قائمة اللغة، زر المظهر
  layouts/     المتجر، الإدارة
  features/    storefront (شاشة التحقق) · admin (إشعار فقط) · not-found
frontend/src/styles/    tokens · تخصيص Bootstrap · الطباعة · الأساس · المكوّنات
frontend/public/i18n/   <الميزة>/{en,ar,he}.json
e2e/                    Playwright
```

## قاعدة البيانات

| البند | القيمة |
|---|---|
| النسخة (instance) | `localhost` (الافتراضية MSSQLSERVER) |
| قاعدة البيانات | `ECommerce_Dev`، أُنشئت في هذه المرحلة. تحققت قبل الإنشاء أن لا قاعدة بهذا الاسم على أي من النسختين |
| المصادقة | Windows Integrated؛ سلسلة الاتصال في user-secrets خارج المستودع |
| Migration | `20261211082340_InitialSchema`، مطبَّقة. رُوجع السكربت قبل التطبيق (بلا `DROP` ولا `ALTER DATABASE`) |
| الإعدادات | compatibility 160، ‏`READ_COMMITTED_SNAPSHOT` مفعَّل |

**المنفَّذ:** المخطط كاملاً كما تطلبه خارطة الطريق: 38 جدولاً، 305 أعمدة، 113 مفتاحاً وفهرساً، 47 مفتاحاً أجنبياً، 75 قيد تحقق، وتسلسلان. البيانات المرجعية: دوران وصف إعدادات واحد.

**التطابق مع `schema.sql`:** مقارنة آلية للقراءة فقط ([check-parity.py](../database/tools/check-parity.py)) أعطت **صفر فروق**. فرق مقصود واحد: قيود `UNIQUE` منفَّذة كفهارس فريدة بالأسماء نفسها ([التفاصيل](../database/MIGRATION_STRATEGY.md#implemented-so-far)). لم يُنفَّذ `schema.sql` مباشرة.

**المؤجَّل:** لا يستخدم أي كود هذه الجداول بعد (عدا فحص الصحة والبيانات المرجعية). لا مستخدمين ولا منتجات. حسابا SQL منفصلان بأقل الصلاحيات للتشغيل وللـ migration مؤجَّلان لمرحلة النشر.

## التحقق وقت التشغيل

على الـ API الفعلي المتصل بـ `ECommerce_Dev`:

| الطلب | النتيجة |
|---|---|
| `GET /health/live` و `/health/ready` | 200 `Healthy` |
| `GET /api/v1/health` | 200 `{"status":"Healthy"}` |
| مسار غير موجود | 404 Problem Details برمز `not_found` |
| HTTP على 5080 | 307 إلى HTTPS |
| ترويسة `Host` غريبة | 400 |
| `/openapi/v1.json` | يصف `/api/v1/health` فقط |

الواجهة على `http://localhost:4200` تعرض «Server and database are working» (تحقق Playwright). كما شُغّلت نسخة الإنتاج المبنية في متصفح مع ترويسة CSP التي يرسلها الـ API، دون أي مخالفة.

### لقطات من التطبيق العامل

| سطح المكتب، إنجليزي فاتح | سطح المكتب، عربي داكن |
|---|---|
| ![](screenshots/stage-01/desktop-1440-en-light.png) | ![](screenshots/stage-01/desktop-1440-ar-dark.png) |

| هاتف، عربي | هاتف، إنجليزي داكن | هاتف، عبري | نافذة بالعربية |
|---|---|---|---|
| ![](screenshots/stage-01/mobile-390-ar-light.png) | ![](screenshots/stage-01/mobile-390-en-dark.png) | ![](screenshots/stage-01/mobile-390-he-light.png) | ![](screenshots/stage-01/mobile-390-ar-dialog.png) |

## بوابات الجودة

| # | البوابة | النتيجة | الدليل |
|---|---|---|---|
| G01 | عزل مساحة العمل | PASS | كل ملفات المشروع داخل `C:\Dev\e-ecommerc`. خارجه فقط: user-secrets، ذاكرة npm/NuGet، متصفح Playwright، ملفات مؤقتة، وقاعدة `ECommerce_Dev` |
| G02 | تعديل Bootstrap وإغلاق المرحلة 03 | PASS | DEC-040 إلى DEC-053 |
| G03 | تثبيت الاعتماديات وتوافقها | PASS | `npm ci` و `dotnet restore --locked-mode` |
| G04 | التراخيص | **BLOCKED** | كلها مجانية، لكن بعض الاعتماديات غير المباشرة خارج القائمة المعتمدة وتحتاج موافقتك ([القرار 1](#قرارات-مطلوبة-منك)) |
| G05 | استعادة وبناء الـ backend | PASS | Debug و Release: صفر تحذيرات، صفر أخطاء |
| G06 | اتجاه اعتماديات Clean Architecture | PASS | 8 اختبارات معمارية |
| G07 | تثبيت وبناء Angular | PASS | 93.9 kB تحميل أولي مضغوط؛ lint نظيف |
| G08 | قاعدة معزولة و migration | PASS | صفر فروق عن المخطط |
| G09 | تشغيل الـ backend وفحص الصحة | PASS | الجدول أعلاه |
| G10 | تشغيل الـ frontend واتصاله | PASS | Playwright |
| G11 | الترجمة و RTL/LTR | PASS | en وar وhe، التبديل دون إعادة تحميل، والحفظ |
| G12 | المظهر الفاتح والداكن | PASS | التبديل والحفظ وفحص التباين الآلي |
| G13 | اختبارات الـ backend | PASS | 76/76 |
| G14 | اختبارات الـ frontend | PASS | 21/21 |
| G15 | Playwright | PASS | 73/73 (Chromium فقط) |
| G16 | الأمان والثغرات والأسرار | **BLOCKED** | الأسرار والضوابط ناجحة، وصفر ثغرات فيما يُنشر. لكن المعيار المعتمد «لا ثغرة عالية غير محلولة» غير مستوفى: واحدة في أداة تطوير ([القرار 2](#قرارات-مطلوبة-منك)) |
| G17 | الوثائق وحفظ التصميم المعتمد | PASS | 403 ملفات تحت `docs/design` مطابقة ببصمة SHA-256 لما قبل البدء |
| G18 | نظافة Git | PASS | لا مخرجات مولَّدة ولا أسرار متتبَّعة؛ لا remote |
| G19 | لا وجود لـ PrimeNG | PASS | صفر في الكود والملفات وملفات القفل و`node_modules` ومخرجات البناء |
| G20 | تكامل Bootstrap و ng-bootstrap | PASS | 8 عروض × 3 لغات × مظهرين؛ موضع القائمة، تركيز النافذة، لوحة المفاتيح، RTL |

## Git

الفرع `main`، محلي فقط، بلا remote.

| الالتزام | المحتوى |
|---|---|
| `acc380b` | الوثائق والتصميم المعتمد وإغلاق المرحلة 03 |
| `a98f85a` | أساس الـ backend |
| `73e5446` | أساس الـ frontend |
| `b9e6f1a` | إصلاح من المراجعة (الـ API) |
| `530b9ef` | إصلاح من المراجعة (CSS) |

ثم التزام أخير يضم هذه التقارير.

## أوامر التشغيل

في [README.md](../../README.md#run). باختصار: `dotnet run --project backend/src/ECommerce.Api` ثم `npm --prefix frontend start`، والواجهة على http://localhost:4200.

## المخاطر والقيود

| البند | الأثر |
|---|---|
| تحديثات .NET (10.0.12، والأحدث وقت الفحص 10.0.16) و SQL Server (نسخة RTM) غير مطبَّقة | إصلاحات أمنية ناقصة. تحديث على مستوى النظام يحتاج قرارك |
| دعم Angular 21 النشط انتهى، وينتهي LTS في يونيو 2027 | يُراجع قبل عرض عام طويل الأمد |
| التطوير يتصل بحساب Windows ذي صلاحية sysadmin | مقبول محلياً فقط |
| ترتيب الأحرف (collation) للقاعدة موروث من الخادم: `Arabic_CI_AS` | التصميم لم يحدده. أعمدة SKU والكوبون محددة صراحة. يُفضَّل حسمه قبل إدخال بيانات |
| الـ API لا يقدّم ملفات الواجهة المبنية بعد | يُنجز مع النشر |
| الاختبار على Chromium فقط، ودون قارئ شاشة أو أجهزة حقيقية أو مراجعة لغوية أصلية للعربية والعبرية | لا يُدّعى توافق WCAG |
| أهداف الأداء (PTD-09) لم تُقَس، عدا حجم الحزمة | تُقاس عند وجود صفحات حقيقية |

## قرارات مطلوبة منك

1. **التراخيص (G04):** هل تقبل هذه التراخيص المجانية لاعتماديات غير مباشرة؟ BlueOak-1.0.0 وCC0-1.0 وPython-2.0 وCC-BY (بيانات أدوات البناء)، وشروط Microsoft لحزمتين يجلبهما برنامج تشغيل SQL Server. MIT-0 و0BSD أعددتهما ضمن عائلتي MIT وBSD. [التفاصيل](STAGE_01_SECURITY_REPORT.md#التراخيص). *توصيتي: القبول.*
2. **ثغرة `tar` العالية (G16):** في Angular CLI فقط ولا تصل إلى المتصفح أو الخادم. إما قبول الخطر مؤقتاً حتى يصدر تحديث لـ Angular 21، أو فرض `tar` 8 عبر `overrides` خلافاً لما يعلنه الـ CLI. *توصيتي: القبول المؤقت.*
3. **PTD-11** (تاريخ احتساب المبالغ المستردة في التقارير)، [النص](../../DECISIONS.md#proposed-technical-decisions-awaiting-owner-review). لا يعطّل المرحلة 02.

## الجاهزية للمرحلة 02

جاهز تقنياً: جداول Identity والجلسات موجودة، والأخطاء وتحديد المعدل وترويسات الأمان وبنية الاختبار قائمة. المطلوب قرارك في البندين 1 و2 وموافقتك على المرحلة 01. لم يبدأ أي شيء من المرحلة 02.
