# EduNavigator admin panel

Admin panel manzili: **https://edunavigator.site/admin/**

U yerdan login va parol bilan kirib, quyidagi 4 bo'limga ma'lumot qo'shish va o'chirish mumkin:

| Bo'lim | Saytda qayerda chiqadi |
|---|---|
| ⚖️ Hujjatlar | Qonunlar va me'yorlar sahifasi |
| 🌐 Resurslar | Saytlar sahifasi, ro'yxat oxirida |
| 📄 Namunalar | Namunalar sahifasi (fayl yoki havola bilan) |
| 📢 Yangiliklar | Bosh sahifa (oxirgi 5 tasi) |

Yana 2 ta bo'lim bor:

- **👥 Foydalanuvchilar** — saytda login bilan ro'yxatdan o'tgan talabalar: ism-familiya, OTM/guruh, qachon va qayerdan kirgani. Bu yerdan ularni bloklash yoki o'chirish mumkin.
- **🕒 Admin tarixi** — admin panelga kim kirgani, noto'g'ri parol urinishlari va qo'shilgan/o'chirilgan ma'lumotlar.

- **📝 So'rovnoma** — talabalar to'ldirgan so'rovnoma javoblari: umumiy natijalar, har bir javob va Excel (CSV) yuklab olish.
- **📥 Zaxira nusxa** (yuqorida) — barcha ma'lumotlarni bitta JSON faylga yuklab oladi.

Bosh sahifa (`edunavigator.site`) hammaga ochiq. **"Platformaga kirish"** bosilganda (`/app/`) login yoki ro'yxatdan o'tish so'raladi; sayt talabani 30 kun eslab qoladi.

Bu login kim foydalanayotganini bilish uchun. Sayt matnlari (yo'riqnoma, namunalar) baribir sahifa bilan birga yuklanadi, shuning uchun bu maxfiy ma'lumotni yashirish vositasi emas.

Saytning o'z ichidagi (kodga yozilgan) ma'lumotlari o'zgarmaydi. Admin paneldan qo'shilganlari ularning yoniga qo'shiladi.

Ma'lumotlar Cloudflare Worker + Workers KV da saqlanadi (bepul). Login va parol Cloudflare'da maxfiy (secret) saqlanadi, kodda yo'q.

## Bir martalik sozlash

Kerak bo'ladi: kompyuterda **Node.js** (https://nodejs.org, LTS versiyasi) va bepul **Cloudflare** akkaunti (https://dash.cloudflare.com/sign-up).

**1. Cloudflare'ga kirish.** Loyiha papkasida terminal oching:

```bash
cd admin-worker
npx wrangler login
```

Brauzer ochiladi, ruxsat bering.

**2. Ma'lumotlar omborini yaratish:**

```bash
npx wrangler kv namespace create CONTENT
```

Javobda `id = "..."` chiqadi. Shu id ni `admin-worker/wrangler.toml` faylidagi `BU_YERGA_KV_ID_NI_QOYING` o'rniga qo'ying.

**3. Serverni ishga tushirish:**

```bash
npx wrangler deploy
```

Oxirida manzil chiqadi, masalan: `https://edunavigator-admin.SIZNING-NOM.workers.dev`. Uni saqlab qo'ying.

**4. Login va parolni o'rnatish:**

```bash
npx wrangler secret put ADMIN_USERNAME
npx wrangler secret put ADMIN_PASSWORD
```

Har biri so'raganda qiymatni **terminalga** yozing. Parolni hech qaysi faylga yozmang: bu repo ochiq, faylga yozilgan parolni hamma ko'radi. Parol kamida 12 belgidan iborat bo'lsin.

**5. Saytni serverga ulash.** 3-qadamdagi manzilni ikki joyga yozing:

- `src/config.js` → `const PRODUCTION_ADMIN_API_URL = 'https://edunavigator-admin....workers.dev';`
- `public/admin/index.html` → `const PRODUCTION_API_URL = 'https://edunavigator-admin....workers.dev';`

Oxirida `/` qo'ymang.

**6. GitHub'ga yuklang** (`git push`). GitHub Actions saytni 1–2 daqiqada yangilaydi. Keyin https://edunavigator.site/admin/ ni oching.

## Kompyuterda sinash

1. `admin-worker/.dev.vars.example` faylidan nusxa olib, nomini `.dev.vars` qiling (ichida sinov login-paroli bor: `admin` / `sinov12345`). Bu fayl GitHub'ga yuklanmaydi.
2. Bir terminalda: `cd admin-worker` va `npx wrangler dev`
3. Ikkinchi terminalda: `npx expo start --web`
4. Sayt: http://localhost:8081 — admin panel: http://localhost:8081/admin/

Kompyuterda (localhost) sayt va admin panel `wrangler dev` ga o'zi ulanadi, hech narsani o'zgartirish shart emas. Kompyuterdagi ma'lumotlar haqiqiy saytga tushmaydi.

## Xavfsizlik

- 5 marta noto'g'ri parol kiritilsa, o'sha IP manzildan kirish 15 daqiqaga bloklanadi.
- Sessiya 12 soatdan keyin tugaydi. Parolni almashtirsangiz (`npx wrangler secret put ADMIN_PASSWORD`), hamma ochiq sessiyalar darhol yopiladi.
- O'zgartirish kiritish faqat edunavigator.site saytidan ishlaydi.
- Faqat `http://` va `https://` havolalar qabul qilinadi. Fayl hajmi 10 MB gacha.
- Talabalar parollari ochiq holda saqlanmaydi (PBKDF2 xesh). Admin ham ularni ko'ra olmaydi.
- Bitta IP dan 10 ta noto'g'ri urinishdan keyin talaba logini 15 daqiqaga bloklanadi; bitta IP dan soatiga 10 tadan ortiq ro'yxatdan o'tib bo'lmaydi.

## Bepul reja chegaralari

Workers KV bepul rejasida kuniga 100 000 ta o'qish va 1 000 ta yozish mumkin.

- Admin qo'shishi yoki o'chirishi — 2 ta yozish.
- Talaba kirishi — 2 ta yozish, ro'yxatdan o'tishi — 3 ta. Eslab qolingan sessiya bilan qayta kirish kuniga faqat 1 marta hisoblanadi.
- So'rovnoma to'ldirish — 2 ta yozish.

Demak kuniga taxminan 300–400 ta faol talabagacha bepul. Undan oshsa, o'sha kuni yangi kirishlar ishlamay qoladi (sayt o'zi ochiq qoladi) — unda Workers Paid rejasiga (oyiga 5 $) o'tish kerak.
