# Texas After Dark

[Open the live demo](https://austin-sky-window.sociablebuttercup7.chatgpt.site)

**Advanced Python + SQL case study:** [Two years of Texas night weather](analysis/README.md).

A Texas weather and walking-trail dashboard. Compare three nights of forecast conditions at eight locations, find a two-hour window for stargazing, and look up nearby daytime trails.

## What it shows
 
Use **Use my location** to request a real local forecast anywhere. Permission is optional. The browser sends approximate coordinates to Open-Meteo; the dashboard does not retain them. Trail coverage remains a curated Texas subset.

- **Night forecast:** cloud cover, precipitation probability, wind gusts and temperature from the [Open-Meteo Forecast API](https://open-meteo.com/en/docs), refreshed in the browser.
- **Switchable charts:** compare nights and switch the hourly chart between cloud, rain and wind.
- **Trail guide:** 13 real routes with mileage bars, filters, route type and official park or city links.
- **Daylight weather:** a short regional forecast alongside the trail guide, separate from park access and trail conditions.

## Run it

This is plain HTML, CSS and JavaScript. No build, API key or server dependency is required. Open `index.html` in a browser with internet access, or serve the folder locally:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`. To host on GitHub Pages, deploy the root of the default branch.

## How it ranks a night

The model excludes daylight and the first and last nighttime observations near twilight where possible. It ranks consecutive two-hour windows by cloud cover first, with penalties for rain probability and gusts. Times are local to the selected location, including Mountain Time for El Paso. The score is a heuristic, not a guarantee of clear skies; it does not include moonlight, light pollution, trail closures or safety alerts.

`model.js` contains the forecast ranking. `trails.js` contains the trail data, filter and daylight summary. `app.js` connects the controls, data and charts. An AWS forecast-history pipeline is a possible extension, not part of this deployment.
