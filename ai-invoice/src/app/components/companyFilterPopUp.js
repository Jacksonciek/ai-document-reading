"use client";
import { demoFetch, DEMO_API_BASE } from "@/demo/api";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    Search,
    X,
    Plus,
    Check,
    Loader2,
    Building2,
    MapPin,
    XCircle,
    CheckSquare,
    Square,
    Users,
    Filter
} from "lucide-react";
import Link from "next/link";

const CompanyFilterPopUp = ({
    isOpen,
    onClose,
    selectedCompanies = [],
    onCompaniesChange,
    onApplyFilter,
    maxSelections = null // null means unlimited
}) => {
    const [searchQuery, setSearchQuery] = useState("");
    const [companies, setCompanies] = useState([]);
    const [isLoadingCompanies, setIsLoadingCompanies] = useState(false);
    const [error, setError] = useState("");
    const [updateSuccess, setUpdateSuccess] = useState(false);
    const searchTimeoutRef = useRef(null);
    const searchInputRef = useRef(null);

    // Focus search input when popup opens
    useEffect(() => {
        if (isOpen && searchInputRef.current) {
            setTimeout(() => {
                searchInputRef.current?.focus();
            }, 100);
        }
    }, [isOpen]);

    // Load all companies when popup opens or clear search when closes
    useEffect(() => {
        if (isOpen) {
            fetchCompanies();
        } else {
            setSearchQuery("");
            setCompanies([]);
            setError("");
            setUpdateSuccess(false);
        }
    }, [isOpen]);

    // Fetch companies function
    const fetchCompanies = async (searchTerm = "") => {
        try {
            setIsLoadingCompanies(true);
            setError("");
            const apiHost = DEMO_API_BASE;
            
            // Build URL with or without search parameter
            let url = `${apiHost}/api/company?limit=50&offset=0&sort_by=updated_at&sort_order=desc`;
            if (searchTerm.trim()) {
                url += `&search=${encodeURIComponent(searchTerm)}`;
            }
            
            const response = await demoFetch(url);

            if (!response.ok) {
                throw new Error('Failed to fetch companies');
            }

            const data = await response.json();
            setCompanies(data.data || []);
        } catch (error) {
            console.error("Error fetching companies:", error);
            setError("Failed to load companies. Please try again.");
            setCompanies([]);
        } finally {
            setIsLoadingCompanies(false);
        }
    };

    // Search companies with debounce
    useEffect(() => {
        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
        }

        searchTimeoutRef.current = setTimeout(() => {
            fetchCompanies(searchQuery);
        }, 500);

        return () => {
            if (searchTimeoutRef.current) {
                clearTimeout(searchTimeoutRef.current);
            }
        };
    }, [searchQuery]);

    // Handle company selection
    const handleCompanySelect = (company) => {
        const isSelected = selectedCompanies.some(selected => selected.id === company.id);

        if (isSelected) {
            // Remove company from selection
            const updatedSelection = selectedCompanies.filter(selected => selected.id !== company.id);
            onCompaniesChange(updatedSelection);
        } else {
            // Add company to selection
            if (maxSelections && selectedCompanies.length >= maxSelections) {
                setError(`You can only select up to ${maxSelections} companies`);
                setTimeout(() => setError(""), 3000);
                return;
            }

            const updatedSelection = [...selectedCompanies, company];
            onCompaniesChange(updatedSelection);
            setUpdateSuccess(true);
            setTimeout(() => setUpdateSuccess(false), 2000);
        }
    };

    // Select all companies
    const handleSelectAll = () => {
        if (companies.length === 0) return;
        
        const unselectedCompanies = companies.filter(company => 
            !selectedCompanies.some(selected => selected.id === company.id)
        );
        
        if (unselectedCompanies.length > 0) {
            // Check if adding all would exceed max selections
            if (maxSelections && selectedCompanies.length + unselectedCompanies.length > maxSelections) {
                setError(`You can only select up to ${maxSelections} companies`);
                setTimeout(() => setError(""), 3000);
                return;
            }
            
            // Select all unselected companies
            const updatedSelection = [...selectedCompanies, ...unselectedCompanies];
            onCompaniesChange(updatedSelection);
            setUpdateSuccess(true);
            setTimeout(() => setUpdateSuccess(false), 2000);
        } else {
            // Deselect all currently loaded companies
            const updatedSelection = selectedCompanies.filter(selected => 
                !companies.some(company => company.id === selected.id)
            );
            onCompaniesChange(updatedSelection);
        }
    };

    // Remove selected company
    const removeSelectedCompany = (companyId) => {
        const updatedSelection = selectedCompanies.filter(company => company.id !== companyId);
        onCompaniesChange(updatedSelection);
    };

    // Clear all selections
    const clearAllSelections = () => {
        onCompaniesChange([]);
    };

    // Handle apply filter
    const handleApplyFilter = () => {
        onApplyFilter(selectedCompanies);
        onClose();
    };

    // Handle backdrop click
    const handleBackdropClick = (e) => {
        if (e.target === e.currentTarget) {
            onClose();
        }
    };

    // Handle escape key
    useEffect(() => {
        const handleEscape = (e) => {
            if (e.key === 'Escape' && isOpen) {
                onClose();
            }
        };

        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [isOpen, onClose]);

    // Check if all loaded companies are selected
    const allLoadedSelected = companies.length > 0 && companies.every(company => 
        selectedCompanies.some(selected => selected.id === company.id)
    );

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={handleBackdropClick}
                >
                    {/* Enhanced Backdrop */}
                    <div className="absolute inset-0 bg-gradient-to-br from-black/60 via-black/50 to-black/40 backdrop-blur-md" />

                    {/* Enhanced Popup Container */}
                    <motion.div
                        className="relative w-full max-w-5xl h-[95vh] sm:h-[90vh] bg-gradient-to-br from-white/15 to-white/5 backdrop-blur-2xl rounded-2xl sm:rounded-3xl border border-white/25 shadow-2xl overflow-hidden flex flex-col"
                        initial={{ opacity: 0, scale: 0.9, y: 30 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 30 }}
                        transition={{ duration: 0.3, ease: "easeOut" }}
                    >
                        {/* Enhanced Header */}
                        <div className="relative p-4 sm:p-6 border-b border-white/20 bg-gradient-to-r from-blue-500/10 to-purple-500/10 flex-shrink-0">
                            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 to-purple-500/5" />
                            <div className="relative flex items-center justify-between">
                                <div className="flex items-center gap-3 sm:gap-4">
                                    <div className="p-2 sm:p-3 bg-blue-500/20 rounded-xl sm:rounded-2xl">
                                        <Filter className="w-5 h-5 sm:w-6 sm:h-6 text-blue-300" />
                                    </div>
                                    <div>
                                        <h2 className="text-lg sm:text-2xl font-bold text-white">Filter by Companies</h2>
                                        <p className="text-white/70 mt-1 text-sm sm:text-base hidden sm:block">
                                            Select companies to filter your dashboard data
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={onClose}
                                    className="p-2 sm:p-3 rounded-full cursor-pointer bg-white/10 hover:bg-white/20 transition-all duration-200 hover:scale-110"
                                >
                                    <X className="w-5 h-5 sm:w-6 sm:h-6 text-white/70" />
                                </button>
                            </div>
                        </div>

                        {/* Enhanced Search Section */}
                        <div className="p-4 sm:p-6 border-b border-white/20 bg-white/5 flex-shrink-0">
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 sm:pl-4 flex items-center pointer-events-none">
                                    <Search className="h-4 w-4 sm:h-5 sm:w-5 text-white/50" />
                                </div>
                                <input
                                    ref={searchInputRef}
                                    type="text"
                                    className="block w-full pl-10 sm:pl-12 pr-12 sm:pr-16 py-3 sm:py-4 border border-white/30 bg-white/10 rounded-xl sm:rounded-2xl text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all duration-200 text-sm sm:text-base"
                                    placeholder="Search companies by name, address, or industry..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                                <div className="absolute inset-y-0 right-0 flex items-center pr-3 sm:pr-4">
                                    <Link
                                        href="/create-company"
                                        className="p-1.5 sm:p-2 rounded-full bg-blue-500/20 hover:bg-blue-500/30 transition-all duration-200 hover:scale-110"
                                        title="Create new company"
                                    >
                                        <Plus className="h-4 w-4 sm:h-5 sm:w-5 text-blue-300" />
                                    </Link>
                                </div>
                            </div>

                            {/* Select All Button */}
                            <div className="mt-4 flex items-center justify-between">
                                <button
                                    onClick={handleSelectAll}
                                    disabled={companies.length === 0}
                                    className="flex items-center cursor-pointer gap-2 px-3 sm:px-4 py-2 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/30 text-blue-200 transition-all duration-200 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
                                >
                                    {allLoadedSelected ? (
                                        <>
                                            <CheckSquare className="w-4 h-4" />
                                            <span>Deselect All</span>
                                        </>
                                    ) : (
                                        <>
                                            <Square className="w-4 h-4" />
                                            <span>Select All ({companies.length})</span>
                                        </>
                                    )}
                                </button>
                                <div className="text-xs sm:text-sm text-white/60">
                                    {companies.length} companies {searchQuery ? 'found' : 'available'}
                                </div>
                            </div>
                        </div>

                        {/* Enhanced Content Area - Scrollable */}
                        <div className="flex-1 overflow-y-auto">
                            {isLoadingCompanies ? (
                                <div className="flex flex-col justify-center items-center py-12">
                                    <Loader2 className="h-8 w-8 text-blue-400 animate-spin mb-4" />
                                    <span className="text-white/70 text-lg">Loading companies...</span>
                                    <span className="text-white/50 text-sm mt-1">Please wait while we fetch the companies</span>
                                </div>
                            ) : companies.length === 0 ? (
                                <div className="p-8 sm:p-12 text-center text-white/70">
                                    <div className="bg-white/10 rounded-full p-4 sm:p-6 w-16 h-16 sm:w-24 sm:h-24 mx-auto mb-4 sm:mb-6 flex items-center justify-center">
                                        <Building2 className="w-8 h-8 sm:w-10 sm:h-10 text-white/40" />
                                    </div>
                                    <h3 className="text-lg sm:text-xl font-semibold mb-2">
                                        {searchQuery ? 'No companies found' : 'No companies available'}
                                    </h3>
                                    <p className="text-white/50 mb-4 text-sm sm:text-base">
                                        {searchQuery 
                                            ? 'Try adjusting your search terms or browse all companies' 
                                            : 'No companies are available at the moment'
                                        }
                                    </p>
                                    <Link
                                        href="/create-company"
                                        className="inline-flex items-center gap-2 px-4 py-2 bg-blue-500/20 hover:bg-blue-500/30 rounded-xl transition-colors text-sm sm:text-base"
                                    >
                                        <Plus className="w-4 h-4" />
                                        Create New Company
                                    </Link>
                                </div>
                            ) : (
                                <div className="p-4 sm:p-6">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3">
                                        {companies.map((company, index) => {
                                            const isSelected = selectedCompanies.some(selected => selected.id === company.id);
                                            return (
                                                <motion.button
                                                    key={company.id}
                                                    onClick={() => handleCompanySelect(company)}
                                                    className={`w-full p-3 sm:p-5 rounded-xl sm:rounded-2xl border transition-all duration-300 ${
                                                        isSelected
                                                            ? 'bg-gradient-to-r from-blue-500/20 to-purple-500/20 border-blue-400/50 shadow-lg shadow-blue-500/20'
                                                            : 'bg-white/5 border-white/15 hover:bg-white/10 hover:border-white/25'
                                                    }`}
                                                    initial={{ opacity: 0, y: 20 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ delay: index * 0.02 }}
                                                    whileHover={{ scale: 1.01 }}
                                                    whileTap={{ scale: 0.99 }}
                                                >
                                                    <div className="flex items-center cursor-pointer justify-between">
                                                        <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                                                            <div className={`p-2 sm:p-3 rounded-xl sm:rounded-2xl flex-shrink-0 ${
                                                                isSelected 
                                                                    ? 'bg-blue-500/30 border border-blue-400/30' 
                                                                    : 'bg-white/10 border border-white/20'
                                                            }`}>
                                                                <Building2 className={`w-4 h-4 sm:w-6 sm:h-6 ${
                                                                    isSelected ? 'text-blue-300' : 'text-white/70'
                                                                }`} />
                                                            </div>
                                                            <div className="text-left min-w-0 flex-1">
                                                                <div className="font-semibold text-white text-sm sm:text-lg mb-1 truncate">
                                                                    {company.company_name}
                                                                </div>
                                                                {company.address && (
                                                                    <div className="text-white/60 flex items-center gap-1 text-xs sm:text-sm">
                                                                        <MapPin className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                                                                        <span className="truncate">{company.address}</span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                        {isSelected && (
                                                            <motion.div
                                                                initial={{ scale: 0 }}
                                                                animate={{ scale: 1 }}
                                                                className="w-6 h-6 sm:w-8 sm:h-8 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center shadow-lg flex-shrink-0"
                                                            >
                                                                <Check className="w-3 h-3 sm:w-5 sm:h-5 text-white" />
                                                            </motion.div>
                                                        )}
                                                    </div>
                                                </motion.button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Enhanced Selected Companies Section */}
                        {selectedCompanies.length > 0 && (
                            <div className="p-4 sm:p-6 border-t border-white/20 bg-gradient-to-r from-blue-500/5 to-purple-500/5 flex-shrink-0">
                                <div className="flex items-center justify-between mb-3 sm:mb-4">
                                    <div className="flex items-center gap-2 sm:gap-3">
                                        <div className="p-1.5 sm:p-2 bg-blue-500/20 rounded-lg sm:rounded-xl">
                                            <Users className="w-4 h-4 sm:w-5 sm:h-5 text-blue-300" />
                                        </div>
                                        <h3 className="text-sm sm:text-lg font-semibold text-white">
                                            Selected ({selectedCompanies.length})
                                        </h3>
                                    </div>
                                    <button
                                        onClick={clearAllSelections}
                                        className="text-xs sm:text-sm cursor-pointer text-white/60 hover:text-white transition-colors px-2 sm:px-3 py-1 rounded-lg hover:bg-white/10"
                                    >
                                        Clear All
                                    </button>
                                </div>
                                <div className="flex flex-wrap gap-2 sm:gap-3 max-h-20 sm:max-h-32 py-2 overflow-y-auto">
                                    {selectedCompanies.map((company) => (
                                        <motion.div
                                            key={company.id}
                                            className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 bg-gradient-to-r from-blue-500/20 to-purple-500/20 border border-blue-400/30 rounded-lg sm:rounded-xl text-white shadow-lg"
                                            initial={{ opacity: 0, scale: 0.8 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.8 }}
                                            whileHover={{ scale: 1.05 }}
                                        >
                                            <Building2 className="w-3 h-3 sm:w-4 sm:h-4 text-blue-300 flex-shrink-0" />
                                            <span className="max-w-20 sm:max-w-36 truncate font-medium text-xs sm:text-sm">
                                                {company.company_name}
                                            </span>
                                            <button
                                                onClick={() => removeSelectedCompany(company.id)}
                                                className="p-0.5 sm:p-1 cursor-pointer rounded-full hover:bg-white/20 transition-colors"
                                            >
                                                <X className="w-3 h-3 sm:w-4 sm:h-4" />
                                            </button>
                                        </motion.div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Enhanced Footer */}
                        <div className="p-4 sm:p-6 bg-white/5 border-t border-white/20 flex-shrink-0">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 text-white/70">
                                    <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                                    <span className="font-medium text-xs sm:text-sm">
                                        {selectedCompanies.length} companies selected
                                    </span>
                                </div>
                                <div className="flex gap-2 sm:gap-3">
                                    <button
                                        onClick={onClose}
                                        className="px-4 sm:px-6 py-2 sm:py-3 rounded-lg cursor-pointer sm:rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all duration-200 hover:scale-105 text-sm sm:text-base"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={handleApplyFilter}
                                        className="px-4 sm:px-6 py-2 sm:py-3 rounded-lg cursor-pointer sm:rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white transition-all duration-200 hover:scale-105 shadow-lg text-sm sm:text-base"
                                    >
                                        Apply Filter
                                    </button>
                                </div>
                            </div>
                        </div>
                    </motion.div>

                    {/* Enhanced Notifications */}
                    <AnimatePresence>
                        {(error || updateSuccess) && (
                            <motion.div
                                className="fixed top-4 sm:top-6 left-1/2 transform -translate-x-1/2 z-50 max-w-sm sm:max-w-md mx-4"
                                initial={{ opacity: 0, y: -50, scale: 0.9 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -50, scale: 0.9 }}
                                transition={{ duration: 0.3, ease: "easeOut" }}
                            >
                                <div className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl backdrop-blur-xl border shadow-2xl ${
                                    error
                                        ? 'bg-red-500/20 border-red-400/30 text-red-200'
                                        : 'bg-green-500/20 border-green-400/30 text-green-200'
                                }`}>
                                    <div className="flex items-center">
                                        {error ? (
                                            <XCircle className="w-4 h-4 sm:w-5 sm:h-5 mr-2 sm:mr-3 flex-shrink-0" />
                                        ) : (
                                            <Check className="w-4 h-4 sm:w-5 sm:h-5 mr-2 sm:mr-3 flex-shrink-0" />
                                        )}
                                        <span className="font-medium text-sm sm:text-base">
                                            {error || "Filter applied successfully!"}
                                        </span>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default CompanyFilterPopUp;