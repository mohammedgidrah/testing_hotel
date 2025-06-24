import axios from "axios";

// Set base URL if needed
// axios.defaults.baseURL = "http://127.0.0.1:8000/api/";

// Attach token to every request if present
axios.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers["Authorization"] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for handling errors
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      if (error.response.status === 401) {
        // Token expired or invalid
        localStorage.removeItem("token");
        window.location.href = "/login"; // Adjust if your login route is different
      }
      if (error.response.status === 429) {
        alert("Too many requests. Please wait a moment and try again.");
        // Optionally, you can implement a backoff or disable further requests
      }
    }
    return Promise.reject(error);
  }
);

export default axios; 