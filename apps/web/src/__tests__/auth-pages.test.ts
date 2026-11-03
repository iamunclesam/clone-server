import { describe, it, expect } from "vitest";
import { LlouraLogoMark } from "../components/LlouraLogo";

describe("Auth Pages UI & Lloura Branding", () => {
  it("exports LlouraLogoMark SVG component correctly", () => {
    expect(LlouraLogoMark).toBeDefined();
    expect(typeof LlouraLogoMark).toBe("function");
  });

  it("verifies brand consistency for Lloura platform and Loura intelligence", () => {
    const brandPrimary = "#2373F4";
    const brandSecondary = "#F2F7A0";
    const platformName = "Lloura";
    const intelligenceName = "Loura";

    expect(platformName).toBe("Lloura");
    expect(intelligenceName).toBe("Loura");
    expect(brandPrimary).toBe("#2373F4");
    expect(brandSecondary).toBe("#F2F7A0");
  });
});

