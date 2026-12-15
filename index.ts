const express = require("express");
import { sql } from "bun";
import session from "express-session";
const app = express();

app.use(express.json());

// ---------- In memory state --------

const USERS = [];
const STOCKS = [
  { id: 1, title: "AXIS BANK", symbol: "AXIS" },
  { id: 2, title: "HDFC BANK", symbol: "HDFC" },
  { id: 3, title: "TATA Steel", symbol: "TATA" },
];

const ORDERS = [];
const FILLS = [];
const BALANCES = {}  // { userId: { INR: {available, locked}, AXIS: {available, locked}, ... } }
const ORDERBOOK = {
  AXIS: { bids: {}, asks: {} },
  HDFC: { bids: {}, asks: {} },
  TATA: { bids: {}, asks: {} },
};

// ------------------- Auth ---------------------------------------
app.post("/signup", async (req, res) => {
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


app.post("/login", async (req, res) => {
  // 1. find user by username
  const { username, password } = req.body ?? {}
  // 2. compare hashed password
  const hashPassword = await sql`SELECT password FROM users_table WHERE username = ${username} LIMIT 1 `
  const isValid = Bun.password.verify(password, hashPassword);

  if (typeof password === null) {
    res.status(403).json({
      message: "Please enter your password!!"
    }); return
  };

  if (!isValid) {
    res.status(403).json({
      message: "Username or password is incorrect!!"
    }); return
  }
  // 3. return JWT / session token
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET is missing!!")
  };

  app.use(session({
    secret: secret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true, // i don't want that from the frontend anyone read the session cookie
      secure: process.env.NODE_ENV === "production",  // i only wants that it travel on HTTPS not on HTTP
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24 * 3   
    }
  }));



});

// --- Orders ---
app.post("/order", (req, res) => {
  // body: { userId, side: "BUY"|"SELL", type: "LIMIT"|"MARKET", symbol, price?, qty }
  // 1. validate input + stock exists
  // 2. check + lock balance (INR for BUY, stock for SELL)
  // 3. run matching engine against opposite side of ORDERBOOK
  // 4. write fills to FILLS, update filledQty + status on ORDERS
  // 5. if leftover qty and LIMIT, rest on book; if MARKET, cancel remainder
  // 6. settle balances on each fill (move locked -> other asset's available)
});

app.delete("/order/:orderId", (req, res) => {
  // 1. find order, check ownership
  // 2. remove from ORDERBOOK price level
  // 3. unlock remaining reserved balance
  // 4. mark status = CANCELLED
});

app.get("/orders", (req, res) => {
  // query: ?status=OPEN  (or all)
  // return current user's orders
});

// --- Market data ---
app.get("/orderbook/:symbol", (req, res) => {
  // return aggregated depth — totalQty per price level for bids and asks
  // (don't expose individual userIds to other users)
});

app.get("/fills/:symbol", (req, res) => {
  // recent trades for this stock — the "tape"
});

app.get("/stocks", (req, res) => {
  res.json(STOCKS);
});


// --- User data ---
app.get("/balance", (req, res) => {
  // return BALANCES[userId] for the authed user
});




app.listen(3000, () => console.log("CEX running on :3000"))