"use client";
import { demoFetch, DEMO_API_BASE } from "@/demo/api";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Sidebar from "@/components/sidebar";
import { Menu, Edit, Search, Plus, X } from 'lucide-react';
import Link from 'next/link';
import BankStatementUpdate from "@/components/bankStatementUpdate";
import CompanyFilterPopUp from "@/components/companyFilterPopUp";
import { motion, AnimatePresence } from "framer-motion";

const BankStatementLogs = () => {
    const [allInvoices, setAllInvoices] = useState([]);
    const [filteredInvoices, setFilteredInvoices] = useState([]);
    const [expandedRows, setExpandedRows] = useState({});
    const [isSearchExpanded, setIsSearchExpanded] = useState(false);
    const [isAcceptLoading, setIsAcceptLoading] = useState(false);
    const [isRejectLoading, setIsRejectLoading] = useState(false);
    const [isUpdateLoading, setIsUpdateLoading] = useState(false);
    const [currentPage, setCurrentPage] = useState(0);
    const [isAnimating, setIsAnimating] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [selectedRows, setSelectedRows] = useState({});
    const [selectAll, setSelectAll] = useState(false);
    const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
    const [invoiceToReject, setInvoiceToReject] = useState(null);
    const tableRef = useRef(null);
    const rowRefs = useRef([]);
    const tableBodyRef = useRef(null);
    const headerRef = useRef(null);
    const [isScrolled, setIsScrolled] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [isMobile, setIsMobile] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [copied, setCopied] = useState(false);
    const [statusFilter, setStatusFilter] = useState("all");
    const [totalCount, setTotalCount] = useState(0);
    const [filteredTotalCount, setFilteredTotalCount] = useState(0);
    const [selectedCompanies, setSelectedCompanies] = useState([]);
    const [isCompanyPopupOpen, setIsCompanyPopupOpen] = useState(false);

    // Fungsi untuk menghandle perubahan company selection
    const handleCompaniesChange = (companies) => {
        setSelectedCompanies(companies);
    };

    // Fungsi untuk clear company selection
    const clearCompanySelection = () => {
        setSelectedCompanies([]);
    };

    // Fungsi untuk apply filter (akan trigger fetchBankStatement dengan company filter)
    const handleApplyCompanyFilter = (companies) => {
        setSelectedCompanies(companies);
        // Reset ke halaman pertama saat apply filter
        setCurrentPage(0);
        // Fetch ulang data dengan company filter
        fetchBankStatement(0, false);
    };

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

    const handleRowSelect = (invoiceId) => {
        const statement = allInvoices.find(inv => inv.id === invoiceId);
        if (statement && statement.status.toLowerCase() === 'pending') {
            setSelectedRows(prev => ({
                ...prev,
                [invoiceId]: !prev[invoiceId]
            }));
        }
    };

    const handleSelectAll = () => {
        const newSelectAll = !selectAll;
        setSelectAll(newSelectAll);
        const newSelectedRows = {};

        currentInvoices.forEach(statement => {
            if (statement.status.toLowerCase() === 'pending') {
                newSelectedRows[statement.id] = newSelectAll;
            }
        });

        setSelectedRows(newSelectedRows);
    };

    const handleAccept = async () => {
        const selectedInvoiceIds = Object.keys(selectedRows).filter(
            (id) => selectedRows[id]
        );
        if (selectedInvoiceIds.length === 0 || isAcceptLoading) {
            return;
        }

        setIsAcceptLoading(true);
        try {
            await updateInvoiceStatus(selectedInvoiceIds, "accepted");
            await fetchBankStatement(currentPage);
            setSelectedRows({});
            setSelectAll(false);
        } catch (error) {
            console.error("Failed to update invoice status:", error);
        } finally {
            setIsAcceptLoading(false);
        }
    };

    const handleReject = (statement = null) => {
        const invoiceIds = statement
            ? [statement.id]
            : Object.keys(selectedRows).filter((id) => selectedRows[id]);

        if (invoiceIds.length === 0) {
            return;
        }
        setInvoiceToReject(invoiceIds);
        setIsRejectModalOpen(true);
    };

    const handleEdit = (statement) => {
        if (statement.status === "rejected") {
            setSelectedInvoice(statement);
            setIsModalOpen(true);
        }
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

    const fetchBankStatement = async (page = 0, forSearch = false) => {
        setIsLoading(true);
        try {
            const apiHost = DEMO_API_BASE;

            const limit = forSearch ? 1000 : invoicesPerPage;
            const offset = forSearch ? 0 : page * invoicesPerPage;

            let url = `${apiHost}/api/logs/BankStatement?limit=${limit}&offset=${offset}&sort_by=updated_at&sort_order=desc`;

            if (statusFilter !== "all") {
                url += `&status=${statusFilter}`;
            }


            // Add company filter if companies are selected
            if (selectedCompanies.length > 0) {
                const companyNames = selectedCompanies.map(company => company.company_name).join(',');
                url += `&company_name=${encodeURIComponent(companyNames)}`;
            }

            const response = await demoFetch(url);
            if (response.status !== 200) {
                showDynamicIslandError(response.status, response.statusText);
                throw new Error(`API request failed with status ${response.status}`);
            }

            const responseData = await response.json();
            const invoicesData = responseData.data || responseData;
            const serverTotalCount = responseData.total_count || invoicesData.length;
            const formattedInvoices = Array.isArray(invoicesData) ? invoicesData : [invoicesData];

            const processedInvoices = formattedInvoices.map(statement => {
                return {
                    ...statement,
                    tax: statement.tax || []
                };
            });

            setAllInvoices(processedInvoices);

            let filtered = processedInvoices;
            if (searchTerm.trim()) {
                const term = searchTerm.toLowerCase().trim();
                filtered = processedInvoices.filter(
                    (statement) =>
                        (statement.account_holder && statement.account_holder.toLowerCase().includes(term)) ||
                        (statement.account_number && statement.account_number.toLowerCase().includes(term)) ||
                        (statement.account_type && statement.account_type.toLowerCase().includes(term))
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
                totalCount: serverTotalCount
            };
        } catch (err) {
            console.error("Error loading bank statement data:", err);
            setError("Failed to load bank statement data. Please try again.");
            return { currentPageInvoices: [], totalCount: 0 };
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchBankStatement(currentPage, false);
    }, [selectedCompanies, statusFilter]); // Tambahkan selectedCompanies sebagai dependency

    // UI Component untuk Company Filter
    const itemVariants = {
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0 }
    };

    useEffect(() => {
        setCurrentPage(0);
        if (searchTerm.trim()) {
            fetchBankStatement(0, true);
        } else {
            fetchBankStatement(0, false);
        }
        setExpandedRows({});
    }, [searchTerm]);

    useEffect(() => {
        setCurrentPage(0);
        if (searchTerm.trim()) {
            fetchBankStatement(0, true);
        } else {
            fetchBankStatement(0, false);
        }
    }, [statusFilter]);

    useEffect(() => {
        if (!searchTerm.trim()) {
            fetchBankStatement(currentPage, false);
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

    const currentInvoices = getCurrentPageInvoices();

    const getTotalPages = () => {
        if (searchTerm.trim()) {
            return Math.ceil(filteredTotalCount / invoicesPerPage);
        } else {
            return Math.ceil(totalCount / invoicesPerPage);
        }
    };

    const totalPages = getTotalPages();

    const changePage = async (pageNumber) => {
        if (pageNumber === currentPage || pageNumber < 0 || pageNumber >= totalPages) return;

        setIsAnimating(true);
        setExpandedRows({});
        setCurrentPage(pageNumber);

        try {
            if (!searchTerm.trim()) {
                await fetchBankStatement(pageNumber, false);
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
            const startItem = filteredTotalCount > 0 ? (currentPage * invoicesPerPage) + 1 : 0;
            const endItem = Math.min((currentPage + 1) * invoicesPerPage, filteredTotalCount);
            return {
                startItem,
                endItem,
                total: filteredTotalCount,
                isFiltered: true
            };
        } else {
            // Use server data for normal pagination
            const startItem = totalCount > 0 ? (currentPage * invoicesPerPage) + 1 : 0;
            const endItem = Math.min((currentPage + 1) * invoicesPerPage, totalCount);
            return {
                startItem,
                endItem,
                total: totalCount,
                isFiltered: false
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
                className={`px-3 py-1 mx-1 rounded-md ${currentPage === 0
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
                    visiblePages.push('...');
                }

                const start = Math.max(1, currentPage - 1);
                const end = Math.min(totalPages - 2, currentPage + 1);

                for (let i = start; i <= end; i++) {
                    if (!visiblePages.includes(i)) {
                        visiblePages.push(i);
                    }
                }

                if (currentPage < totalPages - 3) {
                    visiblePages.push('...');
                }

                if (totalPages > 1 && !visiblePages.includes(totalPages - 1)) {
                    visiblePages.push(totalPages - 1);
                }
            }

            return visiblePages;
        };

        const visiblePages = getVisiblePages();
        visiblePages.forEach((page, index) => {
            if (page === '...') {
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
                <div className="flex mb-2">
                    {buttons}
                </div>
                {total > 0 && (
                    <div className="text-white text-sm mt-2">
                        Showing {startItem}-{endItem} of {total} {isFiltered ? 'filtered ' : ''}statements
                    </div>
                )}
            </div>
        );
    };

    useEffect(() => {
        gsap.registerPlugin(ScrollTrigger);
        if (isAnimating) return;
        rowRefs.current = rowRefs.current.slice(0, currentInvoices.length);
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
    }, [currentInvoices, currentPage, isAnimating]);

    const toggleRowDetails = (id) => {
        setExpandedRows((prev) => ({
            ...prev,
            [id]: !prev[id],
        }));
    };
    const updateInvoiceStatus = async (invoiceIds, status) => {
        try {
            const apiHost = DEMO_API_BASE;
            const response = await demoFetch(`${apiHost}/api/BankStatement/update/status`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    selected_docs: invoiceIds,
                    status: status
                })
            });

            if (response.status !== 200) {
                showDynamicIslandError(response.status, response.statusText);
                throw new Error(`API request failed with status ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.error("Error updating invoice status:", error);
            throw error;
        }
    };
    const formatPaid = (paid) => {
        if (paid === "NOT_PAID") {
            return "Not Paid"
        }
        else if (paid === "PAID") {
            return "Paid"
        }
        else {
            return <span className="text-red-500 animate-pulse">empty</span>;
        }
    };
    const calculateTotalTax = (taxArray) => {
        if (!taxArray || !Array.isArray(taxArray)) return 0;
        return taxArray.reduce((total, tax) => total + (tax.tax_amount || 0), 0);
    };

    const calculateSubtotal = (invoice) => {
        const totalTax = calculateTotalTax(invoice.tax);
        return (invoice.total_invoice || 0) - totalTax;
    };
    const formatCurrency = (amount, currency) => {
        const isAmountValid = amount !== "" && amount !== "NAN" && amount !== "N/A" && amount !== undefined && amount !== null;
        const isCurrencyValid = currency !== "" && currency !== "NAN" && currency !== "N/A" && currency !== undefined && currency !== null;

        if (!isAmountValid) {
            return "—";
        }

        if (isAmountValid && !isCurrencyValid) {
            return amount;
        }

        return currency + " " + amount;
    };


    const formatCurrencyField = (amount, currency) => {
        const isAmountValid = amount !== "" && amount !== "NAN" && amount !== "N/A" && amount !== undefined && amount !== null;
        const isCurrencyValid = currency !== "" && currency !== "NAN" && currency !== "N/A" && currency !== undefined && currency !== null;

        if (!isAmountValid) {
            return <span className="text-red-500 animate-pulse">empty</span>;
        }

        if (isAmountValid && !isCurrencyValid) {
            return amount;
        }

        return currency + " " + amount;
    };

    const formatDate = (dateString) => {
        if (dateString === "" || dateString === "NAN" || dateString === undefined || dateString === null) return <span className="text-red-500 animate-pulse">empty</span>;
        else return new Date(dateString).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
        });
    };

    const formatDateData = (dateString) => {
        if (dateString === "" || dateString === "NAN" || dateString === undefined || dateString === null) return "—";
        else return new Date(dateString).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
        });
    };

    const formatField = (value) => {
        if (value === "" || value === null || value === undefined || value === "NAN" || value === "N/A") {
            return <span className="text-red-500 animate-pulse">empty</span>;
        }
        return value;
    };

    const formatFieldData = (value) => {
        if (value === "" || value === null || value === undefined || value === "NAN" || value === "N/A") {
            return "—";
        }
        return value;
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

    if (isLoading) {
        return (
            <div className="w-full flex justify-center items-center min-h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="w-full min-h-screen text-center py-8 text-red-400">
                <p className="text-xl">Error loading invoices</p>
                <p className="text-gray-400 mt-2">{error}</p>
                <button
                    onClick={() => {
                        setIsLoading(true);
                        setTimeout(() => {
                            try {
                                const formattedInvoices = Array.isArray(invoiceData) ? invoiceData : [invoiceData];
                                setAllInvoices(formattedInvoices);
                                setFilteredInvoices(formattedInvoices);
                                setError(null);
                            } catch (err) {
                                setError("Failed to load bank statement data. Please try again.");
                            }
                            setIsLoading(false);
                        }, 1000);
                    }}
                    className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                    Retry
                </button>
            </div>
        );
    }

    const getStatusBadgeColor = (status) => {
        switch (status?.toLowerCase()) {
            case 'accepted':
                return 'bg-green-500/50 text-green-200';
            case 'rejected':
                return 'bg-red-500/50 text-red-200';
            case 'pending':
            default:
                return 'bg-yellow-500/50 text-yellow-200';
        }
    };

    const getStatusBadgeColorNoBg = (status) => {
        switch (status?.toLowerCase()) {
            case 'accepted':
                return 'text-green-200';
            case 'rejected':
                return 'text-red-200';
            case 'pending':
            default:
                return 'text-yellow-200';
        }
    };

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
                        {/* Left Section */}
                        <div className="flex items-center gap-2 sm:gap-4 lg:gap-7 flex-1 min-w-0">
                            <button
                                onClick={toggleSidebar}
                                className="text-white hover:bg-white/20 p-1.5 sm:p-2 cursor-pointer rounded-full transition-colors flex-shrink-0"
                                aria-label="Toggle sidebar"
                            >
                                <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
                            </button>

                            <Link href="/" className="flex flex-row items-center gap-2 sm:gap-3 lg:gap-4 min-w-0">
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

                        {/* Right Section - Search */}
                        {/* Mobile: Only search icon */}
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
                                        : "Search by account holder, number, or type"
                                }
                                className="flex-grow bg-transparent text-white placeholder:text-gray-300 focus:outline-none w-full text-sm lg:text-base min-w-0"
                                style={{ width: window.innerWidth < 1024 ? '120px' : '200px' }}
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
                            opacity: isSearchExpanded ? 1 : 0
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
            <div className="min-h-screen pt-12 p-6 pb-10 gap-16 sm:px-24">
                <main className="flex flex-col space-y-12">
                    <div className="w-full" ref={tableRef}>
                        <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center mb-6 lg:mb-8 gap-4 lg:gap-0">
                            <div className="flex flex-col">
                                <div className="flex flex-row text-2xl md:text-3xl items-center gap-3">
                                    <span className="font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white">
                                        Bank Statement Logs
                                    </span>
                                </div>
                                <p className="text-white mt-2 font-semibold text-base md:text-lg">
                                    Examine logs of bank statements including transactions and adjustments
                                </p>
                                <motion.div
                                    variants={itemVariants}
                                    className="relative flex w-full md:flex-1 md:max-w-md mt-3 md:mt-6"
                                >
                                    <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 sm:items-center w-full">
                                        <div className="text-md font-bold sm:text-base whitespace-nowrap">
                                            Choose company
                                        </div>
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
                                </motion.div>
                            </div>

                            {/* Mobile Card View */}
                            <div className="flex flex-col gap-3 sm:hidden">
                                <div className="flex flex-row gap-3">
                                    <button
                                        onClick={() => handleAccept()}
                                        className={`flex-1 px-4 py-3 ${Object.values(selectedRows).some(Boolean) && !isAcceptLoading
                                            ? "bg-green-500 cursor-pointer hover:bg-green-600"
                                            : "bg-green-700/50 cursor-not-allowed"
                                            } text-white rounded-xl font-semibold focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 transition-colors flex items-center justify-center`}
                                        disabled={!Object.values(selectedRows).some(Boolean) || isAcceptLoading}
                                    >
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            className="h-4 w-4 mr-2"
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
                                        {isAcceptLoading ? "Processing..." : "Accept"}
                                    </button>
                                    <button
                                        onClick={() => handleReject()}
                                        disabled={!Object.values(selectedRows).some(Boolean)}
                                        className={`flex-1 px-4 py-3 ${Object.values(selectedRows).some(Boolean) && !isRejectModalOpen
                                            ? "bg-red-500 cursor-pointer hover:bg-red-600"
                                            : "bg-red-700/50 cursor-not-allowed"
                                            } text-white rounded-xl md:rounded-2xl font-semibold focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-opacity-50 transition-colors flex items-center justify-center`}
                                    >
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            className="h-4 w-4 md:h-5 md:w-5 mr-2"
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
                                        Reject
                                    </button>
                                </div>
                                <div className="relative">
                                    <div className="flex items-center">
                                        <select
                                            value={statusFilter}
                                            onChange={(e) => {
                                                gsap.fromTo(
                                                    e.target,
                                                    { scale: 0.95 },
                                                    {
                                                        scale: 1,
                                                        duration: 0.3,
                                                        ease: "back.out(1.7)",
                                                    }
                                                );
                                                setStatusFilter(e.target.value);
                                            }}
                                            className="w-full cursor-pointer appearance-none backdrop-blur-md bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-300 pr-8"
                                        >
                                            <option
                                                value="all"
                                                className="bg-gray-800 cursor-pointer text-white"
                                            >
                                                All Status
                                            </option>
                                            <option
                                                value="accepted"
                                                className="bg-gray-800 cursor-pointer text-white"
                                            >
                                                Accepted
                                            </option>
                                            <option
                                                value="pending"
                                                className="bg-gray-800 cursor-pointer text-white"
                                            >
                                                Pending
                                            </option>
                                            <option
                                                value="rejected"
                                                className="bg-gray-800 cursor-pointer text-white"
                                            >
                                                Rejected
                                            </option>
                                        </select>
                                        <div className="pointer-events-none absolute right-3 top-1/2 transform -translate-y-1/2 text-white">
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
                                                    d="M19 9l-7 7-7-7"
                                                />
                                            </svg>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Tablet and Desktop View */}
                            <div className="hidden sm:flex sm:flex-col md:flex-row gap-4 md:gap-6">
                                <button
                                    onClick={handleAccept}
                                    className={`px-4 md:px-6 py-3 md:py-4 ${Object.values(selectedRows).some(Boolean) && !isAcceptLoading
                                        ? "bg-green-500 cursor-pointer hover:bg-green-600"
                                        : "bg-green-700/50 cursor-not-allowed"
                                        } text-white rounded-xl md:rounded-2xl font-semibold focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 transition-colors flex items-center justify-center`}
                                    disabled={!Object.values(selectedRows).some(Boolean) || isAcceptLoading}
                                >
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        className="h-4 w-4 md:h-5 md:w-5 mr-2"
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
                                    {isAcceptLoading ? "Processing..." : "Accept"}
                                </button>
                                <button
                                    onClick={() => handleReject()}
                                    disabled={!Object.values(selectedRows).some(Boolean) || isRejectLoading}
                                    className={`px-4 md:px-6 py-3 md:py-4 ${Object.values(selectedRows).some(Boolean)
                                        ? "bg-red-500 cursor-pointer hover:bg-red-600"
                                        : "bg-red-700/50 cursor-not-allowed"
                                        } text-white rounded-xl md:rounded-2xl font-semibold focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-opacity-50 transition-colors flex items-center justify-center`}
                                >
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        className="h-4 w-4 md:h-5 md:w-5 mr-2"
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
                                    Reject
                                </button>
                                <div className="relative">
                                    <div className="flex items-center">
                                        <select
                                            value={statusFilter}
                                            onChange={(e) => {
                                                gsap.fromTo(
                                                    e.target,
                                                    { scale: 0.95 },
                                                    {
                                                        scale: 1,
                                                        duration: 0.3,
                                                        ease: "back.out(1.7)",
                                                    }
                                                );
                                                setStatusFilter(e.target.value);
                                            }}
                                            className="cursor-pointer appearance-none backdrop-blur-md bg-white/10 border border-white/20 rounded-xl md:rounded-2xl px-4 md:px-8 py-3 md:py-4 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-300 pr-8"
                                        >
                                            <option
                                                value="all"
                                                className="bg-gray-800 cursor-pointer text-white"
                                            >
                                                All Status
                                            </option>
                                            <option
                                                value="accepted"
                                                className="bg-gray-800 cursor-pointer text-white"
                                            >
                                                Accepted
                                            </option>
                                            <option
                                                value="pending"
                                                className="bg-gray-800 cursor-pointer text-white"
                                            >
                                                Pending
                                            </option>
                                            <option
                                                value="rejected"
                                                className="bg-gray-800 cursor-pointer text-white"
                                            >
                                                Rejected
                                            </option>
                                        </select>
                                        <div className="pointer-events-none absolute right-4 top-1/2 transform -translate-y-1/2 text-white">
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
                                                    d="M19 9l-7 7-7-7"
                                                />
                                            </svg>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        {searchTerm.trim() !== "" && (
                            <div className="mb-6 text-white">
                                <p>
                                    {filteredInvoices.length}{" "}
                                    {filteredInvoices.length === 1 ? "statement" : "statements"} found
                                    matching &quot;{searchTerm}&quot;
                                </p>
                            </div>
                        )}
                        {noResultsMessage()}
                        <div className="w-full overflow-hidden">
                            {filteredInvoices.length > 0 ? (
                                <div className="w-full relative">
                                    <div className="hidden md:block">
                                        <table className="w-full border-collapse">
                                            <thead ref={headerRef} className="sticky top-20 z-10">
                                                <tr className="bg-gradient-to-r from-blue-900/80 to-indigo-900/80 backdrop-blur-md text-white">
                                                    <th className="px-12 py-4 text-center rounded-tl-lg">
                                                        <div className="flex items-center justify-center">
                                                            <input
                                                                type="checkbox"
                                                                checked={selectAll}
                                                                onChange={handleSelectAll}
                                                                className="w-4 h-4 mr-2 rounded accent-blue-500 cursor-pointer"
                                                            />
                                                        </div>
                                                    </th>
                                                    <th className="px-2 py-4 text-center">Account Holder</th>
                                                    <th className="px-2 py-4 text-center">Account Number</th>
                                                    <th className="px-4 py-4 text-center">Account Type</th>
                                                    <th className="px-2 py-4 text-center hidden md:table-cell">Opening Balance</th>
                                                    <th className="px-2 py-4 text-center">Closing Balance</th>
                                                    <th className="px-12 py-4 text-center">Status</th>
                                                    <th className="px-12 py-4 text-center rounded-tr-lg">
                                                        Actions
                                                    </th>
                                                </tr>
                                            </thead>
                                        </table>
                                        <div
                                            className="w-full scrollbar-hide"
                                            ref={tableBodyRef}
                                            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                                        >
                                            <table className="w-full border-collapse">
                                                <tbody>
                                                    {currentInvoices.map((statement, index) => {
                                                        const isExpanded = expandedRows[statement.id] || false;
                                                        const isSelected = selectedRows[statement.id] || false;
                                                        return (
                                                            <tr
                                                                key={statement.id}
                                                                ref={(el) => (rowRefs.current[index] = el)}
                                                                className="transition-all duration-300 hover:bg-white/5"
                                                            >
                                                                <td colSpan={8} className="p-0">
                                                                    <div
                                                                        className={`${isSelected ? "bg-blue-500/20" : "bg-white/10"
                                                                            } backdrop-blur-sm border ${isSelected ? "border-blue-500/50" : "border-white/10"
                                                                            } rounded-lg shadow-lg mb-4 overflow-hidden transition-all duration-300 ${isExpanded ? "transform scale-[1.02]" : ""
                                                                            }`}
                                                                    >
                                                                        <div className="grid md:grid-cols-8 grid-cols-4 items-center p-4">
                                                                            <div className="flex justify-center items-center">
                                                                                <input
                                                                                    type="checkbox"
                                                                                    checked={isSelected}
                                                                                    onChange={() => handleRowSelect(statement.id)}
                                                                                    className={`w-4 h-4 rounded accent-blue-500 ${statement.status.toLowerCase() !== "pending"
                                                                                        ? "cursor-not-allowed"
                                                                                        : "cursor-pointer"
                                                                                        }`}
                                                                                    disabled={statement.status.toLowerCase() !== "pending"}
                                                                                />
                                                                            </div>
                                                                            <div className="text-white font-medium text-center">
                                                                                {formatField(statement.account_holder)}
                                                                            </div>
                                                                            <div className="text-gray-300 text-center">
                                                                                {formatField(statement.account_number)}
                                                                            </div>
                                                                            <div className="text-gray-300 text-center">
                                                                                {formatField(statement.account_type)}
                                                                            </div>
                                                                            <div className="hidden md:block text-blue-400 text-center font-semibold">
                                                                                {formatCurrencyField(statement.opening_balance, statement.currency)}
                                                                            </div>
                                                                            <div className="text-green-400 text-center font-semibold">
                                                                                {formatCurrencyField(statement.closing_balance, statement.currency)}
                                                                            </div>
                                                                            <div className="text-center">
                                                                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadgeColor(statement.status)}`}>
                                                                                    {statement.status || "pending"}
                                                                                </span>
                                                                            </div>
                                                                            <div className="text-center flex justify-center space-x-2">
                                                                                <button
                                                                                    onClick={() => toggleRowDetails(statement.id)}
                                                                                    className="text-white p-1.5 bg-blue-600/50 hover:bg-blue-500/80 cursor-pointer rounded-full hover:scale-105 transition-all"
                                                                                    aria-label="View details"
                                                                                >
                                                                                    <svg
                                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                                        className={`h-5 w-5 transform transition-transform ${isExpanded ? "rotate-180" : ""
                                                                                            }`}
                                                                                        fill="none"
                                                                                        viewBox="0 0 24 24"
                                                                                        stroke="currentColor"
                                                                                    >
                                                                                        <path
                                                                                            strokeLinecap="round"
                                                                                            strokeLinejoin="round"
                                                                                            strokeWidth={2}
                                                                                            d="M19 9l-7 7-7-7"
                                                                                        />
                                                                                    </svg>
                                                                                </button>
                                                                                <button
                                                                                    onClick={() => handleEdit(statement)}
                                                                                    className={`text-white p-1.5 rounded-full hover:scale-105 transition-all ${statement.status === "rejected"
                                                                                        ? "bg-green-600/50 cursor-pointer hover:bg-green-500/80"
                                                                                        : "bg-gray-600/30 cursor-not-allowed"
                                                                                        }`}
                                                                                    disabled={statement.status !== "rejected"}
                                                                                    aria-label="Edit statement"
                                                                                >
                                                                                    <Edit className="h-5 w-5" />
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                        {isExpanded && (
                                                                            <div className="bg-gray-800/40 border-t border-white/10 p-4 transition-all duration-500 ease-in-out">
                                                                                <div className="grid grid-cols-1 md:grid-cols-3 mx-4 gap-6">
                                                                                    <div className="bg-gray-800/40 border border-white/10 rounded-lg p-4  ">
                                                                                        <h3 className="text-white font-semibold mb-2">
                                                                                            Bank Statement Details
                                                                                        </h3>
                                                                                        <div className="grid grid-cols-2 gap-3 text-sm">
                                                                                            <div className="text-gray-400">
                                                                                                Account Holder:
                                                                                            </div>
                                                                                            <div className="text-white">
                                                                                                {formatField(statement.account_holder)}
                                                                                            </div>
                                                                                            <div className="text-gray-400">
                                                                                                Account Number:
                                                                                            </div>
                                                                                            <div className="text-white">
                                                                                                {formatField(statement.account_number)}
                                                                                            </div>
                                                                                            <div className="text-gray-400">
                                                                                                Account Type:
                                                                                            </div>
                                                                                            <div className="text-white">
                                                                                                {formatField(statement.account_type)}
                                                                                            </div>
                                                                                            <div className="text-gray-400">
                                                                                                Statement Period Start:
                                                                                            </div>
                                                                                            <div className="text-white">
                                                                                                {formatDate(statement.statement_period_start)}
                                                                                            </div>
                                                                                            <div className="text-gray-400">
                                                                                                Statement Period End:
                                                                                            </div>
                                                                                            <div className="text-white">
                                                                                                {formatDate(statement.statement_period_end)}
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                    <div className="bg-gray-800/40 border border-white/10 rounded-lg p-4">
                                                                                        <h3 className="text-white font-semibold mb-2">
                                                                                            Document Information
                                                                                        </h3>
                                                                                        <div className="grid grid-cols-2 gap-3 text-sm">
                                                                                            <div className="text-gray-400">
                                                                                                Status:
                                                                                            </div>
                                                                                            <div className="">
                                                                                                <span className={`font-medium ${getStatusBadgeColorNoBg(statement.status)}`}>
                                                                                                    {statement.status || "pending"}
                                                                                                </span>
                                                                                            </div>
                                                                                            <div className="text-gray-400">
                                                                                                Class Type:
                                                                                            </div>
                                                                                            <div className="text-white">
                                                                                                {formatField(statement.class_type)}
                                                                                            </div>
                                                                                            <div className="text-gray-400">
                                                                                                Created At:
                                                                                            </div>
                                                                                            <div className="text-white">
                                                                                                {formatDate(statement.created_at)}
                                                                                            </div>
                                                                                            <div className="text-gray-400">
                                                                                                Updated At:
                                                                                            </div>
                                                                                            <div className="text-white">
                                                                                                {formatDate(statement.updated_at)}
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                    <div className="bg-gray-800/40 border border-white/10 rounded-lg p-4">
                                                                                        <h3 className="text-white font-semibold mb-2">
                                                                                            Financial Summary
                                                                                        </h3>
                                                                                        <div className="grid grid-cols-2 gap-3 text-sm">
                                                                                            <div className="text-gray-400">
                                                                                                Currency:
                                                                                            </div>
                                                                                            <div className="text-white">
                                                                                                {formatField(statement.currency)}
                                                                                            </div>
                                                                                            <div className="text-gray-400">
                                                                                                Opening Balance:
                                                                                            </div>
                                                                                            <div className="text-blue- font-semibold">
                                                                                                {formatCurrencyField(statement.opening_balance, statement.currency)}
                                                                                            </div>
                                                                                            <div className="text-gray-400 font-medium">
                                                                                                Closing Balance:
                                                                                            </div>
                                                                                            <div className="text-green-400 font-semibold">
                                                                                                {formatCurrencyField(statement.closing_balance, statement.currency)}
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>
                                                                                <div className="mt-6 mx-4">
                                                                                    <h3 className="text-white text-xl font-semibold mb-3">
                                                                                        Transaction Details
                                                                                    </h3>
                                                                                    {statement.transactions && statement.transactions.length > 0 ? (
                                                                                        <table className="w-full ">
                                                                                            <thead>
                                                                                                <tr className="border-b border-white/20 text-gray-400">
                                                                                                    <th className="text-left py-2">Date</th>
                                                                                                    <th className="text-left py-2">Description</th>
                                                                                                    <th className="text-center py-2">Reference Number</th>
                                                                                                    <th className="text-right py-2">Debit</th>
                                                                                                    <th className="text-right py-2">Credit</th>
                                                                                                    <th className="text-right py-2">Balance</th>
                                                                                                </tr>
                                                                                            </thead>
                                                                                            <tbody>
                                                                                                {statement.transactions.map((transaction, i) => (
                                                                                                    <tr
                                                                                                        key={i}
                                                                                                        className="border-b border-white/10 text-white"
                                                                                                    >
                                                                                                        <td className="py-3">{formatDateData(transaction.date)}</td>
                                                                                                        <td className="py-3">
                                                                                                            {formatFieldData(transaction.description)}
                                                                                                        </td>
                                                                                                        <td className="py-3 text-center">
                                                                                                            {formatFieldData(transaction.reference_number)}
                                                                                                        </td>
                                                                                                        <td className="py-3 text-right text-red-400">
                                                                                                            {formatCurrency(transaction.debit, statement.currency)}
                                                                                                        </td>
                                                                                                        <td className="py-3 text-right text-green-400">
                                                                                                            {formatCurrency(transaction.credit, statement.currency)}
                                                                                                        </td>
                                                                                                        <td className="py-3 text-right font-medium">
                                                                                                            {formatCurrency(transaction.balance, statement.currency)}
                                                                                                        </td>
                                                                                                    </tr>
                                                                                                ))}
                                                                                            </tbody>
                                                                                        </table>
                                                                                    ) : (
                                                                                        <p className="text-gray-400">No transaction details available</p>
                                                                                    )}
                                                                                </div>
                                                                                <div className="mt-6  mx-4">
                                                                                    <h3 className="text-white font-semibold mb-3">
                                                                                        Bank Statement Document
                                                                                    </h3>
                                                                                    <div className="flex flex-col items-center justify-center bg-gray-800/40 border border-white/10 rounded-lg p-4">
                                                                                        <div className="flex items-center justify-center mb-3">
                                                                                            <svg
                                                                                                xmlns="http://www.w3.org/2000/svg"
                                                                                                className="h-8 w-8 text-white"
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
                                                                                {statement.status && (
                                                                                    <div className="mt-6 mx-4">
                                                                                        <h3 className="text-white font-semibold mb-3">
                                                                                            Status Information
                                                                                        </h3>
                                                                                        <div className="flex flex-col bg-gray-800/40 border border-white/10 rounded-lg p-4">
                                                                                            <div className="flex items-center justify-between gap-4">
                                                                                                <div className="flex items-center">
                                                                                                    <div className={`w-3 h-3 rounded-full mr-3 ${statement.status.toLowerCase() === 'accepted' ? 'bg-green-500 animate-pulse' :
                                                                                                        statement.status.toLowerCase() === 'rejected' ? 'bg-red-500' : 'bg-yellow-500'
                                                                                                        }`}></div>
                                                                                                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusBadgeColor(statement.status)}`}>
                                                                                                        {statement.status || "pending"}
                                                                                                    </span>
                                                                                                </div>
                                                                                                <div className="flex gap-4">
                                                                                                    <button
                                                                                                        onClick={async () => {
                                                                                                            try {
                                                                                                                await updateInvoiceStatus([statement.id], "accepted");
                                                                                                                const updatedInvoices = allInvoices.map(inv => {
                                                                                                                    if (inv.id === statement.id) {
                                                                                                                        return { ...inv, status: "accepted" };
                                                                                                                    }
                                                                                                                    return inv;
                                                                                                                });
                                                                                                                setAllInvoices(updatedInvoices);
                                                                                                                setFilteredInvoices(updatedInvoices.filter(inv =>
                                                                                                                    searchTerm.trim() === "" ||
                                                                                                                    inv.account_holder && inv.account_holder.toLowerCase().includes(term) ||
                                                                                                                    inv.account_number && inv.account_number.toLowerCase().includes(term) ||
                                                                                                                    inv.account_type && inv.account_type.toLowerCase().includes(term)
                                                                                                                ));
                                                                                                            } catch (error) {
                                                                                                                console.error("Failed to update bank statement status:", error);
                                                                                                            }
                                                                                                        }}
                                                                                                        className={`px-6 py-3 ${statement.status.toLowerCase() === 'accepted'
                                                                                                            ? "bg-green-700/50 cursor-not-allowed"
                                                                                                            : statement.status.toLowerCase() === 'pending'
                                                                                                                ? "bg-green-500 hover:bg-green-600 cursor-pointer"
                                                                                                                : "bg-green-700/50 cursor-not-allowed"
                                                                                                            } text-white rounded-2xl font-semibold focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 transition-colors flex items-center`}
                                                                                                        disabled={statement.status.toLowerCase() !== 'pending'}
                                                                                                    >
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
                                                                                                        Accept
                                                                                                    </button>
                                                                                                    <button
                                                                                                        onClick={() => handleReject(statement)}
                                                                                                        className={`px-6 py-3 ${statement.status.toLowerCase() === 'rejected'
                                                                                                            ? "bg-red-700/50 cursor-not-allowed"
                                                                                                            : statement.status.toLowerCase() === 'pending'
                                                                                                                ? "bg-red-500 hover:bg-red-600 cursor-pointer"
                                                                                                                : "bg-red-700/50 cursor-not-allowed"
                                                                                                            } text-white rounded-2xl font-semibold focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-opacity-50 transition-colors flex items-center`}
                                                                                                        disabled={statement.status.toLowerCase() !== 'pending'}
                                                                                                    >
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
                                                                                                                d="M6 18L18 6M6 6l12 12"
                                                                                                            />
                                                                                                        </svg>
                                                                                                        Reject
                                                                                                    </button>
                                                                                                    <button
                                                                                                        onClick={() => handleEdit(statement)}
                                                                                                        className={`text-white px-4 py-3 rounded-full hover:scale-105 transition-all ${statement.status === "rejected"
                                                                                                            ? "bg-green-600/50 cursor-pointer hover:bg-green-500/80"
                                                                                                            : "bg-gray-600/30 cursor-not-allowed"
                                                                                                            }`}
                                                                                                        disabled={statement.status !== "rejected"}
                                                                                                        aria-label="Edit statement"
                                                                                                    >
                                                                                                        <Edit className="h-5 w-5" />
                                                                                                    </button>
                                                                                                </div>
                                                                                            </div>
                                                                                            <div className="mt-3 pt-3 border-t border-white/10">
                                                                                                <p className="text-gray-300 text-sm">
                                                                                                    {statement.status.toLowerCase() === 'accepted' ?
                                                                                                        "✅ This statement has been reviewed and accepted." :
                                                                                                        statement.status.toLowerCase() === 'rejected' ?
                                                                                                            "❌ This statement has been rejected. Please make corrections." :
                                                                                                            "⏳ This statement is awaiting review and approval."
                                                                                                    }
                                                                                                </p>
                                                                                            </div>
                                                                                        </div>
                                                                                    </div>
                                                                                )}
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
                                            {currentInvoices.map((statement, index) => {
                                                const isExpanded = expandedRows[statement.id] || false;
                                                const isSelected = selectedRows[statement.id] || false;
                                                return (
                                                    <div
                                                        key={statement.id}
                                                        ref={(el) => (rowRefs.current[index] = el)}
                                                        className={`${isSelected ? "bg-blue-500/20" : "bg-white/10"} 
                  backdrop-blur-sm border ${isSelected ? "border-blue-500/50" : "border-white/10"} 
                  rounded-lg shadow-lg overflow-hidden transition-all duration-300 
                  ${isExpanded ? "transform scale-[1.02]" : ""}`}
                                                    >
                                                        {/* Card Header */}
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

                                                        {/* Card Status and Actions */}
                                                        <div className="p-3 bg-gray-800/40 border-t border-white/10">
                                                            <div className="flex justify-between items-center">
                                                                {/* Kiri: Status dan nilainya */}
                                                                <div className="flex items-center space-x-2">
                                                                    <span className="text-white">Status</span>
                                                                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadgeColor(statement.status)}`}>
                                                                        {statement.status || "pending"}
                                                                    </span>
                                                                </div>

                                                                {/* Kanan: Button dropdown */}
                                                                <div>
                                                                    <button
                                                                        onClick={() => toggleRowDetails(statement.id)}
                                                                        className="text-white p-1.5 bg-blue-600/50 hover:bg-blue-500/80 cursor-pointer rounded-full hover:scale-105 transition-all"
                                                                        aria-label="View details"
                                                                    >
                                                                        <svg
                                                                            xmlns="http://www.w3.org/2000/svg"
                                                                            className={`h-5 w-5 transform transition-transform ${isExpanded ? "rotate-180" : ""}`}
                                                                            fill="none"
                                                                            viewBox="0 0 24 24"
                                                                            stroke="currentColor"
                                                                        >
                                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                                        </svg>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>


                                                        {/* Expanded Details */}
                                                        {isExpanded && (
                                                            <div className="bg-gray-800/40 border-t border-white/10 p-4 transition-all duration-500 ease-in-out">
                                                                {/* Invoice Details */}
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
                                                                                <span className="text-gray-400">Status:</span>
                                                                                <span
                                                                                    className={`font-medium ${getStatusBadgeColorNoBg(
                                                                                        statement.status
                                                                                    )}`}
                                                                                >
                                                                                    {statement.status || "pending"}
                                                                                </span>
                                                                            </div>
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

                                                                {/* Financial Summary */}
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

                                                                <div className="mt-6">
                                                                    <h4 className="text-white font-semibold mb-3">Transaction Details</h4>
                                                                    {statement.transactions && statement.transactions.length > 0 ? (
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
                                                                    ) : (
                                                                        <p className="text-gray-400">No transaction details available</p>
                                                                    )}
                                                                </div>
                                                                {/* Document Link */}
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

                                                                {statement.status && (
                                                                    <div className="mt-6">
                                                                        <h4 className="text-white font-semibold mb-4 flex items-center">
                                                                            Status Information
                                                                        </h4>

                                                                        {/* Status Card with Gradient Background */}
                                                                        <div className="bg-gradient-to-br from-gray-800/60 via-gray-900/40 to-black/20 backdrop-blur-md border border-white/20 rounded-xl p-5 shadow-2xl">

                                                                            {/* Current Status Display */}
                                                                            <div className="flex items-center justify-between mb-6">
                                                                                <div className="flex items-center space-x-3">
                                                                                    <div className={`w-4 h-4 rounded-full flex-shrink-0 ${statement.status.toLowerCase() === "accepted"
                                                                                        ? "bg-green-500 shadow-lg shadow-green-500/50 animate-pulse"
                                                                                        : statement.status.toLowerCase() === "rejected"
                                                                                            ? "bg-red-500 shadow-lg shadow-red-500/50"
                                                                                            : "bg-yellow-500 shadow-lg shadow-yellow-500/50 animate-pulse"
                                                                                        }`}></div>
                                                                                    <div>
                                                                                        <span className={`px-4 py-2 rounded-xl text-sm font-bold tracking-wider ${statement.status.toLowerCase() === "accepted"
                                                                                            ? "bg-green-500/20 text-green-300 border border-green-500/30"
                                                                                            : statement.status.toLowerCase() === "rejected"
                                                                                                ? "bg-red-500/20 text-red-300 border border-red-500/30"
                                                                                                : "bg-yellow-500/20 text-yellow-300 border border-yellow-500/30"
                                                                                            }`}>
                                                                                            {statement.status || "pending"}
                                                                                        </span>
                                                                                    </div>
                                                                                </div>

                                                                                {/* Mobile Selection Checkbox */}
                                                                                <div className="gap-4 flex flex-row items-center">
                                                                                    <div className="relative">
                                                                                        <h1>Select</h1>
                                                                                    </div>
                                                                                    <div className="relative">
                                                                                        <input
                                                                                            type="checkbox"
                                                                                            checked={isSelected}
                                                                                            onChange={() => handleRowSelect(statement.id)}
                                                                                            className="sr-only"
                                                                                            disabled={statement.status.toLowerCase() !== "pending"}
                                                                                            id={`select-${statement.id}`}
                                                                                        />
                                                                                        <label
                                                                                            htmlFor={`select-${statement.id}`}
                                                                                            className={`flex items-center justify-center w-12 h-12 rounded-xl cursor-pointer transition-all duration-300 transform ${statement.status.toLowerCase() !== "pending"
                                                                                                ? "bg-gray-700/50 cursor-not-allowed opacity-50"
                                                                                                : isSelected
                                                                                                    ? "bg-blue-500 shadow-lg shadow-blue-500/40 scale-110"
                                                                                                    : "bg-gray-700/80 hover:bg-gray-600/80 hover:scale-105"
                                                                                                }`}
                                                                                        >
                                                                                            {isSelected && (
                                                                                                <svg
                                                                                                    xmlns="http://www.w3.org/2000/svg"
                                                                                                    className="h-6 w-6 text-white animate-fade-in"
                                                                                                    fill="none"
                                                                                                    viewBox="0 0 24 24"
                                                                                                    stroke="currentColor"
                                                                                                >
                                                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                                                                                </svg>
                                                                                            )}
                                                                                            {!isSelected && statement.status.toLowerCase() === "pending" && (
                                                                                                <div className="w-6 h-6 border-2 border-gray-400 rounded-md"></div>
                                                                                            )}
                                                                                        </label>
                                                                                    </div>
                                                                                </div>
                                                                            </div>

                                                                            {/* Status Description */}
                                                                            <div className="mb-6 p-4 rounded-lg bg-black/20 border border-white/10">
                                                                                <p className="text-gray-300 text-sm leading-relaxed flex items-start">
                                                                                    <span className="mr-3 text-lg">
                                                                                        {statement.status.toLowerCase() === "accepted"
                                                                                            ? "✅"
                                                                                            : statement.status.toLowerCase() === "rejected"
                                                                                                ? "❌"
                                                                                                : "⏳"}
                                                                                    </span>
                                                                                    <span>
                                                                                        {statement.status.toLowerCase() ===
                                                                                            "accepted"
                                                                                            ? "This document has been reviewed and accepted."
                                                                                            : statement.status.toLowerCase() ===
                                                                                                "rejected"
                                                                                                ? "This document has been rejected. Please make corrections."
                                                                                                : "This document is awaiting review and approval."}
                                                                                    </span>
                                                                                </p>
                                                                            </div>

                                                                            {/* Action Buttons */}
                                                                            <div className="space-y-3">
                                                                                {/* Accept Button */}
                                                                                <button
                                                                                    onClick={async () => {
                                                                                        try {
                                                                                            await updateInvoiceStatus([statement.id], "accepted");
                                                                                            const updatedInvoices = allInvoices.map((inv) => {
                                                                                                if (inv.id === statement.id) {
                                                                                                    return { ...inv, status: "accepted" };
                                                                                                }
                                                                                                return inv;
                                                                                            });
                                                                                            setAllInvoices(updatedInvoices);
                                                                                            setFilteredInvoices(
                                                                                                updatedInvoices.filter(
                                                                                                    (inv) =>
                                                                                                        searchTerm.trim() === "" ||
                                                                                                        inv.client_name?.client_id
                                                                                                            ?.toString()
                                                                                                            ?.toLowerCase()
                                                                                                            ?.includes(term) ||
                                                                                                        inv.client_name?.name
                                                                                                            ?.toLowerCase()
                                                                                                            ?.includes(term) ||
                                                                                                        inv.invoice_number
                                                                                                            ?.toLowerCase()
                                                                                                            ?.includes(term)
                                                                                                )
                                                                                            );
                                                                                        } catch (error) {
                                                                                            console.error("Failed to update invoice status:", error);
                                                                                        }
                                                                                    }}
                                                                                    className={`w-full py-4 rounded-xl font-bold text-sm tracking-wide transition-all duration-300 transform flex items-center justify-center space-x-3 ${statement.status.toLowerCase() === "accepted"
                                                                                        ? "bg-green-700/50 text-white cursor-not-allowed"
                                                                                        : statement.status.toLowerCase() === "pending"
                                                                                            ? "bg-green-500 hover:bg-green-600 text-white cursor-pointer hover:scale-105 shadow-lg hover:shadow-green-500/30"
                                                                                            : "bg-green-700/50 text-white cursor-not-allowed"
                                                                                        }`}
                                                                                    disabled={statement.status.toLowerCase() !== "pending"}
                                                                                >
                                                                                    <svg
                                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                                        className="h-5 w-5"
                                                                                        fill="none"
                                                                                        viewBox="0 0 24 24"
                                                                                        stroke="currentColor"
                                                                                    >
                                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                                                    </svg>
                                                                                    <span>Accept</span>
                                                                                </button>

                                                                                {/* Reject Button */}
                                                                                <button
                                                                                    onClick={() => handleReject(invoice)}
                                                                                    className={`w-full py-4 rounded-xl font-bold text-sm tracking-wide transition-all duration-300 transform flex items-center justify-center space-x-3 ${statement.status.toLowerCase() === "rejected"
                                                                                        ? "bg-red-700/50 text-white cursor-not-allowed"
                                                                                        : statement.status.toLowerCase() === "pending"
                                                                                            ? "bg-red-500 hover:bg-red-600 text-white cursor-pointer hover:scale-105 shadow-lg hover:shadow-red-500/30"
                                                                                            : "bg-red-700/50 text-white cursor-not-allowed"
                                                                                        }`}
                                                                                    disabled={statement.status.toLowerCase() !== "pending"}
                                                                                >
                                                                                    <svg
                                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                                        className="h-5 w-5"
                                                                                        fill="none"
                                                                                        viewBox="0 0 24 24"
                                                                                        stroke="currentColor"
                                                                                    >
                                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                                                    </svg>
                                                                                    <span>Reject</span>
                                                                                </button>

                                                                                {/* Edit Button */}
                                                                                <button
                                                                                    onClick={() => handleEdit(invoice)}
                                                                                    className={`w-full py-4 rounded-xl font-bold text-sm tracking-wide transition-all duration-300 transform flex items-center justify-center space-x-3 ${statement.status === "rejected"
                                                                                        ? "bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white cursor-pointer hover:scale-105 shadow-lg hover:shadow-blue-500/30"
                                                                                        : "bg-gray-700/30 text-gray-500/70 cursor-not-allowed border border-gray-700/50"
                                                                                        }`}
                                                                                    disabled={statement.status !== "rejected"}
                                                                                >
                                                                                    <Edit className="h-5 w-5" />
                                                                                    <span>Edit & Resubmit (Only for Rejected)</span>
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Pagination (unchanged) */}
                                    <div className="flex justify-center mt-8 pb-4">
                                        {renderPaginationButtons()}
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center bg-white/5 border border-white/10 rounded-lg py-12 px-4">
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        className="h-16 w-16 text-gray-400 mb-4"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={1.5}
                                            d="M19 14v5a2 2 0 01-2 2H7a2 2 0 01-2-2V5a2 2 0 012-2h5m14 14l-5-5m0 0l-5 5m5-5v12"
                                        />
                                    </svg>
                                    <h3 className="text-xl font-medium text-white mb-2">
                                        No Documents Found
                                    </h3>
                                    <p className="text-gray-400 text-center max-w-sm">
                                        There are currently no documents in the system.
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>
            {isModalOpen && selectedInvoice && (
                <BankStatementUpdate
                    statement={selectedInvoice}
                    onClose={() => setIsModalOpen(false)}
                    onUpdate={(updatedInvoice) => {
                        const updatedInvoices = allInvoices.map((inv) =>
                            inv.id === updatedInvoice.id ? updatedInvoice : inv
                        );

                        setAllInvoices([...updatedInvoices]);
                        const newFilteredInvoices = updatedInvoices.filter(statement =>
                            searchTerm.trim() === "" ||
                            statement.account_holder && statement.account_holder.toLowerCase().includes(term) ||
                            statement.account_number && statement.account_number.toLowerCase().includes(term) ||
                            statement.account_type && statement.account_type.toLowerCase().includes(term)
                        );

                        setFilteredInvoices([...newFilteredInvoices]);
                        setIsModalOpen(false);

                        if (typeof onInvoiceUpdated === 'function') {
                            onInvoiceUpdated(updatedInvoice);
                        }

                        setTimeout(() => {
                            window.location.reload();
                        }, 200);
                    }}
                />
            )}
            {isRejectModalOpen && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 px-4">
                    <div className="bg-blue-200/20 p-6 rounded-3xl border border-white/40 shadow-2xl max-w-md w-full animate-fade-in">
                        <div className="flex flex-col items-center text-center mb-6">
                            <div className="bg-red-500/30 p-3 rounded-full mb-4">
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    className="h-8 w-8 text-red-400"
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
                            </div>
                            <h2 className="text-xl font-bold text-white mb-2">
                                Reject Selected Invoices
                            </h2>
                            <p className="text-gray-300">
                                Are you sure you want to reject the selected invoices? This
                                action cannot be undone.
                            </p>
                        </div>
                        <div className="flex justify-center space-x-4">
                            <button
                                onClick={() => setIsRejectModalOpen(false)}
                                disabled={isRejectLoading}
                                className={`px-4 py-2 ${isRejectLoading
                                    ? "bg-gray-700/50 cursor-not-allowed"
                                    : "bg-gray-600 hover:bg-gray-700 cursor-pointer"
                                    } text-white rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-opacity-50`}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={async () => {
                                    if (isRejectLoading) return;

                                    setIsRejectLoading(true);
                                    try {
                                        await updateInvoiceStatus(invoiceToReject, "rejected");
                                        const updatedInvoices = allInvoices.map((statement) => {
                                            if (invoiceToReject.includes(statement.id)) {
                                                return { ...statement, status: "rejected" };
                                            }
                                            return statement;
                                        });

                                        setAllInvoices(updatedInvoices);
                                        setFilteredInvoices(
                                            updatedInvoices.filter(
                                                (statement) =>
                                                    searchTerm.trim() === "" ||
                                                    statement.account_holder && statement.account_holder.toLowerCase().includes(term) ||
                                                    statement.account_number && statement.account_number.toLowerCase().includes(term) ||
                                                    statement.account_type && statement.account_type.toLowerCase().includes(term)
                                            )
                                        );

                                        setSelectedRows({});
                                        setSelectAll(false);
                                        setIsRejectModalOpen(false);
                                    } catch (error) {
                                        console.error("Failed to update invoice status:", error);
                                    } finally {
                                        setIsRejectLoading(false);
                                    }
                                }}
                                disabled={isRejectLoading}
                                className={`px-4 py-2 ${isRejectLoading
                                    ? "bg-red-700/50 cursor-not-allowed"
                                    : "bg-red-600 hover:bg-red-700 cursor-pointer"
                                    } text-white rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-opacity-50`}
                            >
                                {isRejectLoading ? "Processing..." : "Reject"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <CompanyFilterPopUp
                isOpen={isCompanyPopupOpen}
                onClose={() => setIsCompanyPopupOpen(false)}
                selectedCompanies={selectedCompanies}
                onCompaniesChange={handleCompaniesChange}
                onApplyFilter={handleApplyCompanyFilter}
                maxSelections={null} // null = unlimited, atau set number untuk limit
            />
        </div>
    );
};

export default BankStatementLogs;