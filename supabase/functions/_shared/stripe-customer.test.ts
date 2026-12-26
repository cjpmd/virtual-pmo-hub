import { describe, expect, it, vi } from "vitest";
import { customerForCheckout, isMissingInStripe } from "./stripe-customer";

const io = (retrieve: () => Promise<{ id: string; deleted?: boolean }>) => ({
  retrieve: vi.fn(retrieve),
  create: vi.fn(async (_key: string) => ({ id: "cus_new" })),
  save: vi.fn(async (_id: string) => {}),
});
const missing = Object.assign(new Error("No such customer"), { code: "resource_missing" });

describe("customerForCheckout", () => {
  it("creates and stores a customer the first time", async () => {
    const x = io(async () => ({ id: "unused" }));
    expect(await customerForCheckout("org", null, x)).toEqual({ id: "cus_new", replaced: null });
    expect(x.retrieve).not.toHaveBeenCalled();
    expect(x.create).toHaveBeenCalledWith("customer-org");
    expect(x.save).toHaveBeenCalledWith("cus_new");
  });

  it("keeps a stored customer that Stripe still has", async () => {
    const x = io(async () => ({ id: "cus_old" }));
    expect(await customerForCheckout("org", "cus_old", x)).toEqual({ id: "cus_old", replaced: null });
    expect(x.create).not.toHaveBeenCalled();
    expect(x.save).not.toHaveBeenCalled();
  });

  it("replaces one Stripe doesn't have (test mode, then live)", async () => {
    const x = io(async () => {
      throw missing;
    });
    expect(await customerForCheckout("org", "cus_old", x)).toEqual({ id: "cus_new", replaced: "cus_old" });
    expect(x.create).toHaveBeenCalledWith("customer-org-after-cus_old");
    expect(x.save).toHaveBeenCalledWith("cus_new");
  });

  it("replaces a deleted one", async () => {
    const x = io(async () => ({ id: "cus_old", deleted: true }));
    expect((await customerForCheckout("org", "cus_old", x)).id).toBe("cus_new");
  });

  it("never replaces a customer because Stripe is down or the key is wrong", async () => {
    const x = io(async () => {
      throw Object.assign(new Error("down"), { code: "api_error" });
    });
    await expect(customerForCheckout("org", "cus_old", x)).rejects.toThrow("down");
    expect(x.create).not.toHaveBeenCalled();
    expect(x.save).not.toHaveBeenCalled();
  });
});

describe("isMissingInStripe", () => {
  it("only matches Stripe's missing-record code", () => {
    expect(isMissingInStripe(missing)).toBe(true);
    expect(isMissingInStripe(new Error("x"))).toBe(false);
    expect(isMissingInStripe(null)).toBe(false);
  });
});
