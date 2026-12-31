import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, test } from "vitest";

// The owner's rule: every control is a component drawn by the site, never a
// widget drawn by the browser (lists to pick from, date pickers, radio
// buttons, check boxes, folding blocks, progress bars, the browser's own
// confirmation boxes). Text fields are drawn by the site's styles and stay.
const NATIVE: [RegExp, string][] = [
  [/<(select|option|datalist|details|summary|dialog|progress|meter)\b/, "an element the browser draws"],
  [/type="(date|time|datetime-local|month|week|color|radio|checkbox|range|number)"/, "a field the browser draws"],
  [/(^|[^.\w])(confirm|alert|prompt)\(/, "a box the browser draws"],
];

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name) ? [path] : [];
  });
}

const root = join(process.cwd(), "src");
const files = sources(root).map((path) => ({ name: relative(root, path), lines: readFileSync(path, "utf8").split("\n") }));

test("no page uses a control drawn by the browser", () => {
  expect(files.length).toBeGreaterThan(30);
  const found = files.flatMap(({ name, lines }) =>
    lines.flatMap((line, index) =>
      NATIVE.filter(([pattern]) => pattern.test(line)).map(([, what]) => `${name}:${index + 1} — ${what}: ${line.trim()}`),
    ),
  );
  expect(found).toEqual([]);
});

// The system's file chooser cannot be drawn by the site. The field that opens
// it is never shown: a button of the site opens it.
test("a file field is never shown", () => {
  const shown = files.flatMap(({ name, lines }) =>
    lines.flatMap((line, index) =>
      /type="file"/.test(line) && !/type="file" hidden\b/.test(line) ? [`${name}:${index + 1}: ${line.trim()}`] : [],
    ),
  );
  expect(shown).toEqual([]);
});

// The tag an attribute belongs to: the nearest one opened before it.
function ownerTag(lines: string[], index: number, column: number): string {
  for (let at = index; at >= 0; at--) {
    const text = at === index ? lines[at].slice(0, column) : lines[at];
    const opened = text.match(/<[A-Za-z][\w.]*/g);
    if (opened) return opened[opened.length - 1].slice(1);
  }
  return "";
}

// In the admin, a hint on hover and a missing field are also said by the
// site: no `title` and no `required` on an element (a component may have a
// property of that name).
test("the admin shows no tooltip or validation bubble of the browser", () => {
  const admin = files.filter(({ name }) => name.startsWith("components/admin/") || name.startsWith("app/backoffice/"));
  expect(admin.length).toBeGreaterThan(20);
  const found = admin.flatMap(({ name, lines }) =>
    lines.flatMap((line, index) => {
      const attribute = line.match(/(?<=^|\s)(title=|required(?=[\s/>]|$))/);
      if (!attribute || /^\s*(\/\/|\*|\{\/\*)/.test(line)) return [];
      const tag = ownerTag(lines, index, attribute.index ?? 0);
      return /^[a-z]/.test(tag) ? [`${name}:${index + 1} <${tag}>: ${line.trim()}`] : [];
    }),
  );
  expect(found).toEqual([]);
});
