import type { Handler } from '@netlify/functions';

export const handler: Handler = async () => {
  const mongoUri = !!process.env.MONGODB_URI;
  const mongoDb = !!process.env.MONGODB_DB;
  const googleOk = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  const githubOk = !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
  const redirectBase = process.env.OAUTH_REDIRECT_BASE || null;
  return {
    statusCode: 200,
    body: JSON.stringify({
      mongo: mongoUri && mongoDb,
      oauth: { google: googleOk, github: githubOk },
      redirectBase,
    })
  };
};
