import { useState, useEffect } from "react";
import { Trans, useTranslation } from "react-i18next";

import { IoEyeOutline, IoEyeOffOutline } from "react-icons/io5";
import { useDispatch, useSelector } from "react-redux";
import {
  confirmForgotPassword,
  forgotPassword,
} from "../../redux/features/authentication/authActions";
import { useLocation } from "react-router";
import { Link, useNavigate } from "react-router-dom";

const MAX_RESENDS = 3;
const RESEND_COOLDOWN_SECONDS = 60;

const VerifyAccountPage = () => {
  const { t } = useTranslation("auth");
  const location = useLocation();
  const { email } = location.state || {};

  const [codeValue, setCodeValue] = useState("");
  const [resendCount, setResendCount] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);
  const [rateLimited, setRateLimited] = useState(false);

  const [passwordValue, setPasswordValue] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [passwordFocus, setPasswordFocus] = useState(false);

  const [confirmPasswordValue, setConfirmPasswordValue] = useState("");
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false);
  const [confirmPasswordFocus, setConfirmPasswordFocus] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { success, error } = useSelector((state) => state.auth);

  const remainingResends = Math.max(0, MAX_RESENDS - resendCount);
  const isLimitReached = rateLimited || resendCount >= MAX_RESENDS;
  const isCoolingDown = cooldown > 0;
  const isResendDisabled =
    !email || isResending || isCoolingDown || isLimitReached;

  useEffect(() => {
    if (!isCoolingDown) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [isCoolingDown]);

  const handleResendCode = async () => {
    setIsResending(true);
    try {
      const result = await dispatch(forgotPassword(email));
      if (result?.rateLimited) {
        setRateLimited(true);
        return;
      }
      const nextCount = resendCount + 1;
      setResendCount(nextCount);
      if (nextCount < MAX_RESENDS) {
        setCooldown(RESEND_COOLDOWN_SECONDS);
      }
    } finally {
      setIsResending(false);
    }
  };

  const handleSubmit = () => {
    if (passwordValue !== confirmPasswordValue) {
      alert("Passwords do not match");
    } else {
      dispatch(confirmForgotPassword(email, codeValue, passwordValue));
    }
  };

  useEffect(() => {
    if (success) {
      alert("Password reset successful!");
      navigate("/login");
    }
    if (error) {
      alert(`Password reset failed: ${error}`);
    }
  }, [success, error, navigate]);

  return (
    <div className="flex items-center h-full justify-center">
      <div className="px-4 py-4 flex flex-col relative w-1/2">
        <h1 className="my-4 text-3xl font-bold text-center">Password Reset</h1>
        <p className="mb-4 text-sm text-gray-600 text-center">
          <Trans
            t={t}
            i18nKey="PASSWORD_RESET_INFO"
            components={{
              1: <Link to="/login" className="text-blue-500 underline" />,
            }}
          >
            If you have an email/password account, we sent a code. Signed up
            with Google, Facebook, LinkedIn? Please go back to{" "}
            <Link to="/login" className="text-blue-500 underline">
              Login
            </Link>
            .
          </Trans>
        </p>
        <div className="my-2 flex flex-col">
          <label htmlFor="code">Enter Code</label>
          <input
            id="code"
            name="resetVerificationCode"
            autoComplete="one-time-code"
            value={codeValue}
            onChange={(e) => setCodeValue(e.target.value)}
            placeholder="Your Code"
            type="text"
            className="px-4 py-2 border border-gray-300 rounded-xl"
          />
          <div className="mt-1.5 flex flex-col gap-1 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-600">
                Didn&apos;t receive a code?{" "}
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={isResendDisabled}
                  className={
                    isResendDisabled
                      ? "text-gray-400 cursor-not-allowed"
                      : "text-blue-500 underline hover:text-blue-700"
                  }
                >
                  {isCoolingDown ? `Resend code (${cooldown}s)` : "Resend code"}
                </button>
              </span>
              {resendCount > 0 && !rateLimited && (
                <span className="text-gray-500">
                  {remainingResends}{" "}
                  {remainingResends === 1
                    ? "resend attempt"
                    : "resend attempts"}{" "}
                  remaining
                </span>
              )}
            </div>
            {isLimitReached && (
              <p className="text-red-500" role="alert">
                Too many requests. Please try again later.
              </p>
            )}
          </div>
        </div>
        <div className="my-2 flex flex-col">
          <label htmlFor="password">New Password</label>
          <div
            className={`flex flex-row px-4 py-2 rounded-xl ${
              passwordFocus
                ? "border-2 border-blue-700"
                : " border border-gray-300"
            }`}
          >
            <input
              id="password"
              name="newPassword"
              autoComplete="new-password"
              placeholder="Password"
              value={passwordValue}
              type={passwordVisible ? "text" : "password"}
              onChange={(e) => setPasswordValue(e.target.value)}
              onFocus={() => setPasswordFocus(true)}
              onBlur={() => setPasswordFocus(false)}
              className="mr-auto w-full outline-none"
            />
            <button onClick={() => setPasswordVisible(!passwordVisible)}>
              {passwordVisible ? <IoEyeOutline /> : <IoEyeOffOutline />}
            </button>
          </div>
        </div>
        <div className="my-2 flex flex-col">
          <label htmlFor="confirmPassword">Confirm New Password</label>
          <div
            className={`flex flex-row px-4 py-2 rounded-xl ${
              confirmPasswordFocus
                ? "border-2 border-blue-700"
                : " border border-gray-300"
            }`}
          >
            <input
              id="confirmPassword"
              name="confirmNewPassword"
              autoComplete="new-password"
              placeholder="Password"
              value={confirmPasswordValue}
              type={confirmPasswordVisible ? "text" : "password"}
              onChange={(e) => setConfirmPasswordValue(e.target.value)}
              onFocus={() => setConfirmPasswordFocus(true)}
              onBlur={() => setConfirmPasswordFocus(false)}
              className="mr-auto w-full outline-none"
            />
            <button
              onClick={() => setConfirmPasswordVisible(!confirmPasswordVisible)}
            >
              {confirmPasswordVisible ? <IoEyeOutline /> : <IoEyeOffOutline />}
            </button>
          </div>
        </div>
        <button
          className="my-4 py-2 bg-blue-400 text-white rounded-xl hover:bg-blue-500"
          onClick={handleSubmit}
        >
          Submit
        </button>
      </div>
    </div>
  );
};

export default VerifyAccountPage;
