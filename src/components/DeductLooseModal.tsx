import React, { useState, useEffect } from 'react';
import { X, Scissors, Scale, Hash, Ruler, Plus, Minus, Layers } from 'lucide-react';
import { LooseItem } from '../types';
import { formatKg, formatPersianNumber } from '../utils/persian';
import { estimateCopperWeightPerMeter, formatDiameter, formatThickness } from '../utils/copper';

interface DeductLooseModalProps {
  item: LooseItem | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (deductKg: number, notes?: string, deductBranchCount?: number) => void;
}

export const DeductLooseModal: React.FC<DeductLooseModalProps> = ({
  item,
  isOpen,
  onClose,
  onConfirm,
}) => {
  const isBranchLoose = Boolean(
    item &&
      ((typeof item.branchCount === 'number' && item.branchCount > 0) ||
        item.originType === 'opened_branch' ||
        item.code.startsWith('LSE-BRN'))
  );

  const hasExactBranchCount = Boolean(item && typeof item.branchCount === 'number' && item.branchCount > 0);
  const weightPerMeter = item ? estimateCopperWeightPerMeter(item.diameter, item.thickness) : 0;
  const branchLength = item?.branchLengthMeters || 6;
  const estWeightPerBranch = (weightPerMeter || 0.13) * branchLength;

  const totalBranches = item
    ? hasExactBranchCount
      ? item.branchCount!
      : isBranchLoose
      ? Math.max(1, Math.round(item.weightKg / (estWeightPerBranch || 0.8)))
      : 0
    : 0;

  const avgWeightPerBranch =
    totalBranches > 0 && item ? item.weightKg / totalBranches : estWeightPerBranch;

  const [mode, setMode] = useState<'count' | 'kg' | 'meters'>('kg');
  const [countInput, setCountInput] = useState<string>('1');
  const [deductKgInput, setDeductKgInput] = useState<string>('5');
  const [metersInput, setMetersInput] = useState<string>('6');
  const [notes, setNotes] = useState<string>('');

  useEffect(() => {
    if (item && isOpen) {
      if (isBranchLoose && totalBranches > 0) {
        setMode('count');
        setCountInput('1');
        const initialWeight = Math.min(item.weightKg, Math.round(avgWeightPerBranch * 100) / 100);
        setDeductKgInput(initialWeight > 0 ? initialWeight.toString() : Math.min(5, item.weightKg).toString());
        setMetersInput(branchLength.toString());
      } else {
        setMode('kg');
        setCountInput('1');
        const suggested = Math.min(5, item.weightKg);
        setDeductKgInput((Math.round(suggested * 100) / 100).toString());
        setMetersInput('10');
      }
      setNotes('');
    }
  }, [item, isOpen, isBranchLoose, totalBranches, avgWeightPerBranch, branchLength]);

  useEffect(() => {
    if (!item) return;

    if (mode === 'count' && isBranchLoose && totalBranches > 0) {
      const count = parseInt(countInput, 10) || 0;
      if (count > 0) {
        if (count >= totalBranches) {
          setDeductKgInput(item.weightKg.toString());
        } else {
          const calculatedKg = Math.min(
            item.weightKg,
            Math.round(count * avgWeightPerBranch * 100) / 100
          );
          setDeductKgInput(calculatedKg.toString());
        }
      }
    } else if (mode === 'meters') {
      const meters = parseFloat(metersInput) || 0;
      if (meters > 0 && weightPerMeter > 0) {
        const calculatedKg = Math.min(
          item.weightKg,
          Math.round(meters * weightPerMeter * 100) / 100
        );
        setDeductKgInput(calculatedKg.toString());
      }
    }
  }, [item, mode, countInput, metersInput, isBranchLoose, totalBranches, avgWeightPerBranch, weightPerMeter]);

  if (!isOpen || !item) return null;

  const currentCount = parseInt(countInput, 10) || 0;
  const deductKg = parseFloat(deductKgInput) || 0;
  const remainingWeight = Math.max(0, Math.round((item.weightKg - deductKg) * 100) / 100);

  const inferredDeductCount = isBranchLoose
    ? mode === 'count'
      ? Math.min(totalBranches, Math.max(1, currentCount))
      : Math.min(
          totalBranches,
          Math.max(1, Math.round(deductKg / (avgWeightPerBranch || 1)))
        )
    : undefined;

  const remainingBranches =
    isBranchLoose && inferredDeductCount !== undefined
      ? remainingWeight <= 0.01
        ? 0
        : Math.max(0, totalBranches - inferredDeductCount)
      : undefined;

  const handleCountChange = (newCount: number) => {
    const validCount = Math.max(1, Math.min(totalBranches, newCount));
    setCountInput(validCount.toString());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (deductKg <= 0 || deductKg > item.weightKg) return;

    const sizeText = `سایز ${formatDiameter(item.diameter)} / ضخامت ${formatThickness(item.thickness)}`;
    let defaultNote = '';
    if (isBranchLoose && mode === 'count' && inferredDeductCount !== undefined) {
      defaultNote = `خروج ${formatPersianNumber(inferredDeductCount)} شاخه (${deductKg} کیلوگرم) — ${sizeText}`;
    } else if (mode === 'meters') {
      defaultNote = `خروج ${metersInput} متر (${deductKg} کیلوگرم) — ${sizeText}`;
    } else {
      defaultNote = `خروج ${deductKg} کیلوگرم از خورده‌فروشی — ${sizeText}`;
    }

    onConfirm(
      deductKg,
      notes.trim() || defaultNote,
      isBranchLoose ? inferredDeductCount : undefined
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="shrink-0 bg-gradient-to-l from-amber-600 to-amber-700 text-white p-4 sm:p-5 flex items-center justify-between">
          <div className="flex items-center space-x-2 space-x-reverse">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Scissors className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base">
                {isBranchLoose ? 'خروج / برداشت از شاخه خورده‌فروشی' : 'خروج / برداشت از بار خورده‌فروشی'}
              </h3>
              <p className="text-[11px] text-amber-100">
                {isBranchLoose
                  ? 'خروج بر اساس تعداد شاخه، وزن (کیلوگرم) یا متراژ'
                  : 'ثبت خروج جزئی بر اساس وزن (کیلوگرم) یا متراژ'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white p-1.5 hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden text-right">
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
            {/* Info Card */}
            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between items-center font-black text-slate-900">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-amber-600" />
                  <span>بار خورده: {item.code}</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-bold text-[10px]">
                  برند {item.brand}
                </span>
              </div>

              {isBranchLoose ? (
                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200/60 text-center">
                  <div className="p-1.5 bg-white rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 block">
                      {hasExactBranchCount ? 'تعداد شاخه موجود' : 'تعداد شاخه (~تخمینی)'}
                    </span>
                    <span className="font-black text-amber-700 text-xs sm:text-sm">
                      {formatPersianNumber(totalBranches)} شاخه
                    </span>
                  </div>
                  <div className="p-1.5 bg-white rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 block">طول هر شاخه</span>
                    <span className="font-black text-slate-800 text-xs sm:text-sm">
                      {formatPersianNumber(branchLength)} متر
                    </span>
                  </div>
                  <div className="p-1.5 bg-white rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 block">وزن کل فعلی</span>
                    <span className="font-black text-slate-800 text-xs sm:text-sm">
                      {formatKg(item.weightKg)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200/60 text-center">
                  <div className="p-1.5 bg-white rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 block">ضخامت</span>
                    <span className="font-black text-slate-800 text-xs">
                      {formatThickness(item.thickness)}
                    </span>
                  </div>
                  <div className="p-1.5 bg-white rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 block">قطر / سایز</span>
                    <span className="font-black text-slate-800 text-xs">
                      {formatDiameter(item.diameter)}
                    </span>
                  </div>
                  <div className="p-1.5 bg-white rounded-xl border border-slate-100">
                    <span className="text-[10px] text-slate-400 block">وزن فعلی</span>
                    <span className="font-black text-amber-700 text-xs">
                      {formatKg(item.weightKg)}
                    </span>
                  </div>
                </div>
              )}

              <div className="text-[11px] text-slate-500 flex items-center justify-between pt-0.5">
                <span>
                  سایز: {formatThickness(item.thickness)} / {formatDiameter(item.diameter)}
                </span>
                {isBranchLoose && (
                  <span className="font-semibold text-slate-600">
                    میانگین هر شاخه: ~{formatKg(Math.round(avgWeightPerBranch * 100) / 100)}
                  </span>
                )}
              </div>
            </div>

            {/* Mode Selector */}
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">
                روش خروج / برداشت:
              </label>
              <div className={`grid ${isBranchLoose ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5 bg-slate-100 p-1 rounded-2xl`}>
                {isBranchLoose && (
                  <button
                    type="button"
                    onClick={() => setMode('count')}
                    className={`py-2 px-1 text-xs font-black rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1 ${
                      mode === 'count'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Hash className="w-3.5 h-3.5" />
                    <span>تعداد شاخه</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setMode('kg')}
                  className={`py-2 px-1 text-xs font-black rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1 ${
                    mode === 'kg'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>کیلوگرم (Kg)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('meters')}
                  className={`py-2 px-1 text-xs font-black rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1 ${
                    mode === 'meters'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>متراژ (Meters)</span>
                </button>
              </div>
            </div>

            {/* Mode 1: Branch Count Input (for branch loose items) */}
            {isBranchLoose && mode === 'count' && (
              <div className="space-y-2.5 bg-amber-50/50 p-3.5 rounded-2xl border border-amber-200/70 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-black text-amber-950">
                    تعداد شاخه خروجی / برداشتی:
                  </label>
                  <span className="text-[11px] text-amber-800 font-bold">
                    حداکثر: {formatPersianNumber(totalBranches)} شاخه
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCountChange(currentCount - 1)}
                    disabled={currentCount <= 1}
                    className="w-10 h-10 rounded-xl bg-white border border-amber-300 text-amber-800 hover:bg-amber-100 disabled:opacity-40 flex items-center justify-center cursor-pointer transition-colors shadow-2xs shrink-0"
                  >
                    <Minus className="w-4 h-4" />
                  </button>

                  <input
                    type="number"
                    min="1"
                    max={totalBranches}
                    required
                    value={countInput}
                    onChange={(e) => setCountInput(e.target.value)}
                    className="flex-1 py-2 px-3 bg-white rounded-xl border border-amber-300 text-center text-base font-black text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500/30"
                    placeholder="مثال: ۵"
                  />

                  <button
                    type="button"
                    onClick={() => handleCountChange(currentCount + 1)}
                    disabled={currentCount >= totalBranches}
                    className="w-10 h-10 rounded-xl bg-white border border-amber-300 text-amber-800 hover:bg-amber-100 disabled:opacity-40 flex items-center justify-center cursor-pointer transition-colors shadow-2xs shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Quick Select Presets */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {[1, 2, 5, 10]
                    .filter((n) => n <= totalBranches)
                    .map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => handleCountChange(n)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                          currentCount === n
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-white text-slate-700 border-amber-200 hover:bg-amber-100/60'
                        }`}
                      >
                        {formatPersianNumber(n)} شاخه
                      </button>
                    ))}
                  {totalBranches > 1 && (
                    <button
                      type="button"
                      onClick={() => handleCountChange(totalBranches)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer mr-auto ${
                        currentCount === totalBranches
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white text-amber-800 border-amber-300 hover:bg-amber-100/80'
                      }`}
                    >
                      تمام شاخه‌ها ({formatPersianNumber(totalBranches)})
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Mode 2: Meters Input */}
            {mode === 'meters' && (
              <div className="space-y-2.5 bg-slate-50 p-3.5 rounded-2xl border border-slate-200 animate-in fade-in">
                <label className="block text-xs font-black text-slate-800">
                  متراژ مورد نیاز (متر):
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  value={metersInput}
                  onChange={(e) => setMetersInput(e.target.value)}
                  className="w-full p-2.5 bg-white rounded-xl border border-slate-300 text-sm font-black text-slate-900 focus:outline-hidden focus:border-amber-500 dir-ltr text-right"
                  placeholder="مثلاً ۲۰ متر"
                />
                <div className="text-[11px] text-slate-500 flex items-center justify-between">
                  <span>تخمین وزن هر متر (سایز {item.diameter}):</span>
                  <span className="font-bold text-slate-800">~{weightPerMeter} کیلوگرم/متر</span>
                </div>
              </div>
            )}

            {/* Weight Field */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-black text-slate-800">
                  وزن کل برداشتی / خروجی (کیلوگرم):
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-500">
                    {mode === 'count' ? '(محاسبه‌شده بر اساس تعداد شاخه)' : '(قابل تغییر طبق ترازو)'}
                  </span>
                  {mode === 'kg' && (
                    <button
                      type="button"
                      onClick={() => setDeductKgInput(item.weightKg.toString())}
                      className="px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer"
                    >
                      خروج کل وزن
                    </button>
                  )}
                </div>
              </div>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  min="0.05"
                  max={item.weightKg}
                  required
                  value={deductKgInput}
                  onChange={(e) => setDeductKgInput(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-300 text-sm font-black text-slate-900 focus:outline-hidden focus:border-amber-500 dir-ltr text-right"
                  placeholder="مثلاً ۵"
                />
                <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">Kg</span>
              </div>
            </div>

            {/* Weight & Branch Preview */}
            <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-2xl text-xs space-y-1.5">
              <div className="flex justify-between text-slate-700">
                <span>مقدار خروجی / برداشتی:</span>
                <span className="font-black text-rose-600">
                  {isBranchLoose && mode === 'count' && inferredDeductCount !== undefined
                    ? `${formatPersianNumber(inferredDeductCount)} شاخه | `
                    : ''}
                  {formatKg(deductKg)}
                </span>
              </div>
              <div className="flex justify-between text-slate-900 font-bold border-t border-amber-200/80 pt-1.5">
                <span>باقیمانده در خورده‌فروشی:</span>
                <span className="text-emerald-700 font-black">
                  {remainingWeight <= 0.01 ? (
                    '۰ کیلوگرم (خروج کامل از لیست)'
                  ) : isBranchLoose && remainingBranches !== undefined ? (
                    `${formatPersianNumber(remainingBranches)} شاخه (${formatKg(remainingWeight)})`
                  ) : (
                    formatKg(remainingWeight)
                  )}
                </span>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                توضیحات / نام خریدار (اختیاری):
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="مثلاً: فروش ۵ شاخه به آقای رضایی"
                className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-800"
              />
            </div>
          </div>

          {/* Submit Actions - Always visible pinned footer */}
          <div className="shrink-0 px-4 sm:px-6 py-3.5 bg-white flex justify-end space-x-2 space-x-reverse border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={deductKg <= 0 || deductKg > item.weightKg}
              className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-black text-xs shadow-md cursor-pointer transition-all"
            >
              {remainingWeight <= 0.01 ? 'ثبت خروج کامل' : 'ثبت خروج و کسر موجودی'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
