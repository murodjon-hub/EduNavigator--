// The survey's questions. Shared by the survey screen and the results screen,
// which maps the server's answer counts (by option index) back to these labels.
// Add new questions at the end and never reorder options: stored answers
// refer to options by their position.
export const SURVEY_QUESTIONS = [
  {
    id: 1,
    question: 'Qaysi turdagi ilmiy ish yozyapsiz?',
    type: 'single',
    options: ['Kurs ishi', 'Bitiruv malakaviy ishi (BM)', 'Magistrlik dissertatsiyasi', 'Ilmiy maqola'],
  },
  {
    id: 2,
    question: 'Ilmiy ish yozishda eng ko\'p qaysi qiyinchilikka duch kelasiz?',
    type: 'multiple',
    options: [
      'Mavzu tanlash',
      'Adabiyot topish va tahlil qilish',
      'Ilmiy uslubda yozish',
      'Ma\'lumot yig\'ish va tahlil',
      'Rasmiylash (forma/shablon)',
      'Plagiarizm muammosi',
    ],
  },
  {
    id: 3,
    question: 'Ilmiy rahbaringiz bilan muloqot qanchalik samarali?',
    type: 'single',
    options: [
      'Juda samarali — doim yordam beradi',
      'O\'rtacha — ba\'zan aloqada bo\'lamiz',
      'Kam samarali — siyrak muloqot',
      'Deyarli aloqa yo\'q',
    ],
  },
  {
    id: 4,
    question: 'Qaysi manbalardan ko\'proq foydalanasiz?',
    type: 'multiple',
    options: [
      'O\'zbek tilidagi kitoblar',
      'Xorijiy ilmiy maqolalar',
      'Internet saytlar (Google Scholar va h.k.)',
      'Kutubxona resurslari',
      'AI yordamchilar (ChatGPT va h.k.)',
      'Boshqa talabalar ishlari',
    ],
  },
  {
    id: 5,
    question: 'Ilmiy ish yozish uchun qancha vaqt sarflaysiz (kuniga)?',
    type: 'single',
    options: [
      '1 soatdan kam',
      '1-2 soat',
      '2-4 soat',
      '4 soatdan ortiq',
    ],
  },
  {
    id: 6,
    question: 'Ilmiy ish yozishda siz uchun eng muhim yordam qanday?',
    type: 'single',
    options: [
      'Namuna ishlar ko\'rish',
      'Bosqichma-bosqich yo\'riqnoma',
      'Shablonlar va andozalar',
      'Online maslahatlar',
      'AI yordamchi',
    ],
  },
  {
    id: 7,
    question: 'Umumiy baholash: Ilmiy ish yozish jarayoni qanchalik qiyin?',
    type: 'rating',
    options: ['1 — Oson', '2', '3 — O\'rtacha', '4', '5 — Juda qiyin'],
  },
  {
    id: 8,
    question: 'Ilmiy ishingizning qaysi bo\'limi yozish eng qiyin?',
    type: 'single',
    options: [
      'Kirish (dolzarbligi, maqsad, vazifalar)',
      'Nazariy qism (I Bob)',
      'Amaliy/tadqiqot qismi (II Bob)',
      'Xulosa va tavsiyalar',
    ],
  },
  {
    id: 9,
    question: 'Plagiarizm (ko\'chirma) muammosi bilan duch kelganmisiz?',
    type: 'single',
    options: [
      'Ha, jiddiy muammo bo\'ldi',
      'Ha, lekin hal qildim',
      'Yo\'q, muammo bo\'lmadi',
      'Plagiarizm tekshiruvidan o\'tmaganman',
    ],
  },
  {
    id: 10,
    question: 'Ilmiy ish yozishda qaysi dastur/vositalardan foydalanasiz?',
    type: 'multiple',
    options: [
      'Microsoft Word',
      'Google Docs',
      'ChatGPT / AI yordamchilar',
      'Mendeley / Zotero (adabiyotlar)',
      'Turnitin / Antiplagiat.uz',
      'LaTeX',
    ],
  },
  {
    id: 11,
    question: 'Ilmiy ishingizni qaysi tilda yozasiz?',
    type: 'single',
    options: [
      'O\'zbek tilida',
      'Rus tilida',
      'Ingliz tilida',
      'Bir necha tilda (annotatsiya va h.k.)',
    ],
  },
  {
    id: 12,
    question: 'Ilmiy ish topshirish muddatini qanday bajarasiz?',
    type: 'single',
    options: [
      'Har doim muddatidan oldin topshiraman',
      'Ko\'pincha muddatida topshiraman',
      'Ba\'zan kechiktiraman',
      'Ko\'pincha kechiktiraman',
    ],
  },
  {
    id: 13,
    question: 'Universitetingizda ilmiy ish yozishga qanday yordam ko\'rsatiladi?',
    type: 'multiple',
    options: [
      'Ilmiy rahbar tomonidan',
      'Maxsus kurslar/seminarlar orqali',
      'Kutubxona resurslari orqali',
      'Kafedra yo\'riqnomalari orqali',
      'Amalda yordam yo\'q',
    ],
  },
  {
    id: 14,
    question: 'Ilmiy ish mavzusini qanday tanladingiz?',
    type: 'single',
    options: [
      'O\'zim tanladim (qiziqishim bo\'yicha)',
      'Ilmiy rahbar taklif qildi',
      'Kafedra tayinladi',
      'Hali aniq emas / tanlamadim',
    ],
  },
  {
    id: 15,
    question: 'Bu ilova (EduNavigator) sizga qanchalik foydali?',
    type: 'rating',
    options: ['1 — Foydali emas', '2', '3 — O\'rtacha', '4', '5 — Juda foydali'],
  },
];
