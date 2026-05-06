import React from 'react';
import { motion } from 'motion/react';
import { Building2, Landmark, Map, TrendingUp } from 'lucide-react';

interface PropertyStat {
  value: number;
  income: number;
  monthlyIncome?: number;
  dividendRate?: number;
  expectedInterest?: number;
}

interface PropertyBoardProps {
  stats: {
    capitalContribution: PropertyStat;
    apartments: PropertyStat;
    lots: PropertyStat;
  };
}

const PropertyBoard: React.FC<PropertyBoardProps> = ({ stats }) => {
  const properties = [
    {
      title: 'Capital Contribution',
      value: stats.capitalContribution.value,
      income: stats.capitalContribution.income,
      expected: stats.capitalContribution.expectedInterest,
      expectedLabel: 'Expected Next',
      rate: stats.capitalContribution.dividendRate ? `${(stats.capitalContribution.dividendRate * 100).toFixed(0)}% Dividend Rate` : null,
      icon: <Landmark className="w-5 h-5 text-amber-500" />,
      color: 'from-[var(--prop-amber)] to-transparent',
      borderColor: 'border-[var(--prop-border-amber)]'
    },
    {
      title: 'Apartments',
      value: stats.apartments.value,
      income: stats.apartments.income,
      expected: stats.apartments.monthlyIncome,
      expectedLabel: 'Monthly Yield',
      rate: stats.apartments.monthlyIncome ? `₱${stats.apartments.monthlyIncome.toLocaleString()} / mo` : null,
      icon: <Building2 className="w-5 h-5 text-blue-500" />,
      color: 'from-[var(--prop-blue)] to-transparent',
      borderColor: 'border-[var(--prop-border-blue)]'
    },
    {
      title: 'Lots',
      value: stats.lots.value,
      income: stats.lots.income,
      rate: null,
      icon: <Map className="w-5 h-5 text-emerald-500" />,
      color: 'from-[var(--prop-emerald)] to-transparent',
      borderColor: 'border-[var(--prop-border-emerald)]'
    }
  ];

  const totalValue = properties.reduce((sum, p) => sum + p.value, 0);
  const totalIncome = properties.reduce((sum, p) => sum + p.income, 0);

  return (
    <div id="property-board" className="space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-8 h-[1px] bg-emerald-400/50 hidden sm:block"></div>
            <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] tracking-tight uppercase italic">
              Portfolio
              <span className="text-emerald-600 dark:text-emerald-400 ml-1">_</span>
              Protocol
            </h2>
          </div>
          <p className="text-[var(--text-secondary)] opacity-80 text-[10px] sm:text-xs uppercase tracking-widest font-black">Comprehensive Asset & Yield Management</p>
        </div>
        <div className="flex items-center gap-2">
           <span className="text-[10px] uppercase tracking-widest bg-emerald-400/10 px-3 py-1.5 rounded-full text-emerald-700 dark:text-emerald-400 font-black border border-emerald-400/20">Active Analysis</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {properties.map((prop, idx) => (
          <motion.div
            key={prop.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className={`relative p-5 rounded-2xl border ${prop.borderColor} bg-gradient-to-br ${prop.color} group overflow-hidden`}
          >
            {/* Background Accent */}
            <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-[var(--text-primary)] rounded-full blur-2xl group-hover:opacity-10 transition-all opacity-5" />
            
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-primary)] group-hover:border-emerald-400 transition-all">
                    {prop.icon}
                  </div>
                  <h3 className="text-sm font-medium text-[var(--text-primary)]">{prop.title}</h3>
                </div>
                {prop.rate && (
                  <span className="text-[10px] font-bold text-[var(--text-secondary)] opacity-80 px-2 py-1 bg-[var(--bg-card)] rounded-lg border border-[var(--border-primary)]">
                    {prop.rate}
                  </span>
                )}
              </div>

              <div className="space-y-3">
                <div>
                  <p className="text-[9px] uppercase tracking-widest text-[var(--text-secondary)] opacity-70 font-black mb-1">Total Value</p>
                  <p className="text-lg font-bold text-[var(--text-primary)] tracking-tight">₱{prop.value.toLocaleString()}</p>
                </div>
                
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-primary)]">
                  <div>
                    <p className="text-[9px] uppercase tracking-widest text-[var(--text-secondary)] opacity-70 font-black mb-1">Accumulated</p>
                    <div className="flex items-center gap-1.5 text-emerald-500 font-bold">
                      <TrendingUp className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                      <span className="text-sm tracking-tight">₱{prop.income.toLocaleString()}</span>
                    </div>
                  </div>
                  {("expected" in prop && prop.expected !== undefined && prop.expectedLabel) && (
                    <div>
                      <p className="text-[9px] uppercase tracking-widest text-[var(--text-secondary)] opacity-70 font-black mb-1">{prop.expectedLabel}</p>
                      <div className="flex items-center gap-1.5 text-amber-500 font-bold">
                        <TrendingUp className="w-3 h-3 text-amber-400" />
                        <span className="text-sm tracking-tight">₱{Number(prop.expected).toLocaleString()}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="p-5 sm:p-6 rounded-3xl bg-[var(--bg-card)] border border-[var(--border-primary)] flex flex-col sm:flex-row items-center justify-between gap-4 sm:gap-6 shadow-inner">
        <div className="flex items-center gap-4 w-full sm:w-auto">
          <div className="p-3 sm:p-3.5 bg-[var(--bg-card)] rounded-2xl border border-[var(--border-primary)] shrink-0">
            <TrendingUp size={24} className="text-[var(--text-secondary)] opacity-80" />
          </div>
          <div className="min-w-0">
            <p className="text-[9px] sm:text-[10px] uppercase tracking-[0.2em] font-black text-[var(--text-secondary)] opacity-70 mb-0.5">Total Portfolio Value</p>
            <p className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] italic tracking-tighter truncate">₱{totalValue.toLocaleString()}</p>
          </div>
        </div>
        <div className="flex flex-col items-center sm:items-end w-full sm:w-auto pt-4 sm:pt-0 border-t sm:border-t-0 border-[var(--border-primary)]">
          <p className="text-[9px] sm:text-[10px] uppercase tracking-[0.2em] font-black text-[var(--text-secondary)] opacity-70 mb-0.5">Combined Earnings</p>
          <p className="text-xl sm:text-2xl font-bold text-emerald-700 dark:text-emerald-400 tracking-tight">₱{totalIncome.toLocaleString()}</p>
        </div>
      </div>
    </div>
  );
};

export default PropertyBoard;
