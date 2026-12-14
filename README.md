# FOOT7-LEAGUE

Official **FOOT7 League** platform — Egyptian 7v7 Football League ecosystem built for high scale (`100K+ RPM`):

- **`apps/admin`**: Next.js 15 App Router Admin Dashboard + Edge-cacheable public APIs (`/api/v1/*`) + Admin APIs (`/api/admin/*`) + Live Match Stopwatch & Broadcast Sync.
- **`apps/mobile`**: React Native (Expo) dark-mode mobile application for fans (Email auth without OTP, single-league standings, live matches & events, clubs, `/10` merit-rated players).
- **`supabase/migrations`**: PostgreSQL schema, RLS security policies, storage buckets, single-league 7v7 scaling, and match management migrations (`001`–`005`).

## Local Development

### 1. Admin & API (`apps/admin`)
```bash
cd apps/admin
cp .env.example .env.local
npm install
npm run dev
```

### 2. Mobile App (`apps/mobile`)
```bash
cd apps/mobile
cp .env.example .env
npm install
npx expo start
```
