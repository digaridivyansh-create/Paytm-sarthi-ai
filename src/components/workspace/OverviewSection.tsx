import React, { useState } from 'react';
import { BookOpen, Database, Plus, Trash2, TrendingUp } from 'lucide-react';
import { formatINR } from '../../lib/analytics';
import { PERSONA_LABELS } from '../../lib/i18n';
import { PERSONA_IMAGE } from '../../lib/mediaAssets';
import { FeatureImage } from '../FeatureImage';
import type {
  AppLanguage,
  PersonaType,
  SavingsGoal,
  TransactionRecord,
  VerifiedMetricsSummary,
} from '../../types';

interface OverviewSectionProps {
  language: AppLanguage;
  persona: PersonaType;
  demoSeeded: boolean;
  metrics: VerifiedMetricsSummary;
  transactions: TransactionRecord[];
  goals: SavingsGoal[];
  onSeedDemo: () => Promise<void>;
  onAddTransaction: (tx: Omit<TransactionRecord, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  onDeleteTransaction: (txId: string) => Promise<void>;
  onAddGoal: (goal: Omit<SavingsGoal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onContributeGoal: (goalId: string, nextAmount: number) => Promise<void>;
}

const LITERACY_MODULES = [
  {
    title: 'APR vs. Flat Interest Rate',
    hiTitle: 'APR बनाम फ्लैट ब्याज दर',
    body: 'Flat interest charges interest on the full starting loan amount throughout the tenure, whereas APR (Annual Percentage Rate) reflects the reducing balance plus fees — always compare loans using KFS APR.',
    hiBody: 'फ्लैट ब्याज में पूरी अवधि के लिए शुरुआती लोन राशि पर ब्याज लगता है, जबकि APR घटते बैलेंस और शुल्क को दिखाता है — हमेशा KFS में APR से तुलना करें।',
  },
  {
    title: 'Education Loan Moratorium',
    hiTitle: 'एजुकेशन लोन मोराटोरियम',
    body: 'During your study period plus 6–12 months grace, EMIs are paused. Paying simple interest during this period prevents interest capitalization and lowers future EMIs.',
    hiBody: 'पढ़ाई की अवधि और उसके बाद 6–12 महीनों तक EMI रुकी रहती है। इस दौरान साधारण ब्याज चुकाने से आगे की EMI काफी कम रहती है।',
  },
  {
    title: 'UPI & Emergency Buffer Rule',
    hiTitle: 'UPI और इमरजेंसी फंड नियम',
    body: 'Keep 3 months of essential hostel or household expenses separate from daily UPI spending accounts to avoid high-cost short-term borrowing.',
    hiBody: 'दैनिक UPI खर्च से अलग कम से कम 3 महीने का आवश्यक हॉस्टल या घरेलू खर्च इमरजेंसी फंड के रूप में सुरक्षित रखें।',
  },
];

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  language,
  persona,
  demoSeeded,
  metrics,
  transactions,
  goals,
  onSeedDemo,
  onAddTransaction,
  onDeleteTransaction,
  onAddGoal,
  onContributeGoal,
}) => {
  const hi = language === 'hi';
  const [txType, setTxType] = useState<'sale' | 'expense' | 'refund'>(
    persona === 'consumer' || persona === 'student' ? 'expense' : 'sale',
  );
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(
    persona === 'consumer' ? 'Household Groceries' : persona === 'student' ? 'Hostel & Mess' : 'Daily Store Sales',
  );
  const [outlet, setOutlet] = useState(persona === 'large_business' ? 'South Delhi Flagship' : 'Main Counter');
  const [paymentMode, setPaymentMode] = useState<TransactionRecord['paymentMode']>('UPI');
  const [dayLabel, setDayLabel] = useState('Today');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('25000');
  const [goalMonthlyLimit, setGoalMonthlyLimit] = useState('8000');

  const filteredTx = transactions.filter((t) =>
    persona === 'large_business'
      ? t.persona === 'large_business' || t.persona === 'small_merchant'
      : t.persona === persona,
  );

  const filteredGoals = goals.filter((g) => (persona === 'student' ? g.persona === 'student' : g.persona === 'consumer'));

  const handleTxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!num || num <= 0) return;
    setSubmitting(true);
    try {
      await onAddTransaction({
        persona,
        type: txType,
        amount: num,
        category: category.trim() || 'General',
        outlet: outlet.trim() || 'Primary',
        paymentMode,
        note: note.trim() || 'Logged in Paytm Saarthi workspace',
        dayLabel,
        hourBucket: new Date().getHours(),
      });
      setAmount('');
      setNote('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    await onAddGoal({
      persona: persona === 'student' ? 'student' : 'consumer',
      title: goalTitle.trim(),
      category: persona === 'student' ? 'Student Fund' : 'Family Budget',
      targetAmount: Math.max(500, Number(goalTarget) || 25000),
      savedAmount: 0,
      monthlyLimit: Math.max(0, Number(goalMonthlyLimit) || 5000),
    });
    setGoalTitle('');
  };

  const maxCatTotal = Math.max(1, ...metrics.categoryBreakdown.map((c) => c.total));
  const personaImg = PERSONA_IMAGE[persona];
  const personaText = PERSONA_LABELS[persona];

  const translateDay = (d: string) => {
    if (!hi) return d;
    if (d === 'Today') return 'आज';
    if (d === 'Yesterday') return 'कल';
    if (d === 'This Week') return 'इस सप्ताह';
    return d;
  };

  const translateType = (t: string) => {
    if (!hi) return t;
    if (t === 'sale') return 'बिक्री / आय';
    if (t === 'expense') return 'खर्च';
    if (t === 'refund') return 'रिफंड';
    return t;
  };

  return (
    <div className="space-y-6">
      {/* Contextual Persona Visual Header */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-4">
          <FeatureImage src={personaImg.src} alt={personaImg.alt} aspectClassName="aspect-[16/10] md:h-full w-full" />
        </div>
        <div className="md:col-span-8 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#00BAF2] mb-1">
              {hi ? personaText.subtitleHi : personaText.subtitleEn}
            </div>
            <h2 className="font-display text-xl font-bold text-[#002970]">
              {hi ? personaText.hi : personaText.en}
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-xl">
              {persona === 'small_merchant'
                ? hi
                  ? 'रियल-टाइम में अधिकृत दैनिक बिक्री, पीक शॉपिंग घंटे और कैशफ्लो ट्रैक करें।'
                  : 'Track authorized daily sales, peak shopping hours, and cashflow in real time.'
                : persona === 'large_business'
                  ? hi
                    ? 'मल्टी-आउटलेट सेटलमेंट, ऑपरेटिंग मार्जिन और एंटरप्राइज़ रिपोर्टिंग देखें।'
                    : 'Consolidated branch settlements, operating margins, and enterprise reporting.'
                  : persona === 'consumer'
                    ? hi
                      ? 'मासिक खर्च समझें, पारिवारिक बजट सुरक्षित रखें और इमरजेंसी फंड बनाएं।'
                      : 'Understand monthly spending, protect your household budget, and build emergency buffers.'
                    : hi
                      ? 'हॉस्टल भत्ता, बचत लक्ष्य और जिम्मेदार शिक्षा वित्त की योजना बनाएं।'
                      : 'Plan hostel allowances, savings milestones, and responsible education finance.'}
            </p>
          </div>
          {!demoSeeded && transactions.length === 0 && (
            <button type="button" onClick={() => void onSeedDemo()} className="btn-paytm-navy px-4 py-2.5 text-xs">
              <Database className="w-3.5 h-3.5 text-[#00BAF2]" />
              <span>{hi ? 'नमूना डेटा लोड करें' : 'Load Sample Data'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">
            {persona === 'consumer' || persona === 'student'
              ? hi
                ? 'कुल आय / इनफ्लो'
                : 'Total Inflows'
              : hi
                ? 'अधिकृत कुल बिक्री'
                : 'Authorized Total Sales'}
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#002970]">
            {formatINR(metrics.totalSales)}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {hi ? 'आज' : 'Today'}: {formatINR(metrics.todaySales)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">{hi ? 'कुल खर्च' : 'Connected Expenses'}</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#002970]">
            {formatINR(metrics.totalExpenses)}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {hi ? 'रिफंड' : 'Refunds'}: {formatINR(metrics.totalRefunds)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">
            {persona === 'consumer' || persona === 'student'
              ? hi
                ? 'शुद्ध शेष राशि'
                : 'Net Balance'
              : hi
                ? 'शुद्ध ऑपरेटिंग कैशफ्लो'
                : 'Net Operating Cashflow'}
          </div>
          <div
            className={`font-mono tabular-nums text-2xl font-bold ${
              metrics.netCashflow >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
            }`}
          >
            {formatINR(metrics.netCashflow)}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {metrics.transactionCount} {hi ? 'सत्यापित प्रविष्टियाँ' : 'verified entries'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500 mb-1">
            {persona === 'small_merchant' || persona === 'large_business'
              ? hi
                ? 'पीक बिक्री समय'
                : 'Peak Sales Window'
              : hi
                ? 'मुख्य खर्च श्रेणी'
                : 'Top Spend Category'}
          </div>
          <div className="text-lg font-bold text-[#002970] truncate">
            {persona === 'small_merchant' || persona === 'large_business' ? metrics.peakHourRange : metrics.topCategory}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {persona === 'small_merchant' || persona === 'large_business'
              ? `${hi ? 'कल से तुलना' : 'Day-over-day'}: ${metrics.salesDeltaPercent >= 0 ? '+' : ''}${metrics.salesDeltaPercent}%`
              : `${hi ? 'सक्रिय लोन' : 'Active Loans'}: ${metrics.activeLoanCount}`}
          </div>
        </div>
      </div>

      {/* Category Breakdown Chart + Log New Transaction */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#002970]">
              {hi ? 'श्रेणी के अनुसार विवरण' : 'Category Breakdown'}
            </h3>
            <TrendingUp className="w-4 h-4 text-[#00BAF2]" />
          </div>
          {metrics.categoryBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {hi
                ? 'श्रेणी ट्रेंड देखने के लिए पहला लेनदेन जोड़ें या नमूना डेटा लोड करें।'
                : 'Log your first transaction or load sample data to view category trends.'}
            </p>
          ) : (
            <div className="space-y-3.5">
              {metrics.categoryBreakdown.map((item) => {
                const widthPct = Math.max(8, Math.round((item.total / maxCatTotal) * 100));
                return (
                  <div key={`${item.type}-${item.category}`}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 truncate pr-2">
                        {item.category} ({translateType(item.type)})
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#002970]">
                        {formatINR(item.total)}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          item.type === 'sale' ? 'bg-[#00BAF2]' : item.type === 'refund' ? 'bg-[#D97706]' : 'bg-[#002970]'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Add Transaction Form */}
        <form onSubmit={handleTxSubmit} className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
          <h3 className="text-sm font-bold text-[#002970] mb-4">
            {hi ? 'नया अधिकृत भुगतान / खर्च दर्ज करें' : 'Log Authorized Payment / Expense'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
            <div>
              <label className="block text-xs text-slate-600 mb-1">{hi ? 'प्रकार' : 'Type'}</label>
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value as 'sale' | 'expense' | 'refund')}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="sale">{hi ? 'बिक्री / आय' : 'Sale / Inflow'}</option>
                <option value="expense">{hi ? 'खर्च' : 'Expense'}</option>
                <option value="refund">{hi ? 'रिफंड' : 'Refund'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">{hi ? 'राशि (₹)' : 'Amount (₹)'}</label>
              <input
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="1250"
                required
                className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">{hi ? 'भुगतान माध्यम' : 'Payment Mode'}</label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as TransactionRecord['paymentMode'])}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="Paytm Soundbox">Paytm Soundbox</option>
                <option value="UPI">UPI</option>
                <option value="QR">QR</option>
                <option value="Card">{hi ? 'कार्ड' : 'Card'}</option>
                <option value="NetBanking">NetBanking</option>
                <option value="Cash">{hi ? 'नकद (Cash)' : 'Cash'}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
            <div>
              <label className="block text-xs text-slate-600 mb-1">{hi ? 'श्रेणी' : 'Category'}</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">{hi ? 'आउटलेट / दुकान' : 'Outlet / Merchant'}</label>
              <input
                type="text"
                value={outlet}
                onChange={(e) => setOutlet(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">{hi ? 'दिन' : 'Day'}</label>
              <select
                value={dayLabel}
                onChange={(e) => setDayLabel(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="Today">{hi ? 'आज' : 'Today'}</option>
                <option value="Yesterday">{hi ? 'कल' : 'Yesterday'}</option>
                <option value="This Week">{hi ? 'इस सप्ताह' : 'This Week'}</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={hi ? 'वैकल्पिक टिप्पणी (जैसे: शाम की डेयरी बिक्री)' : 'Optional note (e.g., Evening rush dairy batch)'}
              className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
            <button type="submit" disabled={submitting} className="btn-paytm-cyan px-5 py-2 text-xs">
              <Plus className="w-3.5 h-3.5" />
              <span>{submitting ? (hi ? 'सहेजा जा रहा है...' : 'Saving...') : hi ? 'प्रविष्टि जोड़ें' : 'Add Entry'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Consumer & Student Savings Goals + Financial Literacy */}
      {(persona === 'consumer' || persona === 'student') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
            <h3 className="text-sm font-bold text-[#002970] mb-4">
              {persona === 'student'
                ? hi
                  ? 'छात्र बचत लक्ष्य एवं मासिक भत्ता सीमा'
                  : 'Student Savings Goals & Allowance Limit'
                : hi
                  ? 'पारिवारिक बजट और बचत लक्ष्य'
                  : 'Family Budget & Savings Goals'}
            </h3>

            <div className="space-y-3 mb-5">
              {filteredGoals.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {hi ? 'अभी तक कोई बचत लक्ष्य नहीं बनाया गया है।' : 'No savings goals created yet.'}
                </p>
              ) : (
                filteredGoals.map((goal) => {
                  const pct = Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100));
                  return (
                    <div key={goal.id} className="bg-[#F5F9FC] border border-slate-200 rounded-xl p-4">
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <div>
                          <div className="text-sm font-bold text-[#002970]">{goal.title}</div>
                          <div className="text-xs text-slate-500 tabular-nums">
                            {hi ? 'मासिक सीमा' : 'Monthly Limit'}: {formatINR(goal.monthlyLimit)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onContributeGoal(goal.id, goal.savedAmount + 500)}
                          className="btn-paytm-ghost px-3 py-1.5 text-xs"
                        >
                          {hi ? '+ ₹500 बचत' : '+ ₹500 Saved'}
                        </button>
                      </div>
                      <div className="h-2 bg-slate-200 rounded-full overflow-hidden mb-1.5">
                        <div className="h-full bg-[#16A34A] rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex justify-between text-xs font-mono tabular-nums text-slate-600">
                        <span>
                          {formatINR(goal.savedAmount)} {hi ? 'बचत' : 'saved'}
                        </span>
                        <span>
                          {pct}% {hi ? 'कुल' : 'of'} {formatINR(goal.targetAmount)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleGoalSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-4 border-t border-slate-100">
              <input
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder={hi ? 'लक्ष्य का नाम (जैसे: परीक्षा फंड)' : 'Goal title (e.g. Exam Fund)'}
                required
                className="sm:col-span-2 px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <input
                type="number"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                placeholder={hi ? 'लक्ष्य ₹' : 'Target ₹'}
                className="px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
              <button type="submit" className="btn-paytm-navy px-3 py-2 text-xs">
                {hi ? 'लक्ष्य बनाएं' : 'Create Goal'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <BookOpen className="w-4 h-4 text-[#00BAF2]" />
              <h3 className="text-sm font-bold text-[#002970]">
                {persona === 'student'
                  ? hi
                    ? 'छात्र वित्तीय साक्षरता एवं लाभ'
                    : 'Student Financial Literacy & Benefits'
                  : hi
                    ? 'व्यक्तिगत वित्त साक्षरता'
                    : 'Personal Finance Literacy'}
              </h3>
            </div>
            <div className="space-y-3">
              {LITERACY_MODULES.map((m) => (
                <div key={m.title} className="bg-[#F5F9FC] border border-slate-200/80 rounded-xl p-3.5">
                  <div className="text-xs font-bold text-[#002970] mb-1">{hi ? m.hiTitle : m.title}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">{hi ? m.hiBody : m.body}</p>
                </div>
              ))}
              {persona === 'student' && (
                <div className="bg-[#EEF6FC] border border-[#00BAF2]/30 rounded-xl p-3.5">
                  <div className="text-xs font-bold text-[#002970] mb-1">
                    {hi ? 'कैंपस एवं छात्र ऑफर (पार्टनर आधारित)' : 'Campus & Student Offers (Partner-Subject)'}
                  </div>
                  <p className="text-xs text-slate-700">
                    {hi
                      ? 'जीरो-फीस कैंपस कैंटीन QR भुगतान · किताब एवं स्टेशनरी कैशबैक · एजुकेशन लोन तैयारी गाइड।'
                      : 'Zero-fee campus canteen QR payments · Textbook & stationery cashback experiments · Guided education loan readiness checklist.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Transaction Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#002970]">
            {hi ? 'अधिकृत लेजर इतिहास' : 'Authorized Ledger History'}
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {filteredTx.length} {hi ? 'प्रविष्टियाँ' : 'rows'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5F9FC] text-[11px] font-semibold text-slate-500 border-b border-slate-200">
                <th className="py-2.5 px-4">{hi ? 'दिन / आउटलेट' : 'Day / Outlet'}</th>
                <th className="py-2.5 px-4">{hi ? 'श्रेणी' : 'Category'}</th>
                <th className="py-2.5 px-4">{hi ? 'माध्यम' : 'Mode'}</th>
                <th className="py-2.5 px-4">{hi ? 'प्रकार' : 'Type'}</th>
                <th className="py-2.5 px-4 text-right">{hi ? 'राशि' : 'Amount'}</th>
                <th className="py-2.5 px-4 text-right">{hi ? 'कार्य' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredTx.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    {hi
                      ? 'इस वर्ग में अभी कोई प्रविष्टि नहीं है। ऊपर से जोड़ें या नमूना डेटा लोड करें।'
                      : 'No records in this persona yet. Add an entry above or load sample data.'}
                  </td>
                </tr>
              ) : (
                filteredTx.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#002970]">{tx.outlet}</div>
                      <div className="text-slate-500">{translateDay(tx.dayLabel)}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800">{tx.category}</div>
                      <div className="text-slate-400 truncate max-w-[200px]">{tx.note}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {tx.paymentMode === 'Cash' && hi ? 'नकद (Cash)' : tx.paymentMode}
                    </td>
                    <td className="py-3 px-4 capitalize font-medium text-slate-700">{translateType(tx.type)}</td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                        tx.type === 'sale'
                          ? 'text-[#16A34A]'
                          : tx.type === 'refund'
                            ? 'text-[#D97706]'
                            : 'text-[#002970]'
                      }`}
                    >
                      {tx.type === 'sale' ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void onDeleteTransaction(tx.id)}
                        aria-label={hi ? 'प्रविष्टि हटाएं' : 'Delete entry'}
                        className="p-1.5 text-slate-400 hover:text-[#DC2626] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
