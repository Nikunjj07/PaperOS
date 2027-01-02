import {
  editions,
  issueNumber,
  personalFields,
  type Edition,
  type Paper,
} from "./newspaper";
import type { Element } from "./render";

type Pen = CanvasRenderingContext2D;
function line(c: Pen, ...xy: number[]) {
  c.beginPath();
  c.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
  c.stroke();
}
function circle(c: Pen, x: number, y: number, r: number, fill = false) {
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  if (fill) c.fill();
  else c.stroke();
}
// The same hand-drawn emblem is used on screen and on the 384-dot strip.
export function emblem(c: Pen, edition: Edition, colour = false) {
  c.save();
  c.lineWidth = 2.5;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.strokeStyle = colour ? "#403327" : "#000";
  const paper = colour ? "#fff6dc" : "white",
    accent = colour
      ? ["#eeb151", "#79a3af", "#98ad80", "#eb9980", "#db684d"][
          editions.indexOf(edition)
        ]
      : "white";
  c.fillStyle = accent;
  switch (edition) {
    case "Morning Post":
      for (let k = 0; k <= 10; k++) {
        const angle = (Math.PI * k) / 10;
        line(
          c,
          60 + Math.cos(angle) * 29,
          43 - Math.sin(angle) * 29,
          60 + Math.cos(angle) * 36,
          43 - Math.sin(angle) * 36,
        );
      }
      circle(c, 60, 43, 23, true);
      circle(c, 60, 43, 23);
      c.fillStyle = paper;
      for (const [i, h] of [18, 34, 24, 12, 20, 30, 15].entries()) {
        const x = 8 + i * 15;
        c.fillRect(x, 66 - h, 15, h);
        c.strokeRect(x, 66 - h, 15, h);
        for (let j = 6; j < h - 2; j += 7)
          line(c, x + 5, 66 - h + j, x + 9, 66 - h + j);
      }
      line(c, 3, 66, 118, 66);
      line(c, 19, 72, 94, 72);
      break;
    case "Curious Times":
      line(c, 35, 74, 60, 39, 85, 74);
      line(c, 60, 39, 60, 69);
      c.save();
      c.translate(60, 35);
      c.rotate(-0.43);
      c.fillRect(-23, -10, 55, 20);
      c.strokeRect(-23, -10, 55, 20);
      c.strokeRect(-38, -6, 15, 12);
      c.strokeRect(32, -14, 8, 28);
      line(c, -44, -8, -44, 8);
      line(c, -44, 0, -38, 0);
      line(c, 23, -9, 23, 9);
      c.restore();
      for (const [x, y] of [
        [42, 10],
        [102, 49],
      ]) {
        line(c, x - 5, y, x + 5, y);
        line(c, x, y - 5, x, y + 5);
      }
      circle(c, 19, 19, 9);
      c.beginPath();
      c.ellipse(19, 19, 17, 4, -0.4, 0, 2 * Math.PI);
      c.stroke();
      break;
    case "Slow Times":
      circle(c, 87, 45, 11);
      circle(c, 87, 45, 6);
      c.beginPath();
      c.moveTo(24, 33);
      c.bezierCurveTo(25, 76, 86, 76, 88, 33);
      c.closePath();
      c.fill();
      c.stroke();
      line(c, 17, 66, 95, 66);
      line(c, 32, 71, 85, 71);
      for (const x of [40, 55, 70]) {
        c.beginPath();
        c.moveTo(x, 25);
        c.bezierCurveTo(x + 12, 18, x - 9, 16, x, 6);
        c.stroke();
      }
      circle(c, 56, 47, 5);
      line(c, 56, 53, 56, 60);
      line(c, 56, 58, 62, 54);
      for (const x of [17, 104]) {
        line(c, x, 29, x, 17);
        circle(c, x, 13, 4);
        line(c, x, 26, x - 6, 21);
      }
      break;
    case "Afternoon Nonsense":
      for (const s of [-1, 1]) {
        c.save();
        c.translate(60, 42);
        c.scale(s, 1);
        c.beginPath();
        c.moveTo(19, 0);
        c.quadraticCurveTo(32, -18, 56, -21);
        c.quadraticCurveTo(53, 3, 23, 10);
        c.stroke();
        line(c, 25, 3, 43, -6);
        c.restore();
      }
      circle(c, 60, 46, 26, true);
      circle(c, 60, 46, 26);
      line(c, 36, 35, 33, 20, 48, 25);
      line(c, 84, 35, 87, 20, 72, 25);
      c.fillStyle = "#241f1c";
      c.fillRect(47, 4, 26, 18);
      c.fillRect(40, 21, 40, 4);
      circle(c, 50, 41, 2, true);
      circle(c, 70, 41, 2, true);
      c.beginPath();
      c.ellipse(60, 55, 13, 8, 0, 0, Math.PI * 2);
      c.stroke();
      circle(c, 55, 55, 2, true);
      circle(c, 65, 55, 2, true);
      break;
    case "Personal Gazette":
      c.fillStyle = paper;
      c.fillRect(16, 29, 74, 41);
      c.strokeRect(16, 29, 74, 41);
      line(c, 16, 29, 53, 5, 90, 29);
      line(c, 16, 70, 45, 48, 53, 54, 90, 29);
      line(c, 62, 48, 90, 70);
      line(c, 16, 29, 45, 48);
      c.fillStyle = accent;
      c.beginPath();
      c.moveTo(79, 54);
      c.quadraticCurveTo(78, 8, 115, 6);
      c.quadraticCurveTo(112, 42, 79, 54);
      c.fill();
      c.stroke();
      line(c, 72, 65, 106, 18);
      line(c, 94, 35, 104, 31);
      break;
  }
  c.restore();
}
function masthead(edition: Edition, sunday: boolean): Element {
  return {
    kind: "illustration",
    height: 139,
    draw(c) {
      c.lineWidth = 2;
      line(c, 0, 6, 360, 6);
      line(c, 0, 134, 360, 134);
      line(c, 0, 138, 360, 138);
      c.save();
      c.translate(120, 9);
      emblem(c, edition);
      c.restore();
      for (const x of [6, 254]) {
        line(c, x, 46, x + 100, 46);
        line(c, x + 10, 51, x + 90, 51);
        if (sunday)
          for (let i = 0; i < 3; i++) circle(c, x + 30 + i * 20, 35, 3, true);
      }
      c.textAlign = "center";
      c.font = {
        "Morning Post": "37px Lora",
        "Curious Times": '33px "Courier Prime"',
        "Slow Times": "43px Caveat",
        "Afternoon Nonsense": "34px Lora",
        "Personal Gazette": "39px Caveat",
      }[edition];
      c.lineWidth = 0.65;
      const name = "The " + edition;
      c.fillText(name, 180, 119, 351);
      c.strokeText(name, 180, 119, 351);
    },
  };
}

// Each bit row is a tiny engraving. The perforated frame encodes the day of year.
const sprites: Record<Edition, [string, number[]][]> = {
  "Morning Post": [
    [
      "Clock tower",
      [16, 56, 124, 254, 130, 186, 170, 178, 130, 254, 170, 238, 254],
    ],
    ["Row houses", [0, 34, 119, 255, 153, 255, 153, 255, 221, 221, 255]],
    ["The bridge", [66, 66, 231, 90, 66, 102, 255, 255, 66, 153, 102]],
  ],
  "Curious Times": [
    ["Orbiter", [24, 60, 126, 99, 195, 195, 255, 231, 126, 60, 24]],
    ["Rocket", [24, 24, 60, 60, 102, 102, 126, 255, 219, 24, 36, 24]],
    ["Flask", [60, 36, 36, 36, 66, 90, 129, 187, 223, 255, 126]],
  ],
  "Slow Times": [
    ["Tulip", [0, 66, 90, 126, 126, 60, 24, 153, 219, 126, 60, 24]],
    ["Tea break", [36, 72, 36, 0, 252, 135, 189, 135, 132, 120, 255]],
    ["Little sparrow", [0, 12, 26, 31, 222, 126, 126, 60, 20, 54]],
  ],
  "Afternoon Nonsense": [
    ["Moon moth", [66, 36, 153, 255, 189, 255, 60, 126, 219, 153, 36]],
    ["Sock gremlin", [66, 126, 219, 255, 165, 126, 60, 60, 62, 63, 31]],
    ["Toast ghost", [60, 126, 255, 153, 153, 255, 189, 255, 255, 219, 153]],
  ],
  "Personal Gazette": [
    ["Pocket radio", [2, 4, 8, 16, 255, 129, 253, 129, 173, 169, 173, 255]],
    ["Alarm clock", [102, 153, 60, 90, 153, 157, 129, 66, 60, 66]],
    ["Typewriter", [126, 66, 90, 66, 255, 129, 213, 171, 213, 129, 255]],
  ],
};
function stamp(edition: Edition, day: string): Element {
  const { issue, number, days, volume } = issueNumber(day);
  const choices = sprites[edition];
  const [name, pixels] = choices[(number + Number(volume)) % choices.length];
  return {
    kind: "illustration",
    height: 118,
    draw(c) {
      c.save();
      c.translate(12, 5);
      c.setLineDash([5, 4]);
      c.strokeRect(0, 0, 95, 105);
      c.setLineDash([]);
      const seed = (number * 173 + Number(volume) * 19) % 512;
      for (let j = 0; j < 9; j++)
        for (const y of [8, 92])
          if (seed & (1 << j)) c.fillRect(12 + j * 8, y, 5, 5);
      pixels.forEach((row, i) => {
        for (let x = 0; x < 8; x++)
          if (row & (128 >> x))
            c.fillRect(
              24 + x * 6,
              Math.floor((105 - pixels.length * 5) / 2) + i * 5,
              6,
              5,
            );
      });
      c.textAlign = "left";
      c.font = '18px "Courier Prime"';
      c.fillText("DAILY STAMP", 118, 28);
      c.font = "25px Lora";
      c.fillText(name, 118, 60, 208);
      c.font = '18px "Courier Prime"';
      c.fillText(`${issue} / ${days}`, 118, 89);
      c.restore();
    },
  };
}
export async function paperElements(
  paper: Paper,
  load: (src: string) => Promise<{ width: number; height: number }>,
): Promise<Element[]> {
  const { day, edition } = paper;
  const { volume, issue, date, sunday } = issueNumber(day);
  const items: Element[] = [masthead(edition, sunday)];
  const heading = (value: string) =>
    items.push({
      kind: "text",
      value,
      align: "center",
      face: "Typewriter",
      size: 19,
    });
  const rule = () =>
    items.push({
      kind: "illustration",
      height: 16,
      draw(c) {
        c.lineWidth = 2;
        if (edition === "Morning Post") {
          c.fillRect(0, 4, 360, 3);
          c.fillRect(0, 10, 360, 1);
        } else if (edition === "Afternoon Nonsense") {
          for (let x = 0; x < 360; x += 20)
            line(c, x, 12, x + 10, 4, x + 20, 12);
        } else if (edition === "Slow Times") {
          for (const side of [-1, 1]) {
            c.save();
            c.translate(180, 8);
            c.scale(side, 1);
            line(c, 10, 0, 179, 0);
            for (let x = 16; x < 65; x += 16) {
              line(c, x, 0, x + 9, -6);
              line(c, x, 0, x + 9, 6);
            }
            c.restore();
          }
          circle(c, 180, 8, 4, true);
        } else if (edition === "Curious Times") {
          for (let x = 0; x < 360; x += 12)
            circle(c, x + 6, 8, x % 60 ? 1.5 : 4, true);
        } else {
          c.setLineDash([14, 6]);
          line(c, 0, 8, 360, 8);
        }
      },
    });
  const body = (value: string) => items.push({ kind: "text", value, size: 21 });
  heading(`Vol. ${volume}  /  Issue ${issue}`);
  heading(date);
  if (sunday) heading("* SUNDAY SPECIAL *");
  if (paper.edition === "Personal Gazette") {
    paper.notes.forEach((note, i) => {
      rule();
      heading(personalFields[i].toUpperCase());
      if (note)
        items.push({
          kind: "text",
          face: "Handwritten",
          value: note,
          size: 26,
        });
      else
        items.push({
          kind: "illustration",
          height: 51,
          draw(c) {
            c.lineWidth = 1;
            line(c, 8, 42, 352, 42);
          },
        });
    });
    rule();
    heading(sunday ? "SUNDAY NOTES" : "IN YOUR OWN HAND");
    items.push({
      kind: "illustration",
      height: sunday ? 172 : 94,
      draw(c) {
        c.lineWidth = 1;
        for (let y = 32; y < (sunday ? 170 : 94); y += 42)
          line(c, 8, y, 352, y);
      },
    });
  } else {
    if (paper.weather) {
      heading(`${paper.weather.city} · Open-Meteo`);
      items.push({
        kind: "text",
        value: paper.weather.summary,
        align: "center",
        size: 20,
      });
    }
    let qr = false;
    for (const s of paper.sections) {
      rule();
      heading(s.heading.toUpperCase());
      body(s.text);
      if (
        s.url &&
        (!qr ||
          s.url.startsWith("https://open.spotify.com/") ||
          s.url.startsWith("https://en.wikipedia.org/"))
      ) {
        if (s.url.length <= 190)
          items.push({ kind: "qr", url: s.url, compact: true });
        qr = true;
      }
      if (s.answer)
        items.push({
          kind: "illustration",
          height: 34,
          draw(c) {
            c.translate(180, 17);
            c.rotate(Math.PI);
            c.textAlign = "center";
            c.font = '20px "Courier Prime"';
            c.fillText(`Answer: ${s.answer}`, 0, 7, 350);
          },
        });
    }
    if (paper.comic) {
      rule();
      heading("XKCD / " + paper.comic.title);
      items.push({
        kind: "image",
        ink: true,
        source: await load(paper.comic.image),
      });
      heading(`Randall Munroe · CC BY-NC 2.5\nxkcd.com/${paper.comic.num}`);
    }
  }
  rule();
  items.push(stamp(edition, day));
  rule();
  heading("Printed on PaperOS");
  if ("fortune" in paper && paper.fortune) {
    items.push({ kind: "rule" });
    heading("TEAR HERE / YOUR FORTUNE");
    items.push({
      kind: "text",
      value: paper.fortune,
      align: "center",
      face: "Handwritten",
      size: 26,
    });
  }
  return items;
}
