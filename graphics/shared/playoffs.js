import { getSvgGroup, putLogo, splitTeamName, transformToRoot, textWidth } from "../../scripts/svg.js?v=12";
import { placeholderLogo } from "../../scripts/logos.js?v=12";
import { setSplit, setDivision } from "./social.js?v=12";

// Each playoff match has two independent teams. Only the split and division
// are shared with the single-series graphics.
export function playoff({ id, title, template, matches, panelY, draw, advancement = [] }) {
  const fields = ["division", "splitText"];
  const defaults = {};
  const labels = {};
  const hotspots = [
    { type: "text", field: "splitText", label: "Edit split", x: 30, y: panelY - 62, w: 355, h: 124 },
    { type: "text", field: "division", label: "Edit division", x: 639, y: panelY - 62, w: 355, h: 124 }
  ];
  const pairs = matches.map((match, index) => {
    const teams = match.teams.map((slot, side) => {
      const key = `${id}${index * 2 + side + 1}`;
      const label = `${match.title} · Team ${side + 1}`;
      fields.push(key + "Name", key + "Logo");
      defaults[key + "Name"] = "TBD";
      labels[key + "Name"] = label + " name";
      labels[key + "Logo"] = label + " logo";
      hotspots.push(
        { type: "logo", team: key, label: "Change " + labels[key + "Logo"], ...slot.logoBox },
        { type: "text", field: key + "Name", label: "Edit " + labels[key + "Name"], ...slot.nameBox }
      );
      if (slot.seed) {
        fields.push(key + "Seed");
        defaults[key + "Seed"] = slot.seed;
        labels[key + "Seed"] = label + " seed";
        hotspots.push({ type: "text", field: key + "Seed", label: "Edit " + labels[key + "Seed"], ...slot.seedBox });
      }
      return { ...slot, key };
    });
    return { title: match.title, teams };
  });
  for (const slot of advancement) {
    const key = slot.key + "Logo";
    fields.push(key);
    labels[key] = slot.title + " logo";
    hotspots.push({ type: "logo", team: slot.key, label: "Change " + labels[key], ...slot.box });
  }
  return {
    id, title, template, width: 1024, height: 1024, filename: id, panelY,
    layers: { division: "DIVISION1", split: "SPLIT" },
    fields, defaults, labels, matches: pairs, hotspots,
    draw(svg, data, graphic) {
      setSplit(svg, graphic, data.splitText);
      setDivision(svg, graphic, data.division);
      for (const match of pairs) {
        for (const team of match.teams) {
          // The artwork contains real teams. Never leave one in an unfilled slot.
          putLogo(svg, team.logo, data[team.key].logo || placeholderLogo());
        }
      }
      draw(svg, data, pairs);
      for (const slot of advancement) {
        const logo = data[slot.key].logo;
        if (!logo) continue;
        if (slot.replaceLabel) {
          const label = [...svg.querySelectorAll("text")].find(node => node.textContent.trim() === slot.replaceLabel);
          label?.remove();
        }
        const image = svg.createElementNS(svg.documentElement.namespaceURI, "image");
        const { x, y, w, h } = slot.box;
        image.setAttribute("x", x);
        image.setAttribute("y", y);
        image.setAttribute("width", w);
        image.setAttribute("height", h);
        image.setAttribute("preserveAspectRatio", "xMidYMid meet");
        image.setAttribute("href", logo);
        svg.documentElement.append(image);
      }
    }
  };
}

// Affinity exports the bracket names as loose text nodes. Use their original
// transforms to identify the slot, then draw the replacement in artboard pixels.
function position(text) {
  return transformToRoot(text.parentElement).transformPoint({
    x: parseFloat(text.getAttribute("x")), y: parseFloat(text.getAttribute("y"))
  });
}

function writeLabel(svg, original, lines, box, size) {
  const width = Math.max(...lines.map(line => textWidth(line, size)));
  const fontSize = Math.min(size, size * box.w / Math.max(1, width));
  const gap = fontSize * 1.15;
  const baseline = box.y + box.h / 2 + fontSize * 0.35 - gap * (lines.length - 1) / 2;
  lines.forEach((line, index) => {
    const text = original.cloneNode(false);
    text.style.fontSize = `${fontSize}px`;
    text.style.textAnchor = "middle";
    text.setAttribute("x", String(box.x + box.w / 2));
    text.setAttribute("y", String(baseline + index * gap));
    text.textContent = line;
    svg.documentElement.appendChild(text);
  });
}

export function drawBracket(svg, data, matches) {
  const nodes = [...svg.querySelectorAll("text")].map(text => {
    const { x, y } = position(text);
    return { text, x, y };
  });
  for (const { teams } of matches) {
    for (const slot of teams) {
      const { name, seed } = data[slot.key];
      for (const [box, lines] of [[slot.nameBox, splitTeamName(name.toUpperCase())], [slot.seedBox, [seed]]]) {
        const originals = nodes.filter(node => node.x >= box.x && node.x <= box.x + box.w &&
          node.y >= box.y && node.y <= box.y + box.h);
        if (!originals.length) throw new Error(`Missing text for ${slot.key} in bracket artwork.`);
        writeLabel(svg, originals[0].text, lines, box, parseFloat(originals[0].text.style.fontSize));
        originals.forEach(({ text }) => text.remove());
      }
    }
  }
}

export function drawFinals(svg, data, matches) {
  for (const { teams } of matches) {
    for (const slot of teams) {
      const group = getSvgGroup(svg, slot.nameGroup);
      const originals = [...group.querySelectorAll("text")];
      const lines = splitTeamName(data[slot.key].name.toUpperCase());
      writeLabel(svg, originals[0], lines, slot.nameBox, 46);
      originals.forEach(text => text.remove());
    }
  }
}
