import React, { useState, useRef } from 'react';
import {
  User,
  Eye,
  EyeOff,
  Warehouse,
  ShieldCheck,
  ArrowLeft,
  Lock,
  Crown,
  PackageCheck,
  BadgePercent,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { UserRole } from '../types';

export const LoginPage: React.FC = () => {
  const { state, login } = useInventory();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);

    setTimeout(() => {
      const user = login(username, password);
      if (user) {
        setIsSubmitting(false);
      } else {
        setIsSubmitting(false);
        setErrorMsg('نام کاربری یا کلمه عبور وارد شده نادرست است.');
      }
    }, 250);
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
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-3 sm:p-6 relative overflow-hidden font-sans select-none">
      {/* Background Decorative Metallic Glows */}
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-amber-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-orange-700/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(#d97706_1px,transparent_1px)] [background-size:24px_24px] opacity-10 pointer-events-none" />

      {/* Main Login Card */}
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden relative z-10 animate-in fade-in zoom-in-95 duration-300">
        {/* Header Branding Banner */}
        <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-white p-6 sm:p-7 text-center relative border-b border-amber-500/20">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 text-slate-950 flex items-center justify-center font-black mx-auto mb-3 shadow-xl ring-4 ring-amber-500/20">
            <Warehouse className="w-7 h-7 text-white" />
          </div>

          <h1 className="font-black text-xl sm:text-2xl text-white tracking-tight">
            {state.warehouseProfile?.name || 'سامانه مدیریت انبار مس'}
          </h1>
          <p className="text-xs sm:text-sm text-amber-400 font-semibold mt-1 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            انتخاب پنل کاربری و ورود به سیستم
          </p>
        </div>

        {/* Form & Role Selector Body */}
        <div className="p-5 sm:p-7 space-y-6">
          {/* 3 User Role Login Cards */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                انتخاب پنل کاربری (سپس رمز عبور را وارد کنید):
              </span>
              <span className="text-[11px] text-slate-400 font-medium">انتخاب نام کاربری</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* 1. مدیر کل */}
              <button
                type="button"
                onClick={() => handleRoleSelect('manager')}
                className="group p-3.5 rounded-2xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 to-white hover:border-amber-500 hover:shadow-md transition-all text-right cursor-pointer flex flex-col justify-between relative overflow-hidden"
              >
                <div className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <CheckCircle2 className="w-4 h-4 text-amber-600" />
                </div>
                <div>
                  <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center mb-2 shadow-xs group-hover:scale-105 transition-transform">
                    <Crown className="w-5 h-5" />
                  </div>
                  <h3 className="font-black text-xs sm:text-sm text-slate-900 group-hover:text-amber-700 transition-colors">
                    ۱. پنل مدیر کل
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-500 mt-1 leading-relaxed">
                    دسترسی کامل و نامحدود به همه بخش‌ها، صندوق‌ها، صورت‌حساب، تراکنش‌ها و تنظیمات
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-amber-100 flex items-center justify-between text-[11px] font-bold text-amber-700">
                  <span>انتخاب حساب مدیر</span>
                  <ArrowLeft className="w-3 h-3 group-hover:-translate-x-1 transition-transform" />
                </div>
              </button>

              {/* 2. انباردار */}
              <button
                type="button"
                onClick={() => handleRoleSelect('warehouse')}
                className="group p-3.5 rounded-2xl border-2 border-blue-200 bg-gradient-to-b from-blue-50/70 to-white hover:border-blue-500 hover:shadow-md transition-all text-right cursor-pointer flex flex-col justify-between relative overflow-hidden"
              >
                <div className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <CheckCircle2 className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center mb-2 shadow-xs group-hover:scale-105 transition-transform">
                    <PackageCheck className="w-5 h-5" />
                  </div>
                  <h3 className="font-black text-xs sm:text-sm text-slate-900 group-hover:text-blue-700 transition-colors">
                    ۲. پنل انباردار
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-500 mt-1 leading-relaxed">
                    دسترسی به موجودی انبار، تراکنش‌ها و سوابق، صورت حساب و پیش‌فاکتور
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-blue-100 flex items-center justify-between text-[11px] font-bold text-blue-700">
                  <span>انتخاب حساب انباردار</span>
                  <ArrowLeft className="w-3 h-3 group-hover:-translate-x-1 transition-transform" />
                </div>
              </button>

              {/* 3. فروشنده */}
              <button
                type="button"
                onClick={() => handleRoleSelect('seller')}
                className="group p-3.5 rounded-2xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50/70 to-white hover:border-emerald-500 hover:shadow-md transition-all text-right cursor-pointer flex flex-col justify-between relative overflow-hidden"
              >
                <div className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <div>
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center mb-2 shadow-xs group-hover:scale-105 transition-transform">
                    <BadgePercent className="w-5 h-5" />
                  </div>
                  <h3 className="font-black text-xs sm:text-sm text-slate-900 group-hover:text-emerald-700 transition-colors">
                    ۳. پنل فروشنده
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-500 mt-1 leading-relaxed">
                    دسترسی انحصاری و سریع به موجودی انبار و صدور پیش‌فاکتور
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-emerald-100 flex items-center justify-between text-[11px] font-bold text-emerald-700">
                  <span>انتخاب حساب فروشنده</span>
                  <ArrowLeft className="w-3 h-3 group-hover:-translate-x-1 transition-transform" />
                </div>
              </button>
            </div>
          </div>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-200"></div>
            <span className="flex-shrink mx-4 text-xs font-bold text-slate-400">یا ورود با نام کاربری و رمز عبور</span>
            <div className="flex-grow border-t border-slate-200"></div>
          </div>

          {/* Manual Credentials Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-2xl font-bold flex items-center gap-2 animate-in fade-in">
                <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  نام کاربری:
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin / anbardar / seller"
                    className="w-full pr-10 pl-4 py-2.5 bg-slate-50 hover:bg-slate-100/80 focus:bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500 transition-all dir-ltr text-right"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  کلمه عبور:
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                  <input
                    ref={passwordInputRef}
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="******"
                    className="w-full pr-10 pl-10 py-2.5 bg-slate-50 hover:bg-slate-100/80 focus:bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500 transition-all dir-ltr text-right"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute left-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5 rounded-lg cursor-pointer"
                    title={showPassword ? 'مخفی کردن' : 'نمایش رمز'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 hover:from-slate-800 hover:to-slate-700 active:scale-98 text-white font-black text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer mt-1"
            >
              {isSubmitting ? (
                <span>در حال بررسی مشخصات...</span>
              ) : (
                <>
                  <span>ورود با مشخصات وارد شده</span>
                  <ArrowLeft className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      <div className="text-center mt-5 text-slate-500 text-xs font-medium z-10">
        سیستم یکپارچه مدیریت انبار، فروش و حسابداری تخصصی لوله و کلاف مس
      </div>
    </div>
  );
};
