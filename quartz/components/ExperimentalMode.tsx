import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
// @ts-ignore
import script from "./scripts/experimentalMode.inline"

const ExperimentalMode: QuartzComponent = ({ fileData }: QuartzComponentProps) => {
  if (fileData.frontmatter?.type !== "experimental") return <></>
  return <div id="experimental-mode-marker" style="display:none" />
}

ExperimentalMode.afterDOMLoaded = script

ExperimentalMode.css = `
  .experimental-mode .content-meta::after {
    content: "experimental";
    display: inline-block;
    margin-left: 0.6em;
    padding: 0.1em 0.5em;
    font-size: 0.7em;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    border: 1px solid var(--gray);
    border-radius: 3px;
    color: var(--gray);
    vertical-align: middle;
  }
`

export default (() => ExperimentalMode) satisfies QuartzComponentConstructor
