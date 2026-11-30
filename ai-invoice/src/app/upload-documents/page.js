"use client";
import { demoFetch, DEMO_API_BASE } from "@/demo/api";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    UploadCloud,
    X,
    FileText,
    File,
    AlertCircle,
    CheckCircle,
    Loader2,
    FileArchive,
    FileBadge,
    Menu,
    ArrowLeft,
    Trash2,
    Activity,
    Bell,
    FileImage,
    LogsIcon,
    ShoppingCart,
    Receipt,
    DollarSign,
    Wallet,
    Plus,
    Search
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/sidebar";
import CompanyPopup from '@/components/companyPopUp';
import TrackUploadsTable from '@/components/trackUploadsTable';

export default function UploadInvoice() {
    const router = useRouter();
    const [isScrolled, setIsScrolled] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [uploadedFiles, setUploadedFiles] = useState([]);
    const [uploadStatus, setUploadStatus] = useState("idle");
    const [uploadProgress, setUploadProgress] = useState(0);
    const [errorMessage, setErrorMessage] = useState("");
    const [processedDocuments, setProcessedDocuments] = useState([]);
    const fileInputRef = useRef(null);
    const dropZoneRef = useRef(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [companies, setCompanies] = useState([]);
    const [selectedCompany, setSelectedCompany] = useState(null);
    const [isSearchFocused, setIsSearchFocused] = useState(false);
    const [isLoadingCompanies, setIsLoadingCompanies] = useState(false);
    const searchTimeoutRef = useRef(null);
    const searchRef = useRef(null);
    const [isCompanyPopupOpen, setIsCompanyPopupOpen] = useState(false);
    const [selectedCompanies, setSelectedCompanies] = useState([]);
    const [documentType, setDocumentType] = useState("document");

    useEffect(() => {
        if (selectedCompanies.length > 0) {
            setSelectedCompany(selectedCompanies[0]);
        } else {
            setSelectedCompany(null);
        }
    }, [selectedCompanies]);

    const cardItems = () => [
        {
            icon: Receipt,
            iconBg: "bg-blue-500/20",
            iconColor: "text-blue-400",
            title: "Sales Invoices",
            description: "Manage your sales invoices, generate reports, and track revenue.",
            href: "/sales-invoice-logs",
            buttonText: "View Sales Invoice Logs",
        },
        {
            icon: ShoppingCart,
            iconBg: "bg-green-500/20",
            iconColor: "text-green-400",
            title: "Purchase Invoices",
            description: "Generate and manage payment receipts, track customer payments, and maintain financial records.",
            href: "/purchase-invoice-logs",
            buttonText: "View Purchase Invoice Logs",
        },
        {
            icon: Wallet,
            iconBg: "bg-amber-500/20",
            iconColor: "text-amber-400",
            title: "Bank Statements",
            description: "Create and track purchase orders, manage vendor relationships.",
            href: "/bank-statement-logs",
            buttonText: "View Bank Statement Logs",
        }
    ];

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1
            }
        }
    };

    const itemVariants = {
        hidden: { y: 20, opacity: 0 },
        visible: {
            y: 0,
            opacity: 1,
            transition: {
                type: "spring",
                stiffness: 100,
                damping: 15
            }
        }
    };

    const dropZoneVariants = {
        idle: {
            border: "2px dashed rgba(255, 255, 255, 0.2)",
            backgroundColor: "rgba(255, 255, 255, 0.05)"
        },
        dragging: {
            border: "2px dashed rgba(70, 101, 237, 0.7)",
            backgroundColor: "rgba(70, 101, 237, 0.1)",
            scale: 1.02
        }
    };

    const uploadButtonVariants = {
        idle: { scale: 1 },
        hover: { scale: 1.05 },
        tap: { scale: 0.95 }
    };

    const fileItemVariants = {
        hidden: { opacity: 0, y: 10 },
        visible: {
            opacity: 1,
            y: 0,
            transition: {
                type: "spring",
                stiffness: 100,
                damping: 15
            }
        },
        remove: {
            opacity: 0,
            x: -50,
            transition: {
                type: "spring",
                stiffness: 100,
                damping: 15
            }
        }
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

    useEffect(() => {
        const dropZone = dropZoneRef.current;
        if (!dropZone) return;

        const handleDrop = (e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);

            if (!selectedCompany) {
                setErrorMessage("Please select a company first");
                setTimeout(() => setErrorMessage(""), 3000);
                return;
            }

            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                handleFiles(e.dataTransfer.files);
            }
        };

        const handleDragOver = (e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
        };

        const handleDragEnter = (e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
        };

        const handleDragLeave = (e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
        };



        dropZone.addEventListener("dragover", handleDragOver);
        dropZone.addEventListener("dragenter", handleDragEnter);
        dropZone.addEventListener("dragleave", handleDragLeave);
        dropZone.addEventListener("drop", handleDrop);

        return () => {
            dropZone.removeEventListener("dragover", handleDragOver);
            dropZone.removeEventListener("dragenter", handleDragEnter);
            dropZone.removeEventListener("dragleave", handleDragLeave);
            dropZone.removeEventListener("drop", handleDrop);
        };
    }, [selectedCompany]);

    const toggleSidebar = () => {
        setIsSidebarOpen(!isSidebarOpen);
    };

    const handleFileButtonClick = () => {
        fileInputRef.current.click();
    };

    const handleFiles = (files) => {
        const newFiles = Array.from(files).filter(file => {
            const fileType = file.type.toLowerCase();
            const fileName = file.name.toLowerCase();

            const supportedTypes = [
                "application/pdf",
                "application/zip",
                "application/x-zip-compressed",
                "image/jpeg",
                "image/jpg",
                "image/png"
            ];

            const supportedExtensions = [".pdf", ".zip", ".jpg", ".jpeg", ".png"];

            return supportedTypes.includes(fileType) ||
                supportedExtensions.some(ext => fileName.endsWith(ext));
        });

        if (newFiles.length === 0) {
            setErrorMessage("Only PDF, ZIP, JPG, JPEG, and PNG files are allowed");
            setTimeout(() => setErrorMessage(""), 3000);
            return;
        }

        const fileObjects = newFiles.map(file => ({
            file,
            id: `${file.name}-${Date.now()}`,
            name: file.name,
            size: formatFileSize(file.size),
            type: getFileType(file),
            progress: 0,
            status: "pending"
        }));

        setUploadedFiles(prev => [...prev, ...fileObjects]);
    };

    const getFileType = (file) => {
        const fileType = file.type.toLowerCase();
        const fileName = file.name.toLowerCase();

        if (fileType.includes("pdf") || fileName.endsWith(".pdf")) {
            return "pdf";
        } else if (fileType.includes("zip") || fileName.endsWith(".zip")) {
            return "zip";
        } else if (fileType.includes("image") ||
            fileName.endsWith(".jpg") ||
            fileName.endsWith(".jpeg") ||
            fileName.endsWith(".png")) {
            return "image";
        }
        return "unknown";
    };

    const handleFileChange = (e) => {
        if (!selectedCompany) {
            setErrorMessage("Please select a company first");
            setTimeout(() => setErrorMessage(""), 3000);
            return;
        }

        if (e.target.files && e.target.files.length > 0) {
            handleFiles(e.target.files);
        }
    };

    const formatFileSize = (bytes) => {
        if (bytes < 1024) return bytes + " B";
        else if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
        else return (bytes / 1048576).toFixed(1) + " MB";
    };

    const removeFile = (id) => {
        setUploadedFiles(prev => prev.filter(file => file.id !== id));
    };

    const [errorNotification, setErrorNotification] = useState(null);

    const showDynamicIslandError = (statusCode, statusText = '', customMessage = '') => {
        const errorMessages = {
            400: 'Bad Request - Invalid file parameters',
            401: 'Unauthorized - Authentication required',
            403: 'Forbidden - Access denied',
            404: 'Not Found - Upload endpoint not found',
            408: 'Request Timeout - Upload took too long',
            413: 'Files too large - Please reduce file size',
            415: 'Unsupported file format - Only PDF, ZIP, JPG, JPEG, PNG allowed',
            429: 'Too Many Requests - Rate limit exceeded',
            500: 'Internal Server Error - Server processing failed',
            502: 'Bad Gateway - Server connection failed',
            503: 'Service Unavailable - Server temporarily down',
            504: 'Gateway Timeout - Server timeout during processing'
        };

        const errorDetail = customMessage || errorMessages[statusCode] || statusText || 'Unknown Error';

        const notification = {
            id: Date.now(),
            status: `Error ${statusCode}`,
            detail: errorDetail,
            timestamp: new Date().toLocaleTimeString()
        };

        setErrorNotification(notification);

        setTimeout(() => {
            setErrorNotification(null);
        }, 6000);
    };

    useEffect(() => {
        if (searchQuery.trim() === "") {
            setCompanies([]);
            return;
        }

        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
        }

        searchTimeoutRef.current = setTimeout(async () => {
            try {
                setIsLoadingCompanies(true);
                const apiHost = DEMO_API_BASE;
                const response = await demoFetch(
                );
                const data = await response.json();
                setCompanies(data.data || []);
            } catch (error) {
                console.error("Error fetching companies:", error);
                setCompanies([]);
            } finally {
                setIsLoadingCompanies(false);
            }
        }, 500);

        return () => {
            if (searchTimeoutRef.current) {
                clearTimeout(searchTimeoutRef.current);
            }
        };
    }, [searchQuery]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (searchRef.current && !searchRef.current.contains(event.target)) {
                setIsSearchFocused(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    const showGeneralError = (message) => {
        const notification = {
            id: Date.now(),
            status: 'Upload Error',
            detail: message,
            timestamp: new Date().toLocaleTimeString()
        };

        setErrorNotification(notification);

        setTimeout(() => {
            setErrorNotification(null);
        }, 6000);
    };

    const handleUpload = async () => {
        if (uploadedFiles.length === 0) {
            showGeneralError("Please add files to upload");
            return;
        }
        if (!selectedCompany) {
            showGeneralError("Please select a company before uploading documents");
            return;
        }

        if (uploadedFiles.length === 0) {
            showGeneralError("Please add files to upload");
            return;
        }
        setUploadStatus("uploading");
        setUploadProgress(0);

        try {
            const formData = new FormData();
            uploadedFiles.forEach(fileObj => {
                formData.append("file", fileObj.file);
            });

            formData.append("company_name", selectedCompany.company_name);
            const apiHost = DEMO_API_BASE;
            const apiEndpoint = `${apiHost}/api/upload${documentType === 'bank-reconciliation' ? '/transactions' : ''}`;
            console.log("Uploading to API:", apiEndpoint);

            const xhr = new XMLHttpRequest();

            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable) {
                    const uploadPercent = Math.round((event.loaded / event.total) * 50);
                    setUploadProgress(uploadPercent);
                }
            };

            const uploadPromise = new Promise((resolve, reject) => {
                xhr.open("POST", apiEndpoint, true);

                xhr.timeout = 120000;
                xhr.ontimeout = () => {
                    showDynamicIslandError(408, 'Request Timeout', 'Upload timed out. Please try again with smaller files.');
                    reject(new Error("Request timed out. Please try again."));
                };

                xhr.upload.onload = () => {
                    setUploadProgress(50);
                    const processingInterval = setInterval(() => {
                        setUploadProgress(prev => {
                            const newProgress = prev + 2;
                            if (newProgress >= 98) {
                                clearInterval(processingInterval);
                                return 98;
                            }
                            return newProgress;
                        });
                    }, 500);

                    xhr.processingInterval = processingInterval;
                };

                xhr.onload = () => {
                    if (xhr.processingInterval) {
                        clearInterval(xhr.processingInterval);
                    }

                    if (xhr.status >= 200 && xhr.status < 300) {
                        try {
                            const result = JSON.parse(xhr.responseText);
                            setUploadProgress(100);
                            resolve(result);
                        } catch (error) {
                            console.error("Error parsing response:", error);
                            showGeneralError("Invalid response format from server");
                            reject(new Error("Invalid response format from server"));
                        }
                    } else {
                        if (xhr.status === 413) {
                            showDynamicIslandError(413, 'Payload Too Large', 'Files too large. Please reduce file size and try again.');
                        } else if (xhr.status === 415) {
                            showDynamicIslandError(415, 'Unsupported Media Type', 'Unsupported file format. Only PDF, ZIP, JPG, JPEG, and PNG files are allowed.');
                        } else if (xhr.status >= 500) {
                            showDynamicIslandError(xhr.status, xhr.statusText, 'Server error. Please try again later.');
                        } else {
                            showDynamicIslandError(xhr.status, xhr.statusText);
                        }
                        reject(new Error(`Upload failed with status: ${xhr.status}`));
                    }
                };

                xhr.onerror = () => {
                    if (xhr.processingInterval) {
                        clearInterval(xhr.processingInterval);
                    }
                    showGeneralError("Network error occurred. Please check your connection.");
                    reject(new Error("Network error occurred. Please check your connection."));
                };

                xhr.onabort = () => {
                    if (xhr.processingInterval) {
                        clearInterval(xhr.processingInterval);
                    }
                    showGeneralError("Upload was cancelled");
                    reject(new Error("Upload was aborted"));
                };
                xhr.send(formData);
            });

            const result = await uploadPromise;
            console.log("Upload successful:", result);

            if (result.documents && Array.isArray(result.documents)) {
                setProcessedDocuments(result.documents);
                console.log("Processed documents:", result.documents);
            }

            setUploadProgress(100);
            setTimeout(() => {
                setUploadStatus("success");
            }, 300);

        } catch (error) {
            console.error("Upload error:", error);
            setUploadStatus("error");

            if (!navigator.onLine) {
                showGeneralError("Network error. Please check your internet connection.");
            } else if (!error.message.includes('status:')) {
                showGeneralError(error.message || "An error occurred during upload");
            }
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
                <div className="bg-black/90 backdrop-blur-xl rounded-full px-6 py-3 shadow-2xl border border-white/10 max-w-sm">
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
                                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                                />
                            </svg>
                        </div>

                        <div className="text-white flex-1 min-w-0">
                            <div className="font-semibold text-sm truncate">
                                {errorNotification.status}
                            </div>
                            <div className="text-xs text-gray-300 opacity-90 leading-tight">
                                {errorNotification.detail}
                            </div>
                        </div>

                        <button
                            onClick={() => setErrorNotification(null)}
                            className="ml-2 text-gray-400 hover:text-white transition-colors flex-shrink-0"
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

    const resetUpload = () => {
        setUploadedFiles([]);
        setUploadStatus("idle");
        setUploadProgress(0);
        setErrorMessage("");
        setProcessedDocuments([]);
    };

    const getFileIcon = (type) => {
        switch (type) {
            case "pdf":
                return <FileBadge className="w-6 h-6 text-rose-400" />;
            case "zip":
                return <FileArchive className="w-6 h-6 text-amber-400" />;
            case "image":
                return <FileImage className="w-6 h-6 text-emerald-400" />;
            default:
                return <File className="w-6 h-6 text-blue-400" />;
        }
    };

    const documentTypeMap = {
        "INV": { route: "/invoices", name: "Sales Invoice" },
        "PMT": { route: "/payments", name: "Payment Receipt" },
        "BNK": { route: "/bank-statements", name: "Cash & Bank Statement" },
        "PURC": { route: "/purchase-orders", name: "Purchase Order" }
    };

    const openCloudUrlInNewTab = (cloudUrl) => {
        if (!cloudUrl) return;

        window.open(cloudUrl, '_blank', 'noopener,noreferrer');
    };

    return (
        <div className="relative min-h-screen font-sans">
            <DynamicIslandError />
            <Sidebar
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
                activePage="upload-invoice"
            />
            <div className="mx-4 sm:mx-20">
                <div className="mx-4 sm:mx-6 lg:mx-8">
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
                        </div>
                    </motion.nav>
                </div>
                <div className={`flex-1 ${!isMobile ? 'lg:ml-64' : ''} transition-all duration-300`}></div>
                <div className="min-h-screen pt-32 p-4 pb-10 gap-16 sm:px-6 lg:px-8">
                    <motion.main
                        className="flex flex-col space-y-8"
                        initial="hidden"
                        animate="visible"
                        variants={containerVariants}
                    >
                        {/* Versi Dokumen */}
                        <div className="flex flex-col md:flex-row justify-between items-start gap-4 md:gap-8">
                            <motion.div variants={itemVariants} className="flex-shrink-0">
                                <h1 className="text-3xl font-bold">
                                    <span className="font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white">
                                        {documentType === "document" ? "Documents" : "Payment Synchronization"}
                                    </span>
                                </h1>
                                <p className="text-white/70 mt-2">
                                    {documentType === "document"
                                        ? "Upload your financial documents for AI processing"
                                        : "Upload your financial documents in excel format for AI processing"
                                    }
                                </p>
                            </motion.div>

                            {/* Switch untuk Document/Bank Reconciliation */}
                            <div className="flex items-center justify-center lg:justify-end">
                                <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-full p-1 w-full sm:w-auto">
                                    <div className="flex w-full sm:w-auto">
                                        <button
                                            onClick={() => setDocumentType("document")}
                                            className={`flex-1 cursor-pointer sm:flex-none px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all duration-300 ${documentType === "document"
                                                ? "bg-green-500 text-white shadow-lg"
                                                : "text-gray-300 hover:text-white hover:bg-white/10"
                                                }`}
                                        >
                                            Document
                                        </button>
                                        <button
                                            onClick={() => setDocumentType("bank-reconciliation")}
                                            className={`flex-1 cursor-pointer sm:flex-none px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all duration-300 ${documentType === "bank-reconciliation"
                                                ? "bg-blue-500 text-white shadow-lg"
                                                : "text-gray-300 hover:text-white hover:bg-white/10"
                                                }`}
                                        >
                                            Bank Reconciliation
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        {documentType === "document" ? (
                            <motion.div variants={itemVariants} className="backdrop-blur-lg bg-white/10 rounded-xl border border-white/20 p-6">
                                <div className="flex flex-col items-center justify-center mb-6">
                                    <div className="text-center">
                                        <h2 className="text-xl font-semibold text-white">Document Upload</h2>
                                        <p className="text-white/70 mt-2">
                                            Accepted formats: PDF, ZIP, JPG, JPEG, and PNG files
                                        </p>
                                    </div>
                                    <motion.div
                                        variants={itemVariants}
                                        className="relative flex w-full md:flex-1 md:max-w-md mt-4"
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
                                                                    onClick={() => setSelectedCompanies([])}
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
                                {uploadStatus !== "success" && (
                                    <motion.div
                                        ref={dropZoneRef}
                                        className={`border-2 border-dashed rounded-xl p-8 text-center ${selectedCompany
                                            ? "border-white/20 cursor-pointer hover:border-[#4665ED]/70"
                                            : "border-gray-500/50 cursor-not-allowed"
                                            }`}
                                        variants={dropZoneVariants}
                                        animate={isDragging && selectedCompany ? "dragging" : "idle"}
                                        onClick={selectedCompany ? handleFileButtonClick : null}
                                    >
                                        <input
                                            type="file"
                                            ref={fileInputRef}
                                            className="hidden"
                                            accept=".pdf,.zip,.jpg,.jpeg,.png"
                                            multiple
                                            onChange={handleFileChange}
                                            disabled={!selectedCompany}
                                        />
                                        <motion.div
                                            className="flex flex-col items-center justify-center gap-4"
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 0.2 }}
                                        >
                                            <motion.div
                                                className={`p-4 rounded-full ${selectedCompany ? "bg-white/10 hover:bg-white/15" : "bg-gray-500/20"
                                                    }`}
                                                whileHover={selectedCompany ? { scale: 1.1, backgroundColor: "rgba(255, 255, 255, 0.15)" } : {}}
                                            >
                                                <UploadCloud className={`w-12 h-12 ${selectedCompany ? "text-[#1c7aff]" : "text-gray-500"
                                                    }`} />
                                            </motion.div>
                                            <div>
                                                <h3 className={`text-xl font-medium mb-2 ${selectedCompany ? "text-white" : "text-gray-500"
                                                    }`}>
                                                    {isDragging ? "Drop files here" : "Drag & Drop files here"}
                                                </h3>
                                                <p className={`mb-4 ${selectedCompany ? "text-white/60" : "text-gray-500/60"
                                                    }`}>
                                                    or click to browse your files
                                                </p>
                                                <span className={`text-sm ${selectedCompany ? "text-white/50" : "text-gray-500/50"
                                                    }`}>
                                                    Only PDF, ZIP, JPG, JPEG, and PNG files are supported
                                                </span>
                                                {!selectedCompany && (
                                                    <p className="text-rose-400/80 text-sm mt-2">
                                                        Please select a company first
                                                    </p>
                                                )}
                                            </div>
                                        </motion.div>
                                    </motion.div>
                                )}
                                <AnimatePresence>
                                    {errorMessage && (
                                        <motion.div
                                            className="mt-4 p-4 bg-rose-500/20 border border-rose-500/30 rounded-lg flex items-center gap-2 text-rose-300"
                                            initial={{ opacity: 0, y: -10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0 }}
                                        >
                                            <AlertCircle className="w-5 h-5" />
                                            <span>{errorMessage}</span>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                                {uploadedFiles.length > 0 && uploadStatus !== "success" && (
                                    <motion.div
                                        className="mt-8"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.3 }}
                                    >
                                        <div className="flex justify-between items-center mb-4">
                                            <h3 className="text-lg font-medium text-white">
                                                Files to Upload ({uploadedFiles.length})
                                            </h3>
                                            <button
                                                onClick={() => setUploadedFiles([])}
                                                className="text-white/60 cursor-pointer hover:text-white flex items-center gap-1 text-sm"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                                <span>Clear All</span>
                                            </button>
                                        </div>
                                        <div className="space-y-3">
                                            <AnimatePresence>
                                                {uploadedFiles.map((file) => (
                                                    <motion.div
                                                        key={file.id}
                                                        className="p-4 rounded-lg backdrop-blur-sm hover:scale-102 transition-ease-in-out duration-200 bg-white/5 border border-white/10 flex items-center justify-between"
                                                        variants={fileItemVariants}
                                                        initial="hidden"
                                                        animate="visible"
                                                        exit="remove"
                                                        layout
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <div className="p-2 rounded-lg bg-white/10">
                                                                {getFileIcon(file.type)}
                                                            </div>
                                                            <div>
                                                                <h4 className="text-white font-medium text-sm">{file.name}</h4>
                                                                <span className="text-white/60 text-xs">{file.size}</span>
                                                            </div>
                                                        </div>
                                                        <motion.button
                                                            whileHover={{ scale: 1.1 }}
                                                            whileTap={{ scale: 0.9 }}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                removeFile(file.id);
                                                            }}
                                                            className="p-1 cursor-pointer rounded-full hover:bg-white/10"
                                                        >
                                                            <X className="w-4 h-4 text-white/70" />
                                                        </motion.button>
                                                    </motion.div>
                                                ))}
                                            </AnimatePresence>
                                        </div>
                                    </motion.div>
                                )}
                                {uploadStatus === "uploading" && (
                                    <motion.div
                                        className="mt-6"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                    >
                                        <div className="flex justify-between items-center mb-2 text-sm">
                                            <span className="text-white/70">
                                                {uploadProgress < 50
                                                    ? "Uploading files..."
                                                    : uploadProgress < 100
                                                        ? "AI processing documents..."
                                                        : "Finalizing..."}
                                            </span>
                                            <span className="text-white">{uploadProgress}%</span>
                                        </div>
                                        <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                                            <motion.div
                                                className="h-full bg-gradient-to-r from-blue-500 to-indigo-600"
                                                initial={{ width: "0%" }}
                                                animate={{ width: `${uploadProgress}%` }}
                                                transition={{
                                                    type: "spring",
                                                    stiffness: 100,
                                                    damping: 20,
                                                    duration: 0.5
                                                }}
                                            />
                                        </div>
                                        <div className="mt-2 text-xs text-white/50 text-center">
                                            {uploadProgress < 50
                                                ? "Please wait while we upload your files..."
                                                : uploadProgress < 100
                                                    ? "Our AI is analyzing your documents..."
                                                    : "Almost done..."}
                                        </div>
                                    </motion.div>
                                )}
                                {uploadStatus === "success" && (
                                    <motion.div
                                        className="flex flex-col items-center justify-center py-8"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.3 }}
                                    >
                                        <motion.div
                                            className="p-4 rounded-full bg-emerald-500/20 mb-4"
                                            initial={{ scale: 0 }}
                                            animate={{ scale: 1 }}
                                            transition={{ type: "spring", stiffness: 200, damping: 15 }}
                                        >
                                            <CheckCircle className="w-16 h-16 text-emerald-400" />
                                        </motion.div>
                                        <h3 className="text-xl font-semibold text-white mb-2">
                                            Upload Complete
                                        </h3>
                                        <p className="text-white/70 text-center max-w-md mb-6">
                                            Your {uploadedFiles.length} {uploadedFiles.length === 1 ? "file has" : "files have"} been successfully uploaded and processed.
                                        </p>

                                        {/* Show processed document types */}
                                        {processedDocuments.length > 0 ? (
                                            <motion.div
                                                className="w-full max-w-md mb-6 space-y-3"
                                                initial={{ opacity: 0, y: 20 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: 0.5 }}
                                            >
                                                <h4 className="text-white font-medium text-center mb-2">Processed Documents</h4>
                                                <div className="space-y-2">
                                                    {processedDocuments.map((doc, index) => (
                                                        <motion.button
                                                            key={doc.id || index}
                                                            onClick={() => openCloudUrlInNewTab(doc.cloud_url)}
                                                            className="w-full p-4 rounded-lg bg-white/10 cursor-pointer hover:bg-white/20 transition-colors border border-white/20 flex items-center justify-between gap-3"
                                                            whileHover={{ scale: 1.02 }}
                                                            whileTap={{ scale: 0.98 }}
                                                        >
                                                            <div className="flex items-center gap-3">
                                                                <div className="p-2 rounded-full bg-blue-500/20">
                                                                    {doc.class_type === "SalesInvoice" && <Receipt className="w-5 h-5 text-blue-400" />}
                                                                    {doc.class_type === "PurchaseInvoice" && <ShoppingCart className="w-5 h-5 text-green-400" />}
                                                                    {doc.class_type === "BankStatement" && <Wallet className="w-5 h-5 text-amber-400" />}
                                                                </div>
                                                                <div className="text-left">
                                                                    <div className="text-white font-medium">
                                                                        {documentTypeMap[doc.class_type]?.name || "Document"}
                                                                    </div>
                                                                    <div className="text-white/60 text-sm">
                                                                        {doc.invoice_number || (doc.id && doc.id.substring(0, 8))}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="text-right">
                                                                <span className="text-xs text-white/40">Type</span>
                                                                <div className="text-white/60">
                                                                    {doc.class_type}
                                                                </div>
                                                            </div>
                                                        </motion.button>
                                                    ))}
                                                </div>
                                            </motion.div>
                                        ) : (
                                            <motion.div
                                                className="w-full max-w-md mb-6"
                                                initial={{ opacity: 0, y: 20 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: 0.5 }}
                                            >
                                                <div className="p-4 bg-white/10 rounded-lg text-white/70 text-center">
                                                    No documents were processed. Please try again or contact support.
                                                </div>
                                            </motion.div>
                                        )}

                                        <div className="flex flex-wrap justify-center gap-4">
                                            <motion.button
                                                variants={uploadButtonVariants}
                                                whileHover="hover"
                                                whileTap="tap"
                                                onClick={resetUpload}
                                                className="px-6 py-3 rounded-lg cursor-pointer bg-white/10 hover:bg-white/20 text-white transition-colors flex items-center gap-2"
                                            >
                                                <UploadCloud className="w-5 h-5" />
                                                <span>Upload More</span>
                                            </motion.button>
                                            <Link href="/logs">
                                                <motion.button
                                                    variants={uploadButtonVariants}
                                                    whileHover="hover"
                                                    whileTap="tap"
                                                    className="px-6 py-3 cursor-pointer rounded-lg bg-gradient-to-r from-[#4665ED] to-blue-500 text-white flex items-center gap-2"
                                                >
                                                    <LogsIcon className="w-5 h-5" />
                                                    <span>Go to Logs</span>
                                                </motion.button>
                                            </Link>
                                        </div>
                                    </motion.div>
                                )}
                                {uploadedFiles.length > 0 && uploadStatus === "idle" && (
                                    <motion.div
                                        className="mt-6 flex justify-center"
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.4 }}
                                    >
                                        <motion.button
                                            onClick={selectedCompany ? handleUpload : null}
                                            variants={selectedCompany ? uploadButtonVariants : {}}
                                            className={`px-8 py-3 rounded-lg text-white font-medium flex items-center gap-2 ${selectedCompany
                                                ? "bg-gradient-to-r from-[#4665ED] to-blue-500 cursor-pointer hover:opacity-90"
                                                : "bg-gray-500/50 cursor-not-allowed"
                                                }`}
                                            disabled={!selectedCompany}
                                            whileHover={selectedCompany ? { scale: 1.05 } : {}}
                                            whileTap={selectedCompany ? { scale: 0.95 } : {}}
                                        >
                                            <UploadCloud className="w-5 h-5" />
                                            <span>
                                                {selectedCompany
                                                    ? `Upload ${uploadedFiles.length} ${uploadedFiles.length === 1 ? "File" : "Files"}`
                                                    : "Select a company to upload"
                                                }
                                            </span>
                                        </motion.button>
                                    </motion.div>
                                )}
                            </motion.div>
                        ) : (
                            <motion.div
                                variants={itemVariants}
                                className="backdrop-blur-lg bg-white/10 rounded-xl border border-white/20 p-6"
                            >
                                <div className="text-center mb-6">
                                    <h2 className="text-xl font-semibold text-white">
                                        Document Upload
                                    </h2>
                                    <p className="text-white/70 mt-2">
                                        Accepted formats: Excel files
                                    </p>
                                </div>
                                <motion.div
                                    variants={itemVariants}
                                    className="relative flex w-full md:flex-1 md:max-w-md mt-4"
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
                                                                onClick={() => setSelectedCompanies([])}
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
                                {uploadStatus !== "success" && (
                                    <motion.div
                                        ref={dropZoneRef}
                                        className={`border-2 border-dashed rounded-xl p-8 text-center ${selectedCompany ? 'border-white/20 cursor-pointer hover:border-[#4665ED]/70' : 'border-gray-500/50 cursor-not-allowed'}`}
                                        variants={dropZoneVariants}
                                        animate={isDragging && selectedCompany ? "dragging" : "idle"}
                                        onClick={selectedCompany ? handleFileButtonClick : null}
                                    >
                                        <input
                                            type="file"
                                            ref={fileInputRef}
                                            className="hidden"
                                            accept=".xlsx,.xls"
                                            multiple
                                            onChange={handleFileChange}
                                            disabled={!selectedCompany}
                                        />
                                        <motion.div
                                            className="flex flex-col items-center justify-center gap-4"
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 0.2 }}
                                        >
                                            <motion.div
                                                className="p-4 rounded-full bg-white/10"
                                                whileHover={{
                                                    scale: 1.1,
                                                    backgroundColor: "rgba(255, 255, 255, 0.15)",
                                                }}
                                            >
                                                <UploadCloud className="w-12 h-12 text-[#1c7aff]" />
                                            </motion.div>
                                            <div>
                                                <h3 className="text-xl font-medium text-white mb-2">
                                                    {isDragging
                                                        ? "Drop files here"
                                                        : "Drag & Drop files here"}
                                                </h3>
                                                <p className="text-white/60 mb-4">
                                                    or click to browse your files
                                                </p>
                                                <span className="text-sm text-white/50">
                                                    Only Excel files are supported
                                                </span>
                                            </div>
                                        </motion.div>
                                    </motion.div>
                                )}
                                <AnimatePresence>
                                    {errorMessage && (
                                        <motion.div
                                            className="mt-4 p-4 bg-rose-500/20 border border-rose-500/30 rounded-lg flex items-center gap-2 text-rose-300"
                                            initial={{ opacity: 0, y: -10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0 }}
                                        >
                                            <AlertCircle className="w-5 h-5" />
                                            <span>{errorMessage}</span>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                                {uploadedFiles.length > 0 && uploadStatus !== "success" && (
                                    <motion.div
                                        className="mt-8"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.3 }}
                                    >
                                        <div className="flex justify-between items-center mb-4">
                                            <h3 className="text-lg font-medium text-white">
                                                Files to Upload ({uploadedFiles.length})
                                            </h3>
                                            <button
                                                onClick={() => setUploadedFiles([])}
                                                className="text-white/60 cursor-pointer hover:text-white flex items-center gap-1 text-sm"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                                <span>Clear All</span>
                                            </button>
                                        </div>
                                        <div className="space-y-3">
                                            <AnimatePresence>
                                                {uploadedFiles.map((file) => (
                                                    <motion.div
                                                        key={file.id}
                                                        className="p-4 rounded-lg backdrop-blur-sm hover:scale-102 transition-ease-in-out duration-200 bg-white/5 border border-white/10 flex items-center justify-between"
                                                        variants={fileItemVariants}
                                                        initial="hidden"
                                                        animate="visible"
                                                        exit="remove"
                                                        layout
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <div className="p-2 rounded-lg bg-white/10">
                                                                {getFileIcon(file.type)}
                                                            </div>
                                                            <div>
                                                                <h4 className="text-white font-medium text-sm">
                                                                    {file.name}
                                                                </h4>
                                                                <span className="text-white/60 text-xs">
                                                                    {file.size}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <motion.button
                                                            whileHover={{ scale: 1.1 }}
                                                            whileTap={{ scale: 0.9 }}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                removeFile(file.id);
                                                            }}
                                                            className="p-1 cursor-pointer rounded-full hover:bg-white/10"
                                                        >
                                                            <X className="w-4 h-4 text-white/70" />
                                                        </motion.button>
                                                    </motion.div>
                                                ))}
                                            </AnimatePresence>
                                        </div>
                                    </motion.div>
                                )}
                                {uploadStatus === "uploading" && (
                                    <motion.div
                                        className="mt-6"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                    >
                                        <div className="flex justify-between items-center mb-2 text-sm">
                                            <span className="text-white/70">
                                                {uploadProgress < 50
                                                    ? "Uploading files..."
                                                    : uploadProgress < 100
                                                        ? "AI processing documents..."
                                                        : "Finalizing..."}
                                            </span>
                                            <span className="text-white">{uploadProgress}%</span>
                                        </div>
                                        <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                                            <motion.div
                                                className="h-full bg-gradient-to-r from-blue-500 to-indigo-600"
                                                initial={{ width: "0%" }}
                                                animate={{ width: `${uploadProgress}%` }}
                                                transition={{
                                                    type: "spring",
                                                    stiffness: 100,
                                                    damping: 20,
                                                    duration: 0.5,
                                                }}
                                            />
                                        </div>
                                        <div className="mt-2 text-xs text-white/50 text-center">
                                            {uploadProgress < 50
                                                ? "Please wait while we upload your files..."
                                                : uploadProgress < 100
                                                    ? "Our AI is analyzing your documents..."
                                                    : "Almost done..."}
                                        </div>
                                    </motion.div>
                                )}
                                {uploadStatus === "success" && (
                                    <motion.div
                                        className="flex flex-col items-center justify-center py-8"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.3 }}
                                    >
                                        <motion.div
                                            className="p-4 rounded-full bg-emerald-500/20 mb-4"
                                            initial={{ scale: 0 }}
                                            animate={{ scale: 1 }}
                                            transition={{ type: "spring", stiffness: 200, damping: 15 }}
                                        >
                                            <CheckCircle className="w-16 h-16 text-emerald-400" />
                                        </motion.div>
                                        <h3 className="text-xl font-semibold text-white mb-2">
                                            Upload Complete
                                        </h3>
                                        <p className="text-white/70 text-center max-w-md mb-6">
                                            Your {uploadedFiles.length}{" "}
                                            {uploadedFiles.length === 1 ? "file has" : "files have"}{" "}
                                            been successfully uploaded and processed.
                                        </p>

                                        {/* Show processed document types */}
                                        {processedDocuments.length > 0 ? (
                                            <motion.div
                                                className="w-full max-w-md mb-6 space-y-3"
                                                initial={{ opacity: 0, y: 20 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: 0.5 }}
                                            >
                                                <h4 className="text-white font-medium text-center mb-2">
                                                    Processed Documents
                                                </h4>
                                                <div className="space-y-2">
                                                    {processedDocuments.map((doc, index) => (
                                                        <motion.button
                                                            key={doc.id || index}
                                                            onClick={() => openCloudUrlInNewTab(doc.cloud_url)}
                                                            className="w-full p-4 rounded-lg bg-white/10 cursor-pointer hover:bg-white/20 transition-colors border border-white/20 flex items-center justify-between gap-3"
                                                            whileHover={{ scale: 1.02 }}
                                                            whileTap={{ scale: 0.98 }}
                                                        >
                                                            <div className="flex items-center gap-3">
                                                                <div className="p-2 rounded-full bg-blue-500/20">
                                                                    {doc.class_type === "SalesInvoice" && (
                                                                        <Receipt className="w-5 h-5 text-blue-400" />
                                                                    )}
                                                                    {doc.class_type === "PurchaseInvoice" && (
                                                                        <ShoppingCart className="w-5 h-5 text-green-400" />
                                                                    )}
                                                                    {doc.class_type === "BankStatement" && (
                                                                        <Wallet className="w-5 h-5 text-amber-400" />
                                                                    )}
                                                                </div>
                                                                <div className="text-left">
                                                                    <div className="text-white font-medium">
                                                                        {documentTypeMap[doc.class_type]?.name ||
                                                                            "Document"}
                                                                    </div>
                                                                    <div className="text-white/60 text-sm">
                                                                        {doc.invoice_number ||
                                                                            (doc.id && doc.id.substring(0, 8))}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="text-right">
                                                                <span className="text-xs text-white/40">
                                                                    Type
                                                                </span>
                                                                <div className="text-white/60">
                                                                    {doc.class_type}
                                                                </div>
                                                            </div>
                                                        </motion.button>
                                                    ))}
                                                </div>
                                            </motion.div>
                                        ) : (
                                            <motion.div
                                                className="w-full max-w-md mb-6"
                                                initial={{ opacity: 0, y: 20 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: 0.5 }}
                                            >
                                                {/* <div className="p-4 bg-white/10 rounded-lg text-white/70 text-center">
                        No documents were processed. Please try again or contact
                        support.
                      </div> */}
                                            </motion.div>
                                        )}

                                        <div className="flex flex-wrap justify-center gap-4">
                                            <motion.button
                                                variants={uploadButtonVariants}
                                                whileHover="hover"
                                                whileTap="tap"
                                                onClick={resetUpload}
                                                className="px-6 py-3 rounded-lg cursor-pointer bg-white/10 hover:bg-white/20 text-white transition-colors flex items-center gap-2"
                                            >
                                                <UploadCloud className="w-5 h-5" />
                                                <span>Upload More</span>
                                            </motion.button>
                                            {/* <Link href="/logs">
                      <motion.button
                        variants={uploadButtonVariants}
                        whileHover="hover"
                        whileTap="tap"
                        className="px-6 py-3 cursor-pointer rounded-lg bg-gradient-to-r from-[#4665ED] to-blue-500 text-white flex items-center gap-2"
                      >
                        <LogsIcon className="w-5 h-5" />
                        <span>Go to Logs</span>
                      </motion.button>
                    </Link> */}
                                        </div>
                                    </motion.div>
                                )}
                                {uploadedFiles.length > 0 && uploadStatus === "idle" && (
                                    <motion.div
                                        className="mt-6 flex justify-center"
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.4 }}
                                    >
                                        <motion.button
                                            onClick={selectedCompany ? handleUpload : null}
                                            variants={selectedCompany ? uploadButtonVariants : {}}
                                            whileHover="hover"
                                            whileTap="tap"
                                            className={`px-8 py-3 rounded-lg text-white font-medium flex items-center gap-2 ${selectedCompany ? 'cursor-pointer bg-gradient-to-r from-[#4665ED] to-blue-500' : 'bg-gray-500/50 cursor-not-allowed'}`}
                                            disabled={!selectedCompany}
                                        >
                                            <UploadCloud className="w-5 h-5" />
                                            <span>
                                                {selectedCompany ? `Upload ${uploadedFiles.length} ${uploadedFiles.length === 1 ? 'File' : 'Files'}` : 'Select a company to upload'}
                                            </span>
                                        </motion.button>
                                    </motion.div>
                                )}
                            </motion.div>
                        )}
                        <motion.div
                            variants={itemVariants}
                            className="backdrop-blur-lg bg-white/10 rounded-xl border border-white/20 p-6"
                        >
                            <h2 className="text-xl font-semibold text-white mb-4">
                                Upload Instructions
                            </h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-4">
                                    <div className="flex gap-3">
                                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white font-medium">
                                            1
                                        </div>
                                        <div>
                                            <h3 className="text-white text-lg font-medium">Select or drag files</h3>
                                            <p className="text-white/70 text-md mt-1">
                                                Choose PDF or ZIP files containing your invoice documents
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex gap-3">
                                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white font-medium">
                                            2
                                        </div>
                                        <div>
                                            <h3 className="text-white text-lg font-medium">Review your files</h3>
                                            <p className="text-white/70 text-md mt-1">
                                                Confirm the files are correct and click upload
                                            </p>
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <div className="flex gap-3">
                                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white font-medium">
                                            3
                                        </div>
                                        <div>
                                            <h3 className="text-white text-lg font-medium">AI Processing</h3>
                                            <p className="text-white/70 text-md mt-1">
                                                Our AI will analyze and categorize your documents automatically
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex gap-3">
                                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white font-medium">
                                            4
                                        </div>
                                        <div>
                                            <h3 className="text-white text-lg font-medium">View results</h3>
                                            <p className="text-white/70 text-md mt-1">
                                                Access your processed documents in their respective categories by viewing the type of uploaded documents
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>

                    </motion.main>
                    <TrackUploadsTable />
                </div>
            </div>
            <CompanyPopup
                isOpen={isCompanyPopupOpen}
                onClose={() => setIsCompanyPopupOpen(false)}
                selectedCompanies={selectedCompanies}
                onCompaniesChange={setSelectedCompanies}
                maxSelections={1}
            />
        </div>
    );
}