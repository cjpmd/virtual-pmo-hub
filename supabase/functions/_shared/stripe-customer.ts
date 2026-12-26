// Which Stripe customer a checkout uses. A stored customer number can stop existing: it was made
// with the test key and the live key is now in use, or it was deleted in the Stripe dashboard.
// Then a new customer is created, instead of every checkout failing with "No such customer".
// Any other Stripe error is thrown, so an outage or a bad key never replaces a good number.
// Plain TypeScript (no Deno globals) so it is unit-tested.

export function isMissingInStripe(err: unknown): boolean {
  return (err as { code?: unknown } | null)?.code === "resource_missing";
}

export interface CheckoutCustomerIo {
  /** Reads the customer from Stripe; deleted ones come back with `deleted: true`. */
  retrieve(id: string): Promise<{ id: string; deleted?: boolean | void }>;
  create(idempotencyKey: string): Promise<{ id: string }>;
  /** Stores the new number on the organisation's subscription row. */
  save(id: string): Promise<void>;
}

export async function customerForCheckout(
  organisationId: string,
  storedId: string | null | undefined,
  io: CheckoutCustomerIo,
): Promise<{ id: string; replaced: string | null }> {
  if (storedId) {
    try {
      const customer = await io.retrieve(storedId);
      if (!customer.deleted) return { id: customer.id, replaced: null };
    } catch (err) {
      if (!isMissingInStripe(err)) throw err;
    }
  }
  // Stripe replays a repeated key for a day, so a replacement needs a key of its own or it could
  // get the deleted customer back.
  const key = storedId ? `customer-${organisationId}-after-${storedId}` : `customer-${organisationId}`;
  const created = await io.create(key);
  await io.save(created.id);
  return { id: created.id, replaced: storedId ?? null };
}
