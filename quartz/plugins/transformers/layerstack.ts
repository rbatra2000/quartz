import { QuartzTransformerPlugin } from "../types"
import { SKIP, visit } from "unist-util-visit"
import type { Root, Element, Text } from "hast"

function rehypeLayerStack() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element, index: number | null | undefined, parent: any) => {
      if (node.tagName !== "p" || index == null || !parent) return

      // Check if any text node contains a line starting with %
      const hasLayer = node.children.some(
        (child) => child.type === "text" && /\n%+/.test((child as Text).value),
      )
      if (!hasLayer) return

      const layerItems: Array<{ level: number; text: string }> = []
      const currentChildren: any[] = []

      for (const child of node.children) {
        if (child.type !== "text") {
          currentChildren.push(child)
          continue
        }

        const lines = (child as Text).value.split("\n")
        const currentLines: string[] = []

        for (const line of lines) {
          const match = line.match(/^(%+)\s+(.*)$/)
          if (match) {
            if (currentLines.length > 0) {
              currentChildren.push({ type: "text", value: currentLines.join(" ") })
              currentLines.length = 0
            }
            layerItems.push({ level: match[1].length - 1, text: match[2] })
          } else {
            currentLines.push(line)
          }
        }

        if (currentLines.length > 0) {
          currentChildren.push({ type: "text", value: currentLines.join(" ") })
        }
      }

      if (layerItems.length === 0) return

      const layerSpans = layerItems.map(({ level, text }) => ({
        type: "element" as const,
        tagName: "span",
        properties: { className: [`l${level}`] },
        children: [{ type: "text" as const, value: text }],
      }))

      // Wrap current content in a span so it becomes a proper grid item
      const currentSpan = {
        type: "element" as const,
        tagName: "span",
        properties: { className: ["l-current"] },
        children: currentChildren,
      }

      parent.children[index] = {
        type: "element" as const,
        tagName: "div",
        properties: { className: ["layer-stack"] },
        children: [...layerSpans, currentSpan],
      }

      return SKIP
    })
  }
}

const flipbookCSS = `
  .layer-stack {
    position: relative;
    padding: 0.5em 2.8em 0.5em 0.6em;
    border: 1px solid var(--lightgray);
    border-radius: 3px;
  }

  /* Stacked page edges */
  .layer-stack::before,
  .layer-stack::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 3px;
    border: 1px solid var(--lightgray);
    pointer-events: none;
    z-index: -1;
  }
  .layer-stack::before { transform: translate(3px, 4px); opacity: 0.5; }
  .layer-stack::after  { transform: translate(6px, 8px); opacity: 0.25; }

  /* Only the active span is shown — no overlap */
  .layer-stack > span { display: none; }
  .layer-stack > span.ls-active {
    display: block;
    animation: lsFadeIn 0.18s ease;
  }

  @keyframes lsFadeIn {
    from { opacity: 0; transform: translateY(3px); }
    to   { opacity: 1; transform: translateY(0); }
  }

  /* Arrow controls pinned to right */
  .layer-stack-nav {
    position: absolute;
    right: 0.5em;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
  }

  .layer-stack-nav button {
    background: none;
    border: none;
    cursor: pointer;
    color: var(--gray);
    padding: 2px 4px;
    line-height: 1;
    font-size: 0.9em;
    border-radius: 3px;
    transition: color 0.15s, background 0.15s;
  }
  .layer-stack-nav button:hover:not(:disabled) {
    color: var(--dark);
    background: var(--highlight);
  }
  .layer-stack-nav button:disabled {
    opacity: 0.2;
    cursor: default;
  }

  .layer-stack-nav .ls-label {
    font-size: 0.6em;
    color: var(--gray);
    letter-spacing: 0.04em;
    text-align: center;
    line-height: 1.2;
    min-width: 2.5em;
  }
`

const flipbookScript = `
document.addEventListener("nav", () => {
  document.querySelectorAll(".layer-stack").forEach((stack) => {
    if (stack.dataset.lsInit) return
    stack.dataset.lsInit = "1"

    const allSpans = Array.from(stack.querySelectorAll(":scope > span"))
    if (allSpans.length < 2) return

    const current = allSpans.find(s => s.classList.contains("l-current"))
    const history = allSpans.filter(s => !s.classList.contains("l-current")).reverse()
    // pages[0] = current, pages[1..n] = older drafts (oldest last)
    const pages = [current, ...history].filter(Boolean)
    const draftCount = history.length

    let idx = 0
    pages[0].classList.add("ls-active")

    // Build nav controls
    const nav = document.createElement("div")
    nav.className = "layer-stack-nav"

    const upBtn = document.createElement("button")
    upBtn.innerHTML = "&#9650;"
    upBtn.title = "newer"

    const label = document.createElement("span")
    label.className = "ls-label"

    const downBtn = document.createElement("button")
    downBtn.innerHTML = "&#9660;"
    downBtn.title = "older"

    nav.appendChild(upBtn)
    nav.appendChild(label)
    nav.appendChild(downBtn)
    stack.appendChild(nav)

    const update = () => {
      upBtn.disabled = idx === 0
      downBtn.disabled = idx === pages.length - 1
      label.textContent = idx === 0 ? "now" : "v" + (draftCount - idx + 1)
    }
    update()

    const go = (delta) => {
      const next = idx + delta
      if (next < 0 || next >= pages.length) return
      pages[idx].classList.remove("ls-active")
      idx = next
      pages[idx].classList.add("ls-active")
      update()
    }

    upBtn.addEventListener("click", (e) => { e.stopPropagation(); go(-1) })
    downBtn.addEventListener("click", (e) => { e.stopPropagation(); go(1) })
    window.addCleanup(() => {
      upBtn.removeEventListener("click", () => go(-1))
      downBtn.removeEventListener("click", () => go(1))
    })
  })
})
`

export const LayerStack: QuartzTransformerPlugin = () => ({
  name: "LayerStack",
  htmlPlugins() {
    return [rehypeLayerStack]
  },
  externalResources() {
    return {
      css: [{ content: flipbookCSS, inline: true }],
      js: [{ loadTime: "afterDOMReady", contentType: "inline", script: flipbookScript }],
    }
  },
})
