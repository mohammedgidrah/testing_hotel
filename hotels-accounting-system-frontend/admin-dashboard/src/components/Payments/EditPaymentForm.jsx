import React, { useEffect, useState } from "react";
import axios from "axios";
import { useTranslation } from "react-i18next";

const inputClass =
  "w-full bg-gray-700 text-white rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50";

export default function EditPayment({
  show,
  payment,
  onClose,
  onPaymentUpdated,
}) {
  const { t, i18n } = useTranslation("payments");
  const [formData, setFormData] = useState({
    amount_paid: "",
    payment_date: "",
    payment_method: "",
  });
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Initialize form when payment changes
  useEffect(() => {
    if (payment) {
      // Use only the date part, so the timezone can't shift the day
      const paymentDate = payment.payment_date
        ? payment.payment_date.slice(0, 10)
        : "";

      setFormData({
        amount_paid: payment.amount_paid || "",
        payment_date: paymentDate,
        payment_method: payment.payment_method || "",
      });
      setError("");
    }
  }, [payment]);

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("token");
      const { data: updatedPayment } = await axios.put(
        `http://127.0.0.1:8000/api/payments/${payment.id}`,
        {
          ...formData,
          amount_paid: Number(formData.amount_paid),
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (onPaymentUpdated) {
        onPaymentUpdated(updatedPayment);
      }

      onClose();
    } catch (error) {
      console.error("Update error:", error);
      setError(error.response?.data?.message || t("updateError"));
    } finally {
      setIsLoading(false);
    }
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-gray-800 text-white p-6 rounded-lg w-full max-w-lg mx-4 max-h-screen overflow-y-auto">
        <div
          className="flex justify-between items-center mb-4"
          style={i18n.language === "ar" ? { direction: "ltr" } : {}}
        >
          <h3 className="text-xl text-white">{t("editpayment")}</h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="text-gray-400 hover:text-white text-2xl leading-none"
            aria-label="Close"
          >
            &times;
          </button>
        </div>

        {error && <p className="text-red-500 mb-4">{error}</p>}

        <form onSubmit={handleSave} className="space-y-5 ">
          <label className="block ">
            <span className="block text-sm text-gray-400 mb-1 ">
              {t("PaymentAmount")}
            </span>
            <input
              name="amount_paid"
              type="number"
              step="0.01"
              value={formData.amount_paid}
              onChange={handleChange}
              disabled={isLoading}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="block text-sm text-gray-400 mb-1">
              {t("PaymentDate")}
            </span>
            <input
              name="payment_date"
              type="date"
              value={formData.payment_date}
              onChange={handleChange}
              disabled={isLoading}
              className={inputClass}
              style={{ colorScheme: "dark" }}
            />
          </label>

          <label className="block">
            <span className="block text-sm text-gray-400 mb-1">
              {t("PaymentMethod")}
            </span>
            <select
              name="payment_method"
              value={formData.payment_method}
              onChange={handleChange}
              disabled={isLoading}
              className={inputClass}
            >
              {/* <option value="">{t("select_method")}</option> */}
              <option value="credit_card">{t("creditcard")}</option>
              <option value="cash">{t("cash")}</option>
            </select>
          </label>

          <div className="flex justify-end space-x-4 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="bg-gray-600 text-white px-4 py-2 rounded disabled:opacity-50"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="bg-indigo-500 text-white px-4 py-2 rounded disabled:opacity-50"
            >
              {isLoading ? t("saving...") : t("save")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}