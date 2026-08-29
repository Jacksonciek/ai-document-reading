"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Sidebar from "@/components/sidebar";
import { Menu, Edit } from 'lucide-react';
import Link from 'next/link';
import PurchaseOrderUpdate from "@/components/purchaseOrderUpdate";
import { motion, AnimatePresence } from "framer-motion";
import Image from 'next/image';
import logo from "../../../../public/assets/logo.webp";

const PurchaseOrderLogs = () => {
    const [allInvoices, setAllInvoices] = useState([]);
    const [filteredInvoices, setFilteredInvoices] = useState([]);
    const [expandedRows, setExpandedRows] = useState({});
    const [currentPage, setCurrentPage] = useState(0); // Changed to 0-based
    const [isAnimating, setIsAnimating] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [invoiceToReject, setInvoiceToReject] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [selectedRows, setSelectedRows] = useState({});
    const [selectAll, setSelectAll] = useState(false);
    const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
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

    const invoicesPerPage = 5;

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
        const order = allInvoices.find(inv => inv.id === invoiceId);
        if (order && order.status.toLowerCase() === 'pending') {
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

        currentInvoices.forEach(order => {
            if (order.status.toLowerCase() === 'pending') {
                newSelectedRows[order.id] = newSelectAll;
            }
        });

        setSelectedRows(newSelectedRows);
    };

    const handleAccept = async () => {
        const selectedInvoiceIds = Object.keys(selectedRows).filter(id => selectedRows[id]);
        if (selectedInvoiceIds.length === 0) {
            return;
        }

        try {
            await updateInvoiceStatus(selectedInvoiceIds, "accepted");
            // Refresh current page data after update
            await fetchPurchaseOrders(currentPage);
            setSelectedRows({});
            setSelectAll(false);
        } catch (error) {
            console.error("Failed to update purchase order status:", error);
        }
    };

    const handleReject = (order = null) => {
        const invoiceIds = order
            ? [order.id]
            : Object.keys(selectedRows).filter(id => selectedRows[id]);

        if (invoiceIds.length === 0) {
            return;
        }

        setInvoiceToReject(invoiceIds);
        setIsRejectModalOpen(true);
    };

    const handleEdit = (order) => {
        if (order.status === "rejected") {
            setSelectedInvoice(order);
            setIsModalOpen(true);
        }
    };

    // Updated fetchPurchaseOrders function to work with 0-based pagination
    const fetchPurchaseOrders = async (page = 0, forSearch = false) => {
        setIsLoading(true);
        try {
            const apiHost = process.env.NEXT_PUBLIC_API_HOST;

            // If searching, fetch all data for client-side filtering
            // Otherwise use server-side pagination
            const limit = forSearch ? 1000 : invoicesPerPage;
            const offset = forSearch ? 0 : page * invoicesPerPage;

            let url = `${apiHost}/api/logs/purchase_orders?limit=${limit}&offset=${offset}&sort_by=updated_at&sort_order=desc`;

            // Add status filter if not "all"
            if (statusFilter !== "all") {
                url += `&status=${statusFilter}`;
            }

            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`API request failed with status ${response.status}`);
            }

            const responseData = await response.json();
            const invoicesData = responseData.data || responseData;
            const serverTotalCount = responseData.total_count || invoicesData.length;
            const formattedInvoices = Array.isArray(invoicesData) ? invoicesData : [invoicesData];
            const processedInvoices = formattedInvoices.map(order => {
                return {
                    ...order,
                    tax: order.tax || []
                };
            });

            setAllInvoices(processedInvoices);

            // Apply client-side search filter
            let filtered = processedInvoices;
            if (searchTerm.trim()) {
                const term = searchTerm.toLowerCase().trim();
                filtered = processedInvoices.filter(
                    (order) =>
                        order.buyer_name?.toLowerCase().includes(term) ||
                        order.supplier_name?.toLowerCase().includes(term) ||
                        order.po_number?.toLowerCase().includes(term)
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
                totalCount: serverTotalCount
            };
        } catch (err) {
            console.error("Error loading purchase order data:", err);
            setError("Failed to load purchase order data. Please try again.");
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
            fetchPurchaseOrders(0, true);
        } else {
            // Fetch first page when not searching
            fetchPurchaseOrders(0, false);
        }
        setExpandedRows({});
    }, [searchTerm]);

    // Updated useEffect for status filter changes
    useEffect(() => {
        setCurrentPage(0); // Reset to first page when filter changes
        if (searchTerm.trim()) {
            fetchPurchaseOrders(0, true);
        } else {
            fetchPurchaseOrders(0, false);
        }
    }, [statusFilter]);

    // Updated useEffect for pagination
    useEffect(() => {
        if (!searchTerm.trim()) {
            // Only fetch new data if not searching (server-side pagination)
            fetchPurchaseOrders(currentPage, false);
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
        if (pageNumber === currentPage || pageNumber < 0 || pageNumber >= totalPages) return;

        setIsAnimating(true);
        setExpandedRows({});
        setCurrentPage(pageNumber);

        try {
            // Only fetch new data if we're not searching (server-side pagination)
            if (!searchTerm.trim()) {
                await fetchPurchaseOrders(pageNumber, false);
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
                        Showing {startItem}-{endItem} of {total} {isFiltered ? 'filtered ' : ''}purchase orders
                    </div>
                )}
            </div>
        );
    };


    const updateInvoiceStatus = async (invoiceIds, status) => {
        try {
            const apiHost = process.env.NEXT_PUBLIC_API_HOST;
            const response = await fetch(`${apiHost}/api/purchase/update/status`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    selected_docs: invoiceIds,
                    status: status
                })
            });

            if (!response.ok) {
                throw new Error(`API request failed with status ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error("Error updating invoice status:", error);
            throw error;
        }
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

    const formatCurrency = (amount, currency) => {
        const isAmountValid = amount !== "" && amount !== "NAN" && amount !== undefined && amount !== null;
        const isCurrencyValid = currency !== "" && currency !== "NAN" && currency !== undefined && currency !== null;

        if (!isAmountValid) {
            return "—";
        }

        if (isAmountValid && !isCurrencyValid) {
            return amount;
        }

        return currency + " " + amount;
    };


    const formatCurrencyField = (amount, currency) => {
        const isAmountValid = amount !== "" && amount !== "NAN" && amount !== undefined && amount !== null;
        const isCurrencyValid = currency !== "" && currency !== "NAN" && currency !== undefined && currency !== null;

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
        if (value === "" || value === null || value === undefined || value === "NAN") {
            return <span className="text-red-500 animate-pulse">empty</span>;
        }
        return value;
    };

    const formatFieldData = (value) => {
        if (value === "" || value === null || value === undefined || value === "NAN") {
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
            <div className="w-full text-center py-8 text-red-400">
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
                                setError("Failed to load purchase order data. Please try again.");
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

    const calculateTotalTax = (taxArray) => {
        if (!taxArray || !Array.isArray(taxArray) || taxArray.length === 0) return 0;
        return taxArray.reduce((total, tax) => total + (tax.tax_amount || 0), 0);
    };

    const calculateSubtotal = (order) => {
        const totalTax = calculateTotalTax(order.tax);
        return (order.total_amount || 0) - totalTax;
    };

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

    return (
        <div className="relative min-h-screen font-sans pt-24">
            <Sidebar
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
                activePage="home"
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
                        <div className="flex items-center backdrop-blur-md bg-white/10 border border-white/20 rounded-full px-3 py-2 sm:px-4 sm:py-2 shadow-lg w-32 sm:w-100">
                            <input
                                type="text"
                                placeholder={isMobile ? "Search..." : "Search by buyer name, supplier name, or PO number"}
                                className="flex-grow bg-transparent text-white placeholder:text-gray-300 focus:outline-none w-full text-sm sm:text-base"
                                value={searchTerm}
                                onChange={handleSearch}
                            />
                            <button className="text-white p-1 rounded-full bg-white/20 hover:bg-white/30 transition-colors ml-2">
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    className="h-4 w-4 sm:h-5 sm:w-5"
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
                </motion.nav>
            </div>
            <div className="min-h-screen pt-12 p-4 pb-10 gap-16 sm:pl-20 sm:pr-20">
                <main className="flex flex-col space-y-12">
                    <div className="w-full" ref={tableRef}>
                        <div className="flex justify-between items-center mb-8">
                            <div className="flex flex-col">
                                <div className="flex flex-row text-3xl items-center gap-3 ">
                                    <span className="font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white">
                                        Purchase Order
                                    </span>
                                </div>
                                <p className="text-white mt-2 font-semibold text-lg">
                                    Monitor purchase order modifications, approvals, and status changes.
                                </p>
                            </div>
                            <div className="flex flex-row gap-6">
                                <button
                                    onClick={handleAccept}
                                    className={`px-6 py-4 ${Object.values(selectedRows).some(Boolean)
                                        ? "bg-green-500 cursor-pointer hover:bg-green-600"
                                        : "bg-green-700/50 cursor-not-allowed"
                                        } text-white rounded-2xl font-semibold focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 transition-colors flex items-center`}
                                    disabled={!Object.values(selectedRows).some(Boolean)}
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
                                    onClick={() => handleReject()}
                                    disabled={!Object.values(selectedRows).some(Boolean)}
                                    className={`px-6 py-4 ${Object.values(selectedRows).some(Boolean)
                                        ? "bg-red-500 cursor-pointer hover:bg-red-600"
                                        : "bg-red-700/50 cursor-not-allowed"
                                        } text-white rounded-2xl font-semibold focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-opacity-50 transition-colors flex items-center`}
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
                                <div className="relative">
                                    <div className="flex  items-center">
                                        <select
                                            value={statusFilter}
                                            onChange={(e) => {
                                                gsap.fromTo(
                                                    e.target,
                                                    { scale: 0.95 },
                                                    {
                                                        scale: 1,
                                                        duration: 0.3,
                                                        ease: "back.out(1.7)"
                                                    }
                                                );
                                                setStatusFilter(e.target.value);
                                            }}
                                            className="cursor-pointer appearance-none backdrop-blur-md bg-white/10 border border-white/20 rounded-2xl px-6 py-4 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all duration-300 pr-8"
                                        >
                                            <option value="all" className="bg-gray-800 cursor-pointer text-white">All Status</option>
                                            <option value="accepted" className="bg-gray-800 cursor-pointer text-white">Accepted</option>
                                            <option value="pending" className="bg-gray-800 cursor-pointer text-white">Pending</option>
                                            <option value="rejected" className="bg-gray-800 cursor-pointer text-white">Rejected</option>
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
                        </div>
                        {searchTerm.trim() !== "" && (
                            <div className="mb-6 text-white">
                                <p>
                                    {filteredInvoices.length}{" "}
                                    {filteredInvoices.length === 1 ? "payment order" : "payment orders"} found
                                    matching &quot;{searchTerm}&quot;
                                </p>
                            </div>
                        )}
                        {noResultsMessage()}
                        <div className="w-full overflow-hidden">
                            {filteredInvoices.length > 0 ? (
                                <div className="w-full relative">
                                    <table className="w-full border-collapse">
                                        <thead ref={headerRef} className="sticky top-20 z-10">
                                            <tr className="bg-gradient-to-r from-blue-900/80 to-indigo-900/80 backdrop-blur-md text-white">
                                                <th className="px-4 py-4 text-center rounded-tl-lg">
                                                    <div className="flex items-center justify-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectAll}
                                                            onChange={handleSelectAll}
                                                            className="w-4 h-4 mr-2 rounded accent-blue-500 cursor-pointer"
                                                        />
                                                    </div>
                                                </th>
                                                <th className="px-4 py-4 text-center rounded-tl-lg">Billing Address</th>
                                                <th className="px-4 py-4 text-center">Buyer Name</th>
                                                <th className="px-4 py-4 text-center">Supplier Name</th>
                                                <th className="px-4 py-4 text-center hidden md:table-cell">PO Number</th>
                                                <th className="px-4 py-4 text-center hidden md:table-cell">Amount</th>
                                                <th className="px-4 py-4 text-center">Status</th>
                                                <th className="px-4 py-4 text-center rounded-tr-lg">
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
                                                {currentInvoices.map((order, index) => {
                                                    const isExpanded = expandedRows[order.id] || false;
                                                    const isSelected = selectedRows[order.id] || false;
                                                    return (
                                                        <tr
                                                            key={order.id}
                                                            ref={(el) => (rowRefs.current[index] = el)}
                                                            className="transition-all duration-300 hover:bg-white/5"
                                                            style={{ opacity: 0 }}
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
                                                                                onChange={() => handleRowSelect(order.id)}
                                                                                className="w-4 h-4 rounded accent-blue-500 cursor-pointer"
                                                                                disabled={order.status.toLowerCase() !== 'pending'}
                                                                            />
                                                                        </div>
                                                                        <div className="text-white font-medium text-center">
                                                                            {formatField(order.billing_address)}
                                                                        </div>
                                                                        <div className="text-gray-300 text-center">
                                                                            {formatField(order.buyer_name)}
                                                                        </div>
                                                                        <div className="text-gray-300 text-center">
                                                                            {formatField(order.supplier_name)}
                                                                        </div>
                                                                        <div className="hidden md:block text-blue-400 text-center">
                                                                            {formatField(order.po_number)}
                                                                        </div>
                                                                        <div className="text-green-400 text-center font-semibold">
                                                                            {formatCurrencyField(order.total_amount, order.currency)}
                                                                        </div>
                                                                        <div className="text-center">
                                                                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadgeColor(order.status)}`}>
                                                                                {order.status || "pending"}
                                                                            </span>
                                                                        </div>
                                                                        <div className="text-center flex justify-center space-x-2">
                                                                            <button
                                                                                onClick={() => toggleRowDetails(order.id)}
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
                                                                                onClick={() => handleEdit(order)}
                                                                                className={`text-white p-1.5 rounded-full hover:scale-105 transition-all ${order.status === "rejected"
                                                                                    ? "bg-green-600/50 cursor-pointer hover:bg-green-500/80"
                                                                                    : "bg-gray-600/30 cursor-not-allowed"
                                                                                    }`}
                                                                                disabled={order.status !== "rejected"}
                                                                                aria-label="Edit payment order"
                                                                            >
                                                                                <Edit className="h-5 w-5" />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                    {isExpanded && (
                                                                        <div className="bg-gray-800/40 border-t border-white/10 p-4 transition-all duration-500 ease-in-out">
                                                                            <div className="grid grid-cols-1 md:grid-cols-3 mx-4 gap-6">
                                                                                <div className="bg-gray-800/40 border border-white/10 rounded-lg p-4">
                                                                                    <h3 className="text-white font-semibold mb-2">
                                                                                        Order Details
                                                                                    </h3>
                                                                                    <div className="grid grid-cols-2 gap-3 text-sm">
                                                                                        <div className="text-gray-400">
                                                                                            Buyer Name:
                                                                                        </div>
                                                                                        <div className="text-white">
                                                                                            {formatField(order.buyer_name)}
                                                                                        </div>
                                                                                        <div className="text-gray-400">
                                                                                            Supplier Name:
                                                                                        </div>
                                                                                        <div className="text-white capitalize">
                                                                                            {formatField(order.supplier_name)}
                                                                                        </div>
                                                                                        <div className="text-gray-400">
                                                                                            Order Date:
                                                                                        </div>
                                                                                        <div className="text-white">
                                                                                            {formatDate(order.order_date)}
                                                                                        </div>
                                                                                        <div className="text-gray-400">
                                                                                            Expected Delivery Date:
                                                                                        </div>
                                                                                        <div className="text-white">
                                                                                            {formatDate(order.expected_delivery_date)}
                                                                                        </div>
                                                                                    </div>
                                                                                </div>
                                                                                <div className="bg-gray-800/40 border border-white/10 rounded-lg p-4">
                                                                                    <h3 className="text-white font-semibold mb-2">
                                                                                        Purchase Information
                                                                                    </h3>
                                                                                    <div className="grid grid-cols-2 gap-3 text-sm">
                                                                                        <div className="text-gray-400">
                                                                                            Class Type:
                                                                                        </div>
                                                                                        <div className="text-white">
                                                                                            {formatField(order.class_type)}
                                                                                        </div>
                                                                                        <div className="text-gray-400">
                                                                                            Billing Address:
                                                                                        </div>
                                                                                        <div className="text-white">
                                                                                            {formatField(order.billing_address)}
                                                                                        </div>
                                                                                        <div className="text-gray-400">
                                                                                            Shipping Address:
                                                                                        </div>
                                                                                        <div className="text-white">
                                                                                            {formatField(order.shipping_address)}
                                                                                        </div>
                                                                                        <div className="text-gray-400">
                                                                                            Payment Terms:
                                                                                        </div>
                                                                                        <div className="text-white">
                                                                                            {formatField(order.payment_terms)}
                                                                                        </div>
                                                                                        <div className="text-gray-400">
                                                                                            PO Number:
                                                                                        </div>
                                                                                        <div className="text-white">
                                                                                            {formatField(order.po_number)}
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
                                                                                            {formatField(order.currency)}
                                                                                        </div>
                                                                                        <div className="text-gray-400">
                                                                                            Subtotal:
                                                                                        </div>
                                                                                        <div className="text-white">
                                                                                            {formatCurrencyField(calculateSubtotal(order), order.currency)}
                                                                                        </div>
                                                                                        <div className="text-gray-400">
                                                                                            Tax:
                                                                                        </div>
                                                                                        <div className="text-white">
                                                                                            {formatCurrencyField(calculateTotalTax(order.tax), order.currency)}
                                                                                        </div>
                                                                                        <div className="text-gray-400 font-medium">
                                                                                            Total Amount:
                                                                                        </div>
                                                                                        <div className="text-green-400 font-semibold">
                                                                                            {formatCurrencyField(order.total_amount, order.currency)}
                                                                                        </div>
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                            <div className="mt-6 mx-4">
                                                                                <h3 className="text-white font-semibold mb-3">
                                                                                    Purchase Order Items
                                                                                </h3>
                                                                                <div className="overflow-x-auto">
                                                                                    <table className="w-full text-sm">
                                                                                        <thead>
                                                                                            <tr className="bg-gray-900/40 text-gray-200">
                                                                                                <th className="px-4 py-2 text-left rounded-tl-lg">
                                                                                                    Item
                                                                                                </th>
                                                                                                <th className="px-4 py-2 text-left hidden md:table-cell">
                                                                                                    Description
                                                                                                </th>
                                                                                                <th className="px-4 py-2 text-center">
                                                                                                    Quantity
                                                                                                </th>
                                                                                                <th className="px-4 py-2 text-right">
                                                                                                    Price
                                                                                                </th>
                                                                                                <th className="px-4 py-2 text-right rounded-tr-lg">
                                                                                                    Total
                                                                                                </th>
                                                                                            </tr>
                                                                                        </thead>
                                                                                        <tbody>
                                                                                            {order.items && order.items.map((item, index) => (
                                                                                                <tr
                                                                                                    key={`${order.po_number || index}-item-${index}`}
                                                                                                    className="border-b border-white/10 hover:bg-gray-900/30"
                                                                                                >
                                                                                                    <td className="px-4 py-3 text-white">
                                                                                                        {formatFieldData(item.item_name)}
                                                                                                    </td>
                                                                                                    <td className="px-4 py-3 text-gray-400 hidden md:table-cell">
                                                                                                        {formatFieldData(item.item_desc)}
                                                                                                    </td>
                                                                                                    <td className="px-4 py-3 text-white text-center">
                                                                                                        {formatFieldData(item.item_qty)}
                                                                                                    </td>
                                                                                                    <td className="px-4 py-3 text-white text-right">
                                                                                                        {formatCurrency(item.item_price, order.currency)}
                                                                                                    </td>
                                                                                                    <td className="px-4 py-3 text-white text-right font-medium">
                                                                                                        {formatCurrency(item.item_qty * item.item_price, order.currency)}
                                                                                                    </td>
                                                                                                </tr>
                                                                                            ))}
                                                                                        </tbody>
                                                                                        <tfoot>
                                                                                            <tr className="bg-gray-800/40">
                                                                                                <td
                                                                                                    colSpan="3"
                                                                                                    className="px-4 py-2 text-right text-gray-200"
                                                                                                >
                                                                                                    Subtotal
                                                                                                </td>
                                                                                                <td
                                                                                                    colSpan="2"
                                                                                                    className="px-4 py-2 text-right text-white"
                                                                                                >
                                                                                                    {formatCurrency(calculateSubtotal(order), order.currency)}
                                                                                                </td>
                                                                                            </tr>
                                                                                            {order.tax && Array.isArray(order.tax) && order.tax.length > 0 ?
                                                                                                order.tax.map((tax, index) => (
                                                                                                    <tr
                                                                                                        key={`${order.po_number || index}-tax-${index}`}
                                                                                                        className="bg-gray-800/40"
                                                                                                    >
                                                                                                        <td
                                                                                                            colSpan="3"
                                                                                                            className="px-4 py-2 text-right text-gray-200"
                                                                                                        >
                                                                                                            {formatFieldData(tax.tax_type)}
                                                                                                        </td>
                                                                                                        <td
                                                                                                            colSpan="2"
                                                                                                            className="px-4 py-2 text-right text-white"
                                                                                                        >
                                                                                                            {formatCurrency(tax.tax_amount, order.currency)}
                                                                                                        </td>
                                                                                                    </tr>
                                                                                                ))
                                                                                                :
                                                                                                <tr className="bg-gray-800/40">
                                                                                                    <td
                                                                                                        colSpan="3"
                                                                                                        className="px-4 py-2 text-right text-gray-200"
                                                                                                    >
                                                                                                        Tax
                                                                                                    </td>
                                                                                                    <td
                                                                                                        colSpan="2"
                                                                                                        className="px-4 py-2 text-right text-white"
                                                                                                    >
                                                                                                        {formatCurrency(0, order.currency)}
                                                                                                    </td>
                                                                                                </tr>
                                                                                            }
                                                                                            <tr className="bg-gray-900/40 font-medium">
                                                                                                <td
                                                                                                    colSpan="3"
                                                                                                    className="px-4 py-2 text-right text-white"
                                                                                                >
                                                                                                    Total
                                                                                                </td>
                                                                                                <td
                                                                                                    colSpan="2"
                                                                                                    className="px-4 py-2 text-right text-green-400 font-semibold"
                                                                                                >
                                                                                                    {formatCurrency(order.total_amount, order.currency)}
                                                                                                </td>
                                                                                            </tr>
                                                                                        </tfoot>
                                                                                    </table>
                                                                                </div>
                                                                            </div>
                                                                            {order.cloud_url && (
                                                                                <div className="mt-6 mx-4">
                                                                                    <h3 className="text-white font-semibold mb-3">
                                                                                        Purchase Order Document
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
                                                                                            href={order.cloud_url}
                                                                                            target="_blank"
                                                                                            rel="noopener noreferrer"
                                                                                            className="px-4 py-2 bg-blue-700 hover:bg-blue-600 text-white rounded-lg transition-colors"
                                                                                        >
                                                                                            View Payment Document
                                                                                        </a>
                                                                                    </div>
                                                                                </div>
                                                                            )}
                                                                            {order.status && (
                                                                                <div className="mt-6 mx-4">
                                                                                    <h3 className="text-white font-semibold mb-3">
                                                                                        Status Information
                                                                                    </h3>
                                                                                    <div className="flex flex-col bg-gray-800/40 border border-white/10 rounded-lg p-4">
                                                                                        <div className="flex items-center justify-between gap-4">
                                                                                            <div className="flex items-center">
                                                                                                <div className={`w-3 h-3 rounded-full mr-3 ${order.status.toLowerCase() === 'accepted' ? 'bg-green-500 animate-pulse' :
                                                                                                    order.status.toLowerCase() === 'rejected' ? 'bg-red-500' : 'bg-yellow-500'
                                                                                                    }`}></div>
                                                                                                <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusBadgeColor(order.status)}`}>
                                                                                                    {order.status || "pending"}
                                                                                                </span>
                                                                                            </div>
                                                                                            <div className="flex gap-4">
                                                                                                <button
                                                                                                    onClick={async () => {
                                                                                                        try {
                                                                                                            await updateInvoiceStatus([order.id], "accepted");
                                                                                                            const updatedInvoices = allInvoices.map(inv => {
                                                                                                                if (inv.id === order.id) {
                                                                                                                    return { ...inv, status: "accepted" };
                                                                                                                }
                                                                                                                return inv;
                                                                                                            });
                                                                                                            setAllInvoices(updatedInvoices);
                                                                                                            setFilteredInvoices(updatedInvoices.filter(inv =>
                                                                                                                searchTerm.trim() === "" ||
                                                                                                                inv.buyer_name?.toLowerCase().includes(term) ||
                                                                                                                inv.supplier_name?.toLowerCase().includes(term) ||
                                                                                                                inv.po_number?.toLowerCase().includes(term)
                                                                                                            ));
                                                                                                        } catch (error) {
                                                                                                            console.error("Failed to update purchase order status:", error);
                                                                                                        }
                                                                                                    }}
                                                                                                    className={`px-6 py-3 ${order.status.toLowerCase() === 'accepted'
                                                                                                        ? "bg-green-700/50 cursor-not-allowed"
                                                                                                        : order.status.toLowerCase() === 'pending'
                                                                                                            ? "bg-green-500 hover:bg-green-600 cursor-pointer"
                                                                                                            : "bg-green-700/50 cursor-not-allowed"
                                                                                                        } text-white rounded-2xl font-semibold focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 transition-colors flex items-center`}
                                                                                                    disabled={order.status.toLowerCase() !== 'pending'}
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
                                                                                                    onClick={() => handleReject(order)}
                                                                                                    className={`px-6 py-3 ${order.status.toLowerCase() === 'rejected'
                                                                                                        ? "bg-red-700/50 cursor-not-allowed"
                                                                                                        : order.status.toLowerCase() === 'pending'
                                                                                                            ? "bg-red-500 hover:bg-red-600 cursor-pointer"
                                                                                                            : "bg-red-700/50 cursor-not-allowed"
                                                                                                        } text-white rounded-2xl font-semibold focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-opacity-50 transition-colors flex items-center`}
                                                                                                    disabled={order.status.toLowerCase() !== 'pending'}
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
                                                                                                    onClick={() => handleEdit(order)}
                                                                                                    className={`text-white px-4 py-3 rounded-full hover:scale-105 transition-all ${order.status === "rejected"
                                                                                                        ? "bg-green-600/50 cursor-pointer hover:bg-green-500/80"
                                                                                                        : "bg-gray-600/30 cursor-not-allowed"
                                                                                                        }`}
                                                                                                    disabled={order.status !== "rejected"}
                                                                                                    aria-label="Edit payment order"
                                                                                                >
                                                                                                    <Edit className="h-5 w-5" />
                                                                                                </button>
                                                                                            </div>
                                                                                        </div>
                                                                                        <div className="mt-3 pt-3 border-t border-white/10">
                                                                                            <p className="text-gray-300 text-sm">
                                                                                                {order.status.toLowerCase() === 'accepted' ?
                                                                                                    "✅ This payment order has been reviewed and accepted." :
                                                                                                    order.status.toLowerCase() === 'rejected' ?
                                                                                                        "❌ This payment order has been rejected. Please make corrections." :
                                                                                                        "⏳ This payment order is awaiting review and approval."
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
                <PurchaseOrderUpdate
                    po={selectedInvoice}
                    onClose={() => setIsModalOpen(false)}
                    onUpdate={(updatedInvoice) => {
                        const updatedInvoices = allInvoices.map((inv) =>
                            inv.id === updatedInvoice.id ? updatedInvoice : inv
                        );

                        setAllInvoices([...updatedInvoices]);
                        const newFilteredInvoices = updatedInvoices.filter(order =>
                            searchTerm.trim() === "" ||
                            order.buyer_name?.toLowerCase().includes(term) ||
                            order.supplier_name?.toLowerCase().includes(term) ||
                            order.po_number?.toLowerCase().includes(term)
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
                            <h2 className="text-xl font-bold text-white mb-2">Reject Selected Purchase Order</h2>
                            <p className="text-gray-300">
                                Are you sure you want to reject the selected purchase order? This action cannot be undone.
                            </p>
                        </div>
                        <div className="flex justify-center space-x-4">
                            <button
                                onClick={() => setIsRejectModalOpen(false)}
                                className="px-4 cursor-pointer py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={async () => {
                                    try {
                                        await updateInvoiceStatus(invoiceToReject, "rejected");
                                        const updatedInvoices = allInvoices.map(order => {
                                            if (invoiceToReject.includes(order.id)) {
                                                return { ...order, status: "rejected" };
                                            }
                                            return order;
                                        });

                                        setAllInvoices(updatedInvoices);
                                        setFilteredInvoices(updatedInvoices.filter(order =>
                                            searchTerm.trim() === "" ||
                                            order.buyer_name?.toLowerCase().includes(term) ||
                                            order.supplier_name?.toLowerCase().includes(term) ||
                                            order.po_number?.toLowerCase().includes(term)
                                        ));

                                        setSelectedRows({});
                                        setSelectAll(false);
                                        setIsRejectModalOpen(false);
                                    } catch (error) {
                                        console.error("Failed to update purchase order status:", error);
                                    }
                                }}
                                className="px-4 cursor-pointer py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-opacity-50"
                            >
                                Reject
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PurchaseOrderLogs;