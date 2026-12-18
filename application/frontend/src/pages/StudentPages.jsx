import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CheckSquare,
  Film,
  LayoutDashboard,
  LogOut,
  Mic,
  MicOff,
  PhoneOff,
  Settings,
  Sliders,
  UserCheck,
  Video,
  VideoOff,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest, getToken, WS_BASE } from "../lib/api";
import BrandLogo from "../components/BrandLogo";

const DEVICE_PREF_KEY = "facesense_student_device_prefs";

function loadDevicePrefs() {
  try {
    return {
      deviceType: "laptop",
      cameraOn: true,
      micOn: true,
      speakerVolume: 80,
      ...(JSON.parse(localStorage.getItem(DEVICE_PREF_KEY)) || {}),
    };
  } catch {
    return {
      deviceType: "laptop",
      cameraOn: true,
      micOn: true,
      speakerVolume: 80,
    };
  }
}

function saveDevicePrefs(prefs) {
  localStorage.setItem(DEVICE_PREF_KEY, JSON.stringify(prefs));
}

export function StudentLayout({ title, children, announcements = [] }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const nav = [
    { to: "/student/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/student/lectures", label: "My Lectures", icon: Film },
    { to: "/student/devices", label: "Device Testing", icon: Sliders },
    { to: "/student/join", label: "Join Lecture", icon: CheckSquare },
    { to: "/student/attendance", label: "Attendance History", icon: UserCheck },
    { to: "/student/settings", label: "Profile & Settings", icon: Settings },
  ];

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
                Student Portal
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF6F0] border border-[#1E1E24] text-[10px] font-bold">
              <Bell className="w-3 h-3 text-[#F26444]" />
              {announcements.length}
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
          <div className="text-xs font-extrabold truncate">
            {user?.full_name}
          </div>
          <div className="text-[11px] text-[#1E1E24]/75 truncate mb-2.5">
            {user?.student_id} • {user?.department}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#E8E2D9] hover:bg-[#DFD7CB] border-2 border-[#1E1E24] text-xs font-bold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="bg-[#FFFFFF] border-b-2 border-[#1E1E24] px-5 py-4 flex items-center justify-between gap-3">
          <h1 className="text-lg sm:text-xl font-extrabold truncate">
            {title}
          </h1>
          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#FAF6F0] border border-[#1E1E24]">
            Student Classroom
          </span>
        </header>
        <main className="p-5 sm:p-7 max-w-7xl mx-auto">{children}</main>
      </div>
    </div>
  );
}

export function StudentDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [lectures, setLectures] = useState([]);

  useEffect(() => {
    apiRequest("/api/lectures")
      .then((res) => setLectures(res.lectures || []))
      .catch(() => {});
  }, []);

  const liveLecture = lectures.find((l) => l.status === "live");
  const upcomingLectures = lectures.filter((l) => l.status === "scheduled");

  return (
    <StudentLayout title="Student Dashboard">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold">
            Welcome, {user?.full_name}
          </h2>
          <p className="text-xs text-[#1E1E24]/75 mt-1">
            Test your camera and microphone, join active lectures, and view
            lecturer announcements.
          </p>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => navigate("/student/devices")}
            className="px-4 py-2.5 rounded-xl bg-[#E8E2D9] border-2 border-[#1E1E24] text-xs font-bold cursor-pointer"
          >
            Test Devices
          </button>
          <button
            type="button"
            onClick={() => navigate("/student/join")}
            className="px-4 py-2.5 rounded-xl bg-[#F26444] border-2 border-[#1E1E24] shadow-[3px_3px_0px_#1E1E24] text-[#FFFFFF] text-xs font-bold cursor-pointer"
          >
            {liveLecture ? "Join Live Lecture" : "Join Lecture"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-5 space-y-3">
          <h3 className="text-base font-extrabold">
            Active & Upcoming Lectures
          </h3>
          {liveLecture && (
            <div className="p-3.5 rounded-xl bg-[#FAF6F0] border-2 border-[#4E8D63] flex items-center justify-between">
              <div>
                <div className="text-xs font-bold uppercase text-[#4E8D63]">
                  Live Now
                </div>
                <div className="font-extrabold text-sm">
                  {liveLecture.title}
                </div>
                <div className="text-xs text-[#1E1E24]/75">
                  Code:{" "}
                  <span className="font-mono font-bold">
                    {liveLecture.meeting_code}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  navigate(`/student/join?code=${liveLecture.meeting_code}`)
                }
                className="px-3.5 py-1.5 rounded-xl bg-[#4E8D63] border-2 border-[#1E1E24] text-[#FFFFFF] text-xs font-bold cursor-pointer"
              >
                Join
              </button>
            </div>
          )}
          {upcomingLectures.length === 0 && !liveLecture ? (
            <p className="text-xs text-[#1E1E24]/70">
              No live or scheduled lectures available right now.
            </p>
          ) : (
            upcomingLectures.slice(0, 4).map((lec) => (
              <div
                key={lec.id}
                className="p-3 rounded-xl bg-[#FAF6F0] border border-[#1E1E24] flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold">{lec.title}</div>
                  <div className="text-[#1E1E24]/70">
                    {lec.module_name} •{" "}
                    {new Date(lec.scheduled_start).toLocaleString()}
                  </div>
                </div>
                <span className="font-mono font-bold">{lec.meeting_code}</span>
              </div>
            ))
          )}
        </div>

        <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-5 space-y-2 text-xs">
          <h3 className="text-base font-extrabold mb-2">Student Profile</h3>
          <div>
            <strong>Name:</strong> {user?.full_name}
          </div>
          <div>
            <strong>Student ID:</strong> {user?.student_id}
          </div>
          <div>
            <strong>Department:</strong> {user?.department}
          </div>
          <div>
            <strong>Enrolled Modules:</strong>{" "}
            {(user?.enrolled_modules || []).join(", ") || "None listed"}
          </div>
        </div>
      </div>
    </StudentLayout>
  );
}

export function DeviceTestingPage() {
  const [prefs, setPrefs] = useState(loadDevicePrefs);
  const [cameras, setCameras] = useState([]);
  const [mics, setMics] = useState([]);
  const [statusText, setStatusText] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const startPreview = useCallback(async (nextPrefs) => {
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        video: nextPrefs.cameraOn,
        audio: nextPrefs.micOn,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      setCameras(devices.filter((d) => d.kind === "videoinput"));
      setMics(devices.filter((d) => d.kind === "audioinput"));
      setStatusText("Camera and microphone test succeeded.");
    } catch (error) {
      setStatusText(
        `Could not access camera/microphone: ${error.message || "Check browser permissions."}`,
      );
    }
  }, []);

  useEffect(() => {
    const previewTimer = window.setTimeout(
      () => startPreview(loadDevicePrefs()),
      0,
    );
    return () => {
      window.clearTimeout(previewTimer);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [startPreview]);

  function updatePref(patch) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    saveDevicePrefs(next);
    if ("cameraOn" in patch || "micOn" in patch) {
      setStatusText("");
      startPreview(next);
    }
  }

  function testPreview() {
    setStatusText("");
    startPreview(prefs);
  }

  function playTestBeep() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = Math.max(0.01, (prefs.speakerVolume || 80) / 500);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
      setStatusText("Speaker test tone played.");
    } catch {
      setStatusText("Audio playback unavailable in this browser context.");
    }
  }

  return (
    <StudentLayout title="Device Testing & Setup">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-5 space-y-4">
          <h2 className="text-base font-extrabold">Camera Preview</h2>
          <div className="aspect-video bg-[#1E1E24] rounded-xl overflow-hidden border-2 border-[#1E1E24] flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${prefs.cameraOn ? "block" : "hidden"}`}
            />
            {!prefs.cameraOn && (
              <div className="text-[#FFFFFF] text-xs font-bold">
                Camera Preview Off
              </div>
            )}
          </div>
          {statusText && (
            <div className="p-3 rounded-xl bg-[#FAF6F0] border border-[#1E1E24] text-xs font-bold">
              {statusText}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-5 space-y-4 text-xs">
          <h2 className="text-base font-extrabold">Device Preferences</h2>

          <div>
            <label className="block font-bold mb-1">Device Type</label>
            <div className="grid grid-cols-2 gap-2">
              {["laptop", "phone"].map((dtype) => (
                <button
                  key={dtype}
                  type="button"
                  onClick={() => updatePref({ deviceType: dtype })}
                  className={`py-2 rounded-xl border-2 border-[#1E1E24] font-bold capitalize cursor-pointer ${
                    prefs.deviceType === dtype
                      ? "bg-[#F26444] text-[#FFFFFF]"
                      : "bg-[#E8E2D9]"
                  }`}
                >
                  {dtype}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-bold mb-1">
              Camera ({cameras.length} detected)
            </label>
            <select className="w-full px-3 py-2 rounded-xl bg-[#FAF6F0] border-2 border-[#1E1E24]">
              {cameras.length === 0 ? (
                <option>Default Camera</option>
              ) : (
                cameras.map((c, idx) => (
                  <option key={c.deviceId || idx}>
                    {c.label || `Camera ${idx + 1}`}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block font-bold mb-1">
              Microphone ({mics.length} detected)
            </label>
            <select className="w-full px-3 py-2 rounded-xl bg-[#FAF6F0] border-2 border-[#1E1E24]">
              {mics.length === 0 ? (
                <option>Default Microphone</option>
              ) : (
                mics.map((m, idx) => (
                  <option key={m.deviceId || idx}>
                    {m.label || `Microphone ${idx + 1}`}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block font-bold mb-1">
              Speaker Volume ({prefs.speakerVolume}%)
            </label>
            <input
              type="range"
              min={0}
              max={100}
              value={prefs.speakerVolume}
              onChange={(e) =>
                updatePref({ speakerVolume: Number(e.target.value) })
              }
              className="w-full accent-[#F26444]"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => updatePref({ cameraOn: !prefs.cameraOn })}
              className="px-3.5 py-2 rounded-xl bg-[#E8E2D9] border-2 border-[#1E1E24] font-bold cursor-pointer"
            >
              {prefs.cameraOn ? "Turn Camera Off" : "Turn Camera On"}
            </button>
            <button
              type="button"
              onClick={() => updatePref({ micOn: !prefs.micOn })}
              className="px-3.5 py-2 rounded-xl bg-[#E8E2D9] border-2 border-[#1E1E24] font-bold cursor-pointer"
            >
              {prefs.micOn ? "Mute Mic" : "Unmute Mic"}
            </button>
            <button
              type="button"
              onClick={playTestBeep}
              className="px-3.5 py-2 rounded-xl bg-[#4E8D63] border-2 border-[#1E1E24] text-[#FFFFFF] font-bold cursor-pointer"
            >
              Test Speaker
            </button>
            <button
              type="button"
              onClick={testPreview}
              className="px-3.5 py-2 rounded-xl bg-[#F26444] border-2 border-[#1E1E24] text-[#FFFFFF] font-bold cursor-pointer"
            >
              Refresh Camera
            </button>
          </div>
        </div>
      </div>
    </StudentLayout>
  );
}

export function JoinLecturePage() {
  const { user } = useAuth();
  const [lectures, setLectures] = useState([]);
  const [meetingCode, setMeetingCode] = useState("");
  const [password, setPassword] = useState("");
  const [activeLecture, setActiveLecture] = useState(null);
  const [announcements, setAnnouncements] = useState([]);
  const [camOn, setCamOn] = useState(() => loadDevicePrefs().cameraOn);
  const [micOn, setMicOn] = useState(() => loadDevicePrefs().micOn);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [cameraStatus, setCameraStatus] = useState("");
  const [lecturerFeedReady, setLecturerFeedReady] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [isLoadingLectures, setIsLoadingLectures] = useState(true);

  const wsRef = useRef(null);
  const lecturerVideoRef = useRef(null);
  const localVideoRef = useRef(null);
  const prejoinVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peerConnectionsRef = useRef({});
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    };
  }, []);

  useEffect(() => {
    apiRequest("/api/lectures")
      .then((res) => {
        const list = res.lectures || [];
        setLectures(list);
        const params = new URLSearchParams(window.location.search);
        const codeParam = params.get("code");
        if (codeParam) setMeetingCode(codeParam);
        else {
          const live = list.find((l) => l.status === "live");
          if (live) setMeetingCode(live.meeting_code);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setIsLoadingLectures(false));
  }, []);

  function cleanupMediaAndPeers() {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    Object.values(peerConnectionsRef.current).forEach((pc) => pc.close());
    peerConnectionsRef.current = {};
    if (lecturerVideoRef.current) {
      lecturerVideoRef.current.srcObject = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    if (prejoinVideoRef.current) {
      prejoinVideoRef.current.srcObject = null;
    }
    setLecturerFeedReady(false);
  }

  useEffect(() => {
    if (!activeLecture?.id) return;

    let cancelled = false;
    let ws;
    apiRequest(`/api/vision/announcements/${activeLecture.id}`)
      .then((res) => {
        if (!cancelled) setAnnouncements(res.announcements || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });

    const token = getToken();
    if (!token) {
      return () => {
        cancelled = true;
      };
    }
    ws = new WebSocket(
      `${WS_BASE}/ws/lectures/${activeLecture.id}?token=${encodeURIComponent(token)}`,
    );
    wsRef.current = ws;

    ws.onerror = () => setError("Could not connect to the live classroom.");
    ws.onmessage = async (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "classroom_announcement") {
          setAnnouncements((prev) => [
            {
              id: `${Date.now()}`,
              title: msg.title || "Classroom Announcement",
              message: msg.message,
              created_at: msg.timestamp,
            },
            ...prev,
          ]);
        } else if (msg.type === "lecture_ended") {
          setInfo("The lecturer has ended the meeting.");
          cleanupMediaAndPeers();
          setActiveLecture(null);
        } else if (msg.type === "webrtc_offer" && msg.from_user_id && msg.sdp) {
          const pc = new RTCPeerConnection({
            iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
          });
          peerConnectionsRef.current[msg.from_user_id] = pc;

          if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((track) => {
              pc.addTrack(track, localStreamRef.current);
            });
          }

          pc.ontrack = (event) => {
            const remoteStream =
              event.streams?.[0] || new MediaStream([event.track]);
            if (lecturerVideoRef.current) {
              lecturerVideoRef.current.srcObject = remoteStream;
            }
            if (event.track.kind === "video") setLecturerFeedReady(true);
          };

          pc.onicecandidate = (event) => {
            if (event.candidate && ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  type: "webrtc_ice_candidate",
                  target_user_id: msg.from_user_id,
                  candidate: event.candidate,
                }),
              );
            }
          };

          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          ws.send(
            JSON.stringify({
              type: "webrtc_answer",
              target_user_id: msg.from_user_id,
              sdp: pc.localDescription,
            }),
          );
        } else if (
          msg.type === "webrtc_ice_candidate" &&
          msg.from_user_id &&
          msg.candidate
        ) {
          const pc = peerConnectionsRef.current[msg.from_user_id];
          if (pc) {
            await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
          }
        }
      } catch (err) {
        setError(`Live classroom connection failed: ${err.message}`);
      }
    };

    return () => {
      cancelled = true;
      ws?.close();
      wsRef.current = null;
      cleanupMediaAndPeers();
    };
  }, [activeLecture?.id]);

  async function ensureLocalMedia() {
    if (!camOn && !micOn) return null;

    const currentStream = localStreamRef.current;
    const hasRequestedTracks =
      currentStream &&
      (!camOn || currentStream.getVideoTracks().length > 0) &&
      (!micOn || currentStream.getAudioTracks().length > 0);

    if (hasRequestedTracks) {
      currentStream.getVideoTracks().forEach((track) => {
        track.enabled = camOn;
      });
      currentStream.getAudioTracks().forEach((track) => {
        track.enabled = micOn;
      });
      if (prejoinVideoRef.current) {
        prejoinVideoRef.current.srcObject = currentStream;
      }
      return currentStream;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        "Camera and microphone access is not available in this browser.",
      );
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      video: camOn,
      audio: micOn,
    });
    if (!mountedRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return null;
    }
    currentStream?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = stream;
    if (prejoinVideoRef.current) {
      prejoinVideoRef.current.srcObject = stream;
    }
    return stream;
  }

  async function startCameraPreview() {
    setCameraStatus("");
    try {
      const stream = await ensureLocalMedia();
      if (mountedRef.current) {
        setCameraStatus(
          stream
            ? "Camera and microphone are ready to use."
            : "Turn on the camera or microphone to test it.",
        );
      }
    } catch (err) {
      if (mountedRef.current) {
        setCameraStatus(
          err.message || "Could not access the camera or microphone.",
        );
      }
    }
  }

  function handleToggleStudentCam() {
    const next = !camOn;
    const videoTracks = localStreamRef.current?.getVideoTracks() || [];
    if (next && videoTracks.length === 0) {
      setError(
        "No camera stream is available. Leave and rejoin with the camera enabled.",
      );
      return;
    }
    setCamOn(next);
    videoTracks.forEach((t) => {
      t.enabled = next;
    });
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "media_state",
          user_id: user?.id,
          camera_on: next,
          mic_on: micOn,
        }),
      );
    }
  }

  function handleToggleStudentMic() {
    const next = !micOn;
    const audioTracks = localStreamRef.current?.getAudioTracks() || [];
    if (next && audioTracks.length === 0) {
      setError(
        "No microphone stream is available. Leave and rejoin with the microphone enabled.",
      );
      return;
    }
    setMicOn(next);
    audioTracks.forEach((t) => {
      t.enabled = next;
    });
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "media_state",
          user_id: user?.id,
          camera_on: camOn,
          mic_on: next,
        }),
      );
    }
  }

  async function handleJoin(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    const target = lectures.find(
      (l) => l.meeting_code.toLowerCase() === meetingCode.trim().toLowerCase(),
    );
    if (!target) {
      setError("No lecture found with that Meeting ID.");
      return;
    }

    setIsJoining(true);
    try {
      if (camOn || micOn) {
        try {
          await ensureLocalMedia();
          setCameraStatus("Media devices are ready for the lecture.");
        } catch (mediaError) {
          setCameraStatus(
            `${mediaError.message || "Camera or microphone unavailable."} You can still join to watch the lecture.`,
          );
        }
      }
      if (!mountedRef.current) return;

      const prefs = loadDevicePrefs();
      const cameraReady = Boolean(
        localStreamRef.current?.getVideoTracks().some((track) => track.enabled),
      );
      const microphoneReady = Boolean(
        localStreamRef.current?.getAudioTracks().some((track) => track.enabled),
      );
      if (camOn && !cameraReady) setCamOn(false);
      if (micOn && !microphoneReady) setMicOn(false);
      const res = await apiRequest(`/api/lectures/${target.id}/join`, {
        method: "POST",
        body: {
          password: password || null,
          device_type: prefs.deviceType || "laptop",
          camera_on: camOn && cameraReady,
          mic_on: micOn && microphoneReady,
        },
      });
      if (!mountedRef.current) return;
      setActiveLecture(res.lecture);
      setInfo(
        `Joined "${res.lecture.title}" on ${prefs.deviceType || "laptop"}.` +
          (camOn && !cameraReady ? " No camera feed is available." : "") +
          (micOn && !microphoneReady ? " No microphone is available." : ""),
      );
    } catch (err) {
      if (mountedRef.current) setError(err.message);
    } finally {
      if (mountedRef.current) setIsJoining(false);
    }
  }

  async function handleLeave() {
    if (!activeLecture) return;
    setError("");
    try {
      await apiRequest(`/api/lectures/${activeLecture.id}/leave`, {
        method: "POST",
      });
      cleanupMediaAndPeers();
      setActiveLecture(null);
      setInfo("You have left the lecture.");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <StudentLayout title="Join & Live Lecture" announcements={announcements}>
      {error && (
        <div className="mb-4 p-3.5 rounded-xl bg-[#FFFFFF] border-2 border-[#F26444] text-xs font-bold">
          {error}
        </div>
      )}
      {info && (
        <div className="mb-4 p-3.5 rounded-xl bg-[#FFFFFF] border-2 border-[#4E8D63] text-xs font-bold">
          {info}
        </div>
      )}

      {!activeLecture ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <section className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[5px_5px_0px_#1E1E24] p-5 space-y-3">
            <h2 className="text-base font-extrabold">Camera Check</h2>
            <div className="relative aspect-video bg-[#1E1E24] rounded-xl border-2 border-[#1E1E24] overflow-hidden flex items-center justify-center">
              <video
                ref={prejoinVideoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${camOn ? "block" : "hidden"}`}
              />
              {!camOn && (
                <span className="text-xs font-bold text-[#FFFFFF]">
                  Camera preview is off
                </span>
              )}
            </div>
            {cameraStatus && (
              <p className="text-xs text-[#1E1E24]/75" role="status">
                {cameraStatus}
              </p>
            )}
            <button
              type="button"
              onClick={startCameraPreview}
              className="px-3.5 py-2 rounded-xl bg-[#E8E2D9] border-2 border-[#1E1E24] text-xs font-bold cursor-pointer"
            >
              Test Camera & Microphone
            </button>
            <p className="text-[11px] text-[#1E1E24]/70">
              This preview is private to you. During the lecture, you will see
              the lecturer’s video only.
            </p>
          </section>

          <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[5px_5px_0px_#1E1E24] p-6">
            <h2 className="text-lg font-extrabold mb-3">Join Active Lecture</h2>
            <form onSubmit={handleJoin} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold mb-1">
                  Meeting ID / Code
                </label>
                <input
                  type="text"
                  required
                  value={meetingCode}
                  onChange={(e) => setMeetingCode(e.target.value)}
                  placeholder="e.g. A1B2C3"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] font-mono text-sm"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">
                  Meeting Password (if required)
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border-2 border-[#1E1E24] text-sm"
                />
              </div>

              <div className="flex gap-4">
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={camOn}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      setCamOn(enabled);
                      localStreamRef.current
                        ?.getVideoTracks()
                        .forEach((track) => {
                          track.enabled = enabled;
                        });
                    }}
                    className="w-4 h-4 accent-[#F26444]"
                  />
                  Camera On
                </label>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={micOn}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      setMicOn(enabled);
                      localStreamRef.current
                        ?.getAudioTracks()
                        .forEach((track) => {
                          track.enabled = enabled;
                        });
                    }}
                    className="w-4 h-4 accent-[#F26444]"
                  />
                  Microphone On
                </label>
              </div>

              <button
                type="submit"
                disabled={isJoining || isLoadingLectures}
                className="w-full py-3 rounded-xl bg-[#F26444] hover:bg-[#E05334] border-2 border-[#1E1E24] shadow-[3px_3px_0px_#1E1E24] text-[#FFFFFF] text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {isLoadingLectures
                  ? "Loading lectures..."
                  : isJoining
                    ? "Checking devices and joining..."
                    : "Join Lecture"}
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold">
                  {activeLecture.title}
                </h2>
                <p className="text-xs text-[#1E1E24]/75">
                  {activeLecture.module_name} • Meeting Code:{" "}
                  <span className="font-mono font-bold">
                    {activeLecture.meeting_code}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleLeave}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F26444] border-2 border-[#1E1E24] text-[#FFFFFF] text-xs font-bold cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" /> Leave Lecture
              </button>
            </div>

            <div className="relative aspect-video bg-[#1E1E24] rounded-xl border-2 border-[#1E1E24] overflow-hidden flex items-center justify-center text-[#FFFFFF]">
              <video
                ref={lecturerVideoRef}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
              {!lecturerFeedReady && (
                <span className="absolute text-xs font-bold text-white/80">
                  Waiting for lecturer video…
                </span>
              )}
              <div className="absolute right-3 bottom-3 w-32 sm:w-44 aspect-video overflow-hidden rounded-lg border-2 border-white bg-[#34343B] shadow-lg">
                <video
                  ref={(el) => {
                    localVideoRef.current = el;
                    if (
                      el &&
                      localStreamRef.current &&
                      el.srcObject !== localStreamRef.current
                    ) {
                      el.srcObject = localStreamRef.current;
                    }
                  }}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${camOn ? "block" : "hidden"}`}
                />
                {!camOn && (
                  <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold">
                    Camera off
                  </span>
                )}
                <span className="absolute top-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-bold">
                  You
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleToggleStudentCam}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E8E2D9] border-2 border-[#1E1E24] text-xs font-bold cursor-pointer"
              >
                {camOn ? (
                  <Video className="w-4 h-4" />
                ) : (
                  <VideoOff className="w-4 h-4" />
                )}
                {camOn ? "Camera On" : "Camera Off"}
              </button>
              <button
                type="button"
                onClick={handleToggleStudentMic}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E8E2D9] border-2 border-[#1E1E24] text-xs font-bold cursor-pointer"
              >
                {micOn ? (
                  <Mic className="w-4 h-4" />
                ) : (
                  <MicOff className="w-4 h-4" />
                )}
                {micOn ? "Mic On" : "Mic Off"}
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-5 space-y-3">
            <h3 className="text-sm font-extrabold">Lecturer Announcements</h3>
            {announcements.length === 0 ? (
              <p className="text-xs text-[#1E1E24]/70">
                No approved announcements yet.
              </p>
            ) : (
              announcements.map((a) => (
                <div
                  key={a.id}
                  className="p-3 rounded-xl bg-[#FAF6F0] border-2 border-[#1E1E24] text-xs space-y-1"
                >
                  <div className="font-bold text-[#4E8D63]">{a.title}</div>
                  <div>{a.message}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </StudentLayout>
  );
}

export function StudentAttendancePage() {
  const [records, setRecords] = useState([]);
  const [averageAttendance, setAverageAttendance] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest("/api/lectures/attendance/history")
      .then((res) => {
        setRecords(res.records || []);
        setAverageAttendance(res.average_attendance_percentage || 0);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <StudentLayout title="Attendance History">
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-[#FFFFFF] border-2 border-[#F26444] text-xs font-bold">
          {error}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
        <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-4">
          <div className="text-xs font-bold text-[#1E1E24]/75">
            Lectures Attended
          </div>
          <div className="text-2xl font-extrabold mt-1">{records.length}</div>
        </div>
        <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-4">
          <div className="text-xs font-bold text-[#1E1E24]/75">
            Average Attendance
          </div>
          <div className="text-2xl font-extrabold mt-1">
            {averageAttendance}%
          </div>
        </div>
      </div>
      <section className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-5">
        <h2 className="inline-flex items-center gap-2 text-base font-extrabold mb-3">
          <UserCheck className="w-4 h-4" /> Participation Records
        </h2>
        {loading ? (
          <p className="text-xs text-[#1E1E24]/70">
            Loading attendance records...
          </p>
        ) : records.length === 0 ? (
          <p className="text-xs text-[#1E1E24]/70">
            No attendance records are available yet.
          </p>
        ) : (
          <div className="space-y-3">
            {records.map((record) => (
              <article
                key={record.id}
                className="p-3 rounded-xl bg-[#FAF6F0] border border-[#1E1E24] flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <h3 className="font-extrabold">
                    {record.lecture_title || "Lecture"}
                  </h3>
                  <p className="text-[#1E1E24]/70 mt-1">
                    {record.module_name || "Module"} ·{" "}
                    {record.joined_at
                      ? new Date(record.joined_at).toLocaleString()
                      : "Time unavailable"}
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-bold">
                    {record.attendance_percentage}% attendance
                  </div>
                  <div className="text-[#1E1E24]/70">
                    {Math.floor(Number(record.duration_seconds || 0) / 60)}{" "}
                    minutes ·{" "}
                    {record.is_currently_in_meeting
                      ? "In progress"
                      : "Completed"}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </StudentLayout>
  );
}

export function StudentLecturesListPage({ title }) {
  const navigate = useNavigate();
  const [lectures, setLectures] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/lectures")
      .then((res) => setLectures(res.lectures || []))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <StudentLayout title={title}>
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-[#FFFFFF] border-2 border-[#F26444] text-xs font-bold">
          {error}
        </div>
      )}
      <div className="space-y-3">
        {lectures.length === 0 ? (
          <div className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl p-5 text-xs text-[#1E1E24]/70">
            No lectures are available.
          </div>
        ) : (
          lectures.map((lecture) => (
            <article
              key={lecture.id}
              className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <h2 className="text-sm font-extrabold">{lecture.title}</h2>
                <p className="text-xs text-[#1E1E24]/70 mt-1">
                  {lecture.module_name} ·{" "}
                  {lecture.scheduled_start
                    ? new Date(lecture.scheduled_start).toLocaleString()
                    : "Time not scheduled"}
                </p>
                <p className="text-xs mt-1">
                  Meeting code:{" "}
                  <span className="font-mono font-bold">
                    {lecture.meeting_code}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full border border-[#1E1E24] text-[10px] font-bold uppercase">
                  {lecture.status}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/student/join?code=${encodeURIComponent(lecture.meeting_code || "")}`,
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-[#F26444] border-2 border-[#1E1E24] text-[#FFFFFF] text-xs font-bold cursor-pointer"
                >
                  Join
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </StudentLayout>
  );
}

export function StudentSettingsPage() {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState(loadDevicePrefs);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  function handleSave(event) {
    event.preventDefault();
    setError("");
    setSaved(false);
    try {
      saveDevicePrefs(prefs);
      setSaved(true);
    } catch (err) {
      setError(err.message || "Unable to save device preferences.");
    }
  }

  return (
    <StudentLayout title="Profile & Settings">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-5">
          <h2 className="text-base font-extrabold mb-4">Student Profile</h2>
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
              <dt className="font-bold">Student ID</dt>
              <dd>{user?.student_id || "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="font-bold">Department</dt>
              <dd>{user?.department || "—"}</dd>
            </div>
          </dl>
        </section>

        <form
          onSubmit={handleSave}
          className="bg-[#FFFFFF] border-2 border-[#1E1E24] rounded-2xl shadow-[4px_4px_0px_#1E1E24] p-5 space-y-4"
        >
          <h2 className="text-base font-extrabold">Device Preferences</h2>
          <label className="block text-xs font-bold">
            Device type
            <select
              value={prefs.deviceType}
              onChange={(event) =>
                setPrefs({ ...prefs, deviceType: event.target.value })
              }
              className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF6F0] border-2 border-[#1E1E24]"
            >
              <option value="laptop">Laptop</option>
              <option value="desktop">Desktop</option>
              <option value="tablet">Tablet</option>
              <option value="phone">Phone</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={prefs.cameraOn}
              onChange={(event) =>
                setPrefs({ ...prefs, cameraOn: event.target.checked })
              }
            />
            Camera enabled by default
          </label>
          <label className="flex items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={prefs.micOn}
              onChange={(event) =>
                setPrefs({ ...prefs, micOn: event.target.checked })
              }
            />
            Microphone enabled by default
          </label>
          <label className="block text-xs font-bold">
            Speaker volume: {prefs.speakerVolume}%
            <input
              type="range"
              min="0"
              max="100"
              value={prefs.speakerVolume}
              onChange={(event) =>
                setPrefs({
                  ...prefs,
                  speakerVolume: Number(event.target.value),
                })
              }
              className="mt-2 w-full"
            />
          </label>
          {error && <p className="text-xs font-bold text-[#F26444]">{error}</p>}
          {saved && (
            <p className="text-xs font-bold text-[#4E8D63]">
              Preferences saved.
            </p>
          )}
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#F26444] border-2 border-[#1E1E24] text-[#FFFFFF] text-xs font-bold cursor-pointer"
          >
            Save Preferences
          </button>
        </form>
      </div>
    </StudentLayout>
  );
}
