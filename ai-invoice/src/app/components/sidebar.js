"use client";
import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, ChevronDown, X, LayoutDashboard, UploadCloud, Loader, LogsIcon, BookImage, FolderSync, Receipt, Building } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const Sidebar = ({ isOpen, onClose }) => {
  const [isMobile, setIsMobile] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const sidebarRef = useRef(null);
  const menuItemsRef = useRef([]);
  const pathname = usePathname();

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const menuItems = [
    {
      icon: <UploadCloud className="w-5 h-5" />,
      label: "Upload Documents",
      href: "/upload-documents",
    },
    // {
    //   icon: <FolderSync className="w-5 h-5" />,
    //   label: "Payment Synchronization",
    //   href: "/synchronize-payment",
    // },
    {
      icon: <LayoutDashboard className="w-5 h-5" />,
      label: "Dashboard",
      href: "/dashboard",
    },
    // {
    //   icon: <Receipt className="w-5 h-5" />,
    //   label: "Transactions",
    //   href: "/transactions",
    //   hasDropdown: true,
    //   subItems: [
    //     { label: "Sales Transactions", href: "/sales-transactions" },
    //     { label: "Purchase Transactions", href: "/purchase-transactions" },
    //     { label: "Other Transactions", href: "/other-transactions" },
    //   ],
    // },
    // {
    //   icon: <FileText className="w-5 h-5" />,
    //   label: "Documents",
    //   href: "/documents",
    //   hasDropdown: true,
    //   subItems: [
    //     { label: "Sales Invoices", href: "/sales-invoice" },
    //     { label: "Purchase Invoices", href: "/purchase-invoice" },
    //     { label: "Bank Statements", href: "/bank-statement" },
    //   ],
    // },
    {
      icon: <FileText className="w-5 h-5" />,
      label: "Documents",
      href: "/documents",
      hasDropdown: true,
      subItems: [
        { label: "Sales Invoice", href: "/sales-invoice-logs" },
        { label: "Purchase Invoice", href: "/purchase-invoice-logs" },
        { label: "Bank Statement", href: "/bank-statement-logs" },
        { label: "Sales Transactions", href: "/sales-transactions" },
        { label: "Purchase Transactions", href: "/purchase-transactions" },
        { label: "Other Transactions", href: "/other-transactions" },
      ],
    },
    {
      icon: <Building className="w-5 h-5" />,
      label: "Company",
      href: "/company",
      hasDropdown: true,
      subItems: [
        { label: "Create Company", href: "/create-company" },
        { label: "List Company", href: "/list-company" },
      ],
    },
    {
      icon: <BookImage className="w-5 h-5" />,
      label: "Export File",
      href: "/export-file",
    },
  ];

  useEffect(() => {
    menuItems.forEach((item) => {
      if (item.hasDropdown && item.subItems) {
        const isInSubPath = item.subItems.some(
          (subItem) => pathname === subItem.href
        );

        if (isInSubPath) {
          setOpenDropdown(item.label);
        }
      }
    });
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        isOpen &&
        sidebarRef.current &&
        !sidebarRef.current.contains(event.target) &&
        isMobile
      ) {
        onClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, isMobile, onClose]);

  const toggleDropdown = (label) => {
    setOpenDropdown(openDropdown === label ? null : label);
  };

  const isActive = (href) => {
    return pathname === href || pathname.startsWith(href + "/");
  };

  const renderSidebarContent = () => {
    return (
      <div className="relative h-full flex flex-col p-5 overflow-y-auto custom-scroll">
        <button
          onClick={onClose}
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
        <div className="flex items-center gap-4 mb-8 mt-12">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="32"
            height="32"
            viewBox="0 0 24 24"
            fill="url(#gradientColor)"
            className="w-16 h-16"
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
          <span className="text-xl sm:text-2xl font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white">
            AI Document Reading | Jacksonciek
          </span>
        </div>
        <nav className="flex-grow">
          <ul className="space-y-4">
            {menuItems.map((item, index) => (
              <li
                key={item.href}
                ref={(el) => (menuItemsRef.current[index] = el)}
              >
                {item.hasDropdown ? (
                  <div>
                    <div className="flex items-center">
                      <Link
                        href={item.href}
                        className={`
                          flex items-center gap-3 
                          ${
                            isActive(item.href)
                              ? "text-white bg-white/20"
                              : "text-white/90 hover:text-white hover:bg-white/10"
                          }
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
                            ${openDropdown === item.label ? "rotate-180" : ""}
                          `}
                        />
                      </button>
                    </div>
                    <AnimatePresence>
                      {openDropdown === item.label && (
                        <motion.ul
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="pl-8 space-y-2 mt-2"
                        >
                          {item.subItems.map((subItem) => (
                            <li key={subItem.href}>
                              <Link
                                href={subItem.href}
                                className={`
                                  flex items-center
                                  ${
                                    isActive(subItem.href)
                                      ? "text-white bg-white/20"
                                      : "text-white/80 hover:text-white hover:bg-white/10"
                                  }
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
                      ${
                        isActive(item.href)
                          ? "text-white bg-white/20"
                          : "text-white/90 hover:text-white hover:bg-white/10"
                      }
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
      <style jsx global>{`
        .custom-scroll::-webkit-scrollbar {
          display: none; /* Hide scrollbar for Chrome, Safari and Opera */
        }
        .custom-scroll {
          -ms-overflow-style: none; /* Hide scrollbar for IE and Edge */
          scrollbar-width: none; /* Hide scrollbar for Firefox */
        }
      `}</style>
      {isMobile ? (
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{
                width: 0,
                opacity: 0,
                left: 0,
                x: "-100%",
              }}
              animate={{
                width: "calc(100% - 32px)",
                opacity: 1,
                left: 16,
                x: 0,
              }}
              exit={{
                width: 0,
                opacity: 0,
                left: 0,
                x: "-100%",
              }}
              transition={{ type: "tween", duration: 0.3 }}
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
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{
                opacity: 0,
                x: "-100%",
              }}
              animate={{
                opacity: 1,
                x: 0,
              }}
              exit={{
                opacity: 0,
                x: "-100%",
              }}
              transition={{ type: "tween", duration: 0.3 }}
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
      )}
    </>
  );
};

export default Sidebar;
