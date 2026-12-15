import session from "express-session";

declare module "express-session" {
    interface SessionData {
        userId : number | string;
    }
}

const secret = process.env.SESSION_SECRET;

if (!secret){
    throw new Error("SESSION_SECRET is missing")
}

export const sessionMiddleware = session({
    secret,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 1000 * 60 * 60 * 24 * 3
    }
});