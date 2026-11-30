"use client";
import { demoFetch, DEMO_API_BASE } from "@/demo/api";
import { DEMO_CHANGED_EVENT } from "@/demo/store";
import React, { useState, useEffect } from "react";
import { Search, X } from "lucide-react";
import CompanyFilterPopUp from "@/components/companyFilterPopUp";

const TrackUploadsTable = () => {
  const TASKS_PER_PAGE = 10;
  const [tasks, setTasks] = useState([]);
  const [statusFilter, setStatusFilter] = useState("completed");
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [expandedRows, setExpandedRows] = useState({});
  const [selectedCompanies, setSelectedCompanies] = useState([]);
  const [isCompanyPopupOpen, setIsCompanyPopupOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    fetchTasks(currentPage);
    // Demo mode: refresh when a sample is processed on this page.
    const refresh = () => fetchTasks(currentPage);
    window.addEventListener(DEMO_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(DEMO_CHANGED_EVENT, refresh);
  }, [statusFilter, selectedCompanies, currentPage]);

  const fetchTasks = async (page = 0) => {
    setIsLoading(true);
    try {
      const apiHost = DEMO_API_BASE;
      const limit = TASKS_PER_PAGE;
      const offset = page * TASKS_PER_PAGE;
      let url = `${apiHost}/api/upload/tasks?limit=${limit}&offset=${offset}&sort_by=created_at&sort_order=desc`;
      if (statusFilter !== "completed") {
        url += `&status=${statusFilter}`;
      }
      if (selectedCompanies.length > 0) {
        const companyNames = selectedCompanies
          .map((c) => c.company_name)
          .join(",");
        url += `&company_name=${encodeURIComponent(companyNames)}`;
      }
      const response = await demoFetch(url);
      const data = await response.json();
      setTasks(data.data || []);
      setTotalCount(data.total_count || (data.data ? data.data.length : 0));
    } catch (err) {
      console.error("Failed to fetch tasks", err);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredTasks = tasks.filter((item) => {
    const name = item.task?.file_name || "";
    return name.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const toggleRow = (id) => {
    setExpandedRows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const clearCompanySelection = () => setSelectedCompanies([]);

  const getTaskProgress = (task) => {
    if (task.status === "completed") return 100;
    if (task.status === "running") {
      if (task.total_files && task.processed_files) {
        const p = (task.processed_files / task.total_files) * 100;
        return Math.min(Math.max(p, 5), 95);
      }
      return task.progress || 10;
    }
    return task.progress || 0;
  };

  const getStatusColor = (status) => {
    const normalized = status?.toLowerCase();
    switch (normalized) {
      case "completed":
      case "success":
        return "text-green-400";
      case "running":
        return "text-blue-400";
      case "failed":
        return "text-red-400";
      default:
        return "text-gray-400";
    }
  };

  const getTotalPages = () => {
    return Math.ceil(totalCount / TASKS_PER_PAGE);
  };

  const changePage = (page) => {
    const totalPages = getTotalPages();
    if (page === currentPage || page < 0 || page >= totalPages) return;
    setCurrentPage(page);
  };

  const renderPagination = () => {
    const totalPages = getTotalPages();
    if (totalPages <= 1) return null;

    const pages = Array.from({ length: totalPages }, (_, i) => i);
    const startItem = totalCount > 0 ? currentPage * TASKS_PER_PAGE + 1 : 0;
    const endItem = Math.min((currentPage + 1) * TASKS_PER_PAGE, totalCount);

    return (
      <div className="flex flex-col items-center mt-4 text-white">
        <div className="flex mb-2">
          <button
            onClick={() => changePage(currentPage - 1)}
            disabled={currentPage === 0}
            className={`px-3 py-1 mx-1 rounded-md ${
              currentPage === 0
                ? "bg-gray-700 text-gray-400 cursor-not-allowed"
                : "bg-blue-700/50 hover:bg-blue-600/50 cursor-pointer text-white"
            }`}
          >
            &laquo;
          </button>
          {pages.map((p) => (
            <button
              key={p}
              onClick={() => changePage(p)}
              className={`px-3 py-1 mx-1 rounded-md ${
                currentPage === p
                  ? "bg-blue-500 text-white"
                  : "bg-blue-700/30 hover:bg-blue-600/50 cursor-pointer text-white"
              }`}
            >
              {p + 1}
            </button>
          ))}
          <button
            onClick={() => changePage(currentPage + 1)}
            disabled={currentPage === totalPages - 1}
            className={`px-3 py-1 mx-1 rounded-md ${
              currentPage === totalPages - 1
                ? "bg-gray-700 text-gray-400 cursor-not-allowed"
                : "bg-blue-700/50 hover:bg-blue-600/50 cursor-pointer text-white"
            }`}
          >
            &raquo;
          </button>
        </div>
        <div className="text-sm">
          Showing {startItem}-{endItem} of {totalCount} tasks
        </div>
      </div>
    );
  };

  return (
    <div className="mt-20 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h2 className="font-sans font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#4665ED] to-white text-2xl">
            Track Uploads
          </h2>
          <p className="text-white mt-1 font-semibold text-sm">
            Monitor the progress of your uploaded documents
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-full p-1 flex">
            <button
              onClick={() => setStatusFilter("completed")}
              className={`px-3 py-2 rounded-full text-xs font-medium transition-all ${
                statusFilter === "completed"
                  ? "bg-green-500 text-white shadow-lg"
                  : "text-gray-300 hover:text-white hover:bg-white/10"
              }`}
            >
              Completed
            </button>
            <button
              onClick={() => setStatusFilter("running")}
              className={`px-3 py-2 rounded-full text-xs font-medium transition-all ${
                statusFilter === "running"
                  ? "bg-blue-500 text-white shadow-lg"
                  : "text-gray-300 hover:text-white hover:bg-white/10"
              }`}
            >
              Running
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search"
            className="pl-10 pr-4 py-2 w-full rounded-3xl bg-white/10 border border-white/20 text-white placeholder-gray-400 focus:outline-none"
          />
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
        </div>
        <div className="relative flex-1 min-w-0">
          {selectedCompanies.length === 0 ? (
            <button
              onClick={() => setIsCompanyPopupOpen(true)}
              className="w-full pl-10 pr-12 py-2 cursor-pointer border border-white/20 bg-white/10 rounded-3xl text-white text-left"
            >
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400" />
              </div>
              <span className="text-gray-400">Search company...</span>
            </button>
          ) : (
            <div className="w-full px-4 py-2 border border-white/20 bg-white/10 rounded-3xl text-white flex items-center justify-between">
              <div className="truncate">
                {selectedCompanies.length === 1
                  ? selectedCompanies[0].company_name
                  : `${selectedCompanies.length} companies`}
              </div>
              <button
                onClick={clearCompanySelection}
                className="p-1 rounded-full hover:bg-white/20"
              >
                <X className="h-4 w-4 text-white/70 hover:text-white" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-white text-sm">
          <thead>
            <tr className="bg-gradient-to-r from-blue-900/80 to-indigo-900/80">
              <th className="px-4 py-3">Task ID</th>
              <th className="px-4 py-3">Filename</th>
              <th className="px-4 py-3">Task Type</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Progress</th>
              <th className="px-4 py-3">Files</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredTasks.map((item) => {
              const task = item.task || {};
              const progress = getTaskProgress(task);
              const isExpanded = expandedRows[task.id];
              return (
                <React.Fragment key={task.id}>
                  <tr className="border-b border-white/10">
                    <td className="px-4 py-2 text-center">{task.id}</td>
                    <td className="px-4 py-2 text-center">
                      {task.file_name || "empty"}
                    </td>
                    <td className="px-4 py-2 text-blue-400 text-center">
                      {task.task_type}
                    </td>
                    <td
                      className={`px-4 py-2 text-center ${getStatusColor(
                        task.status
                      )}`}
                    >
                      {task.status}
                    </td>
                    <td className="px-4 py-2 text-center">
                      <div className="w-32 mx-auto h-2 bg-gray-800 rounded-full">
                        <div
                          className="h-full bg-blue-500 rounded-full"
                          style={{ width: `${progress}%` }}
                        ></div>
                      </div>
                    </td>
                    <td className="px-4 py-2 text-center">
                      {task.processed_files || 0}/{task.total_files || 0}
                    </td>
                    <td className="px-4 py-2 text-center">
                      <button
                        onClick={() => toggleRow(task.id)}
                        className="px-3 py-1 bg-blue-700 hover:bg-blue-600 rounded text-xs"
                      >
                        {isExpanded ? "Hide" : "Show"}
                      </button>
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr key={`${task.id}-details`} className="bg-gray-800/40">
                      <td colSpan="7" className="p-4">
                        {item.documents && item.documents.length > 0 ? (
                          <ul className="space-y-2 text-sm">
                            {item.documents.map((doc) => (
                              <li
                                key={doc.id}
                                className="border-b border-white/10 pb-1"
                              >
                                <div className="flex justify-between">
                                  <span>{doc.filename}</span>
                                  <span>{doc.document_class}</span>
                                  <span className={getStatusColor(doc.status)}>
                                    {doc.status}
                                  </span>
                                </div>
                                {doc.status === "failed" &&
                                  doc.error_message && (
                                    <div className="text-red-400 text-xs mt-1">
                                      {doc.error_message}
                                    </div>
                                  )}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <div className="text-gray-400">No documents</div>
                        )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
        {isLoading && (
          <div className="flex justify-center py-4 text-white">Loading...</div>
        )}
      </div>

      {renderPagination()}

      <CompanyFilterPopUp
        isOpen={isCompanyPopupOpen}
        onClose={() => setIsCompanyPopupOpen(false)}
        selectedCompanies={selectedCompanies}
        onCompaniesChange={setSelectedCompanies}
        onApplyFilter={setSelectedCompanies}
      />
    </div>
  );
};

export default TrackUploadsTable;
