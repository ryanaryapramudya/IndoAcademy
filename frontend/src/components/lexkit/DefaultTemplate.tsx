"use client";

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  createEditorSystem,
  boldExtension,
  italicExtension,
  underlineExtension,
  strikethroughExtension,
  linkExtension,
  horizontalRuleExtension,
  TableExtension,
  listExtension,
  historyExtension,
  imageExtension,
  blockFormatExtension,
  htmlExtension,
  markdownExtension,
  codeFormatExtension,
  codeExtension,
  HTMLEmbedExtension,
  floatingToolbarExtension,
  commandPaletteExtension,
  DraggableBlockExtension,
  ALL_MARKDOWN_TRANSFORMERS,
  MarkdownExtension,
  RichText,
  type ExtractCommands,
  type ExtractStateQueries,
  type BaseCommands,
  BaseExtension,
  ExtensionCategory,
} from "@lexkit/editor";
import { $generateHtmlFromNodes, $generateNodesFromDOM } from "@lexical/html";
import {
  $getRoot,
  $insertNodes,
  $getSelection,
  $isRangeSelection,
  $isNodeSelection,
  $getNearestNodeFromDOMNode,
  KEY_BACKSPACE_COMMAND,
  KEY_DELETE_COMMAND,
  COMMAND_PRIORITY_LOW,
  DecoratorNode,
  type NodeKey,
  type SerializedLexicalNode,
  type DOMExportOutput,
  type DOMConversionMap,
} from "lexical";
import {
  $isTableNode,
  $insertTableRowAtSelection,
  $insertTableColumnAtSelection,
  $deleteTableRowAtSelection,
  $deleteTableColumnAtSelection,
} from "@lexical/table";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Undo,
  Redo,
  Code,
  Command,
  Link as LinkIcon,
  Unlink,
  Minus,
  Terminal,
  Sun,
  Moon,
  Table as TableIcon,
  Image as ImageIcon,
  FileCode,
  Upload,
  ArrowUpFromLine,
  ArrowDownFromLine,
  ArrowLeftFromLine,
  ArrowRightFromLine,
  Rows3,
  Columns3,
  Trash2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Eye,
  Code2,
  Sigma,
  Plus,
} from "lucide-react";
import katex from "katex";
import { Select, Dropdown, Dialog } from "./components";
import { commandsToCommandPaletteItems, registerKeyboardShortcuts } from "./commands";
import { CommandPalette } from "./CommandPalette";
import { defaultTheme } from "./theme";
import "./styles.css";

// Inline KaTeX Math Decorator Node for inline equations inside sentences
export class InlineMathNode extends DecoratorNode<React.ReactNode> {
  __latex: string;

  static getType(): string {
    return "inline-math";
  }

  static clone(node: InlineMathNode): InlineMathNode {
    return new InlineMathNode(node.__latex, node.__key);
  }

  constructor(latex: string, key?: NodeKey) {
    super(key);
    this.__latex = latex;
  }

  createDOM(): HTMLElement {
    const dom = document.createElement("span");
    dom.className = "lexkit-inline-math-container inline-block align-middle";
    dom.setAttribute("data-lexical-inline-math", "true");
    dom.setAttribute("data-latex", this.__latex);
    return dom;
  }

  updateDOM(prevNode: InlineMathNode, dom: HTMLElement): boolean {
    if (prevNode.__latex !== this.__latex) {
      dom.setAttribute("data-latex", this.__latex);
      return true;
    }
    return false;
  }

  exportDOM(): DOMExportOutput {
    const element = document.createElement("span");
    element.className = "katex-inline-math";
    element.setAttribute("data-latex", this.__latex);
    try {
      element.innerHTML = katex.renderToString(this.__latex, {
        displayMode: false,
        throwOnError: false,
      });
    } catch {
      element.textContent = this.__latex;
    }
    return { element };
  }

  static importDOM(): DOMConversionMap | null {
    return {
      span: (domNode: HTMLElement) => {
        if (
          domNode.hasAttribute("data-lexical-inline-math") ||
          domNode.classList.contains("katex-inline-math") ||
          domNode.classList.contains("katex-math-inline")
        ) {
          return {
            conversion: (element: HTMLElement) => {
              const latex = element.getAttribute("data-latex") || element.textContent || "";
              return { node: new InlineMathNode(latex) };
            },
            priority: 4,
          };
        }
        return null;
      },
    };
  }

  exportJSON(): SerializedLexicalNode & { latex: string } {
    return {
      type: "inline-math",
      version: 1,
      latex: this.__latex,
    };
  }

  static importJSON(serializedNode: any): InlineMathNode {
    return new InlineMathNode(serializedNode.latex || "");
  }

  isInline(): boolean {
    return true;
  }

  isKeyboardSelectable(): boolean {
    return true;
  }

  decorate(): React.ReactNode {
    let rendered = "";
    try {
      rendered = katex.renderToString(this.__latex, {
        displayMode: false,
        throwOnError: false,
      });
    } catch (e: any) {
      rendered = `<span class="text-rose-500 font-mono text-xs">${this.__latex}</span>`;
    }

    return (
      <span
        className="inline-flex items-center px-1.5 py-0.5 mx-0.5 bg-blue-50/80 hover:bg-blue-100 text-blue-900 border border-blue-200/90 rounded-md select-none cursor-pointer transition-colors align-middle font-normal"
        title={`Rumus Inline: ${this.__latex}`}
        dangerouslySetInnerHTML={{ __html: rendered }}
      />
    );
  }
}

class InlineMathExtension extends BaseExtension<"inlineMath"> {
  constructor() {
    super("inlineMath", [ExtensionCategory.Toolbar]);
  }
  register() {
    return () => {};
  }
  override getNodes() {
    return [InlineMathNode];
  }
}

const inlineMathExtension = new InlineMathExtension();

const markdownExt = markdownExtension;

export const extensions = [
  boldExtension,
  italicExtension,
  underlineExtension,
  strikethroughExtension,
  codeFormatExtension,
  inlineMathExtension,
  linkExtension.configure({
    linkSelectedTextOnPaste: true,
    autoLinkText: true,
    autoLinkUrls: true,
  }),
  horizontalRuleExtension,
  new TableExtension().configure({
    enableContextMenu: false,
    markdownExtension: markdownExt,
  }),
  listExtension,
  historyExtension,
  imageExtension,
  blockFormatExtension,
  htmlExtension,
  markdownExt,
  codeExtension,
  new HTMLEmbedExtension().configure({
    markdownExtension: markdownExt,
    defaultPreview: true,
    containerRenderer: ({ children }: any) => <>{children}</>,
    editorRenderer: ({ html, onSave }: any) => {
      const textRef = useRef<HTMLTextAreaElement>(null);
      return (
        <div className="lexkit-html-embed-editor-box p-4 flex flex-col gap-3 font-sans">
          <div className="lexkit-embed-header flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <span className="lexkit-embed-title text-xs font-mono font-bold tracking-wider uppercase">
                HTML / CSS Embed Code Editor
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (textRef.current) {
                    onSave(textRef.current.value);
                  } else {
                    onSave();
                  }
                }}
                className="flex items-center gap-2 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md transition-all active:scale-95 cursor-pointer"
              >
                <Eye size={14} /> Preview Render
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const container = (e.currentTarget as HTMLElement).closest(".html-embed-container") || (e.currentTarget as HTMLElement).closest('[data-lexical-html-embed="true"]') || (e.currentTarget as HTMLElement).closest(".lexkit-html-embed-editor-box");
                  if (container) {
                    const event = new CustomEvent("lexkit-delete-html-embed", { bubbles: true, detail: container });
                    window.dispatchEvent(event);
                  }
                }}
                className="flex items-center justify-center w-8 h-8 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 shadow-sm transition-all active:scale-90 cursor-pointer"
                title="Hapus Blok HTML"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
          <textarea
            ref={textRef}
            defaultValue={html}
            placeholder="Tulis kode HTML/CSS di sini (contoh: <div class='badge'>Hello World</div>)..."
            className="lexkit-embed-textarea w-full min-h-[160px] p-3.5 font-mono text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-y leading-relaxed"
          />
        </div>
      );
    },
    previewRenderer: ({ html, onToggleEdit }: any) => (
      <div
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Backspace" || e.key === "Delete") {
            e.preventDefault();
            e.stopPropagation();
            const container = (e.currentTarget as HTMLElement).closest(".html-embed-container") || (e.currentTarget as HTMLElement).closest('[data-lexical-html-embed="true"]') || e.currentTarget;
            if (container) {
              const event = new CustomEvent("lexkit-delete-html-embed", { bubbles: true, detail: container });
              window.dispatchEvent(event);
            }
          }
        }}
        className="lexkit-html-embed-preview-box relative group p-4 min-h-[80px] focus:outline-none focus:ring-2 focus:ring-blue-500/50 rounded-2xl transition-all cursor-pointer"
      >
        <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 opacity-90 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={onToggleEdit}
            className="lexkit-embed-preview-btn flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-lg transition-all active:scale-95 cursor-pointer"
          >
            <Code2 size={14} /> Edit Kode HTML
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const container = (e.currentTarget as HTMLElement).closest(".html-embed-container") || (e.currentTarget as HTMLElement).closest('[data-lexical-html-embed="true"]') || (e.currentTarget as HTMLElement).closest(".lexkit-html-embed-preview-box");
              if (container) {
                const event = new CustomEvent("lexkit-delete-html-embed", { bubbles: true, detail: container });
                window.dispatchEvent(event);
              }
            }}
            className="flex items-center justify-center w-8 h-8 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 shadow-sm transition-all active:scale-90 cursor-pointer"
            title="Hapus Blok HTML / Rumus"
          >
            <Trash2 size={14} />
          </button>
        </div>
        <div className="lexkit-html-preview-content pt-2" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    ),
  }),
  floatingToolbarExtension,
  commandPaletteExtension,
  new DraggableBlockExtension().configure({
    offsetLeft: -42,
    showMoveButtons: true,
  }),
] as const;

const { Provider, useEditor } = createEditorSystem<typeof extensions>();

type EditorCommands = BaseCommands & ExtractCommands<typeof extensions>;
type EditorStateQueries = ExtractStateQueries<typeof extensions>;

type EditorMode = "visual" | "html" | "markdown";

interface TableConfig {
  rows?: number;
  columns?: number;
  includeHeaders?: boolean;
}

interface DefaultTemplateProps {
  value: string;
  onChange: (html: string) => void;
  className?: string;
  placeholder?: string;
}

// Floating Toolbar Renderer
function FloatingToolbarRenderer() {
  const { commands, activeStates, extensions, lexical: editor } = useEditor();
  const [isVisible, setIsVisible] = useState(false);
  const [selectionRect, setSelectionRect] = useState<{ x: number; y: number } | null>(null);
  const [isImageSelected, setIsImageSelected] = useState(false);
  const [imageAlignment, setImageAlignment] = useState<"left" | "center" | "right" | "none">("none");

  const floatingExt = extensions.find((ext) => ext.name === "floatingToolbar") as any;

  useEffect(() => {
    if (!floatingExt || !editor) return;
    const checkState = () => {
      const visible = floatingExt.getIsVisible?.() || false;
      const rect = floatingExt.getSelectionRect?.() || null;

      let selectedImg = false;
      let currentAlign: "left" | "center" | "right" | "none" = "none";

      // 1. Check Lexical Node Selection
      editor.getEditorState().read(() => {
        const selection = $getSelection();
        if ($isNodeSelection(selection)) {
          const nodes = selection.getNodes();
          if (nodes.length === 1 && (nodes[0].getType() === "image" || (nodes[0] as any).__src !== undefined)) {
            selectedImg = true;
            const align = (nodes[0] as any).__alignment || "none";
            if (align === "left" || align === "center" || align === "right") {
              currentAlign = align;
            }
          }
        }
      });

      // 2. Check DOM fallback
      if (!selectedImg) {
        const domSelectedImg = document.querySelector(
          ".lexical-image.selected, .lexical-image-container.selected, figure.selected, img.selected"
        ) as HTMLElement | null;
        if (domSelectedImg) {
          selectedImg = true;
          if (domSelectedImg.classList.contains("align-left")) currentAlign = "left";
          else if (domSelectedImg.classList.contains("align-center")) currentAlign = "center";
          else if (domSelectedImg.classList.contains("align-right")) currentAlign = "right";
        }
      }

      setIsImageSelected(selectedImg);
      setImageAlignment(currentAlign);

      if (selectedImg) {
        setIsVisible(true);
        // Calculate image popover position
        const domImg = document.querySelector(
          ".lexical-image.selected, .lexical-image-container.selected, figure.selected, img.selected"
        ) as HTMLElement | null;
        if (domImg) {
          const bRect = domImg.getBoundingClientRect();
          setSelectionRect({
            x: bRect.left + bRect.width / 2 - 80,
            y: bRect.bottom + window.scrollY + 10,
          });
        } else if (rect) {
          setSelectionRect(rect);
        }
      } else {
        setIsVisible(visible);
        setSelectionRect(rect);
      }
    };

    const interval = setInterval(checkState, 120);
    return () => clearInterval(interval);
  }, [floatingExt, editor]);

  if (!isVisible || !selectionRect) return null;

  // Handle image per-node alignment change
  const handleSetImageAlignment = (newAlign: "left" | "center" | "right") => {
    if (!editor) return;
    editor.update(() => {
      const selection = $getSelection();
      if ($isNodeSelection(selection)) {
        const nodes = selection.getNodes();
        for (const node of nodes) {
          if (node.getType() === "image" || (node as any).setAlignment) {
            (node as any).setAlignment?.(newAlign);
          }
        }
      }
    });
    setImageAlignment(newAlign);
  };

  // Handle image caption change
  const handleSetImageCaption = () => {
    if (!editor) return;
    const currentCaption = prompt("Enter Image Caption / Keterangan Gambar:");
    if (currentCaption === null) return;

    editor.update(() => {
      const selection = $getSelection();
      if ($isNodeSelection(selection)) {
        const nodes = selection.getNodes();
        for (const node of nodes) {
          if (node.getType() === "image" || (node as any).setCaption) {
            (node as any).setCaption?.(currentCaption);
          }
        }
      }
    });
  };

  // Image Toolbar (Align Left, Center, Right & Caption "T")
  if (isImageSelected) {
    return createPortal(
      <div
        className="lexkit-floating-toolbar-popover animate-in fade-in zoom-in-95 duration-150"
        style={{
          position: "absolute",
          top: Math.max(10, selectionRect.y),
          left: Math.max(10, selectionRect.x),
          zIndex: 99999,
        }}
      >
        <div className="flex items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-2xl shadow-2xl">
          <button
            type="button"
            onClick={() => handleSetImageAlignment("left")}
            className={`p-2 rounded-xl transition-all ${imageAlignment === "left"
              ? "bg-slate-800 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100"
              }`}
            title="Align Left"
          >
            <AlignLeft size={16} />
          </button>

          <button
            type="button"
            onClick={() => handleSetImageAlignment("center")}
            className={`p-2 rounded-xl transition-all ${imageAlignment === "center"
              ? "bg-slate-800 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100"
              }`}
            title="Align Center"
          >
            <AlignCenter size={16} />
          </button>

          <button
            type="button"
            onClick={() => handleSetImageAlignment("right")}
            className={`p-2 rounded-xl transition-all ${imageAlignment === "right"
              ? "bg-slate-800 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100"
              }`}
            title="Align Right"
          >
            <AlignRight size={16} />
          </button>

          <span className="h-5 w-px bg-slate-200 mx-0.5" />

          <button
            type="button"
            onClick={handleSetImageCaption}
            className="px-3 py-1 rounded-xl text-base font-serif font-bold text-slate-700 hover:bg-slate-100 transition-all"
            title="Image Caption (Keterangan Gambar)"
          >
            T
          </button>
        </div>
      </div>,
      document.body
    );
  }

  // Text Selection Floating Toolbar
  return createPortal(
    <div
      className="lexkit-floating-toolbar-popover animate-in fade-in zoom-in-95 duration-150"
      style={{
        position: "absolute",
        top: Math.max(10, selectionRect.y - 85),
        left: Math.max(10, selectionRect.x),
        zIndex: 99999,
      }}
    >
      <div className="flex flex-col gap-1 p-2 bg-white border border-slate-200 rounded-xl shadow-xl max-w-[360px]">
        {/* Row 1 */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => commands.toggleBold()}
            className={`px-2 py-1 rounded text-xs font-bold ${activeStates.bold ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            B
          </button>
          <button
            onClick={() => commands.toggleItalic()}
            className={`px-2 py-1 rounded text-xs font-bold italic ${activeStates.italic ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            I
          </button>
          <button
            onClick={() => commands.toggleUnderline()}
            className={`px-2 py-1 rounded text-xs font-bold underline ${activeStates.underline ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            U
          </button>
          <button
            onClick={() => commands.toggleStrikethrough()}
            className={`px-2 py-1 rounded text-xs font-bold line-through ${activeStates.strikethrough ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            S
          </button>
          <span className="h-4 w-px bg-slate-200 mx-0.5" />
          <button
            onClick={() => commands.toggleCode()}
            className={`px-1.5 py-1 rounded text-xs font-bold ${activeStates.code ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            &lt;&gt;
          </button>
          <button
            onClick={() => (activeStates.isLink ? commands.removeLink() : commands.insertLink())}
            className={`px-1.5 py-1 rounded text-xs font-bold ${activeStates.isLink ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            <LinkIcon size={13} />
          </button>
          <span className="h-4 w-px bg-slate-200 mx-0.5" />
          <button
            onClick={() => commands.toggleParagraph()}
            className={`px-2 py-1 rounded text-xs font-bold ${!activeStates.isH1 && !activeStates.isH2 && !activeStates.isH3 ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            P
          </button>
          <button
            onClick={() => commands.toggleHeading("h1")}
            className={`px-1.5 py-1 rounded text-xs font-bold ${activeStates.isH1 ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            H1
          </button>
          <button
            onClick={() => commands.toggleHeading("h2")}
            className={`px-1.5 py-1 rounded text-xs font-bold ${activeStates.isH2 ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            H2
          </button>
        </div>

        {/* Row 2 */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => commands.toggleHeading("h3")}
            className={`px-1.5 py-1 rounded text-xs font-bold ${activeStates.isH3 ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            H3
          </button>
          <button
            onClick={() => commands.toggleHeading("h4")}
            className={`px-1.5 py-1 rounded text-xs font-bold ${activeStates.isH4 ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            H4
          </button>
          <button
            onClick={() => commands.toggleHeading("h5")}
            className={`px-1.5 py-1 rounded text-xs font-bold ${activeStates.isH5 ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            H5
          </button>
          <button
            onClick={() => commands.toggleHeading("h6")}
            className={`px-1.5 py-1 rounded text-xs font-bold ${activeStates.isH6 ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            H6
          </button>
          <button
            onClick={() => commands.toggleQuote()}
            className={`px-1.5 py-1 rounded text-xs font-bold ${activeStates.isQuote ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            ”
          </button>
          <button
            onClick={() => commands.toggleCodeBlock()}
            className={`px-1.5 py-1 rounded text-xs font-bold ${activeStates.isInCodeBlock ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            &gt;_
          </button>
          <span className="h-4 w-px bg-slate-200 mx-0.5" />
          <button
            onClick={() => commands.toggleUnorderedList()}
            className={`px-1.5 py-1 rounded text-xs font-bold ${activeStates.unorderedList ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
            title="Bullet List"
          >
            <List size={13} />
          </button>
          <button
            onClick={() => commands.toggleOrderedList()}
            className={`px-1.5 py-1 rounded text-xs font-bold ${activeStates.orderedList ? "bg-slate-800 text-white" : "hover:bg-slate-100 text-slate-700"}`}
            title="Numbered List"
          >
            <ListOrdered size={13} />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

// Toolbar Component
function Toolbar({
  commands,
  activeStates,
  onCommandPaletteOpen,
  onSync,
  isDark,
  toggleTheme,
}: {
  commands: EditorCommands;
  activeStates: EditorStateQueries;
  onCommandPaletteOpen: () => void;
  onSync: () => void;
  isDark: boolean;
  toggleTheme: () => void;
}) {
  const { lexical: editor } = useEditor();
  const [showImageDropdown, setShowImageDropdown] = useState(false);
  const [showTableDialog, setShowTableDialog] = useState(false);
  const [showMathDialog, setShowMathDialog] = useState(false);
  const [mathLatex, setMathLatex] = useState("E = mc^2");
  const [mathDisplayMode, setMathDisplayMode] = useState(true);
  const [mathCategory, setMathCategory] = useState<"all" | "math" | "physics" | "chemistry" | "symbols">("all");
  const [tableConfig, setTableConfig] = useState<TableConfig>({
    rows: 3,
    columns: 3,
    includeHeaders: false,
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const blockFormatOptions = [
    { value: "p", label: "Paragraph" },
    { value: "h1", label: "Heading 1" },
    { value: "h2", label: "Heading 2" },
    { value: "h3", label: "Heading 3" },
    { value: "h4", label: "Heading 4" },
    { value: "h5", label: "Heading 5" },
    { value: "h6", label: "Heading 6" },
    { value: "quote", label: "Quote Block" },
  ];

  const currentBlockFormat =
    activeStates.isH1 ? "h1" :
      activeStates.isH2 ? "h2" :
        activeStates.isH3 ? "h3" :
          activeStates.isH4 ? "h4" :
            activeStates.isH5 ? "h5" :
              activeStates.isH6 ? "h6" :
                activeStates.isQuote ? "quote" : "p";

  const handleBlockFormatChange = (value: string) => {
    if (value === "p") commands.toggleParagraph();
    else if (value.startsWith("h")) commands.toggleHeading(value as any);
    else if (value === "quote") commands.toggleQuote();
    setTimeout(onSync, 50);
  };

  const handleInsertLink = () => {
    if (activeStates.isLink) {
      commands.removeLink();
    } else {
      const url = prompt("Enter Link URL:", "https://");
      if (url) {
        commands.insertLink();
      }
    }
    setTimeout(onSync, 50);
  };

  const handleInsertImageFromUrl = () => {
    setShowImageDropdown(false);
    setTimeout(() => {
      const src = prompt("Enter Image URL:");
      if (src && src.trim() !== "") {
        const alt = prompt("Enter Alt Text (optional):") || "";
        try {
          commands.insertImage({ src: src.trim(), alt });
        } catch (e) {
          console.error("Image URL insertion failed:", e);
        }
        setTimeout(onSync, 100);
      }
    }, 100);
  };

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        if (dataUrl) {
          try {
            commands.insertImage({ src: dataUrl, alt: file.name, file });
          } catch (err) {
            console.error("Image file insertion failed:", err);
          }
          setTimeout(onSync, 100);
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = "";
    setShowImageDropdown(false);
  };

  return (
    <>
      <div className="lexkit-toolbar">
        {/* Text Formatting Section */}
        <div className="lexkit-toolbar-section">
          <button
            type="button"
            onClick={() => {
              commands.toggleBold();
              setTimeout(onSync, 50);
            }}
            className={`lexkit-toolbar-button ${activeStates.bold ? "active" : ""}`}
            title="Bold (Ctrl+B)"
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            onClick={() => {
              commands.toggleItalic();
              setTimeout(onSync, 50);
            }}
            className={`lexkit-toolbar-button ${activeStates.italic ? "active" : ""}`}
            title="Italic (Ctrl+I)"
          >
            <Italic size={14} />
          </button>
          <button
            type="button"
            onClick={() => {
              commands.toggleUnderline();
              setTimeout(onSync, 50);
            }}
            className={`lexkit-toolbar-button ${activeStates.underline ? "active" : ""}`}
            title="Underline (Ctrl+U)"
          >
            <Underline size={14} />
          </button>
          <button
            type="button"
            onClick={() => {
              commands.toggleStrikethrough();
              setTimeout(onSync, 50);
            }}
            className={`lexkit-toolbar-button ${activeStates.strikethrough ? "active" : ""}`}
            title="Strikethrough"
          >
            <Strikethrough size={14} />
          </button>
          <button
            type="button"
            onClick={() => {
              commands.toggleCode();
              setTimeout(onSync, 50);
            }}
            className={`lexkit-toolbar-button ${activeStates.code ? "active" : ""}`}
            title="Inline Code"
          >
            <Code size={14} />
          </button>
          <button
            type="button"
            onClick={handleInsertLink}
            className={`lexkit-toolbar-button ${activeStates.isLink ? "active" : ""}`}
            title={activeStates.isLink ? "Remove Link" : "Insert Link"}
          >
            {activeStates.isLink ? <Unlink size={14} /> : <LinkIcon size={14} />}
          </button>
        </div>

        <span className="lexkit-toolbar-divider" />

        {/* Block Format Section */}
        <div className="lexkit-toolbar-section">
          <Select value={currentBlockFormat} onValueChange={handleBlockFormatChange} options={blockFormatOptions} />
          <button
            type="button"
            onClick={() => {
              commands.toggleCodeBlock();
              setTimeout(onSync, 50);
            }}
            className={`lexkit-toolbar-button ${activeStates.isInCodeBlock ? "active" : ""}`}
            title="Code Block (>_)"
          >
            <Terminal size={14} />
          </button>
        </div>

        <span className="lexkit-toolbar-divider" />

        {/* Lists Section */}
        <div className="lexkit-toolbar-section">
          <button
            type="button"
            onClick={() => {
              commands.toggleUnorderedList();
              setTimeout(onSync, 50);
            }}
            className={`lexkit-toolbar-button ${activeStates.unorderedList ? "active" : ""}`}
            title="Bullet List"
          >
            <List size={14} />
          </button>
          <button
            type="button"
            onClick={() => {
              commands.toggleOrderedList();
              setTimeout(onSync, 50);
            }}
            className={`lexkit-toolbar-button ${activeStates.orderedList ? "active" : ""}`}
            title="Numbered List"
          >
            <ListOrdered size={14} />
          </button>
        </div>

        <span className="lexkit-toolbar-divider" />

        {/* Horizontal Rule Section */}
        <div className="lexkit-toolbar-section">
          <button
            type="button"
            onClick={() => {
              commands.insertHorizontalRule();
              setTimeout(onSync, 50);
            }}
            className="lexkit-toolbar-button"
            title="Insert Horizontal Rule Divider"
          >
            <Minus size={14} />
          </button>
        </div>

        <span className="lexkit-toolbar-divider" />

        {/* Table Section */}
        <div className="lexkit-toolbar-section">
          <button
            type="button"
            onClick={() => setShowTableDialog(true)}
            className="lexkit-toolbar-button"
            title="Insert Table Grid"
          >
            <TableIcon size={14} />
          </button>
        </div>

        <span className="lexkit-toolbar-divider" />

        {/* Image Section */}
        <div className="lexkit-toolbar-section">
          <Dropdown
            trigger={
              <button
                type="button"
                className={`lexkit-toolbar-button ${(activeStates as any).imageSelected ? "active" : ""}`}
                title="Insert Image"
              >
                <ImageIcon size={14} />
              </button>
            }
            isOpen={showImageDropdown}
            onOpenChange={setShowImageDropdown}
          >
            <button type="button" className="lexkit-dropdown-item" onClick={handleInsertImageFromUrl}>
              <LinkIcon size={14} /> From URL
            </button>
            <button
              type="button"
              className="lexkit-dropdown-item"
              onClick={() => {
                setShowImageDropdown(false);
                setTimeout(() => fileInputRef.current?.click(), 100);
              }}
            >
              <Upload size={14} /> Upload File
            </button>
          </Dropdown>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageFileUpload}
            className="hidden"
          />
        </div>

        <span className="lexkit-toolbar-divider" />

        {/* HTML Embed Section */}
        <div className="lexkit-toolbar-section">
          <button
            type="button"
            onClick={() => {
              commands.insertHTMLEmbed();
              setTimeout(onSync, 50);
            }}
            className={`lexkit-toolbar-button ${activeStates.isHTMLEmbedSelected ? "active" : ""}`}
            title="Insert HTML Embed"
          >
            <FileCode size={14} />
          </button>
        </div>

        <span className="lexkit-toolbar-divider" />

        {/* Math & Physics Formula (KaTeX) Section */}
        <div className="lexkit-toolbar-section">
          <button
            type="button"
            onClick={() => setShowMathDialog(true)}
            className="lexkit-toolbar-button"
            title="Rumus Matematika & Fisika (KaTeX / LaTeX)"
          >
            <Sigma size={14} />
          </button>
        </div>

        <span className="lexkit-toolbar-divider" />

        {/* History & Palette Section */}
        <div className="lexkit-toolbar-section">
          <button
            type="button"
            onClick={() => {
              commands.undo();
              setTimeout(onSync, 50);
            }}
            className="lexkit-toolbar-button"
            title="Undo (Ctrl+Z)"
          >
            <Undo size={14} />
          </button>
          <button
            type="button"
            onClick={() => {
              commands.redo();
              setTimeout(onSync, 50);
            }}
            className="lexkit-toolbar-button"
            title="Redo (Ctrl+Y)"
          >
            <Redo size={14} />
          </button>
        </div>

        <span className="lexkit-toolbar-divider" />

        {/* Command Palette */}
        <div className="lexkit-toolbar-section">
          <button
            type="button"
            onClick={onCommandPaletteOpen}
            className="lexkit-toolbar-button"
            title="Command Palette (Ctrl+K)"
          >
            <Command size={14} />
          </button>
        </div>

        <span className="lexkit-toolbar-divider" />

        {/* Theme Switcher */}
        <div className="lexkit-toolbar-section">
          <button
            type="button"
            onClick={toggleTheme}
            className="lexkit-toolbar-button"
            title={isDark ? "Switch Light Mode" : "Switch Dark Mode"}
          >
            {isDark ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>
      </div>

      {/* Table Modal Dialog */}
      <Dialog isOpen={showTableDialog} onClose={() => setShowTableDialog(false)} title="Insert Table">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 text-xs font-bold text-slate-700">
            <label htmlFor="table-rows">Rows:</label>
            <input
              id="table-rows"
              type="number"
              min="1"
              max="20"
              value={tableConfig.rows}
              onChange={(e) => setTableConfig((prev) => ({ ...prev, rows: parseInt(e.target.value) || 1 }))}
              className="w-20 px-3 py-1.5 border border-slate-200 rounded-lg outline-none font-semibold text-center"
            />
          </div>
          <div className="flex items-center justify-between gap-3 text-xs font-bold text-slate-700">
            <label htmlFor="table-columns">Columns:</label>
            <input
              id="table-columns"
              type="number"
              min="1"
              max="20"
              value={tableConfig.columns}
              onChange={(e) => setTableConfig((prev) => ({ ...prev, columns: parseInt(e.target.value) || 1 }))}
              className="w-20 px-3 py-1.5 border border-slate-200 rounded-lg outline-none font-semibold text-center"
            />
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              id="table-headers"
              checked={tableConfig.includeHeaders || false}
              onChange={(e) => setTableConfig((prev) => ({ ...prev, includeHeaders: e.target.checked }))}
              className="rounded text-indigo-600 focus:ring-indigo-500"
            />
            <label htmlFor="table-headers">Include Headers Row</label>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              onClick={() => setShowTableDialog(false)}
              className="px-3 py-1.5 text-xs font-bold text-slate-500 hover:text-slate-700 rounded-lg"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                commands.insertTable(tableConfig);
                setShowTableDialog(false);
                setTimeout(onSync, 50);
              }}
              className="px-4 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs"
            >
              Insert Table
            </button>
          </div>
        </div>
      </Dialog>

      {/* Math & Physics Formula (KaTeX) Dialog */}
      <Dialog
        isOpen={showMathDialog}
        onClose={() => setShowMathDialog(false)}
        title="Sisipkan Rumus"
        className="max-w-2xl"
      >
        <div className="space-y-4 font-sans text-xs">
          {/* Prominent Live Render Preview Box on TOP */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-slate-700 tracking-wider uppercase text-[11px] flex items-center gap-1.5">
                <Sigma className="w-3.5 h-3.5 text-blue-600" />
                Pratinjau Hasil Rumus:
              </span>
              <span className="inline-flex items-center gap-1.5 text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-2.5 py-0.5 rounded-full font-black">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                LIVE RENDER
              </span>
            </div>
            <div
              className="p-6 bg-gradient-to-b from-slate-50 via-white to-blue-50/20 border-2 border-slate-200/90 rounded-2xl min-h-[95px] flex items-center justify-center text-slate-900 overflow-x-auto shadow-sm relative group custom-scrollbar text-base sm:text-lg"
              dangerouslySetInnerHTML={{
                __html: (() => {
                  try {
                    return katex.renderToString(mathLatex || "E = mc^2", {
                      displayMode: mathDisplayMode,
                      throwOnError: false,
                    });
                  } catch (e: any) {
                    return `<span class="text-rose-500 font-sans text-xs font-bold">Format formula tidak valid: ${e?.message || ""}</span>`;
                  }
                })(),
              }}
            />
          </div>

          {/* Segmented Display Mode Switcher */}
          <div className="space-y-1.5">
            <label className="block font-bold text-slate-700 text-[11px] uppercase tracking-wider">
              Tipe Tampilan Rumus:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-1 bg-slate-100/90 border border-slate-200/80 rounded-xl">
              <button
                type="button"
                onClick={() => setMathDisplayMode(true)}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center ${
                  mathDisplayMode
                    ? "bg-white text-blue-700 shadow-sm border border-slate-200/60"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Blok Rumus
              </button>
              <button
                type="button"
                onClick={() => setMathDisplayMode(false)}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center ${
                  !mathDisplayMode
                    ? "bg-white text-blue-700 shadow-sm border border-slate-200/60"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Inline
              </button>
            </div>
          </div>

          {/* Categorized Presets */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-slate-700 uppercase tracking-wider text-[11px]">
                Template Rumus:
              </span>
              {/* Category Pills */}
              <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200/60 text-[10px] font-bold">
                {[
                  { id: "all", label: "Semua" },
                  { id: "math", label: "Matematika" },
                  { id: "physics", label: "Fisika" },
                  { id: "chemistry", label: "Kimia" },
                  { id: "symbols", label: "Simbol" },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setMathCategory(cat.id as any)}
                    className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                      mathCategory === cat.id
                        ? "bg-white text-blue-700 shadow-2xs font-extrabold"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Presets List */}
            <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto p-2 bg-slate-50/80 border border-slate-200/90 rounded-xl custom-scrollbar">
              {[
                // Matematika
                { cat: "math", label: "Pecahan (a/b)", latex: "\\frac{a}{b}" },
                { cat: "math", label: "Rumus ABC", latex: "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}" },
                { cat: "math", label: "Akar Kuadrat (√x)", latex: "\\sqrt{x}" },
                { cat: "math", label: "Akar Pangkat n", latex: "\\sqrt[n]{x^2 + y^2}" },
                { cat: "math", label: "Pangkat / Eksponen", latex: "a^m \\cdot a^n = a^{m+n}" },
                { cat: "math", label: "Logaritma", latex: "\\log_b(a) = \\frac{\\ln a}{\\ln b}" },
                { cat: "math", label: "Trigonometri (Sin/Cos)", latex: "\\sin^2\\theta + \\cos^2\\theta = 1" },
                { cat: "math", label: "Aturan Sinus", latex: "\\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C}" },
                { cat: "math", label: "Integral Tak Tentu", latex: "\\int f(x) \\, dx = F(x) + C" },
                { cat: "math", label: "Integral Tentu", latex: "\\int_{a}^{b} f(x) \\, dx" },
                { cat: "math", label: "Turunan / Differensial", latex: "\\frac{df}{dx} = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}" },
                { cat: "math", label: "Limit Fungsi", latex: "\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1" },
                { cat: "math", label: "Sigma Deret (∑)", latex: "\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}" },
                { cat: "math", label: "Perkalian Pi (∏)", latex: "\\prod_{i=1}^{n} x_i" },
                { cat: "math", label: "Matriks 2x2", latex: "\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}" },
                { cat: "math", label: "Determinan Matriks", latex: "\\det(A) = ad - bc" },
                { cat: "math", label: "Vektor Posisi", latex: "\\vec{r} = x\\hat{i} + y\\hat{j} + z\\hat{k}" },
                { cat: "math", label: "Kombinasi (nCr)", latex: "\\binom{n}{r} = \\frac{n!}{r!(n-r)!}" },
                { cat: "math", label: "Rata-rata (Mean)", latex: "\\bar{x} = \\frac{1}{n} \\sum_{i=1}^{n} x_i" },

                // Fisika
                { cat: "physics", label: "Relativitas (E=mc²)", latex: "E = mc^2" },
                { cat: "physics", label: "Hukum Newton II", latex: "\\Sigma F = m \\cdot a" },
                { cat: "physics", label: "Gravitasi Newton", latex: "F = G \\frac{m_1 m_2}{r^2}" },
                { cat: "physics", label: "Energi Kinetik (Ek)", latex: "E_k = \\frac{1}{2} m v^2" },
                { cat: "physics", label: "Energi Potensial (Ep)", latex: "E_p = m \\cdot g \\cdot h" },
                { cat: "physics", label: "Usaha & Energi (W)", latex: "W = F \\cdot s \\cdot \\cos\\theta" },
                { cat: "physics", label: "Momentum (p=mv)", latex: "p = m \\cdot v, \\quad I = \\Delta p" },
                { cat: "physics", label: "Hukum Ohm (V=IR)", latex: "V = I \\cdot R" },
                { cat: "physics", label: "Daya Listrik (P=VI)", latex: "P = V \\cdot I = I^2 R" },
                { cat: "physics", label: "Hukum Coulomb", latex: "F = k \\frac{|q_1 q_2|}{r^2}" },
                { cat: "physics", label: "Kapasitor (Q=CV)", latex: "Q = C \\cdot V" },
                { cat: "physics", label: "Gaya Lorentz", latex: "F = q(E + v \\times B)" },
                { cat: "physics", label: "Kecepatan Gelombang", latex: "v = \\lambda \\cdot f" },
                { cat: "physics", label: "Efek Doppler", latex: "f_p = \\left(\\frac{v \\pm v_p}{v \\mp v_s}\\right) f_s" },
                { cat: "physics", label: "Hukum Snellius", latex: "n_1 \\sin\\theta_1 = n_2 \\sin\\theta_2" },
                { cat: "physics", label: "Gas Ideal (PV=nRT)", latex: "P \\cdot V = n \\cdot R \\cdot T" },
                { cat: "physics", label: "Termodinamika (ΔU)", latex: "\\Delta U = Q - W" },
                { cat: "physics", label: "Energi Foton Planck", latex: "E = h \\cdot f = \\frac{h \\cdot c}{\\lambda}" },

                // Kimia
                { cat: "chemistry", label: "Jumlah Mol (n=m/Mr)", latex: "n = \\frac{m}{M_r}" },
                { cat: "chemistry", label: "Molaritas (M=n/V)", latex: "M = \\frac{n}{V}" },
                { cat: "chemistry", label: "Derajat Keasaman (pH)", latex: "\\text{pH} = -\\log[\\text{H}^+]" },
                { cat: "chemistry", label: "Persamaan Laju Reaksi", latex: "v = k [\\text{A}]^m [\\text{B}]^n" },
                { cat: "chemistry", label: "Tetapan Kesetimbangan (Kc)", latex: "K_c = \\frac{[\\text{C}]^c [\\text{D}]^d}{[\\text{A}]^a [\\text{B}]^b}" },
                { cat: "chemistry", label: "Persamaan Reaksi Air", latex: "2\\text{H}_2 + \\text{O}_2 \\rightarrow 2\\text{H}_2\\text{O}" },
                { cat: "chemistry", label: "Persamaan Nernst", latex: "E = E^\\circ - \\frac{RT}{nF} \\ln Q" },

                // Simbol
                { cat: "symbols", label: "Pi (π)", latex: "\\pi \\approx 3.14159" },
                { cat: "symbols", label: "Theta (θ)", latex: "\\theta = 45^\\circ" },
                { cat: "symbols", label: "Lambda (λ)", latex: "\\lambda = 500 \\text{ nm}" },
                { cat: "symbols", label: "Delta (Δ)", latex: "\\Delta x = x_2 - x_1" },
                { cat: "symbols", label: "Omega (Ω & ω)", latex: "\\Omega, \\quad \\omega = 2\\pi f" },
                { cat: "symbols", label: "Alpha (α) & Beta (β)", latex: "\\alpha, \\beta, \\gamma" },
                { cat: "symbols", label: "Epsilon (ε) & Mu (μ)", latex: "\\varepsilon_0, \\quad \\mu_0" },
                { cat: "symbols", label: "Himpunan (ℝ, ℕ, ℤ)", latex: "x \\in \\mathbb{R}, \\quad n \\in \\mathbb{N}" },
                { cat: "symbols", label: "Infinity (∞) & ±", latex: "x \\to \\infty, \\quad \\pm 0.05" },
                { cat: "symbols", label: "Implikasi (⟹, ⟺)", latex: "P \\implies Q, \\quad P \\iff Q" },
                { cat: "symbols", label: "Pertidaksamaan (≤, ≥, ≠)", latex: "a \\le b, \\quad c \\ge d, \\quad x \\ne 0" },
              ]
                .filter((preset) => mathCategory === "all" || preset.cat === mathCategory)
                .map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setMathLatex(preset.latex)}
                    className="px-2.5 py-1.5 bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-400 border border-slate-200/90 text-slate-700 font-bold rounded-xl text-[11px] transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 flex items-center gap-1.5"
                  >
                    <span>{preset.label}</span>
                  </button>
                ))}
            </div>
          </div>

          {/* LaTeX Input & Quick Symbols */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block font-extrabold text-slate-700 text-[11px] uppercase tracking-wider">
                Kode Persamaan LaTeX:
              </label>
              <div className="flex items-center gap-1 text-[10px]">
                {[
                  { label: "+ Pecahan", code: "\\frac{a}{b}" },
                  { label: "+ Akar", code: "\\sqrt{x}" },
                  { label: "+ Pangkat", code: "x^{2}" },
                  { label: "+ Subskrip", code: "x_{1}" },
                  { label: "+ Integral", code: "\\int f(x) \\, dx" },
                ].map((quick) => (
                  <button
                    key={quick.label}
                    type="button"
                    onClick={() => setMathLatex((prev) => (prev ? `${prev} ${quick.code}` : quick.code))}
                    className="px-1.5 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-md transition-colors cursor-pointer"
                  >
                    {quick.label}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              value={mathLatex}
              onChange={(e) => setMathLatex(e.target.value)}
              placeholder="Tulis kode rumus LaTeX di sini (contoh: E = mc^2 atau \frac{a}{b})..."
              rows={3}
              className="w-full bg-slate-50/70 focus:bg-white border-2 border-slate-200/90 focus:border-blue-600 rounded-xl p-3 font-mono text-xs text-slate-900 focus:outline-none focus:ring-4 focus:ring-blue-500/15 resize-y font-medium transition-all"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setMathLatex("")}
              className="text-[11px] text-slate-400 hover:text-slate-600 font-bold hover:underline cursor-pointer"
            >
              Reset Rumus
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMathDialog(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl cursor-pointer transition-all"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    const rendered = katex.renderToString(mathLatex || "E = mc^2", {
                      displayMode: mathDisplayMode,
                      throwOnError: false,
                    });

                    if (mathDisplayMode) {
                      // Standalone Block Equation Card
                      const wrapper = `<div class="katex-math-equation text-center py-2 px-3 select-none flex items-center justify-center min-h-[48px]" data-latex="${encodeURIComponent(mathLatex)}">${rendered}</div>`;
                      commands.insertHTMLEmbed(wrapper);
                    } else {
                      // True Inline Equation inserted directly into active sentence/paragraph
                      editor?.update(() => {
                        const node = new InlineMathNode(mathLatex || "E = mc^2");
                        const selection = $getSelection();
                        if ($isRangeSelection(selection)) {
                          selection.insertNodes([node]);
                        } else {
                          $insertNodes([node]);
                        }
                      });
                    }

                    setShowMathDialog(false);
                    setTimeout(onSync, 50);
                  } catch (err) {
                    console.error("Gagal menyisipkan rumus:", err);
                  }
                }}
                className="px-5 py-2 text-xs font-extrabold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 hover:from-blue-700 hover:to-indigo-700 rounded-xl shadow-md shadow-blue-500/25 active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Plus size={14} />
                Sisipkan
              </button>
            </div>
          </div>
        </div>
      </Dialog>
    </>
  );
}

// Mode Tabs
function ModeTabs({ mode, onModeChange }: { mode: EditorMode; onModeChange: (mode: EditorMode) => void }) {
  return (
    <div className="lexkit-mode-tabs">
      <button
        type="button"
        className={`lexkit-mode-tab ${mode === "visual" ? "active" : ""}`}
        onClick={() => onModeChange("visual")}
      >
        Visual
      </button>
      <button
        type="button"
        className={`lexkit-mode-tab ${mode === "html" ? "active" : ""}`}
        onClick={() => onModeChange("html")}
      >
        HTML
      </button>
      <button
        type="button"
        className={`lexkit-mode-tab ${mode === "markdown" ? "active" : ""}`}
        onClick={() => onModeChange("markdown")}
      >
        Markdown
      </button>
    </div>
  );
}

// Editor Content Component
function EditorContent({
  initialValue,
  onChange,
  isDark,
  toggleTheme,
  placeholder,
}: {
  initialValue: string;
  onChange: (html: string) => void;
  isDark: boolean;
  toggleTheme: () => void;
  placeholder?: string;
}) {
  const { commands, activeStates, lexical: editor } = useEditor();
  const [mode, setMode] = useState<EditorMode>("visual");
  const [htmlContent, setHtmlContent] = useState(initialValue || "");
  const [markdownContent, setMarkdownContent] = useState("");
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [tableContextMenu, setTableContextMenu] = useState<{ x: number; y: number; target: HTMLElement } | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const initializedRef = useRef(false);

  // Auto-hide floating draggable block handle when typing with keyboard
  useEffect(() => {
    if (isTyping) {
      document.body.classList.add("lexkit-is-typing");
    } else {
      document.body.classList.remove("lexkit-is-typing");
    }
    return () => {
      document.body.classList.remove("lexkit-is-typing");
    };
  }, [isTyping]);

  // Dynamic draggable offset: 30px for HTML embed cards, standard -23px for normal text lines
  useEffect(() => {
    const handleCheckElement = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target) return;
      const isEmbed = !!target.closest?.('.html-embed-container, [data-lexical-html-embed="true"], .lexkit-html-embed-preview-box, .lexkit-html-embed-editor-box');
      if (isEmbed) {
        document.body.classList.add("lexkit-draggable-html-embed");
      } else {
        const isNearHandle = !!target.closest?.('.lexkit-draggable-button-stack');
        if (!isNearHandle) {
          document.body.classList.remove("lexkit-draggable-html-embed");
        }
      }
    };
    document.addEventListener("mousemove", handleCheckElement, { passive: true });
    return () => {
      document.removeEventListener("mousemove", handleCheckElement);
      document.body.classList.remove("lexkit-draggable-html-embed");
    };
  }, []);

  // Handle delete custom event from HTML Embed block delete button
  useEffect(() => {
    if (!editor) return;
    const handleDeleteEmbed = (e: any) => {
      const domElem = e.detail || e.target;
      if (domElem) {
        editor.update(() => {
          const node = $getNearestNodeFromDOMNode(domElem);
          if (node) {
            node.remove();
          }
        });
        setTimeout(syncHtml, 50);
      }
    };
    window.addEventListener("lexkit-delete-html-embed", handleDeleteEmbed as any);

    // Register Backspace & Delete command listeners for deleting adjacent embed blocks
    const unregisterBackspace = editor.registerCommand(
      KEY_BACKSPACE_COMMAND,
      () => {
        const selection = $getSelection();
        if ($isRangeSelection(selection) && selection.isCollapsed()) {
          const anchor = selection.anchor;
          if (anchor.offset === 0) {
            const anchorNode = anchor.getNode();
            const prevSibling = anchorNode.getPreviousSibling();
            if (prevSibling && (prevSibling.getType() === "html-embed" || typeof (prevSibling as any).getPayload === "function")) {
              prevSibling.remove();
              setTimeout(syncHtml, 50);
              return true;
            }
          }
        }
        return false;
      },
      COMMAND_PRIORITY_LOW
    );

    const unregisterDelete = editor.registerCommand(
      KEY_DELETE_COMMAND,
      () => {
        const selection = $getSelection();
        if ($isRangeSelection(selection) && selection.isCollapsed()) {
          const anchor = selection.anchor;
          const anchorNode = anchor.getNode();
          const nextSibling = anchorNode.getNextSibling();
          if (nextSibling && (nextSibling.getType() === "html-embed" || typeof (nextSibling as any).getPayload === "function")) {
            nextSibling.remove();
            setTimeout(syncHtml, 50);
            return true;
          }
        }
        return false;
      },
      COMMAND_PRIORITY_LOW
    );

    return () => {
      window.removeEventListener("lexkit-delete-html-embed", handleDeleteEmbed as any);
      unregisterBackspace();
      unregisterDelete();
    };
  }, [editor]);

  // Close context menu when clicking outside
  useEffect(() => {
    const handleCloseMenu = () => setTableContextMenu(null);
    window.addEventListener("click", handleCloseMenu);
    return () => window.removeEventListener("click", handleCloseMenu);
  }, []);

  // Load initial HTML into Lexical editor
  useEffect(() => {
    if (!editor || initializedRef.current) return;
    if (initialValue && initialValue.trim() !== "") {
      setHtmlContent(initialValue);
      editor.update(() => {
        try {
          const parser = new DOMParser();
          const dom = parser.parseFromString(initialValue, "text/html");
          const nodes = $generateNodesFromDOM(editor, dom);
          const root = $getRoot();
          root.clear();
          $insertNodes(nodes);
        } catch (e) {
          console.error("Failed to parse initial HTML into Lexical:", e);
        }
      });
    }
    initializedRef.current = true;
  }, [editor, initialValue]);

  // Sync Lexical AST to HTML callback
  const syncHtml = () => {
    if (!editor) return;
    editor.read(() => {
      try {
        const html = $generateHtmlFromNodes(editor, null);
        setHtmlContent(html);
        onChange(html);
      } catch (e) {
        console.error("Failed to export HTML from Lexical:", e);
      }
    });
  };

  const handleModeChange = (newMode: EditorMode) => {
    if (newMode === "html") {
      syncHtml();
    } else if (newMode === "markdown") {
      if (editor) {
        editor.read(() => {
          try {
            const html = $generateHtmlFromNodes(editor, null);
            const md = html
              .replace(/<h1[^>]*>(.*?)<\/h1>/gi, "# $1\n")
              .replace(/<h2[^>]*>(.*?)<\/h2>/gi, "## $1\n")
              .replace(/<h3[^>]*>(.*?)<\/h3>/gi, "### $1\n")
              .replace(/<p[^>]*>(.*?)<\/p>/gi, "$1\n\n")
              .replace(/<br\s*\/?>/gi, "\n");
            setMarkdownContent(md);
          } catch (e) {
            console.error("Failed to generate Markdown:", e);
          }
        });
      }
    }
    setMode(newMode);
  };

  const handleHtmlViewChange = (newHtml: string) => {
    setHtmlContent(newHtml);
    onChange(newHtml);
    if (editor) {
      editor.update(() => {
        try {
          const parser = new DOMParser();
          const dom = parser.parseFromString(newHtml, "text/html");
          const nodes = $generateNodesFromDOM(editor, dom);
          const root = $getRoot();
          root.clear();
          $insertNodes(nodes);
        } catch (e) {
          console.error("Failed to parse HTML view into Lexical:", e);
        }
      });
    }
  };

  useEffect(() => {
    if (!editor || !commands) return;
    const unregisterShortcuts = registerKeyboardShortcuts(commands, document.body);
    return () => unregisterShortcuts();
  }, [editor, commands]);

  // Robust Table Context Menu Actions
  const handleTableAction = (actionType: "rowAbove" | "rowBelow" | "colLeft" | "colRight" | "deleteRow" | "deleteCol" | "deleteTable") => {
    if (!editor) return;
    editor.update(() => {
      // 1. Select cell node from DOM target safely
      if (tableContextMenu?.target) {
        try {
          const lexNode = $getNearestNodeFromDOMNode(tableContextMenu.target);
          if (lexNode && "select" in lexNode && typeof (lexNode as any).select === "function") {
            (lexNode as any).select();
          }
        } catch (e) {
          console.warn("Could not select cell node:", e);
        }
      }

      // 2. Perform exact table action
      if (actionType === "deleteTable") {
        let deleted = false;
        const selection = $getSelection();
        if ($isRangeSelection(selection)) {
          let parent: any = selection.anchor.getNode();
          while (parent !== null) {
            if ($isTableNode(parent)) {
              parent.remove();
              deleted = true;
              break;
            }
            parent = parent.getParent();
          }
        }
        if (!deleted && tableContextMenu?.target) {
          let el: HTMLElement | null = tableContextMenu.target;
          while (el) {
            if (el.tagName === "TABLE") {
              try {
                const tableNode = $getNearestNodeFromDOMNode(el);
                if (tableNode) tableNode.remove();
              } catch {
                el.remove();
              }
              break;
            }
            el = el.parentElement;
          }
        }
      } else if (actionType === "rowAbove") {
        try { $insertTableRowAtSelection(false); } catch (e) { console.error(e); }
      } else if (actionType === "rowBelow") {
        try { $insertTableRowAtSelection(true); } catch (e) { console.error(e); }
      } else if (actionType === "colLeft") {
        try { $insertTableColumnAtSelection(false); } catch (e) { console.error(e); }
      } else if (actionType === "colRight") {
        try { $insertTableColumnAtSelection(true); } catch (e) { console.error(e); }
      } else if (actionType === "deleteRow") {
        try { $deleteTableRowAtSelection(); } catch (e) { console.error(e); }
      } else if (actionType === "deleteCol") {
        try { $deleteTableColumnAtSelection(); } catch (e) { console.error(e); }
      }
    });

    setTableContextMenu(null);
    setTimeout(syncHtml, 50);
  };

  return (
    <>
      <div className="lexkit-editor-header">
        <ModeTabs mode={mode} onModeChange={handleModeChange} />
      </div>

      {mode === "visual" && (
        <Toolbar
          commands={commands}
          activeStates={activeStates}
          onCommandPaletteOpen={() => setCommandPaletteOpen(true)}
          onSync={syncHtml}
          isDark={isDark}
          toggleTheme={toggleTheme}
        />
      )}

      <div
        className={`lexkit-editor ${isTyping ? "lexkit-is-typing" : ""}`}
        onKeyDown={() => {
          setIsTyping(true);
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = setTimeout(() => {
            setIsTyping(false);
          }, 800);
        }}
        onMouseMove={() => {
          if (isTyping) {
            setIsTyping(false);
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          }
        }}
        onInput={syncHtml}
        onBlur={() => {
          setIsTyping(false);
          syncHtml();
        }}
        onContextMenu={(e) => {
          const target = e.target as HTMLElement;
          const cell = target.closest("table, td, th") as HTMLElement;
          if (cell) {
            e.preventDefault();
            setTableContextMenu({ x: e.clientX, y: e.clientY, target: cell });
          } else {
            setTableContextMenu(null);
          }
        }}
      >
        {mode === "visual" && (
          <>
            <RichText
              placeholder={placeholder || "Tulis materi atau kurikulum pembelajaran di sini..."}
              classNames={{
                container: "relative w-full min-h-[300px]",
                contentEditable: "lexkit-content-editable",
                placeholder: "lexkit-placeholder",
              }}
              styles={{
                placeholder: {
                  top: "1.25rem",
                  left: "3.5rem",
                  right: "3.5rem",
                  fontSize: "0.9375rem",
                  lineHeight: "1.65",
                  fontStyle: "normal",
                  color: "#94a3b8",
                  pointerEvents: "none",
                  userSelect: "none",
                },
              }}
            />
            <FloatingToolbarRenderer />
          </>
        )}
        {mode === "html" && (
          <textarea
            className="lexkit-html-view"
            value={htmlContent}
            onChange={(e) => handleHtmlViewChange(e.target.value)}
            placeholder="Enter HTML content..."
          />
        )}
        {mode === "markdown" && (
          <textarea
            className="lexkit-html-view"
            value={markdownContent}
            onChange={(e) => setMarkdownContent(e.target.value)}
            placeholder="Enter Markdown content..."
          />
        )}
      </div>

      {/* Direct Robust Table Context Menu Portal with Premium Lucide SVG Icons */}
      {tableContextMenu &&
        createPortal(
          <div
            className="lexkit-context-menu animate-in fade-in zoom-in-95 duration-100 shadow-2xl border border-slate-200 bg-white rounded-xl p-1.5"
            style={{
              position: "fixed",
              left: tableContextMenu.x,
              top: tableContextMenu.y,
              zIndex: 999999,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="lexkit-context-menu-item flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg w-full text-left"
              onClick={() => handleTableAction("rowAbove")}
            >
              <ArrowUpFromLine size={14} className="text-slate-500" />
              <span>Insert Row Above</span>
            </button>
            <button
              type="button"
              className="lexkit-context-menu-item flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg w-full text-left"
              onClick={() => handleTableAction("rowBelow")}
            >
              <ArrowDownFromLine size={14} className="text-slate-500" />
              <span>Insert Row Below</span>
            </button>
            <button
              type="button"
              className="lexkit-context-menu-item flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg w-full text-left"
              onClick={() => handleTableAction("colLeft")}
            >
              <ArrowLeftFromLine size={14} className="text-slate-500" />
              <span>Insert Column Left</span>
            </button>
            <button
              type="button"
              className="lexkit-context-menu-item flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg w-full text-left"
              onClick={() => handleTableAction("colRight")}
            >
              <ArrowRightFromLine size={14} className="text-slate-500" />
              <span>Insert Column Right</span>
            </button>

            <div className="h-px bg-slate-200 my-1" />

            <button
              type="button"
              className="lexkit-context-menu-item flex items-center gap-2 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg w-full text-left"
              onClick={() => handleTableAction("deleteRow")}
            >
              <Rows3 size={14} className="text-red-500" />
              <span>Delete Row</span>
            </button>
            <button
              type="button"
              className="lexkit-context-menu-item flex items-center gap-2 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg w-full text-left"
              onClick={() => handleTableAction("deleteCol")}
            >
              <Columns3 size={14} className="text-red-500" />
              <span>Delete Column</span>
            </button>
            <button
              type="button"
              className="lexkit-context-menu-item flex items-center gap-2 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg w-full text-left"
              onClick={() => handleTableAction("deleteTable")}
            >
              <Trash2 size={14} className="text-red-500" />
              <span>Delete Table</span>
            </button>
          </div>,
          document.body
        )}

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        commands={commandsToCommandPaletteItems(commands)}
      />
    </>
  );
}

export function DefaultTemplate({ value, onChange, className, placeholder }: DefaultTemplateProps) {
  const [isDark, setIsDark] = useState(false);

  return (
    <div className={`lexkit-editor-wrapper ${className || ""}`} data-editor-theme={isDark ? "dark" : "light"}>
      <Provider extensions={extensions} config={{ theme: defaultTheme }}>
        <EditorContent
          initialValue={value}
          onChange={onChange}
          isDark={isDark}
          toggleTheme={() => setIsDark(!isDark)}
          placeholder={placeholder}
        />
      </Provider>
    </div>
  );
}
