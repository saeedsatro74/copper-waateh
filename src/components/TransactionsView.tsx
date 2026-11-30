import React, { useState, useMemo } from 'react';
import {
  ArrowDownRight,
  ArrowUpLeft,
  ArrowRightLeft,
  User,
  Search,
  Handshake,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { formatKg, formatToman, formatPersianNumber, getDateTimeStringFromId } from '../utils/persian';

type TxFilter = 'all' | 'entry' | 'exit' | 'pallet_unpack' | 'reel_unpack' | 'consignment';

export const TransactionsView: React.FC = () => {
  const { state, currentUser, deleteTransaction } = useInventory();
  const [expandedTxIds, setExpandedTxIds] = useState<Record<string, boolean>>({});
  const [filterType, setFilterType] = useState<TxFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const isManager = currentUser?.role === 'manager' || currentUser?.role === 'admin';

  const toggleExpand = (id: string) => {
    setExpandedTxIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const sortedTransactions = useMemo(() => {
    return [...(state.transactions || [])]
      .map((tx, origIndex) => {
        const match = tx.id.match(/\d{12,}/);
        const ts = match ? parseInt(match[0], 10) : 0;
        return { tx, ts, origIndex };
      })
      .sort((a, b) => {
        if (b.ts !== a.ts) return b.ts - a.ts;
        return a.origIndex - b.origIndex;
      })
      .map((item) => item.tx);
  }, [state.transactions]);

  const counts = useMemo(() => {
    const c = { all: sortedTransactions.length, entry: 0, exit: 0, pallet_unpack: 0, reel_unpack: 0, consignment: 0 };
    sortedTransactions.forEach((tx) => {
      if (tx.type === 'entry') c.entry++;
      else if (tx.type === 'exit') c.exit++;
      else if (tx.type === 'pallet_unpack') c.pallet_unpack++;
      else if (tx.type === 'reel_unpack') c.reel_unpack++;
      else if (tx.type === 'consignment_out' || tx.type === 'consignment_return') c.consignment++;
    });
    return c;
  }, [sortedTransactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedTransactions.filter((tx) => {
      if (filterType === 'consignment') {
        if (tx.type !== 'consignment_out' && tx.type !== 'consignment_return') return false;
      } else if (filterType !== 'all' && tx.type !== filterType) {
        return false;
      }
      if (!q) return true;
      return (
        (tx.title || '').toLowerCase().includes(q) ||
        (tx.details || '').toLowerCase().includes(q) ||
        (tx.buyerOrSupplier || '').toLowerCase().includes(q) ||
        (tx.invoiceNumber || '').toLowerCase().includes(q) ||
        (tx.registeredBy || '').toLowerCase().includes(q) ||
        (tx.itemSummaries || []).some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [sortedTransactions, filterType, searchQuery]);

  const getTypeMeta = (type: string) => {
    switch (type) {
      case 'entry':
        return {
          label: 'ورود',
          cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
          icon: <ArrowDownRight className="w-3 h-3 shrink-0 text-emerald-600" />,
        };
      case 'exit':
        return {
          label: 'خروج',
          cls: 'bg-rose-50 text-rose-700 border border-rose-200',
          icon: <ArrowUpLeft className="w-3 h-3 shrink-0 text-rose-600" />,
        };
      case 'pallet_unpack':
        return {
          label: 'تفکیک پالت',
          cls: 'bg-amber-50 text-amber-800 border border-amber-200',
          icon: <ArrowRightLeft className="w-3 h-3 shrink-0 text-amber-600" />,
        };
      case 'reel_unpack':
        return {
          label: 'تفکیک خورده',
          cls: 'bg-orange-50 text-orange-800 border border-orange-200',
          icon: <ArrowRightLeft className="w-3 h-3 shrink-0 text-orange-600" />,
        };
      case 'consignment_out':
        return {
          label: 'خروج امانی',
          cls: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
          icon: <Handshake className="w-3 h-3 shrink-0 text-indigo-600" />,
        };
      case 'consignment_return':
        return {
          label: 'بازگشت امانی',
          cls: 'bg-teal-50 text-teal-700 border border-teal-200',
          icon: <RotateCcw className="w-3 h-3 shrink-0 text-teal-600" />,
        };
      default:
        return {
          label: 'تراکنش',
          cls: 'bg-slate-50 text-slate-700 border border-slate-200',
          icon: <ArrowRightLeft className="w-3 h-3 shrink-0 text-slate-600" />,
        };
    }
  };

  return (
    <div className="space-y-3 pb-16 text-right">
      {/* Filter & Search Bar */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'all', label: `همه (${formatPersianNumber(counts.all)})` },
                { key: 'entry', label: `ورود (${formatPersianNumber(counts.entry)})` },
                { key: 'exit', label: `خروج (${formatPersianNumber(counts.exit)})` },
                { key: 'pallet_unpack', label: `تفکیک پالت (${formatPersianNumber(counts.pallet_unpack)})` },
                { key: 'reel_unpack', label: `تفکیک خورده (${formatPersianNumber(counts.reel_unpack)})` },
                { key: 'consignment', label: `امانی (${formatPersianNumber(counts.consignment)})` },
              ] as { key: TxFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterType(tab.key)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                  filterType === tab.key
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو در شرح، طرف حساب، شماره..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:border-amber-500"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Dense Table Form */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse min-w-[960px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs font-black">
                <th className="py-3 px-3 w-12 text-center">ردیف</th>
                <th className="py-3 px-4 w-44">زمان و تاریخ (تهران)</th>
                <th className="py-3 px-3 w-32">نوع تراکنش</th>
                <th className="py-3 px-4">شرح تراکنش</th>
                <th className="py-3 px-3 w-36">ثبت‌کننده / ادمین</th>
                <th className="py-3 px-3 w-36">طرف حساب</th>
                <th className="py-3 px-3 w-28 text-left">وزن</th>
                <th className="py-3 px-4 w-32 text-left">مبلغ کل</th>
                {isManager && <th className="py-3 px-2 w-12 text-center">حذف</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={isManager ? 9 : 8} className="py-12 text-center text-slate-400 font-bold">
                    {searchQuery || filterType !== 'all'
                      ? 'تراکنشی با این فیلتر یافت نشد.'
                      : 'هیچ تراکنشی در سیستم ثبت نشده است.'}
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx, idx) => {
                  const meta = getTypeMeta(tx.type);
                  const isExpanded = !!expandedTxIds[tx.id];
                  const tehranDisplayTime = getDateTimeStringFromId(tx.id) || tx.timestamp;

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Row Index */}
                      <td className="py-2.5 px-3 text-center font-bold text-slate-400">
                        {formatPersianNumber(filteredTransactions.length - idx)}
                      </td>

                      {/* Timestamp (Always Asia/Tehran from epoch ID when available) */}
                      <td className="py-2.5 px-4 font-medium text-slate-600 whitespace-nowrap dir-ltr text-right tabular-nums">
                        {tehranDisplayTime}
                      </td>

                      {/* Transaction Type Badge */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold text-[10px] ${meta.cls}`}
                        >
                          {meta.icon}
                          <span>{meta.label}</span>
                        </span>
                      </td>

                      {/* Title & Details */}
                      <td
                        className="py-2.5 px-4 cursor-pointer select-none align-middle min-w-[260px] max-w-[380px]"
                        onClick={() => toggleExpand(tx.id)}
                        title="کلیک کنید تا جزئیات بیشتر باز/بسته شود"
                      >
                        <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <span className={isExpanded ? 'whitespace-normal' : 'line-clamp-1'}>
                            {tx.title}
                          </span>
                          {tx.invoiceNumber && (
                            <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded text-[9px] font-black shrink-0">
                              {tx.invoiceNumber}
                            </span>
                          )}
                        </div>
                        {tx.details && (
                          <div
                            className={`text-[11px] mt-1 transition-all ${
                              isExpanded
                                ? 'whitespace-normal break-words text-slate-700 bg-amber-50/60 p-2 rounded-lg border border-amber-200/40'
                                : 'line-clamp-2 text-slate-600 leading-relaxed'
                            }`}
                          >
                            {tx.details}
                          </div>
                        )}
                        {isExpanded && tx.itemSummaries && tx.itemSummaries.length > 0 && (
                          <ul className="mt-1.5 space-y-1 text-[10px] text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200/70">
                            {tx.itemSummaries.map((sum, sIdx) => (
                              <li key={sIdx} className="leading-relaxed">
                                • {sum}
                              </li>
                            ))}
                          </ul>
                        )}
                        {!isExpanded &&
                          ((tx.details && tx.details.length > 70) ||
                            (tx.itemSummaries && tx.itemSummaries.length > 0)) && (
                            <span className="text-[9px] text-amber-600 font-black hover:underline mt-0.5 block">
                              مشاهده جزئیات کامل...
                            </span>
                          )}
                      </td>

                      {/* Registered By */}
                      <td className="py-2.5 px-3 font-bold text-slate-800 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>{tx.registeredBy}</span>
                        </div>
                      </td>

                      {/* Buyer Or Supplier */}
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap font-medium truncate max-w-[140px]" title={tx.buyerOrSupplier}>
                        {tx.buyerOrSupplier || '-'}
                      </td>

                      {/* Total Weight */}
                      <td className="py-2.5 px-3 text-left font-black text-amber-950 whitespace-nowrap">
                        {tx.totalWeightKg > 0 ? formatKg(tx.totalWeightKg) : '-'}
                      </td>

                      {/* Total Price */}
                      <td className="py-2.5 px-4 text-left font-bold text-emerald-800 whitespace-nowrap">
                        {tx.totalPrice ? formatToman(tx.totalPrice) : '-'}
                      </td>

                      {isManager && (
                        <td className="py-2.5 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => deleteTransaction(tx.id)}
                            className="p-1 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="حذف تراکنش"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
