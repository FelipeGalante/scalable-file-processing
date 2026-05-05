import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ComparePage } from "../src/pages/ComparePage";
import { ExecutionPage } from "../src/pages/ExecutionPage";
import { api } from "../src/api";
import type { ProjectInfo } from "../src/types";

const { highlightCodeMock } = vi.hoisted(() => ({
  highlightCodeMock: vi.fn(),
}));

vi.mock("../src/api", () => ({
  api: {
    projects: vi.fn(),
    compare: vi.fn(),
    getFixtures: vi.fn(),
    getProjectFiles: vi.fn(),
    getProjectFile: vi.fn(),
    execute: vi.fn(),
    generateFixture: vi.fn(),
    uploadFixture: vi.fn(),
  },
}));

vi.mock("../src/lib/codeHighlight", () => ({
  CODE_THEME_OPTIONS: [
    { id: "night-owl", label: "Night Owl" },
    { id: "night-owl-light", label: "Night Owl Light" },
    { id: "cobalt2", label: "Cobalt2" },
    { id: "monokai-charcoal", label: "Monokai Charcoal" },
    { id: "tokyo-night", label: "Tokyo Night" },
    { id: "monokai-night", label: "Monokai Night" },
    { id: "8-bit-dark", label: "8-Bit Dark" },
  ],
  isCodeThemeId: (value: string) =>
    [
      "night-owl",
      "night-owl-light",
      "cobalt2",
      "monokai-charcoal",
      "tokyo-night",
      "monokai-night",
      "8-bit-dark",
    ].includes(value),
  highlightCode: highlightCodeMock,
}));

const projects: ProjectInfo[] = [
  {
    id: "phase1-01",
    phase: "phase1",
    name: "01-Kilobyte-Megabyte-Scale",
    path: "phase1/01-Kilobyte-Megabyte-Scale",
    processorFile: "src/processor.ts",
    execution: {
      supported: true,
      mode: "single",
      stages: [{ id: "processor", label: "Processor", processorFile: "src/processor.ts", handlerName: "handler" }],
    },
  },
  {
    id: "phase2-01",
    phase: "phase2",
    name: "01-Dynamic-Growth",
    path: "phase2/01-Dynamic-Growth",
    processorFile: "src/processor.ts",
    execution: {
      supported: true,
      mode: "single",
      stages: [{ id: "processor", label: "Processor", processorFile: "src/processor.ts", handlerName: "handler" }],
    },
  },
  {
    id: "phase3-01",
    phase: "phase3",
    name: "01-Serverless-MapReduce",
    path: "phase3/01-Serverless-MapReduce",
    processorFile: "src/processor.ts",
    execution: {
      supported: true,
      mode: "single",
      stages: [{ id: "processor", label: "Processor", processorFile: "src/processor.ts", handlerName: "handler" }],
    },
  },
];

describe("Project dropdown integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    vi.mocked(api.projects).mockResolvedValue({ projects });
    vi.mocked(api.compare).mockResolvedValue({ left: [], right: [] });
    vi.mocked(api.getFixtures).mockResolvedValue({ fixtures: ["test-fixture-100kb.txt", "demo-fixture.txt"] });
    vi.mocked(api.getProjectFiles).mockResolvedValue({
      ok: true,
      files: [{ type: "file", name: "processor.ts", path: "src/processor.ts" }],
    });
    vi.mocked(api.getProjectFile).mockResolvedValue({ ok: true, content: "export const x = 1;" });
    vi.mocked(api.generateFixture).mockResolvedValue({ ok: true, path: "/tmp/sample.txt" });
    vi.mocked(api.uploadFixture).mockResolvedValue({ ok: true, fixture: "uploaded.txt", path: "/tmp/uploaded.txt" });
    highlightCodeMock.mockResolvedValue("<pre class='shiki'><code><span class='line'>export const x = 1;</span></code></pre>");
  });

  it("Compare page uses grouped dropdowns and removes phase selectors", async () => {
    render(<ComparePage />);
    await waitFor(() => expect(api.projects).toHaveBeenCalled());

    expect(screen.queryByText("Left Phase")).not.toBeInTheDocument();
    expect(screen.queryByText("Right Phase")).not.toBeInTheDocument();

    const leftTrigger = screen.getByRole("button", { name: "Left project" });
    expect(leftTrigger).toHaveTextContent("01-Kilobyte-Megabyte-Scale");

    fireEvent.click(leftTrigger);
    fireEvent.click(screen.getByRole("option", { name: "01-Serverless-MapReduce" }));
    expect(screen.getByRole("button", { name: "Left project" })).toHaveTextContent("01-Serverless-MapReduce");
  });

  it("Execution page uses grouped project dropdown and derives phase from project", async () => {
    render(<ExecutionPage />);
    await waitFor(() => expect(api.projects).toHaveBeenCalled());
    await waitFor(() => expect(api.getProjectFiles).toHaveBeenCalledWith("phase1-01"));

    expect(screen.queryByLabelText("Phase")).not.toBeInTheDocument();
    expect(screen.getByText("phase1")).toBeInTheDocument();
    expect(screen.queryByText("Input Fixture")).not.toBeInTheDocument();
    expect(screen.queryByText("Execution Plan")).not.toBeInTheDocument();
    expect(screen.queryByText("Results")).not.toBeInTheDocument();

    const projectTrigger = screen.getByRole("button", { name: "Project" });
    fireEvent.click(projectTrigger);
    fireEvent.click(screen.getByRole("option", { name: "01-Dynamic-Growth" }));

    await waitFor(() => expect(api.getProjectFiles).toHaveBeenLastCalledWith("phase2-01"));
    expect(screen.getByText("phase2")).toBeInTheDocument();
  });

  it("Code inspector shows theme selector with defaults and all options", async () => {
    render(<ExecutionPage />);
    await waitFor(() => expect(api.getProjectFile).toHaveBeenCalledWith("phase1-01", "src/processor.ts"));

    const themeTrigger = screen.getByRole("button", { name: "Code theme" });
    expect(themeTrigger).toHaveTextContent("Night Owl");

    fireEvent.click(themeTrigger);
    expect(screen.getByRole("option", { name: "Night Owl" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Night Owl Light" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Cobalt2" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Monokai Charcoal" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Tokyo Night" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Monokai Night" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "8-Bit Dark" })).toBeInTheDocument();

    expect(screen.getAllByText("src/processor.ts").length).toBeGreaterThan(0);
    expect(highlightCodeMock).toHaveBeenCalledWith("export const x = 1;", "src/processor.ts", "night-owl");
  });

  it("persists code theme selection and restores it on remount", async () => {
    const { unmount } = render(<ExecutionPage />);
    await waitFor(() => expect(api.getProjectFile).toHaveBeenCalledWith("phase1-01", "src/processor.ts"));

    fireEvent.click(screen.getByRole("button", { name: "Code theme" }));
    fireEvent.click(screen.getByRole("option", { name: "Tokyo Night" }));
    expect(window.localStorage.getItem("dashboard.codeInspector.theme")).toBe("tokyo-night");

    unmount();
    render(<ExecutionPage />);
    await waitFor(() => expect(api.projects).toHaveBeenCalled());
    await waitFor(() => expect(api.getProjectFile).toHaveBeenCalledWith("phase1-01", "src/processor.ts"));
    expect(screen.getByRole("button", { name: "Code theme" })).toHaveTextContent("Tokyo Night");
  });

  it("falls back to plain code block when highlighting fails", async () => {
    highlightCodeMock.mockRejectedValueOnce(new Error("boom"));

    render(<ExecutionPage />);
    await waitFor(() => expect(api.getProjectFile).toHaveBeenCalledWith("phase1-01", "src/processor.ts"));

    expect(await screen.findByText("export const x = 1;")).toBeInTheDocument();
  });

  it("integrates logs into code inspector and supports collapse/expand", async () => {
    render(<ExecutionPage />);
    await waitFor(() => expect(api.getProjectFile).toHaveBeenCalledWith("phase1-01", "src/processor.ts"));

    expect(screen.queryByText("Execution Logs")).not.toBeInTheDocument();
    expect(screen.getByText("Waiting for execution...")).toBeInTheDocument();
    expect(screen.getByText("Run a project to stream live execution logs.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Collapse logs" }));

    expect(screen.getByRole("button", { name: "Expand logs" })).toBeInTheDocument();
    expect(screen.getByText("Logs: No logs yet · Waiting for execution")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Expand logs" }));
    expect(screen.getByText("Waiting for execution...")).toBeInTheDocument();
  });

  it("uses custom fixture dropdowns and supports filtering in toolbar and drawer", async () => {
    render(<ExecutionPage />);
    await waitFor(() => expect(api.projects).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "Fixture" }));
    expect(screen.getByRole("textbox", { name: "Fixture filter" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "test-fixture-100kb.txt" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Manage fixtures" }));
    fireEvent.click(screen.getByRole("button", { name: "Use existing fixture" }));
    expect(screen.getByRole("textbox", { name: "Use existing fixture filter" })).toBeInTheDocument();
  });

  it("uses no-search custom dropdowns for fixture size and unit", async () => {
    render(<ExecutionPage />);
    await waitFor(() => expect(api.projects).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "Manage fixtures" }));

    fireEvent.click(screen.getByRole("button", { name: "Fixture size" }));
    expect(screen.queryByRole("textbox", { name: "Fixture size filter" })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "100" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Fixture unit" }));
    expect(screen.queryByRole("textbox", { name: "Fixture unit filter" })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "GB" })).toBeInTheDocument();
  });

  it("closes drawer and shows success modal after fixture generation", async () => {
    render(<ExecutionPage />);
    await waitFor(() => expect(api.projects).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "Manage fixtures" }));
    fireEvent.click(screen.getByRole("button", { name: "Generate Fixture" }));

    await waitFor(() => expect(api.generateFixture).toHaveBeenCalledWith("test-fixture", 1, "kb"));
    expect(screen.getByRole("dialog", { name: "Fixture Generated" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Manage fixtures panel" })).not.toBeInTheDocument();
  });

  it("keeps drawer open and shows error modal when fixture generation fails", async () => {
    vi.mocked(api.generateFixture).mockRejectedValueOnce(new Error("boom failure"));

    render(<ExecutionPage />);
    await waitFor(() => expect(api.projects).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "Manage fixtures" }));
    fireEvent.click(screen.getByRole("button", { name: "Generate Fixture" }));

    expect(await screen.findByRole("dialog", { name: "Fixture Generation Failed" })).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Manage fixtures panel" })).toBeInTheDocument();
    expect(screen.queryByText("boom failure")).toBeInTheDocument();
  });

  it("shows inline validation error for invalid dropzone upload file type", async () => {
    render(<ExecutionPage />);
    await waitFor(() => expect(api.projects).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "Manage fixtures" }));

    const dropzone = screen.getByRole("button", { name: "Upload fixture dropzone" });
    const invalidFile = new File(["a,b"], "fixture.csv", { type: "text/csv" });
    fireEvent.drop(dropzone, {
      dataTransfer: {
        files: [invalidFile],
      },
    });

    expect(screen.getByText("Only .txt files are supported.")).toBeInTheDocument();
  });

  it("uploads selected fixture via Upload button and shows success modal", async () => {
    render(<ExecutionPage />);
    await waitFor(() => expect(api.projects).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "Manage fixtures" }));
    const file = new File(["0001\n0002\n"], "uploaded.txt", { type: "text/plain" });
    const hiddenInput = document.querySelector(".file-dropzone-input") as HTMLInputElement;
    fireEvent.change(hiddenInput, { target: { files: [file] } });

    fireEvent.click(screen.getByRole("button", { name: "Upload" }));

    await waitFor(() => expect(api.uploadFixture).toHaveBeenCalled());
    expect(screen.getByRole("dialog", { name: "Fixture Uploaded" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Manage fixtures panel" })).not.toBeInTheDocument();
  });

  it("disables run and shows unsupported reason for non-direct projects", async () => {
    vi.mocked(api.projects).mockResolvedValueOnce({
      projects: [
        ...projects,
        {
          id: "phase3-02",
          phase: "phase3",
          name: "02-Athena-Petabyte-Scale",
          path: "phase3/02-Athena-Petabyte-Scale",
          execution: {
            supported: false,
            mode: "unsupported",
            reason: "Unsupported in direct mode.",
          },
        },
      ],
    });

    render(<ExecutionPage />);
    await waitFor(() => expect(api.projects).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "Project" }));
    fireEvent.click(screen.getByRole("option", { name: "02-Athena-Petabyte-Scale" }));

    expect(screen.getByRole("button", { name: "Run" })).toBeDisabled();
    const warning = screen.getByRole("alert");
    expect(warning).toHaveTextContent("Direct execution unavailable:");
    expect(warning).toHaveTextContent("Unsupported in direct mode.");
  });
});
