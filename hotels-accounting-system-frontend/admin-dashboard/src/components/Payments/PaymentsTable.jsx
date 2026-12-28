import React, { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { useTranslation } from "react-i18next";
import EditPayment from "./EditPaymentForm";
import { Edit, Trash2 } from "lucide-react";

const PaymentsTable = () => {
  const { t } = useTranslation("payments");
  const [payments, setPayments] = useState([]);
  const [filteredPayments, setFilteredPayments] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterBy, setFilterBy] = useState("booking_id");
  const [error, setError] = useState("");
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);

  // States for delete confirmation modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const paymentPerPage = 5;

  const indexOfLastpayment = currentPage * paymentPerPage;
  const indexOfFirstpayment = indexOfLastpayment - paymentPerPage;
  const currentpayment = filteredPayments.slice(
    indexOfFirstpayment,
    indexOfLastpayment
  );

  const totalPages = Math.ceil(filteredPayments.length / paymentPerPage);

  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  useEffect(() => {
    if (currentpayment.length === 0 && currentPage > 1) {
      setCurrentPage((prevPage) => prevPage - 1);
    }
  }, [currentpayment, currentPage]);

  const fetchPayments = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await axios.get("http://127.0.0.1:8000/api/payments", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setPayments(response.data);
    } catch (error) {
      console.error("Fetch error:", error);
    }
  }, []);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  useEffect(() => {
    const filtered = payments.filter((payment) => {
      const searchIn =
        filterBy === "all"
          ? `${payment.booking_id} ${payment.payment_method} ${payment.amount_paid} ${payment.payment_date}`
          : payment[filterBy]?.toString() || "";

      return searchIn.toLowerCase().includes(searchTerm.toLowerCase());
    });

    setFilteredPayments(filtered);
  }, [searchTerm, filterBy, payments]);

  const handleEditPayment = (payment) => {
    setSelectedPayment(payment);
    setShowEditModal(true);
  };

  const handleCloseModal = () => {
    setShowEditModal(false);
    setSelectedPayment(null);
  };

  const handlePaymentUpdated = (updatedPayment) => {
    setPayments((prevPayments) =>
      prevPayments.map((payment) =>
        payment.id === updatedPayment.id ? updatedPayment : payment
      )
    );
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";

    // Use only the date part, so the timezone can't shift the day
    const [year, month, day] = dateString.slice(0, 10).split("-");

    // DD/MM/YYYY
    return `${day}/${month}/${year}`;
  };

  const handleDeletePayment = async () => {
    if (!paymentToDelete) return;

    try {
      await axios.delete(
        `http://127.0.0.1:8000/api/payments/${paymentToDelete.id}`,
        {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        }
      );
      setPayments((prev) =>
        prev.filter((payment) => payment.id !== paymentToDelete.id)
      );
      setShowDeleteModal(false);
      setPaymentToDelete(null);
    } catch (error) {
      setError("Failed to delete payment. Please try again.");
      console.error("Error deleting payment:", error.response || error);
    }
  };

  return (
    <div className="container mx-auto p-6" style={{ direction: "ltr" }}>
      {error && <p className="text-red-500 mb-4">{error}</p>}

      <div className="flex justify-between items-center mb-4">
        <input
          type="text"
          placeholder={t("Search")}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="bg-gray-700 text-white placeholder-gray-400 rounded-lg px-4 py-2 w-full max-w-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={filterBy}
          onChange={(e) => setFilterBy(e.target.value)}
          className="bg-gray-700 text-white rounded-lg px-4 py-2 mr-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="booking_id">{t("BookingID")}</option>
          <option value="payment_method">{t("PaymentMethod")}</option>
          <option value="amount_paid">{t("AmountPaid")}</option>
          <option value="all">{t("AllFields")}</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full bg-gray-800 text-white rounded-lg overflow-hidden">
          <thead className="bg-gray-700">
            <tr>
              {[
                "BookingID",
                "AmountPaid",
                "PaymentMethod",
                "PaymentDate",
                "Actions",
              ].map((col) => (
                <th
                  key={col}
                  className="px-4 py-2 text-left text-xs font-medium text-gray-400 uppercase tracking-wider"
                >
                  {t(col)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-700">
            {currentpayment.length > 0 ? (
              currentpayment.map((payment) => (
                <tr key={payment.id} className="border-b border-gray-700">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                    {payment.booking_id}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                    ${parseFloat(payment.amount_paid).toFixed(2)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                    {payment.payment_method}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                    {formatDate(payment.payment_date)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300 flex space-x-2">
                    <button
                      type="button"
                      onClick={() => handleEditPayment(payment)}
                      className="text-blue-500 hover:text-blue-700"
                      aria-label="Edit payment"
                    >
                      <Edit size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentToDelete(payment);
                        setShowDeleteModal(true);
                      }}
                      className="text-red-500 hover:text-red-700"
                      aria-label="Delete payment"
                    >
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="5" className="px-4 py-2 text-center text-gray-400">
                  {t("NoPaymentsFound")}
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {totalPages > 1 && (
          <div className="flex justify-center mt-4 space-x-2">
            {[...Array(totalPages)].map((_, index) => (
              <button
                key={index}
                onClick={() => paginate(index + 1)}
                className={`px-3 py-1 text-sm rounded ${
                  currentPage === index + 1
                    ? "bg-indigo-500 text-white"
                    : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                }`}
              >
                {index + 1}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Edit modal */}
      <EditPayment
        show={showEditModal}
        payment={selectedPayment}
        onClose={handleCloseModal}
        onPaymentUpdated={handlePaymentUpdated}
      />

      {/* Delete confirmation modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-gray-800 p-6 rounded-lg w-96">
            <h3 className="text-xl text-white mb-4">
              {t("DeleteConfirmation")}
            </h3>
            <div className="flex justify-end space-x-4">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="bg-gray-600 text-white px-4 py-2 rounded"
              >
                {t("cancel")}
              </button>
              <button
                onClick={handleDeletePayment}
                className="bg-red-600 text-white px-4 py-2 rounded"
              >
                {t("delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentsTable;