# خطة التنفيذ الهندسية — مشروع FOOT7 League (Supabase + Admin Dashboard + React Native)

> هذه الخطة عملية ومُصممة للبدء الفوري بالتنفيذ عبر 3 مسارات متوازية (**Backend على Supabase**، **لوحة الإدارة Admin Dashboard**، و**تطبيق الموبايل بـ React Native**) استناداً إلى النموذج التجريبي المعتمد على: https://foot7-league.vercel.app

---

## 1. المعمارية التقنية وهيكلة المستودع (Tech Stack & Architecture)

| المكون | التقنية المقترحة | الدور الرئيسي |
|---|---|---|
| **Backend & Database** | **Supabase** (`PostgreSQL` + `Auth` + `Storage` + `Realtime`) | تخزين البيانات، حماية الصلاحيات (`RLS`)، استضافة الصور، وتحديث نتائج المباريات لحظياً |
| **Admin Dashboard** | **Next.js (App Router) + TypeScript + Tailwind CSS** | لوحة تحكم للـ Admin لإدخال وتعديل المجموعات، الأندية، اللاعبين، المباريات، والأخبار |
| **Mobile App** | **React Native (Expo SDK + TypeScript + Expo Router)** | تطبيق iOS & Android بواجهة `RTL` عربية وتصميم Dark Mode مطابق للبروتوتايب |
| **State & Caching** | **TanStack React Query + AsyncStorage** | جلب البيانات من Supabase، تقليل التحميل المتكرر، وحفظ جلسة المشجع محلياً |

### هيكلة المجلدات المقترحة (Monorepo / Multi-folder)
- `supabase/` ← ملفات `migrations/` (جداول الـ SQL و الـ RLS)، و `seed.sql` (بيانات البداية المستخرجة من `data.js`).
- `apps/admin/` ← لوحة الإدارة (Next.js) متصلة بـ Supabase عبر `@supabase/ssr` و `@supabase/supabase-js`.
- `apps/mobile/` ← تطبيق **React Native (Expo)** مع نقل أصول `assets/` وخط `Cairo` وألوان `#000000` / `#FFFFFF` / `#94CB25`.

---

## 2. الخطة الزمنية وتوزيع المسارات (5-Week Sprint Roadmap)

```mermaid
flowchart LR
    W1["الأسبوع 1: تأسيس Supabase والقاعدة والأمان"] --> W2["الأسبوع 2: لوحة الإدارة + أساسيات React Native"]
    W2 --> W3["الأسبوع 3: شاشات الرئيسية والدوري والمباريات"]
    W3 --> W4["الأسبوع 4: شاشات الأندية واللاعبين وحساب المشجع"]
    W4 --> W5["الأسبوع 5: التكامل والاختبار وإطلاق المتاجر"]
```

---

## 3. المرحلة الأولى — بناء الـ Backend على Supabase (الأسبوع 1)

### 3.1 تصميم جداول قاعدة البيانات (Database Schema)
يُنشئ فريق الـ Backend الـ Migration الأول في Supabase ليشمل الجداول التالية:

1. **`league_groups`**
   - `id (uuid PK)`, `title (text)`, `sort_order (int)`
2. **`clubs`**
   - `id (uuid PK)`, `group_id (FK -> league_groups)`, `name_ar`, `name_en`, `crest_url`, `city`, `country`, `founded_year (int)`
   - بيانات الإدارة والملعب: `stadium_name`, `stadium_capacity`, `stadium_surface`, `president_name`, `president_role`, `bio`
   - بيانات الترتيب والقيمة: `played (int)`, `won (int)`, `goal_diff (text)`, `points (int)`, `rank_order (int)`, `rank_zone (enum: qualify | playoff | out)`, `market_value (numeric)`, `value_growth (text)`
3. **`club_staff`** & **`club_achievements`** & **`club_media`**
   - `club_staff`: `id`, `club_id`, `name`, `role`, `avatar_url`, `sort_order`
   - `club_achievements`: `id`, `club_id`, `title`, `season_year`, `accent_color`
   - `club_media`: `id`, `club_id`, `media_type (photo | video)`, `media_url`, `title`, `sort_order`
4. **`players`**
   - `id (uuid PK)`, `club_id (FK -> clubs)`, `name_ar`, `position_ar (حارس | دفاع | وسط | هجوم)`, `pos_code (GK | CB | CM | CAM | RW | ST ...)`, `pos_title`, `shirt_number (int)`
   - التقييم والإحصائيات: `ovr_rating (int)`, `market_value (numeric)`, `match_rating (numeric)`, `goals (int)`, `assists (int)`, `matches_played (int)`
   - البيانات الشخصية والوسائط: `age`, `height`, `country`, `city`, `preferred_foot`, `portrait_url`, `video_url`, `video_title`, `skills (jsonb: {speed, shooting, dribbling, passing, fitness})`, `previous_clubs (jsonb)`
5. **`player_photos`**
   - `id`, `player_id`, `image_url`, `sort_order`
6. **`matches`**
   - `id (uuid PK)`, `group_id`, `home_club_id (FK -> clubs)`, `away_club_id (FK -> clubs)`, `match_day (اليوم | غدا | الخميس | الجمعة)`, `status (live | upcoming | finished)`, `kickoff_time`, `home_score (int)`, `away_score (int)`, `current_minute (text)`, `stadium_name`, `scorers (jsonb)`, `team_stats (jsonb)`
7. **`news`**
   - `id (uuid PK)`, `club_id (FK -> clubs)`, `badge`, `category`, `title`, `excerpt`, `full_body`, `tag`, `image_url`, `views_count (int)`, `created_at`
8. **`fan_profiles`**
   - `id (uuid PK -> auth.users.id أو UUID محلي)`, `full_name (text)`, `phone (text unique)`, `fav_club_id (FK -> clubs)`, `created_at`
9. **`admin_users`**
   - `user_id (uuid PK -> auth.users.id)`, `role (text default 'admin')`

### 3.2 التخزين والأمان والتحديث المباشر (Storage, RLS & Realtime)
- **Storage Buckets:** إنشاء 4 حاويات صور عامة القراءة (`Public Read`) ومقيّدة الرفع للأدمن فقط:
  - `club-crests`، `player-portraits`، `club-media`، `news-images`.
- **سياسات الأمان (RLS Policies):**
  - جداول العرض (`league_groups`, `clubs`, `players`, `matches`, `news`, إلخ): **`SELECT` متاح للجميع (`anon` و `authenticated`)**، و **`INSERT/UPDATE/DELETE` حصري لأعضاء `admin_users`**.
  - جدول `fan_profiles`: المشجع يمكنه فقط قراءة وتعديل بياناته (`auth.uid() = id` أو عبر Edge Function / RPC آمن لتسجيل المشجع بالاسم والرقم).
- **Supabase Realtime:** تفعيل الـ Publication على جدول `matches` لكي تنعكس أهداف ودقائق المباريات المباشرة تلقائياً في تطبيق React Native بدون إعادة تحميل.
- **Seed البيانات:** كتابة ملف `seed.sql` ينقل البيانات الحالية من `data.js` والصور من `assets/` إلى Supabase مباشرةً لتسريع عمل الموبايل والأدمن.

---

## 4. المرحلة الثانية — لوحة الإدارة (Admin Dashboard) (الأسبوع 1 – الأسبوع 2)

بناء لوحة تحكم ويب نظيفة (Next.js) متصلة بـ Supabase تتضمن الوحدات التالية فقط:

1. **تسجيل دخول الأدمن:** شاشة دخول بالبريد وكلمة المرور عبر `Supabase Auth` مع التحقق من وجود المستخدم في `admin_users`.
2. **إدارة الدوري والمجموعات:** ترتيب المجموعات، وتعديل جدول ترتيب الأندية ومنطقة كل نادٍ (`تأهل مباشر` / `ملحق` / `خارج المنافسة`) وإحصائيات الدوري الإجمالية.
3. **إدارة الأندية والملفات الإعلامية:** نموذج CRUD لإضافة/تعديل النادي، الشعار، رئيس النادي، بيانات الملعب، أعضاء الإدارة، الإنجازات، وإدارة **ألبوم صور وفيديو النادي**.
4. **إدارة اللاعبين:** نموذج CRUD للاعب، ربطه بنادٍ محدد، رفع صورة الستوديو، تحديد رقم القميص، القيمة السوقية، التقييم `OVR`، الإحصائيات، أشرطة المهارات الخمس، والأندية السابقة.
5. **غرفة المباريات المباشرة (Live Match Manager):** شاشة سريعة تتيح للمشرف تغيير حالة المباراة (`قادمة ← مباشر ← منتهية`)، زيادة الأهداف، تحديث الدقيقة، وإضافة مسجل الهدف ليظهر فوراً في الموبايل عبر Realtime.
6. **إدارة الأخبار:** إنشاء ونشر الخبر وربطه بالنادي والوسم (`مميز`، `نتائج الجولة`) ورفع الصورة.
7. **سجل المشجعين (عرض فقط):** جدول يوضح المشجعين المسجلين وأنديتهم المفضلة للإحصائيات.

---

## 5. المرحلة الثالثة — تطبيق الموبايل بـ React Native (الأسبوع 2 – الأسبوع 4)

### Sprint 1 — التأسيس ونظام التصميم (الأيام 1–4)
- إنشاء تطبيق **Expo (TypeScript)** وتثبيت الحزم الأساسية:
  - `@supabase/supabase-js`, `@tanstack/react-query`, `expo-router`, `expo-font` (`Cairo`), `react-native-svg`, `react-native-gesture-handler`, `@gorhom/bottom-sheet` (للنوافذ السفلية), `@react-native-async-storage/async-storage`.
- فرض اتجاه اللغة العربية (`I18nManager.allowRTL(true); I18nManager.forceRTL(true);`).
- بناء ملف `theme.ts` يطابق الألوان المرجعية: `#000000` (الخلفية), `#0b0d0b` (البطاقات), `#94CB25` (الليموني الأساسي), `#22C55E` (شارة التوثيق), `#FFFFFF` (النص).
- بناء المكونات المشتركة:
  - `TopHeader`: زر الرجوع في الشاشات الفرعية + `logo-dark-mark.png` في الوسط + **أيقونة المباريات بنقطة خضراء** في الهيدر.
  - `BottomTabNavigator`: **5 تبويبات فقط** (`الرئيسية`، `الدوري`، `الأندية`، `اللاعبون`، `الحساب`).
  - `VerifiedShield` و `LoadingSkeleton` و `MatchDetailSheet` / `NewsDetailSheet` / `VideoPreviewSheet`.
- تنفيذ شاشات البداية: **`Splash`** (الشعار الكامل `logo-dark-full.png`) ← **`Onboarding` (3 شرائح + زر تخطي)**.

### Sprint 2 — الشاشات الرياضية الرئيسية (الأيام 5–9)
- **شاشة الرئيسية (`Home`):**
  - قسم `مباريات الجولات` الأفقي (بدون شريط Stories في الأعلى).
  - قسم `آخر الأخبار` مع عداد المشاهدات + نافذة `BottomSheet` لقراءة الخبر الكامل.
- **شاشة الدوري (`League`):**
  - بطاقات اختيار `المجموعات` ← `جدول الترتيب` (6 أعمدة مع المؤشر اللوني الجانبي ودليل الألوان، والضغط على أي نادٍ يفتح ملف النادي).
  - شريط `نتائج المباريات` + شبكة `الإحصائيات` (2×2) + أشرطة بورتريه `هدافين الدوري` و`صناعة اللعب` + شاشة الهدافين الكاملة عند الضغط على `عرض الكل`.
- **شاشة المباريات (`Matches` — عبر أيقونة الهيدر):**
  - فلاتر الأيام (`اليوم`, `غدا`, `الخميس`, `الجمعة`)، بطاقة المباراة المباشرة مع اشتراك `Supabase Realtime`، قائمة المباريات القادمة والمنتهية، ونافذة تفاصيل المباراة (الأهداف بالدقائق + الإحصائيات).

### Sprint 3 — الأندية واللاعبون وحساب المشجع (الأيام 10–15)
- **شاشة الأندية (`Clubs`):**
  - بحث نصي + فلتر المجموعات + بطاقات عمودية تعرض شعار النادي بحجم بارز (`74×74`)، الاسم، المحافظة والدولة، التأسيس، والقيمة السوقية ونسبة النمو.
- **ملف النادي (`Club Profile`):**
  - بانر النادي وبطاقة القيمة السوقية + 3 تبويبات:
    1. `نظرة عامة`: نبذة، رئيس النادي، بطاقة الملعب، **ألبوم صور النادي** التفاعلي، و**فيديو النادي** (بدون أي رسم تشكيل للملعب).
    2. `قائمة الفريق`: عرض **لاعبي ذلك النادي فقط في أسطر عمودية متراصة** (بدون بطاقات مزدوجة، وبدون رابط لكل لاعبي الدوري، وبدون علامة `#` قبل الرقم).
    3. `الإدارة والإنجازات`: مجلس الإدارة والجهاز الفني + الإنجازات.
- **شاشة اللاعبين (`Players`):**
  - توهج إضاءة الملعب أعلى الشاشة + بحث + فلتر المراكز (`الكل`, `حارس`, `دفاع`, `وسط`, `هجوم`).
  - شبكة عمودين (`FlatList numColumns={2}`) لبطاقات اللاعبين الداكنة المتوهجة من الأسفل: صورة البورتريه المفتوحة، رقم القميص بدون `#`، الاسم + درع التوثيق، المحافظة والمركز + كبسولة الاختصار (`CAM`, `ST`...)، القيمة السوقية، وحلقة التقييم (`OVR`).
- **ملف اللاعب (`Player Profile`):**
  - صورة دائرية كبيرة (`118×118`) بإطار أخضر ليموني متوهج (**بدون أي رقم حول الصورة**)، البطاقة الذهبية للقيمة السوقية، شارة `لاعب معتمد`.
  - صندوق المعلومات الشخصية (6 عناصر مع علم مصر)، شريط الإحصائيات الرباعي الموحد بأيقونات خضراء، `الأندية السابقة`، أشرطة `مهارات اللاعب` الخمس، `معرض الصور`، و`فيديو مهارات اللاعب`.
- **شاشة الحساب (`Fan Account`):**
  - للمشجع فقط: شاشة تسجيل مبسطة (`الاسم`، `رقم الموبايل`، اختيار `ناديك المفضل`) ← تحوّل لبطاقة المشجع مع رابط مباشر لملف فريقه المفضل وزر `تسجيل الخروج`.

---

## 6. المرحلة الرابعة — الاختبار والإطلاق (الأسبوع 5)

### قائمة التحقق قبل النشر (QA Checklist)
- [ ] **الالتزام بالاستبعادات:** عدم وجود لايك/تعليق/حفظ/واتساب/تسجيل أندية أو لاعبين/Stories/تشكيلة ملعب/رابط كل اللاعبين في صفحة النادي/علامة `#` أو رقم حول صورة اللاعب.
- [ ] **اختبار `RTL` والمقاسات:** فحص الشاشات على iPhone و Android بمقاسات صغيرة وكبيرة دون تداخل نصوص أو قص جدول الترتيب.
- [ ] **اختبار `Realtime` والأداء:** التأكد من تحديث النتيجة المباشرة في الموبايل خلال `< 2` ثانية من تعديلها في Admin Dashboard، وتخزين الصور في الكاش.
- [ ] **النشر (Release):**
  - رفع **Admin Dashboard** على Vercel أو Netlify وربطه بمتغيرات بيئة Supabase الإنتاجية.
  - بناء نسخ **React Native** عبر **Expo EAS Build** (`Android .aab` و `iOS .ipa`) ورفعها للمراجعة على Google Play و Apple App Store.

---

## 7. قرارات معتمدة ومصدر البيانات (Finalized Decisions)
1. **تسجيل المشجع بدون OTP (معتمد):** يتم تسجيل المشجع مباشرة بالاسم ورقم الموبايل واختيار النادي المفضل دون إرسال رمز تحقق `OTP`؛ تُحفظ بيانات المشجع في جدول `fan_profiles` على Supabase مع حفظ الجلسة محلياً عبر `AsyncStorage` (عبر `Supabase Anonymous Auth` أو `RPC` آمن).
2. **مصدر البيانات الوحيد (Admin Dashboard):** كافة بيانات الدوري (المجموعات، جدول الترتيب، الأندية، ألبوم الصور، اللاعبين، المباريات المباشرة والقادمة، والأخبار) يتم إدخالها وتعديلها بالكامل من **Admin Dashboard** فقط.
3. **استضافة لوحة الإدارة:** يُنصح برفع **Admin Dashboard** على Vercel مع ربط متغيرات بيئة Supabase وصلاحيات الدخول للمشرفين.
