# Covered call check

A small website that helps people who own 100 shares of a stock, or can buy them, judge covered calls. Pages: Home, Find ideas, Check a stock, My saved trades, Learn, and Account & data keys. It is built for laptop and desktop screens, and it never places a trade.

## Home

What the site does and where to start, then your watchlist, the day's biggest moves and the latest news. GitHub gathers headlines from public news feeds four times a day (`scripts/news.mjs`, run by `.github/workflows/news.yml`) and keeps them on the `news` branch. Prices and Benzinga stories need free Alpaca keys and refresh every 5 minutes while the page is open. My watchlist holds the stocks you add. You can sort them into folders, and limit Find ideas to one folder. Without an account, saved only in this browser. With an account, synced across devices. The stock photos are in `photos/`.

## Find ideas

Scans every NYSE and Nasdaq stock that has options, narrows them down with your rules, and scores what is left out of 100 with the same rules as Check a stock (`fit.js`). The rules for which stocks can make the list can be changed on the page. Company figures come from SEC filings and earnings dates from Nasdaq, gathered on weekday mornings by `scripts/screen.mjs` onto the `screen` branch. Prices and options are read with your own Alpaca keys and are delayed. Visitors without a key see a sample list of made-up companies from `sample.js`, scored with the same rules. The math is in `ideas.js`. The page never places trades.

## Check a stock

Type a company name or stock ticker to see option liquidity, implied volatility, price trend, beta, other warnings and calls you could sell, with a score out of 100 and a rating (Good, Medium or Poor fit) for covered calls. The scoring rules are in `fit.js` and can be adjusted on the page.

## Use it

1. Download `index.html` and open it in Chrome, Edge or Safari.
2. Click **Add your free data key** and choose a data service:
   - **Alpaca:** paste the Key and Secret from a free paper account. Option prices are estimates of the real quotes.
   - **MarketData.app:** paste a free API token. Prices are from the last market close.

Apple (AAPL) works as an example without a key.

Company descriptions come from Wikipedia and sectors from the S&P lists there or from Nasdaq's stock list. GitHub refreshes them every Sunday (`scripts/profiles.mjs`) and keeps them on the `profiles` branch.

## My saved trades

The **My saved trades** page tracks calls and puts you have sold, in Open and Closed tabs. Add trades on the page. Without an account, saved only in this browser. With an account, synced across devices. Either way you can save and restore a backup file. Do not add backups to this repository.

## Keep your keys out of this repository

Type your keys into the page only. Without an account, saved only in this browser. With an account, synced across devices, and encrypted with your password before they leave the browser. Either way they are not part of these files. Never add them to a file here.

## Good to know

The score is explained on the page under "How the score works". It has not been backtested and does not predict results. Check current prices with your broker. This is not financial advice.

## Accounts

Visitors can make an account with an email and password, so their trades, watchlist, scoring rules and data keys follow them to any device. Accounts run on Google Firebase (free Spark plan): Authentication with Email/Password, and one Firestore document per person. The code is in `account.js`. `firestore.rules` is the copy of the rules published in the Firebase console, and it is what stops people from reading each other's data. Data keys are encrypted in the browser with a key made from the person's password. The Firebase key and project name in `account.js` are public identifiers, not secrets. Everything still works without an account, saved in the browser only.
