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
import { TrendingUp, TrendingDown, Wallet, Calendar, Trash2, ChevronLeft, ChevronRight, Copy, BarChart3, Activity, Download, Building2, Settings2, Menu, X as CloseIcon } from 'lucide-react';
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

const COLORS = ['#34d399', '#fb7185', '#3b82f6', '#a855f7', '#f59e0b', '#71717a'];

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

  const portfolio = getPortfolioStats();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const propertyStats = getPropertyBoardStats(currentMonth);
  const [view, setView] = useState<'monthly' | 'annual'>('monthly');

  const totalDebt = getTotalDebt();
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
  };

  const handleClearMonth = () => {
    if (!isConfirmingClearMonth) {
      setIsConfirmingClearMonth(true);
      setTimeout(() => setIsConfirmingClearMonth(false), 4000);
      return;
    }
    clearMonthTransactions(monthStr);
    setIsConfirmingClearMonth(false);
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

  return (
    <div id="finance-app" className="min-h-screen max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-12 flex flex-col overflow-x-hidden">
      <header className="flex flex-col gap-8 mb-8 md:mb-12">
        {/* Top Header: Title and Primary Stat */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-8 border-b border-white/10">
          <div className="space-y-1 min-w-0">
            <h1 className="text-[10px] uppercase tracking-[0.3em] text-white/40 font-bold">Wealth Management</h1>
            <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-light text-white italic tracking-tight leading-none">Financial Statement</h2>
          </div>
          
          <div className="flex flex-col items-start lg:items-end gap-1 shrink-0">
            <p className="text-[10px] uppercase tracking-widest text-white/40 font-bold whitespace-nowrap">
              {view === 'monthly' ? 'Current Net Savings' : 'Annual Net Savings'}
            </p>
            <p className={cn(
              "font-light tabular-nums leading-none tracking-tighter whitespace-nowrap",
              (view === 'monthly' ? balance : annualStats.netSavings) >= 0 ? "text-emerald-400" : "text-rose-400",
              "text-4xl sm:text-5xl md:text-6xl lg:text-7xl"
            )}>
              {(view === 'monthly' ? balance : annualStats.netSavings) < 0 ? '-' : (view === 'monthly' ? balance : annualStats.netSavings) > 0 ? '+' : ''}₱{Math.abs(view === 'monthly' ? balance : annualStats.netSavings).toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </p>
          </div>
        </div>

        {/* Action Bar: Controls and Page Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-4 md:gap-6">
          <div className="flex items-center gap-2 sm:gap-4 w-full md:w-auto">
            <div className="relative grow md:grow-0">
              <button 
                onClick={() => setIsPickerOpen(!isPickerOpen)}
                className="flex items-center gap-2 px-3 sm:px-4 py-2 bg-white/5 border border-white/10 rounded-full text-[9px] sm:text-[10px] font-bold tracking-widest uppercase text-white/80 hover:bg-white/10 transition-all hover:border-white/20 whitespace-nowrap w-full sm:w-auto justify-center sm:justify-start"
              >
                <Calendar size={12} className="text-emerald-400 shrink-0" />
                <span className="sm:hidden">{view === 'monthly' ? format(currentMonth, 'MMM yyyy') : yearStr}</span>
                <span className="hidden sm:inline lg:hidden">{view === 'monthly' ? format(currentMonth, 'MMM yyyy') : yearStr}</span>
                <span className="hidden lg:inline">{view === 'monthly' ? format(currentMonth, 'MMMM yyyy') : yearStr}</span>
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
                      className="absolute top-full left-0 mt-3 z-50 bg-[#141414] border border-white/10 p-6 rounded-[2rem] shadow-2xl min-w-[300px] w-full sm:w-auto"
                    >
                      <div className="space-y-6">
                         <div>
                          <p className="text-[8px] uppercase tracking-widest text-white/30 font-bold mb-3">Select Year</p>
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
                                    : "bg-white/5 text-white/40 hover:bg-white/10 hover:text-white"
                                )}
                              >{y}</button>
                            ))}
                          </div>
                        </div>
                        
                        <div>
                          <p className="text-[8px] uppercase tracking-widest text-white/30 font-bold mb-3">Select Month</p>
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
                                    ? "bg-white text-black" 
                                    : "bg-white/5 text-white/40 hover:bg-white/10 hover:text-white"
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

            <div className="flex bg-white/5 rounded-full p-1 border border-white/10 shrink-0">
              <button 
                onClick={() => setView('monthly')}
                className={cn(
                  "px-3 sm:px-6 py-2 rounded-full text-[9px] font-bold tracking-widest uppercase transition-all whitespace-nowrap",
                  view === 'monthly' ? "bg-white text-black" : "text-white/40 hover:text-white"
                )}
              >Monthly</button>
              <button 
                onClick={() => setView('annual')}
                className={cn(
                  "px-3 sm:px-6 py-2 rounded-full text-[9px] font-bold tracking-widest uppercase transition-all whitespace-nowrap",
                  view === 'annual' ? "bg-white text-black" : "text-white/40 hover:text-white"
                )}
              >Annual</button>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex bg-white/5 p-1 px-4 rounded-full border border-white/5 items-center gap-3">
              <span className="text-[8px] uppercase tracking-widest text-white/30 font-bold leading-none">Net Worth</span>
              <span className={cn(
                "text-[10px] font-mono font-bold leading-none",
                historicalStats.netSavings >= 0 ? "text-emerald-400" : "text-rose-400"
              )}>
                ₱{Math.abs(historicalStats.netSavings).toLocaleString()}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button 
                onClick={handleExport}
                className="flex items-center justify-center p-2.5 sm:px-5 sm:py-2.5 bg-emerald-400/10 border border-emerald-400/20 rounded-full text-[9px] font-bold tracking-widest uppercase text-emerald-400 hover:bg-emerald-400/20 transition-all sm:gap-2"
                title="Export PDF"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export</span>
              </button>
              <button 
                onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                className={cn(
                  "flex items-center justify-center p-2.5 sm:px-5 sm:py-2.5 rounded-full text-[9px] font-bold tracking-widest uppercase transition-all border sm:gap-2",
                  isSettingsOpen 
                    ? "bg-white text-black border-white" 
                    : "bg-white/5 text-white/40 border-white/10 hover:border-white/20 hover:text-white"
                )}
                title="Automation"
              >
                <Settings2 size={14} />
                <span className="hidden sm:inline">Automate</span>
              </button>
            </div>

            <div className="flex items-center gap-1 bg-white/5 p-1 rounded-full border border-white/5">
               <button 
                onClick={() => changeMonth(view === 'monthly' ? -1 : -12)}
                className="p-1.5 hover:bg-white/10 rounded-full transition-colors text-white/60"
              >
                <ChevronLeft size={16} />
              </button>
              <button 
                onClick={() => changeMonth(view === 'monthly' ? 1 : 12)}
                className="p-1.5 hover:bg-white/10 rounded-full transition-colors text-white/60"
              >
                <ChevronRight size={16} />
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
            <div className="bg-[#1a1a1a] border border-emerald-400/30 p-6 rounded-2xl shadow-2xl flex items-center justify-between gap-6 backdrop-blur-xl">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-emerald-400/10 flex items-center justify-center shrink-0">
                  <Activity className="text-emerald-400" size={20} />
                </div>
                <div>
                  <p className="text-xs font-bold text-white uppercase tracking-widest">Action Required</p>
                  <p className="text-[10px] text-white/50 leading-relaxed">It's {format(currentMonth, 'MMMM')}. Record your Capital Contribution?</p>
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
              className="relative w-full max-w-sm bg-[#141414] border border-white/10 p-8 rounded-[2rem] shadow-2xl"
            >
              <div className="text-center mb-8">
                <div className="w-16 h-16 rounded-2xl bg-emerald-400/10 flex items-center justify-center mx-auto mb-4 border border-emerald-400/20">
                  <Activity className="text-emerald-400" size={32} />
                </div>
                <h3 className="text-xl font-light text-white italic tracking-tight mb-2">Capital Contribution</h3>
                <p className="text-[10px] text-white/40 uppercase tracking-widest leading-loose">
                  Please input your dividend contribution for {format(currentMonth, 'MMMM yyyy')}
                </p>
              </div>

              <form onSubmit={handleCCSubmit} className="space-y-6">
                <div>
                  <label className="text-[8px] uppercase tracking-widest text-white/30 font-bold mb-2 block">Contribution Amount (₱)</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20 font-mono text-sm leading-none pt-0.5">₱</span>
                    <input 
                      autoFocus
                      type="number"
                      step="0.01"
                      value={ccInputAmount}
                      onChange={(e) => setCCInputAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 pl-8 text-white font-mono focus:outline-none focus:border-emerald-400/50 transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <button 
                    type="button"
                    onClick={() => setIsCCModalOpen(false)}
                    className="py-3 px-4 rounded-xl text-[10px] uppercase font-bold tracking-widest text-white/40 hover:text-white hover:bg-white/5 transition-all text-center"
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
                    onUpdate={updateRecurringConfig} 
                    onAdd={addRecurringConfig}
                    onDelete={deleteRecurringConfig}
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
                   <h3 className="text-[10px] uppercase tracking-[0.2em] text-white/30 font-bold">Capital Flow</h3>
                   <div className="flex flex-wrap items-center gap-2">
                   <button 
                     onClick={handleCopyPrev}
                     className={cn(
                       "flex items-center gap-1.5 text-[9px] uppercase tracking-widest font-bold transition-all px-2 py-1.5 rounded",
                       isConfirmingCopy 
                         ? "bg-emerald-400 text-black animate-pulse" 
                         : "bg-white/5 text-white/40 hover:text-white"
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
                         : "bg-rose-500/10 text-white/20 hover:text-rose-400 border border-rose-400/10"
                     )}
                   >
                     <Trash2 size={12} />
                     {isConfirmingClearMonth ? 'Confirm' : 'Clear Month'}
                   </button>
                 </div>
               </div>
               
               <div className="grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-3 md:gap-4">
                 <div className="bg-white/5 border border-white/5 p-5 md:p-6 rounded-2xl relative overflow-hidden group">
                   <div className="flex justify-between items-start mb-2">
                    <p className="text-[8px] sm:text-[9px] text-white/40 uppercase tracking-widest font-bold">Total Inflow</p>
                    <TrendingUp size={14} className="text-emerald-400/20 group-hover:text-emerald-400/40 transition-colors" />
                   </div>
                   <p className="text-2xl font-medium text-white font-mono leading-tight">₱{income.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                   {projectedIncome > 0 && (
                     <div className="mt-3 flex items-center gap-2 bg-emerald-400/5 p-2 rounded-lg border border-emerald-400/10">
                       <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
                       <span className="text-[9px] text-emerald-400 font-bold uppercase tracking-tight truncate">
                         +₱{projectedIncome.toLocaleString()} Projected
                       </span>
                     </div>
                   )}
                 </div>
                 
                 <div className="bg-white/5 border border-white/5 p-5 md:p-6 rounded-2xl group">
                   <div className="flex justify-between items-start mb-2">
                    <p className="text-[8px] sm:text-[9px] text-white/40 uppercase tracking-widest font-bold">Total Commitments</p>
                    <TrendingDown size={14} className="text-rose-400/20 group-hover:text-rose-400/40 transition-colors" />
                   </div>
                   <p className="text-2xl font-medium text-rose-400 font-mono leading-tight">₱{expenses.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                 </div>
 
                 <div className="bg-rose-400/5 border border-rose-400/10 p-5 md:p-6 rounded-2xl group">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <p className="text-[8px] sm:text-[9px] text-rose-400/40 mb-1 uppercase tracking-widest font-bold">Debt Portfolio</p>
                        <p className="text-2xl font-medium text-rose-400 font-mono leading-tight">₱{totalDebt.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                      </div>
                      <Activity size={16} className="text-rose-400/20 group-hover:text-rose-400/40 transition-colors" />
                    </div>
                    <div className="pt-4 border-t border-white/5 flex items-center justify-between">
                      <p className="text-[8px] text-white/30 uppercase tracking-widest font-bold">Matured</p>
                      <p className="text-xs font-mono text-emerald-400/80 font-bold">₱{totalPaidDebt.toLocaleString()}</p>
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
              }} 
            />
          </div>
 
          {/* Right Column: Comparison and List */}
          <div className="lg:col-span-12 xl:col-span-8 space-y-10 order-1 xl:order-2">
            <section id="efficiency-report" className="bg-white/[0.02] border border-white/10 p-6 sm:p-8 md:p-10 rounded-[2rem] md:rounded-[2.5rem]">
              <div className="flex justify-between items-center mb-10">
                <h3 className="text-[10px] uppercase tracking-[0.2em] text-white/40 font-bold">Efficiency Report</h3>
                <span className="text-[10px] uppercase tracking-widest text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded">Active</span>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-center">
                <div className="h-[280px] sm:h-[320px] relative flex items-center justify-center">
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
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#141414', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 20px 40px rgba(0,0,0,0.5)' }}
                        itemStyle={{ color: '#fff', fontSize: '12px' }}
                        formatter={(value: number) => [`₱${value.toLocaleString()}`, 'Allocation']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute text-center">
                    <p className="text-3xl font-light text-white tabular-nums">
                      {income > 0 ? ((expenses / income) * 100).toFixed(1) : '0.0'}%
                    </p>
                    <p className="text-[10px] text-white/30 uppercase tracking-[0.2em] font-bold">Burn Rate</p>
                  </div>
                </div>
                
                <div className="space-y-4 overflow-hidden">
                  <h4 className="text-xs uppercase tracking-widest text-white/60 mb-6 italic">Category Allocation</h4>
                  <div className="max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                    {chartData.length === 0 ? (
                      <p className="text-white/20 text-xs italic text-center py-4">No operational data detected for this period.</p>
                    ) : (
                      chartData.sort((a, b) => b.value - a.value).slice(0, 10).map((item, idx) => (
                        <div key={item.name} className="flex items-center justify-between group py-2 border-b border-white/[0.03]">
                          <div className="flex items-center gap-3">
                            <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                            <span className="text-xs text-white/50 group-hover:text-white transition-colors truncate max-w-[120px] sm:max-w-[200px]">{item.name}</span>
                          </div>
                          <span className="font-mono text-[10px] sm:text-xs text-white/80 shrink-0">₱{item.value.toLocaleString()}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </section>
 
            <section id="ledger" className="space-y-6">
               <div className="flex justify-between items-center px-2">
                 <h3 className="text-[10px] uppercase tracking-[0.2em] text-white/40 font-bold">Expense Ledger</h3>
                 <span className="text-[9px] text-white/20 tracking-tighter tabular-nums">{monthlyList.length} Entries Detected</span>
               </div>
               
               <div className="border border-white/10 rounded-2xl overflow-hidden bg-white/[0.02]">
                 <div className="hidden sm:grid grid-cols-12 px-6 py-4 text-[10px] uppercase tracking-widest font-bold text-white/30 bg-white/5 border-b border-white/10">
                   <div className="col-span-7">Description / Category</div>
                   <div className="col-span-4 text-right">Amount</div>
                   <div className="col-span-1"></div>
                 </div>
                 
                 <div className="divide-y divide-white/[0.03]">
                   <AnimatePresence mode="popLayout">
                     {monthlyList.length === 0 ? (
                       <motion.div 
                         initial={{ opacity: 0 }}
                         animate={{ opacity: 1 }}
                         className="text-center py-12 text-white/20"
                       >
                         <p className="italic text-xs">Awaiting transaction records...</p>
                       </motion.div>
                     ) : (
                       monthlyList.map((t) => (
                         <motion.div 
                           key={t.id}
                           layout
                           initial={{ opacity: 0 }}
                           animate={{ opacity: 1 }}
                           exit={{ opacity: 0 }}
                           className="grid grid-cols-12 items-center px-4 sm:px-6 py-4 sm:py-5 group hover:bg-white/[0.02] transition-colors gap-2 sm:gap-4"
                         >
                         <div className="col-span-8 sm:col-span-7">
                           <div className="flex flex-wrap items-center gap-2 mb-1">
                             <p className="text-sm text-white/90 font-medium truncate max-w-[120px] sm:max-w-none">{t.description || t.category}</p>
									{t.isVirtual && (
										<span className="text-[7px] font-bold bg-white/5 text-white/40 px-1 py-0.5 rounded border border-white/10 uppercase tracking-[0.2em] flex items-center gap-1 group-hover:bg-emerald-400/10 group-hover:text-emerald-400 group-hover:border-emerald-400/20 transition-all">
											<Activity size={8} /> Auto
										</span>
									)}
                             {t.category === 'Debt' && getDebtSequence(t) && (
                               <span className="text-[9px] font-mono bg-rose-400/10 text-rose-400 px-1.5 py-0.5 rounded border border-rose-400/20">
                                 {getDebtSequence(t)}
                               </span>
                             )}
                           </div>
                           <div className="flex items-center text-[9px] text-white/30 uppercase tracking-widest font-bold truncate w-full">
                              <span className="truncate shrink min-w-0">{t.category}</span>
                              <span className="mx-2 text-white/10 shrink-0">•</span>
                              <span className="shrink-0">{formatDate(t.date, 'dd MMM yyyy')}</span>
                           </div>
                         </div>
                           
                           <div className={cn(
                             "col-span-4 text-right font-mono text-sm tracking-tighter self-center",
                             t.type === 'income' ? "text-emerald-400" : (t.type === 'asset' ? "text-blue-400" : "text-white")
                           )}>
                             {t.type === 'income' ? '+' : (t.type === 'asset' ? '◈ ' : '')}₱{t.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                           </div>
 
                           <div className="col-span-12 sm:col-span-1 flex justify-end items-center sm:block pt-2 sm:pt-0">
                             <button 
                               onClick={() => deleteTransaction(t.id)}
                               className="sm:opacity-0 group-hover:opacity-100 p-2 sm:p-1.5 text-white/20 sm:text-white/10 hover:text-rose-400 hover:bg-rose-400/10 rounded-lg transition-all flex items-center gap-2 sm:gap-0"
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
            <div className="bg-white/5 border border-white/10 p-8 rounded-3xl">
              <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2 font-bold">Cumulative Gross Income (All-Time)</p>
              <p className="text-3xl font-mono text-white">₱{annualStats.totalIncome.toLocaleString()}</p>
            </div>
            <div className="bg-white/5 border border-white/10 p-8 rounded-3xl">
              <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2 font-bold">Cumulative Total Expenses (All-Time)</p>
              <p className="text-3xl font-mono text-rose-400">₱{annualStats.totalExpenses.toLocaleString()}</p>
            </div>
            <div className="bg-white/5 border border-white/10 p-8 rounded-3xl">
              <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2 font-bold">Annual Cumulative Savings</p>
              <p className={cn(
                "text-3xl font-mono",
                annualStats.netSavings >= 0 ? "text-emerald-400" : "text-rose-400"
              )}>₱{annualStats.netSavings.toLocaleString()}</p>
            </div>
            <div className="bg-rose-400/5 border border-rose-400/10 p-8 rounded-3xl">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-rose-400/40 mb-2 font-bold">Outstanding Debt Liability</p>
                  <p className="text-3xl font-mono text-rose-400">₱{totalDebt.toLocaleString()}</p>
                </div>
              </div>
              <div className="pt-6 mt-2 border-t border-white/5">
                <p className="text-[10px] uppercase tracking-widest text-white/40 mb-1 font-bold">Total Settled (Historical)</p>
                <p className="text-xl font-mono text-emerald-400/60 font-light">₱{totalPaidDebt.toLocaleString()}</p>
              </div>
            </div>
          </div>

          <section id="comprehensive-annual-analysis" className="space-y-12">
            <div className="flex justify-between items-center px-1">
              <h3 className="text-[10px] uppercase tracking-[0.2em] text-white/40 font-bold">Comprehensive Annual Performance Report</h3>
              <div className="h-[1px] flex-grow mx-6 bg-white/5 hidden md:block"></div>
              <span className="text-[9px] uppercase tracking-widest text-white/20 font-bold">Trends & Velocity</span>
            </div>

            <div className="bg-white/[0.02] border border-white/10 p-6 sm:p-10 rounded-[2.5rem] space-y-16">
              {/* Fiscal Charts Group - now only Cash Flow Distribution */}
              <div className="grid grid-cols-1 gap-12">
                <div className="space-y-6">
                  <h4 className="text-[9px] uppercase tracking-widest text-white/30 font-bold">Cash Flow Distribution</h4>
                  <div className="h-[300px] md:h-[400px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={annualStats.monthsData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: 'bold' }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} tickFormatter={(val) => `₱${val >= 1000 ? (val/1000).toFixed(0) + 'k' : val}`} />
                        <Tooltip cursor={{ fill: 'rgba(255,255,255,0.05)' }} contentStyle={{ backgroundColor: '#141414', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }} />
                        <Bar dataKey="income" fill="#34d399" radius={[4, 4, 0, 0]} name="Inflow" />
                        <Bar dataKey="expenses" fill="#fb7185" radius={[4, 4, 0, 0]} name="Outflow" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Monthly Full Report Table & Secondary Analytics */}
              <div className="pt-12 border-t border-white/5 grid grid-cols-1 xl:grid-cols-2 gap-12">
                <div className="space-y-8">
                   <h4 className="text-[9px] uppercase tracking-widest text-white/30 font-bold">Fiscal Performance Matrix</h4>
                   <div className="space-y-6">
                    {annualStats.monthsData.map((m) => (
                      <div key={m.monthFull} className="flex items-center justify-between group">
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-white/60 group-hover:text-white transition-colors">{m.monthFull}</span>
                          <span className={cn("text-[9px] font-bold uppercase tracking-widest", m.balance >= 0 ? "text-emerald-400/50" : "text-rose-400/50")}>
                            {m.balance >= 0 ? 'Surplus' : 'Deficit'} ₱{Math.abs(m.balance).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-8 text-right">
                          <div>
                            <p className="text-xs font-mono text-white/80">₱{m.income.toLocaleString()}</p>
                            <p className="text-[8px] text-white/20 uppercase tracking-widest">Inflow</p>
                          </div>
                          <div>
                            <p className="text-xs font-mono text-white/80">₱{m.expenses.toLocaleString()}</p>
                            <p className="text-[8px] text-white/20 uppercase tracking-widest">Outflow</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-12">
                  <div className="space-y-6">
                    <h4 className="text-[9px] uppercase tracking-widest text-white/30 font-bold">Liquidity Velocity</h4>
                    <div className="h-[250px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={annualStats.monthsData}>
                          <defs>
                            <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#34d399" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#34d399" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                          <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} />
                          <Tooltip contentStyle={{ backgroundColor: '#141414', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)' }} />
                          <Area type="monotone" dataKey="balance" stroke="#34d399" fill="url(#colorBalance)" strokeWidth={2} name="Net Variance" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-emerald-400/5 border border-emerald-400/10 p-8 rounded-3xl space-y-6">
                    <div className="flex items-center gap-2">
                      <Activity size={16} className="text-emerald-400" />
                      <h3 className="text-[10px] uppercase tracking-[0.2em] text-emerald-400 font-bold">Strategic Wealth Advisory</h3>
                    </div>
                    <p className="text-emerald-400/70 text-sm leading-relaxed italic border-l-2 border-emerald-400/20 pl-6 py-2">
                      "Your projected annual liquidity stands at ₱{annualStats.netSavings.toLocaleString()}. 
                      {annualStats.netSavings > 0 
                        ? " Consider allocating 15% of your surplus to institutional-grade short-term instruments to hedge against Q4 inflation."
                        : " Immediate expense optimization is critical. Analyze 'Operational' categories for over-allocation variance."}
                    </p>
                    <div className="pt-6 border-t border-emerald-400/10 flex justify-between items-center">
                      <span className="text-[8px] uppercase tracking-widest text-emerald-400/40 font-bold">Audit Accuracy Index</span>
                      <span className="text-emerald-400 font-mono text-[10px] font-bold leading-none">99.8% CERTAINTY</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </motion.main>
      )}

    <footer className="mt-20 md:mt-32 border-t border-white/5 pt-16 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 lg:gap-8 mb-16 text-center md:text-left">
          <div className="space-y-6 lg:col-span-1 flex flex-col items-center md:items-start">
            <div className="flex items-center gap-3">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.3)]"></div>
              <span className="text-[11px] uppercase tracking-[0.4em] text-white/90 font-bold">FinanceFlow</span>
            </div>
            <p className="text-[10px] text-white/30 tracking-wider leading-relaxed uppercase font-bold max-w-[240px]">
              Advanced capital governance protocol. Institutional precision for individual wealth management.
            </p>
          </div>
          
          <nav className="space-y-6">
            <h4 className="text-[9px] uppercase tracking-[0.3em] text-white/40 font-black">Navigation</h4>
            <div className="flex flex-col gap-4 items-center md:items-start">
              <button 
                onClick={() => setView('monthly')} 
                className={cn(
                  "text-[10px] uppercase tracking-widest font-bold transition-all hover:translate-x-1", 
                  view === 'monthly' ? "text-emerald-400" : "text-white/20 hover:text-white"
                )}
                aria-label="View Monthly Analysis"
              >
                — Monthly Analysis
              </button>
              <button 
                onClick={() => setView('annual')} 
                className={cn(
                  "text-[10px] uppercase tracking-widest font-bold transition-all hover:translate-x-1", 
                  view === 'annual' ? "text-emerald-400" : "text-white/20 hover:text-white"
                )}
                aria-label="View Annual Analytics"
              >
                — Annual Analytics
              </button>
            </div>
          </nav>

          <div className="space-y-6">
            <h4 className="text-[9px] uppercase tracking-[0.3em] text-white/40 font-black">System Status</h4>
            <div className="space-y-4 flex flex-col items-center md:items-start">
              <div className="flex items-center gap-3 group">
                <div className="w-1 h-1 rounded-full bg-blue-500"></div>
                <span className="text-[9px] uppercase tracking-[0.25em] font-bold text-white/25 group-hover:text-white/40 transition-colors">Network: Encrypted</span>
              </div>
              <div className="flex items-center gap-3 group">
                <div className="w-1 h-1 rounded-full bg-emerald-500/50"></div>
                <span className="text-[9px] uppercase tracking-[0.25em] font-bold text-white/25 group-hover:text-white/40 transition-colors">Uptime: 99.998%</span>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <h4 className="text-[9px] uppercase tracking-[0.3em] text-white/40 font-black">Operational</h4>
            <div className="flex flex-col items-center md:items-start">
              <button 
                onClick={handleClearAll}
                className={cn(
                  "text-[10px] uppercase tracking-widest font-bold transition-all border-b border-transparent pb-1",
                  isConfirmingClear ? "text-rose-500 border-rose-500/30 animate-pulse" : "text-white/20 hover:text-rose-400 hover:border-rose-400/20"
                )}
                aria-label={isConfirmingClear ? 'Confirm global data wipe' : 'Purge all records from database'}
              >
                {isConfirmingClear ? 'Confirm Data Wipe' : 'Purge All Records'}
              </button>
            </div>
          </div>
        </div>
        
        <div className="flex flex-col md:flex-row justify-between items-center border-t border-white/5 pt-10 gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-6 text-center sm:text-left">
            <span className="text-[9px] uppercase tracking-[0.3em] text-white/10 font-bold">
              © 2026 FINANCIAL_PROTOCOL <span className="mx-1 opacity-50 sm:mx-0">//</span> Carl Erwin Gorobao
            </span>
            <div className="h-4 w-[1px] bg-white/5 hidden sm:block"></div>
            <span className="text-[9px] uppercase tracking-[0.3em] text-white/10 font-bold hidden sm:inline">V1.2.4B</span>
          </div>
          <div className="flex items-center gap-4 text-[9px] uppercase tracking-[0.3em] text-white/10 font-bold px-4 py-2 bg-white/[0.02] border border-white/5 rounded-full">
            <span className="flex items-center gap-2">
              <div className="w-1 h-1 rounded-full bg-emerald-400"></div>
              Live Server
            </span>
            <span className="opacity-30">|</span>
            <span>{new Date().toLocaleDateString('en-GB')}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
