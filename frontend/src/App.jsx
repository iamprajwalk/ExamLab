import { useState, useEffect } from "react";
import {
  FileText,
  MessageSquare,
  HelpCircle,
  Upload,
  CheckCircle2,
  Sparkles,
  Eye,
  EyeOff,
  Loader2,
  FileCheck,
  AlertCircle,
  BookOpen,
  SlidersHorizontal,
  Layers,
  Trash2,
  Send,
  GraduationCap,
  Copy,
  Check,
  FlipHorizontal2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Pin,
  Download,
  Flame,
  Radar,
  Lock,
  BarChart3,
  TrendingUp,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "https://examlab-l579.onrender.com";

const MAX_NOTES_FILES = 10;
const MAX_PYQ_FILES = 5;
const MIN_PYQS_FOR_ANALYSIS = 2;
const MAX_FILE_SIZE_MB = 25;
const ACCEPTED_FILE_TYPES =
  ".pdf,.pptx,.ppt,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.ms-powerpoint";

function extractError(detail, fallback) {
  if (!detail) return fallback;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail.map((d) => d.msg || JSON.stringify(d)).join(", ");
  }
  return JSON.stringify(detail);
}

function formatMath(text) {
  if (!text) return "";
  return text
    .replace(/\\leftrightarrow|<->/g, "↔")
    .replace(/\\rightarrow|->/g, "→")
    .replace(/\\leftarrow|<-/g, "←")
    .replace(/\\Rightarrow|=>/g, "⇒")
    .replace(/\\Leftrightarrow/g, "⇔")
    .replace(/\\lor|\\vee/g, "∨")
    .replace(/\\land|\\wedge/g, "∧")
    .replace(/\\neg|\\lnot/g, "¬")
    .replace(/\\forall/g, "∀")
    .replace(/\\exists/g, "∃")
    .replace(/\\in\b/g, "∈")
    .replace(/\\notin\b/g, "∉")
    .replace(/\\subseteq/g, "⊆")
    .replace(/\\subset/g, "⊂")
    .replace(/\\cup/g, "∪")
    .replace(/\\cap/g, "∩")
    .replace(/\\emptyset/g, "∅")
    .replace(/\\neq/g, "≠")
    .replace(/\\leq/g, "≤")
    .replace(/\\geq/g, "≥")
    .replace(/\\approx/g, "≈")
    .replace(/\\equiv/g, "≡")
    .replace(/\\times/g, "×")
    .replace(/\\cdot/g, "·")
    .replace(/\\pm/g, "±")
    .replace(/\\infty/g, "∞")
    .replace(/\\nabla/g, "∇")
    .replace(/\\sum/g, "∑")
    .replace(/\\alpha/g, "α")
    .replace(/\\beta/g, "β")
    .replace(/\\gamma/g, "γ")
    .replace(/\\delta/g, "δ")
    .replace(/\\theta/g, "θ")
    .replace(/\\lambda/g, "λ")
    .replace(/\\mu/g, "μ")
    .replace(/\\pi/g, "π")
    .replace(/\\rho/g, "ρ")
    .replace(/\\sigma/g, "σ")
    .replace(/\\omega/g, "ω")
    .replace(/\$\$/g, "")
    .replace(/\$/g, "");
}

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-slate-800 bg-slate-950 text-slate-100 shadow-xs">
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-slate-900 border-b border-slate-800 text-[11px] font-mono text-slate-400">
        <span className="uppercase tracking-wider">{language || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 text-slate-300 hover:text-white transition"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 text-xs sm:text-[13px] font-mono leading-relaxed overflow-x-auto text-emerald-50">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInlineFormatting(line) {
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith("**") && token.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-slate-950">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("`") && token.endsWith("`")) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-slate-200/80 text-emerald-950 font-mono text-[12px] border border-slate-300/60"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{token}</span>;
  });
}

function RichText({ text }) {
  if (!text) return null;
  const formatted = formatMath(text);
  const segments = formatted.split(/(```[\w-]*\n[\s\S]*?```)/g);

  return (
    <div className="space-y-2.5 text-sm text-slate-800 leading-relaxed">
      {segments.map((seg, sIdx) => {
        if (seg.startsWith("```") && seg.endsWith("```")) {
          const firstNewline = seg.indexOf("\n");
          const lang =
            firstNewline !== -1 ? seg.slice(3, firstNewline).trim() : "";
          const code =
            firstNewline !== -1
              ? seg.slice(firstNewline + 1, -3).trimEnd()
              : seg.slice(3, -3).trim();
          return <CodeBlock key={sIdx} language={lang} code={code} />;
        }

        const lines = seg.split("\n");
        return (
          <div key={sIdx} className="space-y-1.5">
            {lines.map((rawLine, lIdx) => {
              const line = rawLine.trim();
              if (!line) return <div key={lIdx} className="h-1" />;

              if (line === "---" || line === "***") {
                return <hr key={lIdx} className="my-2.5 border-slate-200" />;
              }

              const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
              if (headingMatch) {
                const cleanHeading = headingMatch[2].replace(/\*\*/g, "");
                return (
                  <h3
                    key={lIdx}
                    className="text-base font-bold text-slate-950 pt-1.5 pb-0.5"
                  >
                    {cleanHeading}
                  </h3>
                );
              }

              if (line.startsWith("- ") || line.startsWith("* ")) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-2">
                    <span className="text-emerald-700 font-bold mt-0.5">•</span>
                    <div className="flex-1">
                      {renderInlineFormatting(line.slice(2))}
                    </div>
                  </div>
                );
              }

              return <p key={lIdx}>{renderInlineFormatting(rawLine)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState("exam");

  // Corpus State
  const [docs, setDocs] = useState([]);
  const [pyqs, setPyqs] = useState([]);
  const [uploadingNotes, setUploadingNotes] = useState(false);
  const [uploadingPyq, setUploadingPyq] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Sidebar Quick PYQ Radar State
  const [pyqPatterns, setPyqPatterns] = useState([]);
  const [scanningPyqs, setScanningPyqs] = useState(false);

  // Full PYQ Analysis Tab State (Requires >= 2 PYQs)
  const [deepPyqReport, setDeepPyqReport] = useState(null);
  const [deepPyqLoading, setDeepPyqLoading] = useState(false);

  // Pinned Cram Notes Scratchpad State
  const [pinnedNotes, setPinnedNotes] = useState([]);
  const [pinDraft, setPinDraft] = useState("");

  // Chat / Practice State
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Upload your lecture decks (.pdf, .pptx, .ppt) on the right—and optionally attach past papers (PYQs). Every generated paper, flashcard deck, quiz, and answer synthesizes across all uploaded modules.",
      sources: [],
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  // Exam Simulator State
  const [examType, setExamType] = useState("Mid-Sem");
  const [examPaper, setExamPaper] = useState(null);
  const [examLoading, setExamLoading] = useState(false);
  const [revealedAnswers, setRevealedAnswers] = useState({});

  // Flashcards Studio State
  const [flashcards, setFlashcards] = useState([]);
  const [cardCount, setCardCount] = useState(12);
  const [currentCardIdx, setCurrentCardIdx] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [cardStatus, setCardStatus] = useState({});
  const [reviewOnlyMode, setReviewOnlyMode] = useState(false);
  const [flashcardsLoading, setFlashcardsLoading] = useState(false);

  // Diagnostic MCQ State
  const [mcqs, setMcqs] = useState([]);
  const [selectedOptions, setSelectedOptions] = useState({});
  const [mcqSubmitted, setMcqSubmitted] = useState(false);
  const [mcqLoading, setMcqLoading] = useState(false);
  const [cheatSheet, setCheatSheet] = useState("");
  const [cheatLoading, setCheatLoading] = useState(false);

  const isPyqAnalysisUnlocked = pyqs.length >= MIN_PYQS_FOR_ANALYSIS;

  useEffect(() => {
    fetch(`${API_BASE}/reset`, { method: "POST" }).catch(() => {});
  }, []);

  // --- Upload Handlers ---
  const handleNotesUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setErrorMsg("");

    const remainingSlots = MAX_NOTES_FILES - docs.length;
    if (remainingSlots <= 0) {
      setErrorMsg(
        `Maximum limit reached: You can upload up to ${MAX_NOTES_FILES} study material files. Remove an existing file to add more.`
      );
      e.target.value = "";
      return;
    }

    if (files.length > remainingSlots) {
      setErrorMsg(
        `Limit exceeded: You selected ${files.length} files, but only ${remainingSlots} slot${
          remainingSlots === 1 ? "" : "s"
        } remaining (max ${MAX_NOTES_FILES} study files).`
      );
      e.target.value = "";
      return;
    }

    const oversized = files.find((f) => f.size > MAX_FILE_SIZE_MB * 1024 * 1024);
    if (oversized) {
      setErrorMsg(
        `"${oversized.name}" exceeds the ${MAX_FILE_SIZE_MB} MB per-file size limit.`
      );
      e.target.value = "";
      return;
    }

    setUploadingNotes(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadProgress(`Indexing ${i + 1}/${files.length}: ${file.name}`);
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch(`${API_BASE}/upload/notes`, {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            `${file.name}: ${extractError(data.detail, "Upload failed")}`
          );
        }

        setDocs((prev) => [...prev, data]);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setUploadingNotes(false);
      setUploadProgress("");
      e.target.value = "";
    }
  };

  const handlePyqUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setErrorMsg("");

    const remainingSlots = MAX_PYQ_FILES - pyqs.length;
    if (remainingSlots <= 0) {
      setErrorMsg(
        `Maximum limit reached: You can attach up to ${MAX_PYQ_FILES} past papers (PYQs). Remove one to add another.`
      );
      e.target.value = "";
      return;
    }

    if (files.length > remainingSlots) {
      setErrorMsg(
        `Limit exceeded: You selected ${files.length} PYQs, but only ${remainingSlots} slot${
          remainingSlots === 1 ? "" : "s"
        } remaining (max ${MAX_PYQ_FILES} PYQs).`
      );
      e.target.value = "";
      return;
    }

    const oversized = files.find((f) => f.size > MAX_FILE_SIZE_MB * 1024 * 1024);
    if (oversized) {
      setErrorMsg(
        `"${oversized.name}" exceeds the ${MAX_FILE_SIZE_MB} MB per-file size limit.`
      );
      e.target.value = "";
      return;
    }

    setUploadingPyq(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadProgress(`Analyzing PYQ ${i + 1}/${files.length}: ${file.name}`);
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch(`${API_BASE}/upload/pyq`, {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            `${file.name}: ${extractError(data.detail, "PYQ upload failed")}`
          );
        }

        setPyqs((prev) => [...prev, data]);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setUploadingPyq(false);
      setUploadProgress("");
      e.target.value = "";
    }
  };

  const removeDoc = async (docId) => {
    setDocs((prev) => prev.filter((d) => d.doc_id !== docId));
    try {
      await fetch(`${API_BASE}/notes/${docId}`, { method: "DELETE" });
    } catch (_) {}
  };

  const removePyq = async (pyqId) => {
    setPyqs((prev) => {
      const next = prev.filter((p) => p.pyq_id !== pyqId);
      if (next.length === 0) setPyqPatterns([]);
      if (next.length < MIN_PYQS_FOR_ANALYSIS) setDeepPyqReport(null);
      return next;
    });
    try {
      await fetch(`${API_BASE}/pyq/${pyqId}`, { method: "DELETE" });
    } catch (_) {}
  };

  // --- PYQ Radar & Deep PYQ Analysis Handlers ---
  const handleScanPyqPatterns = async () => {
    if (pyqs.length === 0 || scanningPyqs) return;
    setErrorMsg("");
    setScanningPyqs(true);
    try {
      const res = await fetch(`${API_BASE}/analyze/pyqs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pyq_ids: pyqs.map((p) => p.pyq_id),
          doc_ids: docs.map((d) => d.doc_id),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(extractError(data.detail, "PYQ analysis failed"));
      }
      setPyqPatterns(data.patterns || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setScanningPyqs(false);
    }
  };

  const handleRunDeepPyqAnalysis = async () => {
    if (!isPyqAnalysisUnlocked || deepPyqLoading) return;
    setErrorMsg("");
    setDeepPyqLoading(true);
    try {
      const res = await fetch(`${API_BASE}/analyze/pyqs/deep`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pyq_ids: pyqs.map((p) => p.pyq_id),
          doc_ids: docs.map((d) => d.doc_id),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(extractError(data.detail, "Deep PYQ analysis failed"));
      }
      setDeepPyqReport(data);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setDeepPyqLoading(false);
    }
  };

  // --- Pinboard Handlers ---
  const addPin = (content) => {
    const clean = (content || "").trim();
    if (!clean) return;
    setPinnedNotes((prev) => [
      { id: Date.now() + Math.random(), text: clean },
      ...prev,
    ]);
  };

  const removePin = (id) => {
    setPinnedNotes((prev) => prev.filter((item) => item.id !== id));
  };

  const exportPinnedMarkdown = () => {
    if (pinnedNotes.length === 0) return;
    const body =
      "# ExamLab — Pinned Formulas & Cram Notes\n\n" +
      pinnedNotes
        .map((p, idx) => `## Note ${idx + 1}\n${p.text}`)
        .join("\n\n---\n\n");
    const blob = new Blob([body], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ExamLab_Cram_Notes.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- AI Actions ---
  const handleSendChat = async (customPrompt) => {
    const q = (customPrompt ?? chatInput).trim();
    if (!q || chatLoading) return;

    setMessages((prev) => [...prev, { role: "user", text: q }]);
    if (!customPrompt) setChatInput("");
    setChatLoading(true);

    try {
      const res = await fetch(`${API_BASE}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(extractError(data.detail, "Request failed"));

      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: data.answer, sources: data.sources || [] },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: `Error: ${err.message}`, sources: [] },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleGenerateExam = async () => {
    if (docs.length === 0) {
      setErrorMsg("Upload at least one lecture file in the right panel first.");
      return;
    }
    setErrorMsg("");
    setExamLoading(true);
    setRevealedAnswers({});

    try {
      const res = await fetch(`${API_BASE}/generate/exam`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doc_ids: docs.map((d) => d.doc_id),
          exam_type: examType,
          pyq_ids: pyqs.length > 0 ? pyqs.map((p) => p.pyq_id) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(extractError(data.detail, "Exam generation failed"));
      }
      setExamPaper(data);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setExamLoading(false);
    }
  };

  const handleGenerateFlashcards = async () => {
    if (docs.length === 0) {
      setErrorMsg("Upload at least one lecture file in the right panel first.");
      return;
    }
    setErrorMsg("");
    setFlashcardsLoading(true);
    setCurrentCardIdx(0);
    setIsCardFlipped(false);
    setCardStatus({});
    setReviewOnlyMode(false);

    try {
      const res = await fetch(`${API_BASE}/generate/flashcards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doc_ids: docs.map((d) => d.doc_id),
          num_cards: cardCount,
          pyq_ids: pyqs.length > 0 ? pyqs.map((p) => p.pyq_id) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(extractError(data.detail, "Flashcard generation failed"));
      }
      setFlashcards(data.cards || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setFlashcardsLoading(false);
    }
  };

  const handleGenerateMcqs = async () => {
    if (docs.length === 0) {
      setErrorMsg("Upload at least one lecture file in the right panel first.");
      return;
    }
    setErrorMsg("");
    setMcqLoading(true);
    setMcqSubmitted(false);
    setSelectedOptions({});
    setCheatSheet("");

    try {
      const res = await fetch(`${API_BASE}/generate/mcqs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doc_ids: docs.map((d) => d.doc_id),
          num_questions: 5,
          pyq_ids: pyqs.length > 0 ? pyqs.map((p) => p.pyq_id) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(extractError(data.detail, "MCQ generation failed"));
      }
      setMcqs(data.mcqs || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setMcqLoading(false);
    }
  };

  const handleGenerateCheatSheet = async () => {
    const missedTopics = mcqs
      .filter((m, idx) => selectedOptions[idx] !== m.correct_index)
      .map((m) => m.topic);

    const uniqueWeak = [...new Set(missedTopics)];
    if (uniqueWeak.length === 0) return;

    setCheatLoading(true);
    try {
      const res = await fetch(`${API_BASE}/generate/cheatsheet`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doc_ids: docs.map((d) => d.doc_id),
          weak_topics: uniqueWeak,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(extractError(data.detail, "Cheat sheet failed"));
      }
      setCheatSheet(data.cheatsheet);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setCheatLoading(false);
    }
  };

  const toggleAnswer = (key) => {
    setRevealedAnswers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleAllAnswers = (show) => {
    if (!examPaper?.blocks) return;
    const next = {};
    examPaper.blocks.forEach((b) => {
      b.sub_questions?.forEach((sq) => {
        next[`${b.question_number}_${sq.label}`] = show;
      });
    });
    setRevealedAnswers(next);
  };

  // Flashcard Deck Filtering & Navigation
  const indexedCards = flashcards.map((card, originalIndex) => ({
    ...card,
    originalIndex,
  }));
  const visibleCards = reviewOnlyMode
    ? indexedCards.filter((c) => cardStatus[c.originalIndex] === "review")
    : indexedCards;

  const safeCardPos =
    visibleCards.length > 0 ? Math.min(currentCardIdx, visibleCards.length - 1) : 0;
  const activeCard = visibleCards[safeCardPos] || null;
  const masteredCount = Object.values(cardStatus).filter((s) => s === "mastered").length;
  const reviewCount = Object.values(cardStatus).filter((s) => s === "review").length;

  const markCard = (status) => {
    if (!activeCard) return;
    setCardStatus((prev) => ({ ...prev, [activeCard.originalIndex]: status }));
    setIsCardFlipped(false);
    if (safeCardPos < visibleCards.length - 1) {
      setCurrentCardIdx(safeCardPos + 1);
    }
  };

  const anyAnswerShown = Object.values(revealedAnswers).some(Boolean);
  const totalPages = docs.reduce((sum, d) => sum + (d.num_pages || 0), 0);

  const navTabs = [
    { id: "exam", label: "Exam Generator", icon: FileText },
    {
      id: "pyq-analysis",
      label: "PYQ Analysis",
      icon: BarChart3,
      locked: !isPyqAnalysisUnlocked,
    },
    { id: "flashcards", label: "Flashcards", icon: FlipHorizontal2 },
    { id: "chat", label: "Doubts & Practice", icon: MessageSquare },
    { id: "mcq", label: "MCQs & Cheat Sheet", icon: HelpCircle },
  ];

  const barPalette = [
    "bg-emerald-800",
    "bg-teal-700",
    "bg-cyan-700",
    "bg-amber-600",
    "bg-indigo-700",
    "bg-slate-700",
  ];

  return (
    <div className="min-h-screen bg-[#F6F7F5] text-slate-900 font-sans antialiased flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200/80 sticky top-0 z-20">
        <div className="max-w-[1420px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-950 text-white flex items-center justify-center shadow-xs">
              <GraduationCap className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <span className="font-bold text-base tracking-tight text-slate-900 block leading-none">
                ExamLab
              </span>
              <span className="text-[11px] font-medium text-slate-500 block mt-1">
                Syllabus RAG & Exam Studio
              </span>
            </div>
          </div>

          {/* 5-Tab Navigation (PYQ Analysis dims/locks until >= 2 PYQs uploaded) */}
          <nav className="hidden xl:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              const locked = !!tab.locked;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  title={
                    locked
                      ? `Optional: Upload at least ${MIN_PYQS_FOR_ANALYSIS} past papers (PYQs) to unlock`
                      : tab.label
                  }
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    active
                      ? locked
                        ? "bg-slate-800 text-slate-200 shadow-xs"
                        : "bg-white text-emerald-950 shadow-xs ring-1 ring-slate-200/80"
                      : locked
                      ? "text-slate-400 bg-slate-200/50 hover:text-slate-600"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {locked ? (
                    <Lock className="w-3 h-3 shrink-0 text-slate-400" />
                  ) : (
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{tab.label}</span>
                  {locked && (
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-300/70 text-slate-600">
                      {pyqs.length}/{MIN_PYQS_FOR_ANALYSIS}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Corpus Status Badge */}
          <div className="flex items-center justify-end shrink-0">
            {docs.length > 0 || pyqs.length > 0 ? (
              <div className="inline-flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-950 px-3.5 py-1.5 rounded-full text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                <span>
                  {docs.length}/{MAX_NOTES_FILES} Modules ({totalPages} pgs)
                  {pyqs.length > 0
                    ? ` · ${pyqs.length}/${MAX_PYQ_FILES} PYQ${pyqs.length > 1 ? "s" : ""}`
                    : ""}
                </span>
              </div>
            ) : (
              <span className="text-xs font-medium text-slate-500 bg-slate-100 border border-slate-200/80 px-3.5 py-1.5 rounded-full">
                Ready for upload
              </span>
            )}
          </div>
        </div>

        {/* Responsive Compact Nav for Smaller Screens */}
        <div className="xl:hidden px-6 pb-3 flex justify-center overflow-x-auto">
          <nav className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              const locked = !!tab.locked;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                    active
                      ? locked
                        ? "bg-slate-800 text-slate-200"
                        : "bg-white text-emerald-950 shadow-xs"
                      : locked
                      ? "text-slate-400 opacity-75"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {locked ? (
                    <Lock className="w-3 h-3" />
                  ) : (
                    <Icon className="w-3.5 h-3.5" />
                  )}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Two-Column Workspace */}
      <div className="flex-1 max-w-[1420px] w-full mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* LEFT / CENTER WORKSPACE (8 Cols) */}
        <main className="lg:col-span-8 min-w-0 flex flex-col gap-4">
          {errorMsg && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-sm flex items-start justify-between gap-3 shadow-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
                <span className="font-medium">{errorMsg}</span>
              </div>
              <button
                onClick={() => setErrorMsg("")}
                className="text-xs font-semibold text-red-700 hover:text-red-950 shrink-0 underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* TAB 1: EXAM PAPER GENERATOR */}
          {activeTab === "exam" && (
            <div className="flex-1 bg-white rounded-3xl border border-slate-200/90 p-7 sm:p-8 shadow-xs flex flex-col">
              <div className="space-y-1.5">
                <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                  Multi-Module Exam Simulator
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  Generate University Question Papers
                </h1>
                <p className="text-sm text-slate-600 max-w-2xl">
                  Synthesizes structured Mid-Sem and End-Sem papers across all uploaded lecture decks (.pdf, .pptx, .ppt).
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 mt-6 pb-6 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/70">
                    {["Mid-Sem", "End-Sem"].map((type) => (
                      <button
                        key={type}
                        onClick={() => setExamType(type)}
                        className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                          examType === type
                            ? "bg-white text-emerald-950 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {type} ({type === "Mid-Sem" ? "30M" : "50M"})
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={handleGenerateExam}
                    disabled={examLoading}
                    className="bg-emerald-950 hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-xl flex items-center gap-2 transition shadow-xs disabled:opacity-50"
                  >
                    {examLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Synthesizing Paper...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-emerald-300" />
                        Generate {examType} Paper
                      </>
                    )}
                  </button>
                </div>

                {examPaper && (
                  <button
                    onClick={() => toggleAllAnswers(!anyAnswerShown)}
                    className="text-xs font-semibold text-emerald-950 hover:bg-emerald-100 bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition"
                  >
                    {anyAnswerShown ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" /> Hide All Solutions
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" /> Reveal All Solutions
                      </>
                    )}
                  </button>
                )}
              </div>

              {!examPaper && !examLoading && (
                <div className="flex-1 mt-6 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-10 flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center mb-3">
                    <Layers className="w-6 h-6 text-emerald-800" />
                  </div>
                  <h3 className="font-semibold text-base text-slate-900">
                    {docs.length > 0
                      ? `Ready across ${docs.length} module${
                          docs.length > 1 ? "s" : ""
                        }${
                          pyqs.length > 0
                            ? ` & ${pyqs.length} optional PYQ${
                                pyqs.length > 1 ? "s" : ""
                              }`
                            : ""
                        }`
                      : "No study materials uploaded yet"}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 max-w-md mt-1.5 leading-relaxed">
                    {docs.length > 0
                      ? "Click Generate above to create a full structured question paper from your uploaded lecture decks."
                      : `Upload up to ${MAX_NOTES_FILES} lecture files (.pdf, .pptx, .ppt) in the right panel to begin (past papers are optional).`}
                  </p>
                </div>
              )}

              {examPaper && (
                <div className="mt-6 space-y-5">
                  <div className="bg-slate-50 border border-slate-200/80 rounded-2xl px-5 py-4">
                    <h2 className="font-bold text-base text-slate-900">
                      {examPaper.exam_title}
                    </h2>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                      {examPaper.total_marks} Marks · {examPaper.duration} ·{" "}
                      {examPaper.blueprint_source}
                    </p>
                  </div>

                  {examPaper.blocks?.map((block) => (
                    <div
                      key={block.question_number}
                      className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 shadow-2xs"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Section {block.question_number} — Question{" "}
                          {block.question_number}
                        </span>
                        <span className="text-[11px] font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 px-2.5 py-1 rounded-lg">
                          {block.total_marks} MARKS TOTAL
                        </span>
                      </div>

                      <div className="space-y-5">
                        {block.sub_questions?.map((sq) => {
                          const ansKey = `${block.question_number}_${sq.label}`;
                          const isShown = !!revealedAnswers[ansKey];
                          return (
                            <div key={sq.label} className="space-y-2.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-sm text-slate-900">
                                  {sq.label}
                                </span>
                                <span className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-md">
                                  {sq.marks}M · {sq.bloom_level}
                                </span>
                                <span className="text-xs font-medium text-slate-500">
                                  {sq.topic}
                                </span>
                              </div>

                              <RichText text={sq.question} />

                              <div>
                                <button
                                  onClick={() => toggleAnswer(ansKey)}
                                  className="w-full text-left text-xs font-semibold text-emerald-950 bg-emerald-50/80 hover:bg-emerald-100/80 border border-emerald-200/80 px-4 py-2.5 rounded-xl flex items-center justify-between transition"
                                >
                                  <span>
                                    {isShown
                                      ? "Hide Step-by-Step Solution & Marking Scheme"
                                      : "Expand Step-by-Step Solution & Marking Scheme"}
                                  </span>
                                  {isShown ? (
                                    <EyeOff className="w-3.5 h-3.5" />
                                  ) : (
                                    <Eye className="w-3.5 h-3.5" />
                                  )}
                                </button>

                                {isShown && (
                                  <div className="mt-2 p-4 rounded-xl bg-slate-50 border border-slate-200">
                                    <RichText text={sq.answer_key} />
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: RECENCY-WEIGHTED PYQ ANALYSIS (LOCKED UNTIL >= 2 PYQS) */}
          {activeTab === "pyq-analysis" && (
            <>
              {!isPyqAnalysisUnlocked ? (
                <div className="flex-1 bg-slate-900 text-slate-100 rounded-3xl border border-slate-800 p-8 sm:p-12 shadow-sm flex flex-col items-center justify-center text-center relative overflow-hidden">
                  <div className="w-16 h-16 rounded-2xl bg-slate-800/90 border border-slate-700 flex items-center justify-center mb-5 shadow-inner">
                    <Lock className="w-7 h-7 text-slate-400" />
                  </div>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                    Optional Comparative PYQ Intelligence · Locked
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-2">
                    Attach {MIN_PYQS_FOR_ANALYSIS}+ Optional Past Papers to Unlock
                  </h2>
                  <p className="text-sm text-slate-400 max-w-md mt-2.5 leading-relaxed">
                    Past papers are completely optional for generating exams, flashcards, and quizzes. Attach{" "}
                    <strong className="text-slate-200">2 to 5 PYQs</strong> if you want cross-paper trend charts and recency-weighted predictions.
                  </p>

                  {/* Progress Indicator */}
                  <div className="mt-6 w-full max-w-xs bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-300">Optional PYQs Attached</span>
                      <span className="text-emerald-400">
                        {pyqs.length} / {MIN_PYQS_FOR_ANALYSIS} minimum
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            (pyqs.length / MIN_PYQS_FOR_ANALYSIS) * 100
                          )}%`,
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Attach {MIN_PYQS_FOR_ANALYSIS - pyqs.length} more past paper
                      {MIN_PYQS_FOR_ANALYSIS - pyqs.length === 1 ? "" : "s"} in the right panel →
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex-1 bg-white rounded-3xl border border-slate-200/90 p-7 sm:p-8 shadow-xs flex flex-col">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-slate-100">
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                        <TrendingUp className="w-3.5 h-3.5" />
                        Recency-Weighted Trend Engine ({pyqs.length} Papers)
                      </span>
                      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                        Past Paper Weightage & Trend Analysis
                      </h1>
                      <p className="text-sm text-slate-600">
                        Compares all {pyqs.length} uploaded PYQs with higher weightage assigned to the most recent exams.
                      </p>
                    </div>

                    <button
                      onClick={handleRunDeepPyqAnalysis}
                      disabled={deepPyqLoading}
                      className="bg-emerald-950 hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-xl flex items-center gap-2 transition shadow-xs disabled:opacity-50"
                    >
                      {deepPyqLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Crunching Trends...
                        </>
                      ) : (
                        <>
                          <BarChart3 className="w-4 h-4 text-emerald-300" />
                          {deepPyqReport ? "Refresh Analysis" : "Run Full PYQ Analysis"}
                        </>
                      )}
                    </button>
                  </div>

                  {!deepPyqReport && !deepPyqLoading && (
                    <div className="flex-1 mt-6 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-10 flex flex-col items-center justify-center text-center">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center mb-3">
                        <BarChart3 className="w-6 h-6 text-emerald-800" />
                      </div>
                      <h3 className="font-semibold text-base text-slate-900">
                        {pyqs.length} Past Papers Ready for Comparative Analysis
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-500 max-w-md mt-1.5 leading-relaxed">
                        Click <strong>Run Full PYQ Analysis</strong> to generate recency-weighted topic charts, question-type breakdowns, and high-probability exam predictions.
                      </p>
                    </div>
                  )}

                  {deepPyqReport && (
                    <div className="mt-6 space-y-6">
                      {/* Executive Summary & Recency Weighting Banner */}
                      <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-emerald-950">
                            Executive Trend Brief
                          </span>
                          <span className="text-[11px] font-semibold bg-white text-emerald-900 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                            {deepPyqReport.recency_weighting_note}
                          </span>
                        </div>
                        <p className="text-sm text-slate-800 leading-relaxed">
                          {deepPyqReport.executive_summary}
                        </p>
                      </div>

                      {/* Chart 1: Recency-Weighted Topic Share Horizontal Bar Chart */}
                      <div className="rounded-2xl border border-slate-200 p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="font-bold text-base text-slate-900">
                              Recency-Weighted Topic Distribution (%)
                            </h3>
                            <p className="text-xs text-slate-500">
                              Higher bars indicate topics heavily tested in recent papers
                            </p>
                          </div>
                        </div>

                        <div className="space-y-3.5">
                          {deepPyqReport.topic_weights?.map((item, idx) => (
                            <div key={idx} className="space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-900">
                                    {item.topic}
                                  </span>
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                      item.recency_trend === "Rising"
                                        ? "bg-emerald-100 text-emerald-900"
                                        : item.recency_trend === "Declining"
                                        ? "bg-slate-100 text-slate-500"
                                        : "bg-blue-50 text-blue-800"
                                    }`}
                                  >
                                    {item.recency_trend}
                                  </span>
                                </div>
                                <div className="flex items-center gap-3 text-slate-600 font-medium">
                                  <span>{item.appearances}</span>
                                  <span>~{item.avg_marks}M</span>
                                  <span className="font-bold text-slate-950 w-9 text-right">
                                    {item.weighted_percentage}%
                                  </span>
                                </div>
                              </div>
                              <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    barPalette[idx % barPalette.length]
                                  }`}
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      Math.max(4, item.weighted_percentage)
                                    )}%`,
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Chart 2: Question Archetype Split */}
                      <div className="rounded-2xl border border-slate-200 p-6 space-y-4">
                        <div>
                          <h3 className="font-bold text-base text-slate-900">
                            Question Format & Cognitive Split
                          </h3>
                          <p className="text-xs text-slate-500">
                            How marks are distributed across problem types in recent papers
                          </p>
                        </div>

                        <div className="w-full h-4 rounded-full overflow-hidden flex bg-slate-100">
                          {deepPyqReport.question_types?.map((qt, idx) => (
                            <div
                              key={idx}
                              className={`${barPalette[idx % barPalette.length]} h-full transition-all`}
                              style={{ width: `${qt.percentage}%` }}
                              title={`${qt.category}: ${qt.percentage}%`}
                            />
                          ))}
                        </div>

                        <div className="grid sm:grid-cols-2 gap-3 pt-1">
                          {deepPyqReport.question_types?.map((qt, idx) => (
                            <div
                              key={idx}
                              className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1"
                            >
                              <div className="flex items-center justify-between text-xs font-bold">
                                <span className="flex items-center gap-2 text-slate-900">
                                  <span
                                    className={`w-2.5 h-2.5 rounded-full ${
                                      barPalette[idx % barPalette.length]
                                    }`}
                                  />
                                  {qt.category}
                                </span>
                                <span className="text-emerald-900">
                                  {qt.percentage}%
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-600 leading-relaxed pl-4">
                                {qt.description}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Predicted Hotspots with One-Click Drill */}
                      <div className="space-y-3">
                        <h3 className="font-bold text-base text-slate-900">
                          Predicted High-Probability Exam Hotspots
                        </h3>
                        <div className="grid sm:grid-cols-2 gap-3">
                          {deepPyqReport.predicted_hotspots?.map((spot, idx) => (
                            <div
                              key={idx}
                              className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2 flex flex-col justify-between shadow-2xs"
                            >
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                                    {spot.question_style}
                                  </span>
                                </div>
                                <h4 className="font-bold text-sm text-slate-900">
                                  {spot.topic}
                                </h4>
                                <p className="text-xs text-slate-600 leading-relaxed">
                                  {spot.rationale}
                                </p>
                              </div>

                              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                                <button
                                  type="button"
                                  onClick={() =>
                                    addPin(
                                      `**Hotspot (${spot.question_style}) — ${spot.topic}**: ${spot.rationale}`
                                    )
                                  }
                                  className="text-[11px] font-semibold text-slate-600 hover:text-slate-950 flex items-center gap-1"
                                >
                                  <Pin className="w-3 h-3" /> Pin
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveTab("chat");
                                    handleSendChat(
                                      `Generate a high-yield ${spot.question_style} practice question on "${spot.topic}" matching recent PYQ difficulty, with full step-by-step solution`
                                    );
                                  }}
                                  className="text-xs font-semibold text-emerald-900 hover:text-emerald-950 underline"
                                >
                                  Practice This Hotspot →
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* TAB 3: ACTIVE RECALL FLASHCARDS STUDIO */}
          {activeTab === "flashcards" && (
            <div className="flex-1 bg-white rounded-3xl border border-slate-200/90 p-7 sm:p-8 shadow-xs flex flex-col">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-slate-100">
                <div className="space-y-1">
                  <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                    Active Recall & Spaced Review
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                    Concept & Formula Flashcards
                  </h1>
                  <p className="text-sm text-slate-600">
                    Rapid-fire cards covering edge cases, derivations, and core concepts across your modules.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/70">
                    {[8, 12, 16].map((cnt) => (
                      <button
                        key={cnt}
                        onClick={() => setCardCount(cnt)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          cardCount === cnt
                            ? "bg-white text-emerald-950 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {cnt} Cards
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={handleGenerateFlashcards}
                    disabled={flashcardsLoading}
                    className="bg-emerald-950 hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 transition shadow-xs disabled:opacity-50"
                  >
                    {flashcardsLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Building Deck...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-emerald-300" />
                        Generate Deck
                      </>
                    )}
                  </button>
                </div>
              </div>

              {flashcards.length === 0 && !flashcardsLoading && (
                <div className="flex-1 mt-6 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-10 flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center mb-3">
                    <FlipHorizontal2 className="w-6 h-6 text-emerald-800" />
                  </div>
                  <h3 className="font-semibold text-base text-slate-900">
                    Build a custom flashcard deck from your slides
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 max-w-md mt-1.5 leading-relaxed">
                    Choose 8, 12, or 16 cards above and click Generate Deck to test your recall across all uploaded modules.
                  </p>
                </div>
              )}

              {flashcards.length > 0 && (
                <div className="flex-1 mt-6 flex flex-col justify-between gap-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200/80 px-4 py-3 rounded-2xl">
                    <div className="flex items-center gap-3 text-xs font-semibold">
                      <span className="text-slate-700">
                        Card {visibleCards.length > 0 ? safeCardPos + 1 : 0} of{" "}
                        {visibleCards.length}
                      </span>
                      <span className="text-emerald-800 bg-emerald-100/80 px-2.5 py-0.5 rounded-full">
                        {masteredCount} Mastered
                      </span>
                      <span className="text-amber-800 bg-amber-100/80 px-2.5 py-0.5 rounded-full">
                        {reviewCount} Needs Review
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {reviewCount > 0 && (
                        <button
                          onClick={() => {
                            setReviewOnlyMode(!reviewOnlyMode);
                            setCurrentCardIdx(0);
                            setIsCardFlipped(false);
                          }}
                          className={`text-xs font-semibold px-3 py-1.5 rounded-xl border transition ${
                            reviewOnlyMode
                              ? "bg-amber-600 text-white border-amber-600"
                              : "bg-white text-slate-700 border-slate-200 hover:border-amber-400"
                          }`}
                        >
                          {reviewOnlyMode
                            ? "Showing Missed Only"
                            : `Review Missed (${reviewCount})`}
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setCardStatus({});
                          setReviewOnlyMode(false);
                          setCurrentCardIdx(0);
                          setIsCardFlipped(false);
                        }}
                        className="text-xs font-medium text-slate-500 hover:text-slate-900 p-1.5"
                        title="Reset deck progress"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {activeCard && (
                    <div
                      onClick={() => setIsCardFlipped(!isCardFlipped)}
                      className={`flex-1 min-h-[290px] cursor-pointer rounded-3xl border-2 p-7 sm:p-10 flex flex-col justify-between transition-all select-none shadow-xs ${
                        isCardFlipped
                          ? "bg-emerald-950 text-white border-emerald-900"
                          : "bg-gradient-to-br from-white to-slate-50/90 text-slate-900 border-slate-200 hover:border-emerald-700/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg ${
                              isCardFlipped
                                ? "bg-emerald-900 text-emerald-200"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {activeCard.topic}
                          </span>
                          {activeCard.high_yield && (
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                                isCardFlipped
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "bg-amber-50 text-amber-800 border border-amber-200"
                              }`}
                            >
                              <Flame className="w-3 h-3" /> High-Yield
                            </span>
                          )}
                        </div>

                        <span
                          className={`text-[11px] font-semibold uppercase tracking-wider ${
                            isCardFlipped ? "text-emerald-300" : "text-slate-400"
                          }`}
                        >
                          {isCardFlipped ? "Answer · Click to flip" : "Prompt · Click to flip"}
                        </span>
                      </div>

                      <div className="my-auto py-6 text-center max-w-2xl mx-auto">
                        {isCardFlipped ? (
                          <div className="text-base sm:text-lg font-medium leading-relaxed text-emerald-50 whitespace-pre-wrap">
                            {formatMath(activeCard.back)}
                          </div>
                        ) : (
                          <div className="text-lg sm:text-2xl font-bold tracking-tight leading-snug text-slate-900 whitespace-pre-wrap">
                            {formatMath(activeCard.front)}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={
                            isCardFlipped ? "text-emerald-300/80" : "text-slate-400"
                          }
                        >
                          {cardStatus[activeCard.originalIndex] === "mastered"
                            ? "Status: Mastered"
                            : cardStatus[activeCard.originalIndex] === "review"
                            ? "Status: Marked for Review"
                            : "Unrated"}
                        </span>

                        {isCardFlipped && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              addPin(
                                `**${activeCard.topic}**: ${activeCard.front}\n→ ${activeCard.back}`
                              );
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold bg-emerald-900 hover:bg-emerald-800 text-emerald-100 px-3 py-1 rounded-lg transition"
                          >
                            <Pin className="w-3 h-3" /> Pin to Scratchpad
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setIsCardFlipped(false);
                          setCurrentCardIdx((prev) => Math.max(0, prev - 1));
                        }}
                        disabled={safeCardPos === 0}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1 disabled:opacity-40"
                      >
                        <ChevronLeft className="w-4 h-4" /> Prev
                      </button>
                      <button
                        onClick={() => {
                          setIsCardFlipped(false);
                          setCurrentCardIdx((prev) =>
                            Math.min(visibleCards.length - 1, prev + 1)
                          );
                        }}
                        disabled={safeCardPos >= visibleCards.length - 1}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1 disabled:opacity-40"
                      >
                        Next <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        onClick={() => markCard("review")}
                        className="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-semibold transition"
                      >
                        Still Learning
                      </button>
                      <button
                        onClick={() => markCard("mastered")}
                        className="px-4 py-2 rounded-xl bg-emerald-950 hover:bg-emerald-900 text-white text-xs font-semibold transition"
                      >
                        Got It · Mastered
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: SMART RAG DOUBTS & PRACTICE */}
          {activeTab === "chat" && (
            <div className="flex-1 bg-white rounded-3xl border border-slate-200/90 shadow-xs flex flex-col min-h-[640px]">
              <div className="p-6 sm:p-7 border-b border-slate-100">
                <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                  Cross-Module Lookup & Problem Lab
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
                  Ask Doubts & Practice Problems
                </h2>
              </div>

              <div className="px-6 py-3.5 bg-slate-50/80 border-b border-slate-100 flex flex-wrap gap-2">
                {[
                  "Generate a numerical problem from these notes with step-by-step solution",
                  "Create an application / coding question with marking scheme",
                  "Summarize key formulas & edge cases across all modules with slide numbers",
                ].map((prompt, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendChat(prompt)}
                    className="text-xs font-medium bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-950 border border-slate-200 hover:border-emerald-300 px-3.5 py-1.5 rounded-full transition shadow-2xs"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex flex-col ${
                      m.role === "user"
                        ? "ml-auto items-end max-w-xl"
                        : "items-start max-w-3xl w-full"
                    }`}
                  >
                    {m.role === "user" ? (
                      <div className="px-4 py-3 rounded-2xl text-sm bg-emerald-950 text-white shadow-xs leading-relaxed">
                        {m.text}
                      </div>
                    ) : (
                      <div className="w-full px-5 py-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-2">
                        <RichText text={m.text} />
                        {idx > 0 && (
                          <div className="pt-2 border-t border-slate-200/70 flex justify-end">
                            <button
                              type="button"
                              onClick={() => addPin(m.text.slice(0, 420))}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-900 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-lg transition"
                            >
                              <Pin className="w-3 h-3" /> Pin to Scratchpad
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {m.sources && m.sources.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.sources.map((src, sIdx) => (
                          <span
                            key={sIdx}
                            className="text-[11px] font-semibold bg-emerald-50 text-emerald-900 border border-emerald-200 px-2.5 py-0.5 rounded-md"
                          >
                            {src}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-800" />
                    <span>Searching across all indexed slides...</span>
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat();
                }}
                className="p-4 border-t border-slate-100 flex gap-2.5 bg-slate-50/50 rounded-b-3xl"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask a doubt across any module, or request a custom practice question..."
                  className="flex-1 text-sm bg-white border border-slate-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-800/20 focus:border-emerald-800"
                />
                <button
                  type="submit"
                  disabled={chatLoading}
                  className="bg-emerald-950 hover:bg-emerald-900 text-white text-sm font-semibold px-5 py-2.5 rounded-xl flex items-center gap-2 transition disabled:opacity-50"
                >
                  <span>Send</span>
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}

          {/* TAB 5: MCQS & WEAK-TOPIC CHEAT SHEET */}
          {activeTab === "mcq" && (
            <div className="flex-1 bg-white rounded-3xl border border-slate-200/90 p-7 sm:p-8 shadow-xs flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-100">
                <div>
                  <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                    Diagnostic Quiz & Revision
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
                    Concept Check & Weak-Topic Sheet
                  </h2>
                </div>
                <button
                  onClick={handleGenerateMcqs}
                  disabled={mcqLoading}
                  className="bg-emerald-950 hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-xl flex items-center gap-2 transition shadow-xs disabled:opacity-50"
                >
                  {mcqLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generating Quiz...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-emerald-300" />
                      Start 5-Question Quiz
                    </>
                  )}
                </button>
              </div>

              {mcqs.length === 0 && !mcqLoading && (
                <div className="flex-1 mt-6 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-10 flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center mb-3">
                    <HelpCircle className="w-6 h-6 text-emerald-800" />
                  </div>
                  <p className="text-base font-semibold text-slate-900">
                    Test yourself across all uploaded modules
                  </p>
                  <p className="text-xs sm:text-sm text-slate-500 max-w-md mt-1.5 leading-relaxed">
                    Generate conceptual MCQs across your lecture decks—missed questions automatically unlock a tailored revision sheet.
                  </p>
                </div>
              )}

              {mcqs.length > 0 && (
                <div className="mt-6 space-y-4">
                  {mcqs.map((m, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xs"
                    >
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                        Q{idx + 1} · {m.topic}
                      </span>
                      <RichText text={m.question} />
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        {m.options.map((opt, oIdx) => {
                          const chosen = selectedOptions[idx] === oIdx;
                          const isCorrect = m.correct_index === oIdx;
                          let style =
                            "border-slate-200 bg-white hover:border-emerald-800";
                          if (mcqSubmitted) {
                            if (isCorrect)
                              style =
                                "border-emerald-600 bg-emerald-50 text-emerald-950 font-semibold";
                            else if (chosen && !isCorrect)
                              style =
                                "border-red-400 bg-red-50 text-red-900";
                          } else if (chosen) {
                            style =
                              "border-emerald-900 bg-emerald-50/70 text-emerald-950 font-semibold";
                          }

                          return (
                            <button
                              key={oIdx}
                              disabled={mcqSubmitted}
                              onClick={() =>
                                setSelectedOptions((prev) => ({
                                  ...prev,
                                  [idx]: oIdx,
                                }))
                              }
                              className={`text-left text-xs sm:text-sm p-3.5 rounded-xl border transition ${style}`}
                            >
                              {renderInlineFormatting(formatMath(opt))}
                            </button>
                          );
                        })}
                      </div>

                      {mcqSubmitted && (
                        <div className="text-xs text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                          <strong className="text-slate-900">Explanation:</strong>{" "}
                          {renderInlineFormatting(formatMath(m.explanation))}
                        </div>
                      )}
                    </div>
                  ))}

                  {!mcqSubmitted ? (
                    <button
                      onClick={() => setMcqSubmitted(true)}
                      className="bg-emerald-950 hover:bg-emerald-900 text-white text-sm font-semibold px-5 py-2.5 rounded-xl"
                    >
                      Submit & Score Quiz
                    </button>
                  ) : (
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                      <div className="text-sm font-medium text-slate-700">
                        Score:{" "}
                        <strong className="text-emerald-950">
                          {
                            mcqs.filter(
                              (m, idx) =>
                                selectedOptions[idx] === m.correct_index
                            ).length
                          }{" "}
                          / {mcqs.length}
                        </strong>
                      </div>

                      {mcqs.some(
                        (m, idx) => selectedOptions[idx] !== m.correct_index
                      ) && (
                        <button
                          onClick={handleGenerateCheatSheet}
                          disabled={cheatLoading}
                          className="bg-emerald-950 hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl flex items-center gap-2"
                        >
                          {cheatLoading ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Creating Sheet...
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-4 h-4 text-emerald-300" />
                              Build Weak-Topic Cheat Sheet
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  {cheatSheet && (
                    <div className="p-6 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold text-emerald-950">
                          Targeted Revision Sheet
                        </h3>
                        <button
                          type="button"
                          onClick={() => addPin(cheatSheet)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-900 bg-white border border-emerald-200 px-2.5 py-1 rounded-lg hover:bg-emerald-100 transition"
                        >
                          <Pin className="w-3 h-3" /> Pin Sheet
                        </button>
                      </div>
                      <RichText text={cheatSheet} />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </main>

        {/* RIGHT SIDEBAR: CORPUS + PYQ RADAR + CRAM SCRATCHPAD (4 Cols) */}
        <aside className="lg:col-span-4 min-w-0 flex flex-col gap-5">
          {/* Card 1: Study Materials & Optional PYQs */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-xs space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-bold text-base text-slate-900">
                  Study Materials ({docs.length}/{MAX_NOTES_FILES})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  PDF, PPTX, PPT · Max {MAX_NOTES_FILES} files ({MAX_FILE_SIZE_MB} MB)
                </p>
              </div>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
            </div>

            {docs.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 text-center space-y-1">
                <p className="text-xs font-semibold text-slate-800">
                  No lecture files indexed yet
                </p>
                <p className="text-[11px] text-slate-500">
                  Select up to {MAX_NOTES_FILES} PDFs or PowerPoints to build your corpus.
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {docs.map((d) => (
                  <div
                    key={d.doc_id}
                    className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 flex items-center justify-between gap-2 overflow-hidden"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                        <span className="text-xs font-semibold text-slate-900 truncate">
                          {d.filename}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 pl-5">
                        {d.num_pages} pages/slides · {d.num_chunks} chunks
                      </p>
                    </div>
                    <button
                      onClick={() => removeDoc(d.doc_id)}
                      className="text-slate-400 hover:text-red-600 p-1 shrink-0 transition"
                      title="Remove module"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <label
              className={`w-full border-2 border-dashed text-xs font-semibold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition ${
                docs.length >= MAX_NOTES_FILES
                  ? "border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
                  : "cursor-pointer border-emerald-700/30 hover:border-emerald-800 bg-emerald-50/40 hover:bg-emerald-50 text-emerald-950"
              }`}
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {uploadingNotes
                  ? uploadProgress || "Indexing files..."
                  : docs.length >= MAX_NOTES_FILES
                  ? `Limit Reached (${MAX_NOTES_FILES}/${MAX_NOTES_FILES})`
                  : `Upload Notes: PDF / PPT / PPTX (${MAX_NOTES_FILES - docs.length} left)`}
              </span>
              <input
                type="file"
                accept={ACCEPTED_FILE_TYPES}
                multiple
                disabled={docs.length >= MAX_NOTES_FILES || uploadingNotes}
                onChange={handleNotesUpload}
                className="hidden"
              />
            </label>

            {/* Optional Past Papers / PYQs */}
            <div className="pt-3.5 border-t border-slate-100 space-y-2.5">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                    Past Papers / PYQs · Optional ({pyqs.length}/{MAX_PYQ_FILES})
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Optional — upload 2+ papers to unlock PYQ Analysis
                  </span>
                </div>
                <SlidersHorizontal className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              </div>

              {pyqs.length > 0 && (
                <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                  {pyqs.map((p) => (
                    <div
                      key={p.pyq_id}
                      className="flex items-center justify-between gap-2 text-xs bg-slate-50 border border-slate-200/80 px-3 py-1.5 rounded-xl overflow-hidden"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-medium text-slate-800 truncate">
                          {p.filename}
                        </span>
                        {p.detected_year && (
                          <span className="text-[10px] font-bold bg-emerald-100 text-emerald-900 px-1.5 py-0.2 rounded shrink-0">
                            {p.detected_year}
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => removePyq(p.pyq_id)}
                        className="text-slate-400 hover:text-red-600 shrink-0 p-0.5 transition"
                        title="Remove PYQ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <label
                className={`w-full border text-xs font-semibold py-2 px-4 rounded-xl flex items-center justify-center gap-2 transition ${
                  pyqs.length >= MAX_PYQ_FILES
                    ? "border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
                    : "cursor-pointer bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800"
                }`}
              >
                <FileCheck className="w-4 h-4 text-emerald-800 shrink-0" />
                <span className="truncate">
                  {uploadingPyq
                    ? uploadProgress || "Analyzing PYQs..."
                    : pyqs.length >= MAX_PYQ_FILES
                    ? `Limit Reached (${MAX_PYQ_FILES}/${MAX_PYQ_FILES})`
                    : `Attach Optional PYQs (${MAX_PYQ_FILES - pyqs.length} left)`}
                </span>
                <input
                  type="file"
                  accept={ACCEPTED_FILE_TYPES}
                  multiple
                  disabled={pyqs.length >= MAX_PYQ_FILES || uploadingPyq}
                  onChange={handlePyqUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Card 2: PYQ Pattern Radar */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-xs space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                  <Radar className="w-4 h-4 text-emerald-800" />
                  <span>PYQ Pattern Radar (Optional)</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Quick scan or open full PYQ Analysis tab
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {isPyqAnalysisUnlocked && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("pyq-analysis");
                      if (!deepPyqReport) handleRunDeepPyqAnalysis();
                    }}
                    className="text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-200 px-2.5 py-1.5 rounded-xl transition"
                  >
                    Charts →
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleScanPyqPatterns}
                  disabled={pyqs.length === 0 || scanningPyqs}
                  className="text-xs font-semibold bg-emerald-950 hover:bg-emerald-900 text-white px-3 py-1.5 rounded-xl transition disabled:opacity-40"
                >
                  {scanningPyqs ? "Scanning..." : "Scan PYQs"}
                </button>
              </div>
            </div>

            {pyqPatterns.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3.5 text-[11px] text-slate-500 leading-relaxed">
                {pyqs.length > 0
                  ? "Click Scan PYQs for quick hotspots, or attach 2+ papers to unlock full trend charts in the PYQ Analysis tab."
                  : "Optional: attach 2–5 past papers above to unlock comparative PYQ charts and trend weighting."}
              </div>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {pyqPatterns.map((pat, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 leading-snug">
                        {pat.topic}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                          pat.priority === "High"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {pat.priority}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>
                        {pat.question_type} · {pat.frequency}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("chat");
                          handleSendChat(
                            `Create an exam-level ${pat.question_type} practice problem on "${pat.topic}" with step-by-step solution`
                          );
                        }}
                        className="font-semibold text-emerald-800 hover:text-emerald-950 underline shrink-0"
                      >
                        Drill →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card 3: Pinned Formulas & Cram Scratchpad */}
          <div className="flex-1 bg-white rounded-3xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between gap-3">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                    <Pin className="w-3.5 h-3.5 text-emerald-800" />
                    <span>Pinned Cram Notes ({pinnedNotes.length})</span>
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Save key formulas, edge cases, or flashcards
                  </p>
                </div>

                {pinnedNotes.length > 0 && (
                  <button
                    type="button"
                    onClick={exportPinnedMarkdown}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 rounded-lg transition"
                  >
                    <Download className="w-3 h-3" /> Export .md
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addPin(pinDraft);
                  setPinDraft("");
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  value={pinDraft}
                  onChange={(e) => setPinDraft(e.target.value)}
                  placeholder="Jot down a formula or trap..."
                  className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:bg-white focus:border-emerald-800"
                />
                <button
                  type="submit"
                  className="text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white px-3 py-2 rounded-xl transition"
                >
                  Pin
                </button>
              </form>

              {pinnedNotes.length === 0 ? (
                <p className="text-[11px] text-slate-400 text-center py-2">
                  Pin any flashcard back, AI answer, or custom formula to build an exportable last-minute sheet.
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {pinnedNotes.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-amber-50/50 border border-amber-200/70 text-xs text-slate-800 flex items-start justify-between gap-2"
                    >
                      <p className="whitespace-pre-wrap leading-relaxed line-clamp-4">
                        {formatMath(item.text)}
                      </p>
                      <button
                        type="button"
                        onClick={() => removePin(item.id)}
                        className="text-slate-400 hover:text-red-600 shrink-0 p-0.5"
                        title="Unpin"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
