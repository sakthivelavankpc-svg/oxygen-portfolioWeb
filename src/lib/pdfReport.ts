import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  BankBalanceSnapshot,
  PortfolioSnapshot,
  PortfolioSummary,
} from '../types';
import { formatINR, formatPercent, formatSignedINR } from './finance';

function renderDoughnutChartPng(
  slices: Array<{ label: string; value: number; color: string }>,
  title: string
): string {
  const width = 520;
  const height = 340;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, width / 2, 30);

  const total = slices.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const cx = 145;
  const cy = 190;
  const outerR = 105;
  const innerR = 54;

  if (total <= 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fillStyle = '#E2E8F0';
    ctx.fill();
  } else {
    let startAngle = -Math.PI / 2;
    for (const slice of slices) {
      const val = Math.max(0, slice.value);
      if (val === 0) continue;
      const sliceAngle = (val / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outerR, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = slice.color;
      ctx.fill();
      startAngle += sliceAngle;
    }
  }

  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.textAlign = 'left';
  let ly = 84;
  for (const slice of slices.slice(0, 8)) {
    const pct = total > 0 ? ((Math.max(0, slice.value) / total) * 100).toFixed(1) : '0.0';
    ctx.fillStyle = slice.color;
    ctx.fillRect(280, ly - 11, 14, 14);
    ctx.fillStyle = '#1E293B';
    ctx.font = '14px sans-serif';
    const shortLabel = slice.label.length > 16 ? `${slice.label.slice(0, 15)}…` : slice.label;
    ctx.fillText(`${shortLabel} (${pct}%)`, 302, ly + 1);
    ly += 28;
  }

  return canvas.toDataURL('image/png');
}

function renderBarChartPng(
  labels: string[],
  seriesA: { name: string; color: string; values: number[] },
  seriesB: { name: string; color: string; values: number[] } | null,
  title: string,
  unitSuffix = ''
): string {
  const width = 640;
  const height = 320;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, width / 2, 26);

  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = seriesA.color;
  ctx.fillRect(190, 40, 12, 12);
  ctx.fillStyle = '#334155';
  ctx.fillText(seriesA.name, 208, 50);

  if (seriesB) {
    ctx.fillStyle = seriesB.color;
    ctx.fillRect(340, 40, 12, 12);
    ctx.fillStyle = '#334155';
    ctx.fillText(seriesB.name, 358, 50);
  }

  const left = 64;
  const right = width - 24;
  const top = 68;
  const bottom = height - 48;
  const plotW = right - left;
  const plotH = bottom - top;

  const allVals = [...seriesA.values, ...(seriesB ? seriesB.values : [])];
  const maxVal = Math.max(1, ...allVals) * 1.15;

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#64748B';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const y = bottom - (plotH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    const tickVal = Math.round((maxVal * i) / 4);
    ctx.fillText(`${tickVal}${unitSuffix}`, left - 8, y + 4);
  }

  if (labels.length === 0) return canvas.toDataURL('image/png');

  const groupW = plotW / labels.length;
  const barW = seriesB ? Math.min(24, groupW * 0.34) : Math.min(34, groupW * 0.5);

  labels.forEach((lbl, idx) => {
    const center = left + groupW * idx + groupW / 2;
    const hA = (Math.max(0, seriesA.values[idx] || 0) / maxVal) * plotH;
    ctx.fillStyle = seriesA.color;
    if (seriesB) {
      ctx.fillRect(center - barW - 2, bottom - hA, barW, hA);
      const hB = (Math.max(0, seriesB.values[idx] || 0) / maxVal) * plotH;
      ctx.fillStyle = seriesB.color;
      ctx.fillRect(center + 2, bottom - hB, barW, hB);
    } else {
      ctx.fillRect(center - barW / 2, bottom - hA, barW, hA);
    }

    ctx.fillStyle = '#334155';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    const shortLbl = lbl.length > 9 ? `${lbl.slice(0, 8)}…` : lbl;
    ctx.fillText(shortLbl, center, bottom + 18);
  });

  return canvas.toDataURL('image/png');
}

function pdfSafeINR(amount: number): string {
  return formatINR(amount, true).replace('₹', 'Rs. ');
}

function pdfSafeSignedINR(amount: number): string {
  return formatSignedINR(amount, true).replace('₹', 'Rs. ');
}

export function generateA4PortfolioPdf(params: {
  userName: string;
  summary: PortfolioSummary;
  portfolioSnapshots: PortfolioSnapshot[];
  bankSnapshots: BankBalanceSnapshot[];
}): void {
  const { userName, summary, portfolioSnapshots, bankSnapshots } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const generatedDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  doc.setFillColor(0, 82, 204);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Oxygen Portfolio — Financial Summary Report', 14, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Prepared for: ${userName || 'Portfolio Owner'}   |   Generated on: ${generatedDate}`,
    14,
    21
  );

  let cursorY = 36;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('1. Executive Summary', 14, cursorY);
  cursorY += 4;

  autoTable(doc, {
    startY: cursorY,
    theme: 'grid',
    headStyles: { fillColor: [29, 78, 216], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 9.5, cellPadding: 3 },
    head: [['Metric', 'Amount / Value', 'Notes']],
    body: [
      ['Total Portfolio Value (Net)', pdfSafeINR(summary.totalCurrentValue), 'Net of sub-category deductions (REIT deducted from Equity)'],
      ['Total Invested Capital (Net)', pdfSafeINR(summary.totalInvested), 'Cost basis (excludes bank cash)'],
      [
        'Portfolio Profit / Loss',
        `${pdfSafeSignedINR(summary.totalProfitLoss)} (${formatPercent(summary.returnPercentage, true)})`,
        'Pure investment return',
      ],
      ['Total Bank Balance', pdfSafeINR(summary.totalBankBalance), `${summary.banks.length} linked bank account(s)`],
      [
        'Total Oxygen Emergency Reserve',
        `${pdfSafeINR(summary.totalOxygenReserve)} (${formatPercent(summary.effectiveOxygenPercentage)})`,
        'Reserved inside bank accounts (NOT double-counted)',
      ],
      ['Available Investable Bank Balance', pdfSafeINR(summary.availableInvestableBalance), 'Bank Balance minus Oxygen Reserve'],
      ['Combined Net Worth', pdfSafeINR(summary.combinedNetWorth), 'Investments + Total Bank Balance'],
    ],
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  const hasGroups = summary.assetGroups.length > 0;
  const chartRows = hasGroups
    ? summary.assetGroups.map((g) => ({
        name: g.name,
        color: g.colorHex,
        invested: g.netInvested,
        current: g.netCurrentValue,
        profitLoss: g.profitLoss,
        retPct: g.returnPercentage,
        targetPct: g.targetPercentage,
        actualPct: g.actualPercentage,
        diffPct: g.allocationDifference,
      }))
    : summary.assets.map((a) => ({
        name: a.name,
        color: a.colorHex,
        invested: a.investedAmount,
        current: a.currentValue,
        profitLoss: a.profitLoss,
        retPct: a.returnPercentage,
        targetPct: a.targetPercentage,
        actualPct: a.actualPercentage,
        diffPct: a.allocationDifference,
      }));

  const doughnutPng = renderDoughnutChartPng(
    chartRows.map((a) => ({ label: a.name, value: a.current, color: a.color })),
    'Current Category Allocation'
  );
  const targetBarPng = renderBarChartPng(
    chartRows.map((a) => a.name),
    { name: 'Target %', color: '#94A3B8', values: chartRows.map((a) => a.targetPct) },
    { name: 'Actual %', color: '#1D4ED8', values: chartRows.map((a) => a.actualPct) },
    'Target vs Actual Allocation (%)',
    '%'
  );

  if (doughnutPng && targetBarPng) {
    doc.addImage(doughnutPng, 'PNG', 14, cursorY, 88, 56);
    doc.addImage(targetBarPng, 'PNG', 106, cursorY, 90, 56);
    cursorY += 62;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('2. Asset Category Allocation (Target vs Actual)', 14, cursorY);
  cursorY += 4;

  autoTable(doc, {
    startY: cursorY,
    theme: 'striped',
    headStyles: { fillColor: [29, 78, 216], textColor: 255 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    head: [['Category', 'Net Invested', 'Net Value', 'P&L (%)', 'Target %', 'Actual %', 'Diff %']],
    body: chartRows.map((a) => [
      a.name,
      pdfSafeINR(a.invested),
      pdfSafeINR(a.current),
      `${pdfSafeSignedINR(a.profitLoss)} (${formatPercent(a.retPct, true)})`,
      formatPercent(a.targetPct),
      formatPercent(a.actualPct),
      formatPercent(a.diffPct, true),
    ]),
  });

  // Page 2: Demat Accounts + Bank & Oxygen
  doc.addPage();
  cursorY = 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Demat Accounts & Within-Category Target Share', 14, cursorY);

  autoTable(doc, {
    startY: cursorY + 4,
    theme: 'striped',
    headStyles: { fillColor: [30, 64, 175], textColor: 255 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    head: [['Demat Account', 'Category', 'Invested', 'Current Value', 'Target Share %', 'Actual Share %']],
    body: summary.assets.map((a) => [
      a.name,
      a.groupName,
      pdfSafeINR(a.investedAmount),
      pdfSafeINR(a.currentValue),
      formatPercent(a.targetPercentage),
      formatPercent(a.categorySharePercentage),
    ]),
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('4. Bank Accounts & Oxygen Emergency Reserve', 14, cursorY);

  autoTable(doc, {
    startY: cursorY + 4,
    theme: 'striped',
    headStyles: { fillColor: [29, 78, 216], textColor: 255 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    head: [['Bank', 'Account Name', 'Current Balance', 'Oxygen %', 'Oxygen Reserve', 'Available Cash']],
    body: [
      ...summary.banks.map((b) => [
        b.bankName,
        b.displayName,
        pdfSafeINR(b.currentBalance),
        formatPercent(b.oxygenReservePercentage),
        pdfSafeINR(b.oxygenReserveAmount),
        pdfSafeINR(b.availableBalance),
      ]),
      [
        'TOTAL',
        `${summary.banks.length} Accounts`,
        pdfSafeINR(summary.totalBankBalance),
        formatPercent(summary.effectiveOxygenPercentage),
        pdfSafeINR(summary.totalOxygenReserve),
        pdfSafeINR(summary.availableInvestableBalance),
      ],
    ],
  });

  const yoyPortfolio = portfolioSnapshots
    .filter((s) => s.snapshotType === 'YOY')
    .sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));
  const momPortfolio = portfolioSnapshots
    .filter((s) => s.snapshotType === 'MOM')
    .sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));

  if (yoyPortfolio.length > 0 || momPortfolio.length > 0 || bankSnapshots.length > 0) {
    doc.addPage();
    cursorY = 18;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('5. Portfolio & Bank Historical Snapshots (YOY & MOM)', 14, cursorY);

    autoTable(doc, {
      startY: cursorY + 4,
      theme: 'striped',
      headStyles: { fillColor: [30, 64, 175], textColor: 255 },
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      head: [['Type', 'Period', 'Date', 'Invested', 'Current Value', 'Profit / Loss', 'Return %']],
      body: [...yoyPortfolio, ...momPortfolio].map((s) => [
        s.snapshotType,
        s.periodLabel,
        s.snapshotDate,
        pdfSafeINR(s.totalInvested),
        pdfSafeINR(s.totalCurrentValue),
        pdfSafeSignedINR(s.totalProfitLoss),
        formatPercent(s.returnPercentage, true),
      ]),
    });
  }

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Oxygen Portfolio — Generated ${generatedDate}   |   Page ${i} of ${pageCount}`,
      105,
      290,
      { align: 'center' }
    );
  }

  const fileTag = new Date().toISOString().slice(0, 10);
  doc.save(`Oxygen-Portfolio-Report-${fileTag}.pdf`);
}
