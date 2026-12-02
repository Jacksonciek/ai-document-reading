"use client";
import { demoFetch, DEMO_API_BASE } from "@/demo/api";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import Sidebar from "@/components/sidebar";
import { Menu, X, Building2, Plus, Check, AlertCircle, Sparkles, ArrowLeft } from "lucide-react";

const CreateCompany = () => {
    const [formData, setFormData] = useState({
        company_name: "",
        company_desc: ""
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState({});
    const [submitStatus, setSubmitStatus] = useState(null); // 'success', 'error', null
    const [isMobile, setIsMobile] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isScrolled, setIsScrolled] = useState(false);
    const [focusedField, setFocusedField] = useState(null);

    const formRef = useRef(null);
    const nameInputRef = useRef(null);
    const descInputRef = useRef(null);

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

    // GSAP animations
    useEffect(() => {
        // Focus name input on mount
        if (nameInputRef.current) {
            nameInputRef.current.focus();
        }
    }, []);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));

        // Clear specific error when user starts typing
        if (errors[name]) {
            setErrors(prev => ({
                ...prev,
                [name]: ""
            }));
        }

        // Clear submit status when user modifies form
        if (submitStatus) {
            setSubmitStatus(null);
        }
    };

    const validateForm = () => {
        const newErrors = {};

        if (!formData.company_name.trim()) {
            newErrors.company_name = "Company name is required";
        } else if (formData.company_name.trim().length < 2) {
            newErrors.company_name = "Company name must be at least 2 characters";
        }

        if (!formData.company_desc.trim()) {
            newErrors.company_desc = "Company description is required";
        } else if (formData.company_desc.trim().length < 10) {
            newErrors.company_desc = "Company description must be at least 10 characters";
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async () => {
        if (!validateForm()) {
            return;
        }

        setIsSubmitting(true);
        setSubmitStatus(null);

        try {
            const apiHost = DEMO_API_BASE;
            const apiUrl = `${apiHost}/api/company`;

            const response = await demoFetch(apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    company_name: formData.company_name.trim(),
                    company_desc: formData.company_desc.trim()
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const responseData = await response.json();

            setSubmitStatus('success');

            // Reset form after successful submission
            setTimeout(() => {
                setFormData({
                    company_name: "",
                    company_desc: ""
                });
                setSubmitStatus(null);
                if (nameInputRef.current) {
                    nameInputRef.current.focus();
                }
            }, 3000);

        } catch (error) {
            console.error("Error creating company:", error);
            setSubmitStatus('error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const toggleSidebar = () => {
        setIsSidebarOpen(!isSidebarOpen);
    };

    const handleFocus = (fieldName) => {
        setFocusedField(fieldName);
    };

    const handleBlur = () => {
        setFocusedField(null);
    };

    // Animation variants
    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1,
                delayChildren: 0.2
            }
        }
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 30 },
        visible: {
            opacity: 1,
            y: 0,
            transition: {
                duration: 0.6,
                ease: [0.25, 0.46, 0.45, 0.94]
            }
        }
    };

    const formVariants = {
        hidden: { opacity: 0, scale: 0.9, y: 50 },
        visible: {
            opacity: 1,
            scale: 1,
            y: 0,
            transition: {
                duration: 0.8,
                ease: [0.25, 0.46, 0.45, 0.94]
            }
        }
    };

    return (
        <div className="min-h-screen relative overflow-x-hidden">
            {/* Animated Background Elements */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute -top-1/2 -right-1/2 w-full h-full bg-gradient-to-br from-blue-500/10 to-transparent rounded-full blur-3xl animate-pulse"></div>
                <div className="absolute -bottom-1/2 -left-1/2 w-full h-full bg-gradient-to-tr from-blue-500/10 to-transparent rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
            </div>

            {/* Success/Error Messages - Now positioned at the top */}
            <AnimatePresence>
                {submitStatus && (
                    <motion.div
                        className={`fixed top-4 left-1/2 -translate-x-1/2 w-full max-w-md p-6 rounded-2xl border z-50 backdrop-blur-xl ${submitStatus === 'success'
                                ? 'bg-blue-500/10 border-blue-500/30 text-blue-300'
                                : 'bg-red-500/10 border-red-500/30 text-red-300'
                            }`}
                        initial={{ opacity: 0, y: -100, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -100, scale: 0.9 }}
                        transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
                    >
                        <div className="flex items-center gap-3">
                            {submitStatus === 'success' ? (
                                <Check className="w-6 h-6 text-blue-400" />
                            ) : (
                                <AlertCircle className="w-6 h-6 text-red-400" />
                            )}
                            <div>
                                <h3 className="font-semibold text-lg">
                                    {submitStatus === 'success' ? 'Company Created Successfully!' : 'Error Creating Company'}
                                </h3>
                                <p className="text-sm opacity-80 mt-1">
                                    {submitStatus === 'success'
                                        ? 'Your company has been added to our system. The form will reset automatically.'
                                        : 'There was an error creating the company. Please try again.'}
                                </p>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <Sidebar
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
                activePage="create"
            />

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

                    {/* Back to Companies */}
                    <Link
                        href="/list-company"
                        className="hidden sm:flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-full transition-all duration-300 text-white text-sm"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        View All Companies
                    </Link>
                </div>
            </motion.nav>

            {/* Main Content */}
            <div className="pt-32 px-4 sm:px-6 lg:px-8 pb-12">
                <motion.div
                    className="max-w-2xl mx-auto"
                    variants={containerVariants}
                    initial="hidden"
                    animate="visible"
                >
                    {/* Header */}
                    <motion.div
                        className="text-center mb-12"
                        variants={itemVariants}
                    >
                        <div className="flex items-center justify-center mb-4">
                            <Plus className="w-8 h-8 text-blue-400 mr-3 animate-pulse" />
                            <h1 className="text-4xl md:text-6xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#3B82F6] to-white">
                                Create Company
                            </h1>
                            <Sparkles className="w-8 h-8 text-blue-400 ml-3 animate-pulse" />
                        </div>
                        <p className="text-xl text-gray-300 max-w-xl mx-auto">
                            Add a new company to our innovative ecosystem
                        </p>
                    </motion.div>

                    {/* Form */}
                    <motion.div
                        ref={formRef}
                        className="relative"
                        variants={formVariants}
                    >
                        <div className="relative p-8 bg-white/10 backdrop-blur-xl rounded-3xl border border-white/20 shadow-2xl overflow-hidden">
                            {/* Gradient Background Effect */}
                            <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-transparent to-blue-500/10 opacity-50"></div>

                            {/* Animated Border */}
                            <div className="absolute inset-0 rounded-3xl bg-gradient-to-r from-blue-500/50 to-blue-500/50 opacity-20 blur-sm"></div>
                            <div className="absolute inset-[1px] rounded-3xl bg-slate-900/80 backdrop-blur-xl"></div>

                            {/* Form Content */}
                            <div className="relative z-10">
                                <div className="space-y-8">
                                    {/* Company Name Field */}
                                    <motion.div
                                        className="space-y-2"
                                        initial={{ opacity: 0, x: -30 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: 0.3, duration: 0.6 }}
                                    >
                                        <label htmlFor="company_name" className="block text-sm font-medium text-gray-200">
                                            Company Name <span className="text-red-400">*</span>
                                        </label>
                                        <div className="relative">
                                            <motion.input
                                                ref={nameInputRef}
                                                type="text"
                                                id="company_name"
                                                name="company_name"
                                                value={formData.company_name}
                                                onChange={handleInputChange}
                                                onFocus={() => handleFocus('company_name')}
                                                onBlur={handleBlur}
                                                className={`w-full px-4 py-3 bg-white/5 border rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 transition-all duration-300 ${errors.company_name
                                                        ? 'border-red-500 focus:ring-red-500/50'
                                                        : focusedField === 'company_name'
                                                            ? 'border-blue-500 focus:ring-blue-500/50'
                                                            : 'border-white/20 focus:ring-blue-500/50'
                                                    }`}
                                                placeholder="Enter company name..."
                                                disabled={isSubmitting}
                                                animate={{
                                                    scale: focusedField === 'company_name' ? 1.02 : 1
                                                }}
                                                transition={{ duration: 0.2 }}
                                            />
                                            <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-blue-500/20 to-blue-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                                        </div>
                                        <AnimatePresence>
                                            {errors.company_name && (
                                                <motion.div
                                                    className="flex items-center gap-2 text-red-400 text-sm"
                                                    initial={{ opacity: 0, y: -10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0, y: -10 }}
                                                    transition={{ duration: 0.3 }}
                                                >
                                                    <AlertCircle className="w-4 h-4" />
                                                    {errors.company_name}
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </motion.div>

                                    {/* Company Description Field */}
                                    <motion.div
                                        className="space-y-2"
                                        initial={{ opacity: 0, x: 30 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: 0.4, duration: 0.6 }}
                                    >
                                        <label htmlFor="company_desc" className="block text-sm font-medium text-gray-200">
                                            Company Description <span className="text-red-400">*</span>
                                        </label>
                                        <div className="relative">
                                            <motion.textarea
                                                ref={descInputRef}
                                                id="company_desc"
                                                name="company_desc"
                                                value={formData.company_desc}
                                                onChange={handleInputChange}
                                                onFocus={() => handleFocus('company_desc')}
                                                onBlur={handleBlur}
                                                rows={4}
                                                className={`w-full px-4 py-3 bg-white/5 border rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 transition-all duration-300 resize-none ${errors.company_desc
                                                        ? 'border-red-500 focus:ring-red-500/50'
                                                        : focusedField === 'company_desc'
                                                            ? 'border-blue-500 focus:ring-blue-500/50'
                                                            : 'border-white/20 focus:ring-blue-500/50'
                                                    }`}
                                                placeholder="Example: PT. ABCD is a subsidiary of the AMADA Group specializing in the sales and technical support of industrial press machines and automation systems for metalworking and manufacturing industries."
                                                disabled={isSubmitting}
                                                animate={{
                                                    scale: focusedField === 'company_desc' ? 1.02 : 1
                                                }}
                                                transition={{ duration: 0.2 }}
                                            />
                                            <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-blue-500/20 to-blue-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                                        </div>
                                        <AnimatePresence>
                                            {errors.company_desc && (
                                                <motion.div
                                                    className="flex items-center gap-2 text-red-400 text-sm"
                                                    initial={{ opacity: 0, y: -10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0, y: -10 }}
                                                    transition={{ duration: 0.3 }}
                                                >
                                                    <AlertCircle className="w-4 h-4" />
                                                    {errors.company_desc}
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </motion.div>

                                    {/* Submit Button */}
                                    <motion.div
                                        className="flex justify-center pt-4"
                                        initial={{ opacity: 0, y: 30 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.5, duration: 0.6 }}
                                    >
                                        <motion.button
                                            type="button"
                                            onClick={handleSubmit}
                                            disabled={isSubmitting || !formData.company_name.trim() || !formData.company_desc.trim()}
                                            className="group relative px-8 py-4 cursor-pointer bg-gradient-to-r from-blue-600 to-blue-600 hover:from-blue-700 hover:to-blue-700 text-white font-semibold rounded-2xl shadow-xl hover:shadow-blue-500/25 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed overflow-hidden min-w-[200px]"
                                            whileHover={{ scale: isSubmitting ? 1 : 1.05 }}
                                            whileTap={{ scale: isSubmitting ? 1 : 0.95 }}
                                        >
                                            {/* Animated background */}
                                            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-blue-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                                            <div className="relative flex items-center justify-center space-x-3">
                                                {isSubmitting ? (
                                                    <>
                                                        <div className="w-5 h-5 border-2 border-white/30 rounded-full animate-spin border-t-white"></div>
                                                        <span>Creating...</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Building2 className="w-5 h-5 group-hover:scale-110 transition-transform duration-300" />
                                                        <span>Create Company</span>
                                                    </>
                                                )}
                                            </div>
                                        </motion.button>
                                    </motion.div>
                                </div>
                            </div>
                        </div>
                    </motion.div>

                    {/* Mobile Back Button */}
                    <motion.div
                        className="sm:hidden mt-8 text-center"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.6 }}
                    >
                        <Link
                            href="/companies"
                            className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 hover:bg-white/20 rounded-full transition-all duration-300 text-white"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Back to Companies
                        </Link>
                    </motion.div>
                </motion.div>
            </div>
        </div>
    );
};

export default CreateCompany;