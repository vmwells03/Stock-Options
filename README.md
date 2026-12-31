# Covered call check

A one-page website. Type a company name or stock ticker to see option liquidity, implied volatility, price trend, beta, red flags and calls you could sell, with a verdict on whether the stock suits covered calls.

## Use it

1. Download `index.html` and open it in Chrome, Edge or Safari.
2. Click **Add your free data key** and choose a data service:
   - **Alpaca:** paste the Key and Secret from a free paper account. Option prices are estimates of the real quotes.
   - **MarketData.app:** paste a free API token. Prices are from the last market close.

Apple (AAPL) works as an example without a key.

## My options

The **My options** page tracks calls and puts you have sold. Add trades by hand or import an .xlsx or .csv file with the columns Type, Stock, Strike, Cost, Option Price, Shares, Date Purchase, Call Date and Status. Trades are read and saved only in your browser. Do not add your spreadsheet or backups to this repository.

## Keep your keys out of this repository

Type your keys into the page only. They are saved in your browser and are not part of these files. Never add them to a file here.

## Good to know

The verdict cutoffs are rules of thumb and are listed on the page under "How the verdict works". The page does not know earnings dates. Check live prices with your broker. This is not financial advice.
