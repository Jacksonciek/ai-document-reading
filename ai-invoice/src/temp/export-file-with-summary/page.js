"use client";
import React from 'react';
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Clock,
  RefreshCw,
  FileSpreadsheet,
  Menu,
  DollarSign,
  CreditCard,
  ShoppingCart,
  Receipt,
} from "lucide-react";
import Link from "next/link";
import Sidebar from "@/components/sidebar";

const documentTypes = [
  {
    id: "INV",
    name: "Sales Invoice",
    description: "Generate sales invoice records",
    icon: DollarSign,
    color: "from-blue-500 to-blue-600",
    bgColor: "from-blue-500/20 to-blue-600/20",
    borderColor: "border-blue-500/30",
    hoverColor: "hover:from-blue-600 hover:to-blue-700",
    exportEndpoint: "invoices",
    summaryEndpoint: "invoices/journal",
  },
  {
    id: "BNK",
    name: "Cash & Bank Statements",
    description: "Export cash and bank transaction records",
    icon: CreditCard,
    color: "from-green-500 to-green-600",
    bgColor: "from-green-500/20 to-green-600/20",
    borderColor: "border-green-500/30",
    hoverColor: "hover:from-green-600 hover:to-green-700",
    exportEndpoint: "bank_statements",
    summaryEndpoint: "invoices/journal",
  },
  {
    id: "PURC",
    name: "Purchase Order",
    description: "Generate purchase order documents",
    icon: ShoppingCart,
    color: "from-purple-500 to-purple-600",
    bgColor: "from-purple-500/20 to-purple-600/20",
    borderColor: "border-purple-500/30",
    hoverColor: "hover:from-purple-600 hover:to-purple-700",
    exportEndpoint: "purchase_orders",
    summaryEndpoint: "invoices/journal",
  },
  {
    id: "PMT",
    name: "Payment Receipt",
    description: "Export payment receipt records",
    icon: Receipt,
    color: "from-orange-500 to-orange-600",
    bgColor: "from-orange-500/20 to-orange-600/20",
    borderColor: "border-orange-500/30",
    hoverColor: "hover:from-orange-600 hover:to-orange-700",
    exportEndpoint: "payments",
    summaryEndpoint: "invoices/journal",
  },
];

export default function CreateJournal() {
  const getInitialDate = () => {
    return "mm/dd/yyyy";
  };

  const [startDate, setStartDate] = useState(getInitialDate());
  const [endDate, setEndDate] = useState(getInitialDate());
  const [startTime, setStartTime] = useState("00:00");
  const [endTime, setEndTime] = useState("00:00");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [allInvoices, setAllInvoices] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [displayedTotal, setDisplayedTotal] = useState(0);
  const [displayedInvoiceCount, setDisplayedInvoiceCount] = useState(0);
  const [selectedDocumentType, setSelectedDocumentType] = useState("INV");
  const [isMobile, setIsMobile] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [generationSuccess, setGenerationSuccess] = useState(false);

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
  }, [selectedDocumentType]);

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

  const getSelectedDocumentType = () => {
    return documentTypes.find(type => type.id === selectedDocumentType);
  };

  const fetchInvoices = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Get current document type configuration
      const docType = getSelectedDocumentType();
      if (!docType) {
        throw new Error("Invalid document type selected");
      }

      const today = new Date();
      const oneMonthAgo = new Date();
      oneMonthAgo.setMonth(today.getMonth() - 1);
      const formattedEndDate = today.toISOString().split("T")[0];
      const formattedStartDate = oneMonthAgo.toISOString().split("T")[0];

      // Use the summaryEndpoint for fetching document summary data
      const apiUrl = `${process.env.NEXT_PUBLIC_API_HOST}/api/${docType.summaryEndpoint}?start_date=${formattedStartDate}&end_date=${formattedEndDate}`;

      console.log(`Fetching ${docType.name} data from: ${apiUrl}`);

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
        `Loaded ${transformedInvoices.length} ${docType.name} documents, total: ${displayedTotal}`
      );
    } catch (err) {
      console.error("Error fetching documents:", err);
      const docType = getSelectedDocumentType();
      setError(`Failed to fetch ${docType?.name || 'document'} data: ${err.message}`);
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

  const formatDateForAPI = (date) => {
    if (!date || date === "mm/dd/yyyy") return null;
    const [month, day, year] = date.split("/");
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  };

  const handleGenerateExcel = async () => {
    try {
      setIsGenerating(true);
      setError(null);

      if (startDate === "mm/dd/yyyy" || endDate === "mm/dd/yyyy") {
        setError("Please select valid dates");
        setIsGenerating(false);
        return;
      }

      const formattedStartDate = formatDateForAPI(startDate);
      const formattedEndDate = formatDateForAPI(endDate);

      if (!formattedStartDate || !formattedEndDate) {
        setError("Invalid date format");
        setIsGenerating(false);
        return;
      }

      if (new Date(formattedEndDate) <= new Date(formattedStartDate)) {
        setError("End date must be after start date");
        setIsGenerating(false);
        return;
      }

      // Get current document type configuration
      const docType = getSelectedDocumentType();
      if (!docType) {
        throw new Error("Invalid document type selected");
      }

      // API call to generate Excel using the exportEndpoint
      const apiUrl = `${process.env.NEXT_PUBLIC_API_HOST}/api/export/${docType.exportEndpoint}?start_date=${formattedStartDate}&end_date=${formattedEndDate}`;

      console.log(`Generating Excel for ${docType.name} from: ${apiUrl}`);

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      // Parse the JSON response to get the download URL
      const responseData = await response.json();

      if (responseData.url) {
        // Create a download link for the file URL
        const link = document.createElement('a');
        link.href = responseData.url;
        link.download = `${docType.name.replace(/\s+/g, '_')}_Export_${formatDate(startDate)}_${formatDate(endDate)}.xlsx`;
        link.target = '_blank'; // Open in new tab as fallback
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setGenerationSuccess(true);
        console.log(`Successfully generated ${docType.name} export: ${responseData.message}`);
      } else {
        throw new Error(responseData.message || 'No download URL received from server');
      }

      setIsGenerating(false);
    } catch (err) {
      console.error("Failed to generate Excel:", err.message);
      setError(`Failed to generate Excel: ${err.message}`);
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

  const DocumentPreviewTable = ({ documents }) => {
    if (
      documents.length === 0 ||
      startDate === "mm/dd/yyyy" ||
      endDate === "mm/dd/yyyy"
    ) {
      return null;
    }

    const docType = getSelectedDocumentType();

    return (
      <motion.div
        className="backdrop-blur-xl bg-white/5 rounded-xl border border-white/10 p-6 col-span-1 lg:col-span-2"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <div className="overflow-x-auto">
          <h3 className="text-lg font-semibold text-white mb-3">
            Document Preview - {docType?.name}
          </h3>
          <div className="text-sm text-gray-300 mb-3">
            Showing {documents.length} document(s) from {startDate} {startTime} to{" "}
            {endDate} {endTime}
          </div>
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-white/10">
                <th className="px-4 py-2 text-left text-white border-b border-gray-600">
                  Document #
                </th>
                <th className="px-4 py-2 text-left text-white border-b border-gray-600">
                  Date
                </th>
                <th className="px-4 py-2 text-left text-white border-b border-gray-600">
                  Client/Description
                </th>
                <th className="px-4 py-2 text-right text-white border-b border-gray-600">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc, idx) => (
                <tr
                  key={doc.invoiceNumber || idx}
                  className="hover:bg-white/5"
                >
                  <td className="px-4 py-2 border-b border-gray-700 text-gray-300">
                    {doc.invoiceNumber}
                  </td>
                  <td className="px-4 py-2 border-b border-gray-700 text-gray-300">
                    {new Date(doc.date).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-2 border-b border-gray-700 text-gray-300">
                    {doc.client}
                  </td>
                  <td className="px-4 py-2 border-b border-gray-700 text-gray-300 text-right">
                    {formatCurrency(doc.totalAmount)}
                  </td>
                </tr>
              ))}
              {documents.length > 0 && (
                <tr className="bg-white/10">
                  <td
                    colSpan="3"
                    className="px-4 py-2 text-right font-semibold text-white"
                  >
                    Total
                  </td>
                  <td className="px-4 py-2 text-right font-semibold text-white">
                    {formatCurrency(
                      documents.reduce(
                        (sum, doc) => sum + (doc.totalAmount || 0),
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

  const handleReset = () => {
    setStartDate("mm/dd/yyyy");
    setEndDate("mm/dd/yyyy");
    setStartTime("00:00");
    setEndTime("00:00");
    setSelectedDocumentType("INV");
    setError(null);
    setGenerationSuccess(false);
    setFilteredInvoices(allInvoices);

    const totalAmount = allInvoices.reduce(
      (sum, invoice) => sum + (invoice.totalAmount || 0),
      0
    );

    setDisplayedTotal(totalAmount);
    setDisplayedInvoiceCount(allInvoices.length);
  };

  const handleGoBack = () => {
    setGenerationSuccess(false);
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
      <motion.nav
          className={`fixed top-4 left-4 right-4 z-40 rounded-3xl transition-all duration-300 ${isScrolled
            ? "backdrop-blur-sm bg-white/10 shadow-lg border border-white/20"
            : "bg-transparent"
            }`}
          initial={{ y: -100 }}
          animate={{ y: 0 }}
          transition={{ type: "spring", stiffness: 100, damping: 20 }}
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
            <div className="flex items-center gap-3">
              <button
                onClick={toggleSidebar}
                className=" lg:hidden text-white  hover:bg-white/20  p-2  cursor-pointer rounded-full  transition-colors mr-2"
                aria-label="Toggle sidebar"
              >
                <Menu className="w-6 h-6" />
              </button>
              <Link href="/" className="flex lg:hidden flex-row gap-3">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="url(#navGradientColor)"
                  className="sm:w-8 sm:h-8"
                >
                  <defs>
                    <linearGradient id="navGradientColor" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#4665ED" />
                      <stop offset="100%" stopColor="#FFFFFF" />
                    </linearGradient>
                  </defs>
                  <path d="M19 2H8a2 2 0 0 0-2 2v3h2V4h11v16H8v-3H6v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2Zm-7 13H4v-2h8v2Zm4-4H4V9h12v2ZM4 7h12V5H4v2Z" />
                </svg>
                <span className="text-xl sm:text-2xl font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-white">
                  AI Invoice
                </span>
              </Link>
            </div>
          </div>
        </motion.nav>
      </div>
      <div className="pt-16 p-4 sm:p-8 pb-20 gap-16 sm:p-20">
        <main className="flex flex-col space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 0 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          >
            <h1 className="text-3xl mt-12 font-bold mb-3">
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-blue-300">
                Export Documents
              </span>
            </h1>
            <p className="text-gray-300 text-lg">
              Generate comprehensive Excel reports for specific document types and date ranges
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
                {!generationSuccess ? (
                  <motion.div className="space-y-6" variants={formVariants}>
                    <h2 className="text-xl font-semibold text-white mb-6">
                      Generate Excel Report
                    </h2>

                    {/* Document Type Selection */}
                    <div className="space-y-4">
                      <label className="block font-medium text-white">
                        Document Type
                      </label>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {documentTypes.map((type) => {
                          const IconComponent = type.icon;
                          const isSelected = selectedDocumentType === type.id;

                          return (
                            <motion.button
                              key={type.id}
                              type="button"
                              onClick={() => setSelectedDocumentType(type.id)}
                              className={`relative p-4 rounded-xl border transition-all duration-300 cursor-pointer group ${isSelected
                                ? `bg-gradient-to-br ${type.bgColor} ${type.borderColor} border-2`
                                : "bg-gray-700/30 border-gray-600 hover:bg-gray-700/50 hover:border-gray-500"
                                }`}
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.98 }}
                            >
                              <div className="flex items-center gap-3">
                                <div className={`p-3 rounded-lg ${isSelected
                                  ? `bg-gradient-to-br ${type.color} shadow-lg`
                                  : "bg-gray-600 group-hover:bg-gray-500"
                                  }`}>
                                  <IconComponent size={24} className="text-white" />
                                </div>
                                <div className="text-left">
                                  <h3 className={`font-semibold ${isSelected ? "text-white" : "text-gray-300"
                                    }`}>
                                    {type.name}
                                  </h3>
                                  <p className={`text-sm ${isSelected ? "text-gray-200" : "text-gray-400"
                                    }`}>
                                    {type.description}
                                  </p>
                                </div>
                              </div>
                              {isSelected && (
                                <motion.div
                                  className="absolute top-2 right-2 bg-white rounded-full p-1"
                                  initial={{ scale: 0 }}
                                  animate={{ scale: 1 }}
                                  transition={{ duration: 0.2 }}
                                >
                                  <svg
                                    className="w-4 h-4 text-green-600"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M5 13l4 4L19 7"
                                    />
                                  </svg>
                                </motion.div>
                              )}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Date and Time Selection */}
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
                            className="pl-10 pr-4 py-2 w-full text-white border border-gray-500 rounded-lg focus:border-blue-500 bg-gray-700/30"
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

                    {/* Action Buttons */}
                    <div className="flex gap-4 pt-4 justify-end">
                      <motion.button
                        onClick={handleReset}
                        className="flex items-center cursor-pointer justify-center gap-2 px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-all duration-300"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                      >
                        <RefreshCw size={18} />
                        Reset
                      </motion.button>
                      <motion.button
                        onClick={handleGenerateExcel}
                        disabled={
                          isGenerating ||
                          startDate === "mm/dd/yyyy" ||
                          endDate === "mm/dd/yyyy"
                        }
                        className="flex items-center justify-center cursor-pointer gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 shadow-lg"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                      >
                        {isGenerating ? (
                          <>
                            <RefreshCw size={18} className="animate-spin" />
                            Generating...
                          </>
                        ) : (
                          <>
                            <FileSpreadsheet size={18} />
                            Generate Excel
                          </>
                        )}
                      </motion.button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5 }}
                    className="text-center py-12"
                  >
                    <div className="bg-green-500/20 border border-green-500/50 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-6">
                      <svg
                        className="w-10 h-10 text-green-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    </div>
                    <h3 className="text-2xl font-semibold text-white mb-4">
                      Excel Generated Successfully!
                    </h3>
                    <p className="text-gray-300 mb-8">
                      Your {documentTypes.find(type => type.id === selectedDocumentType)?.name} report has been downloaded.
                    </p>
                    <motion.button
                      onClick={handleGoBack}
                      className="px-6 py-3 bg-gradient-to-r cursor-pointer from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all duration-300"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      Generate Another Report
                    </motion.button>
                  </motion.div>
                )}
              </motion.div>

              {/* Summary Statistics */}
              {/* <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.3 }}
                className="backdrop-blur-xl bg-white/5 rounded-xl border border-white/10 p-6"
              >
                <h2 className="text-xl font-semibold text-white mb-6">
                  Document Summary
                </h2>
                <div className="space-y-8">
                  <div className={`bg-gradient-to-br ${getSelectedDocumentType()?.bgColor} rounded-xl p-6 border ${getSelectedDocumentType()?.borderColor}`}>
                    <div className="flex items-center gap-3 mb-2">
                      <div className={`bg-gradient-to-br ${getSelectedDocumentType()?.color} p-3 rounded-lg shadow-lg`}>
                        {React.createElement(getSelectedDocumentType()?.icon, {
                          size: 24,
                          className: "text-white"
                        })}
                      </div>
                      <div className="flex-1">
                        <span className="text-gray-300 text-sm">
                          Selected Document Type
                        </span>
                        <div className="mt-1 font-bold text-xl text-white">
                          {getSelectedDocumentType()?.name}
                        </div>
                      </div>
                      <div className="bg-white/20 backdrop-blur-sm rounded-full px-3 py-1">
                        <span className="text-white text-xs font-medium">
                          {selectedDocumentType}
                        </span>
                      </div>
                    </div>
                  </div>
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
                          Document Count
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
                          ? `No ${documentTypes.find(type => type.id === selectedDocumentType)?.name.toLowerCase()}s found for the selected criteria`
                          : `Showing ${displayedInvoiceCount} ${documentTypes.find(type => type.id === selectedDocumentType)?.name.toLowerCase()}(s)`
                        : "Select date range to view document count"}
                    </div>
                  </div>
                </div>
              </motion.div> */}

              {/* Document Preview Table */}
              {/* <DocumentPreviewTable documents={filteredInvoices} /> */}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}