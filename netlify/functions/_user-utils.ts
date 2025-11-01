import { Collection, ObjectId } from 'mongodb';

export type RawUserDocument = {
  _id?: ObjectId;
  sid?: string;
  type?: unknown;
  email?: unknown;
  passwordHash?: unknown;
  flow?: { address?: unknown } | null;
};

export function isGuestType(doc: RawUserDocument | null | undefined): boolean {
  return !!(doc && typeof doc.type === 'string' && doc.type === 'guest');
}

export function hasIdentity(doc: RawUserDocument | null | undefined): boolean {
  if (!doc || typeof doc !== 'object') return false;
  if (typeof doc.email === 'string' && doc.email.trim()) return true;
  if (typeof doc.passwordHash === 'string' && doc.passwordHash) return true;
  const flow = doc.flow;
  if (flow && typeof flow === 'object' && flow !== null) {
    const address = (flow as { address?: unknown }).address;
    if (typeof address === 'string' && address.trim()) {
      return true;
    }
  }
  return false;
}

export function isDisposableGuest(doc: RawUserDocument | null | undefined): boolean {
  return isGuestType(doc) && !hasIdentity(doc);
}

export function inferUserType(doc: RawUserDocument | null | undefined): string {
  if (!doc || typeof doc !== 'object') return 'guest';
  const storedType = typeof doc.type === 'string' ? doc.type : null;
  if (storedType && storedType !== 'guest') return storedType;
  if (typeof doc.passwordHash === 'string' && doc.passwordHash) return 'local';
  if (typeof doc.email === 'string' && doc.email.trim()) return 'local';
  if (doc.flow && typeof doc.flow === 'object' && doc.flow !== null) {
    const address = (doc.flow as { address?: unknown }).address;
    if (typeof address === 'string' && address.trim()) return 'local';
  }
  return 'guest';
}

export async function promoteGuestIfNeeded(
  users: Collection<any>,
  doc: RawUserDocument | null | undefined,
  accounts?: Collection<any>
): Promise<string> {
  if (!doc || typeof doc !== 'object') return 'guest';
  let nextType = inferUserType(doc);
  const currentType = typeof doc.type === 'string' ? doc.type : undefined;

  if (nextType === 'guest' && doc._id && accounts) {
    try {
      const linked = await accounts.findOne({ userId: doc._id });
      if (linked) {
        nextType = 'oauth';
      }
    } catch {
      // ignore lookup failures and fall back to heuristics
    }
  }

  if (doc._id && nextType !== 'guest' && nextType !== currentType) {
    await users.updateOne(
      { _id: doc._id },
      { $set: { type: nextType, updatedAt: new Date() } }
    ).catch(() => {});
    (doc as any).type = nextType;
  }

  return nextType;
}
