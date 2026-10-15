import { type LexKitTheme } from "@lexkit/editor";

export const defaultTheme: LexKitTheme = {
  paragraph: "lexkit-paragraph mb-3 leading-relaxed",
  quote: "lexkit-quote border-l-4 border-indigo-500 pl-4 py-1 my-3 text-slate-600 italic bg-slate-50/50 rounded-r-lg",
  heading: {
    h1: "lexkit-heading-h1 text-2xl font-black mb-3 text-slate-900",
    h2: "lexkit-heading-h2 text-xl font-extrabold mb-2.5 text-slate-900",
    h3: "lexkit-heading-h3 text-lg font-bold mb-2 text-slate-900",
    h4: "lexkit-heading-h4 text-base font-bold mb-2 text-slate-900",
    h5: "lexkit-heading-h5 text-sm font-bold mb-2 text-slate-900",
    h6: "lexkit-heading-h6 text-xs font-bold mb-2 text-slate-900",
  },
  list: {
    ul: "lexkit-list-ul list-disc list-inside mb-3 space-y-1",
    ol: "lexkit-list-ol list-decimal list-inside mb-3 space-y-1",
    listitem: "lexkit-list-item",
    nested: {
      listitem: "lexkit-list-item-nested ml-5",
    },
  },
  text: {
    bold: "font-bold",
    italic: "italic",
    underline: "underline",
    strikethrough: "line-through",
    underlineStrikethrough: "underline line-through",
    code: "font-mono text-xs bg-slate-100 text-indigo-600 px-1.5 py-0.5 rounded border border-slate-200",
  },
  code: "font-mono text-xs bg-slate-900 text-emerald-400 p-4 rounded-xl my-3 block overflow-x-auto",
  link: "text-indigo-600 underline font-semibold hover:text-indigo-800 transition-colors",
};
