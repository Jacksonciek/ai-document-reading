"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Sidebar from "@/components/sidebar";
import { Menu } from 'lucide-react';
import Link from 'next/link';
import { motion, AnimatePresence } from "framer-motion";
import Image from 'next/image';
import logo from "../../../../public/assets/logo.webp";

const PurchaseOrder = () => {
    const [allOrders, setAllOrders] = useState([]);
    const [filteredOrders, setFilteredOrders] = useState([]);
    const [expandedRows, setExpandedRows] = useState({});
    const [currentPage, setCurrentPage] = useState(0); // Changed to 0-based
    const [isAnimating, setIsAnimating] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [totalCount, setTotalCount] = useState(0);
    const [filteredTotalCount, setFilteredTotalCount] = useState(0);
    const [searchTerm, setSearchTerm] = useState("");
    const [isMobile, setIsMobile] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [copied, setCopied] = useState(false);
    const tableRef = useRef(null);
    const rowRefs = useRef([]);
    const tableBodyRef = useRef(null);
    const headerRef = useRef(null);
    const [isScrolled, setIsScrolled] = useState(false);
    const ordersPerPage = 10;
    const API_HOST = process.env.NEXT_PUBLIC_API_HOST;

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

    // Updated fetchPurchaseOrders function to work with 0-based pagination
    const fetchPurchaseOrders = async (page = 0, forSearch = false) => {
        setIsLoading(true);
        setError(null);

        try {
            // If searching, fetch all data for client-side filtering
            // Otherwise use server-side pagination
            const limit = forSearch ? 1000 : ordersPerPage;
            const offset = forSearch ? 0 : page * ordersPerPage;

            const url = `${API_HOST}/api/purchase_orders?limit=${limit}&offset=${offset}&sort_by=updated_at&sort_order=desc`;
            const response = await fetch(url);
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to fetch purchase orders");
            }

            if (result.status_code !== "INV-000") {
                throw new Error(result.message || "API returned an error");
            }

            const ordersData = result.data || [];
            const serverTotalCount = result.total_count || ordersData.length;

            setAllOrders(ordersData);
            setTotalCount(serverTotalCount);

            // Apply client-side search filter
            let filtered = ordersData;
            if (searchTerm.trim()) {
                const term = searchTerm.toLowerCase().trim();
                filtered = ordersData.filter(
                    (order) =>
                        order.buyer_name?.toLowerCase().includes(term) ||
                        order.supplier_name?.toLowerCase().includes(term) ||
                        order.po_number?.toLowerCase().includes(term)
                );
            }

            setFilteredOrders(filtered);

            // Set counts based on whether we're searching or not
            if (forSearch || searchTerm.trim()) {
                setTotalCount(serverTotalCount); // Keep original total for reference
                setFilteredTotalCount(filtered.length); // Use filtered count for pagination
            } else {
                setTotalCount(serverTotalCount);
                setFilteredTotalCount(serverTotalCount);
            }

            return {
                currentPageOrders: filtered,
                totalCount: serverTotalCount
            };
        } catch (err) {
            console.error("Error fetching purchase orders:", err);
            setError(err.message || "Failed to load purchase order data. Please try again.");
            return { currentPageOrders: [], totalCount: 0 };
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

    // Updated useEffect for pagination
    useEffect(() => {
        if (!searchTerm.trim()) {
            // Only fetch new data if not searching (server-side pagination)
            fetchPurchaseOrders(currentPage, false);
        }
        // If searching, data is already available in filteredOrders
    }, [currentPage]);

    // Updated getCurrentPageOrders to handle search vs normal pagination
    const getCurrentPageOrders = () => {
        if (searchTerm.trim()) {
            // Client-side pagination for search results
            const startIndex = currentPage * ordersPerPage;
            const endIndex = startIndex + ordersPerPage;
            return filteredOrders.slice(startIndex, endIndex);
        } else {
            // Server-side pagination - return all fetched orders
            return filteredOrders;
        }
    };

    const currentOrders = getCurrentPageOrders();

    // Updated getTotalPages calculation
    const getTotalPages = () => {
        if (searchTerm.trim()) {
            // Use filtered count for search results
            return Math.ceil(filteredTotalCount / ordersPerPage);
        } else {
            // Use server total count for normal pagination
            return Math.ceil(totalCount / ordersPerPage);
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
            // If searching, the data is already available in filteredOrders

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
            const startItem = filteredTotalCount > 0 ? (currentPage * ordersPerPage) + 1 : 0;
            const endItem = Math.min((currentPage + 1) * ordersPerPage, filteredTotalCount);
            return {
                startItem,
                endItem,
                total: filteredTotalCount,
                isFiltered: true
            };
        } else {
            // Use server data for normal pagination
            const startItem = totalCount > 0 ? (currentPage * ordersPerPage) + 1 : 0;
            const endItem = Math.min((currentPage + 1) * ordersPerPage, totalCount);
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
                        Showing {startItem}-{endItem} of {total} {isFiltered ? 'filtered ' : ''}orders
                    </div>
                )}
            </div>
        );
    };

    useEffect(() => {
        gsap.registerPlugin(ScrollTrigger);
        if (isAnimating) return;
        rowRefs.current = rowRefs.current.slice(0, filteredOrders.length);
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
    }, [filteredOrders, currentPage, isAnimating]);

    const toggleRowDetails = (orderId) => {
        setExpandedRows((prev) => ({
            ...prev,
            [orderId]: !prev[orderId],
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
        if (filteredOrders.length === 0 && searchTerm.trim() !== "") {
            return (
                <div className="text-center py-8 text-white">
                    <p className="text-xl">
                        No purchase orders found matching &quot;{searchTerm}&quot;
                    </p>
                    <p className="text-gray-400 mt-2">
                        Try a different search term or clear your search
                    </p>
                </div>
            );
        }
        return null;
    };

    const calculateTotalTax = (taxArray) => {
        if (!taxArray || !Array.isArray(taxArray) || taxArray.length === 0) return 0;
        return taxArray.reduce((total, tax) => total + (tax.tax_amount || 0), 0);
    };

    const calculateSubtotal = (order) => {
        const totalTax = calculateTotalTax(order.tax);
        return (order.total_amount || 0) - totalTax;
    };

    if (isLoading && !filteredOrders.length) {
        return (
            <div className="w-full flex justify-center items-center min-h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
            </div>
        );
    }

    if (error && !filteredOrders.length) {
        return (
            <div className="w-full text-center py-8 text-red-400">
                <p className="text-xl">Error loading purchase orders</p>
                <p className="text-gray-400 mt-2">{error}</p>
                <button
                    onClick={() => fetchPurchaseOrders(currentPage)}
                    className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div className="relative min-h-screen font-sans pt-24">
            <Sidebar
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
                activePage="purchase-orders"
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
                                        Purchase Orders
                                    </span>
                                </div>
                                <p className="text-white mt-2 font-semibold text-lg">
                                    Create and track purchase orders, manage vendor relationships.
                                </p>
                            </div>
                        </div>
                        {searchTerm.trim() !== "" && (
                            <div className="mb-6 text-white">
                                <p>
                                    {filteredOrders.length}{" "}
                                    {filteredOrders.length === 1 ? "purchase order" : "purchase orders"} found
                                    matching &quot;{searchTerm}&quot;
                                </p>
                            </div>
                        )}
                        {noResultsMessage()}
                        <div className="w-full overflow-hidden">
                            {filteredOrders.length > 0 ? (
                                <div className="w-full relative">
                                    <table className="w-full border-collapse">
                                        <thead ref={headerRef} className="sticky top-20 z-10">
                                            <tr className="bg-gradient-to-r from-blue-900/80 to-indigo-900/80 backdrop-blur-md text-white">
                                                <th className="px-4 py-4 text-center rounded-tl-lg">Billing Address</th>
                                                <th className="px-4 py-4 text-center">Buyer Name</th>
                                                <th className="px-4 py-4 text-center">Supplier Name</th>
                                                <th className="px-4 py-4 text-center hidden md:table-cell">PO Number</th>
                                                <th className="px-4 py-4 text-center hidden md:table-cell">Amount</th>
                                                <th className="px-4 py-4 text-center rounded-tr-lg">Actions</th>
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
                                                {filteredOrders.map((order, index) => {
                                                    const isExpanded = expandedRows[order.id] || false;
                                                    return (
                                                        <tr
                                                            key={order.id}
                                                            ref={(el) => (rowRefs.current[index] = el)}
                                                            className="transition-all duration-300 hover:bg-white/5"
                                                            style={{ opacity: 0 }}
                                                        >
                                                            <td colSpan={6} className="p-0">
                                                                <div
                                                                    className={`bg-white/5 backdrop-blur-sm border border-white/10 rounded-lg shadow-lg mb-4 overflow-hidden transition-all duration-300 ${isExpanded ? "transform scale-[1.02]" : ""
                                                                        }`}
                                                                >
                                                                    <div className="grid md:grid-cols-6 grid-cols-4 items-center p-4">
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
                                                                        <div className="text-center flex justify-center space-x-2">
                                                                            <button
                                                                                onClick={() =>
                                                                                    toggleRowDetails(order.id)
                                                                                }
                                                                                className="px-3 py-2 cursor-pointer bg-blue-700 hover:bg-blue-600 text-white rounded-md transition-colors"
                                                                            >
                                                                                {isExpanded ? "Hide Details" : "Show Details"}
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
                                                                                            {formatCurrencyField(calculateTotalTax(order.tax.tax_amount), order.currency)}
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
                                                                                                        {formatCurrency(order.tax.tax_amount, order.currency)}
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
                                        <p className="text-xl text-white">No purchase orders found</p>
                                    </div>
                                )
                            )}
                        </div>
                        {filteredOrders.length > 0 && totalPages > 0 && (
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
}

export default PurchaseOrder;