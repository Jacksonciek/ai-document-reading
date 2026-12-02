"use client";
import { demoFetch, DEMO_API_BASE } from "@/demo/api";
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
  Wallet,
  Search,
  Plus,
  X,
} from "lucide-react";
import Link from "next/link";
import Sidebar from "@/components/sidebar";
import CompanyFilterPopUp from "@/components/companyFilterPopUp";

const documentTypes = [
  {
    id: "SalesInvoice",
    name: "Sales Invoice",
    description: "Generate sales invoice records",
    icon: Receipt,
    color: "from-blue-500 to-blue-600",
    bgColor: "from-blue-500/20 to-blue-600/20",
    borderColor: "border-blue-500/30",
    hoverColor: "hover:from-blue-600 hover:to-blue-700",
    exportEndpoint: "sales_invoices",
  },
  {
    id: "PurchaseInvoice",
    name: "Purchase Invoice",
    description: "Generate purchase order documents",
    icon: ShoppingCart,
    color: "from-green-500 to-green-600",
    bgColor: "from-green-500/20 to-green-600/20",
    borderColor: "border-green-500/30",
    hoverColor: "hover:from-green-600 hover:to-green-700",
    exportEndpoint: "purchase_invoices",
  },
  {
    id: "BankStatement",
    name: "Bank Statements",
    description: "Export cash and bank transaction records",
    icon: Wallet,
    color: "from-amber-500 to-amber-600",
    bgColor: "from-amber-500/20 to-amber-600/20",
    borderColor: "border-amber-500/30",
    hoverColor: "hover:from-amber-600 hover:to-amber-700",
    exportEndpoint: "bank_statements",
  }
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
  const [selectedDocumentType, setSelectedDocumentType] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [generationSuccess, setGenerationSuccess] = useState(false);
  const [selectedCompanies, setSelectedCompanies] = useState([]);
  const [isCompanyPopupOpen, setIsCompanyPopupOpen] = useState(false);
  const [timeFieldFilter, setTimeFieldFilter] = useState("document");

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

  const handleApplyCompanyFilter = (companies) => {
    setSelectedCompanies(companies);
  };

  const handleCompaniesChange = (companies) => {
    setSelectedCompanies(companies);
  };

  const clearCompanySelection = () => {
    setSelectedCompanies([]);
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

  // useEffect(() => {
  //   const processData = (data) => {
  //     const invoices = Array.isArray(data)
  //       ? data
  //       : Array.isArray(data.data)
  //         ? data.data
  //         : [data];

  //     const transformed = transformApiData(invoices);
  //     setAllInvoices(transformed);
  //     setFilteredInvoices(transformed);

  //     const totalAmount = transformed.reduce(
  //       (sum, invoice) => sum + (invoice.totalAmount || 0),
  //       0
  //     );

  //     const invoiceCount = transformed.length;
  //     setDisplayedTotal(totalAmount);
  //     setDisplayedInvoiceCount(invoiceCount);
  //   };

  //   fetchInvoices();
  // }, [selectedDocumentType]);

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

  const getTimeFieldLabels = () => {
    if (selectedDocumentType === "BankStatement") {
      return { upload: "Upload date", document: "Transaction Date" };
    }
    return { upload: "Upload date", document: "Invoice Date" };
  };

  // const fetchInvoices = async () => {
  //   try {
  //     setIsLoading(true);
  //     setError(null);

  //     // Get current document type configuration
  //     const docType = getSelectedDocumentType();
  //     if (!docType) {
  //       throw new Error("Invalid document type selected");
  //     }

  //     const today = new Date();
  //     const oneMonthAgo = new Date();
  //     oneMonthAgo.setMonth(today.getMonth() - 1);
  //     const formattedEndDate = today.toISOString().split("T")[0];
  //     const formattedStartDate = oneMonthAgo.toISOString().split("T")[0];

  //     // Use the summaryEndpoint for fetching document summary data
  //     const apiUrl = `${DEMO_API_BASE}/api/${docType.summaryEndpoint}?start_date=${formattedStartDate}&end_date=${formattedEndDate}`;

  //     console.log(`Fetching ${docType.name} data from: ${apiUrl}`);

  //     const response = await demoFetch(apiUrl);

  //     if (!response.ok) {
  //       throw new Error(`HTTP error! status: ${response.status}`);
  //     }

  //     const data = await response.json();
  //     if (!data || !data.data) {
  //       setAllInvoices([]);
  //       setFilteredInvoices([]);
  //       setDisplayedTotal(0);
  //       setDisplayedInvoiceCount(0);
  //       return;
  //     }

  //     const invoices = Array.isArray(data.data) ? data.data : [data.data];
  //     const transformedInvoices = transformApiData(invoices);
  //     setAllInvoices(transformedInvoices);

  //     if (startDate !== "mm/dd/yyyy" && endDate !== "mm/dd/yyyy") {
  //       const filtered = filterInvoicesByDate(transformedInvoices);
  //       setFilteredInvoices(filtered);

  //       const totalAmount = filtered.reduce(
  //         (sum, invoice) => sum + (Number(invoice.totalAmount) || 0),
  //         0
  //       );

  //       setDisplayedTotal(totalAmount);
  //       setDisplayedInvoiceCount(filtered.length);
  //     } else {
  //       setFilteredInvoices(transformedInvoices);
  //       const totalAmount = transformedInvoices.reduce(
  //         (sum, invoice) => sum + (Number(invoice.totalAmount) || 0),
  //         0
  //       );

  //       setDisplayedTotal(totalAmount);
  //       setDisplayedInvoiceCount(transformedInvoices.length);
  //     }

  //     console.log(
  //       `Loaded ${transformedInvoices.length} ${docType.name} documents, total: ${displayedTotal}`
  //     );
  //   } catch (err) {
  //     console.error("Error fetching documents:", err);
  //     const docType = getSelectedDocumentType();
  //     setError(`Failed to fetch ${docType?.name || 'document'} data: ${err.message}`);
  //     setAllInvoices([]);
  //     setFilteredInvoices([]);
  //     setDisplayedTotal(0);
  //     setDisplayedInvoiceCount(0);
  //   } finally {
  //     setIsLoading(false);
  //   }
  // };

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


  const formatDateForAPI = (date) => {
    if (!date || date === "mm/dd/yyyy") return null;
    const [month, day, year] = date.split("/");
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  };
  // Error notification state (add these to your component state)
  const [errorNotification, setErrorNotification] = useState(null);

  // Dynamic Island Error Handler Method
  const showDynamicIslandError = (statusCode, statusText = '') => {
    const errorMessages = {
      400: 'Bad Request - Invalid parameters',
      401: 'Unauthorized - Authentication required',
      403: 'Forbidden - Access denied',
      404: 'Not Found - Resource not found',
      408: 'Request Timeout - Server took too long to respond',
      429: 'Too Many Requests - Rate limit exceeded',
      500: 'Internal Server Error - Something went wrong',
      502: 'Bad Gateway - Server connection failed',
      503: 'Service Unavailable - Server temporarily down',
      504: 'Gateway Timeout - Server timeout'
    };

    const errorDetail = errorMessages[statusCode] || statusText || 'Unknown Error';

    const notification = {
      id: Date.now(),
      status: `Error ${statusCode}`,
      detail: errorDetail,
      timestamp: new Date().toLocaleTimeString("en-US")
    };

    setErrorNotification(notification);

    // Auto-hide after 5 seconds
    setTimeout(() => {
      setErrorNotification(null);
    }, 5000);
  };

  // Dynamic Island Error Component (JSX)
  const DynamicIslandError = () => {
    if (!errorNotification) return null;

    return (
      <div
        className="fixed top-4 left-1/2 transform -translate-x-1/2 z-[9999] animate-slide-down"
        style={{
          zIndex: 2147483647 // Highest possible z-index
        }}
      >
        <div className="bg-black/90 backdrop-blur-xl rounded-full px-6 py-3 shadow-2xl border border-white/10">
          <div className="flex items-center space-x-3">
            {/* Error Icon */}
            <div className="w-6 h-6 bg-red-500 rounded-full flex items-center justify-center flex-shrink-0">
              <svg
                className="w-3 h-3 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </div>

            {/* Error Content */}
            <div className="text-white">
              <div className="font-semibold text-sm">
                {errorNotification.status}
              </div>
              <div className="text-xs text-gray-300 opacity-90">
                {errorNotification.detail}
              </div>
            </div>

            {/* Close Button */}
            <button
              onClick={() => setErrorNotification(null)}
              className="ml-2 text-gray-400 hover:text-white transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  };

  // CSS for slide-down animation (add to your CSS file or styled-components)
  const slideDownKeyframes = `
@keyframes slide-down {
  from {
    transform: translate(-50%, -100%);
    opacity: 0;
  }
  to {
    transform: translate(-50%, 0);
    opacity: 1;
  }
}

.animate-slide-down {
  animation: slide-down 0.3s ease-out;
}
`;

  // Usage in your main component JSX:
  // Add this component to your return statement
  // <DynamicIslandError />

  // Example of how to manually trigger the error (for testing):
  // showDynamicIslandError(404, 'Resource not found');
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
      let apiUrl = `${DEMO_API_BASE}/api/export/${docType.exportEndpoint}?start_date=${formattedStartDate}&end_date=${formattedEndDate}`;
      if (selectedCompanies.length > 0) {
        const companyNames = selectedCompanies.map((c) => c.company_name).join(',');
        apiUrl += `&company_name=${encodeURIComponent(companyNames)}`;
      }
      if (timeFieldFilter === 'upload') {
        apiUrl += `&time_field=created_at`;
      }

      console.log(`Generating Excel for ${docType.name} from: ${apiUrl}`);

      const response = await demoFetch(apiUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.status !== 200) {
        showDynamicIslandError(response.status, response.statusText);
        throw new Error(`API request failed with status ${response.status}`);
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

  const handleReset = () => {
    setStartDate("mm/dd/yyyy");
    setEndDate("mm/dd/yyyy");
    setStartTime("00:00");
    setEndTime("00:00");
    setSelectedDocumentType(null);
    setTimeFieldFilter("document");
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

  return (
    <div className="relative min-h-screen font-sans">
      <DynamicIslandError />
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
                  AI Document Reading | Jacksonciek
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
            <div className="">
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
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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

                    {/* Choose Company */}
                    <div className="space-y-4">
                      <label className="block font-medium text-white">
                        Choose company
                      </label>
                      <div className="relative flex-1 min-w-0">
                        {selectedCompanies.length === 0 ? (
                          <button
                            onClick={() => setIsCompanyPopupOpen(true)}
                            className="w-full pl-10 pr-12 py-3 cursor-pointer border border-white/20 bg-white/10 rounded-3xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-left"
                          >
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                              <Search className="h-5 w-5 text-gray-400" />
                            </div>
                            <span className="text-gray-400">Search company...</span>
                            <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                              <Link
                                href="/create-company"
                                className="p-1 rounded-full hover:bg-white/20 transition-colors"
                                title="Create new company"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <Plus className="h-5 w-5 text-gray-400 hover:text-white" />
                              </Link>
                            </div>
                          </button>
                        ) : (
                          <div className="w-full px-5 py-3 border border-white/20 bg-white/10 rounded-3xl text-white">
                            <div className="flex items-center justify-between">
                              <div className="flex-1 min-w-0">
                                {selectedCompanies.length === 1 ? (
                                  <div className="truncate">
                                    <div className="font-medium">{selectedCompanies[0].company_name}</div>
                                    {selectedCompanies[0].address && (
                                      <div className="text-xs text-white/60 truncate">{selectedCompanies[0].address}</div>
                                    )}
                                  </div>
                                ) : (
                                  <div className="font-medium">
                                    {selectedCompanies.length} companies selected
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center gap-2 ml-2">
                                <button
                                  onClick={() => setIsCompanyPopupOpen(true)}
                                  className="p-1 rounded-full cursor-pointer hover:bg-white/20 transition-colors"
                                  title="Edit selection"
                                >
                                  <Search className="h-4 w-4 text-white/70 hover:text-white" />
                                </button>
                                <button
                                  onClick={clearCompanySelection}
                                  className="p-1 rounded-full cursor-pointer hover:bg-white/20 transition-colors"
                                  title="Clear selection"
                                >
                                  <X className="h-4 w-4 text-white/70 hover:text-white" />
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                    </div>
                  </div>

                  {/* Time Field Filter */}
                  <div className="flex items-center justify-center lg:justify-end">
                    <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-full p-1 w-full sm:w-auto">
                      <div className="flex w-full sm:w-auto">
                        <button
                          onClick={() => setTimeFieldFilter('upload')}
                          className={`flex-1 cursor-pointer sm:flex-none px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all duration-300 ${timeFieldFilter === 'upload' ? 'bg-blue-500 text-white shadow-lg' : 'text-gray-300 hover:text-white hover:bg-white/10'}`}
                        >
                          {getTimeFieldLabels().upload}
                        </button>
                        <button
                          onClick={() => setTimeFieldFilter('document')}
                          className={`flex-1 cursor-pointer sm:flex-none px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all duration-300 ${timeFieldFilter === 'document' ? 'bg-blue-500 text-white shadow-lg' : 'text-gray-300 hover:text-white hover:bg-white/10'}`}
                        >
                          {getTimeFieldLabels().document}
                        </button>
                      </div>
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
            </div>
          )}
        </main>
      </div>
      <CompanyFilterPopUp
        isOpen={isCompanyPopupOpen}
        onClose={() => setIsCompanyPopupOpen(false)}
        selectedCompanies={selectedCompanies}
        onCompaniesChange={handleCompaniesChange}
        onApplyFilter={handleApplyCompanyFilter}
        maxSelections={null}
      />
    </div>
  );
}