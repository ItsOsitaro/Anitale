import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import './appsPage.css';

const RELEASES_URL = 'https://github.com/ItsOsitaro/SS-Player/releases/latest';

// Official SS Player logo & optional real screenshot override:
const OFFICIAL_LOGO_URL = '/images/ss-player-logo.png';
const OFFICIAL_SCREENSHOT_URL = '';

const LIBRARY_DATA = {
  all: {
    heading: 'All Videos',
    subtitle: 'همه فیلم‌ها، سریال‌ها و انیمه‌های شما در یک نما',
    cards: [
      { title: 'Naruto Shippuden · EP 112', sub: 'Anime TV Shows', kind: 'canon', label: 'کانن', bg: 'linear-gradient(135deg, #2b1d36, #7a2d4c)' },
      { title: 'One Piece · EP 1089', sub: 'Anime TV Shows', kind: 'canon', label: 'کانن', bg: 'linear-gradient(135deg, #17344f, #c25e40)' },
      { title: 'Spirited Away (4K HDR)', sub: 'Anime Movies', kind: 'canon', label: 'فیلم سینمایی', bg: 'linear-gradient(135deg, #27444b, #964b54)' },
      { title: 'Bleach · EP 064', sub: 'Anime TV Shows', kind: 'filler', label: 'فیلر', bg: 'linear-gradient(135deg, #311c33, #a33158)' },
    ],
  },
  movies: {
    heading: 'Movies',
    subtitle: 'فیلم‌های سینمایی با کیفیت 4K HDR و دو زیرنویس هم‌زمان',
    cards: [
      { title: 'Dune: Part Two (2160p)', sub: 'Movies · HDR10', kind: 'canon', label: '4K HDR', bg: 'linear-gradient(135deg, #4b3123, #b57b45)' },
      { title: 'Oppenheimer (IMAX)', sub: 'Movies · Atmos', kind: 'canon', label: 'صدای فراگیر', bg: 'linear-gradient(135deg, #2a2426, #a34d34)' },
      { title: 'Interstellar', sub: 'Movies · Dual Sub', kind: 'canon', label: 'دوزبانه', bg: 'linear-gradient(135deg, #162238, #4d6c8e)' },
      { title: 'The Batman', sub: 'Movies · Night Mode', kind: 'canon', label: 'حالت شب', bg: 'linear-gradient(135deg, #2b1417, #6d242a)' },
    ],
  },
  tv: {
    heading: 'TV Shows',
    subtitle: 'سریال‌های دسته‌بندی‌شده بر اساس فصل و قسمت',
    cards: [
      { title: 'Severance · S02E03', sub: 'TV Shows', kind: 'canon', label: 'ادامه پخش', bg: 'linear-gradient(135deg, #16303d, #3b6f7a)' },
      { title: 'The Last of Us · S01E05', sub: 'TV Shows', kind: 'canon', label: 'تماشاشده', bg: 'linear-gradient(135deg, #2b3224, #6c724d)' },
      { title: 'Dark · S03E08', sub: 'TV Shows', kind: 'canon', label: '۴K UHD', bg: 'linear-gradient(135deg, #1b1e28, #4b5268)' },
      { title: 'Arcane · S02E09', sub: 'TV Shows', kind: 'canon', label: 'HDR', bg: 'linear-gradient(135deg, #24193c, #99326a)' },
    ],
  },
  anime_movies: {
    heading: 'Anime Movies',
    subtitle: 'سینمایی‌های انیمه با پوستر و جزئیات کامل',
    cards: [
      { title: 'Your Name (Kimi no Na wa)', sub: 'Anime Movies', kind: 'canon', label: 'سینمایی', bg: 'linear-gradient(135deg, #1a2d5a, #d1587d)' },
      { title: 'Jujutsu Kaisen 0', sub: 'Anime Movies', kind: 'canon', label: 'سینمایی', bg: 'linear-gradient(135deg, #241a38, #7b2d56)' },
      { title: 'Suzume', sub: 'Anime Movies', kind: 'canon', label: '4K HDR', bg: 'linear-gradient(135deg, #1b3a50, #df8158)' },
      { title: 'A Silent Voice', sub: 'Anime Movies', kind: 'canon', label: 'دوزبانه', bg: 'linear-gradient(135deg, #2e4850, #77a39b)' },
    ],
  },
  anime_tv: {
    heading: 'Anime TV Shows',
    subtitle: 'تشخیص خودکار فیلر، کانن و ترکیبی از Anitale',
    cards: [
      { title: 'Naruto · EP 026', sub: 'Anitale · Mixed', kind: 'mixed', label: 'ترکیبی', bg: 'linear-gradient(135deg, #3e2815, #b46a29)' },
      { title: 'Naruto · EP 097', sub: 'Anitale · Filler', kind: 'filler', label: 'فیلر', bg: 'linear-gradient(135deg, #421d31, #be2781)' },
      { title: 'Attack on Titan · EP 54', sub: 'Anitale · Canon', kind: 'canon', label: 'کانن', bg: 'linear-gradient(135deg, #193825, #2f7d4f)' },
      { title: 'One Piece · EP 1015', sub: 'Anitale · Recap', kind: 'recap', label: 'خلاصه', bg: 'linear-gradient(135deg, #212848, #4d62b2)' },
    ],
  },
  other: {
    heading: 'Other',
    subtitle: 'کلیپ‌ها، مستندها و ویدئوهای متفرقه',
    cards: [
      { title: 'Anime Opening Collection', sub: 'Other · 60fps', kind: 'canon', label: '۶۰ فریم', bg: 'linear-gradient(135deg, #2d2038, #8c476a)' },
      { title: 'AMV · Tokyo Nights', sub: 'Other', kind: 'canon', label: 'موسیقی‌محور', bg: 'linear-gradient(135deg, #1b2838, #4b6c92)' },
      { title: 'Behind the Scenes', sub: 'Other', kind: 'canon', label: 'مستند', bg: 'linear-gradient(135deg, #2a2a2e, #575761)' },
      { title: 'Live Concert Cut', sub: 'Other · FLAC', kind: 'canon', label: 'صوت بی‌افت', bg: 'linear-gradient(135deg, #351d2a, #943d57)' },
    ],
  },
  music: {
    heading: 'Music library',
    subtitle: 'خواندن خودکار کاور آلبوم و نمایش متن زنده آهنگ (.lrc)',
    cards: [
      { title: 'Idol — YOASOBI', sub: 'Oshi no Ko OST · .lrc', kind: 'canon', label: 'متن زنده', bg: 'linear-gradient(135deg, #421936, #d13770)' },
      { title: 'Specialz — King Gnu', sub: 'FLAC 24-bit', kind: 'canon', label: 'بی‌افت', bg: 'linear-gradient(135deg, #1d2236, #663d8f)' },
      { title: 'Blue Bird — Ikimonogakari', sub: 'Naruto Shippuden', kind: 'canon', label: '.lrc همگام', bg: 'linear-gradient(135deg, #16364d, #488eb5)' },
      { title: 'Unravel — TK', sub: 'Tokyo Ghoul OST', kind: 'canon', label: 'اکولایزر', bg: 'linear-gradient(135deg, #291b23, #8c2640)' },
    ],
  },
};

const FEATURES = [
  {
    title: 'کتابخانه هوشمند ۶بخشی ویدئو و موسیقی',
    desc: 'تفکیک خودکار All Videos، Movies، TV Shows، Anime Movies، Anime TV Shows و Other با پوشه اختصاصی، جستجوی سراسری آنی و خواندن خودکار کاور و متن زنده آهنگ (.lrc).',
    color: '#F2673A',
    icon: 'library',
  },
  {
    title: 'دو پوسته بصری در یک پلیر',
    desc: 'ظاهر استاندارد و چشم‌نواز Windows 11 Media Player به‌صورت پیش‌فرض، همراه با امکان جابه‌جایی آنی به تم Anitale (ساکورا و آلویی تیره) در تنظیمات.',
    color: '#E8577A',
    icon: 'theme',
  },
  {
    title: 'زیرنویس دوتایی و موتور تخصصی فارسی',
    desc: 'نمایش هم‌زمان دو زیرنویس (مثل فارسی + انگلیسی)، اصلاح خودکار به‌هم‌ریختگی و جهت راست‌به‌چپ زیرنویس‌های فارسی با یک کلیک و دانلود آنلاین زیرنویس.',
    color: '#6CD092',
    icon: 'subtitles',
  },
  {
    title: 'صدای استودیویی و بهبود تصویر',
    desc: 'اکولایزر ۱۰ بانده با پریست‌های آماده، حالت شب، تقویت دیالوگ، تنظیم گرما و رنگ، برش نوارهای سیاه و پخش روان 4K HDR برای تمام فرمت‌ها (MKV, MP4, FLAC, IPTV).',
    color: '#ECB668',
    icon: 'audio',
  },
  {
    title: 'ریموت کنترل موبایل روی Wi-Fi',
    desc: 'کنترل کامل پخش، صدا، زیرنویس و لیست پخش مستقیماً از مرورگر گوشی موبایل روی شبکه خانگی بدون نیاز به نصب هیچ برنامه اضافه روی گوشی.',
    color: '#7EA6FF',
    icon: 'remote',
  },
  {
    title: 'ابزارهای حرفه‌ای و میانبرهای PotPlayer',
    desc: 'تماشای هم‌زمان با دوستان (Watch Together)، مینی‌پلیر همیشه در رو، رد کردن تیتراژ، حلقه A-B، حرکت فریم‌به‌فریم، اسکرین‌شات ۴×۴ و تایمر خواب.',
    color: '#C8AEFA',
    icon: 'pro',
  },
];

const HOTKEYS = [
  { key: 'Space', label: 'پخش / توقف' },
  { key: 'Enter', label: 'حالت تمام‌صفحه' },
  { key: 'V', label: 'تغییر زیرنویس' },
  { key: 'K', label: 'رد کردن تیتراژ' },
  { key: 'L', label: 'حلقه تکرار A-B' },
  { key: 'Ctrl + M', label: 'مینی‌پلیر شناور' },
];

function FeatureSvg({ name }) {
  switch (name) {
    case 'library':
      return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="7" height="7" rx="1.5" /><rect x="14" y="4" width="7" height="7" rx="1.5" /><rect x="3" y="13" width="7" height="7" rx="1.5" /><rect x="14" y="13" width="7" height="7" rx="1.5" /></svg>;
    case 'theme':
      return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 0 0 18V3z" fill="currentColor" opacity="0.25" /></svg>;
    case 'subtitles':
      return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2.5" /><path d="M6 13h6M14 13h4M6 16h4M12 16h6" /></svg>;
    case 'audio':
      return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 14v-4M9 18V6M14 15V9M19 19V5" strokeLinecap="round" /></svg>;
    case 'remote':
      return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="7" y="2" width="10" height="20" rx="2" /><circle cx="12" cy="18" r="1" fill="currentColor" /></svg>;
    default:
      return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></svg>;
  }
}

function SakuraMiniIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2c1.8 2 2.4 4.5 1 6.5 2-.8 4.4 0 5.6 2-2.2 1.2-4.6 1-6.2-.5 1.4 1.8 1.5 4.3 0 6.2-1.8-1.6-2.5-4-1.4-6-1.2 2-3.4 3.2-5.6 2.2 1.2-2 3.3-3 5.5-2.5C9.3 8.2 9.5 5.4 12 2z" />
    </svg>
  );
}

function NekoTvIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M5 8L7 4l3 3h4l3-3 2 4" />
      <rect x="3" y="7" width="18" height="13" rx="3" />
    </svg>
  );
}

export default function AppsPage() {
  const [activeTab, setActiveTab] = useState('anime_tv');
  const [skin, setSkin] = useState('win11');
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(38);
  const [selectedIdx, setSelectedIdx] = useState(1);

  useEffect(() => {
    document.title = 'SS Player | پخش‌کننده هوشمند فیلم، سریال و انیمه برای ویندوز';
  }, []);

  const view = LIBRARY_DATA[activeTab] || LIBRARY_DATA.anime_tv;
  const nowCard = view.cards[selectedIdx] || view.cards[0];

  return (
    <div className="ssp-root" dir="rtl" lang="fa">
      <header className="ssp-nav">
        <div className="ssp-wrap ssp-nav-inner">
          <div className="ssp-brand">
            {OFFICIAL_LOGO_URL ? (
              <img src={OFFICIAL_LOGO_URL} alt="SS Player" className="ssp-logo-mark" />
            ) : (
              <span className="ssp-logo-mark" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4" /></svg>
              </span>
            )}
            <span>SS Player</span>
          </div>

          <nav className="ssp-nav-links" aria-label="بخش‌های صفحه">
            <a href="#anitale-sync">اتصال به Anitale</a>
            <a href="#features">امکانات</a>
            <a href="#hotkeys">میانبرها</a>
            <a href="#download">دانلود</a>
          </nav>

          <div className="ssp-nav-actions">
            <Link to="/" className="ssp-back-link">بازگشت به Anitale</Link>
            <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer" className="ssp-btn-primary is-sm">
              دانلود رایگان
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero + Live Interactive Mockup */}
        <section className="ssp-wrap ssp-hero">
          <div className="ssp-hero-copy">
            <img src={OFFICIAL_LOGO_URL} alt="لوگوی رسمی SS Player" className="ssp-hero-logo" width="76" height="76" />
            <span className="ssp-eyebrow">Silver Screen Player · ویژه ویندوز ۱۰ و ۱۱</span>
            <h1>تماشای فیلم، سریال، انیمه و موسیقی — سریع‌تر و هوشمندانه‌تر از همیشه</h1>
            <p>
              پخش‌کننده‌ای سبک و یکپارچه برای ویندوز ۱۰ و ۱۱ (۶۴ بیتی) با دسته‌بندی خودکار کتابخانه،
              تشخیص زنده قسمت‌های فیلر انیمه از Anitale، زیرنویس دوتایی فارسی و کنترل از روی گوشی.
            </p>
            <div className="ssp-hero-cta">
              <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer" className="ssp-btn-primary">
                دانلود رایگان برای ویندوز
              </a>
              <a href="#features" className="ssp-btn-ghost">آشنایی با امکانات</a>
            </div>
            <div className="ssp-trust">
              <span>رایگان و متن‌باز</span>
              <span>ویندوز ۱۰ و ۱۱ (۶۴ بیتی)</span>
              <span>بدون نیاز به نصب کدک اضافه</span>
              <span>دو نسخه نصاب و Portable</span>
            </div>
          </div>

          <div className="ssp-stage">
            <div className="ssp-glow" aria-hidden="true" />
            {OFFICIAL_SCREENSHOT_URL ? (
              <div className="ssp-window">
                <img src={OFFICIAL_SCREENSHOT_URL} alt="نمای محیط SS Player" style={{ width: '100%', display: 'block' }} />
              </div>
            ) : (
              <div className={`ssp-window ${skin === 'anitale' ? 'is-anitale' : ''}`}>
                <div className="ssp-win-titlebar">
                  <div className="ssp-win-app">
                    <img src={OFFICIAL_LOGO_URL} alt="" className="ssp-win-logo" width="18" height="18" />
                    <span>SS Player</span>
                  </div>
                  <div className="ssp-skin-switch" role="group" aria-label="انتخاب پوسته ماکاپ">
                    <button type="button" className={skin === 'win11' ? 'is-active' : ''} onClick={() => setSkin('win11')}>
                      Windows 11
                    </button>
                    <button type="button" className={skin === 'anitale' ? 'is-active' : ''} onClick={() => setSkin('anitale')}>
                      Anitale
                    </button>
                  </div>
                  <div className="ssp-win-controls" aria-hidden="true">
                    <span>─</span>
                    <span>□</span>
                    <span>×</span>
                  </div>
                </div>

                <div className="ssp-win-body">
                  <div className="ssp-win-mobtabs" role="tablist" aria-label="بخش‌های کتابخانه">
                    {[
                      ['all', 'All Videos', null],
                      ['movies', 'Movies', null],
                      ['tv', 'TV Shows', null],
                      ['anime_movies', 'Anime Movies', <SakuraMiniIcon key="s" />],
                      ['anime_tv', 'Anime TV', <NekoTvIcon key="n" />],
                      ['music', 'Music', null],
                      ['other', 'Other', null],
                    ].map(([id, label, icon]) => (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === id}
                        className={`ssp-mobtab ${activeTab === id ? 'is-active' : ''}`}
                        onClick={() => { setActiveTab(id); setSelectedIdx(id === 'anime_tv' ? 1 : 0); }}
                      >
                        {icon}
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                  <aside className="ssp-win-side">
                    <div className="ssp-win-side-brand">
                      <img src={OFFICIAL_LOGO_URL} alt="" className="ssp-win-side-logo" width="24" height="24" />
                      <div>
                        <strong>SS Player</strong>
                        <small>Silver Screen</small>
                      </div>
                    </div>
                    <div className="ssp-win-search">Search library…</div>
                    <ul className="ssp-side-nav">
                      <li>
                        <button type="button" className={`ssp-side-item ${activeTab === 'all' ? 'is-active' : ''}`} onClick={() => { setActiveTab('all'); setSelectedIdx(0); }}>
                          <span>Home</span>
                        </button>
                      </li>
                      <li>
                        <button type="button" className={`ssp-side-item ${activeTab === 'music' ? 'is-active' : ''}`} onClick={() => { setActiveTab('music'); setSelectedIdx(0); }}>
                          <span>Music library</span>
                        </button>
                      </li>
                      <li>
                        <div className="ssp-side-item is-active"><span>Video library</span></div>
                        <ul className="ssp-sub-nav">
                          <li>
                            <button type="button" className={`ssp-side-item ${activeTab === 'all' ? 'is-active' : ''}`} onClick={() => { setActiveTab('all'); setSelectedIdx(0); }}>
                              <span>All Videos</span>
                            </button>
                          </li>
                          <li>
                            <button type="button" className={`ssp-side-item ${activeTab === 'movies' ? 'is-active' : ''}`} onClick={() => { setActiveTab('movies'); setSelectedIdx(0); }}>
                              <span>Movies</span>
                            </button>
                          </li>
                          <li>
                            <button type="button" className={`ssp-side-item ${activeTab === 'tv' ? 'is-active' : ''}`} onClick={() => { setActiveTab('tv'); setSelectedIdx(0); }}>
                              <span>TV Shows</span>
                            </button>
                          </li>
                          <li>
                            <button type="button" className={`ssp-side-item ${activeTab === 'anime_movies' ? 'is-active' : ''}`} onClick={() => { setActiveTab('anime_movies'); setSelectedIdx(0); }}>
                              <SakuraMiniIcon />
                              <span>Anime Movies</span>
                            </button>
                          </li>
                          <li>
                            <button type="button" className={`ssp-side-item ${activeTab === 'anime_tv' ? 'is-active' : ''}`} onClick={() => { setActiveTab('anime_tv'); setSelectedIdx(1); }}>
                              <NekoTvIcon />
                              <span>Anime TV Shows</span>
                            </button>
                          </li>
                          <li>
                            <button type="button" className={`ssp-side-item ${activeTab === 'other' ? 'is-active' : ''}`} onClick={() => { setActiveTab('other'); setSelectedIdx(0); }}>
                              <span>Other</span>
                            </button>
                          </li>
                        </ul>
                      </li>
                      <li><div className="ssp-side-item"><span>Play queue</span></div></li>
                      <li><div className="ssp-side-item"><span>Playlists</span></div></li>
                      <li><div className="ssp-side-item"><span>Settings</span></div></li>
                    </ul>
                  </aside>

                  <div className="ssp-win-main">
                    <div className="ssp-win-head">
                      <div>
                        <h2>{view.heading}</h2>
                        <span className="ssp-win-sub" dir="rtl">{view.subtitle}</span>
                      </div>
                      <span className="ssp-win-sub" dir="rtl">برای تست روی کارت‌ها یا پوسته‌ها کلیک کنید</span>
                    </div>

                    <div className="ssp-media-grid">
                      {view.cards.map((card, idx) => (
                        <button
                          key={card.title}
                          type="button"
                          className={`ssp-media-card ${selectedIdx === idx ? 'is-playing' : ''}`}
                          onClick={() => setSelectedIdx(idx)}
                        >
                          <div className="ssp-art" style={{ background: card.bg }}>
                            <span className={`ssp-art-badge is-${card.kind}`} dir="rtl">{card.label}</span>
                          </div>
                          <strong>{card.title}</strong>
                          <small>{card.sub}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="ssp-playerbar">
                  <div className="ssp-seek-row">
                    <span>08:42</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={progress}
                      onChange={(e) => setProgress(Number(e.target.value))}
                      className="ssp-seek-input"
                      aria-label="نوار زمان پخش"
                    />
                    <span>23:40</span>
                  </div>
                  <div className="ssp-controls-row">
                    <div className="ssp-now">
                      <div className="ssp-now-thumb" style={{ background: nowCard.bg }} />
                      <div className="ssp-now-meta">
                        <strong>{nowCard.title}</strong>
                        <span>
                          <span>{nowCard.sub}</span>
                          <span className={`ssp-art-badge is-${nowCard.kind}`} dir="rtl">{nowCard.label}</span>
                        </span>
                      </div>
                    </div>

                    <div className="ssp-transport">
                      <button type="button" className="ssp-icon-btn" aria-label="Shuffle">⇄</button>
                      <button type="button" className="ssp-icon-btn" aria-label="Previous" onClick={() => setSelectedIdx((i) => (i + 3) % 4)}>⏮</button>
                      <button type="button" className="ssp-play-circle" aria-label={playing ? 'Pause' : 'Play'} onClick={() => setPlaying((p) => !p)}>
                        {playing ? '❚❚' : '▶'}
                      </button>
                      <button type="button" className="ssp-icon-btn" aria-label="Next" onClick={() => setSelectedIdx((i) => (i + 1) % 4)}>⏭</button>
                      <button type="button" className="ssp-icon-btn" aria-label="Repeat">↻</button>
                    </div>

                    <div className="ssp-right-tools">
                      <button type="button" className="ssp-icon-btn" aria-label="Volume">🔊</button>
                      <button type="button" className="ssp-icon-btn" aria-label="Mini player">❐</button>
                      <button type="button" className="ssp-icon-btn" aria-label="Fullscreen">⛶</button>
                      <button type="button" className="ssp-icon-btn" aria-label="More">⋯</button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Section 2: Smart Anitale Integration */}
        <section id="anitale-sync" className="ssp-wrap ssp-section">
          <div className="ssp-anitale-box">
            <div className="ssp-anitale-copy">
              <span className="ssp-anitale-tag">قلب تپنده برای انیمه‌بازها · متصل به Anitale</span>
              <h2>تشخیص خودکار قسمت‌های فیلر، بدون حدس و جستجوی دستی</h2>
              <p>
                به محض باز کردن فایل ویدئویی یا مرور کتابخانه انیمه، SS Player نام انیمه و شماره قسمت را تشخیص می‌دهد
                و وضعیت دقیق آن را مستقیماً از دیتابیس Anitale دریافت کرده و کنار عنوان و روی کارت‌ها نمایش می‌دهد.
              </p>
              <p>
                تمام قسمت‌های یک انیمه پس از اولین بارگذاری به‌صورت محلی ذخیره می‌شوند تا در قسمت‌های بعدی حتی بدون
                نیاز به اینترنت و بدون کوچک‌ترین مکثی وضعیت قسمت را ببینید.
              </p>
            </div>

            <div className="ssp-badges-showcase">
              <div className="ssp-status-tile">
                <span className="ssp-art-badge is-canon" style={{ width: 'fit-content' }}>کانن (Canon)</span>
                <strong>داستان اصلی مانگا</strong>
                <small>قسمت‌های اصلی و پیش‌برنده داستان که نباید از دست بدهید.</small>
              </div>
              <div className="ssp-status-tile">
                <span className="ssp-art-badge is-filler" style={{ width: 'fit-content' }}>فیلر (Filler)</span>
                <strong>قسمت فرعی و غیرکانن</strong>
                <small>با یک نگاه متوجه شوید کدام قسمت قابل رد کردن است.</small>
              </div>
              <div className="ssp-status-tile">
                <span className="ssp-art-badge is-mixed" style={{ width: 'fit-content' }}>ترکیبی (Mixed)</span>
                <strong>کانن + فیلر</strong>
                <small>قسمت‌هایی که بخشی از داستان اصلی را در کنار صحنه‌های فرعی دارند.</small>
              </div>
              <div className="ssp-status-tile">
                <span className="ssp-art-badge is-recap" style={{ width: 'fit-content' }}>خلاصه (Recap)</span>
                <strong>مرور قسمت‌های قبلی</strong>
                <small>قسمت‌های یادآوری و خلاصه برای وقتی که می‌خواهید سریع جلو بروید.</small>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Bento Grid Features */}
        <section id="features" className="ssp-wrap ssp-section">
          <div className="ssp-sec-head">
            <h2>امکانات کامل برای تماشای بی‌دردسر</h2>
            <p>از مدیریت هوشمند آرشیو تا زیرنویس دوتایی فارسی، صدای استودیویی و کنترل با گوشی موبایل.</p>
          </div>
          <div className="ssp-bento">
            {FEATURES.map((f) => (
              <article key={f.title} className="ssp-bento-card">
                <span className="ssp-bento-icon" style={{ background: `${f.color}20`, color: f.color }}>
                  <FeatureSvg name={f.icon} />
                </span>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Section 4: Quick Hotkeys */}
        <section id="hotkeys" className="ssp-wrap ssp-section">
          <div className="ssp-sec-head">
            <h2>کلیدهای میانبر سریع و آشنا</h2>
            <p>پشتیبانی کامل از میانبرهای محبوب و کلاسیک PotPlayer برای کنترل فوری با صفحه‌کلید.</p>
          </div>
          <div className="ssp-hotkeys">
            {HOTKEYS.map((item) => (
              <div key={item.key} className="ssp-key-card">
                <span>{item.label}</span>
                <kbd>{item.key}</kbd>
              </div>
            ))}
          </div>
        </section>

        {/* Section 5: Download Section */}
        <section id="download" className="ssp-wrap ssp-section">
          <div className="ssp-dl-head">
            <img src={OFFICIAL_LOGO_URL} alt="SS Player" className="ssp-dl-logo" width="56" height="56" />
            <div className="ssp-sec-head" style={{ marginBlockEnd: 0 }}>
              <h2>دریافت رایگان SS Player برای ویندوز</h2>
              <p>نسخه دلخواه خود را انتخاب کنید؛ بدون تبلیغات و بدون نیاز به نصب هیچ کدک جانبی.</p>
            </div>
          </div>
          <div className="ssp-dl-grid">
            <div className="ssp-dl-card is-rec">
              <span className="ssp-dl-pill">پیشنهادی برای اکثر کاربران</span>
              <h3>نسخه نصاب استاندارد (Installer .exe)</h3>
              <p>
                نصب سریع روی ویندوز همراه با میانبر منوی Start و افزودن خودکار به گزینه Open With برای باز کردن
                مستقیم فایل‌های ویدئویی و صوتی.
              </p>
              <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer" className="ssp-btn-primary">
                دانلود نسخه نصاب
              </a>
            </div>

            <div className="ssp-dl-card">
              <span className="ssp-dl-pill" style={{ background: 'rgba(255,255,255,0.08)', color: 'var(--ssp-ink)' }}>
                بدون نیاز به نصب
              </span>
              <h3>نسخه قابل حمل (Portable .zip)</h3>
              <p>
                فقط از حالت فشرده خارج کنید و اجرا نمایید؛ ایده‌آل برای نگهداری روی فلش USB یا جابه‌جایی آسان بین
                سیستم‌های مختلف بدون تغییر رجیستری.
              </p>
              <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer" className="ssp-btn-ghost">
                دانلود نسخه Portable
              </a>
            </div>
          </div>
          <p className="ssp-req-note">پیشنیاز: ویندوز ۱۰ یا ویندوز ۱۱ (۶۴ بیتی) — بدون نیاز به نصب هیچ کدک جانبی</p>
        </section>
      </main>

      <footer className="ssp-footer">
        <div className="ssp-wrap ssp-footer-inner">
          <span>SS Player (Silver Screen Player) · رایگان و متن‌باز</span>
          <div className="ssp-footer-links">
            <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer">صفحه انتشار گیت‌هاب</a>
            <Link to="/fillers">راهنمای فیلرهای Anitale</Link>
            <Link to="/">بازگشت به Anitale</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
