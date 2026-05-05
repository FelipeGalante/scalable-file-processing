import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProjectDropdown } from "../src/components/ProjectDropdown";
import type { ProjectInfo } from "../src/types";

const projects: ProjectInfo[] = [
  {
    id: "phase1-01",
    phase: "phase1",
    name: "01-Kilobyte-Megabyte-Scale",
    path: "phase1/01-Kilobyte-Megabyte-Scale",
    execution: { supported: true, mode: "single", stages: [] },
  },
  {
    id: "phase1-02",
    phase: "phase1",
    name: "02-GB-TB-PB-Scale",
    path: "phase1/02-GB-TB-PB-Scale",
    execution: { supported: true, mode: "single", stages: [] },
  },
  {
    id: "phase2-01",
    phase: "phase2",
    name: "01-Dynamic-Growth",
    path: "phase2/01-Dynamic-Growth",
    execution: { supported: true, mode: "single", stages: [] },
  },
];

describe("ProjectDropdown", () => {
  it("renders grouped phases and only projects are selectable", () => {
    const onChange = vi.fn();
    render(<ProjectDropdown projects={projects} value="" onChange={onChange} ariaLabel="Project" />);

    fireEvent.click(screen.getByRole("button", { name: "Project" }));

    expect(screen.getByText("Phase 1")).toBeInTheDocument();
    expect(screen.getByText("Phase 2")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Phase 1" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("option", { name: "01-Kilobyte-Megabyte-Scale" }));
    expect(onChange).toHaveBeenCalledWith("phase1-01");
  });

  it("filters by phase and project name", () => {
    const onChange = vi.fn();
    render(<ProjectDropdown projects={projects} value="" onChange={onChange} ariaLabel="Project" />);

    fireEvent.click(screen.getByRole("button", { name: "Project" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Project filter" }), { target: { value: "phase 2" } });

    expect(screen.getByRole("option", { name: "01-Dynamic-Growth" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "01-Kilobyte-Megabyte-Scale" })).not.toBeInTheDocument();
  });

  it("supports keyboard navigation and selection", () => {
    const onChange = vi.fn();
    render(<ProjectDropdown projects={projects} value="" onChange={onChange} ariaLabel="Project" />);

    fireEvent.click(screen.getByRole("button", { name: "Project" }));
    const filterInput = screen.getByRole("textbox", { name: "Project filter" });

    fireEvent.keyDown(filterInput, { key: "ArrowDown" });
    fireEvent.keyDown(filterInput, { key: "ArrowDown" });
    fireEvent.keyDown(filterInput, { key: "Enter" });

    expect(onChange).toHaveBeenCalledWith("phase2-01");
  });

  it("supports no-search mode and still allows selection", () => {
    const onChange = vi.fn();
    render(
      <ProjectDropdown
        projects={projects}
        value=""
        onChange={onChange}
        ariaLabel="Fixture size"
        searchable={false}
        grouped={false}
        showGroupLabels={false}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Fixture size" }));
    expect(screen.queryByRole("textbox", { name: "Fixture size filter" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("option", { name: "01-Dynamic-Growth" }));
    expect(onChange).toHaveBeenCalledWith("phase2-01");
  });
});
