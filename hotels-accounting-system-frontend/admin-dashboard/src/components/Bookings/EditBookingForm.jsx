import React, { useState, useEffect } from "react";
import { Modal, Button, Form } from "react-bootstrap";
import axios from "axios";
import { useTranslation } from "react-i18next";
import BookingCalendar from "../BookingCalendar";

const TAX_RATE = 0.1;

// "YYYY-MM-DD" -> local date
const parseDate = (value) => {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};

// local date -> "YYYY-MM-DD" (toISOString() can move it back one day in Jordan)
const formatDate = (date) => {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

function EditBookingForm({ booking, show, onHide, onUpdate, rooms }) {
  const { t, i18n } = useTranslation("bookings");
  const [formData, setFormData] = useState({
    guest_id: "",
    room_id: "",
    check_in_date: "",
    check_out_date: "",
    payment_status: "",
    payment_method: "",
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [services, setServices] = useState([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState([]);
  const [payments, setPayments] = useState([]);

  // Fetch payments on component mount
  const fetchPayments = async () => {
    try {
      const response = await axios.get("http://127.0.0.1:8000/api/payments", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setPayments(response.data);
    } catch (err) {
      console.error("Error fetching payments:", err);
    }
  };

  const fetchServices = async () => {
    try {
      const response = await axios.get("http://127.0.0.1:8000/api/services", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setServices(response.data);
    } catch (err) {
      console.error("Error fetching services:", err);
    }
  };

  useEffect(() => {
    fetchPayments();
    fetchServices();
  }, []);

  // Tick the services already on this booking
  useEffect(() => {
    setSelectedServiceIds((booking?.services || []).map((s) => s.id));
    setErrors({});
  }, [booking, show]);

  // Initialize form data when booking prop changes
  useEffect(() => {
    if (booking) {
      const payment = payments.find((p) => p.booking_id === booking.id);
      setFormData({
        guest_id: booking.guest_id || "",
        room_id: booking.room?.id || booking.room_id || "", // Handle different room property formats
        check_in_date: booking.check_in_date
          ? booking.check_in_date.split("T")[0]
          : "",
        check_out_date: booking.check_out_date
          ? booking.check_out_date.split("T")[0]
          : "",
        payment_status: booking.payment_status?.toLowerCase() || "",
        payment_method: payment?.payment_method || "", // Set payment method from payments data
      });
    }
  }, [booking, payments]);

  // Recalculated on every render, so the total follows the room, dates and services
  const room =
    rooms.find((r) => String(r.id) === String(formData.room_id)) ||
    booking?.room;
  const checkIn = parseDate(formData.check_in_date);
  const checkOut = parseDate(formData.check_out_date);
  const nights =
    checkIn && checkOut
      ? Math.max(Math.round((checkOut - checkIn) / 86400000), 0)
      : 0;
  const roomAmount = (Number(room?.price_per_night) || 0) * nights;
  // Each service is charged per night, the same as when booking
  const servicesAmount = services
    .filter((s) => selectedServiceIds.includes(s.id))
    .reduce((sum, s) => sum + (Number(s.price) || 0) * nights, 0);
  const subtotal = roomAmount + servicesAmount;
  const taxAmount = subtotal * TAX_RATE;
  const totalAmount = Number((subtotal + taxAmount).toFixed(2));

  const toggleService = (id) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Refuse days before today
  const pickDate = (field) => (date) => {
    if (!date) return;
    const value = formatDate(date);
    if (value < formatDate(new Date())) {
      setErrors((prev) => ({
        ...prev,
        [field]: t("PastDateNotAllowed", "You can't choose a date before today"),
      }));
      return;
    }
    setErrors((prev) => ({ ...prev, [field]: null }));
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });

    if (errors[name]) {
      setErrors({ ...errors, [name]: null });
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.room_id) newErrors.room_id = t("RoomRequired");
    if (!formData.check_in_date) newErrors.check_in_date = t("CheckInRequired");
    if (!formData.check_out_date)
      newErrors.check_out_date = t("CheckOutRequired");
    if (new Date(formData.check_out_date) <= new Date(formData.check_in_date)) {
      newErrors.check_out_date = t("CheckOutAfterCheckIn");
    }
    if (!formData.payment_status)
      newErrors.payment_status = t("StatusRequired");
    if (formData.payment_status === "paid" && !formData.payment_method) {
      newErrors.payment_method = t("PaymentMethodRequired");
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0; // Return true if no errors
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate the form
    if (!validateForm()) {
      console.error("Validation failed");
      return;
    }

    setIsSubmitting(true);
    try {
      const token = localStorage.getItem("token");
      const headers = { Authorization: `Bearer ${token}` };

      // 1. Update booking details
      const bookingResponse = await axios.put(
        `http://127.0.0.1:8000/api/bookings/${booking.id}`,
        {
          ...formData,
          services: selectedServiceIds,
          total_amount: totalAmount,
        },
        { headers }
      );

      // 2. Handle payment updates
      let paymentData = null;
      const { payment_status, payment_method } = formData;

      if (payment_status === "paid") {
        const paymentPayload = {
          payment_method: payment_method.toLowerCase(),
          amount_paid: totalAmount,
          payment_date: formatDate(new Date()),
        };

        // Find payment for this booking
        const existingPayment = payments.find(
          (p) => p.booking_id === booking.id
        );

        if (existingPayment) {
          // Update existing payment
          const paymentResponse = await axios.put(
            `http://localhost:8000/api/payments/${existingPayment.id}`,
            paymentPayload,
            { headers }
          );
          paymentData = paymentResponse.data;
        } else {
          // Create new payment
          const paymentResponse = await axios.post(
            "http://localhost:8000/api/payments",
            { booking_id: booking.id, ...paymentPayload },
            { headers }
          );
          paymentData = paymentResponse.data;
        }
      } else if (payment_status === "pending") {
        // Find payment for this booking
        const existingPayment = payments.find(
          (p) => p.booking_id === booking.id
        );

        // Delete payment if status changed from paid to pending
        if (existingPayment) {
          await axios.delete(
            `http://localhost:8000/api/payments/${existingPayment.id}`,
            { headers }
          );
        }
      }

      // 3. Combine data for parent update
      onUpdate({
        ...bookingResponse.data,
        payment_status,
        payment: paymentData || null,
      });

      onHide();
    } catch (error) {
      console.error("Update error:", error.response?.data || error);
      setErrors({ submit: error.response?.data?.message || t("UpdateError") });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Always show payment method field when payment status is "paid"
  const showPaymentMethodField = formData.payment_status === "paid";

  return (
    <Modal show={show} onHide={onHide} size="lg">
      <Modal.Header
        closeButton
        style={i18n.language === "ar" ? { direction: "ltr" } : {}}
        className="bg-gray-800 text-xl font-bold text-white border-none custom-close"
      >
        <Modal.Title>{t("EditBooking")}</Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body className="bg-gray-800 text-x text-gray-200 text-opacity-80">
          {errors.submit && (
            <div className="alert alert-danger">{errors.submit}</div>
          )}

          <Form.Group className="mb-3">
            <Form.Label>{t("room")}</Form.Label>
            <div className="relative w-full">
              <Form.Select
                name="room_id"
                value={formData.room_id}
                onChange={handleChange}
                isInvalid={!!errors.room_id}
                className=" bg-gray-700 text-white rounded    border-none focus:ring-0 focus:bg-gray-700  "
              >
                <option value="">{t("SelectRoom")}</option>
                {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.room_number} - {room.type} (${room.price_per_night})
                  </option>
                ))}
              </Form.Select>
              <div
                className="pointer-events-none absolute  text-   "
                style={{ top: "1.1rem", right: "1rem" }}
              >
                <div className="w-1 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-white"></div>
              </div>

              <Form.Control.Feedback type="invalid">
                {errors.room_id}
              </Form.Control.Feedback>
            </div>
          </Form.Group>

          <Form.Group className="mb-4">
            <div className="d-flex flex-row gap-4">
              <div className="d-flex flex-column col-md-6">
                <Form.Label className="fw-bold">{t("CheckInDate")}</Form.Label>
                <BookingCalendar
                  roomId={formData.room_id}
                  selectedDate={checkIn}
                  setSelectedDate={pickDate("check_in_date")}
                  minDate={new Date()}
                />
                {errors.check_in_date && (
                  <div className="text-danger mt-1">{errors.check_in_date}</div>
                )}
              </div>

              <div className="d-flex flex-column col-md-6">
                <Form.Label className="fw-bold">{t("CheckOutDate")}</Form.Label>
                <BookingCalendar
                  roomId={formData.room_id}
                  selectedDate={checkOut}
                  setSelectedDate={pickDate("check_out_date")}
                  minDate={
                    checkIn && checkIn > new Date() ? checkIn : new Date()
                  }
                />
                {errors.check_out_date && (
                  <div className="text-danger mt-1">
                    {errors.check_out_date}
                  </div>
                )}
              </div>
            </div>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>
              {t("AdditionalServices", "Additional services")}
            </Form.Label>
            <div className="row g-2">
              {services.map((service) => (
                <div className="col-md-3 border p-2" key={service.id}>
                  <Form.Check
                    type="checkbox"
                    id={`edit-service-${service.id}`}
                    label={`${service.name} (${service.price} JOD)`}
                    checked={selectedServiceIds.includes(service.id)}
                    onChange={() => toggleService(service.id)}
                  />
                </div>
              ))}
            </div>
            {booking && !Array.isArray(booking.services) && (
              <div className="alert alert-warning mt-2">
                This booking was loaded without its services. Tick them again
                before saving.
              </div>
            )}
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>{t("PaymentStatus")}</Form.Label>
            <div className="relative w-full">
              <Form.Select
                name="payment_status"
                value={formData.payment_status}
                onChange={handleChange}
                isInvalid={!!errors.payment_status}
                className="w-full bg-gray-700 text-white rounded   border-none focus:ring-0 focus:bg-gray-700  "
              >
                <option value="">{t("SelectStatus")}</option>
                <option value="paid">{t("paid")}</option>
                <option value="pending">{t("pending")}</option>
              </Form.Select>
              <div
                className="pointer-events-none absolute    "
                style={{ top: "1.1rem", right: "1rem" }}
              >
                <div className="w-1 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-white"></div>
              </div>
              <Form.Control.Feedback type="invalid">
                {errors.payment_status}
              </Form.Control.Feedback>
            </div>
          </Form.Group>

          {showPaymentMethodField && (
            <Form.Group className="mb-3">
              <Form.Label>{t("PaymentMethod")}</Form.Label>
              <div className="relative w-full">
                <Form.Select
                  name="payment_method"
                  value={formData.payment_method || ""}
                  onChange={handleChange}
                  isInvalid={!!errors.payment_method}
                  className="w-full bg-gray-700 text-white rounded   border-none focus:ring-0 focus:bg-gray-700  "
                >
                  <option value="">{t("slectpaymentmethod")}</option>
                  <option value="cash">{t("Cash")}</option>
                  <option value="credit_card">{t("CreditCard")}</option>
                </Form.Select>
                <div
                  className="pointer-events-none absolute      "
                  style={{ top: "1.1rem", right: "1rem" }}
                >
                  <div className="w-1 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-white"></div>
                </div>
                <Form.Control.Feedback type="invalid">
                  {errors.payment_method}
                </Form.Control.Feedback>
              </div>
            </Form.Group>
          )}

          <div
            className="alert alert-primary text-white border-none"
            style={{ backgroundColor: "rgba(0, 123, 255, 0.25)" }}
          >
            <div className="d-flex justify-content-between">
              <span>
                {t("room")} ({nights} x{" "}
                {(Number(room?.price_per_night) || 0).toFixed(2)}):
              </span>
              <span>{roomAmount.toFixed(2)} JOD</span>
            </div>
            <div className="d-flex justify-content-between">
              <span>{t("Services", "Services")}:</span>
              <span>{servicesAmount.toFixed(2)} JOD</span>
            </div>
            <div className="d-flex justify-content-between">
              <span>
                {t("Tax", "Tax")} ({TAX_RATE * 100}%):
              </span>
              <span>{taxAmount.toFixed(2)} JOD</span>
            </div>
            <hr />
            <div className="d-flex justify-content-between fw-bold">
              <span>{t("TotalAmount", "Total Amount")}:</span>
              <span>{totalAmount.toFixed(2)} JOD</span>
            </div>
          </div>
        </Modal.Body>
        <Modal.Footer className="  bg-gray-800 text-white  p-2 pr-10  border-none  ">
          <Button variant="secondary" onClick={onHide} disabled={isSubmitting}>
            {t("Cancel")}
          </Button>
          <Button variant="primary" type="submit" disabled={isSubmitting}>
            {isSubmitting ? t("Saving...") : t("savchanges")}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}

export default EditBookingForm;