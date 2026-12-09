import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Valores falsos e únicos: se aparecerem num log, o log vaza dado pessoal.
const FAKE_USER = {
  id: "user-fake-id",
  givenName: "Fulano",
  surName: "Detal",
  bloodType: "O+",
  email: "fake-pii@example.invalid",
  phone: "+5500900000000",
  document: "00000000191",
  gender: "O",
};
const PII = [FAKE_USER.email, FAKE_USER.phone, FAKE_USER.document, "Fulano Detal"];

const { useHemocioneUserAuth, getMe } = vi.hoisted(() => ({
  useHemocioneUserAuth: vi.fn(),
  getMe: vi.fn(),
}));

vi.mock("~/server/services/auth", () => ({ useHemocioneUserAuth }));
vi.mock("~/server/services/hemocioneId", () => ({ getMe }));
vi.mock("~/server/models/formResponse", () => {
  class FormResponse {
    data: Record<string, unknown>;
    constructor(data: Record<string, unknown>) {
      this.data = data;
    }
    async save() {}
    toObject() {
      return { _id: "form-fake-id", ...this.data };
    }
  }
  return { FormResponse, FormResponseSchema: {}, formChannels: ["site"] };
});

vi.stubGlobal("defineEventHandler", (handler: unknown) => handler);
vi.stubGlobal("readBody", async () => ({}));
vi.stubGlobal("createError", (e: unknown) => Object.assign(new Error("err"), e));

const spies: ReturnType<typeof vi.spyOn>[] = [];

function loggedText() {
  return spies
    .flatMap((spy) => spy.mock.calls)
    .map((args) => JSON.stringify(args))
    .join("\n");
}

beforeEach(() => {
  useHemocioneUserAuth.mockReturnValue(FAKE_USER);
  getMe.mockResolvedValue({ birthDate: "1990-01-01", donations: [] });
  for (const method of ["log", "info", "warn", "error", "debug"] as const) {
    spies.push(vi.spyOn(console, method).mockImplementation(() => {}));
  }
});

afterEach(() => {
  spies.splice(0).forEach((spy) => spy.mockRestore());
});

describe("POST /api/v1/formResponse — logs sem dado pessoal (B2)", () => {
  it("não loga documento, telefone, e-mail nem nome do usuário do token", async () => {
    const { default: handler } = await import("./index.post");
    const event = {
      headers: new Headers({ Authorization: "Bearer fake-token" }),
    };

    const result = await (handler as (e: unknown) => Promise<unknown>)(event);

    expect(result).toMatchObject({ _id: "form-fake-id" });
    const text = loggedText();
    for (const value of PII) {
      expect(text).not.toContain(value);
    }
  });
});
