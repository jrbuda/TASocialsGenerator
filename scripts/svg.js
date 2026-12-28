const SVG_NS = "http://www.w3.org/2000/svg";
const XLINK_NS = "http://www.w3.org/1999/xlink";
const FONT_FAMILY = '"Bebas Neue"';
export function parseSvg(source) {
  const documentSvg = new DOMParser().parseFromString(source, "image/svg+xml");
  if (documentSvg.querySelector("parsererror")) throw new Error("Invalid SVG template.");
  return documentSvg;
}

export function getSvgGroup(svg, id) {
  const group = svg.getElementById(id);
  if (!group) throw new Error(`Could not find SVG layer ${id}. Check template.svg.`);
  return group;
}

export function getSvgText(svg, id) {
  const text = getSvgGroup(svg, id).querySelector("text");
  if (!text) throw new Error(`SVG layer ${id} has no text element.`);
  return text;
}

export function embeddedLogo(svg, groupId) {
  const use = getSvgGroup(svg, groupId).querySelector("use");
  const href = use?.getAttributeNS(XLINK_NS, "href") || use?.getAttribute("href");
  const image = href && svg.getElementById(href.slice(1));
  const data = image?.getAttributeNS(XLINK_NS, "href") || image?.getAttribute("href");
  if (!data) throw new Error(`Missing default logo for ${groupId}.`);
  return data;
}

// Coordinates are transformed through ALL Affinity parent groups. Never use
// the original text x coordinate as though it were an artboard coordinate.
export function transformToRoot(element) {
  const parts = [];
  for (let node = element; node?.nodeType === Node.ELEMENT_NODE; node = node.parentElement) {
    const transform = node.getAttribute("transform");
    if (transform) parts.unshift(new DOMMatrix(transform));
  }
  return parts.reduce((matrix, part) => matrix.multiply(part), new DOMMatrix());
}

export function globalLogoCentre(svg, groupId) {
  const group = getSvgGroup(svg, groupId);
  const slot = group.querySelector("use, image");
  if (!slot) throw new Error(`No logo image found in ${groupId}.`);
  const x = parseFloat(slot.getAttribute("x") || "0");
  const y = parseFloat(slot.getAttribute("y") || "0");
  const width = parseFloat(slot.getAttribute("width") || "512");
  const height = parseFloat(slot.getAttribute("height") || "512");
  return transformToRoot(group).transformPoint({ x: x + width / 2, y: y + height / 2 }).x;
}

export function putLogo(svg, groupId, imageData) {
  if (!imageData) return;
  const group = getSvgGroup(svg, groupId);
  const old = group.querySelector("use, image");
  if (!old) throw new Error(`No logo image found in ${groupId}.`);
  const image = svg.createElementNS(SVG_NS, "image");
  for (const name of ["x", "y", "width", "height"]) {
    const fallback = name === "width" || name === "height" ? "512px" : "0";
    image.setAttribute(name, old.getAttribute(name) || fallback);
  }
  image.setAttribute("preserveAspectRatio", "xMidYMid meet");
  image.setAttribute("href", imageData);
  image.setAttributeNS(XLINK_NS, "xlink:href", imageData);
  old.replaceWith(image);
}

// Font measurements must use the same Bebas Neue face that canvg renders.
export function measureText(text, fontSize, family = FONT_FAMILY, weight = "400") {
  const canvas = measureText.canvas || (measureText.canvas = document.createElement("canvas"));
  const ctx = canvas.getContext("2d");
  ctx.font = `${weight} ${fontSize}px ${family}`;
  return ctx.measureText(text);
}

export function textWidth(text, fontSize, family, weight) {
  return measureText(text, fontSize, family, weight).width;
}

export function splitTeamName(value) {
  const text = String(value).trim().replace(/\s+/g, " ");
  const characters = Array.from(text);
  if (characters.length <= 18) return [text];
  const words = text.split(" ");
  if (words.length === 1) {
    const midpoint = Math.ceil(characters.length / 2);
    return [characters.slice(0, midpoint).join(""), characters.slice(midpoint).join("")];
  }
  let bestLines = [text];
  let bestPenalty = Infinity;
  for (let i = 1; i < words.length; i++) {
    const left = words.slice(0, i).join(" ");
    const right = words.slice(i).join(" ");
    const leftLength = Array.from(left).length;
    const rightLength = Array.from(right).length;
    const penalty = Math.abs(leftLength - rightLength) + 2 * (
      Math.max(0, leftLength - 18) + Math.max(0, rightLength - 18)
    );
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestLines = [left, right];
    }
  }
  return bestLines;
}

/**
 * Centre text in GLOBAL artboard coordinates, despite Affinity group transforms.
 * Build explicitly positioned SVG tspans so each line is centred independently.
 */
export function centreText(text, newValue, globalX, maxWidth, wrapTeamName = false) {
  const lines = wrapTeamName ? splitTeamName(newValue) : [String(newValue)];
  const matrix = transformToRoot(text.parentElement);
  const scale = Math.hypot(matrix.a, matrix.b) || 1;
  const allowedLocalWidth = maxWidth / scale;
  const defaultFontSize = parseFloat(text.style.fontSize) || 54.167;
  const longest = Math.max(1, ...lines.map(line => textWidth(line, defaultFontSize)));
  const fontSize = longest > allowedLocalWidth
    ? Math.max(10, defaultFontSize * allowedLocalWidth / longest)
    : defaultFontSize;
  const centreLocalX = matrix.inverse().transformPoint({ x: globalX, y: 0 }).x;
  const baselineY = parseFloat(text.getAttribute("y") || "0");

  text.style.fontFamily = `${FONT_FAMILY}, sans-serif`;
  text.style.fontSize = `${fontSize}px`;
  text.setAttribute("text-anchor", "start");
  text.style.textAnchor = "start";
  text.setAttribute("x", "0");
  text.textContent = "";

  lines.forEach((line, index) => {
    const tspan = text.ownerDocument.createElementNS(SVG_NS, "tspan");
    tspan.setAttribute("x", `${centreLocalX - textWidth(line, fontSize) / 2}px`);
    // For two-line names, keep the top baseline at the original line and add
    // a second line beneath it, without overlapping the logo above.
    const y = baselineY + (lines.length > 1 ? index * fontSize * 0.9 : 0);
    tspan.setAttribute("y", `${y}px`);
    tspan.textContent = line;
    text.appendChild(tspan);
  });
}

export function normaliseFont(svg) {
  for (const text of svg.querySelectorAll("text")) {
    text.style.fontFamily = `${FONT_FAMILY}, sans-serif`;
  }
}
