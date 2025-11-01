import type { Handler } from '@netlify/functions';
import { getSession } from './_session';
import { withDb } from './_db';
import { ObjectId } from 'mongodb';
import { inferUserType, isDisposableGuest, promoteGuestIfNeeded } from './_user-utils';
import { createHash } from 'crypto';

const ALLOWED_DOC_TYPES = new Set(['passport', 'national_id', 'drivers_license']);

const sanitizeString = (value: unknown, maxLength: number) => {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, Math.max(0, maxLength));
};

const normalizeCountry = (value: unknown) => {
  if (typeof value !== 'string') return '';
  const cc = value.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(cc) ? cc : '';
};

const presentTrading = (raw: any) => {
  const kycProfile = raw?.kycProfile || null;
  return {
    kycStatus: raw?.kycStatus === 'verified' || raw?.kycStatus === 'rejected' || raw?.kycStatus === 'submitted' ? raw.kycStatus : 'pending',
    manualReviewRequired: !!raw?.manualReviewRequired,
    tradingEnabled: !!raw?.tradingEnabled,
    lastUpdatedAt: raw?.lastUpdatedAt ? new Date(raw.lastUpdatedAt).toISOString() : null,
    kycProfile: kycProfile ? {
      legalName: typeof kycProfile.legalName === 'string' ? kycProfile.legalName : null,
      country: typeof kycProfile.country === 'string' ? kycProfile.country : null,
      documentType: typeof kycProfile.documentType === 'string' ? kycProfile.documentType : null,
      documentLastFour: typeof kycProfile.documentLastFour === 'string' ? kycProfile.documentLastFour : null,
  submittedAt: kycProfile.submittedAt ? new Date(kycProfile.submittedAt).toISOString() : null,
  dateOfBirth: typeof kycProfile.dateOfBirth === 'string' ? kycProfile.dateOfBirth : null,
      note: typeof kycProfile.note === 'string' ? kycProfile.note : null,
    } : null,
    complianceLog: Array.isArray(raw?.complianceLog)
      ? raw.complianceLog.slice(-10).map((entry: any) => ({
        event: typeof entry?.event === 'string' ? entry.event : 'unknown',
        at: entry?.at ? new Date(entry.at).toISOString() : null,
        note: typeof entry?.note === 'string' ? entry.note : null,
      }))
      : [],
  };
};

const clientIpFromEvent = (event: any) => {
  const headers = (event?.headers || {}) as Record<string, string | undefined>;
  return headers['x-nf-client-connection-ip'] || headers['client-ip'] || headers['x-forwarded-for'] || null;
};

export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
      body: '',
    };
  }

  try {
    const { session, setCookie } = await getSession(event);
    const respond = (statusCode: number, body: unknown) => ({
      statusCode,
      headers: {
        'Content-Type': 'application/json',
        ...(setCookie ? { 'Set-Cookie': setCookie } : {}),
      },
      body: JSON.stringify(body),
    });

    const { statusCode, payload } = await withDb(async (db) => {
      const users = db.collection('users');
      const accounts = db.collection('accounts');
      let user: any = null;

      if (session.userId) {
        try {
          user = await users.findOne({ _id: new ObjectId(session.userId) });
        } catch {
          user = null;
        }
      }

      if (!user) {
        user = await users.findOne({ sid: session.sid });
      }

      if (!user) {
        return { statusCode: 401, payload: { error: 'unauthorized' } } as const;
      }

      const effectiveType = await promoteGuestIfNeeded(users, user, accounts) || inferUserType(user);

      if (isDisposableGuest(user) || !user._id || effectiveType === 'guest') {
        if (user?._id) {
          await users.deleteOne({ _id: user._id }).catch(() => {});
        }
        return { statusCode: 401, payload: { error: 'unauthorized' } } as const;
      }

      const method = event.httpMethod.toUpperCase();

      if (method === 'GET') {
        return { statusCode: 200, payload: { data: presentTrading(user.trading || null) } } as const;
      }

      if (method !== 'POST') {
        return { statusCode: 405, payload: { error: 'method_not_allowed' } } as const;
      }

      const body = (() => {
        try {
          return JSON.parse(event.body || '{}');
        } catch {
          return {};
        }
      })() as Record<string, unknown>;

      const action = typeof body.action === 'string' ? body.action : 'submit';

      if (action !== 'submit') {
        return { statusCode: 400, payload: { error: 'unsupported_action' } } as const;
      }

      const profile = (body.profile || {}) as Record<string, unknown>;
      const legalName = sanitizeString(profile.legalName, 120);
      const country = normalizeCountry(profile.country);
      const documentTypeRaw = typeof profile.documentType === 'string' ? profile.documentType.trim().toLowerCase() : '';
      const documentIdRaw = sanitizeString(profile.documentId, 64);
      const dateOfBirth = sanitizeString(profile.dateOfBirth, 32);
      const note = sanitizeString(profile.note, 240);

      if (!legalName) {
        return { statusCode: 400, payload: { error: 'invalid_legal_name' } } as const;
      }
      if (!country) {
        return { statusCode: 400, payload: { error: 'invalid_country' } } as const;
      }
      if (!ALLOWED_DOC_TYPES.has(documentTypeRaw)) {
        return { statusCode: 400, payload: { error: 'invalid_document_type' } } as const;
      }
      if (documentIdRaw.length < 6) {
        return { statusCode: 400, payload: { error: 'invalid_document_id' } } as const;
      }

      const now = new Date();
      const documentHash = createHash('sha256')
        .update(`${documentIdRaw}::${user._id?.toString?.() || ''}`)
        .digest('hex');
      const documentLastFour = documentIdRaw.slice(-4).toUpperCase();
      const existingLog = Array.isArray(user.trading?.complianceLog) ? user.trading.complianceLog.slice(-24) : [];
      existingLog.push({
        event: 'kyc_submit',
        at: now,
        note: null,
        ip: clientIpFromEvent(event),
      });

      const nextTrading = {
        ...(user.trading || {}),
        kycStatus: 'submitted',
        manualReviewRequired: false,
        tradingEnabled: false,
        lastUpdatedAt: now,
        kycProfile: {
          legalName,
          country,
          documentType: documentTypeRaw,
          documentLastFour,
          dateOfBirth: dateOfBirth || null,
          submittedAt: now,
          note: note || null,
          documentHash,
        },
        complianceLog: existingLog,
      };

      await users.updateOne({ _id: user._id }, {
        $set: {
          trading: nextTrading,
          updatedAt: now,
        },
      });

      return { statusCode: 200, payload: { ok: true, data: presentTrading(nextTrading) } } as const;
    });

    return respond(statusCode, payload);
  } catch (error: any) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'internal', detail: error?.message || String(error) }),
    };
  }
};
