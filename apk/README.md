# مجلد بناء APK — ASHFALL: ZERO (الإصدار 1.6.0 · build 7)

## تصحيح الأخطاء السابقة
1. تم حذف الملف النصي الوهمي الذي كان يسبب خطأ «تعذر تحليل الحزمة / Parse Error» على أجهزة الأندرويد.
2. تم تصحيح ملف البناء التلقائي `.github/workflows/build-apk.yml` وإضافة صلاحيات التشغيل `chmod +x android/gradlew` وتوافق التبعيات `--legacy-peer-deps`.
3. تم تصحيح سكربت البناء المحلي `apk/build-apk.sh`.

## طريقة الحصول على ملف `ASHFALL-ZERO.apk` السليم الجاهز للتثبيت
### 1) عبر GitHub Actions (تلقائي 100% بنقرة واحدة)
- اضغط زر **GitHub** في المحادثة لمزامنة المشروع.
- ادخل على تبويب **Actions** في مستودعك، وستجد سير العمل **Build ASHFALL ZERO Android APK** قد بنى الملف ورفعه كملف جاهز للتحميل والتثبيت المباشر على الهاتف.

### 2) عبر جهازك الشخصي
إذا كان لديك **Node.js** و **Java JDK 17+** و **Android SDK**:
```bash
chmod +x apk/build-apk.sh
./apk/build-apk.sh
```
وسيخرج ملف `apk/ASHFALL-ZERO.apk` السليم والموقّع بنجاح.
