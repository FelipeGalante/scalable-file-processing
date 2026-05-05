import { useEffect, useMemo, useRef, useState } from "react";

export interface DropdownOption {
  id: string;
  name: string;
  phase?: string;
}

interface ProjectDropdownProps {
  projects: DropdownOption[];
  value: string;
  onChange: (projectId: string) => void;
  placeholder?: string;
  filterPlaceholder?: string;
  ariaLabel: string;
  disabled?: boolean;
  className?: string;
  searchable?: boolean;
  grouped?: boolean;
  groupLabel?: string;
  showGroupLabels?: boolean;
  emptyText?: string;
}

function formatPhaseLabel(phase?: string) {
  if (!phase) return "Other";
  const match = phase.match(/^phase\s*(\d+)$/i) || phase.match(/^phase(\d+)$/i);
  if (match) return `Phase ${match[1]}`;
  return phase
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function matchesFilter(project: DropdownOption, query: string) {
  if (!query) return true;
  const value = query.toLowerCase();
  const phaseValue = (project.phase || "").toLowerCase();
  const phaseLabel = formatPhaseLabel(project.phase).toLowerCase();
  return (
    project.name.toLowerCase().includes(value) ||
    phaseValue.includes(value) ||
    phaseLabel.includes(value)
  );
}

export function ProjectDropdown({
  projects,
  value,
  onChange,
  placeholder = "Select project",
  filterPlaceholder = "Filter by phase or project...",
  ariaLabel,
  disabled = false,
  className,
  searchable = true,
  grouped = true,
  groupLabel = "Options",
  showGroupLabels = grouped,
  emptyText = "No matching options.",
}: ProjectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const selectedProject = useMemo(() => projects.find((project) => project.id === value), [projects, value]);

  const filteredProjects = useMemo(() => projects.filter((project) => matchesFilter(project, filter.trim())), [projects, filter]);

  const groupedProjects = useMemo(() => {
    if (!grouped) {
      return [
        {
          phase: "__group",
          label: groupLabel,
          projects: filteredProjects,
        },
      ];
    }

    const phaseOrder: string[] = [];
    const groups = new Map<string, DropdownOption[]>();
    filteredProjects.forEach((project) => {
      const phase = project.phase || groupLabel;
      if (!groups.has(phase)) {
        groups.set(phase, []);
        phaseOrder.push(phase);
      }
      groups.get(phase)!.push(project);
    });
    return phaseOrder.map((phase) => ({
      phase,
      label: formatPhaseLabel(phase),
      projects: groups.get(phase)!,
    }));
  }, [filteredProjects, grouped, groupLabel]);

  const selectableOptions = useMemo(() => groupedProjects.flatMap((group) => group.projects), [groupedProjects]);
  const selectableIndexById = useMemo(() => {
    const map = new Map<string, number>();
    selectableOptions.forEach((option, index) => {
      map.set(option.id, index);
    });
    return map;
  }, [selectableOptions]);

  useEffect(() => {
    if (!open) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setFilter("");
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [open]);

  useEffect(() => {
    if (!open || !searchable) return;
    inputRef.current?.focus();
  }, [open, searchable]);

  useEffect(() => {
    if (!open) return;
    if (!selectableOptions.length) {
      setHighlightedIndex(-1);
      return;
    }
    setHighlightedIndex((prev) => {
      if (prev >= 0 && prev < selectableOptions.length) return prev;
      const selectedIndex = selectableOptions.findIndex((option) => option.id === value);
      return selectedIndex >= 0 ? selectedIndex : 0;
    });
  }, [open, selectableOptions, value]);

  const closeMenu = () => {
    setOpen(false);
    setFilter("");
  };

  const openMenu = () => {
    if (disabled) return;
    setOpen(true);
  };

  const selectByIndex = (index: number) => {
    const target = selectableOptions[index];
    if (!target) return;
    onChange(target.id);
    closeMenu();
    triggerRef.current?.focus();
  };

  const handleKeyboard = (event: React.KeyboardEvent) => {
    if (!open) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openMenu();
      }
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu();
      triggerRef.current?.focus();
      return;
    }

    if (!selectableOptions.length) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1 + selectableOptions.length) % selectableOptions.length);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + selectableOptions.length) % selectableOptions.length);
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      if (highlightedIndex >= 0) selectByIndex(highlightedIndex);
    }
  };

  return (
    <div className={`project-dropdown${className ? ` ${className}` : ""}`} ref={rootRef} onKeyDown={handleKeyboard}>
      <button
        ref={triggerRef}
        type="button"
        className="project-dropdown-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => (open ? closeMenu() : openMenu())}
      >
        <span className={selectedProject ? "project-dropdown-trigger-value" : "project-dropdown-trigger-placeholder"}>
          {selectedProject?.name || placeholder}
        </span>
        <span className="project-dropdown-caret" aria-hidden="true">
          ▾
        </span>
      </button>

      {open ? (
        <div className="project-dropdown-panel">
          {searchable ? (
            <input
              ref={inputRef}
              type="text"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder={filterPlaceholder}
              aria-label={`${ariaLabel} filter`}
              className="project-dropdown-filter"
            />
          ) : null}

          <div className="project-dropdown-list" role="listbox" aria-label={ariaLabel}>
            {groupedProjects.length ? (
              groupedProjects.map((group) => (
                <div key={group.phase} className="project-dropdown-group">
                  {showGroupLabels ? (
                    <div className="project-dropdown-group-label" aria-hidden="true">
                      {group.label}
                    </div>
                  ) : null}
                  {group.projects.map((project) => {
                    const optionIndex = selectableIndexById.get(project.id) ?? -1;
                    const isHighlighted = optionIndex === highlightedIndex;
                    const isSelected = project.id === value;
                    return (
                      <button
                        key={project.id}
                        type="button"
                        role="option"
                        className={`project-dropdown-option${isHighlighted ? " highlighted" : ""}${isSelected ? " selected" : ""}`}
                        aria-selected={isSelected}
                        onMouseEnter={() => setHighlightedIndex(optionIndex)}
                        onClick={() => {
                          onChange(project.id);
                          closeMenu();
                        }}
                      >
                        {project.name}
                      </button>
                    );
                  })}
                </div>
              ))
            ) : (
              <p className="project-dropdown-empty">{emptyText}</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
