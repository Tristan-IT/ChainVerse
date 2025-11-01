import type { Handler } from '@netlify/functions';
import { getSession } from './_session';
import { withDb } from './_db';
import { createVerificationToken, emailDomainLooksValid, sendVerificationEmail } from './_email';
import { isDisposableGuest, promoteGuestIfNeeded } from './_user-utils';

const mapTradingSnapshot = (raw: any) => {
  if (!raw) {
    return {
      kycStatus: 'pending',
      manualReviewRequired: false,
      tradingEnabled: false,
      lastUpdatedAt: null,
      kycProfile: null,
      complianceLog: [],
    };
  }

  const kycProfile = raw.kycProfile || null;

  return {
    kycStatus: raw.kycStatus === 'verified' || raw.kycStatus === 'rejected' || raw.kycStatus === 'submitted' ? raw.kycStatus : 'pending',
    manualReviewRequired: !!raw.manualReviewRequired,
    tradingEnabled: !!raw.tradingEnabled,
    lastUpdatedAt: raw.lastUpdatedAt ? new Date(raw.lastUpdatedAt).toISOString() : null,
    kycProfile: kycProfile ? {
      legalName: typeof kycProfile.legalName === 'string' ? kycProfile.legalName : null,
      country: typeof kycProfile.country === 'string' ? kycProfile.country : null,
      documentType: typeof kycProfile.documentType === 'string' ? kycProfile.documentType : null,
      documentLastFour: typeof kycProfile.documentLastFour === 'string' ? kycProfile.documentLastFour : null,
      dateOfBirth: typeof kycProfile.dateOfBirth === 'string' ? kycProfile.dateOfBirth : null,
      submittedAt: kycProfile.submittedAt ? new Date(kycProfile.submittedAt).toISOString() : null,
      note: typeof kycProfile.note === 'string' ? kycProfile.note : null,
    } : null,
    complianceLog: Array.isArray(raw.complianceLog)
      ? raw.complianceLog.slice(-10).map((entry: any) => ({
        event: typeof entry?.event === 'string' ? entry.event : 'unknown',
        at: entry?.at ? new Date(entry.at).toISOString() : null,
        note: typeof entry?.note === 'string' ? entry.note : null,
      }))
      : [],
  };
};

function isEmail(v: any) { return typeof v === 'string' && /[^@\s]+@[^@\s]+\.[^@\s]+/.test(v); }

export const handler: Handler = async (event) => {
  try {
    const { session, setCookie } = await getSession(event);
    if (event.httpMethod === 'GET') {
      const user = await withDb(async (db) => {
        const users = db.collection('users');
        const accounts = db.collection('accounts');
        const doc = await users.findOne({ sid: session.sid });
        if (!doc) return null;
        await promoteGuestIfNeeded(users, doc, accounts);
        if (isDisposableGuest(doc)) {
          await users.deleteOne({ _id: doc._id }).catch(() => {});
          return null;
        }
        return doc;
      });
      const data = user ? {
        id: String(user._id),
        email: user.email || null,
        username: user.username || null,
        avatar: user.avatar || null,
        preferences: user.preferences || null,
        flow: user.flow ? {
          address: user.flow.address || null,
          network: user.flow.network === 'mainnet' ? 'mainnet' : 'testnet',
          providerName: user.flow.providerName || null,
          providerIcon: user.flow.providerIcon || null,
          linkedAt: user.flow.linkedAt ? new Date(user.flow.linkedAt).toISOString() : null,
        } : null,
        trading: mapTradingSnapshot(user.trading || null)
      } : null;
      return { statusCode: 200, headers: setCookie ? { 'Set-Cookie': setCookie } : undefined, body: JSON.stringify({ data }) };
    }
    if (event.httpMethod === 'PUT' || event.httpMethod === 'POST') {
      const input = (() => { try { return JSON.parse(event.body || '{}'); } catch { return {}; } })();
      const result = await withDb(async (db) => {
        const users = db.collection('users');
        const accounts = db.collection('accounts');
        const existing = await users.findOne({ sid: session.sid });
        if (!existing) return { ok: false, error: 'not_found' } as const;
        const effectiveType = await promoteGuestIfNeeded(users, existing, accounts);
        if (isDisposableGuest(existing)) {
          await users.deleteOne({ _id: existing._id }).catch(() => {});
          return { ok: false, error: 'not_found' } as const;
        }
        if (!effectiveType || effectiveType === 'guest') {
          return { ok: false, error: 'not_found' } as const;
        }
        const patch: any = { updatedAt: new Date() };
        let verification: null | { email: string; username?: string | null; token: string } = null;

        if (typeof input.username === 'string') patch.username = input.username;

        if (typeof input.email === 'string') {
          const nextEmail = input.email.toLowerCase().trim();
          if (nextEmail !== (existing.email || '').toLowerCase()) {
            if (!isEmail(nextEmail)) return { ok: false, error: 'invalid_email' } as const;
            const domainOk = await emailDomainLooksValid(nextEmail);
            if (!domainOk) return { ok: false, error: 'email_domain_invalid' } as const;
            const emailConflict = await users.findOne({ email: nextEmail, _id: { $ne: existing._id } });
            if (emailConflict) return { ok: false, error: 'email_in_use' } as const;
            const token = createVerificationToken();
            patch.email = nextEmail;
            patch.emailVerified = false;
            patch.emailVerificationTokenHash = token.hash;
            patch.emailVerificationExpires = token.expiresAt;
            verification = { email: nextEmail, username: patch.username || existing.username || null, token: token.token };
          }
        }

        if (typeof input.avatar === 'string') patch.avatar = input.avatar;
        if (input.preferences && typeof input.preferences === 'object') patch.preferences = input.preferences;

        if (input.flow && typeof input.flow === 'object') {
          const reqFlow = input.flow as any;
          const nextAddress = typeof reqFlow.address === 'string' ? reqFlow.address.trim().toLowerCase() : null;
          const nextNetwork = reqFlow.network === 'mainnet' ? 'mainnet' : 'testnet';
          const providerName = typeof reqFlow.providerName === 'string' ? reqFlow.providerName : null;
          const providerIcon = typeof reqFlow.providerIcon === 'string' ? reqFlow.providerIcon : null;
          const same = nextAddress && existing.flow && existing.flow.address === nextAddress && existing.flow.network === nextNetwork;
          patch.flow = {
            address: nextAddress,
            network: nextNetwork,
            providerName,
            providerIcon,
            linkedAt: nextAddress ? (same && existing.flow?.linkedAt ? existing.flow.linkedAt : new Date()) : null,
          };
        }

        await users.updateOne({ _id: existing._id }, { $set: patch });
        return { ok: true, verification } as const;
      });

      if (!result.ok) {
        const status = result.error === 'invalid_email' || result.error === 'email_domain_invalid' ? 400
          : result.error === 'email_in_use' ? 409
          : 404;
        return {
          statusCode: status,
          headers: setCookie ? { 'Set-Cookie': setCookie } : undefined,
          body: JSON.stringify({ error: result.error })
        };
      }

      if (result.verification) {
        await sendVerificationEmail({
          email: result.verification.email,
          username: result.verification.username || null,
          token: result.verification.token,
          eventHeaders: event.headers as Record<string, string | undefined>
        });
      }

      return { statusCode: 200, headers: setCookie ? { 'Set-Cookie': setCookie } : undefined, body: JSON.stringify({ ok: true, emailReverify: !!result.verification }) };
    }
    return { statusCode: 405, body: JSON.stringify({ error: 'method_not_allowed' }) };
  } catch (e: any) {
    return { statusCode: 500, body: JSON.stringify({ error: 'internal', details: e.message || String(e) }) };
  }
};
