import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface ReportDataset {
  title: string;
  columns: string[];
  rows: (string | number)[][];
}

export type ReportType =
  | "inventory"
  | "purchases"
  | "usages"
  | "suppliers"
  | "income"
  | "expense"
  | "profit-loss"
  | "overall";

export async function exportToExcel(reportKey: ReportType, data: ReportDataset) {
  if (!data) return;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "TOAST,inc System";
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet("Laporan");

  // Title Row
  const colLetter = String.fromCharCode(64 + Math.max(1, data.columns.length));
  worksheet.mergeCells("A1", `${colLetter}1`);
  const titleRow = worksheet.getCell("A1");
  titleRow.value = `TOAST,inc — ${data.title}`;
  titleRow.font = { name: "Arial", size: 14, bold: true, color: { argb: "FFB45309" } };
  titleRow.alignment = { vertical: "middle", horizontal: "center" };
  worksheet.getRow(1).height = 30;

  // Subtitle / Date Row
  worksheet.mergeCells("A2", `${colLetter}2`);
  const subRow = worksheet.getCell("A2");
  subRow.value = `Tanggal Cetak: ${new Date().toLocaleDateString("id-ID", { dateStyle: "long" })}`;
  subRow.font = { name: "Arial", size: 9, italic: true, color: { argb: "FF6B7280" } };
  subRow.alignment = { vertical: "middle", horizontal: "center" };
  worksheet.getRow(2).height = 20;

  // Empty row
  worksheet.addRow([]);

  // Headers
  const headerRow = worksheet.addRow(data.columns);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF59E0B" },
    };
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };
  });

  // Data Rows
  if (data.rows.length === 0) {
    worksheet.addRow(["Tidak ada data pada periode / filter yang dipilih"]);
  } else {
    data.rows.forEach((row) => {
      const r = worksheet.addRow(row);
      r.height = 20;
      r.eachCell((cell) => {
        cell.font = { name: "Arial", size: 9 };
        cell.border = {
          top: { style: "thin", color: { argb: "FFE5E7EB" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
      });
    });
  }

  // Auto-fit column widths
  worksheet.columns.forEach((col) => {
    let maxLength = 12;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const valLength = cell.value ? cell.value.toString().length : 0;
      if (valLength > maxLength) {
        maxLength = Math.min(valLength + 4, 42);
      }
    });
    col.width = maxLength;
  });

  // Generate and download file
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `TOAST_inc_${reportKey}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  anchor.click();
  window.URL.revokeObjectURL(url);
}

export function exportToPDF(reportKey: ReportType, data: ReportDataset) {
  if (!data) return;

  const doc = new jsPDF({
    orientation:
      reportKey === "inventory" || reportKey === "purchases" || reportKey === "overall"
        ? "landscape"
        : "portrait",
    unit: "mm",
    format: "a4",
  });

  // Header Title
  doc.setFontSize(16);
  doc.setTextColor(180, 83, 9); // Amber-700
  doc.text("TOAST,inc — Inventory & Finance Management", 14, 15);

  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);
  doc.text(data.title, 14, 23);

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Dicetak pada: ${new Date().toLocaleString("id-ID", {
      dateStyle: "full",
      timeStyle: "short",
    })}`,
    14,
    29
  );

  // AutoTable
  const bodyRows =
    data.rows.length > 0
      ? data.rows.map((row) =>
          row.map((val) =>
            typeof val === "number" && val >= 1000
              ? `Rp ${val.toLocaleString("id-ID")}`
              : String(val)
          )
        )
      : [["Tidak ada data untuk filter ini"]];

  autoTable(doc, {
    startY: 33,
    head: [data.columns],
    body: bodyRows,
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
    },
    headStyles: {
      fillColor: [217, 119, 6], // amber-600
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  // Footer
  const pageCount = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `TOAST,inc Dokumen Resmi — Halaman ${i} dari ${pageCount}`,
      14,
      doc.internal.pageSize.height - 10
    );
  }

  doc.save(`TOAST_inc_${reportKey}_${new Date().toISOString().slice(0, 10)}.pdf`);
}
