# Fieldnote: Ukraine situation dashboard

A landscape dashboard for a wall-mounted tablet (Nexus 7, 960 × 600 CSS px), read from across the room. It shows:

- a live air-raid alert map of Ukraine, colored by raion, with red/yellow severity;
- today's power outage schedule for one Kyiv queue (DTEK, queue 27.1);
- current weather and tomorrow's forecast for the selected region.

The interface is available in English and Ukrainian, with light and dark themes. Data refreshes every 60 seconds.

## Data sources

- Alerts: [alerts.in.ua](https://alerts.in.ua) active-alert report and map assets, fetched through CORS relays (r.jina.ai, AllOrigins).
- Power: [outage-data-ua](https://github.com/Baskerville42/outage-data-ua) mirror of DTEK data, with the YASNO public API as fallback.
- Weather: [Open-Meteo](https://open-meteo.com).

Everything runs in the browser; there is no backend. Always verify urgent alert information on the official alerts.in.ua map.

## Development

```sh
npm install
npm run dev      # dev server
npm run lint     # Oxlint
npm run build    # production build into docs/
npm run preview  # serve docs/
```

The built `docs/` folder is committed and served as a static site. See [DEPLOY.md](DEPLOY.md).
