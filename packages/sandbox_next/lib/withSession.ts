import {
  GetServerSidePropsContext,
  GetServerSidePropsResult,
  NextApiHandler,
  NextApiRequest,
  NextApiResponse,
} from "next";
import { getIronSession, type IronSession, type SessionOptions } from "iron-session";
import {
  JsonTree, ZipConfig
} from "@react-awesome-query-builder/core";
import { nanoid } from "nanoid";
import { IncomingMessage } from "http";
import { Redis } from "@upstash/redis";
import jsonfile from "jsonfile";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";

// API to manage session data + wrappers to enable session for routes and SSR

export type SessionData = {
  jsonTree?: JsonTree;
  zipConfig?: ZipConfig;
};
type SessionIdentity = {
  id?: string;
};
type Session = IronSession<SessionIdentity>;
type SessionRequest = IncomingMessage & { session: Session };

// Wrappers

// iron-session refuses a password shorter than 32 characters.
const MIN_SESSION_PASSWORD_LENGTH = 32;

// Generated once per process, and only when nothing was configured. A local
// run then seals cookies with a secret that is not in the source, and a new
// process gets a new one.
let devSessionPassword: string | undefined;

function sessionPassword(): string {
  const configured = process.env.SESSION_PASSWORD;
  if (configured && configured.length >= MIN_SESSION_PASSWORD_LENGTH) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_PASSWORD must be set to at least 32 characters before the sandbox starts",
    );
  }
  devSessionPassword ??= randomBytes(MIN_SESSION_PASSWORD_LENGTH).toString("hex");
  return devSessionPassword;
}

// Built when a request needs a session, not when the module loads. Next.js
// imports this file while collecting page data, and that build has no
// SESSION_PASSWORD; the check still runs for a real request.
function sessionOptions(): SessionOptions {
  return {
    cookieName: "raqb_sandbox",
    password: sessionPassword(),
    // secure: true should be used in production (HTTPS) but can't be used in development (HTTP)
    cookieOptions: {
      secure: process.env.NODE_ENV === "production",
    },
  };
}

export function withSessionRoute(handler: NextApiHandler) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    req.session = await getIronSession<SessionIdentity>(req, res, sessionOptions());
    return handler(req, res);
  };
}

export function withSessionSsr<
  P extends { [key: string]: unknown } = { [key: string]: unknown },
>(
  handler: (
    context: GetServerSidePropsContext & { req: SessionRequest },
  ) => GetServerSidePropsResult<P> | Promise<GetServerSidePropsResult<P>>,
) {
  return async (context: GetServerSidePropsContext) => {
    const { req, res } = context;
    const session = await getIronSession<SessionIdentity>(req, res, sessionOptions());
    return handler({ ...context, req: Object.assign(req, { session }) });
  };
}

declare module "next" {
  interface NextApiRequest {
    session: Session;
  }
}


// Manage session data storage - Redis or local tmp file

const redis = process.env.UPSTASH_REDIS_REST_URL ? new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
}) : null;

export const saveSessionData = async (req: SessionRequest, newData: SessionData) => {
  const { session } = req;
  if (!session.id) {
    session.id = nanoid();
    await session.save();
  }
  const sid = session.id;

  if (redis) {
    let data = await getSessionData(req);
    if (!data) {
      data = {};
      await redis.json.set(`sessions.${sid}`, "$", data);
    }
    if (newData.jsonTree) {
      await redis.json.set(`sessions.${sid}`, "$.jsonTree", newData.jsonTree as any as Record<string, unknown>);
    }
    if (newData.zipConfig) {
      await redis.json.set(`sessions.${sid}`, "$.zipConfig", newData.zipConfig);
    }
  } else {
    const data = {
      ...(await getSessionData(req)),
      ...newData,
    };
    jsonfile.writeFileSync(`/tmp/sessions_${sid}`, data);
  }
};

export const getSessionData = async (req: SessionRequest): Promise<SessionData> => {
  const sid = req.session.id;
  if (!sid) return {};
  if (redis) {
    return await redis.json.get(`sessions.${sid}`) as SessionData;
  } else {
    return existsSync(`/tmp/sessions_${sid}`) ? jsonfile.readFileSync(`/tmp/sessions_${sid}`) as SessionData : {};
  }
};
