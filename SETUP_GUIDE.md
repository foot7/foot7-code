# دليل التشغيل السريع — FOOT7 League (Supabase + Admin + React Native)

## 1. إعداد Supabase (قاعدة البيانات و الـ Storage والـ RLS)
1. أنشئ مشروعاً جديداً على [Supabase](https://supabase.com).
2. من لوحة Supabase افتح **SQL Editor** وشغّل الملفات بالترتيب:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_and_storage.sql`
   - `supabase/seed.sql`
3. من **Authentication → Users** أضف حساب المشرف (Admin)، ثم أضف صفاً له في جدول `admin_users`:
   ```sql
   INSERT INTO public.admin_users (user_id, email)
   VALUES ('<ADMIN_AUTH_USER_UUID>', 'admin@foot7.eg');
   ```
4. انسخ `Project URL` و `anon key` و `service_role key` (يفضل استخدام **Transaction Pooler** منفذ `6543` في الإنتاج).

## 2. تشغيل بوابة الـ API + لوحة الإدارة (`apps/admin`)
```bash
cd apps/admin
cp .env.example .env.local
# أضف مفاتيح Supabase و Upstash Redis في .env.local
npm install
npm run dev
```
- عند النشر على **Vercel**: نفّذ `vercel integration add upstash` لتوصيل Upstash Redis تلقائياً (`UPSTASH_REDIS_REST_URL` و `UPSTASH_REDIS_REST_TOKEN`).

## 3. تشغيل تطبيق الموبايل React Native (`apps/mobile`)
```bash
cd apps/mobile
cp .env.example .env
# ضع رابط لوحة الإدارة المرفوعة في EXPO_PUBLIC_API_BASE_URL
npm install
npm start
```

## 4. اختبار تحمّل 100,000+ طلب/دقيقة (`load-tests/foot7_100k_rpm.js`)
```bash
k6 run -e BASE_URL=https://your-admin-domain.vercel.app load-tests/foot7_100k_rpm.js
```
