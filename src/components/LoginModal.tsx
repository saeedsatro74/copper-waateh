import React, { useState, useRef } from 'react';
import {
  User,
  X,
  Warehouse,
  Crown,
  PackageCheck,
  BadgePercent,
  ArrowLeft,
  Eye,
  EyeOff,
  Sparkles,
  Lock,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { UserRole } from '../types';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ isOpen, onClose }) => {
  const { state, login } = useInventory();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const passwordInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const user = login(username, password);
    if (user) {
      setErrorMsg('');
      setUsername('');
      setPassword('');
      onClose();
    } else {
      setErrorMsg('نام کاربری یا کلمه عبور وارد شده نادرست است.');
    }
  };

  const handleRoleSelect = (role: UserRole) => {
    setErrorMsg('');
    const targetUser = state.users.find(
      (u) => u.role === role || (role === 'manager' && u.role === 'admin')
    );

    if (targetUser) {
      setUsername(targetUser.username);
    } else if (role === 'manager') {
      setUsername('admin');
    } else if (role === 'warehouse') {
      setUsername('anbardar');
    } else {
      setUsername('seller');
    }
    setPassword('');
    setTimeout(() => {
      passwordInputRef.current?.focus();
    }, 50);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Top Header */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-950 text-white p-5 sm:p-6 text-center relative border-b border-amber-500/20">
          <button
            onClick={onClose}
            className="absolute top-4 left-4 p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-12 h-12 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center font-black mx-auto mb-2.5 shadow-md">
            <Warehouse className="w-6 h-6" />
          </div>
          <h2 className="font-black text-lg text-white">ورود و تعویض پنل کاربری</h2>
          <p className="text-xs text-amber-400 mt-0.5">
            انتخاب یکی از ۳ نقش کاربری یا ورود با اطلاعات اختصاصی
          </p>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Quick Role Selection */}
          <div>
            <div className="text-xs font-bold text-slate-600 mb-2.5 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>انتخاب پنل کاربری (سپس رمز را وارد کنید):</span>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => handleRoleSelect('manager')}
                className="p-3 rounded-2xl border border-amber-200 bg-amber-50/50 hover:bg-amber-100 hover:border-amber-400 transition-all text-center cursor-pointer flex flex-col items-center justify-center gap-1.5 group"
              >
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                  <Crown className="w-4 h-4" />
                </div>
                <span className="font-bold text-[11px] text-amber-900">۱. مدیر کل</span>
                <span className="text-[9px] text-slate-500">دسترسی کامل</span>
              </button>

              <button
                type="button"
                onClick={() => handleRoleSelect('warehouse')}
                className="p-3 rounded-2xl border border-blue-200 bg-blue-50/50 hover:bg-blue-100 hover:border-blue-400 transition-all text-center cursor-pointer flex flex-col items-center justify-center gap-1.5 group"
              >
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                  <PackageCheck className="w-4 h-4" />
                </div>
                <span className="font-bold text-[11px] text-blue-900">۲. انباردار</span>
                <span className="text-[9px] text-slate-500">انبار و تراکنش</span>
              </button>

              <button
                type="button"
                onClick={() => handleRoleSelect('seller')}
                className="p-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-100 hover:border-emerald-400 transition-all text-center cursor-pointer flex flex-col items-center justify-center gap-1.5 group"
              >
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                  <BadgePercent className="w-4 h-4" />
                </div>
                <span className="font-bold text-[11px] text-emerald-900">۳. فروشنده</span>
                <span className="text-[9px] text-slate-500">انبار و پیش‌فاکتور</span>
              </button>
            </div>
          </div>

          <div className="relative flex items-center">
            <div className="flex-grow border-t border-slate-200"></div>
            <span className="flex-shrink mx-3 text-[11px] font-bold text-slate-400">یا ورود با نام کاربری</span>
            <div className="flex-grow border-t border-slate-200"></div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-bold">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                نام کاربری:
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin / anbardar / seller"
                  className="w-full pr-10 pl-4 py-2 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:outline-hidden focus:border-amber-500 dir-ltr text-right"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                رمز عبور:
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                <input
                  ref={passwordInputRef}
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="******"
                  className="w-full pr-10 pl-10 py-2 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:outline-hidden focus:border-amber-500 dir-ltr text-right"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute left-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5 rounded-lg cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <span>ورود به سیستم</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
