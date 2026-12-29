-- Run directly with DuckDB: duckdb < examples/duckdb_queries.sql

-- 1. January 2027 S&P 500 CEO handovers where the outgoing CEO stays as chair
SELECT company, ticker, newCeo, origin, oldCeo, oldCeoNext, effective, filing
FROM read_csv_auto('data/sp500/ceo-changes.csv')
WHERE effective LIKE '2027-01%'
ORDER BY effective, company;

-- 2. S&P 500 companies with CEO pay >= $50M and say-on-pay support below 70%
SELECT company, ticker, ceo, ROUND(total / 1e6, 1) AS total_m, ROUND(support, 1) AS sop_pct, filing
FROM read_csv_auto('data/sp500/ceo-pay.csv')
WHERE total >= 50000000 AND support IS NOT NULL AND support < 70
ORDER BY support ASC;

-- 3. Lowest-support Compensation Committee Chairs across covered companies
SELECT company, ticker, director, tenureYears, supportPct, supportChangePts, filing
FROM read_csv_auto('data/committee-chairs.csv')
WHERE role = 'Compensation chair' AND supportPct IS NOT NULL
ORDER BY supportPct ASC
LIMIT 15;

-- 4. Lowest-support S&P 500 director elections by sector (count under 80%)
SELECT sector, COUNT(*) AS under_80_count, ROUND(MIN(support), 1) AS lowest_pct
FROM read_csv_auto('data/sp500/director-votes.csv')
WHERE support < 80
GROUP BY sector
ORDER BY under_80_count DESC;

-- 5. Directors sitting on 4 covered public company boards
SELECT name, seatCount, companies
FROM read_csv_auto('data/interlocks.csv')
WHERE seatCount >= 4
ORDER BY name;
