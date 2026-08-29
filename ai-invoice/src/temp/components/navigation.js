"use client";

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    FileText,
    BookOpen,
    ChevronDown,
    X,
    Menu
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const Navigation = ({ activePage }) => {
    // State variables
    const [isScrolled, setIsScrolled] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [isMobile, setIsMobile] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [openDropdown, setOpenDropdown] = useState(null);

    // Refs
    const sidebarRef = useRef(null);
    const menuItemsRef = useRef([]);
    const pathname = usePathname();

    // Check for mobile viewport
    useEffect(() => {
        const checkMobile = () => {
            setIsMobile(window.innerWidth < 768);
        };

        // Initial check
        checkMobile();

        // Add event listener for window resize
        window.addEventListener('resize', checkMobile);

        // Cleanup event listener
        return () => window.removeEventListener('resize', checkMobile);
    }, []);

    // Scroll effect for navbar
    useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 10);
        };

        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    // Define menu items - Updated paths to match your project structure
    const menuItems = [
        {
            icon: <FileText className="w-5 h-5" />,
            label: 'Documents',
            href: '/pages/documents',
            hasDropdown: true,
            subItems: [
                { label: 'Sales Invoice', href: '/pages/sales-invoice' },
                { label: 'Purchase Order', href: '/pages/purchase-order' },
                { label: 'Cash & Bank Statement', href: '/pages/cash-bank-statement' }
            ]
        },
        {
            icon: <BookOpen className="w-5 h-5" />,
            label: 'Logs',
            href: '/pages/logs'
        }
    ];

    // Animation effect for menu items
    useEffect(() => {
        // Auto-open dropdown if user is on a page within that section
        menuItems.forEach(item => {
            if (item.hasDropdown && item.subItems) {
                const isInSubPath = item.subItems.some(subItem =>
                    pathname === subItem.href
                );

                if (isInSubPath) {
                    setOpenDropdown(item.label);
                }
            }
        });
    }, [pathname]);

    // Click outside to close sidebar
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (
                isSidebarOpen &&
                sidebarRef.current &&
                !sidebarRef.current.contains(event.target) &&
                isMobile
            ) {
                setIsSidebarOpen(false);
            }
        };

        // Add event listener
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            // Remove event listener on cleanup
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isSidebarOpen, isMobile]);

    // Toggle dropdown
    const toggleDropdown = (label) => {
        setOpenDropdown(openDropdown === label ? null : label);
    };

    // Check if the current path is active
    const isActive = (href) => {
        return pathname === href || pathname.startsWith(href + '/');
    };

    // Handle search input
    const handleSearch = (e) => {
        setSearchTerm(e.target.value);
    };

    // Toggle sidebar open/close
    const toggleSidebar = () => {
        setIsSidebarOpen(!isSidebarOpen);
    };

    // Render sidebar content
    const renderSidebarContent = () => {
        return (
            <div className="relative h-full flex flex-col p-6 overflow-y-auto">
                {/* Close button for all views */}
                <button
                    onClick={() => setIsSidebarOpen(false)}
                    className="
            absolute top-4 right-4 
            text-white 
            hover:bg-white/20 
            cursor-pointer
            p-2 
            rounded-full 
            transition
            z-50
            group
          "
                >
                    <X
                        className="
              w-6 h-6
              group-hover:rotate-90 
              transition-transform 
              duration-300
            "
                    />
                </button>

                {/* Logo and Title */}
                <Link href="/" className="flex items-center gap-3 mb-12 mt-8">
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="28"
                        height="28"
                        viewBox="0 0 24 24"
                        fill="url(#sidebarGradientColor)"
                        className="sm:w-8 sm:h-8"
                    >
                        <defs>
                            <linearGradient id="sidebarGradientColor" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#4665ED" />
                                <stop offset="100%" stopColor="#FFFFFF" />
                            </linearGradient>
                        </defs>
                        <path d="M19 2H8a2 2 0 0 0-2 2v3h2V4h11v16H8v-3H6v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2Zm-7 13H4v-2h8v2Zm4-4H4V9h12v2ZM4 7h12V5H4v2Z" />
                    </svg>

                    <span
                        className="text-xl sm:text-2xl font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white"
                    >
                        AI Invoice
                    </span>
                </Link>

                {/* Menu Items */}
                <nav className="flex-grow">
                    <ul className="space-y-4">
                        {menuItems.map((item, index) => (
                            <li key={item.href} ref={(el) => menuItemsRef.current[index] = el}>
                                {item.hasDropdown ? (
                                    <div>
                                        <div className="flex items-center">
                                            <Link
                                                href={item.href}
                                                className={`
                          flex items-center gap-3 
                          ${isActive(item.href) ? 'text-white bg-white/20' : 'text-white/90 hover:text-white hover:bg-white/10'}
                          px-4 py-3 
                          rounded-lg 
                          transition-all 
                          duration-300 
                          group
                          cursor-pointer
                          flex-grow
                        `}
                                            >
                                                {item.icon}
                                                <span className="font-medium">{item.label}</span>
                                                <span
                                                    className="
                            ml-auto 
                            opacity-0 
                            group-hover:opacity-100 
                            transition-opacity 
                            duration-300
                            text-white/50
                          "
                                                >
                                                    →
                                                </span>
                                            </Link>
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    toggleDropdown(item.label);
                                                }}
                                                className="
                          p-3
                          text-white/90 
                          hover:text-white 
                          hover:bg-white/10
                          rounded-lg
                          cursor-pointer
                          transition-all
                          duration-300
                        "
                                            >
                                                <ChevronDown
                                                    className={`
                            transition-transform 
                            duration-300
                            ${openDropdown === item.label ? 'rotate-180' : ''}
                          `}
                                                />
                                            </button>
                                        </div>

                                        {/* Dropdown Submenu */}
                                        <AnimatePresence>
                                            {openDropdown === item.label && (
                                                <motion.ul
                                                    initial={{ opacity: 0, height: 0 }}
                                                    animate={{ opacity: 1, height: 'auto' }}
                                                    exit={{ opacity: 0, height: 0 }}
                                                    className="pl-8 space-y-2 mt-2"
                                                >
                                                    {item.subItems.map((subItem) => (
                                                        <li key={subItem.href}>
                                                            <Link
                                                                href={subItem.href}
                                                                className={`
                                  flex items-center
                                  ${isActive(subItem.href) ? 'text-white bg-white/20' : 'text-white/80 hover:text-white hover:bg-white/10'}
                                  px-4 py-2 
                                  rounded-lg 
                                  transition-all 
                                  duration-300
                                  group
                                `}
                                                            >
                                                                {subItem.label}
                                                                <span
                                                                    className="
                                    ml-auto 
                                    opacity-0 
                                    group-hover:opacity-100 
                                    transition-opacity 
                                    duration-300
                                    text-white/50
                                  "
                                                                >
                                                                    →
                                                                </span>
                                                            </Link>
                                                        </li>
                                                    ))}
                                                </motion.ul>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                ) : (
                                    <Link
                                        href={item.href}
                                        className={`
                      flex items-center gap-3 
                      ${isActive(item.href) ? 'text-white bg-white/20' : 'text-white/90 hover:text-white hover:bg-white/10'}
                      px-4 py-3 
                      rounded-lg 
                      transition-all 
                      duration-300 
                      group
                    `}
                                    >
                                        {item.icon}
                                        <span className="font-medium">{item.label}</span>
                                        <span
                                            className="
                        ml-auto 
                        opacity-0 
                        group-hover:opacity-100 
                        transition-opacity 
                        duration-300
                        text-white/50
                      "
                                        >
                                            →
                                        </span>
                                    </Link>
                                )}
                            </li>
                        ))}
                    </ul>
                </nav>
            </div>
        );
    };

    return (
        <>
            {/* Navbar Component */}
            <div className="mx-4 sm:mx-20">
                <nav
                    className={`fixed top-4 left-4 right-4 z-40 rounded-3xl transition-all duration-300 ${isScrolled
                        ? "backdrop-blur-sm bg-white/10 shadow-lg border border-white/20"
                        : "bg-transparent"
                        }`}
                >
                    <div className="flex justify-between items-center py-4 px-6 sm:px-24">
                        <div className="flex items-center gap-3">
                            {/* Sidebar Toggle Button */}
                            <button
                                onClick={toggleSidebar}
                                className="
                  text-white 
                  hover:bg-white/20 
                  p-2 
                  cursor-pointer
                  rounded-full 
                  transition-colors
                  mr-2
                "
                                aria-label="Toggle sidebar"
                            >
                                <Menu className="w-6 h-6" />
                            </button>
                            <Link href="/" className='flex flex-row gap-3'>
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="28"
                                    height="28"
                                    viewBox="0 0 24 24"
                                    fill="url(#navGradientColor)"
                                    className="sm:w-8 sm:h-8"
                                >
                                    <defs>
                                        <linearGradient id="navGradientColor" x1="0%" y1="0%" x2="100%" y2="100%">
                                            <stop offset="0%" stopColor="#4665ED" />
                                            <stop offset="100%" stopColor="#FFFFFF" />
                                        </linearGradient>
                                    </defs>
                                    <path d="M19 2H8a2 2 0 0 0-2 2v3h2V4h11v16H8v-3H6v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2Zm-7 13H4v-2h8v2Zm4-4H4V9h12v2ZM4 7h12V5H4v2Z" />
                                </svg>

                                <span
                                    className="text-xl sm:text-2xl font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white"
                                >
                                    AI Invoice
                                </span>
                            </Link>
                        </div>

                        <div className="flex items-center backdrop-blur-md bg-white/10 border border-white/20 rounded-full px-3 py-2 sm:px-4 sm:py-2 shadow-lg w-32 sm:w-100">
                            <input
                                type="text"
                                placeholder={isMobile ? "Search..." : "Search by firm, client, or invoice #"}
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
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M10 18a8 8 0 100-16 8 8 0 000 16z" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </nav >
            </div >

            {/* Sidebar Component */}
            {/* Mobile View */}
            {
                isMobile ? (
                    <AnimatePresence>
                        {isSidebarOpen && (
                            <motion.div
                                initial={{
                                    width: 0,
                                    opacity: 0,
                                    left: 0,
                                    x: "-100%"
                                }}
                                animate={{
                                    width: 'calc(100% - 32px)',
                                    opacity: 1,
                                    left: 16, // equivalent to left-4 when open
                                    x: 0
                                }}
                                exit={{
                                    width: 0,
                                    opacity: 0,
                                    left: 0,
                                    x: "-100%"
                                }}
                                transition={{ type: 'tween', duration: 0.3 }}
                                className={`
                fixed top-4 bottom-4 
                bg-white/10 
                backdrop-blur-xl 
                shadow-2xl 
                z-[9999]
                rounded-3xl 
                border border-white/20
                overflow-hidden
              `}
                                ref={sidebarRef}
                            >
                                {renderSidebarContent()}
                            </motion.div>
                        )}
                    </AnimatePresence>
                ) : (
                    // Desktop/Tablet View
                    <AnimatePresence>
                        {isSidebarOpen && (
                            <motion.div
                                initial={{
                                    opacity: 0,
                                    x: "-100%"
                                }}
                                animate={{
                                    opacity: 1,
                                    x: 0
                                }}
                                exit={{
                                    opacity: 0,
                                    x: "-100%"
                                }}
                                transition={{ type: 'tween', duration: 0.3 }}
                                className={`
                fixed top-4 left-4 bottom-4 
                bg-white/10 
                backdrop-blur-xl 
                shadow-2xl 
                z-[9999]
                rounded-3xl 
                border border-white/20
                overflow-hidden
                w-[300px]
              `}
                                ref={sidebarRef}
                            >
                                {renderSidebarContent()}
                            </motion.div>
                        )}
                    </AnimatePresence>
                )
            }
        </>
    );
};

export default Navigation;