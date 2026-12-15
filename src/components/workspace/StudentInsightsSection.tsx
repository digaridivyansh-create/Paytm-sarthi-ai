import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Database,
  Download,
  Lightbulb,
  MessageSquareText,
  PiggyBank,
  Plus,
  RotateCw,
  Square,
  TrendingDown,
  TrendingUp,
  Volume2,
} from 'lucide-react';
import { formatINR } from '../../lib/analytics';
import { MEDIA_ASSETS } from '../../lib/mediaAssets';
import { speakSaarthiText, stopSaarthiVoice } from '../../lib/voicePlayer';
import { FeatureImage } from '../FeatureImage';
import type { AppLanguage, SavingsGoal, TransactionRecord, VerifiedMetricsSummary } from '../../types';

interface StudentInsightsSectionProps {
  persona?: 'student' | 'consumer';
  language: AppLanguage;
  demoSeeded: boolean;
  transactions: TransactionRecord[];
  goals: SavingsGoal[];
  metrics: VerifiedMetricsSummary;
  onSeedDemo: () => Promise<void>;
  onContributeGoal: (goalId: string, nextAmount: number) => Promise<void>;
  onGoToOverview: () => void;
  onLogQuery?: (question: string) => Promise<void>;
}

interface StudentAiFeedback {
  statusLabel: string;
  overviewExplanation: string;
  spendingFeedback: string[];
  savingsFeedback: string[];
  nextWeekAction: string;
}

interface PeriodBarDatum {
  label: string;
  displayLabel: string;
  expense: number;
  savings: number;
}

export const StudentInsightsSection: React.FC<StudentInsightsSectionProps> = ({
  persona = 'student',
  language,
  demoSeeded,
  transactions,
  goals,
  metrics,
  onSeedDemo,
  onContributeGoal,
  onGoToOverview,
  onLogQuery,
}) => {
  const isHi = language === 'hi';
  const isConsumer = persona === 'consumer';
  const [chartMode, setChartMode] = useState<'period' | 'category'>('period');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [aiFocus, setAiFocus] = useState<'overall' | 'reduce_spend' | 'boost_savings'>('overall');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiFeedback, setAiFeedback] = useState<StudentAiFeedback | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const aiCacheRef = useRef<Map<string, StudentAiFeedback>>(new Map());
  const aiAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setAiFeedback(null);
    setAiError(null);
    stopSaarthiVoice();
    setSpeaking(false);
  }, [persona]);

  useEffect(() => {
    return () => {
      stopSaarthiVoice();
    };
  }, []);

  const personaTx = useMemo(() => transactions.filter((t) => t.persona === persona), [transactions, persona]);
  const personaGoals = useMemo(() => goals.filter((g) => g.persona === persona), [goals, persona]);

  const totalGoalSaved = useMemo(
    () => personaGoals.reduce((sum, g) => sum + g.savedAmount, 0),
    [personaGoals],
  );
  const totalGoalTarget = useMemo(
    () => personaGoals.reduce((sum, g) => sum + g.targetAmount, 0),
    [personaGoals],
  );
  const totalMonthlyLimit = useMemo(
    () => personaGoals.reduce((sum, g) => sum + g.monthlyLimit, 0),
    [personaGoals],
  );

  const totalExpenses = metrics.totalExpenses;
  const totalInflows = metrics.totalSales;
  const effectiveSavings = totalGoalSaved + Math.max(0, totalInflows - totalExpenses);
  const combinedTotal = totalExpenses + effectiveSavings;
  const savingsSharePct = combinedTotal > 0 ? Math.round((effectiveSavings / combinedTotal) * 100) : 0;
  const expenseSharePct = combinedTotal > 0 ? 100 - savingsSharePct : 0;

  const periodData: PeriodBarDatum[] = useMemo(() => {
    const labels = ['Today', 'Yesterday', 'This Week'];
    const hiLabels: Record<string, string> = {
      Today: 'आज',
      Yesterday: 'कल',
      'This Week': 'इस सप्ताह',
    };
    const buckets = new Map<string, { expense: number; savings: number }>();
    for (const lbl of labels) {
      buckets.set(lbl, { expense: 0, savings: 0 });
    }
    for (const tx of personaTx) {
      const key = labels.includes(tx.dayLabel) ? tx.dayLabel : 'This Week';
      const current = buckets.get(key) ?? { expense: 0, savings: 0 };
      if (tx.type === 'expense') current.expense += tx.amount;
      if (tx.type === 'sale') current.savings += tx.amount;
      buckets.set(key, current);
    }
    const rows: PeriodBarDatum[] = labels.map((label) => ({
      label,
      displayLabel: isHi ? hiLabels[label] ?? label : label,
      expense: buckets.get(label)?.expense ?? 0,
      savings: buckets.get(label)?.savings ?? 0,
    }));
    rows.push({
      label: 'Goals Saved',
      displayLabel: isHi ? 'लक्ष्य बचत' : 'Goals Saved',
      expense: totalExpenses,
      savings: totalGoalSaved,
    });
    return rows;
  }, [personaTx, totalExpenses, totalGoalSaved, isHi]);

  const expenseCategories = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    for (const tx of personaTx) {
      if (tx.type !== 'expense') continue;
      const cur = map.get(tx.category) ?? { total: 0, count: 0 };
      cur.total += tx.amount;
      cur.count += 1;
      map.set(tx.category, cur);
    }
    return Array.from(map.entries())
      .map(([category, info]) => ({ category, ...info }))
      .sort((a, b) => b.total - a.total);
  }, [personaTx]);

  const categoryChartData: PeriodBarDatum[] = useMemo(() => {
    const items: PeriodBarDatum[] = expenseCategories.slice(0, 4).map((c) => {
      const short = c.category.length > 14 ? `${c.category.slice(0, 12)}…` : c.category;
      return {
        label: short,
        displayLabel: short,
        expense: c.total,
        savings: 0,
      };
    });
    for (const goal of personaGoals.slice(0, 2)) {
      const short = goal.title.length > 14 ? `${goal.title.slice(0, 12)}…` : goal.title;
      items.push({
        label: short,
        displayLabel: short,
        expense: 0,
        savings: goal.savedAmount,
      });
    }
    return items.length > 0
      ? items
      : [{ label: 'No Data', displayLabel: isHi ? 'डेटा नहीं' : 'No Data', expense: 0, savings: 0 }];
  }, [expenseCategories, personaGoals, isHi]);

  const activeBars = chartMode === 'period' ? periodData : categoryChartData;
  const maxBarValue = Math.max(
    1000,
    ...activeBars.map((d) => Math.max(d.expense, d.savings)),
  );

  // Donut SVG math (radius = 52, circumference = 2 * pi * 52 = 326.7256)
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const savingsArc = combinedTotal > 0 ? (effectiveSavings / combinedTotal) * circumference : 0;
  const expenseArc = combinedTotal > 0 ? circumference - savingsArc : 0;

  const exportInsightsCsv = () => {
    const lines = ['Section,Label,Type,Amount INR'];
    for (const tx of personaTx) {
      lines.push(`"Ledger","${tx.category.replace(/"/g, '""')}","${tx.type}",${tx.amount}`);
    }
    for (const g of personaGoals) {
      lines.push(`"Savings Goal","${g.title.replace(/"/g, '""')}","saved",${g.savedAmount}`);
      lines.push(`"Savings Goal","${g.title.replace(/"/g, '""')}","target",${g.targetAmount}`);
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = isConsumer ? 'paytm_saarthi_customer_insights.csv' : 'paytm_saarthi_student_insights.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const hasAnyData = personaTx.length > 0 || personaGoals.length > 0;
  const maxCategoryExpense = Math.max(1, ...expenseCategories.map((c) => c.total));

  const insightSummaryPayload = useMemo(
    () => ({
      persona,
      totalExpensesINR: totalExpenses,
      totalInflowsINR: totalInflows,
      totalGoalSavedINR: totalGoalSaved,
      totalGoalTargetINR: totalGoalTarget,
      totalMonthlyLimitINR: totalMonthlyLimit,
      savingsSharePercent: savingsSharePct,
      expenseSharePercent: expenseSharePct,
      periodBreakdown: periodData,
      expenseCategories: expenseCategories.slice(0, 6),
      savingsGoals: personaGoals.map((g) => ({
        title: g.title,
        savedINR: g.savedAmount,
        targetINR: g.targetAmount,
        monthlyLimitINR: g.monthlyLimit,
      })),
    }),
    [
      persona,
      totalExpenses,
      totalInflows,
      totalGoalSaved,
      totalGoalTarget,
      totalMonthlyLimit,
      savingsSharePct,
      expenseSharePct,
      periodData,
      expenseCategories,
      personaGoals,
    ],
  );

  const requestAiFeedback = async (focusMode = aiFocus, skipCache = false) => {
    const cacheKey = `${persona}:${language}:${focusMode}:${JSON.stringify(insightSummaryPayload)}`;
    if (!skipCache && aiCacheRef.current.has(cacheKey)) {
      setAiError(null);
      setAiFeedback(aiCacheRef.current.get(cacheKey)!);
      return;
    }

    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;

    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/student-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          persona,
          language,
          focus: focusMode,
          summary: insightSummaryPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate AI feedback.');
      }
      const typed = data as StudentAiFeedback;
      aiCacheRef.current.set(cacheKey, typed);
      setAiFeedback(typed);
      if (onLogQuery) {
        await onLogQuery(`${isConsumer ? 'Customer' : 'Student'} Insights AI feedback (${focusMode})`);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setAiError(err instanceof Error ? err.message : 'Unable to generate AI insight explanation.');
    } finally {
      if (aiAbortRef.current === controller) {
        setAiLoading(false);
      }
    }
  };

  const speakFeedback = (feedback: StudentAiFeedback) => {
    if (speaking) {
      stopSaarthiVoice();
      setSpeaking(false);
      return;
    }
    const text = `${feedback.overviewExplanation} ${feedback.nextWeekAction}`;
    void speakSaarthiText({
      text,
      language,
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
  };

  return (
    <div className="space-y-6">
      {/* Contextual Hero Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-4">
          <FeatureImage
            src={isConsumer ? MEDIA_ASSETS.consumerFamily : MEDIA_ASSETS.studentCampus}
            alt={
              isConsumer
                ? isHi
                  ? 'पारिवारिक खर्च, मासिक बजट और बचत लक्ष्यों की समीक्षा करते हुए उपभोक्ता'
                  : 'Indian family reviewing monthly household expenses and savings goals'
                : 'College student tracking monthly expenses and savings goals on campus'
            }
            aspectClassName="aspect-[16/10] md:h-full w-full"
          />
        </div>
        <div className="md:col-span-8 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#00BAF2] mb-1">
              {isConsumer
                ? language === 'hi'
                  ? 'व्यक्तिगत एवं पारिवारिक व्यय विश्लेषण'
                  : 'Personal Expense & Savings Analytics'
                : language === 'hi'
                  ? 'छात्र व्यय एवं बचत विश्लेषण'
                  : 'Expense & Savings Analytics'}
            </div>
            <h3 className="font-display text-xl font-bold text-[#002970]">
              {isConsumer
                ? language === 'hi'
                  ? 'कस्टमर इनसाइट्स'
                  : 'Customer Insights'
                : language === 'hi'
                  ? 'स्टूडेंट इनसाइट्स'
                  : 'Student Insights'}
            </h3>
            <p className="text-xs text-slate-600 mt-1 max-w-xl leading-relaxed">
              {isConsumer
                ? language === 'hi'
                  ? 'अपने घरेलू खर्च, मासिक बजट सीमा और बचत लक्ष्यों को इंटरैक्टिव चार्ट के साथ समझें।'
                  : 'Track your household expenses against your savings goals with interactive charts across periods and spending categories.'
                : language === 'hi'
                  ? 'अपने हॉस्टल खर्च, दैनिक बजट, पॉकेट मनी और बचत लक्ष्यों का विज़ुअल चार्ट देखें।'
                  : 'Track your expenses against your savings goals with interactive charts across periods and spending categories.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hasAnyData && (
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void requestAiFeedback(aiFocus)}
                className="btn-paytm-cyan px-4 py-2.5 text-xs"
              >
                <MessageSquareText className="w-3.5 h-3.5" />
                <span>
                  {aiLoading
                    ? isHi
                      ? 'विश्लेषण हो रहा है...'
                      : 'Analyzing...'
                    : isHi
                      ? 'AI से समझें और सुझाव पाएं'
                      : 'Explain & Give AI Feedback'}
                </span>
              </button>
            )}
            {!demoSeeded && !hasAnyData && (
              <button type="button" onClick={() => void onSeedDemo()} className="btn-paytm-cyan px-4 py-2.5 text-xs">
                <Database className="w-3.5 h-3.5" />
                <span>{isHi ? 'सैंपल डेटा लोड करें' : 'Load Sample Data'}</span>
              </button>
            )}
            <button type="button" onClick={exportInsightsCsv} className="btn-paytm-navy px-4 py-2.5 text-xs">
              <Download className="w-3.5 h-3.5 text-[#00BAF2]" />
              <span>{isHi ? 'CSV निर्यात करें' : 'Export CSV'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>
              {isConsumer
                ? isHi
                  ? 'कुल घरेलू खर्च'
                  : 'Total Household Expenses'
                : isHi
                  ? 'कुल छात्र खर्च'
                  : 'Total Student Expenses'}
            </span>
            <TrendingDown className="w-4 h-4 text-[#002970]" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#002970]">
            {formatINR(totalExpenses)}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {personaTx.filter((t) => t.type === 'expense').length}{' '}
            {isHi ? 'खर्च प्रविष्टियां दर्ज' : 'logged expense entries'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>{isHi ? 'कुल बचत (लक्ष्य)' : 'Total Goal Savings'}</span>
            <PiggyBank className="w-4 h-4 text-[#16A34A]" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#16A34A]">
            {formatINR(totalGoalSaved)}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {isHi ? 'लक्ष्य' : 'Target'}: {formatINR(totalGoalTarget)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>
              {isConsumer
                ? isHi
                  ? 'कुल आय / इनफ्लो'
                  : 'Income & Inflows'
                : isHi
                  ? 'पॉकेट मनी / इनफ्लो'
                  : 'Allowance & Inflows'}
            </span>
            <TrendingUp className="w-4 h-4 text-[#00BAF2]" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#002970]">
            {formatINR(totalInflows)}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {isHi ? 'मासिक सीमा' : 'Monthly Limit'}: {formatINR(totalMonthlyLimit)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>{isHi ? 'बचत अनुपात' : 'Savings vs. Expense Share'}</span>
            <BarChart3 className="w-4 h-4 text-[#00BAF2]" />
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#002970]">
            {savingsSharePct}%
          </div>
          <div className="text-xs text-slate-600 mt-1">
            {savingsSharePct >= 50
              ? isHi
                ? 'संतुलित बचत अनुपात'
                : 'Healthy Savings Balance'
              : combinedTotal > 0
                ? isHi
                  ? 'खर्च-प्रधान अवधि'
                  : 'Expense-Heavy Period'
                : isHi
                  ? 'गणना के लिए प्रविष्टि जोड़ें'
                  : 'Add entries to calculate'}
          </div>
        </div>
      </div>

      {!hasAnyData ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
          <h4 className="font-display text-lg font-bold text-[#002970]">
            {isConsumer
              ? isHi
                ? 'अभी तक कोई खर्च या बचत डेटा नहीं है'
                : 'No Expense or Savings Data Yet'
              : isHi
                ? 'अभी तक कोई छात्र खर्च या बचत डेटा नहीं है'
                : 'No Student Expense or Savings Data Yet'}
          </h4>
          <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
            {isConsumer
              ? isHi
                ? 'अपने डैशबोर्ड से खर्च या पारिवारिक बचत लक्ष्य जोड़ें, या तुरंत अपने खर्च और बचत चार्ट देखने के लिए सैंपल डेटा लोड करें।'
                : 'Log an expense or create a family savings goal from your dashboard, or load sample data to view your interactive Expense & Savings charts immediately.'
              : isHi
                ? 'अपने डैशबोर्ड से खर्च या छात्र बचत लक्ष्य जोड़ें, या तुरंत अपने खर्च और बचत चार्ट देखने के लिए सैंपल डेटा लोड करें।'
                : 'Log an expense or create a student savings goal from your dashboard, or load sample student data to view your interactive Expense & Savings charts immediately.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button type="button" onClick={() => void onSeedDemo()} className="btn-paytm-cyan px-5 py-2.5 text-xs">
              <Database className="w-3.5 h-3.5" />
              <span>
                {isConsumer
                  ? isHi
                    ? 'सैंपल डेटा लोड करें'
                    : 'Load Sample Data'
                  : isHi
                    ? 'सैंपल छात्र डेटा लोड करें'
                    : 'Load Sample Student Data'}
              </span>
            </button>
            <button type="button" onClick={onGoToOverview} className="btn-paytm-outline px-5 py-2.5 text-xs">
              <Plus className="w-3.5 h-3.5" />
              <span>{isHi ? 'पहला खर्च या लक्ष्य जोड़ें' : 'Log First Expense or Goal'}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Main Charts Row: Grouped Bar Chart + Allocation Donut Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Grouped Bar Graph of Expense and Savings */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h4 className="text-sm font-bold text-[#002970]">
                    {isHi ? 'खर्च बनाम बचत ग्राफ' : 'Expense & Savings Comparison Graph'}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {isHi ? 'सटीक राशि देखने के लिए बार पर होवर या टैप करें' : 'Hover or tap bars to inspect exact rupee figures'}
                  </p>
                </div>

                <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setChartMode('period');
                      setHoveredIdx(null);
                    }}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      chartMode === 'period' ? 'bg-white text-[#002970] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {isHi ? 'अवधि के अनुसार' : 'By Period'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChartMode('category');
                      setHoveredIdx(null);
                    }}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      chartMode === 'category' ? 'bg-white text-[#002970] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {isHi ? 'श्रेणी और लक्ष्य के अनुसार' : 'By Category & Goal'}
                  </button>
                </div>
              </div>

              {/* SVG Grouped Bar Chart */}
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 600 250"
                  className="w-full min-w-[440px] h-60 select-none"
                  role="img"
                  aria-label="Bar chart comparing student expenses and savings"
                >
                  {/* Horizontal Gridlines & Y-Axis Ticks */}
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                    const y = 200 - ratio * 165;
                    const val = Math.round(maxBarValue * ratio);
                    return (
                      <g key={ratio}>
                        <line x1={64} y1={y} x2={580} y2={y} stroke="#E2E8F0" strokeDasharray={ratio === 0 ? '' : '4 4'} />
                        <text
                          x={56}
                          y={y + 4}
                          textAnchor="end"
                          className="fill-slate-400 text-[10px] font-mono"
                        >
                          ₹{val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                        </text>
                      </g>
                    );
                  })}

                  {/* Bars */}
                  {activeBars.map((d, i) => {
                    const slotWidth = (580 - 74) / activeBars.length;
                    const groupCenter = 74 + slotWidth * i + slotWidth / 2;
                    const barWidth = Math.min(32, Math.max(18, slotWidth * 0.28));
                    const expHeight = (d.expense / maxBarValue) * 165;
                    const savHeight = (d.savings / maxBarValue) * 165;
                    const isHovered = hoveredIdx === i;

                    return (
                      <g
                        key={`${d.label}-${i}`}
                        onMouseEnter={() => setHoveredIdx(i)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        className="cursor-pointer"
                      >
                        {isHovered && (
                          <rect
                            x={groupCenter - barWidth - 10}
                            y={24}
                            width={barWidth * 2 + 24}
                            height={180}
                            rx={8}
                            fill="#F5F9FC"
                          />
                        )}

                        {/* Expense Bar */}
                        <rect
                          x={groupCenter - barWidth - 2}
                          y={200 - expHeight}
                          width={barWidth}
                          height={Math.max(expHeight, d.expense > 0 ? 3 : 0)}
                          rx={4}
                          fill="#002970"
                        />
                        {d.expense > 0 && (
                          <text
                            x={groupCenter - barWidth / 2 - 2}
                            y={Math.max(16, 194 - expHeight)}
                            textAnchor="middle"
                            className="fill-[#002970] text-[10px] font-mono font-semibold"
                          >
                            {formatINR(d.expense)}
                          </text>
                        )}

                        {/* Savings Bar */}
                        <rect
                          x={groupCenter + 2}
                          y={200 - savHeight}
                          width={barWidth}
                          height={Math.max(savHeight, d.savings > 0 ? 3 : 0)}
                          rx={4}
                          fill="#16A34A"
                        />
                        {d.savings > 0 && (
                          <text
                            x={groupCenter + barWidth / 2 + 2}
                            y={Math.max(16, 194 - savHeight)}
                            textAnchor="middle"
                            className="fill-[#16A34A] text-[10px] font-mono font-semibold"
                          >
                            {formatINR(d.savings)}
                          </text>
                        )}

                        <text
                          x={groupCenter}
                          y={224}
                          textAnchor="middle"
                          className="fill-slate-600 text-[11px] font-medium"
                        >
                          {d.displayLabel}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 mt-2 border-t border-slate-100 text-xs">
                <div className="flex items-center gap-5">
                  <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
                    <span className="w-3 h-3 rounded-xs bg-[#002970] inline-block" />
                    <span>{isHi ? 'खर्च' : 'Expenses'}</span>
                  </span>
                  <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
                    <span className="w-3 h-3 rounded-xs bg-[#16A34A] inline-block" />
                    <span>{isHi ? 'बचत और इनफ्लो' : 'Savings & Inflows'}</span>
                  </span>
                </div>
                {hoveredIdx !== null && activeBars[hoveredIdx] && (
                  <span className="font-mono tabular-nums text-slate-600">
                    {activeBars[hoveredIdx].displayLabel}: {isHi ? 'खर्च' : 'Expense'}{' '}
                    {formatINR(activeBars[hoveredIdx].expense)} · {isHi ? 'बचत' : 'Savings'}{' '}
                    {formatINR(activeBars[hoveredIdx].savings)}
                  </span>
                )}
              </div>
            </div>

            {/* Donut Chart: Expense vs. Savings Share */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <h4 className="text-sm font-bold text-[#002970] mb-1">
                  {isHi ? 'खर्च और बचत का अनुपात' : 'Expense vs. Savings Split'}
                </h4>
                <p className="text-xs text-slate-500 mb-5">
                  {isConsumer
                    ? isHi
                      ? 'ट्रैक किए गए घरेलू खर्च और बचत के बीच आनुपातिक हिस्सा'
                      : 'Proportional share across tracked household expenses and savings'
                    : isHi
                      ? 'ट्रैक किए गए छात्र खर्च और बचत के बीच आनुपातिक हिस्सा'
                      : 'Proportional share across tracked student expenses and savings'}
                </p>

                <div className="flex items-center justify-center my-2">
                  <div className="relative w-44 h-44 flex items-center justify-center">
                    <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90" role="img" aria-label="Expense vs savings donut chart">
                      <circle cx="70" cy="70" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="18" />
                      {expenseArc > 0 && (
                        <circle
                          cx="70"
                          cy="70"
                          r={radius}
                          fill="none"
                          stroke="#002970"
                          strokeWidth="18"
                          strokeDasharray={`${expenseArc} ${circumference}`}
                          strokeDashoffset={0}
                        />
                      )}
                      {savingsArc > 0 && (
                        <circle
                          cx="70"
                          cy="70"
                          r={radius}
                          fill="none"
                          stroke="#16A34A"
                          strokeWidth="18"
                          strokeDasharray={`${savingsArc} ${circumference}`}
                          strokeDashoffset={-expenseArc}
                        />
                      )}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-[11px] font-medium text-slate-500">
                        {isHi ? 'बचत हिस्सा' : 'Saved Share'}
                      </span>
                      <span className="font-mono tabular-nums text-2xl font-bold text-[#002970]">
                        {savingsSharePct}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-slate-100 text-xs pt-4 border-t border-slate-100">
                <div className="py-2.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#16A34A]" />
                    <span>{isHi ? 'बचत और लक्ष्य प्रगति' : 'Savings & Goal Progress'}</span>
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[#16A34A]">
                    {formatINR(effectiveSavings)} ({savingsSharePct}%)
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#002970]" />
                    <span>
                      {isConsumer
                        ? isHi
                          ? 'कुल घरेलू खर्च'
                          : 'Total Household Expenses'
                        : isHi
                          ? 'कुल छात्र खर्च'
                          : 'Total Student Expenses'}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[#002970]">
                    {formatINR(totalExpenses)} ({expenseSharePct}%)
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Secondary Charts Row: Expense Categories + Savings Goals Progress */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6">
              <h4 className="text-sm font-bold text-[#002970] mb-4">
                {isConsumer
                  ? isHi
                    ? 'श्रेणी के अनुसार खर्च विवरण'
                    : 'Customer Expense Breakdown by Category'
                  : isHi
                    ? 'श्रेणी के अनुसार खर्च चार्ट'
                    : 'Student Expense Breakdown by Category'}
              </h4>
              {expenseCategories.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  {isHi ? 'अभी तक कोई खर्च दर्ज नहीं है।' : 'No expenses recorded yet.'}
                </p>
              ) : (
                <div className="space-y-3.5">
                  {expenseCategories.map((item) => {
                    const barPct = Math.max(8, Math.round((item.total / maxCategoryExpense) * 100));
                    const shareOfExpense =
                      totalExpenses > 0 ? Math.round((item.total / totalExpenses) * 100) : 0;
                    return (
                      <div key={item.category}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-medium text-slate-700">
                            {item.category} · {item.count}{' '}
                            {isHi ? 'प्रविष्टि' : item.count === 1 ? 'entry' : 'entries'}
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-[#002970]">
                            {formatINR(item.total)} ({shareOfExpense}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-[#00BAF2] rounded-full" style={{ width: `${barPct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6">
              <h4 className="text-sm font-bold text-[#002970] mb-4">
                {isConsumer
                  ? isHi
                    ? 'बचत लक्ष्य प्रगति'
                    : 'Customer Savings Goals Progress'
                  : isHi
                    ? 'छात्र बचत लक्ष्य चार्ट'
                    : 'Student Savings Goals Progress'}
              </h4>
              {personaGoals.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  {isHi
                    ? 'अभी तक कोई बचत लक्ष्य नहीं बना है। डैशबोर्ड और खाता बही टैब से एक जोड़ें।'
                    : 'No savings goals created yet. Add one from the Dashboard & Ledger tab.'}
                </p>
              ) : (
                <div className="space-y-4">
                  {personaGoals.map((goal) => {
                    const pct = Math.min(100, Math.round((goal.savedAmount / Math.max(1, goal.targetAmount)) * 100));
                    return (
                      <div key={goal.id} className="bg-[#F5F9FC] border border-slate-200 rounded-xl p-4">
                        <div className="flex items-center justify-between gap-3 mb-2">
                          <div>
                            <div className="text-sm font-bold text-[#002970]">{goal.title}</div>
                            <div className="text-xs text-slate-500 tabular-nums">
                              {isHi ? 'मासिक सीमा' : 'Monthly Limit'}: {formatINR(goal.monthlyLimit)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onContributeGoal(goal.id, goal.savedAmount + 500)}
                            className="btn-paytm-ghost px-3 py-1.5 text-xs"
                          >
                            {isHi ? '+ ₹500 बचत जोड़ें' : '+ ₹500 Saved'}
                          </button>
                        </div>
                        <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden mb-1.5">
                          <div className="h-full bg-[#16A34A] rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="flex justify-between text-xs font-mono tabular-nums text-slate-600">
                          <span>
                            {formatINR(goal.savedAmount)} {isHi ? 'बचत' : 'saved'}
                          </span>
                          <span>
                            {isHi ? `${formatINR(goal.targetAmount)} का ${pct}%` : `${pct}% of ${formatINR(goal.targetAmount)}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* AI Insight Explanation & Personalized Feedback */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#00BAF2] mb-1">
                  <MessageSquareText className="w-4 h-4" />
                  <span>
                    {isConsumer
                      ? language === 'hi'
                        ? 'AI कस्टमर कोच'
                        : 'AI Insight Explanation & Feedback'
                      : language === 'hi'
                        ? 'AI स्टूडेंट कोच'
                        : 'AI Insight Explanation & Feedback'}
                  </span>
                </div>
                <h4 className="font-display text-base font-bold text-[#002970]">
                  {language === 'hi'
                    ? 'आपके खर्च और बचत चार्ट का आसान विश्लेषण और फीडबैक'
                    : 'Understand Your Charts & Get Practical Spending Feedback'}
                </h4>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg">
                  {(
                    [
                      { id: 'overall', label: language === 'hi' ? 'संपूर्ण विश्लेषण' : 'Overall Insight' },
                      { id: 'reduce_spend', label: language === 'hi' ? 'खर्च नियंत्रण' : 'Cut Expenses' },
                      { id: 'boost_savings', label: language === 'hi' ? 'बचत बढ़ाएं' : 'Boost Savings' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setAiFocus(opt.id);
                        if (aiFeedback) {
                          void requestAiFeedback(opt.id);
                        }
                      }}
                      className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        aiFocus === opt.id ? 'bg-white text-[#002970] shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void requestAiFeedback(aiFocus, Boolean(aiFeedback))}
                  className="btn-paytm-cyan px-4 py-2 text-xs"
                >
                  <MessageSquareText className="w-3.5 h-3.5" />
                  <span>
                    {aiLoading
                      ? language === 'hi'
                        ? 'AI विश्लेषण जारी...'
                        : 'Generating Feedback...'
                      : aiFeedback
                        ? language === 'hi'
                          ? 'रिफ्रेश करें'
                          : 'Refresh Feedback'
                        : language === 'hi'
                          ? 'AI फीडबैक देखें'
                          : 'Explain & Give Feedback'}
                  </span>
                </button>
              </div>
            </div>

            {aiError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626] flex items-center justify-between gap-3">
                <span>{aiError}</span>
                <button
                  type="button"
                  onClick={() => void requestAiFeedback(aiFocus, true)}
                  className="btn-paytm-outline px-3 py-1.5 text-xs shrink-0"
                >
                  <RotateCw className="w-3 h-3" />
                  <span>{isHi ? 'पुनः प्रयास' : 'Retry'}</span>
                </button>
              </div>
            )}

            {!aiFeedback && !aiLoading && !aiError && (
              <div className="bg-[#F5F9FC] border border-slate-200/80 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                  {language === 'hi'
                    ? 'ऊपर दिए गए बटन पर क्लिक करें ताकि AI आपके खर्च और बचत ग्राफ को सरल भाषा में समझाए और आपको बचत बढ़ाने के सुझाव दे।'
                    : isConsumer
                      ? 'Click "Explain & Give Feedback" to have Saarthi AI interpret your expense and savings charts using your exact numbers and suggest practical household budgeting steps.'
                      : 'Click "Explain & Give Feedback" to have Saarthi AI interpret your expense and savings charts using your exact numbers and suggest practical student budgeting steps.'}
                </p>
                <button
                  type="button"
                  onClick={() => void requestAiFeedback(aiFocus)}
                  className="btn-paytm-navy px-4 py-2 text-xs shrink-0"
                >
                  <span>{language === 'hi' ? 'अभी शुरू करें' : 'Analyze My Charts'}</span>
                </button>
              </div>
            )}

            {aiFeedback && (
              <div className="space-y-4">
                <div className="bg-[#EEF6FC] border border-[#00BAF2]/30 rounded-xl p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-[#002970]">
                      {aiFeedback.statusLabel} · {language === 'hi' ? 'सत्यापित डेटा पर आधारित' : 'Grounded in Your Chart Data'}
                    </div>
                    <p className="text-sm text-slate-800 leading-relaxed">{aiFeedback.overviewExplanation}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakFeedback(aiFeedback)}
                    title={speaking ? (isHi ? 'आवाज़ रोकें' : 'Stop audio') : isHi ? 'फीडबैक सुनें' : 'Listen to feedback'}
                    className="btn-paytm-outline px-3 py-2 text-xs shrink-0"
                  >
                    {speaking ? (
                      <Square className="w-3.5 h-3.5 text-[#DC2626] fill-current" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-[#002970]" />
                    )}
                    <span>{speaking ? (isHi ? 'रोकें' : 'Stop') : isHi ? 'सुनें' : 'Speak'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-[#F5F9FC] border border-slate-200 rounded-xl p-4">
                    <h5 className="text-xs font-bold text-[#002970] mb-2.5">
                      {isConsumer
                        ? language === 'hi'
                          ? 'खर्च और घरेलू बजट पर फीडबैक'
                          : 'Spending & Budget Feedback'
                        : language === 'hi'
                          ? 'खर्च और बजट पर फीडबैक'
                          : 'Spending & Allowance Feedback'}
                    </h5>
                    <ul className="space-y-2">
                      {aiFeedback.spendingFeedback.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#002970] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-[#F5F9FC] border border-slate-200 rounded-xl p-4">
                    <h5 className="text-xs font-bold text-[#16A34A] mb-2.5">
                      {language === 'hi' ? 'बचत लक्ष्य सुधार सुझाव' : 'Savings & Goal Coaching'}
                    </h5>
                    <ul className="space-y-2">
                      {aiFeedback.savingsFeedback.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3">
                  <Lightbulb className="w-4 h-4 text-[#00BAF2] shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-700 leading-relaxed">
                    <span className="font-bold text-[#002970]">
                      {language === 'hi' ? 'इस सप्ताह का अगला कदम: ' : 'Recommended Step This Week: '}
                    </span>
                    {aiFeedback.nextWeekAction}
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
