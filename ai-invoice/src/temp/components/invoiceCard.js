// invoiceCard.js
"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import PopUpComponent from "./popUp";

// Mock data to populate multiple cards for GSAP animation demo
const generateInvoices = (count) => {
  const clients = [
    "Tech Solutions Inc.",
    "Global Enterprises",
    "Innovative Systems",
    "Dynamic Marketing",
    "Premier Services",
    "Elite Consulting",
    "Alpha Industries",
    "NextGen Software",
    "Strategic Partners",
    "Horizon Group",
  ];

  const firms = [
    "Acme Consulting Ltd.",
    "Summit Advisors",
    "Pinnacle Solutions",
    "Vanguard Associates",
    "Prestige Consulting",
  ];

  return Array(count)
    .fill()
    .map((_, index) => ({
      firm: firms[index % firms.length],
      client: clients[index % clients.length],
      invoiceNumber: `INV-${1001 + index}`,
      date: `May ${(index % 28) + 1}, 2025`,
      dueDate: `May ${((index % 28) + 15) % 30 || 30}, 2025`,
      items: [
        {
          description: "Consulting Hours",
          quantity: 5 + (index % 10),
          unitPrice: 100.0,
          total: (5 + (index % 10)) * 100,
        },
        {
          description: "Report Preparation",
          quantity: 1,
          unitPrice: 250.0,
          total: 250.0,
        },
        {
          description: "Follow-up Support",
          quantity: 2 + (index % 5),
          unitPrice: 75.0,
          total: (2 + (index % 5)) * 75,
        },
      ],
      subtotal: 0, // Will be calculated
      taxRate: 13,
      taxAmount: 0, // Will be calculated
      totalAmount: 0, // Will be calculated
    }))
    .map((invoice) => {
      // Calculate totals
      invoice.subtotal = invoice.items.reduce(
        (sum, item) => sum + item.total,
        0
      );
      invoice.taxAmount = invoice.subtotal * (invoice.taxRate / 100);
      invoice.totalAmount = invoice.subtotal + invoice.taxAmount;
      return invoice;
    });
};

const InvoiceCardComponent = ({ searchTerm = "" }) => {
  const [allInvoices] = useState(generateInvoices(30));
  const [filteredInvoices, setFilteredInvoices] = useState(allInvoices);
  const [expandedCards, setExpandedCards] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const invoicesPerPage = 5;
  const containerRef = useRef(null);
  const cardRefs = useRef([]);

  // Filter invoices based on search term
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredInvoices(allInvoices);
    } else {
      const term = searchTerm.toLowerCase().trim();
      const filtered = allInvoices.filter(
        (invoice) =>
          invoice.firm.toLowerCase().includes(term) ||
          invoice.client.toLowerCase().includes(term) ||
          invoice.invoiceNumber.toLowerCase().includes(term)
      );
      setFilteredInvoices(filtered);
    }
    setCurrentPage(1); // Reset to first page when search term changes
    setExpandedCards({}); // Close all expanded cards when search term changes
  }, [searchTerm, allInvoices]);

  // Calculate pagination values
  const indexOfLastInvoice = currentPage * invoicesPerPage;
  const indexOfFirstInvoice = indexOfLastInvoice - invoicesPerPage;
  const currentInvoices = filteredInvoices.slice(
    indexOfFirstInvoice,
    indexOfLastInvoice
  );
  const totalPages = Math.ceil(filteredInvoices.length / invoicesPerPage);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    // Don't run animation while changing pages
    if (isAnimating) return;

    // Reset cardRefs when page changes
    cardRefs.current = cardRefs.current.slice(0, currentInvoices.length);

    // Clean up previous ScrollTriggers and animations
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
    gsap.killTweensOf(cardRefs.current);

    if (cardRefs.current.length > 0 && containerRef.current) {
      // Set initial state for all cards
      gsap.set(cardRefs.current, {
        opacity: 0,
        y: 30,
        scale: 0.95,
      });

      // Create a master timeline for all card animations
      const masterTl = gsap.timeline({
        defaults: {
          ease: "power3.out",
          duration: 0.6,
        },
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top 80%",
          end: "bottom top",
          toggleActions: "play none none none",
          markers: false,
        },
      });

      // Add staggered animations to the timeline
      cardRefs.current.forEach((card, index) => {
        if (card) {
          masterTl.to(
            card,
            {
              opacity: 1,
              y: 0,
              scale: 1,
              delay: index * 0.05, // Stagger effect
            },
            index * 0.03
          ); // Overlap animations slightly
        }
      });

      // Create individual ScrollTriggers for smoother re-triggering
      cardRefs.current.forEach((card, index) => {
        if (card) {
          ScrollTrigger.create({
            trigger: card,
            start: "top 85%",
            onEnter: () => {
              gsap.to(card, {
                opacity: 1,
                y: 0,
                scale: 1,
                duration: 0.5,
                ease: "power2.out",
              });
            },
            onLeaveBack: () => {
              gsap.to(card, {
                opacity: 0,
                y: 30,
                scale: 0.95,
                duration: 0.3,
              });
            },
          });
        }
      });
    }

    return () => {
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
      gsap.killTweensOf(cardRefs.current);
    };
  }, [currentInvoices, currentPage, isAnimating]);

  const toggleCardDetails = (id) => {
    setExpandedCards((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
    }).format(amount);
  };

  const changePage = (pageNumber) => {
    // Set animating state to prevent multiple page changes
    setIsAnimating(true);

    // Collapse all expanded cards when changing pages
    setExpandedCards({});

    // Scroll to top of container first
    if (containerRef.current) {
      containerRef.current.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });

      // Short delay to ensure smooth transition
      setTimeout(() => {
        setCurrentPage(pageNumber);
        // Allow animations after a slight delay
        setTimeout(() => setIsAnimating(false), 100);
      }, 300);
    } else {
      setCurrentPage(pageNumber);
      setTimeout(() => setIsAnimating(false), 100);
    }
  };

  const renderPaginationButtons = () => {
    const buttons = [];

    // Previous button
    buttons.push(
      <button
        key="prev"
        onClick={() => currentPage > 1 && changePage(currentPage - 1)}
        disabled={currentPage === 1}
        className={`px-3 py-1 mx-1 rounded-md ${
          currentPage === 1
            ? "bg-gray-700 text-gray-400 cursor-not-allowed"
            : "bg-blue-700/50 hover:bg-blue-600/50 cursor-pointer text-white"
        }`}
      >
        &laquo;
      </button>
    );

    // Page number buttons - simplified for mobile
    if (totalPages <= 5) {
      // Show all pages if 5 or fewer
      for (let i = 1; i <= totalPages; i++) {
        buttons.push(
          <button
            key={i}
            onClick={() => changePage(i)}
            className={`px-3 py-1 mx-1 rounded-md ${
              currentPage === i
                ? "bg-blue-500 text-white"
                : "bg-blue-700/30 hover:bg-blue-600/50 text-white"
            }`}
          >
            {i}
          </button>
        );
      }
    } else {
      // Show first, current, and last page with ellipsis
      buttons.push(
        <button
          key={1}
          onClick={() => changePage(1)}
          className={`px-3 py-1 mx-1 rounded-md ${
            currentPage === 1
              ? "bg-blue-500 text-white"
              : "bg-blue-700/30 hover:bg-blue-600/50 text-white"
          }`}
        >
          1
        </button>
      );

      if (currentPage > 2) {
        buttons.push(
          <span key="ellipsis-start" className="px-1 text-white">
            ...
          </span>
        );
      }

      if (currentPage !== 1 && currentPage !== totalPages) {
        buttons.push(
          <button
            key={currentPage}
            onClick={() => changePage(currentPage)}
            className="px-3 py-1 mx-1 rounded-md bg-blue-500 text-white"
          >
            {currentPage}
          </button>
        );
      }

      if (currentPage < totalPages - 1) {
        buttons.push(
          <span key="ellipsis-end" className="px-1 text-white">
            ...
          </span>
        );
      }

      buttons.push(
        <button
          key={totalPages}
          onClick={() => changePage(totalPages)}
          className={`px-3 py-1 mx-1 rounded-md ${
            currentPage === totalPages
              ? "bg-blue-500 text-white"
              : "bg-blue-700/30 hover:bg-blue-600/50 cursor-pointer text-white"
          }`}
        >
          {totalPages}
        </button>
      );
    }

    // Next button
    buttons.push(
      <button
        key="next"
        onClick={() => currentPage < totalPages && changePage(currentPage + 1)}
        disabled={currentPage === totalPages}
        className={`px-3 py-1 mx-1 rounded-md ${
          currentPage === totalPages
            ? "bg-gray-700 text-gray-400 cursor-not-allowed"
            : "bg-blue-700/50 hover:bg-blue-600/50 cursor-pointer text-white"
        }`}
      >
        &raquo;
      </button>
    );

    return buttons;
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


  return (
    <div className="w-full" ref={containerRef}>
      <div className="flex flex-col">
        <div className="flex flex-col">
          <div className="flex text-3xl items-center gap-3 mb-8">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="url(#gradientColor)"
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

            <span className="font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white">
              AI Invoice
            </span>
          </div>
          <p className="text-white mb-6 mt-[-4%] font-semibold text-lg">
            Welcome to the AI Invoice Generator
          </p>
        </div>
        <div className="flex flex-col gap-6 justify-center mb-6">
          {/* Upload Knowledge Button */}
          <button className="px-4 py-4 bg-blue-500 text-white rounded-2xl font-semibold text-center hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 transition-colors">
            <label
              htmlFor="file-upload"
              className="cursor-pointer flex items-center"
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
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
              Upload Knowledge
              <input id="file-upload" type="file" className="hidden" />
            </label>
          </button>

          <button
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-4 bg-green-500 text-white rounded-2xl font-semibold text-center hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 transition-colors flex items-center"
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
                d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            Create Journal
          </button>
        </div>
      </div>

      {searchTerm.trim() !== "" && (
        <div className="mb-6 text-white">
          <p>
            {filteredInvoices.length}{" "}
            {filteredInvoices.length === 1 ? "invoice" : "invoices"} found
            matching &quot;{searchTerm}&quot;
          </p>
        </div>
      )}

      {noResultsMessage()}

      <div className="w-full">
        {filteredInvoices.length > 0 && (
          <div className="space-y-4">
            {currentInvoices.map((invoice, index) => {
              const isExpanded = expandedCards[invoice.invoiceNumber] || false;

              return (
                <div
                  key={invoice.invoiceNumber}
                  ref={(el) => (cardRefs.current[index] = el)}
                  className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-lg shadow-lg overflow-hidden transition-all duration-300"
                  style={{ opacity: 0 }} // Start invisible for GSAP
                >
                  {/* Card Header */}
                  <div className="p-4">
                    <div className="flex justify-between items-center mb-2">
                      <h3 className="text-white font-medium">{invoice.firm}</h3>
                      <span className="text-blue-400 text-sm">
                        {invoice.invoiceNumber}
                      </span>
                    </div>

                    <div className="text-gray-300 text-sm mb-3">
                      Client: {invoice.client}
                    </div>

                    <div className="flex justify-between items-center">
                      <div className="text-gray-400 text-sm">
                        Due: {invoice.dueDate}
                      </div>
                      <div className="text-green-400 font-semibold">
                        {formatCurrency(invoice.totalAmount)}
                      </div>
                    </div>

                    <button
                      onClick={() => toggleCardDetails(invoice.invoiceNumber)}
                      className="w-full mt-4 px-4 py-2 bg-blue-700/50 cursor-pointer hover:bg-blue-600/50 text-white rounded-md transition-colors text-center"
                    >
                      {isExpanded ? "Hide Details" : "Show Details"}
                    </button>
                  </div>

                  {/* Expanded details */}
                  {isExpanded && (
                    <div className="bg-gray-900/50 border-t border-white/10 p-4 animate-fadeIn">
                      <div className="grid grid-cols-2 gap-2 mb-4">
                        <div>
                          <p className="text-gray-400 text-sm">
                            Invoice Date:{" "}
                            <span className="text-white">{invoice.date}</span>
                          </p>
                          <p className="text-gray-400 text-sm">
                            Due Date:{" "}
                            <span className="text-white">
                              {invoice.dueDate}
                            </span>
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-gray-400 text-sm">
                            Subtotal:{" "}
                            <span className="text-white">
                              {formatCurrency(invoice.subtotal)}
                            </span>
                          </p>
                          <p className="text-gray-400 text-sm">
                            Tax ({invoice.taxRate}%):{" "}
                            <span className="text-white">
                              {formatCurrency(invoice.taxAmount)}
                            </span>
                          </p>
                        </div>
                      </div>

                      <h3 className="text-lg font-semibold text-white mb-2">
                        Items
                      </h3>
                      <div className="space-y-3">
                        {invoice.items.map((item, i) => (
                          <div
                            key={i}
                            className="border-b border-white/10 pb-2"
                          >
                            <div className="flex justify-between">
                              <span className="text-white">
                                {item.description}
                              </span>
                              <span className="text-white font-medium">
                                {formatCurrency(item.total)}
                              </span>
                            </div>
                            <div className="flex justify-between text-sm text-gray-400">
                              <span>Qty: {item.quantity}</span>
                              <span>@ {formatCurrency(item.unitPrice)}</span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="mt-3 pt-2 border-t border-white/20 text-right">
                        <p className="text-green-400 font-bold">
                          Total: {formatCurrency(invoice.totalAmount)}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination - only show if we have results */}
      {filteredInvoices.length > 0 && (
        <div className="flex justify-center items-center mt-6 mb-4">
          {!isAnimating && renderPaginationButtons()}
          {isAnimating && (
            <div className="px-4 py-2 bg-blue-700/30 rounded-md text-white">
              Loading...
            </div>
          )}
        </div>
      )}

      {/* Pagination info - only show if we have results */}
      {filteredInvoices.length > 0 && (
        <div className="text-center text-gray-400 text-sm">
          Showing {indexOfFirstInvoice + 1}-
          {Math.min(indexOfLastInvoice, filteredInvoices.length)} of{" "}
          {filteredInvoices.length} invoices
        </div>
      )}
      <PopUpComponent
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create Journal"
        className="text-white"
      >
        <div className="bg-gray-50 p-4 rounded-lg">
          <p className="text-sm font-semibold text-gray-500">
            The invoice will be generated based on the current information.
          </p>
        </div>
      </PopUpComponent>
    </div>
  );
};

export default InvoiceCardComponent;
