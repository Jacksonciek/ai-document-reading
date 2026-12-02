"use client";
import { demoFetch, DEMO_API_BASE } from "@/demo/api";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Sidebar from "@/components/sidebar";
import { Menu } from "lucide-react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

const SalesInvoice = () => {
  const [allInvoices, setAllInvoices] = useState([]);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [expandedRows, setExpandedRows] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [uploadStatus, setUploadStatus] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isMobile, setIsMobile] = useState(false);
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [copied, setCopied] = useState(false);
  const tableRef = useRef(null);
  const rowRefs = useRef([]);
  const tableBodyRef = useRef(null);
  const headerRef = useRef(null);
  const fileInputRef = useRef(null);
  const [selectedRows, setSelectedRows] = useState({});
  const [selectAll, setSelectAll] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [invoiceToReject, setInvoiceToReject] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [totalCount, setTotalCount] = useState(0);
  const [filteredTotalCount, setFilteredTotalCount] = useState(0);

  const invoicesPerPage = 10;

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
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

  const handleSearch = (e) => {
    setSearchTerm(e.target.value);
  };
  // Error notification state (add these to your component state)
  const [errorNotification, setErrorNotification] = useState(null);

  // Dynamic Island Error Handler Method
  const showDynamicIslandError = (statusCode, statusText = "") => {
    const errorMessages = {
      400: "Bad Request - Invalid parameters",
      401: "Unauthorized - Authentication required",
      403: "Forbidden - Access denied",
      404: "Not Found - Resource not found",
      408: "Request Timeout - Server took too long to respond",
      429: "Too Many Requests - Rate limit exceeded",
      500: "Internal Server Error - Something went wrong",
      502: "Bad Gateway - Server connection failed",
      503: "Service Unavailable - Server temporarily down",
      504: "Gateway Timeout - Server timeout",
    };

    const errorDetail =
      errorMessages[statusCode] || statusText || "Unknown Error";

    const notification = {
      id: Date.now(),
      status: `Error ${statusCode}`,
      detail: errorDetail,
      timestamp: new Date().toLocaleTimeString("en-US"),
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
          zIndex: 2147483647, // Highest possible z-index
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
              <svg
                className="w-4 h-4"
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
  // Updated fetchInvoices function to work with 0-based pagination
  const fetchInvoices = async (page = 0, forSearch = false) => {
    setIsLoading(true);
    try {
      const apiHost = DEMO_API_BASE;

      // If searching, fetch all data for client-side filtering
      // Otherwise use server-side pagination
      const limit = forSearch ? 1000 : invoicesPerPage;
      const offset = forSearch ? 0 : page * invoicesPerPage;

      let url = `${apiHost}/api/SalesInvoice?limit=${limit}&offset=${offset}&sort_by=updated_at&sort_order=desc`;

      // Add status filter if not "all"
      if (statusFilter !== "all") {
        url += `&status=${statusFilter}`;
      }

      const response = await demoFetch(url);
      if (response.status !== 200) {
        showDynamicIslandError(response.status, response.statusText);
        throw new Error(`API request failed with status ${response.status}`);
      }

      const responseData = await response.json();
      const invoicesData = responseData.data || responseData;
      const serverTotalCount = responseData.total_count || invoicesData.length;
      const formattedInvoices = Array.isArray(invoicesData)
        ? invoicesData
        : [invoicesData];
      const processedInvoices = formattedInvoices.map((invoice) => {
        return {
          ...invoice,
          client_name: invoice.client_name || invoice.clients_name || null,
          tax: invoice.tax || [],
        };
      });

      setAllInvoices(processedInvoices);

      // Apply client-side search filter
      let filtered = processedInvoices;
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        filtered = processedInvoices.filter(
          (invoice) =>
            invoice.client_name?.client_id
              ?.toString()
              ?.toLowerCase()
              ?.includes(term) ||
            invoice.client_name?.name?.toLowerCase()?.includes(term) ||
            invoice.invoice_number?.toLowerCase()?.includes(term)
        );
      }

      setFilteredInvoices(filtered);

      // Set counts based on whether we're searching or not
      if (forSearch || searchTerm.trim()) {
        setTotalCount(serverTotalCount); // Keep original total for reference
        setFilteredTotalCount(filtered.length); // Use filtered count for pagination
      } else {
        setTotalCount(serverTotalCount);
        setFilteredTotalCount(serverTotalCount);
      }

      return {
        currentPageInvoices: filtered,
        totalCount: serverTotalCount,
      };
    } catch (err) {
      console.error("Error loading invoice data:", err);
      setError("Failed to load invoice data. Please try again.");
      return { currentPageInvoices: [], totalCount: 0 };
    } finally {
      setIsLoading(false);
    }
  };

  // Updated useEffect for search functionality
  useEffect(() => {
    setCurrentPage(0); // Reset to first page when searching
    if (searchTerm.trim()) {
      // Fetch all data when searching for client-side filtering
      fetchInvoices(0, true);
    } else {
      // Fetch first page when not searching
      fetchInvoices(0, false);
    }
    setExpandedRows({});
  }, [searchTerm]);

  // Updated useEffect for status filter changes
  useEffect(() => {
    setCurrentPage(0); // Reset to first page when filter changes
    if (searchTerm.trim()) {
      fetchInvoices(0, true);
    } else {
      fetchInvoices(0, false);
    }
  }, [statusFilter]);

  // Updated useEffect for pagination
  useEffect(() => {
    if (!searchTerm.trim()) {
      // Only fetch new data if not searching (server-side pagination)
      fetchInvoices(currentPage, false);
    }
    // If searching, data is already available in filteredInvoices
  }, [currentPage]);

  // Updated getCurrentPageInvoices to handle search vs normal pagination
  const getCurrentPageInvoices = () => {
    if (searchTerm.trim()) {
      // Client-side pagination for search results
      const startIndex = currentPage * invoicesPerPage;
      const endIndex = startIndex + invoicesPerPage;
      return filteredInvoices.slice(startIndex, endIndex);
    } else {
      // Server-side pagination - return all fetched invoices
      return filteredInvoices;
    }
  };

  const currentInvoices = getCurrentPageInvoices();

  // Updated getTotalPages calculation
  const getTotalPages = () => {
    if (searchTerm.trim()) {
      // Use filtered count for search results
      return Math.ceil(filteredTotalCount / invoicesPerPage);
    } else {
      // Use server total count for normal pagination
      return Math.ceil(totalCount / invoicesPerPage);
    }
  };

  const totalPages = getTotalPages();

  // Updated changePage function
  const changePage = async (pageNumber) => {
    if (
      pageNumber === currentPage ||
      pageNumber < 0 ||
      pageNumber >= totalPages
    )
      return;

    setIsAnimating(true);
    setExpandedRows({});
    setCurrentPage(pageNumber);

    try {
      // Only fetch new data if we're not searching (server-side pagination)
      if (!searchTerm.trim()) {
        await fetchInvoices(pageNumber, false);
      }
      // If searching, the data is already available in filteredInvoices

      if (tableRef.current) {
        tableRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } finally {
      setTimeout(() => setIsAnimating(false), 100);
    }
  };

  // Updated getPaginationInfo function
  const getPaginationInfo = () => {
    if (searchTerm.trim()) {
      // Use filtered data for search results
      const startItem =
        filteredTotalCount > 0 ? currentPage * invoicesPerPage + 1 : 0;
      const endItem = Math.min(
        (currentPage + 1) * invoicesPerPage,
        filteredTotalCount
      );
      return {
        startItem,
        endItem,
        total: filteredTotalCount,
        isFiltered: true,
      };
    } else {
      // Use server data for normal pagination
      const startItem = totalCount > 0 ? currentPage * invoicesPerPage + 1 : 0;
      const endItem = Math.min((currentPage + 1) * invoicesPerPage, totalCount);
      return {
        startItem,
        endItem,
        total: totalCount,
        isFiltered: false,
      };
    }
  };

  // Updated renderPaginationButtons function
  const renderPaginationButtons = () => {
    const buttons = [];

    // Get pagination info
    const { startItem, endItem, total, isFiltered } = getPaginationInfo();

    // Don't render pagination if no data
    if (total === 0) {
      return null;
    }

    // Previous button
    buttons.push(
      <button
        key="prev"
        onClick={() => changePage(currentPage - 1)}
        disabled={currentPage === 0}
        className={`px-3 py-1 mx-1 rounded-md ${
          currentPage === 0
            ? "bg-gray-700 text-gray-400 cursor-not-allowed"
            : "bg-blue-700/50 hover:bg-blue-600/50 cursor-pointer text-white"
        }`}
      >
        &laquo;
      </button>
    );

    // Generate page numbers (adjusted for 0-based indexing)
    const getVisiblePages = () => {
      const visiblePages = [];
      const maxVisiblePages = 5;

      if (totalPages <= maxVisiblePages) {
        for (let i = 0; i < totalPages; i++) {
          visiblePages.push(i);
        }
      } else {
        visiblePages.push(0);

        if (currentPage > 2) {
          visiblePages.push("...");
        }

        const start = Math.max(1, currentPage - 1);
        const end = Math.min(totalPages - 2, currentPage + 1);

        for (let i = start; i <= end; i++) {
          if (!visiblePages.includes(i)) {
            visiblePages.push(i);
          }
        }

        if (currentPage < totalPages - 3) {
          visiblePages.push("...");
        }

        if (totalPages > 1 && !visiblePages.includes(totalPages - 1)) {
          visiblePages.push(totalPages - 1);
        }
      }

      return visiblePages;
    };

    const visiblePages = getVisiblePages();
    visiblePages.forEach((page, index) => {
      if (page === "...") {
        buttons.push(
          <span key={`ellipsis-${index}`} className="px-2 text-white">
            ...
          </span>
        );
      } else {
        buttons.push(
          <button
            key={page}
            onClick={() => changePage(page)}
            className={`px-3 py-1 mx-1 rounded-md ${
              currentPage === page
                ? "bg-blue-500 text-white"
                : "bg-blue-700/30 hover:bg-blue-600/50 cursor-pointer text-white"
            }`}
          >
            {page + 1} {/* Display page number as 1-based for user */}
          </button>
        );
      }
    });

    // Next button
    buttons.push(
      <button
        key="next"
        onClick={() => changePage(currentPage + 1)}
        disabled={currentPage === totalPages - 1}
        className={`px-3 py-1 mx-1 rounded-md ${
          currentPage === totalPages - 1
            ? "bg-gray-700 text-gray-400 cursor-not-allowed"
            : "bg-blue-700/50 hover:bg-blue-600/50 cursor-pointer text-white"
        }`}
      >
        &raquo;
      </button>
    );

    return (
      <div className="flex flex-col items-center">
        <div className="flex mb-2">{buttons}</div>
        {total > 0 && (
          <div className="text-white text-sm mt-2">
            Showing {startItem}-{endItem} of {total}{" "}
            {isFiltered ? "filtered " : ""}invoices
          </div>
        )}
      </div>
    );
  };

  const toggleRowDetails = (invoice) => {
    const id = invoice.id;
    setExpandedRows((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    if (isAnimating) return;
    rowRefs.current = rowRefs.current.slice(0, filteredInvoices.length);
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
    gsap.killTweensOf(rowRefs.current);

    if (rowRefs.current.length > 0 && tableBodyRef.current) {
      gsap.set(rowRefs.current, {
        opacity: 0,
        y: 30,
        scale: 0.98,
      });

      const masterTl = gsap.timeline({
        defaults: {
          ease: "power3.out",
          duration: 0.6,
        },
        scrollTrigger: {
          trigger: tableBodyRef.current,
          start: "top 80%",
          end: "bottom top",
          toggleActions: "play none none none",
          markers: false,
          anticipatePin: 1,
        },
      });

      rowRefs.current.forEach((row, index) => {
        if (row) {
          masterTl.to(
            row,
            {
              opacity: 1,
              y: 0,
              scale: 1,
              delay: index * 0.05,
            },
            index * 0.03
          );
        }
      });

      rowRefs.current.forEach((row, index) => {
        if (row) {
          ScrollTrigger.create({
            trigger: row,
            start: "top 85%",
            onEnter: () => {
              gsap.to(row, {
                opacity: 1,
                y: 0,
                scale: 1,
                duration: 0.5,
                ease: "power2.out",
              });
            },
            onLeaveBack: () => {
              gsap.to(row, {
                opacity: 0,
                y: 30,
                scale: 0.98,
                duration: 0.3,
              });
            },
          });
        }
      });
    }

    return () => {
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
      gsap.killTweensOf(rowRefs.current);
    };
  }, [filteredInvoices, currentPage, isAnimating]);

  const handleSelectInvoice = (invoice) => {
    setSelectedInvoice(invoice);
    setIsModalOpen(true);
  };

  const formatCurrency = (amount, currency) => {
    const isAmountValid =
      amount !== "" &&
      amount !== "NAN" &&
      amount !== undefined &&
      amount !== null;
    const isCurrencyValid =
      currency !== "" &&
      currency !== "NAN" &&
      currency !== undefined &&
      currency !== null;

    if (!isAmountValid) {
      return "—";
    }

    if (isAmountValid && !isCurrencyValid) {
      return amount;
    }

    return currency + " " + amount;
  };

  const formatCurrencyField = (amount, currency) => {
    const isAmountValid =
      amount !== "" &&
      amount !== "NAN" &&
      amount !== undefined &&
      amount !== null;
    const isCurrencyValid =
      currency !== "" &&
      currency !== "NAN" &&
      currency !== undefined &&
      currency !== null;

    if (!isAmountValid) {
      return <span className="text-red-500 animate-pulse">empty</span>;
    }

    if (isAmountValid && !isCurrencyValid) {
      return amount;
    }

    return currency + " " + amount;
  };

  const formatDate = (dateString) => {
    if (
      dateString === "" ||
      dateString === "NAN" ||
      dateString === undefined ||
      dateString === null
    )
      return <span className="text-red-500 animate-pulse">empty</span>;
    else
      return new Date(dateString).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
  };

  const formatField = (value) => {
    if (
      value === "" ||
      value === null ||
      value === undefined ||
      value === "NAN"
    ) {
      return <span className="text-red-500 animate-pulse">empty</span>;
    }
    // Handle case where value is an object with a name property
    if (typeof value === "object" && value !== null && "name" in value) {
      return value.name;
    }
    return value;
  };

  const formatFieldData = (value) => {
    if (
      value === "" ||
      value === null ||
      value === undefined ||
      value === "NAN"
    ) {
      return "—";
    }
    // Handle case where value is an object with a name property
    if (typeof value === "object" && value !== null && "name" in value) {
      return value.name;
    }
    return value;
  };

  const formatQuantity = (qty, unit) => {
    const isQtyValid =
      qty !== "" && qty !== "NAN" && qty !== undefined && qty !== null;
    const isUnitValid =
      unit !== "" && unit !== "NAN" && unit !== undefined && unit !== null;

    if (!isQtyValid) {
      return <span className="text-red-500 animate-pulse">empty</span>;
    }

    if (isQtyValid && !isUnitValid) {
      return qty;
    }

    return qty;
  };

  const formatPaid = (paid) => {
    if (paid === "NOT_PAID") {
      return "Not Paid";
    } else if (paid === "PAID") {
      return "Paid";
    } else {
      return <span className="text-red-500 animate-pulse">empty</span>;
    }
  };

  const noResultsMessage = () => {
    if (filteredInvoices.length === 0 && searchTerm.trim() !== "") {
      return (
        <div className="text-center py-8 text-white">
          <p className="text-xl">
            No documents found matching &quot;{searchTerm}&quot;
          </p>
          <p className="text-gray-400 mt-2">
            Try a different search term or clear your search
          </p>
        </div>
      );
    }
    return null;
  };

  if (isLoading && !allInvoices.length) {
    return (
      <div className="w-full flex justify-center items-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error && !allInvoices.length) {
    return (
      <div className="w-full min-h-screen text-center py-8 text-red-400">
        <p className="text-xl">Error loading invoices</p>
        <p className="text-gray-400 mt-2">{error}</p>
        <button
          onClick={() => fetchInvoices(currentPage)}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          Retry
        </button>
      </div>
    );
  }

  // const calculateTotalTax = (taxArray) => {
  //   if (!taxArray || !Array.isArray(taxArray)) return 0;
  //   return taxArray.reduce((total, tax) => total + (tax.tax_amount || 0), 0);
  // };

  // const calculateOtherCost = (costArray) => {
  //   if (!costArray || !Array.isArray(costArray)) return 0;
  //   return costArray.reduce(
  //     (total, cost) => total + (cost.other_cost_amount || 0),
  //     0
  //   );
  // };

  // const calculateSubtotal = (invoice) => {
  //   const totalTax = calculateTotalTax(invoice.tax);
  //   return (invoice.total_invoice || 0) - totalTax;
  // };

  return (
    <div className="relative min-h-screen font-sans pt-24">
      <DynamicIslandError />
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        activePage="home"
      />
      <div className="mx-4 sm:mx-20">
        <motion.nav
          className={`fixed top-2 left-2 right-2 md:top-4 md:left-4 md:right-4 z-40 rounded-2xl md:rounded-3xl transition-all duration-300 ${
            isScrolled
              ? "backdrop-blur-sm bg-white/10 shadow-lg border border-white/20"
              : "bg-transparent"
          }`}
          initial={{ y: -100 }}
          animate={{ y: 0 }}
          transition={{ type: "spring", stiffness: 100, damping: 20 }}
        >
          <div className="flex justify-between items-center py-3 px-4 sm:py-4 sm:px-6 lg:px-24">
            <div className="flex items-center gap-2 sm:gap-4 lg:gap-7 flex-1 min-w-0">
              <button
                onClick={toggleSidebar}
                className="text-white hover:bg-white/20 p-1.5 sm:p-2 cursor-pointer rounded-full transition-colors flex-shrink-0"
                aria-label="Toggle sidebar"
              >
                <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
              <Link
                href="/"
                className="flex flex-row items-center gap-2 sm:gap-3 lg:gap-4 min-w-0"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="url(#gradientColor)"
                  className="w-7 h-7 sm:w-8 sm:h-8 lg:w-9 lg:h-9 flex-shrink-0"
                >
                  <defs>
                    <linearGradient
                      id="gradientColor"
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="100%"
                    >
                      <stop offset="0%" stopColor="#4665ED" />
                      <stop offset="100%" stopColor="#FFFFFF" />
                    </linearGradient>
                  </defs>
                  <path d="M19 2H8a2 2 0 0 0-2 2v3h2V4h11v16H8v-3H6v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2Zm-7 13H4v-2h8v2Zm4-4H4V9h12v2ZM4 7h12V5H4v2Z" />
                </svg>
                <span className="text-lg sm:text-lg md:text-xl lg:text-2xl font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white">
                  AI Document Reading | Jacksonciek
                </span>
              </Link>
            </div>
            <div className="sm:hidden">
              <button
                onClick={() => setIsSearchExpanded(!isSearchExpanded)}
                className="text-white p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
                aria-label="Toggle search"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-4.35-4.35M10 18a8 8 0 100-16 8 8 0 000 16z"
                  />
                </svg>
              </button>
            </div>

            {/* Tablet and Desktop: Full search bar */}
            <div className="hidden sm:flex items-center backdrop-blur-md bg-white/10 border border-white/20 rounded-full px-3 py-2 lg:px-4 lg:py-2 shadow-lg w-[400px]">
              <input
                type="text"
                placeholder={
                  window.innerWidth < 1024
                    ? "Search documents..."
                    : "Search by id, name, or invoice number"
                }
                className="flex-grow bg-transparent text-white placeholder:text-gray-300 focus:outline-none w-full text-sm lg:text-base min-w-0"
                style={{ width: window.innerWidth < 1024 ? "120px" : "200px" }}
                value={searchTerm}
                onChange={handleSearch}
              />
              <button className="text-white p-1 rounded-full bg-white/20 hover:bg-white/30 transition-colors ml-2 flex-shrink-0">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4 lg:h-5 lg:w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-4.35-4.35M10 18a8 8 0 100-16 8 8 0 000 16z"
                  />
                </svg>
              </button>
            </div>
          </div>

          {/* Mobile Expanded Search Bar */}
          <motion.div
            className="sm:hidden overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{
              height: isSearchExpanded ? "auto" : 0,
              opacity: isSearchExpanded ? 1 : 0,
            }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
          >
            <div className="px-4 pb-3">
              <div className="flex items-center backdrop-blur-md bg-white/10 border border-white/20 rounded-full px-3 py-2 shadow-lg">
                <input
                  type="text"
                  placeholder="Search..."
                  className="flex-grow bg-transparent text-white placeholder:text-gray-300 focus:outline-none w-full text-sm"
                  value={searchTerm}
                  onChange={handleSearch}
                  autoFocus={isSearchExpanded}
                />
                <button
                  onClick={() => setIsSearchExpanded(false)}
                  className="text-white p-1 rounded-full bg-white/20 hover:bg-white/30 transition-colors ml-2 flex-shrink-0"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.nav>
      </div>
      <div className="min-h-screen pt-10 p-6 pb-10 gap-16 sm:px-24">
        <main className="flex flex-col space-y-12">
          <div className="w-full" ref={tableRef}>
            <div className="flex justify-between items-center mb-8">
              <div className="flex flex-col">
                <div className="flex flex-row text-3xl items-center gap-3 ">
                  <span className="font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white">
                    Sales Invoices
                  </span>
                </div>
                <p className="text-white mt-2 font-semibold text-lg">
                  Create, manage, and review all sales invoices to track
                  outgoing revenue
                </p>
              </div>
            </div>
            {uploadStatus && (
              <div
                className={`mb-6 p-4 rounded-lg ${
                  uploadStatus.includes("Successfully")
                    ? "bg-green-700/30 text-green-300"
                    : "bg-yellow-700/30 text-yellow-300"
                }`}
              >
                <div className="flex items-center">
                  {uploadStatus.includes("Successfully") ? (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-5 w-5 mr-2"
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
                  ) : (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-5 w-5 mr-2"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                      />
                    </svg>
                  )}
                  <span>{uploadStatus}</span>
                </div>
              </div>
            )}
            {searchTerm.trim() !== "" && (
              <div className="mb-6 text-white">
                <p>
                  {filteredInvoices.length}{" "}
                  {filteredInvoices.length === 1 ? "invoice" : "invoices"} found
                  matching &quot;{searchTerm}&quot;
                </p>
              </div>
            )}
            {noResultsMessage()}
            {isLoading && allInvoices.length > 0 && (
              <div className="w-full flex justify-center items-center h-16 mb-4">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
              </div>
            )}
            <div className="w-full overflow-hidden">
              {filteredInvoices.length > 0 ? (
                <div className="w-full relative">
                  {/* Desktop and Tablet Table View */}
                  <div className="hidden md:block">
                    <table className="w-full border-collapse">
                      <thead ref={headerRef} className="sticky top-20 z-10">
                        <tr className="bg-gradient-to-r from-blue-900/80 to-indigo-900/80 backdrop-blur-md text-white">
                          <th className="px-4 lg:px-8 py-4 text-center rounded-tl-lg text-sm lg:text-base">
                            Client ID
                          </th>
                          <th className="px-2 lg:px-4 py-4 text-center text-sm lg:text-base">
                            Client Name
                          </th>
                          <th className="px-1 lg:px-2 py-4 text-center text-sm lg:text-base">
                            Invoice Number
                          </th>
                          <th className="px-2 lg:px-4 py-4 text-center hidden lg:table-cell text-sm lg:text-base">
                            Due Date
                          </th>
                          <th className="px-1 lg:px-2 py-4 text-center text-sm lg:text-base">
                            Total Amount
                          </th>
                          <th className="px-4 lg:px-10 py-4 text-center rounded-tr-lg text-sm lg:text-base">
                            Actions
                          </th>
                        </tr>
                      </thead>
                    </table>
                    <div
                      className="w-full scrollbar-hide"
                      ref={tableBodyRef}
                      style={{
                        scrollbarWidth: "none",
                        msOverflowStyle: "none",
                      }}
                    >
                      <table className="w-full border-collapse">
                        <tbody>
                          {filteredInvoices.map((invoice, index) => {
                            const isExpanded = expandedRows[invoice.id];
                            return (
                              <tr
                                key={invoice.id}
                                ref={(el) => (rowRefs.current[index] = el)}
                                className="transition-all duration-300 hover:bg-white/5"
                              >
                                <td colSpan={6} className="p-0">
                                  <div
                                    className={`bg-white/5 backdrop-blur-sm border border-white/10 rounded-lg shadow-lg mb-4 overflow-hidden transition-all duration-300 ${
                                      isExpanded ? "transform scale-[1.02]" : ""
                                    }`}
                                  >
                                    <div className="grid grid-cols-5 lg:grid-cols-6 items-center p-2 lg:p-4">
                                      <div className="text-white font-medium text-center text-sm lg:text-base">
                                        {formatField(
                                          invoice.client_name?.client_id
                                        )}
                                      </div>
                                      <div className="text-gray-300 text-center text-sm lg:text-base">
                                        {formatField(invoice.client_name?.name)}
                                      </div>
                                      <div className="text-blue-400 text-center text-sm lg:text-base">
                                        {formatField(invoice.invoice_number)}
                                      </div>
                                      <div className="hidden lg:block text-gray-300 text-center text-sm lg:text-base">
                                        {formatDate(invoice.due_date)}
                                      </div>
                                      <div className="text-green-400 text-center font-semibold text-sm lg:text-base">
                                        {formatCurrencyField(
                                          invoice.total_invoice,
                                          invoice.currency
                                        )}
                                      </div>
                                      <div className="text-center flex justify-center space-x-2">
                                        <button
                                          onClick={() =>
                                            toggleRowDetails(invoice)
                                          }
                                          className="px-2 lg:px-3 py-1 lg:py-2 cursor-pointer bg-blue-700 hover:bg-blue-600 text-white rounded-md transition-colors text-xs lg:text-sm"
                                        >
                                          {expandedRows[invoice.id]
                                            ? "Hide"
                                            : "Show"}
                                        </button>
                                      </div>
                                    </div>
                                    {isExpanded && (
                                      <div className="bg-gray-800/40 border-t border-white/10 p-2 lg:p-4 transition-all duration-500 ease-in-out">
                                        <div className="grid grid-cols-1 mx-2 lg:mx-4 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
                                          <div className="bg-gray-800/40 border border-white/10 rounded-lg p-3 lg:p-4">
                                            <h3 className="text-white font-semibold mb-2 text-sm lg:text-base">
                                              Sales Invoice Details
                                            </h3>
                                            <div className="grid grid-cols-2 gap-2 lg:gap-3 text-xs lg:text-sm">
                                              <div className="text-gray-400">
                                                Invoice Number:
                                              </div>
                                              <div className="text-white font-medium">
                                                {formatField(
                                                  invoice.invoice_number
                                                )}
                                              </div>
                                              <div className="text-gray-400">
                                                Invoice Date:
                                              </div>
                                              <div className="text-white">
                                                {formatDate(
                                                  invoice.invoice_date
                                                )}
                                              </div>
                                              <div className="text-gray-400">
                                                Due Date:
                                              </div>
                                              <div className="text-white">
                                                {formatDate(invoice.due_date)}
                                              </div>
                                              <div className="text-gray-400">
                                                Client ID:
                                              </div>
                                              <div className="text-white">
                                                {formatField(
                                                  invoice.client_name?.client_id
                                                )}
                                              </div>
                                              <div className="text-gray-400">
                                                Client Name:
                                              </div>
                                              <div className="text-white">
                                                {formatField(
                                                  invoice.client_name?.name
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                          <div className="bg-gray-800/40 border border-white/10 rounded-lg p-3 lg:p-4">
                                            <h3 className="text-white font-semibold mb-2 text-sm lg:text-base">
                                              Document Information
                                            </h3>
                                            <div className="grid grid-cols-2 gap-2 lg:gap-3 text-xs lg:text-sm">
                                              <div className="text-gray-400">
                                                Class Type:
                                              </div>
                                              <div className="text-white">
                                                {formatField(
                                                  invoice.class_type
                                                )}
                                              </div>
                                              <div className="text-gray-400">
                                                Created At:
                                              </div>
                                              <div className="text-white">
                                                {formatDate(invoice.created_at)}
                                              </div>
                                              <div className="text-gray-400">
                                                Updated At:
                                              </div>
                                              <div className="text-white">
                                                {formatDate(invoice.updated_at)}
                                              </div>
                                            </div>
                                          </div>
                                          <div className="bg-gray-800/40 border border-white/10 rounded-lg p-3 lg:p-4 md:col-span-2 lg:col-span-1">
                                            <h3 className="text-white font-semibold mb-2 text-sm lg:text-base">
                                              Financial Summary
                                            </h3>
                                            <div className="grid grid-cols-2 gap-2 lg:gap-3 text-xs lg:text-sm">
                                              <div className="text-gray-400">
                                                Payment Status:
                                              </div>
                                              <div className="text-white">
                                                {formatPaid(
                                                  invoice.payment_status
                                                )}
                                              </div>
                                              <div className="text-gray-400">
                                                Currency:
                                              </div>
                                              <div className="text-white">
                                                {formatField(invoice.currency)}
                                              </div>
                                              {/* <div className="text-gray-400">
                                                Subtotal:
                                              </div>
                                              <div className="text-white">
                                                {formatCurrencyField(
                                                  calculateSubtotal(invoice),
                                                  invoice.currency
                                                )}
                                              </div> */}
                                              {/* <div className="text-gray-400">
                                                Tax:
                                              </div>
                                              <div className="text-white">
                                                {formatCurrencyField(
                                                  calculateTotalTax(
                                                    invoice.tax
                                                  ),
                                                  invoice.currency
                                                )}
                                              </div> */}
                                              {/* <div className="text-gray-400">
                                                Other:
                                              </div>
                                              <div className="text-white">
                                                {formatCurrencyField(
                                                  calculateOtherCost(
                                                    invoice.other_costs
                                                  ),
                                                  invoice.currency
                                                )}
                                              </div> */}
                                              <div className="text-gray-400 font-medium">
                                                Total Amount:
                                              </div>
                                              <div className="text-green-400 font-semibold">
                                                {formatCurrencyField(
                                                  invoice.total_invoice,
                                                  invoice.currency
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                        <div className="mt-4 lg:mt-6 mx-2 lg:mx-4">
                                          <h3 className="text-white font-semibold mb-3 text-sm lg:text-base">
                                            Sales Invoice Items
                                          </h3>
                                          <div className="overflow-x-auto">
                                            <table className="w-full text-xs lg:text-sm">
                                              <thead>
                                                <tr className="bg-gray-900/40 text-gray-200">
                                                  <th className="px-2 lg:px-4 py-2 text-left">
                                                    Item Name
                                                  </th>
                                                  <th className="px-2 lg:px-4 py-2 text-left hidden lg:table-cell">
                                                    Description
                                                  </th>
                                                  <th className="px-2 lg:px-4 py-2 text-center">
                                                    Qty
                                                  </th>
                                                  <th className="px-2 lg:px-4 py-2 text-right hidden md:table-cell">
                                                    Unit of item
                                                  </th>
                                                  <th className="px-2 lg:px-4 py-2 text-right">
                                                    Price
                                                  </th>
                                                </tr>
                                              </thead>
                                              <tbody>
                                                {invoice.items &&
                                                  invoice.items.map(
                                                    (item, index) => (
                                                      <tr
                                                        key={`${
                                                          invoice.id || index
                                                        }-item-${index}`}
                                                        className="border-b border-white/10 hover:bg-gray-900/30"
                                                      >
                                                        <td className="px-2 lg:px-4 py-3 text-white rounded-tl-lg">
                                                          {formatFieldData(
                                                            item.item_name
                                                          )}
                                                        </td>
                                                        <td className="px-2 lg:px-4 py-3 text-gray-400 hidden lg:table-cell">
                                                          {formatFieldData(
                                                            item.item_desc
                                                          )}
                                                        </td>
                                                        <td className="px-2 lg:px-4 py-3 text-white text-center">
                                                          {formatQuantity(
                                                            item.item_qty,
                                                            item.item_unit
                                                          )}
                                                        </td>
                                                        <td className="px-2 lg:px-4 py-3 text-white text-right hidden md:table-cell">
                                                          {item.item_unit}
                                                        </td>
                                                        <td className="px-2 lg:px-4 py-3 text-white text-right">
                                                          {formatCurrency(
                                                            item.unit_item_price,
                                                            invoice.currency
                                                          )}
                                                        </td>
                                                      </tr>
                                                    )
                                                  )}
                                              </tbody>
                                              <tfoot>
                                                {/* <tr className="bg-gray-800/40">
                                                  <td
                                                    colSpan="4"
                                                    className="px-2 lg:px-4 py-2 text-right text-gray-200"
                                                  >
                                                    Subtotal
                                                  </td>
                                                  <td
                                                    colSpan="4"
                                                    className="px-2 lg:px-4 py-2 text-right text-white"
                                                  >
                                                    {formatCurrency(
                                                      calculateSubtotal(
                                                        invoice
                                                      ),
                                                      invoice.currency
                                                    )}
                                                  </td>
                                                </tr> */}
                                                {invoice.tax &&
                                                  invoice.tax.map(
                                                    (tax, index) => (
                                                      <tr
                                                        key={`${
                                                          invoice.id || index
                                                        }-tax-${index}`}
                                                        className="bg-gray-800/40"
                                                      >
                                                        <td
                                                          colSpan="3"
                                                          className="px-2 lg:px-4 py-2 text-right text-gray-200"
                                                        >
                                                          {formatFieldData(
                                                            tax.tax_type
                                                          )}
                                                        </td>
                                                        <td
                                                          colSpan="4"
                                                          className="px-2 lg:px-4 py-2 text-right text-white"
                                                        >
                                                          {formatCurrency(
                                                            tax.tax_amount,
                                                            invoice.currency
                                                          )}
                                                        </td>
                                                      </tr>
                                                    )
                                                  )}
                                                {/* ===================Other */}
                                                {invoice.other_costs &&
                                                  invoice.other_costs.map(
                                                    (cost, index) => (
                                                      <tr
                                                        key={`${
                                                          invoice.id || index
                                                        }-tax-${index}`}
                                                        className="bg-gray-800/40"
                                                      >
                                                        <td
                                                          colSpan="3"
                                                          className="px-4 py-2 text-right text-gray-200"
                                                        >
                                                          {formatFieldData(
                                                            cost.other_cost_type
                                                          )}
                                                        </td>
                                                        <td
                                                          colSpan="4"
                                                          className="px-4 py-2 text-right text-white"
                                                        >
                                                          {formatCurrency(
                                                            cost.other_cost_amount,
                                                            invoice.currency
                                                          )}
                                                        </td>
                                                      </tr>
                                                    )
                                                  )}
                                                {/* DISCOUNT */}
                                                <tr className="bg-gray-800/40">
                                                  <td
                                                    colSpan="3"
                                                    className="px-4 py-2 text-right text-gray-200"
                                                  >
                                                    Discount
                                                  </td>
                                                  <td
                                                    colSpan="4"
                                                    className="px-4 py-2 text-right text-white"
                                                  >
                                                    {formatCurrency(invoice.discount, invoice.currency)}
                                                  </td>
                                                </tr>
                                                <tr className="bg-gray-900/40 font-medium">
                                                  <td
                                                    colSpan="3"
                                                    className="px-2 lg:px-4 py-2 text-right text-white"
                                                  >
                                                    Total
                                                  </td>
                                                  <td
                                                    colSpan="4"
                                                    className="px-2 lg:px-4 py-2 text-right text-green-400 font-semibold"
                                                  >
                                                    {formatCurrency(
                                                      invoice.total_invoice,
                                                      invoice.currency
                                                    )}
                                                  </td>
                                                </tr>
                                              </tfoot>
                                            </table>
                                          </div>
                                        </div>
                                        <div className="mt-4 lg:mt-6 mx-2 lg:mx-4">
                                          <h3 className="text-white font-semibold mb-3 text-sm lg:text-base">
                                            Sales Invoice Document
                                          </h3>
                                          <div className="flex flex-col items-center justify-center bg-gray-800/40 border border-white/10 rounded-lg p-4">
                                            <div className="flex items-center justify-center mb-3">
                                              <svg
                                                xmlns="http://www.w3.org/2000/svg"
                                                className="h-6 w-6 lg:h-8 lg:w-8 text-white"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                stroke="currentColor"
                                              >
                                                <path
                                                  strokeLinecap="round"
                                                  strokeLinejoin="round"
                                                  strokeWidth={2}
                                                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                                />
                                              </svg>
                                            </div>
                                            <a
                                              href={invoice.cloud_url || "#"}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className={`px-3 lg:px-4 py-2 rounded-lg transition-colors text-xs lg:text-sm ${
                                                invoice.cloud_url
                                                  ? "bg-blue-700 hover:bg-blue-600 text-white"
                                                  : "bg-red-500 text-white cursor-not-allowed pointer-events-none"
                                              }`}
                                            >
                                              {invoice.cloud_url
                                                ? "View Sales Invoice Document"
                                                : "No Document Available"}
                                            </a>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Mobile Card View */}
                  <div className="block md:hidden">
                    <div className="space-y-4">
                      {filteredInvoices.map((invoice, index) => {
                        const isExpanded = expandedRows[invoice.id];
                        return (
                          <div
                            key={invoice.id}
                            ref={(el) => (rowRefs.current[index] = el)}
                            className={`bg-white/5 backdrop-blur-sm border border-white/10 rounded-lg shadow-lg overflow-hidden transition-all duration-300 ${
                              isExpanded ? "transform scale-[1.02]" : ""
                            }`}
                          >
                            {/* Card Header */}
                            <div className="p-4 bg-gradient-to-r from-blue-900/40 to-indigo-900/40 backdrop-blur-md">
                              <div className="flex justify-between items-start mb-2">
                                <div>
                                  <h3 className="text-white font-semibold text-lg">
                                    {formatField(invoice.client_name?.name)}
                                  </h3>
                                  <p className="text-blue-400 text-sm">
                                    ID:{" "}
                                    {formatField(invoice.client_name?.client_id)}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <p className="text-green-400 font-bold text-lg">
                                    {formatCurrencyField(
                                      invoice.total_invoice,
                                      invoice.currency
                                    )}
                                  </p>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                  <p className="text-gray-300">
                                    Invoice Number
                                  </p>
                                  <p className="text-blue-400 font-medium">
                                    {formatField(invoice.invoice_number)}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-gray-300">Due Date</p>
                                  <p className="text-blue-400 font-medium">
                                    {formatDate(invoice.due_date)}
                                  </p>
                                </div>
                              </div>
                            </div>

                            {/* Card Actions */}
                            <div className="p-4 bg-gray-800/40 border-t border-white/10">
                              <button
                                onClick={() => toggleRowDetails(invoice)}
                                className="w-full px-4 py-2 bg-blue-700 hover:bg-blue-600 text-white rounded-md transition-colors text-sm font-medium"
                              >
                                {isExpanded ? "Hide Details" : "Show Details"}
                              </button>
                            </div>

                            {/* Expanded Details */}
                            {isExpanded && (
                              <div className="bg-gray-800/40 border-t border-white/10 p-4 transition-all duration-500 ease-in-out">
                                {/* Invoice Details */}
                                <div className="mb-6">
                                  <h4 className="text-white font-semibold mb-3">
                                    Sales Invoice Details
                                  </h4>
                                  <div className="bg-gray-800/40 border border-white/10 rounded-lg p-3">
                                    <div className="space-y-2 text-sm">
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">
                                          Invoice Date:
                                        </span>
                                        <span className="text-white">
                                          {formatDate(invoice.invoice_date)}
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">
                                          Class Type:
                                        </span>
                                        <span className="text-white">
                                          {formatField(invoice.class_type)}
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">
                                          Currency:
                                        </span>
                                        <span className="text-white">
                                          {formatField(invoice.currency)}
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">
                                          Created At:
                                        </span>
                                        <span className="text-white">
                                          {formatDate(invoice.created_at)}
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">
                                          Updated At:
                                        </span>
                                        <span className="text-white">
                                          {formatDate(invoice.updated_at)}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* Financial Summary */}
                                <div className="mb-6">
                                  <h4 className="text-white font-semibold mb-3">
                                    Financial Summary
                                  </h4>
                                  <div className="bg-gray-800/40 border border-white/10 rounded-lg p-3">
                                    <div className="space-y-2 text-sm">
                                      {/* <div className="flex justify-between">
                                        <span className="text-gray-400">
                                          Subtotal:
                                        </span>
                                        <span className="text-white">
                                          {formatCurrencyField(
                                            calculateSubtotal(invoice),
                                            invoice.currency
                                          )}
                                        </span>
                                      </div> */}
                                      {/* <div className="flex justify-between">
                                        <span className="text-gray-400">
                                          Tax:
                                        </span>
                                        <span className="text-white">
                                          {formatCurrencyField(
                                            calculateTotalTax(invoice.tax),
                                            invoice.currency
                                          )}
                                        </span>
                                      </div> */}
                                      <div className="flex justify-between border-t border-white/10 pt-2">
                                        <span className="text-gray-400 font-medium">
                                          Total:
                                        </span>
                                        <span className="text-green-400 font-bold">
                                          {formatCurrencyField(
                                            invoice.total_invoice,
                                            invoice.currency
                                          )}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* Invoice Items */}
                                {invoice.items && invoice.items.length > 0 && (
                                  <div className="mb-6">
                                    <h4 className="text-white font-semibold mb-3">
                                      Sales Invoice Items
                                    </h4>
                                    <div className="space-y-3">
                                      {invoice.items.map((item, index) => (
                                        <div
                                          key={`${
                                            invoice.id || index
                                          }-item-${index}`}
                                          className="bg-gray-800/40 border border-white/10 rounded-lg p-3"
                                        >
                                          <div className="flex justify-between items-start mb-2">
                                            <div className="flex-1 pr-2">
                                              <p className="text-white font-medium text-sm">
                                                {formatFieldData(
                                                  item.item_name
                                                )}
                                              </p>
                                            </div>
                                            <div className="text-right">
                                              <p className="text-white font-medium text-sm">
                                                {formatCurrency(
                                                  item.item_qty *
                                                    item.unit_item_price,
                                                  invoice.currency
                                                )}
                                              </p>
                                            </div>
                                          </div>
                                          <div className="grid grid-cols-3 gap-2 text-xs">
                                            <div>
                                              <p className="text-gray-400">
                                                Qty:
                                              </p>
                                              <p className="text-white">
                                                {formatQuantity(
                                                  item.item_qty,
                                                  item.item_unit
                                                )}
                                              </p>
                                            </div>
                                            <div>
                                              <p className="text-gray-400">
                                                Price:
                                              </p>
                                              <p className="text-white">
                                                {formatCurrency(
                                                  item.unit_item_price,
                                                  invoice.currency
                                                )}
                                              </p>
                                            </div>
                                            <div>
                                              <p className="text-gray-400">
                                                Discount:
                                              </p>
                                              <p className="text-white">
                                                {formatFieldData(item.discount)}
                                              </p>
                                            </div>
                                          </div>
                                          {item.item_desc && (
                                            <div className="mt-2 pt-2 border-t border-white/10">
                                              <p className="text-gray-400 text-xs">
                                                {formatFieldData(
                                                  item.item_desc
                                                )}
                                              </p>
                                            </div>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Document Link */}
                                <div className="mt-4">
                                  <h4 className="text-white font-semibold mb-3">
                                    Sales Invoice Document
                                  </h4>
                                  <div className="bg-gray-800/40 border border-white/10 rounded-lg p-4 text-center">
                                    <div className="flex items-center justify-center mb-3">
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
                                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                        />
                                      </svg>
                                    </div>
                                    <a
                                      href={invoice.cloud_url || "#"}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={`inline-block px-4 py-2 rounded-lg transition-colors text-sm font-medium ${
                                        invoice.cloud_url
                                          ? "bg-blue-700 hover:bg-blue-600 text-white"
                                          : "bg-red-500 text-white cursor-not-allowed pointer-events-none"
                                      }`}
                                    >
                                      {invoice.cloud_url
                                        ? "View Document"
                                        : "No Document Available"}
                                    </a>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex justify-center mt-8 pb-4">
                    {renderPaginationButtons()}
                  </div>
                </div>
              ) : (
                !isLoading && (
                  <div className="text-center py-12 bg-white/5 rounded-lg backdrop-blur-sm border border-white/10">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-16 w-16 mx-auto text-gray-400 mb-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    <p className="text-xl text-white">No documents found</p>
                  </div>
                )
              )}
            </div>
            {filteredInvoices.length > 0 && (
              <div className="flex justify-center items-center mt-7 mb-7">
                {isAnimating && (
                  <div className="px-4 py-2 bg-blue-700/30 rounded-md text-white">
                    Loading...
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default SalesInvoice;
