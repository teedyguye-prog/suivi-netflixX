"use client";

import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { DashboardPayload } from "./analytics";
import { formatDateFr } from "./dates";
import { formatFCFA, formatPhoneDisplay } from "./format";

export function exportBusinessToExcel(snapshot: DashboardPayload) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Synthèse Financière
  const summaryRows = [
    ["NETFLIX BUSINESS MANAGER — RAPPORT FINANCIER (SÉNÉGAL)", ""],
    ["Date du rapport", formatDateFr(snapshot.today)],
    ["Devise", "FCFA (XOF)"],
    ["", ""],
    ["INDICATEURS CLÉS", "VALEUR"],
    ["Chiffre d'affaires total (Recettes encaissées)", snapshot.kpis.totalRevenueFcfa],
    ["Dépenses totales", snapshot.kpis.totalExpensesFcfa],
    ["Bénéfice net", snapshot.kpis.netProfitFcfa],
    ["Marge bénéficiaire (%)", `${snapshot.kpis.profitMarginPercent}%`],
    ["Reste à encaisser (Impayés)", snapshot.kpis.unpaidReceivablesFcfa],
    ["", ""],
    ["ENCAISSEMENTS PAR PÉRIODE", "MONTANT (FCFA)"],
    ["Aujourd'hui", snapshot.kpis.collectedTodayFcfa],
    ["Cette semaine", snapshot.kpis.collectedWeekFcfa],
    ["Ce mois-ci", snapshot.kpis.collectedMonthFcfa],
    ["Cette année", snapshot.kpis.annualRevenueFcfa],
    ["", ""],
    ["CLIENTS & ABONNEMENTS", "NOMBRE"],
    ["Total clients", snapshot.kpis.totalClients],
    ["Abonnements en cours (non expirés)", snapshot.kpis.runningSubscriptionsCount],
    ["Abonnements actifs sains (> 7 jours)", snapshot.kpis.activeGreenCount],
    ["Expirent bientôt (≤ 7 jours)", snapshot.kpis.expiringSoonCount],
    ["Abonnements expirés", snapshot.kpis.expiredCount],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary["!cols"] = [{ wch: 45 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, "Synthèse");

  // Sheet 2: Clients & Abonnements
  const clientRows = snapshot.clients.map((c) => {
    const sub = c.currentSubscription;
    return {
      ID: c.id,
      Client: c.name,
      WhatsApp: formatPhoneDisplay(c.whatsapp),
      Formule: sub?.planLabel ?? "-",
      "Durée (mois)": sub?.durationMonths ?? "-",
      "Date début": sub ? formatDateFr(sub.startDate) : "-",
      "Date fin": sub ? formatDateFr(sub.endDate) : "-",
      "Jours restants": sub ? sub.statusInfo.daysRemaining : "-",
      Statut: sub ? sub.statusInfo.label : "Aucun",
      "Tarif (FCFA)": sub?.priceFcfa ?? 0,
      "Payé (FCFA)": sub?.paidAmountFcfa ?? 0,
      "Reste dû (FCFA)": sub?.remainingToPayFcfa ?? 0,
      "Total cumulé payé (FCFA)": c.totalPaidFcfa,
      Notes: c.notes,
    };
  });
  const wsClients = XLSX.utils.json_to_sheet(clientRows);
  wsClients["!cols"] = [
    { wch: 6 },
    { wch: 24 },
    { wch: 20 },
    { wch: 28 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 15 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 18 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, wsClients, "Clients");

  // Sheet 3: Recettes (Paiements)
  const paymentRows = snapshot.payments.map((p) => ({
    ID: p.id,
    Date: formatDateFr(p.paymentDate),
    Client: p.clientName,
    WhatsApp: formatPhoneDisplay(p.clientWhatsapp),
    "Montant (FCFA)": p.amountFcfa,
    Méthode: p.paymentMethod,
    Référence: p.reference,
    Notes: p.notes,
  }));
  const wsPayments = XLSX.utils.json_to_sheet(paymentRows);
  wsPayments["!cols"] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 24 },
    { wch: 20 },
    { wch: 16 },
    { wch: 16 },
    { wch: 14 },
    { wch: 32 },
  ];
  XLSX.utils.book_append_sheet(wb, wsPayments, "Recettes");

  // Sheet 4: Dépenses
  const expenseRows = snapshot.expenses.map((e) => ({
    ID: e.id,
    Date: formatDateFr(e.expenseDate),
    Catégorie: e.categoryLabel,
    Description: e.description,
    "Montant (FCFA)": e.amountFcfa,
    Notes: e.notes,
  }));
  const wsExpenses = XLSX.utils.json_to_sheet(expenseRows);
  wsExpenses["!cols"] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 26 },
    { wch: 36 },
    { wch: 16 },
    { wch: 32 },
  ];
  XLSX.utils.book_append_sheet(wb, wsExpenses, "Dépenses");

  XLSX.writeFile(wb, `Netflix-Business-Manager-${snapshot.today}.xlsx`);
}

export function exportBusinessToPDF(snapshot: DashboardPayload) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  // Executive header band
  doc.setFillColor(12, 14, 18);
  doc.rect(0, 0, 210, 34, "F");
  doc.setFillColor(229, 9, 20);
  doc.rect(0, 0, 210, 2.5, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("NETFLIX BUSINESS MANAGER", 14, 15);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(180, 185, 195);
  doc.text(
    `Rapport Financier & Suivi Abonnements • Sénégal (FCFA) • Généré le ${formatDateFr(snapshot.today)}`,
    14,
    23
  );

  // KPI summary table
  autoTable(doc, {
    startY: 42,
    head: [["Indicateur Financier", "Montant / Valeur"]],
    body: [
      ["Chiffre d'affaires total (Recettes)", formatFCFA(snapshot.kpis.totalRevenueFcfa)],
      ["Dépenses totales supportées", formatFCFA(snapshot.kpis.totalExpensesFcfa)],
      ["Bénéfice net réel", formatFCFA(snapshot.kpis.netProfitFcfa)],
      ["Marge bénéficiaire", `${snapshot.kpis.profitMarginPercent} %`],
      ["Encaissé aujourd'hui", formatFCFA(snapshot.kpis.collectedTodayFcfa)],
      ["Encaissé cette semaine", formatFCFA(snapshot.kpis.collectedWeekFcfa)],
      ["Encaissé ce mois-ci", formatFCFA(snapshot.kpis.collectedMonthFcfa)],
      ["Paiements en attente (Impayés)", formatFCFA(snapshot.kpis.unpaidReceivablesFcfa)],
      [
        "Portefeuille clients",
        `${snapshot.kpis.totalClients} clients (${snapshot.kpis.runningSubscriptionsCount} en cours, ${snapshot.kpis.expiredCount} expirés)`,
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [229, 9, 20], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 9, cellPadding: 3 },
    columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
  });

  // Clients & Subscriptions table
  const afterSummaryY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 115;

  doc.setTextColor(20, 20, 25);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Suivi des Abonnements Clients", 14, afterSummaryY + 10);

  autoTable(doc, {
    startY: afterSummaryY + 14,
    head: [["Client", "WhatsApp", "Durée", "Fin", "Statut", "Payé / Tarif"]],
    body: snapshot.clients.map((c) => {
      const sub = c.currentSubscription;
      return [
        c.name,
        formatPhoneDisplay(c.whatsapp),
        sub ? `${sub.durationMonths} mois` : "-",
        sub ? formatDateFr(sub.endDate) : "-",
        sub ? sub.statusInfo.label : "Aucun",
        sub
          ? `${formatFCFA(sub.paidAmountFcfa)} / ${formatFCFA(sub.priceFcfa)}`
          : "-",
      ];
    }),
    theme: "striped",
    headStyles: { fillColor: [24, 27, 36], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 8, cellPadding: 2.5 },
  });

  // Page 2: Recettes & Dépenses
  doc.addPage();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Dernières Recettes Encaissées", 14, 18);

  autoTable(doc, {
    startY: 22,
    head: [["Date", "Client", "Méthode", "Montant"]],
    body: snapshot.payments.slice(0, 30).map((p) => [
      formatDateFr(p.paymentDate),
      p.clientName,
      p.paymentMethod,
      formatFCFA(p.amountFcfa),
    ]),
    theme: "striped",
    headStyles: { fillColor: [16, 185, 129], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    columnStyles: { 3: { halign: "right", fontStyle: "bold" } },
  });

  const afterPaymentsY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Dépenses Enregistrées", 14, afterPaymentsY + 12);

  autoTable(doc, {
    startY: afterPaymentsY + 16,
    head: [["Date", "Catégorie", "Description", "Montant"]],
    body: snapshot.expenses.slice(0, 30).map((e) => [
      formatDateFr(e.expenseDate),
      e.categoryLabel,
      e.description,
      formatFCFA(e.amountFcfa),
    ]),
    theme: "striped",
    headStyles: { fillColor: [229, 9, 20], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    columnStyles: { 3: { halign: "right", fontStyle: "bold" } },
  });

  doc.save(`Rapport-Netflix-Business-${snapshot.today}.pdf`);
}
