import { expect, it } from "vitest";
import pkg from "../../package.json";

// devBypassEmail trusts the Host header, so `next dev` must not accept LAN peers that forge `Host: localhost`.
it("binds next dev to loopback only", () => {
  expect(pkg.scripts.dev).toContain("-H 127.0.0.1");
});
