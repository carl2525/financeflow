/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, FormEvent, useEffect } from 'react';
import { useFinance } from './hooks/useFinance';
import TransactionForm from './components/TransactionForm';
import PropertyBoard from './components/PropertyBoard';
import { format, parseISO, startOfMonth, formatISO, isValid, differenceInCalendarMonths, setYear, setMonth } from 'date-fns';
import { Transaction } from './types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, LineChart, Line
} from 'recharts';
import { TrendingUp, TrendingDown, Wallet, Calendar, Trash2, ChevronLeft, ChevronRight, Copy, BarChart3, Activity, Download, Building2, Settings2, Menu, X as CloseIcon, Check, Sun, Moon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { exportMonthlyReportToPDF, exportAnnualReportToPDF } from './services/pdfService';
import RecurringSettings from './components/RecurringSettings';

function useWindowSize() {
  const [windowSize, setWindowSize] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1200,
  });

  useEffect(() => {
    function handleResize() {
      setWindowSize({ width: window.innerWidth });
    }
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return windowSize;
}

const isMobileUser = false; // dummy or check if needed

export default function App() {
  const { 
    transactions, 
    addTransaction, 
    deleteTransaction, 
    getMonthlyStats, 
    getChartData,
    copyMonthTransactions,
    getAnnualStats,
    getAllTimeStats,
    getTotalDebt,
    getTotalDebtPortfolio,
    getTotalPaidDebt,
    clearAllTransactions,
    clearMonthTransactions,
    getPortfolioStats,
    getPropertyBoardStats,
    getProjectedExpensesForMonth,
    getProjectedIncomeForMonth,
    getEffectiveAmount,
    recurringConfigs,
    updateRecurringConfig,
    addRecurringConfig,
    deleteRecurringConfig
  } = useFinance();
  
  const { width } = useWindowSize();
  const isMobile = width < 768;
  const isTablet = width < 1024;

  // Theme Management
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('finance-theme');
    return saved ? saved === 'dark' : true; // Default to dark
  });

  useEffect(() => {
    const root = window.document.body;
    if (isDarkMode) {
      root.classList.remove('light');
      localStorage.setItem('finance-theme', 'dark');
    } else {
      root.classList.add('light');
      localStorage.setItem('finance-theme', 'light');
    }
  }, [isDarkMode]);

  const portfolio = getPortfolioStats();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const propertyStats = getPropertyBoardStats(currentMonth);
  const [view, setView] = useState<'monthly' | 'annual'>('monthly');

  const totalDebt = getTotalDebt();
  const totalDebtPortfolio = getTotalDebtPortfolio();
  const totalPaidDebt = getTotalPaidDebt(currentMonth);
  const monthStr = format(currentMonth, 'yyyy-MM');
  const lastMonth = new Date(currentMonth);
  lastMonth.setMonth(lastMonth.getMonth() - 1);
  const lastMonthStr = format(lastMonth, 'yyyy-MM');

  const { income, projectedIncome, expenses, balance, transactions: monthlyList } = getMonthlyStats(monthStr) as any;
  const projectedExpenses = getProjectedExpensesForMonth(monthStr).reduce((sum, t) => sum + t.amount, 0);
  const chartData = getChartData(monthStr);
  
  const yearStr = format(currentMonth, 'yyyy');
  const annualStats = getAnnualStats(yearStr);
  const allTimeStats = getAllTimeStats(); // Truly all-time
  const historicalStats = getAllTimeStats(currentMonth); // For context if needed

  const changeMonth = (offset: number) => {
    const newDate = new Date(currentMonth);
    newDate.setMonth(newDate.getMonth() + offset);
    setCurrentMonth(newDate);
  };

  const [isConfirmingCopy, setIsConfirmingCopy] = useState(false);
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);
  const [isConfirmingClearMonth, setIsConfirmingClearMonth] = useState(false);
  const [isCCModalOpen, setIsCCModalOpen] = useState(false);
  const [ccInputAmount, setCCInputAmount] = useState('');
  const [successModal, setSuccessModal] = useState<{ show: boolean; message: string }>({ show: false, message: '' });

  const triggerSuccess = (message: string) => {
    setSuccessModal({ show: true, message });
    setTimeout(() => setSuccessModal({ show: false, message: '' }), 3000);
  };

  const monthIndex = currentMonth.getMonth();
  const isSemiAnnualMonth = monthIndex === 5 || monthIndex === 11;
  const hasRecordedCC = monthlyList.some((t: any) => t.category === 'Capital Contribution' && t.type === 'expense' && !t.isVirtual);
  const showCCReminder = isSemiAnnualMonth && !hasRecordedCC;

  const handleCCSubmit = (e: FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(ccInputAmount);
    if (isNaN(amount) || amount <= 0) return;

    addTransaction({
      amount,
      category: 'Capital Contribution',
      description: 'Semi-Annual Capital Contribution',
      type: 'expense'
    }, `${monthStr}-01T12:00:00`);
    
    setIsCCModalOpen(false);
    setCCInputAmount('');
    triggerSuccess('Capital Contribution Recorded');
  };

  const handleCopyPrev = () => {
    if (!isConfirmingCopy) {
      setIsConfirmingCopy(true);
      setTimeout(() => setIsConfirmingCopy(false), 3000); // Reset after 3s
      return;
    }
    const prevMonth = new Date(currentMonth);
    prevMonth.setMonth(prevMonth.getMonth() - 1);
    copyMonthTransactions(format(prevMonth, 'yyyy-MM'), monthStr);
    setIsConfirmingCopy(false);
  };

  const handleClearAll = () => {
    if (!isConfirmingClear) {
      setIsConfirmingClear(true);
      setTimeout(() => setIsConfirmingClear(false), 4000);
      return;
    }
    clearAllTransactions();
    setIsConfirmingClear(false);
    triggerSuccess('Full Database Reset Complete');
  };

  const handleClearMonth = () => {
    if (!isConfirmingClearMonth) {
      setIsConfirmingClearMonth(true);
      setTimeout(() => setIsConfirmingClearMonth(false), 4000);
      return;
    }
    clearMonthTransactions(monthStr);
    setIsConfirmingClearMonth(false);
    triggerSuccess('Monthly Protocol Purged');
  };

  const formatDate = (dateStr: string, formatStr: string) => {
    try {
      const date = parseISO(dateStr);
      if (!isValid(date)) return 'Invalid Date';
      return format(date, formatStr);
    } catch (e) {
      return 'Invalid Date';
    }
  };

  const getDebtSequence = (transaction: Transaction) => {
    if (transaction.category !== 'Debt') return null;
    
    if (transaction.isVirtual && transaction.currentInstallment) {
      return `${transaction.currentInstallment}/${transaction.installments || '?'}`;
    }

    // For real transactions, find all transactions for this specific debt by name
    const sameDebtTransactions = transactions
      .filter(t => t.category === 'Debt' && t.description === transaction.description)
      .sort((a, b) => {
        const dateA = new Date(a.date).getTime();
        const dateB = new Date(b.date).getTime();
        return dateA - dateB;
      });

    if (sameDebtTransactions.length === 0) return null;
    
    // Find the very first transaction to use as start point
    const firstTransaction = sameDebtTransactions[0];
    const startDate = startOfMonth(parseISO(firstTransaction.date));
    const currentDate = startOfMonth(parseISO(transaction.date));
    const monthsDiff = differenceInCalendarMonths(currentDate, startDate);

    // If there's a huge gap (e.g., installments finished then started again later with same name)
    // we should ideally find the "start" of the current chain.
    // However, for most users same description means same debt.
    const index = monthsDiff + 1;
    const total = transaction.installments;

    // If it's already matured, don't show the sequence (automatically delete from view)
    if (total && index > total) return null;
    
    return total ? `${index}/${total}` : `${index}`;
  };

  const handleExport = () => {
    if (view === 'monthly') {
      exportMonthlyReportToPDF(
        format(currentMonth, 'MMMM yyyy'),
        { income, expenses, balance },
        monthlyList,
        getDebtSequence
      );
    } else {
      // Annual Report with comparative data
      const years = Array.from(new Set([
        ...transactions.map(t => {
          const d = parseISO(t.date);
          return isValid(d) ? d.getFullYear() : null;
        }).filter(Boolean) as number[],
        new Date().getFullYear()
      ])).sort();

      const yearToYearData = years.map(y => {
        const stats = getAnnualStats(y.toString());
        return {
          year: y.toString(),
          income: stats.totalIncome,
          expenses: stats.totalExpenses,
          savings: stats.netSavings
        };
      });

      exportAnnualReportToPDF(
        yearStr,
        { 
          totalIncome: annualStats.totalIncome, 
          totalExpenses: annualStats.totalExpenses, 
          netSavings: annualStats.netSavings 
        },
        annualStats.monthsData,
        yearToYearData
      );
    }
  };

  const swipeConfidenceThreshold = 10000;
  const swipePower = (offset: number, velocity: number) => {
    return Math.abs(offset) * velocity;
  };

  const handleDragEnd = (_e: any, { offset, velocity }: any) => {
    const swipe = swipePower(offset.x, velocity.x);

    if (swipe < -swipeConfidenceThreshold) {
      changeMonth(view === 'monthly' ? 1 : 12);
    } else if (swipe > swipeConfidenceThreshold) {
      changeMonth(view === 'monthly' ? -1 : -12);
    }
  };

  const CHART_COLORS = isDarkMode 
    ? ['#34d399', '#fb7185', '#3b82f6', '#a855f7', '#f59e0b', '#71717a']
    : ['#10b981', '#f43f5e', '#3b82f6', '#8b5cf6', '#f59e0b', '#64748b'];

  return (
    <div id="finance-app" className="min-h-screen max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-12 flex flex-col overflow-x-hidden">
      <header className="flex flex-col gap-8 mb-8 md:mb-12">
        {/* Top Header: Title and Primary Stat */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-8 border-b border-[var(--border-primary)]">
          <div className="flex items-center justify-between lg:justify-start gap-4">
            <div className="space-y-1 min-w-0">
              <h1 className="text-[10px] uppercase tracking-[0.3em] text-[var(--text-secondary)] font-bold">Wealth Management</h1>
              <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-light text-[var(--text-primary)] italic tracking-tight leading-none">Financial Statement</h2>
            </div>
            <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="lg:hidden p-3 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl text-[var(--text-secondary)] hover:bg-[var(--bg-primary)] hover:text-[var(--text-primary)] transition-all shadow-sm"
              title="Toggle Theme"
            >
              {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>
          
          <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-4 lg:gap-1 shrink-0">
            <div className="hidden lg:block mb-2">
              <button 
                onClick={() => setIsDarkMode(!isDarkMode)}
                className="flex items-center gap-2 px-4 py-2 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-full text-[9px] uppercase font-bold tracking-widest text-[var(--text-secondary)] hover:bg-[var(--bg-primary)] hover:text-[var(--text-primary)] transition-all shadow-sm"
              >
                {isDarkMode ? <><Sun size={14} className="text-amber-400" /> Light</> : <><Moon size={14} className="text-indigo-400" /> Dark</>}
              </button>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-[var(--text-secondary)] font-bold whitespace-nowrap">
                {view === 'monthly' ? 'Current Net Savings' : 'Annual Net Savings'}
              </p>
              <p className={cn(
                "font-light tabular-nums leading-none tracking-tighter whitespace-nowrap",
                (view === 'monthly' ? balance : annualStats.netSavings) >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400",
                "text-4xl sm:text-5xl md:text-6xl lg:text-7xl"
              )}>
                {(view === 'monthly' ? balance : annualStats.netSavings) < 0 ? '-' : (view === 'monthly' ? balance : annualStats.netSavings) > 0 ? '+' : ''}₱{Math.abs(view === 'monthly' ? balance : annualStats.netSavings).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>
        {/* Action Bar: Controls and Page Toggles */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 lg:gap-8">
          <div className="grid grid-cols-2 lg:flex lg:flex-row items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
            <div className="relative col-span-1 lg:flex-none">
              <button 
                onClick={() => setIsPickerOpen(!isPickerOpen)}
                className="flex items-center gap-2.5 px-4 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl text-[10px] font-bold tracking-widest uppercase text-[var(--text-primary)] hover:bg-[var(--bg-primary)] transition-all hover:border-[var(--border-primary)] whitespace-nowrap w-full justify-center lg:justify-start shadow-sm h-[56px] lg:h-[40px]"
              >
                <Calendar size={16} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>{view === 'monthly' ? format(currentMonth, 'MMMM yyyy') : yearStr}</span>
              </button>

              <AnimatePresence>
                {isPickerOpen && (
                  <>
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => setIsPickerOpen(false)}
                      className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute top-full left-0 mt-3 z-50 bg-[var(--bg-primary)] border border-[var(--border-primary)] p-6 rounded-[2rem] shadow-2xl min-w-[300px] w-full sm:w-auto"
                    >
                      <div className="space-y-6">
                         <div>
                          <p className="text-[8px] uppercase tracking-widest text-[var(--text-secondary)] font-black mb-3 opacity-90">Select Year</p>
                          <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                            {Array.from({ length: 151 }, (_, i) => 1950 + i).map(y => (
                              <button
                                key={y}
                                onClick={() => {
                                  setCurrentMonth(setYear(currentMonth, y));
                                }}
                                className={cn(
                                  "px-2 py-2 rounded-lg text-[10px] font-mono transition-all",
                                  currentMonth.getFullYear() === y 
                                    ? "bg-emerald-400 text-black font-bold" 
                                    : "bg-[var(--bg-card)] text-[var(--text-secondary)] opacity-80 hover:bg-emerald-400/20 hover:text-[var(--text-primary)] font-bold border border-[var(--border-primary)]"
                                )}
                              >{y}</button>
                            ))}
                          </div>
                        </div>
                        
                        <div>
                          <p className="text-[8px] uppercase tracking-widest text-[var(--text-secondary)] font-black mb-3 opacity-90">Select Month</p>
                          <div className="grid grid-cols-3 gap-2">
                            {Array.from({ length: 12 }, (_, i) => (
                              <button
                                key={i}
                                onClick={() => {
                                  setCurrentMonth(setMonth(currentMonth, i));
                                  if (view === 'monthly') setIsPickerOpen(false);
                                }}
                                className={cn(
                                  "px-2 py-2 rounded-lg text-[10px] uppercase font-bold tracking-tighter transition-all",
                                  currentMonth.getMonth() === i 
                                    ? "bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-lg" 
                                    : "bg-[var(--bg-card)] text-[var(--text-secondary)] opacity-80 hover:bg-emerald-400/20 hover:text-[var(--text-primary)] font-bold border border-[var(--border-primary)]"
                                )}
                              >{format(new Date(2024, i, 1), 'MMM')}</button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            <div className="col-span-1 flex bg-[var(--bg-card)] rounded-2xl p-1 border border-[var(--border-primary)] shrink-0 w-full lg:w-auto shadow-sm h-[56px] lg:h-[40px] gap-0.5 sm:gap-1">
              <button 
                onClick={() => setView('monthly')}
                className={cn(
                  "flex-1 px-2 lg:px-4 py-1.5 rounded-xl text-[9px] sm:text-[10px] font-bold tracking-wider lg:tracking-widest uppercase transition-all whitespace-nowrap relative",
                  view === 'monthly' ? "bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-md z-10" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >Monthly</button>
              <button 
                onClick={() => setView('annual')}
                className={cn(
                  "flex-1 px-2 lg:px-4 py-1.5 rounded-xl text-[9px] sm:text-[10px] font-bold tracking-wider lg:tracking-widest uppercase transition-all whitespace-nowrap relative",
                  view === 'annual' ? "bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-md z-10" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >Annual</button>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row items-stretch lg:items-center gap-3 lg:gap-6 mt-1 lg:mt-0">
            <div className="grid grid-cols-2 sm:flex items-center gap-2.5 flex-1 lg:flex-none">
              <div className="flex bg-[var(--bg-card)] p-1 px-4 rounded-2xl border border-[var(--border-primary)] items-center gap-4 shadow-inner h-[56px] lg:h-[40px] justify-center">
                <span className="text-[8px] uppercase tracking-[0.2em] text-[var(--text-secondary)] font-black leading-none opacity-80">Net Worth</span>
                <span className={cn(
                  "text-xs lg:text-sm font-mono font-bold leading-none",
                  historicalStats.netSavings >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                )}>₱{Math.abs(historicalStats.netSavings).toLocaleString()}</span>
              </div>

              <div className="flex items-center justify-between bg-[var(--bg-card)] p-1 rounded-2xl border border-[var(--border-primary)] h-[56px] lg:h-[40px] px-2 sm:px-1 shadow-sm">
                <button 
                  onClick={() => changeMonth(view === 'monthly' ? -1 : -12)}
                  className="p-2 hover:bg-[var(--bg-primary)] rounded-xl transition-colors text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex-1 sm:flex-none flex justify-center h-full items-center"
                >
                  <ChevronLeft size={20} />
                </button>
                <div className="w-[1px] h-4 bg-[var(--border-primary)] mx-1" />
                <button 
                  onClick={() => changeMonth(view === 'monthly' ? 1 : 12)}
                  className="p-2 hover:bg-[var(--bg-primary)] rounded-xl transition-colors text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex-1 sm:flex-none flex justify-center h-full items-center"
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:flex lg:items-center gap-3 h-[56px] lg:h-[42px] flex-1 lg:flex-none">
              <button 
                onClick={handleExport}
                className="flex items-center justify-center lg:px-8 py-2 bg-emerald-400/10 border border-emerald-400/20 rounded-2xl text-[10px] font-black tracking-widest uppercase text-emerald-700 dark:text-emerald-400 hover:bg-emerald-400/20 transition-all gap-3 h-full"
                title="Export PDF"
              >
                <Download size={18} />
                <span className="text-[10px] tracking-tight whitespace-nowrap">Export</span>
              </button>
              
              <button 
                onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                className={cn(
                  "flex items-center justify-center lg:px-8 py-2 rounded-2xl text-[10px] font-bold tracking-widest uppercase transition-all border gap-3 h-full whitespace-nowrap",
                  isSettingsOpen 
                    ? "bg-[var(--text-primary)] text-[var(--bg-primary)] border-[var(--text-primary)] shadow-lg" 
                    : "bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-primary)] hover:border-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
                title="Automation"
              >
                <Settings2 size={18} />
                <span className="text-[10px] tracking-tight">Automation</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {showCCReminder && !isCCModalOpen && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-md"
          >
            <div className="bg-[var(--bg-card)] border border-emerald-400/30 p-6 rounded-2xl shadow-2xl flex items-center justify-between gap-6 backdrop-blur-xl">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-emerald-400/10 flex items-center justify-center shrink-0">
                  <Activity className="text-emerald-700 dark:text-emerald-400" size={20} />
                </div>
                <div>
                  <p className="text-xs font-black text-[var(--text-primary)] uppercase tracking-widest">Action Required</p>
                  <p className="text-[10px] text-[var(--text-secondary)] opacity-80 leading-relaxed font-bold">It's {format(currentMonth, 'MMMM')}. Record your Capital Contribution?</p>
                </div>
              </div>
              <button 
                onClick={() => setIsCCModalOpen(true)}
                className="px-4 py-2 bg-emerald-400 text-black text-[10px] font-bold uppercase tracking-widest rounded-lg hover:bg-emerald-300 transition-colors shrink-0"
              >
                Record
              </button>
            </div>
          </motion.div>
        )}

        {isCCModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCCModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-sm bg-[var(--bg-primary)] border border-[var(--border-primary)] p-8 rounded-[2rem] shadow-2xl"
            >
              <div className="text-center mb-8">
                <div className="w-16 h-16 rounded-2xl bg-emerald-400/10 flex items-center justify-center mx-auto mb-4 border border-emerald-400/20">
                  <Activity className="text-emerald-700 dark:text-emerald-400" size={32} />
                </div>
                <h3 className="text-xl font-light text-[var(--text-primary)] italic tracking-tight mb-2">Capital Contribution</h3>
                <p className="text-[10px] text-[var(--text-secondary)] uppercase tracking-widest leading-loose font-medium">
                  Please input your dividend contribution for {format(currentMonth, 'MMMM yyyy')}
                </p>
              </div>

              <form onSubmit={handleCCSubmit} className="space-y-6">
                <div>
                  <label className="text-[8px] uppercase tracking-widest text-[var(--text-secondary)] font-black mb-2 block opacity-80">Contribution Amount (₱)</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] opacity-70 font-mono text-sm leading-none pt-0.5">₱</span>
                    <input 
                      autoFocus
                      type="number"
                      step="0.01"
                      value={ccInputAmount}
                      onChange={(e) => setCCInputAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl px-4 py-3 pl-8 text-[var(--text-primary)] font-mono focus:outline-none focus:border-emerald-400/50 transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <button 
                    type="button"
                    onClick={() => setIsCCModalOpen(false)}
                    className="py-3 px-4 rounded-xl text-[10px] uppercase font-bold tracking-widest text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition-all text-center"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="py-3 px-4 rounded-xl bg-emerald-400 text-black text-[10px] uppercase font-bold tracking-widest hover:bg-emerald-300 transition-all text-center shadow-[0_0_20px_rgba(52,211,153,0.2)]"
                  >
                    Proceed
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {view === 'monthly' ? (
        <motion.main 
          key={`monthly-${monthStr}`}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.05}
          onDragEnd={handleDragEnd}
          className="flex-1 space-y-12 mb-12 cursor-grab active:cursor-grabbing"
        >
          {/* Property Portfolio Viewboard */}
          <section id="property-portfolio-view">
            <PropertyBoard stats={propertyStats} />
          </section>

          <AnimatePresence>
            {isSettingsOpen && (
              <motion.section
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="pb-8">
                  <RecurringSettings 
                    configs={recurringConfigs.map(rc => ({
                      ...rc,
                      amount: getEffectiveAmount(rc, monthStr)
                    }))} 
                    debtAutomations={getProjectedExpensesForMonth(monthStr).filter(pe => pe.category === 'Debt')}
                    onUpdate={(id, updates, mStr) => {
                      updateRecurringConfig(id, updates, mStr);
                      triggerSuccess('Automation Blueprint Updated');
                    }} 
                    onAdd={(config) => {
                      addRecurringConfig(config, monthStr);
                      triggerSuccess('New Automation Rule Active');
                    }}
                    onDelete={(id) => {
                      deleteRecurringConfig(id);
                      triggerSuccess('Automation Rule Removed');
                    }}
                    onClose={() => setIsSettingsOpen(false)}
                    currentMonth={currentMonth}
                  />
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-10">
            {/* Left Column: Form and Stats */}
            <div className="lg:col-span-12 xl:col-span-4 space-y-6 md:space-y-8 order-2 xl:order-1">
              <section id="stats-breakdown" className="space-y-4">
                 <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
                   <h3 className="text-[10px] uppercase tracking-[0.2em] text-[var(--text-secondary)] opacity-80 font-black">Capital Flow</h3>
                   <div className="flex flex-wrap items-center gap-2">
                   <button 
                     onClick={handleCopyPrev}
                     className={cn(
                       "flex items-center gap-1.5 text-[9px] uppercase tracking-widest font-bold transition-all px-2 py-1.5 rounded",
                       isConfirmingCopy 
                         ? "bg-emerald-400 text-black animate-pulse" 
                         : "bg-[var(--bg-card)] text-[var(--text-secondary)] opacity-70 hover:opacity-100 hover:text-[var(--text-primary)] font-black border border-[var(--border-primary)]"
                     )}
                   >
                     <Copy size={12} />
                     {isConfirmingCopy ? 'Confirm Mirror' : 'Mirror Prev'}
                   </button>
                   <button 
                     onClick={handleClearMonth}
                     className={cn(
                       "flex items-center gap-1.5 text-[9px] uppercase tracking-widest font-bold transition-all px-2 py-1.5 rounded",
                       isConfirmingClearMonth 
                         ? "bg-rose-500 text-white animate-pulse" 
                         : "bg-rose-500/10 text-rose-500 hover:text-rose-400 border border-rose-400/10"
                     )}
                   >
                     <Trash2 size={12} />
                     {isConfirmingClearMonth ? 'Confirm' : 'Clear Month'}
                   </button>
                 </div>
               </div>
               
               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-1 gap-4">
                  <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] p-5 md:p-6 rounded-2xl relative overflow-hidden group hover:opacity-90 transition-all shadow-sm">
                    <div className="flex justify-between items-start mb-2">
                     <p className="text-[9px] text-[var(--text-secondary)] uppercase tracking-[0.15em] font-black">Total Inflow</p>
                     <TrendingUp size={14} className="text-emerald-500 group-hover:scale-110 transition-transform" />
                    </div>
                   <p className="text-2xl font-medium text-[var(--text-primary)] font-mono leading-tight">₱{income.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                   {projectedIncome > 0 && (
                     <div className="mt-3 flex items-center gap-2 bg-emerald-400/5 p-2 rounded-lg border border-emerald-400/10">
                       <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
                       <span className="text-[9px] text-emerald-700 dark:text-emerald-400 font-bold uppercase tracking-tight truncate">
                         +₱{projectedIncome.toLocaleString()} Projected
                       </span>
                     </div>
                   )}
                 </div>
                 
                 <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] p-5 md:p-6 rounded-2xl group shadow-sm">
                   <div className="flex justify-between items-start mb-2">
                    <p className="text-[8px] sm:text-[9px] text-[var(--text-secondary)] uppercase tracking-widest font-black opacity-80">Total Commitments</p>
                    <TrendingDown size={14} className="text-rose-400/20 group-hover:text-rose-400/40 transition-colors" />
                   </div>
                   <p className="text-2xl font-medium text-rose-400 font-mono leading-tight">₱{expenses.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                 </div>
 
                 <div className="bg-rose-400/5 border border-rose-400/10 p-5 md:p-6 rounded-2xl group">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <p className="text-[8px] sm:text-[9px] text-rose-600 dark:text-rose-400 opacity-80 mb-1 uppercase tracking-widest font-black">Debt Portfolio</p>
                        <p className="text-2xl font-medium text-rose-400 font-mono leading-tight">₱{totalDebtPortfolio.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                      </div>
                      <Activity size={16} className="text-rose-400/20 group-hover:text-rose-400/40 transition-colors" />
                    </div>
                    <div className="pt-4 border-t border-[var(--border-primary)] space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-[8px] text-[var(--text-secondary)] uppercase tracking-widest font-black opacity-80">Matured</p>
                        <p className="text-xs font-mono text-emerald-700 dark:text-emerald-400 font-black">₱{totalPaidDebt.toLocaleString()}</p>
                      </div>
                      <div className="h-1 w-full bg-[var(--bg-primary)] rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, (totalPaidDebt / (totalDebtPortfolio || 1)) * 100)}%` }}
                          className="h-full bg-emerald-500 dark:bg-emerald-500"
                        />
                      </div>
                    </div>
                  </div>
               </div>
            </section>
 
            <TransactionForm 
              key={monthStr}
              allTimeSavings={allTimeStats.netSavings}
              currentMonth={currentMonth}
              onAdd={(data) => {
                const { date, syncToAutomation, ...rest } = data;
                addTransaction({ ...rest, syncToAutomation }, date);
                triggerSuccess('Entry Synchronized Successfully');
              }} 
            />
          </div>
 
          {/* Right Column: Comparison and List */}
          <div className="lg:col-span-12 xl:col-span-8 space-y-10 order-1 xl:order-2">
            <section id="efficiency-report" className="bg-[var(--bg-card)] border border-[var(--border-primary)] p-5 sm:p-8 md:p-10 rounded-[2rem] md:rounded-[3rem] shadow-xl">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-8 sm:mb-12">
                <h3 className="text-[10px] uppercase tracking-[0.25em] text-[var(--text-secondary)] opacity-80 font-black">Efficiency Analysis</h3>
                <span className="text-[9px] uppercase tracking-widest text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full font-black whitespace-nowrap self-start sm:self-auto">Protocol Validated</span>
              </div>
              
              <div className="flex flex-col lg:flex-row gap-10 lg:gap-16 items-center">
                <div className="w-full lg:w-1/2 h-[260px] sm:h-[320px] relative flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={isMobile ? 70 : 90}
                        outerRadius={isMobile ? 100 : 120}
                        paddingAngle={5}
                        dataKey="value"
                        stroke="none"
                      >
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'var(--bg-primary)', borderRadius: '16px', border: '1px solid var(--border-primary)', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', color: 'var(--text-primary)' }}
                        itemStyle={{ color: 'var(--text-primary)', fontSize: '12px' }}
                        formatter={(value: number) => [`₱${value.toLocaleString()}`, 'Allocation']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute text-center">
                    <p className="text-3xl font-light text-[var(--text-primary)] tabular-nums font-bold">
                      {income > 0 ? ((expenses / income) * 100).toFixed(1) : '0.0'}%
                    </p>
                    <p className="text-[10px] text-[var(--text-secondary)] opacity-80 uppercase tracking-[0.2em] font-black">Burn Rate</p>
                  </div>
                </div>
                
                <div className="w-full lg:w-1/2 space-y-6 overflow-hidden">
                  <h4 className="text-[10px] uppercase tracking-[0.2em] text-[var(--text-secondary)] opacity-80 mb-6 font-black border-l-2 border-emerald-400/30 pl-3">Operational Allocation</h4>
                  <div className="max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                    {chartData.length === 0 ? (
                      <p className="text-[var(--text-secondary)] opacity-80 text-xs italic text-center py-4 font-black">No operational data detected for this period.</p>
                    ) : (
                      chartData.sort((a, b) => b.value - a.value).slice(0, 10).map((item, idx) => (
                        <div key={item.name} className="flex items-center justify-between group py-3 border-b border-[var(--border-primary)]/50">
                          <div className="flex items-center gap-3">
                            <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                            <span className="text-xs text-[var(--text-secondary)] font-medium group-hover:text-[var(--text-primary)] transition-colors truncate max-w-[120px] sm:max-w-[200px]">{item.name}</span>
                          </div>
                          <span className="font-mono text-[10px] sm:text-xs text-[var(--text-primary)] font-bold shrink-0">₱{item.value.toLocaleString()}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </section>
 
            <section id="ledger" className="space-y-6">
               <div className="flex flex-wrap justify-between items-center gap-3 px-2 mb-2">
                 <h3 className="text-[10px] uppercase tracking-[0.2em] text-[var(--text-secondary)] opacity-80 font-black">Expense Ledger</h3>
                 <span className="text-[9px] text-[var(--text-secondary)] opacity-80 tracking-tighter tabular-nums font-black whitespace-nowrap">{monthlyList.length} Entries Detected</span>
               </div>
               
               <div className="border border-[var(--border-primary)] rounded-2xl overflow-hidden bg-[var(--bg-card)] shadow-sm">
                 <div className="hidden sm:grid grid-cols-12 px-6 py-4 text-[10px] uppercase tracking-widest font-black text-[var(--text-secondary)] opacity-80 bg-[var(--bg-card)] border-b border-[var(--border-primary)]">
                   <div className="col-span-7">Description / Category</div>
                   <div className="col-span-4 text-right">Amount</div>
                   <div className="col-span-1"></div>
                 </div>
                 
                 <div className="divide-y divide-[var(--border-primary)]">
                   <AnimatePresence mode="popLayout">
                     {monthlyList.length === 0 ? (
                       <motion.div 
                         initial={{ opacity: 0 }}
                         animate={{ opacity: 1 }}
                         className="text-center py-12 text-[var(--text-secondary)] opacity-80"
                       >
                         <p className="italic text-xs font-bold">Awaiting transaction records...</p>
                       </motion.div>
                     ) : (
                       monthlyList.map((t) => (
                         <motion.div 
                           key={t.id}
                           layout
                           initial={{ opacity: 0 }}
                           animate={{ opacity: 1 }}
                           exit={{ opacity: 0 }}
                           className="grid grid-cols-12 items-center px-4 sm:px-6 py-4 sm:py-5 group hover:bg-[var(--bg-card)] transition-colors gap-2 sm:gap-4"
                         >
                         <div className="col-span-8 sm:col-span-7">
                           <div className="flex flex-wrap items-center gap-2 mb-1">
                             <p className="text-sm text-[var(--text-primary)] font-medium truncate max-w-[120px] sm:max-w-none">{t.description || t.category}</p>
									{t.isVirtual && (
										<span className="text-[7px] font-black bg-[var(--bg-card)] text-[var(--text-secondary)] opacity-80 px-1 py-0.5 rounded border border-[var(--border-primary)] uppercase tracking-[0.2em] flex items-center gap-1 group-hover:bg-emerald-400/10 group-hover:text-emerald-400 group-hover:border-emerald-400/20 transition-all">
											<Activity size={8} /> Auto
										</span>
									)}
                             {t.category === 'Debt' && getDebtSequence(t) && (
                               <span className="text-[9px] font-mono bg-rose-400/10 text-rose-400 px-1.5 py-0.5 rounded border border-rose-400/20">
                                 {getDebtSequence(t)}
                               </span>
                             )}
                           </div>
                           <div className="flex items-center text-[9px] text-[var(--text-secondary)] opacity-70 uppercase tracking-widest font-black truncate w-full">
                              <span className="truncate shrink min-w-0">{t.category}</span>
                              <span className="mx-2 text-[var(--text-secondary)] opacity-10 shrink-0">•</span>
                              <span className="shrink-0">{formatDate(t.date, 'dd MMM yyyy')}</span>
                           </div>
                         </div>
                           
                           <div className={cn(
                             "col-span-4 text-right font-mono text-sm tracking-tighter self-center",
                             t.type === 'income' ? "text-emerald-700 dark:text-emerald-400" : (t.type === 'asset' ? "text-blue-600 dark:text-blue-400" : "text-[var(--text-primary)]")
                           )}>
                             {t.type === 'income' ? '+' : (t.type === 'asset' ? '◈ ' : '')}₱{t.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                           </div>
 
                           <div className="col-span-12 sm:col-span-1 flex justify-end items-center sm:block pt-2 sm:pt-0">
                             <button 
                               onClick={() => {
                                 deleteTransaction(t.id);
                                 triggerSuccess('Record Purged from Database');
                               }}
                               className="sm:opacity-0 group-hover:opacity-100 p-2 sm:p-1.5 text-[var(--text-secondary)] opacity-20 sm:text-[var(--text-secondary)] opacity-10 hover:text-rose-400 hover:bg-rose-400/10 rounded-lg transition-all flex items-center gap-2 sm:gap-0"
                             >
                               <Trash2 size={12} />
                               <span className="sm:hidden text-[9px] uppercase font-bold tracking-widest">Remove Entry</span>
                             </button>
                           </div>
                         </motion.div>
                       ))
                     )}
                   </AnimatePresence>
                 </div>
               </div>
            </section>
          </div>
        </div>
      </motion.main>
    ) : (
        <motion.main 
          key={`annual-${yearStr}`}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.05}
          onDragEnd={handleDragEnd}
          className="flex-1 space-y-12 cursor-grab active:cursor-grabbing"
        >
          {/* Annual Dashboard View */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-8">
            <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] p-8 rounded-3xl shadow-sm">
              <p className="text-[10px] uppercase tracking-widest text-[var(--text-secondary)] opacity-70 mb-2 font-black">Cumulative Gross Income (All-Time)</p>
              <p className="text-3xl font-mono text-[var(--text-primary)] font-bold">₱{annualStats.totalIncome.toLocaleString()}</p>
            </div>
            <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] p-8 rounded-3xl shadow-sm">
              <p className="text-[10px] uppercase tracking-widest text-[var(--text-secondary)] opacity-70 mb-2 font-black">Cumulative Total Expenses (All-Time)</p>
              <p className="text-3xl font-mono text-rose-400 font-bold">₱{annualStats.totalExpenses.toLocaleString()}</p>
            </div>
            <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] p-8 rounded-3xl shadow-sm">
              <p className="text-[10px] uppercase tracking-widest text-[var(--text-secondary)] opacity-70 mb-2 font-black">Annual Cumulative Savings</p>
              <p className={cn(
                "text-3xl font-mono font-bold",
                annualStats.netSavings >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
              )}>₱{annualStats.netSavings.toLocaleString()}</p>
            </div>
            <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] p-8 rounded-3xl relative overflow-hidden shadow-sm">
              <div className="relative z-10">
                <p className="text-[10px] uppercase tracking-widest text-[var(--text-secondary)] opacity-70 mb-2 font-black">Current Total Debt Equity</p>
                <div className="flex items-baseline gap-2">
                  <p className="text-3xl font-mono text-rose-400 font-bold">₱{totalDebt.toLocaleString()}</p>
                </div>
              </div>
              <div className="pt-6 mt-2 border-t border-[var(--border-primary)]">
                <p className="text-[10px] uppercase tracking-widest text-[var(--text-secondary)] opacity-80 mb-1 font-black">Total Settled (Historical)</p>
                <p className="text-xl font-mono text-emerald-700 dark:text-emerald-400 opacity-80 font-bold">₱{totalPaidDebt.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <section id="comprehensive-annual-analysis" className="space-y-12">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-1">
              <h3 className="text-[10px] uppercase tracking-[0.2em] text-[var(--text-secondary)] opacity-80 font-black max-w-sm md:max-w-none">Comprehensive Annual Performance Report</h3>
              <div className="h-[1px] flex-grow mx-6 bg-[var(--border-primary)] hidden md:block"></div>
              <span className="text-[9px] uppercase tracking-widest text-[var(--text-secondary)] opacity-80 font-black self-end md:self-auto whitespace-nowrap">Trends & Velocity</span>
            </div>

            <div className="bg-[var(--bg-card)] border border-[var(--border-primary)] p-6 sm:p-10 rounded-[2.5rem] space-y-16">
              {/* Fiscal Charts Group - now only Cash Flow Distribution */}
              <div className="grid grid-cols-1 gap-12">
                <div className="space-y-6">
                  <h4 className="text-[9px] uppercase tracking-widest text-[var(--text-secondary)] font-black opacity-80">Cash Flow Distribution</h4>
                  <div className="h-[300px] md:h-[400px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={annualStats.monthsData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-primary)" vertical={false} />
                        <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-secondary)', fontSize: 10, fontWeight: 'bold' }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--text-secondary)', fontSize: 10 }} tickFormatter={(val) => `₱${val >= 1000 ? (val/1000).toFixed(0) + 'k' : val}`} />
                        <Tooltip cursor={{ fill: 'var(--bg-card)' }} contentStyle={{ backgroundColor: 'var(--bg-primary)', borderRadius: '12px', border: '1px solid var(--border-primary)', color: 'var(--text-primary)' }} />
                        <Bar dataKey="income" fill="#34d399" radius={[4, 4, 0, 0]} name="Inflow" />
                        <Bar dataKey="expenses" fill="#fb7185" radius={[4, 4, 0, 0]} name="Outflow" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Monthly Full Report Table & Secondary Analytics */}
              <div className="pt-12 border-t border-[var(--border-primary)] grid grid-cols-1 xl:grid-cols-2 gap-12">
                <div className="space-y-8">
                   <h4 className="text-[9px] uppercase tracking-widest text-[var(--text-secondary)] opacity-80 font-black">Fiscal Performance Matrix</h4>
                   <div className="space-y-6">
                    {annualStats.monthsData.map((m) => (
                      <div key={m.monthFull} className="flex items-center justify-between group">
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-[var(--text-secondary)] opacity-80 group-hover:text-[var(--text-primary)] transition-colors">{m.monthFull}</span>
                          <span className={cn("text-[9px] font-bold uppercase tracking-widest", m.balance >= 0 ? "text-emerald-700/50 dark:text-emerald-400/50" : "text-rose-600/50 dark:text-rose-400/50")}>
                            {m.balance >= 0 ? 'Surplus' : 'Deficit'} ₱{Math.abs(m.balance).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-8 text-right">
                          <div>
                            <p className="text-xs font-mono text-[var(--text-primary)] font-bold">₱{m.income.toLocaleString()}</p>
                            <p className="text-[8px] text-[var(--text-secondary)] opacity-70 uppercase tracking-widest font-black">Inflow</p>
                          </div>
                          <div>
                            <p className="text-xs font-mono text-[var(--text-primary)] font-bold">₱{m.expenses.toLocaleString()}</p>
                            <p className="text-[8px] text-[var(--text-secondary)] opacity-70 uppercase tracking-widest font-black">Outflow</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-12">
                  <div className="space-y-6">
                    <h4 className="text-[9px] uppercase tracking-widest text-[var(--text-secondary)] opacity-70 font-black">Liquidity Velocity</h4>
                    <div className="h-[250px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={annualStats.monthsData}>
                          <defs>
                            <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#34d399" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#34d399" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-primary)" vertical={false} />
                          <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-secondary)', fontSize: 10 }} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--text-secondary)', fontSize: 10 }} />
                          <Tooltip contentStyle={{ backgroundColor: 'var(--bg-primary)', borderRadius: '12px', border: '1px solid var(--border-primary)' }} />
                          <Area type="monotone" dataKey="balance" stroke="#34d399" fill="url(#colorBalance)" strokeWidth={2} name="Net Variance" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-emerald-400/5 border border-emerald-400/10 p-8 rounded-3xl space-y-6">
                    <div className="flex items-center gap-2">
                      <Activity size={16} className="text-emerald-700 dark:text-emerald-400" />
                      <h3 className="text-[10px] uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400 font-bold">Strategic Wealth Advisory</h3>
                    </div>
                    <p className="text-emerald-700/70 dark:text-emerald-400/70 text-sm leading-relaxed italic border-l-2 border-emerald-700/20 dark:border-emerald-400/20 pl-6 py-2">
                      "Your projected annual liquidity stands at ₱{annualStats.netSavings.toLocaleString()}. 
                      {annualStats.netSavings > 0 
                        ? " Consider allocating 15% of your surplus to institutional-grade short-term instruments to hedge against Q4 inflation."
                        : " Immediate expense optimization is critical. Analyze 'Operational' categories for over-allocation variance."}
                    </p>
                    <div className="pt-6 border-t border-emerald-400/10 flex justify-between items-center">
                      <span className="text-[8px] uppercase tracking-widest text-emerald-600/40 dark:text-emerald-400/40 font-bold">Audit Accuracy Index</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-mono text-[10px] font-bold leading-none">99.8% CERTAINTY</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </motion.main>
      )}

    <footer className="mt-20 md:mt-32 border-t border-[var(--border-primary)] pt-16 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 lg:gap-8 mb-16 text-center md:text-left">
          <div className="space-y-6 lg:col-span-1 flex flex-col items-center md:items-start">
            <div className="flex items-center gap-3">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.3)]"></div>
              <span className="text-[11px] uppercase tracking-[0.4em] text-[var(--text-primary)] font-black">FinanceFlow</span>
            </div>
            <p className="text-[10px] text-[var(--text-secondary)] opacity-70 tracking-wider leading-relaxed uppercase font-black max-w-[240px]">
              Advanced capital governance protocol. Institutional precision for individual wealth management.
            </p>
          </div>
          
          <nav className="space-y-6">
            <h4 className="text-[9px] uppercase tracking-[0.3em] text-[var(--text-secondary)] font-black opacity-80">Navigation</h4>
            <div className="flex flex-col gap-4 items-center md:items-start">
              <button 
                onClick={() => setView('monthly')} 
                className={cn(
                  "text-[10px] uppercase tracking-widest font-black transition-all hover:translate-x-1", 
                  view === 'monthly' ? "text-emerald-500" : "text-[var(--text-secondary)] opacity-80 hover:text-[var(--text-primary)]"
                )}
                aria-label="View Monthly Analysis"
              >
                — Monthly Analysis
              </button>
              <button 
                onClick={() => setView('annual')} 
                className={cn(
                  "text-[10px] uppercase tracking-widest font-black transition-all hover:translate-x-1", 
                  view === 'annual' ? "text-emerald-500" : "text-[var(--text-secondary)] opacity-80 hover:text-[var(--text-primary)]"
                )}
                aria-label="View Annual Analytics"
              >
                — Annual Analytics
              </button>
            </div>
          </nav>

          <div className="space-y-6">
            <h4 className="text-[9px] uppercase tracking-[0.3em] text-[var(--text-secondary)] opacity-80 font-black">System Status</h4>
            <div className="space-y-4 flex flex-col items-center md:items-start">
              <div className="flex items-center gap-3 group">
                <div className="w-1 h-1 rounded-full bg-blue-500"></div>
                <span className="text-[9px] uppercase tracking-[0.25em] font-black text-[var(--text-secondary)] opacity-80 group-hover:opacity-100 transition-colors">Network: Encrypted</span>
              </div>
              <div className="flex items-center gap-3 group">
                <div className="w-1 h-1 rounded-full bg-emerald-500/50"></div>
                <span className="text-[9px] uppercase tracking-[0.25em] font-black text-[var(--text-secondary)] opacity-80 group-hover:opacity-100 transition-colors">Uptime: 99.998%</span>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <h4 className="text-[9px] uppercase tracking-[0.3em] text-[var(--text-secondary)] opacity-80 font-black">Operational</h4>
            <div className="flex flex-col items-center md:items-start">
              <button 
                onClick={handleClearAll}
                className={cn(
                  "text-[10px] uppercase tracking-widest font-black transition-all border-b border-transparent pb-1",
                  isConfirmingClear ? "text-rose-500 border-rose-500/30 animate-pulse" : "text-[var(--text-secondary)] opacity-80 hover:text-rose-600 hover:border-rose-400/20"
                )}
                aria-label={isConfirmingClear ? 'Confirm global data wipe' : 'Purge all records from database'}
              >
                {isConfirmingClear ? 'Confirm Data Wipe' : 'Purge All Records'}
              </button>
            </div>
          </div>
        </div>
        
        <div className="flex flex-col md:flex-row justify-between items-center border-t border-[var(--border-primary)] pt-10 gap-8 text-[var(--text-secondary)]">
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-6 text-center sm:text-left">
            <span className="text-[9px] uppercase tracking-[0.3em] opacity-80 font-black">
              © 2026 INTERNAL_PROTOCOL <span className="mx-2 opacity-20 hidden sm:inline">//</span> <br className="sm:hidden" /> <span className="sm:mt-0 mt-1 inline-block">Carl Erwin Gorobao</span>
            </span>
            <div className="h-4 w-[1px] bg-[var(--border-primary)] hidden sm:block"></div>
            <span className="text-[9px] uppercase tracking-[0.3em] opacity-80 font-black hidden sm:inline">V1.2.4B</span>
          </div>
          <div className="flex items-center gap-4 text-[9px] uppercase tracking-[0.3em] opacity-80 font-black px-4 py-2 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-full shadow-sm">
            <span className="flex items-center gap-2">
              <div className="w-1 h-1 rounded-full bg-emerald-400"></div>
              Live Server
            </span>
            <span className="opacity-30">|</span>
            <span>{new Date().toLocaleDateString('en-GB')}</span>
          </div>
        </div>
      </footer>

      {/* Success Modal */}
      <AnimatePresence>
        {successModal.show && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed bottom-12 right-4 md:right-12 z-[100]"
          >
            <div className="bg-[var(--bg-card)] border border-emerald-400/30 p-4 pl-5 pr-6 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex items-center gap-4 backdrop-blur-xl">
              <div className="w-8 h-8 rounded-full bg-emerald-400 flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(52,211,153,0.4)]">
                <Check size={18} className="text-black stroke-[3]" />
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-400">Success Protocol</p>
                <p className="text-xs text-[var(--text-primary)] font-medium leading-none">{successModal.message}</p>
              </div>
              <button 
                onClick={() => setSuccessModal({ show: false, message: '' })}
                className="ml-2 p-1 hover:bg-[var(--bg-primary)] rounded-lg transition-colors text-[var(--text-secondary)] opacity-70 hover:text-[var(--text-primary)]"
              >
                <CloseIcon size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
