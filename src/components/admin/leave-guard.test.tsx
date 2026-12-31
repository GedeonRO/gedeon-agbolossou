import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { LeaveGuard } from "./leave-guard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));

test("nothing is asked while no link was held back", () => {
  expect(renderToStaticMarkup(<LeaveGuard />)).toBe("");
});
