"use client";
import React, { useState, useEffect } from "react";
import { X, RefreshCw, CheckCircle } from "lucide-react";

const PaymentReceiptUpdate = ({ receipt, onClose, onUpdate, refreshData }) => {
    const [formData, setFormData] = useState({
        payment_slip_number: "",
        payer_name: "",
        payee_name: "",
        payment_date: "",
        payment_amount: 0,
        reference_number: "",
        payment_method: "Bank Transfer",
        currency: "IDR",
    });

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [refreshing, setRefreshing] = useState(false);
    const [success, setSuccess] = useState(false);

    const formatDateForInput = (dateString) => {
        if (!dateString) return "";
        const date = new Date(dateString);
        return date.toISOString().split("T")[0];
    };

    useEffect(() => {
        if (receipt) {
            setFormData({
                payment_slip_number: receipt.payment_slip_number || "",
                payer_name: receipt.payer_name || "",
                payee_name: receipt.payee_name || "",
                payment_date: formatDateForInput(receipt.payment_date) || "",
                payment_amount: receipt.payment_amount || 0,  // Fallback to 0 if null/undefined
                reference_number: receipt.reference_number || "",
                payment_method: receipt.payment_method || "Bank Transfer",
                currency: receipt.currency || "IDR",
            });
        }
    }, [receipt]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: name === "payment_amount" ? value : value,
        }));
    };

    const handleRefresh = async () => {
        if (refreshData && typeof refreshData === 'function') {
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
            payment_date: formData.payment_date ? `${formData.payment_date}T00:00:00` : null,
            status: "pending"
        };

        try {
            const API_HOST = process.env.NEXT_PUBLIC_API_HOST;
            const response = await fetch(`${API_HOST}/api/payment_log/${receipt.id}/update`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(formattedData),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Failed to update payment receipt');
            }

            const updatedReceipt = await response.json();
            setSuccess(true);
            await new Promise(resolve => setTimeout(resolve, 3500));

            if (refreshData && typeof refreshData === 'function') {
                await refreshData();
            }

            onUpdate(updatedReceipt);
            setTimeout(() => {
                onClose();
            }, 2500);
        } catch (err) {
            console.error('Error updating payment receipt:', err);
            setError(err.message || 'Failed to update payment receipt. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    const formatCurrency = (amount, currency) => {
        if (amount === null || amount === undefined) return "-";
        return currency + " " + amount;
    };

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
                                    <p className="text-green-200 text-base">Payment receipt updated successfully.</p>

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
                <div className="rounded-xl sm:rounded-2xl md:rounded-3xl bg-gray-700/80 border border-white/20 shadow-2xl w-full max-w-[95%] sm:max-w-[90%] md:max-w-4xl animate-fade-in max-h-[90vh] custom-scroll overflow-y-auto">
                    <div className="p-3 sm:p-4 md:p-6">
                        <div className="flex justify-between items-center mb-4 sm:mb-6">
                            <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-white">
                                <span
                                    className="font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white"
                                >Update Rejected Payment</span>
                            </h2>
                            <div className="flex items-center space-x-1 sm:space-x-2">
                                <button
                                    onClick={handleRefresh}
                                    disabled={refreshing}
                                    className="text-gray-400 cursor-pointer hover:text-white p-1.5 sm:p-2 rounded-full hover:bg-white/10 transition-colors"
                                    title="Refresh data"
                                >
                                    <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                                </button>
                                <button
                                    onClick={onClose}
                                    className="text-gray-400 cursor-pointer hover:text-white p-1.5 sm:p-2 rounded-full hover:bg-white/10 transition-colors"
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
                                This payment receipt has been rejected. Please update the required fields and resubmit.
                            </p>
                        </div>
                        {error && (
                            <div className="bg-red-500/20 border border-red-500/30 rounded-lg p-3 sm:p-4 mb-4 sm:mb-6 animate-shake">
                                <p className="text-red-200 text-xs sm:text-sm">{error}</p>
                            </div>
                        )}
                        <form onSubmit={handleSubmit}>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 md:gap-6 mb-4 sm:mb-6">
                                <div>
                                    <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                                        Payment Slip Number*
                                    </label>
                                    <input
                                        type="text"
                                        name="payment_slip_number"
                                        value={formData.payment_slip_number}
                                        onChange={handleInputChange}
                                        className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-sm sm:text-base text-white focus:outline-none focus:ring-2 focus:ring-blue-500"

                                    />
                                </div>
                                <div>
                                    <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                                        Payer Name*
                                    </label>
                                    <input
                                        type="text"
                                        name="payer_name"
                                        value={formData.payer_name}
                                        onChange={handleInputChange}
                                        className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-sm sm:text-base text-white focus:outline-none focus:ring-2 focus:ring-blue-500"

                                    />
                                </div>
                                <div>
                                    <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                                        Payee Name*
                                    </label>
                                    <input
                                        type="text"
                                        name="payee_name"
                                        value={formData.payee_name}
                                        onChange={handleInputChange}
                                        className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-sm sm:text-base text-white focus:outline-none focus:ring-2 focus:ring-blue-500"

                                    />
                                </div>
                                <div>
                                    <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                                        Payment Date*
                                    </label>
                                    <input
                                        type="date"
                                        name="payment_date"
                                        value={formData.payment_date}
                                        onChange={handleInputChange}
                                        className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-sm sm:text-base text-white focus:outline-none focus:ring-2 focus:ring-blue-500"

                                    />
                                </div>
                                <div>
                                    <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                                        Reference Number*
                                    </label>
                                    <input
                                        type="text"
                                        name="reference_number"
                                        value={formData.reference_number}
                                        onChange={handleInputChange}
                                        className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-sm sm:text-base text-white focus:outline-none focus:ring-2 focus:ring-blue-500"

                                    />
                                </div>
                                <div>
                                    <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                                        Payment Method*
                                    </label>
                                    <select
                                        name="payment_method"
                                        value={formData.payment_method}
                                        onChange={handleInputChange}
                                        className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-sm sm:text-base text-white focus:outline-none focus:ring-2 focus:ring-blue-500"

                                        style={{ color: 'white' }}
                                    >
                                        <option value="Bank Transfer" className="text-black">Bank Transfer</option>
                                        <option value="Cash" className="text-black">Cash</option>
                                        <option value="Credit Card" className="text-black">Credit Card</option>
                                        <option value="Debit Card" className="text-black">Debit Card</option>
                                        <option value="PayPal" className="text-black">PayPal</option>
                                        <option value="Check" className="text-black">Check</option>
                                        <option value="Other" className="text-black">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                                        Currency*
                                    </label>
                                    <select
                                        name="currency"
                                        value={formData.currency}
                                        onChange={handleInputChange}
                                        className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-sm sm:text-base text-white focus:outline-none focus:ring-2 focus:ring-blue-500"

                                        style={{ color: 'white' }}
                                    >
                                        <option value="IDR" className="text-black">IDR - Indonesian Rupiah</option>
                                        <option value="USD" className="text-black">USD - US Dollar</option>
                                        <option value="EUR" className="text-black">EUR - Euro</option>
                                        <option value="GBP" className="text-black">GBP - British Pound</option>
                                        <option value="JPY" className="text-black">JPY - Japanese Yen</option>
                                        <option value="CAD" className="text-black">CAD - Canadian Dollar</option>
                                        <option value="AUD" className="text-black">AUD - Australian Dollar</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                                        Payment Amount*
                                    </label>
                                    <input
                                        type="number"
                                        name="payment_amount"
                                        value={formData.payment_amount}
                                        onChange={handleInputChange}
                                        className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 sm:px-4 sm:py-2 text-sm sm:text-base text-white focus:outline-none focus:ring-2 focus:ring-blue-500"

                                        min="0"
                                        step="any" // Add this to allow decimal values
                                    />
                                </div>
                            </div>
                            <div className="bg-white/5 border border-white/20 rounded-lg p-3 sm:p-4 mb-4 sm:mb-6">
                                <h3 className="text-white text-sm sm:text-base font-semibold mb-2 sm:mb-3">Payment Summary</h3>
                                <div className="grid grid-cols-2 gap-1 sm:gap-2 text-xs sm:text-sm">
                                    <div className="text-gray-300">Payment Method:</div>
                                    <div className="text-right text-gray-200">
                                        {formData.payment_method}
                                    </div>

                                    <div className="text-gray-300">Reference Number:</div>
                                    <div className="text-right text-gray-200">
                                        {formData.reference_number}
                                    </div>

                                    <div className="text-white font-medium pt-2 border-t border-white/10 mt-2">
                                        Total Amount:
                                    </div>
                                    <div className="text-right text-green-400 font-semibold pt-2 border-t border-white/10 mt-2">
                                        {formatCurrency(formData.payment_amount, formData.currency)}
                                    </div>
                                </div>
                            </div>
                            <div className="flex justify-end space-x-2 sm:space-x-4 pt-3 sm:pt-4 border-t border-white/10">
                                <button
                                    type="button"
                                    onClick={onClose}
                                    disabled={isLoading}
                                    className="px-3 py-1.5 sm:px-4 sm:py-2 cursor-pointer bg-gray-600 hover:bg-gray-700 text-white text-xs sm:text-sm rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-opacity-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isLoading}
                                    className="px-3 py-1.5 sm:px-4 sm:py-2 bg-blue-600 cursor-pointer hover:bg-blue-700 text-white text-xs sm:text-sm rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 flex items-center justify-center min-w-20 sm:min-w-32 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {isLoading ? (
                                        <>
                                            <svg className="animate-spin -ml-1 mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                            </svg>
                                            Updating...
                                        </>
                                    ) : (
                                        "Update Receipt"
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

export default PaymentReceiptUpdate;