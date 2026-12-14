// FOOT7 League — Dark Mode League Showcase

(function () {
  const DATA = window.FOOT7_DATA;

  const state = {
    screen: 'splash',
    history: [],
    selectedClubId: 'agamy',
    selectedPlayerId: 'ziad-saleh',
    clubSearch: '',
    clubGroupFilter: 'all',
    playerSearch: '',
    playerPosFilter: 'الكل',
    leagueGroup: 'group1',
    leagueSubTab: 'overview', // 'overview' | 'scorers'
    matchDay: 'اليوم',
    galleryIndex: 0,
    clubGalleryIndex: 0,
    fanProfile: {
      loggedIn: false,
      name: '',
      phone: '',
      favClubId: 'agamy'
    },
    modal: null, // null | 'news' | 'match' | 'video'
    modalPayload: null
  };

  const appEl = document.getElementById('app');
  const modalRoot = document.getElementById('modal-root');
  const statusbarEl = document.getElementById('ios-statusbar');
  const jumperEl = document.getElementById('screen-jumper');
  const btnRestart = document.getElementById('btn-restart');

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getClub(id) {
    return DATA.clubs.find((c) => c.id === id) || DATA.clubs[0];
  }

  function getPlayer(id) {
    return DATA.players.find((p) => p.id === id) || DATA.players[0];
  }

  function navigate(screen, opts = {}) {
    if (opts.push !== false && state.screen !== screen) {
      state.history.push(state.screen);
    }
    if (opts.clubId) {
      state.selectedClubId = opts.clubId;
      state.clubGalleryIndex = 0;
    }
    if (opts.playerId) {
      state.selectedPlayerId = opts.playerId;
      state.galleryIndex = 0;
    }
    state.screen = screen;
    state.modal = opts.modal || null;
    state.modalPayload = opts.modalPayload || null;
    render();
    appEl.scrollTop = 0;
  }

  function goBack(fallback = 'home') {
    const prev = state.history.pop();
    state.screen = prev || fallback;
    state.modal = null;
    render();
    appEl.scrollTop = 0;
  }

  function openModal(type, payload = null) {
    state.modal = type;
    state.modalPayload = payload;
    renderModal();
  }

  function closeModal() {
    state.modal = null;
    state.modalPayload = null;
    renderModal();
  }

  const icons = {
    soccerBall(size = 17) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
        <circle cx="12" cy="12" r="9.5"/>
        <polygon points="12,7 16,10 14.5,14.8 9.5,14.8 8,10" stroke-width="1.5"/>
        <path d="M12 2.5V7M21.2 9.5L16 10M18 19.5L14.5 14.8M6 19.5L9.5 14.8M2.8 9.5L8 10" stroke-width="1.4"/>
      </svg>`;
    },
    check(size = 9) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
    },
    chevronLeft(size = 16) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`;
    },
    chevronRight(size = 16) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`;
    },
    arrowLeft(size = 14) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`;
    },
    search(size = 16) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
    },
    close(size = 15) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
    },
    shield(size = 18) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
    },
    home(size = 18) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`;
    },
    trophy(size = 18) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`;
    },
    users(size = 18) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
    },
    user(size = 18) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
    },
    calendar(size = 18) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;
    },
    pin(size = 12) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`;
    },
    stats(size = 17) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`;
    },
    trendUp(size = 16) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>`;
    },
    play(size = 15) {
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
    }
  };

  function verifiedBadgeHtml(size = 14) {
    return `<span class="verified-dot" style="width:${size}px;height:${size}px;">${icons.check(Math.max(8, size - 5))}</span>`;
  }

  function topBarHtml({ showBack = false, backTarget = 'back', isMatches = false }) {
    const startSlot = showBack
      ? `<button type="button" class="circle-icon-btn" data-back="${backTarget}" aria-label="رجوع">${icons.chevronRight(17)}</button>`
      : `<span></span>`;

    const endSlot = `<button type="button" class="header-matches-btn ${isMatches ? 'active' : ''}" data-go="matches" aria-label="المباريات" title="المباريات">
      ${icons.calendar(16)}
      <span class="header-live-dot" aria-hidden="true"></span>
    </button>`;

    return `
      <header class="top-bar">
        <div class="top-bar-slot">${startSlot}</div>
        <div class="top-bar-center">
          <div class="foot7-brand-img-wrap">
            <img src="${DATA.assets.logoMarkDark}" alt="FOOT7 League" class="foot7-mark-img" />
          </div>
        </div>
        <div class="top-bar-slot">${endSlot}</div>
      </header>
    `;
  }

  function bottomNavHtml(activeTab) {
    const items = [
      { key: 'home', label: 'الرئيسية', icon: icons.home(18) },
      { key: 'league', label: 'الدوري', icon: icons.trophy(18) },
      { key: 'clubs', label: 'الأندية', icon: icons.shield(18) },
      { key: 'players', label: 'اللاعبون', icon: icons.users(18) },
      { key: 'account', label: 'الحساب', icon: icons.user(18) }
    ];
    return `
      <div class="bottom-nav-wrap">
        <nav class="bottom-nav" aria-label="التنقل الرئيسي">
          ${items
            .map(
              (t) => `
            <button type="button" class="nav-item ${activeTab === t.key ? 'active' : ''}" data-nav="${t.key}">
              ${t.icon}
              <span>${t.label}</span>
            </button>`
            )
            .join('')}
        </nav>
      </div>
    `;
  }

  function imgWithFallback(src, alt, className = '') {
    return `<img src="${src}" alt="${escapeHtml(alt)}" class="${className}" onerror="this.style.display='none'" />`;
  }

  // 1. Splash
  function renderSplash() {
    return `
      <section class="screen splash-screen" id="splash-tap" role="button" tabindex="0" aria-label="اضغط للبدء">
        <div class="splash-watermark" aria-hidden="true">7</div>
        <div class="splash-logo-wrap">
          <img src="${DATA.assets.logoFullDark}" alt="FOOT7 League" class="foot7-full-img" />
        </div>
        <div class="splash-tap-hint">اضغط في أي مكان للدخول</div>
      </section>
    `;
  }

  // 2. Onboarding
  function renderOnboarding(step) {
    const slides = {
      onb1: {
        img: DATA.assets.onb1,
        pos: 'center 26%',
        t1: 'تابع الدوري',
        t2: 'لحظة بلحظة',
        desc: 'استعرض جدول الترتيب، نتائج المباريات المباشرة، ومواعيد المواجهات في مكان واحد.',
        cta: 'التالي',
        next: 'onb2',
        dots: 0,
        skip: true
      },
      onb2: {
        img: DATA.assets.onb2,
        pos: 'center 34%',
        t1: 'الأندية والنجوم',
        t2: 'في مكان واحد',
        desc: 'تعرّف على تشكيلات الفرق، بطاقات النجوم، وقائمة الهدافين وصناع اللعب في كل جولة.',
        cta: 'التالي',
        next: 'onb3',
        dots: 1,
        skip: true
      },
      onb3: {
        img: DATA.assets.onb3,
        pos: 'center 10%',
        t1: 'بيانات وإحصائيات',
        t2: 'شاملة ومحدّثة',
        desc: 'منصة عرض متكاملة لأخبار FOOT7 League، القيم السوقية، واللقطات المصوّرة.',
        cta: 'ابدأ الآن',
        next: 'home',
        dots: 2,
        skip: false
      }
    };
    const s = slides[step];
    return `
      <section class="screen onboarding-screen">
        <div class="onboarding-hero">
          <img src="${s.img}" alt="${escapeHtml(s.t1)}" class="onboarding-hero-img" style="object-position: ${s.pos};" onerror="this.style.display='none'" />
          <div class="onboarding-curve"></div>
        </div>
        <div class="onboarding-body">
          <div class="onboarding-wm-ball">${icons.soccerBall(110)}</div>
          <div>
            <h1 class="onboarding-title">${s.t1}<span>${s.t2}</span></h1>
            <p class="onboarding-desc">${s.desc}</p>
            <div class="onboarding-dots">
              ${[0, 1, 2].map((i) => `<span class="onboarding-dot ${i === s.dots ? 'active' : ''}"></span>`).join('')}
            </div>
          </div>
          <div class="onboarding-actions">
            <button type="button" class="btn-lime-pill" data-go="${s.next}">
              <span>${s.cta}</span>
              ${icons.chevronLeft(18)}
            </button>
            ${s.skip ? `<button type="button" class="btn-skip" data-go="home">تخطي</button>` : ''}
          </div>
        </div>
      </section>
    `;
  }

  // 3. Home Feed
  function renderHome() {
    return `
      <section class="screen">
        ${topBarHtml({ showBack: false })}

        <div class="section-head">
          <h3><span class="section-accent-bar"></span>مباريات الجولات</h3>
          <button type="button" class="link-all" data-go="matches">عرض الكل ${icons.chevronLeft(13)}</button>
        </div>

        <div class="matches-strip">
          ${DATA.homeMatchesStrip.map((m) => `
            <div class="compact-match-card" data-open-match="${m.id}">
              <div class="compact-match-top">
                <span>${m.group}</span>
                ${m.live ? `<span class="live-pill-mini">مباشر</span>` : ''}
              </div>
              <div class="compact-match-row">
                <div class="compact-match-team">
                  ${DATA.crestSvg(m.homeCrest, 32)}
                  <span>${m.home}</span>
                </div>
                <span class="compact-match-score">${m.scoreText}</span>
                <div class="compact-match-team">
                  ${DATA.crestSvg(m.awayCrest, 32)}
                  <span>${m.away}</span>
                </div>
              </div>
              <div class="compact-match-foot">
                <span class="status-lime">${m.time}</span>
                <span style="color:var(--text-muted);">${m.stadium}</span>
              </div>
            </div>`).join('')}
        </div>

        <div class="section-head">
          <h3><span class="section-accent-bar"></span>آخر الأخبار</h3>
          <button type="button" class="link-all" data-go="league">الترتيب ${icons.chevronLeft(13)}</button>
        </div>

        <div class="feed-list">
          ${DATA.news.map((n) => `
            <article class="feed-card" data-open-news="${n.id}">
              <div class="feed-header">
                <div class="feed-author">
                  <div class="feed-avatar">${DATA.crestSvg(n.clubCrest, 22)}</div>
                  <div class="feed-author-meta">
                    <h4>${n.clubName} ${verifiedBadgeHtml(13)}</h4>
                    <span>${n.time}</span>
                  </div>
                </div>
                <span class="feed-badge">${n.badge}</span>
              </div>
              <div class="feed-copy">
                <p>${n.title}</p>
                <span class="feed-tag">${n.tag}</span>
              </div>
              <div class="feed-media">${imgWithFallback(DATA.assets[n.imgKey] || DATA.assets.newsPitch, n.title)}</div>
              <div class="feed-footer">
                <span>👁️ ${n.views}</span>
                <span class="read-more-tag">التفاصيل ${icons.chevronLeft(12)}</span>
              </div>
            </article>`).join('')}
        </div>

        ${bottomNavHtml('home')}
      </section>
    `;
  }

  // 4. League Page
  function renderLeague() {
    const rows = DATA.standings[state.leagueGroup] || DATA.standings.group1;
    const topScorers = [...DATA.players].sort((a, b) => b.goals - a.goals).slice(0, 5);
    const topAssists = [...DATA.players].sort((a, b) => b.assists - a.assists).slice(0, 4);
    const st = DATA.leagueStats;

    let bodyHtml = '';
    if (state.leagueSubTab === 'scorers') {
      bodyHtml = `
        <div class="section-head">
          <h3><span class="section-accent-bar"></span>هدافين الدوري</h3>
          <button type="button" class="link-all" data-league-tab="overview">العودة للجدول ${icons.chevronLeft(13)}</button>
        </div>
        <div class="clubs-list">
          ${topScorers.map((p, i) => `
            <div class="club-row-card" data-open-player="${p.id}">
              <div class="club-row-main">
                <span class="rank-badge-num ${i === 0 ? 'first' : ''}" style="position:static;">${i + 1}</span>
                <div class="person-avatar-44">${imgWithFallback(DATA.assets[p.cardImg], p.name)}</div>
                <div class="club-row-info">
                  <h4>${p.name} ${verifiedBadgeHtml(13)}</h4>
                  <div class="club-row-meta">${p.club} • ${p.position}</div>
                </div>
              </div>
              <div class="club-row-value">
                <div>
                  <strong style="direction:rtl;">${p.goals} هدف</strong>
                  <small>${p.assists} تمريرة</small>
                </div>
                ${icons.chevronLeft(15)}
              </div>
            </div>`).join('')}
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="section-head">
          <h3><span class="section-accent-bar"></span>المجموعات</h3>
        </div>
        <div class="groups-strip">
          ${DATA.leagueGroups.map((g) => `
            <button type="button" class="group-tile ${state.leagueGroup === g.id ? 'active' : ''}" data-group="${g.id}">
              <div>
                <strong>${g.title}</strong>
                <span>${g.teamsCount}</span>
              </div>
              <span class="group-tile-icon">${icons.users(18)}</span>
            </button>`).join('')}
        </div>

        <div class="section-head">
          <h3><span class="section-accent-bar"></span>جدول الترتيب</h3>
        </div>
        <div class="standings-card">
          <table class="standings-table">
            <thead>
              <tr>
                <th>#</th>
                <th>النادي</th>
                <th>لعب</th>
                <th>فوز</th>
                <th>+/-</th>
                <th>النقاط</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map((r) => `
                <tr class="zone-${r.zone} ${r.clubId ? 'standings-row-btn' : ''}" ${r.clubId ? `data-open-club="${r.clubId}"` : ''}>
                  <td>${r.rank}</td>
                  <td>
                    <div class="team-cell">
                      ${DATA.crestSvg(r.crest, 22)}
                      <span>${r.name}</span>
                    </div>
                  </td>
                  <td>${r.played}</td>
                  <td>${r.won}</td>
                  <td><span class="${r.gd.startsWith('-') ? 'gd-neg' : 'gd-pos'}" dir="ltr" style="display:inline-block;">${r.gd}</span></td>
                  <td style="color: var(--lime-neon); font-weight: 900;">${r.points}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>

        <div class="legend-row">
          <span class="legend-item"><span class="dot-lime"></span>تأهل مباشر</span>
          <span class="legend-item"><span class="dot-emerald"></span>ملحق التأهل</span>
          <span class="legend-item"><span class="dot-red"></span>خارج المنافسة</span>
        </div>

        <div class="section-head">
          <h3><span class="section-accent-bar"></span>نتائج المباريات</h3>
          <button type="button" class="link-all" data-go="matches">عرض الكل ${icons.chevronLeft(13)}</button>
        </div>
        <div class="matches-strip">
          ${DATA.homeMatchesStrip.map((m) => `
            <div class="compact-match-card" data-open-match="${m.id}">
              <div class="compact-match-top">
                <span>${m.group}</span>
                <span class="status-lime">${m.statusBadge}</span>
              </div>
              <div class="compact-match-row">
                <div class="compact-match-team">${DATA.crestSvg(m.homeCrest, 28)}<span>${m.home}</span></div>
                <span class="compact-match-score">${m.scoreText}</span>
                <div class="compact-match-team">${DATA.crestSvg(m.awayCrest, 28)}<span>${m.away}</span></div>
              </div>
            </div>`).join('')}
        </div>

        <div class="section-head">
          <h3><span class="section-accent-bar"></span>الإحصائيات</h3>
        </div>
        <div class="league-stats-4">
          <div class="league-stat-tile">
            <div class="stat-icon-circle">${icons.soccerBall(17)}</div>
            <strong>${st.totalGoals}</strong>
            <span>إجمالي الأهداف</span>
          </div>
          <div class="league-stat-tile">
            <div class="stat-icon-circle">${icons.stats(17)}</div>
            <strong>${st.avgGoals}</strong>
            <span>متوسط الأهداف</span>
          </div>
          <div class="league-stat-tile">
            <div class="stat-icon-circle">${icons.shield(17)}</div>
            <strong>${st.cleanSheets}</strong>
            <span>شباك نظيفة</span>
          </div>
          <div class="league-stat-tile">
            <div class="stat-icon-circle">${icons.trophy(16)}</div>
            <strong>${st.totalCards}</strong>
            <div class="cards-breakdown">
              <span><i class="card-chip-y"></i>${st.yellowCards}</span>
              <span><i class="card-chip-r"></i>${st.redCards}</span>
            </div>
          </div>
        </div>

        <div class="section-head">
          <h3><span class="section-accent-bar"></span>هدافين الدوري</h3>
          <button type="button" class="link-all" data-league-tab="scorers">عرض الكل ${icons.chevronLeft(13)}</button>
        </div>
        <div class="rank-strip">
          ${topScorers.slice(0, 4).map((p, idx) => `
            <button type="button" class="rank-portrait-card" data-open-player="${p.id}">
              <span class="rank-badge-num ${idx === 0 ? 'first' : ''}">${idx + 1}</span>
              <div class="rank-avatar-box">${imgWithFallback(DATA.assets[p.cardImg], p.name)}</div>
              <h4>${p.name}</h4>
              <small>${p.club}</small>
              <strong>${p.goals}</strong>
              <span>هدف</span>
            </button>`).join('')}
        </div>

        <div class="section-head">
          <h3><span class="section-accent-bar"></span>صناعة اللعب</h3>
          <button type="button" class="link-all" data-go="players">عرض الكل ${icons.chevronLeft(13)}</button>
        </div>
        <div class="rank-strip">
          ${topAssists.map((p, idx) => `
            <button type="button" class="rank-portrait-card" data-open-player="${p.id}">
              <span class="rank-badge-num ${idx === 0 ? 'first' : ''}">${idx + 1}</span>
              <div class="rank-avatar-box">${imgWithFallback(DATA.assets[p.cardImg], p.name)}</div>
              <h4>${p.name}</h4>
              <small>${p.club}</small>
              <strong>${p.assists}</strong>
              <span>تمريرة حاسمة</span>
            </button>`).join('')}
        </div>
      `;
    }

    return `
      <section class="screen">
        ${topBarHtml({ showBack: true, backTarget: 'home' })}
        ${bodyHtml}
        ${bottomNavHtml('league')}
      </section>
    `;
  }

  // 5. Matches Screen
  function renderMatches() {
    const days = ['اليوم', 'غدا', 'الخميس', 'الجمعة'];
    const dayData = DATA.matchesByDay[state.matchDay] || DATA.matchesByDay['اليوم'];

    return `
      <section class="screen">
        ${topBarHtml({ showBack: true, backTarget: 'back', isMatches: true })}

        <div class="underline-tabs cols-2">
          <button type="button" class="underline-tab" data-go="league">${icons.trophy(15)} <span>جدول الدوري</span></button>
          <button type="button" class="underline-tab active" data-go="matches">${icons.calendar(15)} <span>المباريات</span></button>
        </div>

        <div class="pills-strip" style="padding-top: 10px;">
          ${days.map((d) => `
            <button type="button" class="filter-pill ${state.matchDay === d ? 'active' : ''}" data-match-day="${d}">${d}</button>`).join('')}
        </div>

        ${dayData.live ? `
          <div class="section-head"><h3><span class="section-accent-bar"></span>مباراة مباشرة</h3><span class="live-pill-mini">مباشر</span></div>
          <div class="live-card">
            <div class="score-row">
              <div class="score-team">${DATA.crestSvg(dayData.live.homeCrest, 40)}<span>${dayData.live.home}</span></div>
              <div class="score-center">
                <strong>${dayData.live.scoreAway} : ${dayData.live.scoreHome}</strong>
                <small>${dayData.live.minute}</small>
              </div>
              <div class="score-team">${DATA.crestSvg(dayData.live.awayCrest, 40)}<span>${dayData.live.away}</span></div>
            </div>
            <button type="button" class="btn-match-details" data-open-match="${dayData.live.id}">
              <span>تفاصيل المباراة والإحصائيات</span>
              ${icons.arrowLeft(14)}
            </button>
          </div>` : ''}

        ${dayData.upcoming.length ? `
          <div class="matches-group-label">المباريات القادمة</div>
          ${dayData.upcoming.map((m) => `
            <div class="match-row-card" data-open-match="${m.id}">
              <div class="score-row">
                <div class="score-team">${DATA.crestSvg(m.homeCrest, 34)}<span>${m.home}</span></div>
                <div class="score-center"><strong style="font-size:18px;color:var(--lime-neon);">${m.time}</strong><small style="color:var(--text-muted);">${m.note}</small></div>
                <div class="score-team">${DATA.crestSvg(m.awayCrest, 34)}<span>${m.away}</span></div>
              </div>
            </div>`).join('')}` : ''}

        ${dayData.finished.length ? `
          <div class="matches-group-label">نتائج المباريات</div>
          ${dayData.finished.map((m) => `
            <div class="match-row-card" data-open-match="${m.id}">
              <div class="score-row">
                <div class="score-team">${DATA.crestSvg(m.homeCrest, 32)}<span>${m.home}</span></div>
                <div class="score-center"><strong style="font-size:18px;">${m.scoreAway} - ${m.scoreHome}</strong><small>نهاية المباراة</small></div>
                <div class="score-team">${DATA.crestSvg(m.awayCrest, 32)}<span>${m.away}</span></div>
              </div>
            </div>`).join('')}` : ''}

        ${bottomNavHtml('matches')}
      </section>
    `;
  }

  // 6. Clubs Directory
  function clubsListHtml() {
    const q = state.clubSearch.trim().toLowerCase();
    const filtered = DATA.clubs.filter((c) => {
      const matchText = !q || c.name.toLowerCase().includes(q) || c.city.toLowerCase().includes(q);
      const matchGroup = state.clubGroupFilter === 'all' || c.group === state.clubGroupFilter;
      return matchText && matchGroup;
    });
    if (!filtered.length) {
      return `<div style="text-align:center;padding:38px 16px;color:var(--text-secondary);font-size:13px;">لا توجد أندية مطابقة للبحث</div>`;
    }
    return filtered.map((c) => `
      <div class="club-row-card" data-open-club="${c.id}">
        <div class="club-row-main">
          <div class="club-crest-box">
            ${DATA.crestSvg(c.crest, 54)}
            <span class="club-crest-check">${icons.check(10)}</span>
          </div>
          <div class="club-row-info">
            <h4>${c.name} ${verifiedBadgeHtml(13)}</h4>
            <div class="club-row-meta">
              <span style="color:var(--lime-neon);display:inline-flex;">${icons.pin(11)}</span>
              <span>${c.city}</span>
              <span>|</span>
              <span>🇪🇬 ${c.country}</span>
            </div>
            <div class="club-row-sub">تأسس عام ${c.founded}</div>
          </div>
        </div>
        <div class="club-row-value">
          <div>
            <small>القيمة السوقية</small>
            <strong>${c.marketValue}</strong>
            <div class="club-growth">${c.growth} ↗</div>
          </div>
          <span style="color:var(--text-muted);">${icons.chevronLeft(15)}</span>
        </div>
      </div>`).join('');
  }

  function renderClubs() {
    return `
      <section class="screen">
        ${topBarHtml({ showBack: true, backTarget: 'home' })}

        <div class="search-wrap">
          <div class="search-box">
            <span class="field-icon">${icons.search(16)}</span>
            <input id="club-search-input" type="text" value="${escapeHtml(state.clubSearch)}" placeholder="ابحث عن نادي..." />
            <button type="button" class="search-clear-btn" id="clear-club-search" aria-label="مسح البحث">${icons.close(14)}</button>
          </div>
        </div>

        <div class="pills-strip">
          <button type="button" class="filter-pill ${state.clubGroupFilter === 'all' ? 'active' : ''}" data-club-group="all">الكل (${DATA.clubs.length})</button>
          <button type="button" class="filter-pill ${state.clubGroupFilter === 'group1' ? 'active' : ''}" data-club-group="group1">المجموعة الأولى</button>
          <button type="button" class="filter-pill ${state.clubGroupFilter === 'group2' ? 'active' : ''}" data-club-group="group2">المجموعة الثانية</button>
        </div>

        <div class="section-head" style="padding-top: 4px;">
          <h3><span class="section-accent-bar"></span>الأندية <span style="color:var(--lime-neon);font-size:12px;">(${DATA.clubs.length})</span></h3>
        </div>

        <div id="clubs-list" class="clubs-list">
          ${clubsListHtml()}
        </div>

        ${bottomNavHtml('clubs')}
      </section>
    `;
  }

  // 7. Club Profile
  function renderClubProfile(activeSubTab) {
    const club = getClub(state.selectedClubId);
    const clubPlayers = DATA.players.filter((p) => p.clubId === club.id);
    const existingNames = new Set(clubPlayers.map((p) => p.name));
    const rosterRows = [
      ...club.formation.gk.map((m) => ({ ...m, pos: 'حارس مرمى' })),
      ...club.formation.def.map((m) => ({ ...m, pos: 'دفاع' })),
      ...club.formation.mid.map((m) => ({ ...m, pos: 'وسط' })),
      ...club.formation.fwd.map((m) => ({ ...m, pos: 'هجوم' }))
    ].filter((m) => !existingNames.has(m.name));

    const clubAlbumImgs = [
      DATA.assets.heroPitch,
      DATA.assets.newsPitch,
      DATA.assets.newsAction,
      DATA.assets.onb1
    ];
    const activeAlbumImg = clubAlbumImgs[state.clubGalleryIndex % clubAlbumImgs.length];

    let tabContent = '';
    if (activeSubTab === 'about') {
      tabContent = `
        <div class="about-card">
          <h3>نبذة عن النادي</h3>
          <p>${club.bio}</p>
        </div>

        <div class="section-head"><h3><span class="section-accent-bar"></span>رئيس النادي</h3></div>
        <div class="president-card">
          <div class="person-avatar-44">${imgWithFallback(DATA.assets.userAvatar, club.president.name)}</div>
          <div>
            <h4>${club.president.name}</h4>
            <span>${club.president.role}</span>
          </div>
        </div>

        <div class="section-head"><h3><span class="section-accent-bar"></span>الملعب</h3></div>
        <div class="stadium-split-card">
          <div class="stadium-meta-col">
            <h4>${club.stadium}</h4>
            <div class="stadium-meta-line"><span>السعة</span><strong>${club.capacity}</strong></div>
            <div class="stadium-meta-line"><span>الأرضية</span><strong>${club.surface}</strong></div>
            <div class="stadium-meta-line"><span>الموقع</span><strong>${club.city}، ${club.country}</strong></div>
          </div>
          <div class="stadium-img-col">${imgWithFallback(DATA.assets.heroPitch, club.stadium)}</div>
        </div>

        <div class="section-head"><h3><span class="section-accent-bar"></span>ألبوم صور النادي</h3></div>
        <div class="gallery-thumbs">
          ${clubAlbumImgs.map((src, idx) => `
            <button type="button" class="gallery-thumb ${idx === state.clubGalleryIndex ? 'active' : ''}" data-club-gallery-idx="${idx}">
              ${imgWithFallback(src, club.name)}
            </button>`).join('')}
        </div>
        <div class="gallery-preview">${imgWithFallback(activeAlbumImg, club.name)}</div>

        <div class="section-head"><h3><span class="section-accent-bar"></span>فيديو النادي</h3></div>
        <div class="video-banner" data-play-video="club">
          ${imgWithFallback(DATA.assets.newsAction, club.name)}
          <div class="video-banner-overlay">
            <span class="play-circle">${icons.play(16)}</span>
            <span class="video-banner-caption">أهداف ولقطات ${club.name}</span>
          </div>
        </div>
      `;
    } else if (activeSubTab === 'players') {
      const totalSquad = clubPlayers.length + rosterRows.length;
      tabContent = `
        <div class="section-head">
          <h3><span class="section-accent-bar"></span>لاعبو ${club.name} (${totalSquad})</h3>
        </div>
        <div class="clubs-list">
          ${clubPlayers.map((p) => `
            <div class="club-row-card" data-open-player="${p.id}">
              <div class="club-row-main">
                <div class="person-avatar-44">${imgWithFallback(DATA.assets[p.cardImg] || DATA.assets.playerRed, p.name)}</div>
                <div class="club-row-info">
                  <h4>${p.name} ${verifiedBadgeHtml(13)}</h4>
                  <div class="club-row-meta">${p.posTitle} • قميص ${p.shirtNum}</div>
                </div>
              </div>
              <div class="club-row-value">
                <div>
                  <strong style="direction:rtl;">${p.goals} هدف</strong>
                  <small>${p.marketValue}</small>
                </div>
                <span style="color:var(--text-muted);">${icons.chevronLeft(15)}</span>
              </div>
            </div>`).join('')}
          ${rosterRows.map((m) => `
            <div class="club-row-card" style="cursor:default;">
              <div class="club-row-main">
                <div class="squad-shirt-badge">${m.num}</div>
                <div class="club-row-info">
                  <h4>${escapeHtml(m.name)}</h4>
                  <div class="club-row-meta">${club.name}</div>
                </div>
              </div>
              <span class="squad-pos-chip">${m.pos}</span>
            </div>`).join('')}
        </div>
      `;
    } else {
      tabContent = `
        <div class="section-head"><h3><span class="section-accent-bar"></span>مجلس الإدارة والجهاز الفني</h3></div>
        <div class="board-strip">
          ${club.management.map((m) => `
            <div class="board-mini-card">
              <div class="board-mini-img">${imgWithFallback(DATA.assets.userAvatar, m.name)}</div>
              <h5>${m.name}</h5>
              <span>${m.role}</span>
            </div>`).join('')}
        </div>

        <div class="section-head"><h3><span class="section-accent-bar"></span>الإنجازات</h3></div>
        <div class="clubs-list">
          ${club.achievements.map((a) => `
            <div class="club-row-card" style="cursor:default;">
              <div class="club-row-main">
                <div class="stat-icon-circle" style="background:${a.color};color:${a.iconColor};width:40px;height:40px;">${icons.trophy(19)}</div>
                <div class="club-row-info">
                  <h4>${a.title}</h4>
                  <div class="club-row-meta">موسم ${a.year}</div>
                </div>
              </div>
            </div>`).join('')}
        </div>
      `;
    }

    return `
      <section class="screen">
        ${topBarHtml({ showBack: true, backTarget: 'clubs' })}

        <div class="club-hero-banner">
          <div class="club-hero-top">
            <div class="club-hero-crest">${DATA.crestSvg(club.crest, 52)}</div>
            <div class="club-hero-titles">
              <h1>${club.name} ${verifiedBadgeHtml(15)}</h1>
              <div class="club-hero-en">${club.enName} • ${club.groupLabel}</div>
              <div class="club-meta-3">
                <div class="club-meta-pill"><span>المحافظة</span><strong>${club.city}</strong></div>
                <div class="club-meta-pill"><span>التأسيس</span><strong>${club.founded}</strong></div>
                <div class="club-meta-pill"><span>الترتيب</span><strong>${club.rankLabel} (${club.points} ن)</strong></div>
              </div>
            </div>
          </div>
          <div class="club-value-banner">
            <div class="club-value-left">
              <div class="club-value-icon">${icons.trendUp(18)}</div>
              <div>
                <strong>${club.marketValue}</strong>
                <span>القيمة السوقية للنادي</span>
              </div>
            </div>
            <span class="feed-badge">${club.growth}</span>
          </div>
        </div>

        <div class="underline-tabs">
          <button type="button" class="underline-tab ${activeSubTab === 'about' ? 'active' : ''}" data-go="club-about">نظرة عامة</button>
          <button type="button" class="underline-tab ${activeSubTab === 'players' ? 'active' : ''}" data-go="club-players">قائمة الفريق</button>
          <button type="button" class="underline-tab ${activeSubTab === 'mgmt' ? 'active' : ''}" data-go="club-mgmt">الإدارة والإنجازات</button>
        </div>

        ${tabContent}

        ${bottomNavHtml('clubs')}
      </section>
    `;
  }

  function verifiedShieldSvg(size = 20) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">
      <path d="M12 2L20 5.2V11.6C20 16.8 16.5 20.6 12 22C7.5 20.6 4 16.8 4 11.6V5.2L12 2Z" fill="#22C55E"/>
      <polyline points="8.5 12.2 10.9 14.6 15.8 9.6" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }

  // Player Grid Card (Neon Dark Studio Card)
  function futCardHtml(p) {
    return `
      <div class="fut-player-card" data-open-player="${p.id}">
        <div class="pro-card-media">
          ${imgWithFallback(DATA.assets[p.cardImg] || DATA.assets.playerP1, p.name)}
          <span class="pro-card-shirt">${p.shirtNum}</span>
        </div>
        <div class="pro-card-body">
          <div class="pro-card-row1">
            <h4 class="pro-card-name">${p.name}</h4>
            <span class="pro-shield-badge">${verifiedShieldSvg(20)}</span>
          </div>
          <div class="pro-card-row2">
            <div class="pro-card-meta">
              ${p.city}
              <span>${p.posTitle}</span>
            </div>
            <span class="pro-pos-pill">${p.posCode}</span>
          </div>
          <div class="pro-card-row3">
            <strong class="pro-card-price">${p.marketValue}</strong>
            <span class="pro-ovr-ring">${p.ovr}</span>
          </div>
        </div>
      </div>
    `;
  }

  // 8. Players Directory
  function playersGridHtml() {
    const q = state.playerSearch.trim().toLowerCase();
    const filtered = DATA.players.filter((p) => {
      const matchText = !q || p.name.toLowerCase().includes(q) || p.club.toLowerCase().includes(q) || p.city.toLowerCase().includes(q);
      const matchPos = state.playerPosFilter === 'الكل' || p.position === state.playerPosFilter;
      return matchText && matchPos;
    });
    if (!filtered.length) {
      return `<div style="grid-column:span 2;text-align:center;padding:38px 12px;color:var(--text-secondary);">لا يوجد لاعبون مطابقون للبحث</div>`;
    }
    return filtered.map((p) => futCardHtml(p)).join('');
  }

  function renderPlayers() {
    const positions = ['الكل', 'حارس', 'دفاع', 'وسط', 'هجوم'];
    return `
      <section class="screen has-spotlight">
        ${topBarHtml({ showBack: true, backTarget: 'home' })}

        <div class="search-wrap">
          <div class="search-box">
            <span class="field-icon">${icons.search(16)}</span>
            <input id="player-search-input" type="text" value="${escapeHtml(state.playerSearch)}" placeholder="ابحث عن لاعب..." />
            <button type="button" class="search-clear-btn" id="clear-player-search" aria-label="مسح البحث">${icons.close(14)}</button>
          </div>
        </div>

        <div class="pills-strip">
          ${positions.map((pos) => `
            <button type="button" class="filter-pill ${state.playerPosFilter === pos ? 'active' : ''}" data-player-pos="${pos}">${pos}</button>`).join('')}
        </div>

        <div id="players-grid" class="fut-grid-2">
          ${playersGridHtml()}
        </div>

        ${bottomNavHtml('players')}
      </section>
    `;
  }

  function egyptFlagSvg(size = 24) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">
      <clipPath id="eg-flag"><circle cx="12" cy="12" r="10"/></clipPath>
      <g clip-path="url(#eg-flag)">
        <rect x="2" y="2" width="20" height="6.7" fill="#CE1126"/>
        <rect x="2" y="8.7" width="20" height="6.6" fill="#FFFFFF"/>
        <rect x="2" y="15.3" width="20" height="6.7" fill="#000000"/>
        <path d="M12 10L13.2 12L12 14L10.8 12L12 10Z" fill="#C09300"/>
      </g>
      <circle cx="12" cy="12" r="10" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
    </svg>`;
  }

  function pitchStatIcon(size = 18) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><line x1="12" y1="5" x2="12" y2="19"/><circle cx="12" cy="12" r="2.5"/><path d="M3 9h2.5v6H3M21 9h-2.5v6H21"/></svg>`;
  }

  function bootStatIcon(size = 18) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15h14.5a2 2 0 0 0 1.8-2.8l-1-2a2 2 0 0 0-1.8-1.2H14l-2.5-3.5H7.5L6 10l-2 1.5V15Z"/><path d="M5.5 18v-2M9.5 18v-2M13.5 18v-2M17.5 18v-2"/></svg>`;
  }

  function starStatIcon(size = 18) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 14.9 8.8 21.3 9.7 16.6 14.2 17.7 20.6 12 17.6 6.3 20.6 7.4 14.2 2.7 9.7 9.1 8.8 12 3"/></svg>`;
  }

  // 9. Player Profile
  function renderPlayerDetail() {
    const p = getPlayer(state.selectedPlayerId);
    const galleryImgs = [DATA.assets.newsAction, DATA.assets.newsPitch, DATA.assets.playerRed, DATA.assets.heroPitch];
    const activeImg = galleryImgs[state.galleryIndex % galleryImgs.length];
    const skillRows = [
      { label: 'السرعة', val: p.skills.speed },
      { label: 'التسديد', val: p.skills.shooting },
      { label: 'المراوغة', val: p.skills.dribbling },
      { label: 'التمرير', val: p.skills.passing },
      { label: 'اللياقة', val: p.skills.fitness }
    ];

    return `
      <section class="screen">
        ${topBarHtml({ showBack: true, backTarget: 'back' })}

        <div class="player-profile-hero">
          <div class="player-ring-avatar">
            ${imgWithFallback(DATA.assets[p.heroImg] || DATA.assets.playerP1, p.name)}
          </div>
          <div class="player-hero-text">
            <h1>${p.name} ${verifiedBadgeHtml(16)}</h1>
            <div class="player-hero-sub">${p.posTitle} | ${p.club}</div>
            <div class="market-gold-badge">
              <strong>${p.marketValue}</strong>
              <span>القيمة السوقية</span>
            </div>
            <div class="verified-player-line">
              <span style="color:var(--lime-neon);display:inline-flex;">${icons.shield(13)}</span>
              <span>لاعب معتمد</span>
            </div>
          </div>
        </div>

        <div class="info-grid-2">
          <div class="info-item-cell"><div class="info-icon-mini">${icons.calendar(14)}</div><div><small>العمر</small><strong>${p.age}</strong></div></div>
          <div class="info-item-cell"><div class="info-icon-mini">${icons.stats(14)}</div><div><small>الطول</small><strong>${p.height}</strong></div></div>
          <div class="info-item-cell"><div class="info-icon-mini flag-round">${egyptFlagSvg(24)}</div><div><small>البلد</small><strong>${p.country}</strong></div></div>
          <div class="info-item-cell"><div class="info-icon-mini">${icons.pin(14)}</div><div><small>المحافظة</small><strong>${p.city}</strong></div></div>
          <div class="info-item-cell"><div class="info-icon-mini">${pitchStatIcon(14)}</div><div><small>المركز</small><strong>${p.posTitle}</strong></div></div>
          <div class="info-item-cell"><div class="info-icon-mini">${icons.soccerBall(14)}</div><div><small>القدم</small><strong>${p.foot}</strong></div></div>
        </div>

        <div class="player-stats-4">
          <div class="stat-mini-box"><span class="stat-mini-icon">${pitchStatIcon(18)}</span><small>المباريات</small><strong>${p.matches}</strong></div>
          <div class="stat-mini-box"><span class="stat-mini-icon">${icons.soccerBall(18)}</span><small>الأهداف</small><strong>${p.goals}</strong></div>
          <div class="stat-mini-box"><span class="stat-mini-icon">${bootStatIcon(18)}</span><small>صناعة</small><strong>${p.assists}</strong></div>
          <div class="stat-mini-box"><span class="stat-mini-icon">${starStatIcon(18)}</span><small>التقييم</small><strong>${p.rating}</strong></div>
        </div>

        <div class="section-head"><h3><span class="section-accent-bar"></span>الأندية السابقة</h3></div>
        <div class="timeline-card">
          ${p.previousClubs.map((pc) => `
            <div class="timeline-row">
              <div class="timeline-club-side">
                ${DATA.crestSvg(pc.crest, 28)}
                <div>
                  <strong>${pc.club}</strong>
                  <small>${pc.en}</small>
                </div>
              </div>
              <div class="timeline-period">
                <span>${pc.period}</span>
                <span class="timeline-dot"></span>
              </div>
            </div>`).join('')}
        </div>

        <div class="section-head"><h3><span class="section-accent-bar"></span>مهارات اللاعب</h3></div>
        <div class="skills-card">
          ${skillRows.map((s) => `
            <div class="skill-bar-row">
              <span class="skill-bar-label">${s.label}</span>
              <div class="skill-bar-track"><div class="skill-bar-fill" style="width:${s.val}%;"></div></div>
              <span class="skill-bar-num">${s.val}</span>
            </div>`).join('')}
        </div>

        <div class="section-head"><h3><span class="section-accent-bar"></span>معرض الصور</h3></div>
        <div class="gallery-thumbs">
          ${galleryImgs.map((src, idx) => `
            <button type="button" class="gallery-thumb ${idx === state.galleryIndex ? 'active' : ''}" data-gallery-idx="${idx}">
              ${imgWithFallback(src, p.name)}
            </button>`).join('')}
        </div>
        <div class="gallery-preview">${imgWithFallback(activeImg, p.name)}</div>

        <div class="section-head"><h3><span class="section-accent-bar"></span>فيديو مهارات اللاعب</h3></div>
        <div class="video-banner" data-play-video="player">
          ${imgWithFallback(DATA.assets.newsAction, p.videoTitle)}
          <div class="video-banner-overlay">
            <span class="play-circle">${icons.play(16)}</span>
            <span class="video-banner-caption">${p.videoTitle}</span>
          </div>
        </div>

        ${bottomNavHtml('players')}
      </section>
    `;
  }

  // 10. Simple Fan Account Screen
  function renderAccount() {
    const fan = state.fanProfile;
    const favClub = getClub(fan.favClubId);

    if (!fan.loggedIn) {
      return `
        <section class="screen">
          ${topBarHtml({ showBack: false })}
          <div class="fan-wrap">
            <div class="fan-card">
              <div class="fan-header-center">
                <div class="fan-avatar-badge">${icons.user(28)}</div>
                <h2>حساب المشجع</h2>
                <p>سجّل دخولك بخطوة بسيطة لمتابعة فريقك</p>
              </div>

              <div class="fan-field">
                <label for="fan-name-input">الاسم</label>
                <input id="fan-name-input" class="fan-input" type="text" value="${escapeHtml(fan.name)}" placeholder="أدخل اسمك" />
              </div>

              <div class="fan-field">
                <label for="fan-phone-input">رقم الموبايل</label>
                <input id="fan-phone-input" class="fan-input" type="tel" dir="ltr" style="text-align:right;" value="${escapeHtml(fan.phone)}" placeholder="010xxxxxxxx" />
              </div>

              <div class="fan-field">
                <label>ناديك المفضل</label>
                <div class="fan-club-pills">
                  ${DATA.clubs.map((c) => `
                    <button type="button" class="filter-pill ${fan.favClubId === c.id ? 'active' : ''}" data-fan-club="${c.id}">
                      ${c.name}
                    </button>`).join('')}
                </div>
              </div>

              <button type="button" id="btn-fan-submit" class="btn-lime-pill">
                <span>تسجيل دخول مشجع</span>
                ${icons.chevronLeft(17)}
              </button>
            </div>
          </div>
          ${bottomNavHtml('account')}
        </section>
      `;
    }

    return `
      <section class="screen">
        ${topBarHtml({ showBack: false })}
        <div class="fan-wrap">
          <div class="fan-card">
            <div class="fan-header-center">
              <div class="fan-avatar-img">${imgWithFallback(DATA.assets.userAvatar, fan.name)}</div>
              <h2>${escapeHtml(fan.name)} ${verifiedBadgeHtml(14)}</h2>
              <span class="fan-role-pill">مشجع • Fan</span>
              <p dir="ltr">${escapeHtml(fan.phone)}</p>
            </div>
          </div>

          <div class="section-head" style="padding: 4px 2px;">
            <h3><span class="section-accent-bar"></span>فريقي المفضل</h3>
          </div>

          <div class="club-row-card" data-open-club="${favClub.id}">
            <div class="club-row-main">
              <div class="club-crest-box" style="width:48px;height:48px;">${DATA.crestSvg(favClub.crest, 32)}</div>
              <div class="club-row-info">
                <h4>${favClub.name} ${verifiedBadgeHtml(12)}</h4>
                <div class="club-row-meta">${favClub.city} • ${favClub.groupLabel}</div>
              </div>
            </div>
            <span style="color:var(--lime-neon);font-size:12px;font-weight:900;">${favClub.points} ن</span>
          </div>

          <button type="button" id="btn-fan-logout" class="btn-fan-logout">تسجيل الخروج</button>
        </div>
        ${bottomNavHtml('account')}
      </section>
    `;
  }

  function findMatchById(id) {
    for (const dayKey of Object.keys(DATA.matchesByDay)) {
      const d = DATA.matchesByDay[dayKey];
      if (d.live && d.live.id === id) return { type: 'live', data: d.live };
      const up = (d.upcoming || []).find((m) => m.id === id);
      if (up) return { type: 'upcoming', data: up };
      const fin = (d.finished || []).find((m) => m.id === id);
      if (fin) return { type: 'finished', data: fin };
    }
    return { type: 'live', data: DATA.matchesByDay['اليوم'].live };
  }

  function renderModal() {
    if (!state.modal) {
      modalRoot.innerHTML = '';
      return;
    }

    let inner = '';
    if (state.modal === 'news') {
      const n = DATA.news.find((item) => item.id === state.modalPayload) || DATA.news[0];
      const imgSrc = DATA.assets[n.imgKey] || DATA.assets.newsPitch;
      inner = `
        <div style="border-radius:14px;overflow:hidden;height:156px;margin-bottom:12px;">${imgWithFallback(imgSrc, n.title)}</div>
        <span class="feed-badge">${n.badge}</span>
        <h3 style="font-size:15.5px;font-weight:900;line-height:1.5;margin:10px 0 8px;color:#fff;">${n.title}</h3>
        <p style="font-size:12.5px;line-height:1.8;color:var(--text-secondary);margin-bottom:14px;">${n.fullBody}</p>
        <button type="button" class="btn-sheet-close" data-close-modal="1">إغلاق</button>
      `;
    } else if (state.modal === 'match') {
      const found = findMatchById(state.modalPayload);
      const m = found.data;
      const centerVal =
        found.type === 'live'
          ? `<strong>${m.scoreAway} : ${m.scoreHome}</strong><small>${m.minute}</small>`
          : found.type === 'finished'
          ? `<strong>${m.scoreAway} - ${m.scoreHome}</strong><small>نهاية المباراة</small>`
          : `<strong style="color:var(--lime-neon);">${m.time}</strong><small>${m.note}</small>`;

      inner = `
        <h3 style="font-size:15px;font-weight:900;text-align:center;margin-bottom:14px;">تفاصيل المباراة</h3>
        <div class="score-row" style="margin-bottom:14px;">
          <div class="score-team">${DATA.crestSvg(m.homeCrest, 38)}<span>${m.home}</span></div>
          <div class="score-center">${centerVal}</div>
          <div class="score-team">${DATA.crestSvg(m.awayCrest, 38)}<span>${m.away}</span></div>
        </div>
        ${m.scorers && m.scorers.length ? `
          <div style="background:var(--bg-surface-2);border:1px solid var(--border-subtle);border-radius:14px;padding:10px 12px;margin-bottom:10px;">
            <div style="font-size:11px;font-weight:800;color:var(--lime-neon);margin-bottom:6px;">أحداث وأهداف اللقاء</div>
            ${m.scorers.map((s) => `<div style="font-size:11.5px;color:#e5e7eb;line-height:1.6;">• ${escapeHtml(s)}</div>`).join('')}
          </div>` : ''}
        ${m.stats && m.stats.length ? `
          <div style="background:var(--bg-surface-2);border:1px solid var(--border-subtle);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:8px;margin-bottom:14px;">
            ${m.stats.map((st) => `
              <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;">
                <span style="color:#fff;">${st.home}</span>
                <span style="color:var(--text-secondary);">${st.label}</span>
                <span style="color:#fff;">${st.away}</span>
              </div>`).join('')}
          </div>` : ''}
        <button type="button" class="btn-sheet-close" data-close-modal="1">إغلاق</button>
      `;
    } else if (state.modal === 'video') {
      const p = getPlayer(state.selectedPlayerId);
      const c = getClub(state.selectedClubId);
      const isClub = state.modalPayload === 'club';
      inner = `
        <h3 style="font-size:15px;font-weight:900;margin-bottom:10px;">${isClub ? `أهداف ولقطات ${c.name}` : p.videoTitle}</h3>
        <div style="background:#060806;border:1px solid var(--lime-border);border-radius:16px;height:176px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;gap:10px;margin-bottom:14px;">
          <div class="play-circle">${icons.play(20)}</div>
          <span style="font-size:11.5px;color:var(--text-secondary);">${isClub ? c.groupLabel : p.videoSub}</span>
        </div>
        <button type="button" class="btn-sheet-close" data-close-modal="1">إغلاق</button>
      `;
    }

    modalRoot.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="bottom-sheet" role="dialog" aria-modal="true">
          <div class="sheet-handle"></div>
          ${inner}
        </div>
      </div>
    `;
  }

  function syncChrome() {
    const isSplash = state.screen === 'splash';
    statusbarEl.classList.toggle('hidden', isSplash);
    if (jumperEl) jumperEl.value = state.screen;
  }

  function render() {
    let html = '';
    switch (state.screen) {
      case 'splash': html = renderSplash(); break;
      case 'onb1':
      case 'onb2':
      case 'onb3': html = renderOnboarding(state.screen); break;
      case 'home': html = renderHome(); break;
      case 'league': html = renderLeague(); break;
      case 'matches': html = renderMatches(); break;
      case 'clubs': html = renderClubs(); break;
      case 'club-about': html = renderClubProfile('about'); break;
      case 'club-players': html = renderClubProfile('players'); break;
      case 'club-mgmt': html = renderClubProfile('mgmt'); break;
      case 'players': html = renderPlayers(); break;
      case 'player-detail': html = renderPlayerDetail(); break;
      case 'account': html = renderAccount(); break;
      default: html = renderHome();
    }

    appEl.innerHTML = html;
    syncChrome();
    renderModal();
  }

  appEl.addEventListener('click', (e) => {
    if (e.target.closest('#splash-tap')) { navigate('onb1'); return; }

    const goBtn = e.target.closest('[data-go]');
    if (goBtn) { navigate(goBtn.dataset.go); return; }

    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) { navigate(navBtn.dataset.nav); return; }

    const backBtn = e.target.closest('[data-back]');
    if (backBtn) {
      const target = backBtn.dataset.back;
      if (target === 'back') goBack('home');
      else navigate(target, { push: false });
      return;
    }

    const openClub = e.target.closest('[data-open-club]');
    if (openClub) { navigate('club-about', { clubId: openClub.dataset.openClub }); return; }

    const openPlayer = e.target.closest('[data-open-player]');
    if (openPlayer) { navigate('player-detail', { playerId: openPlayer.dataset.openPlayer }); return; }

    const clubGroupBtn = e.target.closest('[data-club-group]');
    if (clubGroupBtn) { state.clubGroupFilter = clubGroupBtn.dataset.clubGroup; render(); return; }

    const posBtn = e.target.closest('[data-player-pos]');
    if (posBtn) { state.playerPosFilter = posBtn.dataset.playerPos; render(); return; }

    const leagueTab = e.target.closest('[data-league-tab]');
    if (leagueTab) { state.leagueSubTab = leagueTab.dataset.leagueTab; render(); return; }

    const groupBtn = e.target.closest('[data-group]');
    if (groupBtn) { state.leagueGroup = groupBtn.dataset.group; render(); return; }

    const dayBtn = e.target.closest('[data-match-day]');
    if (dayBtn) { state.matchDay = dayBtn.dataset.matchDay; render(); return; }

    const galleryBtn = e.target.closest('[data-gallery-idx]');
    if (galleryBtn) { state.galleryIndex = Number(galleryBtn.dataset.galleryIdx); render(); return; }

    const clubGalleryBtn = e.target.closest('[data-club-gallery-idx]');
    if (clubGalleryBtn) { state.clubGalleryIndex = Number(clubGalleryBtn.dataset.clubGalleryIdx); render(); return; }

    const videoBtn = e.target.closest('[data-play-video]');
    if (videoBtn) { openModal('video', videoBtn.dataset.playVideo); return; }

    const matchBtn = e.target.closest('[data-open-match]');
    if (matchBtn) { openModal('match', matchBtn.dataset.openMatch); return; }

    const newsBtn = e.target.closest('[data-open-news]');
    if (newsBtn) { openModal('news', newsBtn.dataset.openNews); return; }

    if (e.target.closest('#clear-club-search')) { state.clubSearch = ''; render(); return; }
    if (e.target.closest('#clear-player-search')) { state.playerSearch = ''; render(); return; }

    const fanClubBtn = e.target.closest('[data-fan-club]');
    if (fanClubBtn) {
      state.fanProfile.favClubId = fanClubBtn.dataset.fanClub;
      render();
      return;
    }

    if (e.target.closest('#btn-fan-submit')) {
      const nameVal = (document.getElementById('fan-name-input')?.value || '').trim();
      const phoneVal = (document.getElementById('fan-phone-input')?.value || '').trim();
      state.fanProfile.name = nameVal || 'أحمد علي';
      state.fanProfile.phone = phoneVal || '01012345678';
      state.fanProfile.loggedIn = true;
      render();
      return;
    }

    if (e.target.closest('#btn-fan-logout')) {
      state.fanProfile.loggedIn = false;
      render();
    }
  });

  appEl.addEventListener('input', (e) => {
    if (e.target.id === 'club-search-input') {
      state.clubSearch = e.target.value;
      const list = document.getElementById('clubs-list');
      if (list) list.innerHTML = clubsListHtml();
    } else if (e.target.id === 'player-search-input') {
      state.playerSearch = e.target.value;
      const grid = document.getElementById('players-grid');
      if (grid) grid.innerHTML = playersGridHtml();
    } else if (e.target.id === 'fan-name-input') {
      state.fanProfile.name = e.target.value;
    } else if (e.target.id === 'fan-phone-input') {
      state.fanProfile.phone = e.target.value;
    }
  });

  modalRoot.addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop' || e.target.closest('[data-close-modal]')) {
      closeModal();
    }
  });

  jumperEl.addEventListener('change', (e) => navigate(e.target.value));
  btnRestart.addEventListener('click', () => { state.history = []; navigate('splash', { push: false }); });

  render();
})();
