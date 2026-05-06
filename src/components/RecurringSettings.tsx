/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { RecurringConfig } from '../types';
import { Settings, Save, X, Edit3, Building2, Trash2, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface RecurringSettingsProps {
  configs: RecurringConfig[];
  debtAutomations?: any[]; // For automated debt display
  onUpdate: (id: string, updates: Partial<RecurringConfig>, monthStr?: string) => void;
  onAdd: (config: Omit<RecurringConfig, 'id'>) => void;
  onDelete: (id: string) => void;
  onClose?: () => void;
  currentMonth?: Date;
}

interface ConfigListProps {
  title: string;
  items: RecurringConfig[];
  colorClass: string;
  type: 'income' | 'expense';
  showAddForm: 'income' | 'expense' | null;
  setShowAddForm: (type: 'income' | 'expense' | null) => void;
  newName: string;
  setNewName: (val: string) => void;
  newAmount: string;
  setNewAmount: (val: string) => void;
  handleAdd: (type: 'income' | 'expense') => void;
  isEditing: string | null;
  setIsEditing: (id: string | null) => void;
  editName: string;
  setEditName: (val: string) => void;
  editValue: string;
  setEditValue: (val: string) => void;
  handleSave: (id: string) => void;
  handleStartEdit: (rc: RecurringConfig) => void;
  onDelete: (id: string) => void;
}

const ConfigList = ({ 
  title, items, colorClass, type, showAddForm, setShowAddForm, 
  newName, setNewName, newAmount, setNewAmount, handleAdd,
  isEditing, setIsEditing, editName, setEditName, editValue, setEditValue,
  handleSave, handleStartEdit, onDelete
}: ConfigListProps) => (
  <div className="space-y-4">
    <div className="flex items-center justify-between border-b border-[var(--border-primary)] pb-2 mb-4">
      <h4 className="text-[9px] uppercase tracking-widest font-black text-[var(--text-secondary)] opacity-70">{title}</h4>
      <button 
        onClick={() => setShowAddForm(type)}
        className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] rounded transition-all"
        title="Add Blueprint"
      >
        <Plus size={12} />
      </button>
    </div>

    <AnimatePresence mode="popLayout">
      {showAddForm === type && (
        <motion.div 
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="overflow-hidden"
        >
          <div className="p-4 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl space-y-3 mb-6">
            <div className="space-y-2">
              <input 
                type="text" 
                placeholder="Category Name (e.g. Salary 2)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--text-secondary)]"
                autoFocus
              />
              <input 
                type="number" 
                placeholder="Monthly Amount"
                inputMode="decimal"
                step="0.01"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded px-3 py-2 text-xs text-[var(--text-primary)] font-mono outline-none focus:border-[var(--text-secondary)]"
              />
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button 
                onClick={() => handleAdd(type)}
                className="flex-1 py-2 bg-[var(--text-primary)] text-[var(--bg-primary)] text-[9px] font-bold uppercase tracking-widest rounded hover:opacity-90"
              >
                Create Blueprint
              </button>
              <button 
                onClick={() => setShowAddForm(null)}
                className="px-3 py-2 text-[var(--text-secondary)] text-[9px] font-bold uppercase tracking-widest hover:text-[var(--text-primary)]"
              >
                Cancel
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>

    <div className="space-y-3">
      {items.length === 0 ? (
        <p className="text-[10px] text-[var(--text-secondary)] opacity-70 italic py-4 text-center font-medium">No active blueprints.</p>
      ) : (
        items.map(rc => {
          const isLinked = (rc as any).isLinkedToAsset;
          return (
            <motion.div 
              layout
              key={rc.id} 
              className="flex items-center justify-between group"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "w-1 h-5 rounded-full", 
                  rc.amount > 0 ? colorClass : "bg-[var(--text-muted)]",
                  isLinked && "bg-blue-400"
                )} />
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold text-[var(--text-primary)] opacity-90">{rc.name}</p>
                    {isLinked && (
                      <span className="text-[7px] bg-blue-400/20 text-blue-400 border border-blue-400/20 px-1 py-0.5 rounded flex items-center gap-1 font-bold tracking-widest uppercase">
                        <Building2 size={8} /> Linked
                      </span>
                    )}
                  </div>
                  <p className="text-[8px] text-[var(--text-secondary)] opacity-70 uppercase tracking-widest leading-none mt-1 font-bold">
                    {isLinked ? 'Automated from Assets' : 'Projected Stream'}
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-3">
                {isEditing === rc.id ? (
                  <motion.div 
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-[var(--bg-card)] p-4 rounded-2xl border border-[var(--border-primary)] shadow-xl w-full sm:w-auto"
                  >
                    <div className="flex flex-col sm:flex-row gap-2 flex-1">
                      <input 
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Name"
                        className="bg-[var(--bg-primary)] px-3 py-2 text-xs text-[var(--text-primary)] rounded-lg border border-[var(--border-primary)] outline-none w-full sm:w-32"
                      />
                      <div className="flex items-center gap-2 bg-[var(--bg-primary)] rounded-lg border border-[var(--border-primary)] px-3 py-2 shrink-0">
                        <span className="text-[10px] text-[var(--text-secondary)] font-mono">₱</span>
                        <input 
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          className="bg-transparent text-xs text-[var(--text-primary)] font-mono w-full sm:w-24 outline-none"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => handleSave(rc.id)} 
                        className="flex-1 sm:flex-none px-4 py-2 bg-[var(--text-primary)] text-[var(--bg-primary)] rounded-lg text-[9px] font-bold uppercase tracking-widest hover:bg-emerald-400 transition-all"
                      >
                        Update
                      </button>
                      <button onClick={() => setIsEditing(null)} className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                        <X size={16} />
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <div className="flex items-center gap-3">
                    <p className={cn("text-xs font-mono", rc.amount > 0 ? "text-[var(--text-primary)] font-bold opacity-90" : "text-[var(--text-secondary)] opacity-70 font-bold italic text-[8px]")}>
                      {rc.amount > 0 ? `₱${rc.amount.toLocaleString()}` : "₱0.00"}
                    </p>
                    <div className="flex items-center gap-1">
                      <button 
                        onClick={() => handleStartEdit(rc)}
                        className="p-1.5 text-[var(--text-muted)] group-hover:text-[var(--text-secondary)] hover:bg-[var(--bg-card)] rounded transition-all"
                      >
                        <Edit3 size={12} />
                      </button>
                      {!isLinked && (
                        <button 
                          onClick={() => onDelete(rc.id)}
                          className="p-1.5 text-[var(--text-muted)] group-hover:text-rose-400 hover:bg-rose-400/10 rounded transition-all"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })
      )}
    </div>
  </div>
);

export default function RecurringSettings({ configs, debtAutomations = [], onUpdate, onAdd, onDelete, onClose, currentMonth }: RecurringSettingsProps) {
  const [isEditing, setIsEditing] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [editName, setEditName] = useState<string>('');
  const [showAddForm, setShowAddForm] = useState<'income' | 'expense' | null>(null);
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('');

  const handleStartEdit = (rc: RecurringConfig) => {
    setIsEditing(rc.id);
    setEditValue(rc.amount.toString());
    setEditName(rc.name);
  };

  const handleSave = (id: string) => {
    const monthStr = currentMonth ? format(currentMonth, 'yyyy-MM') : undefined;
    onUpdate(id, { name: editName, amount: parseFloat(editValue) || 0 }, monthStr);
    setIsEditing(null);
  };

  const handleAdd = (type: 'income' | 'expense') => {
    if (!newName) return;
    onAdd({
      name: newName,
      amount: parseFloat(newAmount) || 0,
      frequency: 'monthly',
      type,
      isActive: true
    });
    setNewName('');
    setNewAmount('');
    setShowAddForm(null);
  };

  const incomeConfigs = configs.filter(c => c.type === 'income');
  const expenseConfigs = configs.filter(c => c.type === 'expense');

  return (
    <div className="space-y-8">
      <section className="bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl p-6 md:p-8 shadow-2xl">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-2">
            <Settings size={14} className="text-emerald-700 dark:text-emerald-400" />
            <h3 className="text-[10px] uppercase tracking-[0.2em] text-[var(--text-secondary)] font-bold">Automation Blueprints</h3>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:block px-3 py-1 bg-emerald-500/10 rounded-full border border-emerald-500/20">
              <p className="text-[9px] text-emerald-700 dark:text-emerald-400 font-black tracking-widest uppercase">Smart Sync Active</p>
            </div>
            {onClose && (
              <button 
                onClick={onClose}
                className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          <ConfigList 
            title="Inflow Streams" 
            items={incomeConfigs} 
            colorClass="bg-emerald-400" 
            type="income"
            showAddForm={showAddForm}
            setShowAddForm={setShowAddForm}
            newName={newName}
            setNewName={setNewName}
            newAmount={newAmount}
            setNewAmount={setNewAmount}
            handleAdd={handleAdd}
            isEditing={isEditing}
            setIsEditing={setIsEditing}
            editName={editName}
            setEditName={setEditName}
            editValue={editValue}
            setEditValue={setEditValue}
            handleSave={handleSave}
            handleStartEdit={handleStartEdit}
            onDelete={onDelete}
          />
          <div className="space-y-12">
            <ConfigList 
              title="Fixed Outflow" 
              items={expenseConfigs} 
              colorClass="bg-rose-400" 
              type="expense"
              showAddForm={showAddForm}
              setShowAddForm={setShowAddForm}
              newName={newName}
              setNewName={setNewName}
              newAmount={newAmount}
              setNewAmount={setNewAmount}
              handleAdd={handleAdd}
              isEditing={isEditing}
              setIsEditing={setIsEditing}
              editName={editName}
              setEditName={setEditName}
              editValue={editValue}
              setEditValue={setEditValue}
              handleSave={handleSave}
              handleStartEdit={handleStartEdit}
              onDelete={onDelete}
            />
            
            {debtAutomations.length > 0 && (
              <div className="space-y-4 pt-6 border-t border-[var(--border-primary)]">
                <div className="flex items-center justify-between border-b border-[var(--border-primary)] pb-2 mb-4">
                  <h4 className="text-[9px] uppercase tracking-widest font-bold text-rose-400/60">Debt Redemptions (Scheduled)</h4>
                </div>
                <div className="space-y-3">
                  {debtAutomations.map(da => (
                    <div key={da.id} className="flex items-center justify-between group">
                      <div className="flex items-center gap-3">
                        <div className="w-1 h-5 rounded-full bg-rose-400/20" />
                        <div>
                          <p className="text-xs font-bold text-[var(--text-secondary)]">{da.description || 'Debt Redemption'}</p>
                          <p className="text-[8px] text-[var(--text-secondary)] opacity-80 uppercase tracking-widest leading-none mt-1 font-black">
                            Installment Plan • {da.currentInstallment}/{da.installments}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs font-mono text-[var(--text-secondary)] opacity-70 font-bold italic">
                        ₱{da.amount.toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        
        <div className="mt-10 pt-6 border-t border-[var(--border-primary)]">
          <p className="text-[10px] text-[var(--text-secondary)] opacity-80 italic leading-relaxed max-w-2xl font-medium">
            * Blueprints are virtual projections starting every month. Manual entries for the same category will supersede these blueprints. 
            Smart Sync updates your blueprints when you record your first transaction of the month to reflect changing amounts.
          </p>
        </div>
      </section>
    </div>
  );
}
