# المعمارية الاحترافية لتحمل 100,000+ طلب في الدقيقة — FOOT7 League

> **القاعدة المعمارية الذهبية لـ 100K RPM:**
> - `100,000 طلب/دقيقة` تعني متوسط **~1,667 طلب/ثانية (`RPS`)**، وتصل وقت الأهداف والمباريات الكبيرة إلى ذروة **5,000+ طلب/ثانية (`Burst`)**.
> - **الخطأ القاتل:** ربط تطبيق الموبايل مباشرةً بـ **Supabase PostgREST** أو **`postgres_changes`** عند هذا الحمل؛ لأن ذلك سيستهلك اتصالات `PostgreSQL` فوراً ويرفع التكلفة ووقت الاستجابة.
> - **الحل الاحترافي:** بما أن طبيعة التطبيق **99% قراءة (`Read-Heavy`)** وبيانات الدوري مشتركة لجميع المشجعين، نعزل قاعدة البيانات خلف **3 طبقات كاش وتوزيع (Multi-Layer Edge & Cache Architecture)** بحيث لا يصل إلى PostgreSQL فعلياً سوى **أقل من 1% من الطلبات**!

---

## 1. المخطط المعماري العام (System Architecture Diagram)

```mermaid
flowchart LR
    Mobile["تطبيق React Native (TanStack Query + ETag)"] -->|"HTTPS / CDN"| Edge["Edge CDN & WAF (Vercel Edge / Cloudflare)"]
    Edge -->|"Media Assets Cache Hit ~99.5%"| MediaCDN["Object Storage + CDN (Cloudflare R2 / Supabase Smart CDN)"]
    Edge -->|"JSON API Cache Hit ~98%"| BFF["API Gateway / BFF Layer (Fluid Compute / Edge Functions)"]
    BFF -->|"Cache Hit < 5ms"| Redis["Distributed Redis Cache (Upstash Redis + Stampede Lock)"]
    BFF -->|"Cache Miss < 1% فقط"| Pool["Supabase Supavisor Pooler (Transaction Mode :6543)"]
    Pool --> DB["Supabase PostgreSQL (Primary + Read Replica)"]

    Admin["لوحة الإدارة (Next.js Admin Dashboard)"] -->|"Auth + Write API"| BFF
    Admin -->|"1) Write DB + 2) Purge Edge Tag & Refresh Redis"| BFF
    BFF -->|"3) Single Broadcast Event"| RT["Supabase Realtime Broadcast"]
    RT -.->|"Live Score Push"| Mobile
```

---

## 2. ميزانية الحمل وتوزيع الطلبات (Traffic Budget for 100,000 RPM)

| طبقة النظام | الطلبات المتوقعة | نسبة الكاش المستهدفة | الحمل الفعلي على الطبقة التالية |
|---|---|---|---|
| **تطبيق الموبايل (Client Deduplication)** | 100,000+ RPM نية تصفح | تقليل ~35% بتخزين `TanStack Query` + البحث المحلي | ~65,000 RPM شبكي |
| **Edge CDN (JSON + Images)** | ~65,000 RPM | **98% Hit** (الصور 99.8%، البيانات 97–98%) | ~1,300 RPM فقط تصل للـ Gateway |
| **Upstash Redis (Distributed Cache)** | ~1,300 RPM | **95% Hit** (بفضل Snapshots جاهزة + Singleflight) | **~65 RPM (أقل من 2 query/sec!)** |
| **Supabase PostgreSQL + Pooler** | **~1–5 Queries/Sec** | الاستعلامات المعقدة مخزنة مسبقاً | **استهلاك CPU < 10%** وقدرة توسع حتى 500K+ RPM |

---

## 3. تصميم الطبقات الست بالتفصيل (Detailed Layer Design)

### الطبقة 1: ذكاء الموبايل وتقليل الطلبات من المصدر (React Native Client Layer)
1. **إدارة الكاش في التطبيق (`TanStack React Query` + `AsyncStorage` Persistence):**
   - `staleTime`:
     - الأندية، جدول الترتيب، ملفات اللاعبين: `30–60 ثانية`.
     - الأخبار وقوائم الدوري: `30 ثانية`.
     - تفاصيل المباراة غير المباشرة / المنتهية: `10 دقائق` إلى `ساعة`.
   - دعم **`ETag` / `If-None-Match`**: إذا لم تتغير البيانات يرجع السيرفر `304 Not Modified` بحجم شبه معدوم.
2. **البحث والفلترة المحلية الفورية (Zero-Request Search):**
   - حجم قائمة الأندية (`6–24 نادٍ`) وقائمة اللاعبين (`80–200 لاعب`) مضغوطاً بـ Brotli لا يتجاوز `15–40 KB`.
   - التطبيق يحمّل القائمة مرة واحدة من Edge CDN، وكل كتابة في حقل البحث أو تغيير فلتر المراكز تتم **محلياً داخل الـ RAM بسرعة `0ms` وبدون إرسال طلب للسيرفر**.

### الطبقة 2: بوابة الـ API والكاش الطرفي (Edge CDN & BFF Gateway)
لا يتحدث الموبايل مع Supabase REST API مباشرة؛ بل عبر طبقة **API Gateway (Next.js Route Handlers على Vercel Fluid Compute أو Cloudflare Workers)**:
- **نقاط القراءة العامة (Public Read Endpoints) مع ترويسات الكاش الذكية:**
  - `GET /api/v1/home`: `Cache-Control: public, s-maxage=20, stale-while-revalidate=60`
  - `GET /api/v1/league/overview?group=...`: `Cache-Control: public, s-maxage=30, stale-while-revalidate=120`
  - `GET /api/v1/clubs`, `GET /api/v1/clubs/[id]`: `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`
  - `GET /api/v1/players`, `GET /api/v1/players/[id]`: `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`
  - `GET /api/v1/matches?day=...`: `Cache-Control: public, s-maxage=5, stale-while-revalidate=15` (سريع التحديث أثناء المباريات المباشرة).
- **أهمية `stale-while-revalidate`:** حتى عند انتهاء صلاحية الكاش، يستلم آلاف المستخدمين النسخة الأخيرة في `15ms` فوراً من أقرب سيرفر CDN بدون انتظار قاعدة البيانات، بينما يقوم طلب واحد في الخلفية بتحديث الكاش!

### الطبقة 3: كاش الذاكرة الموزعة وتجميع الاستعلامات (Upstash Redis & Pre-Computed Snapshots)
1. **تخزين لقطات جاهزة (Pre-Computed Read Models):**
   - بدلاً من أن ينفذ Postgres استعلامات Join متعددة بين `clubs` و`players` و`matches` لحساب الترتيب والهدافين وصناع اللعب، نبني **كائن JSON جاهز ومجمّع** في Redis للمفاتيح الساخنة:
     - `snap:home`
     - `snap:league:group1`, `snap:league:group2`
     - `snap:matches:اليوم`
     - `snap:club:{id}`, `snap:player:{id}`
2. **الحماية من هجوم انتهاء الكاش (Cache Stampede / Singleflight Lock):**
   - عند انتهاء TTL لمفتاح ساخن وتدفق 2,000 طلب في نفس اللحظة، يحصل **طلب واحد فقط** على `Redis Distributed Lock (SET NX PX 3000)` للاستعلام من Postgres وإعادة بناء اللقطة، بينما تنتظر الطلبات الأخرى أجزاء من الثانية وتستلم النتيجة الجاهزة من Redis.

### الطبقة 4: إبطال الكاش الفوري من لوحة الإدارة (Write-Through Invalidation Pipeline)

```mermaid
sequenceDiagram
    participant Admin as Admin Dashboard
    participant API as Backend Write API
    participant DB as Supabase PostgreSQL
    participant Redis as Upstash Redis + Edge CDN
    participant RT as Supabase Realtime Broadcast
    participant Mobile as React Native App

    Admin->>API: تحديث نتيجة مباراة أو خبر أو لاعب
    API->>DB: كتابة التعديل (Transaction)
    DB-->>API: تم الحفظ بنجاح
    API->>Redis: 1) تحديث/حذف مفتاح Redis + 2) Edge Tag Purge (revalidateTag)
    API->>RT: 3) إرسال Broadcast خفيف للمباراة المباشرة
    RT-->>Mobile: تحديث النتيجة على شاشة المشجع فوراً (< 200ms)
```

بما أن **كل البيانات تُدخل وتُعدّل من Admin Dashboard فقط**:
- هذا يعطينا ميزة ضخمة: **نعرف اللحظة الدقيقة التي تتغير فيها البيانات!**
- نرفع مدة الكاش في Edge و Redis بارتياح، وفور ضغط المشرف على "حفظ" في Dashboard يقوم السيرفر بتحديث لقطة Redis وحذف Tag الكاش المرتبط (`league`, `club-{id}`, `matches-live`) خلال أقل من نصف ثانية!

### الطبقة 5: البث المباشر للمباريات وتخزين الصور (Realtime Broadcast & Media CDN)
1. **تجنّب `postgres_changes` في Supabase:**
   - استخدام `postgres_changes` مع 30,000 مشاهد متزامن يؤدي لاختناق قاعدة البيانات لأن Supabase يفحص صلاحيات RLS لكل مستخدم على كل تغيير في الـ WAL.
   - **الحل المعتمد:** استخدام **Supabase Realtime Broadcast**؛ Admin Write API يرسل رسالة Broadcast واحدة (`match:live-update`) تحتوي النتيجة الجديدة والدقيقة والهداف، فيستلمها جميع المتصلين مباشرةً من خادم WebSockets دون لمس PostgreSQL نهائياً!
   - **الاحتياطي المضمون (Fallback):** لو انقطع الـ WebSocket عند مستخدم، التطبيق يطلب `GET /api/v1/matches/live` كل 15 ثانية؛ وهو محمي 100% بكاش Edge CDN `s-maxage=5`.
2. **أصول الصور والفيديو (`Storage + CDN + Optimization`):**
   - رفع الصور بأسماء ذات بصمة (`crest-agamy-v3.webp`, `player-10-v2.webp`) مع ترويسة `Cache-Control: public, max-age=31536000, immutable`.
   - تحويل الصور تلقائياً عند الرفع لصيغة **`WebP`** (أصغر بنسبة 60–75% من JPEG/PNG) بأبعاد قياسية (`256px` لشعارات الأندية، `512px` لبورتريهات اللاعبين، `1080px` لصور الأخبار والألبوم) لتقليل استهلاك الباندويث عند 100K RPM إلى الربع!

### الطبقة 6: تحسين Supabase PostgreSQL والحماية (Database Tuning & Security)
1. **إدارة الاتصالات (`Supavisor Transaction Pooling`):**
   - كل اتصالات طبقة الـ Backend تستخدم رابط الـ Pooler (منفذ `6543`) لمنع نفاد اتصالات `PostgreSQL`.
   - عندما ينمو الحمل لاحقاً: تفعيل **Supabase Read Replica** لتوجيه قراءات Cache Refill لها بينما تظل الكتابة من Admin على الـ Primary فقط.
2. **الفهارس الأساسية (`Indexes`) لضمان استجابة `< 10ms`:**
   - `CREATE INDEX idx_clubs_group_rank ON clubs (group_id, rank_order);`
   - `CREATE INDEX idx_players_club ON players (club_id, ovr_rating DESC);`
   - `CREATE INDEX idx_players_leaders ON players (goals DESC, assists DESC);`
   - `CREATE INDEX idx_matches_day_status ON matches (match_day, status, kickoff_time);`
   - `CREATE INDEX idx_news_published ON news (published_at DESC);`
3. **الحماية ومنع الإغراق (`Rate Limiting & WAF`):**
   - وضع Rate Limit عبر **Upstash Ratelimit** على مسارات الكتابة فقط:
     - `POST /api/v1/fan/auth`: حد أقصى `5 طلبات / دقيقة / IP` (مع فحص بسيط للبيانات عبر `Zod` لمنع السبام بما أنه بدون OTP).
     - مسارات `/api/admin/*`: محمية بتحقق `JWT` صارم + دور المشرف في `admin_users` + Rate Limit.
   - قواعد WAF على Cloudflare/Vercel لحجب أي بوتات (`Bot Protection`) تطلب عشوائياً من غير تطبيق الموبايل.

---

## 4. خطة اختبار التحمّل والمراقبة قبل الإطلاق (Load Testing & Observability)

لا يُعلن جاهزية النظام لـ 100K RPM نظرياً فقط، بل يجب تنفيذ **اختبار ضغط فعلي (Load Test)** في الأسبوع الخامس قبل الإطلاق:

1. **اختبار الضغط بأداة `k6` (محاكاة 100K إلى 300K RPM):**
   - المرحلة 1: `500 RPS` (30,000 RPM) لمدة 3 دقائق (تثبيت واستقرار الكاش).
   - المرحلة 2: `1,700 RPS` (102,000 RPM) لمدة 10 دقائق على مسارات `Home`, `League`, `Clubs`, `Players`, `Matches`.
   - المرحلة 3 (اختبار الذروة — Spike Test): قفز مفاجئ إلى **`5,000 RPS` (300,000 RPM)** أثناء قيام Admin بتحديث نتيجة مباراة مباشرة + إرسال Broadcast.
2. **معايير النجاح المطلوبة (Acceptance SLOs):**
   - معدل النجاح: `>= 99.95%` (أخطاء `5xx < 0.05%`).
   - سرعة الاستجابة (`p95 Latency`): `< 80ms` لطلبات الكاش الطرفي و `< 200ms` لمسارات Redis.
   - نسبة Cache Hit الإجمالية: `>= 97%`.
   - استهلاك CPU في Supabase Postgres: أقل من `40%` حتى عند ذروة `5,000 RPS`.
3. **لوحات المراقبة والتنبيهات (Production Monitoring):**
   - **Sentry:** تتبع أخطاء React Native و Admin Dashboard لحظياً.
   - **Vercel / Cloudflare Analytics + Upstash Console:** متابعة نسبة Cache Hit وزمن الاستجابة وتنبيهات الـ Rate Limit.
   - **Supabase Observability:** متابعة `Pooler Connections` و`Slow Queries` وتنبيه عند تجاوز CPU نسبة `70%`.

---

## 5. الخطوة التالية للتنفيذ (Next Action)
إذا وافقت على هذه المعمارية، نبدأ مباشرةً بتأسيس:
1. مجلد `supabase/` (`schema.sql`, فهارس الأداء، سياسات RLS، و `seed.sql` من بياناتنا الحالية).
2. طبقة **Backend API Gateway + Redis Cache + Invalidation** (بجاهزية 100K RPM).
3. ربط **Admin Dashboard (Next.js)** و **Mobile App (React Native Expo)**.
