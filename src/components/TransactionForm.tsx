/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES } from '../constants';
import { TransactionType } from '../types';
import { PlusCircle, MinusCircle, Package } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';

interface TransactionFormProps {
  allTimeSavings: number;
  currentMonth: Date;
  onAdd: (transaction: { 
    amount: number; 
    category: string; 
    description: string; 
    type: TransactionType;
    date: string;
    syncToAutomation?: boolean;
    installments?: number;
    constructionMonths?: number;
    projectedIncome?: number;
  }) => void;
}

const formatDateToYYYYMMDD = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const TransactionForm: React.FC<TransactionFormProps> = ({ onAdd, allTimeSavings, currentMonth }) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0] as string);
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => {
    const now = new Date();
    const target = new Date(currentMonth);
    // If viewing current month, default to today
    if (target.getMonth() === now.getMonth() && target.getFullYear() === now.getFullYear()) {
      return formatDateToYYYYMMDD(now);
    }
    // Otherwise default to the 1st of the target month to avoid day overflows (e.g. Feb 29)
    return formatDateToYYYYMMDD(new Date(target.getFullYear(), target.getMonth(), 1));
  });
  const [installments, setInstallments] = useState('');
  const [constructionMonths, setConstructionMonths] = useState('');
  const [projectedIncome, setProjectedIncome] = useState('');
  const [syncToAutomation, setSyncToAutomation] = useState(false);

  const restrictedCategories = ['Apartment Construction', 'Buying Lot', 'Capital Contribution'];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Math.abs(Number(amount));
    if (!amount || isNaN(numAmount)) return;
    
    const submissionDate = restrictedCategories.includes(category)
      ? format(parseISO(date), "yyyy-MM-dd'T'HH:mm:ss")
      : (() => {
          const now = new Date();
          const targetDate = new Date(currentMonth);
          // Combine target year/month with current day/time IF looking at current month
          if (targetDate.getMonth() === now.getMonth() && targetDate.getFullYear() === now.getFullYear()) {
            return format(now, "yyyy-MM-dd'T'HH:mm:ss");
          }
          // Otherwise use the 1st of that month at current time to preserve ordering
          targetDate.setDate(1);
          targetDate.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
          return format(targetDate, "yyyy-MM-dd'T'HH:mm:ss");
        })();

    onAdd({
      amount: numAmount,
      category,
      description,
      type,
      date: submissionDate,
      syncToAutomation,
      installments: (type === 'expense' && category === 'Debt' && installments) ? Number(installments) : undefined,
      constructionMonths: (type === 'expense' && category === 'Apartment Construction' && constructionMonths) ? Number(constructionMonths) : undefined,
      projectedIncome: ((type === 'expense' || type === 'asset') && category === 'Apartment Construction' && projectedIncome) ? Number(projectedIncome) : undefined
    });

    setAmount('');
    setDescription('');
    setInstallments('');
    setConstructionMonths('');
    setProjectedIncome('');
  };

  return (
    <form id="transaction-form" onSubmit={handleSubmit} className="p-5 sm:p-6 md:p-8 bg-[var(--bg-card)] rounded-[2rem] border border-[var(--border-primary)] shadow-2xl overflow-hidden">
      <div className="flex flex-wrap gap-2 sm:gap-3 mb-6 md:mb-8">
        <button
          type="button"
          onClick={() => { setType('income'); setCategory(INCOME_CATEGORIES[0]); }}
          className={`flex-1 min-w-[80px] py-3 px-2 sm:px-4 rounded-xl flex items-center justify-center gap-2 transition-all border ${
            type === 'income' 
              ? 'bg-emerald-500/10 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold shadow-sm' 
              : 'bg-[var(--bg-primary)] border-[var(--border-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <PlusCircle size={14} />
          <span className="text-[9px] sm:text-[10px] uppercase tracking-widest font-black">Credit</span>
        </button>
        <button
          type="button"
          onClick={() => { setType('expense'); setCategory(EXPENSE_CATEGORIES[0]); }}
          className={`flex-1 min-w-[80px] py-3 px-2 sm:px-4 rounded-xl flex items-center justify-center gap-2 transition-all border ${
            type === 'expense' 
              ? 'bg-rose-500/10 border-rose-500 text-rose-600 dark:text-rose-400 font-bold shadow-sm' 
              : 'bg-[var(--bg-primary)] border-[var(--border-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <MinusCircle size={14} />
          <span className="text-[9px] sm:text-[10px] uppercase tracking-widest font-black">Debit</span>
        </button>
        <button
          type="button"
          onClick={() => { setType('asset'); setCategory('Apartment Construction'); }}
          className={`flex-1 min-w-[80px] py-3 px-2 sm:px-4 rounded-xl flex items-center justify-center gap-2 transition-all border ${
            type === 'asset' 
              ? 'bg-blue-500/10 border-blue-500 text-blue-600 dark:text-blue-400 font-bold shadow-sm' 
              : 'bg-[var(--bg-primary)] border-[var(--border-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Package size={14} />
          <span className="text-[9px] sm:text-[10px] uppercase tracking-widest font-black">Asset</span>
        </button>
      </div>

      <div className="space-y-5 md:space-y-6">
        <div>
          <label className="block text-[8px] sm:text-[9px] uppercase tracking-[0.2em] font-black text-[var(--text-secondary)] opacity-90 mb-2">
            {type === 'asset' ? 'Estimated Asset Value' : 'Value (PHP)'}
          </label>
          <input
            id="amount-input"
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="w-full text-3xl sm:text-4xl font-light font-mono bg-transparent border-b border-[var(--border-primary)] focus:border-[var(--text-primary)] focus:outline-none py-2 sm:py-3 transition-colors text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            required
          />
        </div>

        <div>
          <label className="block text-[8px] sm:text-[9px] uppercase tracking-[0.2em] font-black text-[var(--text-secondary)] opacity-90 mb-2">Internal Category</label>
          <select
            id="category-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full p-3 sm:p-4 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-primary)] outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all appearance-none text-xs sm:text-sm text-[var(--text-primary)] font-medium cursor-pointer"
          >
            {type === 'asset' ? (
               <>
                 <option value="Apartment Construction" className="bg-finance-bg text-[var(--text-primary)]">Existing Apartment</option>
                 <option value="Buying Lot" className="bg-finance-bg text-[var(--text-primary)]">Existing Lot</option>
                 <option value="Capital Contribution" className="bg-finance-bg text-[var(--text-primary)]">Existing CC Balance</option>
               </>
            ) : (
              (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map(cat => (
                <option key={cat} value={cat} className="bg-finance-bg text-[var(--text-primary)]">{cat}</option>
              ))
            )}
          </select>
        </div>

        {type === 'expense' && category === 'Debt' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="overflow-hidden"
          >
            <label className="block text-[8px] sm:text-[9px] uppercase tracking-[0.2em] font-bold text-rose-400/60 mb-2">Total Installments (e.g., 60)</label>
            <input
              id="installments-input"
              type="number"
              value={installments}
              onChange={(e) => setInstallments(e.target.value)}
              placeholder="Total periods"
              className="w-full p-3 sm:p-4 bg-[var(--bg-card)] rounded-xl border border-rose-400/20 outline-none focus:border-rose-400/40 transition-all text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </motion.div>
        )}

        {type === 'expense' && category === 'Apartment Construction' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="space-y-4 pt-2"
          >
            <div>
              <label className="block text-[8px] sm:text-[9px] uppercase tracking-[0.2em] font-black text-emerald-700 dark:text-emerald-400 mb-2">Construction Length (Months)</label>
              <input
                id="construction-months-input"
                type="number"
                value={constructionMonths}
                onChange={(e) => setConstructionMonths(e.target.value)}
                placeholder="e.g. 12"
                className="w-full p-3 sm:p-4 bg-[var(--bg-card)] rounded-xl border border-emerald-400/20 outline-none focus:border-emerald-400/40 transition-all text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>
            <div>
              <label className="block text-[8px] sm:text-[9px] uppercase tracking-[0.2em] font-black text-emerald-700 dark:text-emerald-400 mb-2">Monthly Income After Construction (PHP)</label>
              <input
                id="projected-income-input"
                type="number"
                value={projectedIncome}
                onChange={(e) => setProjectedIncome(e.target.value)}
                placeholder="Projected rent"
                className="w-full p-3 sm:p-4 bg-[var(--bg-card)] rounded-xl border border-emerald-400/20 outline-none focus:border-emerald-400/40 transition-all text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>
          </motion.div>
        )}

        {type === 'asset' && category === 'Apartment Construction' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="space-y-4 pt-2"
          >
            <div>
              <label className="block text-[8px] sm:text-[9px] uppercase tracking-[0.2em] font-bold text-blue-400/60 mb-2">Current Monthly Rental Income (PHP)</label>
              <input
                id="asset-income-input"
                type="number"
                value={projectedIncome}
                onChange={(e) => setProjectedIncome(e.target.value)}
                placeholder="Current rent"
                className="w-full p-3 sm:p-4 bg-[var(--bg-card)] rounded-xl border border-blue-400/20 outline-none focus:border-blue-400/40 transition-all text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>
          </motion.div>
        )}

        {restrictedCategories.includes(category) && (
          <div>
            <label className="block text-[8px] sm:text-[9px] uppercase tracking-[0.2em] font-black text-[var(--text-secondary)] opacity-90 mb-2">Entry Date</label>
            <input
              id="date-input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full p-3 sm:p-4 bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] outline-none focus:border-[var(--text-secondary)] transition-all text-xs sm:text-sm text-[var(--text-primary)]"
              required
            />
          </div>
        )}

        <div>
           <label className="block text-[8px] sm:text-[9px] uppercase tracking-[0.2em] font-black text-[var(--text-secondary)] opacity-90 mb-2">Reference / Note</label>
          <input
            id="description-input"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={category === 'Debt' ? "e.g., Home Loan..." : (type === 'asset' ? "e.g., Uptown Residence..." : "Statement reference...")}
            className="w-full p-3 sm:p-4 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-primary)] outline-none focus:ring-2 focus:ring-[var(--text-primary)]/10 focus:border-[var(--text-primary)] transition-all text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        {type !== 'asset' && category !== 'Debt' && (
          <div className="flex items-center gap-3 p-4 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-primary)] shadow-inner">
            <input 
              id="sync-automation"
              type="checkbox"
              checked={syncToAutomation}
              onChange={(e) => setSyncToAutomation(e.target.checked)}
              className="w-4 h-4 rounded border-[var(--border-primary)] bg-[var(--bg-card)] text-emerald-700 dark:text-emerald-400 focus:ring-emerald-500 focus:ring-offset-0"
            />
            <label htmlFor="sync-automation" className="text-[10px] uppercase tracking-widest font-bold text-[var(--text-secondary)] cursor-pointer">
              Set as Monthly Recurring Blueprint
            </label>
          </div>
        )}

        <motion.button
          id="submit-transaction"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          type="submit"
          className={cn(
            "w-full py-4 sm:py-5 rounded-2xl font-bold text-[10px] sm:text-[11px] uppercase tracking-[0.2em] shadow-2xl transition-all",
            type === 'income' ? "bg-emerald-400 text-black shadow-[0_0_20px_rgba(52,211,153,0.2)]" : (type === 'asset' ? "bg-blue-400 text-black shadow-[0_0_20px_rgba(96,165,250,0.2)]" : "bg-[var(--text-primary)] text-[var(--bg-primary)]")
          )}
        >
          {`Commit ${type === 'asset' ? 'Portfolio Asset' : type} Entry`}
        </motion.button>
      </div>
    </form>
  );
};

export default TransactionForm;
