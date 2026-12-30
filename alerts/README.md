# Company and person alerts

Watch appointments, departures, retirements and other board or executive changes from the [roster event export](https://execscout.org/api/v1/roster-events.json). Each alert links to the record and its latest dated source. Announcement and effective dates retain their original precision.

## Preview and Atom

Run from the repository root with Python 3.10 or newer. The default preview reads local files, requires no credentials and sends nothing.

```sh
python alerts/watch.py --company AAPL
python alerts/watch.py --person tim-cook --live
python alerts/watch.py --company apple --live --atom > apple.atom
```

Use a full dossier ID or unique ticker from [companies.json](../data/companies.json), or an exact ID from [persons.json](../data/persons.json). The script matches IDs across full dossiers. It skips records without a dated HTTPS source and never guesses a person from a name.

The Atom command prints UTF-8 XML. Refresh the file on a schedule and serve it to your feed reader, or subscribe directly to the hosted [Apple proxy and executive departure feed](https://execscout.org/feeds/apple.atom) or [Daily Brief](https://execscout.org/feeds/daily.atom) for different coverage.

## Forward new events

Give your scheduler an incoming Slack webhook in `EXECSCOUT_SLACK_URL` or an HTTPS endpoint in `EXECSCOUT_WEBHOOK_URL`. Keep the URL in your secret store. Use the same machine, user and persistent home directory on every run.

```sh
python alerts/watch.py --company AAPL --send slack
python alerts/watch.py --person tim-cook --send webhook
```

Run the desired command once, then schedule that same command after the weekday refresh. For example, a cron entry on a UTC host can run at 13:15 UTC.

```cron
15 13 * * 1-5 /usr/bin/python3 /opt/execscout-data/alerts/watch.py --company AAPL --send slack
```

The first run records existing events silently. Later runs use live data and attempt one POST per new event ID per destination, including when a company and a person watch overlap. A correction under an existing ID does not trigger a second alert. Generic webhooks receive `{"type":"execscout.roster-event","event":{...}}`, with the same event fields as the JSON preview. Respond with a 2xx status.

The script stores a destination hash, watch IDs and event receipts in `~/.local/state/execscout/alerts.sqlite`. Changing the URL starts a new baseline. A timeout, crash or rejected request leaves a pending receipt and returns a nonzero status on the next check. Check the destination's history and logs. After review, append `--ack EVENT_ID` to the same command. This clears the pending status without posting. The script never retries an uncertain delivery, so an interrupted send can leave a gap.

Run the offline checks with `python -B alerts/test_watch.py`.
