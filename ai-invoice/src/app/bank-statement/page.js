"use client";
import { demoFetch, DEMO_API_BASE } from "@/demo/api";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Sidebar from "@/components/sidebar";
import { Menu } from "lucide-react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

const BankStatement = () => {
  const [allStatements, setAllStatements] = useState([]);
  const [allInvoices, setAllInvoices] = useState([]);
  const [filteredStatements, setFilteredStatements] = useState([]);
  const [expandedRows, setExpandedRows] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [totalCount, setTotalCount] = useState(0);
  const tableRef = useRef(null);
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const rowRefs = useRef([]);
  const tableBodyRef = useRef(null);
  const headerRef = useRef(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isMobile, setIsMobile] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const invoicesPerPage = 10;
  const [statusFilter, setStatusFilter] = useState("all");
  const [filteredTotalCount, setFilteredTotalCount] = useState(0);
  const [filteredInvoices, setFilteredInvoices] = useState([]);

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const checkMobile = () => setIsMobile(window.innerWidth < 768);
      checkMobile();
      window.addEventListener("resize", checkMobile);
      return () => window.removeEventListener("resize", checkMobile);
    }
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

  const [errorNotification, setErrorNotification] = useState(null);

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

    setTimeout(() => {
      setErrorNotification(null);
    }, 5000);
  };

  const fetchBankStatements = async (page = 0, forSearch = false) => {
    setIsLoading(true);
    try {
      const apiHost = DEMO_API_BASE;
      const limit = forSearch ? 1000 : invoicesPerPage;
      const offset = forSearch ? 0 : page * invoicesPerPage;

      let url = `${apiHost}/api/BankStatement?limit=${limit}&offset=${offset}&sort_by=updated_at&sort_order=desc`;

      if (statusFilter !== "all") {
        url += `&status=${statusFilter}`;
      }

      const response = await demoFetch(url);

      if (response.status !== 200) {
        showDynamicIslandError(response.status, response.statusText);
        throw new Error(`API request failed with status ${response.status}`);
      }

      console.log(response);

      const responseData = await response.json();
      const invoicesData = responseData.data || responseData;
      const serverTotalCount = responseData.total_count || invoicesData.length;
      const formattedInvoices = Array.isArray(invoicesData)
        ? invoicesData
        : [invoicesData];

      const processedInvoices = formattedInvoices.map((statement) => {
        return {
          ...statement,
          tax: statement.tax || [],
        };
      });

      setAllStatements(processedInvoices);

      let filtered = processedInvoices;
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        filtered = processedInvoices.filter(
          (statement) =>
            (statement.account_holder &&
              statement.account_holder.toLowerCase().includes(term)) ||
            (statement.account_number &&
              statement.account_number.toLowerCase().includes(term)) ||
            (statement.account_type &&
              statement.account_type.toLowerCase().includes(term))
        );
      }

      setFilteredInvoices(filtered);

      if (forSearch || searchTerm.trim()) {
        setTotalCount(serverTotalCount);
        setFilteredTotalCount(filtered.length);
      } else {
        setTotalCount(serverTotalCount);
        setFilteredTotalCount(serverTotalCount);
      }

      return {
        currentPageInvoices: filtered,
        totalCount: serverTotalCount,
      };
    } catch (err) {
      console.error("Error loading bank statement data:", err);
      setError("Failed to load bank statement data. Please try again.");
      return { currentPageInvoices: [], totalCount: 0 };
    } finally {
      setIsLoading(false);
    }
  };

  const DynamicIslandError = () => {
    if (!errorNotification) return null;

    return (
      <div
        className="fixed top-4 left-1/2 transform -translate-x-1/2 z-[9999] animate-slide-down"
        style={{
          zIndex: 2147483647
        }}
      >
        <div className="bg-black/90 backdrop-blur-xl rounded-full px-6 py-3 shadow-2xl border border-white/10">
          <div className="flex items-center space-x-3">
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
            <div className="text-white">
              <div className="font-semibold text-sm">
                {errorNotification.status}
              </div>
              <div className="text-xs text-gray-300 opacity-90">
                {errorNotification.detail}
              </div>
            </div>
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
  useEffect(() => {
    setCurrentPage(0);
    if (searchTerm.trim()) {
      fetchBankStatements(0, true);
    } else {
      fetchBankStatements(0, false);
    }
    setExpandedRows({});
  }, [searchTerm]);

  useEffect(() => {
    setCurrentPage(0);
    if (searchTerm.trim()) {
      fetchBankStatements(0, true);
    } else {
      fetchBankStatements(0, false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (!searchTerm.trim()) {
      fetchBankStatements(currentPage, false);
    }
  }, [currentPage]);

  const getCurrentPageInvoices = () => {
    if (searchTerm.trim()) {
      const startIndex = currentPage * invoicesPerPage;
      const endIndex = startIndex + invoicesPerPage;
      return filteredInvoices.slice(startIndex, endIndex);
    } else {
      return filteredInvoices;
    }
  };
  const getTotalPages = () => {
    if (searchTerm.trim()) {
      return Math.ceil(filteredTotalCount / invoicesPerPage);
    } else {
      return Math.ceil(totalCount / invoicesPerPage);
    }
  };

  const totalPages = getTotalPages();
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
      if (!searchTerm.trim()) {
        await fetchBankStatements(pageNumber, false);
      }
      if (tableRef.current) {
        tableRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } finally {
      setTimeout(() => setIsAnimating(false), 100);
    }
  };

  const getPaginationInfo = () => {
    if (searchTerm.trim()) {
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

  const renderPaginationButtons = () => {
    const buttons = [];
    const { startItem, endItem, total, isFiltered } = getPaginationInfo();
    if (total === 0) {
      return null;
    }
    buttons.push(
      <button
        key="prev"
        onClick={() => changePage(currentPage - 1)}
        disabled={currentPage === 0}
        className={`px-3 py-1 mx-1 rounded-md ${currentPage === 0
          ? "bg-gray-700 text-gray-400 cursor-not-allowed"
          : "bg-blue-700/50 hover:bg-blue-600/50 cursor-pointer text-white"
          }`}
      >
        &laquo;
      </button>
    );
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
            className={`px-3 py-1 mx-1 rounded-md ${currentPage === page
              ? "bg-blue-500 text-white"
              : "bg-blue-700/30 hover:bg-blue-600/50 cursor-pointer text-white"
              }`}
          >
            {page + 1} 
          </button>
        );
      }
    });

    buttons.push(
      <button
        key="next"
        onClick={() => changePage(currentPage + 1)}
        disabled={currentPage === totalPages - 1}
        className={`px-3 py-1 mx-1 rounded-md ${currentPage === totalPages - 1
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
            {isFiltered ? "filtered " : ""}statements
          </div>
        )}
      </div>
    );
  };

  useEffect(() => {
    if (!searchTerm.trim() || !allStatements.length) {
      setFilteredStatements(allStatements);
      return;
    }

    const term = searchTerm.toLowerCase().trim();
    const filtered = allStatements.filter(
      (statement) =>
        (statement.account_holder &&
          statement.account_holder.toLowerCase().includes(term)) ||
        (statement.account_number &&
          statement.account_number.toLowerCase().includes(term)) ||
        (statement.account_type &&
          statement.account_type.toLowerCase().includes(term))
    );

    setFilteredStatements(filtered);
    setExpandedRows({});
  }, [searchTerm, allStatements]);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    if (isAnimating) return;
    rowRefs.current = rowRefs.current.slice(0, filteredStatements.length);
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
  }, [filteredStatements, isAnimating]);

  const toggleRowDetails = (id) => {
    setExpandedRows((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const formatCurrency = (amount, currency) => {
    const isAmountValid =
      amount !== "" &&
      amount !== "NAN" &&
      amount !== "N/A" &&
      amount !== undefined &&
      amount !== null;
    const isCurrencyValid =
      currency !== "" &&
      currency !== "NAN" &&
      currency !== "N/A" &&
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
      amount !== "N/A" &&
      amount !== undefined &&
      amount !== null;
    const isCurrencyValid =
      currency !== "" &&
      currency !== "NAN" &&
      currency !== "N/A" &&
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

  const formatDateData = (dateString) => {
    if (
      dateString === "" ||
      dateString === "NAN" ||
      dateString === undefined ||
      dateString === null
    )
      return "—";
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
      value === "NAN" ||
      value === "N/A"
    ) {
      return <span className="text-red-500 animate-pulse">empty</span>;
    }
    return value;
  };

  const formatFieldData = (value) => {
    if (
      value === "" ||
      value === null ||
      value === undefined ||
      value === "NAN" ||
      value === "N/A"
    ) {
      return "—";
    }
    return value;
  };

  const noResultsMessage = () => {
    if (
      filteredStatements.length === 0 &&
      searchTerm.trim() !== "" &&
      !isLoading
    ) {
      return (
        <div className="text-center py-8 text-white">
          <p className="text-xl">
            No statements found matching &quot;{searchTerm}&quot;
          </p>
          <p className="text-gray-400 mt-2">
            Try a different search term or clear your search
          </p>
        </div>
      );
    }
    return null;
  };

  const renderLoading = () => (
    <div className="w-full flex justify-center items-center min-h-screen">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
    </div>
  );

  const renderError = () => (
    <div className="w-full min-h-screen text-center py-8 text-red-400">
      <p className="text-xl">Error loading bank statements</p>
      <p className="text-gray-400 mt-2">{error}</p>
      <button
        onClick={() => fetchBankStatements(currentPage)}
        className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
      >
        Retry
      </button>
    </div>
  );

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
          className={`fixed top-2 left-2 right-2 md:top-4 md:left-4 md:right-4 z-40 rounded-2xl md:rounded-3xl transition-all duration-300 ${isScrolled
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

            <div className="hidden sm:flex items-center backdrop-blur-md bg-white/10 border border-white/20 rounded-full px-3 py-2 lg:px-4 lg:py-2 shadow-lg w-[400px]">
              <input
                type="text"
                placeholder={
                  isMobile
                    ? "Search documents..."
                    : "Search by account holder, number, or type"
                }
                className="flex-grow bg-transparent text-white placeholder:text-gray-300 focus:outline-none w-full text-sm lg:text-base min-w-0"
                style={{ width: isMobile ? "120px" : "200px" }}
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
                    Bank Statements
                  </span>
                </div>
                <p className="text-white mt-2 font-semibold text-lg">
                  Access and manage your bank statements for transaction
                  tracking and cash flow
                </p>
              </div>
            </div>
            {searchTerm.trim() !== "" && (
              <div className="mb-6 text-white">
                <p>
                  {filteredStatements.length}{" "}
                  {filteredStatements.length === 1 ? "statement" : "statements"}{" "}
                  found matching &quot;{searchTerm}&quot;
                </p>
              </div>
            )}
            {noResultsMessage()}
            <div className="w-full overflow-hidden">
              {isLoading ? (
                renderLoading()
              ) : error ? (
                renderError()
              ) : filteredStatements.length > 0 ? (
                <div className="w-full relative">
                  <div className="hidden md:block">
                    <table className="w-full border-collapse">
                      <thead ref={headerRef} className="sticky top-20 z-10">
                        <tr className="bg-gradient-to-r from-blue-900/80 to-indigo-900/80 backdrop-blur-md text-white">
                          <th className="px-4 lg:px-4 py-4 text-center rounded-tl-lg text-sm lg:text-base">
                            Account Holder
                          </th>
                          <th className="px-2 lg:px-3 py-4 text-center text-sm lg:text-base">
                            Account Number
                          </th>
                          <th className="px-1 lg:px-2 py-4 text-center text-sm lg:text-base">
                            Account Type
                          </th>
                          <th className="px-2 lg:px-4 py-4 text-center hidden lg:table-cell text-sm lg:text-base">
                            Opening Balance
                          </th>
                          <th className="px-1 lg:px-2 py-4 text-center text-sm lg:text-base">
                            Closing Balance
                          </th>
                          <th className="px-4 lg:px-12 py-4 text-center rounded-tr-lg text-sm lg:text-base">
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
                          {filteredStatements.map((statement, index) => {
                            const isExpanded =
                              expandedRows[statement.id] || false;
                            return (
                              <tr
                                key={statement.id}
                                ref={(el) => (rowRefs.current[index] = el)}
                                className="transition-all duration-300 hover:bg-white/5"
                              >
                                <td colSpan={6} className="p-0">
                                  <div
                                    className={`bg-white/5 backdrop-blur-sm border border-white/10 rounded-lg shadow-lg mb-4 overflow-hidden transition-all duration-300 ${isExpanded ? "transform scale-[1.02]" : ""
                                      }`}
                                  >
                                    <div className="grid grid-cols-5 lg:grid-cols-6 items-center p-2 lg:p-4">
                                      <div className="text-white font-medium text-center text-sm lg:text-base">
                                        {formatField(statement.account_holder)}
                                      </div>
                                      <div className="text-gray-300 text-center text-sm lg:text-base">
                                        {formatField(statement.account_number)}
                                      </div>
                                      <div className="text-gray-300 text-center text-sm lg:text-base">
                                        {formatField(statement.account_type)}
                                      </div>
                                      <div className="hidden lg:block text-blue-400 text-center text-sm lg:text-base">
                                        {formatCurrencyField(
                                          statement.opening_balance,
                                          statement.currency
                                        )}
                                      </div>
                                      <div className="text-green-400 text-center font-semibold text-sm lg:text-base">
                                        {formatCurrencyField(
                                          statement.closing_balance,
                                          statement.currency
                                        )}
                                      </div>
                                      <div className="text-center flex justify-center space-x-2">
                                        <button
                                          onClick={() =>
                                            toggleRowDetails(statement.id)
                                          }
                                          className="px-2 lg:px-3 py-1 lg:py-2 cursor-pointer bg-blue-700 hover:bg-blue-600 text-white rounded-md transition-colors text-xs lg:text-sm"
                                        >
                                          {isExpanded ? "Hide" : "Show"}
                                        </button>
                                      </div>
                                    </div>
                                    {isExpanded && (
                                      <div className="bg-gray-800/40 border-t border-white/10 p-2 lg:p-4 transition-all duration-500 ease-in-out">
                                        <div className="grid grid-cols-1 mx-2 lg:mx-4 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
                                          <div className="bg-gray-800/40 border border-white/10 rounded-lg p-3 lg:p-4">
                                            <h3 className="text-white font-semibold mb-2 text-sm lg:text-base">
                                              Bank Statement Details
                                            </h3>
                                            <div className="grid grid-cols-2 gap-2 lg:gap-3 text-xs lg:text-sm">
                                              <div className="text-gray-400">
                                                Account Holder:
                                              </div>
                                              <div className="text-white">
                                                {formatField(
                                                  statement.account_holder
                                                )}
                                              </div>
                                              <div className="text-gray-400">
                                                Account Number:
                                              </div>
                                              <div className="text-white">
                                                {formatField(
                                                  statement.account_number
                                                )}
                                              </div>
                                              <div className="text-gray-400">
                                                Account Type:
                                              </div>
                                              <div className="text-white">
                                                {formatField(
                                                  statement.account_type
                                                )}
                                              </div>
                                              <div className="text-gray-400">
                                                Statement Period Start:
                                              </div>
                                              <div className="text-white">
                                                {formatDate(
                                                  statement.statement_period_start
                                                )}
                                              </div>
                                              <div className="text-gray-400">
                                                Statement Period End:
                                              </div>
                                              <div className="text-white">
                                                {formatDate(
                                                  statement.statement_period_end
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
                                                  statement.class_type
                                                )}
                                              </div>
                                              <div className="text-gray-400">
                                                Created At:
                                              </div>
                                              <div className="text-white">
                                                {formatDate(
                                                  statement.created_at
                                                )}
                                              </div>
                                              <div className="text-gray-400">
                                                Updated At:
                                              </div>
                                              <div className="text-white">
                                                {formatDate(
                                                  statement.updated_at
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                          <div className="bg-gray-800/40 border border-white/10 rounded-lg p-3 lg:p-4">
                                            <h3 className="text-white font-semibold mb-2 text-sm lg:text-base">
                                              Financial Summary
                                            </h3>
                                            <div className="grid grid-cols-2 gap-2 lg:gap-3 text-xs lg:text-sm">
                                              <div className="text-gray-400">
                                                Currency:
                                              </div>
                                              <div className="text-white">
                                                {formatField(
                                                  statement.currency
                                                )}
                                              </div>
                                              <div className="text-gray-400">
                                                Opening Balance:
                                              </div>
                                              <div className="text-white">
                                                {formatCurrencyField(
                                                  statement.opening_balance,
                                                  statement.currency
                                                )}
                                              </div>
                                              <div className="text-gray-400 font-medium">
                                                Closing Balance:
                                              </div>
                                              <div className="text-green-400 font-semibold">
                                                {formatCurrencyField(
                                                  statement.closing_balance,
                                                  statement.currency
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                        <div className="mt-4 lg:mt-6 mx-2 lg:mx-4">
                                          <h3 className="text-white font-semibold mb-3 text-sm lg:text-base">
                                            Transaction Details
                                          </h3>
                                          {statement.transactions &&
                                            statement.transactions.length > 0 ? (
                                            <div className="overflow-x-auto">
                                              <table className="w-full text-xs lg:text-sm">
                                                <thead>
                                                  <tr className="bg-gray-900/40 text-gray-200">
                                                    <th className="px-2 lg:px-4 py-2 text-left rounded-tl-lg">
                                                      Date
                                                    </th>
                                                    <th className="px-2 lg:px-4 py-2 text-left">
                                                      Description
                                                    </th>
                                                    <th className="px-2 lg:px-4 py-2 text-center">
                                                      Reference
                                                    </th>
                                                    <th className="px-2 lg:px-4 py-2 text-right">
                                                      Debit
                                                    </th>
                                                    <th className="px-2 lg:px-4 py-2 text-right">
                                                      Credit
                                                    </th>
                                                    <th className="px-2 lg:px-4 py-2 text-right rounded-tr-lg">
                                                      Balance
                                                    </th>
                                                  </tr>
                                                </thead>
                                                <tbody>
                                                  {statement.transactions.map(
                                                    (transaction, i) => (
                                                      <tr
                                                        key={i}
                                                        className="border-b border-white/10 hover:bg-gray-900/30"
                                                      >
                                                        <td className="px-2 lg:px-4 py-3 text-white">
                                                          {formatDateData(
                                                            transaction.date
                                                          )}
                                                        </td>
                                                        <td className="px-2 lg:px-4 py-3 text-white">
                                                          {formatFieldData(
                                                            transaction.description
                                                          )}
                                                        </td>
                                                        <td className="px-2 lg:px-4 py-3 text-white text-center">
                                                          {formatFieldData(
                                                            transaction.reference_number
                                                          )}
                                                        </td>
                                                        <td className="px-2 lg:px-4 py-3 text-red-400 text-right">
                                                          {formatCurrency(
                                                            transaction.debit,
                                                            statement.currency
                                                          )}
                                                        </td>
                                                        <td className="px-2 lg:px-4 py-3 text-green-400 text-right">
                                                          {formatCurrency(
                                                            transaction.credit,
                                                            statement.currency
                                                          )}
                                                        </td>
                                                        <td className="px-2 lg:px-4 py-3 text-white text-right font-medium">
                                                          {formatCurrency(
                                                            transaction.balance,
                                                            statement.currency
                                                          )}
                                                        </td>
                                                      </tr>
                                                    )
                                                  )}
                                                </tbody>
                                              </table>
                                            </div>
                                          ) : (
                                            <p className="text-gray-400 text-sm">
                                              No transaction details available
                                            </p>
                                          )}
                                        </div>
                                        <div className="mt-4 lg:mt-6 mx-2 lg:mx-4">
                                          <h3 className="text-white font-semibold mb-3 text-sm lg:text-base">
                                            Bank Statement Document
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
                                              href={statement.cloud_url || "#"}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className={`px-3 lg:px-4 py-2 rounded-lg transition-colors text-xs lg:text-sm ${statement.cloud_url
                                                ? "bg-blue-700 hover:bg-blue-600 text-white"
                                                : "bg-red-500 text-white cursor-not-allowed pointer-events-none"
                                                }`}
                                            >
                                              {statement.cloud_url ? "View Bank Statement Document" : "No Document Available"}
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
                  <div className="block md:hidden">
                    <div className="space-y-4">
                      {filteredStatements.map((statement, index) => {
                        const isExpanded = expandedRows[statement.id] || false;
                        return (
                          <div
                            key={statement.id}
                            ref={(el) => (rowRefs.current[index] = el)}
                            className={`bg-white/5 backdrop-blur-sm border border-white/10 rounded-lg shadow-lg overflow-hidden transition-all duration-300 ${isExpanded ? "transform scale-[1.02]" : ""
                              }`}
                          >
                            <div className="p-4 bg-gradient-to-r from-blue-900/40 to-indigo-900/40 backdrop-blur-md">
                              <div className="flex justify-between items-start mb-2">
                                <div>
                                  <h3 className="text-white font-semibold">
                                    {formatField(statement.account_holder)}
                                  </h3>
                                  <p className="text-blue-400 text-sm">
                                    {formatField(statement.account_number)}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <p className="text-gray-300">Opening Balance</p>
                                  <p className="text-blue-400 font-bold">
                                    {formatCurrencyField(statement.opening_balance, statement.currency)}
                                  </p>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-4  mt-3">
                                <div className="text-sm">
                                  <p className="text-gray-300">Account Type</p>
                                  <p className="text-blue-400 font-bold">
                                    {formatField(statement.account_type)}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <p className="text-gray-300">Closing Balance</p>
                                  <p className="text-green-400 font-bold">
                                    {formatCurrencyField(statement.closing_balance, statement.currency)}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <div className="p-3 bg-gray-800/40 border-t border-white/10">
                              <button
                                onClick={() => toggleRowDetails(statement.id)}
                                className="w-full px-4 py-2 bg-blue-700 hover:bg-blue-600 text-white rounded-md transition-colors text-sm font-medium"
                              >
                                {isExpanded ? "Hide Details" : "Show Details"}
                              </button>
                            </div>
                            {isExpanded && (
                              <div className="bg-gray-800/40 border-t border-white/10 p-4 transition-all duration-500 ease-in-out">
                                <div className="mb-6">
                                  <h4 className="text-white font-semibold mb-3">Bank Statement Details</h4>
                                  <div className="bg-gray-800/40 border border-white/10 rounded-lg p-3">
                                    <div className="space-y-2 text-sm">
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">Account Holder:</span>
                                        <span className="text-white font-medium">{formatField(statement.account_holder)}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">Account Number:</span>
                                        <span className="text-white font-medium">{formatField(statement.account_number)}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">Account Type:</span>
                                        <span className="text-white font-medium">{formatField(statement.account_type)}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">Statement Period Start:</span>
                                        <span className="text-white font-medium">{formatDate(statement.statement_period_start)}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">Statement Period End:</span>
                                        <span className="text-white font-medium">{formatDate(statement.statement_period_end)}</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                                <div className="mb-6">
                                  <h4 className="text-white font-semibold mb-3">Document Information</h4>
                                  <div className="bg-gray-800/40 border border-white/10 rounded-lg p-3">
                                    <div className="space-y-2 text-sm">
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">Class Type:</span>
                                        <span className="text-white font-medium">{formatField(statement.class_type)}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">Created At:</span>
                                        <span className="text-white">{formatDate(statement.created_at)}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">Updated At:</span>
                                        <span className="text-white">{formatDate(statement.updated_at)}</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                <div className="mb-6">
                                  <h4 className="text-white font-semibold mb-3">Financial Summary</h4>
                                  <div className="bg-gray-800/40 border border-white/10 rounded-lg p-3">
                                    <div className="space-y-2 text-sm">
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">Currency:</span>
                                        <span className="text-white">{formatField(statement.currency)}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-400">Opening Balance:</span>
                                        <span className="text-blue-400 font-bold">
                                          {formatCurrencyField(statement.opening_balance, statement.currency)}
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-400 font-medium">Closing Balance:</span>
                                        <span className="text-green-400 font-bold">
                                          {formatCurrencyField(statement.closing_balance, statement.currency)}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                                {statement.transactions &&
                                  statement.transactions.length > 0 && (
                                    <div className="mb-4">
                                      <h4 className="text-white font-semibold mb-3">Transaction Details</h4>
                                      <div className="space-y-3">
                                        {statement.transactions.map(
                                          (transaction, i) => (
                                            <div
                                              key={i}
                                              className="bg-gray-800/40 hover:bg-gray-700/50 border border-white/10 rounded-lg p-4 transition-colors duration-200"
                                            >
                                              <div className="flex justify-between items-start mb-3">
                                                <div className="flex-1 pr-4">
                                                  <p className="text-white font-medium text-sm">
                                                    {formatFieldData(
                                                      transaction.description
                                                    )}
                                                  </p>
                                                  <p className="text-gray-400 text-xs mt-1">
                                                    {formatDateData(
                                                      transaction.date
                                                    )}
                                                  </p>
                                                </div>
                                                <div className="flex gap-4">
                                                  <div className="text-right">
                                                    <p className="text-gray-400 text-xs">
                                                      Debit
                                                    </p>
                                                    <p className="text-red-400 text-sm font-medium">
                                                      {formatCurrency(
                                                        transaction.debit,
                                                        statement.currency
                                                      )}
                                                    </p>
                                                  </div>
                                                  <div className="text-right">
                                                    <p className="text-gray-400 text-xs">
                                                      Credit
                                                    </p>
                                                    <p className="text-green-400 text-sm font-medium">
                                                      {formatCurrency(
                                                        transaction.credit,
                                                        statement.currency
                                                      )}
                                                    </p>
                                                  </div>
                                                </div>
                                              </div>

                                              <div className="grid grid-cols-2 gap-2 text-xs border-t border-white/10 pt-3 mt-2">
                                                <div>
                                                  <p className="text-gray-400">
                                                    Reference
                                                  </p>
                                                  <p className="text-white font-medium">
                                                    {formatFieldData(
                                                      transaction.reference_number
                                                    )}
                                                  </p>
                                                </div>
                                                <div className="text-right">
                                                  <p className="text-gray-400">
                                                    Balance
                                                  </p>
                                                  <p className="text-white font-medium">
                                                    {formatCurrency(
                                                      transaction.balance,
                                                      statement.currency
                                                    )}
                                                  </p>
                                                </div>
                                              </div>
                                            </div>
                                          )
                                        )}
                                      </div>
                                    </div>
                                  )}

                                <div className="mt-4">
                                  <h4 className="text-white font-semibold mb-3">Bank Statement Document</h4>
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
                                      href={statement.cloud_url || "#"}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={`inline-block px-4 py-2 rounded-lg transition-colors text-sm font-medium ${statement.cloud_url
                                        ? "bg-blue-700 hover:bg-blue-600 text-white"
                                        : "bg-red-500 text-white cursor-not-allowed pointer-events-none"
                                        }`}
                                    >
                                      {statement.cloud_url ? "View Document" : "No Document Available"}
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

                  <div className="flex justify-center mt-6 pb-4">
                    {renderPaginationButtons()}
                  </div>
                </div>
              ) : (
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
                      d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                    />
                  </svg>
                  <p className="text-xl text-white">No bank statements found</p>
                </div>
              )}
            </div>
            {totalCount > 0 && (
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

export default BankStatement;
