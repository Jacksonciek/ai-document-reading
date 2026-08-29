// invoice.js
"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import PopUpComponent from "./popUp";

const InvoiceComponent = ({ searchTerm = "" }) => {
  const [allInvoices, setAllInvoices] = useState([]);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [expandedRows, setExpandedRows] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [uploadStatus, setUploadStatus] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const invoicesPerPage = 5;
  const tableRef = useRef(null);
  const rowRefs = useRef([]);
  const tableBodyRef = useRef(null);
  const headerRef = useRef(null);
  const fileInputRef = useRef(null);

  // Fetch invoice data from API on component mount
  const fetchInvoices = async () => {
    try {
      setIsLoading(true);
      const apiUrl = `${process.env.NEXT_PUBLIC_API_HOST}/api/invoices`;
      console.log("Attempting to fetch from:", apiUrl);

      const response = await fetch(apiUrl);
      console.log("Response status:", response.status);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();

      // Transform the API data to match the expected format
      const transformedInvoices = data.data.map((invoice) => ({
        firm: invoice.firm_name,
        client: invoice.client_name,
        invoiceNumber: invoice.invoice_number,
        date: invoice.invoice_date,
        dueDate: invoice.due_date,
        items: invoice.items.map((item) => ({
          name: item.item_name,
          description: item.item_desc,
          quantity: item.item_qty,
          unitPrice: item.item_price,
          total: item.item_price * item.item_qty,
        })),
        subtotal: invoice.items.reduce(
          (sum, item) => sum + item.item_price * item.item_qty,
          0
        ),
        taxRate: invoice.tax?.[0]?.tax_amount
          ? invoice.tax[0].tax_amount * 100
          : 0,
        taxAmount:
          invoice.items.reduce(
            (sum, item) => sum + item.item_price * item.item_qty,
            0
          ) * (invoice.tax?.[0]?.tax_amount || 0),
        totalAmount: invoice.total_invoice,
      }));

      setAllInvoices(transformedInvoices);
      setFilteredInvoices(transformedInvoices);
      setError(null);
    } catch (err) {
      console.error("Error fetching invoices:", err);
      setError(err.message);
      setAllInvoices([]);
      setFilteredInvoices([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  // Handle file upload
  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    try {
      setIsUploading(true);
      setUploadStatus("Uploading invoice document...");

      const formData = new FormData();
      formData.append("file", file);
      const API_HOST =
      process.env.NEXT_PUBLIC_API_HOST;
      const uploadUrl =
        `${API_HOST}/api/invoices/upload`;
      const response = await fetch(uploadUrl, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Upload failed with status: ${response.status}`);
      }

      const result = await response.json();
      setUploadStatus(`Successfully uploaded "${file.name}"`);

      // Refresh invoice list
      await fetchInvoices();

      // Clear the file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      // Clear upload status after 3 seconds
      setTimeout(() => setUploadStatus(null), 3000);
    } catch (err) {
      console.error("Error uploading file:", err);
      setUploadStatus(`Upload failed: ${err.message}`);

      // Clear error status after 5 seconds
      setTimeout(() => setUploadStatus(null), 5000);
    } finally {
      setIsUploading(false);
    }
  };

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
    setCurrentPage(1);
    setExpandedRows({});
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

    if (isAnimating) return;

    rowRefs.current = rowRefs.current.slice(0, currentInvoices.length);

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
  }, [currentInvoices, currentPage, isAnimating]);

  const toggleRowDetails = (id) => {
    setExpandedRows((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const handleSelectInvoice = (invoice) => {
    setSelectedInvoice(invoice);
    setIsModalOpen(true);
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
    }).format(amount);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString("id-ID", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const changePage = (pageNumber) => {
    setIsAnimating(true);
    setExpandedRows({});

    if (tableRef.current) {
      tableRef.current.scrollIntoView({ behavior: "smooth", block: "start" });

      setTimeout(() => {
        setCurrentPage(pageNumber);
        setTimeout(() => setIsAnimating(false), 100);
      }, 300);
    } else {
      setCurrentPage(pageNumber);
      setTimeout(() => setIsAnimating(false), 100);
    }
  };

  const renderPaginationButtons = () => {
    const buttons = [];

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

    for (let i = 1; i <= totalPages; i++) {
      if (
        i === 1 ||
        i === totalPages ||
        (i >= currentPage - 1 && i <= currentPage + 1) ||
        totalPages <= 7
      ) {
        buttons.push(
          <button
            key={i}
            onClick={() => changePage(i)}
            className={`px-3 py-1 mx-1 rounded-md ${
              currentPage === i
                ? "bg-blue-500 text-white"
                : "bg-blue-700/30 hover:bg-blue-600/50 cursor-pointer text-white"
            }`}
          >
            {i}
          </button>
        );
      } else if (i === currentPage - 2 || i === currentPage + 2) {
        buttons.push(
          <span key={`ellipsis-${i}`} className="px-2 text-white">
            ...
          </span>
        );
      }
    }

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

  if (isLoading) {
    return (
      <div className="w-full flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full text-center py-8 text-red-400">
        <p className="text-xl">Error loading invoices</p>
        <p className="text-gray-400 mt-2">{error}</p>
        <button
          onClick={() => fetchInvoices()}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="w-full" ref={tableRef}>
      <div className="flex justify-between items-center mb-8">
        <div className="flex flex-col">
          <div className="flex flex-row text-3xl items-center gap-3 ">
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
          <p className="text-white mt-2 font-semibold text-lg">
            Welcome to the AI Invoice Generator
          </p>
        </div>
        {/* <div className="flex flex-row gap-6">
          <button
            className={`px-4 py-4 ${
              isUploading ? "bg-blue-400" : "bg-blue-500"
            } text-white cursor-pointer rounded-2xl font-semibold hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 transition-colors`}
          >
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
              {isUploading ? "Uploading..." : "Upload Invoice"}
              <input
                id="file-upload"
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept=".pdf,image/*"
                onChange={handleFileUpload}
                disabled={isUploading}
              />
            </label>
          </button>

          <button
            onClick={() =>
              allInvoices.length > 0 && handleSelectInvoice(allInvoices[0])
            }
            disabled={allInvoices.length === 0}
            className={`px-4 py-4 ${
              allInvoices.length > 0
                ? "bg-green-500 hover:bg-green-600"
                : "bg-green-700/50 cursor-not-allowed"
            } text-white cursor-pointer rounded-2xl font-semibold focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 transition-colors flex items-center`}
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
        </div> */}
      </div>

      {/* Upload Status Message */}
      {uploadStatus && (
        <div
          className={`mb-6 p-4 rounded-lg ${
            uploadStatus.includes("Successfully")
              ? "bg-green-700/30 text-green-300"
              : "bg-yellow-700/30 text-yellow-300"
          }`}
        >
          <div className="flex items-center">
            {uploadStatus.includes("Successfully") ? (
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
                  d="M5 13l4 4L19 7"
                />
              </svg>
            ) : (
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
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            )}
            <span>{uploadStatus}</span>
          </div>
        </div>
      )}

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

      <div className="w-full overflow-hidden">
        {filteredInvoices.length > 0 ? (
          <div className="w-full relative">
            <table className="w-full border-collapse">
              <thead ref={headerRef} className="sticky top-20 z-10">
                <tr className="bg-gradient-to-r from-blue-900/80 to-indigo-900/80 backdrop-blur-md text-white">
                  <th className="px-4 py-4 text-center rounded-tl-lg">Firm</th>
                  <th className="px-4 py-4 text-center">Client</th>
                  <th className="px-4 py-4 text-center">Invoice #</th>
                  <th className="px-4 py-4 text-center hidden md:table-cell">
                    Due Date
                  </th>
                  <th className="px-4 py-4 text-center">Total Amount</th>
                  <th className="px-4 py-4 text-center rounded-tr-lg">
                    Actions
                  </th>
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
                  {currentInvoices.map((invoice, index) => {
                    const isExpanded =
                      expandedRows[invoice.invoiceNumber] || false;

                    return (
                      <tr
                        key={invoice.invoiceNumber}
                        ref={(el) => (rowRefs.current[index] = el)}
                        className="transition-all duration-300 hover:bg-white/5"
                        style={{ opacity: 0 }}
                      >
                        <td colSpan={6} className="p-0">
                          <div
                            className={`bg-white/5 backdrop-blur-sm border border-white/10 rounded-lg shadow-lg mb-4 overflow-hidden transition-all duration-300 ${
                              isExpanded ? "transform scale-[1.02]" : ""
                            }`}
                          >
                            <div className="grid md:grid-cols-6 grid-cols-4 items-center p-4">
                              <div className="text-white font-medium text-center">
                                {invoice.firm}
                              </div>
                              <div className="text-gray-300 text-center">
                                {invoice.client}
                              </div>
                              <div className="text-blue-400 text-center">
                                {invoice.invoiceNumber}
                              </div>
                              <div className="hidden md:block text-gray-300 text-center">
                                {formatDate(invoice.dueDate)}
                              </div>
                              <div className="text-green-400 text-center font-semibold">
                                {formatCurrency(invoice.totalAmount)}
                              </div>
                              <div className="text-center flex justify-center space-x-2">
                                <button
                                  onClick={() =>
                                    toggleRowDetails(invoice.invoiceNumber)
                                  }
                                  className="px-3 py-2 cursor-pointer bg-blue-700 hover:bg-blue-600 text-white rounded-md transition-colors"
                                >
                                  {isExpanded ? "Hide Details" : "Show Details"}
                                </button>
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="bg-gray-900/50 border-t border-white/10 p-6 animate-fadeIn">
                                <div className="grid grid-cols-2 gap-4 mb-4">
                                  <div>
                                    <p className="text-gray-400">
                                      Invoice Date:
                                      <span className="text-white ml-2">
                                        {formatDate(invoice.date)}
                                      </span>
                                    </p>
                                    <p className="text-gray-400">
                                      Due Date:
                                      <span className="text-white ml-2">
                                        {formatDate(invoice.dueDate)}
                                      </span>
                                    </p>
                                  </div>
                                  <div className="text-right">
                                    <p className="text-gray-400">
                                      Subtotal:
                                      <span className="text-white ml-2">
                                        {formatCurrency(invoice.subtotal)}
                                      </span>
                                    </p>
                                    <p className="text-gray-400">
                                      Tax ({invoice.taxRate}%):
                                      <span className="text-white ml-2">
                                        {formatCurrency(invoice.taxAmount)}
                                      </span>
                                    </p>
                                    <p className="text-gray-400 font-bold">
                                      Total:
                                      <span className="text-green-400 ml-2">
                                        {formatCurrency(invoice.totalAmount)}
                                      </span>
                                    </p>
                                  </div>
                                </div>

                                <h3 className="text-xl font-semibold text-white mb-3">
                                  Items
                                </h3>
                                <table className="w-full">
                                  <thead>
                                    <tr className="border-b border-white/20 text-gray-400">
                                      <th className="text-left py-2">Name</th>
                                      <th className="text-left py-2">
                                        Description
                                      </th>
                                      <th className="text-center py-2">Qty</th>
                                      <th className="text-right py-2">
                                        Unit Price
                                      </th>
                                      <th className="text-right py-2">Total</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {invoice.items.map((item, i) => (
                                      <tr
                                        key={i}
                                        className="border-b border-white/10 text-white"
                                      >
                                        <td className="py-3">{item.name}</td>
                                        <td className="py-3">
                                          {item.description}
                                        </td>
                                        <td className="py-3 text-center">
                                          {item.quantity}
                                        </td>
                                        <td className="py-3 text-right">
                                          {formatCurrency(item.unitPrice)}
                                        </td>
                                        <td className="py-3 text-right">
                                          {formatCurrency(item.total)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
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
              <p className="text-xl text-white">No documents found</p>
            </div>
          )
        )}
      </div>

      {filteredInvoices.length > 0 && (
        <div className="flex justify-center items-center mt-7 mb-7">
          {!isAnimating && renderPaginationButtons()}
          {isAnimating && (
            <div className="px-4 py-2 bg-blue-700/30 rounded-md text-white">
              Loading...
            </div>
          )}
        </div>
      )}

      {filteredInvoices.length > 0 && (
        <div className="text-center text-gray-400">
          Showing {indexOfFirstInvoice + 1}-
          {Math.min(indexOfLastInvoice, filteredInvoices.length)} of{" "}
          {filteredInvoices.length} invoices
        </div>
      )}

      <PopUpComponent
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create Journal"
        invoiceData={selectedInvoice}
      >
        <div className="bg-gray-700/30 p-4 rounded-lg mt-2">
          <p className="text-sm text-gray-300">
            The journal will be generated based on the selected date range
          </p>
        </div>
      </PopUpComponent>
    </div>
  );
};

export default InvoiceComponent;
