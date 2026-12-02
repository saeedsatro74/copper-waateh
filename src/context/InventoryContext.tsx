import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { ToastContainer, ToastMessage } from '../components/Toast';
import {
  InventoryState,
  PalletItem,
  ReelItem,
  StandaloneReelItem,
  CoilPalletItem,
  CoilCartonItem,
  CoilCartonSubItem,
  CoilItem,
  BranchItem,
  LooseItem,
  ConsumableItem,
  Brand,
  Thickness,
  Diameter,
  Transaction,
  Invoice,
  InvoiceLineItem,
  User,
  Category,
  SelectedItemForAction,
  WarehouseProfile,
  ConsignmentItem,
  PaymentAllocation,
  PartnerInfo,
  BalanceAdjustmentRecord,
  Cheque,
} from '../types';
import { initialInventoryData, initialUsers } from '../data/initialData';
import { getPersianDateString, getPersianDateTimeString, getTehranTimeString, formatToman } from '../utils/persian';
import { formatThickness, formatDiameter } from '../utils/copper';
import {
  getSupabaseClient,
  getSupabaseConfig,
  fetchRemoteInventory,
  saveRemoteInventory,
  syncUserToSupabase,
  deleteUserFromSupabase,
} from '../lib/supabase';

interface InventoryContextType {
  state: InventoryState;
  currentUser: User | null;
  canUndo: boolean;
  canRedo: boolean;
  
  // Cloud & Supabase Sync
  isCloudConnected: boolean;
  isCloudSyncing: boolean;
  isOperationLoading: boolean;
  lastActionDescription: string | null;
  lastCloudSyncTime: string | null;
  cloudSyncError: string | null;
  syncNowWithCloud: () => Promise<void>;
  reloadFromCloud: () => Promise<void>;
  
  // Actions
  undo: () => void;
  redo: () => void;
  
  // Auth
  login: (username: string, password?: string) => User | null;
  logout: () => void;
  verifyCurrentUserPassword: (password: string) => boolean;
  changePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ success: boolean; message: string; savedToCloud: boolean }>;
  updateUserPassword: (
    userId: string,
    newPassword: string
  ) => Promise<{ success: boolean; message: string; savedToCloud: boolean }>;
  
  // Inventory operations
  unpackPallet: (palletId: string, selectedReelId?: string) => void;
  unpackCoilPallet: (coilPalletId: string) => void;
  unpackReelToLoose: (reelId: string) => void;
  unpackCoilCartonToLoose: (cartonId: string) => void;
  unpackCoilToLoose: (coilId: string) => void;
  unpackBranchToLoose: (branchId: string) => void;
  deductFromLooseItem: (looseItemId: string, deductKg: number, notes?: string, deductBranchCount?: number) => void;
  deductFromReelAndMoveToLoose: (reelId: string, deductKg: number, notes?: string) => void;
  deductFromCoilCartonAndMoveToLoose: (
    cartonId: string,
    deductKg: number,
    notes?: string,
    deductCoilsCount?: number,
    keepInCarton?: boolean
  ) => void;
  deductFromCoilAndMoveToLoose: (coilId: string, deductKg: number, notes?: string) => void;
  deductFromBranchAndMoveToLoose: (
    branchId: string,
    deductKg: number,
    notes?: string,
    deductCount?: number,
    keepInBundle?: boolean
  ) => void;
  
  addStockEntry: (
    type: Category,
    data: any,
    supplierName: string,
    pricePerKg?: number,
    purchaser?: string
  ) => void;
  
  processStockExitInvoice: (
    selectedItems: SelectedItemForAction[],
    customerName: string,
    customerPhone: string,
    customerAddress: string,
    pricePerKg: number,
    notes: string,
    customInvoiceNum?: string,
    itemPricesMap?: Record<string, number>
  ) => Invoice;
  
  clearCheque: (chequeId: string) => void;
  updateChequeStatus: (chequeId: string, status: 'pending' | 'cleared' | 'bounced' | 'returned') => void;
  deleteCheque: (chequeId: string) => void;
  
  cancelInvoiceAndReturnToStock: (invoiceId: string, reason?: string) => void;
  confirmOfficialExitInvoice: (
    invoiceId: string,
    allocation?: PaymentAllocation,
    chequesList?: { amount: number; chequeNumber: string; dueDate: string; bankName: string }[]
  ) => void;

  // Consignment Operations
  transferToConsignment: (
    items: SelectedItemForAction[],
    recipientName: string,
    recipientPhone: string,
    expectedReturnDate: string,
    notes: string,
    unitPrice?: number
  ) => void;
  returnFromConsignment: (consignmentId: string) => void;
  convertConsignmentToSale: (consignmentId: string, unitPrice: number, customerPhone?: string) => Invoice;

  // Partner Info & Balances
  updatePartnerInfo: (info: PartnerInfo) => void;
  adjustPartnerBalance: (
    targetAccount: 'partner1' | 'partner2' | 'shared',
    assetType: 'cash' | 'copper',
    operation: 'deposit' | 'withdraw' | 'set_direct',
    amount: number,
    notes?: string
  ) => void;

  // User Management
  addUser: (user: Omit<User, 'id' | 'createdAt'>) => void;
  updateUser: (user: User) => void;
  deleteUser: (userId: string) => void;
  
  // Warehouse Profile & Brands
  updateWarehouseProfile: (profile: WarehouseProfile) => void;
  addBrand: (brandName: string) => void;
  deleteBrand: (brandName: string) => boolean;

  // Deletion & Data Reset
  deleteInventoryItem: (category: Category, id: string) => void;
  deleteInvoice: (invoiceId: string) => void;
  deleteTransaction: (transactionId: string) => void;
  deleteConsignment: (consignmentId: string, returnToStock?: boolean) => void;
  clearAllData: () => void;
  recordConsumableConsumption: (itemData: {
    brand: Brand;
    thickness: Thickness;
    diameter: Diameter;
    weightKg: number;
    purpose: string;
    sourceCategory: string;
    sourceCode: string;
    notes?: string;
    sourceItem?: {
      category: Category;
      id: string;
      subItemId?: string;
      keepRemainderInSource?: boolean;
    };
  }) => void;
  deleteConsumable: (consumableId: string) => void;
  
  // Selected items helper for header exit/entry action
  selectedItems: SelectedItemForAction[];
  toggleSelectItem: (item: SelectedItemForAction) => void;
  clearSelectedItems: () => void;

  // Visual Notifications & Alerts
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const InventoryContext = createContext<InventoryContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'COPPER_WAREHOUSE_STATE_V1';

const getInitialState = (): InventoryState => {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          // Ensure any lingering sample numbers (100,000,000 / 50,000,000 / 20,000,000) are sanitized
          if (parsed.warehouseProfile?.partnerInfo) {
            const pInfo = parsed.warehouseProfile.partnerInfo;
            if (pInfo.partner1Account?.initialCash === 100000000) pInfo.partner1Account.initialCash = 0;
            if (pInfo.partner2Account?.initialCash === 50000000) pInfo.partner2Account.initialCash = 0;
            if (pInfo.sharedAccount?.initialCash === 20000000) pInfo.sharedAccount.initialCash = 0;
            if (pInfo.partner1Account?.initialCopperKg === 500) pInfo.partner1Account.initialCopperKg = 0;
            if (pInfo.partner2Account?.initialCopperKg === 300) pInfo.partner2Account.initialCopperKg = 0;
            if (pInfo.sharedAccount?.initialCopperKg === 400) pInfo.sharedAccount.initialCopperKg = 0;
          }

          // Ensure all 3 default roles exist in users list
          const existingUsers: User[] = Array.isArray(parsed.users) ? parsed.users : [];
          const mergedUsers = [...existingUsers];
          initialUsers.forEach((defUser) => {
            if (!mergedUsers.some((u) => u.username.toLowerCase() === defUser.username.toLowerCase())) {
              mergedUsers.push(defUser);
            }
          });

          return {
            ...initialInventoryData,
            ...parsed,
            coilPallets: Array.isArray(parsed.coilPallets) ? parsed.coilPallets : [],
            coilCartons: Array.isArray(parsed.coilCartons) ? parsed.coilCartons : [],
            consumables: Array.isArray(parsed.consumables) ? parsed.consumables : [],
            users: mergedUsers,
          };
        }
      }
    } catch (e) {
      console.warn('Failed to parse cached inventory state:', e);
    }
  }
  return initialInventoryData;
};

export const InventoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Undo/Redo history state pattern with localStorage cache support
  const [history, setHistory] = useState<{
    past: InventoryState[];
    present: InventoryState;
    future: InventoryState[];
  }>({
    past: [],
    present: getInitialState(),
    future: [],
  });

  // Cloud / Supabase Sync State
  const [isCloudConnected, setIsCloudConnected] = useState<boolean>(false);
  const [isCloudSyncing, setIsCloudSyncing] = useState<boolean>(false);
  const [isOperationLoading, setIsOperationLoading] = useState<boolean>(false);
  const [lastActionDescription, setLastActionDescription] = useState<string | null>(null);
  const [lastCloudSyncTime, setLastCloudSyncTime] = useState<string | null>(null);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  // Timestamp of last local modification to prevent stale cloud broadcasts from reverting changes
  const lastLocalMutationTime = useRef<number>(0);
  const cloudSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Strict in-memory authentication only (NEVER cached in sessionStorage or localStorage)
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const sessionStartRef = useRef<number | null>(null);
  const [selectedItems, setSelectedItems] = useState<SelectedItemForAction[]>([]);

  // Toast Notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Ensure any legacy auth session cache is cleared on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem('COPPER_AUTH_USER_V1');
        localStorage.removeItem('COPPER_AUTH_USER_V1');
      } catch {}
    }
  }, []);

  // Strict 10-minute session auto-logout (logs out 10 minutes after login, even across tab sleep)
  useEffect(() => {
    if (!currentUser) {
      sessionStartRef.current = null;
      return;
    }

    const SESSION_LIMIT_MS = 10 * 60 * 1000; // 10 minutes
    if (!sessionStartRef.current) {
      sessionStartRef.current = Date.now();
    }

    let isLoggedOut = false;
    const performTimedLogout = () => {
      if (isLoggedOut) return;
      isLoggedOut = true;
      sessionStartRef.current = null;
      setCurrentUser(null);
      if (typeof window !== 'undefined') {
        try {
          sessionStorage.removeItem('COPPER_AUTH_USER_V1');
          localStorage.removeItem('COPPER_AUTH_USER_V1');
        } catch {}
      }
      showToast('نشست کاربری شما پس از ۱۰ دقیقه به پایان رسید. لطفاً مجدداً وارد شوید.', 'info');
    };

    const checkExpiry = () => {
      if (sessionStartRef.current && Date.now() - sessionStartRef.current >= SESSION_LIMIT_MS) {
        performTimedLogout();
      }
    };

    const remaining = Math.max(0, SESSION_LIMIT_MS - (Date.now() - sessionStartRef.current));
    const timeoutId = setTimeout(performTimedLogout, remaining);
    const intervalId = setInterval(checkExpiry, 10000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkExpiry();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', checkExpiry);

    return () => {
      clearTimeout(timeoutId);
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', checkExpiry);
    };
  }, [currentUser, showToast]);

  // Helper to commit state changes with bounded undo history and debounced cloud persistence
  const updatePresentState = (newPresent: InventoryState, actionDescription?: string) => {
    lastLocalMutationTime.current = Date.now();

    // 1. Update React state (cap Undo stack to last 20 snapshots to prevent memory bloat)
    setHistory((prev) => ({
      past: [...prev.past.slice(-19), prev.present],
      present: newPresent,
      future: [],
    }));

    // 2. Single synchronous LocalStorage commit
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newPresent));
      } catch (e) {
        console.warn('LocalStorage save error:', e);
      }
    }

    // 3. Brief non-blocking UI feedback & debounced Cloud Push
    if (actionDescription) {
      setLastActionDescription(actionDescription);
      setIsOperationLoading(true);
      setTimeout(() => {
        setIsOperationLoading(false);
        setLastActionDescription(null);
      }, 150);
    }

    const config = getSupabaseConfig();
    if (config.isConfigured) {
      if (cloudSaveTimeoutRef.current) {
        clearTimeout(cloudSaveTimeoutRef.current);
      }

      cloudSaveTimeoutRef.current = setTimeout(() => {
        setIsCloudSyncing(true);
        saveRemoteInventory(newPresent)
          .then((res) => {
            if (res.success) {
              setIsCloudConnected(true);
              setLastCloudSyncTime(getTehranTimeString());
              setCloudSyncError(null);
            } else if (res.error) {
              setCloudSyncError(res.error);
            }
          })
          .catch((err) => {
            setCloudSyncError(err?.message || 'خطا در ذخیره ابری');
          })
          .finally(() => {
            setIsCloudSyncing(false);
          });
      }, 300);
    }
  };

  // 2. Manual/Triggered sync to Supabase
  const syncNowWithCloud = async () => {
    const config = getSupabaseConfig();
    if (!config.isConfigured) return;
    setIsCloudSyncing(true);
    setIsOperationLoading(true);
    setCloudSyncError(null);
    try {
      const res = await saveRemoteInventory(history.present);
      if (res.success) {
        setIsCloudConnected(true);
        setLastCloudSyncTime(new Date().toLocaleTimeString('fa-IR'));
        showToast('اطلاعات با موفقیت در دیتابیس ابری همگام گردید.', 'success');
      } else if (res.error) {
        setCloudSyncError(res.error);
        showToast(`خطای همگام‌سازی ابری: ${res.error}`, 'error');
      }
    } catch (err: any) {
      setCloudSyncError(err.message || 'خطا در همگام‌سازی ابری');
      showToast('خطا در ارتباط با سرور ابری', 'error');
    } finally {
      setIsCloudSyncing(false);
      setIsOperationLoading(false);
    }
  };

  // 3. Reload from Supabase
  const reloadFromCloud = async () => {
    const config = getSupabaseConfig();
    if (!config.isConfigured) return;
    
    // If user made a local modification in the last 4 seconds, don't overwrite with older remote data
    if (Date.now() - lastLocalMutationTime.current < 4000) {
      return;
    }

    setIsCloudSyncing(true);
    setCloudSyncError(null);
    try {
      const remote = await fetchRemoteInventory();
      if (remote.state) {
        // Double check local mutation time before applying
        if (Date.now() - lastLocalMutationTime.current >= 4000) {
          const rState = remote.state as InventoryState;
          const existingUsers: User[] = Array.isArray(rState.users) ? rState.users : [];
          const mergedUsers = [...existingUsers];
          initialUsers.forEach((defUser) => {
            if (!mergedUsers.some((u) => u.username.toLowerCase() === defUser.username.toLowerCase())) {
              mergedUsers.push(defUser);
            }
          });
          const normalizedRemote: InventoryState = {
            ...initialInventoryData,
            ...rState,
            coilPallets: Array.isArray(rState.coilPallets) ? rState.coilPallets : [],
            coilCartons: Array.isArray(rState.coilCartons) ? rState.coilCartons : [],
            consumables: Array.isArray(rState.consumables) ? rState.consumables : [],
            users: mergedUsers,
          };
          setHistory((prev) => ({
            past: [...prev.past, prev.present],
            present: normalizedRemote,
            future: [],
          }));
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(normalizedRemote));
            } catch {}
          }
          setIsCloudConnected(true);
          setLastCloudSyncTime(remote.updatedAt ? new Date(remote.updatedAt).toLocaleTimeString('fa-IR') : 'هم‌اکنون');
        }
      } else if (remote.error) {
        setCloudSyncError(remote.error);
      } else {
        // First time cloud initialization - upload local state
        setIsCloudConnected(true);
        await saveRemoteInventory(history.present);
        setLastCloudSyncTime('هم‌اکنون');
      }
    } catch (err: any) {
      setCloudSyncError(err.message || 'خطا در بارگذاری از دیتابیس');
    } finally {
      setIsCloudSyncing(false);
    }
  };

  // 4. Initial load from Supabase and listen to Realtime changes
  useEffect(() => {
    const config = getSupabaseConfig();
    if (!config.isConfigured) {
      setIsCloudConnected(false);
      return;
    }

    reloadFromCloud();

    // Subscribe to Realtime Postgres changes
    const client = getSupabaseClient();
    if (!client) return;

    try {
      const channel = client
        .channel('warehouse_sync_changes')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'warehouse_sync' },
          (payload: any) => {
            // Protect against overwriting fresh local mutations with stale broadcasts
            if (Date.now() - lastLocalMutationTime.current < 4000) {
              return;
            }

            if (payload.new && payload.new.data) {
              setHistory((prev) => ({
                past: [...prev.past, prev.present],
                present: payload.new.data as InventoryState,
                future: [],
              }));
              setIsCloudConnected(true);
              setLastCloudSyncTime(new Date().toLocaleTimeString('fa-IR'));
            }
          }
        )
        .subscribe();

      return () => {
        client.removeChannel(channel);
      };
    } catch (err) {
      console.warn('Realtime subscription error:', err);
    }
  }, []);

  const undo = () => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      const newPast = prev.past.slice(0, prev.past.length - 1);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(previous));
        } catch {}
      }
      return {
        past: newPast,
        present: previous,
        future: [prev.present, ...prev.future.slice(0, 19)],
      };
    });
  };

  const redo = () => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      const newFuture = prev.future.slice(1);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
        } catch {}
      }
      return {
        past: [...prev.past.slice(-19), prev.present],
        present: next,
        future: newFuture,
      };
    });
  };

  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;
  const state = history.present;

  const fmtSpec = (brand: string, thickness: string, diameter: string) => {
    const u = state.warehouseProfile.unitSettings;
    return `برند ${brand} | سایز ${formatDiameter(diameter, u?.diameterUnit)} | ضخامت ${formatThickness(thickness, u?.thicknessUnit)}`;
  };
  const fmtSizeShort = (thickness: string, diameter: string) => {
    const u = state.warehouseProfile.unitSettings;
    return `${formatDiameter(diameter, u?.diameterUnit)} (ضخامت ${formatThickness(thickness, u?.thicknessUnit)})`;
  };

  // Auth functions (password stays in state.users / DB, never exposed in currentUser state or browser session cache)
  const sanitizeActiveUser = (u: User): User => ({
    ...u,
    password: '',
  });

  const login = (username: string, password?: string): User | null => {
    const cleanUsername = (username || '').toLowerCase().trim();
    const cleanPassword = (password || '').trim();

    if (!cleanUsername || !cleanPassword) {
      return null;
    }

    const found = state.users.find(
      (u) => u.username.toLowerCase() === cleanUsername
    );
    if (found) {
      // Must match password strictly
      if (found.password && found.password.trim() === cleanPassword) {
        const safeUser = sanitizeActiveUser(found);
        sessionStartRef.current = Date.now();
        setCurrentUser(safeUser);
        return safeUser;
      }
    }
    return null;
  };

  const logout = () => {
    sessionStartRef.current = null;
    setCurrentUser(null);
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem('COPPER_AUTH_USER_V1');
        localStorage.removeItem('COPPER_AUTH_USER_V1');
      } catch {}
    }
  };

  const verifyCurrentUserPassword = (password: string): boolean => {
    if (!currentUser) return false;
    const realUser = state.users.find((u) => u.id === currentUser.id);
    if (!realUser || !realUser.password) return false;
    return realUser.password.trim() === (password || '').trim();
  };

  // Toggle item selection for Exit / Issuance
  const toggleSelectItem = (item: SelectedItemForAction) => {
    setSelectedItems((prev) => {
      const exists = prev.some(
        (i) => i.id === item.id && i.subItemId === item.subItemId
      );
      if (exists) {
        return prev.filter(
          (i) => !(i.id === item.id && i.subItemId === item.subItemId)
        );
      } else {
        return [...prev, item];
      }
    });
  };

  const clearSelectedItems = () => {
    setSelectedItems([]);
  };

  // Rule: Unpack Pallet.
  // When a reel inside a pallet is selected/opened, the entire pallet unpacks.
  // All remaining reels from that pallet become standalone reels in the "reels" category!
  const unpackPallet = (palletId: string, selectedReelId?: string) => {
    const pallet = state.pallets.find((p) => p.id === palletId);
    if (!pallet) return;

    // Convert all reels in pallet into standalone reels
    const newStandaloneReels: StandaloneReelItem[] = pallet.reels.map((r, index) => ({
      id: `srel-unp-${Date.now()}-${index}`,
      reelCode: `${r.serialNo}`,
      brand: pallet.brand,
      thickness: pallet.thickness,
      diameter: pallet.diameter,
      weightKg: r.weightKg,
      originPalletCode: pallet.palletCode,
      entryDate: getPersianDateString(),
      location: pallet.location,
      purchaser: pallet.purchaser,
      buyPricePerKg: pallet.buyPricePerKg,
      notes: `جدا شده از پالت ${pallet.palletCode}`,
    }));

    // Total weight unpacked
    const totalUnpackedWeight = pallet.reels.reduce((sum, r) => sum + r.weightKg, 0);

    // Create Transaction record
    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'pallet_unpack',
      title: `باز کردن پالت ${pallet.palletCode} — سایز ${fmtSizeShort(pallet.thickness, pallet.diameter)}`,
      category: 'pallet',
      itemsCount: pallet.reels.length,
      totalWeightKg: totalUnpackedWeight,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(pallet.brand, pallet.thickness, pallet.diameter)} | ${pallet.reels.length} قرقره به وزن مجموع ${totalUnpackedWeight} کیلوگرم به قرقره‌ها منتقل شد.`,
      itemSummaries: pallet.reels.map(
        (r) => `قرقره ${r.serialNo} (${fmtSizeShort(pallet.thickness, pallet.diameter)}): ${r.weightKg} کیلوگرم`
      ),
    };

    // Remove pallet from pallets array, prepend new reels so they appear immediately at top
    const updatedPallets = state.pallets.filter((p) => p.id !== palletId);
    const updatedReels = [...newStandaloneReels, ...state.reels];
    const updatedTransactions = [newTx, ...state.transactions];

    updatePresentState({
      ...state,
      pallets: updatedPallets,
      reels: updatedReels,
      transactions: updatedTransactions,
    });

    showToast(`پالت ${pallet.palletCode} باز شد و ${pallet.reels.length} قرقره به بخش قرقره‌ها اضافه شد.`, 'success');
  };

  // Rule: Unpack Coil Pallet (پالت کلاف -> کارتن کلاف‌ها)
  const unpackCoilPallet = (coilPalletId: string) => {
    const coilPallet = (state.coilPallets || []).find((p) => p.id === coilPalletId);
    if (!coilPallet) return;

    const newCartons: CoilCartonItem[] = coilPallet.cartons.map((c, index) => ({
      id: `crtn-unp-${Date.now()}-${index}`,
      cartonCode: c.serialNo,
      brand: coilPallet.brand,
      thickness: coilPallet.thickness,
      diameter: coilPallet.diameter,
      coilLengthMeters: c.coilLengthMeters || coilPallet.coilLengthMeters,
      coilsCount: c.coilsCount || coilPallet.coilsPerCarton || 1,
      weightKg: c.weightKg,
      originPalletCode: coilPallet.palletCode,
      entryDate: getPersianDateString(),
      location: coilPallet.location,
      purchaser: coilPallet.purchaser,
      buyPricePerKg: coilPallet.buyPricePerKg,
      notes: `جدا شده از پالت کلاف ${coilPallet.palletCode}`,
    }));

    const totalUnpackedWeight = coilPallet.cartons.reduce((sum, c) => sum + c.weightKg, 0);

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'pallet_unpack',
      title: `باز کردن پالت کلاف ${coilPallet.palletCode} — سایز ${fmtSizeShort(coilPallet.thickness, coilPallet.diameter)}`,
      category: 'coil_pallet',
      itemsCount: coilPallet.cartons.length,
      totalWeightKg: totalUnpackedWeight,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(coilPallet.brand, coilPallet.thickness, coilPallet.diameter)} | ${coilPallet.cartons.length} کارتن کلاف (وزن کل ${totalUnpackedWeight} کیلوگرم) به کارتن کلاف منتقل شد.`,
      itemSummaries: coilPallet.cartons.map(
        (c) => `کارتن ${c.serialNo} (${c.coilsCount} کلاف ${c.coilLengthMeters} متری | ${fmtSizeShort(coilPallet.thickness, coilPallet.diameter)}): ${c.weightKg} کیلوگرم`
      ),
    };

    const updatedCoilPallets = (state.coilPallets || []).filter((p) => p.id !== coilPalletId);
    const updatedCoilCartons = [...newCartons, ...(state.coilCartons || [])];

    updatePresentState({
      ...state,
      coilPallets: updatedCoilPallets,
      coilCartons: updatedCoilCartons,
      transactions: [newTx, ...state.transactions],
    });

    showToast(`پالت کلاف ${coilPallet.palletCode} باز شد و ${coilPallet.cartons.length} کارتن به بخش کارتن کلاف اضافه شد.`, 'success');
  };

  // Rule: Unpack Reel to Loose (خورده‌فروشی)
  // When a reel in "reels" category is opened for retail, it moves to "loose" category.
  const unpackReelToLoose = (reelId: string) => {
    const reel = state.reels.find((r) => r.id === reelId);
    if (!reel) return;

    const newLooseItem: LooseItem = {
      id: `los-unp-${Date.now()}`,
      code: `LSE-${reel.reelCode}`,
      brand: reel.brand,
      thickness: reel.thickness,
      diameter: reel.diameter,
      weightKg: reel.weightKg,
      purchaser: reel.purchaser,
      buyPricePerKg: reel.buyPricePerKg,
      description: `قرقره باز شده ${reel.reelCode} - آماده خورده‌فروشی`,
      originType: 'opened_reel',
      entryDate: getPersianDateString(),
      notes: `انتقال مستقیم از دسته قرقره‌ها به خورده‌فروشی`,
    };

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'reel_unpack',
      title: `تفکیک قرقره ${reel.reelCode} به خورده‌فروشی — سایز ${fmtSizeShort(reel.thickness, reel.diameter)}`,
      category: 'reel',
      itemsCount: 1,
      totalWeightKg: reel.weightKg,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(reel.brand, reel.thickness, reel.diameter)} | وزن ${reel.weightKg} کیلوگرم (کد قرقره ${reel.reelCode}) به خورده‌فروشی منتقل شد.`,
    };

    const updatedReels = state.reels.filter((r) => r.id !== reelId);
    const updatedLoose = [newLooseItem, ...state.loose];
    const updatedTransactions = [newTx, ...state.transactions];

    updatePresentState({
      ...state,
      reels: updatedReels,
      loose: updatedLoose,
      transactions: updatedTransactions,
    });

    showToast(`قرقره ${reel.reelCode} باز شد و به بخش خورده‌فروشی منتقل گردید.`, 'success');
  };

  // Rule: Unpack Coil Carton to Loose (کارتن کلاف -> خورده‌فروشی)
  const unpackCoilCartonToLoose = (cartonId: string) => {
    const carton = (state.coilCartons || []).find((c) => c.id === cartonId);
    if (!carton) return;

    const newLooseItem: LooseItem = {
      id: `los-unp-${Date.now()}`,
      code: `LSE-${carton.cartonCode}`,
      brand: carton.brand,
      thickness: carton.thickness,
      diameter: carton.diameter,
      weightKg: carton.weightKg,
      purchaser: carton.purchaser,
      buyPricePerKg: carton.buyPricePerKg,
      description: `کارتن کلاف باز شده ${carton.cartonCode} (${carton.coilsCount} کلاف ${carton.coilLengthMeters} متری) - آماده خورده‌فروشی`,
      originType: 'opened_coil_carton',
      entryDate: getPersianDateString(),
      notes: `انتقال مستقیم از دسته کارتن کلاف به خورده‌فروشی`,
    };

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'reel_unpack',
      title: `تفکیک کارتن کلاف ${carton.cartonCode} به خورده‌فروشی — سایز ${fmtSizeShort(carton.thickness, carton.diameter)}`,
      category: 'coil_carton',
      itemsCount: carton.coilsCount || 1,
      totalWeightKg: carton.weightKg,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(carton.brand, carton.thickness, carton.diameter)} | ${carton.coilsCount} کلاف ${carton.coilLengthMeters} متری | وزن ${carton.weightKg} کیلوگرم به خورده‌فروشی منتقل شد.`,
    };

    const updatedCoilCartons = (state.coilCartons || []).filter((c) => c.id !== cartonId);
    const updatedLoose = [newLooseItem, ...state.loose];

    updatePresentState({
      ...state,
      coilCartons: updatedCoilCartons,
      loose: updatedLoose,
      transactions: [newTx, ...state.transactions],
    });

    showToast(`کارتن کلاف ${carton.cartonCode} باز شد و به بخش خورده‌فروشی منتقل گردید.`, 'success');
  };

  const unpackCoilToLoose = (coilId: string) => {
    const coil = state.coils.find((c) => c.id === coilId);
    if (!coil) return;

    const newLooseItem: LooseItem = {
      id: `los-unp-${Date.now()}`,
      code: `LSE-COIL-${coil.code}`,
      brand: coil.brand,
      thickness: coil.thickness,
      diameter: coil.diameter,
      weightKg: coil.weightKg,
      purchaser: coil.purchaser,
      buyPricePerKg: coil.buyPricePerKg,
      description: `کلاف باز شده ${coil.code}${coil.lengthMeters ? ` (${coil.lengthMeters} متری)` : ''} - آماده خورده‌فروشی`,
      originType: 'opened_coil',
      entryDate: getPersianDateString(),
      notes: `انتقال مستقیم از دسته کلاف‌ها به خورده‌فروشی`,
    };

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'reel_unpack',
      title: `تفکیک کلاف ${coil.code} به خورده‌فروشی — سایز ${fmtSizeShort(coil.thickness, coil.diameter)}`,
      category: 'coil',
      itemsCount: 1,
      totalWeightKg: coil.weightKg,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(coil.brand, coil.thickness, coil.diameter)} | وزن ${coil.weightKg} کیلوگرم${coil.lengthMeters ? ` | متراژ ${coil.lengthMeters} متر` : ''} به خورده‌فروشی منتقل شد.`,
    };

    const updatedCoils = state.coils.filter((c) => c.id !== coilId);
    const updatedLoose = [newLooseItem, ...state.loose];
    const updatedTransactions = [newTx, ...state.transactions];

    updatePresentState({
      ...state,
      coils: updatedCoils,
      loose: updatedLoose,
      transactions: updatedTransactions,
    });

    showToast(`کلاف ${coil.code} با موفقیت به دسته خورده‌فروشی منتقل شد.`, 'success');
  };

  const unpackBranchToLoose = (branchId: string) => {
    const branch = state.branches.find((b) => b.id === branchId);
    if (!branch) return;

    const newLooseItem: LooseItem = {
      id: `los-unp-${Date.now()}`,
      code: `LSE-BRN-${branch.code}`,
      brand: branch.brand,
      thickness: branch.thickness,
      diameter: branch.diameter,
      weightKg: branch.totalWeightKg,
      branchCount: branch.count,
      branchLengthMeters: branch.lengthMeters,
      purchaser: branch.purchaser,
      buyPricePerKg: branch.buyPricePerKg,
      description: `شاخه باز شده بندیل ${branch.code} (${branch.count} شاخه ${branch.lengthMeters} متری) - آماده خورده‌فروشی`,
      originType: 'opened_branch',
      entryDate: getPersianDateString(),
      notes: `انتقال مستقیم از دسته بندیل شاخه‌ها به خورده‌فروشی`,
    };

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'reel_unpack',
      title: `تفکیک بندیل شاخه ${branch.code} (${branch.count} شاخه) به خورده‌فروشی — سایز ${fmtSizeShort(branch.thickness, branch.diameter)}`,
      category: 'branch',
      itemsCount: branch.count,
      totalWeightKg: branch.totalWeightKg,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(branch.brand, branch.thickness, branch.diameter)} | ${branch.count} شاخه ${branch.lengthMeters} متری | وزن کل ${branch.totalWeightKg} کیلوگرم به خورده‌فروشی منتقل شد.`,
    };

    const updatedBranches = state.branches.filter((b) => b.id !== branchId);
    const updatedLoose = [newLooseItem, ...state.loose];
    const updatedTransactions = [newTx, ...state.transactions];

    updatePresentState({
      ...state,
      branches: updatedBranches,
      loose: updatedLoose,
      transactions: updatedTransactions,
    });

    showToast(`بندیل شاخه ${branch.code} با موفقیت به دسته خورده‌فروشی منتقل شد.`, 'success');
  };

  // Deduct weight (and branch count when applicable) from Loose Item
  const deductFromLooseItem = (
    looseItemId: string,
    deductKg: number,
    notes?: string,
    deductBranchCount?: number
  ) => {
    const looseItem = state.loose.find((l) => l.id === looseItemId);
    if (!looseItem || deductKg <= 0) return;

    const currentWeight = looseItem.weightKg;
    const remainingWeight = Math.max(0, Math.round((currentWeight - deductKg) * 100) / 100);

    const hasBranchTracking = typeof looseItem.branchCount === 'number' && looseItem.branchCount > 0;
    const currentBranches = looseItem.branchCount || 0;
    const avgBranchWeight = hasBranchTracking ? currentWeight / currentBranches : 0;
    const deductedBranches =
      deductBranchCount !== undefined
        ? deductBranchCount
        : hasBranchTracking
        ? Math.max(1, Math.round(deductKg / (avgBranchWeight || 1)))
        : undefined;
    const remainingBranches =
      hasBranchTracking && deductedBranches !== undefined
        ? remainingWeight <= 0.01
          ? 0
          : Math.max(0, currentBranches - deductedBranches)
        : undefined;

    let updatedLoose: LooseItem[];
    if (remainingWeight <= 0.01) {
      updatedLoose = state.loose.filter((l) => l.id !== looseItemId);
    } else {
      updatedLoose = state.loose.map((l) =>
        l.id === looseItemId
          ? {
              ...l,
              weightKg: remainingWeight,
              ...(hasBranchTracking && remainingBranches !== undefined
                ? { branchCount: remainingBranches }
                : {}),
            }
          : l
      );
    }

    const branchLabel =
      deductedBranches !== undefined && deductedBranches > 0
        ? `${deductedBranches} شاخه (${deductKg} کیلوگرم)`
        : `${deductKg} کیلوگرم`;
    const remainingLabel =
      remainingWeight <= 0.01
        ? '۰ (خروج کامل)'
        : remainingBranches !== undefined
        ? `${remainingBranches} شاخه (${remainingWeight} کیلوگرم)`
        : `${remainingWeight} کیلوگرم`;

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'exit',
      title: `خروج از خورده‌فروشی (${looseItem.code}): ${branchLabel} — سایز ${fmtSizeShort(looseItem.thickness, looseItem.diameter)}`,
      category: 'loose',
      itemsCount: deductedBranches || 1,
      totalWeightKg: deductKg,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(looseItem.brand, looseItem.thickness, looseItem.diameter)} | خروجی: ${branchLabel} | باقیمانده: ${remainingLabel}${notes ? ` | ${notes}` : ''}`,
    };

    updatePresentState({
      ...state,
      loose: updatedLoose,
      transactions: [newTx, ...state.transactions],
    });

    showToast(`خروج ${branchLabel} از خورده‌فروشی با موفقیت ثبت شد.`, 'success');
  };

  // Deduct weight/meters from Reel & automatically move remaining reel to Loose
  const deductFromReelAndMoveToLoose = (reelId: string, deductKg: number, notes?: string) => {
    const reel = state.reels.find((r) => r.id === reelId);
    if (!reel || deductKg <= 0) return;

    const totalWeight = reel.weightKg;
    const remainingWeight = Math.max(0, totalWeight - deductKg);

    // Remove reel from standalone reels
    const updatedReels = state.reels.filter((r) => r.id !== reelId);

    let updatedLoose = [...state.loose];
    if (remainingWeight > 0) {
      const newLooseItem: LooseItem = {
        id: `los-unp-${Date.now()}`,
        code: `LSE-${reel.reelCode}`,
        brand: reel.brand,
        thickness: reel.thickness,
        diameter: reel.diameter,
        weightKg: Math.round(remainingWeight * 100) / 100,
        description: `قرقره باز شده ${reel.reelCode} (کاهش ${deductKg} کیلوگرم) - آماده خورده‌فروشی`,
        originType: 'opened_reel',
        entryDate: getPersianDateString(),
        notes: notes || `برداشت ${deductKg} کیلوگرم و انتقال باقیمانده به خورده‌فروشی`,
      };
      updatedLoose.unshift(newLooseItem);
    }

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'reel_unpack',
      title: `برداشت ${deductKg} ک‌گ از قرقره ${reel.reelCode} — سایز ${fmtSizeShort(reel.thickness, reel.diameter)}`,
      category: 'reel',
      itemsCount: 1,
      totalWeightKg: deductKg,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(reel.brand, reel.thickness, reel.diameter)} | برداشتی: ${deductKg} کیلوگرم از ${totalWeight} کیلوگرم | باقیمانده (${remainingWeight} کیلوگرم) به خورده‌فروشی منتقل شد${notes ? ` | ${notes}` : ''}`,
    };

    updatePresentState({
      ...state,
      reels: updatedReels,
      loose: updatedLoose,
      transactions: [newTx, ...state.transactions],
    });

    showToast(`کسر وزن ${deductKg} کیلوگرم ثبت شد و باقیمانده به خورده‌فروشی منتقل گردید.`, 'success');
  };

  // Deduct coils/weight/meters from Coil Carton & either reduce carton count or move remainder to Loose
  const deductFromCoilCartonAndMoveToLoose = (
    cartonId: string,
    deductKg: number,
    notes?: string,
    deductCoilsCount?: number,
    keepInCarton: boolean = true
  ) => {
    const carton = (state.coilCartons || []).find((c) => c.id === cartonId);
    if (!carton || deductKg <= 0) return;

    const totalWeight = carton.weightKg;
    const remainingWeight = Math.max(0, Math.round((totalWeight - deductKg) * 100) / 100);
    const currentCoils = carton.coilsCount || 1;
    const perCoilWeight = currentCoils > 0 ? totalWeight / currentCoils : totalWeight;
    const coilsToDeduct =
      deductCoilsCount !== undefined
        ? deductCoilsCount
        : Math.max(1, Math.round(deductKg / (perCoilWeight || 1)));
    const remainingCoils = Math.max(0, currentCoils - coilsToDeduct);

    let updatedCoilCartons = [...(state.coilCartons || [])];
    let updatedLoose = [...state.loose];

    if (keepInCarton && remainingCoils > 0 && remainingWeight > 0) {
      updatedCoilCartons = updatedCoilCartons.map((c) =>
        c.id === cartonId
          ? {
              ...c,
              coilsCount: remainingCoils,
              weightKg: remainingWeight,
            }
          : c
      );
    } else {
      updatedCoilCartons = updatedCoilCartons.filter((c) => c.id !== cartonId);
      if (remainingWeight > 0) {
        const newLooseItem: LooseItem = {
          id: `los-unp-${Date.now()}`,
          code: `LSE-${carton.cartonCode}`,
          brand: carton.brand,
          thickness: carton.thickness,
          diameter: carton.diameter,
          weightKg: remainingWeight,
          purchaser: carton.purchaser,
          buyPricePerKg: carton.buyPricePerKg,
          description: `کارتن کلاف باز شده ${carton.cartonCode} (کسر ${deductKg} کیلوگرم${deductCoilsCount ? ` / ${deductCoilsCount} کلاف` : ''}) - آماده خورده‌فروشی`,
          originType: 'opened_coil_carton',
          entryDate: getPersianDateString(),
          notes: notes || `برداشت ${deductKg} کیلوگرم و انتقال باقیمانده به خورده‌فروشی`,
        };
        updatedLoose.unshift(newLooseItem);
      }
    }

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'reel_unpack',
      title: `برداشت ${deductCoilsCount ? `${deductCoilsCount} کلاف (${deductKg} ک‌گ)` : `${deductKg} ک‌گ`} از کارتن ${carton.cartonCode} — سایز ${fmtSizeShort(carton.thickness, carton.diameter)}`,
      category: 'coil_carton',
      itemsCount: coilsToDeduct,
      totalWeightKg: deductKg,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(carton.brand, carton.thickness, carton.diameter)} | متراژ هر کلاف: ${carton.coilLengthMeters} متر | ${
        keepInCarton && remainingCoils > 0 && remainingWeight > 0
          ? `باقیمانده در کارتن: ${remainingCoils} کلاف (${remainingWeight} کیلوگرم)`
          : `باقیمانده (${remainingWeight} کیلوگرم) به خورده‌فروشی منتقل شد`
      }${notes ? ` | ${notes}` : ''}`,
    };

    updatePresentState({
      ...state,
      coilCartons: updatedCoilCartons,
      loose: updatedLoose,
      transactions: [newTx, ...state.transactions],
    });

    showToast(
      keepInCarton && remainingCoils > 0 && remainingWeight > 0
        ? `برداشت ${deductCoilsCount ? `${deductCoilsCount} کلاف (${deductKg} کیلوگرم)` : `${deductKg} کیلوگرم`} ثبت شد و کارتن با ${remainingCoils} کلاف به‌روزرسانی گردید.`
        : `برداشت ${deductKg} کیلوگرم ثبت شد و باقیمانده به خورده‌فروشی منتقل گردید.`,
      'success'
    );
  };

  const deductFromCoilAndMoveToLoose = (coilId: string, deductKg: number, notes?: string) => {
    const coil = state.coils.find((c) => c.id === coilId);
    if (!coil || deductKg <= 0) return;

    const totalWeight = coil.weightKg;
    const remainingWeight = Math.max(0, totalWeight - deductKg);

    // Remove coil from coils
    const updatedCoils = state.coils.filter((c) => c.id !== coilId);

    let updatedLoose = [...state.loose];
    if (remainingWeight > 0) {
      const newLooseItem: LooseItem = {
        id: `los-unp-${Date.now()}`,
        code: `LSE-${coil.code}`,
        brand: coil.brand,
        thickness: coil.thickness,
        diameter: coil.diameter,
        weightKg: Math.round(remainingWeight * 100) / 100,
        description: `کلاف باز شده ${coil.code} (کاهش ${deductKg} کیلوگرم) - آماده خورده‌فروشی`,
        originType: 'opened_coil',
        entryDate: getPersianDateString(),
        notes: notes || `برداشت ${deductKg} کیلوگرم و انتقال باقیمانده به خورده‌فروشی`,
      };
      updatedLoose.unshift(newLooseItem);
    }

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'reel_unpack',
      title: `برداشت ${deductKg} ک‌گ از کلاف ${coil.code} — سایز ${fmtSizeShort(coil.thickness, coil.diameter)}`,
      category: 'coil',
      itemsCount: 1,
      totalWeightKg: deductKg,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(coil.brand, coil.thickness, coil.diameter)} | برداشتی: ${deductKg} کیلوگرم | باقیمانده (${remainingWeight} کیلوگرم) به خورده‌فروشی منتقل شد${notes ? ` | ${notes}` : ''}`,
    };

    updatePresentState({
      ...state,
      coils: updatedCoils,
      loose: updatedLoose,
      transactions: [newTx, ...state.transactions],
    });

    showToast(`برداشت ${deductKg} کیلوگرم از کلاف با موفقیت انجام شد و باقیمانده به خورده‌فروشی رفت.`, 'success');
  };

  const deductFromBranchAndMoveToLoose = (
    branchId: string,
    deductKg: number,
    notes?: string,
    deductCount?: number,
    keepInBundle: boolean = true
  ) => {
    const branch = state.branches.find((b) => b.id === branchId);
    if (!branch || deductKg <= 0) return;

    const totalWeight = branch.totalWeightKg;
    const remainingWeight = Math.max(0, Math.round((totalWeight - deductKg) * 100) / 100);
    const countToDeduct = deductCount !== undefined ? deductCount : 1;
    const remainingCount = Math.max(0, branch.count - countToDeduct);

    let updatedBranches = [...state.branches];
    let updatedLoose = [...state.loose];

    if (keepInBundle && remainingCount > 0 && remainingWeight > 0) {
      updatedBranches = updatedBranches.map((b) =>
        b.id === branchId
          ? {
              ...b,
              count: remainingCount,
              totalWeightKg: remainingWeight,
            }
          : b
      );
    } else {
      updatedBranches = updatedBranches.filter((b) => b.id !== branchId);
      if (remainingWeight > 0) {
        const newLooseItem: LooseItem = {
          id: `los-unp-${Date.now()}`,
          code: `LSE-${branch.code}`,
          brand: branch.brand,
          thickness: branch.thickness,
          diameter: branch.diameter,
          weightKg: remainingWeight,
          branchCount: remainingCount > 0 ? remainingCount : undefined,
          branchLengthMeters: branch.lengthMeters,
          purchaser: branch.purchaser,
          buyPricePerKg: branch.buyPricePerKg,
          description: `بندیل باز شده ${branch.code} (${remainingCount} شاخه ${branch.lengthMeters} متری باقیمانده از کسر ${deductKg} ک‌گ)`,
          originType: 'opened_branch',
          entryDate: getPersianDateString(),
          notes: notes || `برداشت ${deductKg} کیلوگرم و انتقال باقیمانده به خورده‌فروشی`,
        };
        updatedLoose.unshift(newLooseItem);
      }
    }

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'reel_unpack',
      title: `برداشت ${deductCount ? `${deductCount} شاخه (${deductKg} ک‌گ)` : `${deductKg} ک‌گ`} از بندیل ${branch.code} — سایز ${fmtSizeShort(branch.thickness, branch.diameter)}`,
      category: 'branch',
      itemsCount: countToDeduct,
      totalWeightKg: deductKg,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(branch.brand, branch.thickness, branch.diameter)} | طول شاخه: ${branch.lengthMeters} متر | ${keepInBundle && remainingCount > 0 ? `باقیمانده در بندیل: ${remainingCount} شاخه (${remainingWeight} کیلوگرم)` : `باقیمانده ${remainingCount} شاخه (${remainingWeight} کیلوگرم) به خورده‌فروشی منتقل شد`}${notes ? ` | ${notes}` : ''}`,
    };

    updatePresentState({
      ...state,
      branches: updatedBranches,
      loose: updatedLoose,
      transactions: [newTx, ...state.transactions],
    });

    showToast(
      keepInBundle && remainingCount > 0
        ? `برداشت ${deductCount ? `${deductCount} شاخه (${deductKg} کیلوگرم)` : `${deductKg} کیلوگرم`} ثبت شد و بندیل با ${remainingCount} شاخه به‌روزرسانی گردید.`
        : `برداشت ${deductKg} کیلوگرم ثبت شد و باقیمانده به خورده‌فروشی منتقل گردید.`,
      'success'
    );
  };

  // Add Stock Entry (ورود جدید به انبار)
  const addStockEntry = (
    type: Category,
    data: any,
    supplierName: string,
    pricePerKg?: number,
    purchaser?: string
  ) => {
    let newPallets = [...state.pallets];
    let newReels = [...state.reels];
    let newCoilPallets = [...(state.coilPallets || [])];
    let newCoilCartons = [...(state.coilCartons || [])];
    let newCoils = [...state.coils];
    let newBranches = [...state.branches];
    let newLoose = [...state.loose];
    let addedWeight = 0;
    let addedCount = 1;
    let title = '';
    const purchaserName = purchaser || data.purchaser || 'حساب مشترک';

    if (type === 'pallet') {
      const pallet: PalletItem = {
        id: `plt-${Date.now()}`,
        palletCode: data.palletCode || `PLT-${data.brand.substring(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
        brand: data.brand,
        thickness: data.thickness,
        diameter: data.diameter,
        status: 'sealed',
        entryDate: getPersianDateString(),
        location: data.location || 'سالن اصلی',
        reels: data.reels || [],
        notes: data.notes,
        purchaser: purchaserName,
        buyPricePerKg: pricePerKg || data.buyPricePerKg || 0,
      };
      newPallets.unshift(pallet);
      addedWeight = pallet.reels.reduce((s, r) => s + r.weightKg, 0);
      addedCount = pallet.reels.length;
      title = `ورود پالت قرقره ${pallet.palletCode} (${pallet.reels.length} قرقره)`;
    } else if (type === 'reel') {
      const reel: StandaloneReelItem = {
        id: `srel-${Date.now()}`,
        reelCode: data.reelCode || `REEL-${Math.floor(1000 + Math.random() * 9000)}`,
        brand: data.brand,
        thickness: data.thickness,
        diameter: data.diameter,
        weightKg: Number(data.weightKg) || 150,
        entryDate: getPersianDateString(),
        location: data.location || 'انبار قرقره‌ها',
        notes: data.notes,
        purchaser: purchaserName,
        buyPricePerKg: pricePerKg || data.buyPricePerKg || 0,
      };
      newReels.unshift(reel);
      addedWeight = reel.weightKg;
      title = `ورود قرقره ${reel.reelCode}`;
    } else if (type === 'coil_pallet') {
      const cartons: CoilCartonSubItem[] = data.cartons || [];
      const coilPallet: CoilPalletItem = {
        id: `cplt-${Date.now()}`,
        palletCode: data.palletCode || `CPLT-${data.brand.substring(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
        brand: data.brand,
        thickness: data.thickness,
        diameter: data.diameter,
        coilLengthMeters: Number(data.coilLengthMeters) || 50,
        coilsPerCarton: Number(data.coilsPerCarton) || 3,
        cartons,
        status: 'sealed',
        entryDate: getPersianDateString(),
        location: data.location || 'سالن اصلی',
        notes: data.notes,
        purchaser: purchaserName,
        buyPricePerKg: pricePerKg || data.buyPricePerKg || 0,
      };
      newCoilPallets.unshift(coilPallet);
      addedWeight = cartons.reduce((s, c) => s + c.weightKg, 0);
      addedCount = cartons.length;
      title = `ورود پالت کلاف ${coilPallet.palletCode} (${cartons.length} کارتن)`;
    } else if (type === 'coil_carton') {
      const carton: CoilCartonItem = {
        id: `crtn-${Date.now()}`,
        cartonCode: data.cartonCode || `CRTN-${Math.floor(1000 + Math.random() * 9000)}`,
        brand: data.brand,
        thickness: data.thickness,
        diameter: data.diameter,
        coilLengthMeters: Number(data.coilLengthMeters) || 50,
        coilsCount: Number(data.coilsCount) || 3,
        weightKg: Number(data.weightKg) || 30,
        entryDate: getPersianDateString(),
        location: data.location || 'انبار کارتن کلاف',
        notes: data.notes,
        purchaser: purchaserName,
        buyPricePerKg: pricePerKg || data.buyPricePerKg || 0,
      };
      newCoilCartons.unshift(carton);
      addedWeight = carton.weightKg;
      addedCount = carton.coilsCount;
      title = `ورود کارتن کلاف ${carton.cartonCode} (${carton.coilsCount} کلاف)`;
    } else if (type === 'coil') {
      const coil: CoilItem = {
        id: `coil-${Date.now()}`,
        code: data.code || `CL-${Math.floor(1000 + Math.random() * 9000)}`,
        brand: data.brand,
        thickness: data.thickness,
        diameter: data.diameter,
        lengthMeters: data.lengthMeters ? Number(data.lengthMeters) : undefined,
        weightKg: Number(data.weightKg) || 15,
        entryDate: getPersianDateString(),
        location: data.location || 'انبار کلاف',
        notes: data.notes,
        purchaser: purchaserName,
        buyPricePerKg: pricePerKg || data.buyPricePerKg || 0,
      };
      newCoils.unshift(coil);
      addedWeight = coil.weightKg;
      title = `ورود کلاف ${coil.code}`;
    } else if (type === 'branch') {
      const branch: BranchItem = {
        id: `brn-${Date.now()}`,
        code: data.code || `BR-${Math.floor(1000 + Math.random() * 9000)}`,
        brand: data.brand,
        thickness: data.thickness,
        diameter: data.diameter,
        lengthMeters: Number(data.lengthMeters) || 6,
        count: Number(data.count) || 10,
        totalWeightKg: Number(data.totalWeightKg) || 50,
        entryDate: getPersianDateString(),
        location: data.location || 'انبار شاخه‌ها',
        notes: data.notes,
        purchaser: purchaserName,
        buyPricePerKg: pricePerKg || data.buyPricePerKg || 0,
      };
      newBranches.unshift(branch);
      addedWeight = branch.totalWeightKg;
      addedCount = branch.count;
      title = `ورود شاخه ${branch.code} (${branch.count} شاخه)`;
    } else if (type === 'loose') {
      const parsedBranches = data.branchCount ? Number(data.branchCount) : undefined;
      const loose: LooseItem = {
        id: `los-${Date.now()}`,
        code: data.code || `LSE-${Math.floor(1000 + Math.random() * 9000)}`,
        brand: data.brand,
        thickness: data.thickness,
        diameter: data.diameter,
        weightKg: Number(data.weightKg) || 25,
        ...(parsedBranches && parsedBranches > 0
          ? {
              branchCount: parsedBranches,
              branchLengthMeters: Number(data.branchLengthMeters) || 6,
            }
          : {}),
        description: data.description || 'ورود مستقیم بار خورده‌فروشی',
        originType: parsedBranches && parsedBranches > 0 ? 'opened_branch' : 'direct_entry',
        entryDate: getPersianDateString(),
        notes: data.notes,
        purchaser: purchaserName,
        buyPricePerKg: pricePerKg || data.buyPricePerKg || 0,
      };
      newLoose.unshift(loose);
      addedWeight = loose.weightKg;
      addedCount = parsedBranches && parsedBranches > 0 ? parsedBranches : 1;
      title = `ورود بار خورده‌فروشی ${loose.code}${parsedBranches && parsedBranches > 0 ? ` (${parsedBranches} شاخه)` : ''}`;
    }

    const purchaseCost = (pricePerKg && addedWeight > 0) ? Math.round(pricePerKg * addedWeight) : 0;

    let updatedPartnerInfo: PartnerInfo = state.warehouseProfile.partnerInfo
      ? { ...state.warehouseProfile.partnerInfo }
      : {
          partner1Name: 'شریک اول (مدیر ۱)',
          partner2Name: 'شریک دوم (مدیر ۲)',
          partner1SharePercent: 50,
          partner2SharePercent: 50,
          partner1Account: { initialCash: 0, initialCopperKg: 0 },
          partner2Account: { initialCash: 0, initialCopperKg: 0 },
          sharedAccount: { initialCash: 0, initialCopperKg: 0 },
        };

    let newAdjustments = [...(state.balanceAdjustments || [])];

    if (purchaseCost > 0) {
      const p1Name = updatedPartnerInfo.partner1Name || 'شریک اول (مدیر ۱)';
      const p2Name = updatedPartnerInfo.partner2Name || 'شریک دوم (مدیر ۲)';

      let targetAccKey: 'partner1' | 'partner2' | 'shared' = 'shared';
      if (purchaserName === p1Name || purchaserName.includes('اول') || purchaserName.includes('مدیر ۱')) {
        targetAccKey = 'partner1';
      } else if (purchaserName === p2Name || purchaserName.includes('دوم') || purchaserName.includes('مدیر ۲')) {
        targetAccKey = 'partner2';
      } else {
        targetAccKey = 'shared';
      }

      const accObj =
        targetAccKey === 'partner1'
          ? { ...(updatedPartnerInfo.partner1Account || { initialCash: 0, initialCopperKg: 0 }) }
          : targetAccKey === 'partner2'
          ? { ...(updatedPartnerInfo.partner2Account || { initialCash: 0, initialCopperKg: 0 }) }
          : { ...(updatedPartnerInfo.sharedAccount || { initialCash: 0, initialCopperKg: 0 }) };

      const prevCash = accObj.initialCash || 0;
      const newCash = prevCash - purchaseCost;
      accObj.initialCash = newCash;

      const prevCopper = accObj.initialCopperKg || 0;
      accObj.initialCopperKg = prevCopper + addedWeight;

      if (targetAccKey === 'partner1') updatedPartnerInfo.partner1Account = accObj;
      else if (targetAccKey === 'partner2') updatedPartnerInfo.partner2Account = accObj;
      else updatedPartnerInfo.sharedAccount = accObj;

      const newAdj: BalanceAdjustmentRecord = {
        id: `adj-entry-${Date.now()}`,
        targetAccount: targetAccKey,
        accountName: purchaserName,
        assetType: 'cash',
        operation: 'withdraw',
        amount: purchaseCost,
        previousAmount: prevCash,
        newAmount: newCash,
        notes: `کسر خودکار موجودی نقدی بابت خرید و ورود بار ${title} (${addedWeight.toLocaleString('fa-IR')} کیلوگرم با فی هر کیلو ${pricePerKg?.toLocaleString('fa-IR')} تومان)`,
        date: getPersianDateString(),
        time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
        registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      };

      newAdjustments.unshift(newAdj);
    }

    const entrySizeShort = fmtSizeShort(data.thickness, data.diameter);
    const entrySpec = fmtSpec(data.brand, data.thickness, data.diameter);
    const extraEntryParts: string[] = [];
    if (type === 'branch' || (type === 'loose' && data.branchCount)) {
      extraEntryParts.push(`${addedCount} شاخه ${data.lengthMeters || data.branchLengthMeters || 6} متری`);
    } else if (type === 'coil_carton') {
      extraEntryParts.push(`${addedCount} کلاف ${data.coilLengthMeters || 50} متری`);
    } else if (type === 'coil' && data.lengthMeters) {
      extraEntryParts.push(`طول ${data.lengthMeters} متر`);
    } else if (type === 'pallet') {
      extraEntryParts.push(`${addedCount} قرقره`);
    } else if (type === 'coil_pallet') {
      extraEntryParts.push(`${addedCount} کارتن`);
    }

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'entry',
      title: `${title} — سایز ${entrySizeShort}`,
      category: type,
      itemsCount: addedCount,
      totalWeightKg: addedWeight,
      buyerOrSupplier: supplierName || 'تامین‌کننده ناشناس',
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${entrySpec} | وزن: ${addedWeight} کیلوگرم${extraEntryParts.length ? ` | ${extraEntryParts.join(' | ')}` : ''} | خریدار: ${purchaserName}${pricePerKg ? ` | فی خرید: ${formatToman(pricePerKg)}` : ''}${data.notes ? ` | ${data.notes}` : ''}`,
      pricePerKg: pricePerKg,
      totalPrice: purchaseCost > 0 ? purchaseCost : undefined,
      purchaser: purchaserName,
    };

    updatePresentState({
      ...state,
      warehouseProfile: {
        ...state.warehouseProfile,
        partnerInfo: updatedPartnerInfo,
      },
      pallets: newPallets,
      reels: newReels,
      coilPallets: newCoilPallets,
      coilCartons: newCoilCartons,
      coils: newCoils,
      branches: newBranches,
      loose: newLoose,
      transactions: [newTx, ...state.transactions],
      balanceAdjustments: newAdjustments,
    });

    showToast(`ورود کالای جدید به انبار با موفقیت ثبت شد (${supplierName}).`, 'success');
  };

  // Process Stock Exit & Issue Proforma Invoice
  const processStockExitInvoice = (
    itemsToExit: SelectedItemForAction[],
    customerName: string,
    customerPhone: string,
    customerAddress: string,
    pricePerKg: number,
    notes: string,
    customInvoiceNum?: string,
    itemPricesMap?: Record<string, number>
  ): Invoice => {
    let updatedPallets = [...state.pallets];
    let updatedReels = [...state.reels];
    let updatedCoilPallets = [...(state.coilPallets || [])];
    let updatedCoilCartons = [...(state.coilCartons || [])];
    let updatedCoils = [...state.coils];
    let updatedBranches = [...state.branches];
    let updatedLoose = [...state.loose];

    let totalWeight = 0;
    let totalCalculatedAmount = 0;
    let totalCalculatedCost = 0;
    let totalCalculatedProfit = 0;
    const invoiceLineItems: InvoiceLineItem[] = [];
    const itemSummaries: string[] = [];

    const recentEntryTx = state.transactions.find((t) => t.type === 'entry' && t.pricePerKg && t.pricePerKg > 0);
    const defaultBuyPrice = recentEntryTx?.pricePerKg || 680000;

    const p1Name = state.warehouseProfile.partnerInfo?.partner1Name || 'شریک اول (مدیر ۱)';
    const p2Name = state.warehouseProfile.partnerInfo?.partner2Name || 'شریک دوم (مدیر ۲)';

    const partnerDeductions: Record<
      'partner1' | 'partner2' | 'shared',
      { weightKg: number; amount: number; cost: number; purchaserName: string }
    > = {
      partner1: { weightKg: 0, amount: 0, cost: 0, purchaserName: p1Name },
      partner2: { weightKg: 0, amount: 0, cost: 0, purchaserName: p2Name },
      shared: { weightKg: 0, amount: 0, cost: 0, purchaserName: 'حساب مشترک' },
    };

    // Map subItems per pallet and coil_pallet to support multiple selections
    const palletSubItemsMap = new Map<string, string[]>();
    const wholePalletIds = new Set<string>();
    const coilPalletSubItemsMap = new Map<string, string[]>();
    const wholeCoilPalletIds = new Set<string>();

    itemsToExit.forEach((item, index) => {
      totalWeight += item.weightKg;
      const itemKey = item.subItemId ? `${item.id}-${item.subItemId}` : item.id;
      const itemUnitPrice = itemPricesMap?.[itemKey] ?? item.unitPrice ?? pricePerKg;
      const lineTotal = Math.round(item.weightKg * itemUnitPrice);
      totalCalculatedAmount += lineTotal;

      const itemBuyPrice = (item.buyPricePerKg && item.buyPricePerKg > 0) ? item.buyPricePerKg : defaultBuyPrice;
      const lineCost = Math.round(item.weightKg * itemBuyPrice);
      const lineProfit = lineTotal - lineCost;
      totalCalculatedCost += lineCost;
      totalCalculatedProfit += lineProfit;

      const purchaserName = item.purchaser || 'حساب مشترک';
      let targetAcc: 'partner1' | 'partner2' | 'shared' = 'shared';
      if (purchaserName === p1Name || purchaserName.includes('اول') || purchaserName.includes('مدیر ۱')) {
        targetAcc = 'partner1';
      } else if (purchaserName === p2Name || purchaserName.includes('دوم') || purchaserName.includes('مدیر ۲')) {
        targetAcc = 'partner2';
      } else {
        targetAcc = 'shared';
      }

      partnerDeductions[targetAcc].weightKg += item.weightKg;
      partnerDeductions[targetAcc].amount += lineTotal;
      partnerDeductions[targetAcc].cost += lineCost;

      const catLabel =
        item.category === 'pallet'
          ? 'پالت قرقره'
          : item.category === 'reel'
          ? 'قرقره'
          : item.category === 'coil_pallet'
          ? 'پالت کلاف'
          : item.category === 'coil_carton'
          ? 'کارتن کلاف'
          : item.category === 'coil'
          ? 'کلاف'
          : item.category === 'branch'
          ? 'شاخه'
          : 'خورده';

      invoiceLineItems.push({
        id: `li-${Date.now()}-${index}`,
        description: item.description,
        brand: item.brand,
        thickness: item.thickness,
        diameter: item.diameter,
        categoryName: catLabel,
        quantity: item.count || item.coilsCount || 1,
        unit: item.count ? 'شاخه' : item.coilsCount ? 'کلاف' : 'کیلوگرم',
        weightKg: item.weightKg,
        unitPrice: itemUnitPrice,
        buyPricePerKg: itemBuyPrice,
        totalPrice: lineTotal,
        costPrice: lineCost,
        profit: lineProfit,
        purchaser: purchaserName,
      });

      const countTag = item.count ? `، ${item.count} شاخه` : item.coilsCount ? `، ${item.coilsCount} کلاف` : '';
      itemSummaries.push(
        `${catLabel}: ${item.description} | ${fmtSpec(item.brand, item.thickness, item.diameter)} | ${item.weightKg} کیلوگرم${countTag} | فی فروش: ${itemUnitPrice.toLocaleString('fa-IR')} تومان`
      );

      // Categorize items
      if (item.category === 'pallet') {
        if (item.subItemId) {
          const arr = palletSubItemsMap.get(item.id) || [];
          arr.push(item.subItemId);
          palletSubItemsMap.set(item.id, arr);
        } else {
          wholePalletIds.add(item.id);
        }
      } else if (item.category === 'reel') {
        updatedReels = updatedReels.filter((r) => r.id !== item.id);
      } else if (item.category === 'coil_pallet') {
        if (item.subItemId) {
          const arr = coilPalletSubItemsMap.get(item.id) || [];
          arr.push(item.subItemId);
          coilPalletSubItemsMap.set(item.id, arr);
        } else {
          wholeCoilPalletIds.add(item.id);
        }
      } else if (item.category === 'coil_carton') {
        updatedCoilCartons = updatedCoilCartons.filter((c) => c.id !== item.id);
      } else if (item.category === 'coil') {
        updatedCoils = updatedCoils.filter((c) => c.id !== item.id);
      } else if (item.category === 'branch') {
        updatedBranches = updatedBranches.filter((b) => b.id !== item.id);
      } else if (item.category === 'loose') {
        updatedLoose = updatedLoose.filter((l) => l.id !== item.id);
      }
    });

    // Process Pallets with unpack logic
    const remainingPallets: PalletItem[] = [];
    const newStandaloneFromPallets: StandaloneReelItem[] = [];

    updatedPallets.forEach((pallet) => {
      if (wholePalletIds.has(pallet.id)) {
        return;
      }
      if (palletSubItemsMap.has(pallet.id)) {
        const removedSubItemIds = new Set(palletSubItemsMap.get(pallet.id));
        const remainingReels = pallet.reels.filter((r) => !removedSubItemIds.has(r.id));
        
        remainingReels.forEach((r, idx) => {
          newStandaloneFromPallets.push({
            id: `srel-exit-unp-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
            reelCode: r.serialNo,
            brand: pallet.brand,
            thickness: pallet.thickness,
            diameter: pallet.diameter,
            weightKg: r.weightKg,
            originPalletCode: pallet.palletCode,
            entryDate: getPersianDateString(),
            location: pallet.location,
            purchaser: pallet.purchaser,
            buyPricePerKg: pallet.buyPricePerKg,
            notes: `باقیمانده از پالت ${pallet.palletCode} پس از خروج قرقره‌ها`,
          });
        });
        return;
      }
      remainingPallets.push(pallet);
    });

    updatedPallets = remainingPallets;
    updatedReels = [...updatedReels, ...newStandaloneFromPallets];

    // Process Coil Pallets with unpack logic -> remaining cartons move to coilCartons
    const remainingCoilPallets: CoilPalletItem[] = [];
    const newStandaloneFromCoilPallets: CoilCartonItem[] = [];

    updatedCoilPallets.forEach((cp) => {
      if (wholeCoilPalletIds.has(cp.id)) {
        return;
      }
      if (coilPalletSubItemsMap.has(cp.id)) {
        const removedSubIds = new Set(coilPalletSubItemsMap.get(cp.id));
        const remainingCartons = cp.cartons.filter((c) => !removedSubIds.has(c.id));

        remainingCartons.forEach((c, idx) => {
          newStandaloneFromCoilPallets.push({
            id: `crtn-exit-unp-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
            cartonCode: c.serialNo,
            brand: cp.brand,
            thickness: cp.thickness,
            diameter: cp.diameter,
            coilLengthMeters: c.coilLengthMeters || cp.coilLengthMeters,
            coilsCount: c.coilsCount || cp.coilsPerCarton || 1,
            weightKg: c.weightKg,
            originPalletCode: cp.palletCode,
            entryDate: getPersianDateString(),
            location: cp.location,
            purchaser: cp.purchaser,
            buyPricePerKg: cp.buyPricePerKg,
            notes: `باقیمانده از پالت کلاف ${cp.palletCode} پس از خروج کارتن`,
          });
        });
        return;
      }
      remainingCoilPallets.push(cp);
    });

    updatedCoilPallets = remainingCoilPallets;
    updatedCoilCartons = [...updatedCoilCartons, ...newStandaloneFromCoilPallets];

    const invoiceNum =
      customInvoiceNum ||
      `پیش‌فاکتور-۱۴۰۳-${state.invoices.length + 101}`;
    const totalAmount = totalCalculatedAmount;

    let updatedPartnerInfo: PartnerInfo = state.warehouseProfile.partnerInfo
      ? { ...state.warehouseProfile.partnerInfo }
      : {
          partner1Name: p1Name,
          partner2Name: p2Name,
          partner1SharePercent: 50,
          partner2SharePercent: 50,
          partner1Account: { initialCash: 0, initialCopperKg: 0 },
          partner2Account: { initialCash: 0, initialCopperKg: 0 },
          sharedAccount: { initialCash: 0, initialCopperKg: 0 },
        };

    const newAdjustments = [...(state.balanceAdjustments || [])];

    // Deduct weight and add immediate cash portion to each owner's account
    (['partner1', 'partner2', 'shared'] as const).forEach((accKey) => {
      const ded = partnerDeductions[accKey];
      if (ded.weightKg > 0 || ded.amount > 0) {
        const accField =
          accKey === 'partner1'
            ? 'partner1Account'
            : accKey === 'partner2'
            ? 'partner2Account'
            : 'sharedAccount';

        const currentAcc = { ...(updatedPartnerInfo[accField] || { initialCash: 0, initialCopperKg: 0 }) };
        const prevCash = currentAcc.initialCash || 0;
        
        const newCash = prevCash + ded.amount;
        currentAcc.initialCash = newCash;

        const prevCopper = currentAcc.initialCopperKg || 0;
        const newCopper = Math.max(0, prevCopper - ded.weightKg);
        currentAcc.initialCopperKg = newCopper;

        updatedPartnerInfo[accField] = currentAcc;

        // Add deposit balance adjustment record
        newAdjustments.unshift({
          id: `adj-exit-${Date.now()}-${accKey}`,
          targetAccount: accKey,
          accountName: ded.purchaserName,
          assetType: 'cash',
          operation: 'deposit',
          amount: ded.amount,
          previousAmount: prevCash,
          newAmount: newCash,
          notes: `افزایش نقدی بابت فروش در فاکتور ${invoiceNum} (${ded.weightKg.toLocaleString('fa-IR')} کیلوگرم مس با فی کل: ${formatToman(ded.amount)})`,
          date: getPersianDateString(),
          time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
          registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
        });
      }
    });

    const newInvoice: Invoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber: invoiceNum,
      date: getPersianDateString(),
      type: 'exit',
      customerName: customerName || 'مشتری متفرقه',
      customerPhone: customerPhone || '-',
      customerAddress: customerAddress || '-',
      sellerName: state.warehouseProfile.name,
      sellerPhone: state.warehouseProfile.phone,
      items: invoiceLineItems,
      originalItems: itemsToExit,
      totalWeightKg: totalWeight,
      totalAmount: totalAmount,
      totalCost: totalCalculatedCost,
      totalProfit: totalCalculatedProfit,
      notes: notes || state.warehouseProfile.defaultInvoiceFooter,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      status: 'proforma',
    };

    const compactItemSpecs = invoiceLineItems
      .map(
        (li) =>
          `${li.categoryName} (${li.brand}، سایز ${fmtSizeShort(li.thickness, li.diameter)}، ${li.weightKg} ک‌گ${li.quantity > 1 ? `، ${li.quantity} ${li.unit}` : ''})`
      )
      .join(' + ');

    const firstLine = invoiceLineItems[0];
    const txTitle =
      invoiceLineItems.length === 1 && firstLine
        ? `خروج ${firstLine.categoryName} — سایز ${fmtSizeShort(firstLine.thickness, firstLine.diameter)} (${firstLine.brand})`
        : `خروج ${itemsToExit.length} قلم کالا (${Array.from(new Set(invoiceLineItems.map((i) => formatDiameter(i.diameter, state.warehouseProfile.unitSettings?.diameterUnit)))).join('، ')})`;

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'exit',
      title: txTitle,
      category: itemsToExit[0]?.category || 'pallet',
      itemsCount: itemsToExit.length,
      totalWeightKg: totalWeight,
      buyerOrSupplier: customerName || 'مشتری متفرقه',
      invoiceNumber: invoiceNum,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${compactItemSpecs} | وزن کل: ${totalWeight} کیلوگرم`,
      pricePerKg: pricePerKg,
      totalPrice: totalAmount,
      itemSummaries: itemSummaries,
    };

    const nextState = {
      ...state,
      warehouseProfile: {
        ...state.warehouseProfile,
        partnerInfo: updatedPartnerInfo,
      },
      balanceAdjustments: newAdjustments,
      pallets: updatedPallets,
      reels: updatedReels,
      coilPallets: updatedCoilPallets,
      coilCartons: updatedCoilCartons,
      coils: updatedCoils,
      branches: updatedBranches,
      loose: updatedLoose,
      invoices: [newInvoice, ...state.invoices],
      transactions: [newTx, ...state.transactions],
    };

    updatePresentState(nextState);

    // Clear selections
    setSelectedItems([]);

    showToast(`پیش‌فاکتور ${invoiceNum} صادر و از وزن موجودی و حساب با موفقیت کسر گردید.`, 'success');

    return newInvoice;
  };

  // Cancel Proforma Invoice and Return Items to Stock
  const cancelInvoiceAndReturnToStock = (invoiceId: string, reason?: string) => {
    const inv = state.invoices.find((i) => i.id === invoiceId);
    if (!inv || inv.status === 'cancelled') return;

    let updatedPallets = [...state.pallets];
    let updatedReels = [...state.reels];
    let updatedCoilPallets = [...(state.coilPallets || [])];
    let updatedCoilCartons = [...(state.coilCartons || [])];
    let updatedCoils = [...state.coils];
    let updatedBranches = [...state.branches];
    let updatedLoose = [...state.loose];

    // Restore original items or line items
    if (inv.originalItems && inv.originalItems.length > 0) {
      inv.originalItems.forEach((orig, idx) => {
        if (orig.category === 'reel' || (orig.category === 'pallet' && orig.subItemId)) {
          const newReel: StandaloneReelItem = {
            id: `srel-rest-${Date.now()}-${idx}`,
            reelCode: orig.serialNo || `REEL-RST-${Math.floor(100 + Math.random() * 900)}`,
            brand: orig.brand,
            thickness: orig.thickness,
            diameter: orig.diameter,
            weightKg: orig.weightKg,
            originPalletCode: orig.palletCode,
            entryDate: getPersianDateString(),
            location: 'انبار (برگشتی از پیش‌فاکتور)',
            purchaser: orig.purchaser,
            buyPricePerKg: orig.buyPricePerKg,
            notes: `برگشت به انبار پس از لغو پیش‌فاکتور ${inv.invoiceNumber}`,
          };
          updatedReels.unshift(newReel);
        } else if (orig.category === 'coil_carton' || (orig.category === 'coil_pallet' && orig.subItemId)) {
          const newCarton: CoilCartonItem = {
            id: `crtn-rest-${Date.now()}-${idx}`,
            cartonCode: orig.serialNo || `CRTN-RST-${Math.floor(100 + Math.random() * 900)}`,
            brand: orig.brand,
            thickness: orig.thickness,
            diameter: orig.diameter,
            coilLengthMeters: orig.coilLengthMeters || 50,
            coilsCount: orig.coilsCount || 1,
            weightKg: orig.weightKg,
            originPalletCode: orig.palletCode,
            entryDate: getPersianDateString(),
            location: 'انبار کارتن کلاف (برگشتی)',
            purchaser: orig.purchaser,
            buyPricePerKg: orig.buyPricePerKg,
            notes: `برگشت به انبار پس از لغو پیش‌فاکتور ${inv.invoiceNumber}`,
          };
          updatedCoilCartons.unshift(newCarton);
        } else if (orig.category === 'coil_pallet') {
          const restoredCartons: CoilCartonSubItem[] =
            orig.cartons && orig.cartons.length > 0
              ? orig.cartons
              : [
                  {
                    id: `crtn-sub-rest-${Date.now()}-${idx}`,
                    serialNo: orig.serialNo || `C-${Math.floor(100 + Math.random() * 900)}`,
                    coilsCount: orig.coilsCount || 1,
                    coilLengthMeters: orig.coilLengthMeters || 50,
                    weightKg: orig.weightKg,
                  },
                ];
          const newCoilPallet: CoilPalletItem = {
            id: `cplt-rest-${Date.now()}-${idx}`,
            palletCode: orig.palletCode || `CPLT-RST-${Math.floor(100 + Math.random() * 900)}`,
            brand: orig.brand,
            thickness: orig.thickness,
            diameter: orig.diameter,
            coilLengthMeters: orig.coilLengthMeters || restoredCartons[0]?.coilLengthMeters || 50,
            coilsPerCarton: orig.coilsCount || restoredCartons[0]?.coilsCount || 1,
            cartons: restoredCartons,
            entryDate: getPersianDateString(),
            location: 'انبار (برگشتی از پیش‌فاکتور)',
            status: 'opened',
            purchaser: orig.purchaser,
            buyPricePerKg: orig.buyPricePerKg,
            notes: `برگشت به انبار پس از لغو پیش‌فاکتور ${inv.invoiceNumber}`,
          };
          updatedCoilPallets.unshift(newCoilPallet);
        } else if (orig.category === 'coil') {
          const newCoil: CoilItem = {
            id: `coil-rest-${Date.now()}-${idx}`,
            code: `CL-RST-${Math.floor(100 + Math.random() * 900)}`,
            brand: orig.brand,
            thickness: orig.thickness,
            diameter: orig.diameter,
            weightKg: orig.weightKg,
            entryDate: getPersianDateString(),
            location: 'انبار کلاف (برگشتی)',
            notes: `برگشت به انبار پس از لغو پیش‌فاکتور ${inv.invoiceNumber}`,
          };
          updatedCoils.unshift(newCoil);
        } else if (orig.category === 'branch') {
          const newBranch: BranchItem = {
            id: `brn-rest-${Date.now()}-${idx}`,
            code: `BR-RST-${Math.floor(100 + Math.random() * 900)}`,
            brand: orig.brand,
            thickness: orig.thickness,
            diameter: orig.diameter,
            lengthMeters: orig.lengthMeters || 6,
            count: orig.count || 10,
            totalWeightKg: orig.weightKg,
            entryDate: getPersianDateString(),
            location: 'انبار شاخه‌ها (برگشتی)',
            notes: `برگشت به انبار پس از لغو پیش‌فاکتور ${inv.invoiceNumber}`,
          };
          updatedBranches.unshift(newBranch);
        } else if (orig.category === 'loose') {
          const newLoose: LooseItem = {
            id: `los-rest-${Date.now()}-${idx}`,
            code: orig.serialNo || `LSE-RST-${Math.floor(100 + Math.random() * 900)}`,
            brand: orig.brand,
            thickness: orig.thickness,
            diameter: orig.diameter,
            weightKg: orig.weightKg,
            ...(orig.count ? { branchCount: orig.count, branchLengthMeters: orig.lengthMeters || 6 } : {}),
            description: `برگشتی از پیش‌فاکتور ${inv.invoiceNumber}`,
            originType: orig.count ? 'opened_branch' : 'direct_entry',
            entryDate: getPersianDateString(),
            purchaser: orig.purchaser,
            buyPricePerKg: orig.buyPricePerKg,
            notes: `برگشت به انبار پس از لغو پیش‌فاکتور ${inv.invoiceNumber}`,
          };
          updatedLoose.unshift(newLoose);
        } else {
          // Pallet or fallback
          const newLoose: LooseItem = {
            id: `los-rest-${Date.now()}-${idx}`,
            code: `LSE-RST-${Math.floor(100 + Math.random() * 900)}`,
            brand: orig.brand,
            thickness: orig.thickness,
            diameter: orig.diameter,
            weightKg: orig.weightKg,
            description: `برگشتی بار از پیش‌فاکتور ${inv.invoiceNumber}`,
            originType: 'direct_entry',
            entryDate: getPersianDateString(),
            notes: `برگشت به انبار پس از لغو پیش‌فاکتور ${inv.invoiceNumber}`,
          };
          updatedLoose.unshift(newLoose);
        }
      });
    } else {
      // Fallback from line items if originalItems is absent
      inv.items.forEach((line, idx) => {
        const newLoose: LooseItem = {
          id: `los-rest-fb-${Date.now()}-${idx}`,
          code: `LSE-RST-${Math.floor(100 + Math.random() * 900)}`,
          brand: line.brand,
          thickness: line.thickness,
          diameter: line.diameter,
          weightKg: line.weightKg,
          description: line.description || `کالای برگشتی از پیش‌فاکتور ${inv.invoiceNumber}`,
          originType: 'direct_entry',
          entryDate: getPersianDateString(),
          notes: `برگشت به انبار پس از لغو پیش‌فاکتور ${inv.invoiceNumber}`,
        };
        updatedLoose.unshift(newLoose);
      });
    }

    const updatedInvoices = state.invoices.map((i) =>
      i.id === invoiceId
        ? {
            ...i,
            status: 'cancelled' as const,
            cancelReason: reason || 'لغو پیش‌فاکتور و برگشت بار به انبار',
          }
        : i
    );

    const cancelSpecs = inv.items
      .map((li) => `${li.categoryName} (${li.brand}، سایز ${fmtSizeShort(li.thickness, li.diameter)}، ${li.weightKg} ک‌گ)`)
      .join(' + ');

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'entry',
      title: `لغو پیش‌فاکتور ${inv.invoiceNumber} و برگشت به انبار`,
      category: 'loose',
      itemsCount: inv.items.length,
      totalWeightKg: inv.totalWeightKg,
      buyerOrSupplier: inv.customerName,
      invoiceNumber: inv.invoiceNumber,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${cancelSpecs} | وزن برگشتی: ${inv.totalWeightKg} کیلوگرم`,
      itemSummaries: inv.items.map((li) => `${li.categoryName}: ${li.description} (${fmtSpec(li.brand, li.thickness, li.diameter)} | ${li.weightKg} ک‌گ)`),
    };

    updatePresentState({
      ...state,
      pallets: updatedPallets,
      reels: updatedReels,
      coilPallets: updatedCoilPallets,
      coilCartons: updatedCoilCartons,
      coils: updatedCoils,
      branches: updatedBranches,
      loose: updatedLoose,
      invoices: updatedInvoices,
      transactions: [newTx, ...state.transactions],
    });

    showToast(`پیش‌فاکتور ${inv.invoiceNumber} لغو شد و اقلام به انبار بازگشتند.`, 'info');
  };

  // Confirm Final Exit and Issue Official Invoice
  const confirmOfficialExitInvoice = (
    invoiceId: string,
    allocation?: PaymentAllocation,
    chequesList?: { amount: number; chequeNumber: string; dueDate: string; bankName: string }[]
  ) => {
    const inv = state.invoices.find((i) => i.id === invoiceId);
    if (!inv || inv.status === 'official' || inv.status === 'cancelled') return;

    const numOnly = inv.invoiceNumber.replace(/[^0-9]/g, '') || `${Math.floor(100 + Math.random() * 900)}`;
    const officialNum = `فاکتور-رسمی-۱۴۰۳-${numOnly}`;
    const officialDate = getPersianDateString();

    let paidAmt = inv.paidAmount ?? inv.totalAmount;
    let remAmt = 0;

    if (allocation) {
      paidAmt = allocation.partner1Amount + allocation.partner2Amount + allocation.sharedAmount;
      remAmt = Math.max(0, inv.totalAmount - paidAmt);
    }

    let detailsMsg = `پیش‌فاکتور ${inv.invoiceNumber} به فاکتور رسمی خروج قطعی به شماره ${officialNum} تبدیل شد.`;
    if (allocation) {
      const p1Name = state.warehouseProfile.partnerInfo?.partner1Name || 'شریک اول';
      const p2Name = state.warehouseProfile.partnerInfo?.partner2Name || 'شریک دوم';
      const p1Str = allocation.partner1Amount > 0 ? `${p1Name}: ${allocation.partner1Amount.toLocaleString('fa-IR')} تومان` : '';
      const p2Str = allocation.partner2Amount > 0 ? `${p2Name}: ${allocation.partner2Amount.toLocaleString('fa-IR')} تومان` : '';
      const shStr = allocation.sharedAmount > 0 ? `حساب مشترک: ${allocation.sharedAmount.toLocaleString('fa-IR')} تومان` : '';
      detailsMsg += ` واریز وجه: ${[p1Str, p2Str, shStr].filter(Boolean).join(' - ')}. روش تسویه: ${allocation.paymentMethod}. دریافتی: ${paidAmt.toLocaleString('fa-IR')} تومان. مانده بدهی: ${remAmt.toLocaleString('fa-IR')} تومان.`;
    }

    // Capture partner accounts adjustments and create Cheque items if there are any cheques
    let updatedPartnerInfo = state.warehouseProfile.partnerInfo
      ? { ...state.warehouseProfile.partnerInfo }
      : undefined;
    const newAdjustments = [...(state.balanceAdjustments || [])];
    const newChequeRecords: Cheque[] = [];

    const totalChequesAmount = chequesList ? chequesList.reduce((s, c) => s + c.amount, 0) : 0;

    // --- REVERT TEMPORARY CREDIT FROM processStockExitInvoice AND APPLY ACTUAL CASH PAYMENT ---
    if (updatedPartnerInfo) {
      const p1Name = updatedPartnerInfo.partner1Name || 'شریک اول';
      const p2Name = updatedPartnerInfo.partner2Name || 'شریک دوم';

      // 1. Calculate original credit based on line items' purchasers
      const originalCredit = { partner1: 0, partner2: 0, shared: 0 };
      inv.items.forEach((item) => {
        const purchaserName = item.purchaser || 'حساب مشترک';
        if (purchaserName === p1Name || purchaserName.includes('اول') || purchaserName.includes('مدیر ۱')) {
          originalCredit.partner1 += item.totalPrice;
        } else if (purchaserName === p2Name || purchaserName.includes('دوم') || purchaserName.includes('مدیر ۲')) {
          originalCredit.partner2 += item.totalPrice;
        } else {
          originalCredit.shared += item.totalPrice;
        }
      });

      // 2. Revert the original credit from the initial proforma creation
      if (originalCredit.partner1 > 0 && updatedPartnerInfo.partner1Account) {
        const prev = updatedPartnerInfo.partner1Account.initialCash || 0;
        updatedPartnerInfo.partner1Account.initialCash = Math.max(0, prev - originalCredit.partner1);
        newAdjustments.unshift({
          id: `adj-rev-inv-p1-${Date.now()}`,
          targetAccount: 'partner1',
          accountName: p1Name,
          assetType: 'cash',
          operation: 'withdraw',
          amount: originalCredit.partner1,
          previousAmount: prev,
          newAmount: updatedPartnerInfo.partner1Account.initialCash,
          notes: `اصلاح و برگشت اعتبار کل سهم فروش پیش‌فاکتور ${inv.invoiceNumber} جهت ثبت توزیع واقعی نقدی و چک فاکتور رسمی`,
          date: getPersianDateString(),
          time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
          registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
        });
      }
      if (originalCredit.partner2 > 0 && updatedPartnerInfo.partner2Account) {
        const prev = updatedPartnerInfo.partner2Account.initialCash || 0;
        updatedPartnerInfo.partner2Account.initialCash = Math.max(0, prev - originalCredit.partner2);
        newAdjustments.unshift({
          id: `adj-rev-inv-p2-${Date.now()}`,
          targetAccount: 'partner2',
          accountName: p2Name,
          assetType: 'cash',
          operation: 'withdraw',
          amount: originalCredit.partner2,
          previousAmount: prev,
          newAmount: updatedPartnerInfo.partner2Account.initialCash,
          notes: `اصلاح و برگشت اعتبار کل سهم فروش پیش‌فاکتور ${inv.invoiceNumber} جهت ثبت توزیع واقعی نقدی و چک فاکتور رسمی`,
          date: getPersianDateString(),
          time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
          registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
        });
      }
      if (originalCredit.shared > 0 && updatedPartnerInfo.sharedAccount) {
        const prev = updatedPartnerInfo.sharedAccount.initialCash || 0;
        updatedPartnerInfo.sharedAccount.initialCash = Math.max(0, prev - originalCredit.shared);
        newAdjustments.unshift({
          id: `adj-rev-inv-sh-${Date.now()}`,
          targetAccount: 'shared',
          accountName: 'حساب مشترک',
          assetType: 'cash',
          operation: 'withdraw',
          amount: originalCredit.shared,
          previousAmount: prev,
          newAmount: updatedPartnerInfo.sharedAccount.initialCash,
          notes: `اصلاح و برگشت اعتبار کل سهم فروش پیش‌فاکتور ${inv.invoiceNumber} جهت ثبت توزیع واقعی نقدی و چک فاکتور رسمی`,
          date: getPersianDateString(),
          time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
          registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
        });
      }

      // 3. Apply the actual cash allocation received
      if (allocation) {
        if (allocation.partner1Amount > 0 && updatedPartnerInfo.partner1Account) {
          const prev = updatedPartnerInfo.partner1Account.initialCash || 0;
          updatedPartnerInfo.partner1Account.initialCash = prev + allocation.partner1Amount;
          newAdjustments.unshift({
            id: `adj-real-p1-${Date.now()}`,
            targetAccount: 'partner1',
            accountName: p1Name,
            assetType: 'cash',
            operation: 'deposit',
            amount: allocation.partner1Amount,
            previousAmount: prev,
            newAmount: updatedPartnerInfo.partner1Account.initialCash,
            notes: `واریز نقدی سهم واقعی فروش قطعی فاکتور رسمی ${officialNum}`,
            date: getPersianDateString(),
            time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
            registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
          });
        }
        if (allocation.partner2Amount > 0 && updatedPartnerInfo.partner2Account) {
          const prev = updatedPartnerInfo.partner2Account.initialCash || 0;
          updatedPartnerInfo.partner2Account.initialCash = prev + allocation.partner2Amount;
          newAdjustments.unshift({
            id: `adj-real-p2-${Date.now()}`,
            targetAccount: 'partner2',
            accountName: p2Name,
            assetType: 'cash',
            operation: 'deposit',
            amount: allocation.partner2Amount,
            previousAmount: prev,
            newAmount: updatedPartnerInfo.partner2Account.initialCash,
            notes: `واریز نقدی سهم واقعی فروش قطعی فاکتور رسمی ${officialNum}`,
            date: getPersianDateString(),
            time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
            registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
          });
        }
        if (allocation.sharedAmount > 0 && updatedPartnerInfo.sharedAccount) {
          const prev = updatedPartnerInfo.sharedAccount.initialCash || 0;
          updatedPartnerInfo.sharedAccount.initialCash = prev + allocation.sharedAmount;
          newAdjustments.unshift({
            id: `adj-real-sh-${Date.now()}`,
            targetAccount: 'shared',
            accountName: 'حساب مشترک',
            assetType: 'cash',
            operation: 'deposit',
            amount: allocation.sharedAmount,
            previousAmount: prev,
            newAmount: updatedPartnerInfo.sharedAccount.initialCash,
            notes: `واریز نقدی سهم واقعی فروش قطعی فاکتور رسمی ${officialNum}`,
            date: getPersianDateString(),
            time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
            registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
          });
        }
      }

      // 4. Create Cheque records
      const firstItemPurchaser = inv.items[0]?.purchaser || 'حساب مشترک';
      let mainAccKey: 'partner1' | 'partner2' | 'shared' = 'shared';
      if (firstItemPurchaser === p1Name || firstItemPurchaser.includes('اول') || firstItemPurchaser.includes('مدیر ۱')) {
        mainAccKey = 'partner1';
      } else if (firstItemPurchaser === p2Name || firstItemPurchaser.includes('دوم') || firstItemPurchaser.includes('مدیر ۲')) {
        mainAccKey = 'partner2';
      }

      chequesList?.forEach((ch: any, idx) => {
        newChequeRecords.push({
          id: `chq-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
          amount: ch.amount,
          chequeNumber: ch.chequeNumber,
          dueDate: ch.dueDate,
          bankName: ch.bankName,
          isCleared: false,
          status: 'pending',
          partnerAccount: ch.partnerAccount || mainAccKey, // Associate individually with the selected partner or fall back to main purchaser
          invoiceNumber: officialNum,
          customerName: ch.customerName || inv.customerName || 'مشتری متفرقه',
        });
      });
    }

    const updatedInvoices = state.invoices.map((i) =>
      i.id === invoiceId
        ? {
            ...i,
            status: 'official' as const,
            officialInvoiceNumber: officialNum,
            officialDate: officialDate,
            paidAmount: paidAmt,
            remainingAmount: remAmt,
            paymentAllocation: allocation || i.paymentAllocation,
          }
        : i
    );

    const officialItemSpecs = inv.items
      .map((li) => `${li.categoryName} (${li.brand}، سایز ${fmtSizeShort(li.thickness, li.diameter)}، ${li.weightKg} ک‌گ)`)
      .join(' + ');

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'exit',
      title: `تایید خروج قطعی (${officialNum}) — ${inv.items[0] ? `سایز ${fmtSizeShort(inv.items[0].thickness, inv.items[0].diameter)}` : `${inv.totalWeightKg} ک‌گ`}`,
      category: (inv.originalItems?.[0]?.category) || 'pallet',
      itemsCount: inv.items.length,
      totalWeightKg: inv.totalWeightKg,
      buyerOrSupplier: inv.customerName,
      invoiceNumber: officialNum,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${officialItemSpecs ? `اقلام: ${officialItemSpecs} | ` : ''}${detailsMsg}${totalChequesAmount > 0 ? ` | ${chequesList?.length} فقره چک (${formatToman(totalChequesAmount)})` : ''}`,
      totalPrice: inv.totalAmount,
      paymentAllocation: allocation,
      itemSummaries: inv.items.map((li) => `${li.categoryName}: ${li.description} | ${fmtSpec(li.brand, li.thickness, li.diameter)} | ${li.weightKg} کیلوگرم`),
    };

    const nextState = {
      ...state,
      warehouseProfile: {
        ...state.warehouseProfile,
        partnerInfo: updatedPartnerInfo || state.warehouseProfile.partnerInfo,
      },
      balanceAdjustments: newAdjustments,
      invoices: updatedInvoices,
      transactions: [newTx, ...state.transactions],
      cheques: [...(state.cheques || []), ...newChequeRecords],
    };

    updatePresentState(nextState);

    showToast(`خروج قطعی و فاکتور رسمی ${officialNum} تأیید گردید.`, 'success');
  };

  // Consignment Operations
  const transferToConsignment = (
    items: SelectedItemForAction[],
    recipientName: string,
    recipientPhone: string,
    expectedReturnDate: string,
    notes: string,
    unitPrice?: number
  ) => {
    if (!items || items.length === 0) return;

    let updatedPallets = [...state.pallets];
    let updatedReels = [...state.reels];
    let updatedCoilPallets = [...(state.coilPallets || [])];
    let updatedCoilCartons = [...(state.coilCartons || [])];
    let updatedCoils = [...state.coils];
    let updatedBranches = [...state.branches];
    let updatedLoose = [...state.loose];
    const newConsignments: ConsignmentItem[] = [];

    // Map subItems per pallet and coil_pallet
    const palletSubItemsMap = new Map<string, string[]>();
    const wholePalletIds = new Set<string>();
    const coilPalletSubItemsMap = new Map<string, string[]>();
    const wholeCoilPalletIds = new Set<string>();

    items.forEach((item, index) => {
      const code = `AMN-${Date.now().toString().slice(-4)}-${index + 1}`;
      const csgItem: ConsignmentItem = {
        id: `csg-${Date.now()}-${index}`,
        code,
        recipientName,
        recipientPhone,
        issueDate: getPersianDateString(),
        expectedReturnDate: expectedReturnDate || 'تعیین نشده',
        category: item.category,
        brand: item.brand,
        thickness: item.thickness,
        diameter: item.diameter,
        weightKg: item.weightKg,
        description: item.description,
        unitPrice: unitPrice || item.unitPrice || 0,
        status: 'active',
        notes,
        registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
        originalItemData: item,
      };
      newConsignments.push(csgItem);

      if (item.category === 'pallet') {
        if (item.subItemId) {
          const arr = palletSubItemsMap.get(item.id) || [];
          arr.push(item.subItemId);
          palletSubItemsMap.set(item.id, arr);
        } else {
          wholePalletIds.add(item.id);
        }
      } else if (item.category === 'coil_pallet') {
        if (item.subItemId) {
          const arr = coilPalletSubItemsMap.get(item.id) || [];
          arr.push(item.subItemId);
          coilPalletSubItemsMap.set(item.id, arr);
        } else {
          wholeCoilPalletIds.add(item.id);
        }
      } else if (item.category === 'reel') {
        updatedReels = updatedReels.filter((r) => r.id !== item.id);
      } else if (item.category === 'coil_carton') {
        updatedCoilCartons = updatedCoilCartons.filter((c) => c.id !== item.id);
      } else if (item.category === 'coil') {
        updatedCoils = updatedCoils.filter((c) => c.id !== item.id);
      } else if (item.category === 'branch') {
        updatedBranches = updatedBranches.filter((b) => b.id !== item.id);
      } else if (item.category === 'loose') {
        updatedLoose = updatedLoose.filter((l) => l.id !== item.id);
      }
    });

    // Process Pallets that have subItems or whole removals
    const remainingPallets: PalletItem[] = [];
    const newStandaloneFromPallets: StandaloneReelItem[] = [];

    updatedPallets.forEach((pallet) => {
      if (wholePalletIds.has(pallet.id)) {
        return;
      }
      if (palletSubItemsMap.has(pallet.id)) {
        const removedSubItemIds = new Set(palletSubItemsMap.get(pallet.id));
        const remainingReels = pallet.reels.filter((r) => !removedSubItemIds.has(r.id));

        // Unpack all remaining reels into standalone reels!
        remainingReels.forEach((r, idx) => {
          newStandaloneFromPallets.push({
            id: `srel-csg-unp-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
            reelCode: r.serialNo,
            brand: pallet.brand,
            thickness: pallet.thickness,
            diameter: pallet.diameter,
            weightKg: r.weightKg,
            originPalletCode: pallet.palletCode,
            entryDate: getPersianDateString(),
            location: pallet.location,
            purchaser: pallet.purchaser,
            buyPricePerKg: pallet.buyPricePerKg,
            notes: `باقیمانده از پالت قرقره ${pallet.palletCode} پس از انتقال قرقره به امانی`,
          });
        });
        return;
      }
      remainingPallets.push(pallet);
    });

    updatedPallets = remainingPallets;
    updatedReels = [...updatedReels, ...newStandaloneFromPallets];

    // Process Coil Pallets -> remaining cartons move to standalone CoilCartons
    const remainingCoilPallets: CoilPalletItem[] = [];
    const newCartonsFromCoilPallets: CoilCartonItem[] = [];

    updatedCoilPallets.forEach((cp) => {
      if (wholeCoilPalletIds.has(cp.id)) {
        return;
      }
      if (coilPalletSubItemsMap.has(cp.id)) {
        const removedSubItemIds = new Set(coilPalletSubItemsMap.get(cp.id));
        const remainingCartons = cp.cartons.filter((c) => !removedSubItemIds.has(c.id));

        remainingCartons.forEach((c, idx) => {
          newCartonsFromCoilPallets.push({
            id: `ccrt-csg-unp-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
            cartonCode: c.serialNo,
            brand: cp.brand,
            thickness: cp.thickness,
            diameter: cp.diameter,
            coilLengthMeters: c.coilLengthMeters || cp.coilLengthMeters,
            coilsCount: c.coilsCount || cp.coilsPerCarton,
            weightKg: c.weightKg,
            originPalletCode: cp.palletCode,
            entryDate: getPersianDateString(),
            location: cp.location,
            purchaser: cp.purchaser,
            buyPricePerKg: cp.buyPricePerKg,
            notes: `باقیمانده از پالت کلاف ${cp.palletCode} پس از انتقال کارتن به امانی`,
          });
        });
        return;
      }
      remainingCoilPallets.push(cp);
    });

    updatedCoilPallets = remainingCoilPallets;
    updatedCoilCartons = [...updatedCoilCartons, ...newCartonsFromCoilPallets];

    const totalWeight = items.reduce((acc, i) => acc + i.weightKg, 0);

    const csgSpecs = items
      .map((i) => `${i.description} (${fmtSpec(i.brand, i.thickness, i.diameter)}، ${i.weightKg} ک‌گ)`)
      .join(' + ');

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'consignment_out',
      title: `خروج امانی ${items.length} قلم (${recipientName}) — ${items[0] ? `سایز ${fmtSizeShort(items[0].thickness, items[0].diameter)}` : ''}`,
      category: items[0].category,
      itemsCount: items.length,
      totalWeightKg: totalWeight,
      buyerOrSupplier: recipientName,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${csgSpecs} | مهلت بازگشت: ${expectedReturnDate || 'تعیین نشده'}${notes ? ` | ${notes}` : ''}`,
      itemSummaries: items.map((i) => `${i.description} | ${fmtSpec(i.brand, i.thickness, i.diameter)} | ${i.weightKg} کیلوگرم`),
    };

    updatePresentState({
      ...state,
      pallets: updatedPallets,
      reels: updatedReels,
      coilPallets: updatedCoilPallets,
      coilCartons: updatedCoilCartons,
      coils: updatedCoils,
      branches: updatedBranches,
      loose: updatedLoose,
      consignments: [...newConsignments, ...(state.consignments || [])],
      transactions: [newTx, ...state.transactions],
    });

    setSelectedItems([]);

    showToast(`تعداد ${items.length} قلم کالا با موفقیت به لیست امانی (${recipientName}) منتقل شد.`, 'success');
  };

  const returnFromConsignment = (consignmentId: string) => {
    const csg = (state.consignments || []).find((c) => c.id === consignmentId);
    if (!csg || csg.status !== 'active') return;

    let updatedPallets = [...state.pallets];
    let updatedReels = [...state.reels];
    let updatedCoilPallets = [...(state.coilPallets || [])];
    let updatedCoilCartons = [...(state.coilCartons || [])];
    let updatedCoils = [...state.coils];
    let updatedBranches = [...state.branches];
    let updatedLoose = [...state.loose];

    // Return to corresponding category
    if (csg.category === 'pallet') {
      const palletCode = (csg.originalItemData as any)?.palletCode || csg.code;
      const isSubItem = Boolean(csg.originalItemData?.subItemId);

      if (isSubItem) {
        const restoredSerialNo =
          csg.originalItemData?.serialNo ||
          (csg.description && csg.description.includes('قرقره')
            ? csg.description.replace(/\(از پالت.*?\)/g, '').replace('قرقره', '').trim()
            : '') ||
          csg.code;

        const existingPalletIdx = updatedPallets.findIndex(
          (p) => p.palletCode === palletCode || p.id === csg.originalItemData?.id
        );

        if (existingPalletIdx >= 0) {
          const targetPallet = updatedPallets[existingPalletIdx];
          const restoredSubItem: ReelItem = {
            id: csg.originalItemData?.subItemId || `rel-${Date.now()}`,
            serialNo: restoredSerialNo,
            weightKg: csg.weightKg,
          };
          updatedPallets[existingPalletIdx] = {
            ...targetPallet,
            status: targetPallet.status || 'opened',
            reels: [restoredSubItem, ...targetPallet.reels],
          };
        } else {
          const newPallet: PalletItem = {
            id: csg.originalItemData?.id || `plt-ret-${Date.now()}`,
            palletCode: palletCode,
            brand: csg.brand,
            thickness: csg.thickness,
            diameter: csg.diameter,
            status: 'opened',
            entryDate: getPersianDateString(),
            location: 'انبار اصلی',
            notes: `بازگشت به پالت از امانی ${csg.recipientName}`,
            reels: [
              {
                id: csg.originalItemData?.subItemId || `rel-${Date.now()}`,
                serialNo: restoredSerialNo,
                weightKg: csg.weightKg,
              },
            ],
          };
          updatedPallets.unshift(newPallet);
        }
      } else {
        const restoredPallet: PalletItem = {
          id: csg.originalItemData?.id || `plt-ret-${Date.now()}`,
          palletCode: csg.code,
          brand: csg.brand,
          thickness: csg.thickness,
          diameter: csg.diameter,
          status: (csg.originalItemData as any)?.status || 'sealed',
          entryDate: getPersianDateString(),
          location: 'انبار اصلی',
          notes: `بازگشت از امانی ${csg.recipientName}`,
          reels: (csg.originalItemData as any)?.reels || [
            {
              id: `rel-${Date.now()}`,
              serialNo: `${csg.code}-1`,
              weightKg: csg.weightKg,
            },
          ],
        };
        updatedPallets.unshift(restoredPallet);
      }
    } else if (csg.category === 'coil_pallet') {
      const palletCode = (csg.originalItemData as any)?.palletCode || csg.code;
      const isSubItem = Boolean(csg.originalItemData?.subItemId);
      const coilsCount = csg.originalItemData?.coilsCount || 3;
      const coilLengthMeters = csg.originalItemData?.coilLengthMeters || 50;

      if (isSubItem) {
        const restoredSerialNo =
          csg.originalItemData?.serialNo || csg.code;

        const existingIdx = updatedCoilPallets.findIndex(
          (p) => p.palletCode === palletCode || p.id === csg.originalItemData?.id
        );

        const restoredCartonSub: CoilCartonSubItem = {
          id: csg.originalItemData?.subItemId || `ccrt-${Date.now()}`,
          serialNo: restoredSerialNo,
          coilsCount,
          coilLengthMeters,
          weightKg: csg.weightKg,
        };

        if (existingIdx >= 0) {
          const targetCP = updatedCoilPallets[existingIdx];
          updatedCoilPallets[existingIdx] = {
            ...targetCP,
            status: targetCP.status || 'opened',
            cartons: [restoredCartonSub, ...targetCP.cartons],
          };
        } else {
          updatedCoilPallets.unshift({
            id: csg.originalItemData?.id || `cplt-ret-${Date.now()}`,
            palletCode,
            brand: csg.brand,
            thickness: csg.thickness,
            diameter: csg.diameter,
            coilLengthMeters,
            coilsPerCarton: coilsCount,
            status: 'opened',
            entryDate: getPersianDateString(),
            location: 'انبار اصلی',
            notes: `بازگشت به پالت کلاف از امانی ${csg.recipientName}`,
            cartons: [restoredCartonSub],
          });
        }
      } else {
        updatedCoilPallets.unshift({
          id: csg.originalItemData?.id || `cplt-ret-${Date.now()}`,
          palletCode,
          brand: csg.brand,
          thickness: csg.thickness,
          diameter: csg.diameter,
          coilLengthMeters,
          coilsPerCarton: coilsCount,
          status: (csg.originalItemData as any)?.status || 'sealed',
          entryDate: getPersianDateString(),
          location: 'انبار اصلی',
          notes: `بازگشت از امانی ${csg.recipientName}`,
          cartons: (csg.originalItemData as any)?.cartons || [
            {
              id: `ccrt-${Date.now()}`,
              serialNo: `${palletCode}-1`,
              coilsCount,
              coilLengthMeters,
              weightKg: csg.weightKg,
            },
          ],
        });
      }
    } else if (csg.category === 'reel') {
      const restoredReel: StandaloneReelItem = {
        id: csg.originalItemData?.id || `srel-csg-ret-${Date.now()}`,
        reelCode: csg.code,
        brand: csg.brand,
        thickness: csg.thickness,
        diameter: csg.diameter,
        weightKg: csg.weightKg,
        originPalletCode: (csg.originalItemData as any)?.originPalletCode || 'امانی',
        entryDate: getPersianDateString(),
        location: 'انبار اصلی',
        notes: `برگشتی از امانی ${csg.recipientName}`,
      };
      updatedReels.unshift(restoredReel);
    } else if (csg.category === 'coil_carton') {
      updatedCoilCartons.unshift({
        id: csg.originalItemData?.id || `ccrt-csg-ret-${Date.now()}`,
        cartonCode: csg.originalItemData?.serialNo || csg.code,
        brand: csg.brand,
        thickness: csg.thickness,
        diameter: csg.diameter,
        coilLengthMeters: csg.originalItemData?.coilLengthMeters || 50,
        coilsCount: csg.originalItemData?.coilsCount || 3,
        weightKg: csg.weightKg,
        originPalletCode: csg.originalItemData?.palletCode || 'امانی',
        entryDate: getPersianDateString(),
        location: 'انبار اصلی',
        notes: `برگشتی از امانی ${csg.recipientName}`,
      });
    } else if (csg.category === 'coil') {
      updatedCoils.unshift({
        id: csg.originalItemData?.id || `coil-csg-ret-${Date.now()}`,
        code: csg.code,
        brand: csg.brand,
        thickness: csg.thickness,
        diameter: csg.diameter,
        lengthMeters: csg.originalItemData?.lengthMeters,
        weightKg: csg.weightKg,
        entryDate: getPersianDateString(),
        location: 'انبار اصلی',
        notes: `برگشتی از امانی ${csg.recipientName}`,
      });
    } else if (csg.category === 'branch') {
      updatedBranches.unshift({
        id: csg.originalItemData?.id || `brn-csg-ret-${Date.now()}`,
        code: csg.code,
        brand: csg.brand,
        thickness: csg.thickness,
        diameter: csg.diameter,
        lengthMeters: (csg.originalItemData as any)?.lengthMeters || 6,
        count: (csg.originalItemData as any)?.count || 1,
        totalWeightKg: csg.weightKg,
        entryDate: getPersianDateString(),
        location: 'انبار اصلی',
        notes: `برگشتی از امانی ${csg.recipientName}`,
      });
    } else {
      updatedLoose.unshift({
        id: csg.originalItemData?.id || `los-csg-${Date.now()}`,
        code: csg.code || `LSE-RST-${Math.floor(100 + Math.random() * 900)}`,
        brand: csg.brand,
        thickness: csg.thickness,
        diameter: csg.diameter,
        weightKg: csg.weightKg,
        ...(csg.originalItemData?.count
          ? {
              branchCount: csg.originalItemData.count,
              branchLengthMeters: csg.originalItemData.lengthMeters || 6,
            }
          : {}),
        description: `برگشتی از امانی ${csg.recipientName} (کد ${csg.code})`,
        originType: csg.originalItemData?.count ? 'opened_branch' : 'direct_entry',
        entryDate: getPersianDateString(),
        notes: `بازگشت به انبار از لیست امانی تحویل‌گیرنده ${csg.recipientName}`,
      });
    }

    const updatedConsignments = (state.consignments || []).map((c) =>
      c.id === consignmentId ? { ...c, status: 'returned' as const } : c
    );

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'consignment_return',
      title: `بازگشت امانی ${csg.code} از ${csg.recipientName} — سایز ${fmtSizeShort(csg.thickness, csg.diameter)}`,
      category: csg.category,
      itemsCount: 1,
      totalWeightKg: csg.weightKg,
      buyerOrSupplier: csg.recipientName,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(csg.brand, csg.thickness, csg.diameter)} | وزن ${csg.weightKg} کیلوگرم از امانی ${csg.recipientName} به انبار برگشت.`,
    };

    updatePresentState({
      ...state,
      pallets: updatedPallets,
      reels: updatedReels,
      coilPallets: updatedCoilPallets,
      coilCartons: updatedCoilCartons,
      coils: updatedCoils,
      branches: updatedBranches,
      loose: updatedLoose,
      consignments: updatedConsignments,
      transactions: [newTx, ...state.transactions],
    });

    showToast(`کالای امانی (${csg.code}) با موفقیت به موجودی انبار بازگردانده شد.`, 'success');
  };

  const convertConsignmentToSale = (consignmentId: string, unitPrice: number, customerPhone?: string) => {
    const csg = (state.consignments || []).find((c) => c.id === consignmentId);
    if (!csg) throw new Error('کالای امانی یافت نشد');

    const invNum = `پیش‌فاکتور-۱۴۰۳-${Math.floor(100 + Math.random() * 900)}`;
    const totalAmount = csg.weightKg * unitPrice;

    const lineItem = {
      id: `li-csg-${Date.now()}`,
      description: `${csg.description || csg.brand} (تبدیل از امانی ${csg.code})`,
      brand: csg.brand,
      thickness: csg.thickness,
      diameter: csg.diameter,
      categoryName: csg.category,
      quantity: 1,
      unit: 'کیلوگرم' as const,
      weightKg: csg.weightKg,
      unitPrice,
      totalPrice: totalAmount,
    };

    const newInvoice: Invoice = {
      id: `inv-csg-${Date.now()}`,
      invoiceNumber: invNum,
      date: getPersianDateString(),
      type: 'exit',
      customerName: csg.recipientName,
      customerPhone: customerPhone || csg.recipientPhone || '---',
      sellerName: state.warehouseProfile.name,
      sellerPhone: state.warehouseProfile.phone,
      items: [lineItem],
      totalWeightKg: csg.weightKg,
      totalAmount,
      notes: `تبدیل کالای امانی به فروش قطعی / پیش‌فاکتور (کد امانی ${csg.code})`,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      status: 'proforma',
    };

    const updatedConsignments = (state.consignments || []).map((c) =>
      c.id === consignmentId ? { ...c, status: 'converted_to_sale' as const } : c
    );

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'exit',
      title: `فروش کالای امانی ${csg.code} (${invNum}) — سایز ${fmtSizeShort(csg.thickness, csg.diameter)}`,
      category: csg.category,
      itemsCount: 1,
      totalWeightKg: csg.weightKg,
      buyerOrSupplier: csg.recipientName,
      invoiceNumber: invNum,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(csg.brand, csg.thickness, csg.diameter)} | وزن ${csg.weightKg} کیلوگرم | فی ${formatToman(unitPrice)} | تبدیل از امانی به پیش‌فاکتور`,
      pricePerKg: unitPrice,
      totalPrice: totalAmount,
    };

    updatePresentState({
      ...state,
      consignments: updatedConsignments,
      invoices: [newInvoice, ...state.invoices],
      transactions: [newTx, ...state.transactions],
    });

    showToast(`کالای امانی (${csg.code}) به پیش‌فاکتور فروش ${invNum} تبدیل گردید.`, 'success');

    return newInvoice;
  };

  const updatePartnerInfo = (info: PartnerInfo) => {
    updatePresentState({
      ...state,
      warehouseProfile: {
        ...state.warehouseProfile,
        partnerInfo: info,
      },
    });

    showToast('اطلاعات و درصد شرکا ذخیره گردید.', 'success');
  };

  const adjustPartnerBalance = (
    targetAccount: 'partner1' | 'partner2' | 'shared',
    assetType: 'cash' | 'copper',
    operation: 'deposit' | 'withdraw' | 'set_direct',
    amount: number,
    notes?: string
  ) => {
    const p1Name = state.warehouseProfile.partnerInfo?.partner1Name || 'شریک اول';
    const p2Name = state.warehouseProfile.partnerInfo?.partner2Name || 'شریک دوم';
    const accountName =
      targetAccount === 'partner1'
        ? p1Name
        : targetAccount === 'partner2'
        ? p2Name
        : 'حساب مشترک انبار';

    const currentPartnerInfo: PartnerInfo = state.warehouseProfile.partnerInfo || {
      partner1Name: p1Name,
      partner2Name: p2Name,
      partner1SharePercent: 50,
      partner2SharePercent: 50,
    };

    const targetAccountKey: 'partner1Account' | 'partner2Account' | 'sharedAccount' =
      targetAccount === 'partner1'
        ? 'partner1Account'
        : targetAccount === 'partner2'
        ? 'partner2Account'
        : 'sharedAccount';

    const currentAccData = currentPartnerInfo[targetAccountKey] || {
      initialCash: 0,
      initialCopperKg: 0,
    };

    const prevAmt = assetType === 'cash' ? (currentAccData.initialCash || 0) : (currentAccData.initialCopperKg || 0);
    let newAmt = prevAmt;

    if (operation === 'deposit') {
      newAmt = prevAmt + amount;
    } else if (operation === 'withdraw') {
      newAmt = Math.max(0, prevAmt - amount);
    } else if (operation === 'set_direct') {
      newAmt = amount;
    }

    const updatedAccountData = {
      ...currentAccData,
      [assetType === 'cash' ? 'initialCash' : 'initialCopperKg']: newAmt,
      notes: notes || currentAccData.notes,
      lastUpdated: getPersianDateString(),
    };

    const updatedPartnerInfo: PartnerInfo = {
      ...currentPartnerInfo,
      [targetAccountKey]: updatedAccountData,
    };

    const nowTime = new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });

    const newAdjRecord: BalanceAdjustmentRecord = {
      id: `adj-${Date.now()}`,
      targetAccount,
      accountName,
      assetType,
      operation,
      amount,
      previousAmount: prevAmt,
      newAmount: newAmt,
      notes: notes || '',
      date: getPersianDateString(),
      time: nowTime,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
    };

    const opLabel = operation === 'deposit' ? 'واریز/افزایش' : operation === 'withdraw' ? 'برداشت/کاهش' : 'تنظیم مستقیم';
    const assetLabel = assetType === 'cash' ? 'وجه نقد' : 'موجودی مس';
    const amountLabel = assetType === 'cash' ? `${amount.toLocaleString('fa-IR')} تومان` : `${amount.toLocaleString('fa-IR')} کیلوگرم`;

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: operation === 'withdraw' ? 'exit' : 'entry',
      title: `${opLabel} ${assetLabel} ${accountName}`,
      category: 'loose',
      itemsCount: 1,
      totalWeightKg: assetType === 'copper' ? amount : 0,
      totalPrice: assetType === 'cash' ? amount : undefined,
      buyerOrSupplier: accountName,
      purchaser: accountName,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${opLabel} ${assetLabel} به مقدار ${amountLabel}. موجودی جدید: ${assetType === 'cash' ? newAmt.toLocaleString('fa-IR') + ' تومان' : newAmt.toLocaleString('fa-IR') + ' کیلوگرم'}. ${notes ? `توضیحات: ${notes}` : ''}`,
    };

    updatePresentState({
      ...state,
      warehouseProfile: {
        ...state.warehouseProfile,
        partnerInfo: updatedPartnerInfo,
      },
      balanceAdjustments: [newAdjRecord, ...(state.balanceAdjustments || [])],
      transactions: [newTx, ...state.transactions],
    });
  };

  // Helper: immediate cloud persist for critical user/password changes (bypasses 300ms debounce)
  const persistUsersImmediately = async (
    newState: InventoryState,
    changedUser?: User
  ): Promise<boolean> => {
    const config = getSupabaseConfig();
    if (!config.isConfigured) {
      return false;
    }

    if (cloudSaveTimeoutRef.current) {
      clearTimeout(cloudSaveTimeoutRef.current);
      cloudSaveTimeoutRef.current = null;
    }

    setIsCloudSyncing(true);
    try {
      const [remoteRes, userRes] = await Promise.all([
        saveRemoteInventory(newState),
        changedUser
          ? syncUserToSupabase(changedUser)
          : Promise.resolve<{ success: boolean; error?: string }>({ success: true }),
      ]);

      if (remoteRes.success && userRes.success) {
        setIsCloudConnected(true);
        setLastCloudSyncTime(getTehranTimeString());
        setCloudSyncError(null);
        return true;
      }
      setCloudSyncError(remoteRes.error || userRes.error || 'خطا در ذخیره دیتابیس');
      return false;
    } catch (err: any) {
      setCloudSyncError(err?.message || 'خطا در ذخیره دیتابیس');
      return false;
    } finally {
      setIsCloudSyncing(false);
    }
  };

  // User management
  const addUser = (userData: Omit<User, 'id' | 'createdAt'>) => {
    const newUser: User = {
      ...userData,
      id: `usr-${Date.now()}`,
      createdAt: getPersianDateString(),
    };
    const newState = {
      ...state,
      users: [...state.users, newUser],
    };
    updatePresentState(newState, 'ثبت کاربر جدید');
    void persistUsersImmediately(newState, newUser);
  };

  const updateUser = (updatedUser: User) => {
    const newState = {
      ...state,
      users: state.users.map((u) => (u.id === updatedUser.id ? updatedUser : u)),
    };
    updatePresentState(newState, 'به‌روزرسانی اطلاعات کاربر');
    void persistUsersImmediately(newState, updatedUser);
  };

  const deleteUser = (userId: string) => {
    const newState = {
      ...state,
      users: state.users.filter((u) => u.id !== userId),
    };
    updatePresentState(newState, 'حذف کاربر');
    if (getSupabaseConfig().isConfigured) {
      void deleteUserFromSupabase(userId);
      void persistUsersImmediately(newState);
    }
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string; savedToCloud: boolean }> => {
    if (!currentUser) {
      return { success: false, message: 'ابتدا وارد حساب کاربری خود شوید.', savedToCloud: false };
    }

    const targetUser = state.users.find((u) => u.id === currentUser.id);
    if (!targetUser) {
      return { success: false, message: 'حساب کاربری در لیست کاربران یافت نشد.', savedToCloud: false };
    }

    if ((targetUser.password || '').trim() !== (currentPassword || '').trim()) {
      return { success: false, message: 'رمز عبور فعلی نادرست است.', savedToCloud: false };
    }

    const cleanNew = (newPassword || '').trim();
    if (cleanNew.length < 3) {
      return { success: false, message: 'رمز عبور جدید باید حداقل ۳ کاراکتر باشد.', savedToCloud: false };
    }

    const updatedUser: User = { ...targetUser, password: cleanNew };
    const newState: InventoryState = {
      ...state,
      users: state.users.map((u) => (u.id === updatedUser.id ? updatedUser : u)),
    };

    updatePresentState(newState, 'تغییر رمز عبور کاربر');
    const savedToCloud = await persistUsersImmediately(newState, updatedUser);

    showToast(
      savedToCloud
        ? 'رمز عبور شما تغییر کرد و در دیتابیس ابری ذخیره شد.'
        : 'رمز عبور شما تغییر کرد (ذخیره محلی؛ دیتابیس ابری متصل نیست).',
      'success'
    );

    return {
      success: true,
      message: savedToCloud
        ? 'رمز عبور با موفقیت تغییر یافت و در دیتابیس ابری ذخیره شد.'
        : 'رمز عبور تغییر یافت (در حافظه مرورگر ذخیره شد؛ برای ذخیره ابری تنظیمات Supabase متصل نیست).',
      savedToCloud,
    };
  };

  const updateUserPassword = async (
    userId: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string; savedToCloud: boolean }> => {
    if (!currentUser || (currentUser.role !== 'manager' && currentUser.role !== 'admin')) {
      return { success: false, message: 'فقط مدیر کل مجاز به تغییر رمز سایر کاربران است.', savedToCloud: false };
    }

    const targetUser = state.users.find((u) => u.id === userId);
    if (!targetUser) {
      return { success: false, message: 'کاربر مورد نظر یافت نشد.', savedToCloud: false };
    }

    const cleanNew = (newPassword || '').trim();
    if (cleanNew.length < 3) {
      return { success: false, message: 'رمز عبور جدید باید حداقل ۳ کاراکتر باشد.', savedToCloud: false };
    }

    const updatedUser: User = { ...targetUser, password: cleanNew };
    const newState: InventoryState = {
      ...state,
      users: state.users.map((u) => (u.id === updatedUser.id ? updatedUser : u)),
    };

    updatePresentState(newState, `تغییر رمز عبور ${updatedUser.fullName}`);
    const savedToCloud = await persistUsersImmediately(newState, updatedUser);

    showToast(
      savedToCloud
        ? `رمز عبور ${updatedUser.fullName} تغییر کرد و در دیتابیس ابری ذخیره شد.`
        : `رمز عبور ${updatedUser.fullName} تغییر کرد.`,
      'success'
    );

    return {
      success: true,
      message: savedToCloud
        ? `رمز عبور ${updatedUser.fullName} با موفقیت در دیتابیس ذخیره شد.`
        : `رمز عبور ${updatedUser.fullName} ذخیره شد (دیتابیس ابری متصل نیست).`,
      savedToCloud,
    };
  };

  const updateChequeStatus = (chequeId: string, newStatus: 'pending' | 'cleared' | 'bounced' | 'returned') => {
    const targetCheque = (state.cheques || []).find((ch) => ch.id === chequeId);
    if (!targetCheque) return;

    const oldStatus = targetCheque.status || (targetCheque.isCleared ? 'cleared' : 'pending');
    if (oldStatus === newStatus) return;

    const updatedCheques = (state.cheques || []).map((ch) => {
      if (ch.id === chequeId) {
        return {
          ...ch,
          status: newStatus,
          isCleared: newStatus === 'cleared',
          clearedAt: newStatus === 'cleared' ? getPersianDateString() : undefined,
        };
      }
      return ch;
    });

    let updatedPartnerInfo = state.warehouseProfile.partnerInfo
      ? { ...state.warehouseProfile.partnerInfo }
      : undefined;
    
    let newAdjustments = [...(state.balanceAdjustments || [])];

    if (updatedPartnerInfo) {
      const accField =
        targetCheque.partnerAccount === 'partner1'
          ? 'partner1Account'
          : targetCheque.partnerAccount === 'partner2'
          ? 'partner2Account'
          : 'sharedAccount';

      const currentAcc = { ...(updatedPartnerInfo[accField] || { initialCash: 0, initialCopperKg: 0 }) };
      const prevCash = currentAcc.initialCash || 0;
      let newCash = prevCash;

      // Transition logic
      if (oldStatus === 'cleared' && newStatus !== 'cleared') {
        // Subtract because it was cleared but now is bounced/returned
        newCash = Math.max(0, prevCash - targetCheque.amount);
      } else if (oldStatus !== 'cleared' && newStatus === 'cleared') {
        // Add because it is now cleared
        newCash = prevCash + targetCheque.amount;
      }

      currentAcc.initialCash = newCash;
      updatedPartnerInfo[accField] = currentAcc;

      let notes = '';
      if (newStatus === 'cleared') {
        notes = `وصول و پاس شدن چک شماره ${targetCheque.chequeNumber} بانک ${targetCheque.bankName} مربوط به فاکتور ${targetCheque.invoiceNumber} به مبلغ ${formatToman(targetCheque.amount)}`;
      } else if (newStatus === 'bounced') {
        notes = `برگشت خوردن چک شماره ${targetCheque.chequeNumber} بانک ${targetCheque.bankName} مربوط به فاکتور ${targetCheque.invoiceNumber} به مبلغ ${formatToman(targetCheque.amount)}`;
      } else if (newStatus === 'returned') {
        notes = `عودت و برگشت فیزیکی چک شماره ${targetCheque.chequeNumber} بانک ${targetCheque.bankName} به مشتری مربوط به فاکتور ${targetCheque.invoiceNumber} به مبلغ ${formatToman(targetCheque.amount)}`;
      } else {
        notes = `تغییر وضعیت چک شماره ${targetCheque.chequeNumber} مربوط به فاکتور ${targetCheque.invoiceNumber} به جریان وصول مجدد`;
      }

      newAdjustments.unshift({
        id: `adj-chq-st-${Date.now()}`,
        targetAccount: targetCheque.partnerAccount,
        accountName: targetCheque.partnerAccount === 'partner1' ? updatedPartnerInfo.partner1Name : targetCheque.partnerAccount === 'partner2' ? updatedPartnerInfo.partner2Name : 'حساب مشترک',
        assetType: 'cash',
        operation: (newStatus === 'cleared') ? 'deposit' : (oldStatus === 'cleared') ? 'withdraw' : 'set_direct',
        amount: targetCheque.amount,
        previousAmount: prevCash,
        newAmount: newCash,
        notes,
        date: getPersianDateString(),
        time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
        registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      });
    }

    const statusTitleMap = {
      cleared: `پاس شدن چک شماره ${targetCheque.chequeNumber}`,
      bounced: `برگشت خوردن چک شماره ${targetCheque.chequeNumber}`,
      returned: `عودت چک شماره ${targetCheque.chequeNumber} به مشتری`,
      pending: `تغییر وضعیت چک شماره ${targetCheque.chequeNumber} به در جریان وصول`,
    };

    const chequeTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: newStatus === 'cleared' ? 'entry' : 'exit',
      title: statusTitleMap[newStatus],
      category: 'loose',
      itemsCount: 1,
      totalWeightKg: 0,
      totalPrice: targetCheque.amount,
      buyerOrSupplier: targetCheque.customerName || targetCheque.bankName,
      invoiceNumber: targetCheque.invoiceNumber,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${statusTitleMap[newStatus]} - بانک ${targetCheque.bankName} - مبلغ ${formatToman(targetCheque.amount)}`,
    };

    const newState = {
      ...state,
      warehouseProfile: updatedPartnerInfo
        ? { ...state.warehouseProfile, partnerInfo: updatedPartnerInfo }
        : state.warehouseProfile,
      balanceAdjustments: newAdjustments,
      cheques: updatedCheques,
      transactions: [chequeTx, ...state.transactions],
    };

    updatePresentState(newState);

    let successMsg = '';
    if (newStatus === 'cleared') {
      successMsg = `چک شماره ${targetCheque.chequeNumber} با موفقیت پاس گردید و به موجودی نقدی اضافه شد.`;
    } else if (newStatus === 'bounced') {
      successMsg = `وضعیت چک شماره ${targetCheque.chequeNumber} به «برگشت خورده» تغییر یافت.`;
    } else if (newStatus === 'returned') {
      successMsg = `وضعیت چک شماره ${targetCheque.chequeNumber} به «عودت داده شده» تغییر یافت.`;
    } else {
      successMsg = `وضعیت چک شماره ${targetCheque.chequeNumber} به «در جریان وصول» تغییر یافت.`;
    }
    showToast(successMsg, 'success');
  };

  const clearCheque = (chequeId: string) => {
    updateChequeStatus(chequeId, 'cleared');
  };

  const deleteCheque = (chequeId: string) => {
    const targetCheque = (state.cheques || []).find((ch) => ch.id === chequeId);
    if (!targetCheque) return;

    let updatedPartnerInfo = state.warehouseProfile.partnerInfo
      ? { ...state.warehouseProfile.partnerInfo }
      : undefined;

    let newAdjustments = [...(state.balanceAdjustments || [])];

    // If cheque was previously cleared, deduct the cash from the partner's account
    if (targetCheque.status === 'cleared' && updatedPartnerInfo) {
      const accField =
        targetCheque.partnerAccount === 'partner1'
          ? 'partner1Account'
          : targetCheque.partnerAccount === 'partner2'
          ? 'partner2Account'
          : 'sharedAccount';

      const currentAcc = { ...(updatedPartnerInfo[accField] || { initialCash: 0, initialCopperKg: 0 }) };
      const prevCash = currentAcc.initialCash || 0;
      currentAcc.initialCash = Math.max(0, prevCash - targetCheque.amount);
      updatedPartnerInfo[accField] = currentAcc;

      newAdjustments.unshift({
        id: `adj-del-chq-${Date.now()}`,
        targetAccount: targetCheque.partnerAccount,
        accountName:
          targetCheque.partnerAccount === 'partner1'
            ? updatedPartnerInfo.partner1Name
            : targetCheque.partnerAccount === 'partner2'
            ? updatedPartnerInfo.partner2Name
            : 'حساب مشترک',
        assetType: 'cash',
        operation: 'withdraw',
        amount: targetCheque.amount,
        previousAmount: prevCash,
        newAmount: currentAcc.initialCash,
        notes: `حذف چک وصول‌شده شماره ${targetCheque.chequeNumber} و کسر مجدد از موجودی نقدی`,
        date: getPersianDateString(),
        time: getTehranTimeString(),
        registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      });
    }

    const updatedCheques = (state.cheques || []).filter((ch) => ch.id !== chequeId);

    const delChequeTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'exit',
      title: `حذف چک شماره ${targetCheque.chequeNumber}`,
      category: 'loose',
      itemsCount: 1,
      totalWeightKg: 0,
      totalPrice: targetCheque.amount,
      buyerOrSupplier: targetCheque.customerName || targetCheque.bankName,
      invoiceNumber: targetCheque.invoiceNumber,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `حذف چک شماره ${targetCheque.chequeNumber} بانک ${targetCheque.bankName} به مبلغ ${formatToman(targetCheque.amount)}`,
    };

    const newState = {
      ...state,
      warehouseProfile: updatedPartnerInfo
        ? { ...state.warehouseProfile, partnerInfo: updatedPartnerInfo }
        : state.warehouseProfile,
      balanceAdjustments: newAdjustments,
      cheques: updatedCheques,
      transactions: [delChequeTx, ...state.transactions],
    };

    updatePresentState(newState);
    showToast(`چک شماره ${targetCheque.chequeNumber} با موفقیت حذف گردید.`, 'info');
  };

  const updateWarehouseProfile = (profile: WarehouseProfile) => {
    updatePresentState({
      ...state,
      warehouseProfile: profile,
    });
  };

  // Dynamic Brands / Factories Management
  const addBrand = (brandName: string) => {
    const trimmed = brandName.trim();
    if (!trimmed) return;
    const currentBrands = state.warehouseProfile.brands || ['باهنر', 'قائم', 'استریا', 'بابک'];
    if (currentBrands.includes(trimmed)) return;
    updatePresentState({
      ...state,
      warehouseProfile: {
        ...state.warehouseProfile,
        brands: [...currentBrands, trimmed],
      },
    });
    showToast(`کارخانه جدید «${trimmed}» اضافه شد.`, 'success');
  };

  const deleteBrand = (brandName: string): boolean => {
    // Strict admin role verification: Only manager can delete factory brands
    if (!currentUser || currentUser.role !== 'manager') {
      alert('خطای دسترسی: فقط مدیر کل سیستم امکان حذف کارخانه‌ها و برندهای تعریف‌شده را دارد.');
      return false;
    }

    const currentBrands = state.warehouseProfile.brands || ['باهنر', 'قائم', 'استریا', 'بابک'];
    updatePresentState({
      ...state,
      warehouseProfile: {
        ...state.warehouseProfile,
        brands: currentBrands.filter((b) => b !== brandName),
      },
    });
    showToast(`کارخانه «${brandName}» حذف شد.`, 'info');
    return true;
  };

  // Deletion Operations for Making Corrections
  const deleteInventoryItem = (category: Category, id: string) => {
    let newPallets = [...state.pallets];
    let newReels = [...state.reels];
    let newCoilPallets = [...(state.coilPallets || [])];
    let newCoilCartons = [...(state.coilCartons || [])];
    let newCoils = [...state.coils];
    let newBranches = [...state.branches];
    let newLoose = [...state.loose];
    let itemTitle = '';
    let itemDetails = '';
    let itemWeight = 0;

    if (category === 'pallet') {
      const p = newPallets.find((x) => x.id === id);
      itemTitle = p ? `پالت قرقره ${p.palletCode}` : 'پالت قرقره';
      if (p) {
        itemWeight = p.reels.reduce((s, r) => s + r.weightKg, 0);
        itemDetails = `${fmtSpec(p.brand, p.thickness, p.diameter)} | ${p.reels.length} قرقره | وزن ${itemWeight} کیلوگرم`;
      }
      newPallets = newPallets.filter((x) => x.id !== id);
    } else if (category === 'reel') {
      const r = newReels.find((x) => x.id === id);
      itemTitle = r ? `قرقره ${r.reelCode}` : 'قرقره';
      if (r) {
        itemWeight = r.weightKg;
        itemDetails = `${fmtSpec(r.brand, r.thickness, r.diameter)} | وزن ${itemWeight} کیلوگرم`;
      }
      newReels = newReels.filter((x) => x.id !== id);
    } else if (category === 'coil_pallet') {
      const cp = newCoilPallets.find((x) => x.id === id);
      itemTitle = cp ? `پالت کلاف ${cp.palletCode}` : 'پالت کلاف';
      if (cp) {
        itemWeight = cp.cartons.reduce((s, c) => s + c.weightKg, 0);
        itemDetails = `${fmtSpec(cp.brand, cp.thickness, cp.diameter)} | ${cp.cartons.length} کارتن | وزن ${itemWeight} کیلوگرم`;
      }
      newCoilPallets = newCoilPallets.filter((x) => x.id !== id);
    } else if (category === 'coil_carton') {
      const cc = newCoilCartons.find((x) => x.id === id);
      itemTitle = cc ? `کارتن کلاف ${cc.cartonCode}` : 'کارتن کلاف';
      if (cc) {
        itemWeight = cc.weightKg;
        itemDetails = `${fmtSpec(cc.brand, cc.thickness, cc.diameter)} | ${cc.coilsCount} کلاف ${cc.coilLengthMeters} متری | وزن ${itemWeight} کیلوگرم`;
      }
      newCoilCartons = newCoilCartons.filter((x) => x.id !== id);
    } else if (category === 'coil') {
      const c = newCoils.find((x) => x.id === id);
      itemTitle = c ? `کلاف ${c.code}` : 'کلاف';
      if (c) {
        itemWeight = c.weightKg;
        itemDetails = `${fmtSpec(c.brand, c.thickness, c.diameter)} | وزن ${itemWeight} کیلوگرم`;
      }
      newCoils = newCoils.filter((x) => x.id !== id);
    } else if (category === 'branch') {
      const b = newBranches.find((x) => x.id === id);
      itemTitle = b ? `شاخه ${b.code}` : 'شاخه';
      if (b) {
        itemWeight = b.totalWeightKg;
        itemDetails = `${fmtSpec(b.brand, b.thickness, b.diameter)} | ${b.count} شاخه ${b.lengthMeters} متری | وزن ${itemWeight} کیلوگرم`;
      }
      newBranches = newBranches.filter((x) => x.id !== id);
    } else if (category === 'loose') {
      const l = newLoose.find((x) => x.id === id);
      itemTitle = l ? `بار خورده ${l.code}` : 'بار خورده';
      if (l) {
        itemWeight = l.weightKg;
        itemDetails = `${fmtSpec(l.brand, l.thickness, l.diameter)}${l.branchCount ? ` | ${l.branchCount} شاخه` : ''} | وزن ${itemWeight} کیلوگرم`;
      }
      newLoose = newLoose.filter((x) => x.id !== id);
    }

    setSelectedItems((prev) => prev.filter((it) => it.id !== id));

    // Explicitly delete from Supabase table if configured to prevent phantom records
    const config = getSupabaseConfig();
    if (config.isConfigured) {
      const client = getSupabaseClient();
      const tableName =
        category === 'pallet'
          ? 'pallets'
          : category === 'reel'
          ? 'reels'
          : category === 'coil'
          ? 'coils'
          : category === 'branch'
          ? 'branches'
          : category === 'loose'
          ? 'loose_items'
          : null;
      if (client && tableName) {
        client.from(tableName).delete().eq('id', id).then(({ error }) => {
          if (error) console.warn(`Failed to delete item ${id} from Supabase table ${tableName}:`, error);
        });
      }
    }

    updatePresentState({
      ...state,
      pallets: newPallets,
      reels: newReels,
      coilPallets: newCoilPallets,
      coilCartons: newCoilCartons,
      coils: newCoils,
      branches: newBranches,
      loose: newLoose,
      transactions: [
        {
          id: `trx-${Date.now()}`,
          type: 'exit',
          title: `حذف اصلاحی ${itemTitle}`,
          category: category,
          itemsCount: 1,
          totalWeightKg: itemWeight,
          registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
          userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
          timestamp: getPersianDateTimeString(),
          details: itemDetails || `حذف اصلاحی ${itemTitle} از موجودی انبار`,
        },
        ...state.transactions,
      ],
    });

    showToast(`${itemTitle} با موفقیت از انبار حذف گردید.`, 'info');
  };

  const deleteInvoice = (invoiceId: string) => {
    const config = getSupabaseConfig();
    if (config.isConfigured) {
      const client = getSupabaseClient();
      if (client) {
        client.from('invoices').delete().eq('id', invoiceId).then(({ error }) => {
          if (error) console.warn('Failed to delete invoice from Supabase:', error);
        });
      }
    }

    updatePresentState({
      ...state,
      invoices: state.invoices.filter((inv) => inv.id !== invoiceId),
    });
    showToast('فاکتور مورد نظر حذف گردید.', 'info');
  };

  const deleteTransaction = (transactionId: string) => {
    const config = getSupabaseConfig();
    if (config.isConfigured) {
      const client = getSupabaseClient();
      if (client) {
        client.from('transactions').delete().eq('id', transactionId).then(({ error }) => {
          if (error) console.warn('Failed to delete transaction from Supabase:', error);
        });
      }
    }

    updatePresentState({
      ...state,
      transactions: state.transactions.filter((tx) => tx.id !== transactionId),
    });
    showToast('تراکنش حذف گردید.', 'info');
  };

  const deleteConsignment = (consignmentId: string, returnToStock: boolean = false) => {
    const csg = (state.consignments || []).find((c) => c.id === consignmentId);
    if (!csg) return;

    let updatedPallets = [...state.pallets];
    let updatedReels = [...state.reels];
    let updatedCoilPallets = [...(state.coilPallets || [])];
    let updatedCoilCartons = [...(state.coilCartons || [])];
    let updatedCoils = [...state.coils];
    let updatedBranches = [...state.branches];
    let updatedLoose = [...state.loose];

    if (returnToStock && csg.status === 'active') {
      if (csg.category === 'pallet') {
        const palletCode = (csg.originalItemData as any)?.palletCode || csg.code;
        const isSubItem = Boolean(csg.originalItemData?.subItemId);

        if (isSubItem) {
          const restoredSerialNo =
            csg.originalItemData?.serialNo ||
            (csg.description && csg.description.includes('قرقره')
              ? csg.description.replace(/\(از پالت.*?\)/g, '').replace('قرقره', '').trim()
              : '') ||
            csg.code;

          const existingPalletIdx = updatedPallets.findIndex(
            (p) => p.palletCode === palletCode || p.id === csg.originalItemData?.id
          );

          if (existingPalletIdx >= 0) {
            const targetPallet = updatedPallets[existingPalletIdx];
            const restoredSubItem: ReelItem = {
              id: csg.originalItemData?.subItemId || `rel-${Date.now()}`,
              serialNo: restoredSerialNo,
              weightKg: csg.weightKg,
            };
            updatedPallets[existingPalletIdx] = {
              ...targetPallet,
              status: targetPallet.status || 'opened',
              reels: [restoredSubItem, ...targetPallet.reels],
            };
          } else {
            const newPallet: PalletItem = {
              id: csg.originalItemData?.id || `plt-ret-${Date.now()}`,
              palletCode: palletCode,
              brand: csg.brand,
              thickness: csg.thickness,
              diameter: csg.diameter,
              status: 'opened',
              entryDate: getPersianDateString(),
              location: 'انبار اصلی',
              notes: `بازگشت به پالت از حذف امانی ${csg.recipientName}`,
              reels: [
                {
                  id: csg.originalItemData?.subItemId || `rel-${Date.now()}`,
                  serialNo: restoredSerialNo,
                  weightKg: csg.weightKg,
                },
              ],
            };
            updatedPallets.unshift(newPallet);
          }
        } else {
          const restoredPallet: PalletItem = {
            id: csg.originalItemData?.id || `plt-ret-${Date.now()}`,
            palletCode: csg.code,
            brand: csg.brand,
            thickness: csg.thickness,
            diameter: csg.diameter,
            status: (csg.originalItemData as any)?.status || 'sealed',
            entryDate: getPersianDateString(),
            location: 'انبار اصلی',
            notes: `بازگشت از امانی ${csg.recipientName}`,
            reels: (csg.originalItemData as any)?.reels || [
              {
                id: `rel-${Date.now()}`,
                serialNo: `${csg.code}-1`,
                weightKg: csg.weightKg,
              },
            ],
          };
          updatedPallets.unshift(restoredPallet);
        }
      } else if (csg.category === 'coil_pallet') {
        const palletCode = (csg.originalItemData as any)?.palletCode || csg.code;
        const isSubItem = Boolean(csg.originalItemData?.subItemId);
        const coilsCount = csg.originalItemData?.coilsCount || 3;
        const coilLengthMeters = csg.originalItemData?.coilLengthMeters || 50;

        if (isSubItem) {
          const restoredSerialNo = csg.originalItemData?.serialNo || csg.code;
          const existingIdx = updatedCoilPallets.findIndex(
            (p) => p.palletCode === palletCode || p.id === csg.originalItemData?.id
          );

          const restoredCartonSub: CoilCartonSubItem = {
            id: csg.originalItemData?.subItemId || `ccrt-${Date.now()}`,
            serialNo: restoredSerialNo,
            coilsCount,
            coilLengthMeters,
            weightKg: csg.weightKg,
          };

          if (existingIdx >= 0) {
            const targetCP = updatedCoilPallets[existingIdx];
            updatedCoilPallets[existingIdx] = {
              ...targetCP,
              status: targetCP.status || 'opened',
              cartons: [restoredCartonSub, ...targetCP.cartons],
            };
          } else {
            updatedCoilPallets.unshift({
              id: csg.originalItemData?.id || `cplt-ret-${Date.now()}`,
              palletCode,
              brand: csg.brand,
              thickness: csg.thickness,
              diameter: csg.diameter,
              coilLengthMeters,
              coilsPerCarton: coilsCount,
              status: 'opened',
              entryDate: getPersianDateString(),
              location: 'انبار اصلی',
              notes: `بازگشت به پالت کلاف از حذف امانی ${csg.recipientName}`,
              cartons: [restoredCartonSub],
            });
          }
        } else {
          updatedCoilPallets.unshift({
            id: csg.originalItemData?.id || `cplt-ret-${Date.now()}`,
            palletCode,
            brand: csg.brand,
            thickness: csg.thickness,
            diameter: csg.diameter,
            coilLengthMeters,
            coilsPerCarton: coilsCount,
            status: (csg.originalItemData as any)?.status || 'sealed',
            entryDate: getPersianDateString(),
            location: 'انبار اصلی',
            notes: `بازگشت از امانی ${csg.recipientName}`,
            cartons: (csg.originalItemData as any)?.cartons || [
              {
                id: `ccrt-${Date.now()}`,
                serialNo: `${palletCode}-1`,
                coilsCount,
                coilLengthMeters,
                weightKg: csg.weightKg,
              },
            ],
          });
        }
      } else if (csg.category === 'reel') {
        updatedReels.unshift({
          id: csg.originalItemData?.id || `srel-csg-ret-${Date.now()}`,
          reelCode: csg.code,
          brand: csg.brand,
          thickness: csg.thickness,
          diameter: csg.diameter,
          weightKg: csg.weightKg,
          originPalletCode: (csg.originalItemData as any)?.originPalletCode || 'امانی',
          entryDate: getPersianDateString(),
          location: 'انبار اصلی',
          notes: `برگشتی از امانی ${csg.recipientName}`,
        });
      } else if (csg.category === 'coil_carton') {
        updatedCoilCartons.unshift({
          id: csg.originalItemData?.id || `ccrt-csg-ret-${Date.now()}`,
          cartonCode: csg.originalItemData?.serialNo || csg.code,
          brand: csg.brand,
          thickness: csg.thickness,
          diameter: csg.diameter,
          coilLengthMeters: csg.originalItemData?.coilLengthMeters || 50,
          coilsCount: csg.originalItemData?.coilsCount || 3,
          weightKg: csg.weightKg,
          originPalletCode: csg.originalItemData?.palletCode || 'امانی',
          entryDate: getPersianDateString(),
          location: 'انبار اصلی',
          notes: `برگشتی از امانی ${csg.recipientName}`,
        });
      } else if (csg.category === 'coil') {
        updatedCoils.unshift({
          id: csg.originalItemData?.id || `coil-csg-ret-${Date.now()}`,
          code: csg.code,
          brand: csg.brand,
          thickness: csg.thickness,
          diameter: csg.diameter,
          lengthMeters: csg.originalItemData?.lengthMeters,
          weightKg: csg.weightKg,
          entryDate: getPersianDateString(),
          location: 'انبار اصلی',
          notes: `برگشتی از امانی ${csg.recipientName}`,
        });
      } else if (csg.category === 'branch') {
        updatedBranches.unshift({
          id: csg.originalItemData?.id || `brn-csg-ret-${Date.now()}`,
          code: csg.code,
          brand: csg.brand,
          thickness: csg.thickness,
          diameter: csg.diameter,
          lengthMeters: (csg.originalItemData as any)?.lengthMeters || 6,
          count: (csg.originalItemData as any)?.count || 1,
          totalWeightKg: csg.weightKg,
          entryDate: getPersianDateString(),
          location: 'انبار اصلی',
          notes: `برگشتی از امانی ${csg.recipientName}`,
        });
      } else {
        updatedLoose.unshift({
          id: csg.originalItemData?.id || `los-csg-${Date.now()}`,
          code: csg.code || `LSE-RST-${Math.floor(100 + Math.random() * 900)}`,
          brand: csg.brand,
          thickness: csg.thickness,
          diameter: csg.diameter,
          weightKg: csg.weightKg,
          ...(csg.originalItemData?.count
            ? {
                branchCount: csg.originalItemData.count,
                branchLengthMeters: csg.originalItemData.lengthMeters || 6,
              }
            : {}),
          description: `برگشتی از امانی ${csg.recipientName} (کد ${csg.code})`,
          originType: csg.originalItemData?.count ? 'opened_branch' : 'direct_entry',
          entryDate: getPersianDateString(),
          notes: `بازگشت به انبار از لیست امانی تحویل‌گیرنده ${csg.recipientName}`,
        });
      }
    }

    const updatedConsignments = (state.consignments || []).filter((c) => c.id !== consignmentId);

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: returnToStock ? 'consignment_return' : 'exit',
      title: `حذف امانی ${csg.code} — سایز ${fmtSizeShort(csg.thickness, csg.diameter)}`,
      category: csg.category,
      itemsCount: 1,
      totalWeightKg: csg.weightKg,
      buyerOrSupplier: csg.recipientName,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(csg.brand, csg.thickness, csg.diameter)} | وزن ${csg.weightKg} کیلوگرم${returnToStock ? ' | برگشت به انبار' : ''}`,
    };

    const config = getSupabaseConfig();
    if (config.isConfigured) {
      const client = getSupabaseClient();
      if (client) {
        client.from('consignments').delete().eq('id', consignmentId).then(({ error }) => {
          if (error) console.warn('Failed to delete consignment from Supabase table:', error);
        });
      }
    }

    updatePresentState({
      ...state,
      pallets: updatedPallets,
      reels: updatedReels,
      coilPallets: updatedCoilPallets,
      coilCartons: updatedCoilCartons,
      coils: updatedCoils,
      branches: updatedBranches,
      loose: updatedLoose,
      consignments: updatedConsignments,
      transactions: [newTx, ...state.transactions],
    });

    showToast(`رکورد امانی (${csg.code}) با موفقیت حذف گردید.`, 'info');
  };

  const recordConsumableConsumption = (itemData: {
    brand: Brand;
    thickness: Thickness;
    diameter: Diameter;
    weightKg: number;
    purpose: string;
    sourceCategory: string;
    sourceCode: string;
    notes?: string;
    sourceItem?: {
      category: Category;
      id: string;
      subItemId?: string;
      keepRemainderInSource?: boolean;
    };
  }) => {
    const deductW = Math.round(itemData.weightKg * 100) / 100;
    if (deductW <= 0) return;

    let updatedPallets = [...state.pallets];
    let updatedReels = [...state.reels];
    let updatedCoilPallets = [...(state.coilPallets || [])];
    let updatedCoilCartons = [...(state.coilCartons || [])];
    let updatedCoils = [...state.coils];
    let updatedBranches = [...state.branches];
    let updatedLoose = [...state.loose];

    if (itemData.sourceItem) {
      const { category, id, subItemId, keepRemainderInSource } = itemData.sourceItem;

      if (category === 'reel') {
        const target = updatedReels.find((r) => r.id === id);
        if (target) {
          const rem = Math.max(0, Math.round((target.weightKg - deductW) * 100) / 100);
          updatedReels = updatedReels.filter((r) => r.id !== id);
          if (rem > 0.05) {
            updatedLoose.push({
              id: `los-cons-${Date.now()}`,
              code: `LSE-${target.reelCode}`,
              brand: target.brand,
              thickness: target.thickness,
              diameter: target.diameter,
              weightKg: rem,
              purchaser: target.purchaser,
              buyPricePerKg: target.buyPricePerKg,
              description: `باقیمانده قرقره ${target.reelCode} پس از مصرف کارخانه (${itemData.purpose})`,
              originType: 'opened_reel',
              entryDate: getPersianDateString(),
              notes: `برداشت ${deductW} کیلوگرم جهت مصرفی واته`,
            });
          }
        }
      } else if (category === 'loose') {
        const target = updatedLoose.find((l) => l.id === id);
        if (target) {
          const rem = Math.max(0, Math.round((target.weightKg - deductW) * 100) / 100);
          if (rem > 0.05) {
            let remBranches = target.branchCount;
            if (typeof target.branchCount === 'number' && target.branchCount > 0) {
              const avgB = target.weightKg / target.branchCount;
              const usedB = Math.max(1, Math.round(deductW / (avgB || 1)));
              remBranches = Math.max(0, target.branchCount - usedB);
            }
            updatedLoose = updatedLoose.map((l) =>
              l.id === id
                ? {
                    ...l,
                    weightKg: rem,
                    ...(typeof remBranches === 'number' ? { branchCount: remBranches } : {}),
                  }
                : l
            );
          } else {
            updatedLoose = updatedLoose.filter((l) => l.id !== id);
          }
        }
      } else if (category === 'coil_carton') {
        const target = updatedCoilCartons.find((c) => c.id === id);
        if (target) {
          const rem = Math.max(0, Math.round((target.weightKg - deductW) * 100) / 100);
          const oldCoils = target.coilsCount || 1;
          const avgPerCoil = target.weightKg / oldCoils;
          const usedCoils = Math.max(1, Math.round(deductW / (avgPerCoil || 1)));
          const remCoils = Math.max(0, oldCoils - usedCoils);

          if (rem > 0.05) {
            if (keepRemainderInSource && remCoils > 0) {
              updatedCoilCartons = updatedCoilCartons.map((c) =>
                c.id === id ? { ...c, coilsCount: remCoils, weightKg: rem } : c
              );
            } else {
              updatedCoilCartons = updatedCoilCartons.filter((c) => c.id !== id);
              updatedLoose.push({
                id: `los-cons-${Date.now()}`,
                code: `LSE-${target.cartonCode}`,
                brand: target.brand,
                thickness: target.thickness,
                diameter: target.diameter,
                weightKg: rem,
                purchaser: target.purchaser,
                buyPricePerKg: target.buyPricePerKg,
                description: `باقیمانده کارتن کلاف ${target.cartonCode} پس از مصرف کارخانه (${itemData.purpose})`,
                originType: 'opened_coil_carton',
                entryDate: getPersianDateString(),
                notes: `برداشت ${deductW} کیلوگرم جهت مصرفی واته`,
              });
            }
          } else {
            updatedCoilCartons = updatedCoilCartons.filter((c) => c.id !== id);
          }
        }
      } else if (category === 'coil') {
        const target = updatedCoils.find((c) => c.id === id);
        if (target) {
          const rem = Math.max(0, Math.round((target.weightKg - deductW) * 100) / 100);
          updatedCoils = updatedCoils.filter((c) => c.id !== id);
          if (rem > 0.05) {
            updatedLoose.push({
              id: `los-cons-${Date.now()}`,
              code: `LSE-COIL-${target.code}`,
              brand: target.brand,
              thickness: target.thickness,
              diameter: target.diameter,
              weightKg: rem,
              purchaser: target.purchaser,
              buyPricePerKg: target.buyPricePerKg,
              description: `باقیمانده کلاف ${target.code} پس از مصرف کارخانه (${itemData.purpose})`,
              originType: 'opened_coil',
              entryDate: getPersianDateString(),
              notes: `برداشت ${deductW} کیلوگرم جهت مصرفی واته`,
            });
          }
        }
      } else if (category === 'branch') {
        const target = updatedBranches.find((b) => b.id === id);
        if (target) {
          const rem = Math.max(0, Math.round((target.totalWeightKg - deductW) * 100) / 100);
          const oldCount = target.count || 1;
          const avgPerBranch = target.totalWeightKg / oldCount;
          const usedCount = Math.max(1, Math.round(deductW / (avgPerBranch || 1)));
          const remCount = Math.max(0, oldCount - usedCount);

          if (rem > 0.05) {
            if (keepRemainderInSource && remCount > 0) {
              updatedBranches = updatedBranches.map((b) =>
                b.id === id ? { ...b, count: remCount, totalWeightKg: rem } : b
              );
            } else {
              updatedBranches = updatedBranches.filter((b) => b.id !== id);
              updatedLoose.unshift({
                id: `los-cons-${Date.now()}`,
                code: `LSE-BRN-${target.code}`,
                brand: target.brand,
                thickness: target.thickness,
                diameter: target.diameter,
                weightKg: rem,
                branchCount: remCount > 0 ? remCount : undefined,
                branchLengthMeters: target.lengthMeters,
                purchaser: target.purchaser,
                buyPricePerKg: target.buyPricePerKg,
                description: `باقیمانده بندیل شاخه ${target.code} (${remCount} شاخه) پس از مصرف کارخانه (${itemData.purpose})`,
                originType: 'opened_branch',
                entryDate: getPersianDateString(),
                notes: `برداشت ${deductW} کیلوگرم جهت مصرفی واته`,
              });
            }
          } else {
            updatedBranches = updatedBranches.filter((b) => b.id !== id);
          }
        }
      } else if (category === 'pallet') {
        const pallet = updatedPallets.find((p) => p.id === id);
        if (pallet) {
          updatedPallets = updatedPallets.filter((p) => p.id !== id);
          if (subItemId) {
            const targetReel = pallet.reels.find((r) => r.id === subItemId);
            const otherReels = pallet.reels.filter((r) => r.id !== subItemId);
            otherReels.forEach((r, idx) => {
              updatedReels.push({
                id: `srel-cons-${Date.now()}-${idx}`,
                reelCode: r.serialNo,
                brand: pallet.brand,
                thickness: pallet.thickness,
                diameter: pallet.diameter,
                weightKg: r.weightKg,
                originPalletCode: pallet.palletCode,
                entryDate: getPersianDateString(),
                location: pallet.location,
                purchaser: pallet.purchaser,
                buyPricePerKg: pallet.buyPricePerKg,
                notes: `باقیمانده از پالت ${pallet.palletCode} پس از برداشت مصرفی واته`,
              });
            });
            if (targetReel) {
              const rem = Math.max(0, Math.round((targetReel.weightKg - deductW) * 100) / 100);
              if (rem > 0.05) {
                updatedLoose.push({
                  id: `los-cons-${Date.now()}`,
                  code: `LSE-${targetReel.serialNo}`,
                  brand: pallet.brand,
                  thickness: pallet.thickness,
                  diameter: pallet.diameter,
                  weightKg: rem,
                  purchaser: pallet.purchaser,
                  buyPricePerKg: pallet.buyPricePerKg,
                  description: `باقیمانده قرقره ${targetReel.serialNo} (پالت ${pallet.palletCode}) پس از مصرف کارخانه`,
                  originType: 'opened_reel',
                  entryDate: getPersianDateString(),
                  notes: `برداشت ${deductW} کیلوگرم جهت مصرفی واته`,
                });
              }
            }
          } else {
            const totalW = pallet.reels.reduce((s, r) => s + r.weightKg, 0);
            const rem = Math.max(0, Math.round((totalW - deductW) * 100) / 100);
            if (rem > 0.05) {
              updatedLoose.push({
                id: `los-cons-${Date.now()}`,
                code: `LSE-${pallet.palletCode}`,
                brand: pallet.brand,
                thickness: pallet.thickness,
                diameter: pallet.diameter,
                weightKg: rem,
                purchaser: pallet.purchaser,
                buyPricePerKg: pallet.buyPricePerKg,
                description: `باقیمانده پالت ${pallet.palletCode} پس از مصرف کارخانه`,
                originType: 'opened_reel',
                entryDate: getPersianDateString(),
              });
            }
          }
        }
      } else if (category === 'coil_pallet') {
        const cp = updatedCoilPallets.find((p) => p.id === id);
        if (cp) {
          updatedCoilPallets = updatedCoilPallets.filter((p) => p.id !== id);
          if (subItemId) {
            const targetCarton = cp.cartons.find((c) => c.id === subItemId);
            const otherCartons = cp.cartons.filter((c) => c.id !== subItemId);
            otherCartons.forEach((c, idx) => {
              updatedCoilCartons.push({
                id: `ccrt-cons-${Date.now()}-${idx}`,
                cartonCode: c.serialNo,
                brand: cp.brand,
                thickness: cp.thickness,
                diameter: cp.diameter,
                coilLengthMeters: c.coilLengthMeters || cp.coilLengthMeters,
                coilsCount: c.coilsCount || cp.coilsPerCarton,
                weightKg: c.weightKg,
                originPalletCode: cp.palletCode,
                entryDate: getPersianDateString(),
                location: cp.location,
                purchaser: cp.purchaser,
                buyPricePerKg: cp.buyPricePerKg,
                notes: `باقیمانده از پالت کلاف ${cp.palletCode} پس از برداشت مصرفی واته`,
              });
            });
            if (targetCarton) {
              const rem = Math.max(0, Math.round((targetCarton.weightKg - deductW) * 100) / 100);
              if (rem > 0.05) {
                updatedLoose.push({
                  id: `los-cons-${Date.now()}`,
                  code: `LSE-${targetCarton.serialNo}`,
                  brand: cp.brand,
                  thickness: cp.thickness,
                  diameter: cp.diameter,
                  weightKg: rem,
                  purchaser: cp.purchaser,
                  buyPricePerKg: cp.buyPricePerKg,
                  description: `باقیمانده کارتن کلاف ${targetCarton.serialNo} (پالت ${cp.palletCode}) پس از مصرف کارخانه`,
                  originType: 'opened_coil_carton',
                  entryDate: getPersianDateString(),
                  notes: `برداشت ${deductW} کیلوگرم جهت مصرفی واته`,
                });
              }
            }
          } else {
            const totalW = cp.cartons.reduce((s, c) => s + c.weightKg, 0);
            const rem = Math.max(0, Math.round((totalW - deductW) * 100) / 100);
            if (rem > 0.05) {
              updatedLoose.push({
                id: `los-cons-${Date.now()}`,
                code: `LSE-${cp.palletCode}`,
                brand: cp.brand,
                thickness: cp.thickness,
                diameter: cp.diameter,
                weightKg: rem,
                purchaser: cp.purchaser,
                buyPricePerKg: cp.buyPricePerKg,
                description: `باقیمانده پالت کلاف ${cp.palletCode} پس از مصرف کارخانه`,
                originType: 'opened_coil_carton',
                entryDate: getPersianDateString(),
              });
            }
          }
        }
      }
    }

    const newConsumable: ConsumableItem = {
      id: `cons-${Date.now()}`,
      code: `CONS-${Math.floor(1000 + Math.random() * 9000)}`,
      brand: itemData.brand,
      thickness: itemData.thickness,
      diameter: itemData.diameter,
      weightKg: deductW,
      purpose: itemData.purpose || 'تولید دستگاه در کارخانه',
      sourceCategory: itemData.sourceCategory,
      sourceCode: itemData.sourceCode,
      date: getPersianDateString(),
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      notes: itemData.notes,
    };

    const newTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'exit',
      title: `مصرفی واته: ${newConsumable.purpose} — سایز ${fmtSizeShort(itemData.thickness, itemData.diameter)}`,
      category: itemData.sourceItem?.category || 'loose',
      itemsCount: 1,
      totalWeightKg: deductW,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(itemData.brand, itemData.thickness, itemData.diameter)} | وزن مصرفی: ${deductW} کیلوگرم | منبع: ${itemData.sourceCategory} (${itemData.sourceCode})${itemData.notes ? ` | ${itemData.notes}` : ''}`,
    };

    const nextState = {
      ...state,
      pallets: updatedPallets,
      reels: updatedReels,
      coilPallets: updatedCoilPallets,
      coilCartons: updatedCoilCartons,
      coils: updatedCoils,
      branches: updatedBranches,
      loose: updatedLoose,
      consumables: [newConsumable, ...(state.consumables || [])],
      transactions: [newTx, ...state.transactions],
    };

    updatePresentState(nextState);
    showToast(
      `مصرف کارخانه (${deductW} کیلوگرم) ثبت${itemData.sourceItem ? ' و از موجودی انبار کسر' : ''} شد.`,
      'success'
    );
  };

  const deleteConsumable = (consumableId: string) => {
    const target = (state.consumables || []).find((c) => c.id === consumableId);
    if (!target) return;

    const delTx: Transaction = {
      id: `trx-${Date.now()}`,
      type: 'entry',
      title: `حذف مصرفی واته: ${target.purpose} — سایز ${fmtSizeShort(target.thickness, target.diameter)}`,
      category: 'loose',
      itemsCount: 1,
      totalWeightKg: target.weightKg,
      registeredBy: currentUser ? currentUser.fullName : 'مدیر سیستم',
      userRole: currentUser ? (currentUser.role === 'manager' ? 'مدیر' : 'ادمین انبار') : 'مدیر',
      timestamp: getPersianDateTimeString(),
      details: `${fmtSpec(target.brand, target.thickness, target.diameter)} | وزن: ${target.weightKg} کیلوگرم | منبع: ${target.sourceCategory} (${target.sourceCode})`,
    };

    updatePresentState({
      ...state,
      consumables: (state.consumables || []).filter((c) => c.id !== consumableId),
      transactions: [delTx, ...state.transactions],
    });

    showToast(`رکورد مصرفی «${target.purpose}» حذف شد.`, 'info');
  };

  const clearAllData = () => {
    const clearedState: InventoryState = {
      ...state,
      pallets: [],
      reels: [],
      coilPallets: [],
      coilCartons: [],
      coils: [],
      branches: [],
      loose: [],
      consignments: [],
      consumables: [],
      transactions: [],
      invoices: [],
      balanceAdjustments: [],
      cheques: [],
      warehouseProfile: {
        ...state.warehouseProfile,
        partnerInfo: {
          ...(state.warehouseProfile.partnerInfo || {
            partner1Name: 'شریک اول (مدیر ۱)',
            partner2Name: 'شریک دوم (مدیر ۲)',
            partner1SharePercent: 50,
            partner2SharePercent: 50,
          }),
          partner1Account: { initialCash: 0, initialCopperKg: 0, lastUpdated: getPersianDateString() },
          partner2Account: { initialCash: 0, initialCopperKg: 0, lastUpdated: getPersianDateString() },
          sharedAccount: { initialCash: 0, initialCopperKg: 0, lastUpdated: getPersianDateString() },
        },
      },
    };

    updatePresentState(clearedState);
    setSelectedItems([]);

    showToast('کلیه داده‌های انبار، فاکتورها، چک‌ها و تراکنش‌ها پاکسازی گردید.', 'info');
  };

  return (
    <InventoryContext.Provider
      value={{
        state,
        currentUser,
        canUndo,
        canRedo,
        isCloudConnected,
        isCloudSyncing,
        isOperationLoading,
        lastActionDescription,
        lastCloudSyncTime,
        cloudSyncError,
        syncNowWithCloud,
        reloadFromCloud,
        undo,
        redo,
        login,
        logout,
        verifyCurrentUserPassword,
        changePassword,
        updateUserPassword,
        unpackPallet,
        unpackCoilPallet,
        unpackReelToLoose,
        unpackCoilCartonToLoose,
        unpackCoilToLoose,
        unpackBranchToLoose,
        deductFromLooseItem,
        deductFromReelAndMoveToLoose,
        deductFromCoilCartonAndMoveToLoose,
        deductFromCoilAndMoveToLoose,
        deductFromBranchAndMoveToLoose,
        addStockEntry,
        processStockExitInvoice,
        clearCheque,
        updateChequeStatus,
        deleteCheque,
        cancelInvoiceAndReturnToStock,
        confirmOfficialExitInvoice,
        transferToConsignment,
        returnFromConsignment,
        convertConsignmentToSale,
        updatePartnerInfo,
        adjustPartnerBalance,
        addUser,
        updateUser,
        deleteUser,
        updateWarehouseProfile,
        addBrand,
        deleteBrand,
        deleteInventoryItem,
        deleteInvoice,
        deleteTransaction,
        deleteConsignment,
        clearAllData,
        recordConsumableConsumption,
        deleteConsumable,
        selectedItems,
        toggleSelectItem,
        clearSelectedItems,
        showToast,
      }}
    >
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      {children}
    </InventoryContext.Provider>
  );
};

export const useInventory = () => {
  const context = useContext(InventoryContext);
  if (!context) {
    throw new Error('useInventory must be used within an InventoryProvider');
  }
  return context;
};
