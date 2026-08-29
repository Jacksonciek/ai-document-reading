"use client";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Clock,
  Download,
  Eye,
  RefreshCw,
  FileText,
  FileSpreadsheet,
  Menu,
} from "lucide-react";
import Link from "next/link";
import Sidebar from "@/components/sidebar";
import {
  generateInvoicePDF,
  downloadPDF,
  previewPDF,
  fetchInvoicesFromAPI,
} from "@/components/pdfGenerator";
import {
  generateInvoiceExcel,
  downloadExcel,
} from "@/components/excelGenerator";
import Image from 'next/image';
import logo from "../../../../public/assets/logo.webp";

export default function CreateJournal() {
  const getInitialDate = () => {
    return "mm/dd/yyyy";
  };

  const [startDate, setStartDate] = useState(getInitialDate());
  const [endDate, setEndDate] = useState(getInitialDate());
  const [startTime, setStartTime] = useState("00:00");
  const [endTime, setEndTime] = useState("00:00");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedPDF, setGeneratedPDF] = useState(null);
  const [generatedExcel, setGeneratedExcel] = useState(null);
  const [error, setError] = useState(null);
  const [filteredData, setFilteredData] = useState(null);
  const [allInvoices, setAllInvoices] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [displayedTotal, setDisplayedTotal] = useState(0);
  const [displayedInvoiceCount, setDisplayedInvoiceCount] = useState(0);
  const [selectedFormat, setSelectedFormat] = useState("pdf");
  const [isMobile, setIsMobile] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.2,
      },
    },
  };

  const formVariants = {
    hidden: { y: 0, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: {
        type: "spring",
        stiffness: 90,
        damping: 15,
      },
    },
  };

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  useEffect(() => {
    const applyFilters = () => {
      if (allInvoices.length > 0) {
        const filtered = filterInvoicesByDate(allInvoices);
        setFilteredInvoices(filtered);

        const total = filtered.reduce(
          (sum, inv) => sum + (parseFloat(inv.totalAmount) || 0),
          0
        );

        setDisplayedTotal(total);
        setDisplayedInvoiceCount(filtered.length);
        console.log(`Filtered ${filtered.length} invoices, total: ${total}`);
      }
    };

    applyFilters();
  }, [startDate, endDate, startTime, endTime, allInvoices]);

  useEffect(() => {
    const processData = (data) => {
      const invoices = Array.isArray(data)
        ? data
        : Array.isArray(data.data)
          ? data.data
          : [data];

      const transformed = transformApiData(invoices);
      setAllInvoices(transformed);
      setFilteredInvoices(transformed);

      const totalAmount = transformed.reduce(
        (sum, invoice) => sum + (invoice.totalAmount || 0),
        0
      );

      const invoiceCount = transformed.length;
      setDisplayedTotal(totalAmount);
      setDisplayedInvoiceCount(invoiceCount);
    };

    fetchInvoices();
  }, []);

  const filterInvoicesByDate = (invoices) => {
    if (!invoices || invoices.length === 0) {
      return [];
    }

    if (startDate === "mm/dd/yyyy" || endDate === "mm/dd/yyyy") {
      return invoices;
    }

    try {
      const startDateTime = parseDateTime(startDate, startTime);
      const endDateTime = parseDateTime(endDate, endTime);

      if (!startDateTime || !endDateTime) {
        console.error("Invalid date format");
        return invoices;
      }

      return invoices.filter((invoice) => {
        const invoiceDate = new Date(invoice.date);
        console.log(
          `Comparing invoice date: ${invoiceDate} with range: ${startDateTime} - ${endDateTime}`
        );
        return invoiceDate >= startDateTime && invoiceDate <= endDateTime;
      });
    } catch (err) {
      console.error("Error filtering invoices by date:", err);
      return invoices;
    }
  };

  const transformApiData = (data) => {
    if (!Array.isArray(data)) return [];
    return data.map((invoice) => {
      const items = (invoice.items || []).map((item) => ({
        description: item.item_name || "",
        quantity: Number(item.item_qty) || 0,
        unitPrice: Number(item.item_price) || 0,
        total: (Number(item.item_price) || 0) * (Number(item.item_qty) || 0),
      }));

      const subtotal = items.reduce((sum, item) => sum + item.total, 0);
      const taxAmount =
        invoice.tax && invoice.tax[0]
          ? (Number(invoice.tax[0].tax_amount) || 0) * subtotal
          : 0;

      const totalAmount = Number(invoice.total_invoice) || subtotal + taxAmount;
      return {
        firm: invoice.firm_name || "",
        client: invoice.client_name || "",
        invoiceNumber: invoice.invoice_number || "",
        date: invoice.invoice_date || new Date().toISOString(),
        dueDate: invoice.due_date || "",
        items: items,
        subtotal: subtotal,
        taxAmount: taxAmount,
        totalAmount: totalAmount,
        rawInvoiceNumber: invoice.invoice_number,
      };
    });
  };

  const fetchInvoices = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const today = new Date();
      const oneMonthAgo = new Date();
      oneMonthAgo.setMonth(today.getMonth() - 1);
      const formattedEndDate = today.toISOString().split("T")[0];
      const formattedStartDate = oneMonthAgo.toISOString().split("T")[0];
      const apiUrl = `${process.env.NEXT_PUBLIC_API_HOST}/api/invoices/journal?start_date=${formattedStartDate}&end_date=${formattedEndDate}`;
      const response = await fetch(apiUrl);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      if (!data || !data.data) {
        setAllInvoices([]);
        setFilteredInvoices([]);
        setDisplayedTotal(0);
        setDisplayedInvoiceCount(0);
        return;
      }

      const invoices = Array.isArray(data.data) ? data.data : [data.data];
      const transformedInvoices = transformApiData(invoices);
      setAllInvoices(transformedInvoices);

      if (startDate !== "mm/dd/yyyy" && endDate !== "mm/dd/yyyy") {
        const filtered = filterInvoicesByDate(transformedInvoices);
        setFilteredInvoices(filtered);

        const totalAmount = filtered.reduce(
          (sum, invoice) => sum + (Number(invoice.totalAmount) || 0),
          0
        );

        setDisplayedTotal(totalAmount);
        setDisplayedInvoiceCount(filtered.length);
      } else {
        setFilteredInvoices(transformedInvoices);
        const totalAmount = transformedInvoices.reduce(
          (sum, invoice) => sum + (Number(invoice.totalAmount) || 0),
          0
        );

        setDisplayedTotal(totalAmount);
        setDisplayedInvoiceCount(transformedInvoices.length);
      }

      console.log(
        `Loaded ${transformedInvoices.length} invoices, total: ${displayedTotal}`
      );
    } catch (err) {
      console.error("Error fetching invoices:", err);
      setError(`Failed to fetch invoices: ${err.message}`);
      setAllInvoices([]);
      setFilteredInvoices([]);
      setDisplayedTotal(0);
      setDisplayedInvoiceCount(0);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDateForInput = (dateStr) => {
    if (!dateStr || dateStr === "mm/dd/yyyy") return "";
    const [month, day, year] = dateStr.split("/");
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  };

  const formatDateForDisplay = (dateStr) => {
    if (!dateStr) return "mm/dd/yyyy";
    const [year, month, day] = dateStr.split("-");
    return `${month}/${day}/${year}`;
  };

  const formatDate = (dateStr) => {
    if (!dateStr || dateStr === "mm/dd/yyyy") return "date";
    const [month, day, year] = dateStr.split("/");
    return `${month}-${day}-${year}`;
  };

  const formatToISO8601 = (date, time) => {
    if (!date || date === "mm/dd/yyyy") return null;
    const [month, day, year] = date.split("/");
    const [hours, minutes] = time.split(":");
    const dateStr = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    const dateObj = new Date(dateStr);
    dateObj.setHours(parseInt(hours, 10));
    dateObj.setMinutes(parseInt(minutes, 10));
    dateObj.setSeconds(0);
    return dateObj.toISOString();
  };

  const handleGenerateFile = async () => {
    try {
      setIsGenerating(true);
      setError(null);

      if (startDate === "mm/dd/yyyy" || endDate === "mm/dd/yyyy") {
        setError("Please select valid dates");
        setIsGenerating(false);
        return;
      }

      const formattedStartDateTime = formatToISO8601(startDate, startTime);
      const formattedEndDateTime = formatToISO8601(endDate, endTime);

      if (!formattedStartDateTime || !formattedEndDateTime) {
        setError("Invalid date or time format");
        setIsGenerating(false);
        return;
      }

      if (new Date(formattedEndDateTime) <= new Date(formattedStartDateTime)) {
        setError("End date/time must be after start date/time");
        setIsGenerating(false);
        return;
      }

      const formattedStart = formattedStartDateTime.split("T")[0]; // yyyy-mm-dd
      const formattedEnd = formattedEndDateTime.split("T")[0]; // yyyy-mm-dd
      const invoices = await fetchInvoicesFromAPI(formattedStart, formattedEnd);

      const dateTimeSelection = {
        displayStartDate: startDate,
        displayEndDate: endDate,
        displayStartTime: startTime,
        displayEndTime: endTime,
      };

      if (selectedFormat === "pdf") {
        const pdfBytes = await generateInvoicePDF(invoices, dateTimeSelection);
        setGeneratedPDF(pdfBytes);
        setGeneratedExcel(null);
      } else if (selectedFormat === "excel") {
        const excelBytes = await generateInvoiceExcel(
          invoices,
          dateTimeSelection
        );
        setGeneratedExcel(excelBytes);
        setGeneratedPDF(null);
      }

      setIsGenerating(false);
    } catch (err) {
      console.error("Failed to generate:", err.message);
      setError(`Failed to generate: ${err.message}`);
      setIsGenerating(false);
    }
  };

  const parseDateTime = (dateStr, timeStr) => {
    if (!dateStr || dateStr === "mm/dd/yyyy") return null;
    try {
      const [month, day, year] = dateStr.split("/");
      const [hours, minutes] = timeStr.split(":");

      const result = new Date(
        parseInt(year),
        parseInt(month) - 1,
        parseInt(day),
        parseInt(hours),
        parseInt(minutes)
      );

      return isNaN(result.getTime()) ? null : result;
    } catch (error) {
      console.error("Error parsing date/time:", error);
      return null;
    }
  };

  const InvoicePreviewTable = ({ invoices }) => {
    if (
      invoices.length === 0 ||
      startDate === "mm/dd/yyyy" ||
      endDate === "mm/dd/yyyy"
    ) {
      return null;
    }

    return (
      <motion.div
        className="backdrop-blur-xl bg-white/5 rounded-xl border border-white/10 p-6 col-span-1 lg:col-span-2"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <div className="overflow-x-auto">
          <h3 className="text-lg font-semibold text-white mb-3">
            Invoice Preview
          </h3>
          <div className="text-sm text-gray-300 mb-3">
            Showing {invoices.length} invoice(s) from {startDate} {startTime} to{" "}
            {endDate} {endTime}
          </div>
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-white/10">
                <th className="px-4 py-2 text-left text-white border-b border-gray-600">
                  Invoice #
                </th>
                <th className="px-4 py-2 text-left text-white border-b border-gray-600">
                  Date
                </th>
                <th className="px-4 py-2 text-left text-white border-b border-gray-600">
                  Client
                </th>
                <th className="px-4 py-2 text-right text-white border-b border-gray-600">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice, idx) => (
                <tr
                  key={invoice.invoiceNumber || idx}
                  className="hover:bg-white/5"
                >
                  <td className="px-4 py-2 border-b border-gray-700 text-gray-300">
                    {invoice.invoiceNumber}
                  </td>
                  <td className="px-4 py-2 border-b border-gray-700 text-gray-300">
                    {new Date(invoice.date).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-2 border-b border-gray-700 text-gray-300">
                    {invoice.client}
                  </td>
                  <td className="px-4 py-2 border-b border-gray-700 text-gray-300 text-right">
                    {formatCurrency(invoice.totalAmount)}
                  </td>
                </tr>
              ))}
              {invoices.length > 0 && (
                <tr className="bg-white/10">
                  <td
                    colSpan="3"
                    className="px-4 py-2 text-right font-semibold text-white"
                  >
                    Total
                  </td>
                  <td className="px-4 py-2 text-right font-semibold text-white">
                    {formatCurrency(
                      invoices.reduce(
                        (sum, inv) => sum + (inv.totalAmount || 0),
                        0
                      )
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
    );
  };
  const handleDownload = async () => {
    try {
      setIsLoading(true);

      const dateTimeSelection = {
        displayStartDate: startDate,
        displayEndDate: endDate,
        displayStartTime: startTime,
        displayEndTime: endTime,
      };

      const invoicesToUse =
        filteredInvoices.length > 0 ? filteredInvoices : allInvoices;
      if (selectedFormat === "pdf") {
        const pdfBytes =
          generatedPDF ||
          (await generateInvoicePDF(invoicesToUse, dateTimeSelection));
        const fileName = `Invoice_Journal_${formatDate(startDate)}_${formatDate(
          endDate
        )}.pdf`;
        downloadPDF(pdfBytes, fileName);
      } else if (selectedFormat === "excel") {
        const excelBytes =
          generatedExcel ||
          (await generateInvoiceExcel(invoicesToUse, dateTimeSelection));
        const fileName = `Invoice_Journal_${formatDate(startDate)}_${formatDate(
          endDate
        )}.xlsx`;
        downloadExcel(excelBytes, fileName);
      }

      setIsLoading(false);
    } catch (error) {
      setError(
        `Failed to download ${selectedFormat.toUpperCase()}: ${error.message}`
      );
      console.error(`Error downloading ${selectedFormat}:`, error);
      setIsLoading(false);
    }
  };

  const handlePreview = async () => {
    try {
      setIsLoading(true);

      const dateTimeSelection = {
        displayStartDate: startDate,
        displayEndDate: endDate,
        displayStartTime: startTime,
        displayEndTime: endTime,
      };

      if (selectedFormat === "pdf") {
        const invoicesToUse =
          filteredInvoices.length > 0 ? filteredInvoices : allInvoices;
        const pdfBytes =
          generatedPDF ||
          (await generateInvoicePDF(invoicesToUse, dateTimeSelection));
        previewPDF(pdfBytes);
      }

      setIsLoading(false);
    } catch (error) {
      setError(
        `Failed to preview ${selectedFormat.toUpperCase()}: ${error.message}`
      );
      console.error(`Error previewing ${selectedFormat}:`, error);
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setStartDate("mm/dd/yyyy");
    setEndDate("mm/dd/yyyy");
    setStartTime("00:00");
    setEndTime("00:00");
    setSelectedFormat("pdf");
    setError(null);
    setFilteredData(null);
    setGeneratedPDF(null);
    setGeneratedExcel(null);
    setFilteredInvoices(allInvoices);

    const totalAmount = allInvoices.reduce(
      (sum, invoice) => sum + (invoice.totalAmount || 0),
      0
    );

    setDisplayedTotal(totalAmount);
    setDisplayedInvoiceCount(allInvoices.length);
  };

  const handleGoBack = () => {
    setGeneratedPDF(null);
    setGeneratedExcel(null);
    setFilteredData(null);
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  return (
    <div className="relative min-h-screen font-sans">
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        activePage="invoice-journal"
      />
      <div className="mx-4 sm:mx-20">
        <nav
          className={`fixed top-4 left-4 right-4 z-40 rounded-3xl transition-all duration-300 ${isScrolled
            ? "backdrop-blur-sm bg-white/10 shadow-lg border border-white/20"
            : "bg-transparent"
            }`}
        >
          <div className="flex justify-between items-center py-4 px-6 sm:px-24">
            <div className="flex items-center gap-7">
              <button
                onClick={toggleSidebar}
                className="text-white hover:bg-white/20 p-2 cursor-pointer rounded-full transition-colors mr-2"
                aria-label="Toggle sidebar"
              >
                <Menu className="w-6 h-6" />
              </button>
              <Link href="/" className='flex flex-row items-center gap-4'>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="url(#gradientColor)"
                  className="w-9 h-9"
                >
                  <defs>
                    <linearGradient id="gradientColor" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#4665ED" />
                      <stop offset="100%" stopColor="#FFFFFF" />
                    </linearGradient>
                  </defs>
                  <path d="M19 2H8a2 2 0 0 0-2 2v3h2V4h11v16H8v-3H6v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2Zm-7 13H4v-2h8v2Zm4-4H4V9h12v2ZM4 7h12V5H4v2Z" />
                </svg>
                <span
                  className="text-xl sm:text-2xl font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white"
                >
                  AI Document Reading
                </span>
              </Link>
            </div>
          </div>
        </nav>
      </div>
      <div className="pt-16 p-4 sm:p-8 pb-20 gap-16 sm:p-20">
        <main className="flex flex-col space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 0 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          >
            <h1 className="text-3xl mt-16 font-bold mb-3">
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-blue-300">
                Export Documents
              </span>
            </h1>
            <p className="text-gray-300 text-lg">
              Generate comprehensive documents in excel format for specific date ranges
            </p>
          </motion.div>
          {isLoading && (
            <div className="flex justify-center items-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
            </div>
          )}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-red-500/20 border border-red-500/50 text-red-200 p-4 rounded-lg mb-4"
            >
              {error}
            </motion.div>
          )}
          {!isLoading && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <motion.div
                className="backdrop-blur-xl bg-white/5 rounded-xl border border-white/10 p-6 col-span-1 lg:col-span-2"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
              >
                {!generatedPDF && !generatedExcel ? (
                  <motion.div className="space-y-6" variants={formVariants}>
                    <h2 className="text-xl font-semibold text-white mb-6">
                      Generate Journal Report
                    </h2>
                    <div className="space-y-2">
                      <label className="block font-medium text-white">
                        Start Date & Time
                      </label>
                      <div className="flex gap-2">
                        <div className="relative flex-grow">
                          <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                            <Calendar size={16} className="text-gray-300" />
                          </div>
                          <input
                            type="date"
                            value={
                              startDate === "mm/dd/yyyy"
                                ? ""
                                : formatDateForInput(startDate)
                            }
                            onChange={(e) =>
                              setStartDate(formatDateForDisplay(e.target.value))
                            }
                            className="pl-10 pr-4 py-2 w-full text-white border border-gray-500 rounded-lg focus:ring-blue-500 focus:border-blue-500 bg-gray-700/30"
                            required
                          />
                        </div>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                            <Clock size={16} className="text-gray-300" />
                          </div>
                          <input
                            type="time"
                            value={startTime}
                            onChange={(e) => setStartTime(e.target.value)}
                            className="pl-10 pr-4 py-2 w-36 border border-gray-500 rounded-lg focus:ring-blue-500 text-white focus:border-blue-500 bg-gray-700/30"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="block font-medium text-white">
                        End Date & Time
                      </label>
                      <div className="flex gap-2">
                        <div className="relative flex-grow">
                          <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                            <Calendar size={16} className="text-gray-300" />
                          </div>
                          <input
                            type="date"
                            value={
                              endDate === "mm/dd/yyyy"
                                ? ""
                                : formatDateForInput(endDate)
                            }
                            onChange={(e) =>
                              setEndDate(formatDateForDisplay(e.target.value))
                            }
                            className="pl-10 pr-4 py-2 w-full border border-gray-500 rounded-lg focus:ring-blue-500 text-white focus:border-blue-500 bg-gray-700/30"
                            required
                          />
                        </div>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                            <Clock size={16} className="text-gray-300" />
                          </div>
                          <input
                            type="time"
                            value={endTime}
                            onChange={(e) => setEndTime(e.target.value)}
                            className="pl-10 pr-4 py-2 w-36 border border-gray-500 rounded-lg focus:ring-blue-500 text-white focus:border-blue-500 bg-gray-700/30"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="block font-medium text-white">
                        Output Format
                      </label>
                      <div className="flex gap-4">
                        <button
                          type="button"
                          onClick={() => setSelectedFormat("pdf")}
                          className={`flex-1 flex items-center cursor-pointer justify-center gap-2 px-4 py-3 rounded-lg border ${selectedFormat === "pdf"
                            ? "bg-blue-600/40 border-blue-500 text-blue-100"
                            : "bg-gray-700/30 border-gray-600 text-gray-300 hover:bg-gray-700/50"
                            } transition-colors`}
                        >
                          <FileText size={20} />
                          <span>PDF Format</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedFormat("excel")}
                          className={`flex-1 flex items-center cursor-pointer justify-center gap-2 px-4 py-3 rounded-lg border ${selectedFormat === "excel"
                            ? "bg-green-600/40 border-green-500 text-green-100"
                            : "bg-gray-700/30 border-gray-600 text-gray-300 hover:bg-gray-700/50"
                            } transition-colors`}
                        >
                          <FileSpreadsheet size={20} />
                          <span>Excel Format</span>
                        </button>
                      </div>
                    </div>
                    <div className="flex justify-end gap-3 mt-6">
                      <button
                        onClick={handleReset}
                        className="px-4 py-2 rounded-lg bg-gray-600 cursor-pointer text-white hover:bg-gray-700 flex items-center gap-2"
                      >
                        <RefreshCw size={16} />
                        Reset
                      </button>
                      <button
                        onClick={handleGenerateFile}
                        // disabled={
                        //   !startDate ||
                        //   !endDate ||
                        //   startDate === "mm/dd/yyyy" ||
                        //   endDate === "mm/dd/yyyy" ||
                        //   isGenerating ||
                        //   displayedInvoiceCount === 0
                        // }
                        className={`px-4 py-2 rounded-lg flex items-center gap-2 ${!startDate ||
                          !endDate ||
                          startDate === "mm/dd/yyyy" ||
                          endDate === "mm/dd/yyyy" ||
                          isGenerating ||
                          displayedInvoiceCount === 0
                          ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                          : selectedFormat === "pdf"
                            ? "bg-blue-500 text-white hover:bg-blue-600 cursor-pointer"
                            : "bg-green-500 text-white hover:bg-green-600 cursor-pointer"
                          }`}
                      >
                        {isGenerating
                          ? "Generating..."
                          : `Generate ${selectedFormat.toUpperCase()}`}
                        {isGenerating && (
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        )}
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    className="space-y-6"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.5 }}
                  >
                    <h2 className="text-xl font-semibold text-white">
                      Generated Report
                    </h2>
                    <div
                      className={`bg-green-500/20 border-green-500/50 border p-4 rounded-xl`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`bg-green-500 rounded-full p-2`}>
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-6 w-6 text-white"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                        </div>
                        <div>
                          <h3 className={`text-green-300 font-medium`}>
                            Invoice Journal Generated Successfully
                          </h3>
                          <p className="text-gray-300 text-sm mt-1">
                            Your invoice journal has been filtered by selected
                            date range and is ready to download or preview.
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col font-semibold gap-3 mt-4">
                      <button
                        onClick={handlePreview}
                        className={`px-4 py-3 rounded-lg ${selectedFormat === "pdf"
                          ? "bg-green-600 text-white cursor-pointer hover:bg-green-700"
                          : selectedFormat === "excel"
                            ? "bg-gray-600 text-white cursor-not-allowed"
                            : ""
                          } flex items-center justify-center gap-2`}
                        disabled={selectedFormat !== "pdf" || isLoading}
                      >
                        <Eye size={18} />
                        {isLoading ? (
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            <span>Loading...</span>
                          </div>
                        ) : (
                          <span>
                            {selectedFormat === "pdf"
                              ? "Preview PDF"
                              : "Preview Not Available for Excel"}
                          </span>
                        )}
                      </button>
                      <button
                        onClick={handleDownload}
                        className={`px-4 py-3 rounded-lg ${selectedFormat === "pdf"
                          ? "bg-blue-600 hover:bg-blue-700"
                          : "bg-green-600 hover:bg-green-700"
                          } text-white cursor-pointer flex items-center justify-center gap-2`}
                        disabled={isLoading}
                      >
                        <Download size={18} />
                        {isLoading ? (
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            <span>Loading...</span>
                          </div>
                        ) : (
                          <span>Download {selectedFormat.toUpperCase()}</span>
                        )}
                      </button>
                      <button
                        onClick={handleGoBack}
                        className="px-4 py-3 rounded-lg bg-gray-700 text-white cursor-pointer hover:bg-gray-800 flex items-center justify-center gap-2"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-5 w-5"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                        >
                          <path
                            fillRule="evenodd"
                            d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z"
                            clipRule="evenodd"
                          />
                        </svg>
                        Back to Form
                      </button>
                    </div>
                  </motion.div>
                )}
              </motion.div>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.3 }}
                className="backdrop-blur-xl bg-white/5 rounded-xl border border-white/10 p-6"
              >
                <h2 className="text-xl font-semibold text-white mb-6">
                  Invoice Summary
                </h2>
                <div className="space-y-8">
                  <div className="bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded-xl p-6 border border-blue-500/20">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="bg-blue-500/30 p-3 rounded-lg">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-6 w-6 text-blue-300"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                      </div>
                      <div>
                        <span className="text-gray-300 text-sm">
                          Total Amount
                        </span>
                        <div className="mt-1 font-bold text-2xl text-white">
                          {startDate !== "mm/dd/yyyy" &&
                            endDate !== "mm/dd/yyyy"
                            ? formatCurrency(displayedTotal)
                            : formatCurrency(0)}
                        </div>
                      </div>
                    </div>
                    <div className="text-xs text-gray-400 mt-2">
                      {startDate !== "mm/dd/yyyy" && endDate !== "mm/dd/yyyy"
                        ? `For selected period: ${startDate} ${startTime} - ${endDate} ${endTime}`
                        : "Select date range to view total amount"}
                    </div>
                  </div>
                  <div className="bg-gradient-to-br from-green-500/20 to-teal-500/20 rounded-xl p-6 border border-green-500/20">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="bg-green-500/30 p-3 rounded-lg">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-6 w-6 text-green-300"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                          />
                        </svg>
                      </div>
                      <div>
                        <span className="text-gray-300 text-sm">
                          Invoice Count
                        </span>
                        <div className="mt-1 font-bold text-2xl text-white">
                          {startDate !== "mm/dd/yyyy" &&
                            endDate !== "mm/dd/yyyy"
                            ? displayedInvoiceCount
                            : 0}
                        </div>
                      </div>
                    </div>
                    <div className="text-xs text-gray-400 mt-2">
                      {startDate !== "mm/dd/yyyy" && endDate !== "mm/dd/yyyy"
                        ? displayedInvoiceCount === 0
                          ? "No documents found for the selected criteria"
                          : `Showing ${displayedInvoiceCount} invoice(s)`
                        : "Select date range to view invoice count"}
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
          <InvoicePreviewTable invoices={filteredInvoices} />
        </main>
      </div>
    </div>
  );
}
