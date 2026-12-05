import { afterEach, describe, expect, it, vi } from "vitest";
import { HER_BODY_DEFAULT, bodyUrl, playerBody, remoteBody } from "./herBody";

const at = (path: string, env: string) => {
  const u = new URL(path, "https://play.tethos.ca");
  vi.stubGlobal("location", { search: u.search, pathname: u.pathname });
  vi.stubEnv("NODE_ENV", env);
};
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("the body switch (lane body-push)", () => {
  it("is off until David's go: production keeps today's body", () => {
    expect(HER_BODY_DEFAULT).toBe(false);
    at("/student/dashboard", "production");
    expect(playerBody()).toBeNull();
  });
  it("lets dev pick a body with ?body=, and ignores it in production", () => {
    at("/student/dashboard?body=girl", "development");
    expect(playerBody()).toBe("girl");
    at("/student/dashboard?body=old", "development");
    expect(playerBody()).toBeNull();
    at("/student/dashboard?body=girl", "production");
    expect(playerBody()).toBe(HER_BODY_DEFAULT ? "girl" : null);
  });
  it("draws other players on the switch's body: today's while it is off, never the dev default's boy build", () => {
    at("/student/dashboard", "production");
    expect(remoteBody()).toBe(HER_BODY_DEFAULT ? "girl" : null);
    at("/student/dashboard", "development");
    expect(remoteBody()).toBe(HER_BODY_DEFAULT ? "girl" : null);
    at("/student/dashboard?body=girl", "development");
    expect(remoteBody()).toBe("girl");
    at("/student/dashboard?body=old", "development");
    expect(remoteBody()).toBeNull();
    at("/student/apply/portal?preview=1", "production");
    expect(remoteBody()).toBeNull();
  });
  it("serves her clip file from the dev route in dev and from public in production", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(bodyUrl("girl")).toBe("/api/lab/r15/r15_dl_girl_g15_h115_clips.glb");
    vi.stubEnv("NODE_ENV", "production");
    expect(bodyUrl("girl")).toBe("/assets/characters/r15/r15_dl_girl_g15_h115_clips.glb");
  });
});
