"use client";
import { demoFetch, DEMO_API_BASE } from "@/demo/api";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import Sidebar from "@/components/sidebar";
import { Menu, Search, X, Building2, ArrowRight, Sparkles, Edit3, Save, XCircle, Check } from "lucide-react";

const ListCompany = () => {
  const [companies, setCompanies] = useState([]);
  const [filteredCompanies, setFilteredCompanies] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isMobile, setIsMobile] = useState(false);
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [hoveredCard, setHoveredCard] = useState(null);
  const [displayedCompanies, setDisplayedCompanies] = useState(12);
  const [hasMore, setHasMore] = useState(true);

  // Edit functionality states
  const [editingCompany, setEditingCompany] = useState(null);
  const [editFormData, setEditFormData] = useState({
    company_name: "",
    company_desc: ""
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateSuccess, setUpdateSuccess] = useState(null);

  const cardRefs = useRef([]);
  const containerRef = useRef(null);

  const companiesPerLoad = 12;

  // Responsive detection
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Scroll detection for navbar
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Fetch companies function - only for initial load and loading more
  const fetchCompanies = async (offset = 0, isLoadMore = false) => {
    if (isLoadMore) {
      setIsLoadingMore(true);
    } else {
      setIsLoading(true);
    }

    try {
      // Replace this URL with your actual API endpoint
      const apiHost = DEMO_API_BASE;
      const apiUrl = `${apiHost}/api/company?limit=${companiesPerLoad}&offset=${offset}&sort_by=updated_at&sort_order=desc`;

      const response = await demoFetch(apiUrl);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const responseData = await response.json();
      const companiesData = responseData.data || [];

      if (isLoadMore) {
        // Append new companies to existing ones
        setCompanies((prevCompanies) => {
          const newCompanies = [...prevCompanies, ...companiesData];
          // If there's no search term, update filtered companies too
          if (!searchTerm.trim()) {
            setFilteredCompanies(newCompanies);
          }
          return newCompanies;
        });
      } else {
        // Replace companies (for initial load only)
        setCompanies(companiesData);
        // If there's no search term, update filtered companies too
        if (!searchTerm.trim()) {
          setFilteredCompanies(companiesData);
        }
        setDisplayedCompanies(companiesPerLoad);
      }

      setTotalCount(responseData.total_count || 0);
      setHasMore(
        companiesData.length === companiesPerLoad &&
        offset + companiesPerLoad < (responseData.total_count || 0)
      );
    } catch (err) {
      console.error("Error loading company data:", err);
      setError("Failed to load company data. Please try again.");
      // Fallback to empty array
      if (!isLoadMore) {
        setCompanies([]);
        setFilteredCompanies([]);
        setTotalCount(0);
        setHasMore(false);
      }
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  // Edit company function
  const updateCompany = async (companyId, updatedData) => {
    setIsUpdating(true);
    try {
      const apiHost = DEMO_API_BASE;
      const apiUrl = `${apiHost}/api/company/${companyId}`;

      const response = await demoFetch(apiUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedData),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const responseData = await response.json();

      // Update the company in the local state
      setCompanies(prevCompanies =>
        prevCompanies.map(company =>
          company.id === companyId
            ? { ...company, ...updatedData }
            : company
        )
      );

      // Update filtered companies as well
      setFilteredCompanies(prevFiltered =>
        prevFiltered.map(company =>
          company.id === companyId
            ? { ...company, ...updatedData }
            : company
        )
      );

      setUpdateSuccess(companyId);
      setTimeout(() => setUpdateSuccess(null), 3000);

      return responseData;
    } catch (err) {
      console.error("Error updating company:", err);
      setError("Failed to update company. Please try again.");
      setTimeout(() => setError(null), 5000);
      throw err;
    } finally {
      setIsUpdating(false);
    }
  };

  // Client-side search functionality with debounce
  useEffect(() => {
    const delayedSearch = setTimeout(() => {
      if (searchTerm.trim() === "") {
        // If search is empty, show all companies
        setFilteredCompanies(companies);
      } else {
        // Filter companies based on company_name only
        const filtered = companies.filter(
          (company) =>
            company.company_name &&
            company.company_name
              .toLowerCase()
              .includes(searchTerm.toLowerCase())
        );
        setFilteredCompanies(filtered);
      }
    }, 300); // 300ms debounce delay

    return () => clearTimeout(delayedSearch);
  }, [searchTerm, companies]);

  // Initial load
  useEffect(() => {
    fetchCompanies();
  }, []);

  const handleSearch = (e) => {
    setSearchTerm(e.target.value);
  };

  const handleShowMore = () => {
    const currentOffset = companies.length;
    fetchCompanies(currentOffset, true);
  };

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const toggleSearchExpanded = () => {
    setIsSearchExpanded(!isSearchExpanded);
  };

  const clearSearch = () => {
    setSearchTerm("");
    setIsSearchExpanded(false);
  };

  // Edit handlers
  const handleEditClick = (company) => {
    setEditingCompany(company.id);
    setEditFormData({
      company_name: company.company_name,
      company_desc: company.company_desc
    });
  };

  const handleEditCancel = () => {
    setEditingCompany(null);
    setEditFormData({
      company_name: "",
      company_desc: ""
    });
  };

  const handleEditSave = async (companyId) => {
    if (!editFormData.company_name.trim() || !editFormData.company_desc.trim()) {
      setError("Both company name and description are required");
      setTimeout(() => setError(null), 3000);
      return;
    }

    try {
      await updateCompany(companyId, editFormData);
      setEditingCompany(null);
      setEditFormData({
        company_name: "",
        company_desc: ""
      });
    } catch (err) {
      // Error is already handled in updateCompany function
    }
  };

  const handleInputChange = (field, value) => {
    setEditFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Get displayed companies
  const getDisplayedCompanies = () => {
    return filteredCompanies;
  };

  // Card animation variants
  const cardVariants = {
    hidden: {
      opacity: 0,
      y: 50,
      scale: 0.9,
      rotateX: -15,
    },
    visible: (index) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      rotateX: 0,
      transition: {
        delay: index * 0.1,
        duration: 0.6,
        ease: [0.25, 0.46, 0.45, 0.94],
        type: "spring",
        stiffness: 100,
      },
    }),
    hover: {
      y: -10,
      scale: 1.02,
      rotateX: 5,
      transition: {
        duration: 0.3,
        ease: "easeOut",
      },
    },
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
      },
    },
  };

  if (isLoading && !companies.length) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex justify-center items-center">
        <motion.div
          className="flex flex-col items-center"
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
        >
          <div className="relative">
            <div className="w-16 h-16 border-4 border-blue-500/30 rounded-full animate-spin"></div>
            <div className="absolute top-0 left-0 w-16 h-16 border-4 border-blue-500 rounded-full animate-spin border-t-transparent"></div>
          </div>
          <p className="text-white mt-4 text-lg">Loading companies...</p>
        </motion.div>
      </div>
    );
  }

  if (error && !companies.length) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex justify-center items-center">
        <motion.div
          className="text-center p-8 bg-white/10 backdrop-blur-md rounded-2xl border border-white/20"
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <p className="text-red-400 text-xl mb-4">Error loading companies</p>
          <p className="text-gray-300 mb-6">{error}</p>
          <button
            onClick={() => fetchCompanies(0, false)}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
          >
            Retry
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative overflow-x-hidden">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-1/2 -right-1/2 w-full h-full bg-gradient-to-br from-blue-500/10 to-transparent rounded-full blur-3xl animate-pulse"></div>
        <div
          className="absolute -bottom-1/2 -left-1/2 w-full h-full bg-gradient-to-tr from-cyan-500/10 to-transparent rounded-full blur-3xl animate-pulse"
          style={{ animationDelay: "1s" }}
        ></div>
      </div>

      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        activePage="home"
      />

      {/* Error/Success Notification */}
      <AnimatePresence>
        {(error || updateSuccess) && (
          <motion.div
            className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 max-w-md"
            initial={{ opacity: 0, y: -100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -100 }}
            transition={{ duration: 0.3 }}
          >
            <div className={`p-4 rounded-xl backdrop-blur-md border ${error
              ? 'bg-red-500/20 border-red-400/30 text-red-200'
              : 'bg-green-500/20 border-green-400/30 text-green-200'
              }`}>
              <div className="flex items-center">
                {error ? (
                  <XCircle className="w-5 h-5 mr-2" />
                ) : (
                  <Check className="w-5 h-5 mr-2" />
                )}
                <span className="text-sm">
                  {error || "Company updated successfully!"}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Navigation */}
      <motion.nav
        className={`fixed top-2 left-2 right-2 md:top-4 md:left-4 md:right-4 z-40 rounded-2xl md:rounded-3xl transition-all duration-300 ${isScrolled
          ? "backdrop-blur-sm bg-white/10 shadow-lg border border-white/20"
          : "bg-transparent"
          }`}
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 100, damping: 20 }}
      >
        <div className="flex justify-between items-center py-3 px-4 sm:py-4 sm:px-6 lg:px-8">
          {/* Left side - Menu and Logo */}
          <div className="flex items-center gap-2 sm:gap-4 lg:gap-6 flex-1 min-w-0">
            <motion.button
              onClick={toggleSidebar}
              className="text-white hover:bg-white/20 p-1.5 sm:p-2 cursor-pointer rounded-full transition-colors flex-shrink-0"
              aria-label="Toggle sidebar"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
            >
              <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
            </motion.button>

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
                    <stop offset="0%" stopColor="#3B82F6" />
                    <stop offset="100%" stopColor="#FFFFFF" />
                  </linearGradient>
                </defs>
                <path d="M19 2H8a2 2 0 0 0-2 2v3h2V4h11v16H8v-3H6v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2Zm-7 13H4v-2h8v2Zm4-4H4V9h12v2ZM4 7h12V5H4v2Z" />
              </svg>
              <span className="text-lg sm:text-lg md:text-xl lg:text-2xl font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#3B82F6] to-white">
                AI Document Reading | Jacksonciek
              </span>
            </Link>
          </div>

          {/* Mobile Search Toggle */}
          <div className="sm:hidden">
            <motion.button
              onClick={toggleSearchExpanded}
              className="text-white p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
              aria-label="Toggle search"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
            >
              {isSearchExpanded ? (
                <X className="h-5 w-5" />
              ) : (
                <Search className="h-5 w-5" />
              )}
            </motion.button>
          </div>

          {/* Desktop Search Bar */}
          <motion.div
            className="hidden sm:flex items-center backdrop-blur-md bg-white/10 border border-white/20 rounded-full px-3 py-2 lg:px-4 lg:py-2 shadow-lg max-w-md"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Search className="w-4 h-4 lg:w-5 lg:h-5 text-gray-300 mr-3 flex-shrink-0" />
            <input
              type="text"
              placeholder="Search by company name..."
              className="flex-grow bg-transparent text-white placeholder:text-gray-300 focus:outline-none w-full md:w-[250px] text-sm lg:text-base"
              value={searchTerm}
              onChange={handleSearch}
            />
            {searchTerm && (
              <motion.button
                onClick={clearSearch}
                className="text-white p-1 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer transition-colors ml-2 flex-shrink-0"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
              >
                <X className="h-3 w-3 lg:h-4 lg:w-4" />
              </motion.button>
            )}
          </motion.div>
        </div>

        {/* Mobile Expanded Search Bar */}
        <AnimatePresence>
          {isSearchExpanded && (
            <motion.div
              className="sm:hidden overflow-hidden"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
            >
              <div className="px-4 pb-3">
                <div className="flex items-center backdrop-blur-md bg-white/10 border border-white/20 rounded-full px-3 py-2 shadow-lg">
                  <Search className="w-4 h-4 text-gray-300 mr-3 flex-shrink-0" />
                  <input
                    type="text"
                    placeholder="Search by company name..."
                    className="flex-grow bg-transparent text-white placeholder:text-gray-300 focus:outline-none w-full text-sm"
                    value={searchTerm}
                    onChange={handleSearch}
                    autoFocus
                  />
                  {searchTerm && (
                    <button
                      onClick={clearSearch}
                      className="text-white p-1 rounded-full bg-white/20 hover:bg-white/30 transition-colors ml-2 flex-shrink-0"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>

      {/* Main Content */}
      <div className="pt-32 px-4 sm:px-6 lg:px-8 pb-12">
        {/* Header */}
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          <div className="flex items-center justify-center mb-4">
            <Sparkles className="w-8 h-8 text-blue-400 mr-3 animate-pulse" />
            <h1 className="text-4xl md:text-6xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#3B82F6] to-white">
              Our Companies
            </h1>
            <Sparkles className="w-8 h-8 text-blue-400 ml-3 animate-pulse" />
          </div>
          <p className="text-xl text-gray-300 max-w-2xl mx-auto">
            Discover innovative companies that are shaping the future of
            technology
          </p>

          {/* Search Results Info */}
          {searchTerm.trim() && (
            <motion.div
              className="mt-6 inline-block px-6 py-3 bg-blue-500/20 backdrop-blur-md rounded-full border border-blue-400/30"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <span className="text-blue-300">
                {filteredCompanies.length}{" "}
                {filteredCompanies.length === 1 ? "company" : "companies"} found
                for &quot;{searchTerm}&quot;
              </span>
            </motion.div>
          )}
        </motion.div>

        {/* Companies Grid */}
        <motion.div
          ref={containerRef}
          className="max-w-7xl mx-auto"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          {filteredCompanies.length > 0 ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                {getDisplayedCompanies().map((company, index) => (
                  <motion.div
                    key={company.id}
                    ref={(el) => (cardRefs.current[index] = el)}
                    className="group relative"
                    variants={cardVariants}
                    custom={index}
                    whileHover={editingCompany === company.id ? {} : "hover"}
                    onHoverStart={() => editingCompany !== company.id && setHoveredCard(company.id)}
                    onHoverEnd={() => setHoveredCard(null)}
                  >
                    <div className={`relative h-full p-6 backdrop-blur-xl rounded-2xl border shadow-2xl overflow-hidden transition-all duration-300 ${editingCompany === company.id
                      ? 'bg-white/20 border-blue-400/50 shadow-blue-500/25'
                      : 'bg-white/10 border-white/20 hover:shadow-blue-500/25'
                      }`}>
                      {/* Success indicator */}
                      {updateSuccess === company.id && (
                        <div className="absolute top-2 right-2 bg-green-500/20 backdrop-blur-md rounded-full p-2 border border-green-400/30">
                          <Check className="w-4 h-4 text-green-400" />
                        </div>
                      )}

                      {/* Gradient Background Effect */}
                      <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-transparent to-cyan-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

                      {/* Animated Border */}
                      <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-blue-500/50 to-cyan-500/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300 blur-sm"></div>
                      <div className="absolute inset-[1px] rounded-2xl bg-slate-900/80 backdrop-blur-xl"></div>

                      {/* Content */}
                      <div className="relative z-10 h-full flex flex-col">
                        {/* Company Icon & Edit Button */}
                        <div className="mb-4 flex items-center justify-between">
                          <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                            <Building2 className="w-6 h-6 text-white" />
                          </div>

                          {/* Edit Button - Always visible */}
                          {editingCompany === company.id ? (
                            <div className="flex items-center space-x-2">
                              <motion.button
                                onClick={() => handleEditSave(company.id)}
                                disabled={isUpdating}
                                className="px-3 py-1.5 bg-green-500/20 hover:bg-green-500/30 cursor-pointer text-green-400 rounded-lg transition-colors disabled:opacity-50 text-sm font-medium flex items-center justify-center gap-2"
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                              >
                                {isUpdating ? (
                                  <div className="flex items-center space-x-2">
                                    <div className="w-3 h-3 border-2 border-green-400/30 rounded-full animate-spin border-t-green-400"></div>
                                    <span>Saving...</span>
                                  </div>
                                ) : (
                                  <>
                                    <Save className="w-4 h-4" />
                                  </>
                                )}
                              </motion.button>
                              <motion.button
                                onClick={handleEditCancel}
                                className="p-2 bg-red-500/20 hover:bg-red-500/30 cursor-pointer text-red-400 rounded-lg transition-colors"
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.95 }}
                              >
                                <X className="w-4 h-4" />
                              </motion.button>
                            </div>
                          ) : (
                            <motion.button
                              onClick={() => handleEditClick(company)}
                              className="p-2 bg-blue-500/20 hover:bg-blue-500/30 cursor-pointer text-blue-400 rounded-lg transition-colors"
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.95 }}
                            >
                              <Edit3 className="w-4 h-4" />
                            </motion.button>
                          )}
                        </div>

                        {/* Company Name */}
                        {editingCompany === company.id ? (
                          <div className="mb-3">
                            <input
                              type="text"
                              value={editFormData.company_name}
                              onChange={(e) => handleInputChange('company_name', e.target.value)}
                              className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white placeholder:text-gray-400 focus:outline-none focus:border-blue-400/50 text-xl font-bold"
                              placeholder="Company name"
                            />
                          </div>
                        ) : (
                          <h3 className="text-xl font-bold text-white mb-3 group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-blue-400 group-hover:to-cyan-400 transition-all duration-300">
                            {company.company_name}
                          </h3>
                        )}

                        {/* Company Description */}
                        {editingCompany === company.id ? (
                          <div className="flex-grow mb-4">
                            <textarea
                              value={editFormData.company_desc}
                              onChange={(e) => handleInputChange('company_desc', e.target.value)}
                              className="w-full h-32 bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-gray-300 placeholder:text-gray-400 focus:outline-none focus:border-blue-400/50 resize-none text-base font-normal"
                              placeholder="Company description"
                            />
                          </div>
                        ) : (
                          <p className="text-gray-300 mb-6 flex-grow text-justify leading-relaxed">
                            {company.company_desc}
                          </p>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Show More Button - Only show when no search is active */}
              {hasMore && !isLoading && !searchTerm.trim() && (
                <motion.div
                  className="flex justify-center mt-12"
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.3 }}
                >
                  <motion.button
                    onClick={handleShowMore}
                    disabled={isLoadingMore}
                    className="group relative px-8 py-4 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white font-semibold rounded-2xl shadow-xl hover:shadow-blue-500/25 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed overflow-hidden"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    {/* Animated background */}
                    <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                    <div className="relative flex items-center space-x-3">
                      {isLoadingMore ? (
                        <>
                          <div className="w-5 h-5 border-2 border-white/30 rounded-full animate-spin border-t-white"></div>
                          <span>Loading more...</span>
                        </>
                      ) : (
                        <>
                          <span>Show More Companies</span>
                          <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform duration-300" />
                        </>
                      )}
                    </div>
                  </motion.button>
                </motion.div>
              )}
            </>
          ) : (
            <motion.div
              className="text-center py-20"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
            >
              <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 rounded-full flex items-center justify-center">
                <Building2 className="w-12 h-12 text-gray-400" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">
                No Companies Found
              </h3>
              <p className="text-gray-400 mb-6">
                {searchTerm
                  ? `No companies match "${searchTerm}"`
                  : "No companies available at the moment"}
              </p>
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors duration-200"
                >
                  Clear Search
                </button>
              )}
            </motion.div>
          )}
        </motion.div>
      </div>

      {/* Loading Overlay */}
      <AnimatePresence>
        {isLoadingMore && (
          <motion.div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-8 border border-white/20">
              <div className="flex items-center space-x-4">
                <div className="w-8 h-8 border-4 border-blue-500/30 rounded-full animate-spin border-t-blue-500"></div>
                <span className="text-white text-lg">
                  Loading more companies...
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ListCompany;