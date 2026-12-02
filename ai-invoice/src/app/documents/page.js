"use client";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, ShoppingCart, Wallet, ArrowRight, FileSignature, PackageCheck, ClipboardList, Receipt, Banknote, BanknoteIcon } from "lucide-react";
import Link from "next/link";
import { Menu } from 'lucide-react';
import Sidebar from "@/components/sidebar";
import Image from 'next/image';
import logo from "../../../public/assets/logo.webp";

export default function DocumentsPage() {
  const [hoveredCard, setHoveredCard] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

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

  const documentCards = [
    {
      id: 1,
      title: "Sales Invoices",
      description: "Create, manage, and review all sales invoices to track outgoing revenue.",
      icon: <Receipt size={28} />,
      href: "/sales-invoice-logs",
      color: "from-blue-500 to-indigo-600",
      bgGlow: "rgba(59, 130, 246, 0.2)",
    },
    {
      id: 2,
      title: "Purchase Invoices",
      description: "Manage and monitor purchase invoices and expense tracking.",
      icon: <ShoppingCart size={28} />,
      href: "/purchase-order-logs",
      color: "from-emerald-400 to-teal-500",
      bgGlow: "rgba(16, 185, 129, 0.2)",
    },
    {
      id: 3,
      title: "Bank Statements",
      description: "Access and manage your bank statements for transaction tracking and cash flow.",
      icon: <Wallet size={28} />,
      href: "/cash-bank-statement-logs",
      color: "from-amber-400 to-orange-500",
      bgGlow: "rgba(245, 158, 11, 0.2)",
    },
    {
      id: 4,
      title: "Sales Transactions",
      description: "View, create, and manage all sales transactions including invoices and customer payments.",
      icon: <FileText size={28} />,
      href: "/sales-transactions",
      color: "from-purple-500 to-fuchsia-600",
      bgGlow: "rgba(168, 85, 247, 0.2)",
    },
    {
      id: 5,
      title: "Purchase Transactions",
      description: "Handle all purchase activities such as placing orders, recording supplier bills, and tracking expenses.",
      icon: <PackageCheck size={28} />,
      href: "/purchase-transactions",
      color: "from-rose-500 to-pink-600",
      bgGlow: "rgba(244, 63, 94, 0.2)",
    },
    {
      id: 6,
      title: "Other Transactions",
      description: "Record miscellaneous financial activities like bank transfers, cash entries, and non-invoice payments.",
      icon: <Banknote size={28} />,
      href: "/other-transactions",
      color: "from-violet-500 to-purple-600",
      bgGlow: "rgba(139, 92, 246, 0.2)",
    },
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.2,
      },
    },
  };

  const cardVariants = {
    hidden: { y: 40, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: {
        type: "spring",
        stiffness: 90,
        damping: 15,
      },
    },
    hover: {
      y: -15,
      transition: {
        type: "spring",
        stiffness: 400,
        damping: 15,
      },
    },
  };

  const iconContainerVariants = {
    hidden: { scale: 0, rotate: -15 },
    visible: {
      scale: 1,
      rotate: 0,
      transition: {
        type: "spring",
        stiffness: 260,
        damping: 20,
        delay: 0.3,
      },
    },
    hover: {
      scale: 1.15,
      rotate: [0, -15, 10, -5, 0],
      transition: {
        duration: 0.8,
        ease: "easeInOut",
      },
    },
  };

  const glowVariants = {
    hover: (color) => ({
      boxShadow: `0 0 30px 5px ${color}`,
      transition: {
        duration: 0.5,
      },
    }),
    initial: {
      boxShadow: "0 8px 20px rgba(0, 0, 0, 0.1)",
    },
  };

  const arrowVariants = {
    hidden: { x: -10, opacity: 0 },
    visible: { x: 0, opacity: 1, transition: { delay: 0.3 } },
    hover: {
      x: 10,
      transition: {
        repeat: Infinity,
        repeatType: "reverse",
        duration: 0.6,
      },
    },
  };

  return (
    <div className="relative min-h-screen font-sans">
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
                  AI Document Reading | Jacksonciek
                </span>
              </Link>
            </div>
          </div>
        </motion.nav>
      </div>
      <div className="pt-16 sm:pt-24 p-4 sm:p-8 pb-20 gap-16 sm:p-20">
        <main className="flex flex-col space-y-12">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="md:px-0 px-5"
          >
            <h1 className="text-3xl mt-9 font-bold mb-3">
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-blue-300">
                Documents
              </span>
            </h1>
            <p className="text-gray-300 text-lg">
              Access and manage your important business documents with our intuitive interface
            </p>
          </motion.div>
          <motion.div
            className={`grid grid-cols-1 md:grid-cols-3 gap-10 px-5 md:px-0 w-full`}
            variants={containerVariants}
            initial="hidden"
            animate="visible"
          >
            {documentCards.map((card) => (
              <Link key={card.id} href={card.href} className="h-full">
                <motion.div
                  className="h-full relative backdrop-blur-xl bg-white/10 rounded-xl overflow-hidden border-2 border-white/20 cursor-pointer min-w-[300px] flex-1" // Add min-w and flex-1
                  variants={cardVariants}
                  whileHover="hover"
                  onHoverStart={() => setHoveredCard(card.id)}
                  onHoverEnd={() => setHoveredCard(null)}
                  custom={card.bgGlow}
                  animate={hoveredCard === card.id ? "hover" : "visible"}
                >
                  <motion.div
                    className={`absolute inset-0 rounded-xl bg-gradient-to-r ${card.color}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: hoveredCard === card.id ? 0.15 : 0 }}
                    transition={{ duration: 0.3 }}
                  />
                  <motion.div
                    className={`bg-gradient-to-r ${card.color} h-2 w-full`}
                    transition={{ duration: 0.3 }}
                  />
                  <div className="p-8 relative z-10">
                    <div className="flex items-center mb-6">
                      <motion.div
                        className={`bg-gradient-to-br ${card.color} p-4 rounded-xl mr-5 shadow-lg`}
                        variants={iconContainerVariants}
                        animate={hoveredCard === card.id ? "hover" : "visible"}
                      >
                        {card.icon}
                      </motion.div>
                      <h2 className="text-2xl font-semibold text-white">{card.title}</h2>
                    </div>
                    <p className="text-gray-300 mb-6 line-clamp-2">{card.description}</p>
                    <motion.div
                      className="mt-6 flex items-center text-sm font-medium text-blue-400"
                      animate={{ opacity: hoveredCard === card.id ? 1 : 0.8 }}
                    >
                      <span className="mr-2">View details</span>
                      <motion.div
                        variants={arrowVariants}
                        animate={hoveredCard === card.id ? "hover" : "visible"}
                      >
                        <ArrowRight size={18} />
                      </motion.div>
                    </motion.div>
                  </div>
                  <motion.div
                    className="absolute inset-0 -z-10 rounded-xl opacity-0"
                    variants={glowVariants}
                    animate={hoveredCard === card.id ? "hover" : "initial"}
                    custom={card.bgGlow}
                  />
                </motion.div>
              </Link>
            ))}
          </motion.div>
        </main>
      </div>
    </div>
  );
}