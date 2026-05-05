/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type TransactionType = 'income' | 'expense' | 'asset';

export interface Transaction {
  id: string;
  amount: number;
  category: string;
  description: string;
  date: string; // ISO string
  type: TransactionType;
  isVirtual?: boolean;
  syncToAutomation?: boolean;
  installments?: number; // Optional total installments
  currentInstallment?: number; // Current installment index
  constructionMonths?: number;
  projectedIncome?: number;
  monthlyProjectedIncome?: Record<string, number>;
}

export interface RecurringConfig {
  id: string;
  name: string;
  amount: number;
  frequency: 'monthly' | 'yearly';
  type: 'income' | 'expense';
  isActive: boolean;
  monthlyAmounts?: Record<string, number>;
  startDate?: string;
}
