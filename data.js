// FOOT7 League — Official Data

window.FOOT7_DATA = {
  assets: {
    logoFullDark: 'assets/logo-dark-full.png',
    logoMarkDark: 'assets/logo-dark-mark.png',
    logoOriginal: 'assets/logo-original.jpg',
    onb1: 'assets/onboarding-1.jpg',
    onb2: 'assets/onboarding-2.jpg',
    onb3: 'assets/onboarding-3.jpg',
    heroPitch: 'assets/hero-pitch.jpg',
    newsPitch: 'assets/news-pitch.jpg',
    newsAction: 'assets/news-action.jpg',
    playerRed: 'assets/player-red.jpg',
    playerHero: 'assets/player-hero.jpg',
    playerP1: 'assets/player-p1.jpg',
    playerP2: 'assets/player-p2.jpg',
    playerP3: 'assets/player-p3.jpg',
    playerP4: 'assets/player-p4.jpg',
    userAvatar: 'assets/user-avatar.jpg'
  },

  crestSvg(type, size = 34) {
    const crests = {
      agamy: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
        <path d="M20 3L33 8V20C33 28.5 26.5 34.5 20 37C13.5 34.5 7 28.5 7 20V8L20 3Z" fill="#0B110B" stroke="#94CB25" stroke-width="1.8"/>
        <path d="M13 15L20 21L27 15L24 25L20 28L16 25L13 15Z" fill="#FFFFFF"/>
        <circle cx="20" cy="14" r="3" fill="#94CB25"/>
      </svg>`,
      kerdasa: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
        <path d="M20 3L33 8V20C33 28.5 26.5 34.5 20 37C13.5 34.5 7 28.5 7 20V8L20 3Z" fill="#18181B" stroke="#EF4444" stroke-width="1.7"/>
        <rect x="9" y="8" width="22" height="5" fill="#EF4444"/>
        <path d="M14 18H26V25C26 28 20 31 20 31C20 31 14 28 14 25V18Z" fill="#09090B"/>
        <circle cx="20" cy="23" r="3" fill="#FFFFFF"/>
      </svg>`,
      talkha: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
        <path d="M20 4L31 10V22C31 28.5 25.5 33.5 20 36C14.5 33.5 9 28.5 9 22V10L20 4Z" fill="#FACC15" stroke="#18181B" stroke-width="1.6"/>
        <circle cx="20" cy="19" r="6" fill="#09090B"/>
        <circle cx="20" cy="19" r="2.5" fill="#FACC15"/>
      </svg>`,
      santa: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
        <circle cx="20" cy="20" r="14" fill="#0C1938" stroke="#60A5FA" stroke-width="1.8"/>
        <path d="M13 22L20 11L27 22L20 29L13 22Z" fill="#3B82F6"/>
        <circle cx="20" cy="20" r="3.5" fill="#FFFFFF"/>
      </svg>`,
      nile: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
        <circle cx="20" cy="20" r="15" fill="#081424" stroke="#38BDF8" stroke-width="1.7"/>
        <path d="M12 18C12 13.5 15.6 10 20 10C24.4 10 28 13.5 28 18C28 23.5 22 27.5 16 29C14 25.5 12 21.5 12 18Z" fill="#0284C7"/>
        <circle cx="20" cy="16" r="4" fill="#FFFFFF"/>
      </svg>`,
      maadi: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
        <path d="M20 3L33 8V20C33 28.5 26.5 34.5 20 37C13.5 34.5 7 28.5 7 20V8L20 3Z" fill="#0D2912" stroke="#94CB25" stroke-width="1.6"/>
        <polygon points="20,12 22.5,17.5 28,18 23.8,21.8 25,27.5 20,24.4 15,27.5 16.2,21.8 12,18 17.5,17.5" fill="#94CB25"/>
      </svg>`,
      shubra: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
        <path d="M20 4L32 9V21C32 28 26 33.5 20 36C14 33.5 8 28 8 21V9L20 4Z" fill="#231F54" stroke="#A78BFA" stroke-width="1.6"/>
        <circle cx="20" cy="19" r="5" fill="#C4B5FD"/>
      </svg>`,
      imbaba: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
        <path d="M20 4L32 9V21C32 28 26 33.5 20 36C14 33.5 8 28 8 21V9L20 4Z" fill="#521C0D" stroke="#FB923C" stroke-width="1.6"/>
        <path d="M14 23L20 13L26 23H14Z" fill="#FDBA74"/>
      </svg>`,
      smouha: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
        <circle cx="20" cy="20" r="14" fill="#063729" stroke="#34D399" stroke-width="1.8"/>
        <path d="M13 20H27M20 13V27" stroke="#6EE7B7" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`,
      degla: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
        <path d="M20 4L32 9V21C32 28 26 33.5 20 36C14 33.5 8 28 8 21V9L20 4Z" fill="#54270A" stroke="#FBBF24" stroke-width="1.6"/>
        <circle cx="20" cy="19" r="5.5" fill="#FDE68A"/>
      </svg>`,
      dokki: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
        <path d="M20 4L32 9V21C32 28 26 33.5 20 36C14 33.5 8 28 8 21V9L20 4Z" fill="#18202B" stroke="#94A3B8" stroke-width="1.6"/>
        <rect x="15" y="14" width="10" height="10" rx="2" fill="#E2E8F0"/>
      </svg>`,
      assiut: `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none">
        <path d="M20 4L32 9V21C32 28 26 33.5 20 36C14 33.5 8 28 8 21V9L20 4Z" fill="#5E0E26" stroke="#FB7185" stroke-width="1.6"/>
        <circle cx="20" cy="19" r="5" fill="#FDA4AF"/>
      </svg>`
    };
    return crests[type] || crests.agamy;
  },

  leagueGroups: [
    { id: 'group1', title: 'المجموعة الأولى', teamsCount: '٦ أندية' },
    { id: 'group2', title: 'المجموعة الثانية', teamsCount: '٦ أندية' }
  ],

  leagueStats: {
    totalGoals: 284,
    avgGoals: '4.73',
    cleanSheets: 19,
    yellowCards: 46,
    redCards: 3,
    totalCards: 49
  },

  clubs: [
    {
      id: 'agamy',
      name: 'إتحاد العجمي',
      enName: 'Al Agamy Union',
      crest: 'agamy',
      group: 'group1',
      groupLabel: 'المجموعة الأولى',
      rankLabel: 'الأول',
      points: 27,
      founded: '2019',
      city: 'الإسكندرية',
      country: 'مصر',
      stadium: 'ملعب العجمي',
      capacity: '٢,٥٠٠ متفرج',
      surface: 'نجيل صناعي',
      playersCount: 11,
      marketValue: '$25,000',
      growth: '+12.5%',
      president: { name: 'م. طارق المنياوي', role: 'رئيس النادي' },
      bio: 'متصدر المجموعة الأولى في دوري FOOT7؛ يعتمد على الضغط العالي وسرعة التحولات الهجومية وتنظيم الخطوط.',
      achievements: [
        { title: 'بطل شتاء الدوري', year: '2026', color: 'rgba(148,203,37,0.16)', iconColor: '#94CB25' },
        { title: 'أقوى خط هجوم', year: '2025', color: 'rgba(245,158,11,0.16)', iconColor: '#FBBF24' },
        { title: 'كأس الإسكندرية', year: '2024', color: 'rgba(59,130,246,0.16)', iconColor: '#60A5FA' }
      ],
      formation: {
        gk: [{ num: 1, name: 'عمر خالد' }],
        def: [{ num: 4, name: 'طارق سمير' }, { num: 5, name: 'حسام فوزي' }],
        mid: [{ num: 6, name: 'مؤمن علي' }, { num: 8, name: 'أحمد حسن' }, { num: 10, name: 'باسم رضا' }],
        fwd: [{ num: 11, name: 'رامي نبيل' }]
      },
      management: [
        { name: 'محمود عزت', role: 'نائب الرئيس' },
        { name: 'محمد البدري', role: 'المدير الرياضي' },
        { name: 'كابتن خالد جمال', role: 'المدير الفني' },
        { name: 'أحمد خليل', role: 'المدرب العام' },
        { name: 'حسام الدين', role: 'المدير المالي' }
      ]
    },
    {
      id: 'kerdasa',
      name: 'أبطال كرداسة',
      enName: 'Kerdasa Heroes',
      crest: 'kerdasa',
      group: 'group1',
      groupLabel: 'المجموعة الأولى',
      rankLabel: 'الثاني',
      points: 23,
      founded: '2020',
      city: 'الجيزة',
      country: 'مصر',
      stadium: 'ملعب الهرم',
      capacity: '٢,٠٠٠ متفرج',
      surface: 'نجيل صناعي',
      playersCount: 12,
      marketValue: '$21,500',
      growth: '+9.8%',
      president: { name: 'أ. حسام الديب', role: 'رئيس النادي' },
      bio: 'وصيف المجموعة الأولى ويمتلك هجوماً نارياً بقيادة الهداف كريم نادر، مع مرونة تكتيكية كبيرة في التحولات.',
      achievements: [
        { title: 'وصيف دوري الجيزة', year: '2025', color: 'rgba(148,203,37,0.16)', iconColor: '#94CB25' },
        { title: 'أفضل روح رياضية', year: '2024', color: 'rgba(56,189,248,0.16)', iconColor: '#38BDF8' }
      ],
      formation: {
        gk: [{ num: 1, name: 'مصطفى علي' }],
        def: [{ num: 2, name: 'رامي حسن' }, { num: 4, name: 'أحمد سعيد' }],
        mid: [{ num: 6, name: 'يوسف جمال' }, { num: 8, name: 'مازن هاني' }, { num: 10, name: 'زياد فؤاد' }],
        fwd: [{ num: 9, name: 'كريم نادر' }]
      },
      management: [
        { name: 'أحمد سليمان', role: 'مدير الكرة' },
        { name: 'سامح فكري', role: 'المدير الفني' },
        { name: 'عمرو شحاتة', role: 'مدرب الأحمال' }
      ]
    },
    {
      id: 'talkha',
      name: 'أبطال طلخا',
      enName: 'Talkha Champions',
      crest: 'talkha',
      group: 'group2',
      groupLabel: 'المجموعة الثانية',
      rankLabel: 'الأول',
      points: 25,
      founded: '2018',
      city: 'الدقهلية',
      country: 'مصر',
      stadium: 'ملعب طلخا سبورتس',
      capacity: '٣,٠٠٠ متفرج',
      surface: 'نجيل صناعي',
      playersCount: 11,
      marketValue: '$23,000',
      growth: '+14.2%',
      president: { name: 'ك. وليد سعد', role: 'رئيس النادي' },
      bio: 'زعيم الدلتا ومتصدر المجموعة الثانية بفلسفة استحواذ سريعة، يشتهر بلياقة لاعبيه العالية طوال المباراة.',
      achievements: [
        { title: 'كأس الدلتا', year: '2025', color: 'rgba(250,204,21,0.16)', iconColor: '#FACC15' },
        { title: 'درع المجموعات', year: '2024', color: 'rgba(148,203,37,0.16)', iconColor: '#94CB25' }
      ],
      formation: {
        gk: [{ num: 1, name: 'عمرو فتحي' }],
        def: [{ num: 4, name: 'محمد شوقي' }, { num: 5, name: 'أنس رأفت' }],
        mid: [{ num: 6, name: 'إياد صلاح' }, { num: 8, name: 'نادر جمال' }, { num: 14, name: 'مروان طه' }],
        fwd: [{ num: 7, name: 'عمر طارق' }]
      },
      management: [
        { name: 'وليد سعد', role: 'المشرف العام' },
        { name: 'أحمد صبري', role: 'المدير الفني' },
        { name: 'شريف حمدي', role: 'المدرب العام' }
      ]
    },
    {
      id: 'santa',
      name: 'صقور السنطة',
      enName: 'Al Santa Falcons',
      crest: 'santa',
      group: 'group2',
      groupLabel: 'المجموعة الثانية',
      rankLabel: 'الثاني',
      points: 22,
      founded: '2021',
      city: 'الغربية',
      country: 'مصر',
      stadium: 'ملعب السنطة',
      capacity: '١,٨٠٠ متفرج',
      surface: 'نجيل صناعي',
      playersCount: 10,
      marketValue: '$18,500',
      growth: '+7.4%',
      president: { name: 'أ. عمرو الشريف', role: 'رئيس النادي' },
      bio: 'فريق قوي من محافظة الغربية ينافس بقوة على صدارة المجموعة الثانية بفضل صلابته الدفاعية ومرتداته السريعة.',
      achievements: [
        { title: 'أفضل فريق صاعد', year: '2025', color: 'rgba(59,130,246,0.16)', iconColor: '#60A5FA' }
      ],
      formation: {
        gk: [{ num: 1, name: 'حسن علاء' }],
        def: [{ num: 4, name: 'يوسف علاء' }, { num: 3, name: 'مصطفى زكي' }],
        mid: [{ num: 6, name: 'خالد ربيع' }, { num: 8, name: 'أحمد فؤاد' }, { num: 10, name: 'علي نبيل' }],
        fwd: [{ num: 9, name: 'وليد سامح' }]
      },
      management: [
        { name: 'عمرو الشريف', role: 'المشرف الإداري' },
        { name: 'مصطفى بدر', role: 'المدير الفني' }
      ]
    },
    {
      id: 'nile',
      name: 'نادي النيل',
      enName: 'Nile FC',
      crest: 'nile',
      group: 'group1',
      groupLabel: 'المجموعة الأولى',
      rankLabel: 'الثالث',
      points: 20,
      founded: '2020',
      city: 'القاهرة',
      country: 'مصر',
      stadium: 'ملعب القاهرة',
      capacity: '٣,٢٠٠ متفرج',
      surface: 'نجيل هجين',
      playersCount: 11,
      marketValue: '$19,800',
      growth: '+8.1%',
      president: { name: 'م. أشرف كامل', role: 'رئيس النادي' },
      bio: 'فريق عاصمي منظم يضم نخبة من أبرز المواهب في القاهرة ويتميز بنظافة الشباك والتوازن بين الدفاع والهجوم.',
      achievements: [
        { title: 'أفضل حارس مرمى', year: '2025', color: 'rgba(56,189,248,0.16)', iconColor: '#38BDF8' }
      ],
      formation: {
        gk: [{ num: 1, name: 'مصطفى شريف' }],
        def: [{ num: 2, name: 'أكرم تامر' }, { num: 5, name: 'هيثم وائل' }],
        mid: [{ num: 6, name: 'فارس أشرف' }, { num: 8, name: 'نور الدين' }, { num: 10, name: 'أحمد يحيى' }],
        fwd: [{ num: 9, name: 'شادي محسن' }]
      },
      management: [
        { name: 'أشرف كامل', role: 'مدير الفريق' },
        { name: 'تامر عزت', role: 'المدير الفني' }
      ]
    },
    {
      id: 'degla',
      name: 'وادي دجلة',
      enName: 'Wadi Degla',
      crest: 'degla',
      group: 'group2',
      groupLabel: 'المجموعة الثانية',
      rankLabel: 'الرابع',
      points: 14,
      founded: '2021',
      city: 'سوهاج',
      country: 'مصر',
      stadium: 'ملعب النيل بسوهاج',
      capacity: '٢,٢٠٠ متفرج',
      surface: 'نجيل صناعي',
      playersCount: 11,
      marketValue: '$17,200',
      growth: '+6.3%',
      president: { name: 'د. حازم السيد', role: 'رئيس النادي' },
      bio: 'يمثل صعيد مصر في الدوري ويضم هداف البطولة الحالي زياد صالح وسط مجموعة شابة من المواهب المميزة.',
      achievements: [
        { title: 'هداف الدوري الحالي', year: '2026', color: 'rgba(148,203,37,0.16)', iconColor: '#94CB25' }
      ],
      formation: {
        gk: [{ num: 1, name: 'إبراهيم طه' }],
        def: [{ num: 4, name: 'مازن صبحي' }, { num: 5, name: 'علاء حمدان' }],
        mid: [{ num: 6, name: 'زياد صالح' }, { num: 8, name: 'محمود رزق' }, { num: 10, name: 'كريم حمد' }],
        fwd: [{ num: 9, name: 'عبدالرحمن علي' }]
      },
      management: [
        { name: 'حازم السيد', role: 'رئيس البعثة' },
        { name: 'باسم عبدالمنعم', role: 'المدير الفني' }
      ]
    }
  ],

  players: [
    {
      id: 'ziad-saleh',
      name: 'زياد صالح',
      clubId: 'degla',
      club: 'وادي دجلة',
      position: 'وسط',
      posCode: 'CAM',
      posTitle: 'صانع ألعاب',
      posClass: 'cat-blue',
      city: 'سوهاج',
      country: 'مصر',
      age: '٢٤ سنة',
      height: '179 سم',
      shirtNum: '10',
      ovr: 89,
      marketValue: '$12,000',
      rating: '8.9',
      goals: 16,
      assists: 9,
      matches: 10,
      foot: 'اليمنى',
      heroImg: 'playerP1',
      cardImg: 'playerP1',
      bio: 'صانع ألعاب متكامل يجمع بين الرؤية الدقيقة والإنهاء القوي، ويتصدر حالياً جدول هدافي دوري FOOT7.',
      videoTitle: 'أجمل أهداف الجولة — زياد صالح',
      videoSub: 'وادي دجلة • دوري FOOT7',
      previousClubs: [
        { period: '2024 - 2026', club: 'وادي دجلة', en: 'Wadi Degla', crest: 'degla' },
        { period: '2022 - 2024', club: 'أسيوط يونايتد', en: 'Assiut United', crest: 'assiut' }
      ],
      skills: { speed: 91, shooting: 90, dribbling: 93, passing: 89, fitness: 88 }
    },
    {
      id: 'karim-nader',
      name: 'كريم نادر',
      clubId: 'kerdasa',
      club: 'أبطال كرداسة',
      position: 'هجوم',
      posCode: 'ST',
      posTitle: 'مهاجم صريح',
      posClass: 'cat-lime',
      city: 'الجيزة',
      country: 'مصر',
      age: '٢١ سنة',
      height: '182 سم',
      shirtNum: '9',
      ovr: 88,
      marketValue: '$10,000',
      rating: '8.7',
      goals: 14,
      assists: 5,
      matches: 10,
      foot: 'اليمنى',
      heroImg: 'playerP2',
      cardImg: 'playerP2',
      bio: 'مهاجم صريح سريع في التحرك داخل منطقة الجزاء، سجل ٣ هاتريك هذا الموسم.',
      videoTitle: 'هاتريك في شباك فرسان شبرا — كريم نادر',
      videoSub: 'أبطال كرداسة • دوري FOOT7',
      previousClubs: [
        { period: '2023 - 2026', club: 'أبطال كرداسة', en: 'Kerdasa Heroes', crest: 'kerdasa' },
        { period: '2021 - 2023', club: 'زعماء إمبابة', en: 'Imbaba Leaders', crest: 'imbaba' }
      ],
      skills: { speed: 92, shooting: 89, dribbling: 86, passing: 78, fitness: 90 }
    },
    {
      id: 'ahmed-hassan',
      name: 'أحمد حسن',
      clubId: 'agamy',
      club: 'إتحاد العجمي',
      position: 'وسط',
      posCode: 'CM',
      posTitle: 'محور ارتكاز',
      posClass: 'cat-blue',
      city: 'الإسكندرية',
      country: 'مصر',
      age: '٢٢ سنة',
      height: '177 سم',
      shirtNum: '8',
      ovr: 87,
      marketValue: '$9,500',
      rating: '8.6',
      goals: 11,
      assists: 12,
      matches: 10,
      foot: 'اليسرى',
      heroImg: 'playerP3',
      cardImg: 'playerP3',
      bio: 'محور ارتكاز وصانع اللعب الأول في صفوف متصدر المجموعة الأولى، يمتاز بالتمريرات الحاسمة.',
      videoTitle: 'تمريرات حاسمة وأهداف — أحمد حسن',
      videoSub: 'إتحاد العجمي • دوري FOOT7',
      previousClubs: [
        { period: '2023 - 2026', club: 'إتحاد العجمي', en: 'Al Agamy Union', crest: 'agamy' },
        { period: '2020 - 2023', club: 'شباب سموحة', en: 'Smouha Youth', crest: 'smouha' }
      ],
      skills: { speed: 85, shooting: 84, dribbling: 88, passing: 94, fitness: 91 }
    },
    {
      id: 'omar-tarek',
      name: 'عمر طارق',
      clubId: 'talkha',
      club: 'أبطال طلخا',
      position: 'هجوم',
      posCode: 'RW',
      posTitle: 'جناح أيمن',
      posClass: 'cat-lime',
      city: 'الدقهلية',
      country: 'مصر',
      age: '٢٠ سنة',
      height: '176 سم',
      shirtNum: '7',
      ovr: 86,
      marketValue: '$8,500',
      rating: '8.4',
      goals: 9,
      assists: 8,
      matches: 10,
      foot: 'اليمنى',
      heroImg: 'playerP4',
      cardImg: 'playerP4',
      bio: 'جناح ومهاجم متحرك يربك دفاعات الخصوم بالسرعة والاختراق من الأطراف.',
      videoTitle: 'مهارات ومراوغات — عمر طارق',
      videoSub: 'أبطال طلخا • دوري FOOT7',
      previousClubs: [
        { period: '2024 - 2026', club: 'أبطال طلخا', en: 'Talkha Champions', crest: 'talkha' },
        { period: '2022 - 2024', club: 'صقور السنطة', en: 'Al Santa Falcons', crest: 'santa' }
      ],
      skills: { speed: 94, shooting: 83, dribbling: 91, passing: 82, fitness: 89 }
    },
    {
      id: 'rami-nabil',
      name: 'رامي نبيل',
      clubId: 'agamy',
      club: 'إتحاد العجمي',
      position: 'هجوم',
      posCode: 'CF',
      posTitle: 'مهاجم هداف',
      posClass: 'cat-lime',
      city: 'الإسكندرية',
      country: 'مصر',
      age: '٢٣ سنة',
      height: '181 سم',
      shirtNum: '11',
      ovr: 85,
      marketValue: '$8,000',
      rating: '8.3',
      goals: 8,
      assists: 6,
      matches: 9,
      foot: 'اليمنى',
      heroImg: 'playerP1',
      cardImg: 'playerP1',
      bio: 'مهاجم قناص يتميز بالتسديد المباشر من لمسة واحدة والتمركز المثالي أمام المرمى.',
      videoTitle: 'هدف الحسم في القمة — رامي نبيل',
      videoSub: 'إتحاد العجمي • دوري FOOT7',
      previousClubs: [
        { period: '2023 - 2026', club: 'إتحاد العجمي', en: 'Al Agamy Union', crest: 'agamy' }
      ],
      skills: { speed: 88, shooting: 87, dribbling: 82, passing: 79, fitness: 86 }
    },
    {
      id: 'youssef-alaa',
      name: 'يوسف علاء',
      clubId: 'santa',
      club: 'صقور السنطة',
      position: 'دفاع',
      posCode: 'CB',
      posTitle: 'قلب دفاع',
      posClass: 'cat-purple',
      city: 'الغربية',
      country: 'مصر',
      age: '٢٥ سنة',
      height: '185 سم',
      shirtNum: '4',
      ovr: 84,
      marketValue: '$7,200',
      rating: '8.2',
      goals: 4,
      assists: 5,
      matches: 10,
      foot: 'اليمنى',
      heroImg: 'playerP2',
      cardImg: 'playerP2',
      bio: 'قائد خط الدفاع في صقور السنطة؛ يجيد بناء الهجمة من الخلف والتسديد من الكرات الثابتة.',
      videoTitle: 'أبرز التدخلات الدفاعية — يوسف علاء',
      videoSub: 'صقور السنطة • دوري FOOT7',
      previousClubs: [
        { period: '2023 - 2026', club: 'صقور السنطة', en: 'Al Santa Falcons', crest: 'santa' },
        { period: '2020 - 2023', club: 'أبطال طلخا', en: 'Talkha Champions', crest: 'talkha' }
      ],
      skills: { speed: 80, shooting: 76, dribbling: 74, passing: 85, fitness: 92 }
    },
    {
      id: 'mostafa-sherif',
      name: 'مصطفى شريف',
      clubId: 'nile',
      club: 'نادي النيل',
      position: 'حارس',
      posCode: 'GK',
      posTitle: 'حارس مرمى',
      posClass: 'cat-amber',
      city: 'القاهرة',
      country: 'مصر',
      age: '٢٤ سنة',
      height: '188 سم',
      shirtNum: '1',
      ovr: 86,
      marketValue: '$7,800',
      rating: '8.5',
      goals: 0,
      assists: 2,
      matches: 10,
      foot: 'اليمنى',
      heroImg: 'playerP4',
      cardImg: 'playerP4',
      bio: 'حارس مرمى متألق، حافظ على نظافة شباكه في ٦ مباريات وتصدى لـ ٣ ركلات ترجيح.',
      videoTitle: 'أفضل التصديات — مصطفى شريف',
      videoSub: 'نادي النيل • دوري FOOT7',
      previousClubs: [
        { period: '2022 - 2026', club: 'نادي النيل', en: 'Nile FC', crest: 'nile' },
        { period: '2019 - 2022', club: 'نسور المعادي', en: 'Maadi Eagles', crest: 'maadi' }
      ],
      skills: { speed: 78, shooting: 64, dribbling: 70, passing: 83, fitness: 90 }
    },
    {
      id: 'seif-el-din',
      name: 'سيف الدين',
      clubId: 'nile',
      club: 'نادي النيل',
      position: 'دفاع',
      posCode: 'LB',
      posTitle: 'مدافع أيسر',
      posClass: 'cat-purple',
      city: 'القاهرة',
      country: 'مصر',
      age: '٢٢ سنة',
      height: '180 سم',
      shirtNum: '5',
      ovr: 83,
      marketValue: '$6,500',
      rating: '8.0',
      goals: 3,
      assists: 4,
      matches: 10,
      foot: 'اليسرى',
      heroImg: 'playerP3',
      cardImg: 'playerP3',
      bio: 'مدافع أيسر يتميز بالسرعة في التغطية العكسية ودقة التمرير الطولي.',
      videoTitle: 'ملخص الأداء — سيف الدين',
      videoSub: 'نادي النيل • دوري FOOT7',
      previousClubs: [
        { period: '2023 - 2026', club: 'نادي النيل', en: 'Nile FC', crest: 'nile' }
      ],
      skills: { speed: 86, shooting: 72, dribbling: 81, passing: 84, fitness: 87 }
    }
  ],

  homeMatchesStrip: [
    {
      id: 'm-live-1',
      live: true,
      group: 'المجموعة الأولى',
      home: 'إتحاد العجمي',
      away: 'أبطال كرداسة',
      homeCrest: 'agamy',
      awayCrest: 'kerdasa',
      scoreText: '3 : 4',
      time: 'مباشر الآن • الشوط الثاني',
      statusBadge: 'مباشر',
      stadium: 'ملعب العجمي'
    },
    {
      id: 'm-up-1',
      live: false,
      group: 'المجموعة الثانية',
      home: 'أبطال طلخا',
      away: 'صقور السنطة',
      homeCrest: 'talkha',
      awayCrest: 'santa',
      scoreText: 'VS',
      time: 'اليوم • ٨:٠٠ م',
      statusBadge: 'قادمة',
      stadium: 'ملعب طلخا سبورتس'
    },
    {
      id: 'm-fin-1',
      live: false,
      group: 'المجموعة الأولى',
      home: 'نادي النيل',
      away: 'فرسان شبرا',
      homeCrest: 'nile',
      awayCrest: 'shubra',
      scoreText: '2 - 5',
      time: 'نهاية المباراة',
      statusBadge: 'انتهت',
      stadium: 'ملعب القاهرة'
    }
  ],

  news: [
    {
      id: 'n1',
      urgent: true,
      badge: 'مميز',
      clubId: 'agamy',
      clubName: 'إتحاد العجمي',
      clubCrest: 'agamy',
      category: 'دوري المحافظات',
      catClass: 'cat-lime',
      title: 'مواجهة نارية في صدارة المجموعة الأولى: إتحاد العجمي يتقدم ٤-٣ على أبطال كرداسة',
      excerpt: 'مباراة مثيرة شهدت ٧ أهداف على ملعب العجمي وسط تألق هجومي كبير من الفريقين.',
      fullBody: 'شهدت قمة الجولة العاشرة من دوري FOOT7 مواجهة مفتوحة بين إتحاد العجمي وأبطال كرداسة، انتهت بتفوق إتحاد العجمي بنتيجة ٤-٣ بفضل ثنائية رامي نبيل وصناعة أحمد حسن.',
      tag: '#FOOT7_League',
      views: '٩.٢ ألف',
      time: 'منذ ١٥ دقيقة',
      imgKey: 'newsPitch'
    },
    {
      id: 'n2',
      urgent: false,
      badge: 'أرقام الموسم',
      clubId: 'degla',
      clubName: 'وادي دجلة',
      clubCrest: 'degla',
      category: 'ترتيب الهدافين',
      catClass: 'cat-blue',
      title: 'زياد صالح ينفرد بصدارة هدافي الدوري برصيد ١٦ هدفاً في ١٠ جولات',
      excerpt: 'واصل نجم وادي دجلة تألقه اللافت متفوقاً بفارق هدفين عن أقرب ملاحقيه.',
      fullBody: 'يواصل زياد صالح تقديم موسم استثنائي بعدما سجل ١٦ هدفاً وصنع ٩ أهداف خلال ١٠ مباريات فقط، ليصبح اللاعب الأعلى تقييماً في المسابقة حتى الآن بتقييم 8.9 من 10.',
      tag: '#هداف_الدوري',
      views: '٧.٤ ألف',
      time: 'منذ ٣ ساعات',
      imgKey: 'playerRed'
    },
    {
      id: 'n3',
      urgent: false,
      badge: 'نتائج الجولة',
      clubId: 'talkha',
      clubName: 'أبطال طلخا',
      clubCrest: 'talkha',
      category: 'المجموعة الثانية',
      catClass: 'cat-purple',
      title: 'أبطال طلخا يحسم ديربي الدلتا بخماسية نظيفة ويعزز صدارة المجموعة الثانية',
      excerpt: 'رفع أبطال طلخا رصيده إلى ٢٥ نقطة بعد أداء جماعي مميز وحسم اللقاء مبكراً.',
      fullBody: 'فرض فريق أبطال طلخا سيطرته الكاملة على مجريات اللقاء وأنهى المباراة بفوز كبير ٥-٠ ليبتعد في صدارة المجموعة الثانية بفارق ثلاث نقاط عن صقور السنطة.',
      tag: '#أبطال_طلخا',
      views: '٥.٨ ألف',
      time: 'منذ ٦ ساعات',
      imgKey: 'newsAction'
    }
  ],

  standings: {
    group1: [
      { rank: 1, clubId: 'agamy', name: 'إتحاد العجمي', crest: 'agamy', played: 10, won: 9, gd: '+18', points: 27, zone: 'qualify' },
      { rank: 2, clubId: 'kerdasa', name: 'أبطال كرداسة', crest: 'kerdasa', played: 10, won: 7, gd: '+11', points: 23, zone: 'qualify' },
      { rank: 3, clubId: 'nile', name: 'نادي النيل', crest: 'nile', played: 10, won: 6, gd: '+7', points: 20, zone: 'playoff' },
      { rank: 4, clubId: null, name: 'نسور المعادي', crest: 'maadi', played: 10, won: 5, gd: '+2', points: 16, zone: 'playoff' },
      { rank: 5, clubId: null, name: 'فرسان شبرا', crest: 'shubra', played: 10, won: 3, gd: '-6', points: 10, zone: 'out' },
      { rank: 6, clubId: null, name: 'زعماء إمبابة', crest: 'imbaba', played: 10, won: 1, gd: '-14', points: 5, zone: 'out' }
    ],
    group2: [
      { rank: 1, clubId: 'talkha', name: 'أبطال طلخا', crest: 'talkha', played: 10, won: 8, gd: '+15', points: 25, zone: 'qualify' },
      { rank: 2, clubId: 'santa', name: 'صقور السنطة', crest: 'santa', played: 10, won: 7, gd: '+10', points: 22, zone: 'qualify' },
      { rank: 3, clubId: null, name: 'شباب سموحة', crest: 'smouha', played: 10, won: 6, gd: '+6', points: 19, zone: 'playoff' },
      { rank: 4, clubId: 'degla', name: 'وادي دجلة', crest: 'degla', played: 10, won: 4, gd: '+1', points: 14, zone: 'playoff' },
      { rank: 5, clubId: null, name: 'نجوم الدقي', crest: 'dokki', played: 10, won: 2, gd: '-8', points: 8, zone: 'out' },
      { rank: 6, clubId: null, name: 'أسيوط يونايتد', crest: 'assiut', played: 10, won: 1, gd: '-16', points: 4, zone: 'out' }
    ]
  },

  matchesByDay: {
    'اليوم': {
      live: {
        id: 'm-live-1',
        home: 'إتحاد العجمي',
        homeCrest: 'agamy',
        away: 'أبطال كرداسة',
        awayCrest: 'kerdasa',
        scoreHome: 4,
        scoreAway: 3,
        minute: 'الشوط الثاني • ق 68',
        stadium: 'ملعب العجمي',
        scorers: [
          "رامي نبيل 8'، 54' (إتحاد العجمي)",
          "أحمد حسن 19' (إتحاد العجمي)",
          "كريم نادر 14'، 47' (أبطال كرداسة)",
          "مازن هاني 61' (أبطال كرداسة)"
        ],
        stats: [
          { label: 'الاستحواذ', home: '54%', away: '46%' },
          { label: 'التسديدات على المرمى', home: '13', away: '10' },
          { label: 'الركنيات', home: '5', away: '4' },
          { label: 'الأخطاء', home: '4', away: '6' }
        ]
      },
      upcoming: [
        {
          id: 'm-up-1',
          home: 'أبطال طلخا',
          homeCrest: 'talkha',
          away: 'صقور السنطة',
          awayCrest: 'santa',
          time: '20:00',
          note: 'ملعب طلخا سبورتس',
          scorers: ['المجموعة الثانية — قمة الصدارة'],
          stats: [
            { label: 'الترتيب', home: '#1', away: '#2' },
            { label: 'النقاط', home: '25', away: '22' }
          ]
        }
      ],
      finished: [
        {
          id: 'm-fin-1',
          home: 'نادي النيل',
          homeCrest: 'nile',
          away: 'فرسان شبرا',
          awayCrest: 'shubra',
          scoreHome: 5,
          scoreAway: 2,
          stadium: 'ملعب القاهرة',
          scorers: ["شادي محسن 6'، 22'، 71'", "أحمد يحيى 15'، 57'"],
          stats: [
            { label: 'الاستحواذ', home: '61%', away: '39%' },
            { label: 'التسديدات', home: '16', away: '7' }
          ]
        },
        {
          id: 'm-fin-2',
          home: 'وادي دجلة',
          homeCrest: 'degla',
          away: 'أسيوط يونايتد',
          awayCrest: 'assiut',
          scoreHome: 4,
          scoreAway: 4,
          stadium: 'ملعب النيل بسوهاج',
          scorers: ["زياد صالح 11'، 29'، 77'", "عبدالرحمن علي 45'"],
          stats: [
            { label: 'الاستحواذ', home: '52%', away: '48%' },
            { label: 'التسديدات', home: '14', away: '12' }
          ]
        }
      ]
    },
    'غدا': {
      live: null,
      upcoming: [
        {
          id: 'm-tm-1',
          home: 'نادي النيل',
          homeCrest: 'nile',
          away: 'نسور المعادي',
          awayCrest: 'maadi',
          time: '19:30',
          note: 'ملعب القاهرة',
          scorers: ['قمة الجولة — المجموعة الأولى'],
          stats: [{ label: 'النقاط', home: '20', away: '16' }]
        },
        {
          id: 'm-tm-2',
          home: 'شباب سموحة',
          homeCrest: 'smouha',
          away: 'نجوم الدقي',
          awayCrest: 'dokki',
          time: '21:00',
          note: 'ملعب سموحة',
          scorers: ['المجموعة الثانية'],
          stats: [{ label: 'النقاط', home: '19', away: '8' }]
        }
      ],
      finished: []
    },
    'الخميس': {
      live: null,
      upcoming: [
        {
          id: 'm-th-1',
          home: 'زعماء إمبابة',
          homeCrest: 'imbaba',
          away: 'إتحاد العجمي',
          awayCrest: 'agamy',
          time: '20:00',
          note: 'الجولة الحادية عشرة',
          scorers: ['المجموعة الأولى'],
          stats: [{ label: 'النقاط', home: '5', away: '27' }]
        }
      ],
      finished: []
    },
    'الجمعة': {
      live: null,
      upcoming: [
        {
          id: 'm-fr-1',
          home: 'أبطال كرداسة',
          homeCrest: 'kerdasa',
          away: 'نادي النيل',
          awayCrest: 'nile',
          time: '20:30',
          note: 'مواجهة الوصافة',
          scorers: ['المجموعة الأولى'],
          stats: [{ label: 'النقاط', home: '23', away: '20' }]
        }
      ],
      finished: []
    }
  }
};
