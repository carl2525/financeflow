/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { Transaction, RecurringConfig } from '../types';
import { startOfMonth, format, parseISO, addMonths, isBefore, isSameMonth, differenceInCalendarMonths, isValid, parse } from 'date-fns';

const STORAGE_KEY = 'financeflow_transactions';
const RECURRING_KEY = 'financeflow_recurring_config';

const DEFAULT_RECURRING: RecurringConfig[] = [
  { id: 'salary', name: 'Salary', amount: 0, frequency: 'monthly', type: 'income', isActive: true },
  { id: 'pension', name: 'Pension', amount: 0, frequency: 'monthly', type: 'income', isActive: true },
  { id: 'rental', name: 'Rental (Fixed)', amount: 0, frequency: 'monthly', type: 'income', isActive: true },
  { id: 'utilities', name: 'Utilities', amount: 0, frequency: 'monthly', type: 'expense', isActive: true },
  { id: 'transport', name: 'Transportation', amount: 0, frequency: 'monthly', type: 'expense', isActive: true },
  { id: 'food', name: 'Food & Dining', amount: 0, frequency: 'monthly', type: 'expense', isActive: true },
  { id: 'personal', name: 'Personal', amount: 0, frequency: 'monthly', type: 'expense', isActive: true },
];

export function useFinance() {
  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  });

  const [recurringConfigs, setRecurringConfigs] = useState<RecurringConfig[]>(() => {
    const saved = localStorage.getItem(RECURRING_KEY);
    if (!saved) return DEFAULT_RECURRING;
    const parsed = JSON.parse(saved);
    const merged = [...DEFAULT_RECURRING];
    parsed.forEach((p: RecurringConfig) => {
      const idx = merged.findIndex(m => m.id === p.id);
      if (idx !== -1) merged[idx] = p;
      else merged.push(p);
    });
    return merged;
  });

  const getEffectiveAmount = (rc: RecurringConfig, monthStr: string) => {
    if (rc.monthlyAmounts && rc.monthlyAmounts[monthStr] !== undefined) {
      return rc.monthlyAmounts[monthStr];
    }
    
    if (rc.monthlyAmounts) {
      const definedMonths = Object.keys(rc.monthlyAmounts).sort();
      if (definedMonths.length === 0) return rc.amount;

      // Find the most recent defined amount before this month
      let bestMatch = -1;
      for (let i = definedMonths.length - 1; i >= 0; i--) {
        if (definedMonths[i] <= monthStr) {
          bestMatch = rc.monthlyAmounts[definedMonths[i]];
          break;
        }
      }
      
      // If we found a past record (or current), use it.
      if (bestMatch !== -1) return bestMatch;

      // If we are looking at a month BEFORE any overrides:
      if (definedMonths.length > 0) {
        const effectiveStartDate = rc.startDate || definedMonths[0];
        if (monthStr < effectiveStartDate) return 0;
        
        // Otherwise, fall back to the global amount
        return rc.amount;
      }
      
      // If no history exists yet, use startDate if available
      if (rc.startDate && monthStr < rc.startDate) return 0;
      
      return rc.amount;
    }
    
    // If no monthlyAmounts map exists at all, strictly check startDate
    if (rc.startDate && monthStr < rc.startDate) return 0;
    
    return rc.amount;
  };

  // Derived recurring configs that include Asset projected incomes
  const allRecurringConfigs = (() => {
    const configs = [...recurringConfigs];
    
    // Group Apartment Construction projected income by description to avoid double-counting
    const assetIncomeMap = new Map<string, { 
      amount: number, 
      monthlyAmounts: any, 
      startDate: string, 
      id: string, 
      description: string 
    }>();

    transactions.forEach(t => {
      if ((t.type === 'asset' || t.type === 'expense') && t.category === 'Apartment Construction' && t.projectedIncome) {
        // Use description as the unique key for the property stream
        const key = (t.description || 'Apartment Income').trim().toLowerCase();
        const current = assetIncomeMap.get(key);
        
        // Always prefer the one with construction months or the most recently added for start date logic
        if (!current || parseISO(t.date) > parseISO(transactions.find(rt => rt.id === current.id)?.date || '1970-01-01')) {
          const startDate = (t.type === 'expense' && t.constructionMonths)
            ? format(addMonths(parseISO(t.date), t.constructionMonths), 'yyyy-MM')
            : format(parseISO(t.date), 'yyyy-MM');

          assetIncomeMap.set(key, {
            id: t.id,
            description: t.description || 'Apartment Income',
            amount: t.projectedIncome,
            monthlyAmounts: t.monthlyProjectedIncome,
            startDate
          });
        }
      }
    });

    assetIncomeMap.forEach((data, key) => {
      const id = `asset-income-${data.id}`;
      if (!configs.find(c => c.id === id)) {
        configs.push({
          id,
          name: data.description,
          amount: data.amount,
          monthlyAmounts: data.monthlyAmounts,
          startDate: data.startDate,
          frequency: 'monthly',
          type: 'income',
          isActive: true,
          isLinkedToAsset: true,
          assetId: data.id
        } as RecurringConfig & { isLinkedToAsset: boolean, assetId: string });
      }
    });

    return configs;
  })();

  const getProjectedExpensesForMonth = (monthStr: string) => {
    const targetDate = startOfMonth(parseISO(`${monthStr}-01`));
    const virtualTransactions: { 
      category: string; 
      amount: number; 
      description: string; 
      type: 'expense';
      id: string; // Tracking ID
      installments?: number;
      currentInstallment?: number;
    }[] = [];
    
    // 1. Recurring Configs (Expenses)
    recurringConfigs.filter(rc => rc.isActive && rc.type === 'expense').forEach(rc => {
      // Don't duplicate if a matching real transaction exists for this specific stream name
      const alreadyExists = transactions.some(t => {
        const tSyncName = (t.description && t.description.trim()) ? t.description.trim() : t.category.trim();
        return (
          tSyncName.toLowerCase() === rc.name.toLowerCase().trim() && 
          isSameMonth(parseISO(t.date), targetDate) &&
          !t.isVirtual
        );
      });

      if (!alreadyExists) {
        const effectiveAmount = getEffectiveAmount(rc, monthStr);
        if (effectiveAmount > 0) {
          virtualTransactions.push({
            id: `virtual-exp-${monthStr}-${rc.id}`,
            category: rc.name,
            amount: effectiveAmount,
            description: `Automated ${rc.name}`,
            type: 'expense'
          });
        }
      }
    });

    // 2. Debt Projection
    const debtGroups = new Map<string, Transaction[]>();
    transactions.forEach(t => {
      if (t.category === 'Debt' && t.installments) {
        // Use a base description to group installments (e.g. "Car Loan")
        const baseDesc = (t.description || 'General Debt').replace(/\s*\(\d+\/\d+\)\s*$/, '').trim() || 'General Debt';
        const list = debtGroups.get(baseDesc) || [];
        list.push(t);
        debtGroups.set(baseDesc, list);
      }
    });

    debtGroups.forEach((group, baseDescription) => {
      const normalizedBase = baseDescription.toLowerCase();
      
      // Check if real transaction exists for this specific debt this month
      const alreadyExists = transactions.some(t => {
        const tBaseDesc = (t.description || 'General Debt').replace(/\s*\(\d+\/\d+\)\s*$/, '').trim().toLowerCase();
        return (
          t.category === 'Debt' && 
          tBaseDesc === normalizedBase && 
          isSameMonth(parseISO(t.date), targetDate) &&
          !t.isVirtual
        );
      });

      if (alreadyExists) return;

      // Find all real transactions before this month for this specific debt
      const previousReals = group
        .filter(t => !t.isVirtual && isBefore(startOfMonth(parseISO(t.date)), targetDate))
        .sort((a, b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());

      if (previousReals.length > 0) {
        const oldestReal = previousReals[0];
        const latestReal = previousReals[previousReals.length - 1]; 
        
        const anchorDate = startOfMonth(parseISO(oldestReal.date));
        const monthsSinceAnchor = differenceInCalendarMonths(targetDate, anchorDate);
        const currentIdx = monthsSinceAnchor + 1;

        // Strictly project if within installment limits
        const totalInstallments = latestReal.installments || 0;
        if (totalInstallments > 0 && currentIdx > 0 && currentIdx <= totalInstallments) {
          virtualTransactions.push({
            id: `virtual-debt-${monthStr}-${latestReal.id}`,
            category: 'Debt',
            amount: latestReal.amount,
            description: baseDescription,
            type: 'expense',
            installments: totalInstallments,
            currentInstallment: currentIdx
          });
        }
      }
    });

    return virtualTransactions;
  };

  const getProjectedIncomeForMonth = (monthStr: string) => {
    const targetDate = startOfMonth(parseISO(`${monthStr}-01`));
    const virtualTransactions: { 
      category: string; 
      amount: number; 
      description: string; 
      type: 'income';
      id: string;
      isLinkedToAsset?: boolean;
      assetId?: string;
    }[] = [];
    
    // 1. Recurring Configs (Salary, Pension, etc.)
    recurringConfigs.filter(rc => rc.isActive && rc.type === 'income').forEach(rc => {
      // Don't duplicate if a matching real transaction exists for this specific stream name
      const alreadyExists = transactions.some(t => {
        const tSyncName = (t.description && t.description.trim()) ? t.description.trim() : t.category.trim();
        return (
          tSyncName.toLowerCase() === rc.name.toLowerCase().trim() && 
          isSameMonth(parseISO(t.date), targetDate) &&
          !t.isVirtual
        );
      });

      if (!alreadyExists) {
        const effectiveAmount = getEffectiveAmount(rc, monthStr);
        if (effectiveAmount > 0) {
          virtualTransactions.push({
            id: `virtual-inc-${monthStr}-${rc.id}`,
            category: rc.name,
            amount: effectiveAmount,
            description: `Automated ${rc.name}`,
            type: 'income'
          });
        }
      }
    });

    // 2. Asset Based Income
    transactions.forEach(t => {
      // Helper to get historical projected income for a specific asset month
      const getAssetEffectiveAmount = (trans: Transaction, mStr: string) => {
        if (trans.monthlyProjectedIncome && trans.monthlyProjectedIncome[mStr] !== undefined) {
          return trans.monthlyProjectedIncome[mStr];
        }
        if (trans.monthlyProjectedIncome) {
          const definedMonths = Object.keys(trans.monthlyProjectedIncome).sort();
          if (definedMonths.length > 0) {
            let bestMatch = -1;
            for (let i = definedMonths.length - 1; i >= 0; i--) {
              if (definedMonths[i] <= mStr) {
                bestMatch = trans.monthlyProjectedIncome[definedMonths[i]];
                break;
              }
            }
            if (bestMatch !== -1) return bestMatch;
            
            // For assets, the start date is usually the construction start or asset date
            const assetStartMonth = format(parseISO(trans.date), 'yyyy-MM');
            if (mStr < assetStartMonth) return 0;
            
            return trans.projectedIncome || 0;
          }
        }
        return trans.projectedIncome || 0;
      };

      if (t.type === 'asset' && t.category === 'Apartment Construction' && t.projectedIncome) {
        const assetDate = startOfMonth(parseISO(t.date));
        if (isBefore(assetDate, targetDate) || isSameMonth(assetDate, targetDate)) {
          const amount = getAssetEffectiveAmount(t, monthStr);
          if (amount > 0) {
            virtualTransactions.push({
              id: `virtual-ast-${monthStr}-${t.id}`,
              category: 'Apartment Construction',
              amount: amount,
              description: t.description || "Apartment Asset",
              type: 'income',
              isLinkedToAsset: true,
              assetId: t.id
            });
          }
        }
      }
      
      // For new constructions, income starts after construction period
      if (t.type === 'expense' && t.category === 'Apartment Construction' && t.projectedIncome && t.constructionMonths) {
        const constructionStartDate = parseISO(t.date);
        const incomeStartDate = addMonths(constructionStartDate, t.constructionMonths);
        
        if (isBefore(incomeStartDate, targetDate) || isSameMonth(incomeStartDate, targetDate)) {
          const amount = getAssetEffectiveAmount(t, monthStr);
          if (amount > 0) {
            virtualTransactions.push({
              id: `virtual-ast-${monthStr}-${t.id}`,
              category: 'Apartment Construction',
              amount: amount,
              description: t.description || "Construction Project",
              type: 'income',
              isLinkedToAsset: true,
              assetId: t.id
            });
          }
        }
      }
    });

    // Capital Contribution Dividends
    const monthIndex = targetDate.getMonth(); // 0-indexed, 0 is Jan, 6 is July
    const targetYear = targetDate.getFullYear();

    if (monthIndex === 6) { // July
      const deadline = new Date(targetYear, 0, 5); // Jan 5 of same year
      const balanceAtDeadline = transactions
        .filter(t => t.category === 'Capital Contribution')
        .filter(t => {
          const tDate = parseISO(t.date);
          if (t.type === 'asset' && tDate.getFullYear() === targetYear && tDate.getMonth() < 6) {
            return true;
          }
          return tDate < deadline;
        })
        .reduce((sum, t) => {
          if (t.type === 'income') return sum - t.amount;
          if (t.type === 'asset' || t.type === 'expense') return sum + t.amount;
          return sum;
        }, 0);
      
      if (balanceAtDeadline > 0) {
        virtualTransactions.push({
          id: `virtual-div-july-${targetYear}`,
          category: 'Capital Contribution',
          amount: balanceAtDeadline * 0.09,
          description: `July Dividend (9% of ₱${balanceAtDeadline.toLocaleString()} Jan 5 Balance)`,
          type: 'income'
        });
      }
    } else if (monthIndex === 0) { // Jan
      const deadline = new Date(targetYear - 1, 6, 5); // July 5 of previous year
      const balanceAtDeadline = transactions
        .filter(t => t.category === 'Capital Contribution')
        .filter(t => {
          const tDate = parseISO(t.date);
          if (t.type === 'asset' && (
            (tDate.getFullYear() === targetYear - 1 && tDate.getMonth() >= 6) ||
            (tDate.getFullYear() === targetYear && tDate.getMonth() === 0 && tDate.getDate() < 5)
          )) {
            return true;
          }
          return tDate < deadline;
        })
        .reduce((sum, t) => {
          if (t.type === 'income') return sum - t.amount;
          if (t.type === 'asset' || t.type === 'expense') return sum + t.amount;
          return sum;
        }, 0);
      
      if (balanceAtDeadline > 0) {
        virtualTransactions.push({
          id: `virtual-div-jan-${targetYear}`,
          category: 'Capital Contribution',
          amount: balanceAtDeadline * 0.09,
          description: `Jan Dividend (9% of ₱${balanceAtDeadline.toLocaleString()} July 5 Balance)`,
          type: 'income'
        });
      }
    }

    return virtualTransactions;
  };

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem(RECURRING_KEY, JSON.stringify(recurringConfigs));
  }, [recurringConfigs]);

  const updateRecurringConfig = (id: string, updates: Partial<RecurringConfig>, monthStr?: string) => {
    // If it's a linked asset income, update the transaction's projectedIncome
    if (id.startsWith('asset-income-')) {
      const assetId = id.replace('asset-income-', '');
      setTransactions(prev => prev.map(t => {
        if (t.id === assetId) {
          const newValue = updates.amount ?? t.projectedIncome;
          
          if (monthStr) {
            // Update ONLY history for this month and forward (via getAssetEffectiveAmount logic)
            // We do NOT update the base projectedIncome to preserve past fallback values
            return {
              ...t,
              description: updates.name ?? t.description,
              monthlyProjectedIncome: { ...(t.monthlyProjectedIncome || {}), [monthStr]: newValue }
            };
          }

          return { 
            ...t, 
            description: updates.name ?? t.description,
            projectedIncome: newValue
          };
        }
        return t;
      }));
    } else {
      setRecurringConfigs(prev => prev.map(rc => {
        if (rc.id === id) {
          const newValue = updates.amount ?? rc.amount;

          if (monthStr) {
            // Update ONLY monthlyAmounts to preserve historical fallback (rc.amount)
            return {
              ...rc,
              ...updates, // We still update non-amount fields like 'name'
              amount: rc.amount, // Explicitly keep old amount
              monthlyAmounts: { ...(rc.monthlyAmounts || {}), [monthStr]: newValue }
            };
          }
          
          return { 
            ...rc, 
            ...updates, 
            amount: newValue
          };
        }
        return rc;
      }));
    }
  };

  const addRecurringConfig = (config: Omit<RecurringConfig, 'id'>, startMonth?: string) => {
    const monthStr = startMonth || format(new Date(), 'yyyy-MM');
    const newConfig: RecurringConfig = {
      ...config,
      id: crypto.randomUUID(),
      monthlyAmounts: { [monthStr]: config.amount },
      startDate: monthStr // New streams track their start point
    };
    setRecurringConfigs(prev => [...prev, newConfig]);
  };

  const deleteRecurringConfig = (id: string) => {
    setRecurringConfigs(prev => prev.filter(rc => rc.id !== id));
  };

  const addTransaction = (transaction: Omit<Transaction, 'id' | 'date'>, customDate?: string) => {
    const newTransaction: Transaction = {
      ...transaction,
      id: crypto.randomUUID(),
      date: customDate || format(new Date(), "yyyy-MM-dd'T'HH:mm:ss"),
    };

    // REAL-TIME SYNC: Update or create separate blueprints for different descriptions (streams)
    const targetDate = parseISO(newTransaction.date);
    const syncName = (transaction.description && transaction.description.trim()) 
      ? transaction.description.trim() 
      : (transaction.category || 'Uncategorized').trim();
    
    // Find matching transactions this month by this specific sync-name
    const allMatchingThisMonth = [newTransaction, ...transactions].filter(t => {
      const tSyncName = (t.description && t.description.trim()) ? t.description.trim() : (t.category || 'Uncategorized').trim();
      return tSyncName.toLowerCase() === syncName.toLowerCase() &&
             isSameMonth(parseISO(t.date), targetDate) &&
             !t.isVirtual;
    });
    
    const totalForStream = allMatchingThisMonth.reduce((sum, t) => sum + t.amount, 0);

    // Try to find matching config by name and type
    const matchingConfig = recurringConfigs.find(rc => 
      rc.name.toLowerCase().trim() === syncName.toLowerCase() &&
      rc.type === transaction.type
    );

    if (newTransaction.syncToAutomation) {
      if (matchingConfig) {
        const monthStr = format(targetDate, 'yyyy-MM');
        updateRecurringConfig(matchingConfig.id, { amount: totalForStream }, monthStr);
      } else if ((transaction.type === 'income' || transaction.type === 'expense') && transaction.category !== 'Debt') {
        const monthStr = format(targetDate, 'yyyy-MM');
        // Only create a new blueprint if the user explicitly wants to sync this new item
        addRecurringConfig({
          name: syncName,
          amount: totalForStream,
          frequency: 'monthly',
          type: transaction.type,
          isActive: true
        }, monthStr);
      }
    }

    setTransactions(prev => [newTransaction, ...prev]);
  };

  const copyMonthTransactions = (fromMonthStr: string, toMonthStr: string) => {
    setTransactions(current => {
      // Don't mirror virtual (auto-generated) transactions or asset value entries
      const sourceTransactions = current.filter(t => {
        const tDate = parseISO(t.date);
        return isValid(tDate) && format(tDate, 'yyyy-MM') === fromMonthStr && 
               !t.isVirtual && 
               t.type !== 'asset';
      });
      
      const newTransactions = sourceTransactions
        .filter(t => {
          // If it's a Debt with installments, check if we've already reached the limit
          if (t.category === 'Debt' && t.installments) {
            const sameDebtTransactions = current
              .filter(ct => ct.category === 'Debt' && ct.description === t.description)
              .sort((a, b) => {
                const dateA = parseISO(a.date);
                const dateB = parseISO(b.date);
                if (!isValid(dateA) || !isValid(dateB)) return 0;
                const dDiff = dateA.getTime() - dateB.getTime();
                if (dDiff !== 0) return dDiff;
                return a.id.localeCompare(b.id);
              });
            
            const currentIndex = sameDebtTransactions.findIndex(ct => ct.id === t.id) + 1;
            return currentIndex < t.installments;
          }
          return true;
        })
        .map(t => {
          const d = parseISO(t.date);
          const [y, m] = toMonthStr.split('-').map(Number);
          const targetMonth = m - 1;
          
          const newDate = new Date(d);
          newDate.setFullYear(y);
          newDate.setMonth(targetMonth);
          
          // Handle date overflow (e.g., Jan 31 -> Feb 28)
          if (newDate.getMonth() !== targetMonth) {
            newDate.setDate(0);
          }

          return {
            ...t,
            id: crypto.randomUUID(),
            date: format(newDate, "yyyy-MM-dd'T'HH:mm:ss"),
            installments: t.installments // Explicitly keep installments if present
          };
        });

      return [...newTransactions, ...current];
    });
  };

  const getAllTimeStats = (upToDate?: Date) => {
    const today = new Date();
    
    // Find the latest date among all transactions to ensure we project up to the "edge" of recorded history
    const latestTransactionDate = transactions.length > 0
      ? transactions.reduce((max, t) => {
          const d = parseISO(t.date);
          return isBefore(max, d) ? d : max;
        }, parseISO(transactions[0].date))
      : today;

    // The boundary for projections is whichever is later: today or the latest manual transaction
    const endBoundary = upToDate || (isBefore(today, latestTransactionDate) ? latestTransactionDate : today);
    const referenceDate = endBoundary;
    
    const filteredTransactions = transactions.filter(t => 
      isBefore(parseISO(t.date), referenceDate) || isSameMonth(parseISO(t.date), referenceDate)
    );

    const rawIncome = filteredTransactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);

    const rawExpenses = filteredTransactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    
    // Calculate total projected amounts by iterating through all months from history start
    let totalProjectedIncome = 0;
    let totalProjectedExpense = 0;

    const oldestTransaction = transactions.length > 0 
      ? transactions.reduce((min, t) => isBefore(parseISO(t.date), parseISO(min.date)) ? t : min)
      : null;

    if (oldestTransaction) {
      const startOfHistory = startOfMonth(parseISO(oldestTransaction.date));
      const endOfHistory = startOfMonth(referenceDate);
      let currentMonth = startOfHistory;
      
      while (isBefore(currentMonth, endOfHistory) || isSameMonth(currentMonth, endOfHistory)) {
        const monthStr = format(currentMonth, 'yyyy-MM');
        
        // Regular Recurring & Asset Projections
        const projectedIncomeItems = getProjectedIncomeForMonth(monthStr);
        totalProjectedIncome += projectedIncomeItems.reduce((sum, pt) => sum + pt.amount, 0);
        
        // Recurring Expenses & Debt Projections
        const projectedExpenseItems = getProjectedExpensesForMonth(monthStr);
        totalProjectedExpense += projectedExpenseItems.reduce((sum, pe) => sum + pe.amount, 0);

        currentMonth = addMonths(currentMonth, 1);
      }
    }

    const income = rawIncome + totalProjectedIncome;
    const expenses = rawExpenses + totalProjectedExpense;
    
    return {
      totalIncome: income,
      totalExpenses: expenses,
      netSavings: income - expenses,
      totalProjectedIncome,
      totalProjectedExpense
    };
  };


  const getAnnualStats = (yearStr: string) => {
    const yearly = transactions.filter(t => {
      const tDate = parseISO(t.date);
      return isValid(tDate) && format(tDate, 'yyyy') === yearStr;
    });
    
    // Group by month
    const monthsData = Array.from({ length: 12 }, (_, i) => {
      const monthPrefix = `${yearStr}-${String(i + 1).padStart(2, '0')}`;
      const monthTransactions = yearly.filter(t => t.date.startsWith(monthPrefix));
      const rawInflow = monthTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
      const projectedTrans = getProjectedIncomeForMonth(monthPrefix);
      const projectedExp = getProjectedExpensesForMonth(monthPrefix);
      
      const projectedIncome = projectedTrans.reduce((sum, pt) => sum + pt.amount, 0);
      const income = rawInflow + projectedIncome;
      
      const realExpenses = monthTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
      const virExpenses = projectedExp.reduce((sum, pe) => sum + pe.amount, 0);
      const expenses = realExpenses + virExpenses;
      
      return {
        month: format(new Date(Number(yearStr), i), 'MMM'),
        monthFull: format(new Date(Number(yearStr), i), 'MMMM'),
        income,
        expenses,
        balance: income - expenses
      };
    });

    const totalIncome = monthsData.reduce((sum, m) => sum + m.income, 0);
    const totalExpenses = monthsData.reduce((sum, m) => sum + m.expenses, 0);
    
    // Calculate cumulative savings up to the end of this year
    const endOfYear = new Date(Number(yearStr), 11, 31);
    const cumulativeStats = getAllTimeStats(endOfYear);

    return {
      monthsData,
      totalIncome: cumulativeStats.totalIncome,
      totalExpenses: cumulativeStats.totalExpenses,
      netSavings: cumulativeStats.netSavings
    };
  };

  const clearAllTransactions = () => {
    setTransactions([]);
    setRecurringConfigs(DEFAULT_RECURRING);
  };

  const clearMonthTransactions = (monthStr: string) => { // format: YYYY-MM
    setTransactions(prev => prev.filter(t => {
      const tDate = parseISO(t.date);
      return !(isValid(tDate) && format(tDate, 'yyyy-MM') === monthStr);
    }));
  };

  const getTotalDebt = () => {
    // We calculate "Outstanding Debt" (Future payments only)
    const now = startOfMonth(new Date());
    let totalOutstanding = 0;

    // Group real debt transactions to find start dates and installments
    const debtGroups = new Map<string, Transaction[]>();
    transactions.forEach(t => {
      if (t.category === 'Debt' && t.type === 'expense' && t.installments) {
        const baseDesc = (t.description || 'General Debt').replace(/\s*\(\d+\/\d+\)\s*$/, '').trim() || 'General Debt';
        const list = debtGroups.get(baseDesc) || [];
        list.push(t);
        debtGroups.set(baseDesc, list);
      }
    });

    debtGroups.forEach((group) => {
      // Find the oldest transaction for this debt to establish the starting point
      const anchor = group
        .filter(t => !t.isVirtual)
        .sort((a, b) => parseISO(a.date).getTime() - parseISO(b.date).getTime())[0];
      
      if (!anchor) return;

      const startDate = startOfMonth(parseISO(anchor.date));
      const installments = anchor.installments || 0;
      
      // Total months from start to now (current index being paid)
      const currentMonthIndex = differenceInCalendarMonths(now, startDate);
      
      if (currentMonthIndex < installments) {
          // Check if we've already paid the current month
          const paidThisMonth = group.some(t => 
            !t.isVirtual && isSameMonth(parseISO(t.date), now)
          );

          const remainingMonths = Math.max(0, installments - (currentMonthIndex + (paidThisMonth ? 1 : 0)));
          totalOutstanding += remainingMonths * anchor.amount;
      }
    });

    return totalOutstanding;
  };

  const getTotalPaidDebt = (referenceDate: Date = new Date()) => {
    // Total PAID includes real transactions + any past virtual installments that were due
    const targetPoint = startOfMonth(referenceDate);
    
    // Group real debt transactions
    const debtGroups = new Map<string, Transaction[]>();
    transactions.forEach(t => {
      if (t.category === 'Debt' && t.type === 'expense' && t.installments) {
        const baseDesc = (t.description || 'General Debt').replace(/\s*\(\d+\/\d+\)\s*$/, '').trim() || 'General Debt';
        const list = debtGroups.get(baseDesc) || [];
        list.push(t);
        debtGroups.set(baseDesc, list);
      }
    });

    let totalPaid = 0;
    
    debtGroups.forEach((group) => {
      const anchor = group
        .filter(t => !t.isVirtual)
        .sort((a, b) => parseISO(a.date).getTime() - parseISO(b.date).getTime())[0];
      
      if (!anchor) return;

      const startDate = startOfMonth(parseISO(anchor.date));
      const installments = anchor.installments || 0;
      
      // All installments from startDate up to the "Reference Date"
      const monthsSinceStart = differenceInCalendarMonths(targetPoint, startDate);
      
      // Real payments for this debt
      const realPaidAmount = group.filter(t => !t.isVirtual).reduce((sum, t) => sum + t.amount, 0);
      
      // Total amount that SHOULD have been paid by the target point. 
      // We use +1 to include the current month as automatically "paid"
      const monthsPassed = Math.max(0, Math.min(installments, monthsSinceStart + 1));
      const expectedPaidByNow = monthsPassed * anchor.amount;
      
      // Use the higher of the two
      totalPaid += Math.max(realPaidAmount, expectedPaidByNow);
    });

    return totalPaid;
  };

  const getTotalDebtPortfolio = () => {
    // Total Commitment (Initial Principal)
    const debtGroups = new Map<string, Transaction[]>();
    transactions.forEach(t => {
      if (t.category === 'Debt' && t.type === 'expense' && t.installments) {
        const baseDesc = (t.description || 'General Debt').replace(/\s*\(\d+\/\d+\)\s*$/, '').trim() || 'General Debt';
        const list = debtGroups.get(baseDesc) || [];
        list.push(t);
        debtGroups.set(baseDesc, list);
      }
    });

    let totalPrincipal = 0;
    debtGroups.forEach((group) => {
      const anchor = group
        .filter(t => !t.isVirtual)
        .sort((a, b) => parseISO(a.date).getTime() - parseISO(b.date).getTime())[0];
      
      if (anchor) {
        totalPrincipal += (anchor.installments || 0) * anchor.amount;
      }
    });

    return totalPrincipal;
  };

  const deleteTransaction = (id: string) => {
    if (id.startsWith('virtual-')) {
      const parts = id.split('-');
      // Format: virtual-type-month-configId
      // parts[1] is 'inc' or 'exp' or 'ast'
      const monthStr = `${parts[2]}-${parts[3]}`; // yyyy-MM
      const configOrAssetId = parts.slice(4).join('-');
      
      if (parts[1] === 'ast') {
        // It's a virtual asset income
        updateRecurringConfig(`asset-income-${configOrAssetId}`, { amount: 0 }, monthStr);
      } else if (parts[1] === 'debt') {
        // Find the source debt to get its description
        const sourceTx = transactions.find(t => t.id === configOrAssetId);
        if (sourceTx) {
          const baseDesc = (sourceTx.description || 'General Debt').replace(/\s*\(\d+\/\d+\)\s*$/, '').trim() || 'General Debt';
          addTransaction({
            amount: 0,
            category: 'Debt',
            description: baseDesc,
            type: 'expense'
          }, `${monthStr}-01T00:00:00`);
        }
      } else if (parts[1] === 'inc' || parts[1] === 'exp') {
        // It's a recurring config (salary, utilities, etc.)
        updateRecurringConfig(configOrAssetId, { amount: 0 }, monthStr);
      }
      return;
    }
    setTransactions(prev => prev.filter(t => t.id !== id));
  };

  const getMonthlyStats = (monthStr: string) => { // format: YYYY-MM
    const filtered = transactions.filter(t => {
      const tDate = parseISO(t.date);
      return isValid(tDate) && format(tDate, 'yyyy-MM') === monthStr;
    });
    const rawIncome = filtered.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    
    const projectedTrans = getProjectedIncomeForMonth(monthStr);
    const projectedExp = getProjectedExpensesForMonth(monthStr);
    
    const projectedIncome = projectedTrans.reduce((sum, pt) => sum + pt.amount, 0);
    const income = rawIncome + projectedIncome;
    
    const realExpenses = filtered.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const virExpenses = projectedExp.reduce((sum, pe) => sum + pe.amount, 0);
    const expenses = realExpenses + virExpenses;
    
    // Add virtual transactions to the list for the UI
    const virtualIncItems: Transaction[] = projectedTrans.map((pt) => ({
      id: pt.id,
      amount: pt.amount,
      category: pt.category,
      description: pt.description,
      type: pt.type,
      date: `${monthStr}-01T00:00:00.000Z`,
      isVirtual: true
    }));

    const virtualExpItems: Transaction[] = projectedExp.map((pe) => ({
      id: pe.id,
      amount: pe.amount,
      category: pe.category,
      description: pe.description,
      type: pe.type,
      date: `${monthStr}-01T00:00:00.000Z`,
      isVirtual: true,
      installments: pe.installments,
      currentInstallment: pe.currentInstallment
    }));

    return {
      income,
      projectedIncome,
      expenses,
      virtualExpenses: virExpenses,
      balance: income - expenses,
      transactions: [...virtualIncItems, ...virtualExpItems, ...filtered].sort((a, b) => {
        const dateA = new Date(a.date).getTime();
        const dateB = new Date(b.date).getTime();
        return dateB - dateA;
      })
    };
  };

  const getChartData = (monthStr: string) => {
    const filtered = transactions.filter(t => {
      const tDate = parseISO(t.date);
      return isValid(tDate) && format(tDate, 'yyyy-MM') === monthStr && !t.isVirtual;
    });
    
    // Include projected (automated) expenses
    const projectedExp = getProjectedExpensesForMonth(monthStr);
    
    const categories: Record<string, number> = {};
    
    // Real expenses
    filtered.filter(t => t.type === 'expense').forEach(t => {
      categories[t.category] = (categories[t.category] || 0) + t.amount;
    });

    // Projected expenses (Automated recurring + Debts)
    projectedExp.forEach(pe => {
      categories[pe.category] = (categories[pe.category] || 0) + pe.amount;
    });

    return Object.entries(categories).map(([name, value]) => ({ name, value }));
  };

  const getPortfolioStats = () => {
    const apartments = transactions.filter(t => t.category === 'Apartment Construction');
    const lots = transactions.filter(t => t.category === 'Buying Lot');
    const capContrib = transactions.filter(t => t.category === 'Capital Contribution');
    
    const calculateValue = (list: Transaction[], isStrictProperty: boolean = false) => list.reduce((sum, t) => {
      // Income (Rent) for properties should not decrease the underlying asset value in this calculation
      if (t.type === 'income') return isStrictProperty ? sum : sum - t.amount;
      if (t.type === 'asset' || t.type === 'expense') return sum + t.amount;
      return sum;
    }, 0);

    const totalValue = 
      calculateValue(apartments, true) + 
      calculateValue(lots, true) + 
      calculateValue(capContrib, false);
    
    // Count unique properties by description to avoid double counting installment payments as separate assets
    const uniqueApartments = new Set(apartments.map(t => (t.description || 'Unnamed Apartment').toLowerCase().trim())).size;
    const uniqueLots = new Set(lots.map(t => (t.description || 'Unnamed Lot').toLowerCase().trim())).size;

    return {
      apartmentCount: uniqueApartments,
      lotCount: uniqueLots,
      ccCount: capContrib.length,
      totalAssets: uniqueApartments + uniqueLots + capContrib.length,
      totalPropertyValue: totalValue
    };
  };

  const getPropertyBoardStats = (upToDate?: Date) => {
    const referenceDate = upToDate || new Date();

    // 1. Capital Contribution
    const ccTransactions = transactions.filter(t => t.category === 'Capital Contribution');
    const ccValue = ccTransactions
      .filter(t => isBefore(parseISO(t.date), referenceDate) || isSameMonth(parseISO(t.date), referenceDate))
      .reduce((sum, t) => {
        if (t.type === 'income') return sum - t.amount;
        if (t.type === 'asset' || t.type === 'expense') return sum + t.amount;
        return sum;
      }, 0);
    
    let ccIncome = 0;
    const oldestCC = ccTransactions.length > 0 
      ? ccTransactions.reduce((min, t) => isBefore(parseISO(t.date), parseISO(min.date)) ? t : min)
      : null;

    if (oldestCC) {
      const startYear = parseISO(oldestCC.date).getFullYear();
      const endYear = referenceDate.getFullYear();
      for (let year = startYear; year <= endYear; year++) {
        // July Dividend
        const julyDeadline = new Date(year, 0, 5);
        const julyPaymentDate = new Date(year, 6, 1);
        if (isBefore(julyDeadline, referenceDate) && (isBefore(julyPaymentDate, referenceDate) || isSameMonth(julyPaymentDate, referenceDate))) {
          const balance = ccTransactions.filter(t => {
            const tDate = parseISO(t.date);
            if (t.type === 'asset' && tDate.getFullYear() === year && tDate.getMonth() < 6) return true;
            return tDate < julyDeadline;
          }).reduce((sum, t) => {
            if (t.type === 'income') return sum - t.amount;
            if (t.type === 'asset' || t.type === 'expense') return sum + t.amount;
            return sum;
          }, 0);
          ccIncome += balance * 0.09;
        }
        // Jan Dividend
        const janDeadline = new Date(year - 1, 6, 5);
        const janPaymentDate = new Date(year, 0, 1);
        if (isBefore(janDeadline, referenceDate) && (isBefore(janPaymentDate, referenceDate) || isSameMonth(janPaymentDate, referenceDate))) {
          const balance = ccTransactions.filter(t => {
            const tDate = parseISO(t.date);
            if (t.type === 'asset' && (
              (tDate.getFullYear() === year - 1 && tDate.getMonth() >= 6) ||
              (tDate.getFullYear() === year && tDate.getMonth() === 0 && tDate.getDate() < 5)
            )) return true;
            return tDate < janDeadline;
          }).reduce((sum, t) => {
            if (t.type === 'income') return sum - t.amount;
            if (t.type === 'asset' || t.type === 'expense') return sum + t.amount;
            return sum;
          }, 0);
          ccIncome += balance * 0.09;
        }
      }
    }

    // 2. Apartments
    const aptTransactions = transactions.filter(t => t.category === 'Apartment Construction');
    const aptValue = aptTransactions
      .filter(t => isBefore(parseISO(t.date), referenceDate) || isSameMonth(parseISO(t.date), referenceDate))
      .reduce((sum, t) => {
        if (t.type === 'income') return sum - t.amount;
        if (t.type === 'asset' || t.type === 'expense') return sum + t.amount;
        return sum;
      }, 0);
    
    const aptIncome = aptTransactions.reduce((total, t) => {
      if (t.projectedIncome) {
        if (t.type === 'asset') {
          const assetDate = parseISO(t.date);
          if (isBefore(assetDate, referenceDate) || isSameMonth(assetDate, referenceDate)) {
            const months = differenceInCalendarMonths(referenceDate, assetDate) + 1;
            return total + (months * t.projectedIncome);
          }
        } else if (t.type === 'expense' && t.constructionMonths) {
          const constructionStartDate = parseISO(t.date);
          const incomeStartDate = addMonths(constructionStartDate, t.constructionMonths);
          if (isBefore(incomeStartDate, referenceDate) || isSameMonth(incomeStartDate, referenceDate)) {
            const months = differenceInCalendarMonths(referenceDate, incomeStartDate) + 1;
            return total + (months * t.projectedIncome);
          }
        }
      }
      return total;
    }, 0);

    const aptMonthlyIncome = aptTransactions.reduce((total, t) => {
      if (t.projectedIncome) {
        if (t.type === 'asset') {
          const assetDate = parseISO(t.date);
          if (isBefore(assetDate, referenceDate) || isSameMonth(assetDate, referenceDate)) {
            return total + t.projectedIncome;
          }
        } else if (t.type === 'expense' && t.constructionMonths) {
          const constructionStartDate = parseISO(t.date);
          const incomeStartDate = addMonths(constructionStartDate, t.constructionMonths);
          if (isBefore(incomeStartDate, referenceDate) || isSameMonth(incomeStartDate, referenceDate)) {
            return total + t.projectedIncome;
          }
        }
      }
      return total;
    }, 0);

    // 3. Lots
    const lotTransactions = transactions.filter(t => t.category === 'Buying Lot');
    const lotValue = lotTransactions
      .filter(t => isBefore(parseISO(t.date), referenceDate) || isSameMonth(parseISO(t.date), referenceDate))
      .reduce((sum, t) => {
        if (t.type === 'income') return sum - t.amount;
        if (t.type === 'asset' || t.type === 'expense') return sum + t.amount;
        return sum;
      }, 0);
    // Lots have no projected income logic currently defined in requirements, so income is 0
    const lotIncome = 0;

    // 4. Expected Interest for Capital Contribution (Next upcoming dividend)
    let expectedInterest = 0;
    const refYear = referenceDate.getFullYear();
    const refMonth = referenceDate.getMonth();

    // If before July 1st of current year, next is July Dividend (Deadline Jan 5 of current year)
    if (refMonth < 6) {
      const deadline = new Date(refYear, 0, 5);
      const balance = ccTransactions.filter(t => {
        const tDate = parseISO(t.date);
        if (t.type === 'asset' && tDate.getFullYear() === refYear && tDate.getMonth() < 6) return true;
        return tDate < deadline;
      }).reduce((sum, t) => {
        if (t.type === 'income') return sum - t.amount;
        if (t.type === 'asset' || t.type === 'expense') return sum + t.amount;
        return sum;
      }, 0);
      expectedInterest = balance * 0.09;
    } else {
      // If after July 1st, next is Jan Dividend (Deadline July 5 of current year)
      const deadline = new Date(refYear, 6, 5);
      const balance = ccTransactions.filter(t => {
        const tDate = parseISO(t.date);
        if (t.type === 'asset' && (
          (tDate.getFullYear() === refYear && tDate.getMonth() >= 6) ||
          (tDate.getFullYear() === refYear + 1 && tDate.getMonth() === 0 && tDate.getDate() < 5)
        )) return true;
        return tDate < deadline;
      }).reduce((sum, t) => {
        if (t.type === 'income') return sum - t.amount;
        if (t.type === 'asset' || t.type === 'expense') return sum + t.amount;
        return sum;
      }, 0);
      expectedInterest = balance * 0.09;
    }

    return {
      capitalContribution: { value: ccValue, income: ccIncome, dividendRate: 0.09, expectedInterest },
      apartments: { value: aptValue, income: aptIncome, monthlyIncome: aptMonthlyIncome },
      lots: { value: lotValue, income: lotIncome }
    };
  };

  return {
    transactions,
    addTransaction,
    copyMonthTransactions,
    getAnnualStats,
    getAllTimeStats,
    getTotalDebt,
    getTotalDebtPortfolio,
    getTotalPaidDebt,
    clearAllTransactions,
    clearMonthTransactions,
    deleteTransaction,
    getMonthlyStats,
    getChartData,
    getPortfolioStats,
    getPropertyBoardStats,
    getProjectedExpensesForMonth,
    getProjectedIncomeForMonth,
    getEffectiveAmount,
    recurringConfigs: allRecurringConfigs,
    updateRecurringConfig,
    addRecurringConfig,
    deleteRecurringConfig
  };
}
