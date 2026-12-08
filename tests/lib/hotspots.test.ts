import { expect, it } from "vitest";
import { editorKey, parseDots, parseOutlines, toImagePoint } from "@/lib/hotspots";

const size = { width: 3840, height: 2160 };
const tri = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];

it("maps a click to image pixels, clamped", () => {
  const box = { left: 100, top: 50, width: 960, height: 540 };
  expect(toImagePoint({ x: 580, y: 320 }, box, size)).toEqual({ x: 1920, y: 1080 });
  expect(toImagePoint({ x: 0, y: 9999 }, box, size)).toEqual({ x: 0, y: 2160 });
});

it("parses outlines: known ids, closed polygons or empty", () => {
  const ids = new Set(["a", "b"]);
  expect(parseOutlines([{ id: "a", points: tri }, { id: "b", points: [] }], ids, size))
    .toEqual([{ id: "a", d: "M 0 0 L 10 0 L 10 10 Z" }, { id: "b", d: "" }]);
  for (const bad of [[{ id: "z", points: tri }], [{ id: "a", points: tri.slice(0, 2) }], [{ id: "a", points: tri }, { id: "a", points: tri }], "x", null])
    expect(parseOutlines(bad, ids, size)).toBeNull();
});

it("parses outlines only when every id is there", () => {
  const ids = new Set(["a", "b"]);
  expect(parseOutlines([{ id: "a", points: tri.slice(0, 2) }, { id: "b", points: [] }], ids, size)).toBeNull();
  expect(parseOutlines([{ id: "a", points: tri }], ids, size)).toBeNull();
  expect(parseOutlines([], ids, size)).toBeNull();
});

it("parses dots: one point inside the image, rounded", () => {
  const ids = new Set(["living", "bed"]);
  expect(parseDots([{ id: "living", points: [{ x: 10.4, y: 20.6 }] }, { id: "bed", points: [{ x: 3840, y: 0 }] }], ids, size))
    .toEqual([{ id: "living", x: 10, y: 21 }, { id: "bed", x: 3840, y: 0 }]);
  const one = (points: unknown) => [{ id: "living", points }, { id: "bed", points: [{ x: 1, y: 1 }] }];
  for (const bad of [one([]), one([{ x: 1, y: 1 }, { x: 2, y: 2 }]), one([{ x: 3841, y: 1 }]), one([{ x: 1, y: -1 }]), one([{ x: "1", y: 1 }]), [{ id: "z", points: [{ x: 1, y: 1 }] }], [...one([{ x: 1, y: 1 }]), ...one([{ x: 2, y: 2 }])], "x", null])
    expect(parseDots(bad, ids, size)).toBeNull();
});

it("parses dots only when every id is there", () => {
  const ids = new Set(["living", "bed"]);
  expect(parseDots([{ id: "living", points: [{ x: 1, y: 1 }] }], ids, size)).toBeNull();
  expect(parseDots([], ids, size)).toBeNull();
});

it("keys the editor on the render and the set of shape ids only", () => {
  const shapes = [{ id: "a", label: "A" }, { id: "b", label: "B" }];
  const key = editorKey({ src: "/x.png" }, shapes);
  expect(editorKey({ src: "/x.png" }, [...shapes].reverse())).toBe(key);
  expect(editorKey({ src: "/x.png" }, [{ id: "a", label: "Renamed" }, shapes[1]])).toBe(key);
  expect(editorKey({ src: "/x.png" }, [...shapes, { id: "c", label: "C" }])).not.toBe(key);
  expect(editorKey({ src: "/x.png" }, shapes.slice(1))).not.toBe(key);
  expect(editorKey({ src: "/y.png" }, shapes)).not.toBe(key);
});
