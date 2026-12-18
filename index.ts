const express = require("express");
import { sql } from "bun";
import session from "express-session";
import { sessionMiddleware, requireAuth } from "./authmiddleware";
import { type Request, type Response } from "express";
const app = express();

app.use(express.json());
app.use(sessionMiddleware);
// ---------- In memory state --------

type AssetBalance = {
  available: number;
  locked: number;
};
type UserBalance = Record<string, AssetBalance>;

const USERS = [];
const STOCKS = [
  { id: 1, title: "AXIS BANK", symbol: "AXIS" },
  { id: 2, title: "HDFC BANK", symbol: "HDFC" },
  { id: 3, title: "TATA Steel", symbol: "TATA" },
];

const ORDERS = [];
const FILLS = [];
const BALANCES: Partial<Record<string | number, UserBalance>> = {
  1: {INR : {
    available :  0, 
    locked :   0,
  }},
}; // { userId: { INR: {available, locked}, AXIS: {available, locked}, ... } }
const ORDERBOOK = {
  AXIS: { bids: {}, asks: {} },
  HDFC: { bids: {}, asks: {} },
  TATA: { bids: {}, asks: {} },
};

// ---------------------------------- Auth ---------------------------------------
app.post("/signup", async (req: Request, res: Response) => {
  const { username, password } = req.body ?? {};

  // 1. Validate input
  if (typeof username !== "string" || username.trim() === "") {
    return res.status(400).json({
      message: "Username is required"
    });
  }

  if (typeof password !== "string" || password.trim() === "") {
    return res.status(400).json({
      message: "Password is required"
    });
  }

  const cleanUsername = username.trim();

  try {
    // 2. Hash password
    const passwordHash = await Bun.password.hash(password);

    // 3. Insert user and prevent duplicate registration
    const [user] = await sql`
      INSERT INTO users_table (username, password)
      VALUES (${cleanUsername}, ${passwordHash})
      ON CONFLICT (username) DO NOTHING
      RETURNING id
    `;

    // 4. Check whether insertion succeeded
    if (!user) {
      return res.status(409).json({
        message: "Username already exists"
      });
    }

    const userId = user.id;

    // 5. Store user in memory
    USERS.push({
      id: userId,
      username: cleanUsername
    });

    // 6. Initialize balance
    BALANCES[userId] = {
      INR: {
        available: 0,
        locked: 0
      }
    };

    // 7. Send success response
    return res.status(201).json({
      message: "Registration successful"
    });

  } catch (err) {
    return res.status(500).json({
      message: "Unable to complete registration"
    });
  }
});


app.post("/login", async (req: Request, res: Response) => {
  // 1. find user by username
  const { username, password } = req.body ?? {}


  if (typeof username !== "string" || username.trim() === "") {
    return res.status(400).json({
      message: "Username is required"
    });
  }

  if (typeof password !== "string" || password.trim() === "") {
    return res.status(400).json({
      message: "Password is required"
    });
  }

  // 2. compare hashed password
  try {
    const [user] = await sql`
  SELECT id, password FROM users_table 
  WHERE username = ${username.trim()}
  LIMIT 1 `;
    if (!user) {
      return res.status(401).json({
        message: "Username or password is incorrect!!"
      })
    }
    const isValid = await Bun.password.verify(
      password,
      user.password
    );


    if (!isValid) {
      res.status(401).json({
        message: "Username or password is incorrect!!"
      }); return
    };
    // 3. Create and save authenticated session
    await new Promise<void>((resolve, reject) => {
      req.session.regenerate((err: unknown) => {
        if (err) {
          return reject(err);
        }
        resolve()
      })
    })
    req.session.userId = user.id;
    await new Promise<void>((resolve, reject) => {
      req.session.save((err: unknown) => {
        if (err) {
          return reject(err)
        }
        resolve()
      })
    });
    return res.status(200).json({
      message: "Login successful"
    });
  } catch (err: unknown) {
    return res.status(500).json({
      message: "Internal server error"
    })
  }
});

app.post("/logout", requireAuth, async (req: Request, res: Response) => {
  try {
    await new Promise<void>((resolve, reject) => {
      req.session.destroy((err: unknown) => {
        if (err) {
          return reject(err);
        }
        resolve();
      });
    });
    res.clearCookie("connect.sid", {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax"
    });
    res.status(200).json({
      messaage: "you had logged out successfully!!"
    })
  } catch (err) {
    res.status(403).json({
      message: "message login failed!!"
    })
  }
});

// ---------------- User data --------------------------------------
app.get("/balance", requireAuth, (req: Request, res: Response) => {
  // return BALANCES[userId] for the authed user
  try {
    const userId = req.session.userId;
    const balance = BALANCES[userId];
    res.status(200).json({ balance })
  } catch (err) {
    res.status(500).json({
      message: "Somethings went wrong, please try again!!"
    })
  }
});

app.post("/depost", requireAuth, (req: Request, res: Response) => {
  // body : {amount}  (fake money, for testing only)
  // 1. block this endpoint in production (dev only)
  // 2. get userId from the session (never from req.body)
  // 3. read amount from req.body
  // 4. validate amount: number, whole, positive, not NaN/Infinity -> else 400
  // 5. if BALANCES[userId] or its INR record doesn't exist (e.g. after a server restart), create it
  // 6. add amount to INR.available (don't touch locked)
  // 7. return the updated balance with a success status

});
// -------------------------------- Orders ------------------------------------------
app.post("/order", requireAuth, (req :Request, res : Response) => {
  // body: { userId, side: "BUY"|"SELL", type: "LIMIT"|"MARKET", symbol, price?, qty }
  // 1. validate input + stock exists
  // 2. check + lock balance (INR for BUY, stock for SELL)
  // 3. run matching engine against opposite side of ORDERBOOK
  // 4. write fills to FILLS, update filledQty + status on ORDERS
  // 5. if leftover qty and LIMIT, rest on book; if MARKET, cancel remainder
  // 6. settle balances on each fill (move locked -> other asset's available)
});


app.delete("/order/:orderId", (req : Request, res : Response) => {
  // 1. find order, check ownership
  // 2. remove from ORDERBOOK price level
  // 3. unlock remaining reserved balance
  // 4. mark status = CANCELLED
});

app.get("/orders", (req : Request, res : Response) => {
  // query: ?status=OPEN  (or all)
  // return current user's orders
});

// --- Market data ---
app.get("/orderbook/:symbol", (req : Request, res : Response) => {
  // return aggregated depth — totalQty per price level for bids and asks
  // (don't expose individual userIds to other users)
});

app.get("/fills/:symbol", (req : Request, res : Response) => {
  // recent trades for this stock — the "tape"
});

app.get("/stocks", (req : Request, res : Response) => {
  res.json(STOCKS);
});







app.listen(3000, () => console.log("CEX running on :3000"))