import React, { useState } from 'react';
import { AlertTriangle, Download, PackagePlus, Plus } from 'lucide-react';
import { formatINR } from '../../lib/analytics';
import { MEDIA_ASSETS } from '../../lib/mediaAssets';
import { FeatureImage } from '../FeatureImage';
import type { AppLanguage, ProductItem, VerifiedMetricsSummary } from '../../types';

interface ProductsAndBiSectionProps {
  mode: 'products' | 'bi';
  language: AppLanguage;
  products: ProductItem[];
  metrics: VerifiedMetricsSummary;
  onAddProduct: (item: Omit<ProductItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onRestockProduct: (productId: string, newStock: number) => Promise<void>;
}

export const ProductsAndBiSection: React.FC<ProductsAndBiSectionProps> = ({
  mode,
  language,
  products,
  metrics,
  onAddProduct,
  onRestockProduct,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Daily Staples');
  const [unitPrice, setUnitPrice] = useState('120');
  const [unitsSoldWeek, setUnitsSoldWeek] = useState('25');
  const [stockLeft, setStockLeft] = useState('18');
  const [velocity, setVelocity] = useState<'best_seller' | 'steady' | 'slow_moving'>('steady');
  const [refundThreshold, setRefundThreshold] = useState(5000);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onAddProduct({
      name: name.trim(),
      category: category.trim() || 'General',
      unitPrice: Math.max(0, Number(unitPrice) || 0),
      unitsSoldWeek: Math.max(0, Number(unitsSoldWeek) || 0),
      stockLeft: Math.max(0, Number(stockLeft) || 0),
      velocity,
    });
    setName('');
  };

  const exportBiCsv = () => {
    const header = 'Outlet,Authorized Sales INR,Connected Expenses INR,Transactions\n';
    const rows = metrics.outletBreakdown
      .map((o) => `"${o.outlet.replace(/"/g, '""')}",${o.sales},${o.expenses},${o.txCount}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'paytm_saarthi_bi_report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  if (mode === 'products') {
    const isHi = language === 'hi';
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-4">
            <FeatureImage
              src={MEDIA_ASSETS.merchantKirana}
              alt={isHi ? 'POS इन्वेंटरी और दैनिक बिक्री का प्रबंधन करते हुए व्यापारी' : 'Merchant managing POS inventory and daily store sales'}
              aspectClassName="aspect-[16/10] md:h-full w-full"
            />
          </div>
          <div className="md:col-span-8 p-6 flex flex-col justify-center">
            <h3 className="font-display text-lg font-bold text-[#002970] mb-1">
              {isHi
                ? 'कनेक्टेड POS और आइटम-स्तरीय इन्वेंटरी इनसाइट्स'
                : 'Connected POS & Item-Level Inventory Insights'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              <strong>{isHi ? 'कनेक्टेड POS प्रकटीकरण:' : 'Connected POS Disclosure:'}</strong>{' '}
              {isHi
                ? 'केवल पेमेंट फ़ीड से अलग-अलग SKU की पहचान नहीं हो सकती। नीचे दिया गया उत्पाद प्रदर्शन आपके कनेक्टेड POS / इन्वेंटरी डेटा का उपयोग करके सर्वाधिक बिकने वाले और धीमी गति वाले स्टॉक को अलग करता है।'
                : 'Payment feeds alone cannot identify individual SKUs. Product performance below uses your connected POS / inventory item data to separate best sellers from slow-moving stock.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#002970]">
                {isHi ? 'प्रोडक्ट प्रदर्शन और स्टॉक अलर्ट' : 'POS Product Performance & Stock Health'}
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {products.length} {isHi ? 'आइटम (SKU)' : 'SKUs'}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F5F9FC] text-[11px] font-semibold text-slate-500 border-b border-slate-200">
                    <th className="py-2.5 px-4">{isHi ? 'प्रोडक्ट' : 'Product'}</th>
                    <th className="py-2.5 px-4 text-right">{isHi ? 'यूनिट मूल्य' : 'Unit Price'}</th>
                    <th className="py-2.5 px-4 text-right">{isHi ? 'बिक्री (7 दिन)' : 'Sold (7d)'}</th>
                    <th className="py-2.5 px-4 text-right">{isHi ? 'बचा स्टॉक' : 'Stock Left'}</th>
                    <th className="py-2.5 px-4">{isHi ? 'ट्रेंड' : 'Trend'}</th>
                    <th className="py-2.5 px-4 text-right">{isHi ? 'रीस्टॉक' : 'Restock'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {products.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        {isHi
                          ? 'अभी तक कोई POS आइटम लॉग नहीं है। दाईं ओर से आइटम जोड़ें या सैंपल डेटा लोड करें।'
                          : 'No POS items logged yet. Add an item on the right or load sample pilot data.'}
                      </td>
                    </tr>
                  ) : (
                    products.map((prod) => (
                      <tr key={prod.id}>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#002970]">{prod.name}</div>
                          <div className="text-slate-500">{prod.category}</div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">{formatINR(prod.unitPrice)}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">{prod.unitsSoldWeek}</td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                            prod.stockLeft <= 12 ? 'text-[#DC2626]' : 'text-slate-700'
                          }`}
                        >
                          {prod.stockLeft} {prod.stockLeft <= 12 ? (isHi ? '(कम)' : '(Low)') : ''}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`font-semibold ${
                              prod.velocity === 'best_seller'
                                ? 'text-[#16A34A]'
                                : prod.velocity === 'slow_moving'
                                  ? 'text-[#D97706]'
                                  : 'text-slate-600'
                            }`}
                          >
                            {prod.velocity === 'best_seller'
                              ? isHi
                                ? 'सर्वाधिक बिक्री'
                                : 'Best Seller'
                              : prod.velocity === 'slow_moving'
                                ? isHi
                                  ? 'धीमी गति'
                                  : 'Slow Moving'
                                : isHi
                                  ? 'स्थिर'
                                  : 'Steady'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => void onRestockProduct(prod.id, prod.stockLeft + 20)}
                            className="btn-paytm-ghost px-2.5 py-1 text-xs"
                          >
                            <PackagePlus className="w-3 h-3" />
                            <span>+20</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <form onSubmit={handleCreateProduct} className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <h3 className="text-sm font-bold text-[#002970]">{isHi ? 'नया POS आइटम जोड़ें' : 'Add POS Item'}</h3>
            <div>
              <label className="block text-xs text-slate-600 mb-1">{isHi ? 'आइटम का नाम' : 'Item Name'}</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder={isHi ? 'टाटा नमक 1kg' : 'Tata Salt 1kg'}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">{isHi ? 'श्रेणी' : 'Category'}</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs text-slate-600 mb-1">{isHi ? 'कीमत ₹' : 'Price ₹'}</label>
                <input
                  type="number"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">{isHi ? 'बिक्री/सप्ताह' : 'Sold/Wk'}</label>
                <input
                  type="number"
                  value={unitsSoldWeek}
                  onChange={(e) => setUnitsSoldWeek(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">{isHi ? 'स्टॉक' : 'Stock'}</label>
                <input
                  type="number"
                  value={stockLeft}
                  onChange={(e) => setStockLeft(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">{isHi ? 'बिक्री की गति' : 'Movement Classification'}</label>
              <select
                value={velocity}
                onChange={(e) => setVelocity(e.target.value as 'best_seller' | 'steady' | 'slow_moving')}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="best_seller">{isHi ? 'सर्वाधिक बिक्री (Best Seller)' : 'Best Seller'}</option>
                <option value="steady">{isHi ? 'स्थिर (Steady)' : 'Steady'}</option>
                <option value="slow_moving">{isHi ? 'धीमी गति (Slow Moving)' : 'Slow Moving'}</option>
              </select>
            </div>
            <button type="submit" className="btn-paytm-cyan w-full py-2.5 text-xs">
              <Plus className="w-3.5 h-3.5" />
              <span>{isHi ? 'POS आइटम सेव करें' : 'Save POS Item'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Large-Business Intelligence Mode (PDF Page 12)
  const isHi = language === 'hi';
  const marginPct =
    metrics.totalSales > 0 ? Math.round((metrics.netCashflow / metrics.totalSales) * 1000) / 10 : 0;
  const anomalyTriggered = metrics.totalRefunds > refundThreshold;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-4">
          <FeatureImage
            src={MEDIA_ASSETS.businessBi}
            alt={isHi ? 'मल्टी-आउटलेट राजस्व और लाभ-हानि की समीक्षा करती एंटरप्राइज़ टीम' : 'Enterprise retail analytics team reviewing multi-outlet revenue and P&L'}
            aspectClassName="aspect-[16/10] md:h-full w-full"
          />
        </div>
        <div className="md:col-span-8 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-bold text-[#002970]">
              {isHi ? 'एंटरप्राइज़ बिज़नेस इंटेलिजेंस और कनेक्टेड P&L' : 'Enterprise Business Intelligence & Connected P&L'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {isHi
                ? 'केवल पेमेंट फ़ीड पूर्ण लाभ-हानि (P&L) नहीं है; गणना में कनेक्टेड खर्च, इन्वेंटरी और आउटलेट डेटा शामिल होता है।'
                : 'Payment feeds alone are not a full P&L; calculations combine connected expense, inventory & outlet data.'}
            </p>
          </div>
          <button type="button" onClick={exportBiCsv} className="btn-paytm-navy px-4 py-2.5 text-xs">
            <Download className="w-3.5 h-3.5 text-[#00BAF2]" />
            <span>{isHi ? 'आउटलेट CSV निर्यात करें' : 'Export Outlet CSV'}</span>
          </button>
        </div>
      </div>

      {/* Profit & Loss Summary + Configurable Anomaly Alert */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6">
          <h4 className="text-sm font-bold text-[#002970] mb-4">
            {isHi ? 'कनेक्टेड लाभ और हानि (P&L) विवरण' : 'Connected Profit & Loss Statement'}
          </h4>
          <div className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-600">{isHi ? 'सकल अधिकृत राजस्व (Gross Revenue)' : 'Gross Authorized Revenue'}</span>
              <span className="font-mono tabular-nums font-semibold text-[#002970]">{formatINR(metrics.totalSales)}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-600">{isHi ? 'कनेक्टेड COGS, पेरोल और संचालन खर्च' : 'Connected COGS, Payroll & Operating Expenses'}</span>
              <span className="font-mono tabular-nums text-[#DC2626]">- {formatINR(metrics.totalExpenses)}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-600">{isHi ? 'रिफंड और समायोजन' : 'Refunds & Adjustments'}</span>
              <span className="font-mono tabular-nums text-[#D97706]">- {formatINR(metrics.totalRefunds)}</span>
            </div>
            <div className="pt-3 flex justify-between text-sm font-bold">
              <span className="text-[#002970]">
                {isHi ? `शुद्ध परिचालन मार्जिन (${marginPct}%)` : `Net Operating Margin (${marginPct}%)`}
              </span>
              <span className={`font-mono tabular-nums ${metrics.netCashflow >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                {formatINR(metrics.netCashflow)}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-bold text-[#002970]">
              {isHi ? 'कॉन्फ़िगरेबल अनियमितता अलर्ट नियम' : 'Configurable Anomaly Alert Rule'}
            </h4>
            <AlertTriangle className={`w-4 h-4 ${anomalyTriggered ? 'text-[#DC2626]' : 'text-[#16A34A]'}`} />
          </div>
          <label className="block text-xs text-slate-600 mb-2 tabular-nums">
            {isHi ? 'जब कुल रिफंड इससे अधिक हो तो अलर्ट दें:' : 'Alert when cumulative refunds exceed:'}{' '}
            <strong>{formatINR(refundThreshold)}</strong>
          </label>
          <input
            type="range"
            min={1000}
            max={25000}
            step={500}
            value={refundThreshold}
            onChange={(e) => setRefundThreshold(Number(e.target.value))}
            className="w-full accent-[#00BAF2] mb-4"
          />
          <div
            className={`p-3.5 rounded-xl border text-xs ${
              anomalyTriggered
                ? 'bg-red-50 border-red-200 text-[#DC2626]'
                : 'bg-emerald-50 border-emerald-200 text-[#16A34A]'
            }`}
          >
            {anomalyTriggered
              ? isHi
                ? `जोखिम संकेतक सक्रिय: रिफंड (${formatINR(metrics.totalRefunds)}) निर्धारित सीमा (${formatINR(refundThreshold)}) से अधिक हैं। ब्रांच सेटलमेंट लॉग की जांच करें।`
                : `Risk Indicator Active: Refunds (${formatINR(metrics.totalRefunds)}) exceed threshold (${formatINR(refundThreshold)}). Review branch settlement logs.`
              : isHi
                ? `सामान्य स्थिति: रिफंड (${formatINR(metrics.totalRefunds)}) आपकी निर्धारित सीमा (${formatINR(refundThreshold)}) से कम हैं।`
                : `Nominal: Refunds (${formatINR(metrics.totalRefunds)}) remain below your configured threshold (${formatINR(refundThreshold)}).`}
          </div>
        </div>
      </div>

      {/* Multi-Outlet Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h4 className="text-sm font-bold text-[#002970]">
            {isHi ? 'आउटलेट और ब्रांच प्रदर्शन तुलना' : 'Outlet & Branch Performance Comparison'}
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5F9FC] text-[11px] font-semibold text-slate-500 border-b border-slate-200">
                <th className="py-2.5 px-4">{isHi ? 'आउटलेट / ब्रांच' : 'Outlet / Branch'}</th>
                <th className="py-2.5 px-4 text-right">{isHi ? 'अधिकृत बिक्री' : 'Authorized Sales'}</th>
                <th className="py-2.5 px-4 text-right">{isHi ? 'खर्च' : 'Expenses'}</th>
                <th className="py-2.5 px-4 text-right">{isHi ? 'शुद्ध योगदान' : 'Net Contribution'}</th>
                <th className="py-2.5 px-4 text-right">{isHi ? 'लेन-देन संख्या' : 'Tx Count'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {metrics.outletBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    {isHi ? 'अभी तक कोई आउटलेट डेटा उपलब्ध नहीं है।' : 'No outlet data available yet.'}
                  </td>
                </tr>
              ) : (
                metrics.outletBreakdown.map((row) => (
                  <tr key={row.outlet}>
                    <td className="py-3 px-4 font-semibold text-[#002970]">{row.outlet}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#16A34A]">{formatINR(row.sales)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">{formatINR(row.expenses)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#002970]">
                      {formatINR(row.sales - row.expenses)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">{row.txCount}</td>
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
