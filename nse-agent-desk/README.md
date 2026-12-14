# NSE Agent Desk

An AI stock research desk for the Indian market (NSE / Nifty 50). Four AI agents scan stocks, talk to each other one-to-one in real time, debate, and announce a final list of picks.

> Research tool only, not investment advice. Entry, stop-loss and target are research scenarios, not guaranteed prices. The scoring rules are simple technical signals and have not been backtested.

## Sector share (Positions, All my stocks)

**By sector** in All my stocks shows, for each sector you hold:

- **Share:** the part of your current value in that sector, with a bar that turns amber above 30%.
- **Invested and value now.**
- **Increase:** the gain or loss since you bought, in % and ₹.
- **Today's move.**

The line above the table names your best and weakest sector. Tap a sector to show only its stocks, and each stock line also shows its sector. Sectors come from the built-in lists and NSE's industry lists.

## Multibagger chances (Overview and Sharks)

After a run, **Multibagger chances** lists the stocks with the traits multi-baggers usually share, each scored out of 100. Expand a stock to see **Why it could multiply** and its **Risks**.

| Trait | Points |
|---|---|
| Room to grow (small company) | up to 18 |
| Profit growth (EPS) | up to 22 |
| Research desk: growth, profitability and valuation | up to 21 |
| Long-term view ACCUMULATE | 12 |
| Trend: turning up from a bottom or rising, charts bullish | up to 9 |
| Sector beating the Nifty | 5 |
| A big investor bought it today (NSE bulk/block deal) | 8 |

Points come off for shrinking profits, an expensive valuation, a weak long-term view, a falling price and thin trading. Stocks rated AVOID, red-flagged or illiquid are left out. Small caps, Nifty 500 or All NSE find the most. This is a research screen, not a forecast.

## Big Sharks (Sharks menu)

Profiles of India's best-known investors: Radhakishan Damani, Rakesh & Rekha Jhunjhunwala, Vijay Kedia, Ashish Kacholia, Dolly Khanna, Mukul Agrawal, Porinju Veliyath, Sunil Singhania, Ashish Dhawan, Anil Kumar Goel and Madhusudan Kela. For each one:

- **Who they are and how they invest**, for example Kedia's SMILE rule.
- **Long-held stakes** with live prices, only the widely reported long-standing ones. Stakes change every quarter, so there is a link to check the latest filing.
- **Their deals today** from NSE's bulk and block deals files, matched by the names they trade under (including their firms).
- **Your stocks that fit their style**: a rough screen over your last run's results using market cap, EPS growth, sector, momentum and the long-term view. These are not their actual picks.
- **All sharks' deals today**, plus the biggest bulk and block deals by anyone.

## Choose sectors (Analysis settings)

**Sectors** in Analysis settings opens a list of every sector with a search box. Tick the sectors to analyse, or use **Select all** (the default), **Select shown** (everything matching the search) or **Clear**. The run then covers only stocks in those sectors, on any list (Large, Mid, Small, Nifty 500, All NSE or My Stocks). On All NSE the sector is known for about 750 stocks; the rest count as *Other*. The choice is remembered in this browser.

## Bank check (stock report, Company tab)

When the stock is a bank, the Company tab shows a **Bank check** in place of the debt check. Banks are not judged on debt/equity, since deposits are what a bank lends out. Each bank is compared only with banks of its own kind: **Private**, **Public sector** or **Small finance**.

- **Score 0-100** in five parts. Asset quality is 25%: credit cost (money set aside for bad loans ÷ loans) and whether it is rising. Profitability is 30%: ROA, ROE, net interest margin, cost-to-income, and profit and operating profit growth. Funding is 15%: deposit growth against loan growth, credit-deposit ratio and cost of funds. Capital is 10%: equity ÷ assets and new shares issued. Value is 20%: P/B and P/E.
- **Rank** within the group, each figure next to the group median, four years of results, and the group's full ranking. Tap a peer to open it.
- **Flags:** Fundamentally strong, Undervalued, Improving, Sustainable growth, Positive or Negative quarter, Asset quality worsening, Margin pressure, Funding strain, Diluting shareholders.
- **Not in the data feed:** GNPA, NNPA, PCR, slippages, write-offs, restructured loans, CASA, LCR, CRAR, CET1, Tier 1/2 and RWA. These come from the bank's investor presentation. Banks with large subsidiaries are reported consolidated.

## Home page and Overview

- **`/` (home page):** what the desk does and why it helps: today's Nifty 50 (NSE), Sensex (BSE), Bank Nifty and gold with why each moved, the benefits, how the agents work, the whole team, data sources, who it's for, FAQ and a not-investment-advice notice.
- **`/dashboard` (Overview):** the research desk itself (run the agents, final picks, market cards). The sidebar's Overview link and the logo go here.

## Stock lists: from 3 stocks to every NSE share

The Universe setting on the Overview chooses what the agents scan:

| Choice | Stocks | How |
|---|---|---|
| Large / Mid / Small / All caps | 50 / 30 / 30 / 110 | Built-in lists, every stock researched in full |
| **Nifty 500** | ~500 | Official list from NSE (niftyindices.com), with each company's industry |
| **All NSE** | ~2,000+ | NSE's list of every main-board (EQ series) share |
| My Stocks | 3-150 | Your own list or saved groups |

For Nifty 500 and All NSE the server first runs a **quick scan**: one year of closing prices for 20 stocks per request (about 2 seconds for 2,000 stocks), scored on 1- and 3-month gains, distance from the 52-week high and the 50/200-day averages. Shares under ₹10 or with under ₹1 crore traded that day are left out. The **strongest 150** (setting **Full research**: 150, 250, 400, 600, 800, 1,000, 1,200 or **All**, which researches every stock with prices, including those under ₹10 or with under ₹1 Cr traded, flagged in the chat; only stocks listed under ~3 months (too little history) and ones with no prices that day are left out) then get the full 16-agent research, including a share kept for stocks turning up from a bottom (40 of 150, 67 of 250, 107 of 400). Only shares of ₹10 or more with at least ₹1 Cr traded that day qualify, so the full NSE list gives roughly 1,200 at most. On runs of 600+, the Black Points Analyst checks the 250 highest-scoring stocks that passed a scan (plus searched stocks and long swing candidates); picks only come from the top chart-checked stocks, which are always among them. A live 1,422-stock run (827 qualified) took 70 s. Big results (300+ rows) reach the browser as batches of 150 rows, with lighter records for stocks that are only Screener rows (`src/lib/result-size.ts`), and the stream sends a keep-alive every 15 s so networks don't drop it during quiet steps. A time guard keeps each run inside Vercel's 5-minute limit: prices must load within 140 s and fundamentals within 190 s; stocks not loaded by then are skipped and the chat says how many. The lists are downloaded once a day; if NSE can't be reached, the built-in 110 stocks are used and the agents' chat says so. `GET /api/universe?list=nifty500|allnse` shows the list size and where it came from.

## Current price, filters, copy and TradingView

- **Current price** on Final Picks (table and phone cards) and the Screener, with today's change. Delayed live prices come from `GET /api/quotes?symbols=…` (Yahoo, 20 stocks per request, kept 30 s), refreshed every minute while NSE is open. Without a quote the run's last close is shown. Positions, Sell check and Zerodha already show the current price.
- **Filters** on Final Picks and the Screener: **Buy zone** (price inside the best buy area), **Buy on dip** (up to 6% above it) and **Extended** (further above), each with a count, and **Show Top 3 / 5 / 10 / 15 / 20 / 25** (the Screener ranks by combined score).
- **Copy:** the copy icon next to every stock symbol (picks, screener, stock window, positions, Sell check, Zerodha) copies the NSE symbol.
- **TradingView:** the stock window and its chart have a TradingView button that opens the same stock's chart in a new tab (`NSE:SYMBOL`; `&` and `-` become `_`, e.g. `NSE:M_M`).

## Short swing and long swing (from the bottom)

Every run now gives two kinds of trade:

| Trade | Hold | Found by |
|---|---|---|
| **Short swing** | 1-10 days | Momentum Agent: breakouts, RSI, volume, MACD (the main Final Picks) |
| **Positional** | about 1 month | Trend Agent: moving averages, relative strength |
| **Long swing** | 3 weeks to 3 months | Bottom check: turning up from a low (`src/lib/bottom.ts`) |

**Long swing check**, on daily prices: the stock is at least 15% below its 52-week high, made its lowest low of the last ~6 months at least a week ago, and has bounced 3-20% off it. Points (out of 100) for a higher low, being back above the 20-day average, the 20-day average turning up, reclaiming the 50-day average, RSI recovering from oversold (under 35) to 45-70, MACD turning up and more volume on up days. A setup needs 70+ and a stop-loss within 12%.

**Plan:** buy near today's price; stop-loss under the low of the last 20 days (at least 1.5 ATR away); target the bigger of 2:1 and halfway back to the 52-week high; hold up to 60 trading days. The Decision Agent ranks setups by score and leaves out loss-making companies, severe red flags and stocks the Black Points Analyst didn't clear for a positional hold (same sector cap). BUY at 80+, otherwise WATCH.

On Nifty 500 / All NSE, the quick scan keeps up to 40 stocks turning up from a bottom as well as the strongest ones, so long swings aren't filtered out before the full research.

**Where:** a **Trade** filter (All / Short swing / Positional / Long swing) on Final Picks and the Screener; the Screener has a *From bottom* column; the stock window's Research tab has a *Long swing · from the bottom* card; Trend Agent announces the long swing list in the team chat.

## Zerodha saved to your account, Refresh, and Watchlist

With the NSE Desk API (logged in):
- **Saved:** Zerodha holdings and positions are stored in the API's database. The Positions page loads them from there, so they still show after the daily 6:00 AM session end (with a *Session ended · Reconnect* notice).
- **Refresh** fetches every connected account from Zerodha again and saves it. **Stocks you've sold are removed**, new ones added, and a note says exactly what changed ("Removed 1 sold: ITC (25 sh). New: TCS (4 sh)."). Saved data older than 10 minutes is refreshed quietly when the page opens, and every 5 minutes in market hours.
- **Remove** deletes an account and its saved holdings.

**Watchlist** (menu → Watchlist): stocks to keep an eye on, separate from holdings. **Groups:** tabs for All, each group (e.g. Long term, Swing, Dividend) and No group; **New group** makes one, Rename and Remove group (its stocks stay, ungrouped) appear on an open group, and each stock has a group picker. Stocks you add go into the open group, and Analyse (with its money division and chat) works on the open group. Saved with the stock (`group` in `POST /api/watchlist`; `POST /api/watchlist/groups/rename` and `/ungroup` on the Laravel API, migration `2026_11_30_100000_add_group_to_watchlist_items`). **Analyse my watchlist** (`POST /api/watchlist-check`, up to 60 stocks) has the agents research every stock (with a few Nifty leaders for comparison, not shown) and gives each one action, best first: **Buy now** (rated buy, inside its buy zone, target at least the Min. profit away), **Buy on dip** (rated buy, wait for the buy zone), **Long swing** (turning up from a bottom), **Watch** or **Avoid** (AVOID, a serious red flag or held out by the Black Points Analyst), with entry, stop, target, hold time and long-term view. It also shows the **Macro Agent's** view (gold, Brent, USD/INR and the Geopolitics Agent's world-events level, with the watchlist stocks they help or hurt) and a **diversification** check (as if ₹1 lakh were in each stock: sectors, company sizes, how closely prices move together, with warnings and suggestions). **Money division** (`lib/money-split.ts`) splits an amount you enter across the stocks to buy: Buy now and Buy on dip get a full share (dip = limit order at the top of the buy zone), Long swing half, scaled by score; each stock's loss at its stop-loss stays within the chosen 0.5/1/2% of the money, no stock above 20%, no sector above 30%, whole shares only, the rest kept as cash. It shows quantity, amount, stop, loss at stop and profit at target per stock, plus totals. **Ask AI about your watchlist** (`POST /api/watchlist-chat`, `lib/watch-qa.ts`) answers questions from that check: what to buy or avoid and why, any stock by symbol, the money division (it uses the amount and risk you set), diversification, gold, crude, the rupee and world events. Streamed AI answer with an NVIDIA or Claude key, data-based answers without; 12 questions a minute per visitor. **Gold, Brent crude and USD/INR charts:** click any of the three tiles (Overview Macro card or the watchlist check) for a full chart (ranges, bar sizes, candles/line, MA 20/50, TradingView link). Gold is COMEX futures × USD/INR in ₹ per 10 g (`GOLDINR` in `/api/chart`), Brent is `BZ=F` in $, USD/INR is `INR=X`. Add any NSE stock by name or symbol, or press **☆ Watch** in a stock's window. Each row shows the current price, today's change, the move since you added it, the last analysis's verdict and buy-zone plan, your note, TradingView and Remove. Logged in, it's saved to your account (same list on every device); otherwise in this browser, and moved to your account when you log in.

## Minimum profit to target (default 11%)

Every pick, short swing and long swing, needs a target at least **11% above the entry** (setting **Min. profit** on the Overview: Off, 5, 8, 11, 15 or 20%). Targets are never stretched to reach it: a buy-rated stock whose target is below the minimum is left out of the picks with the reason ("Target only +8.0%, below the 11% minimum profit"), and the Decision Agent says in the chat how many fell short. Final Picks show the profit % under each target; the Screener has a *Profit to target* column and an "Only stocks with at least 11% profit to target" filter.

## Geopolitics Agent (wars, conflicts, sanctions) and the Macro Agent fix

**Macro Agent fix:** gold, Brent and USD/INR now always come from Yahoo. They were requested from the main price source, which on the live site is NSE's own data (NSE stocks only), so the Macro card was empty.

**Geopolitics Agent** (`src/lib/geopolitics.ts`, reports to the Macro Agent): reads the last 2 days of Google News for four regions (Middle East & Gulf, Russia–Ukraine & Europe, India's borders, China/Taiwan & trade wars) with neutral searches. Each headline counts +2 for severe escalation (war, missile, airstrike, killed), +1 for milder tension (warns, sanctions, military), −1.5 for calming news (ceasefire, talks; not when a ceasefire "collapses"/"ends"); the average is scaled by how much news there is → 0-100 per region and Calm / Watch / Elevated / High overall. It checks Brent, gold and USD/INR over 5 days ("markets are pricing in some of it" or "aren't reacting yet").

Stock effects (±3 at most, only when a region is 60+, or 45+ for oil regions when Brent is up 2%+): defence +2 (+3 when India's borders are 70+); oil producers (ONGC, OIL) up; oil marketers, refiners, paints, airlines and tyres down; gold lenders and shipping up; electronics makers down on China/Taiwan tension. Shown in a **World events** card on the Overview, its report to the Macro Agent in the chat, and a note in each affected stock's window.

**Company summary** (stock window → Company): what the company does, sector and industry, head office, employees, key people, website, 52-week range, and key numbers (market cap, P/E, forward P/E, P/B, EPS, book value, dividend yield, ROE, profit margin, revenue and profit growth, debt/equity, beta, average volume), from Yahoo's company profile.

## Ask AI (stock window)

The stock window has an **Ask AI** tab: ask anything about the selected stock ("why is the cash flow weak?", "is it expensive?", "what are the risks?"). `POST /api/stock-chat` sends the model the stock's full analysis (verdict, scores, plan, research desk, Black Points, long term, long swing, macro and world-events effects) and the company's reported financials (summary, 4 years and ~5 quarters of income statement, balance sheet and cash flow, ratios, shareholding). The system prompt tells it to use only those facts, quote figures with their period, say when the data doesn't answer the question, and explain lender cash flows correctly. Answers stream in; follow-up questions keep the conversation (last 10 turns). At most 12 questions a minute per visitor.

- **AI provider:** the existing one, `NVIDIA_API_KEY` (model `NVIDIA_MODEL`; if NVIDIA reports the model retired, the app picks an available Nemotron Super / Llama instruct model from NVIDIA's list and logs which) or `ANTHROPIC_API_KEY` (model `STOCK_AGENT_MODEL`, default `claude-opus-5-5`, facts sent as a cached system block). Set the key in Vercel → Project → Settings → Environment Variables (Sensitive), then redeploy.
- **Without a key** (or if the AI service fails), common questions are answered straight from the data by `src/lib/stock-qa.ts`: cash flow, debt and the balance sheet, profits and growth, valuation, the agents' verdict, risks, holding plan, owners and dividends. Each answer says whether it came from the AI or the data.

## The team

| Agent | Role | What they do |
|-------|------|--------------|
| **News Agent** | Pre-market news & sentiment | Collects stock news, sorts it into positive and negative, sends the positive stocks to Momentum Agent and Trend Agent (+6 on their scores) and flags the negative ones |
| **Volatility Agent** | India VIX analysis | Tracks India VIX: level, 1-day and 5-day change, regime; lists the likely reasons for the move and the stocks expected to move next (high-beta "at risk" or "likely up", low-beta "holds up") |
| **Macro Agent** | Gold · crude · USD/INR | Tracks Gold, Brent crude and USD/INR, finds which stocks depend on them, and tells Research Agent about tailwinds and headwinds before it combines the lists |
| **Momentum Agent** | Short-term trades (1-10 days) | EMA 9/21, RSI 14, MACD, 20-day breakout, relative volume, 5-day return |
| **Trend Agent** | Positional trades (~1 month) | SMA 20/50/200, 1-month return, strength vs Nifty 50, distance from 52-week high |
| **Research Agent** | Combines signals, risk & charts. Leads the research desk (Performance, Valuation and Growth Agents) | Combines both reports, finds agreement and conflict, rates risk, sets entry / stop-loss / target. Checks the charts of the top candidates on **1M, 1D, 4H, 1H and 30m** and finds each one's **best buy area** from 1-month, 3-month, 6-month and 1-year history |
| **Decision Agent** | Final picks & portfolio rules | Challenges conflicts, applies the sector cap and capital limits, gives STRONG BUY / BUY / WATCH / AVOID, announces the picks |

Rules worth knowing:

- Target = Entry + 2 × (Entry − Stop-loss)
- Quantity = floor((Capital × Risk %) / (Entry − Stop-loss)), capped so the total never exceeds your capital
- No more than 2 picks from one sector
- Final picks stay hidden until Decision Agent announces them in the chat

## Research Agent's earnings and size check

**Stock lists:** Large (Nifty 50), Mid cap (30 stocks), Small cap (30 stocks), All caps, or My List. The mid and small lists are starter presets of well-known NSE stocks, not an official index; edit them in `src/lib/market/universe.ts`.

**Size:** market cap = shares outstanding × last price. Stocks below **₹300 Cr** are left out (`MIN_MARKET_CAP_CR`). The rest are labelled by approximate rupee bands: Large ≥ ₹1,00,000 Cr, Mid ≥ ₹30,000 Cr, otherwise Small. India's official classification is by rank (top 100 large, next 150 mid), so adjust `LARGE_CAP_MIN_CR` and `MID_CAP_MIN_CR` to match the latest AMFI list. Small caps are treated as at least medium risk.

**EPS over one year:** EPS for the last 12 months (sum of the last 4 quarters) against the 12 months before; if fewer than 8 quarters are available, the latest fiscal year against the one before. Score: +5 for growth of 20% or more, +3 for 10-20%, +1 for 0-10%, -4 if EPS fell, -6 if loss-making. Decision Agent never gives STRONG BUY with falling EPS, and never BUY while loss-making.

Market cap and EPS come from Yahoo Finance's fundamentals data (unofficial). If a stock's data can't be loaded it's marked "Unknown" and kept, with a note that its size wasn't verified.

## Central Bank Agent (RBI and Fed policy)

Reports to the Research Agent, read from the central banks' own websites:

- **RBI:** current policy rates from rbi.org.in (repo, standing deposit facility, marginal standing facility, bank rate, CRR, SLR), and the latest Monetary Policy Committee decision (hike, cut or hold, by how much), stance, CPI projection and next meeting date from RBI's MPC release.
- **US Fed:** the federal funds target range and its last change, and the FOMC meeting calendar, from federalreserve.gov.
- **Effect on scores:** when the RBI is tightening (a hike or a tightening stance), rate-sensitive sectors (NBFCs, realty, autos, capital goods, infrastructure, cement, building materials, consumer durables) lose 2 points; when it is easing they gain 2. Banks are mixed (wider margins, slower loan growth) and get no points.
- **Events:** an RBI or Fed decision inside a stock's holding period is reported by the Black Points Analyst for rate-sensitive stocks and banks, and both banks' decisions appear in the Markets page's events calendar ("Central banks" filter).
- Shown in a Central banks card on the Overview, in its chat with the Research Agent, and in each stock's Agents tab.

## Research desk: seven sub-agents

Seven sub-agents report to the Research Agent on the top candidates (at least 12) before it ranks them. Performance, Valuation, Growth, Profitability and Seasonality together move the score by at most ±10; red flags take up to 10 more off; the entry call adds ±2. They talk in the **Research desk** chat thread, and each stock's panel shows their figures.

| Agent | Checks | Points |
|---|---|---|
| **Performance Agent** | Absolute return **YTD** (since the last close of the previous year, compared with the Nifty 50), **annualised 5-year return** (CAGR from weekly prices) and **expected 1-year return** | +1 for 5Y ≥ 15% a year, −1 if negative; +1 if YTD beats the Nifty by 5 points, −1 if it lags by 10; +1 for expected ≥ 15%, −1 if negative |
| **Valuation Agent** | **TTM P/E** against the median P/E of its sector in this run, **P/B** (market cap ÷ equity) and **P/CFO** (market cap ÷ operating cash flow) | +2 for P/E ≤ 0.8× sector, −1 above 1.2×, −2 above 1.5×; −1 if loss-making; −1 if P/CFO is more than 1.5× P/E (profits not backed by cash) or cash flow is negative |
| **Growth Agent** | **3-year CAGR** of revenue, operating cash flow and net profit, from the last four annual reports | Average ≥ 15%: +3, ≥ 10%: +2, ≥ 5%: +1, below 0: −2; loss-making now: −2 |
| **Profitability Agent** | **ROE** (latest year), **net margin** and profit in how many of the last years, **cash conversion** (3-year operating cash flow ÷ net profit) | ROE ≥ 20%: +2, ≥ 15%: +1, below 8%: −1; loss-making now: −2; a loss in an earlier year: −1; cash conversion ≥ 1: +1, below 0.7: −1 |
| **Red Flag Agent** | **ASM** and **GSM** surveillance lists, **promoter pledge**, **unsolicited tips** (exchange alert list, or a pump-like pattern: up 25% in 10 days on 3× volume in a non-large-cap), **default probability** (1-year, naive Merton distance-to-default from market cap, debt, share-price volatility and last year's return) | Each severe flag −4, each caution −1 (at most −10). Severe: GSM, ASM long-term stage II or later, pledge above 50%, named in a tip alert, default probability above 5%. **A severe flag stops a BUY: the Decision Agent caps the stock at WATCH.** |
| **Seasonality Agent** | **Seasonal price trend:** each calendar month's return over up to 10 years (average and share of years it rose), for this month and next. **Seasonal results:** revenue and profit by fiscal quarter (Q1 Apr–Jun) against the average quarter; Yahoo gives only the last ~5 quarters, so this is a light check. **Dividends:** every ex-date with amount, yield, the price move on the ex-date (the price normally drops by about the dividend) and the trading days to get back to the pre-dividend price; the next ex-date is estimated from last year's months | +2 when this month and next rose in 70%+ of years by 2%+ on average, +1 at 60%+, −1 at 45% or less, −2 at 35% or less and negative (needs 5+ years); ±1 when the coming results quarter is usually 5% above/below average; +1 for a dividend yield of 2% or more (at most ±3) |
| **Entry Point Agent** | Fundamentals (valuation + growth + profitability points) and technicals (5-timeframe chart check, RSI, buy zone) | **Buy now** (+2) when the price is in the buy zone, fundamentals are not weak and the chart is not falling; **Buy on dip** (+1) with the zone price; **Wait** (0); **Avoid** (−2) on a severe red flag or weak business with a falling chart |

**Expected return:** with live data, the analysts' mean 12-month price target from Yahoo when it exists. Otherwise an estimate: 3-year EPS growth (capped −10% to +25%) plus up to ±8 for the P/E against its sector. It's a rough guide, not a forecast. Banks and NBFCs skip P/CFO, cash-flow growth, cash conversion and the default model, because cash flow and debt work differently for lenders. In demo mode every figure is a sample.

**Where the red-flag data comes from (live mode):** ASM, GSM and pledge data are read from NSE's website on a best-effort basis; NSE often blocks automated requests. For a reliable check, save the lists to `.data/surveillance.json`:

```json
{ "asOf": "2026-11-14", "asm": { "SYMBOL": "LT Stage II" }, "gsm": { "SYMBOL": "Stage I" },
  "unsolicited": ["SYMBOL"], "pledge": { "SYMBOL": 12.5 } }
```

Anything that couldn't be checked is shown as "not checked", never as clear.

## Markets: world indices and upcoming events

The **Markets** page has two tabs:

- **World indices:** the main stock index of 35 markets across India, Asia-Pacific, Europe, the Americas and the Middle East & Africa. Each shows the level, today's and 1-month change, a 1-month line, and whether that market is open now with its local time. Delayed quotes from Yahoo Finance, refreshed every 2 minutes. (Saudi Arabia's TASI and Pakistan's KSE 100 aren't available from Yahoo.)
- **Upcoming events (next 4 months):** results dates, ex-dividend dates and dividend payment dates, for Indian stocks (your current run, or the built-in lists) and 25 of the world's largest companies. **Confirmed** dates are ones the company has announced (Yahoo Finance company calendar). **Expected** dates are projected: Indian dividends from last year's ex-dates in NSE's official corporate actions, global ones from Yahoo's dividend history, and results from the quarterly cycle when the next date isn't announced. Filter by India/Global, results/dividends, or confirmed only; click an Indian stock to open it with the agents' research.

The Macro Agent also opens its report with the latest moves of the S&P 500, Nasdaq, Nikkei, Hang Seng and DAX.

Central-bank meetings (Fed, RBI, ECB) aren't included: their websites aren't reachable from the cloud sandbox this was built in.

## Search any NSE stock

The search box at the top of every page (press **/** to jump to it) finds any NSE-listed company by name or symbol. Pick one and it opens in the stock window with the agents' full research on live data, even if it isn't in your current run and you haven't run an analysis:

- The stock is analysed together with up to 9 peers from its sector (topped up with Nifty 50 leaders), so the sector check, valuation medians and relative strength have something to compare with. This takes a few seconds; a stock you've already opened reopens instantly.
- It always gets the research desk, the 5-timeframe chart check and the Black Points Analyst, even if it didn't pass a scan (the report says it was checked on request).
- If it can't be analysed, the window says why: market cap below the ₹300 Cr minimum, too little price history (new listings), or a symbol Yahoo Finance doesn't know.
- A stock that is in your current run opens from that run instead.
- The stock window opens on the **Agents** tab: every agent discusses that one stock, played back like the live chat (Show all / Replay). The Research Agent opens; the News, Volatility and Macro Agents give the context; the Momentum and Trend Agents give their scores and reasons and argue if they disagree; each research-desk agent reports; the Research Agent sums up for the Decision Agent; the Black Points Analyst reports risks; and the Decision Agent gives the verdict and why. It's built from the stock's analysis, so every number is from the data. Works for stocks from a run and for searched stocks.
- For a searched stock, the peers only provide comparison: the stock isn't left out because peers took the top picks or the sector cap.

## My Stocks: search and groups

Choose **My Stocks** in the Universe control to analyse your own group (3 to 150 stocks):

- **Search** by company name or symbol: suggestions are NSE listings from Yahoo Finance's search, with each company's sector and industry. Old names of renamed companies still work (Zomato finds ETERNAL, Tata Motors finds TMPV and TMCV).
- **Sectors:** type a sector (bank, pharma, IT…) to add all of its stocks from the built-in lists at once.
- **Paste a list:** `tcs, infosys, hdfc bank, tata steel` adds the first NSE match for each name and lists any it couldn't find.
- **Saved groups:** "Save as group" names the list; saved groups appear as buttons to load again. My Stocks and the groups are kept in this browser.
- Stocks outside the built-in lists get their sector from the search, so the sector check and sector cap still work for them.

## Stock view: full chart

Click any stock (table row, chip or chart point) to open it in a centred, nearly full-screen window with a close button:

- **Full price chart** (TradingView lightweight-charts) with real Yahoo prices: **daily candles over 1 year by default**. Change the **range** (1D, 5D, 1M, 3M, 6M, YTD, 1Y, 2Y, 5Y, Max) and the **bar size** (1m, 2m, 5m, 15m, 30m, 1H, 1D, 1W, 1M). Yahoo's limits apply: 1-minute bars cover 7 days, 2- to 30-minute bars 60 days, hourly bars 1 year; picking one adjusts the other. Candles, bars or line; volume; 20/50 moving averages; the entry, stop-loss, target and buy zone as lines; OHLC and volume for the bar under the pointer; scroll to zoom, drag to pan. Times are IST.
- **Header:** latest price and today's change, with the analysis entry price.
- **Research, Forecast and Company** tabs beside the chart; **Full chart** hides them.

## Black Points Analyst (downside risks)

Reports to the Research Agent. Every stock that passed the Momentum Agent's scan (swing, 1-10 days) or the Trend Agent's scan (positional, ~1 month) is checked before the Decision Agent can shortlist it:

1. The Research Agent sends the candidates to the Black Points Analyst.
2. The analyst checks business outlook, sector conditions, financial health and near-term events.
3. It sends the Decision Agent a structured report per stock and holding period.
4. The Decision Agent applies it. A **verified material red flag** excludes the stock from the affected shortlist. **Missing, stale, conflicting or news-only evidence** puts it in **Needs Review** and holds it out of that shortlist. No technical score or agent vote can override either. A stock cleared for only one holding period is re-planned for that period. **Eliminated:** a stock with a real red flag (regulatory, governance, financial or sector, confirmed or still under review) on every holding period, or a severe Red Flag Agent flag (surveillance, heavy pledge, high default risk), is rated **AVOID** whatever its score, and Why AVOID says so first; a stock held back only because data is missing or stale stays at most WATCH.

| Check | What counts |
|---|---|
| Structural decline | Revenue falling two years in a row (company statements); headlines about the product being replaced or demand shrinking |
| Sector pressure | Sector-wide only when industry data (sector index lagging and down 5%+ over 3 months, or median peer revenue down 5%+) **and** at least two companies' disclosures (falling revenue or margins in their results, or pressure headlines) agree |
| Company weakness | Debt repayment stress (debt/equity above 1.5 with interest cover below 2), poor cash flow (material only with interest cover below 3, since group accounts with a lending arm depress cash flow), revenue far below sector peers, customer losses, repeated project delays |
| Governance & events | Auditor resignation, adverse audit opinion, regulatory orders or probes (SEBI orders read directly), exchange surveillance and heavy pledges (from the Red Flag Agent), results and ex-dividend dates inside the holding period (reported, don't change the status) |

Each finding lists the stock's sector and subsector, why it passed the scan, the red flag and whether it hits the company or the whole sector, the evidence with its date, source and link, and the impact on each holding period (Eligible, Excluded or Needs Review).

**Verification:** a finding is *verified* only with a primary source: an exchange filing, a SEBI order, the company's financial statements, the exchange surveillance list or sector index data. Headlines alone are *unverified*; headlines contradicted by the company's figures are *conflicting*; financials older than 18 months are *stale*. Banks, NBFCs and insurers skip the revenue and cash-flow tests.

**Sources (live):** company statements and calendar from Yahoo Finance; the newest SEBI orders (Chairperson/Members, adjudication, settlement) from sebi.gov.in; Google News headlines from the last 180 days. **NSE and BSE block automated access**, so exchange filings are read from `.data/filings.json` if you add them:

```json
[{ "symbol": "ACME", "date": "2026-11-02", "title": "Resignation of Statutory Auditor", "url": "https://www.bseindia.com/..." }]
```

Set `BLACK_POINTS_STRICT=1` to also hold a stock for review when its news check could not run. Excluded and held stocks stay visible in the Screener's **Flagged Stocks** tab with the evidence and the final decision; the stock window shows the same report.

## Research Agent's chart check

For the top candidates (at least 12), Research Agent reads five timeframes:

| Timeframe | Built from | Bullish when |
|-----------|-----------|--------------|
| 1M | daily bars grouped by month | price above a rising 6-month average |
| 1D | daily bars | price above EMA20, EMA20 above EMA50 |
| 4H | hourly bars, two per day (09:15-13:15, 13:15-15:30) | same EMA rule |
| 1H | Yahoo 60-minute bars (~6 months) | same EMA rule |
| 30m | Yahoo 30-minute bars (~60 days) | same EMA rule |

Each bullish timeframe adds 1.5 points to the combined score and each bearish one takes 1.5 away.

**Best buy area:** for the 1M, 3M, 6M and 1Y windows it finds the highest swing low below today's price and the price where the most volume traded. Levels within one ATR of each other are grouped; the group confirmed by the most windows is the buy zone. The plan is **In buy zone** (price within 1% of it), **Wait for dip** (up to 6% above) or **Extended** (more than 6% above). Decision Agent's announcement says how to enter each pick.

If intraday data can't be loaded, 4H, 1H and 30m are marked as not rated. In demo mode the intraday candles are generated to match the demo daily prices.

## Forecast (prediction chart)

Each stock's panel has a **Forecast** tab: the last 60 days of price, then the likely range for the next **10 trading days** or **1 month**.

- **How:** 2,000 possible price paths, built by re-sampling the stock's own daily moves from the past year (so big up and down days are included), scaled to its recent volatility, with half of its past average trend (past trends often fade).
- **Shown:** the middle path, the 50% and 80% ranges, and the entry, stop-loss and target lines.
- **Odds:** how often the price touched the target before the stop-loss, the stop-loss first, or neither in that time.
- **Track record:** for each week of the past year, the same 80% range is built from data available then and checked against the real price later. Near 80% means the ranges have been reliable for that stock; well below means its moves have been bigger than expected.

This shows what has been normal for the stock, not what will happen. News, results and shocks can push the price outside any range.

## Macro Agent: Gold, crude and USD/INR

Before Research Agent combines the lists, the Macro Agent reports how **Gold**, **Brent crude** and **USD/INR** moved (1 day, 5 days, 1 month, trend) and which stocks that helps or hurts.

- **Known links** (`src/lib/macro/exposure.ts`, edit to add stocks): a weaker rupee helps IT and pharma exporters and textile exporters; costlier crude hurts oil marketing companies (BPCL, HPCL), paint makers and tyre makers and helps ONGC; BPCL/HPCL also pay for crude in dollars. Reliance (crude) and Titan (gold) are marked mixed.
- **Measured links:** each stock's daily-return correlation with the factor over ~120 days. It confirms (+1) or questions (−1) a known link; a stock with no known link but a correlation of 0.4+ is listed as a measured link.
- **When a move matters:** 1-month move of at least 2% for gold, 3% for crude, 0.7% for USD/INR.
- **Score effect:** tailwind or headwind of 2 points, +1 for a move twice the threshold, ±1 from the measured check; at most ±4 per stock. Mixed links get a note but no points.

Shown in a Gold · Crude · USD/INR card on the Overview, a Macro exposure section in an affected stock's panel, and the Macro Agent & Research Agent chat thread.

Data: live mode uses Yahoo daily bars for gold futures (GC=F, converted to ₹ per 10 g with USD/INR, without import duty or GST), Brent futures (BZ=F) and USD/INR (INR=X). Demo mode uses sample series, and demo stocks with a known link really move with their factor so the measured check has something to find.

## Sector check

When you open a stock, its panel starts with a **Sector check**, and the Overview has a **Sector Strength** table ranking every sector.

Each sector's line is its NSE sector index where Yahoo has one (Nifty Bank, IT, Pharma, Auto, FMCG, Metal, Energy, Realty, Infrastructure; live data only), otherwise the average of the sector's stocks in the run (needs at least 2). Against the Nifty 50:

| State | Meaning | Effect on the stock's score |
|-------|---------|------------------------------|
| Leading | beating the Nifty over 1 month, lead not shrinking | +3 |
| Weakening | beating the Nifty, but the lead shrank over the last 10 days | −1 |
| Improving | behind the Nifty, but the gap closed over the last 10 days | +1 |
| Lagging | behind the Nifty, gap not closing | −3 |

A change counts only if it's more than 0.1 points, so a steady trend isn't read as a turn. The rank also uses the 3-month return and breadth (% of the sector's stocks above their 50-day average). The panel shows 1- and 3-month returns, the lead over the Nifty, breadth, a 60-day sector vs Nifty chart and the sector's strongest stocks. Research Agent reports the sector states to Decision Agent in the chat.

## Diversification (Portfolio balance)

Research Agent checks how spread out the money is, in two places:

- **Positions page:** your open positions, weighted by current value.
- **Overview, under Final Picks:** the day's picks, weighted by the suggested investment (enter your capital for real weights).

| Check | Limit |
|-------|-------|
| One sector | 30% of the money |
| One stock | 20% |
| Small caps | 30% |
| Sectors | at least 3 when you hold 3+ stocks |
| Stocks that move together | daily moves correlated 0.8+ over 60 days count almost as one holding |

Score out of 100: how many "effective" sectors and stocks the money is spread over, minus a penalty for each limit broken (4 points a little over, 9 at 1.25× the limit, 25 at 1.5× or more). Grade: 80+ A, 60-79 B, 40-59 C, below 40 D. Suggestions: which stock to trim, and up to three BUY or STRONG BUY stocks from the latest analysis in sectors you hold little of. Change the limits with the `NEXT_PUBLIC_MAX_*_PCT` settings.

## Company: peers, balance sheet, cash flow, owners

**Financial statements, Annual or Quarterly** (switch at the top of the statements):
- **Income statement:** revenue, cost of revenue, gross profit, operating expenses, EBITDA, operating profit and margin, interest, profit before tax, tax, net profit and margin, EPS, and growth vs last year (annual) or vs the same quarter last year (quarterly). Banks and finance companies don't report gross profit or EBITDA, so those rows are hidden for them.
- **Balance sheet** and **cash flow** follow the same switch. Indian companies publish the balance sheet every six months and the cash flow yearly or half-yearly, so the quarterly view says so where a quarter has no figures.
- Annual: last 4 fiscal years (FY = April-March). Quarterly: last ~5 quarters (Q1 = April-June). If the newest quarter in the data is over ~5 months old, a note points to the company's results on NSE.
- Tables open scrolled to the newest period, with the item names fixed while you scroll.
- **Two decimals, no rounding:** every amount is in ₹ crore to two decimals (e.g. 493.03), EPS and book value in ₹.
- **More lines:** income statement adds interest income, net interest income and fees & other income (banks and finance companies), total expenses, depreciation, tax rate and minority interest. Cash flow shows cash from operating, investing and financing activities, net change in cash, changes in working capital, capital expenditures, free cash flow, dividends paid, debt raised and repaid, and cash at the end of the period. Balance sheet adds fixed assets, goodwill, inventory, receivables, current assets and liabilities, net debt, retained earnings, working capital, shares issued and book value per share. Lines a company doesn't report are hidden.
- Different data providers define a few lines differently (e.g. changes in working capital), so those can differ from other apps.


Open any stock and choose the **Company** tab:

- **Balance sheet & cash-flow quality:** Research Agent grades the company A-D on cash conversion (operating cash flow ÷ net profit over 3 years, counted double), free cash flow (years positive out of 4), debt/equity, current ratio, return on equity and interest cover. A loss-making company can't grade above C. Banks and NBFCs are graded only on ROE and profit growth, because debt and cash flow work differently for lenders.
- **Peers:** the closest companies by market cap in the same sector, from the current run's stock list (use "All caps" for more), with size, P/E, EPS growth, ROE, debt/equity, cash conversion, quality grade and verdict. Click a peer to open it.
- **Profit vs cash flow:** net profit, operating cash flow and free cash flow for 4 years.
- **Balance sheet:** revenue, profit, assets, liabilities, equity, debt, cash, capital spending, debt/equity and current ratio by fiscal year (₹ Cr).
- **Who owns it:** holder groups, largest holders, promoter trend and pledges where available.

Data: statements come from Yahoo Finance's annual fundamentals and holders from Yahoo's holders data (both unofficial). Yahoo groups FIIs and DIIs together as "institutions" and doesn't show the official promoter split or pledges; each stock links to its NSE page for the official quarterly shareholding pattern. In demo mode all figures are samples and holder names are generic placeholders.

## Follow-up on trades you take

Open any stock (from Final Picks, the Screener, or a chip in the chat) and press **Track this trade**. Enter what you actually bought: buy price, quantity, stop-loss and target (pre-filled from the analysis). The exit plan is:

- **Stop-loss:** exit if price falls to it
- **First exit** (buy price + 1× risk): book half and move the stop-loss up to your buy price
- **Target:** exit the rest

The **Positions** page shows each trade's price on a rail from stop to target, profit and loss, and its alerts. The server checks open positions every `POSITION_CHECK_MINUTES` (default 5) during NSE hours and sends follow-up alerts:

| Alert | When | From |
|-------|------|------|
| In loss | 3% or more below the buy price | Momentum Agent |
| Close to stop-loss | within 1% above the stop | Momentum Agent |
| Stop-loss hit, exit now | at or below the stop | Momentum Agent |
| First exit reached | at buy + 1× risk (stop moves to cost) | Trend Agent |
| Near the exit area | within 2% of the target | Trend Agent |
| Target reached, exit | at or above the target | Trend Agent |

Alerts appear in the app (bell, pop-ups, Positions page), as desktop notifications (press **Enable desktop alerts**), and on your phone if you set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`. Each alert fires once per trade; "close to stop-loss" fires again after a recovery.

Notes: live prices come from Yahoo's 5-minute bars, which are delayed, so a stop can be hit before the alert arrives. The checks run only while the server is running. Trades tracked from a demo run follow a simulated price that moves every minute. Positions are saved to `.data/positions.json`; the app has no login, so don't expose it to the internet.

## The 9 AM news session

With `MORNING_SESSION_ENABLED=true`, the server runs the whole team by itself at `MORNING_SESSION_TIME` (default 09:00 IST, before the 09:15 open) on NSE trading days. It skips weekends and the holidays in `calendar.ts`, and runs at most once a day. The run is saved to `.data/morning-session.json`; the Overview shows when it last ran and a **Replay 9 AM session** button plays its conversation back.

The schedule lives in the Next.js server process, so it only fires while `npm start` (or `npm run dev`) is running. On a serverless host, call `POST /api/session` from an external cron at 09:00 IST with `Authorization: Bearer <SESSION_TRIGGER_TOKEN>`.

News: demo mode uses fictional sample headlines, clearly labelled. With demo off, `NEWS_PROVIDER=google` reads Google News RSS and matches headlines to company names. Sentiment is a keyword score, good for sorting headlines but not a substitute for reading them. The Volatility Agent's reasons are inferences from prices and headlines; results, RBI policy, expiry and global cues can also move VIX.

## Run it

```bash
cd nse-agent-desk
npm install
npm run dev        # http://localhost:3000
```

`npm test` runs the engine tests. `npm run build && npm start` runs the production build.

## Screens

- **Overview** (`/`) - controls, KPI cards, final picks, the "Where the Agents Agree" chart, live team chat
- **Team Chat** (`/chat`) - Slack-style read-only feed with one-to-one conversations, typing indicators and unread counts
- **Screener** (`/screener`) - search, sector / risk / RSI / score / verdict filters, sortable columns; select a row for the research drawer
- **Component Showcase** (`/components`) - the 14 reusable components

Light and dark themes, and a mobile layout with a bottom navigation bar.

## Data: demo, end-of-day, and what is *not* claimed

- **NSE's official data (default for prices):** daily prices for every stock, the Nifty 50, India VIX and 17 NSE sector indices come from **NSE's Bhavcopy MCP server** (`mcp.nseindia.in`, run by National Stock Exchange of India Ltd.). Raw bhavcopy prices are adjusted for splits and bonuses with NSE's own corporate-action factors. The same server gives the Volatility Agent NSE's market breadth and VIX range, the Valuation Agent each sector index's published P/E, and the Seasonality Agent official dividend ex-dates. If a stock can't be loaded from NSE, Yahoo Finance is used for that stock and the data label says which. A full Nifty 50 run takes about 35 seconds (NSE serves history in 3-month pieces). Settings: `NSE_MCP=off` to switch it off, `NSE_MCP_CONCURRENCY` (default 12), `MARKET_DATA_PROVIDER=yahoo` to use Yahoo for prices.
- **Yahoo Finance (still used):** intraday bars and the stock window's chart, financial statements, holders and analyst targets; headlines from Google News; India VIX, gold, crude and USD/INR from Yahoo. Yahoo is unofficial and delayed, labelled as such in the UI; it is **not** real-time NSE data. Yahoo leaves today's daily close empty, so the latest price is used for today's bar. If live prices can't be loaded, the run stops with an error: it never switches to sample prices on its own.
- **Demo data:** removed from the app. Fictional sample prices are used only by the automated tests, and by the server when `ALLOW_DEMO_DATA=true` is set for local testing.
- **Behind an HTTPS proxy** (for example a cloud sandbox), start the server with `NODE_USE_ENV_PROXY=1` so Node's `fetch` uses `HTTPS_PROXY`.
- **ASM/GSM and pledges:** NSE's website blocks automated requests, so save the lists to `.data/surveillance.json` (see the research desk section) for a reliable check.
- **Real-time NSE prices need a licensed source.** Implement `MarketDataProvider` (`src/lib/market/provider.ts`) for your data vendor or broker API and register it in `src/lib/market/index.ts`.

## Agents: simulated vs real model calls

The scores, verdicts and picks come from fixed, tested rules. The chat messages are generated from each run's analysis results, so the conversation is **simulated** and labelled that way.

To add real model commentary under each report, set an API key in `.env.local` (see `.env.example`) and switch on **AI notes**. Keys stay on the server.

- **NVIDIA (free developer key):** sign in at [build.nvidia.com](https://build.nvidia.com), create an API key, and set `NVIDIA_API_KEY`. The default model is `meta/llama-3.3-70b-instruct`; change it with `NVIDIA_MODEL` to any chat model in NVIDIA's catalog. Free access is rate-limited.
- **Claude:** set `ANTHROPIC_API_KEY` (and optionally `STOCK_AGENT_MODEL`).

If both are set, `AI_PROVIDER` picks one. NVIDIA provides AI models only, not stock prices or news.

## How it fits together

```
Browser (Zustand store) ── POST /api/analysis ──> pipeline (server)
        ▲                                           │ load prices (provider)
        │   Server-Sent Events:                     │ Momentum + Trend Agents scan
        └── progress · message · result  <──────────┤ Research Agent analyses
                                                    │ Decision Agent decides
            store plays messages back one by one    └ dialogue -> message bus
```

```
src/lib/agents/        scoring rules for the four agents
src/lib/dialogue.ts    the conversation, built from the analysis
src/lib/pipeline.ts    orchestration (server)
src/lib/market/        provider interface, demo + Yahoo providers, NSE calendar, Nifty 50 universe
src/app/api/           SSE analysis endpoint (validated input, server logging), config endpoint
src/store/desk.ts      app state, SSE client, chat playback (speed, skip)
src/components/desk/   the reusable desk components
src/components/ui/     shadcn-style primitives (button, switch, sheet, segmented control)
```

## Before relying on it

- **NSE holidays:** `src/lib/market/calendar.ts` holds the 2026 holiday list. Check it against the NSE circular and add each new year; unknown years fall back to weekends only. Special sessions such as Muhurat trading are not modelled.
- **Sector labels** in `universe.ts` are broad groupings for the sector cap, and index membership changes over time.

## Deploy on Vercel (public link)

1. Sign in at vercel.com with GitHub, then **Add New → Project** and import `mub009/mydomain`.
2. **Root Directory:** `nse-agent-desk`. Framework: Next.js (detected).
3. **Environment variable:** `NSE_DESK_DATA_DIR` = `/tmp` (Vercel's only writable folder; tracked trades and alerts are kept there and reset when the server restarts).
4. Deploy, then under **Settings → Git** set the production branch to the branch you want, or merge into `main`.

Positions on Vercel are kept in your browser (Vercel has no lasting disk): the app sends them with each request and checks them every 5 minutes while it's open. Locally they are saved in `.data/positions.json` and the server checks them in the background. Set `POSITIONS_STORAGE=browser` to use browser storage anywhere.

Some sources (NSE, RBI, SEBI) may refuse requests from cloud servers; those sections then show an error while the rest works. Running locally avoids this.

## Zerodha (read-only holdings and positions)

The Positions page has a Zerodha card that shows your holdings and today's positions with live P&L, through Zerodha's official Kite Connect API. It is read-only: it never places orders.

1. Create an app at developers.kite.trade (signed in with your Zerodha account).
2. Set its Redirect URL to `https://<your-site>/api/broker/zerodha/callback` (locally `http://localhost:3000/api/broker/zerodha/callback`). The card shows the exact URL to copy.
3. Put the app's key and secret on the server as `KITE_API_KEY` and `KITE_API_SECRET` (Vercel: Project → Settings → Environment Variables, then redeploy; locally `.env.local`).
4. Press **Connect Zerodha** on the Positions page and log in on Zerodha's own page.

**Several Zerodha accounts** (yours and family's): press **Connect another account** and log in with the other account's user ID (log out on kite.zerodha.com first). One app holds several accounts if Zerodha allows that app for more than one client ID; otherwise add another app as `KITE_API_KEY_2` / `KITE_API_SECRET_2` (up to `_5`) with the same redirect URL. The card shows each account and the totals across all of them.

The access token Zerodha returns is kept only in an encrypted, http-only cookie in your browser and ends at 06:00 IST each day, when Kite sessions end; press Connect again after that. Tap any holding to open the agents' analysis of it.

## Logins and Zerodha through the NSE Desk API (Laravel)

`../nse-desk-api` is a separate, API-only Laravel app for user logins and each user's Zerodha accounts (stored in its database, so they follow the user to any device). Set `NEXT_PUBLIC_DESK_API` to its address (e.g. `https://nse-api.example.com`) and rebuild: the app then shows **Log in** / **Sign up**, and the Zerodha card connects accounts through that API instead of this site's own routes. Without it, nothing changes. Deployment steps are in `../nse-desk-api/README.md`.

## How long to hold (Decision Agent)

For every stock the Decision Agent runs 1,000 simulated price paths (the stock's own daily moves from the past year, scaled to its recent volatility) over the holding period, 10 trading days for swing trades and 21 for positional ones. It reports:

- **Expected hold:** the median number of trading days to reach the target, among paths that reach it, with the date (weekends and NSE holidays skipped) and the usual range.
- **Exit by:** the last day of the holding period; if neither the target nor the stop-loss is hit by then, exit at the market price.
- **Odds:** how often the target, the stop-loss, or neither comes first.
- **Expected return:** the average exit across all paths, from the entry price.

It appears in the Decision Agent's chat message after the picks, the Final Picks table and cards, the Screener (Hold and Expected columns), each stock's Agents tab and a "How long to hold" card in its Research tab. These are estimates, not guarantees.

## Sell check (what to stop holding)

On the Positions page, **Check my holdings** runs the agents on what you already own: your Zerodha holdings (all connected accounts), the trades you track, and any stock you add by hand with its quantity and buy price. Each stock gets a fresh analysis and one of:

- **Sell (all):** a verified red flag from the Black Points Analyst, a severe red flag from the Red Flag Agent, a loss past the stop-loss (8% below your buy price, or 3 days' average range if larger) while the agents aren't positive on it, or a broken trend (rated AVOID, both scanners weak, price down over the month).
- **Book profit (sell half):** up 15% or more while momentum fades or it's overbought, or the agents now rate it AVOID / WATCH; the rest is kept with the stop raised to at least your buy price.
- **Hold:** everything else, with the stop-loss to keep and the target. A stock past its stop-loss that the agents still rate BUY with its trend holding is a Hold with a fresh, tighter stop.

The same stock held in several places is checked once, at the weighted buy price. Research only, not investment advice.

## Long-term view (1-3 years)

Next to the short-term calls, every stock the research desk covers gets a long-term score out of 100: is it a business worth owning, whatever the chart does next? It starts at 50 and adds or takes points for quality (ROE, margins, cash: +20 to -12), 3-year growth (+18 to -20 for a loss-maker), valuation against the sector (+8 to -10; skipped when P/E is over 300, which means broken earnings data), the 5-year record (+8 to -8), safety (down to -30 for a verified red flag) and the 200-day trend (+4 / -6). 70+ **Accumulate**, 50-69 **Hold**, 35-49 **Reduce**, below 35 **Exit**.

It appears in the Sell check (with a Short term / Long term switch and a line on what to do when the two disagree), in a "Long-term view" card in each stock's Research tab, as a Screener column, and in the Decision Agent's message in the Agents tab.

## My position and improving your investments

Tap any stock you hold (a tracked trade, a Zerodha holding, or a stock in the Sell check) to open its full report. Stocks you hold open on the Research tab with a **My position** card: your shares and buy price, profit/loss, its share of your portfolio, the decision for you (short term and long term), and **how to improve this investment**: average down in the agents' buy zone (only when the long-term case is good and the buy zone is above your stop-loss), add on dips, don't add, trim an oversized position, where to keep the stop-loss, and how the stock moves with gold, crude oil or the dollar. If the current run didn't research the stock in full, the full research loads automatically.

After a Sell check, **Improve my portfolio** shows the split by sector, how much is tied to commodities and to gold, the largest holding, and suggestions: exit the weak holdings, build up the strongest, cut any stock over 25% or sector over 40%, keep 5-10% in gold (Gold ETF or Sovereign Gold Bonds) for balance, keep commodity stocks to 10-20%, and the commodity stocks (metals, energy) the agents rate BUY or better in the latest run.

## Picking 20 or 25 stocks

**Top picks** offers 3, 5, 10, 15, 20, 25 and **All**. All makes every stock that passes every check a pick, best combined score first, with no per-sector limit (same for the long swing list); the research desk and chart check then cover the best 120 stocks plus the bottoms (`ALL_POOL`), and intraday bars load 10 stocks at a time. Final Picks has a **Sort** menu: Best score (default), Most profit to target, Best reward : risk, Nearest to buy zone. The Decision Agent allows at most 2 picks per sector up to 15 picks, 4 for 20 and 5 for 25, so the longer lists can fill. Only BUY or STRONG BUY stocks become picks, so for 20-25 use a larger universe (All caps); a smaller one may give fewer. More picks means more stocks get the full research and chart check, so the run takes longer (about a minute for 25 from All caps).

## Why the market and gold moved (daily)

Markets → **Why it moved** (also a "Market today" card on the Overview) explains each day's move in the Nifty 50, Sensex, Bank Nifty, gold and silver, from data:

- **Indices:** the sectors that moved most in the index's direction, Asian markets the same day, Wall Street's previous session (India trades before the US opens), NSE breadth (how many stocks rose and fell), India VIX, Brent crude and the rupee.
- **Gold and silver** (international prices in rupees, without import duty and GST): the dollar-price move, the US dollar index, US 10-year bond yields, the rupee, and whether stocks fell (safe-haven buying).
- Reasons that pushed the other way are listed separately under "Working against it", and the day's headlines (Google News) are shown with each.
- **Day by day:** the last 10 sessions with Nifty, Bank Nifty, gold, USD/INR and crude, and the sector that drove each day.

Refreshes every 5 minutes during market hours (cached for 10 minutes on the server).

**Debt check** (Company tab, `src/lib/company/debt-check.ts`): from the annual statements, whether net profit fell while borrowing rose; why profit fell (sales, operating margin, interest, depreciation, tax, other income, biggest first); where the money went (capex, acquisitions, working capital, cash losses, dividends, cash kept); and whether the debt is paying off: return on capital (EBIT ÷ equity + debt) against the cost of debt (interest ÷ average debt), interest cover, net debt ÷ EBITDA, debt/equity and sales growth since. Verdict: Paying off, Too early to tell (money went into new capacity), Not paying off, Warning, Low debt, Paying down debt, or Lender (banks and NBFCs borrow to lend). Ask AI uses the same check for debt and borrowing questions.

**Why is it down, analysts and dividend timing** (stock window, Research tab; `GET /api/stock-insights?symbol=`, `src/lib/insights/`). *Why is it down:* when a stock is down at least 1.5% today, 3% in 5 days or 6% in a month, it splits the fall into the market (Nifty 50), the sector index and the company, then lists the company's own causes, biggest first: ex-dividend, weak latest results (profit vs a year ago), negative news, analyst downgrades, heavy selling volume, a break below the 50/200-day average or a new 52-week low, plus the Macro Agent's headwinds, world events and red flags. *Analysts:* brokerage analysts' buy/hold/sell % (e.g. "85% say Buy"), the number of analysts, the average 12-month target and range, and recent upgrades/downgrades (Yahoo Finance). *Dividend timing:* for each past ex-date, the move in the 10 trading days before, on the ex-date and the days to get back to the pre-dividend price; averages over the last 8; the next ex-date (announced, or estimated from last year) and advice. The **Watchlist** shows **Dividends coming up** in the next 45 days (`GET /api/dividends?symbols=`) and, with browser notifications on, reminds you a week before each ex-date while the app is open. Ask AI answers "why is it falling?", "what do analysts say?" and dividend questions from the same data.

**Agents' win rate** (stock window, Research tab; `src/lib/insights/track-record.ts`): the Momentum and Trend Agents are replayed day by day over the last 2 years of the stock's prices. Every BUY call (score 65+) becomes a trade: buy at the close, stop-loss 2 × ATR below, target 2 × the risk above, held up to 10 (Momentum) or 21 (Trend) trading days; a win is the target before the stop, or a gain when time runs out. It shows the win %, trades, average return per trade and the stock's average move over the same period on any day, for each agent and for when both agreed. Costs and taxes aren't included. Ask AI answers "how often are the agents right?". **Why down in lists:** watchlist and All my stocks rows down 1.5%+ today show the main reason.

**All my stocks** (Positions page, `src/lib/all-stocks.ts`): every stock from every connected Zerodha account (holdings and today's open positions), trades tracked in the app and stocks added in the Sell check, in one list. The same stock in several places is added up (total quantity, average price), with chips showing where it's held; totals for value, P&L and today; filter by account; sort by value, profit, return %, worst today or name. Zerodha's live prices are used where connected, Yahoo's (delayed) otherwise.

**Dropped connections during a run** (Safari's "Load failed", Chrome's "Failed to fetch"): each run has an id (first event), the server keeps every event in memory for 20 minutes (`src/lib/run-store.ts`) and finishes the run even after the browser goes away (`after()`), and the app reconnects with `GET /api/analysis?run=ID&from=N` to get the rest, up to 8 tries, waiting until the page is back on screen. While a run is going, the app asks the browser to keep the screen on (Screen Wake Lock), and network errors are explained in plain words. Reconnecting is best effort: it needs the same server instance, so a very long gap can still mean running again.

**Sector check: size comparison.** For small caps (and companies below the small-cap cut-off) the sector chart adds the **Nifty Smallcap 100**, for mid caps the **Nifty Midcap 100**, rebased to 100 on the same day as the stock, with a line saying whether the stock beats or trails its size group and whether the size group is beating the sector (`GET /api/index-closes?size=small|mid|large`, NSE's official index closes). **NSE MCP:** the server stopped issuing session ids, so calls now work without one (stateless); before this fix every run fell back to Yahoo prices.

**Liquidity check** (`src/lib/liquidity.ts`; stock window Research tab, Screener column and filter): from the last 20 trading days, the average and median value traded a day (₹ Cr) and shares; in the last 60, days with no trades and days stuck at one price (circuit-locked); volume trend vs the 60-day average; and the days to sell one position (a fifth of the capital, or ₹5 lakh) at no more than 10% of a day's trading. Levels: Very liquid ₹50 Cr+ a day, Liquid ₹5 Cr+, Thin ₹1 Cr+, Illiquid under ₹1 Cr or 5+ no-trade or circuit days. The Decision Agent never picks an illiquid stock (main picks or long swings) and says why; thin stocks get a note to keep the position small and use limit orders. Delivery % is supported but NSE's MCP server currently reports delivery as 0, so it shows as not available.

**Why AVOID** (`src/lib/verdict-reasons.ts`; stock window Research tab, Screener verdict column, Ask AI): for AVOID and WATCH stocks, the main reason, the score worked out step by step (average of the Momentum and Trend Agents, then both-agree bonus, risk, EPS, sector, macro, research desk, RBI policy, world events and other checks, adding up to the combined score), what's against it and in its favour, and what would change the rating (points needed for WATCH 48 / BUY 60, price back above the 50-day average, a return to profit, calmer swings, or a Black Points finding resolved). A Black Points exclusion is always shown first.

**Projection for your positions** (Positions page: **Projection** on each row of All my stocks and on each tracked trade; `GET /api/projection`, `src/lib/projection.ts`): the last 60 days' prices carried forward 2 months with the middle path and the 50% and 80% ranges, your buy price marked, and a table for **1 week, 1 month and 2 months**: likely price, 80% range, chance of being up from today, chance of being above your buy price, and your P&L at the likely, low and high prices. Built on the 2,000-path forecast (the stock's own daily moves of the past year, scaled to recent swings, small trend), with the stock's past calibration shown. A range, not a prediction.

**Plan for each holding** (Positions → All my stocks; `POST /api/position-plans`, `src/lib/position-plan.ts`): from the stock's own daily prices and your buy price, **what to do now** (Exit / Book part profit / Move stop up / Add more / Hold) with the reason; a **trailing stop-loss** (3 × the daily range under the last month's highest close, or just under the nearest support if higher) and the profit it locks in; the nearest **support and resistance** (swing lows/highs, 20/50/200-day averages, 20-day and 52-week extremes); and the **tax if sold today** (short-term 20% within 12 months, long-term 12.5% after, ₹1.25 lakh a year tax-free; days left to long-term and what waiting saves). Buy dates come from tracked trades or can be entered per stock (saved in the browser, since Zerodha doesn't send them). Each row shows the action and the stop; a summary counts the actions; plans follow the live price. The price-range projection is still available inside each plan.

**Big runs load stock prices from Yahoo.** NSE's MCP server sends history in 3-month pieces (about 5 calls a stock), so a run of more than 300 stocks (`BIG_RUN` in `src/lib/market/index.ts`) loads stock prices from Yahoo (one call a stock) and keeps NSE for indices; the data label says so. Without this, a 2,431-stock All run only loaded 269 stocks before the time limit. The Overview's Stocks Scanned tile shows out of how many were listed and how many couldn't be loaded in time.

**Predefined news types** (`src/lib/news/events.ts`): each headline is matched to a known type with its usual market effect, from -3 to +3: strong or weak results (±3), fraud or regulator action and defaults (-3), order wins, upgrades, buybacks, approvals, promoter buying, raised guidance (+2), downgrades, promoter selling, top-level resignations, guidance cuts, shutdowns (-2), dividends, bonus/split, expansion, deals, index inclusion (+1), penalties (-1). The News Agent adds or takes 2 points per unit of impact (strong results +6, order win +4, downgrade -4, probe -6); bad news now lowers scores instead of only warning. The Why-down check weights news the same way. **News & announcements** card (stock window, Research tab): headlines of the last 45 days with their type, usual effect and strength (▲ to ▲▲▲), and NSE's official corporate actions (dividends, bonus issues, splits, buybacks) of the last year and coming up, with what usually happens. **Why BUY**: the Why card now also explains BUY and STRONG BUY stocks (why, the plan, the score step by step including the chart check and entry point, risks to watch, what would cancel it).

**P/E analysis** (Company tab; `GET /api/pe`, `src/lib/pe-analysis.ts`): the P/E month by month over about 3.5 years (price ÷ the EPS of the last reported year, counted from ~2 months after the year ends), the P/E at each year's results, today's P/E on the last four quarters' EPS, and the expected (forward) P/E for this fiscal year and next from analysts' consensus EPS (with the low–high range and number of analysts). Shown against the stock's usual range (25th–75th percentile, median) and its sector's P/E (NSE's published index P/E, with where it sits in its own range). Verdict: cheap / fair / expensive vs its history, PEG, and the price next year's EPS points to if the P/E shrinks 15%, stays the same (earnings growth only) or returns to its usual level; when the whole sector is cheap against its history, it says a re-rating isn't guaranteed. EPS = net profit ÷ shares (Yahoo no longer sends EPS for many NSE stocks).
