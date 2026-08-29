import { jsPDF } from "jspdf";
import "jspdf-autotable";

export const generateInvoicePDF = async (invoices, dateTimeSelection) => {
  try {
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    doc.setFont("helvetica");
    doc.setProperties({
      title: `Invoice Journal Report (${dateTimeSelection.displayStartDate} - ${dateTimeSelection.displayEndDate})`,
      author: "Invoice System",
      subject: "Invoice Report",
      keywords: "invoice, report, pdf",
    });

    const formatCurrency = (amount) => {
      return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0,
      }).format(amount);
    };

    const formatDate = (dateStr) => {
      if (!dateStr) return "N/A";
      const date = new Date(dateStr);
      return date.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    };

    const addHeader = () => {
      doc.setFillColor(41, 128, 185);
      doc.rect(15, 15, 20, 20, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.text("INV", 25, 28, { align: "center" });
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(22);
      doc.setFont("helvetica", "bold");
      doc.text("Invoice Journal Report", 45, 25);
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");

      doc.text(
        `Date: ${dateTimeSelection.displayStartDate} to ${dateTimeSelection.displayEndDate}`,
        45,
        32
      );

      doc.text(
        `Time: ${dateTimeSelection.displayStartTime} to ${dateTimeSelection.displayEndTime}`,
        45,
        37
      );

      doc.setDrawColor(220, 220, 220);
      doc.setLineWidth(0.5);
      doc.line(15, 42, 195, 42);
    };

    const addFooter = (pageNum, totalPages) => {
      doc.setFontSize(9);
      doc.setTextColor(100, 100, 100);

      doc.text(
        `Page ${pageNum} of ${totalPages}`,
        doc.internal.pageSize.width / 2,
        doc.internal.pageSize.height - 15,
        { align: "center" }
      );

      doc.setLineWidth(0.5);
      doc.line(
        15,
        doc.internal.pageSize.height - 20,
        195,
        doc.internal.pageSize.height - 20
      );

      doc.text(
        "Generated on: " + new Date().toLocaleDateString("en-US"),
        15,
        doc.internal.pageSize.height - 10
      );

      doc.text(
        "This is an official document of the Invoice System",
        195,
        doc.internal.pageSize.height - 10,
        { align: "right" }
      );
    };

    const addSummary = () => {
      const totalAmount = invoices.reduce(
        (sum, inv) => sum + (inv.totalAmount || 0),
        0
      );

      const subtotalAmount = invoices.reduce(
        (sum, inv) => sum + (inv.subtotal || 0),
        0
      );

      const taxAmount = invoices.reduce(
        (sum, inv) => sum + (inv.taxAmount || 0),
        0
      );

      const invoiceCount = invoices.length;
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text("Summary", 15, 50);
      const boxWidth = 42;
      const boxHeight = 25;
      const boxY = 55;
      const gap = 4;

      const boxes = [
        {
          title: "Total Invoices",
          value: invoiceCount.toString(),
          x: 15,
          textColor: [0, 0, 0],
          valueBold: true,
        },
        {
          title: "Subtotal",
          value: formatCurrency(subtotalAmount),
          x: 15 + boxWidth + gap,
          textColor: [0, 0, 0],
          valueBold: true,
        },
        {
          title: "Tax Amount",
          value: formatCurrency(taxAmount),
          x: 15 + (boxWidth + gap) * 2,
          textColor: [0, 0, 0],
          valueBold: true,
        },
        {
          title: "Total Amount",
          value: formatCurrency(totalAmount),
          x: 15 + (boxWidth + gap) * 3,
          textColor: [0, 0, 0],
          valueBold: true,
        },
      ];

      boxes.forEach((box) => {
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(220, 220, 220);
        doc.roundedRect(box.x, boxY, boxWidth, boxHeight, 3, 3, "FD");
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(100, 100, 100);
        doc.text(box.title, box.x + 4, boxY + 7);
        doc.setFontSize(14);
        doc.setFont("helvetica", box.valueBold ? "bold" : "normal");
        doc.setTextColor(...box.textColor);
        doc.text(box.value, box.x + 4, boxY + 17);
      });
    };

    doc.setTextColor(0, 0, 0);
    addHeader();
    addSummary();
    let tableData = [];
    let itemY = 95;
    const tableStartY = itemY;

    const tableHead = [
      ["Invoice #", "Date", "Client", "Items", "Subtotal", "Tax", "Total"],
    ];

    invoices.forEach((invoice) => {
      tableData.push([
        invoice.invoiceNumber || "N/A",
        formatDate(invoice.date),
        invoice.client || "N/A",
        invoice.items?.length || 0,
        formatCurrency(invoice.subtotal || 0),
        formatCurrency(invoice.taxAmount || 0),
        formatCurrency(invoice.totalAmount || 0),
      ]);
    });

    doc.setFontSize(12);
    doc.text("Invoice Journal", 15, 90);
    doc.setFillColor(230, 230, 230);
    doc.rect(15, itemY, 180, 10, "F");
    const columnWidth = 180 / 7;
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");

    tableHead[0].forEach((header, idx) => {
      doc.text(header, 15 + idx * columnWidth + 5, itemY + 7);
    });

    itemY += 10;
    doc.setFont("helvetica", "normal");

    tableData.forEach((row, rowIdx) => {
      if (itemY > doc.internal.pageSize.height - 30) {
        doc.addPage();
        addHeader();
        itemY = 30;
        doc.setFillColor(230, 230, 230);
        doc.rect(15, itemY, 180, 10, "F");
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");

        tableHead[0].forEach((header, idx) => {
          doc.text(header, 15 + idx * columnWidth + 5, itemY + 7);
        });

        itemY += 10;
      }

      doc.setDrawColor(220, 220, 220);
      if (rowIdx % 2 === 0) {
        doc.setFillColor(249, 249, 249);
        doc.rect(15, itemY, 180, 10, "F");
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(0, 0, 0);

      row.forEach((cell, idx) => {
        doc.text(cell.toString(), 15 + idx * columnWidth + 5, itemY + 7);
      });

      itemY += 10;
    });

    doc.addPage();
    let detailY = 20;

    invoices.forEach((invoice, idx) => {
      if (detailY > doc.internal.pageSize.height - 45) {
        doc.addPage();
        detailY = 20;
      }

      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text(`Invoice #${invoice.invoiceNumber || "N/A"}`, 15, detailY);
      doc.setFontSize(10);
      doc.text(`Date: ${formatDate(invoice.date)}`, 15, detailY + 8);
      doc.text(`Client: ${invoice.client || "N/A"}`, 15, detailY + 16);

      const itemsStartY = detailY + 25;
      if (invoice.items && invoice.items.length > 0) {
        doc.setFillColor(230, 230, 230);
        doc.rect(15, itemsStartY, 180, 10, "F");
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.text("Item", 20, itemsStartY + 7);
        doc.text("Qty", 100, itemsStartY + 7);
        doc.text("Price", 130, itemsStartY + 7);
        doc.text("Amount", 160, itemsStartY + 7);

        let itemsY = itemsStartY + 10;
        invoice.items.forEach((item, itemIdx) => {
          if (itemsY > doc.internal.pageSize.height - 45) {
            doc.addPage();
            itemsY = 30;
            doc.setFillColor(230, 230, 230);
            doc.rect(15, itemsY, 180, 10, "F");
            doc.setFontSize(9);
            doc.setFont("helvetica", "bold");
            doc.text("Item", 20, itemsY + 7);
            doc.text("Qty", 100, itemsY + 7);
            doc.text("Price", 130, itemsY + 7);
            doc.text("Amount", 160, itemsY + 7);
            itemsY += 10;
          }

          doc.setFont("helvetica", "normal");
          doc.setFontSize(9);

          if (itemIdx % 2 === 0) {
            doc.setFillColor(249, 249, 249);
            doc.rect(15, itemsY, 180, 10, "F");
          }

          const description = item.description || "N/A";
          const truncatedDesc =
            description.length > 30
              ? description.substring(0, 27) + "..."
              : description;

          doc.text(truncatedDesc, 20, itemsY + 7);
          doc.text(item.quantity.toString(), 100, itemsY + 7);
          doc.text(formatCurrency(item.unitPrice || 0), 130, itemsY + 7);
          doc.text(formatCurrency(item.total || 0), 160, itemsY + 7);
          itemsY += 10;
        });

        doc.setDrawColor(220, 220, 220);
        doc.setLineWidth(0.5);
        const totalsY = itemsY + 5;
        doc.line(15, totalsY, 195, totalsY);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text("Subtotal:", 140, totalsY + 10);
        doc.text("Tax:", 140, totalsY + 20);
        doc.setFont("helvetica", "bold");
        doc.text("Total:", 140, totalsY + 30);
        doc.setFont("helvetica", "normal");
        
        doc.text(formatCurrency(invoice.subtotal || 0), 180, totalsY + 10, {
          align: "right",
        });

        doc.text(formatCurrency(invoice.taxAmount || 0), 180, totalsY + 20, {
          align: "right",
        });

        doc.setFont("helvetica", "bold");
        doc.text(formatCurrency(invoice.totalAmount || 0), 180, totalsY + 30, {
          align: "right",
        });

      } else {
        doc.setFontSize(10);
        doc.text("No items found for this invoice", 15, itemsStartY + 10);
      }

      detailY = itemsStartY + 75;
    });

    const totalPages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      addFooter(i, totalPages);
    }

    return doc.output("arraybuffer");
  } catch (error) {
    console.error("Error generating PDF:", error);
    throw new Error(`PDF generation failed: ${error.message}`);
  }
};

export const downloadPDF = (pdfBytes, fileName) => {
  try {
    const blob = new Blob([pdfBytes], { type: "application/pdf" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(link.href);
  } catch (error) {
    console.error("Error downloading PDF:", error);
    throw new Error(`PDF download failed: ${error.message}`);
  }
};

export const previewPDF = (pdfBytes) => {
  try {
    const blob = new Blob([pdfBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank");
  } catch (error) {
    console.error("Error previewing PDF:", error);
    throw new Error(`PDF preview failed: ${error.message}`);
  }
};

export const fetchInvoicesFromAPI = async (startDate, endDate) => {
  try {
    const API_HOST = process.env.NEXT_PUBLIC_API_HOST;
    const response = await fetch(
      `${API_HOST}/api/invoices/journal?start_date=${startDate}&end_date=${endDate}`
    );

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    if (!data || !data.data || !Array.isArray(data.data)) {
      throw new Error("Invalid data format received from API");
    }

    return data.data.map((invoice) => {
      const subtotal = (invoice.items || []).reduce(
        (sum, item) =>
          sum + (Number(item.item_price) || 0) * (Number(item.item_qty) || 0),
        0
      );

      const taxAmount = Array.isArray(invoice.tax)
        ? invoice.tax[0]?.tax_type === "PPN"
          ? subtotal * (invoice.tax[0].tax_amount || 0)
          : invoice.tax[0]?.tax_amount || 0
        : 0;

      return {
        firm: invoice.firm_name || "",
        client: invoice.client_name || "",
        invoiceNumber: invoice.invoice_number || "",
        date: invoice.invoice_date || new Date().toISOString(),
        dueDate: invoice.due_date || "",
        items: (invoice.items || []).map((item) => ({
          name: item.item_name || "",
          description: item.item_desc || "",
          quantity: Number(item.item_qty) || 0,
          unitPrice: Number(item.item_price) || 0,
          total: (Number(item.item_price) || 0) * (Number(item.item_qty) || 0),
        })),
        subtotal: subtotal,
        taxAmount: taxAmount,
        totalAmount: Number(invoice.total_invoice) || subtotal + taxAmount,
      };
    });
  } catch (error) {
    console.error("Error fetching invoices from API:", error);
    throw new Error(`API fetch failed: ${error.message}`);
  }
};
