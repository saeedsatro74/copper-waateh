import React, { useState } from 'react';
import {
  Package,
  CheckSquare,
  Square,
  Layers,
  ArrowRightLeft,
  ShieldCheck,
  Trash2,
  Loader2,
  Box,
} from 'lucide-react';
import { CoilPalletItem, SelectedItemForAction } from '../types';
import { useInventory } from '../context/InventoryContext';
import { formatKg, formatPersianNumber } from '../utils/persian';
import { formatThickness, formatDiameter } from '../utils/copper';

interface CoilPalletCardProps {
  coilPallet: CoilPalletItem;
  onOpenInvoiceModal: () => void;
}

export const CoilPalletCard: React.FC<CoilPalletCardProps> = ({
  coilPallet,
}) => {
  const {
    unpackCoilPallet,
    selectedItems,
    toggleSelectItem,
    deleteInventoryItem,
    state,
    currentUser,
  } = useInventory();
  const isSeller = currentUser?.role === 'seller';
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const unitSettings = state.warehouseProfile.unitSettings;

  const cartons = coilPallet.cartons || [];
  const totalWeight = cartons.reduce((sum, c) => sum + c.weightKg, 0);
  const totalCoils = cartons.reduce(
    (sum, c) => sum + (c.coilsCount || coilPallet.coilsPerCarton || 1),
    0
  );
  const avgCartonWeight = cartons.length > 0 ? totalWeight / cartons.length : 0;

  const isPalletFullySelected =
    cartons.length > 0 &&
    cartons.every((c) =>
      selectedItems.some((i) => i.id === coilPallet.id && i.subItemId === c.id)
    );

  const handleToggleCarton = (
    cartonId: string,
    weightKg: number,
    serialNo: string,
    coilsCount: number,
    coilLengthMeters: number
  ) => {
    const itemToToggle: SelectedItemForAction = {
      id: coilPallet.id,
      subItemId: cartonId,
      serialNo,
      category: 'coil_pallet',
      palletCode: coilPallet.palletCode,
      brand: coilPallet.brand,
      thickness: coilPallet.thickness,
      diameter: coilPallet.diameter,
      weightKg,
      coilsCount,
      coilLengthMeters,
      purchaser: coilPallet.purchaser,
      buyPricePerKg: coilPallet.buyPricePerKg,
      description: `کارتن ${serialNo} (${formatPersianNumber(coilsCount)} کلاف ${formatPersianNumber(coilLengthMeters)} متری - از پالت کلاف ${coilPallet.palletCode})`,
    };
    toggleSelectItem(itemToToggle);
  };

  const handleToggleWholePallet = () => {
    cartons.forEach((c) => {
      const isSelected = selectedItems.some(
        (i) => i.id === coilPallet.id && i.subItemId === c.id
      );
      if (isPalletFullySelected && isSelected) {
        handleToggleCarton(
          c.id,
          c.weightKg,
          c.serialNo,
          c.coilsCount || coilPallet.coilsPerCarton,
          c.coilLengthMeters || coilPallet.coilLengthMeters
        );
      } else if (!isPalletFullySelected && !isSelected) {
        handleToggleCarton(
          c.id,
          c.weightKg,
          c.serialNo,
          c.coilsCount || coilPallet.coilsPerCarton,
          c.coilLengthMeters || coilPallet.coilLengthMeters
        );
      }
    });
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col justify-between">
      <div>
        {/* Top Bar */}
        <div className="bg-slate-50 border-b border-slate-100 p-2.5 sm:p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2 sm:space-x-3 space-x-reverse min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold shrink-0">
              <Box className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5 space-x-reverse flex-wrap gap-y-0.5">
                <span className="font-bold text-xs sm:text-sm text-slate-900">
                  {coilPallet.palletCode}
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 font-bold text-[10px] sm:text-[11px]">
                  برند {coilPallet.brand}
                </span>
              </div>
              <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 truncate">
                ورود: {coilPallet.entryDate} | {coilPallet.location}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 sm:space-x-2 space-x-reverse shrink-0">
            {showDeleteConfirm ? (
              <div className="flex items-center space-x-1 space-x-reverse bg-rose-50 px-2 py-1 rounded-xl border border-rose-200 animate-in fade-in">
                <span className="text-[10px] font-bold text-rose-800">حذف پالت؟</span>
                <button
                  disabled={isDeleting}
                  onClick={async () => {
                    setIsDeleting(true);
                    await new Promise((r) => setTimeout(r, 120));
                    deleteInventoryItem('coil_pallet', coilPallet.id);
                    setIsDeleting(false);
                    setShowDeleteConfirm(false);
                  }}
                  className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded text-[10px] font-black cursor-pointer shadow-xs flex items-center gap-1"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>حذف...</span>
                    </>
                  ) : (
                    <span>بله</span>
                  )}
                </button>
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-1.5 py-0.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded text-[10px] font-bold cursor-pointer"
                >
                  خیر
                </button>
              </div>
            ) : (
              <>
                <span className="inline-flex items-center space-x-1 space-x-reverse px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] sm:text-xs font-semibold border border-emerald-200/60">
                  <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-600" />
                  <span>{coilPallet.status === 'sealed' ? 'پلمپ' : 'باز شده'}</span>
                </span>
                {!isSeller && (
                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    className="p-1 sm:p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                    title="حذف پالت کلاف از انبار"
                  >
                    <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Specs Grid */}
        <div className="grid grid-cols-3 gap-1.5 p-2 sm:p-3 bg-amber-50/40 border-b border-amber-100/60 text-center text-xs">
          <div className="bg-white/70 rounded-lg p-1.5 border border-amber-100/50">
            <span className="text-slate-400 block text-[9px] sm:text-[10px]">ضخامت</span>
            <span className="font-bold text-slate-800 text-[11px] sm:text-xs">
              {formatThickness(coilPallet.thickness, unitSettings?.thicknessUnit)}
            </span>
          </div>
          <div className="bg-white/70 rounded-lg p-1.5 border border-amber-100/50">
            <span className="text-slate-400 block text-[9px] sm:text-[10px]">قطر بدنه</span>
            <span className="font-bold text-slate-800 text-[11px] sm:text-xs">
              {formatDiameter(coilPallet.diameter, unitSettings?.diameterUnit)}
            </span>
          </div>
          <div className="bg-white/70 rounded-lg p-1.5 border border-amber-100/50">
            <span className="text-slate-400 block text-[9px] sm:text-[10px]">متراژ کلاف</span>
            <span className="font-bold text-slate-800 text-[11px] sm:text-xs">
              {formatPersianNumber(coilPallet.coilLengthMeters)} متر
            </span>
          </div>
          <div className="bg-white/70 rounded-lg p-1.5 border border-amber-100/50">
            <span className="text-slate-400 block text-[9px] sm:text-[10px]">تعداد کارتن / کلاف</span>
            <span className="font-bold text-slate-800 text-[10px] sm:text-xs">
              {formatPersianNumber(cartons.length)} کارتن ({formatPersianNumber(totalCoils)} کلاف)
            </span>
          </div>
          <div className="bg-white/70 rounded-lg p-1.5 border border-amber-100/50">
            <span className="text-slate-400 block text-[9px] sm:text-[10px]">میانگین هر کارتن</span>
            <span className="font-bold text-slate-800 text-[10px] sm:text-xs">
              {formatKg(Math.round(avgCartonWeight * 100) / 100)}
            </span>
          </div>
          <div className="bg-amber-100/60 rounded-lg p-1.5 border border-amber-200/70">
            <span className="text-amber-800/80 block text-[9px] sm:text-[10px] font-bold">وزن کل پالت</span>
            <span className="font-black text-amber-900 text-[11px] sm:text-xs">
              {formatKg(Math.round(totalWeight * 100) / 100)}
            </span>
          </div>
        </div>

        {/* Cartons List inside Coil Pallet */}
        <div className="p-2.5 sm:p-4">
          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
            <span className="text-[11px] sm:text-xs font-bold text-slate-700 flex items-center space-x-1 space-x-reverse">
              <Layers className="w-3.5 h-3.5 text-amber-600" />
              <span>کارتن‌های روی پالت ({formatPersianNumber(cartons.length)} کارتن):</span>
            </span>

            <button
              onClick={handleToggleWholePallet}
              className="text-[10px] sm:text-[11px] font-bold text-amber-700 hover:text-amber-800 hover:underline cursor-pointer"
            >
              {isPalletFullySelected ? 'لغو انتخاب' : 'انتخاب همه'}
            </button>
          </div>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pl-0.5">
            {cartons.map((carton, idx) => {
              const isSelected = selectedItems.some(
                (i) => i.id === coilPallet.id && i.subItemId === carton.id
              );
              const cCoilsCount = carton.coilsCount || coilPallet.coilsPerCarton || 1;
              const cLength = carton.coilLengthMeters || coilPallet.coilLengthMeters || 50;
              const perCoilWeight = Math.round((carton.weightKg / cCoilsCount) * 100) / 100;

              return (
                <div
                  key={carton.id}
                  onClick={() =>
                    handleToggleCarton(
                      carton.id,
                      carton.weightKg,
                      carton.serialNo,
                      cCoilsCount,
                      cLength
                    )
                  }
                  className={`flex items-center justify-between p-2 rounded-xl border transition-all cursor-pointer select-none ${
                    isSelected
                      ? 'bg-amber-50 border-amber-300 ring-1 ring-amber-400/50'
                      : 'bg-slate-50/60 border-slate-200 hover:bg-slate-100/80'
                  }`}
                >
                  <div className="flex items-center space-x-2 space-x-reverse min-w-0">
                    <button type="button" className="text-amber-600 focus:outline-hidden shrink-0">
                      {isSelected ? (
                        <CheckSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600" />
                      ) : (
                        <Square className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-300" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <span className="text-[11px] sm:text-xs font-bold text-slate-800 block truncate">
                        کارتن {formatPersianNumber(idx + 1)} ({carton.serialNo})
                      </span>
                      <span className="text-[9px] sm:text-[10px] text-slate-500 block">
                        {formatPersianNumber(cCoilsCount)} کلاف × {formatPersianNumber(cLength)} متر | هر کلاف: {formatKg(perCoilWeight)}
                      </span>
                    </div>
                  </div>

                  <span className="text-[11px] sm:text-xs font-bold text-slate-900 bg-white px-1.5 py-0.5 rounded-md border border-slate-200 shrink-0">
                    {formatKg(carton.weightKg)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      {!isSeller && (
        <div className="p-2.5 sm:p-3 bg-slate-50 border-t border-slate-100 space-y-1.5">
          <button
            onClick={() => unpackCoilPallet(coilPallet.id)}
            className="w-full flex items-center justify-center space-x-1.5 space-x-reverse px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] sm:text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 text-amber-400" />
            <span>باز کردن پالت (انتقال به کارتن کلاف‌ها)</span>
          </button>
        </div>
      )}
    </div>
  );
};
