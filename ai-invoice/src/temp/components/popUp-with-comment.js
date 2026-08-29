import { useState, useEffect } from "react";
import {
  Calendar,
  Clock,
  Download,
  Eye,
  RefreshCw,
  ArrowLeft,
} from "lucide-react";
import {
  generateInvoicePDF,
  downloadPDF,
  previewPDF,
  fetchInvoicesFromAPI,
} from "./pdfGenerator";

export default function PopUpComponent({
  isOpen,
  onClose,
  title,
  invoiceData,
  children,
}) {
  // Format initial date as mm/dd/yyyy
  const getInitialDate = () => {
    return "mm/dd/yyyy"; // Return placeholder instead of today's date
  };

  const [startDate, setStartDate] = useState(getInitialDate());
  const [endDate, setEndDate] = useState(getInitialDate());
  const [startTime, setStartTime] = useState("00:00");
  const [endTime, setEndTime] = useState("00:00");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedPDF, setGeneratedPDF] = useState(null);
  const [pdfId, setPdfId] = useState(
    `PDF-${Math.random().toString(36).substring(2, 10).toUpperCase()}`
  );
  const [error, setError] = useState(null);
  const [filteredData, setFilteredData] = useState(null);
  const [allInvoices, setAllInvoices] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [displayedTotal, setDisplayedTotal] = useState(0);
  const [displayedInvoiceCount, setDisplayedInvoiceCount] = useState(0);

  useEffect(() => {
    if (allInvoices.length > 0) {
      // Filter invoices based on selected date range
      const filtered = filterInvoicesByDate(allInvoices);
      setFilteredInvoices(filtered);

      // Update displayed total and count based on filtered invoices
      const total = filtered.reduce(
        (sum, inv) => sum + (inv.totalAmount || 0),
        0
      );
      setDisplayedTotal(total);
      setDisplayedInvoiceCount(filtered.length);
    }
  }, [startDate, endDate, startTime, endTime, allInvoices]);

  useEffect(() => {
    const processData = (data) => {
      // Process the data properly based on API structure
      const invoices = Array.isArray(data)
        ? data
        : Array.isArray(data.data)
        ? data.data
        : [data];
      const transformed = transformApiData(invoices);
      setAllInvoices(transformed);
      const totalAmount = transformed.reduce(
        (sum, invoice) => sum + (invoice.totalAmount || 0),
        0
      );

      // Count the number of invoices
      const invoiceCount = transformed.length;

      // Update state variables
      setDisplayedTotal(totalAmount);
      setDisplayedInvoiceCount(invoiceCount);
    };

    if (invoiceData?.data) {
      // Handle the case where invoiceData has a data property (API response format)
      processData(invoiceData.data);
    } else if (Array.isArray(invoiceData)) {
      // Handle the case where invoiceData is an array
      processData(invoiceData);
    } else if (invoiceData) {
      // Handle the case where invoiceData is a single object
      processData([invoiceData]);
    } else if (isOpen && !invoiceData) {
      // Fetch invoices if none are provided
      fetchInvoices();
    }
  }, [invoiceData, isOpen]);

  const filterInvoicesByDate = (invoices) => {
    if (startDate === getInitialDate() || endDate === getInitialDate()) {
      return invoices;
    }

    const start = new Date(formatToISO8601(startDate, startTime));
    const end = new Date(formatToISO8601(endDate, endTime));

    return invoices.filter((invoice) => {
      const invoiceDate = new Date(invoice.date);
      return invoiceDate >= start && invoiceDate <= end;
    });
  };

  const transformApiData = (data) => {
    if (!Array.isArray(data)) return [];

    return data.map((invoice) => ({
      firm: invoice.firm_name || "",
      client: invoice.client_name || "",
      invoiceNumber: invoice.invoice_number || "",
      date: invoice.invoice_date || new Date().toISOString(),
      dueDate: invoice.due_date || "",
      items: (invoice.items || []).map((item) => ({
        description: item.item_name || "",
        quantity: Number(item.item_qty) || 0,
        unitPrice: Number(item.item_price) || 0,
        total: (Number(item.item_price) || 0) * (Number(item.item_qty) || 0),
      })),
      subtotal: (invoice.items || []).reduce(
        (sum, item) => sum + (item.item_price || 0) * (item.item_qty || 0),
        0
      ),
      taxAmount:
        (invoice.tax?.[0]?.tax_amount || 0) *
        (invoice.items || []).reduce(
          (sum, item) => sum + (item.item_price || 0) * (item.item_qty || 0),
          0
        ),
      totalAmount: invoice.total_invoice || 0,
      rawInvoiceNumber: invoice.invoice_number, // Add raw invoice number for PDF display
    }));
  };

  const fetchInvoices = async () => {
    try {
      setIsLoading(true);
      const apiUrl = `${process.env.NEXT_PUBLIC_API_HOST}`;
      const response = await fetch(apiUrl);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();

      if (!data || !data.data || !Array.isArray(data.data)) {
        throw new Error("Invalid data format received from API");
      }

      const transformedInvoices = transformApiData(data.data);
      setAllInvoices(transformedInvoices);
      setFilteredInvoices(transformedInvoices);

      // Calculate the total from all invoices
      const totalAmount = transformedInvoices.reduce(
        (sum, invoice) => sum + (invoice.totalAmount || 0),
        0
      );
      setDisplayedTotal(totalAmount);
      setDisplayedInvoiceCount(transformedInvoices.length);

      setError(null);
    } catch (err) {
      console.error("Error fetching invoices in popup:", err);
      setError(`Failed to fetch invoices: ${err.message}`);
      setAllInvoices([]);
      setFilteredInvoices([]);
      setDisplayedTotal(0);
      setDisplayedInvoiceCount(0);
    } finally {
      setIsLoading(false);
    }
  };

  // Convert display format to input format
  const formatDateForInput = (dateStr) => {
    if (!dateStr || dateStr === "mm/dd/yyyy") return ""; // Return empty for placeholder
    const [month, day, year] = dateStr.split("/");
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  };

  // Convert input format to display format
  const formatDateForDisplay = (dateStr) => {
    if (!dateStr) return "mm/dd/yyyy"; // Return placeholder for empty
    const [year, month, day] = dateStr.split("-");
    return `${month}/${day}/${year}`;
  };

  useEffect(() => {
    if (isOpen) {
      // Reset to initial values when popup opens
      const initialDate = getInitialDate();
      setStartDate(initialDate);
      setEndDate(initialDate);
      setStartTime("00:00");
      setEndTime("00:00");

      setGeneratedPDF(null);
      setError(null);
      setFilteredData(null);
      setPdfId(
        `PDF-${Math.random().toString(36).substring(2, 10).toUpperCase()}`
      );

      // Make sure we have the latest invoice count and total displayed
      if (allInvoices && allInvoices.length > 0) {
        setFilteredInvoices(allInvoices);
        const totalAmount = allInvoices.reduce(
          (sum, invoice) => sum + (invoice.totalAmount || 0),
          0
        );
        setDisplayedTotal(totalAmount);
        setDisplayedInvoiceCount(allInvoices.length);
      }
    }
  }, [isOpen, allInvoices]);

  const formatToISO8601 = (date, time) => {
    if (!date || date === "mm/dd/yyyy") return null;
    const [month, day, year] = date.split("/");
    const [hours, minutes] = time.split(":");

    // Create date in yyyy-mm-dd format for proper parsing
    const dateStr = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    const dateObj = new Date(dateStr);

    dateObj.setHours(parseInt(hours, 10));
    dateObj.setMinutes(parseInt(minutes, 10));
    dateObj.setSeconds(0);
    return dateObj.toISOString();
  };

  // const handleGeneratePDF = async () => {
  //   try {
  //     setIsGenerating(true);
  //     setError(null);
  //     if (startDate === "mm/dd/yyyy" || endDate === "mm/dd/yyyy") {
  //       setError("Please select valid dates");
  //       setIsGenerating(false);
  //       return;
  //     }
  //     const formattedStartDateTime = formatToISO8601(startDate, startTime);
  //     const formattedEndDateTime = formatToISO8601(endDate, endTime);

  //     if (!formattedStartDateTime || !formattedEndDateTime) {
  //       setError("Invalid date or time format");
  //       setIsGenerating(false);
  //       return;
  //     }

  //     if (new Date(formattedEndDateTime) <= new Date(formattedStartDateTime)) {
  //       setError("End date/time must be after start date/time");
  //       setIsGenerating(false);
  //       return;
  //     }

  //     // Use the already filtered invoices
  //     if (filteredInvoices.length === 0) {
  //       setError("No documents found within the selected date range");
  //       setIsGenerating(false);
  //       return;
  //     }

  //     const dateTimeSelection = {
  //       startDate: formattedStartDateTime,
  //       endDate: formattedEndDateTime,
  //       displayStartDate: startDate,
  //       displayStartTime: startTime,
  //       displayEndDate: endDate,
  //       displayEndTime: endTime,
  //     };

  //     // Calculate totals from filtered invoices
  //     const subtotal = filteredInvoices.reduce(
  //       (sum, invoice) => sum + (invoice.subtotal || 0),
  //       0
  //     );
  //     const taxAmount = filteredInvoices.reduce(
  //       (sum, invoice) => sum + (invoice.taxAmount || 0),
  //       0
  //     );
  //     const totalAmount = filteredInvoices.reduce(
  //       (sum, invoice) => sum + (invoice.totalAmount || 0),
  //       0
  //     );
  //     const itemsCount = filteredInvoices.reduce(
  //       (sum, invoice) => sum + (invoice.items?.length || 0),
  //       0
  //     );

  //     const pdfBytes = await generateInvoicePDF(
  //       filteredInvoices,
  //       dateTimeSelection
  //     );
  //     setGeneratedPDF(pdfBytes);

  //     setFilteredData({
  //       subtotal,
  //       taxAmount,
  //       totalAmount,
  //       itemsCount,
  //       invoicesCount: filteredInvoices.length,
  //     });

  //     setIsGenerating(false);
  //   } catch (err) {
  //     console.error("Error generating PDF:", err);
  //     setError(`Failed to generate PDF: ${err.message}`);
  //     setIsGenerating(false);
  //   }
  // };

  const handleGeneratePDF = async () => {
    try {
      setIsGenerating(true);
      setError(null);

      if (startDate === "mm/dd/yyyy" || endDate === "mm/dd/yyyy") {
        setError("Please select valid dates");
        setIsGenerating(false);
        return;
      }

      const formattedStartDateTime = formatToISO8601(startDate, startTime);
      const formattedEndDateTime = formatToISO8601(endDate, endTime);

      if (!formattedStartDateTime || !formattedEndDateTime) {
        setError("Invalid date or time format");
        setIsGenerating(false);
        return;
      }

      if (new Date(formattedEndDateTime) <= new Date(formattedStartDateTime)) {
        setError("End date/time must be after start date/time");
        setIsGenerating(false);
        return;
      }

      const formattedStart = formattedStartDateTime.split("T")[0]; // yyyy-mm-dd
      const formattedEnd = formattedEndDateTime.split("T")[0]; // yyyy-mm-dd

      const invoices = await fetchInvoicesFromAPI(formattedStart, formattedEnd);

      const dateTimeSelection = {
        displayStartDate: startDate,
        displayEndDate: endDate,
        displayStartTime: startTime,
        displayEndTime: endTime,
      };

      const pdfBytes = await generateInvoicePDF(invoices, dateTimeSelection);
      setGeneratedPDF(pdfBytes);

      setIsGenerating(false);
    } catch (err) {
      console.error("Failed to generate:", err.message);
      setError(`Failed to generate: ${err.message}`);
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (generatedPDF) {
      const fileName = `Invoice-Report-${startDate.replace(
        /\//g,
        "-"
      )}-to-${endDate.replace(/\//g, "-")}.pdf`;
      downloadPDF(generatedPDF, fileName);
    }
  };

  const handlePreview = () => {
    if (generatedPDF) {
      previewPDF(generatedPDF);
    }
  };

  const handleReset = () => {
    setStartDate("mm/dd/yyyy");
    setEndDate("mm/dd/yyyy");
    setStartTime("00:00");
    setEndTime("00:00");
    setError(null);
    setFilteredData(null);

    // Reset to show all invoices
    setFilteredInvoices(allInvoices);
    const totalAmount = allInvoices.reduce(
      (sum, invoice) => sum + (invoice.totalAmount || 0),
      0
    );
    setDisplayedTotal(totalAmount);
    setDisplayedInvoiceCount(allInvoices.length);
  };

  const handleClose = () => {
    if (onClose) {
      onClose();
      setGeneratedPDF(null);
      setError(null);
      setFilteredData(null);
    }
  };

  const handleGoBack = () => {
    setGeneratedPDF(null);
    setFilteredData(null);
  };

  if (!isOpen) return null;

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
        <div className="bg-[#232228]/60 border border-[#f4f4f4] rounded-3xl shadow-xl w-full max-w-2xl p-6 mx-4">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-2xl font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white">
              {title || "Generate Invoice Journal"}
            </h2>
            <button
              onClick={handleClose}
              className="text-gray-300 hover:text-gray-700 bg-transparent cursor-pointer hover:bg-gray-300 transition-colors rounded-full"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-[#232228]/60 border border-[#f4f4f4] rounded-3xl shadow-xl w-full max-w-2xl p-6 mx-4">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white">
            {title || "Generate Invoice Journal"}
          </h2>
          <button
            onClick={handleClose}
            className="text-gray-300 hover:text-gray-700 bg-transparent cursor-pointer hover:bg-gray-300 transition-colors rounded-full"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {error && (
          <div className="bg-red-500/20 border border-red-500/50 text-red-200 p-3 rounded-lg mb-4">
            {error}
          </div>
        )}

        {!generatedPDF ? (
          <>
            <div className="space-y-6">
              <p className="text-gray-300">
                Select the invoice period for your journal report.
              </p>

              <div className="space-y-2">
                <label className="block font-medium text-white">
                  Start Date & Time
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-grow">
                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                      <Calendar size={16} className="text-gray-300" />
                    </div>
                    <input
                      type="date"
                      value={
                        startDate === "mm/dd/yyyy"
                          ? ""
                          : formatDateForInput(startDate)
                      }
                      onChange={(e) =>
                        setStartDate(formatDateForDisplay(e.target.value))
                      }
                      className="pl-10 pr-4 py-2 w-full text-white border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 bg-gray-700/30"
                      required
                    />
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                      <Clock size={16} className="text-gray-300" />
                    </div>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="pl-10 pr-4 py-2 w-36 border border-gray-300 rounded-lg focus:ring-blue-500 text-white focus:border-blue-500 bg-gray-700/30"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block font-medium text-white">
                  End Date & Time
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-grow">
                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                      <Calendar size={16} className="text-gray-300" />
                    </div>
                    <input
                      type="date"
                      value={
                        endDate === "mm/dd/yyyy"
                          ? ""
                          : formatDateForInput(endDate)
                      }
                      onChange={(e) =>
                        setEndDate(formatDateForDisplay(e.target.value))
                      }
                      className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:ring-blue-500 text-white focus:border-blue-500 bg-gray-700/30"
                      required
                    />
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                      <Clock size={16} className="text-gray-300" />
                    </div>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="pl-10 pr-4 py-2 w-36 border border-gray-300 rounded-lg focus:ring-blue-500 text-white focus:border-blue-500 bg-gray-700/30"
                    />
                  </div>
                </div>
              </div>

              {children && <div className="mt-4">{children}</div>}

              {/* <div className="bg-gray-700/30 border border-gray-600 rounded-xl p-4">
                <h3 className="text-white font-medium mb-2">
                  Invoice PDF Summary
                </h3>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="text-gray-300">PDF ID:</div>
                  <div className="text-white">{pdfId}</div>

                  <div className="text-gray-300">Billing Period:</div>
                  <div className="text-white">
                    {startDate &&
                    endDate &&
                    startDate !== "mm/dd/yyyy" &&
                    endDate !== "mm/dd/yyyy"
                      ? `${startDate} to ${endDate}`
                      : "Not specified yet"}
                  </div>

                  <div className="text-gray-300">Time Period:</div>
                  <div className="text-white">
                    {startTime && endTime
                      ? `${startTime} to ${endTime}`
                      : "Not specified yet"}
                  </div>

                  <div className="text-gray-300">Available Invoice(s)</div>
                  <div className="text-white font-medium">
                    {displayedInvoiceCount || 0}
                  </div>

                  <div className="text-gray-300">Total Amount:</div>
                  <div className="text-green-400 font-medium">
                    ${displayedTotal.toLocaleString() || 0}
                  </div>

                  <div className="text-gray-300">Note:</div>
                  <div className="text-white text-xs">
                    Only invoices within date/time range will be included in the
                    final PDF
                  </div>
                </div>
              </div> */}
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={handleReset}
                className="px-4 py-2 rounded-lg bg-gray-600 cursor-pointer text-white hover:bg-gray-700 flex items-center gap-2"
              >
                <RefreshCw size={16} />
                Reset
              </button>
              <button
                onClick={handleGeneratePDF}
                disabled={
                  !startDate ||
                  !endDate ||
                  startDate === "mm/dd/yyyy" ||
                  endDate === "mm/dd/yyyy" ||
                  isGenerating ||
                  displayedInvoiceCount === 0
                }
                className={`px-4 py-2 rounded-lg flex items-center gap-2 ${
                  !startDate ||
                  !endDate ||
                  startDate === "mm/dd/yyyy" ||
                  endDate === "mm/dd/yyyy" ||
                  isGenerating ||
                  displayedInvoiceCount === 0
                    ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                    : "bg-green-500 text-white hover:bg-green-600 cursor-pointer"
                }`}
              >
                {isGenerating ? "Generating..." : "Generate Invoice Journal"}
                {isGenerating && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                )}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-6">
              <div className="bg-green-500/20 border border-green-500/50 p-4 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="bg-green-500 rounded-full p-2">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-6 w-6 text-white"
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
                  </div>
                  <div>
                    <h3 className="text-green-300 font-medium">
                      Invoice Journal Generated Successfully
                    </h3>
                    <p className="text-gray-300 text-sm mt-1">
                      Your invoice journal has been filtered by selected date range
                      and is ready to download or preview.
                    </p>
                  </div>
                </div>
              </div>

              {/* <div className="bg-gray-700/30 border border-gray-600 rounded-xl p-4">
                <h3 className="text-white font-medium mb-2">
                  Invoice PDF Summary
                </h3>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="text-gray-300">PDF ID:</div>
                  <div className="text-white">{pdfId}</div>

                  <div className="text-gray-300">Billing Period:</div>
                  <div className="text-white">
                    {startDate &&
                    endDate &&
                    startDate !== "mm/dd/yyyy" &&
                    endDate !== "mm/dd/yyyy"
                      ? `${startDate} to ${endDate}`
                      : "Not specified yet"}
                  </div>

                  <div className="text-gray-300">Time Period:</div>
                  <div className="text-white">
                    {startTime && endTime
                      ? `${startTime} to ${endTime}`
                      : "Not specified yet"}
                  </div>

                  <div className="text-gray-300">Available Invoice(s)</div>
                  <div className="text-white font-medium">
                    {filteredData?.invoicesCount || 0}
                  </div>

                  <div className="text-gray-300">Total Amount:</div>
                  <div className="text-green-400 font-medium">
                    ${filteredData?.totalAmount.toLocaleString() || 0}
                  </div>
                </div>
              </div> */}

              <div className="flex flex-col font-semibold gap-3 mt-4">
                <button
                  onClick={handlePreview}
                  className="px-4 py-3 rounded-lg bg-blue-600 text-white cursor-pointer hover:bg-blue-700 flex items-center justify-center gap-2"
                >
                  <Eye size={18} />
                  Preview PDF
                </button>

                <button
                  onClick={handleDownload}
                  className="px-4 py-3 rounded-lg bg-green-600 text-white cursor-pointer hover:bg-green-700 flex items-center justify-center gap-2"
                >
                  <Download size={18} />
                  Download PDF
                </button>
              </div>
            </div>

            <div className="flex justify-between mt-6">
              <button
                onClick={handleGoBack}
                className="px-4 py-2 rounded-lg bg-gray-600 cursor-pointer text-white hover:bg-gray-700 flex items-center gap-2"
              >
                <ArrowLeft size={16} />
                Back
              </button>
              <button
                onClick={handleClose}
                className="px-4 py-2 rounded-lg bg-gray-600 cursor-pointer text-white hover:bg-gray-700"
              >
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
