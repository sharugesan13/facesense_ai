import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Bell,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Film,
  LayoutDashboard,
  Maximize2,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Play,
  Settings,
  Sparkles,
  Users,
  Video,
  VideoOff,
  X,
  XCircle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest, getToken, WS_BASE } from "../lib/api";
import BrandLogo from "../components/BrandLogo";

export function useLecturerNav() {
  return [
    { to: "/lecturer/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/lecturer/create", label: "Create Lecture", icon: CalendarPlus },
    { to: "/lecturer/lectures", label: "My Lectures", icon: Film },
    { to: "/lecturer/live", label: "Live Classroom", icon: Video },
    { to: "/lecturer/insights", label: "Classroom AI Insights", icon: BarChart3 },
    { to: "/lecturer/suggestions", label: "AI Activity Suggestions", icon: Sparkles },
    { to: "/lecturer/students", label: "Student Management", icon: Users },
    { to: "/lecturer/notifications", label: "Notifications", icon: Bell },
    { to: "/lecturer/settings", label: "Profile & Settings", icon: Settings },
  ];
}

function formatDuration(sec) {
  const s = Math.max(0, Number(sec || 0));
  const hrs = String(Math.floor(s / 3600)).padStart(2, "0");
  const mins = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const secs = String(s % 60).padStart(2, "0");
  return `${hrs}:${mins}:${secs}`;
}

function StatusBadge({ status }) {
  const styles = {
    live: "bg-[#4E8D63] text-[#FFFFFF]",
    scheduled: "bg-[#E8E2D9] text-[#1E1E24]",
    completed: "bg-[#1E1E24] text-[#FFFFFF]",
    cancelled: "bg-[#F26444] text-[#FFFFFF]",
  };
  return (
    <span
      className={`px-2.5 py-0.5 rounded-full border border-[#1E1E24] text-[11px] font-bold uppercase ${
        styles[status] || styles.scheduled
      }`}
    >
      {status}
    </span>
  );
}

export function LecturerLayout({ title, children, alerts = [] }) {
  const nav = useLecturerNav();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#1E1E24] flex flex-col lg:flex-row">
      <aside className="w-full lg:w-64 bg-[#FFFFFF] border-b-2 lg:border-b-0 lg:border-r-2 border-[#1E1E24] flex flex-col justify-between shrink-0">
        <div>
          <div className="p-4 border-b-2 border-[#1E1E24] flex items-center justify-between">
            <div className="min-w-0">
              <BrandLogo className="h-11 w-36" />
              <div className="text-[10px] font-bold uppercase text-[#4E8D63]">
                Lecturer Portal
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF6F0] border border-[#1E1E24] text-[10px] font-bold">
              <Bell className="w-3 h-3 text-[#F26444]" />
              {alerts.length}
            </span>
          </div>

          <nav className="p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
            {nav.map((item) => {
              const Icon = item.icon;
              const active = window.location.pathname.startsWith(item.to);
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => navigate(item.to)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border-2 text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? "bg-[#F26444] text-[#FFFFFF] border-[#1E1E24] shadow-[2px_2px_0px_#1E1E24]"
                      : "bg-[#FFFFFF] text-[#1E1E24] border-transparent hover:bg-[#E8E2D9] hover:border-[#1E1E24]"
                  }`}
                >
                  {Icon && <Icon className="w-4 h-4 shrink-0" />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t-2 border-[#1E1E24] bg-[#FAF6F0]">
          <div className="text-xs font-extrabold text-[#1E1E24] truncate">{user?.full_name}</div>
          <div className="text-[11px] text-[#1E1E24]/75 truncate mb-2.5">
            {user?.lecturer_id} • {user?.department}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2 rounded-xl bg-[#E8E2D9] hover:bg-[#DFD7CB] border-2 border-[#1E1E24] text-xs font-bold text-[#1E1E24] cursor-pointer"
          >
            Logout
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="bg-[#FFFFFF] border-b-2 border-[#1E1E24] px-5 py-4 flex items-center justify-between gap-3">
          <h1 className="text-lg sm:text-xl font-extrabold text-[#1E1E24] truncate">{title}</h1>
          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#FAF6F0] border border-[#1E1E24]">
            Expression Labels Only (Non-Diagnostic)
          </span>
        </header>
        <main className="p-5 sm:p-7 max-w-7xl mx-auto">{children}</main>
      </div>
    </div>
  );
}

export function LecturerDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [lectures, setLectures] = useState([]);
  const [insights, setInsights] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/lectures")
      .then(async (res) => {
        const list = res.lectures || [];
        setLectures(list);
        const target = list.find((l) => l.status === "live") || list[list.length - 1];
        if (target) {
          try {
            const ins = await apiRequest(`/api/vision/insights/${target.id}`);
            setInsights(ins);
          } catch {
            setInsights(null);
          }
        }
      })
      .catch((err) => setError(err.message));
  }, []);

  const scheduledCount = lectures.filter((l) => l.status === "scheduled").length;
  const liveLectures = lectures.filter((l) => l.status === "live");
  const completedCount = lectures.filter((l) => l.status === "completed").length;

  return (
    <LecturerLayout title="Lecturer Dashboard">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#1E1E24]">Welcome, {user?.full_name}</h2>
          <p className="text-xs text-[#1E1E24]/75 mt-1">
            Schedule lectures, run live webcam expression recognition on student video feeds, and approve classroom activity suggestions.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate("/lecturer/create")}
            className="px-4 py-2.5 rounded-xl bg-[#F26444] hover:bg-[#E05334] border-2 border-[#1E1E24] shadow-[3px_3px_0px_#1E1E24] text-[#FFFFFF] text-xs font-bold cursor-pointer"
          >
            Create New Lecture
          </button>
          <button
            type="button"
            onClick={() =>
              navigate(liveLectures[0] ? `/lecturer/live/${liveLectures[0].id}` : "/lecturer/lectures")
            }
            className="px-4 py-2.5 rounded-xl bg-[#E8E2D9] hover:bg-[#DFD7CB] border-2 border-[#1E1E24] text-[#1E1E24] text-xs font-bold cursor-pointer"
          >
            {liveLectures.length > 0 ? "Enter Live Class" : "Start Scheduled Lecture"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-[#FFFFFF] border-2 border-[#F26444] text-xs font-bold">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-7">
        <SummaryBox title="Total Lectures" value={lectures.length} accent="#F26444" />
        <SummaryBox title="Upcoming Lectures" value={scheduledCount} accent="#1E1E24" />
        <SummaryBox title="Active Live Meetings" value={liveLectures.length} accent="#4E8D63" />
        <SummaryBox title="Completed Lectures" value={completedCount} accent="#E8E2D9" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-5">
          <h3 className="text-base font-extrabold text-[#1E1E24] mb-4">Lectures Overview</h3>
          {lectures.length === 0 ? (
            <p className="text-xs text-[#1E1E24]/70 py-6">
              No lectures found in MongoDB yet. Create your first lecture to get a meeting ID and join link.
            </p>
          ) : (
            <div className="space-y-3">
              {lectures.slice(0, 6).map((lec) => (
                <div
                  key={lec.id}
                  className="p-3.5 rounded-xl bg-[#FAF6F0] border-2 border-[#1E1E24] flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#1E1E24]">{lec.title}</span>
                      <StatusBadge status={lec.status} />
                    </div>
                    <div className="text-xs text-[#1E1E24]/75 mt-1">
                      {lec.module_name} • Meeting Code:{" "}
                      <span className="font-mono font-bold text-[#1E1E24]">{lec.meeting_code}</span> •{" "}
                      {lec.duration_minutes} mins
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/lecturer/live/${lec.id}`)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#F26444] border-2 border-[#1E1E24] text-[#FFFFFF] text-xs font-bold cursor-pointer"
                  >
                    Open Room
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-5">
          <h3 className="text-base font-extrabold text-[#1E1E24] mb-1">Latest Expression Summary</h3>
          <p className="text-[11px] text-[#1E1E24]/70 mb-4">
            Visible facial expression counts only; does not measure emotion, attention, or fatigue.
          </p>
          {insights ? (
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between font-bold">
                <span>Total Detections</span>
                <span>{insights.total_detected_faces}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>Dominant Class</span>
                <span className="capitalize text-[#4E8D63]">
                  {insights.dominant_expression || "None"}
                </span>
              </div>
              <div className="pt-2 border-t border-[#E8E2D9] space-y-1.5">
                {(insights.overall_distribution || []).map((row) => (
                  <div key={row.expression} className="flex justify-between">
                    <span className="capitalize font-medium">{row.expression}</span>
                    <span>
                      {row.percentage}% ({row.count})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#1E1E24]/70">No expression detection logs recorded yet.</p>
          )}
        </div>
      </div>
    </LecturerLayout>
  );
}

function SummaryBox({ title, value, accent }) {
  return (
    <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-4 flex items-center justify-between">
      <div>
        <div className="text-xs font-bold text-[#1E1E24]/75">{title}</div>
        <div className="text-2xl font-extrabold text-[#1E1E24] mt-1">{value}</div>
      </div>
      <span
        className="w-4 h-4 rounded-full border-2 border-[#1E1E24]"
        style={{ backgroundColor: accent }}
      />
    </div>
  );
}

export function CreateLecturePage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [moduleName, setModuleName] = useState("");
  const [description, setDescription] = useState("");
  const [dateStr, setDateStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeStr, setTimeStr] = useState("10:00");
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [studentIdsRaw, setStudentIdsRaw] = useState("");
  const [classGroup, setClassGroup] = useState("");
  const [password, setPassword] = useState("");
  const [cameraDefault, setCameraDefault] = useState(true);
  const [micDefault, setMicDefault] = useState(true);
  const [created, setCreated] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const isoStart = new Date(`${dateStr}T${timeStr}:00`).toISOString();
      const enrolled_student_ids = studentIdsRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await apiRequest("/api/lectures", {
        method: "POST",
        body: {
          title: title.trim(),
          module_name: moduleName.trim(),
          description: description.trim(),
          scheduled_start: isoStart,
          duration_minutes: Number(durationMinutes),
          enrolled_student_ids,
          class_group: classGroup.trim(),
          password: password || null,
          camera_enabled_default: cameraDefault,
          mic_enabled_default: micDefault,
        },
      });
      setCreated(res.lecture);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <LecturerLayout title="Create Lecture">
      <div className="max-w-3xl bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[5px_5px_0px_#1E1E24] p-6">
        <h2 className="text-lg font-extrabold text-[#1E1E24] mb-4">Schedule New Online Lecture</h2>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-[#FAF6F0] border-2 border-[#F26444] text-xs font-bold">
            {error}
          </div>
        )}

        {created && (
          <div className="mb-6 p-4 rounded-xl bg-[#FAF6F0] border-2 border-[#4E8D63] text-xs space-y-2">
            <div className="text-sm font-extrabold text-[#4E8D63]">Lecture Created</div>
            <div>
              Title: <strong>{created.title}</strong> ({created.module_name})
            </div>
            <div>
              Meeting ID: <span className="font-mono font-bold">{created.meeting_code}</span>
            </div>
            <div>
              Join Path: <span className="font-mono font-bold">{created.join_path}</span>
            </div>
            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => navigate(`/lecturer/live/${created.id}`)}
                className="px-3.5 py-1.5 rounded-xl bg-[#F26444] border-2 border-[#1E1E24] text-[#FFFFFF] font-bold cursor-pointer"
              >
                Open Live Classroom
              </button>
              <button
                type="button"
                onClick={() => navigate("/lecturer/lectures")}
                className="px-3.5 py-1.5 rounded-xl bg-[#E8E2D9] border-2 border-[#1E1E24] text-[#1E1E24] font-bold cursor-pointer"
              >
                Go to My Lectures
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Lecture Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Convolutional Neural Networks"
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Subject / Module Name</label>
              <input
                type="text"
                required
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
                placeholder="e.g. PUSL3123"
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Lecture Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Topics covered, lab notes, or session agenda"
              className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Date</label>
              <input
                type="date"
                required
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Start Time</label>
              <input
                type="time"
                required
                value={timeStr}
                onChange={(e) => setTimeStr(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Duration (minutes)</label>
              <input
                type="number"
                min={5}
                max={480}
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">
                Enrolled Student IDs / Codes (comma-separated, optional)
              </label>
              <input
                type="text"
                value={studentIdsRaw}
                onChange={(e) => setStudentIdsRaw(e.target.value)}
                placeholder="e.g. 001, STU-202"
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Class Group / Department (optional)</label>
              <input
                type="text"
                value={classGroup}
                onChange={(e) => setClassGroup(e.target.value)}
                placeholder="e.g. Computing"
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-bold mb-1">Meeting Password (optional)</label>
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank if open"
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cameraDefault}
                onChange={(e) => setCameraDefault(e.target.checked)}
                className="w-4 h-4 accent-[#F26444]"
              />
              Camera default ON
            </label>
            <label className="flex items-center gap-2 text-xs font-bold pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={micDefault}
                onChange={(e) => setMicDefault(e.target.checked)}
                className="w-4 h-4 accent-[#F26444]"
              />
              Microphone default ON
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-[#F26444] hover:bg-[#E05334] disabled:opacity-60 border-2 border-[#1E1E24] shadow-[3px_3px_0px_#1E1E24] text-[#FFFFFF] text-sm font-bold cursor-pointer"
          >
            {submitting ? "Creating Lecture..." : "Create Meeting"}
          </button>
        </form>
      </div>
    </LecturerLayout>
  );
}

export function MyLecturesLecturerPage() {
  const navigate = useNavigate();
  const [lectures, setLectures] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [queryText, setQueryText] = useState("");
  const [error, setError] = useState("");

  async function refresh() {
    setError("");
    try {
      const qs = statusFilter !== "all" ? `?status=${statusFilter}` : "";
      const res = await apiRequest(`/api/lectures${qs}`);
      setLectures(res.lectures || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    refresh();
  }, [statusFilter]);

  async function startMeeting(id) {
    try {
      await apiRequest(`/api/lectures/${id}/start`, { method: "POST" });
      await refresh();
      navigate(`/lecturer/live/${id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function endMeeting(id) {
    try {
      await apiRequest(`/api/lectures/${id}/end`, { method: "POST" });
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  async function cancelMeeting(id) {
    try {
      await apiRequest(`/api/lectures/${id}`, {
        method: "PATCH",
        body: { status: "cancelled" },
      });
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  const visible = lectures.filter((l) => {
    if (!queryText.trim()) return true;
    const q = queryText.toLowerCase();
    return (
      l.title.toLowerCase().includes(q) ||
      l.module_name.toLowerCase().includes(q) ||
      (l.meeting_code || "").toLowerCase().includes(q)
    );
  });

  return (
    <LecturerLayout title="My Lectures">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex flex-wrap gap-2">
          {["all", "scheduled", "live", "completed", "cancelled"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-xl border-2 border-[#1E1E24] text-xs font-bold capitalize cursor-pointer ${
                statusFilter === st
                  ? "bg-[#F26444] text-[#FFFFFF]"
                  : "bg-[#E8E2D9] text-[#1E1E24]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="Search title, module, or code..."
          className="px-3.5 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-xs w-64"
        />
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-[#FFFFFF] border-2 border-[#F26444] text-xs font-bold">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visible.map((lec) => (
          <div
            key={lec.id}
            className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-5 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-[#1E1E24]">{lec.title}</h3>
                <p className="text-xs text-[#1E1E24]/75">
                  {lec.module_name} • Code:{" "}
                  <span className="font-mono font-bold text-[#1E1E24]">{lec.meeting_code}</span>
                </p>
              </div>
              <StatusBadge status={lec.status} />
            </div>

            <div className="text-xs text-[#1E1E24]/80 flex flex-wrap gap-4">
              <span>Start: {new Date(lec.scheduled_start).toLocaleString()}</span>
              <span>Duration: {lec.duration_minutes} mins</span>
              <span>Active: {lec.active_participants?.length || 0}</span>
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              {lec.status === "scheduled" && (
                <>
                  <button
                    type="button"
                    onClick={() => startMeeting(lec.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#4E8D63] border-2 border-[#1E1E24] text-[#FFFFFF] text-xs font-bold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" /> Start Meeting
                  </button>
                  <button
                    type="button"
                    onClick={() => cancelMeeting(lec.id)}
                    className="px-3 py-1.5 rounded-xl bg-[#E8E2D9] border-2 border-[#1E1E24] text-[#1E1E24] text-xs font-bold cursor-pointer"
                  >
                    Cancel Lecture
                  </button>
                </>
              )}
              {lec.status === "live" && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate(`/lecturer/live/${lec.id}`)}
                    className="px-3 py-1.5 rounded-xl bg-[#F26444] border-2 border-[#1E1E24] text-[#FFFFFF] text-xs font-bold cursor-pointer"
                  >
                    Open Live Classroom
                  </button>
                  <button
                    type="button"
                    onClick={() => endMeeting(lec.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1E1E24] border-2 border-[#1E1E24] text-[#FFFFFF] text-xs font-bold cursor-pointer"
                  >
                    <PhoneOff className="w-3.5 h-3.5" /> End Meeting
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => navigate(`/lecturer/insights/${lec.id}`)}
                className="px-3 py-1.5 rounded-xl bg-[#FAF6F0] hover:bg-[#E8E2D9] border-2 border-[#1E1E24] text-[#1E1E24] text-xs font-bold cursor-pointer"
              >
                View Analytics
              </button>
            </div>
          </div>
        ))}
      </div>
    </LecturerLayout>
  );
}

export function LecturerLiveClassroomPage() {
  const { lectureId: paramLectureId } = useParams();

  const [lectures, setLectures] = useState([]);
  const [selectedId, setSelectedId] = useState(paramLectureId || "");
  const [lecture, setLecture] = useState(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [alerts, setAlerts] = useState([]);

  const [studentVision, setStudentVision] = useState({});
  const [expandedStudentId, setExpandedStudentId] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");

  const lecturerVideoRef = useRef(null);
  const expandedVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const mediaReadyRef = useRef(Promise.resolve(null));
  const screenStreamRef = useRef(null);
  const wsRef = useRef(null);
  const peerConnectionsRef = useRef({});
  const offerInFlightRef = useRef(new Set());
  const studentStreamsRef = useRef({});
  const studentVideoRefs = useRef({});
  const analysisInFlightRef = useRef(new Set());
  const analysisUnavailableRef = useRef(false);
  const lectureRef = useRef(lecture);

  async function refreshLecturesList(preferredId = "") {
    const res = await apiRequest("/api/lectures");
    const list = res.lectures || [];
    setLectures(list);

    const targetId = preferredId || selectedId;
    const found = list.find((l) => l.id === targetId);
    if (found) {
      setLecture(found);
      if (!selectedId) setSelectedId(found.id);
    } else if (list.length > 0 && !selectedId) {
      const live = list.find((l) => l.status === "live") || list[0];
      setSelectedId(live.id);
      setLecture(live);
    }
    return list;
  }

  useEffect(() => {
    refreshLecturesList(paramLectureId || "").catch((err) => setError(err.message));
  }, [paramLectureId]);

  useEffect(() => {
    if (!selectedId) return;
    refreshLecturesList(selectedId).catch((err) => setError(err.message));
    apiRequest(`/api/vision/suggestions/${selectedId}`)
      .then((sugRes) => setSuggestions(sugRes.suggestions || []))
      .catch(() => setSuggestions([]));
  }, [selectedId]);

  useEffect(() => {
    if (lecture?.status !== "live") {
      setElapsedSec(0);
      return;
    }
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [lecture?.status]);

  useEffect(() => {
    let active = true;
    async function initCam() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        if (lecturerVideoRef.current) {
          lecturerVideoRef.current.srcObject = stream;
        }
      } catch {
        setStatusMsg("Camera/mic permission not granted; live room controls remain available.");
      }
    }
    mediaReadyRef.current = initCam();
    return () => {
      active = false;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      Object.values(peerConnectionsRef.current).forEach((pc) => pc.close());
      peerConnectionsRef.current = {};
    };
  }, []);

  function attachStudentStream(studentId, stream) {
    studentStreamsRef.current[studentId] = stream;
    const vidEl = studentVideoRefs.current[studentId];
    if (vidEl && vidEl.srcObject !== stream) {
      vidEl.srcObject = stream;
    }
    if (expandedStudentId === studentId && expandedVideoRef.current) {
      expandedVideoRef.current.srcObject = stream;
    }
  }

  function getOrCreatePeerConnection(targetUserId) {
    if (peerConnectionsRef.current[targetUserId]) {
      return peerConnectionsRef.current[targetUserId];
    }
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });

    const activeMediaStream =
      screenSharing && screenStreamRef.current ? screenStreamRef.current : localStreamRef.current;
    if (activeMediaStream) {
      activeMediaStream.getTracks().forEach((track) => {
        pc.addTrack(track, activeMediaStream);
      });
    }

    pc.ontrack = (event) => {
      const remoteStream = event.streams?.[0] || new MediaStream([event.track]);
      attachStudentStream(targetUserId, remoteStream);
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: "webrtc_ice_candidate",
            target_user_id: targetUserId,
            candidate: event.candidate,
          })
        );
      }


    };

    peerConnectionsRef.current[targetUserId] = pc;
    return pc;
  }

  async function sendOfferToStudent(studentId) {
    if (
      !studentId ||
      offerInFlightRef.current.has(studentId) ||
      peerConnectionsRef.current[studentId]
    ) {
      return;
    }

    offerInFlightRef.current.add(studentId);
    try {
      await mediaReadyRef.current;
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      const pc = getOrCreatePeerConnection(studentId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (ws.readyState !== WebSocket.OPEN) {
        pc.close();
        delete peerConnectionsRef.current[studentId];
        return;
      }
      ws.send(
        JSON.stringify({
          type: "webrtc_offer",
          target_user_id: studentId,
          sdp: pc.localDescription,
        })
      );
    } finally {
      offerInFlightRef.current.delete(studentId);
    }
  }

  useEffect(() => {
    if (!selectedId) return;
    const token = getToken();
    if (!token) return;

    const ws = new WebSocket(`${WS_BASE}/ws/lectures/${selectedId}?token=${encodeURIComponent(token)}`);
    wsRef.current = ws;

    ws.onopen = async () => {
      setWsConnected(true);
      try {
        const list = await refreshLecturesList(selectedId);
        const currentLecture = list.find((item) => item.id === selectedId);
        for (const participant of currentLecture?.active_participants || []) {
          await sendOfferToStudent(participant.student_id);
        }
      } catch (err) {
        setError(err.message);
      }
    };
    ws.onclose = () => setWsConnected(false);
    ws.onerror = () => setWsConnected(false);

    ws.onmessage = async (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === "presence_update") {
          setAlerts((prev) => [
            {
              id: `${Date.now()}-${Math.random()}`,
              text: `${msg.user_name} (${msg.role}) ${msg.event === "joined_room" ? "joined" : "left"} the room`,
              time: new Date().toLocaleTimeString(),
            },
            ...prev.slice(0, 19),
          ]);
          await refreshLecturesList(selectedId);
          if (msg.event === "joined_room" && msg.role === "student" && msg.user_id) {
            await sendOfferToStudent(msg.user_id);
          } else if (msg.event === "left_room" && msg.user_id) {
            peerConnectionsRef.current[msg.user_id]?.close();
            delete peerConnectionsRef.current[msg.user_id];
            delete studentStreamsRef.current[msg.user_id];
          }
        } else if (msg.type === "webrtc_answer" && msg.from_user_id && msg.sdp) {
          const pc = peerConnectionsRef.current[msg.from_user_id];
          if (pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          }
        } else if (msg.type === "webrtc_ice_candidate" && msg.from_user_id && msg.candidate) {
          const pc = peerConnectionsRef.current[msg.from_user_id];
          if (pc) {
            await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
          }
        } else if (msg.type === "media_state") {
          setLecture((prev) => {
            if (!prev) return prev;
            const updated = (prev.active_participants || []).map((p) =>
              p.student_id === msg.user_id
                ? { ...p, camera_on: msg.camera_on, mic_on: msg.mic_on }
                : p
            );
            return { ...prev, active_participants: updated };
          });
        } else if (msg.type === "expression_update" && msg.student_id) {
          setStudentVision((prev) => {
            const existing = prev[msg.student_id]?.recent || [];
            const nextRecent = msg.face_detected
              ? [
                  {
                    expression: msg.predicted_expression,
                    confidence: msg.confidence,
                    at: new Date().toLocaleTimeString(),
                  },
                  ...existing.slice(0, 7),
                ]
              : existing;

            return {
              ...prev,
              [msg.student_id]: {
                ...msg,
                recent: nextRecent,
              },
            };
          });
        } else if (msg.type === "screen_share_state") {
          setScreenSharing(Boolean(msg.is_sharing));
        }
      } catch {
        // ignore malformed frame
      }
    };

    return () => {
      ws.close();
    };
  }, [selectedId]);

  useEffect(() => {
    if (expandedStudentId && expandedVideoRef.current) {
      expandedVideoRef.current.srcObject = studentStreamsRef.current[expandedStudentId] || null;
    }
  }, [expandedStudentId]);

  useEffect(() => {
    lectureRef.current = lecture;
  }, [lecture]);

  useEffect(() => {
    analysisUnavailableRef.current = false;
    if (!selectedId || !wsConnected) return;

    let active = true;
    let retryTimer = null;
    async function analyzeRoomFrames() {
      const participants = lectureRef.current?.active_participants || [];
      await Promise.all(
        participants.map(async (student) => {
          const studentId = student.student_id;
          const requestKey = `${selectedId}:${studentId}`;
          if (!studentId || student.camera_on === false || analysisInFlightRef.current.has(requestKey)) {
            return;
          }

          const video = studentVideoRefs.current[studentId];
          if (
            !video ||
            video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
            !video.videoWidth ||
            !video.videoHeight ||
            analysisUnavailableRef.current
          ) {
            return;
          }

          const canvas = document.createElement("canvas");
          const scale = Math.min(1, 640 / video.videoWidth);
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          const context = canvas.getContext("2d");
          if (!context) return;

          analysisInFlightRef.current.add(requestKey);
          try {
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            const result = await apiRequest("/api/vision/analyze-frame", {
              method: "POST",
              body: {
                lecture_id: selectedId,
                student_id: studentId,
                student_name: student.student_name || "",
                image_base64: canvas.toDataURL("image/jpeg", 0.7),
              },
            });
            if (!active) return;
            setError((current) =>
              current.startsWith("Live face analysis failed:") ? "" : current
            );
            if (!result.sampled) return;

            setStudentVision((previous) => {
              const recent = previous[studentId]?.recent || [];
              const nextRecent = result.face_detected
                ? [
                    {
                      expression: result.predicted_expression,
                      confidence: result.confidence,
                      at: result.timestamp
                        ? new Date(result.timestamp).toLocaleTimeString()
                        : new Date().toLocaleTimeString(),
                    },
                    ...recent.slice(0, 7),
                  ]
                : recent;
              return {
                ...previous,
                [studentId]: {
                  ...result,
                  frame_width: canvas.width,
                  frame_height: canvas.height,
                  recent: nextRecent,
                },
              };
            });
          } catch (err) {
            analysisUnavailableRef.current = true;
            if (active) {
              setError(`Live face analysis failed: ${err.message}`);
              if (
                err.message.includes("Cannot connect to backend server") &&
                retryTimer === null
              ) {
                retryTimer = window.setTimeout(() => {
                  retryTimer = null;
                  analysisUnavailableRef.current = false;
                }, 5000);
              }
            }
          } finally {
            analysisInFlightRef.current.delete(requestKey);
          }
        })
      );
    }

    analyzeRoomFrames();
    const timer = setInterval(analyzeRoomFrames, 1000);
    return () => {
      active = false;
      clearInterval(timer);
      if (retryTimer !== null) window.clearTimeout(retryTimer);
    };
  }, [selectedId, wsConnected]);

  function replaceOutgoingTracks(stream) {
    if (!stream) return;
    const videoTrack = stream.getVideoTracks()[0];
    Object.values(peerConnectionsRef.current).forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (sender && videoTrack) {
        sender.replaceTrack(videoTrack);
      }
    });
  }

  function toggleCam() {
    const next = !camOn;
    setCamOn(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: "media_state", camera_on: next, mic_on: micOn })
      );
    }
  }

  function toggleMic() {
    const next = !micOn;
    setMicOn(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: "media_state", camera_on: camOn, mic_on: next })
      );
    }
  }

  async function toggleScreenShare() {
    try {
      if (!screenSharing) {
        if (navigator.mediaDevices?.getDisplayMedia) {
          const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
          screenStreamRef.current = displayStream;
          if (lecturerVideoRef.current) {
            lecturerVideoRef.current.srcObject = displayStream;
          }
          replaceOutgoingTracks(displayStream);
          displayStream.getVideoTracks()[0].onended = () => {
            setScreenSharing(false);
            if (lecturerVideoRef.current && localStreamRef.current) {
              lecturerVideoRef.current.srcObject = localStreamRef.current;
            }
            replaceOutgoingTracks(localStreamRef.current);
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(
                JSON.stringify({ type: "screen_share_state", is_sharing: false })
              );
            }
          };
        }
        setScreenSharing(true);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({ type: "screen_share_state", is_sharing: true })
          );
        }
      } else {
        screenStreamRef.current?.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
        if (lecturerVideoRef.current && localStreamRef.current) {
          lecturerVideoRef.current.srcObject = localStreamRef.current;
        }
        replaceOutgoingTracks(localStreamRef.current);
        setScreenSharing(false);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({ type: "screen_share_state", is_sharing: false })
          );
        }
      }
    } catch {
      setError("Screen sharing cancelled or unavailable.");
    }
  }

  async function handleStartLecture() {
    if (!selectedId) return;
    setError("");
    try {
      const res = await apiRequest(`/api/lectures/${selectedId}/start`, { method: "POST" });
      setLecture(res.lecture);
      for (const p of res.lecture?.active_participants || []) {
        if (p.student_id) {
          await sendOfferToStudent(p.student_id);
        }
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleEndLecture() {
    if (!selectedId) return;
    setError("");
    try {
      const res = await apiRequest(`/api/lectures/${selectedId}/end`, { method: "POST" });
      setLecture(res.lecture);
      setScreenSharing(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleEvaluateSuggestion() {
    if (!selectedId) return;
    try {
      const res = await apiRequest(
        `/api/vision/suggestions/evaluate/${selectedId}?window_minutes=5`,
        { method: "POST" }
      );
      if (res.suggestion_created && res.suggestion) {
        setSuggestions((prev) => [res.suggestion, ...prev]);
        setStatusMsg("New AI activity suggestion ready for your approval.");
      } else {
        setStatusMsg(res.reason || "No recent detections in window.");
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSuggestionDecision(suggestionId, decision) {
    try {
      await apiRequest(`/api/vision/suggestions/${suggestionId}/decision`, {
        method: "POST",
        body: { decision },
      });
      setSuggestions((prev) =>
        prev.map((s) => (s.id === suggestionId ? { ...s, status: decision } : s))
      );
      setStatusMsg(
        decision === "approved"
          ? "Approved and sent as a classroom announcement to students."
          : "Suggestion rejected."
      );
    } catch (err) {
      setError(err.message);
    }
  }

  const studentsInRoom = lecture?.active_participants || [];
  const expandedStudent = studentsInRoom.find((s) => s.student_id === expandedStudentId);
  const expandedData = expandedStudentId ? studentVision[expandedStudentId] : null;
  const expandedFrameWidth = expandedData?.frame_width || 1;
  const expandedFrameHeight = expandedData?.frame_height || 1;

  return (
    <LecturerLayout title="Live Classroom" alerts={alerts}>
      {/* Top Session Bar */}
      <div className="mb-5 bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedId}
            onChange={(e) => {
              setError("");
              setStudentVision({});
              setExpandedStudentId(null);
              setSelectedId(e.target.value);
            }}
            className="px-3 py-2 rounded-xl bg-[#FAF6F0] border-2 border-[#1E1E24] text-xs font-bold"
          >
            {lectures.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title} ({l.module_name}) — {l.status.toUpperCase()}
              </option>
            ))}
          </select>

          {lecture && <StatusBadge status={lecture.status} />}

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF6F0] border border-[#1E1E24] text-xs font-mono font-bold">
            <Clock className="w-3.5 h-3.5 text-[#F26444]" />
            {formatDuration(elapsedSec)}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#1E1E24] text-[11px] font-bold ${
              wsConnected ? "bg-[#4E8D63] text-[#FFFFFF]" : "bg-[#E8E2D9] text-[#1E1E24]"
            }`}
          >
            {wsConnected ? "Signalling Live" : "Offline"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleCam}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 border-[#1E1E24] text-xs font-bold cursor-pointer ${
              camOn ? "bg-[#E8E2D9] text-[#1E1E24]" : "bg-[#F26444] text-[#FFFFFF]"
            }`}
          >
            {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
            {camOn ? "Camera On" : "Camera Off"}
          </button>

          <button
            type="button"
            onClick={toggleMic}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 border-[#1E1E24] text-xs font-bold cursor-pointer ${
              micOn ? "bg-[#E8E2D9] text-[#1E1E24]" : "bg-[#F26444] text-[#FFFFFF]"
            }`}
          >
            {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            {micOn ? "Mic On" : "Mic Off"}
          </button>

          <button
            type="button"
            onClick={toggleScreenShare}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 border-[#1E1E24] text-xs font-bold cursor-pointer ${
              screenSharing ? "bg-[#4E8D63] text-[#FFFFFF]" : "bg-[#FFFFFF] text-[#1E1E24]"
            }`}
          >
            <MonitorUp className="w-4 h-4" />
            {screenSharing ? "Sharing Screen" : "Share Screen"}
          </button>

          {lecture?.status !== "live" ? (
            <button
              type="button"
              onClick={handleStartLecture}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4E8D63] border-2 border-[#1E1E24] text-[#FFFFFF] text-xs font-bold cursor-pointer"
            >
              <Play className="w-4 h-4" /> Start Meeting
            </button>
          ) : (
            <button
              type="button"
              onClick={handleEndLecture}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F26444] border-2 border-[#1E1E24] text-[#FFFFFF] text-xs font-bold cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" /> End Meeting
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-[#FFFFFF] border-2 border-[#F26444] text-xs font-bold">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="mb-4 p-3 rounded-xl bg-[#FFFFFF] border-2 border-[#4E8D63] text-xs font-bold">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 space-y-6">
          <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-4">
            <div className="flex items-center justify-between mb-2.5">
              <div className="text-xs font-extrabold text-[#1E1E24]">
                Lecturer Stage {screenSharing ? "• Screen Share Active" : "• Camera Feed"}
              </div>
              <span className="text-[11px] font-mono text-[#1E1E24]/75">
                Code: {lecture?.meeting_code || "—"}
              </span>
            </div>
            <div className="relative aspect-video bg-[#1E1E24] rounded-xl overflow-hidden border-2 border-[#1E1E24] flex items-center justify-center">
              <video
                ref={lecturerVideoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${camOn || screenSharing ? "block" : "hidden"}`}
              />
              {!camOn && !screenSharing && (
                <div className="text-[#FFFFFF] text-xs font-bold">Lecturer Camera Off</div>
              )}
              {screenSharing && (
                <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#4E8D63] border border-[#1E1E24] text-[#FFFFFF] text-[11px] font-bold">
                  Screen Share Broadcast Active
                </div>
              )}
            </div>
          </div>

          {expandedStudent && (
            <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[6px_6px_0px_#1E1E24] p-5">
              <div className="flex items-center justify-between pb-3 mb-4 border-b-2 border-[#E8E2D9]">
                <div>
                  <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#FAF6F0] border border-[#1E1E24]">
                    Expanded Student Face View
                  </span>
                  <h3 className="text-base font-extrabold text-[#1E1E24] mt-1">
                    {expandedStudent.student_name} ({expandedStudent.device_type || "device"})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setExpandedStudentId(null)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E8E2D9] hover:bg-[#DFD7CB] border-2 border-[#1E1E24] text-xs font-bold cursor-pointer"
                >
                  <X className="w-4 h-4" /> Close Expanded View
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="relative aspect-video bg-[#1E1E24] rounded-xl overflow-hidden border-2 border-[#1E1E24]">
                  <video
                    ref={expandedVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {expandedData?.face_detected && expandedData.bbox && (
                    <div
                      className="absolute border-2 border-[#4E8D63] rounded pointer-events-none"
                      style={{
                        left: `${(expandedData.bbox.x / expandedFrameWidth) * 100}%`,
                        top: `${(expandedData.bbox.y / expandedFrameHeight) * 100}%`,
                        width: `${(expandedData.bbox.w / expandedFrameWidth) * 100}%`,
                        height: `${(expandedData.bbox.h / expandedFrameHeight) * 100}%`,
                      }}
                    />
                  )}
                  {expandedData?.face_detected && (
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#4E8D63] border border-[#1E1E24] text-[#FFFFFF] text-xs font-bold">
                      {expandedData.predicted_expression?.toUpperCase()} • {expandedData.confidence}%
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-[#FAF6F0] border-2 border-[#1E1E24] space-y-2.5 text-xs">
                  <div className="font-extrabold text-sm">Face Detection & Expression Details</div>
                  <div>
                    Face Detected:{" "}
                    <strong>
                      {expandedStudent.camera_on === false
                        ? "Camera off"
                        : expandedData
                          ? expandedData.face_detected
                            ? "Yes"
                            : "No face detected"
                          : "Waiting for sample"}
                    </strong>
                  </div>
                  <div>
                    Predicted Expression:{" "}
                    <strong className="uppercase text-[#F26444]">
                      {expandedData?.predicted_expression || "N/A"}
                    </strong>
                  </div>
                  <div>
                    Confidence Score: <strong>{expandedData?.confidence ?? 0}%</strong>
                  </div>
                  {expandedData?.bbox && (
                    <div className="font-mono text-[11px]">
                      Box: x={expandedData.bbox.x}, y={expandedData.bbox.y}, w={expandedData.bbox.w}, h=
                      {expandedData.bbox.h}
                    </div>
                  )}

                  <div className="pt-2 border-t border-[#D2C9BC]">
                    <div className="font-bold mb-1.5">Recent Samples</div>
                    {(expandedData?.recent || []).length === 0 ? (
                      <div className="text-[#1E1E24]/70">Waiting for face samples...</div>
                    ) : (
                      <div className="space-y-1 max-h-32 overflow-y-auto">
                        {expandedData.recent.map((item, idx) => (
                          <div key={idx} className="flex justify-between text-[11px]">
                            <span className="capitalize font-bold">{item.expression}</span>
                            <span>
                              {item.confidence}% • {item.at}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-extrabold text-[#1E1E24]">
                Student Video Gallery ({studentsInRoom.length} joined)
              </h3>
              <span className="text-[11px] text-[#1E1E24]/75">
                Click a student card to expand face detection view
              </span>
            </div>

            {studentsInRoom.length === 0 ? (
              <div className="p-6 rounded-xl bg-[#FAF6F0] border-2 border-dashed border-[#1E1E24] text-center text-xs text-[#1E1E24]/75">
                No students currently in this lecture room. Student video feeds and live FER predictions will appear here once students join.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {studentsInRoom.map((stu) => {
                  const sid = stu.student_id;
                  const vis = studentVision[sid];
                  const hasFace = Boolean(vis?.face_detected);
                  const box = vis?.bbox;
                  const frameWidth = vis?.frame_width || 1;
                  const frameHeight = vis?.frame_height || 1;
                  return (
                    <div
                      key={sid}
                      onClick={() => setExpandedStudentId(sid)}
                      className="group p-3 rounded-xl bg-[#FAF6F0] hover:bg-[#E8E2D9] border-2 border-[#1E1E24] transition cursor-pointer"
                    >
                      <div className="relative aspect-video bg-[#1E1E24] rounded-lg overflow-hidden border border-[#1E1E24] mb-2">
                        <video
                          ref={(el) => {
                            studentVideoRefs.current[sid] = el;
                            if (el && studentStreamsRef.current[sid] && el.srcObject !== studentStreamsRef.current[sid]) {
                              el.srcObject = studentStreamsRef.current[sid];
                            }
                          }}
                          autoPlay
                          playsInline
                          muted
                          className="w-full h-full object-cover"
                        />
                        {hasFace && box && (
                          <div
                            className="absolute border-2 border-[#4E8D63] rounded pointer-events-none"
                            style={{
                              left: `${(box.x / frameWidth) * 100}%`,
                              top: `${(box.y / frameHeight) * 100}%`,
                              width: `${(box.w / frameWidth) * 100}%`,
                              height: `${(box.h / frameHeight) * 100}%`,
                            }}
                          />
                        )}
                        <span className="absolute top-2 right-2 p-1 rounded bg-[#FFFFFF]/90 border border-[#1E1E24] text-[#1E1E24]">
                          <Maximize2 className="w-3 h-3" />
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-extrabold text-[#1E1E24] truncate">
                          {stu.student_name}
                        </div>
                        <div className="flex items-center gap-1 text-[10px] font-bold">
                          <span
                            className={`px-1.5 py-0.5 rounded border border-[#1E1E24] ${
                              stu.camera_on !== false ? "bg-[#4E8D63] text-[#FFFFFF]" : "bg-[#E8E2D9]"
                            }`}
                          >
                            CAM
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded border border-[#1E1E24] ${
                              stu.mic_on !== false ? "bg-[#4E8D63] text-[#FFFFFF]" : "bg-[#E8E2D9]"
                            }`}
                          >
                            MIC
                          </span>
                        </div>
                      </div>

                      <div className="mt-1.5 text-[11px] font-bold flex items-center justify-between">
                        {hasFace ? (
                          <>
                            <span className="uppercase text-[#F26444]">
                              {vis.predicted_expression}
                            </span>
                            <span className="text-[#1E1E24]">{vis.confidence}%</span>
                          </>
                        ) : (
                          <span className="text-[#1E1E24]/65">
                            {stu.camera_on === false
                              ? "Camera off"
                              : vis?.sampled
                                ? "No face detected"
                                : "Waiting for face sample"}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: AI Activity Suggestions & Room Presence */}
        <div className="xl:col-span-4 space-y-6">
          <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-extrabold text-[#1E1E24]">AI Activity Suggestions</h3>
              <button
                type="button"
                onClick={handleEvaluateSuggestion}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F26444] border-2 border-[#1E1E24] text-[#FFFFFF] text-xs font-bold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> Evaluate
              </button>
            </div>
            <p className="text-[11px] text-[#1E1E24]/70 mb-3">
              Suggestions require your approval before posting an announcement to students.
            </p>

            <div className="space-y-3 max-h-96 overflow-y-auto">
              {suggestions.length === 0 ? (
                <div className="text-xs text-[#1E1E24]/70 p-3 rounded-xl bg-[#FAF6F0] border border-[#1E1E24]">
                  No suggestions yet. Click Evaluate to analyze recent expression samples.
                </div>
              ) : (
                suggestions.map((sug) => (
                  <div
                    key={sug.id}
                    className="p-3 rounded-xl bg-[#FAF6F0] border-2 border-[#1E1E24] text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase text-[10px] px-2 py-0.5 rounded-full bg-[#FFFFFF] border border-[#1E1E24]">
                        {sug.status}
                      </span>
                    </div>
                    <p className="font-medium">{sug.rationale}</p>
                    <p className="text-[#1E1E24]/80">
                      <strong>Action:</strong> {sug.suggested_action}
                    </p>
                    {sug.status === "pending" && (
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleSuggestionDecision(sug.id, "approved")}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#4E8D63] border border-[#1E1E24] text-[#FFFFFF] font-bold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSuggestionDecision(sug.id, "rejected")}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#E8E2D9] border border-[#1E1E24] text-[#1E1E24] font-bold cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-4">
            <h3 className="text-sm font-extrabold text-[#1E1E24] mb-2">Room Activity Feed</h3>
            <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
              {alerts.length === 0 ? (
                <div className="text-[#1E1E24]/70">No live room events yet.</div>
              ) : (
                alerts.map((a) => (
                  <div
                    key={a.id}
                    className="p-2.5 rounded-xl bg-[#FAF6F0] border border-[#1E1E24] flex justify-between gap-2"
                  >
                    <span>{a.text}</span>
                    <span className="font-mono text-[10px] shrink-0">{a.time}</span>
                  </div>
                ))
              )}

              
            </div>
          </div>
        </div>
      </div>
    </LecturerLayout>
  );
}

export function ClassroomInsightsPage() {
  const { lectureId: routeLectureId } = useParams();
  const [lectures, setLectures] = useState([]);
  const [selectedId, setSelectedId] = useState(routeLectureId || "");
  const [insights, setInsights] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/lectures")
      .then((res) => {
        const list = res.lectures || [];
        setLectures(list);
        if (!routeLectureId) {
          const target = list.find((lecture) => lecture.status === "live") || list[0];
          setSelectedId(target?.id || "");
        }
      })
      .catch((err) => setError(err.message));
  }, [routeLectureId]);

  useEffect(() => {
    if (!selectedId) return;
    apiRequest(`/api/vision/insights/${selectedId}`)
      .then((data) => {
        setInsights(data);
        setError("");
      })
      .catch((err) => {
        setInsights(null);
        setError(err.message);
      });
  }, [selectedId]);

  return (
    <LecturerLayout title="Classroom AI Insights">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#1E1E24]/75">
          Review recorded facial-expression classifications. These statistics do not measure attention,
          emotion, or student performance.
        </p>
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-xs font-bold"
        >
          <option value="">Select a lecture</option>
          {lectures.map((lecture) => (
            <option key={lecture.id} value={lecture.id}>
              {lecture.title} ({lecture.module_name})
            </option>
          ))}
        </select>
      </div>
      {error && (
        <div className="mb-5 p-3 rounded-xl bg-[#FFFFFF] border-2 border-[#F26444] text-xs font-bold">
          {error}
        </div>
      )}
      {!selectedId ? (
        <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl p-5 text-xs">
          No lectures are available to analyze.
        </div>
      ) : insights ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <SummaryBox title="Participants Monitored" value={insights.participants_monitored} accent="#4E8D63" />
            <SummaryBox title="Recorded Detections" value={insights.total_detected_faces} accent="#F26444" />
            <SummaryBox
              title="Most Frequent Expression"
              value={insights.dominant_expression || "None"}
              accent="#E8E2D9"
            />
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <section className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl p-5">
              <h2 className="font-extrabold mb-3 inline-flex items-center gap-2">
                <Activity className="w-4 h-4" /> Expression Distribution
              </h2>
              {(insights.overall_distribution || []).length === 0 ? (
                <p className="text-xs text-[#1E1E24]/70">No expression data has been recorded.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {insights.overall_distribution.map((row) => (
                    <div key={row.expression} className="flex justify-between gap-3 border-b border-[#E8E2D9] pb-2">
                      <span className="capitalize font-bold">{row.expression}</span>
                      <span>{row.percentage}% ({row.count})</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <section className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl p-5">
              <h2 className="font-extrabold mb-3">Student Samples</h2>
              {(insights.student_summaries || []).length === 0 ? (
                <p className="text-xs text-[#1E1E24]/70">No student samples have been recorded.</p>
              ) : (
                <div className="space-y-3">
                  {insights.student_summaries.map((student) => (
                    <div key={student.student_id} className="p-3 rounded-xl bg-[#FAF6F0] text-xs">
                      <div className="flex justify-between gap-3 font-bold">
                        <span>{student.student_name}</span>
                        <span>{student.detections} samples</span>
                      </div>
                      <div className="mt-1 text-[#1E1E24]/75">
                        Latest: <span className="capitalize">{student.latest_expression || "None"}</span>
                        {" · "}Most frequent:{" "}
                        <span className="capitalize">{student.most_frequent_expression || "None"}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      ) : !error ? (
        <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl p-5 text-xs">
          Loading classroom insights...
        </div>
      ) : null}
    </LecturerLayout>
  );
}

export function ActivitySuggestionsPage() {
  const [lectures, setLectures] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiRequest("/api/lectures")
      .then((res) => {
        const list = res.lectures || [];
        setLectures(list);
        const target = list.find((lecture) => lecture.status === "live") || list[0];
        setSelectedId(target?.id || "");
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    apiRequest(`/api/vision/suggestions/${selectedId}`)
      .then((res) => {
        setSuggestions(res.suggestions || []);
        setError("");
      })
      .catch((err) => {
        setSuggestions([]);
        setError(err.message);
      });
  }, [selectedId]);

  async function handleEvaluate() {
    if (!selectedId) return;
    setError("");
    setStatusMsg("");
    setBusy(true);
    try {
      const res = await apiRequest(
        `/api/vision/suggestions/evaluate/${selectedId}?window_minutes=5`,
        { method: "POST" }
      );
      if (res.suggestion_created && res.suggestion) {
        setSuggestions((previous) => [res.suggestion, ...previous]);
        setStatusMsg("New AI activity suggestion ready for your approval.");
      } else {
        setStatusMsg(res.reason || "No recent detections in window.");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDecision(id, decision) {
    setError("");
    setStatusMsg("");
    try {
      await apiRequest(`/api/vision/suggestions/${id}/decision`, {
        method: "POST",
        body: { decision },
      });
      setSuggestions((previous) =>
        previous.map((suggestion) =>
          suggestion.id === id ? { ...suggestion, status: decision } : suggestion
        )
      );
      setStatusMsg(
        decision === "approved"
          ? "Approved and sent as a classroom announcement to students."
          : "Suggestion rejected."
      );
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <LecturerLayout title="AI Activity Suggestions">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#1E1E24]/75">
          Suggestions are based on recent expression samples and require your approval before sharing.
        </p>
        <div className="flex gap-2">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-xs font-bold"
          >
            <option value="">Select a lecture</option>
            {lectures.map((lecture) => (
              <option key={lecture.id} value={lecture.id}>
                {lecture.title} ({lecture.module_name})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleEvaluate}
            disabled={!selectedId || busy}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#F26444] border-2 border-[#1E1E24] text-[#FFFFFF] text-xs font-bold disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" /> {busy ? "Evaluating..." : "Evaluate"}
          </button>
        </div>
      </div>
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-[#FFFFFF] border-2 border-[#F26444] text-xs font-bold">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="mb-4 p-3 rounded-xl bg-[#FFFFFF] border-2 border-[#4E8D63] text-xs font-bold">
          {statusMsg}
        </div>
      )}
      <div className="space-y-3">
        {!selectedId || suggestions.length === 0 ? (
          <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl p-5 text-xs text-[#1E1E24]/70">
            {selectedId ? "No suggestions for this lecture yet. Select Evaluate to analyze recent samples." : "No lectures are available."}
          </div>
        ) : (
          suggestions.map((suggestion) => (
            <article key={suggestion.id} className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="font-extrabold">Activity Suggestion</h2>
                <span className="px-2.5 py-0.5 rounded-full border border-[#1E1E24] text-[10px] font-bold uppercase">
                  {suggestion.status}
                </span>
              </div>
              <p className="text-xs mb-2">{suggestion.rationale}</p>
              <p className="text-xs text-[#1E1E24]/80">
                <strong>Suggested action:</strong> {suggestion.suggested_action}
              </p>
              {suggestion.status === "pending" && (
                <div className="flex gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => handleDecision(suggestion.id, "approved")}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#4E8D63] border border-[#1E1E24] text-[#FFFFFF] text-xs font-bold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(suggestion.id, "rejected")}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E8E2D9] border border-[#1E1E24] text-xs font-bold"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              )}
            </article>
          ))
        )}
      </div>
    </LecturerLayout>
  );
}

export function StudentManagementPage() {
  const [lectures, setLectures] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [records, setRecords] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/lectures")
      .then((res) => {
        const list = res.lectures || [];
        setLectures(list);
        const target = list.find((lecture) => lecture.status === "live") || list[0];
        setSelectedId(target?.id || "");
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    apiRequest(`/api/lectures/${selectedId}/attendance`)
      .then((res) => {
        setRecords(res.records || []);
        setError("");
      })
      .catch((err) => {
        setRecords([]);
        setError(err.message);
      });
  }, [selectedId]);

  const students = [...new Map(records.map((record) => [record.student_id, record])).values()];

  return (
    <LecturerLayout title="Student Management">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#1E1E24]/75">Review attendance and participation records by lecture.</p>
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-xs font-bold"
        >
          <option value="">Select a lecture</option>
          {lectures.map((lecture) => (
            <option key={lecture.id} value={lecture.id}>
              {lecture.title} ({lecture.module_name})
            </option>
          ))}
        </select>
      </div>
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-[#FFFFFF] border-2 border-[#F26444] text-xs font-bold">
          {error}
        </div>
      )}
      <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl p-5">
        <h2 className="font-extrabold mb-3">Attendance Records ({records.length})</h2>
        {!selectedId || students.length === 0 ? (
          <p className="text-xs text-[#1E1E24]/70">
            {selectedId ? "No attendance records are available for this lecture." : "No lectures are available."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[#1E1E24]">
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Student ID</th>
                  <th className="py-2 pr-3">Attendance</th>
                  <th className="py-2 pr-3">Sessions</th>
                  <th className="py-2">Latest Join</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => {
                  const sessions = records.filter((record) => record.student_id === student.student_id);
                  const latest = sessions[sessions.length - 1];
                  const average =
                    sessions.reduce((sum, record) => sum + Number(record.attendance_percentage || 0), 0) /
                    sessions.length;
                  return (
                    <tr key={student.student_id} className="border-b border-[#E8E2D9]">
                      <td className="py-2 pr-3 font-bold">{student.student_name || "Student"}</td>
                      <td className="py-2 pr-3">{student.student_code || student.student_id}</td>
                      <td className="py-2 pr-3">{average.toFixed(1)}%</td>
                      <td className="py-2 pr-3">{sessions.length}</td>
                      <td className="py-2">{latest?.joined_at ? new Date(latest.joined_at).toLocaleString() : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </LecturerLayout>
  );
}

export function LecturerNotificationsPage() {
  const [lectures, setLectures] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [announcements, setAnnouncements] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/lectures")
      .then((res) => {
        const list = res.lectures || [];
        setLectures(list);
        const target = list.find((lecture) => lecture.status === "live") || list[0];
        setSelectedId(target?.id || "");
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    apiRequest(`/api/vision/announcements/${selectedId}`)
      .then((res) => {
        setAnnouncements(res.announcements || []);
        setError("");
      })
      .catch((err) => {
        setAnnouncements([]);
        setError(err.message);
      });
  }, [selectedId]);

  return (
    <LecturerLayout title="Notifications">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#1E1E24]/75">View announcements shared with students for each lecture.</p>
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-xs font-bold"
        >
          <option value="">Select a lecture</option>
          {lectures.map((lecture) => (
            <option key={lecture.id} value={lecture.id}>
              {lecture.title} ({lecture.module_name})
            </option>
          ))}
        </select>
      </div>
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-[#FFFFFF] border-2 border-[#F26444] text-xs font-bold">
          {error}
        </div>
      )}
      <div className="space-y-3">
        {announcements.length === 0 ? (
          <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl p-5 text-xs text-[#1E1E24]/70">
            {selectedId ? "No announcements have been shared for this lecture." : "No lectures are available."}
          </div>
        ) : (
          announcements.map((announcement) => (
            <article key={announcement.id} className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl p-5">
              <div className="flex flex-wrap justify-between gap-2 mb-2">
                <h2 className="font-extrabold">{announcement.title}</h2>
                <span className="text-[11px] text-[#1E1E24]/70">
                  {announcement.created_at ? new Date(announcement.created_at).toLocaleString() : ""}
                </span>
              </div>
              <p className="text-xs">{announcement.message}</p>
            </article>
          ))
        )}
      </div>
    </LecturerLayout>
  );
}

export function LecturerSettingsPage() {
  const { user } = useAuth();

  return (
    <LecturerLayout title="Profile & Settings">
      <section className="max-w-2xl bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-5">
        <h2 className="text-base font-extrabold mb-4">Lecturer Profile</h2>
        <dl className="space-y-3 text-xs">
          <div className="flex justify-between gap-4 border-b border-[#E8E2D9] pb-2">
            <dt className="font-bold">Name</dt>
            <dd>{user?.full_name || "—"}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-[#E8E2D9] pb-2">
            <dt className="font-bold">Email</dt>
            <dd>{user?.email || "—"}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-[#E8E2D9] pb-2">
            <dt className="font-bold">Lecturer ID</dt>
            <dd>{user?.lecturer_id || "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="font-bold">Department</dt>
            <dd>{user?.department || "—"}</dd>
          </div>
        </dl>
        <p className="mt-4 text-[11px] text-[#1E1E24]/70">
          Profile details are managed by your account and are shown here for reference.
        </p>
      </section>
    </LecturerLayout>
  );
}
