"use client";
import { demoFetch, DEMO_API_BASE } from "@/demo/api";
import React, { useState, useEffect } from "react";
import { X, Trash, Plus, RefreshCw, CheckCircle } from "lucide-react";

const SalesInvoiceUpdate = ({ invoice, onClose, onUpdate, refreshData }) => {
  const [formData, setFormData] = useState({
    invoice_number: "",
    client_name: {
      client_id: "",
      name: "",
    },
    invoice_date: "",
    due_date: "",
    currency: "USD",
    items: [],
    tax: [],
    other_costs: [],
    total_invoice: 0,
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
    if (invoice) {
      setFormData({
        invoice_number: invoice.invoice_number || "",
        client_name: {
          client_id: invoice.client_name?.client_id || "",
          name: invoice.client_name?.name || "",
        },
        invoice_date: formatDateForInput(invoice.invoice_date),
        due_date: formatDateForInput(invoice.due_date),
        currency: invoice.currency || "USD",
        items: invoice.items ? invoice.items.map(item => ({
          ...item,
          item_qty: item.item_qty || 1,
          unit_item_price: item.unit_item_price || 0,
          discount: item.discount || 0,
          lineTotal: (item.item_qty || 1) * (item.unit_item_price || 0) - (item.discount || 0)
        })) : [],
        tax: invoice.tax ? invoice.tax.map(tax => ({
          ...tax,
          tax_amount: tax.tax_amount || 0
        })) : [],
        other_costs: invoice.other_costs ? invoice.other_costs.map(cost => ({
          ...cost,
          other_cost_amount: cost.other_cost_amount || 0
        })) : [],
        total_invoice: invoice.total_invoice || 0,
      });
    }
  }, [invoice]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === "client_name") {
      setFormData((prev) => ({
        ...prev,
        client_name: {
          ...prev.client_name,
          name: value,
        },
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
      }));
    }
  };
  const handleInputChangeID = (e) => {
    const { name, value } = e.target;
    if (name === "client_id") {
      setFormData((prev) => ({
        ...prev,
        client_name: {
          ...prev.client_name,
          client_id: value,
        },
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
      }));
    }
  };


  const handleItemChange = (index, field, value) => {
    const updatedItems = [...formData.items];
    updatedItems[index][field] =
      field === "item_qty" ||
        field === "unit_item_price" ||
        field === "discount"
        ? Number(value)
        : value;

    setFormData((prev) => ({
      ...prev,
      items: updatedItems,
    }));

    calculateTotal(updatedItems, formData.tax, formData.other_costs);
  };

  const handleTaxChange = (index, field, value) => {
    const updatedTax = [...formData.tax];
    updatedTax[index][field] = field === "tax_amount" ? Number(value) : value;

    setFormData((prev) => ({
      ...prev,
      tax: updatedTax,
    }));

    calculateTotal(formData.items, updatedTax, formData.other_costs);
  };

  const calculateTotal = (items, tax, otherCosts) => {
    const itemsWithTotals = items.map(item => ({
      ...item,
      lineTotal: (Number(item.item_qty) || 0) * (Number(item.unit_item_price) || 0) - (Number(item.discount) || 0)
    }));

    const subtotal = itemsWithTotals.reduce(
      (sum, item) => sum + (Number(item.lineTotal) || 0),
      0
    );

    const taxTotal = tax.reduce(
      (sum, taxItem) => sum + (Number(taxItem.tax_amount) || 0),
      0
    );

    const otherCostsTotal = otherCosts.reduce(
      (sum, costItem) => sum + (Number(costItem.other_cost_amount) || 0),
      0
    );

    setFormData((prev) => ({
      ...prev,
      items: itemsWithTotals,
      total_invoice: subtotal + taxTotal + otherCostsTotal,
    }));
  };

  const addItem = () => {
    const newItems = [
      ...formData.items,
      {
        coa_no: "",
        coa_name: "",
        item_name: "",
        item_desc: "",
        item_qty: 1,
        item_unit: "unit",
        unit_item_price: 0,
        discount: 0,
      },
    ];

    setFormData((prev) => ({
      ...prev,
      items: newItems,
    }));
  };

  const removeItem = (index) => {
    const updatedItems = formData.items.filter((_, i) => i !== index);
    setFormData((prev) => ({
      ...prev,
      items: updatedItems,
    }));

    calculateTotal(updatedItems, formData.tax, formData.other_costs);

  };

  const addTax = () => {
    const newTax = [
      ...formData.tax,
      {
        tax_type: "",
        tax_amount: 0,
      },
    ];

    setFormData((prev) => ({
      ...prev,
      tax: newTax,
    }));
  };

  const addOther = () => {
    const newTax = [
      ...formData.other_costs,
      {
        other_cost_type: "",
        other_cost_amount: 0,
      },
    ];

    setFormData((prev) => ({
      ...prev,
      other_costs: newTax,
    }));
  };

  const removeTax = (index) => {
    const updatedTax = formData.tax.filter((_, i) => i !== index);
    setFormData((prev) => ({
      ...prev,
      tax: updatedTax,
    }));

    calculateTotal(formData.items, updatedTax, formData.other_costs);

  };

  const handleRefresh = async () => {
    if (refreshData && typeof refreshData === "function") {
      setRefreshing(true);
      await refreshData();
      setRefreshing(false);
    }
  };
  const handleOtherCostChange = (index, field, value) => {
    const updatedOtherCost = [...formData.other_costs];
    updatedOtherCost[index][field] = field === "other_cost_amount" ? Number(value) : value;

    setFormData((prev) => ({
      ...prev,
      other_costs: updatedOtherCost,
    }));

    calculateTotal(formData.items, formData.tax, updatedOtherCost);
  };
  const removeOtherCost = (index) => {
    const updatedOtherCost = formData.other_costs.filter((_, i) => i !== index);
    setFormData((prev) => ({
      ...prev,
      other_costs: updatedOtherCost,
    }));

    calculateTotal(formData.items, formData.tax, updatedOtherCost);
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setSuccess(false);

    const formattedData = {
      ...formData,
      invoice_date: formData.invoice_date
        ? `${formData.invoice_date}T00:00:00`
        : null,
      due_date: formData.due_date ? `${formData.due_date}T00:00:00` : null,
      status: "pending",
    };

    try {
      const API_HOST = DEMO_API_BASE;
      const response = await demoFetch(
        `${API_HOST}/api/SalesInvoice/log/${invoice.id}/update`,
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
        throw new Error(errorData.message || "Failed to update");
      }

      const updatedInvoice = await response.json();
      setSuccess(true);
      await new Promise((resolve) => setTimeout(resolve, 3500));

      if (refreshData && typeof refreshData === "function") {
        await refreshData();
      }
      onUpdate(updatedInvoice);
      setTimeout(() => {
        onClose();
      }, 2500);
    } catch (err) {
      console.error("Error updating invoice:", err);
      setError(err.message || "Failed to update. Please try again.");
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

  useEffect(() => {
    const timer = setTimeout(() => {
      startAnimation();
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  const startAnimation = () => {
    setShowNotification(true);
    setTimeout(() => {
      setShowContent(true);
    }, 400);
    setTimeout(() => {
      setShowProgressBar(true);
    }, 800);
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
              <div className="absolute inset-0 bg-green-500/10 overflow-hidden">
                <div className="absolute -inset-x-full top-0 h-px animate-shimmer bg-gradient-to-r from-transparent via-green-200 to-transparent"></div>
                <div className="absolute -inset-y-full right-0 w-px animate-shimmer-vertical bg-gradient-to-b from-transparent via-green-200 to-transparent"></div>
                <div className="absolute -inset-x-full bottom-0 h-px animate-shimmer bg-gradient-to-r from-transparent via-green-200 to-transparent"></div>
                <div className="absolute -inset-y-full left-0 w-px animate-shimmer-vertical bg-gradient-to-b from-transparent via-green-200 to-transparent"></div>
              </div>

              <div className="p-6">
                <div className="relative flex justify-center mb-4">
                  <div
                    className={`absolute inset-0 rounded-full bg-green-400/20 animate-ping opacity-75 ${showContent ? "scale-100" : "scale-0"
                      } transition-transform duration-700`}
                  ></div>
                  <div
                    className={`relative transition-all duration-700 transform ${showContent ? "scale-100" : "scale-0"
                      }`}
                  >
                    <CheckCircle className="w-16 h-16 text-green-400" />
                  </div>
                </div>

                <div
                  className={`space-y-3 transition-all duration-500 ${showContent ? "opacity-100" : "opacity-0"
                    }`}
                >
                  <h3 className="text-2xl font-bold text-green-100 animate-float">
                    Success!
                  </h3>
                  <p className="text-green-200 text-base">
                    Sales Invoice updated successfully.
                  </p>

                  <div
                    className={`w-full mt-4 ${showProgressBar ? "opacity-100" : "opacity-0"
                      } transition-opacity duration-500`}
                  >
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
        <div className="rounded-xl sm:rounded-2xl md:rounded-3xl bg-gray-700/80 border border-white/20 shadow-2xl w-full max-w-full md:max-w-4xl animate-fade-in max-h-[85vh] sm:max-h-[90vh] custom-scroll overflow-y-auto">
          <div className="p-4 sm:p-5 md:p-6">
            <div className="flex justify-between items-center mb-4 sm:mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-white">
                <span className="font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white">
                  Update Rejected Sales Invoice
                </span>
              </h2>
              <div className="flex items-center space-x-1 sm:space-x-2">
                <button
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="text-gray-400 cursor-pointer hover:text-white p-1.5 sm:p-2 rounded-full hover:bg-white/10 transition-colors"
                  title="Refresh data"
                >
                  <RefreshCw
                    size={18}
                    className={refreshing ? "animate-spin" : ""}
                  />
                </button>
                <button
                  onClick={onClose}
                  className="text-gray-400 cursor-pointer hover:text-white p-1.5 sm:p-2 rounded-full hover:bg-white/10 transition-colors"
                >
                  <X size={20} sm={24} />
                </button>
              </div>
            </div>
            <div className="bg-red-500/20 border border-red-500/30 rounded-lg p-3 sm:p-4 mb-4 sm:mb-6">
              <p className="text-red-200 text-xs sm:text-sm flex items-center">
                <span className="bg-red-500/30 p-1 rounded-full mr-2">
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
                This sales invoice has been rejected. Please update the required
                fields and resubmit.
              </p>
            </div>
            {error && (
              <div className="bg-red-500/20 border border-red-500/30 rounded-lg p-3 sm:p-4 mb-4 sm:mb-6 animate-shake">
                <p className="text-red-200 text-xs sm:text-sm">{error}</p>
              </div>
            )}
            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 mb-4 sm:mb-6">
                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Invoice Number
                  </label>
                  <input
                    type="text"
                    name="invoice_number"
                    value={formData.invoice_number}
                    onChange={handleInputChange}
                    className="w-full bg-white/10 border border-white/20 rounded-md sm:rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 text-sm sm:text-base text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Invoice Date
                  </label>
                  <input
                    type="date"
                    name="invoice_date"
                    value={formData.invoice_date}
                    onChange={handleInputChange}
                    className="w-full bg-white/10 border border-white/20 rounded-md sm:rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 text-sm sm:text-base text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Client Name
                  </label>
                  <input
                    type="text"
                    name="client_name"
                    value={formData.client_name?.name}
                    onChange={handleInputChange}
                    className="w-full bg-white/10 border border-white/20 rounded-md sm:rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 text-sm sm:text-base text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Client ID
                  </label>
                  <input
                    type="text"
                    name="client_id"
                    value={formData.client_name?.client_id}
                    onChange={handleInputChangeID}
                    className="w-full bg-white/10 border border-white/20 rounded-md sm:rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 text-sm sm:text-base text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Due Date
                  </label>
                  <input
                    type="date"
                    name="due_date"
                    value={formData.due_date}
                    onChange={handleInputChange}
                    className="w-full bg-white/10 border border-white/20 rounded-md sm:rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 text-sm sm:text-base text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-gray-300 text-xs sm:text-sm font-medium mb-1 sm:mb-2">
                    Currency
                  </label>
                  <select
                    name="currency"
                    value={formData.currency}
                    onChange={handleInputChange}
                    className="w-full bg-white/10 border border-white/20 rounded-md sm:rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 text-sm sm:text-base text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    style={{ color: "white" }}
                  >
                    <option value="IDR" className="text-black">
                      IDR - Indonesian Rupiah
                    </option>
                    <option value="USD" className="text-black">
                      USD - US Dollar
                    </option>
                    <option value="EUR" className="text-black">
                      EUR - Euro
                    </option>
                    <option value="GBP" className="text-black">
                      GBP - British Pound
                    </option>
                    <option value="JPY" className="text-black">
                      JPY - Japanese Yen
                    </option>
                    <option value="CAD" className="text-black">
                      CAD - Canadian Dollar
                    </option>
                    <option value="AUD" className="text-black">
                      AUD - Australian Dollar
                    </option>
                  </select>
                </div>
              </div>

              <div className="mb-4 sm:mb-6">
                <div className="flex justify-between items-center mb-2 sm:mb-3">
                  <h3 className="text-base sm:text-lg font-semibold text-white">
                    Invoice Items
                  </h3>
                  <button
                    type="button"
                    onClick={addItem}
                    className="flex items-center cursor-pointer bg-blue-600/50 hover:bg-blue-600/80 text-white text-xs sm:text-sm px-2 sm:px-3 py-1 rounded-lg transition-colors"
                  >
                    <Plus size={14} className="mr-1" /> Add Item
                  </button>
                </div>
                <div className="bg-white/5 border border-white/20 rounded-lg p-3 sm:p-4">
                  {formData.items.length === 0 ? (
                    <p className="text-gray-400 text-center py-3 sm:py-4 text-sm">
                      No items added. Click &quot;Add Item&quot; to start.
                    </p>
                  ) : (
                    formData.items.map((item, index) => (
                      <div
                        key={index}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 mb-3 sm:mb-4 pb-3 sm:pb-4 border-b border-white/10 last:border-0 last:pb-0 last:mb-0"
                      >

                        <div className="sm:col-span-4">
                          <label className="block text-gray-300 text-xs font-medium mb-1">
                            Item Name
                          </label>
                          <input
                            type="text"
                            value={item.item_name}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                "item_name",
                                e.target.value
                              )
                            }
                            className="w-full bg-white/10 border border-white/20 rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-gray-300 text-xs font-medium mb-1">
                            Quantity
                          </label>
                          <input
                            type="text"
                            value={item.item_qty}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                "item_qty",
                                e.target.value
                              )
                            }
                            className="w-full bg-white/10 border border-white/20 rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-gray-300 text-xs font-medium mb-1">
                            Unit
                          </label>
                          <input
                            type="text"
                            value={item.item_unit}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                "item_unit",
                                e.target.value
                              )
                            }
                            className="w-full bg-white/10 border border-white/20 rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-gray-300 text-xs font-medium mb-1">
                            Unit Price
                          </label>
                          <input
                            type="number"
                            value={item.unit_item_price}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                "unit_item_price",
                                e.target.value
                              )
                            }
                            className="w-full bg-white/10 border border-white/20 rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-gray-300 text-xs font-medium mb-1">
                            Discount (%)
                          </label>
                          <input
                            type="number"
                            value={item.discount}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                "discount",
                                e.target.value
                              )
                            }
                            className="w-full bg-white/10 border border-white/20 rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>

                        <div className="sm:col-span-12">
                          <label className="block text-gray-300 text-xs font-medium mb-1">
                            Description
                          </label>
                          <input
                            type="text"
                            value={item.item_desc}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                "item_desc",
                                e.target.value
                              )
                            }
                            className="w-full bg-white/10 border border-white/20 rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>

                        <div className="sm:col-span-12 flex justify-between items-center pt-2">
                          <span className="text-gray-200 text-xs sm:text-sm">
                            Line Total:{" "}
                            {formatCurrency(
                              item.lineTotal || 0,
                              formData.currency
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeItem(index)}
                            className="text-red-400 hover:text-red-300 p-1 rounded-full cursor-pointer hover:bg-red-500/20 transition-colors"
                          >
                            <Trash size={14} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Tax Section */}
              <div className="mb-4 sm:mb-6">
                <div className="flex justify-between items-center mb-2 sm:mb-3">
                  <h3 className="text-base sm:text-lg font-semibold text-white">
                    Tax Information
                  </h3>
                  <button
                    type="button"
                    onClick={addTax}
                    className="flex items-center bg-blue-600/50 cursor-pointer hover:bg-blue-600/80 text-white text-xs sm:text-sm px-2 sm:px-3 py-1 rounded-md sm:rounded-lg transition-colors"
                  >
                    <Plus size={14} className="mr-1" /> Add Tax
                  </button>
                </div>
                <div className="bg-white/5 border border-white/20 rounded-md sm:rounded-lg p-3 sm:p-4">
                  {formData.tax.length === 0 ? (
                    <p className="text-gray-400 text-center py-3 sm:py-4 text-xs sm:text-sm">
                      No tax items added. Click &quot;Add Tax&quot; to include
                      taxes.
                    </p>
                  ) : (
                    formData.tax.map((taxItem, index) => (
                      <div
                        key={index}
                        className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-7 gap-2 sm:gap-3 mb-3 sm:mb-4 pb-3 sm:pb-4 border-b border-white/10 last:border-0 last:pb-0 last:mb-0"
                      >
                        <div className="sm:col-span-1 md:col-span-4">
                          <label className="block text-gray-300 text-xs font-medium mb-1">
                            Tax Type
                          </label>
                          <input
                            type="text"
                            value={taxItem.tax_type}
                            onChange={(e) =>
                              handleTaxChange(index, "tax_type", e.target.value)
                            }
                            className="w-full bg-white/10 border border-white/20 rounded-md sm:rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div className="sm:col-span-1 md:col-span-3">
                          <label className="block text-gray-300 text-xs font-medium mb-1">
                            Tax Amount
                          </label>
                          <div className="flex items-center">
                            <input
                              type="number"
                              value={taxItem.tax_amount}
                              onChange={(e) =>
                                handleTaxChange(
                                  index,
                                  "tax_amount",
                                  e.target.value
                                )
                              }
                              className="flex-grow bg-white/10 border border-white/20 rounded-md sm:rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            {formData.tax.length > 0 && (
                              <button
                                type="button"
                                onClick={() => removeTax(index)}
                                className="text-red-400 hover:text-red-300 cursor-pointer p-1 ml-1 sm:ml-2 rounded-full hover:bg-red-500/20 transition-colors"
                              >
                                <Trash size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <div className="mb-4 sm:mb-6">
                <div className="flex justify-between items-center mb-2 sm:mb-3">
                  <h3 className="text-base sm:text-lg font-semibold text-white">
                    Other Cost Information
                  </h3>
                  <button
                    type="button"
                    onClick={addOther}
                    className="flex items-center bg-blue-600/50 cursor-pointer hover:bg-blue-600/80 text-white text-xs sm:text-sm px-2 sm:px-3 py-1 rounded-md sm:rounded-lg transition-colors"
                  >
                    <Plus size={14} className="mr-1" /> Add Cost
                  </button>
                </div>
                <div className="bg-white/5 border border-white/20 rounded-md sm:rounded-lg p-3 sm:p-4">
                  {formData.other_costs.length === 0 ? (
                    <p className="text-gray-400 text-center py-3 sm:py-4 text-xs sm:text-sm">
                      No cost items added. Click &quot;Add Cost&quot; to include
                      cots.
                    </p>
                  ) : (
                    formData.other_costs.map((other_costs, index) => (
                      <div
                        key={index}
                        className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-7 gap-2 sm:gap-3 mb-3 sm:mb-4 pb-3 sm:pb-4 border-b border-white/10 last:border-0 last:pb-0 last:mb-0"
                      >
                        <div className="sm:col-span-1 md:col-span-4">
                          <label className="block text-gray-300 text-xs font-medium mb-1">
                            Cost Type
                          </label>
                          <input
                            type="text"
                            value={other_costs.other_cost_type}
                            onChange={(e) =>
                              handleOtherCostChange(index, "other_cost_type", e.target.value)
                            }
                            className="w-full bg-white/10 border border-white/20 rounded-md sm:rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div className="sm:col-span-1 md:col-span-3">
                          <label className="block text-gray-300 text-xs font-medium mb-1">
                            Cost Amount
                          </label>
                          <div className="flex items-center">
                            <input
                              type="number"
                              value={other_costs.other_cost_amount}
                              onChange={(e) =>
                                handleOtherCostChange(
                                  index,
                                  "other_cost_amount",
                                  e.target.value
                                )
                              }
                              className="flex-grow bg-white/10 border border-white/20 rounded-md sm:rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            {formData.other_costs.length > 0 && (
                              <button
                                type="button"
                                onClick={() => removeOtherCost(index)}
                                className="text-red-400 hover:text-red-300 cursor-pointer p-1 ml-1 sm:ml-2 rounded-full hover:bg-red-500/20 transition-colors"
                              >
                                <Trash size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <div className="bg-white/5 border border-white/20 rounded-md sm:rounded-lg p-3 sm:p-4 mb-4 sm:mb-6">
                <h3 className="text-white text-sm sm:text-base font-semibold mb-2 sm:mb-3">
                  Invoice Summary
                </h3>
                <div className="grid grid-cols-2 gap-1 sm:gap-2 text-xs sm:text-sm">
                  <div className="text-gray-300">Subtotal:</div>
                  <div className="text-right text-gray-200">
                    {formatCurrency(
                      formData.items.reduce(
                        (sum, item) => sum + (item.lineTotal || 0),
                        0
                      ),
                      formData.currency
                    )}
                  </div>
                  {formData.tax.map((taxItem, index) => (
                    <React.Fragment key={index}>
                      <div className="text-gray-300">
                        {taxItem.tax_type || "Tax"}:
                      </div>
                      <div className="text-right text-gray-200">
                        {formatCurrency(taxItem.tax_amount, formData.currency)}
                      </div>
                    </React.Fragment>
                  ))}
                  {formData.other_costs.map((costItem, index) => (
                    <React.Fragment key={index}>
                      <div className="text-gray-300">
                        {costItem.other_cost_type || "Other Cost"}:
                      </div>
                      <div className="text-right text-gray-200">
                        {formatCurrency(costItem.other_cost_amount, formData.currency)}
                      </div>
                    </React.Fragment>
                  ))}
                  <div className="text-white font-medium pt-2 border-t border-white/10 mt-2">
                    Total Amount:
                  </div>
                  <div className="text-right text-green-400 font-semibold pt-2 border-t border-white/10 mt-2">
                    {formatCurrency(formData.total_invoice, formData.currency)}
                  </div>
                </div>
              </div>
              <div className="flex justify-end space-x-2 sm:space-x-4 pt-3 sm:pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isLoading}
                  className="px-3 sm:px-4 py-1.5 sm:py-2 cursor-pointer bg-gray-600 hover:bg-gray-700 text-white text-xs sm:text-sm rounded-md sm:rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-opacity-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="px-3 sm:px-4 py-1.5 sm:py-2 bg-blue-600 cursor-pointer hover:bg-blue-700 text-white text-xs sm:text-sm rounded-md sm:rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 flex items-center justify-center min-w-24 sm:min-w-32 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <svg
                        className="animate-spin -ml-1 mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4 text-white"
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
                    "Update Sales Invoice"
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
          0% {
            width: 0%;
          }
          100% {
            width: 100%;
          }
        }
        .animate-progress {
          animation: progress 3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        @keyframes progress-slow {
          0% {
            width: 0%;
          }
          100% {
            width: 100%;
          }
        }
        .animate-progress-slow {
          animation: progress-slow 5s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        @keyframes float {
          0%,
          100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-5px);
          }
        }
        .animate-float {
          animation: float 3s ease-in-out infinite;
        }
        @keyframes shimmer {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(100%);
          }
        }
        .animate-shimmer {
          animation: shimmer 2s infinite;
        }
        @keyframes shimmer-vertical {
          0% {
            transform: translateY(-100%);
          }
          100% {
            transform: translateY(100%);
          }
        }
        .animate-shimmer-vertical {
          animation: shimmer-vertical 2s infinite;
        }
      `}</style>
    </div>
  );
};

export default SalesInvoiceUpdate;
