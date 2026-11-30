import React, { useState, useEffect } from 'react';
import {
  X,
  PlusCircle,
  Package,
  Layers,
  CircleDot,
  Ruler,
  Scissors,
  CheckCircle2,
  Building,
  Sparkles,
  Calculator,
  Wallet,
  Coins,
  Trash2,
  Plus,
  Minus,
  Box,
  Archive,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import {
  Brand,
  Thickness,
  Diameter,
  Category,
  ReelItem,
  CoilCartonSubItem,
  THICKNESS_OPTIONS,
  DIAMETER_OPTIONS,
} from '../types';
import { formatKg, formatToman, formatPersianNumber } from '../utils/persian';
import { formatThickness, formatDiameter, estimateCopperWeightPerMeter } from '../utils/copper';

interface StockEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: {
    category?: Category;
    diameter?: string;
    thickness?: string;
    weightKg?: number;
    lengthMeters?: number;
  } | null;
}

export const StockEntryModal: React.FC<StockEntryModalProps> = ({
  isOpen,
  onClose,
  initialData,
}) => {
  const { addStockEntry, state } = useInventory();
  const unitSettings = state.warehouseProfile.unitSettings;
  const brands = state.warehouseProfile.brands || ['باهنر', 'قائم', 'استریا', 'بابک'];

  const [category, setCategory] = useState<Category>(initialData?.category || 'pallet');
  const [brand, setBrand] = useState<Brand>(brands[0] || 'باهنر');
  const [thickness, setThickness] = useState<Thickness>(initialData?.thickness || THICKNESS_OPTIONS[6].value); // 0.75 mm
  const [diameter, setDiameter] = useState<Diameter>(initialData?.diameter || DIAMETER_OPTIONS[3].value); // 3/8"
  const [supplierName, setSupplierName] = useState('شرکت صنایع مس باهنر کرمان');
  const [location, setLocation] = useState('سالن اصلی - انبار مرکزی');
  const [pricePerKg, setPricePerKg] = useState<number>(680000);
  const [notes, setNotes] = useState('');
  const [purchaser, setPurchaser] = useState<string>(
    state.warehouseProfile.partnerInfo?.partner1Name || 'شریک اول'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pallet specific state: weights of dynamic reels
  const [reelWeights, setReelWeights] = useState<(number | '')[]>([150, 148, 152, 145, 149]);

  // Coil Pallet & Coil Carton specific states
  const [cartonWeights, setCartonWeights] = useState<(number | '')[]>([24, 24, 24, 24, 24]);
  const [coilsPerCarton, setCoilsPerCarton] = useState<number>(3);
  const [cartonCoilLength, setCartonCoilLength] = useState<number>(50);
  const [bulkCartonWeight, setBulkCartonWeight] = useState<number>(24);

  // Standalone item weight/count/length
  const [weightKg, setWeightKg] = useState<number>(initialData?.weightKg || 150);
  const [branchCount, setBranchCount] = useState<number>(20);
  const [looseBranchCount, setLooseBranchCount] = useState<string>('');
  const [lengthMeters, setLengthMeters] = useState<number>(initialData?.lengthMeters || 50);

  useEffect(() => {
    if (initialData) {
      if (initialData.category) setCategory(initialData.category);
      if (initialData.diameter) setDiameter(initialData.diameter);
      if (initialData.thickness) setThickness(initialData.thickness);
      if (initialData.weightKg) setWeightKg(initialData.weightKg);
      if (initialData.lengthMeters) setLengthMeters(initialData.lengthMeters);
    }
  }, [initialData]);

  if (!isOpen) return null;

  const currentTotalWeight: number =
    category === 'pallet'
      ? reelWeights.filter((w) => Number(w) > 0).reduce<number>((a, b) => a + Number(b), 0)
      : category === 'coil_pallet'
      ? cartonWeights.filter((w) => Number(w) > 0).reduce<number>((a, b) => a + Number(b), 0)
      : Number(weightKg) || 0;

  const calculatedTotalPrice = Math.round(currentTotalWeight * (Number(pricePerKg) || 0));

  // Handle coil length change & auto weight calculation
  const handleCoilLengthSelect = (meters: number) => {
    setLengthMeters(meters);
    const wPerM = estimateCopperWeightPerMeter(diameter, thickness);
    const estimatedTotal = Math.round(wPerM * meters * 100) / 100;
    if (estimatedTotal > 0) {
      setWeightKg(estimatedTotal);
    }
  };

  const handleEstimateCoilCartonWeight = (meters: number, coilsCnt: number) => {
    const wPerM = estimateCopperWeightPerMeter(diameter, thickness);
    const estimatedTotal = Math.round(wPerM * meters * coilsCnt * 100) / 100;
    if (estimatedTotal > 0) {
      setWeightKg(estimatedTotal);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const entryData: Record<string, any> = {
      brand,
      thickness,
      diameter,
      location,
      notes,
      purchaser,
    };

    if (category === 'pallet') {
      const validWeights = reelWeights.filter((w) => Number(w) > 0);
      const reels: ReelItem[] = validWeights.map((w, idx) => ({
        id: `rel-${Date.now()}-${idx}`,
        serialNo: `Q-${brand.substring(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
        weightKg: Number(w),
      }));
      entryData.reels = reels;
    } else if (category === 'coil_pallet') {
      const validWeights = cartonWeights.filter((w) => Number(w) > 0);
      const safeCoilsPerCarton = Math.max(1, Number(coilsPerCarton) || 1);
      const safeCoilLen = Math.max(1, Number(cartonCoilLength) || 50);
      const cartons: CoilCartonSubItem[] = validWeights.map((w, idx) => ({
        id: `ccrt-${Date.now()}-${idx}`,
        serialNo: `C-${brand.substring(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
        coilsCount: safeCoilsPerCarton,
        coilLengthMeters: safeCoilLen,
        weightKg: Number(w),
      }));
      entryData.cartons = cartons;
      entryData.coilLengthMeters = safeCoilLen;
      entryData.coilsPerCarton = safeCoilsPerCarton;
    } else if (category === 'coil_carton') {
      entryData.coilLengthMeters = Math.max(1, Number(cartonCoilLength) || 50);
      entryData.coilsCount = Math.max(1, Number(coilsPerCarton) || 3);
      entryData.weightKg = weightKg;
    } else if (category === 'reel') {
      entryData.weightKg = weightKg;
    } else if (category === 'coil') {
      entryData.weightKg = weightKg;
      entryData.lengthMeters = lengthMeters;
    } else if (category === 'branch') {
      entryData.count = branchCount;
      entryData.lengthMeters = lengthMeters;
      entryData.totalWeightKg = weightKg;
    } else if (category === 'loose') {
      entryData.weightKg = weightKg;
      const parsedLooseBranches = parseInt(looseBranchCount, 10);
      if (parsedLooseBranches > 0) {
        entryData.branchCount = parsedLooseBranches;
        entryData.branchLengthMeters = lengthMeters > 0 ? lengthMeters : 6;
      }
      entryData.description =
        notes ||
        (parsedLooseBranches > 0
          ? `بار خورده شاخه (${formatPersianNumber(parsedLooseBranches)} شاخه)`
          : 'بار خورده تحویل شده');
    }

    addStockEntry(category, entryData, supplierName, pricePerKg, purchaser);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl my-2 sm:my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-amber-600 text-white p-3.5 sm:p-5 flex items-center justify-between">
          <div className="flex items-center space-x-2.5 space-x-reverse min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white/20 flex items-center justify-center text-white font-bold shrink-0">
              <PlusCircle className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-sm sm:text-base truncate">ثبت ورود جدید کالا به انبار</h2>
              <p className="text-[10px] sm:text-xs text-amber-100 truncate">
                ثبت کامل مشخصات پالت، قرقره، کلاف، شاخه یا بار خورده
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 sm:p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-3.5 sm:p-6 space-y-4 sm:space-y-6 max-h-[82vh] overflow-y-auto">
          {/* Category Tabs Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              نوع کالای ورودی:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setCategory('pallet')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  category === 'pallet'
                    ? 'bg-amber-50 border-amber-500 text-amber-900 ring-2 ring-amber-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Package className="w-4 h-4 mb-1 text-amber-700" />
                <span>پالت قرقره</span>
              </button>

              <button
                type="button"
                onClick={() => setCategory('reel')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  category === 'reel'
                    ? 'bg-amber-50 border-amber-500 text-amber-900 ring-2 ring-amber-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Layers className="w-4 h-4 mb-1 text-amber-700" />
                <span>قرقره تکی</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCategory('coil_pallet');
                }}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  category === 'coil_pallet'
                    ? 'bg-amber-50 border-amber-500 text-amber-900 ring-2 ring-amber-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Archive className="w-4 h-4 mb-1 text-amber-700" />
                <span>پالت کلاف</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCategory('coil_carton');
                  handleEstimateCoilCartonWeight(cartonCoilLength, coilsPerCarton);
                }}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  category === 'coil_carton'
                    ? 'bg-amber-50 border-amber-500 text-amber-900 ring-2 ring-amber-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Box className="w-4 h-4 mb-1 text-amber-700" />
                <span>کارتن کلاف</span>
              </button>

              <button
                type="button"
                onClick={() => setCategory('coil')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  category === 'coil'
                    ? 'bg-amber-50 border-amber-500 text-amber-900 ring-2 ring-amber-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <CircleDot className="w-4 h-4 mb-1 text-amber-700" />
                <span>کلاف تکی</span>
              </button>

              <button
                type="button"
                onClick={() => setCategory('branch')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                  category === 'branch'
                    ? 'bg-amber-50 border-amber-500 text-amber-900 ring-2 ring-amber-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Ruler className="w-4 h-4 mb-1 text-amber-700" />
                <span>شاخه</span>
              </button>

              <button
                type="button"
                onClick={() => setCategory('loose')}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer col-span-2 sm:col-span-2 ${
                  category === 'loose'
                    ? 'bg-amber-50 border-amber-500 text-amber-900 ring-2 ring-amber-500/20'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Scissors className="w-4 h-4 mb-1 text-amber-700" />
                <span>خورده‌فروشی</span>
              </button>
            </div>
          </div>

          {/* Core Specs Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">کارخانه / برند مس:</label>
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value as Brand)}
                className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
              >
                {brands.map((b) => (
                  <option key={b} value={b}>
                    برند {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ضخامت دیواره لوله:
              </label>
              <select
                value={thickness}
                onChange={(e) => setThickness(e.target.value)}
                className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
              >
                {THICKNESS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {formatThickness(opt.value, unitSettings?.thicknessUnit)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                قطر / سایز لوله:
              </label>
              <select
                value={diameter}
                onChange={(e) => setDiameter(e.target.value)}
                className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
              >
                {DIAMETER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {formatDiameter(opt.value, unitSettings?.diameterUnit)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* PALLET SPECIFIC WEIGHTS INPUT WITH DYNAMIC REEL COUNT */}
          {category === 'pallet' && (
            <div className="bg-amber-50/50 p-4 rounded-2xl border border-amber-200 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-amber-900">
                  وزن قرقره‌های روی پالت:
                </span>
                
                {/* Dynamically adjust count of reels */}
                <div className="flex items-center space-x-2 space-x-reverse">
                  <button
                    type="button"
                    onClick={() => {
                      if (reelWeights.length > 1) {
                        setReelWeights(reelWeights.slice(0, -1));
                      }
                    }}
                    className="w-7 h-7 flex items-center justify-center rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-sm transition-all shadow-xs cursor-pointer"
                    title="حذف قرقره آخر"
                  >
                    -
                  </button>
                  <span className="text-xs font-bold text-amber-950 bg-amber-200/60 px-3 py-1 rounded-lg">
                    {reelWeights.length} قرقره
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setReelWeights([...reelWeights, 150]);
                    }}
                    className="w-7 h-7 flex items-center justify-center rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm transition-all shadow-xs cursor-pointer"
                    title="افزودن قرقره جدید"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {reelWeights.map((w, idx) => (
                  <div key={idx} className="relative group">
                    <label className="block text-[10px] font-bold text-amber-800 mb-1">
                      قرقره {idx + 1} (kg):
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.1"
                        value={w}
                        placeholder="0"
                        onChange={(e) => {
                          const newW = [...reelWeights];
                          const val = e.target.value;
                          newW[idx] = val === '' ? '' : Number(val);
                          setReelWeights(newW);
                        }}
                        className="w-full p-2 bg-white rounded-lg border border-amber-300 text-xs font-bold text-slate-900"
                      />
                      {reelWeights.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const newW = reelWeights.filter((_, i) => i !== idx);
                            setReelWeights(newW);
                          }}
                          className="absolute -top-1 -left-1 hidden group-hover:flex w-4 h-4 bg-red-100 hover:bg-red-200 text-red-600 rounded-full items-center justify-center text-[10px] cursor-pointer"
                          title="حذف این قرقره"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="flex justify-between items-center text-xs font-black text-amber-800 pt-1 border-t border-amber-200/50">
                <span className="text-amber-700 font-normal">تعداد کل قرقره‌های ثبت شونده: {reelWeights.filter(w => Number(w) > 0).length} عدد</span>
                <span>وزن کل پالت: {formatKg(reelWeights.filter(w => Number(w) > 0).reduce<number>((a, b) => a + Number(b), 0))}</span>
              </div>
            </div>
          )}

          {/* COIL PALLET SPECIFIC INPUTS */}
          {category === 'coil_pallet' && (
            <div className="bg-amber-50/50 p-4 rounded-2xl border border-amber-200 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-amber-900 mb-1.5">
                    متراژ هر کلاف (متر):
                  </label>
                  <div className="flex flex-wrap gap-1">
                    {[5, 15, 30, 50, 100].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setCartonCoilLength(m)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          cartonCoilLength === m
                            ? 'bg-amber-600 text-white border-amber-700'
                            : 'bg-white border-amber-200 text-slate-700 hover:bg-amber-100/50'
                        }`}
                      >
                        {formatPersianNumber(m)}m
                      </button>
                    ))}
                    <input
                      type="number"
                      min="1"
                      value={cartonCoilLength}
                      onChange={(e) => setCartonCoilLength(Math.max(1, Number(e.target.value)))}
                      className="w-16 px-2 py-1 bg-white rounded-lg border border-amber-300 text-xs font-bold text-center text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-amber-900 mb-1.5">
                    تعداد کلاف داخل هر کارتن:
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCoilsPerCarton((c) => Math.max(1, c - 1))}
                      className="w-8 h-8 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min="1"
                      value={coilsPerCarton}
                      onChange={(e) => setCoilsPerCarton(Math.max(1, Number(e.target.value)))}
                      className="w-20 p-1.5 bg-white rounded-lg border border-amber-300 text-center text-xs font-black text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setCoilsPerCarton((c) => c + 1)}
                      className="w-8 h-8 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200/60">
                <span className="font-bold text-xs text-amber-900">
                  کارتن‌های پالت کلاف ({formatPersianNumber(cartonWeights.length)} کارتن):
                </span>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-lg border border-amber-200">
                    <span className="text-[10px] text-slate-600 font-bold">وزن یکسان:</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0.5"
                      value={bulkCartonWeight}
                      onChange={(e) => setBulkCartonWeight(Number(e.target.value))}
                      className="w-14 text-xs font-bold text-slate-900 text-center bg-slate-50 rounded border border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (bulkCartonWeight > 0) {
                          setCartonWeights(cartonWeights.map(() => bulkCartonWeight));
                        }
                      }}
                      className="px-2 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer"
                    >
                      اعمال به همه
                    </button>
                  </div>

                  <div className="flex items-center space-x-1.5 space-x-reverse">
                    <button
                      type="button"
                      onClick={() => {
                        if (cartonWeights.length > 1) {
                          setCartonWeights(cartonWeights.slice(0, -1));
                        }
                      }}
                      className="w-7 h-7 flex items-center justify-center rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-sm cursor-pointer"
                      title="حذف کارتن آخر"
                    >
                      -
                    </button>
                    <span className="text-xs font-bold text-amber-950 bg-amber-200/60 px-2.5 py-1 rounded-lg">
                      {formatPersianNumber(cartonWeights.length)} کارتن
                    </span>
                    <button
                      type="button"
                      onClick={() => setCartonWeights([...cartonWeights, bulkCartonWeight || 24])}
                      className="w-7 h-7 flex items-center justify-center rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm cursor-pointer"
                      title="افزودن کارتن جدید"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {cartonWeights.map((w, idx) => {
                  const perCoil = Number(w) > 0 && coilsPerCarton > 0
                    ? Math.round((Number(w) / coilsPerCarton) * 100) / 100
                    : 0;
                  return (
                    <div key={idx} className="relative group">
                      <label className="block text-[10px] font-bold text-amber-800 mb-1">
                        کارتن {formatPersianNumber(idx + 1)} (kg):
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.1"
                          value={w}
                          placeholder="0"
                          onChange={(e) => {
                            const newW = [...cartonWeights];
                            const val = e.target.value;
                            newW[idx] = val === '' ? '' : Number(val);
                            setCartonWeights(newW);
                          }}
                          className="w-full p-2 bg-white rounded-lg border border-amber-300 text-xs font-bold text-slate-900"
                        />
                        {cartonWeights.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setCartonWeights(cartonWeights.filter((_, i) => i !== idx))}
                            className="absolute -top-1 -left-1 hidden group-hover:flex w-4 h-4 bg-red-100 hover:bg-red-200 text-red-600 rounded-full items-center justify-center text-[10px] cursor-pointer"
                            title="حذف این کارتن"
                          >
                            ×
                          </button>
                        )}
                      </div>
                      <span className="text-[9px] text-slate-500 block mt-0.5">
                        هر کلاف: {formatKg(perCoil)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2 text-xs font-black text-amber-800 pt-1 border-t border-amber-200/50">
                <span className="text-amber-700 font-semibold">
                  مجموع: {formatPersianNumber(cartonWeights.filter((w) => Number(w) > 0).length)} کارتن (
                  {formatPersianNumber(
                    cartonWeights.filter((w) => Number(w) > 0).length * Math.max(1, coilsPerCarton)
                  )}{' '}
                  کلاف {formatPersianNumber(cartonCoilLength)} متری)
                </span>
                <span>وزن کل پالت: {formatKg(currentTotalWeight)}</span>
              </div>
            </div>
          )}

          {/* COIL CARTON SPECIFIC INPUTS */}
          {category === 'coil_carton' && (
            <div className="bg-amber-50/50 p-4 rounded-2xl border border-amber-200 space-y-3">
              <div className="space-y-2 pb-2 border-b border-amber-200/60">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-amber-900">
                    متراژ هر کلاف داخل کارتن (متر):
                  </label>
                  <button
                    type="button"
                    onClick={() => handleEstimateCoilCartonWeight(cartonCoilLength, coilsPerCarton)}
                    className="text-[10px] px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold cursor-pointer"
                  >
                    محاسبه تخمینی وزن کارتن
                  </button>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {[5, 15, 30, 50, 100].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setCartonCoilLength(m);
                        handleEstimateCoilCartonWeight(m, coilsPerCarton);
                      }}
                      className={`p-2 rounded-xl text-xs font-bold transition-all border text-center cursor-pointer ${
                        cartonCoilLength === m
                          ? 'bg-amber-600 text-white border-amber-700'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-amber-50'
                      }`}
                    >
                      {formatPersianNumber(m)} متری
                    </button>
                  ))}
                  <input
                    type="number"
                    min="1"
                    value={cartonCoilLength}
                    onChange={(e) => {
                      const val = Math.max(1, Number(e.target.value));
                      setCartonCoilLength(val);
                      handleEstimateCoilCartonWeight(val, coilsPerCarton);
                    }}
                    className="w-full p-2 bg-white rounded-xl border border-slate-300 text-xs font-bold text-slate-900 text-center"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    تعداد کلاف داخل کارتن:
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.max(1, coilsPerCarton - 1);
                        setCoilsPerCarton(next);
                        handleEstimateCoilCartonWeight(cartonCoilLength, next);
                      }}
                      className="w-9 h-9 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min="1"
                      required
                      value={coilsPerCarton}
                      onChange={(e) => {
                        const next = Math.max(1, Number(e.target.value));
                        setCoilsPerCarton(next);
                        handleEstimateCoilCartonWeight(cartonCoilLength, next);
                      }}
                      className="w-full p-2 bg-white rounded-xl border border-slate-200 text-xs font-black text-center text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = coilsPerCarton + 1;
                        setCoilsPerCarton(next);
                        handleEstimateCoilCartonWeight(cartonCoilLength, next);
                      }}
                      className="w-9 h-9 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    وزن کارتن (kg):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.1"
                    required
                    value={weightKg}
                    onChange={(e) => setWeightKg(Number(e.target.value))}
                    className="w-full p-2.5 bg-white rounded-xl border border-amber-300 text-xs font-black text-amber-900"
                  />
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-amber-300 text-center">
                  <span className="text-[10px] text-slate-500 block font-bold">
                    وزن هر کلاف (وزن کارتن ÷ {formatPersianNumber(coilsPerCarton)})
                  </span>
                  <span className="text-sm font-black text-amber-800">
                    {formatKg(Math.round((weightKg / Math.max(1, coilsPerCarton)) * 100) / 100)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* NON-PALLET WEIGHT & QUANTITY INPUTS */}
          {category !== 'pallet' && category !== 'coil_pallet' && category !== 'coil_carton' && (
            <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              {/* COIL LENGTH SPECIFIC SELECTION */}
              {category === 'coil' && (
                <div className="space-y-2 pb-3 border-b border-slate-200">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-amber-900 flex items-center space-x-1.5 space-x-reverse">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      <span>متراژ استاندارد کلاف (طول به متر):</span>
                    </label>
                    <span className="text-[10px] text-slate-500 font-medium">
                      کلیک برای محاسبه خودکار وزن کلاف
                    </span>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {[5, 15, 30, 50, 100].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleCoilLengthSelect(m)}
                        className={`p-2 rounded-xl text-xs font-bold transition-all border text-center cursor-pointer ${
                          lengthMeters === m
                            ? 'bg-amber-600 text-white border-amber-700 ring-2 ring-amber-500/30'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-amber-50'
                        }`}
                      >
                        {formatPersianNumber(m)} متری
                      </button>
                    ))}

                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        value={lengthMeters}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setLengthMeters(val);
                          const wPerM = estimateCopperWeightPerMeter(diameter, thickness);
                          if (val > 0 && wPerM > 0) {
                            setWeightKg(Math.round(wPerM * val * 100) / 100);
                          }
                        }}
                        placeholder="طول سفارشی"
                        className="w-full p-2 bg-white rounded-xl border border-slate-300 text-xs font-bold text-slate-900 text-center"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {category === 'branch' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        تعداد شاخه‌ها:
                      </label>
                      <input
                        type="number"
                        required
                        value={branchCount}
                        onChange={(e) => setBranchCount(Number(e.target.value))}
                        className="w-full p-2.5 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        طول هر شاخه (متر):
                      </label>
                      <input
                        type="number"
                        required
                        value={lengthMeters}
                        onChange={(e) => setLengthMeters(Number(e.target.value))}
                        className="w-full p-2.5 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-900"
                      />
                    </div>
                  </>
                )}

                {category === 'loose' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        تعداد شاخه (اختیاری):
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={looseBranchCount}
                        onChange={(e) => setLooseBranchCount(e.target.value)}
                        placeholder="در صورت شاخه بودن وارد کنید"
                        className="w-full p-2.5 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        طول هر شاخه (متر - اختیاری):
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={lengthMeters}
                        onChange={(e) => setLengthMeters(Number(e.target.value))}
                        placeholder="مثلاً ۶"
                        className="w-full p-2.5 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-900"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    وزن کل به کیلوگرم (kg):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={weightKg}
                    onChange={(e) => setWeightKg(Number(e.target.value))}
                    className="w-full p-2.5 bg-white rounded-xl border border-slate-200 text-xs font-bold text-amber-800"
                  />
                  {category === 'coil' && (
                    <span className="text-[10px] text-amber-700 font-medium block mt-1">
                      محاسبه شده برای کلاف {formatPersianNumber(lengthMeters)} متری (قابل ویرایش دستی)
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Supplier & Location Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                نام تامین‌کننده / کارخانه سازنده:
              </label>
              <input
                type="text"
                required
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="مثلاً: شرکت صنایع مس باهنر کرمان"
                className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-medium text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                محل دقیق چیدمان در انبار:
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="مثلاً: سالن A - ردیف ۳ - قفسه ۱"
                className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-medium text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                قیمت خرید هر کیلوگرم (تومان):
              </label>
              <input
                type="number"
                step="1000"
                value={pricePerKg}
                onChange={(e) => setPricePerKg(Number(e.target.value))}
                className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                خریدار / پرداخت‌کننده خرید:
              </label>
              <select
                value={purchaser}
                onChange={(e) => setPurchaser(e.target.value)}
                className="w-full p-2.5 bg-amber-50/70 rounded-xl border border-amber-300 text-xs font-bold text-amber-900"
              >
                <option value={state.warehouseProfile.partnerInfo?.partner1Name || 'شریک اول'}>
                  {state.warehouseProfile.partnerInfo?.partner1Name || 'شریک اول'}
                </option>
                <option value={state.warehouseProfile.partnerInfo?.partner2Name || 'شریک دوم'}>
                  {state.warehouseProfile.partnerInfo?.partner2Name || 'شریک دوم'}
                </option>
                <option value="حساب مشترک">حساب مشترک انبار</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                توضیحات و یادداشت:
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="شماره بارنامه، وضعیت پلمپ..."
                className="w-full p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-800"
              />
            </div>
          </div>

          {/* Dynamic Live Total Purchase Price & Partner Cash Balance Credit Card */}
          <div className="bg-gradient-to-br from-amber-500/10 via-orange-500/10 to-emerald-500/10 p-4 rounded-2xl border-2 border-amber-400 shadow-sm space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-amber-200/80">
              <div className="flex items-center space-x-2 space-x-reverse text-amber-950 font-black text-xs sm:text-sm">
                <Calculator className="w-4 h-4 text-amber-700" />
                <span>محاسبه ارزش کل بار ورودی و افزایش خودکار موجودی نقدی شریک</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-900 text-[11px] font-black">
                محاسبه آنی
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center sm:text-right">
              <div className="bg-white p-3 rounded-xl border border-amber-200/80 shadow-2xs">
                <span className="text-[11px] text-slate-500 font-bold block mb-1">وزن کل بار ورودی:</span>
                <span className="text-sm font-black text-slate-900">
                  {formatKg(currentTotalWeight)}
                </span>
              </div>

              <div className="bg-white p-3 rounded-xl border border-amber-200/80 shadow-2xs">
                <span className="text-[11px] text-slate-500 font-bold block mb-1">قیمت هر کیلوگرم:</span>
                <span className="text-sm font-black text-slate-900 dir-ltr text-right">
                  {formatToman(pricePerKg)}
                </span>
              </div>

              <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-3 rounded-xl shadow-xs">
                <span className="text-[11px] text-emerald-100 font-bold block mb-1">مبلغ کل هزینه خرید بار:</span>
                <span className="text-sm sm:text-base font-black dir-ltr text-right block">
                  {formatToman(calculatedTotalPrice)}
                </span>
              </div>
            </div>

            <div className="bg-white/95 p-3 rounded-xl border border-emerald-300 flex items-center space-x-2.5 space-x-reverse text-xs text-emerald-950 font-medium">
              <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <p className="leading-relaxed">
                با ثبت این بار، مبلغ <span className="font-black text-emerald-700 dir-ltr inline-block mx-1 text-sm">{formatToman(calculatedTotalPrice)}</span> به عنوان آورده و هزینه خرید بار، مستقیماً به موجودی نقدی <span className="font-black text-slate-900 bg-amber-100/80 px-1.5 py-0.5 rounded-md">«{purchaser}»</span> افزوده خواهد شد.
              </p>
            </div>
          </div>

          <div className="pt-2 flex justify-end space-x-3 space-x-reverse">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 disabled:opacity-50"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:bg-amber-400 text-white font-bold text-xs shadow-md cursor-pointer flex items-center space-x-2 space-x-reverse"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>ثبت ورودی در انبار</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
