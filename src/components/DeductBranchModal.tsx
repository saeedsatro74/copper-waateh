import React, { useState, useEffect } from 'react';
import { X, Scissors, Scale, Hash, Ruler, Plus, Minus, ArrowRightLeft, Layers } from 'lucide-react';
import { BranchItem } from '../types';
import { formatKg, formatPersianNumber } from '../utils/persian';
import { estimateCopperWeightPerMeter } from '../utils/copper';

interface DeductBranchModalProps {
  branch: BranchItem | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (
    deductKg: number,
    notes?: string,
    deductCount?: number,
    keepInBundle?: boolean
  ) => void;
}

export const DeductBranchModal: React.FC<DeductBranchModalProps> = ({
  branch,
  isOpen,
  onClose,
  onConfirm,
}) => {
  const [mode, setMode] = useState<'count' | 'kg' | 'meters'>('count');
  const [countInput, setCountInput] = useState<string>('1');
  const [deductKgInput, setDeductKgInput] = useState<string>('5');
  const [metersInput, setMetersInput] = useState<string>('6');
  const [keepInBundle, setKeepInBundle] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>('');

  const totalCount = branch?.count || 1;
  const totalWeight = branch?.totalWeightKg || 0;
  const avgWeightPerBranch = totalCount > 0 ? totalWeight / totalCount : 0;
  const weightPerMeter = branch ? estimateCopperWeightPerMeter(branch.diameter, branch.thickness) : 0;
  const branchLength = branch?.lengthMeters || 6;

  // Initialize or reset form when modal opens
  useEffect(() => {
    if (branch && isOpen) {
      setMode('count');
      setCountInput('1');
      const initialWeight = Math.round(avgWeightPerBranch * 100) / 100;
      setDeductKgInput(initialWeight > 0 ? initialWeight.toString() : '5');
      setMetersInput(branchLength.toString());
      setKeepInBundle(true);
      setNotes('');
    }
  }, [branch, isOpen]);

  // Recalculate weight when count or meters change
  useEffect(() => {
    if (!branch) return;

    if (mode === 'count') {
      const count = parseInt(countInput, 10) || 0;
      if (count > 0) {
        const calculatedKg = Math.round(count * avgWeightPerBranch * 100) / 100;
        setDeductKgInput(calculatedKg.toString());
      }
    } else if (mode === 'meters') {
      const meters = parseFloat(metersInput) || 0;
      if (meters > 0) {
        const calculatedKg = Math.round(meters * weightPerMeter * 100) / 100;
        setDeductKgInput(calculatedKg.toString());
      }
    }
  }, [branch, mode, countInput, metersInput, avgWeightPerBranch, weightPerMeter]);

  if (!isOpen || !branch) return null;

  const currentCount = parseInt(countInput, 10) || 0;
  const deductKg = parseFloat(deductKgInput) || 0;
  const remainingWeight = Math.max(0, Math.round((branch.totalWeightKg - deductKg) * 100) / 100);
  const remainingCount = Math.max(0, branch.count - (mode === 'count' ? currentCount : Math.ceil(deductKg / (avgWeightPerBranch || 1))));

  const handleCountChange = (newCount: number) => {
    const validCount = Math.max(1, Math.min(branch.count, newCount));
    setCountInput(validCount.toString());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (deductKg <= 0 || deductKg > branch.totalWeightKg) return;

    const countToDeduct = mode === 'count' ? currentCount : Math.min(branch.count, Math.max(1, Math.round(deductKg / (avgWeightPerBranch || 1))));

    let defaultNote = '';
    if (mode === 'count') {
      defaultNote = `برداشت ${formatPersianNumber(countToDeduct)} شاخه (${deductKg} کیلوگرم) ${keepInBundle && remainingCount > 0 ? `و باقیمانده ${formatPersianNumber(remainingCount)} شاخه در بندیل` : 'و انتقال باقیمانده به خورده‌فروشی'}`;
    } else if (mode === 'meters') {
      defaultNote = `برداشت ${metersInput} متر (معادل ${deductKg} کیلوگرم) ${keepInBundle && remainingCount > 0 ? 'از بندیل شاخه' : 'و انتقال باقیمانده به خورده‌فروشی'}`;
    } else {
      defaultNote = `برداشت ${deductKg} کیلوگرم مس شاخه ${keepInBundle && remainingCount > 0 ? 'از بندیل' : 'و انتقال باقیمانده به خورده‌فروشی'}`;
    }

    const notesText = notes.trim() || defaultNote;
    onConfirm(deductKg, notesText, countToDeduct, keepInBundle);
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
              <h3 className="font-black text-sm sm:text-base">برداشت از بندیل شاخه</h3>
              <p className="text-[11px] text-amber-100">برداشت بر اساس تعداد شاخه، وزن یا متراژ</p>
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
          {/* Branch Info Card */}
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2 text-xs">
            <div className="flex justify-between items-center font-black text-slate-900">
              <span className="flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-amber-600" />
                <span>بندیل: {branch.code}</span>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-bold text-[10px]">
                برند {branch.brand}
              </span>
            </div>
            
            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200/60 text-center">
              <div className="p-1.5 bg-white rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 block">تعداد موجود</span>
                <span className="font-black text-slate-800 text-xs sm:text-sm text-amber-700">
                  {formatPersianNumber(branch.count)} شاخه
                </span>
              </div>
              <div className="p-1.5 bg-white rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 block">طول هر شاخه</span>
                <span className="font-black text-slate-800 text-xs sm:text-sm">
                  {formatPersianNumber(branchLength)} متر
                </span>
              </div>
              <div className="p-1.5 bg-white rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 block">وزن کل بندیل</span>
                <span className="font-black text-slate-800 text-xs sm:text-sm">
                  {formatKg(branch.totalWeightKg)}
                </span>
              </div>
            </div>
            
            <div className="text-[11px] text-slate-500 flex items-center justify-between pt-0.5">
              <span>سایز: {branch.thickness}mm / {branch.diameter}</span>
              <span className="font-semibold text-slate-600">
                میانگین هر شاخه: ~{formatKg(avgWeightPerBranch)}
              </span>
            </div>
          </div>

          {/* Mode Selector (Branch Count vs Kg vs Meters) */}
          <div>
            <label className="block text-xs font-black text-slate-800 mb-1.5">
              روش برداشت از بندیل:
            </label>
            <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl">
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

          {/* Mode 1: BRANCH COUNT INPUT */}
          {mode === 'count' && (
            <div className="space-y-2.5 bg-amber-50/50 p-3.5 rounded-2xl border border-amber-200/70 animate-in fade-in">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-black text-amber-950">
                  تعداد شاخه برداشتی:
                </label>
                <span className="text-[11px] text-amber-800 font-bold">
                  حداکثر: {formatPersianNumber(branch.count)} شاخه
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
                  max={branch.count}
                  required
                  value={countInput}
                  onChange={(e) => setCountInput(e.target.value)}
                  className="flex-1 py-2 px-3 bg-white rounded-xl border border-amber-300 text-center text-base font-black text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500/30"
                  placeholder="مثال: ۵"
                />

                <button
                  type="button"
                  onClick={() => handleCountChange(currentCount + 1)}
                  disabled={currentCount >= branch.count}
                  className="w-10 h-10 rounded-xl bg-white border border-amber-300 text-amber-800 hover:bg-amber-100 disabled:opacity-40 flex items-center justify-center cursor-pointer transition-colors shadow-2xs shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Quick Select Presets */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {[1, 2, 5, 10].filter((n) => n <= branch.count).map((n) => (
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
                {branch.count > 1 && (
                  <button
                    type="button"
                    onClick={() => handleCountChange(branch.count)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer mr-auto ${
                      currentCount === branch.count
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white text-amber-800 border-amber-300 hover:bg-amber-100/80'
                    }`}
                  >
                    تمام شاخه‌ها ({formatPersianNumber(branch.count)})
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Mode 2: METERS INPUT */}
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
                <span>تخمین وزن هر متر (سایز {branch.diameter}):</span>
                <span className="font-bold text-slate-800">~{weightPerMeter} کیلوگرم/متر</span>
              </div>
            </div>
          )}

          {/* WEIGHT FIELD (AUTOMATICALLY CALCULATED BUT USER-ADJUSTABLE) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-black text-slate-800">
                وزن کل برداشتی (کیلوگرم):
              </label>
              <span className="text-[10px] text-slate-500">
                {mode === 'count' ? '(محاسبه‌شده بر اساس تعداد شاخه)' : '(قابل تغییر طبق باسکول/ترازو)'}
              </span>
            </div>
            <div className="relative">
              <input
                type="number"
                step="0.01"
                min="0.05"
                max={branch.totalWeightKg}
                required
                value={deductKgInput}
                onChange={(e) => setDeductKgInput(e.target.value)}
                className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-300 text-sm font-black text-slate-900 focus:outline-hidden focus:border-amber-500 dir-ltr text-right"
                placeholder="مثلاً ۱۰"
              />
              <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">Kg</span>
            </div>
          </div>

          {/* Destination of Remaining Branches (Keep in bundle vs Move to Loose) */}
          {remainingWeight > 0 && remainingCount > 0 && (
            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
              <span className="block text-xs font-black text-slate-800">
                وضعیت باقیمانده شاخه‌ها پس از برداشت:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <label
                  onClick={() => setKeepInBundle(true)}
                  className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-colors ${
                    keepInBundle
                      ? 'bg-amber-50/80 border-amber-300 text-amber-950 font-black'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100/60'
                  }`}
                >
                  <input
                    type="radio"
                    name="keepInBundle"
                    checked={keepInBundle}
                    onChange={() => setKeepInBundle(true)}
                    className="text-amber-600 focus:ring-amber-500"
                  />
                  <span>کاهش موجودی همین بندیل (باقی ماندن {formatPersianNumber(remainingCount)} شاخه)</span>
                </label>

                <label
                  onClick={() => setKeepInBundle(false)}
                  className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition-colors ${
                    !keepInBundle
                      ? 'bg-amber-50/80 border-amber-300 text-amber-950 font-black'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100/60'
                  }`}
                >
                  <input
                    type="radio"
                    name="keepInBundle"
                    checked={!keepInBundle}
                    onChange={() => setKeepInBundle(false)}
                    className="text-amber-600 focus:ring-amber-500"
                  />
                  <span>انتقال باقیمانده به بخش خورده‌فروشی</span>
                </label>
              </div>
            </div>
          )}

          {/* Preview Card */}
          <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-2xl text-xs space-y-1.5">
            <div className="flex justify-between text-slate-700">
              <span>مقدار برداشتی:</span>
              <span className="font-black text-rose-600">
                {mode === 'count' && `${formatPersianNumber(currentCount)} شاخه | `}
                {formatKg(deductKg)}
              </span>
            </div>
            
            <div className="flex justify-between text-slate-900 font-bold border-t border-amber-200/80 pt-1.5">
              <span>باقیمانده بندیل:</span>
              <span className="text-emerald-700 font-black">
                {formatPersianNumber(remainingCount)} شاخه ({formatKg(remainingWeight)})
              </span>
            </div>

            {remainingWeight > 0 && !keepInBundle && (
              <p className="text-[11px] text-amber-900 pt-1 font-semibold leading-relaxed">
                ⚡ باقیمانده بندیل شاخه ({formatKg(remainingWeight)}) به طور خودکار به دسته <b>خورده‌فروشی</b> منتقل خواهد شد.
              </p>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              توضیحات (اختیاری):
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثلاً: تحویل به مشتری / فاکتور ۱۰۲"
              className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-800"
            />
          </div>

          </div>

          {/* Actions - Always visible pinned footer */}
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
              disabled={deductKg <= 0 || deductKg > branch.totalWeightKg}
              className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-black text-xs shadow-md cursor-pointer transition-all"
            >
              {keepInBundle && remainingCount > 0
                ? 'ثبت و کاهش تعداد شاخه‌ها'
                : 'ثبت و انتقال باقیمانده به خورده'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
