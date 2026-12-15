import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { supabase } from './lib/supabase';
import './App.css';

gsap.registerPlugin(ScrollTrigger);

const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Bills', 'Health', 'Entertainment'];

const CATEGORY_COLORS = {
  Food: '#f59e0b',
  Transport: '#38bdf8',
  Shopping: '#a78bfa',
  Bills: '#94a3b8',
  Health: '#34d399',
  Entertainment: '#fb7185',
};

const MONTHLY_INCOME = 5400;

const currency = (value) =>
  `Rs. ${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

const NAV_ITEMS = [
  { label: 'Dashboard', icon: 'grid' },
  { label: 'Transactions', icon: 'list' },
  { label: 'Analytics', icon: 'chart' },
  { label: 'Reports', icon: 'doc' },
];

const icons = {
  grid: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
    </svg>
  ),
  list: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  ),
  chart: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  ),
  doc: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M15 3v4h4M9 12h7M9 16h5" />
    </svg>
  ),
  wallet: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M3 7a2 2 0 0 1 2-2h13a1 1 0 0 1 1 1v2" />
      <rect x="3" y="8" width="18" height="11" rx="2" />
      <circle cx="16.5" cy="13.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  ),
  trendingUp: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 17l6-6 4 4 7-7" />
      <path d="M14 8h6v6" />
    </svg>
  ),
  trendingDown: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 7l6 6 4-4 7 7" />
      <path d="M14 16h6v-6" />
    </svg>
  ),
  sun: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
    </svg>
  ),
  moon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5z" />
    </svg>
  ),
  plus: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
};

const initialExpenses = [];

const dayOf = (label) => {
  const match = /(\d+)/.exec(label || '');
  return match ? Number(match[1]) : 0;
};

/* Catmull-Rom style smoothing for the trend line. */
function smoothPath(points) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)} ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${p2.x} ${p2.y}`;
  }
  return d;
}

/* ---------------- Charts ---------------- */

function TrendChart({ expenses }) {
  const [tooltip, setTooltip] = useState(null);

  const series = useMemo(() => {
    const byDay = new Map();
    expenses.forEach((expense) => {
      const day = dayOf(expense.date);
      byDay.set(day, (byDay.get(day) ?? 0) + expense.amount);
    });
    if (byDay.size === 0) return [];
    const days = [...byDay.keys()];
    const min = Math.min(...days);
    const max = Math.max(...days);
    const filled = [];
    for (let day = min; day <= max; day += 1) {
      filled.push({ day, amount: byDay.get(day) ?? 0 });
    }
    return filled;
  }, [expenses]);

  if (series.length === 0) {
    return (
      <div className="chart-empty">
        <span className="chart-empty-mark">◌</span>
        <p className="chart-empty-title">No spending trend yet</p>
        <p className="chart-empty-note">Add your first expense to see how daily spending moves.</p>
      </div>
    );
  }

  const W = 660;
  const H = 230;
  const padX = 34;
  const padTop = 18;
  const padBottom = 30;
  const max = Math.max(...series.map((point) => point.amount), 1);
  const stepX = series.length > 1 ? (W - padX * 2) / (series.length - 1) : 0;
  const points = series.map((point, index) => ({
    x: padX + stepX * index,
    y: padTop + (1 - point.amount / max) * (H - padTop - padBottom),
    point,
  }));
  const line = smoothPath(points);
  const area = `${line} L ${points[points.length - 1].x} ${H - padBottom} L ${points[0].x} ${H - padBottom} Z`;

  return (
    <div className="chart-frame">
      <svg className="chart-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Daily spending trend">
        <defs>
          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
            <stop className="grad-accent" offset="0%" stopOpacity="0.32" />
            <stop className="grad-accent" offset="100%" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="trendStroke" x1="0" y1="0" x2="1" y2="0">
            <stop className="grad-accent" offset="0%" />
            <stop className="grad-accent-2" offset="100%" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line
            key={ratio}
            className="chart-gridline"
            x1={padX}
            x2={W - padX}
            y1={padTop + ratio * (H - padTop - padBottom)}
            y2={padTop + ratio * (H - padTop - padBottom)}
          />
        ))}
        <path className="trend-area" d={area} fill="url(#trendFill)" />
        <path className="trend-path" d={line} stroke="url(#trendStroke)" fill="none" />
        {points.map(({ x, y, point }) => (
          <g key={point.day} className="trend-point">
            <circle className="trend-dot" cx={x} cy={y} r="4" />
            <circle
              className="trend-hit"
              cx={x}
              cy={H / 2}
              r={Math.max(14, stepX / 2)}
              onMouseEnter={() => setTooltip({ x, y, point })}
              onMouseLeave={() => setTooltip(null)}
            />
            <text className="chart-axis" x={x} y={H - 10} textAnchor="middle">
              {point.day}
            </text>
          </g>
        ))}
      </svg>
      {tooltip && (
        <div
          className="chart-tooltip"
          style={{ left: `${(tooltip.x / W) * 100}%`, top: `${(tooltip.y / H) * 100}%` }}
        >
          <p className="chart-tooltip-label">Dec {tooltip.point.day}</p>
          <p className="chart-tooltip-value">{currency(tooltip.point.amount)}</p>
        </div>
      )}
    </div>
  );
}

function DonutChart({ categoryTotals, totalExpenses }) {
  if (categoryTotals.length === 0) {
    return (
      <div className="chart-empty">
        <span className="chart-empty-mark">◍</span>
        <p className="chart-empty-title">No categories yet</p>
        <p className="chart-empty-note">Your category split appears once expenses are tracked.</p>
      </div>
    );
  }

  let offset = 25; // start at 12 o'clock with pathLength=100
  const segments = categoryTotals.map((entry) => {
    const pct = (entry.total / (totalExpenses || 1)) * 100;
    const segment = { ...entry, pct, offset };
    offset += pct;
    return segment;
  });

  return (
    <div className="donut-layout">
      <div className="donut-wrap chart-inner">
        <svg className="donut-svg" viewBox="0 0 42 42" role="img" aria-label="Spending by category">
          <circle className="donut-track" cx="21" cy="21" r="15.5" pathLength="100" />
          {segments.map((segment) => (
            <circle
              key={segment.name}
              className="donut-seg"
              cx="21"
              cy="21"
              r="15.5"
              pathLength="100"
              stroke={CATEGORY_COLORS[segment.name] ?? '#5b5bd6'}
              strokeDasharray={`${segment.pct} ${100 - segment.pct}`}
              strokeDashoffset={-segment.offset}
            />
          ))}
        </svg>
        <div className="donut-center">
          <p className="donut-center-label">Spent</p>
          <p className="donut-center-value">{currency(totalExpenses)}</p>
        </div>
      </div>
      <ul className="donut-legend">
        {segments.map((segment) => (
          <li className="donut-legend-item" key={segment.name}>
            <span className="donut-legend-dot" style={{ background: CATEGORY_COLORS[segment.name] }} />
            <span className="donut-legend-name">{segment.name}</span>
            <span className="donut-legend-meta">
              {currency(segment.total)} · {Math.round(segment.pct)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ComparisonChart({ income, expenses }) {
  const max = Math.max(income, expenses, 1);
  const bars = [
    { label: 'Income', value: income, cls: 'bar-income' },
    { label: 'Expenses', value: expenses, cls: 'bar-expense' },
    { label: 'Savings', value: Math.max(0, income - expenses), cls: 'bar-savings' },
  ];

  if (expenses === 0) {
    return (
      <div className="chart-empty">
        <span className="chart-empty-mark">▮</span>
        <p className="chart-empty-title">Nothing to compare yet</p>
        <p className="chart-empty-note">Income versus spending shows up after your first expense.</p>
      </div>
    );
  }

  return (
    <div className="compare-layout chart-inner">
      <div className="compare-bars">
        {bars.map((bar) => (
          <div className="compare-col" key={bar.label}>
            <span className="compare-value">{currency(bar.value)}</span>
            <div className="compare-track">
              <span className={`bar-fill ${bar.cls}`} style={{ height: `${(bar.value / max) * 100}%` }} />
            </div>
            <span className="compare-label">{bar.label}</span>
          </div>
        ))}
      </div>
      <p className="compare-caption">December · income and tracked expenses side by side</p>
    </div>
  );
}

/* ---------------- App ---------------- */

function App() {
  const rootRef = useRef(null);
  const pinSectionRef = useRef(null);
  const trackRef = useRef(null);

  const [expenses, setExpenses] = useState(initialExpenses);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState(null);
  const [theme, setTheme] = useState(() => {
    let initial = 'light';
    try {
      const stored = window.localStorage.getItem('met-theme');
      if (stored === 'dark' || stored === 'light') initial = stored;
    } catch {
      /* localStorage unavailable */
    }
    document.documentElement.setAttribute('data-theme', initial);
    return initial;
  });

  // Persist and apply the theme to the document root.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem('met-theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  // Load all expenses from Supabase on mount.
  useEffect(() => {
    const fetchExpenses = async () => {
      setLoading(true);
      setDbError(null);
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) {
        setDbError(error.message);
      } else {
        setExpenses(data ?? []);
      }
      setLoading(false);
    };
    fetchExpenses();
  }, []);

  const totalExpenses = useMemo(
    () => expenses.reduce((sum, expense) => sum + expense.amount, 0),
    [expenses]
  );
  const balance = MONTHLY_INCOME - totalExpenses;

  const categoryTotals = useMemo(() => {
    const totals = CATEGORIES.map((name) => ({
      name,
      total: expenses
        .filter((expense) => expense.category === name)
        .reduce((sum, expense) => sum + expense.amount, 0),
    }));
    return totals.filter((entry) => entry.total > 0).sort((a, b) => b.total - a.total);
  }, [expenses]);

  const biggestExpense = useMemo(
    () => expenses.reduce((max, expense) => (expense.amount > max.amount ? expense : max), expenses[0]),
    [expenses]
  );
  const averageExpense = expenses.length ? totalExpenses / expenses.length : 0;
  const savingsRate = MONTHLY_INCOME ? Math.max(0, (balance / MONTHLY_INCOME) * 100) : 0;

  // Entrance animations, pinned horizontal scroll section and hover micro-interactions.
  useEffect(() => {
    const cleanups = [];

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.from('.sidebar', { x: -40, opacity: 0, duration: 0.6 })
        .from('.topbar', { y: -24, opacity: 0, duration: 0.5 }, '-=0.35')
        .from('.stat-card', { y: 32, opacity: 0, duration: 0.55, stagger: 0.12 }, '-=0.3')
        .from('.panel', { y: 36, opacity: 0, duration: 0.55, stagger: 0.14 }, '-=0.3')
        .from('.transaction-item', { x: -18, opacity: 0, duration: 0.4, stagger: 0.07 }, '-=0.3')
        .from('.chart-inner', { y: 22, opacity: 0, duration: 0.5, stagger: 0.1 }, '-=0.35')
        .fromTo(
          '.trend-path',
          { opacity: 0 },
          { opacity: 1, duration: 0.6 },
          '-=0.4'
        )
        .fromTo(
          '.trend-area',
          { opacity: 0 },
          { opacity: 1, duration: 0.7 },
          '-=0.35'
        )
        .from('.donut-seg', { opacity: 0, duration: 0.45, stagger: 0.08 }, '-=0.4')
        .fromTo(
          '.bar-fill',
          { scaleY: 0 },
          { scaleY: 1, transformOrigin: 'bottom center', duration: 0.7, stagger: 0.12, ease: 'power2.out' },
          '-=0.5'
        );

      // Pinned horizontal scrolling section.
      const track = trackRef.current;
      const section = pinSectionRef.current;
      if (track && section) {
        const distance = () => Math.max(0, track.scrollWidth - section.clientWidth);
        gsap.to(track, {
          x: () => -distance(),
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 1,
            invalidateOnRefresh: true,
          },
        });
      }

      // Subtle hover animations.
      rootRef.current.querySelectorAll('[data-hover]').forEach((el) => {
        const enter = () => gsap.to(el, { y: -4, scale: 1.02, duration: 0.25, ease: 'power2.out' });
        const leave = () => gsap.to(el, { y: 0, scale: 1, duration: 0.3, ease: 'power2.out' });
        el.addEventListener('mouseenter', enter);
        el.addEventListener('mouseleave', leave);
        cleanups.push(() => {
          el.removeEventListener('mouseenter', enter);
          el.removeEventListener('mouseleave', leave);
        });
      });
    }, rootRef);

    return () => {
      cleanups.forEach((fn) => fn());
      ctx.revert();
    };
  }, []);

  // Re-stagger transactions and refresh charts whenever expenses change.
  const isFirstRun = useRef(true);
  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }
    gsap.fromTo(
      '.transaction-item',
      { y: 14, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.4, stagger: 0.05, ease: 'power2.out' }
    );
    gsap.fromTo(
      '.donut-seg',
      { opacity: 0.35 },
      { opacity: 1, duration: 0.45, stagger: 0.05, ease: 'power2.out' }
    );
    gsap.fromTo(
      '.bar-fill',
      { scaleY: 0.6 },
      { scaleY: 1, transformOrigin: 'bottom center', duration: 0.45, stagger: 0.05, ease: 'power2.out' }
    );
    ScrollTrigger.refresh();
  }, [expenses]);

  const addExpense = async (event) => {
    event.preventDefault();
    const parsedAmount = Number.parseFloat(amount);
    if (!title.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) return;
    const newExpense = {
      title: title.trim(),
      amount: parsedAmount,
      category,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    };
    const { data, error } = await supabase
      .from('expenses')
      .insert(newExpense)
      .select()
      .single();
    if (error) {
      setDbError(error.message);
      return;
    }
    setExpenses((prev) => [data, ...prev]);
    setTitle('');
    setAmount('');
  };

  const deleteExpense = async (id) => {
    const { error } = await supabase.from('expenses').delete().eq('id', id);
    if (error) {
      setDbError(error.message);
      return;
    }
    setExpenses((prev) => prev.filter((expense) => expense.id !== id));
  };

  return (
    <div className="app" ref={rootRef}>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">M</span>
          <span className="brand-name">
            Mini<span>Expense</span>
          </span>
        </div>

        <nav className="nav">
          {NAV_ITEMS.map((item, index) => (
            <a key={item.label} className={index === 0 ? 'nav-item active' : 'nav-item'} href="#dashboard">
              <span className="nav-icon">{icons[item.icon]}</span>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="sidebar-card">
          <p className="sidebar-card-label">Available balance</p>
          <p className="sidebar-card-value">{currency(balance)}</p>
          <div className="sidebar-card-meter">
            <span
              className="sidebar-card-meter-fill"
              style={{ width: `${Math.min(100, (balance / MONTHLY_INCOME) * 100)}%` }}
            />
          </div>
          <p className="sidebar-card-hint">of {currency(MONTHLY_INCOME)} income</p>
        </div>
      </aside>

      <div className="main">
        <header className="topbar" id="dashboard">
          <div>
            <p className="topbar-eyebrow">Analytics</p>
            <h1 className="topbar-title">Good evening, Alex</h1>
            <p className="topbar-subtitle">Your December spending, visualized.</p>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className="theme-toggle"
              data-hover
              onClick={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
              aria-label="Toggle color theme"
              title="Toggle theme"
            >
              <span className="theme-toggle-icon">{theme === 'light' ? icons.moon : icons.sun}</span>
              <span className="theme-toggle-label">{theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>
            <span className="avatar">A</span>
          </div>
        </header>

        {dbError && (
          <div className="db-error">
            <strong>Database error:</strong> {dbError}
          </div>
        )}

        <section className="stats">
          <article className="stat-card balance" data-hover>
            <div className="stat-top">
              <span className="stat-chip chip-accent">{icons.wallet}</span>
              <span className="stat-tag">Live</span>
            </div>
            <p className="stat-label">Total Balance</p>
            <p className="stat-value">{currency(balance)}</p>
            <p className="stat-note">of {currency(MONTHLY_INCOME)} monthly income</p>
          </article>
          <article className="stat-card income" data-hover>
            <div className="stat-top">
              <span className="stat-chip chip-income">{icons.trendingUp}</span>
              <span className="stat-tag tag-income">Stable</span>
            </div>
            <p className="stat-label">Total Income</p>
            <p className="stat-value">{currency(MONTHLY_INCOME)}</p>
            <p className="stat-note">Salary · December</p>
          </article>
          <article className="stat-card expense" data-hover>
            <div className="stat-top">
              <span className="stat-chip chip-expense">{icons.trendingDown}</span>
              <span className="stat-tag tag-expense">{expenses.length} items</span>
            </div>
            <p className="stat-label">Total Expenses</p>
            <p className="stat-value">{currency(totalExpenses)}</p>
            <p className="stat-note">tracked transactions this month</p>
          </article>
        </section>

        <section className="panel chart-panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Spending trend</h2>
              <p className="panel-sub">Daily totals, December</p>
            </div>
            <span className="panel-badge">{currency(totalExpenses)} this month</span>
          </div>
          <TrendChart expenses={expenses} />
        </section>

        <div className="grid-two">
          <section className="panel chart-panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">Expense categories</h2>
                <p className="panel-sub">Share of tracked spending</p>
              </div>
            </div>
            <DonutChart categoryTotals={categoryTotals} totalExpenses={totalExpenses} />
          </section>

          <section className="panel chart-panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">Income vs expenses</h2>
                <p className="panel-sub">December comparison</p>
              </div>
              <span className="panel-badge">{Math.round(savingsRate)}% saved</span>
            </div>
            <ComparisonChart income={MONTHLY_INCOME} expenses={totalExpenses} />
          </section>
        </div>

        <div className="grid-two">
          <section className="panel form-panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">Add expense</h2>
                <p className="panel-sub">Quick entry</p>
              </div>
            </div>
            <form className="expense-form" onSubmit={addExpense}>
              <label className="field">
                <span>Title</span>
                <input
                  type="text"
                  placeholder="Coffee with team"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>
              <div className="field-row">
                <label className="field">
                  <span>Amount</span>
                  <div className="amount-wrap">
                    <span className="amount-prefix">Rs.</span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      placeholder="0.00"
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                    />
                  </div>
                </label>
                <label className="field">
                  <span>Category</span>
                  <select value={category} onChange={(event) => setCategory(event.target.value)}>
                    {CATEGORIES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <button type="submit" className="btn-primary" data-hover disabled={loading}>
                <span className="btn-icon">{icons.plus}</span>
                {loading ? 'Loading…' : 'Add expense'}
              </button>
            </form>
          </section>

          <section className="panel transactions-panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">Recent transactions</h2>
                <p className="panel-sub">Newest first</p>
              </div>
              <span className="panel-badge">{expenses.length} items</span>
            </div>
            {expenses.length === 0 ? (
              <div className="chart-empty">
                <span className="chart-empty-mark">✦</span>
                <p className="chart-empty-title">No transactions yet</p>
                <p className="chart-empty-note">Expenses you add will appear here instantly.</p>
              </div>
            ) : (
              <ul className="transaction-list">
                {expenses.map((expense) => (
                  <li className="transaction-item" key={expense.id}>
                    <span className={`transaction-icon cat-${expense.category.toLowerCase()}`}>
                      {expense.title.charAt(0).toUpperCase()}
                    </span>
                    <div className="transaction-info">
                      <p className="transaction-title">{expense.title}</p>
                      <p className="transaction-meta">
                        {expense.category} · {expense.date}
                      </p>
                    </div>
                    <span className="transaction-amount">-{currency(expense.amount)}</span>
                    <button
                      type="button"
                      className="transaction-delete"
                      onClick={() => deleteExpense(expense.id)}
                      aria-label={`Delete ${expense.title}`}
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="hscroll-section" ref={pinSectionRef}>
          <div className="hscroll-heading">
            <p className="hscroll-eyebrow">Insights</p>
            <h2 className="hscroll-title">Keep scrolling to explore your month</h2>
          </div>
          <div className="hscroll-track" ref={trackRef}>
            <article className="hscroll-card" data-hover>
              <p className="hscroll-kicker">Biggest expense</p>
              <p className="hscroll-value">{biggestExpense ? currency(biggestExpense.amount) : '—'}</p>
              <p className="hscroll-note">{biggestExpense ? biggestExpense.title : 'Nothing spent yet'}</p>
            </article>
            <article className="hscroll-card" data-hover>
              <p className="hscroll-kicker">Average expense</p>
              <p className="hscroll-value">{currency(averageExpense)}</p>
              <p className="hscroll-note">Across all tracked transactions</p>
            </article>
            <article className="hscroll-card" data-hover>
              <p className="hscroll-kicker">Savings rate</p>
              <p className="hscroll-value">{Math.round(savingsRate)}%</p>
              <p className="hscroll-note">Share of income kept this month</p>
            </article>
            <article className="hscroll-card" data-hover>
              <p className="hscroll-kicker">Top category</p>
              <p className="hscroll-value">{categoryTotals[0] ? categoryTotals[0].name : '—'}</p>
              <p className="hscroll-note">
                {categoryTotals[0] ? currency(categoryTotals[0].total) : 'No spending recorded'} so far
              </p>
            </article>
            <article className="hscroll-card cta" data-hover>
              <p className="hscroll-kicker">Next step</p>
              <p className="hscroll-value">Connect data</p>
              <p className="hscroll-note">Supabase sync arrives in a later milestone</p>
            </article>
          </div>
        </section>
      </div>
    </div>
  );
}

export default App;
