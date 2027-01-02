# Field reference

Written from [data/columns.json](data/columns.json) by the weekday sync. To correct a description, [open an issue](https://github.com/Bortlesboat/execscout-data/issues/new?template=data-correction.yml).

CSV files are RFC 4180 with a UTF-8 byte-order mark, so names open correctly in Excel, DuckDB, Polars and pandas. An empty cell means not known or not disclosed. `0` is a count. Within version 1 a column keeps its name, place, type and unit. New columns go at the end of a file.

| Type | |
| --- | --- |
| string | Text. |
| integer | A whole number. |
| number | A number, with decimals where the source has them. |
| boolean | `true` or `false`. |
| date | `YYYY-MM-DD`. |
| partial-date | `YYYY-MM-DD`, `YYYY-MM` or `YYYY`, as exact as the source gives it. |
| url | A web address. |
| urls | One or more web addresses, separated by ` \| `. |
| path | An address on https://execscout.org, from the `/` on. |

## CSV files in this repository

### Executive and director changes

[`data/changes.csv`](data/changes.csv) · [JSON](data/changes.json)

One change of one person at one company since January 1, 2026, newest announcement first. Key: `id`.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | string | ID of the change. It stays the same when a date, a name or the kind is corrected, so don't read facts from it. |
| `announced` | partial-date, can be empty | Day the change became public: the day of the filing or press release, or an earlier one it gives. The first news can be a few days older. |
| `effective` | partial-date, can be empty | First day in the office or seat, or the last day of whoever leaves. |
| `company` | string | Name of the company. |
| `ticker` | string | Main ticker of the company. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `person` | string | Name of the person. |
| `personId` | string, can be empty | ID of the person at this company. |
| `office` | string | Office or seat. One of `CEO`, `CFO`, `executive`, `director`. |
| `kind` | string | `appointment` is a new office or seat. `departure` is from that office or seat, not always from the company. `role-change` is a new title or new duties. One of `appointment`, `departure`, `role-change`. |
| `title` | string, can be empty | The office in the filing's words. |
| `interim` | boolean | Whether the office is held for the time being. |
| `succeeds` | string, can be empty | Who held the office before. CEOs and CFOs only. |
| `before` | string, can be empty | Previous job. CEOs and CFOs only. |
| `next` | string, can be empty | What the person does next, where the filing says so. |
| `headline` | string | The change in one line. |
| `detail` | string, can be empty | A fuller sentence, where the record has one. |
| `filing` | url | The SEC filing. Where there is none, the company's own notice or page, or a press report. |
| `path` | path | Page of the person, or of the company. |
| `filed` | partial-date, can be empty | Day that source was filed or published. Empty for a web page without a date. |
| `recorded` | date | Day the change first appeared in this file. The file began on 2027-01-02. |
| `updated` | date, can be empty | Day one of the facts was last corrected. Empty if none was. |

### S&P 500 CEO changes

[`data/sp500/ceo-changes.csv`](data/sp500/ceo-changes.csv) · [JSON](data/sp500/ceo-changes.json)

One change of CEO at an S&P 500 company, in effect since January 1, 2026 or announced for later. Key: `companyId`, `announced`, `oldCeo`, `newCeo`.

| Column | Type | Meaning |
| --- | --- | --- |
| `ticker` | string | Main ticker of the company. |
| `company` | string | Name of the company. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `sector` | string | GICS sector. |
| `newCeo` | string, can be empty | Who takes the office. Empty while nobody is named. |
| `newCeoId` | string, can be empty | Their ID at this company. |
| `cameFrom` | string, can be empty | Their previous job. |
| `origin` | string, can be empty | Whether they come from inside the company, from its board or from outside. One of `inside`, `board`, `outside`. |
| `interim` | boolean | Whether they hold the office for the time being. |
| `newRole` | string, can be empty | `CEO`, or another form of it such as `co-CEO`. |
| `oldCeo` | string, can be empty | Who leaves the office. |
| `oldCeoId` | string, can be empty | Their ID at this company. |
| `oldCeoNext` | string, can be empty | What they do next, such as `Retiring` or `Executive Chair`. |
| `oldInterim` | boolean | Whether they held the office for the time being. |
| `oldRole` | string, can be empty | Like `newRole`, for whoever leaves. |
| `announced` | date | Day of the filing, or an earlier one it gives. |
| `effective` | partial-date, can be empty | Day of the handover. Empty where the filing gives none. |
| `note` | string, can be empty | When it happens, where the filing gives no day, or another remark. |
| `quote` | string | The sentence of the filing that says so. |
| `filing` | url | SEC filing behind the row. |
| `oldCeoLedgerId` | string, can be empty | ID across companies of whoever leaves, for those with a page at `https://execscout.org/people/{id}`. |
| `newCeoLedgerId` | string, can be empty | The same for whoever takes the office. |
| `filed` | date | Day of that filing. |

### S&P 500 CFO changes

[`data/sp500/cfo-changes.csv`](data/sp500/cfo-changes.csv) · [JSON](data/sp500/cfo-changes.json)

One change of CFO at an S&P 500 company, in effect since January 1, 2026 or announced for later. Key: `companyId`, `announced`, `oldCfo`, `newCfo`.

| Column | Type | Meaning |
| --- | --- | --- |
| `ticker` | string | Main ticker of the company. |
| `company` | string | Name of the company. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `sector` | string | GICS sector. |
| `newCfo` | string, can be empty | Who takes the office. Empty while nobody is named. |
| `newCfoId` | string, can be empty | Their ID at this company. |
| `cameFrom` | string, can be empty | Their previous job. |
| `origin` | string, can be empty | Whether they come from inside the company, from its board or from outside. One of `inside`, `board`, `outside`. |
| `interim` | boolean | Whether they hold the office for the time being. |
| `newRole` | string, can be empty | `CFO`, or `principal financial officer` for whoever signs the reports at a company without a CFO. |
| `oldCfo` | string, can be empty | Who leaves the office. |
| `oldCfoId` | string, can be empty | Their ID at this company. |
| `oldCfoNext` | string, can be empty | What they do next, such as `Retiring` or `CFO of FIS`. |
| `oldInterim` | boolean | Whether they held the office for the time being. |
| `oldRole` | string, can be empty | Like `newRole`, for whoever leaves. |
| `announced` | date | Day of the filing, or an earlier one it gives. |
| `effective` | partial-date, can be empty | Day of the handover. Empty where the filing gives none. |
| `note` | string, can be empty | When it happens, where the filing gives no day, or another remark. |
| `quote` | string | The sentence of the filing that says so. |
| `filing` | url | SEC filing behind the row. |
| `oldCfoLedgerId` | string, can be empty | ID across companies of whoever leaves, for those with a page at `https://execscout.org/people/{id}`. |
| `newCfoLedgerId` | string, can be empty | The same for whoever takes the office. |
| `filed` | date | Day of that filing. |

### S&P 500 CEO tenure

[`data/sp500/ceo-tenure.csv`](data/sp500/ceo-tenure.csv) · [JSON](data/sp500/ceo-tenure.json)

One CEO in office, longest-serving first. Two co-CEOs are two rows. Key: `companyId`, `ceoId`.

| Column | Type | Meaning |
| --- | --- | --- |
| `ticker` | string | Main ticker of the company. |
| `company` | string | Name of the company. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `sector` | string | GICS sector. |
| `rank` | integer | Place by time in office. CEOs who began on one date share it. Calculated. |
| `ceo` | string | Name of the CEO. |
| `ceoId` | string | Their ID at this company. |
| `role` | string | `CEO`, `co-CEO`, `interim CEO`, or the office the company gives its principal executive officer. |
| `since` | partial-date | Start of the current term in that office. |
| `years` | number, years | Time in office in full tenths. A year or a month alone counts from its middle. Calculated. |
| `chair` | boolean | Whether they also chair the board. |
| `note` | string, can be empty | Interim, co-CEO, predecessor-company or earlier terms, which `years` leaves out. |
| `noteFiling` | url, can be empty | Filing for the note, where it isn't `filing`. |
| `filing` | url | SEC filing that gives the start date. |
| `ceoLedgerId` | string, can be empty | ID of the CEO across companies, for those with a page at `https://execscout.org/people/{id}`. |

### S&P 500 say-on-pay votes

[`data/sp500/say-on-pay.csv`](data/sp500/say-on-pay.csv) · [JSON](data/sp500/say-on-pay.json)

One S&P 500 company's advisory vote on executive pay in the year the JSON file gives, lowest support first. The file moves on to the next year, and `yearly` keeps each one. `yearly`: [2026](data/sp500/say-on-pay-2026.csv). Key: `companyId`.

| Column | Type | Meaning |
| --- | --- | --- |
| `ticker` | string | Main ticker of the company. |
| `company` | string | Name of the company. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `sector` | string | GICS sector. |
| `meeting` | date | Day of the meeting. |
| `support` | number, percent | Votes for, as a share of votes for and against. Calculated. |
| `previous` | number, percent, can be empty | The same at the meeting a year before. Calculated. |
| `change` | number, percentage points, can be empty | `support` minus `previous`. Calculated. |
| `ceoPay` | number, USD, can be empty | Total pay of the CEO for the last fiscal year that ended before the meeting. Where two people were CEO in that year it is the higher pay, and `ceoPayName` says whose. The vote itself is on the pay of all named executives. |
| `for` | number, shares | Votes for. |
| `against` | number, shares | Votes against. |
| `abstain` | number, shares, can be empty | Abstentions. They don't count in the support percentage. |
| `brokerNonVotes` | number, shares, can be empty | Shares whose broker had no instructions. They don't count in the support percentage. |
| `filing` | url | SEC filing with the result. |
| `ceoPayName` | string, can be empty | Whose pay `ceoPay` is. It can be somebody who has left the office since. |
| `ceoPayId` | string, can be empty | Their ID at this company. |
| `ceoPayYearEnd` | date, can be empty | Last day of the fiscal year it was paid for. |
| `ceoPayFiling` | url, can be empty | SEC filing with that pay. |

### S&P 500 director votes

[`data/sp500/director-votes.csv`](data/sp500/director-votes.csv) · [JSON](data/sp500/director-votes.json)

One nominee at one S&P 500 company's election in the year the JSON file gives, lowest support first. The file moves on to the next year, and `yearly` keeps each one. `yearly`: [2026](data/sp500/director-votes-2026.csv). Key: `companyId`, `meeting`, `director`, `shareClass`.

| Column | Type | Meaning |
| --- | --- | --- |
| `ticker` | string | Main ticker of the company. |
| `company` | string | Name of the company. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `sector` | string | GICS sector. |
| `director` | string | Name of the nominee. |
| `directorId` | string, can be empty | Their ID at this company. Empty for someone our record of it doesn't have. |
| `meeting` | date | Day of the vote. Where a class voted again once the meeting resumed, it is that day, which the election history has as `reconvened`. |
| `support` | number, percent | Votes for, as a share of votes for, against and withheld. Calculated. |
| `for` | number, shares | Votes for. |
| `against` | number, shares, can be empty | Votes against. |
| `withheld` | number, shares, can be empty | Votes withheld. |
| `abstain` | number, shares, can be empty | Abstentions. They don't count in the support percentage. |
| `brokerNonVotes` | number, shares, can be empty | Shares whose broker had no instructions. They don't count in the support percentage. |
| `shareClass` | string, can be empty | Class of shares, where the company's classes vote or count apart. |
| `filing` | url | SEC filing with the result. |
| `directorLedgerId` | string, can be empty | ID of the nominee across companies, for those with a page at `https://execscout.org/people/{id}`. |

### S&P 500 CEO pay

[`data/sp500/ceo-pay.csv`](data/sp500/ceo-pay.csv) · [JSON](data/sp500/ceo-pay.json)

One person who was CEO of an S&P 500 company during its last reported fiscal year, highest total first. A year with two CEOs has two rows. Key: `companyId`, `fiscalYearEnd`, `ceo`.

| Column | Type | Meaning |
| --- | --- | --- |
| `ticker` | string | Main ticker of the company. |
| `company` | string | Name of the company. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `sector` | string | GICS sector. |
| `ceo` | string | Who was paid. |
| `ceoId` | string, can be empty | Their ID at this company. |
| `successor` | string, can be empty | Who has the office now, if it was handed over for good since. |
| `fiscalYearEnd` | date | Last day of the fiscal year. |
| `total` | number, USD | Total pay in the Summary Compensation Table. |
| `ratio` | number, can be empty | Pay ratio to the median employee, as the company reports it. |
| `medianEmployee` | number, USD, can be empty | Pay of the median employee, as the company reports it. |
| `tsr` | number, USD, can be empty | What $100 in the stock became over the years of the pay-versus-performance table. |
| `peerTsr` | number, USD, can be empty | The same for the peer group or index the company chose. |
| `support` | number, percent, can be empty | Support in the say-on-pay vote after this fiscal year. Calculated. |
| `filing` | url | SEC filing with the total. |
| `actuallyPaid` | number, USD, can be empty | “Compensation actually paid” under SEC rules. It counts changes in the value of equity and pensions and can be negative. |
| `payNote` | string, can be empty | Remark on the pay or the returns. |
| `performanceFiling` | url, can be empty | Filing for the returns and `actuallyPaid`, where it isn't `filing`. |
| `ratioFiling` | url, can be empty | Filing for the pay ratio, where it isn't `filing`. |
| `ratioBasis` | string, can be empty | Whose pay the company used for the ratio, or what it counted. |
| `ratioPay` | number, USD, can be empty | The amount it used, where that isn't `total`. |
| `ratioMismatch` | boolean, can be empty | `true` where the printed ratio is more than one off `ratioPay` divided by `medianEmployee`. |
| `ceoLedgerId` | string, can be empty | ID of the person across companies, for those with a page at `https://execscout.org/people/{id}`. |
| `meeting` | date, can be empty | Day of the vote behind `support`, as in the say-on-pay files. |

### Board interlocks

[`data/interlocks.csv`](data/interlocks.csv) · [JSON](data/interlocks.json)

One person on two or more boards, most boards first. Key: `id`.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | string | ID of the person across companies. Their page is `https://execscout.org/people/{id}`. |
| `name` | string | Name of the person. |
| `seatCount` | integer | Number of boards among the companies covered. Calculated. |
| `companies` | string | Names of the companies, separated by `; `. |
| `tickers` | string | Their tickers, in the same order. |
| `roles` | string | Role at each, as `company: role`. |
| `url` | path | Page of the person. |
| `companyIds` | string | IDs of the companies, in the same order. |

### Committee chairs and lead directors

[`data/committee-chairs.csv`](data/committee-chairs.csv) · [JSON](data/committee-chairs.json)

One chair of an audit, compensation or governance committee, or one lead independent director, lowest support first. Key: `companyId`, `role`, `committee`, `director`.

| Column | Type | Meaning |
| --- | --- | --- |
| `company` | string | Name of the company. |
| `ticker` | string | Main ticker of the company. |
| `sector` | string | GICS sector. |
| `role` | string | The role, in our words. One of `Audit chair`, `Compensation chair`, `Nominating & governance chair`, `Lead independent director`. |
| `committee` | string | Name of the committee, in the company's words. |
| `director` | string | Name of the director. |
| `since` | partial-date, can be empty | When they joined the board. |
| `tenureYears` | number, years, can be empty | Time on the board. In whole years where only the year they joined is on file. Calculated. |
| `supportPct` | number, percent, can be empty | Votes for them at that meeting, as a share of votes for, against and withheld. Empty for a director who wasn't up for election. Calculated. |
| `supportChangePts` | number, percentage points, can be empty | Change from the meeting before. Calculated. |
| `meeting` | date, can be empty | Day of the latest meeting on file. |
| `url` | path | Page of the director. |
| `filing` | url, can be empty | SEC filing with the votes or with the role. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `personId` | string | ID of the director at this company. |

## CSV files on execscout.org

### Executives and directors

[CSV](https://execscout.org/api/v1/leadership.csv) · [JSON](https://execscout.org/api/v1/leadership.json)

One person at one company: who is in office or on the board, who left since the latest proxy statement and who is named for later. Key: `companyId`, `personId`.

| Column | Type | Meaning |
| --- | --- | --- |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `company` | string | Name of the company. |
| `ticker` | string | Main ticker of the company. |
| `personId` | string | ID of the person at this company. |
| `ledgerId` | string, can be empty | ID of the person across companies, for those with a page at `https://execscout.org/people/{ledgerId}`. |
| `name` | string | Name of the person. |
| `asOf` | date | Day the row describes. |
| `executiveTitle` | string, can be empty | Executive office. Empty for a director who has none. |
| `executiveBasis` | string, can be empty | Where the title comes from. `current`: the company's full record. `proxy`: the pay table of the latest proxy statement. `annual`: the list of officers in the annual report. `filing`: an insider form. `appointment`: a filing about the office. `incoming`: named, not in office yet. `former`: has left it. One of `current`, `proxy`, `annual`, `filing`, `appointment`, `incoming`, `former`. |
| `executiveSince` | partial-date, can be empty | Start in the office. |
| `executiveUntil` | partial-date, can be empty | End in the office. |
| `officerSince` | date, can be empty | Day they became an officer, from their first insider form. |
| `payYear` | integer, can be empty | Fiscal year of the pay table the title comes from. |
| `chiefExecutive` | boolean | Whether they are CEO or co-CEO now. |
| `filedTitle` | string, can be empty | Title in the annual report's list of officers. |
| `listedAs` | string, can be empty | Name in that list, where it is another form. |
| `reportedAge` | integer, years, can be empty | Age in that list. |
| `officerForm` | string, can be empty | Form that has the list. |
| `officerScope` | string, can be empty | Who the list names: all `officers`, or another group the filing describes. |
| `officerAsOf` | date, can be empty | Day the list describes, where the filing gives one. |
| `officerFiled` | date, can be empty | Day the list was filed. |
| `officerFiling` | url, can be empty | The filing with the list. |
| `officerPath` | path, can be empty | Where the list stands on ExecScout. |
| `boardRole` | string, can be empty | Role on the board. Empty for someone who isn't on it. |
| `activeDirector` | boolean | Whether they sit on the board now. |
| `boardSince` | partial-date, can be empty | Start on the board. |
| `boardUntil` | partial-date, can be empty | End on the board. |
| `independent` | boolean, can be empty | Whether the company calls the director independent. Empty where it doesn't say. |
| `committees` | string, can be empty | Committees, separated by ` \| `. The chair of one has ` (Chair)` after it. |
| `elections` | integer | Number of elections on file. Calculated. |
| `latestElection` | date, can be empty | Day of the latest one. |
| `supportPct` | number, percent, can be empty | Votes for them there, as a share of votes for, against and withheld. Calculated. |
| `electionFiling` | url, can be empty | Filing with that result. |
| `roleSources` | urls, can be empty | Sources of the roles. |
| `portrait` | path, can be empty | Picture of the person. Pictures belong to whoever `portraitCredit` names and aren't under the license of this file. |
| `portraitThumb` | path, can be empty | The same, small. |
| `portraitSource` | url, can be empty | Page the picture comes from. |
| `portraitCredit` | string, can be empty | Who to credit for it. |
| `path` | path | Page of the person at this company. |
| `personCik` | integer, can be empty | Number the SEC gives the person as an insider (reporting owner CIK). It is the same at every company. Empty where we haven't matched an insider form. |

### Insider share ownership

[CSV](https://execscout.org/api/v1/insider-shares.csv) · [JSON](https://execscout.org/api/v1/insider-shares.json)

One class of shares one executive or director owns, at the S&P 500 companies without a full record. Key: `companyId`, `personId`, `shareClass`.

| Column | Type | Meaning |
| --- | --- | --- |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `company` | string | Name of the company. |
| `ticker` | string | Main ticker of the company. |
| `personId` | string | ID of the person at this company. |
| `name` | string | Name of the person. |
| `title` | string, can be empty | Office or seat. |
| `shareClass` | string, can be empty | Class of shares, where the company's classes vote or count apart. |
| `shares` | number, shares | Shares held, adjusted for later splits. Options are left out. |
| `direct` | number, shares | Part of them held directly. |
| `indirect` | number, shares | Part of them held through a trust, the family or a company. |
| `includesStockUnits` | boolean | Whether the form counts stock units as shares. |
| `price` | number, USD | What one share counts for: the last close, or for a class without a price of its own the close of the shares it turns into. |
| `priceDate` | date | Day of that close. |
| `value` | integer, USD | `shares` times `price`. Calculated. |
| `alsoReportedBy` | string, can be empty | Who else reports the same shares, separated by ` \| `. Don't add those rows up. |
| `asOf` | date | Day of the balance. |
| `form` | string | SEC form that prints it. |
| `filed` | date | Day of that filing. |
| `filing` | url | SEC filing behind the row. |
| `olderFilings` | urls, can be empty | Earlier forms that hold part of the balance. |

### Director election history

[CSV](https://execscout.org/api/v1/director-elections.csv) · [JSON](https://execscout.org/api/v1/director-elections.json)

One nominee in one election since 2010. Key: `companyId`, `meeting`, `name`, `shareClass`, `slate`.

| Column | Type | Meaning |
| --- | --- | --- |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `company` | string | Name of the company. |
| `ticker` | string | Main ticker of the company. |
| `meeting` | date | Day of the meeting. |
| `filed` | date, can be empty | Day of `filing`. |
| `filing` | url | SEC filing or exchange notice with the result. |
| `reportUrl` | url, can be empty | The report around it, where `filing` is an exhibit. |
| `note` | string, can be empty | Remark on the result. |
| `contested` | boolean, can be empty | `true` where rival nominees stood. |
| `elected` | boolean, can be empty | `true` where the filing says that the nominees were elected. Empty where it doesn't say so. |
| `reconvened` | date, can be empty | Day the election was resumed, where the meeting was adjourned for it. The counts are from that day. |
| `seats` | integer, can be empty | Seats open, where more people stood than that. |
| `noQuorum` | boolean, can be empty | `true` where too few shares of the class voted for an election. |
| `unreadable` | string, can be empty | The count that can't be read in the filing. |
| `name` | string | Name on the ballot. |
| `personId` | string, can be empty | ID of the nominee at this company. Empty for someone our record of it doesn't have. |
| `ledgerId` | string, can be empty | ID of the person across companies, for those with a page at `https://execscout.org/people/{ledgerId}`. |
| `shareClass` | string, can be empty | Class of shares, where the company's classes vote or count apart. |
| `slate` | string, can be empty | Whose nominee, in a contested election. |
| `for` | number, shares, can be empty | Votes for. |
| `against` | number, shares, can be empty | Votes against. |
| `withheld` | number, shares, can be empty | Votes withheld. |
| `againstOrWithheld` | number, shares, can be empty | Votes against or withheld, where the filing adds them up. |
| `abstain` | number, shares, can be empty | Abstentions. They don't count in the support percentage. |
| `uncast` | number, shares, can be empty | Shares present that didn't vote, where the filing counts them. |
| `brokerNonVotes` | number, shares, can be empty | Shares whose broker had no instructions. They don't count in the support percentage. |
| `otherVotes` | number, shares, can be empty | A count the filing calls something else. |
| `otherLabel` | string, can be empty | What it calls `otherVotes`. |
| `supportPct` | number, percent, can be empty | Votes for, as a share of votes for, against and withheld. Empty for a contested seat and where a count is missing. Calculated. |
| `reportedPct` | number, percent, can be empty | The percentage the filing itself gives. |
| `receivedOnly` | boolean, can be empty | `true` where the filing gives only the votes received. |
| `totalVotes` | number, shares, can be empty | All votes, where the filing gives their sum. |
| `original` | url, can be empty | The first report of the result, where `filing` is a later one that corrects or completes it. |
| `electionBrokerNonVotes` | number, shares, can be empty | Broker non-votes for the election as a whole, where the filing gives one count. |
| `brokerClass` | string, can be empty | Directors that count is for. |

### Executive pay votes by meeting

[CSV](https://execscout.org/api/v1/say-on-pay-history.csv) · [JSON](https://execscout.org/api/v1/say-on-pay-history.json)

One advisory vote on executive pay since 2010. Key: `companyId`, `meeting`.

| Column | Type | Meaning |
| --- | --- | --- |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `company` | string | Name of the company. |
| `ticker` | string | Main ticker of the company. |
| `meeting` | date | Day of the meeting. |
| `filed` | date | Day of that filing. |
| `filing` | url | SEC filing with the result. |
| `reportUrl` | url, can be empty | The report around it, where `filing` is an exhibit. |
| `for` | number, shares | Votes for. |
| `against` | number, shares | Votes against. |
| `abstain` | number, shares, can be empty | Abstentions. They don't count in the support percentage. |
| `brokerNonVotes` | number, shares, can be empty | Shares whose broker had no instructions. They don't count in the support percentage. |
| `supportPct` | number, percent | Votes for, as a share of votes for and against, to two decimals. Calculated. |
| `uncast` | number, shares, can be empty | Shares present that didn't vote, where the filing counts them. |
| `withheld` | number, shares, can be empty | Votes withheld, where the ballot had those. They aren't in `supportPct`. |

### Fund voting history

[CSV](https://execscout.org/api/v1/fund-votes.csv) · [JSON](https://execscout.org/api/v1/fund-votes.json)

One instruction of one fund on one ballot item, from Form N-PX. Votes split three ways are three rows. Key: `accession`, `entry`, `choice`.

| Column | Type | Meaning |
| --- | --- | --- |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `meeting` | date | Day of the meeting. |
| `fund` | string | Name of the fund. |
| `seriesId` | string | Number the SEC gives the fund. |
| `cusip` | string | CUSIP of the shares. |
| `periodEnd` | date | End of the year the form covers. |
| `filed` | date | Day of that filing. |
| `accession` | string | Number of the filing on EDGAR. |
| `filing` | url | SEC filing behind the row. |
| `scope` | string, can be empty | Which of the fund's votes we read, where it isn't all of them. |
| `kind` | string | What the vote was on. One of `director`, `say-on-pay`. |
| `name` | string | Name of the nominee, or `Say on pay`. |
| `personId` | string, can be empty | ID of the nominee at this company. |
| `entry` | number | Place of the item in the form. In a form from before 2024 it is the number printed beside the item, such as `1.1`. |
| `sharesVoted` | number, shares, can be empty | Shares the fund voted on the item, in all its instructions together. |
| `sharesOnLoan` | number, shares, can be empty | Shares it had lent out and didn't vote. |
| `choice` | string, can be empty | How it voted. `Takenoaction` means that it didn't. One of `FOR`, `AGAINST`, `WITHHOLD`, `ABSTAIN`, `Takenoaction`. |
| `choiceShares` | number, shares, can be empty | Shares voted that way. |

### Board accountability after pay votes

[CSV](https://execscout.org/api/v1/board-accountability.csv) · [JSON](https://execscout.org/api/v1/board-accountability.json)

One S&P 500 company whose executive pay had less than 70% support in 2025 or 2026. Key: `companyId`.

| Column | Type | Meaning |
| --- | --- | --- |
| `ticker` | string | Main ticker of the company. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `company` | string | Name of the company. |
| `sector` | string | GICS sector. |
| `meeting2025` | date, can be empty | Day of the 2025 meeting. The columns with 2026 and 2027 in their name say the same of those years. |
| `for2025` | number, shares, can be empty | Votes for. |
| `against2025` | number, shares, can be empty | Votes against. |
| `supportPct2025` | number, percent, can be empty | Votes for, as a share of votes for and against. Calculated. |
| `filing2025` | url, can be empty | SEC filing with the result. |
| `responseType` | string, can be empty | What the board did after a vote under 70% in 2025: a change to the plan, a commitment or only a disclosure. |
| `response` | string, can be empty | What the next proxy statement says about it. |
| `proxyFiled` | date, can be empty | Day of that proxy statement. |
| `section` | string, can be empty | Heading it is under. |
| `proxy` | url, can be empty | The proxy statement. |
| `meeting2026` | date | Day of the 2026 meeting. |
| `for2026` | number, shares | Votes for. |
| `against2026` | number, shares | Votes against. |
| `supportPct2026` | number, percent | Votes for, as a share of votes for and against. Calculated. |
| `filing2026` | url | SEC filing with the result. |
| `changePoints` | number, percentage points, can be empty | Support in 2026 minus support in 2025. Calculated. |
| `evidence` | string, can be empty | What a later filing shows about the response. |
| `evidenceFiled` | date, can be empty | Day of that filing. |
| `evidenceSource` | url, can be empty | That filing. |
| `nextCheck` | string, can be empty | What to look for next. |
| `watch` | boolean | `true` where support was under 70% in 2026. |
| `meeting2027` | date, can be empty | Day of the 2027 meeting, for the companies with `watch`. |
| `for2027` | number, shares, can be empty | Votes for. |
| `against2027` | number, shares, can be empty | Votes against. |
| `supportPct2027` | number, percent, can be empty | Votes for, as a share of votes for and against. Calculated. |
| `filing2027` | url, can be empty | SEC filing with the result. |
| `url` | url | Page on ExecScout. |
| `asOf` | date | Day the review was last brought up to date. |

### Board elections and appointments

[CSV](https://execscout.org/api/v1/board-elections.csv) · [JSON](https://execscout.org/api/v1/board-elections.json)

One board seat filled between annual meetings, from a selection we reviewed. Key: `id`.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | string | ID of the record. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `cik` | integer, can be empty | Number the SEC gives the company. |
| `ticker` | string | Main ticker of the company. |
| `company` | string | Name of the company. |
| `person` | string | Name of the director. |
| `method` | string | Who filled the seat: the `board`, a `merger`, or `unclear` where the filing doesn't say. One of `board`, `merger`, `unclear`. |
| `decided` | date, can be empty | Day of the decision. |
| `joined` | date, can be empty | First day on the board. |
| `sponsor` | string, can be empty | Who recommended or designated the director. |
| `committees` | string, can be empty | Committees at the start, separated by ` \| `. |
| `term` | string, can be empty | How long the first term runs. |
| `note` | string, can be empty | Remark. |
| `appointmentFiled` | date | Day of the filing about the appointment. |
| `appointmentUrls` | urls | Filings about it. |
| `priorMeeting` | date, can be empty | Day of the annual meeting before. |
| `priorNominees` | integer, can be empty | Number of directors up for election there. |
| `priorAllElected` | boolean, can be empty | `true` where the filing says that all of them were elected. |
| `priorUrl` | urls, can be empty | Filing with that result. |
| `nominatedFor` | date, can be empty | Day of the first meeting whose proxy statement nominates the director. |
| `proxyUrl` | urls, can be empty | That proxy statement. |
| `voteDate` | date, can be empty | Day shareholders first voted on the director. |
| `outcome` | string, can be empty | Result of that vote. One of `elected`, `not-elected`. |
| `daysToVote` | integer, days, can be empty | Days from `joined` to `voteDate`. Calculated. |
| `supportPct` | number, percent, can be empty | Votes for, as a share of votes for, against and withheld. Calculated. |
| `for` | number, shares, can be empty | Votes for. |
| `against` | number, shares, can be empty | Votes against. |
| `withheld` | number, shares, can be empty | Votes withheld. |
| `abstain` | number, shares, can be empty | Abstentions. They don't count in the support percentage. |
| `brokerNonVotes` | number, shares, can be empty | Shares whose broker had no instructions. They don't count in the support percentage. |
| `resultUrl` | urls, can be empty | Filing with the result. |
| `exit` | date, can be empty | Last day on the board, for a director who left before a vote. |
| `exitUrl` | urls, can be empty | Filing that says so. |
| `asOf` | date | Day the review was last brought up to date. |
| `url` | url | Page on ExecScout. |

### Executive pay follow-through

[CSV](https://execscout.org/api/v1/compensation-follow-through.csv) · [JSON](https://execscout.org/api/v1/compensation-follow-through.json)

One executive appointment whose first filing left the pay open, from a selection we reviewed. Key: `id`.

| Column | Type | Meaning |
| --- | --- | --- |
| `id` | string | ID of the record. |
| `ticker` | string | Main ticker of the company. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `company` | string | Name of the company. |
| `person` | string | Name of the executive. |
| `role` | string | The office. |
| `status` | string | `pending`: no later filing yet. `partial`: some of the terms. `unchanged`: the pay stays the same. `disclosed`: the terms are out. One of `pending`, `partial`, `unchanged`, `disclosed`. |
| `appointed` | date, can be empty | Day of the appointment. |
| `effective` | date, can be empty | First day in the office. |
| `initial` | string | What the first filing says about the pay. |
| `appointmentFiled` | date | Day of the first filing. |
| `appointmentForm` | string | Its form. |
| `appointmentUrl` | url | The first filing. |
| `interimDisclosures` | string, can be empty | Filings in between, separated by ` \| `: day, form, address and what it says. |
| `decision` | date, can be empty | Day the terms were decided. |
| `termsFiled` | date, can be empty | Day of the latest filing with terms. |
| `termsForm` | string, can be empty | Its form. |
| `termsUrl` | url, can be empty | That filing. |
| `daysToDisclosure` | integer, days, can be empty | Days from the first filing to the one that settles the pay. Calculated. |
| `daysOpen` | integer, days, can be empty | Days since the first filing, while terms are missing. Calculated. |
| `salary` | number, USD, can be empty | Base salary for a year. |
| `bonusPct` | number, percent, can be empty | Target bonus for a year, as a share of base salary. |
| `equity` | number, USD, can be empty | Target equity award for a year. |
| `result` | string, can be empty | What the later filing says. |
| `next` | string, can be empty | What is still to come. |
| `asOf` | date | Day the review was last brought up to date. |
| `url` | url | Page on ExecScout. |

### Disappearing metrics

[CSV](https://execscout.org/api/v1/disappearing-metrics.csv) · [JSON](https://execscout.org/api/v1/disappearing-metrics.json)

One operating measure a company stopped reporting, redefined or plans to drop. Key: `changeId`, `metric`, `priorPeriod`.

| Column | Type | Meaning |
| --- | --- | --- |
| `company` | string | Name of the company. |
| `ticker` | string | Main ticker of the company. |
| `cik` | integer, can be empty | Number the SEC gives the company. |
| `changeId` | string | ID of the decision. Measures that changed together share it. |
| `kind` | string | What happens to the measure. One of `Set to end`, `Regular updates ended`, `Removed from key metrics`, `Moved to earnings release`, `Definition changed`. |
| `effectivePeriod` | string | First period on the new basis, in the company's fiscal calendar. |
| `metric` | string | Name of the measure. |
| `priorPeriod` | string | Period of its last figure on the old basis. |
| `value` | number | That figure, in `unit`. |
| `unit` | string | Unit of `value`. One of `USD`, `USD/month`, `USD million`, `USD billion`, `percent`, `count`, `million`, `billion`. |
| `priorSources` | urls | Filings with that figure. |
| `change` | string | What the company said about the change. |
| `changeSources` | urls | Filings that say so. |
| `followUp` | string | What later reports show. |
| `followUpSources` | urls | Those reports. |
| `executivePay` | string, can be empty | How the measure counted toward executive pay, where a proxy statement says so. |
| `paySources` | urls, can be empty | That proxy statement. |
| `url` | url | Page on ExecScout. |
| `companyId` | string, can be empty | ID of the company, for those with a page at `https://execscout.org/{companyId}`. |

### Companies of a sector

`https://execscout.org/api/v1/sectors/{sector}.csv` · `https://execscout.org/api/v1/sectors/{sector}.json`

One company of the sector. There is one file a sector, such as `/api/v1/sectors/energy.csv`. Key: `companyId`.

| Column | Type | Meaning |
| --- | --- | --- |
| `sector` | string | GICS sector. |
| `company` | string | Name of the company. |
| `ticker` | string | Main ticker of the company. |
| `coverage` | string | `full` for a full record, `sp500-short` for the other members of the S&P 500. One of `full`, `sp500-short`. |
| `ceo` | string, can be empty | CEO now. |
| `ceoPayUsd` | number, USD, can be empty | Total CEO pay in the last reported fiscal year, the higher one where two people were CEO. |
| `paidCeo` | string, can be empty | Whose pay that is, where somebody else is CEO now. |
| `payRatio` | number, can be empty | Pay ratio to the median employee, as the company reports it. |
| `sayOnPayPct` | number, percent, can be empty | Support in the latest say-on-pay vote. It can be on the pay of an earlier year than `ceoPayUsd`. Calculated. |
| `lowestDirectorVotePct` | number, percent, can be empty | Lowest support of a nominee at the latest election. Calculated. |
| `directorCount` | integer, can be empty | Directors on the board. Calculated. |
| `boardMedianAge` | integer, years, can be empty | Their median age. Calculated. |
| `multiBoardDirectors` | integer | Those of them on another board we cover. Calculated. |
| `orgModel` | string, can be empty | How management is built, judged by titles: by function, with one head of a business, or with two or more. Full records only. One of `functional`, `hybrid`, `divisional`. Calculated. |
| `hasCeoChange` | string | Whether the CEO changes file has the company. One of `yes`, `no`. |
| `url` | url | Page on ExecScout. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |

### S&P 500 auditor tenure

[CSV](https://execscout.org/api/v1/sp500/auditor-tenure.csv) · [JSON](https://execscout.org/api/v1/sp500/auditor-tenure.json)

One S&P 500 company that has had its auditor since 1977 or earlier, longest first. Key: `companyId`.

| Column | Type | Meaning |
| --- | --- | --- |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `company` | string | Name of the company. |
| `ticker` | string | Main ticker of the company. |
| `auditor` | string | The auditor, by its name today. |
| `auditorSince` | integer | First year the filing gives. |
| `auditorSinceOrEarlier` | string | `yes` where the filing says that it can be longer. One of `yes`, `no`. |
| `filed` | date | Day of that filing. |
| `filing` | url | SEC filing behind the row. |
| `url` | url | Page on ExecScout. |
| `asOf` | date | Day the row describes. |

### AI accuracy on S&P 500 CEOs and boards

[CSV](https://execscout.org/api/v1/ai-accuracy.csv) · [JSON](https://execscout.org/api/v1/ai-accuracy.json)

One wrong statement of one AI assistant about one company's CEO or board. Key: `companyId`, `assistant`, `webSearch`, `miss`, `answered`.

| Column | Type | Meaning |
| --- | --- | --- |
| `edition` | partial-date | Month of the test. |
| `assistant` | string | The assistant. |
| `webSearch` | string | Whether it could search the web. One of `yes`, `no`. |
| `model` | string | The model that answered. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `company` | string | Name of the company. |
| `ticker` | string | Main ticker of the company. |
| `miss` | string | What was wrong. One of `Wrong CEO`, `Start date`, `Departed directors`. |
| `answered` | string | What the assistant said. |
| `filingsShow` | string | What the filings show. |
| `date` | partial-date, can be empty | Day that settles it: the handover, the start or the end on the board. |
| `filing` | url | Filing that shows it. |
| `proxy` | url, can be empty | Latest proxy statement, where the departure has no day of its own or came at that meeting. |
| `url` | url | Page on ExecScout. |

### AI accuracy: every graded answer

[CSV](https://execscout.org/api/v1/ai-accuracy-answers.csv) · [JSON](https://execscout.org/api/v1/ai-accuracy-answers.json)

One answer of one AI assistant about one company. Key: `companyId`, `assistant`, `webSearch`.

| Column | Type | Meaning |
| --- | --- | --- |
| `edition` | partial-date | Month of the test. |
| `assistant` | string | The assistant. |
| `webSearch` | string | Whether it could search the web. One of `yes`, `no`. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `company` | string | Name of the company. |
| `ticker` | string | Main ticker of the company. |
| `ceo` | string | CEO on the day of the test, by the filings. |
| `ceoSince` | partial-date, can be empty | Start in the office. |
| `directors` | integer | Directors on the board that day. |
| `read` | string | `no` where the answer couldn't be read. One of `yes`, `no`. |
| `ceoVerdict` | string, can be empty | `right`, `stale` (a former CEO), `early` (not in office yet), `fresh` (within a week of a handover, not counted), `wrong` or `none` (no name). |
| `startDateVerdict` | string, can be empty | `right` within a quarter, `wrong`, `open` where there is more than one fair answer, or `none`. Graded only for a right CEO. |
| `boardVerdict` | string, can be empty | `same` board, `left` where it names someone who had left, `differs` in another way, or `none`. |
| `namesGiven` | integer, can be empty | Directors the answer names. |
| `directorsFound` | integer, can be empty | Those of them on the board. |
| `departedNamed` | integer, can be empty | Those who had left. |
| `directorsLeftOut` | integer, can be empty | Directors it doesn't name. |
| `namesNotPlaced` | integer, can be empty | Names we couldn't match to anyone. |

### Screener

[CSV](https://execscout.org/api/v1/screener.csv) · [JSON](https://execscout.org/api/v1/screener.json)

One company. The address takes the filters of `https://execscout.org/screener`. Key: `companyId`.

| Column | Type | Meaning |
| --- | --- | --- |
| `company` | string | Name of the company. |
| `ticker` | string | Main ticker of the company. |
| `cik` | integer, can be empty | Number the SEC gives the company. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `sector` | string | GICS sector. |
| `sp500` | string | Whether it is in the S&P 500. One of `yes`, `no`. |
| `chair` | string, can be empty | Who chairs the board. |
| `chairType` | string, can be empty | How they sit: as `ceo`, as another `executive`, as an `independent` director, or as a `non-executive` the company doesn't call independent. One of `ceo`, `executive`, `independent`, `non-executive`. |
| `directorCount` | integer, can be empty | Directors on the board. Calculated. |
| `independentPct` | number, percent, can be empty | Share of them the company calls independent. Calculated. |
| `medianBoardTenureYears` | number, years, can be empty | Median time on the board. Calculated. |
| `boardMedianAge` | integer, years, can be empty | Median age of the board. Calculated. |
| `multiBoardDirectors` | integer | Directors on another board we cover. Calculated. |
| `lowestDirectorVotePct` | number, percent, can be empty | Lowest support of a nominee at the latest election. Calculated. |
| `lowestDirector` | string, can be empty | Who had it. |
| `ceo` | string, can be empty | CEO now. |
| `ceoSince` | partial-date, can be empty | Start in the office. |
| `coCeo` | string, can be empty | The other CEO, where there are two. |
| `ceoPayUsd` | number, USD, can be empty | Total CEO pay in the last reported fiscal year, the higher one where two people were CEO. |
| `paidCeo` | string, can be empty | Whose pay that is, where somebody else is CEO now. |
| `payRatio` | number, can be empty | Pay ratio to the median employee, as the company reports it. |
| `sayOnPayPct` | number, percent, can be empty | Support in the latest say-on-pay vote. It can be on the pay of an earlier year than `ceoPayUsd`. Calculated. |
| `hasCeoChange` | string | Whether the CEO changes file has the company. One of `yes`, `no`. |
| `incorporatedIn` | string, can be empty | State or country of incorporation. |
| `auditor` | string, can be empty | The auditor, by its name today. |
| `auditorSince` | integer, can be empty | First year the filing gives. |
| `auditorSinceOrEarlier` | string, can be empty | `yes` where the filing says that it can be longer. One of `yes`, `no`. |
| `employees` | integer, can be empty | Employees, as the company reports them. |
| `orgModel` | string, can be empty | How management is built, judged by titles: by function, with one head of a business, or with two or more. Full records only. One of `functional`, `hybrid`, `divisional`. Calculated. |
| `url` | url | Page on ExecScout. |
| `asOf` | date | Day the row describes. |
| `ceoPayYearEnd` | date, can be empty | Last day of the fiscal year `ceoPayUsd` was paid for. |
| `ceoPayFiling` | url, can be empty | SEC filing with that pay. |

### Boards since 2010

[CSV](https://execscout.org/data/board-rosters.csv)

One director on one full board. A company has one board a year, for the years on file. Key: `companyId`, `date`, `director`.

| Column | Type | Meaning |
| --- | --- | --- |
| `company` | string | Name of the company. |
| `companyId` | string | ID of the company. Its page is `https://execscout.org/{companyId}`. |
| `year` | integer | Year of `date`. |
| `director` | string | Name of the director, as the filing prints it. |
| `date` | date | Day the board is from. |
| `dateType` | string | What that day is: the election, a day the filing gives, or the day of the proxy statement. One of `Elected`, `As of`, `Proxy filed`. |
| `members` | integer | Directors on that board. Calculated. |
| `form` | string | Kind of filing that lists them. |
| `filed` | date, can be empty | Day of that filing. |
| `filing` | url | SEC filing behind the row. |
| `section` | string, can be empty | Heading the list is under. |
| `electionResult` | url, can be empty | Filing with the result of the election. |

## JSON only

Every JSON file has `schemaVersion` `1`, its `dataset` name and a `records` array, with `checked` or `asOf` for the day. The JSON files of the tables above have the same records, some with more detail: `interlocks.json` also has `pairs` of companies that share directors.

- `companies.json`: the companies with a full record: listings, the day it was checked, its Atom feed and every source behind it.
- `persons.json`, `role-stints.json` and `roster-events.json`: the people, offices and changes of those companies as linked tables.
- `people-index.json`: everyone with a page of their own, at `https://execscout.org/people/{id}` and `https://execscout.org/api/v1/people/{id}.json`.
- `screener.json` and `sectors.json`: one record a company and one a sector.
- `sp500/governance-almanac.json`: the figures of the annual report.
- `governance-radar.json`: each record has a stable `id`, `companyId`, `ticker`, `kind`, `headline`, `date`, relative `path` and `sources` with document titles and addresses. The date is that of the event or of the latest supporting source check. Pay committee links and repeat votes include the companies without a full record. Succession, advance notice and insider clusters use the full records. [Selection rules](https://execscout.org/governance/radar).
- `daily-brief.json` and `daily-edition.json`: the brief has an `asOf` date, `upcoming` handovers, vote `flashpoints` and dated `records`. The edition has the suggested `caption`, `graphic`, destination `url` and up to five rows with `sourceUrl`. Its `calendar` flag tells scheduled dates from recent filings.
- `columns.json`: the descriptions on this page. [How changes are recorded](docs/sync.md).
