"use client";
import { demoFetch, DEMO_API_BASE } from "@/demo/api";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, Layers as LogsIcon, UploadCloud, BookImage, AlertCircle, CheckCircle, Clock, ArrowRight, Menu, Activity, FileChartColumn, XCircle, BarChart3, PieChart, ShoppingCart, Receipt, Wallet, Search, Plus, X, ExternalLink } from "lucide-react"
import Link from "next/link";
import Sidebar from "@/components/sidebar";
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart as RechartsPieChart, Pie, Cell, BarChart, Bar, AreaChart, Area } from 'recharts';
import gsap from 'gsap';
import CompanyFilterPopUp from "@/components/companyFilterPopUp";

export default function Dashboard() {
    const [isScrolled, setIsScrolled] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [isMobile, setIsMobile] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [activeMenu, setActiveMenu] = useState(null);
    const [hoveredCard, setHoveredCard] = useState(null);
    const [dashboardData, setDashboardData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const statsRef = useRef([]);
    const chartsRef = useRef([]);
    const [selectedCompanies, setSelectedCompanies] = useState([]);
    const [isCompanyPopupOpen, setIsCompanyPopupOpen] = useState(false);

    const menuItems = [
        {
            icon: <FileText className="w-5 h-5" />,
            label: 'Documents',
            href: '/documents',
            hasDropdown: true,
            subItems: [
                { label: 'Sales Invoices', href: '/sales-invoice' },
                { label: 'Purchase Invoices', href: '/purchase-invoice' },
                { label: 'Bank Statements', href: '/bank-statement' }
            ]
        },
        {
            icon: <LogsIcon className="w-5 h-5" />,
            label: 'Logs',
            href: '/logs',
            hasDropdown: true,
            subItems: [
                { label: 'Sales Invoice Logs', href: '/sales-invoice-logs' },
                { label: 'Purchase Invoice Logs', href: '/purchase-invoice-logs' },
                { label: 'Bank Statement Logs', href: '/bank-statement-logs' }
            ]
        },
        {
            icon: <UploadCloud className="w-5 h-5" />,
            label: 'Upload Documents',
            href: '/upload-documents'
        },
        {
            icon: <BookImage className="w-5 h-5" />,
            label: 'Export Files',
            href: '/export-files'
        }
    ];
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

    const fetchDashboardData = async (companies = []) => {
        try {
            setLoading(true);
            const apiHost = DEMO_API_BASE;

            // Build URL with company_name parameter
            let url = `${apiHost}/api/dashboard/overview`;
            if (companies.length > 0) {
                const companyNames = companies.map(company => company.company_name).join(',');
                url += `?company_name=${encodeURIComponent(companyNames)}`;
            }

            const response = await demoFetch(url);

            if (response.status !== 200) {
                showDynamicIslandError(response.status, response.statusText);
                throw new Error(`API request failed with status ${response.status}`);
            }

            const data = await response.json();
            setDashboardData(data.data);
            setError(null);
        } catch (err) {
            setError(err.message);
            console.error('Error fetching dashboard data:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboardData();
    }, []);

    // Handle company filter apply
    const handleApplyCompanyFilter = (companies) => {
        setSelectedCompanies(companies);
        fetchDashboardData(companies);
    };

    // Handle company selection change
    const handleCompaniesChange = (companies) => {
        setSelectedCompanies(companies);
    };

    // Clear company selection
    const clearCompanySelection = () => {
        setSelectedCompanies([]);
        fetchDashboardData([]); // Fetch data without filter
    };

    // GSAP animations
    useEffect(() => {
        if (dashboardData && !loading) {
            // Animate stats cards
            gsap.fromTo(statsRef.current,
                { y: 60, opacity: 0, scale: 0.8 },
                {
                    y: 0,
                    opacity: 1,
                    scale: 1,
                    duration: 0.8,
                    stagger: 0.15,
                    ease: "back.out(1.7)",
                    delay: 0.2
                }
            );

            // Animate chart containers
            gsap.fromTo(chartsRef.current,
                { scale: 0.9, opacity: 0, rotateY: 10 },
                {
                    scale: 1,
                    opacity: 1,
                    rotateY: 0,
                    duration: 1,
                    delay: 0.8,
                    stagger: 0.2,
                    ease: "power3.out"
                }
            );

            // Floating animation for cards
            gsap.to(statsRef.current, {
                y: -10,
                duration: 2,
                ease: "power2.inOut",
                stagger: 0.1,
                repeat: -1,
                yoyo: true
            });
        }
    }, [dashboardData, loading]);

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1,
                delayChildren: 0.3
            }
        }
    };

    const itemVariants = {
        hidden: { y: 30, opacity: 0 },
        visible: {
            y: 0,
            opacity: 1,
            transition: {
                type: "spring",
                stiffness: 100,
                damping: 12
            }
        }
    };

    const statCardVariants = {
        hidden: { scale: 0.8, opacity: 0, y: 50 },
        visible: {
            scale: 1,
            opacity: 1,
            y: 0,
            transition: {
                type: "spring",
                stiffness: 120,
                damping: 15
            }
        },
        hover: {
            scale: 1.05,
            y: -10,
            boxShadow: "0 20px 40px rgba(0,0,0,0.15)",
            transition: {
                type: "spring",
                stiffness: 400,
                damping: 17
            }
        }
    };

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

    // Transform API data into stats with proper data from summary
    const getStats = () => {
        if (!dashboardData) return [];

        return [
            {
                id: 1,
                title: "Total Documents",
                value: dashboardData.total_all?.toString() || "0",
                icon: <FileText className="w-6 h-6" />,
                trend: "100%",
                color: "from-blue-500 to-blue-600",
                bgColor: "bg-blue-500/10",
                borderColor: "border-blue-500/20"
            },
            {
                id: 2,
                title: "Total Accepted",
                value: dashboardData.total_accepted?.toString() || "0",
                icon: <CheckCircle className="w-6 h-6" />,
                trend: `${dashboardData.total_accepted ? ((dashboardData.total_accepted / dashboardData.total_all) * 100).toFixed(1) : 0}%`,
                color: "from-emerald-500 to-emerald-600",
                bgColor: "bg-emerald-500/10",
                borderColor: "border-emerald-500/20"
            },
            {
                id: 3,
                title: "Total Pending",
                value: dashboardData.total_pending?.toString() || "0",
                icon: <Clock className="w-6 h-6" />,
                trend: `${dashboardData.total_pending ? ((dashboardData.total_pending / dashboardData.total_all) * 100).toFixed(1) : 0}%`,
                color: "from-amber-500 to-amber-600",
                bgColor: "bg-amber-500/10",
                borderColor: "border-amber-500/20"
            },
            {
                id: 4,
                title: "Total Rejected",
                value: dashboardData.total_rejected?.toString() || "0",
                icon: <XCircle className="w-6 h-6" />,
                trend: `${dashboardData.total_rejected ? ((dashboardData.total_rejected / dashboardData.total_all) * 100).toFixed(1) : 0}%`,
                color: "from-rose-500 to-rose-600",
                bgColor: "bg-rose-500/10",
                borderColor: "border-rose-500/20"
            }
        ];
    };

    // Prepare chart data for by_type
    const getChartData = () => {
        if (!dashboardData?.by_type) return [];

        return Object.entries(dashboardData.by_type).map(([type, data]) => ({
            type: formatDocumentType(type),
            accepted: data.accepted || 0,
            pending: data.pending || 0,
            rejected: data.rejected || 0,
            total: data.total || 0
        }));
    };

    // Format document type for display
    const formatDocumentType = (type) => {
        const typeMap = {
            'BankStatement': 'Bank Statement',
            'PurchaseInvoice': 'Purchase Invoice',
            'SalesInvoice': 'Sales Invoice'
        };
        return typeMap[type] || type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
    };

    // Pie chart data for overall status distribution
    const getPieData = () => {
        if (!dashboardData) return [];

        return [
            { name: 'Accepted', value: dashboardData.total_accepted || 0, color: '#10B981' },
            { name: 'Pending', value: dashboardData.total_pending || 0, color: '#F59E0B' },
            { name: 'Rejected', value: dashboardData.total_rejected || 0, color: '#EF4444' }
        ].filter(item => item.value > 0);
    };

    // Area chart data for trend analysis
    const getTrendData = () => {
        if (!dashboardData?.by_type) return [];

        return Object.entries(dashboardData.by_type).map(([type, data]) => ({
            type: formatDocumentType(type),
            total: data.total || 0,
            accepted: data.accepted || 0,
            pending: data.pending || 0
        }));
    };

    const quickLinks = menuItems.map(item => ({
        icon: item.icon,
        title: item.label,
        description: getQuickLinkDescription(item.label),
        path: item.href
    }));

    function getQuickLinkDescription(label) {
        switch (label) {
            case 'Documents': return ' Access and manage your important business documents with our intuitive interface';
            case 'Logs': return 'View and track activity history across all your business operations';
            case 'Upload Documents': return 'Upload new financial documents for AI processing';
            case 'Export Files': return 'Generate comprehensive Excel reports for specific document types and date ranges';
            default: return '';
        }
    }

    const getStatusColor = (status) => {
        switch (status?.toLowerCase()) {
            case "accepted": return "bg-emerald-500";
            case "pending": return "bg-amber-500";
            case "rejected": return "bg-rose-500";
            default: return "bg-gray-500";
        }
    };

    const formatCurrency = (amount, currency) => {
        if (amount === null || amount === undefined) return "-";
        return currency + " " + amount;
    };

    const formatDate = (dateString) => {
        if (!dateString) return <span className="text-red-500 animate-pulse">empty</span>;
        return new Date(dateString).toLocaleDateString('en-US', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900">
                <motion.div
                    className="flex flex-col items-center"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 260, damping: 20 }}
                >
                    <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                        className="w-16 h-16 border-4 border-white/20 border-t-blue-500 rounded-full mb-4"
                    />
                    <motion.p
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5 }}
                        className="text-white/70 text-lg"
                    >
                        Loading dashboard...
                    </motion.p>
                </motion.div>
            </div>
        );
    }

    return (
        <div className="relative min-h-screen font-sans">
            <DynamicIslandError />
            <Sidebar
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
                activePage="home"
            />
            <div className="mx-4 sm:mx-20">
                <div className="mx-4 sm:mx-6 lg:mx-8">
                    <motion.nav
                        className={`fixed top-4 left-4 right-4 z-40 rounded-3xl transition-all duration-300 ${isScrolled
                            ? "backdrop-blur-md bg-white/10 shadow-lg border border-white/20"
                            : "bg-transparent"
                            }`}
                        initial={{ y: -100 }}
                        animate={{ y: 0 }}
                        transition={{ type: "spring", stiffness: 100, damping: 20 }}
                    >
                        <div className="flex justify-between items-center py-4 px-6 sm:px-24">
                            <div className="flex items-center gap-7">
                                <motion.button
                                    onClick={toggleSidebar}
                                    className="text-white hover:bg-white/20 p-2 cursor-pointer rounded-full transition-colors mr-2"
                                    aria-label="Toggle sidebar"
                                    whileHover={{ scale: 1.1 }}
                                    whileTap={{ scale: 0.95 }}
                                >
                                    <Menu className="w-6 h-6" />
                                </motion.button>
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
                                    <motion.span
                                        className="text-xl sm:text-2xl font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white"
                                        whileHover={{ scale: 1.05 }}
                                    >
                                        AI Document Reading | Jacksonciek
                                    </motion.span>
                                </Link>
                            </div>
                        </div>
                    </motion.nav>
                </div>
                <div className={`flex-1 ${!isMobile ? 'lg:ml-64' : ''} transition-all duration-300`}></div>
                <div className="min-h-screen pt-24 p-4 mt-8 pb-10 gap-16 sm:px-6 lg:px-8">
                    <motion.main
                        className="flex flex-col space-y-8"
                        initial="hidden"
                        animate="visible"
                        variants={containerVariants}
                    >
                        <div className="flex flex-row justify-between">

                            <motion.div variants={itemVariants} className="mb-4">
                                <motion.h1
                                    className="text-3xl md:text-4xl font-bold"
                                    initial={{ opacity: 0, x: -50 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ duration: 0.8, ease: "easeOut" }}
                                >
                                    <span className="font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white">
                                        Welcome to AI Document Reading
                                    </span>
                                </motion.h1>
                                <motion.p
                                    className="text-white/70 mt-2 text-lg"
                                    initial={{ opacity: 0, x: -30 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
                                >
                                    Your intelligent document management system
                                </motion.p>
                                {error && (
                                    <motion.div
                                        className="mt-4 p-4 bg-red-500/20 border border-red-500/40 rounded-lg text-red-300"
                                        initial={{ opacity: 0, y: -10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                    >
                                        <div className="flex items-center">
                                            <AlertCircle className="w-5 h-5 mr-2" />
                                            Error: {error}
                                        </div>
                                    </motion.div>
                                )}
                            </motion.div>
                            <motion.div
                                variants={itemVariants}
                                className="relative flex w-full md:flex-1 md:max-w-md mb-4"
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

                        {/* Enhanced Stats Cards */}
                        <motion.div
                            variants={itemVariants}
                            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8"
                        >
                            {getStats().map((stat, index) => (
                                <motion.div
                                    key={stat.id}
                                    ref={el => statsRef.current[index] = el}
                                    className={`backdrop-blur-md ${stat.bgColor} rounded-2xl border ${stat.borderColor} relative overflow-hidden group cursor-pointer`}
                                    variants={statCardVariants}
                                    whileHover="hover"
                                    onHoverStart={() => setHoveredCard(index)}
                                    onHoverEnd={() => setHoveredCard(null)}
                                >
                                    <div className="p-6 relative z-10">
                                        <div className="flex justify-between items-start">
                                            <div className="flex-1">
                                                <p className="text-white/70 text-sm font-medium uppercase tracking-wide">{stat.title}</p>
                                                <motion.h3
                                                    className="text-3xl font-bold text-white mt-2"
                                                    initial={{ scale: 0 }}
                                                    animate={{ scale: 1 }}
                                                    transition={{ delay: index * 0.1 + 0.5, type: "spring", stiffness: 200 }}
                                                >
                                                    {stat.value}
                                                </motion.h3>
                                            </div>
                                            <motion.div
                                                className={`p-3 rounded-xl bg-gradient-to-br ${stat.color} text-white shadow-lg`}
                                                whileHover={{ rotate: 360, scale: 1.1 }}
                                                transition={{ duration: 0.3 }}
                                            >
                                                {stat.icon}
                                            </motion.div>
                                        </div>
                                        <div className="mt-4 flex items-center text-sm">
                                            <motion.span
                                                className="text-white/90 font-medium"
                                                initial={{ opacity: 0 }}
                                                animate={{ opacity: 1 }}
                                                transition={{ delay: index * 0.1 + 0.8 }}
                                            >
                                                {stat.trend} of total
                                            </motion.span>
                                        </div>
                                    </div>
                                    <AnimatePresence>
                                        {hoveredCard === index && (
                                            <motion.div
                                                className="absolute inset-0 bg-gradient-to-r from-white/5 to-transparent rounded-2xl"
                                                initial={{ scale: 0, opacity: 0 }}
                                                animate={{ scale: 1, opacity: 1 }}
                                                exit={{ scale: 0, opacity: 0 }}
                                                transition={{ duration: 0.3 }}
                                            />
                                        )}
                                    </AnimatePresence>
                                    {/* Animated background gradient */}
                                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 transform -skew-x-12 -translate-x-full group-hover:translate-x-full"
                                        style={{ animationDuration: '0.8s' }} />
                                </motion.div>
                            ))}
                        </motion.div>

                        {/* Enhanced Charts Section */}
                        <motion.div
                            variants={itemVariants}
                            className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8 mt-12 "
                        >
                            {/* Enhanced Bar Chart */}
                            <motion.div
                                ref={el => chartsRef.current[0] = el}
                                className="backdrop-blur-md bg-white/10 rounded-2xl border border-white/20 p-6 group hover:bg-white/15 transition-all duration-300"
                                whileHover={{ scale: 1.02 }}
                                transition={{ type: "spring", stiffness: 300 }}
                            >
                                <div className="flex items-center justify-between mb-6">
                                    <h3 className="text-xl font-semibold text-white flex items-center">
                                        <div>
                                            <BarChart3 className="w-6 h-6 mr-2 text-blue-400" />
                                        </div>
                                        Documents by Type
                                    </h3>
                                </div>
                                <div className="h-80">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={getChartData()} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                                            <XAxis
                                                dataKey="type"
                                                stroke="rgba(255,255,255,0.7)"
                                                fontSize={12}
                                                angle={-45}
                                                textAnchor="end"
                                                height={80}
                                            />
                                            <YAxis stroke="rgba(255,255,255,0.7)" fontSize={12} />
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: 'rgba(0,0,0,0.9)',
                                                    border: '1px solid rgba(255,255,255,0.2)',
                                                    borderRadius: '12px',
                                                    backdropFilter: 'blur(10px)'
                                                }}
                                                labelStyle={{ color: '#fff' }}
                                                itemStyle={{ color: '#fff' }}
                                            />
                                            <Bar dataKey="accepted" fill="#10B981" name="Accepted" radius={[4, 4, 0, 0]} />
                                            <Bar dataKey="pending" fill="#F59E0B" name="Pending" radius={[4, 4, 0, 0]} />
                                            <Bar dataKey="rejected" fill="#EF4444" name="Rejected" radius={[4, 4, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </motion.div>

                            {/* Enhanced Pie Chart */}
                            <motion.div
                                ref={el => chartsRef.current[1] = el}
                                className="backdrop-blur-md bg-white/10 rounded-2xl border border-white/20 p-6 group hover:bg-white/15 transition-all duration-300"
                                whileHover={{ scale: 1.02 }}
                                transition={{ type: "spring", stiffness: 300 }}
                            >
                                <div className="flex items-center justify-between mb-6">
                                    <h3 className="text-xl font-semibold text-white flex items-center">
                                        <div>
                                            <PieChart className="w-6 h-6 mr-2 text-purple-400" />
                                        </div>
                                        Status Distribution
                                    </h3>
                                </div>
                                <div className="h-80">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <RechartsPieChart>
                                            <Pie
                                                data={getPieData()}
                                                cx="50%"
                                                cy="50%"
                                                labelLine={false}
                                                label={({ name, percent }) => percent > 0 ? `${name} ${(percent * 100).toFixed(0)}%` : ''}
                                                outerRadius={90}
                                                fill="#8884d8"
                                                dataKey="value"
                                                paddingAngle={2}
                                            >
                                                {getPieData().map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                contentStyle={{
                                                    backgroundColor: 'rgba(0,0,0,0.9)',
                                                    border: '1px solid rgba(255,255,255,0.2)',
                                                    borderRadius: '12px',
                                                    backdropFilter: 'blur(10px)'
                                                }}
                                                labelStyle={{ color: '#fff' }}
                                                itemStyle={{ color: '#fff' }}
                                            />
                                        </RechartsPieChart>
                                    </ResponsiveContainer>
                                </div>
                            </motion.div>
                        </motion.div>

                        {/* Enhanced Area Chart */}
                        <motion.div
                            variants={itemVariants}
                            className="backdrop-blur-md bg-white/10 rounded-2xl border border-white/20 p-6 mb-8 group hover:bg-white/15 transition-all duration-300"
                            ref={el => chartsRef.current[2] = el}
                            whileHover={{ scale: 1.01 }}
                            transition={{ type: "spring", stiffness: 300 }}
                        >
                            <div className="flex items-center justify-between mb-6">
                                <h3 className="text-xl font-semibold text-white flex items-center">
                                    <div>
                                        <Activity className="w-6 h-6 mr-2 text-green-400" />
                                    </div>
                                    Document Trends
                                </h3>
                            </div>
                            <div className="h-80">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={getTrendData()} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                                        <XAxis
                                            dataKey="type"
                                            stroke="rgba(255,255,255,0.7)"
                                            fontSize={12}
                                        />
                                        <YAxis stroke="rgba(255,255,255,0.7)" fontSize={12} />
                                        <Tooltip
                                            contentStyle={{
                                                backgroundColor: 'rgba(0,0,0,0.9)',
                                                border: '1px solid rgba(255,255,255,0.2)',
                                                borderRadius: '12px',
                                                backdropFilter: 'blur(10px)'
                                            }}
                                            labelStyle={{ color: '#fff' }}
                                            itemStyle={{ color: '#fff' }}
                                        />
                                        <defs>
                                            <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.6} />
                                                <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.1} />
                                            </linearGradient>
                                            <linearGradient id="colorAccepted" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#10B981" stopOpacity={0.6} />
                                                <stop offset="95%" stopColor="#10B981" stopOpacity={0.1} />
                                            </linearGradient>
                                        </defs>
                                        <Area
                                            type="monotone"
                                            dataKey="total"
                                            stroke="#4F46E5"
                                            fillOpacity={1}
                                            fill="url(#colorTotal)"
                                            strokeWidth={3}
                                            name="Total Documents"
                                        />
                                        <Area
                                            type="monotone"
                                            dataKey="accepted"
                                            stroke="#10B981"
                                            fillOpacity={1}
                                            fill="url(#colorAccepted)"
                                            strokeWidth={2}
                                            name="Accepted Documents"
                                        />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </motion.div>

                        {/* Enhanced Quick Links */}
                        <motion.div variants={itemVariants} className="mb-8">
                            <h2 className="text-2xl font-semibold text-white mb-6 flex items-center">
                                <div>
                                    <ArrowRight className="w-6 h-6 mr-2 text-blue-400" />
                                </div>
                                Quick Actions
                            </h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                {quickLinks.map((link, index) => (
                                    <motion.div
                                        key={index}
                                        variants={itemVariants}
                                        whileHover={{
                                            scale: 1.05,
                                            y: -10,
                                            boxShadow: "0 20px 40px rgba(0,0,0,0.2)"
                                        }}
                                        whileTap={{ scale: 0.95 }}
                                        transition={{ type: "spring", stiffness: 300, damping: 20 }}
                                        className="h-full flex" // Added flex here
                                    >
                                        <Link href={link.path} className="block h-full w-full">
                                            <div className="h-full flex flex-col backdrop-blur-md bg-white/10 hover:bg-white/20 rounded-2xl border border-white/20 p-6 transition-all duration-300 group relative overflow-hidden">
                                                <div className="flex flex-col flex-1"> {/* Added flex-1 here */}
                                                    <div className="flex items-start justify-between relative z-10 flex-1"> {/* Added flex-1 here */}
                                                        <div className="flex-1">
                                                            <div className="flex items-center mb-3">
                                                                <motion.div
                                                                    className="p-3 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 text-white mr-4"
                                                                    whileHover={{ rotate: 360 }}
                                                                    transition={{ duration: 0.5 }}
                                                                >
                                                                    {link.icon}
                                                                </motion.div>
                                                                <h3 className="text-lg font-semibold text-white group-hover:text-blue-300 transition-colors">
                                                                    {link.title}
                                                                </h3>
                                                            </div>
                                                            <p className="text-white/70 text-sm leading-relaxed">
                                                                {link.description}
                                                            </p>
                                                        </div>
                                                        <motion.div
                                                            className="ml-4 text-white/50 group-hover:text-white transition-colors"
                                                            animate={{ x: [0, 5, 0] }}
                                                            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                                                        >
                                                            <ArrowRight className="w-5 h-5" />
                                                        </motion.div>
                                                    </div>
                                                </div>
                                                {/* Animated background gradient */}
                                                <motion.div
                                                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                                                    animate={{
                                                        x: ['-100%', '100%'],
                                                    }}
                                                    transition={{
                                                        duration: 2,
                                                        repeat: Infinity,
                                                        ease: "linear"
                                                    }}
                                                />
                                            </div>
                                        </Link>
                                    </motion.div>
                                ))}
                            </div>
                        </motion.div>

                        <motion.div
                            variants={itemVariants}
                            className="mt-4 backdrop-blur-lg bg-white/10 rounded-xl border border-white/20 p-6"
                        >
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl font-semibold text-white">Recent Document Logs</h2>
                                <Link href="/logs">
                                    <div className="flex items-center text-sm text-white/70 hover:text-white transition-colors cursor-pointer">
                                        <span>View all</span>
                                        <ArrowRight className="w-4 h-4 ml-1" />
                                    </div>
                                </Link>
                            </div>

                            <div className="overflow-x-auto custom-scroll">
                                <table className="min-w-full">
                                    <thead>
                                        <tr className="border-b border-white/10">
                                            <th className="px-4 py-3 text-left text-xs font-medium text-white/70 uppercase tracking-wider">Document</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-white/70 uppercase tracking-wider">Type</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-white/70 uppercase tracking-wider">Date</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-white/70 uppercase tracking-wider">Client/Vendor</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-white/70 uppercase tracking-wider">Amount</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-white/70 uppercase tracking-wider">Status</th>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-white/70 uppercase tracking-wider">Due Date</th>
                                            <th className="px-4 py-3 text-right text-xs font-medium text-white/70 uppercase tracking-wider">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/10">
                                        {dashboardData?.five_latest_updates && dashboardData.five_latest_updates.length > 0 ? (
                                            dashboardData.five_latest_updates.map((doc, index) => {
                                                const getDocumentIcon = (type) => {
                                                    switch (type) {
                                                        case 'SalesInvoice':
                                                            return <Receipt className="h-4 w-4 text-blue-400" />;
                                                        case 'PurchaseInvoice':
                                                            return <ShoppingCart className="h-4 w-4 text-green-400" />;
                                                        case 'BankStatement':
                                                            return <Wallet className="h-4 w-4 text-amber-400" />;
                                                        default:
                                                            return <FileChartColumn className="h-4 w-4 text-white" />;
                                                    }
                                                };

                                                const getTypeColor = (type) => {
                                                    switch (type) {
                                                        case 'SalesInvoice':
                                                            return 'bg-green-500/20 text-green-300 border border-green-500/30';
                                                        case 'PurchaseInvoice':
                                                            return 'bg-blue-500/20 text-blue-300 border border-blue-500/30';
                                                        case 'BankStatement':
                                                            return 'bg-purple-500/20 text-purple-300 border border-purple-500/30';
                                                        default:
                                                            return 'bg-gray-500/20 text-gray-300 border border-gray-500/30';
                                                    }
                                                };

                                                const getClientOrVendor = (doc) => {
                                                    const name = doc.client_name?.name || doc.firm_name?.name;
                                                    if (name) return name;
                                                    if (doc.account_holder && doc.account_holder !== "None") {
                                                        return doc.account_holder;
                                                    }
                                                    return <span className="text-red-500 animate-pulse">empty</span>;
                                                };

                                                const getAmount = (doc) => {
                                                    if (doc.total_invoice) {
                                                        return formatCurrency(doc.total_invoice, doc.currency);
                                                    } else if (doc.closing_balance) {
                                                        return formatCurrency(doc.closing_balance, doc.currency);
                                                    }
                                                    return <span className="text-red-500 animate-pulse">empty</span>;
                                                };

                                                const getDocumentNumber = (doc) => {
                                                    return doc.invoice_number || `${doc.document_type} - ${doc.id?.slice(0, 8)}`;
                                                };

                                                const getMainDate = (doc) => {
                                                    return doc.invoice_date || doc.statement_period_end || doc.created_at;
                                                };

                                                return (
                                                    <motion.tr
                                                        key={doc.id}
                                                        initial={{ opacity: 0, y: 20 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        transition={{ delay: index * 0.1 + 0.2 }}
                                                        className="hover:bg-white/5 transition-all duration-200 group"
                                                    >
                                                        <td className="px-4 py-4 whitespace-nowrap">
                                                            <div className="flex items-center">
                                                                <div className="flex-shrink-0 h-10 w-10 flex items-center justify-center rounded-lg bg-white/10 group-hover:bg-white/15 transition-colors">
                                                                    {getDocumentIcon(doc.document_type)}
                                                                </div>
                                                                <div className="ml-4">
                                                                    <div className="text-sm font-semibold text-white group-hover:text-white/90">
                                                                        {getDocumentNumber(doc)}
                                                                    </div>
                                                                    <div className="text-xs text-white/50">
                                                                        Updated: {formatDate(doc.updated_at)}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>

                                                        <td className="px-4 py-4 whitespace-nowrap">
                                                            <span className={`px-3 py-1 text-xs font-medium rounded-full ${getTypeColor(doc.document_type)}`}>
                                                                {doc.document_type.replace(/([A-Z])/g, ' $1').trim()}
                                                            </span>
                                                        </td>

                                                        <td className="px-4 py-4 whitespace-nowrap text-sm text-white/70">
                                                            {formatDate(getMainDate(doc))}
                                                        </td>

                                                        <td className="px-4 py-4 whitespace-nowrap">
                                                            <div className="text-sm font-medium text-white">
                                                                {getClientOrVendor(doc)}
                                                            </div>
                                                            {doc.account_type && (
                                                                <div className="text-xs text-white/50">
                                                                    {doc.account_type} Account
                                                                </div>
                                                            )}
                                                        </td>

                                                        <td className="px-4 py-4 whitespace-nowrap">
                                                            <div className="text-sm font-bold text-white">
                                                                {getAmount(doc)}
                                                            </div>
                                                            {doc.document_type === 'BankStatement' && (
                                                                <div className="text-xs text-white/50">
                                                                    Balance
                                                                </div>
                                                            )}
                                                        </td>

                                                        <td className="px-4 py-4 whitespace-nowrap">
                                                            <span className={`px-3 py-1 text-xs font-semibold rounded-full ${getStatusColor(doc.status)}`}>
                                                                {doc.status?.charAt(0).toUpperCase() + doc.status?.slice(1)}
                                                            </span>
                                                        </td>

                                                        <td className="px-4 py-4 whitespace-nowrap text-sm text-white/70">
                                                            {doc.due_date ? formatDate(doc.due_date) : (
                                                                doc.document_type === 'BankStatement' ?
                                                                    `${formatDate(doc.statement_period_start)} - ${formatDate(doc.statement_period_end)}` :
                                                                    <span className="text-red-500 animate-pulse">empty</span>
                                                            )}
                                                        </td>

                                                        <td className="px-4 py-4 whitespace-nowrap text-right">
                                                            <div className="flex items-center justify-end space-x-2">
                                                                <button
                                                                    className="p-2 rounded-lg hover:bg-white/10 transition-all duration-200 group/btn"
                                                                    onClick={() => window.open(doc.cloud_url, '_blank')}
                                                                    title="View Document"
                                                                >
                                                                    <ExternalLink className="h-4 w-4 text-white/70 group-hover/btn:text-white" />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </motion.tr>
                                                );
                                            })
                                        ) : (
                                            <tr>
                                                <td colSpan={8} className="px-4 py-12 text-center">
                                                    <div className="flex flex-col items-center space-y-3">
                                                        <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
                                                            <FileChartColumn className="h-6 w-6 text-white/40" />
                                                        </div>
                                                        <div className="text-white/60 font-medium">No recent documents found</div>
                                                        <div className="text-white/40 text-sm">Documents will appear here once you start uploading them</div>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </motion.div>
                    </motion.main>
                </div>
            </div>
            <style jsx global>{`
                .custom-scroll::-webkit-scrollbar {
                  width: 6px;
                  height: 6px;
                }
                .custom-scroll::-webkit-scrollbar-track {
                  background: rgba(255, 255, 255, 0.1);
                  border-radius: 10px;
                }
                .custom-scroll::-webkit-scrollbar-thumb {
                  background: rgba(255, 255, 255, 0.3);
                  border-radius: 10px;
                }
                .custom-scroll::-webkit-scrollbar-thumb:hover {
                  background: rgba(255, 255, 255, 0.5);
                }
                .custom-scroll {
                  scrollbar-width: thin;
                  scrollbar-color: rgba(255, 255, 255, 0.3) rgba(255, 255, 255, 0.1);
                }
                  `}</style>
            <CompanyFilterPopUp
                isOpen={isCompanyPopupOpen}
                onClose={() => setIsCompanyPopupOpen(false)}
                selectedCompanies={selectedCompanies}
                onCompaniesChange={handleCompaniesChange}
                onApplyFilter={handleApplyCompanyFilter}
                maxSelections={null} // unlimited selections
            />
        </div>
    );
}