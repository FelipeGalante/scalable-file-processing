import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import type { ProjectFileNode, ProjectInfo } from "../types";
import { ProgressBar } from "../components/ProgressBar";
import { EmptyState } from "../components/EmptyState";
import { MetricCard } from "../components/MetricCard";
import { FileDropzone } from "../components/FileDropzone";
import { ModalDialog } from "../components/ModalDialog";
import { PageToolbar } from "../components/PageToolbar";
import { ProjectDropdown, type DropdownOption } from "../components/ProjectDropdown";
import { StatusChip } from "../components/StatusChip";
import { ToggleSwitch } from "../components/ToggleSwitch";
import { CODE_THEME_OPTIONS, highlightCode, isCodeThemeId, type CodeThemeId } from "../lib/codeHighlight";

type LastRunStatus = "not_run" | "running" | "passed" | "failed";
type GenerationDialogState = {
  open: boolean;
  tone: "success" | "error";
  title: string;
  message: string;
};
const CODE_THEME_STORAGE_KEY = "dashboard.codeInspector.theme";
const DEFAULT_CODE_THEME: CodeThemeId = "night-owl";
type InspectorPalette = {
  surface: string;
  panel: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentSoft: string;
  terminalBg: string;
  terminalText: string;
};

const INSPECTOR_PALETTES: Record<CodeThemeId, InspectorPalette> = {
  "night-owl": {
    surface: "#0d1628",
    panel: "#111d33",
    border: "#1f3152",
    text: "#d6e4ff",
    muted: "#8fa4c9",
    accent: "#82aaff",
    accentSoft: "#1b3a6d",
    terminalBg: "#061022",
    terminalText: "#c9dbff",
  },
  "night-owl-light": {
    surface: "#f7fafc",
    panel: "#ffffff",
    border: "#d9e4f5",
    text: "#1f2a3d",
    muted: "#60708b",
    accent: "#2763d6",
    accentSoft: "#e9f0ff",
    terminalBg: "#f2f6ff",
    terminalText: "#243553",
  },
  cobalt2: {
    surface: "#10203a",
    panel: "#14294a",
    border: "#21426f",
    text: "#dce9ff",
    muted: "#8da6cb",
    accent: "#ffc600",
    accentSoft: "#3b3a22",
    terminalBg: "#0b1731",
    terminalText: "#d8e7ff",
  },
  "monokai-charcoal": {
    surface: "#222324",
    panel: "#292b2d",
    border: "#3a3d41",
    text: "#e8e8e3",
    muted: "#a6a8ad",
    accent: "#66d9ef",
    accentSoft: "#304044",
    terminalBg: "#1c1d1f",
    terminalText: "#ecece8",
  },
  "tokyo-night": {
    surface: "#1a1b26",
    panel: "#1f2335",
    border: "#323a57",
    text: "#c0caf5",
    muted: "#8a94bf",
    accent: "#7aa2f7",
    accentSoft: "#283a6c",
    terminalBg: "#16161e",
    terminalText: "#c0caf5",
  },
  "monokai-night": {
    surface: "#272822",
    panel: "#2d2e28",
    border: "#47483e",
    text: "#f8f8f2",
    muted: "#b7b7a4",
    accent: "#a6e22e",
    accentSoft: "#38482d",
    terminalBg: "#1f201b",
    terminalText: "#f6f6ef",
  },
  "8-bit-dark": {
    surface: "#111111",
    panel: "#1a1a1a",
    border: "#333333",
    text: "#f5f5f5",
    muted: "#bbbbbb",
    accent: "#4da6ff",
    accentSoft: "#233447",
    terminalBg: "#0a0a0a",
    terminalText: "#e9e9e9",
  },
};

const FIXTURE_SIZE_OPTIONS: DropdownOption[] = [
  { id: "1", name: "1" },
  { id: "10", name: "10" },
  { id: "100", name: "100" },
  { id: "500", name: "500" },
];

const FIXTURE_UNIT_OPTIONS: DropdownOption[] = [
  { id: "kb", name: "KB" },
  { id: "mb", name: "MB" },
  { id: "gb", name: "GB" },
];
type IconName =
  | "file"
  | "layers"
  | "folder"
  | "clock"
  | "timer"
  | "logs"
  | "settings"
  | "play"
  | "search";

function Icon({ name, className }: { name: IconName; className?: string }) {
  const cls = `ui-icon${className ? ` ${className}` : ""}`;
  if (name === "layers") {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M12 3 3 8l9 5 9-5-9-5Z" />
        <path d="m3 13 9 5 9-5" />
        <path d="m3 18 9 5 9-5" />
      </svg>
    );
  }
  if (name === "folder") {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M3 6h6l2 2h10v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z" />
      </svg>
    );
  }
  if (name === "clock") {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6l4 2" />
      </svg>
    );
  }
  if (name === "timer") {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M10 2h4" />
        <path d="M12 13V8" />
        <circle cx="12" cy="14" r="8" />
      </svg>
    );
  }
  if (name === "logs") {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M8 3h8l4 4v14H8z" />
        <path d="M16 3v4h4" />
        <path d="M12 12h4" />
        <path d="M12 16h4" />
      </svg>
    );
  }
  if (name === "settings") {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.6V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.6-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.6V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.6h.1a1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.6 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.6 1Z" />
      </svg>
    );
  }
  if (name === "play") {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="m8 5 11 7-11 7V5z" />
      </svg>
    );
  }
  if (name === "search") {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    );
  }
  return (
    <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M8 3h8l4 4v14H4V3h4z" />
      <path d="M16 3v4h4" />
    </svg>
  );
}

function flattenFiles(nodes: ProjectFileNode[]): string[] {
  const files: string[] = [];
  const walk = (list: ProjectFileNode[]) => {
    for (const node of list) {
      if (node.type === "file") files.push(node.path);
      if (node.children) walk(node.children);
    }
  };
  walk(nodes);
  return files;
}

function pickDefaultFilePath(nodes: ProjectFileNode[], preferredPath?: string) {
  const files = flattenFiles(nodes);
  if (!files.length) return "";

  if (preferredPath && files.includes(preferredPath)) {
    return preferredPath;
  }

  if (files.includes("src/processor.ts")) {
    return "src/processor.ts";
  }

  const preferredSourceFile = files.find(
    (path) =>
      path.startsWith("src/") &&
      path.endsWith(".ts") &&
      !path.endsWith(".d.ts") &&
      !path.endsWith(".test.ts")
  );
  if (preferredSourceFile) return preferredSourceFile;

  const srcFile = files.find((path) => path.startsWith("src/") && !path.endsWith(".d.ts"));
  if (srcFile) return srcFile;

  return files[0];
}

function downloadTextFile(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function TreeNode({
  node,
  selectedPath,
  onSelect,
}: {
  node: ProjectFileNode;
  selectedPath: string;
  onSelect: (path: string) => void;
}) {
  const [expanded, setExpanded] = useState(() => node.path === "src");
  const hasChildren = node.type === "directory" && node.children && node.children.length > 0;

  return (
    <li>
      {node.type === "directory" ? (
        <button type="button" className="tree-row" onClick={() => setExpanded((value) => !value)}>
          <span className="tree-caret">{expanded ? "▾" : "▸"}</span>
          <Icon name="folder" />
          <span>{node.name}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onSelect(node.path)}
          className={selectedPath === node.path ? "active tree-row" : "tree-row"}
        >
          <span className="tree-caret" aria-hidden="true" />
          <Icon name="file" />
          <span>{node.name}</span>
        </button>
      )}
      {hasChildren && expanded ? (
        <ul>
          {node.children!.map((child) => (
            <TreeNode key={child.path} node={child} selectedPath={selectedPath} onSelect={onSelect} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function ExecutionPage() {
  const [projects, setProjects] = useState<ProjectInfo[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fixtures, setFixtures] = useState<string[]>([]);
  const [selectedFixture, setSelectedFixture] = useState("");
  const [logs, setLogs] = useState("");
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState("");
  const [showFixtureDrawer, setShowFixtureDrawer] = useState(false);
  const [logsExpanded, setLogsExpanded] = useState(true);
  const [tree, setTree] = useState<ProjectFileNode[]>([]);
  const [treeProjectId, setTreeProjectId] = useState("");
  const [selectedFilePath, setSelectedFilePath] = useState("");
  const [fileContent, setFileContent] = useState("");
  const [fileLoading, setFileLoading] = useState(false);
  const [fileFilter, setFileFilter] = useState("");
  const [highlightedFileContent, setHighlightedFileContent] = useState("");
  const [highlightError, setHighlightError] = useState(false);
  const [codeTheme, setCodeTheme] = useState<CodeThemeId>(() => {
    if (typeof window === "undefined") {
      return DEFAULT_CODE_THEME;
    }

    const savedTheme = window.localStorage.getItem(CODE_THEME_STORAGE_KEY);
    if (savedTheme && isCodeThemeId(savedTheme)) {
      return savedTheme;
    }

    return DEFAULT_CODE_THEME;
  });

  const [genName, setGenName] = useState("test-fixture");
  const [genCount, setGenCount] = useState(1);
  const [genUnit, setGenUnit] = useState("kb");
  const [generating, setGenerating] = useState(false);
  const [uploadingFixture, setUploadingFixture] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [generationDialog, setGenerationDialog] = useState<GenerationDialogState>({
    open: false,
    tone: "success",
    title: "",
    message: "",
  });

  const [lastRunStatus, setLastRunStatus] = useState<LastRunStatus>("not_run");
  const [lastRunDurationMs, setLastRunDurationMs] = useState<number | null>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  const terminalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.projects().then((data) => {
      setProjects(data.projects);
    });
    refreshFixtures();
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!selectedProjectId) {
      setTree([]);
      setTreeProjectId("");
      setSelectedFilePath("");
      setFileContent("");
      return;
    }

    // Clear previous project selection immediately to avoid fetching stale paths on project switch.
    setTree([]);
    setTreeProjectId("");
    setSelectedFilePath("");
    setFileContent("");
    setError("");

    api
      .getProjectFiles(selectedProjectId)
      .then((response) => {
        if (cancelled) return;
        setTree(response.files);
        setTreeProjectId(selectedProjectId);
        const selectedProject = projects.find((project) => project.id === selectedProjectId);
        const defaultPath = pickDefaultFilePath(response.files, selectedProject?.processorFile);
        setSelectedFilePath(defaultPath);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
      });

    return () => {
      cancelled = true;
    };
  }, [selectedProjectId, projects]);

  useEffect(() => {
    let cancelled = false;

    if (!selectedProjectId || !selectedFilePath) {
      setFileContent("");
      return;
    }

    if (treeProjectId !== selectedProjectId) {
      setFileContent("");
      return;
    }

    const files = flattenFiles(tree);
    if (!files.includes(selectedFilePath)) {
      setFileContent("");
      return;
    }

    setFileLoading(true);
    api
      .getProjectFile(selectedProjectId, selectedFilePath)
      .then((response) => {
        if (cancelled) return;
        setFileContent(response.content);
        setError("");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (cancelled) return;
        setFileLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedProjectId, selectedFilePath, tree, treeProjectId]);

  useEffect(() => {
    if (!autoScroll || !terminalRef.current) return;
    terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
  }, [logs, autoScroll]);

  useEffect(() => {
    if (!projects.find((project) => project.id === selectedProjectId)) {
      setSelectedProjectId(projects[0]?.id || "");
    }
  }, [projects, selectedProjectId]);

  useEffect(() => {
    window.localStorage.setItem(CODE_THEME_STORAGE_KEY, codeTheme);
  }, [codeTheme]);

  useEffect(() => {
    let cancelled = false;

    if (!selectedFilePath || !fileContent) {
      setHighlightedFileContent("");
      setHighlightError(false);
      return;
    }

    setHighlightError(false);

    highlightCode(fileContent, selectedFilePath, codeTheme)
      .then((html) => {
        if (cancelled) return;
        setHighlightedFileContent(html);
      })
      .catch(() => {
        if (cancelled) return;
        setHighlightError(true);
        setHighlightedFileContent("");
      });

    return () => {
      cancelled = true;
    };
  }, [fileContent, selectedFilePath, codeTheme]);

  const refreshFixtures = async () => {
    try {
      const data = await api.getFixtures();
      setFixtures(data.fixtures);
    } catch (_err) {
      setFixtures([]);
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setError("");
    try {
      const generatedFixtureName = genName.endsWith(".txt") ? genName : `${genName}.txt`;
      await api.generateFixture(genName, genCount, genUnit);
      await refreshFixtures();
      setSelectedFixture(generatedFixtureName);
      setFile(null);
      setUploadError("");
      setShowFixtureDrawer(false);
      setGenerationDialog({
        open: true,
        tone: "success",
        title: "Fixture Generated",
        message: `Fixture "${generatedFixtureName}" was generated successfully.`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setGenerationDialog({
        open: true,
        tone: "error",
        title: "Fixture Generation Failed",
        message,
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleUploadFixture = async () => {
    if (!file) {
      setUploadError("Choose a .txt fixture before uploading.");
      return;
    }

    setUploadingFixture(true);
    setUploadError("");
    try {
      const result = await api.uploadFixture(file);
      await refreshFixtures();
      setSelectedFixture(result.fixture);
      setFile(null);
      setShowFixtureDrawer(false);
      setGenerationDialog({
        open: true,
        tone: "success",
        title: "Fixture Uploaded",
        message: `Fixture "${result.fixture}" was uploaded successfully.`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setUploadError(message);
      setGenerationDialog({
        open: true,
        tone: "error",
        title: "Fixture Upload Failed",
        message,
      });
    } finally {
      setUploadingFixture(false);
    }
  };

  const handleExecute = async () => {
    if (!selectedProjectId) {
      setError("Please select a project.");
      return;
    }

    const selected = projects.find((project) => project.id === selectedProjectId);
    if (!selected?.execution.supported) {
      setError(selected?.execution.reason || "This project is not supported in direct execution mode.");
      return;
    }

    if (!file && !selectedFixture) {
      setError("Please select a project and a file or fixture.");
      return;
    }

    setExecuting(true);
    setLastRunStatus("running");
    setLogs("Starting execution...\n");
    setError("");
    const startedAt = Date.now();

    try {
      const response = await api.execute(selectedProjectId, file, selectedFixture);

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error || "Execution failed");
      }

      if (!response.body) {
        throw new Error("No response body");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setLogs((prev) => prev + chunk);
      }

      setLastRunStatus("passed");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setLogs((prev) => `${prev}\nERROR: ${err instanceof Error ? err.message : String(err)}\n`);
      setLastRunStatus("failed");
    } finally {
      setExecuting(false);
      setLastRunDurationMs(Date.now() - startedAt);
    }
  };

  const fileCount = useMemo(() => flattenFiles(tree).length, [tree]);

  const logsState = executing ? "Streaming" : logs ? "Available" : "No logs yet";

  const filteredTree = useMemo(() => {
    if (!fileFilter.trim()) return tree;
    const keyword = fileFilter.toLowerCase();

    const filterNode = (node: ProjectFileNode): ProjectFileNode | null => {
      if (node.type === "file") {
        return node.path.toLowerCase().includes(keyword) ? node : null;
      }

      const children = (node.children || [])
        .map((child) => filterNode(child))
        .filter((child): child is ProjectFileNode => Boolean(child));

      if (children.length > 0 || node.path.toLowerCase().includes(keyword)) {
        return { ...node, children };
      }

      return null;
    };

    return tree.map((node) => filterNode(node)).filter((node): node is ProjectFileNode => Boolean(node));
  }, [tree, fileFilter]);

  const themeDropdownOptions = useMemo(
    () =>
      CODE_THEME_OPTIONS.map((theme) => ({
        id: theme.id,
        name: theme.label,
        phase: "theme",
        path: `theme/${theme.id}`,
      })),
    []
  );
  const fixtureDropdownOptions = useMemo(
    () =>
      fixtures.map((fixture) => ({
        id: fixture,
        name: fixture,
        phase: "fixture",
      })),
    [fixtures]
  );

  const selectedProject = projects.find((project) => project.id === selectedProjectId);
  const selectedProjectName = selectedProject?.name || "No project";
  const selectedProjectPhase = selectedProject?.phase;
  const selectedProjectExecution = selectedProject?.execution;
  const executionModeLabel = selectedProjectExecution
    ? selectedProjectExecution.mode === "single"
      ? "Single stage"
      : selectedProjectExecution.mode === "pipeline"
        ? "Pipeline"
        : "Unsupported"
    : "-";
  const stageCount = selectedProjectExecution?.stages?.length || 0;
  const activeFileLabel = selectedFilePath ? selectedFilePath.replace(/\\/g, " /") : "No file selected";
  const hasLogs = Boolean(logs);
  const inspectorThemeStyle = useMemo(() => {
    const palette = INSPECTOR_PALETTES[codeTheme] ?? INSPECTOR_PALETTES[DEFAULT_CODE_THEME];
    return {
      "--inspector-surface": palette.surface,
      "--inspector-panel": palette.panel,
      "--inspector-border": palette.border,
      "--inspector-text": palette.text,
      "--inspector-muted": palette.muted,
      "--inspector-accent": palette.accent,
      "--inspector-accent-soft": palette.accentSoft,
      "--inspector-terminal-bg": palette.terminalBg,
      "--inspector-terminal-text": palette.terminalText,
    } as CSSProperties;
  }, [codeTheme]);

  return (
    <div className="page-stack page-shell-static execution-page-shell">
      {(executing || generating || uploadingFixture) && <ProgressBar visible={true} />}
      {error ? <p className="error">{error}</p> : null}

      <PageToolbar
        actions={
          <button onClick={() => setShowFixtureDrawer(true)} aria-label="Manage fixtures" className="inline-icon-button">
            <Icon name="settings" />
            <span>Manage Fixtures</span>
          </button>
        }
      >
        <div className="execution-toolbar-field">
          <span className="execution-toolbar-label">Fixture</span>
          <ProjectDropdown
            projects={fixtureDropdownOptions}
            value={selectedFixture}
            onChange={(fixtureName) => {
              setSelectedFixture(fixtureName);
              if (fixtureName) {
                setFile(null);
                setUploadError("");
              }
            }}
            placeholder="Select fixture"
            filterPlaceholder="Filter by fixture..."
            ariaLabel="Fixture"
            className="execution-fixture-dropdown"
            disabled={executing}
            grouped={false}
            showGroupLabels={false}
            emptyText="No matching fixtures."
          />
        </div>

        <div className="execution-toolbar-field execution-project-field">
          <span className="execution-toolbar-label">Project</span>
          <ProjectDropdown
            projects={projects}
            value={selectedProjectId}
            onChange={setSelectedProjectId}
            placeholder="Select project"
            ariaLabel="Project"
            disabled={executing}
            className="execution-project-dropdown"
          />
        </div>

        <button
          className="primary inline-icon-button"
          onClick={handleExecute}
          disabled={executing || !selectedProjectId || !selectedProjectExecution?.supported || (!file && !selectedFixture)}
        >
          <Icon name="play" />
          <span>{executing ? "Running..." : "Run"}</span>
        </button>
        <span className="execution-scope-inline">
          <strong>Execution scope:</strong> Runs on this page validate one project in isolation and do not ingest
          metrics.
        </span>
      </PageToolbar>
      {selectedProjectId && !selectedProjectExecution?.supported ? (
        <div className="alert alert-warning" role="alert">
          <strong>Direct execution unavailable:</strong>{" "}
          {selectedProjectExecution?.reason || "This project is not runnable in direct mode."}
        </div>
      ) : null}

      <div className="metrics-grid execution-metrics-grid">
        <MetricCard
          label="Fixture"
          value={selectedFixture || file?.name || "None"}
          subtext={file ? `${Math.round(file.size / 1024)} KB` : "Size unavailable"}
          icon={<Icon name="file" />}
        />
        <MetricCard label="Phase" value={selectedProjectPhase || "-"} icon={<Icon name="layers" />} />
        <MetricCard
          label="Project"
          value={<span className="execution-project-name">{selectedProjectName}</span>}
          subtext={selectedProjectId ? `${fileCount} files` : "-"}
          icon={<Icon name="folder" />}
        />
        <MetricCard
          label="Execution Mode"
          value={executionModeLabel}
          subtext={
            selectedProjectExecution?.supported
              ? `${stageCount} stage${stageCount === 1 ? "" : "s"}`
              : selectedProjectExecution?.reason || "-"
          }
          icon={<Icon name="layers" />}
        />
        <MetricCard
          label="Last Run Status"
          value={
            lastRunStatus === "not_run"
              ? "Not run yet"
              : lastRunStatus === "running"
                ? "Running"
                : lastRunStatus === "passed"
                  ? "Passed"
                  : "Failed"
          }
          status={lastRunStatus !== "not_run" ? <StatusChip status={lastRunStatus} /> : undefined}
          icon={<Icon name="clock" />}
        />
        <MetricCard
          label="Last Run Duration"
          value={lastRunDurationMs !== null ? `${(lastRunDurationMs / 1000).toFixed(1)}s` : "-"}
          icon={<Icon name="timer" />}
        />
        <MetricCard label="Logs" value={logsState} icon={<Icon name="logs" />} />
      </div>

      <section className="section-card execution-inspector-card-fit" style={inspectorThemeStyle}>
        <div className={`execution-inspector-layout ${logsExpanded ? "logs-expanded" : "logs-collapsed"}`}>
          {!selectedProjectId ? (
            <div className="execution-inspector-content">
              <EmptyState
                title="No project selected"
                description="No project selected. Select a project to inspect its files."
              />
            </div>
          ) : (
            <div className="execution-inspector-content">
              <div className="inspector-split">
                <div className="file-tree">
                  <label className="field full-width" style={{ marginBottom: 8 }}>
                    <span className="sr-only">Search files</span>
                    <div className="search-input-wrap">
                      <Icon name="search" className="search-input-icon" />
                      <input
                        value={fileFilter}
                        onChange={(event) => setFileFilter(event.target.value)}
                        placeholder="Search files..."
                        aria-label="Search files"
                      />
                    </div>
                  </label>

                  <div className="file-tree-scroll">
                    <button type="button" className="tree-row tree-project-root">
                      <span className="tree-caret" aria-hidden="true" />
                      <Icon name="folder" />
                      <span>{selectedProjectName}</span>
                    </button>
                    {filteredTree.length ? (
                      <ul>
                        {filteredTree.map((node) => (
                          <TreeNode
                            key={node.path}
                            node={node}
                            selectedPath={selectedFilePath}
                            onSelect={setSelectedFilePath}
                          />
                        ))}
                      </ul>
                    ) : (
                      <EmptyState title="No files found" description="Try a different file search." />
                    )}
                  </div>
                </div>

                <div className="code-pane">
                  <div className="code-pane-header">
                    <span className="code-pane-file-label" title={activeFileLabel}>
                      {activeFileLabel}
                    </span>
                    <div className="code-pane-header-actions">
                      <label className="code-pane-theme-inline">
                        <span>Theme</span>
                        <ProjectDropdown
                          projects={themeDropdownOptions}
                          value={codeTheme}
                          onChange={(themeId) => setCodeTheme(isCodeThemeId(themeId) ? themeId : DEFAULT_CODE_THEME)}
                          placeholder="Select theme"
                          filterPlaceholder="Filter by Theme"
                          ariaLabel="Code theme"
                          className="code-theme-dropdown"
                        />
                      </label>
                      <button
                        type="button"
                        className="logs-state-btn"
                        onClick={() => setLogsExpanded((value) => !value)}
                        aria-label={logsExpanded ? "Collapse logs" : "Expand logs"}
                      >
                        {logsExpanded ? "Logs: Expanded ▾" : "Logs: Collapsed ▸"}
                      </button>
                      <button
                        type="button"
                        className="logs-state-btn"
                        onClick={() => navigator.clipboard.writeText(fileContent || "")}
                        disabled={!selectedFilePath}
                      >
                        Copy Code
                      </button>
                      <button
                        type="button"
                        className="logs-state-btn"
                        onClick={() => setLogsExpanded((value) => !value)}
                        aria-label={logsExpanded ? "Collapse inspector logs" : "Expand inspector logs"}
                      >
                        ⛶
                      </button>
                    </div>
                  </div>
                  {!selectedFilePath ? (
                    <EmptyState
                      title="No file selected"
                      description="No file selected. Select a file from the project tree to view its contents."
                    />
                  ) : fileLoading ? (
                    <p>Loading file...</p>
                  ) : !highlightError && highlightedFileContent ? (
                    <div className="code-pane-highlighted" dangerouslySetInnerHTML={{ __html: highlightedFileContent }} />
                  ) : (
                    <pre className="code-pane-fallback">{fileContent || "No content available."}</pre>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className={logsExpanded ? "inspector-logs expanded" : "inspector-logs collapsed"}>
            {logsExpanded ? (
              <>
                <div className="inspector-logs-header">
                  <span className="inspector-logs-title">Logs</span>
                  <div className="inline-controls logs-controls">
                    <button className="logs-control-btn" onClick={() => setLogs("")}>
                      Clear
                    </button>
                    <button className="logs-control-btn" onClick={() => navigator.clipboard.writeText(logs || "")}>
                      Copy
                    </button>
                    <button
                      className="logs-control-btn"
                      onClick={() => downloadTextFile(logs || "", `execution-logs-${Date.now()}.txt`)}
                    >
                      Download
                    </button>
                    <ToggleSwitch checked={autoScroll} onChange={setAutoScroll} label="Auto-scroll" />
                  </div>
                </div>
                <div ref={terminalRef} className="inspector-logs-body">
                  {hasLogs ? (
                    <pre>{logs}</pre>
                  ) : (
                    <div className="terminal-empty" role="status">
                      <p className="terminal-empty-title">Waiting for execution...</p>
                      <p className="terminal-empty-description">Run a project to stream live execution logs.</p>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="inspector-logs-collapsed-bar">
                <span className="inspector-logs-collapsed-text">
                  {`Logs: ${logsState} · Waiting for execution`}
                </span>
                <div className="inline-controls logs-controls">
                  <button className="logs-control-btn" onClick={() => setLogsExpanded(true)}>
                    Expand
                  </button>
                  <ToggleSwitch checked={autoScroll} onChange={setAutoScroll} label="Auto-scroll" />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {showFixtureDrawer ? <div className="drawer-backdrop" onClick={() => setShowFixtureDrawer(false)} /> : null}

      {showFixtureDrawer ? (
        <aside className="drawer" role="dialog" aria-label="Manage fixtures panel" aria-modal="true">
          <div className="drawer-header">
            <h3 style={{ margin: 0 }}>Manage Fixtures</h3>
            <button onClick={() => setShowFixtureDrawer(false)} aria-label="Close fixture panel">
              Close
            </button>
          </div>

          <label className="field full-width">
            Use Existing Fixture
            <ProjectDropdown
              projects={fixtureDropdownOptions}
              value={selectedFixture}
              onChange={(fixtureName) => {
                setSelectedFixture(fixtureName);
                if (fixtureName) {
                  setFile(null);
                  setUploadError("");
                }
              }}
              placeholder="Choose fixture..."
              filterPlaceholder="Filter fixtures..."
              ariaLabel="Use existing fixture"
              className="fixture-drawer-dropdown"
              disabled={executing}
              grouped={false}
              showGroupLabels={false}
              emptyText="No matching fixtures."
            />
          </label>

          <label className="field full-width" style={{ marginTop: 10 }}>
            Upload Fixture
            <FileDropzone
              disabled={executing || uploadingFixture}
              selectedFileName={file?.name}
              error={uploadError}
              onFileSelected={(nextFile) => {
                setFile(nextFile);
                setSelectedFixture("");
                setUploadError("");
              }}
              onInvalidFile={(message) => setUploadError(message)}
            />
          </label>
          <button
            className="primary"
            onClick={handleUploadFixture}
            disabled={executing || uploadingFixture || !file}
            style={{ marginTop: 10 }}
          >
            {uploadingFixture ? "Uploading..." : "Upload"}
          </button>

          <hr style={{ margin: "16px 0", border: 0, borderTop: "1px solid #dce3ee" }} />

          <h4 style={{ margin: "0 0 10px" }}>Generate New Fixture</h4>

          <label className="field full-width">
            Fixture Name
            <input value={genName} onChange={(event) => setGenName(event.target.value)} placeholder="name" />
          </label>

          <div className="layout-two-column-even" style={{ marginTop: 10 }}>
            <label className="field">
              Size
              <ProjectDropdown
                projects={FIXTURE_SIZE_OPTIONS}
                value={String(genCount)}
                onChange={(value) => setGenCount(Number(value))}
                ariaLabel="Fixture size"
                className="fixture-size-dropdown"
                searchable={false}
                grouped={false}
                showGroupLabels={false}
              />
            </label>

            <label className="field">
              Unit
              <ProjectDropdown
                projects={FIXTURE_UNIT_OPTIONS}
                value={genUnit}
                onChange={setGenUnit}
                ariaLabel="Fixture unit"
                className="fixture-unit-dropdown"
                searchable={false}
                grouped={false}
                showGroupLabels={false}
              />
            </label>
          </div>

          {genUnit === "gb" ? <p className="muted">Note: GB generation is limited to 1GB per file.</p> : null}

          <button className="primary" onClick={handleGenerate} disabled={generating || !genName} style={{ marginTop: 12 }}>
            {generating ? "Generating..." : "Generate Fixture"}
          </button>
        </aside>
      ) : null}

      <ModalDialog
        open={generationDialog.open}
        tone={generationDialog.tone}
        title={generationDialog.title}
        message={generationDialog.message}
        onClose={() =>
          setGenerationDialog((current) => ({
            ...current,
            open: false,
          }))
        }
      />
    </div>
  );
}
