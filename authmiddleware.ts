import session from "express-session";
import type { Request, Response, NextFunction } from "express";

// Extend the session type
declare module "express-session" {
    interface SessionData {
        userId?: number | string;
    }
}


// this is the AuthMiddleware 
export function requireAuth(req: Request, res: Response, next: NextFunction) {
    // check weather session contain userId or not 
    

    // if missing then response should be 401req.session.userId == null
    if (req.session.userId == null){
        return res.status(401).json({
            message : "please login first!!"
        })
    }
    next()
    //otherwise call next
}



const secret = process.env.SESSION_SECRET;

if (!secret) {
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