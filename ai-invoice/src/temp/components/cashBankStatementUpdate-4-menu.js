"use client";
import React, { useState, useEffect } from "react";
import { X, Trash, Plus, RefreshCw, CheckCircle } from "lucide-react";

const CashBankStatementUpdate = ({
  statement,
  onClose,
  onUpdate,
  refreshData,
}) => {
  const [formData, setFormData] = useState({
    account_holder: "",
    account_number: "",
    account_type: "",
    statement_period_start: "",
    statement_period_end: "",
    opening_balance: 0,
    closing_balance: 0,
    currency: "IDR",
    payment_method: "",
    transactions: [],
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [success, setSuccess] = useState(false);
  const [expandedTransaction, setExpandedTransaction] = useState(null);
  const [isMobileView, setIsMobileView] = useState(false);

  const formatDateForInput = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return date.toISOString().split("T")[0];
  };

  useEffect(() => {
    if (statement) {
      setFormData({
        account_holder: statement.account_holder || "",
        account_number: statement.account_number || "",
        account_type: statement.account_type || "",
        statement_period_start: formatDateForInput(
          statement.statement_period_start
        ),
        statement_period_end: formatDateForInput(
          statement.statement_period_end
        ),
        opening_balance: statement.opening_balance || 0,
        closing_balance: statement.closing_balance || 0,
        currency: statement.currency || "IDR",
        payment_method: statement.payment_method || "",
        transactions: statement.transactions
          ? statement.transactions.map((transaction) => ({
              transaction_id: transaction.transaction_id || "",
              date: formatDateForInput(transaction.date),
              description: transaction.description || "",
              reference: transaction.reference || "",
              amount: transaction.amount || 0,
              transaction_type: transaction.transaction_type || "",
              category: transaction.category || "",
              status: transaction.status || "",
              notes: transaction.notes || "",
            }))
          : [],
      });
    }
  }, [statement]);

  useEffect(() => {
    const handleResize = () => {
      setIsMobileView(window.innerWidth < 768);
    };

    handleResize(); // Set initial value
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    let processedValue = value;
    if (name === "opening_balance" || name === "closing_balance") {
      processedValue = value === "" ? 0 : Number(value);
    }
    setFormData((prev) => ({
      ...prev,
      [name]: processedValue,
    }));
  };

  const handleTransactionChange = (index, field, value) => {
    const updatedTransactions = [...formData.transactions];
    if (field === "debit" || field === "credit" || field === "balance") {
      if (value === "") {
        updatedTransactions[index][field] = field === "balance" ? 0 : null;
      } else {
        updatedTransactions[index][field] = Number(value);
      }
    } else {
      updatedTransactions[index][field] = value;
    }
    setFormData((prev) => ({
      ...prev,
      transactions: updatedTransactions,
    }));
  };

  const addTransaction = () => {
    const newTransactions = [
      ...formData.transactions,
      {
        date: "",
        description: "",
        reference_number: "",
        debit: null,
        credit: null,
        balance: 0,
      },
    ];
    setFormData((prev) => ({
      ...prev,
      transactions: newTransactions,
    }));
    if (isMobileView) {
      setExpandedTransaction(formData.transactions.length);
    }
  };

  const removeTransaction = (index) => {
    const updatedTransactions = formData.transactions.filter(
      (_, i) => i !== index
    );
    setFormData((prev) => ({
      ...prev,
      transactions: updatedTransactions,
    }));
    if (expandedTransaction === index) {
      setExpandedTransaction(null);
    } else if (expandedTransaction > index) {
      setExpandedTransaction(expandedTransaction - 1);
    }
  };

  const toggleTransaction = (index) => {
    setExpandedTransaction(expandedTransaction === index ? null : index);
  };

  const handleRefresh = async () => {
    if (refreshData && typeof refreshData === "function") {
      setRefreshing(true);
      await refreshData();
      setRefreshing(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setSuccess(false);

    const formattedData = {
      ...formData,
      statement_period_start: formData.statement_period_start
        ? `${formData.statement_period_start}T00:00:00`
        : null,
      statement_period_end: formData.statement_period_end
        ? `${formData.statement_period_end}T00:00:00`
        : null,
      transactions: formData.transactions.map((transaction) => ({
        ...transaction,
        date: transaction.date ? `${transaction.date}T00:00:00` : null,
      })),
      status: "pending",
    };

    try {
      const API_HOST =
        process.env.NEXT_PUBLIC_API_HOST;;
      const response = await fetch(
        `${API_HOST}/api/bank_log/${statement.id}/update`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(formattedData),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to update bank statement");
      }

      const updatedStatement = await response.json();
      setSuccess(true);
      await new Promise((resolve) => setTimeout(resolve, 3500));

      if (refreshData && typeof refreshData === "function") {
        await refreshData();
      }

      onUpdate(updatedStatement);
      setTimeout(() => {
        onClose();
      }, 2500);
    } catch (err) {
      console.error("Error updating bank statement:", err);
      setError(
        err.message || "Failed to update bank statement. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const formatCurrency = (amount, currency) => {
    if (amount === null || amount === undefined) return "-";
    return currency + " " + amount;
  };

  const accountTypes = [
    "Personal",
    "Corporate",
    "Savings",
    "Checking",
    "Investment",
    "Loan",
  ];
  const paymentMethods = [
    "Bank Transfer",
    "Cash",
    "Credit Card",
    "Debit Card",
    "Digital Wallet",
    "Check",
  ];

  const [showNotification, setShowNotification] = useState(false);
    const [showProgressBar, setShowProgressBar] = useState(false);
    const [showContent, setShowContent] = useState(false);
    const [notificationComplete, setNotificationComplete] = useState(false);

    useEffect(() => {
        if (notificationComplete) {
            const timer = setTimeout(() => {
                setNotificationComplete(false);
                startAnimation();
            }, 2000);
            return () => clearTimeout(timer);
        }
    }, [notificationComplete]);

    // Initial animation start with delay
    useEffect(() => {
        const timer = setTimeout(() => {
            startAnimation();
        }, 1000);
        return () => clearTimeout(timer);
    }, []);

    const startAnimation = () => {
        setShowNotification(true);

        // Show content with delay
        setTimeout(() => {
            setShowContent(true);
        }, 400);

        // Show progress bar with delay
        setTimeout(() => {
            setShowProgressBar(true);
        }, 800);

        // Hide notification after completion
        setTimeout(() => {
            setShowContent(false);

            setTimeout(() => {
                setShowNotification(false);
                setShowProgressBar(false);
                setNotificationComplete(true);
            }, 500);
        }, 4000);
    };

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-2 sm:p-4 md:p-6 overflow-y-auto">
            {success ? (
                <div className="flex flex-col items-center justify-center w-full h-full p-4 bg-gray-900/10 rounded-lg">
                    <div
                        className={`relative w-full max-w-sm transition-all duration-500 transform ${showNotification
                            ? "opacity-100 translate-y-0"
                            : "opacity-0 -translate-y-8"
                            }`}
                    >
                        <div className="relative overflow-hidden bg-gradient-to-br from-green-600 to-green-900 border border-green-400/30 rounded-xl shadow-lg shadow-green-500/20">
                            {/* Shimmering effect */}
                            <div className="absolute inset-0 bg-green-500/10 overflow-hidden">
                                <div className="absolute -inset-x-full top-0 h-px animate-shimmer bg-gradient-to-r from-transparent via-green-200 to-transparent"></div>
                                <div className="absolute -inset-y-full right-0 w-px animate-shimmer-vertical bg-gradient-to-b from-transparent via-green-200 to-transparent"></div>
                                <div className="absolute -inset-x-full bottom-0 h-px animate-shimmer bg-gradient-to-r from-transparent via-green-200 to-transparent"></div>
                                <div className="absolute -inset-y-full left-0 w-px animate-shimmer-vertical bg-gradient-to-b from-transparent via-green-200 to-transparent"></div>
                            </div>

                            <div className="p-6">
                                {/* Icon with pulse effect */}
                                <div className="relative flex justify-center mb-4">
                                    <div className={`absolute inset-0 rounded-full bg-green-400/20 animate-ping opacity-75 ${showContent ? "scale-100" : "scale-0"} transition-transform duration-700`}></div>
                                    <div className={`relative transition-all duration-700 transform ${showContent ? "scale-100" : "scale-0"}`}>
                                        <CheckCircle
                                            className="w-16 h-16 text-green-400"
                                        />
                                    </div>
                                </div>

                                {/* Content */}
                                <div className={`space-y-3 transition-all duration-500 ${showContent ? "opacity-100" : "opacity-0"}`}>
                                    <h3 className="text-2xl font-bold text-green-100 animate-float">Success!</h3>
                                    <p className="text-green-200 text-base">Cash & Bank statement updated successfully.</p>

                                    {/* Progress bar */}
                                    <div className={`w-full mt-4 ${showProgressBar ? "opacity-100" : "opacity-0"} transition-opacity duration-500`}>
                                        <div className="w-full bg-green-900/50 h-2 rounded-full overflow-hidden">
                                            <div
                                                className={`bg-gradient-to-r from-green-400 to-green-300 h-full rounded-full ${showProgressBar ? "animate-progress-slow" : ""
                                                    }`}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
        <div className="rounded-2xl sm:rounded-3xl bg-gray-700/80 border border-white/20 shadow-2xl w-full max-w-4xl animate-fade-in max-h-[90vh] custom-scroll overflow-y-auto">
          <div className="p-4 sm:p-6">
            <div className="flex justify-between items-center mb-4 sm:mb-6">
              <h2 className="text-lg sm:text-2xl font-bold text-white">
                <span className="text-lg sm:text-2xl font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white">
                  Update Rejected Statement
                </span>
              </h2>
              <div className="flex items-center space-x-1 sm:space-x-2">
                <button
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="text-gray-400 cursor-pointer hover:text-white p-1 sm:p-2 rounded-full hover:bg-white/10 transition-colors"
                  title="Refresh data"
                >
                  <RefreshCw
                    size={18}
                    className={refreshing ? "animate-spin" : ""}
                  />
                </button>
                <button
                  onClick={onClose}
                  className="text-gray-400 cursor-pointer hover:text-white p-1 sm:p-2 rounded-full hover:bg-white/10 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className="bg-red-500/20 border border-red-500/30 rounded-lg p-3 sm:p-4 mb-4 sm:mb-6">
              <p className="text-red-200 text-xs sm:text-sm flex items-center">
                <span className="bg-red-500/30 p-1 rounded-full mr-2 flex-shrink-0">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-3 w-3 sm:h-4 sm:w-4"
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
                </span>
                This bank statement has been rejected. Please update the
                required fields and resubmit.
              </p>
            </div>
            {error && (
              <div className="bg-red-500/20 border border-red-500/30 rounded-lg p-3 sm:p-4 mb-4 sm:mb-6 animate-shake">
                <p className="text-red-200 text-xs sm:text-sm">{error}</p>
              </div>
            )}
            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-6 mb-4 sm:mb-6">
                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Account Holder*
                  </label>
                  <input
                    type="text"
                    name="account_holder"
                    value={formData.account_holder}
                    onChange={handleInputChange}
                    className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    
                  />
                </div>
                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Account Number*
                  </label>
                  <input
                    type="text"
                    name="account_number"
                    value={formData.account_number}
                    onChange={handleInputChange}
                    className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    
                  />
                </div>
                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Account Type*
                  </label>
                  <select
                    name="account_type"
                    value={formData.account_type}
                    onChange={handleInputChange}
                    className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    
                  >
                    <option value="" disabled className="text-gray-700">
                      Select Account Type
                    </option>
                    {accountTypes.map((type) => (
                      <option key={type} value={type} className="text-gray-700">
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Payment Method*
                  </label>
                  <select
                    name="payment_method"
                    value={formData.payment_method}
                    onChange={handleInputChange}
                    className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    
                  >
                    <option value="" disabled className="text-gray-700">
                      Select Payment Method
                    </option>
                    {paymentMethods.map((method) => (
                      <option
                        key={method}
                        value={method}
                        className="text-gray-700"
                      >
                        {method}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Statement Period Start*
                  </label>
                  <input
                    type="date"
                    name="statement_period_start"
                    value={formData.statement_period_start}
                    onChange={handleInputChange}
                    className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    
                  />
                </div>
                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Statement Period End*
                  </label>
                  <input
                    type="date"
                    name="statement_period_end"
                    value={formData.statement_period_end}
                    onChange={handleInputChange}
                    className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    
                  />
                </div>
                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Opening Balance*
                  </label>
                  <input
                    type="number"
                    name="opening_balance"
                    value={formData.opening_balance}
                    onChange={handleInputChange}
                    className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    
                  />
                </div>
                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Closing Balance*
                  </label>
                  <input
                    type="number"
                    name="closing_balance"
                    value={formData.closing_balance}
                    onChange={handleInputChange}
                    className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    
                  />
                </div>
                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Currency*
                  </label>
                  <select
                    name="currency"
                    value={formData.currency}
                    onChange={handleInputChange}
                    className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    
                  >
                    <option value="IDR" className="text-gray-700">
                      IDR - Indonesian Rupiah
                    </option>
                    <option value="USD" className="text-gray-700">
                      USD - US Dollar
                    </option>
                    <option value="EUR" className="text-gray-700">
                      EUR - Euro
                    </option>
                    <option value="GBP" className="text-gray-700">
                      GBP - British Pound
                    </option>
                    <option value="JPY" className="text-gray-700">
                      JPY - Japanese Yen
                    </option>
                    <option value="CAD" className="text-gray-700">
                      CAD - Canadian Dollar
                    </option>
                    <option value="AUD" className="text-gray-700">
                      AUD - Australian Dollar
                    </option>
                  </select>
                </div>
              </div>

              {/* Transactions Section */}
              <div className="mb-6">
                <div className="flex justify-between items-center mb-2 sm:mb-3">
                  <h3 className="text-base sm:text-lg font-semibold text-white">
                    Transactions*
                  </h3>
                  <button
                    type="button"
                    onClick={addTransaction}
                    className="flex items-center cursor-pointer bg-blue-600/50 hover:bg-blue-600/80 text-white text-xs sm:text-sm px-2 sm:px-3 py-1 rounded-lg transition-colors"
                  >
                    <Plus size={14} className="mr-1" /> Add Transaction
                  </button>
                </div>
                <div className="bg-white/5 border border-white/20 rounded-lg p-3 sm:p-4">
                  {formData.transactions.length === 0 ? (
                    <p className="text-gray-400 text-center text-sm py-4">
                      No transactions added. Click &quot;Add Transaction&quot;
                      to start.
                    </p>
                  ) : (
                    <>
                      {/* Desktop/Tablet view header - hidden on mobile */}
                      <div className="hidden md:grid md:grid-cols-12 gap-3 mb-2 border-b border-white/20 pb-2">
                        <div className="md:col-span-2 text-xs font-medium text-gray-300">
                          Date
                        </div>
                        <div className="md:col-span-3 text-xs font-medium text-gray-300">
                          Description
                        </div>
                        <div className="md:col-span-2 text-xs font-medium text-gray-300">
                          Reference #
                        </div>
                        <div className="md:col-span-1 text-xs font-medium text-gray-300">
                          Debit
                        </div>
                        <div className="md:col-span-1 text-xs font-medium text-gray-300">
                          Credit
                        </div>
                        <div className="md:col-span-2 text-xs font-medium text-gray-300">
                          Balance
                        </div>
                        <div className="md:col-span-1"></div>
                      </div>

                      {/* Transactions list */}
                      {formData.transactions.map((transaction, index) => (
                        <div key={index}>
                          {/* Mobile view - collapsible card style */}
                          {isMobileView ? (
                            <div className="md:hidden border border-white/10 rounded-lg mb-3 overflow-hidden">
                              <div
                                className="flex justify-between items-center p-3 bg-white/5 cursor-pointer"
                                onClick={() => toggleTransaction(index)}
                              >
                                <div className="flex-1">
                                  <div className="flex justify-between">
                                    <span className="text-xs text-gray-300">
                                      {transaction.date ? new Date(transaction.date).toLocaleDateString() : 'No date'}
                                    </span>
                                    <div className="flex items-center space-x-1">
                                      <span className="text-xs font-medium text-green-300">
                                        {formatCurrency(transaction.balance, formData.currency)}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="text-xs text-white mt-1 truncate">
                                    {transaction.description || 'No description'}
                                  </div>
                                </div>
                                <div className="flex-shrink-0 ml-2">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      removeTransaction(index);
                                    }}
                                    className="text-red-400 hover:text-red-300 p-1 rounded-full cursor-pointer hover:bg-red-500/20"
                                  >
                                    <Trash size={14} />
                                  </button>
                                </div>
                              </div>

                              {expandedTransaction === index && (
                                <div className="p-3 bg-black/20 border-t border-white/10 space-y-4">
                                  <div>
                                    <label className="block text-gray-300 text-xs mb-1">Date*</label>
                                    <input
                                      type="date"
                                      value={transaction.date}
                                      onChange={(e) => handleTransactionChange(index, "date", e.target.value)}
                                      className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-white text-xs"
                                      
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-gray-300 text-xs mb-1">Description*</label>
                                    <input
                                      type="text"
                                      value={transaction.description}
                                      onChange={(e) => handleTransactionChange(index, "description", e.target.value)}
                                      className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-white text-xs"
                                      
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-gray-300 text-xs mb-1">Reference #*</label>
                                    <input
                                      type="text"
                                      value={transaction.reference_number}
                                      onChange={(e) => handleTransactionChange(index, "reference_number", e.target.value)}
                                      className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-white text-xs"
                                      
                                    />
                                  </div>
                                  <div className="grid grid-cols-2 gap-3">
                                    <div>
                                      <label className="block text-gray-300 text-xs mb-1">Debit</label>
                                      <input
                                        type="number"
                                        value={transaction.debit === null ? "" : transaction.debit}
                                        onChange={(e) => handleTransactionChange(index, "debit", e.target.value)}
                                        className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-white text-xs"
                                        placeholder="0"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-gray-300 text-xs mb-1">Credit</label>
                                      <input
                                        type="number"
                                        value={transaction.credit === null ? "" : transaction.credit}
                                        onChange={(e) => handleTransactionChange(index, "credit", e.target.value)}
                                        className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-white text-xs"
                                        placeholder="0"
                                      />
                                    </div>
                                  </div>
                                  <div>
                                    <label className="block text-gray-300 text-xs mb-1">Balance*</label>
                                    <input
                                      type="number"
                                      value={transaction.balance}
                                      onChange={(e) => handleTransactionChange(index, "balance", e.target.value)}
                                      className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-white text-xs"
                                      
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            /* Desktop/Tablet view - table style */
                            <div
                              className="hidden md:grid md:grid-cols-12 gap-3 mb-3 pb-3 space-y-3 border-b border-white/10 last:border-0 last:pb-0 last:mb-0"
                            >
                              <div className="md:col-span-2">
                                <input
                                  type="date"
                                  value={transaction.date}
                                  onChange={(e) =>
                                    handleTransactionChange(
                                      index,
                                      "date",
                                      e.target.value
                                    )
                                  }
                                  className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  
                                />
                              </div>
                              <div className="md:col-span-3">
                                <input
                                  type="text"
                                  value={transaction.description}
                                  onChange={(e) =>
                                    handleTransactionChange(
                                      index,
                                      "description",
                                      e.target.value
                                    )
                                  }
                                  className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  
                                />
                              </div>
                              <div className="md:col-span-2">
                                <input
                                  type="text"
                                  value={transaction.reference_number}
                                  onChange={(e) =>
                                    handleTransactionChange(
                                      index,
                                      "reference_number",
                                      e.target.value
                                    )
                                  }
                                  className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  
                                />
                              </div>
                              <div className="md:col-span-1">
                                <input
                                  type="number"
                                  value={
                                    transaction.debit === null
                                      ? ""
                                      : transaction.debit
                                  }
                                  onChange={(e) =>
                                    handleTransactionChange(
                                      index,
                                      "debit",
                                      e.target.value
                                    )
                                  }
                                  className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  placeholder="0"
                                />
                              </div>
                              <div className="md:col-span-1">
                                <input
                                  type="number"
                                  value={
                                    transaction.credit === null
                                      ? ""
                                      : transaction.credit
                                  }
                                  onChange={(e) =>
                                    handleTransactionChange(
                                      index,
                                      "credit",
                                      e.target.value
                                    )
                                  }
                                  className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  placeholder="0"
                                />
                              </div>
                              <div className="md:col-span-2">
                                <input
                                  type="number"
                                  value={transaction.balance}
                                  onChange={(e) =>
                                    handleTransactionChange(
                                      index,
                                      "balance",
                                      e.target.value
                                    )
                                  }
                                  className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  
                                />
                              </div>
                              <div className="md:col-span-1 flex items-center justify-end">
                                <button
                                  type="button"
                                  onClick={() => removeTransaction(index)}
                                  className="text-red-400 hover:text-red-300 p-1 rounded-full cursor-pointer hover:bg-red-500/20 transition-colors"
                                >
                                  <Trash size={16} />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>

              {/* Summary Section */}
              <div className="bg-white/5 border border-white/20 rounded-lg p-4 mb-6">
                <h3 className="text-white font-semibold mb-3">
                  Statement Summary
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <div className="text-gray-300">Opening Balance:</div>
                  <div className="text-right text-gray-200">
                    {formatCurrency(
                      formData.opening_balance,
                      formData.currency
                    )}
                  </div>
                  <div className="text-gray-300">Total Debits:</div>
                  <div className="text-right text-red-300">
                    {formatCurrency(
                      formData.transactions.reduce(
                        (sum, transaction) => sum + (transaction.debit || 0),
                        0
                      ),
                      formData.currency
                    )}
                  </div>
                  <div className="text-gray-300">Total Credits:</div>
                  <div className="text-right text-green-300">
                    {formatCurrency(
                      formData.transactions.reduce(
                        (sum, transaction) => sum + (transaction.credit || 0),
                        0
                      ),
                      formData.currency
                    )}
                  </div>
                  <div className="text-white font-medium pt-2 border-t border-white/10 mt-2">
                    Closing Balance:
                  </div>
                  <div className="text-right text-green-400 font-semibold pt-2 border-t border-white/10 mt-2">
                    {formatCurrency(
                      formData.closing_balance,
                      formData.currency
                    )}
                  </div>
                </div>
              </div>
              <div className="flex justify-end space-x-4 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isLoading}
                  className="px-4 py-2 cursor-pointer bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-opacity-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="px-4 py-2 bg-blue-600 cursor-pointer hover:bg-blue-700 text-white rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 flex items-center justify-center min-w-32 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <svg
                        className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        ></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                      Updating...
                    </>
                  ) : (
                    "Update Statement"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <style jsx global>{`
        .custom-scroll::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .custom-scroll::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 10px;
        }
        .custom-scroll::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.3);
          border-radius: 10px;
        }
        .custom-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.5);
        }
        .custom-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(255, 255, 255, 0.3) rgba(255, 255, 255, 0.1);
        }
        @keyframes progress {
          0% { width: 0%; }
          100% { width: 100%; }
        }
        .animate-progress {
          animation: progress 3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        @keyframes progress-slow {
          0% { width: 0%; }
          100% { width: 100%; }
        }
        .animate-progress-slow {
          animation: progress-slow 5s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
        .animate-float {
          animation: float 3s ease-in-out infinite;
        }
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-shimmer {
          animation: shimmer 2s infinite;
        }
        @keyframes shimmer-vertical {
          0% { transform: translateY(-100%); }
          100% { transform: translateY(100%); }
        }
        .animate-shimmer-vertical {
          animation: shimmer-vertical 2s infinite;
        }
      `}</style>
    </div>
  );
};

export default CashBankStatementUpdate;