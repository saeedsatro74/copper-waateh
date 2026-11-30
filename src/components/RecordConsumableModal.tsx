import React, { useState, useMemo, useEffect } from 'react';
import { X, Wrench, CheckCircle2, PackageCheck, AlertCircle } from 'lucide-react';
import {
  Brand,
  Thickness,
  Diameter,
  Category,
  THICKNESS_OPTIONS,
  DIAMETER_OPTIONS,
} from '../types';
import { useInventory } from '../context/InventoryContext';
import { formatKg, formatPersianNumber } from '../utils/persian';
import { formatThickness, formatDiameter } from '../utils/copper';

interface RecordConsumableModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type SourceMode =
  | 'reel'
  | 'loose'
  | 'coil_carton'
  | 'coil'
  | 'branch'
  | 'pallet'
  | 'coil_pallet'
  | 'manual';

interface StockChoice {
  key: string;
  category: Category;
  id: string;
  subItemId?: string;
  code: string;
  label: string;
  brand: Brand;
  thickness: Thickness;
  diameter: Diameter;
  weightKg: number;
  extraCount?: number;
}

export const RecordConsumableModal: React.FC<RecordConsumableModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { state, recordConsumableConsumption } = useInventory();
  const unitSettings = state.warehouseProfile.unitSettings;
  const brands: Brand[] = state.warehouseProfile.brands || ['باهنر', 'قائم', 'استریا', 'بابک'];

  const [sourceMode, setSourceMode] = useState<SourceMode>('reel');
  const [selectedChoiceKey, setSelectedChoiceKey] = useState<string>('');
  const [keepRemainderInSource, setKeepRemainderInSource] = useState<boolean>(true);

  const [brand, setBrand] = useState<Brand>(brands[0] || 'باهنر');
  const [thickness, setThickness] = useState<Thickness>('0.75');
  const [diameter, setDiameter] = useState<Diameter>('3/8"');
  const [weightKg, setWeightKg] = useState<string>('25');
  const [purpose, setPurpose] = useState<string>('تولید دستگاه واته');
  const [manualSourceCategory, setManualSourceCategory] = useState<string>('قرقره انبار');
  const [manualSourceCode, setManualSourceCode] = useState<string>('REEL-GEN');
  const [notes, setNotes] = useState<string>('');

  const stockChoices = useMemo<StockChoice[]>(() => {
    if (sourceMode === 'reel') {
      return state.reels.map((r) => ({
        key: `reel:${r.id}`,
        category: 'reel',
        id: r.id,
        code: r.reelCode,
        label: `قرقره ${r.reelCode}`,
        brand: r.brand,
        thickness: r.thickness,
        diameter: r.diameter,
        weightKg: r.weightKg,
      }));
    }
    if (sourceMode === 'loose') {
      return state.loose.map((l) => ({
        key: `loose:${l.id}`,
        category: 'loose',
        id: l.id,
        code: l.code,
        label: `خورده ${l.code}${l.branchCount && l.branchCount > 0 ? ` (${formatPersianNumber(l.branchCount)} شاخه)` : ''}`,
        brand: l.brand,
        thickness: l.thickness,
        diameter: l.diameter,
        weightKg: l.weightKg,
        extraCount: l.branchCount,
      }));
    }
    if (sourceMode === 'coil_carton') {
      return (state.coilCartons || []).map((c) => ({
        key: `coil_carton:${c.id}`,
        category: 'coil_carton',
        id: c.id,
        code: c.cartonCode,
        label: `کارتن کلاف ${c.cartonCode} (${formatPersianNumber(c.coilsCount)} کلاف)`,
        brand: c.brand,
        thickness: c.thickness,
        diameter: c.diameter,
        weightKg: c.weightKg,
        extraCount: c.coilsCount,
      }));
    }
    if (sourceMode === 'coil') {
      return state.coils.map((c) => ({
        key: `coil:${c.id}`,
        category: 'coil',
        id: c.id,
        code: c.code,
        label: `کلاف ${c.code}`,
        brand: c.brand,
        thickness: c.thickness,
        diameter: c.diameter,
        weightKg: c.weightKg,
      }));
    }
    if (sourceMode === 'branch') {
      return state.branches.map((b) => ({
        key: `branch:${b.id}`,
        category: 'branch',
        id: b.id,
        code: b.code,
        label: `بندیل شاخه ${b.code} (${formatPersianNumber(b.count)} شاخه)`,
        brand: b.brand,
        thickness: b.thickness,
        diameter: b.diameter,
        weightKg: b.totalWeightKg,
        extraCount: b.count,
      }));
    }
    if (sourceMode === 'pallet') {
      const list: StockChoice[] = [];
      state.pallets.forEach((p) => {
        p.reels.forEach((r) => {
          list.push({
            key: `pallet:${p.id}:${r.id}`,
            category: 'pallet',
            id: p.id,
            subItemId: r.id,
            code: `${p.palletCode} / ${r.serialNo}`,
            label: `قرقره ${r.serialNo} از پالت ${p.palletCode}`,
            brand: p.brand,
            thickness: p.thickness,
            diameter: p.diameter,
            weightKg: r.weightKg,
          });
        });
      });
      return list;
    }
    if (sourceMode === 'coil_pallet') {
      const list: StockChoice[] = [];
      (state.coilPallets || []).forEach((cp) => {
        cp.cartons.forEach((c) => {
          list.push({
            key: `coil_pallet:${cp.id}:${c.id}`,
            category: 'coil_pallet',
            id: cp.id,
            subItemId: c.id,
            code: `${cp.palletCode} / ${c.serialNo}`,
            label: `کارتن ${c.serialNo} از پالت کلاف ${cp.palletCode}`,
            brand: cp.brand,
            thickness: cp.thickness,
            diameter: cp.diameter,
            weightKg: c.weightKg,
            extraCount: c.coilsCount,
          });
        });
      });
      return list;
    }
    return [];
  }, [sourceMode, state]);

  const selectedChoice = useMemo(
    () => stockChoices.find((item) => item.key === selectedChoiceKey) || null,
    [stockChoices, selectedChoiceKey]
  );

  // Pick first available mode on open
  useEffect(() => {
    if (!isOpen) return;
    if (state.reels.length > 0) setSourceMode('reel');
    else if (state.loose.length > 0) setSourceMode('loose');
    else if ((state.coilCartons || []).length > 0) setSourceMode('coil_carton');
    else if (state.coils.length > 0) setSourceMode('coil');
    else if (state.branches.length > 0) setSourceMode('branch');
    else if (state.pallets.length > 0) setSourceMode('pallet');
    else if ((state.coilPallets || []).length > 0) setSourceMode('coil_pallet');
    else setSourceMode('manual');
    setKeepRemainderInSource(true);
    setNotes('');
  }, [isOpen]);

  // Auto-select first item when sourceMode changes
  useEffect(() => {
    if (sourceMode === 'manual') {
      setSelectedChoiceKey('');
      return;
    }
    if (stockChoices.length > 0) {
      const first = stockChoices[0];
      setSelectedChoiceKey(first.key);
      setBrand(first.brand);
      setThickness(first.thickness);
      setDiameter(first.diameter);
      const suggested = Math.min(25, first.weightKg);
      setWeightKg((Math.round(suggested * 100) / 100).toString());
    } else {
      setSelectedChoiceKey('');
    }
  }, [sourceMode, stockChoices]);

  const handleSelectItem = (choice: StockChoice) => {
    setSelectedChoiceKey(choice.key);
    setBrand(choice.brand);
    setThickness(choice.thickness);
    setDiameter(choice.diameter);
    const currentW = parseFloat(weightKg) || 0;
    if (currentW <= 0 || currentW > choice.weightKg) {
      setWeightKg((Math.round(Math.min(25, choice.weightKg) * 100) / 100).toString());
    }
  };

  if (!isOpen) return null;

  const sourceCategoryLabel = (mode: SourceMode): string => {
    switch (mode) {
      case 'reel':
        return 'قرقره انبار';
      case 'loose':
        return 'خورده‌فروشی';
      case 'coil_carton':
        return 'کارتن کلاف';
      case 'coil':
        return 'کلاف مس';
      case 'branch':
        return 'شاخه مس';
      case 'pallet':
        return 'پالت قرقره';
      case 'coil_pallet':
        return 'پالت کلاف';
      default:
        return manualSourceCategory;
    }
  };

  const wNum = parseFloat(weightKg) || 0;
  const maxAllowedWeight = selectedChoice ? selectedChoice.weightKg : Infinity;
  const isWeightInvalid = wNum <= 0 || (selectedChoice !== null && wNum > selectedChoice.weightKg);
  const remainderKg = selectedChoice
    ? Math.max(0, Math.round((selectedChoice.weightKg - wNum) * 100) / 100)
    : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isWeightInvalid) return;
    if (sourceMode !== 'manual' && !selectedChoice) return;

    recordConsumableConsumption({
      brand: selectedChoice ? selectedChoice.brand : brand,
      thickness: selectedChoice ? selectedChoice.thickness : thickness,
      diameter: selectedChoice ? selectedChoice.diameter : diameter,
      weightKg: wNum,
      purpose: purpose.trim() || 'تولید دستگاه در کارخانه',
      sourceCategory: sourceCategoryLabel(sourceMode),
      sourceCode: selectedChoice ? selectedChoice.code : manualSourceCode.trim() || 'انبار مرکزی',
      notes: notes.trim(),
      sourceItem: selectedChoice
        ? {
            category: selectedChoice.category,
            id: selectedChoice.id,
            subItemId: selectedChoice.subItemId,
            keepRemainderInSource:
              sourceMode === 'coil_carton' || sourceMode === 'branch'
                ? keepRemainderInSource
                : false,
          }
        : undefined,
    });

    onClose();
  };

  const modeTabs: { key: SourceMode; label: string; count?: number }[] = [
    { key: 'reel', label: 'قرقره انبار', count: state.reels.length },
    { key: 'loose', label: 'خورده‌فروشی', count: state.loose.length },
    { key: 'coil_carton', label: 'کارتن کلاف', count: (state.coilCartons || []).length },
    { key: 'coil', label: 'کلاف', count: state.coils.length },
    { key: 'branch', label: 'شاخه', count: state.branches.length },
    { key: 'pallet', label: 'پالت قرقره', count: state.pallets.length },
    { key: 'coil_pallet', label: 'پالت کلاف', count: (state.coilPallets || []).length },
    { key: 'manual', label: 'ثبت دستی' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 text-right">
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2 space-x-reverse">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Wrench className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-black text-xs sm:text-sm text-white">
                ثبت مصرفی واته (تولید دستگاه در کارخانه)
              </h3>
              <p className="text-[10px] text-slate-400">
                انتخاب کالا از موجودی انبار و کسر خودکار وزن مصرفی جهت تولید دستگاه
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 text-xs max-h-[82vh] overflow-y-auto">
          {/* Purpose */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              هدف مصرف / نوع دستگاه در حال تولید:
            </label>
            <input
              type="text"
              required
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="مثال: تولید دستگاه واته شماره ۵"
              className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:outline-hidden focus:border-amber-500"
            />
          </div>

          {/* Source Category Mode Tabs */}
          <div>
            <label className="block font-bold text-slate-700 mb-1.5">
              برداشت مس از بخش انبار:
            </label>
            <div className="flex flex-wrap gap-1.5">
              {modeTabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setSourceMode(t.key)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                    sourceMode === t.key
                      ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                  {typeof t.count === 'number' && ` (${formatPersianNumber(t.count)})`}
                </button>
              ))}
            </div>
          </div>

          {/* Real Inventory Picker */}
          {sourceMode !== 'manual' ? (
            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <PackageCheck className="w-4 h-4 text-amber-600" />
                  <span>انتخاب کالای موجود در «{sourceCategoryLabel(sourceMode)}»:</span>
                </span>
                <span className="text-[10px] text-slate-500">
                  {formatPersianNumber(stockChoices.length)} مورد موجود
                </span>
              </div>

              {stockChoices.length === 0 ? (
                <div className="p-4 bg-white rounded-xl border border-dashed border-slate-300 text-center text-slate-500 flex flex-col items-center gap-1">
                  <AlertCircle className="w-5 h-5 text-slate-400" />
                  <span>هیچ موجودی فعالی در بخش «{sourceCategoryLabel(sourceMode)}» یافت نشد.</span>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pl-1">
                  {stockChoices.map((choice) => {
                    const isPicked = selectedChoiceKey === choice.key;
                    return (
                      <div
                        key={choice.key}
                        onClick={() => handleSelectItem(choice)}
                        className={`p-2 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                          isPicked
                            ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-400/50'
                            : 'bg-white border-slate-200 hover:bg-slate-100/70'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 text-[11px] truncate">
                            {choice.label}
                          </div>
                          <div className="text-[10px] text-slate-500 flex items-center gap-2 mt-0.5">
                            <span className="text-amber-800 font-semibold">{choice.brand}</span>
                            <span>{formatThickness(choice.thickness, unitSettings?.thicknessUnit)}</span>
                            <span>{formatDiameter(choice.diameter, unitSettings?.diameterUnit)}</span>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-900 font-black text-[11px] shrink-0">
                          {formatKg(choice.weightKg)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {selectedChoice && (
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800">
                      مقدار وزن مصرفی برداشتی (حداکثر {formatKg(selectedChoice.weightKg)}):
                    </label>
                    <button
                      type="button"
                      onClick={() => setWeightKg(selectedChoice.weightKg.toString())}
                      className="px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[10px] cursor-pointer"
                    >
                      برداشت کل وزن
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      min="0.05"
                      max={selectedChoice.weightKg}
                      required
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      className="w-full p-2.5 bg-white rounded-xl border border-amber-300 text-sm font-black text-slate-900 text-left dir-ltr focus:outline-hidden focus:ring-2 focus:ring-amber-500/30"
                    />
                    <span className="absolute right-3 top-2.5 text-slate-400 text-[11px]">Kg</span>
                  </div>

                  {(sourceMode === 'coil_carton' || sourceMode === 'branch') && remainderKg > 0.05 && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <label
                        onClick={() => setKeepRemainderInSource(true)}
                        className={`flex-1 p-2 rounded-xl border cursor-pointer flex items-center gap-1.5 text-[11px] ${
                          keepRemainderInSource
                            ? 'bg-amber-50 border-amber-300 font-bold text-amber-950'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <input
                          type="radio"
                          checked={keepRemainderInSource}
                          onChange={() => setKeepRemainderInSource(true)}
                        />
                        <span>نگهداری باقیمانده در همین کارتن/بندیل</span>
                      </label>
                      <label
                        onClick={() => setKeepRemainderInSource(false)}
                        className={`flex-1 p-2 rounded-xl border cursor-pointer flex items-center gap-1.5 text-[11px] ${
                          !keepRemainderInSource
                            ? 'bg-amber-50 border-amber-300 font-bold text-amber-950'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <input
                          type="radio"
                          checked={!keepRemainderInSource}
                          onChange={() => setKeepRemainderInSource(false)}
                        />
                        <span>انتقال باقیمانده به خورده‌فروشی</span>
                      </label>
                    </div>
                  )}

                  {remainderKg > 0.05 && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-semibold leading-relaxed">
                      {sourceMode === 'loose' ? (
                        <>مقدار {formatKg(remainderKg)} در همین ردیف خورده‌فروشی باقی می‌ماند.</>
                      ) : (sourceMode === 'coil_carton' || sourceMode === 'branch') && keepRemainderInSource ? (
                        <>باقیمانده ({formatKg(remainderKg)}) در همین کارتن/بندیل کسر و به‌روزرسانی می‌شود.</>
                      ) : (
                        <>باقیمانده ({formatKg(remainderKg)}) پس از کسر مصرفی به بخش <b>خورده‌فروشی</b> منتقل می‌شود.</>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* Manual Mode (No stock deduction) */
            <div className="space-y-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">برند مس:</label>
                  <select
                    value={brand}
                    onChange={(e) => setBrand(e.target.value as Brand)}
                    className="w-full p-2.5 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
                  >
                    {brands.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">وزن مصرفی (کیلوگرم):</label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      min="0.05"
                      required
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      className="w-full p-2.5 bg-white rounded-xl border border-slate-200 text-xs font-black text-slate-900 text-left dir-ltr"
                      placeholder="25"
                    />
                    <span className="absolute right-3 top-2.5 text-slate-400 text-[11px]">Kg</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ضخامت دیواره (mm):</label>
                  <select
                    value={thickness}
                    onChange={(e) => setThickness(e.target.value)}
                    className="w-full p-2.5 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
                  >
                    {THICKNESS_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">قطر / سایز:</label>
                  <select
                    value={diameter}
                    onChange={(e) => setDiameter(e.target.value)}
                    className="w-full p-2.5 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
                  >
                    {DIAMETER_OPTIONS.map((d) => (
                      <option key={d.value} value={d.value}>{d.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">منبع برداشت:</label>
                  <input
                    type="text"
                    value={manualSourceCategory}
                    onChange={(e) => setManualSourceCategory(e.target.value)}
                    className="w-full p-2.5 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">کد منبع:</label>
                  <input
                    type="text"
                    value={manualSourceCode}
                    onChange={(e) => setManualSourceCode(e.target.value)}
                    className="w-full p-2.5 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1">توضیحات تکمیلی (اختیاری):</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="توضیحات مربوط به مصرف کارخانه..."
              className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-800"
            />
          </div>

          <div className="pt-2 flex justify-end space-x-2 space-x-reverse border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={isWeightInvalid || (sourceMode !== 'manual' && !selectedChoice) || wNum > maxAllowedWeight}
              className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-black shadow-sm cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{sourceMode === 'manual' ? 'ثبت مصرف دستی' : 'ثبت مصرف و کسر از انبار'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
