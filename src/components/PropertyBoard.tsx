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
      icon: <Landmark className="w-5 h-5 text-amber-400" />,
      color: 'from-amber-500/20 to-amber-500/5',
      borderColor: 'border-amber-500/20'
    },
    {
      title: 'Apartments',
      value: stats.apartments.value,
      income: stats.apartments.income,
      expected: stats.apartments.monthlyIncome,
      expectedLabel: 'Monthly Yield',
      rate: stats.apartments.monthlyIncome ? `₱${stats.apartments.monthlyIncome.toLocaleString()} / mo` : null,
      icon: <Building2 className="w-5 h-5 text-blue-400" />,
      color: 'from-blue-500/20 to-blue-500/5',
      borderColor: 'border-blue-500/20'
    },
    {
      title: 'Lots',
      value: stats.lots.value,
      income: stats.lots.income,
      rate: null,
      icon: <Map className="w-5 h-5 text-emerald-400" />,
      color: 'from-emerald-500/20 to-emerald-500/5',
      borderColor: 'border-emerald-500/20'
    }
  ];

  const totalValue = properties.reduce((sum, p) => sum + p.value, 0);
  const totalIncome = properties.reduce((sum, p) => sum + p.income, 0);

  return (
    <div id="property-board" className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            Property Portfolio
            <span className="text-[10px] uppercase tracking-wider bg-white/10 px-2 py-0.5 rounded-full text-white/50 font-medium">Assets</span>
          </h2>
          <p className="text-white/40 text-xs mt-1">Total property value and accumulated earnings</p>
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
            <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-white/5 rounded-full blur-2xl group-hover:bg-white/10 transition-all" />
            
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white/5 rounded-xl border border-white/10 group-hover:border-white/20 transition-all">
                    {prop.icon}
                  </div>
                  <h3 className="text-sm font-medium text-white/80">{prop.title}</h3>
                </div>
                {prop.rate && (
                  <span className="text-[10px] font-bold text-white/40 px-2 py-1 bg-white/5 rounded-lg border border-white/5">
                    {prop.rate}
                  </span>
                )}
              </div>

              <div className="space-y-3">
                <div>
                  <p className="text-[9px] uppercase tracking-widest text-white/30 font-bold mb-1">Total Value</p>
                  <p className="text-lg font-bold text-white tracking-tight">₱{prop.value.toLocaleString()}</p>
                </div>
                
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/5">
                  <div>
                    <p className="text-[9px] uppercase tracking-widest text-white/30 font-bold mb-1">Accumulated</p>
                    <div className="flex items-center gap-1.5 text-emerald-400">
                      <TrendingUp className="w-3 h-3" />
                      <span className="text-sm font-bold tracking-tight">₱{prop.income.toLocaleString()}</span>
                    </div>
                  </div>
                  {("expected" in prop && prop.expected !== undefined && prop.expectedLabel) && (
                    <div>
                      <p className="text-[9px] uppercase tracking-widest text-white/30 font-bold mb-1">{prop.expectedLabel}</p>
                      <div className="flex items-center gap-1.5 text-amber-400">
                        <TrendingUp className="w-3 h-3" />
                        <span className="text-sm font-bold tracking-tight">₱{Number(prop.expected).toLocaleString()}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="p-5 rounded-2xl bg-white/5 border border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-white/5 rounded-xl border border-white/10">
            <TrendingUp className="w-6 h-6 text-white/40" />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-white/30 mb-1">Total Portfolio Value</p>
            <p className="text-2xl font-black text-white italic">₱{totalValue.toLocaleString()}</p>
          </div>
        </div>
        <div className="text-right flex flex-col items-center sm:items-end">
          <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-white/30 mb-1">Combined Earnings</p>
          <p className="text-xl font-bold text-emerald-400">₱{totalIncome.toLocaleString()}</p>
        </div>
      </div>
    </div>
  );
};

export default PropertyBoard;
