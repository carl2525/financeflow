
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format, parseISO, isValid } from 'date-fns';
import { Transaction } from '../types';

export const exportMonthlyReportToPDF = (
  monthLabel: string,
  stats: { income: number; expenses: number; balance: number },
  transactions: Transaction[],
  getDebtSequence: (t: Transaction) => string | null
) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFontSize(22);
  doc.setTextColor(40, 40, 40);
  doc.text('Financial Report', pageWidth / 2, 20, { align: 'center' });
  
  doc.setFontSize(14);
  doc.setTextColor(100, 100, 100);
  doc.text(monthLabel, pageWidth / 2, 30, { align: 'center' });

  // Summary Cards
  doc.setDrawColor(240, 240, 240);
  doc.setFillColor(250, 250, 250);
  doc.rect(14, 40, 60, 25, 'F');
  doc.rect(78, 40, 54, 25, 'F');
  doc.rect(136, 40, 60, 25, 'F');

  doc.setFontSize(10);
  doc.setTextColor(150, 150, 150);
  doc.text('TOTAL INCOME', 16, 48);
  doc.text('TOTAL EXPENSES', 80, 48);
  doc.text('NET BALANCE', 138, 48);

  doc.setFontSize(12);
  doc.setTextColor(52, 211, 153); // emerald-400 equivalent
  doc.text(`P${stats.income.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 16, 58);
  
  doc.setTextColor(251, 113, 133); // rose-400 equivalent
  doc.text(`P${stats.expenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 80, 58);
  
  doc.setTextColor(stats.balance >= 0 ? 52 : 251, stats.balance >= 0 ? 211 : 113, stats.balance >= 0 ? 153 : 133);
  doc.text(`P${stats.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 138, 58);

  // Transactions Table
  const tableRows = transactions.map(t => {
    let desc = t.description || t.category;
    if (t.category === 'Debt') {
      const seq = getDebtSequence(t);
      if (seq) desc += ` [${seq}]`;
    }
    
    const date = parseISO(t.date);
    const dateFormatted = isValid(date) ? format(date, 'dd MMM yyyy') : 'Invalid Date';
    
    return [
      dateFormatted,
      desc,
      t.category,
      t.type === 'income' ? `+P${t.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : (t.type === 'asset' ? `[Asset] P${t.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `-P${t.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)
    ];
  });

  autoTable(doc, {
    startY: 75,
    head: [['Date', 'Description', 'Category', 'Amount']],
    body: tableRows,
    headStyles: { fillColor: [40, 40, 40], textColor: [255, 255, 255], halign: 'left' },
    alternateRowStyles: { fillColor: [245, 245, 245] },
    columnStyles: {
      0: { cellWidth: 32 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 35 },
      3: { halign: 'right', fontStyle: 'bold', cellWidth: 45 }
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index === 3) {
        data.cell.styles.halign = 'right';
      }
    }
  });

  doc.save(`Financial_Report_${monthLabel.replace(/\s+/g, '_')}.pdf`);
};

export const exportAnnualReportToPDF = (
  yearLabel: string,
  stats: { totalIncome: number; totalExpenses: number; netSavings: number },
  monthsData: { monthFull: string; income: number; expenses: number; balance: number }[],
  yearToYearData: { year: string; income: number; expenses: number; savings: number }[]
) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFontSize(24);
  doc.setTextColor(40, 40, 40);
  doc.text('Annual Fiscal Review', pageWidth / 2, 25, { align: 'center' });
  
  doc.setFontSize(16);
  doc.setTextColor(120, 120, 120);
  doc.text(`Fiscal Year ${yearLabel}`, pageWidth / 2, 35, { align: 'center' });

  // Summary Cards
  doc.setFillColor(245, 247, 250);
  doc.roundedRect(14, 45, 182, 35, 3, 3, 'F');
  
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text('TOTAL ANNUAL INCOME', 25, 58);
  doc.text('TOTAL ANNUAL EXPENSES', 85, 58);
  doc.text('NET ANNUAL SAVINGS', 145, 58);

  doc.setFontSize(14);
  doc.setTextColor(52, 211, 153);
  doc.text(`P${stats.totalIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 25, 68);
  doc.setTextColor(251, 113, 133);
  doc.text(`P${stats.totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 85, 68);
  doc.setTextColor(stats.netSavings >= 0 ? 52 : 251, stats.netSavings >= 0 ? 211 : 113, stats.netSavings >= 0 ? 153 : 133);
  doc.text(`P${stats.netSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 145, 68);

  // Month Breakdown Table
  doc.setFontSize(12);
  doc.setTextColor(40, 40, 40);
  doc.text('Monthly Breakdown', 14, 95);

  autoTable(doc, {
    startY: 100,
    head: [['Month', 'Income', 'Expenses', 'Net Balance']],
    body: monthsData.map(m => [
      m.monthFull,
      `P${m.income.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      `P${m.expenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      `P${m.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    ]),
    headStyles: { fillColor: [52, 211, 153], textColor: [0, 0, 0] },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' }
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index >= 1) {
        data.cell.styles.halign = 'right';
      }
    }
  });

  // Year to Year Comparison
  if (yearToYearData.length > 0) {
    const finalY = (doc as any).lastAutoTable.finalY + 20;
    doc.setFontSize(12);
    doc.setTextColor(40, 40, 40);
    doc.text('Year-to-Year Comparative Performance', 14, finalY);

    autoTable(doc, {
      startY: finalY + 5,
      head: [['Year', 'Total Income', 'Total Expenses', 'Total Savings']],
      body: yearToYearData.map(y => [
        y.year,
        `P${y.income.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        `P${y.expenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        `P${y.savings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      ]),
      headStyles: { fillColor: [40, 40, 40], textColor: [255, 255, 255] },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right', fontStyle: 'bold' }
      },
      didParseCell: (data) => {
        if (data.section === 'head' && data.column.index >= 1) {
          data.cell.styles.halign = 'right';
        }
      }
    });
  }

  doc.save(`Annual_Report_${yearLabel}.pdf`);
};
