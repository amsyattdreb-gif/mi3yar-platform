# مِعيار — منصة الرخصة المهنية

واجهة أولية قابلة للتطوير مبنية باستخدام React + Vite + Supabase.

## المتطلبات
- Node.js 20 أو أحدث
- مشروع Supabase قائم

## التشغيل محلياً
1. انسخ `.env.example` إلى `.env`.
2. أدخل `Project URL` و`anon/publishable key` من إعدادات Supabase API.
3. نفّذ `supabase/02_security_policies.sql` في SQL Editor بعد التأكد من وجود الجداول السبعة.
4. نفّذ:
   ```bash
   npm install
   npm run dev
   ```

## النشر على Vercel
- استورد مستودع GitHub في Vercel.
- Framework preset: Vite
- Build command: `npm run build`
- Output directory: `dist`
- أضف متغيري البيئة:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`

## أمان
- لا تضع `service_role` أو أي مفتاح سري في متغير يبدأ بـ `VITE_`.
- لا تنشر ملف `.env`.
- لا تمنح حسابات المتعلمين دور owner/admin/editor.
- الأسئلة تحفظ كمسودات أولاً؛ النشر إجراء إداري منفصل.
