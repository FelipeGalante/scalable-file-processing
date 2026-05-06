import { parse } from "jsonc-parser";
import { createHighlighter, type Highlighter } from "shiki";

type CodeLanguage =
  | "typescript"
  | "tsx"
  | "javascript"
  | "jsx"
  | "json"
  | "markdown"
  | "yaml"
  | "bash"
  | "python"
  | "go"
  | "java"
  | "ruby"
  | "rust"
  | "css"
  | "scss"
  | "html"
  | "xml"
  | "sql"
  | "text";

export type CodeThemeId =
  | "night-owl"
  | "night-owl-light"
  | "cobalt2"
  | "monokai-charcoal"
  | "tokyo-night"
  | "monokai-night"
  | "8-bit-dark";

export const CODE_THEME_OPTIONS: Array<{ id: CodeThemeId; label: string }> = [
  { id: "night-owl", label: "Night Owl" },
  { id: "night-owl-light", label: "Night Owl Light" },
  { id: "cobalt2", label: "Cobalt2" },
  { id: "monokai-charcoal", label: "Monokai Charcoal" },
  { id: "tokyo-night", label: "Tokyo Night" },
  { id: "monokai-night", label: "Monokai Night" },
  { id: "8-bit-dark", label: "8-Bit Dark" },
];

const THEME_ASSET_PATHS: Record<CodeThemeId, string> = {
  "night-owl": "/vscode-themes/night-owl.json",
  "night-owl-light": "/vscode-themes/night-owl-light.json",
  cobalt2: "/vscode-themes/cobalt2.json",
  "monokai-charcoal": "/vscode-themes/monokai-charcoal.json",
  "tokyo-night": "/vscode-themes/tokyo-night.json",
  "monokai-night": "/vscode-themes/monokai-night.json",
  "8-bit-dark": "/vscode-themes/8-bit-dark.json",
};

const TEXT_FALLBACK_LANGS = new Set<string>(["text", "plaintext", "txt"]);

let highlighterPromise: Promise<Highlighter> | null = null;
const themePromiseById = new Map<CodeThemeId, Promise<{ name: string; [key: string]: unknown }>>();

function inferLanguageFromPath(filePath: string): CodeLanguage {
  const path = filePath.toLowerCase();

  if (path.endsWith(".tsx")) return "tsx";
  if (path.endsWith(".ts") || path.endsWith(".mts") || path.endsWith(".cts")) return "typescript";
  if (path.endsWith(".jsx")) return "jsx";
  if (path.endsWith(".js") || path.endsWith(".mjs") || path.endsWith(".cjs")) return "javascript";
  if (path.endsWith(".json")) return "json";
  if (path.endsWith(".md") || path.endsWith(".mdx")) return "markdown";
  if (path.endsWith(".yml") || path.endsWith(".yaml")) return "yaml";
  if (path.endsWith(".sh") || path.endsWith(".bash") || path.endsWith(".zsh")) return "bash";
  if (path.endsWith(".py")) return "python";
  if (path.endsWith(".go")) return "go";
  if (path.endsWith(".java")) return "java";
  if (path.endsWith(".rb")) return "ruby";
  if (path.endsWith(".rs")) return "rust";
  if (path.endsWith(".css")) return "css";
  if (path.endsWith(".scss")) return "scss";
  if (path.endsWith(".html") || path.endsWith(".htm")) return "html";
  if (path.endsWith(".xml")) return "xml";
  if (path.endsWith(".sql")) return "sql";

  return "text";
}

async function getHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: [],
      langs: [],
    });
  }

  return highlighterPromise;
}

async function loadTheme(themeId: CodeThemeId) {
  const cachedTheme = themePromiseById.get(themeId);
  if (cachedTheme) {
    return cachedTheme;
  }

  const themePromise = (async () => {
    const response = await fetch(THEME_ASSET_PATHS[themeId]);
    if (!response.ok) {
      throw new Error(`Failed to load theme ${themeId}`);
    }

    const raw = await response.text();
    const parsed = parse(raw);
    if (!parsed || typeof parsed !== "object") {
      throw new Error(`Invalid theme payload for ${themeId}`);
    }

    const withName = parsed as { name?: string; [key: string]: unknown };
    return {
      ...withName,
      name: withName.name || themeId,
    };
  })();

  themePromiseById.set(themeId, themePromise);
  return themePromise;
}

export function isCodeThemeId(value: string): value is CodeThemeId {
  return Object.prototype.hasOwnProperty.call(THEME_ASSET_PATHS, value);
}

export async function highlightCode(code: string, filePath: string, themeId: CodeThemeId): Promise<string> {
  const highlighter = await getHighlighter();
  const language = inferLanguageFromPath(filePath);
  const theme = await loadTheme(themeId);

  const loadedLanguages = highlighter.getLoadedLanguages();
  if (!loadedLanguages.includes(language)) {
    await highlighter.loadLanguage(language);
  }

  const themeName = typeof theme.name === "string" && theme.name.length > 0 ? theme.name : themeId;
  const loadedThemes = highlighter.getLoadedThemes();
  if (!loadedThemes.includes(themeName)) {
    await highlighter.loadTheme(theme);
  }

  const langForRendering = TEXT_FALLBACK_LANGS.has(language) ? "text" : language;
  return highlighter.codeToHtml(code, {
    lang: langForRendering,
    theme: themeName,
  });
}
