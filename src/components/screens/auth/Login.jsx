import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BeatLoader } from "react-spinners";
import api from "../../config/api";
import { persistAuth } from "../../config/authUtils";

const Login = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError("Username and password are required.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await api.post("/auth/login/", { username, password });
      persistAuth(response.data);
      navigate("/");
    } catch (err) {
      console.error("Login failed", err);
      const data = err.response?.data;
      setError(
        data?.detail ||
          data?.message ||
          data?.non_field_errors?.[0] ||
          "Login failed. Please check your credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="main-wrapper auth-bg position-relative overflow-hidden">
      <div className="container-fluid position-relative z-1">
        <div className="w-100 overflow-hidden position-relative flex-wrap d-block vh-100">
          <div className="row justify-content-center align-items-center vh-100 overflow-auto flex-wrap py-3">
            <div className="col-lg-4 col-md-6 mx-auto">
              <div className="d-flex justify-content-center align-items-center">
                <div className="d-flex flex-column justify-content-lg-center p-4 p-lg-0 pb-0 flex-fill">
                  <div className="card border-0 p-lg-3 rounded-4 shadow-sm">
                    <div className="card-body">
                      {/* Logo */}
                      <div className="mx-auto mb-4 text-center">
                        <img
                          src="/assets/img/media/machewe-logo.png"
                          className="img-fluid"
                          width="150"
                          alt="Machewe Ward 26 League"
                        />
                      </div>

                      <div className="text-center mb-4">
                        <h5 className="mb-1 fw-bold">Sign In</h5>
                        <p className="mb-0 text-muted fs-13">
                          Enter your credentials to access the admin dashboard
                        </p>
                      </div>

                      {/* Login Form */}
                      <form onSubmit={handleSubmit} noValidate>
                        {/* Error Alert */}
                        {error && (
                          <div
                            className="alert alert-danger py-2 mb-3 d-flex align-items-center"
                            role="alert"
                          >
                            <i className="ti ti-alert-circle me-2 flex-shrink-0" />
                            <span className="fs-13">{error}</span>
                          </div>
                        )}

                        {/* Username Field */}
                        <div className="mb-3">
                          <label htmlFor="login-username" className="form-label">
                            Username
                          </label>
                          <div className="input-group input-group-flat">
                            <span className="input-group-text">
                              <i className="ti ti-user fs-14 text-dark" />
                            </span>
                            <input
                              id="login-username"
                              type="text"
                              name="username"
                              className="form-control"
                              placeholder="Enter your username"
                              value={username}
                              onChange={(e) => setUsername(e.target.value)}
                              required
                              autoComplete="username"
                              autoFocus
                            />
                          </div>
                        </div>

                        {/* Password Field */}
                        <div className="mb-3">
                          <label
                            htmlFor="login-password"
                            className="form-label"
                          >
                            Password
                          </label>
                          <div className="input-group input-group-flat">
                            <span className="input-group-text">
                              <i className="ti ti-lock fs-14 text-dark" />
                            </span>
                            <input
                              id="login-password"
                              type={showPassword ? "text" : "password"}
                              name="password"
                              className="pass-input form-control ps-1"
                              placeholder="Enter your password"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              required
                              autoComplete="current-password"
                            />
                            <span
                              className={`input-group-text ti ${
                                showPassword ? "ti-eye" : "ti-eye-off"
                              } fs-14 text-dark`}
                              role="button"
                              style={{ cursor: "pointer" }}
                              onClick={() => setShowPassword((prev) => !prev)}
                              aria-label={
                                showPassword ? "Hide password" : "Show password"
                              }
                            />
                          </div>
                        </div>

                        {/* Submit Button */}
                        <div className="mb-2">
                          <button
                            id="login-submit-btn"
                            type="submit"
                            className="btn btn-primary w-100"
                            disabled={loading}
                          >
                            {loading ? (
                              <BeatLoader color="#fff" size={8} />
                            ) : (
                              "Sign In"
                            )}
                          </button>
                        </div>
                      </form>
                      {/* End Login Form */}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
