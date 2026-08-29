import * as XLSX from "xlsx";

export const generateInvoiceExcel = async (invoices, dateTimeSelection) => {
    try {
        const wb = XLSX.utils.book_new();
        wb.Props = {
            Title: `Invoice Journal Report (${dateTimeSelection.displayStartDate} - ${dateTimeSelection.displayEndDate})`,
            Author: "Invoice System",
            Subject: "Invoice Report",
            CreatedDate: new Date(),
        };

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

        const createSummarySheet = () => {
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
            const summaryData = [
                ["Invoice Journal Report", "", "", "", "", "", ""],
                [
                    `Date: ${dateTimeSelection.displayStartDate} to ${dateTimeSelection.displayEndDate}`,
                    "",
                    "",
                    "",
                    "",
                    "",
                    "",
                ],
                [
                    `Time: ${dateTimeSelection.displayStartTime} to ${dateTimeSelection.displayEndTime}`,
                    "",
                    "",
                    "",
                    "",
                    "",
                    "",
                ],
                ["", "", "", "", "", "", ""],
                ["Summary", "", "", "", "", "", ""],
                ["", "", "", "", "", "", ""],
                ["Total Invoices", "Subtotal", "Tax Amount", "Total Amount", "", "", ""],
                [
                    invoiceCount.toString(),
                    formatCurrency(subtotalAmount),
                    formatCurrency(taxAmount),
                    formatCurrency(totalAmount),
                    "",
                    "",
                    "",
                ],
                ["", "", "", "", "", "", ""],
                ["", "", "", "", "", "", ""],
                ["Invoice Journal", "", "", "", "", "", ""],
                ["", "", "", "", "", "", ""],
                [
                    "Invoice #",
                    "Date",
                    "Client",
                    "Items",
                    "Subtotal",
                    "Tax",
                    "Total",
                ],
            ];

            invoices.forEach((invoice) => {
                summaryData.push([
                    invoice.invoiceNumber || "N/A",
                    formatDate(invoice.date),
                    invoice.client || "N/A",
                    invoice.items?.length || 0,
                    formatCurrency(invoice.subtotal || 0),
                    formatCurrency(invoice.taxAmount || 0),
                    formatCurrency(invoice.totalAmount || 0),
                ]);
            });

            const ws = XLSX.utils.aoa_to_sheet(summaryData);
            const colWidths = [
                { wch: 15 }, // Invoice #
                { wch: 15 }, // Date
                { wch: 30 }, // Client
                { wch: 10 }, // Items
                { wch: 15 }, // Subtotal
                { wch: 15 }, // Tax
                { wch: 15 }, // Total
            ];

            ws["!cols"] = colWidths;
            ws["!merges"] = [
                { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }, // Title row
                { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } }, // Date range row
                { s: { r: 2, c: 0 }, e: { r: 2, c: 6 } }, // Time range row
                { s: { r: 4, c: 0 }, e: { r: 4, c: 6 } }, // Summary heading
                { s: { r: 10, c: 0 }, e: { r: 10, c: 6 } }, // Invoice Journal heading
            ];

            return ws;
        };

        const createDetailSheets = () => {
            invoices.forEach((invoice, index) => {
                const sheetName = `Invoice-${invoice.invoiceNumber || index + 1}`;
                const detailData = [
                    [`Invoice #${invoice.invoiceNumber || "N/A"}`, "", "", ""],
                    [`Date: ${formatDate(invoice.date)}`, "", "", ""],
                    [`Client: ${invoice.client || "N/A"}`, "", "", ""],
                    ["", "", "", ""],
                    ["Item", "Qty", "Price", "Amount"],
                ];

                if (invoice.items && invoice.items.length > 0) {
                    invoice.items.forEach((item) => {
                        detailData.push([
                            item.description || "N/A",
                            item.quantity.toString(),
                            formatCurrency(item.unitPrice || 0),
                            formatCurrency(item.total || 0),
                        ]);
                    });
                } else {
                    detailData.push(["No items found for this invoice", "", "", ""]);
                }

                detailData.push(
                    ["", "", "", ""],
                    ["", "", "Subtotal:", formatCurrency(invoice.subtotal || 0)],
                    ["", "", "Tax:", formatCurrency(invoice.taxAmount || 0)],
                    ["", "", "Total:", formatCurrency(invoice.totalAmount || 0)]
                );

                const ws = XLSX.utils.aoa_to_sheet(detailData);
                ws["!cols"] = [
                    { wch: 40 }, // Item description
                    { wch: 10 }, // Quantity
                    { wch: 15 }, // Price
                    { wch: 15 }, // Amount
                ];

                XLSX.utils.book_append_sheet(wb, ws, sheetName);
            });
        };

        const summarySheet = createSummarySheet();
        XLSX.utils.book_append_sheet(wb, summarySheet, "Summary");
        createDetailSheets();
        const excelBuffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
        return excelBuffer;
    } catch (error) {
        console.error("Error generating Excel:", error);
        throw new Error(`Excel generation failed: ${error.message}`);
    }
};

export const downloadExcel = (excelBytes, fileName) => {
    try {
        const blob = new Blob([excelBytes], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });

        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = fileName || "invoice-journal.xlsx";
        link.click();
        URL.revokeObjectURL(link.href);
    } catch (error) {
        console.error("Error downloading Excel:", error);
        throw new Error(`Excel download failed: ${error.message}`);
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