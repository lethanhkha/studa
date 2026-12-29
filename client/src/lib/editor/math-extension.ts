import { InputRule, Node, mergeAttributes } from "@tiptap/core";
import katex from "katex";

export interface MathOptions {
  onEditMath?: (pos: number, latex: string, displayMode: boolean) => void;
}

function renderMathHtml(latex: string, displayMode: boolean): string {
  return katex.renderToString(latex, { throwOnError: false, displayMode });
}

export const MathInline = Node.create<MathOptions>({
  name: "mathInline",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addOptions() {
    return {
      onEditMath: undefined,
    };
  },

  addAttributes() {
    return {
      latex: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-latex") ?? element.textContent ?? "",
        renderHTML: (attributes) => ({
          "data-latex": String(attributes.latex ?? ""),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-math-inline]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-math-inline": "",
        class: "math-inline studa-math-inline",
      }),
      String(node.attrs.latex ?? ""),
    ];
  },

  renderText({ node }) {
    return String(node.attrs.latex ?? "");
  },

  addNodeView() {
    const onEditMath = this.options.onEditMath;
    return ({ node, getPos }) => {
      const dom = document.createElement("span");
      dom.className = "math-inline studa-math-inline";
      dom.setAttribute("data-math-inline", "");

      const render = (latex: string) => {
        dom.setAttribute("data-latex", latex);
        dom.innerHTML = renderMathHtml(latex, false);
      };

      render(String(node.attrs.latex ?? ""));

      dom.addEventListener("click", (event) => {
        event.stopPropagation();
        const pos = typeof getPos === "function" ? getPos() : undefined;
        if (typeof pos === "number") {
          onEditMath?.(pos, String(node.attrs.latex ?? ""), false);
        }
      });

      return {
        dom,
        update: (updatedNode) => {
          if (updatedNode.type.name !== "mathInline") {
            return false;
          }
          render(String(updatedNode.attrs.latex ?? ""));
          return true;
        },
      };
    };
  },

  addInputRules() {
    return [
      new InputRule({
        find: /(?<!\$)\$([^$\n]+)\$$/,
        handler: ({ state, range, match }) => {
          const latex = (match[1] ?? "").trim();
          if (!latex) {
            return;
          }
          const node = this.type.create({ latex });
          const { tr } = state;
          tr.replaceWith(range.from, range.to, node);
        },
      }),
    ];
  },
});

export const MathBlock = Node.create<MathOptions>({
  name: "mathBlock",
  group: "block",
  atom: true,
  selectable: true,

  addOptions() {
    return {
      onEditMath: undefined,
    };
  },

  addAttributes() {
    return {
      latex: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-latex") ?? element.textContent ?? "",
        renderHTML: (attributes) => ({
          "data-latex": String(attributes.latex ?? ""),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-math-block]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-math-block": "",
        class: "math-block studa-math-block",
      }),
      String(node.attrs.latex ?? ""),
    ];
  },

  renderText({ node }) {
    return String(node.attrs.latex ?? "");
  },

  addNodeView() {
    const onEditMath = this.options.onEditMath;
    return ({ node, getPos }) => {
      const dom = document.createElement("div");
      dom.className = "math-block studa-math-block";
      dom.setAttribute("data-math-block", "");

      const render = (latex: string) => {
        dom.setAttribute("data-latex", latex);
        dom.innerHTML = renderMathHtml(latex, true);
      };

      render(String(node.attrs.latex ?? ""));

      dom.addEventListener("click", (event) => {
        event.stopPropagation();
        const pos = typeof getPos === "function" ? getPos() : undefined;
        if (typeof pos === "number") {
          onEditMath?.(pos, String(node.attrs.latex ?? ""), true);
        }
      });

      return {
        dom,
        update: (updatedNode) => {
          if (updatedNode.type.name !== "mathBlock") {
            return false;
          }
          render(String(updatedNode.attrs.latex ?? ""));
          return true;
        },
      };
    };
  },

  addInputRules() {
    return [
      new InputRule({
        find: /\$\$([^$\n]+?)\$\$$/,
        handler: ({ state, range, match }) => {
          const latex = (match[1] ?? "").trim();
          if (!latex) {
            return;
          }
          const node = this.type.create({ latex });
          const { tr } = state;
          const $from = state.doc.resolve(range.from);
          if ($from.depth >= 1) {
            const start = $from.before($from.depth);
            const end = $from.after($from.depth);
            tr.replaceWith(start, end, node);
          } else {
            tr.replaceWith(range.from, range.to, node);
          }
        },
      }),
    ];
  },
});
