import React, { useState } from 'react';
import { X, Wrench, Scissors, Scale } from 'lucide-react';
import { Brand, Thickness, Diameter, THICKNESS_OPTIONS, DIAMETER_OPTIONS } from '../types';
import { useInventory } from '../context/InventoryContext';
import { formatKg } from '../utils/persian';

interface RecordConsumableModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RecordConsumableModal: React.FC<RecordConsumableModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { state, recordConsumableConsumption } = useInventory();

  const brands: Brand[] = state.warehouseProfile.brands || ['باهنر', 'قائم', 'استریا', 'بابک'];
  const [brand, setBrand] = useState<Brand>(brands[0] || 'باهنر');
  const [thickness, setThickness] = useState<Thickness>('0.75');
  const [diameter, setDiameter] = useState<Diameter>('3/8"');
  const [weightKg, setWeightKg] = useState<string>('25');
  const [purpose, setPurpose] = useState<string>('تولید دستگاه واته');
  const [sourceCategory, setSourceCategory] = useState<string>('قرقره انبار');
  const [sourceCode, setSourceCode] = useState<string>('REEL-GEN');
  const [notes, setNotes] = useState<string>('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(weightKg);
    if (!w || w <= 0) return;

    recordConsumableConsumption({
      brand,
      thickness,
      diameter,
      weightKg: w,
      purpose: purpose.trim() || 'تولید دستگاه در کارخانه',
      sourceCategory,
      sourceCode: sourceCode.trim() || 'انبار مرکزی',
      notes: notes.trim(),
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200 text-right">
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2 space-x-reverse">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Wrench className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-black text-xs sm:text-sm text-white">ثبت مصرفی واته (تولید دستگاه در کارخانه)</h3>
              <p className="text-[10px] text-slate-400">کسر مس از انبار جهت ساخت و تولید دستگاه</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">برند مس:</label>
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value as Brand)}
                className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
              >
                {brands.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">وزن برداشتی (کیلوگرم):</label>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-black text-slate-900 text-left dir-ltr"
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
                className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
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
                className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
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
              <select
                value={sourceCategory}
                onChange={(e) => setSourceCategory(e.target.value)}
                className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
              >
                <option value="قرقره">قرقره انبار</option>
                <option value="کلاف">کلاف مس</option>
                <option value="شاخه">شاخه مس</option>
                <option value="خورده‌فروشی">بار خورده‌فروشی</option>
                <option value="پالت">پالت انبار</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">کد منبع / قرقره / پالت:</label>
              <input
                type="text"
                value={sourceCode}
                onChange={(e) => setSourceCode(e.target.value)}
                placeholder="مثال: REEL-3249"
                className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">توضیحات تکمیلی:</label>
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
              className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black shadow-sm cursor-pointer"
            >
              ثبت مصرف کارخانه
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
