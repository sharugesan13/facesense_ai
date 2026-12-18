import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, GraduationCap, ShieldCheck } from "lucide-react";
import BrandLogo from "../components/BrandLogo";
import ClassroomIllustration from "../components/ClassroomIllustration";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await login(email.trim(), password);
      const actualRole = res.user?.role;
      if (actualRole && actualRole !== selectedRole) {
        setError(
          `This account is registered as a ${actualRole}. Redirecting you to the ${actualRole} portal...`
        );
      }
      const target =
        res.redirect_to ||
        (actualRole === "lecturer" ? "/lecturer/dashboard" : "/student/dashboard");
      setTimeout(() => navigate(target), actualRole !== selectedRole ? 900 : 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#1E1E24] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-3xl shadow-[6px_6px_0px_#1E1E24] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand & Classroom Visual Column */}
        <div className="lg:col-span-6 bg-[#FAF6F0] border-b-2 lg:border-b-0 lg:border-r-2 border-[#1E1E24] p-7 sm:p-10 flex flex-col justify-between">
          <div>
            <BrandLogo className="h-16 w-auto max-w-full mb-5" />
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#FFFFFF] border-2 border-[#1E1E24] mb-5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4E8D63]" />
              <span className="text-xs font-bold tracking-wide text-[#1E1E24]">
                FACESENSE AI • VIRTUAL CLASSROOM
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E1E24] leading-tight">
              Interactive Online Lectures with Real-Time Classroom Insights
            </h1>
            <p className="text-sm text-[#1E1E24]/80 mt-2.5">
              Sign in with your university credentials to access your role-based Lecturer or Student portal.
            </p>
          </div>

          <div className="my-6">
            <ClassroomIllustration />
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-[#1E1E24]/80">
            <span className="inline-block w-3 h-3 rounded-sm bg-[#4E8D63] border border-[#1E1E24]" />
            <span>Authenticated against live FastAPI & MongoDB Atlas backend</span>
          </div>
        </div>

        {/* Right Form Column */}
        <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center bg-[#FFFFFF]">
          <div className="flex items-center gap-2.5 mb-2">
            <BrandLogo className="h-12 w-44" />
            <h2 className="text-xl font-extrabold text-[#1E1E24]">Welcome Back</h2>
          </div>
          <p className="text-xs text-[#1E1E24]/70 mb-5">
            Select your portal role and enter your registered email and password.
          </p>

          {/* Role Selector Tabs */}
          <div className="grid grid-cols-2 gap-3 mb-5">
            <button
              type="button"
              onClick={() => setSelectedRole("student")}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border-2 border-[#1E1E24] text-xs font-bold transition ${
                selectedRole === "student"
                  ? "bg-[#F26444] text-[#FFFFFF] shadow-[2px_2px_0px_#1E1E24]"
                  : "bg-[#E8E2D9] text-[#1E1E24] hover:bg-[#DFD7CB]"
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              Student Login
            </button>
            <button
              type="button"
              onClick={() => setSelectedRole("lecturer")}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border-2 border-[#1E1E24] text-xs font-bold transition ${
                selectedRole === "lecturer"
                  ? "bg-[#F26444] text-[#FFFFFF] shadow-[2px_2px_0px_#1E1E24]"
                  : "bg-[#E8E2D9] text-[#1E1E24] hover:bg-[#DFD7CB]"
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Lecturer Login
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-[#FAF6F0] border-2 border-[#F26444] text-[#1E1E24] text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#1E1E24] mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  selectedRole === "lecturer"
                    ? "lecturer@university.edu"
                    : "student@university.edu"
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm text-[#1E1E24] placeholder:text-[#1E1E24]/40 focus:outline-none focus:ring-2 focus:ring-[#F26444]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E1E24] mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm text-[#1E1E24] placeholder:text-[#1E1E24]/40 focus:outline-none focus:ring-2 focus:ring-[#F26444]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1E1E24]/70 hover:text-[#1E1E24]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-[#1E1E24] font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-2 border-[#1E1E24] accent-[#F26444]"
                />
                Remember me
              </label>
              <Link
                to="/forgot-password"
                className="font-bold text-[#F26444] hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#F26444] hover:bg-[#E05334] disabled:opacity-60 border-2 border-[#1E1E24] shadow-[3px_3px_0px_#1E1E24] text-[#FFFFFF] text-sm font-bold transition cursor-pointer"
            >
              {submitting ? "Signing in..." : "Login to Classroom"}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t-2 border-[#E8E2D9] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
            <span className="text-[#1E1E24]/80">Don&apos;t have an account yet?</span>
            <Link
              to="/register"
              className="px-4 py-2 rounded-xl bg-[#E8E2D9] hover:bg-[#DFD7CB] border-2 border-[#1E1E24] font-bold text-[#1E1E24] transition"
            >
              Create Role Account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { registerStudent, registerLecturer } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState("student");
  const [fullName, setFullName] = useState("");
  const [idCode, setIdCode] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("");
  const [modulesText, setModulesText] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      if (role === "student") {
        const enrolled_modules = modulesText
          .split(",")
          .map((m) => m.trim())
          .filter(Boolean);
        const res = await registerStudent({
          full_name: fullName.trim(),
          student_id: idCode.trim(),
          email: email.trim(),
          password,
          department: department.trim(),
          enrolled_modules,
        });
        navigate(res.redirect_to || "/student/dashboard");
      } else {
        const res = await registerLecturer({
          full_name: fullName.trim(),
          lecturer_id: idCode.trim(),
          email: email.trim(),
          password,
          department: department.trim(),
        });
        navigate(res.redirect_to || "/lecturer/dashboard");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#1E1E24] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-3xl shadow-[6px_6px_0px_#1E1E24] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Illustration & Role Info */}
        <div className="lg:col-span-5 bg-[#FAF6F0] border-b-2 lg:border-b-0 lg:border-r-2 border-[#1E1E24] p-7 sm:p-9 flex flex-col justify-between">
          <div>
            <BrandLogo className="h-16 w-auto max-w-full mb-5" />
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFFFF] border-2 border-[#1E1E24] mb-4">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4E8D63]" />
              <span className="text-xs font-bold text-[#1E1E24]">ROLE-BASED REGISTRATION</span>
            </div>
            <h1 className="text-2xl font-extrabold text-[#1E1E24]">
              Join FaceSense AI
            </h1>
            <p className="text-xs text-[#1E1E24]/80 mt-2 leading-relaxed">
              {role === "student"
                ? "Student accounts join scheduled live lectures, test camera/microphone devices, view timetables, and receive lecturer-approved class announcements."
                : "Lecturer accounts schedule lectures, host live sessions, monitor the student video gallery with live facial expression insights, and approve classroom activity suggestions."}
            </p>
          </div>

          <div className="my-5">
            <ClassroomIllustration />
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-xs">
            <span className="font-bold text-[#4E8D63]">Real Persistence:</span>{" "}
            <span className="text-[#1E1E24]">
              Your account is stored in MongoDB Atlas and issued a role-scoped JWT session.
            </span>
          </div>
        </div>

        {/* Right Registration Form */}
        <div className="lg:col-span-7 p-7 sm:p-9 bg-[#FFFFFF]">
          <h2 className="text-xl font-extrabold text-[#1E1E24] mb-1">Create Account</h2>
          <p className="text-xs text-[#1E1E24]/70 mb-5">
            Choose whether you are registering as a Student or a Lecturer.
          </p>

          <div className="grid grid-cols-2 gap-3 mb-5">
            <button
              type="button"
              onClick={() => setRole("student")}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border-2 border-[#1E1E24] text-xs font-bold transition ${
                role === "student"
                  ? "bg-[#F26444] text-[#FFFFFF] shadow-[2px_2px_0px_#1E1E24]"
                  : "bg-[#E8E2D9] text-[#1E1E24] hover:bg-[#DFD7CB]"
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              Student Registration
            </button>
            <button
              type="button"
              onClick={() => setRole("lecturer")}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border-2 border-[#1E1E24] text-xs font-bold transition ${
                role === "lecturer"
                  ? "bg-[#F26444] text-[#FFFFFF] shadow-[2px_2px_0px_#1E1E24]"
                  : "bg-[#E8E2D9] text-[#1E1E24] hover:bg-[#DFD7CB]"
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Lecturer Registration
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-[#FAF6F0] border-2 border-[#F26444] text-[#1E1E24] text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-[#1E1E24] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm text-[#1E1E24] focus:outline-none focus:ring-2 focus:ring-[#F26444]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E1E24] mb-1">
                  {role === "student" ? "Student ID" : "Lecturer ID"}
                </label>
                <input
                  type="text"
                  required
                  value={idCode}
                  onChange={(e) => setIdCode(e.target.value)}
                  placeholder={role === "student" ? "e.g. STU-1042" : "e.g. LEC-205"}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm text-[#1E1E24] focus:outline-none focus:ring-2 focus:ring-[#F26444]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-[#1E1E24] mb-1">
                  {role === "student" ? "Email Address" : "Official Email Address"}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@university.edu"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm text-[#1E1E24] focus:outline-none focus:ring-2 focus:ring-[#F26444]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E1E24] mb-1">Department</label>
                <input
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Computing"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm text-[#1E1E24] focus:outline-none focus:ring-2 focus:ring-[#F26444]"
                />
              </div>
            </div>

            {role === "student" && (
              <div>
                <label className="block text-xs font-bold text-[#1E1E24] mb-1">
                  Enrolled Modules / Courses (comma-separated)
                </label>
                <input
                  type="text"
                  value={modulesText}
                  onChange={(e) => setModulesText(e.target.value)}
                  placeholder="e.g. PUSL3123, PUSL3205"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm text-[#1E1E24] focus:outline-none focus:ring-2 focus:ring-[#F26444]"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-[#1E1E24] mb-1">
                  Password (min 8 chars)
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    minLength={8}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create password"
                    className="w-full px-3.5 py-2 pr-9 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm text-[#1E1E24] focus:outline-none focus:ring-2 focus:ring-[#F26444]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1E1E24]/70"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1E1E24] mb-1">
                  Confirm Password
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  minLength={8}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm text-[#1E1E24] focus:outline-none focus:ring-2 focus:ring-[#F26444]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#F26444] hover:bg-[#E05334] disabled:opacity-60 border-2 border-[#1E1E24] shadow-[3px_3px_0px_#1E1E24] text-[#FFFFFF] text-sm font-bold transition cursor-pointer"
            >
              {submitting
                ? "Creating Account..."
                : `Register as ${role === "student" ? "Student" : "Lecturer"}`}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t-2 border-[#E8E2D9] flex items-center justify-between text-xs">
            <span className="text-[#1E1E24]/80">Already have an account?</span>
            <Link
              to="/login"
              className="px-4 py-2 rounded-xl bg-[#E8E2D9] hover:bg-[#DFD7CB] border-2 border-[#1E1E24] font-bold text-[#1E1E24] transition"
            >
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#1E1E24] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-3xl shadow-[6px_6px_0px_#1E1E24] p-7">
        <h1 className="text-xl font-extrabold text-[#1E1E24] mb-1">Reset Password</h1>
        <p className="text-xs text-[#1E1E24]/75 mb-5">
          Enter your registered email address to request a password reset link.
        </p>

        {submitted ? (
          <div className="p-4 rounded-2xl bg-[#FAF6F0] border-2 border-[#4E8D63] text-xs space-y-3">
            <p className="text-[#1E1E24] font-medium">
              Password reset instructions have been queued for <strong>{email}</strong> if an account is registered under that address.
            </p>
            <Link
              to="/login"
              className="inline-block px-4 py-2 rounded-xl bg-[#F26444] border-2 border-[#1E1E24] text-[#FFFFFF] font-bold"
            >
              Return to Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#1E1E24] mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@university.edu"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm text-[#1E1E24]"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#F26444] hover:bg-[#E05334] border-2 border-[#1E1E24] shadow-[3px_3px_0px_#1E1E24] text-[#FFFFFF] text-sm font-bold"
            >
              Send Reset Link
            </button>
            <div className="text-center">
              <Link to="/login" className="text-xs font-bold text-[#1E1E24] underline">
                Back to Login
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}