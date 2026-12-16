# Avalanche

CloudTAK plugin that adds an **Avalanche** tab to the page of a region of the [NZ Avalanche Advisory](https://www.avalanche.net.nz/). The tab shows what the website shows: the danger by elevation band, the avalanche problems with the aspects they affect, how far the forecasters trust the forecast, and the conditions they describe.

The markers come from [etl-avalanche](https://github.com/TAK-NZ/etl-avalanche). The plugin reads the forecast from a structured detail element that the ETL adds to the icon point and the polygon of each region, so it does not parse the marker's remarks.

## What it does

* An **Avalanche** tab on the page of every region, in front of Details and open by default. The page is reached from the map, the radial menu, a list or a link, and the tab is on all of them. A marker without the forecast element has no tab.
* **Header**: the level of the region as a badge in the colour of its marker and polygon (1 Low to 5 Extreme), the forecasters' summary, when the forecast was issued, and until when it is valid. The times are in the time zone of the device and count down as the tab stays open.
* **Danger by elevation**: one row for each band, High Alpine, Alpine and Sub Alpine, with its limits in metres, its rating and the website's description of that rating. A small ridge shows which band the row is about, in the colour of its rating. The limits are the region's own (2000 m and 1500 m for Aoraki/Mt Cook, 2300 m and 1800 m for Tongariro). A scale of the five levels is under the rows.
* **Avalanche problems**: a card for each, Storm Slab, Loose Wet, Wind Slab or Glide Slab, in order of priority. The rose shows the aspects it affects on two rings, High Alpine outside and Alpine inside, each in the colour of its band's rating. The card gives the priority, whether it is increasing, decreasing or not changing, the likelihood and the size, the time of day it matters and the forecasters' text.
* **Confidence**: Low, Moderate or High, with the reasons the forecasters give.
* **Conditions**: Recent Avalanche Activity, Current Snowpack Conditions, Mountain Weather and Sliding Danger, folded away except the first. A section the forecasters left empty is not there.
* A link to the full forecast on avalanche.net.nz. Only a link to that site is offered, whatever the CoT says.
* **A forecast that has expired** has a warning. etl-avalanche keeps an expired forecast on the map, because ATAK drops a marker once it is stale, so the tab says what the map cannot.
* **A forecasting centre that has closed for the season** has its notice in place of the bands. The website's bands would only say "No forecast" three times.

Likelihood and size are drawn on five steps. The forecasts give a number (likelihood up to 4 and size up to 2 so far) and not the scale it is on, so the five is an assumption.

## The `avalanche` detail element

The ETL adds one element to the CoT of both the icon point and the polygon marker of each region, so the tab shows whichever is selected, which CloudTAK carries as `properties.extensions.avalanche` (the fork's `EXTENSION_ELEMENTS` list in `api/common/detail-extensions.ts` names it). ATAK ignores a detail element it does not know. Version 1:

```xml
<avalanche version="1" regionId="7" region="Aoraki/Mt Cook" level="4" issued="2026-12-11T05:16:36.000Z"
           expires="2026-12-13T05:16:36.000Z" expired="false" validHours="48" confidence="Low"
           url="https://www.avalanche.net.nz/region/7">
  <summary>Heavy snow for the last 2 days on the divide has increased the storm slab hazard...</summary>
  <band name="High Alpine" rating="4" min="2000" description="Very dangerous avalanche conditions..."/>
  <band name="Alpine" rating="3" min="1500" max="2000" description="Dangerous avalanche conditions..."/>
  <band name="Sub Alpine" rating="-2" max="1500" description="Insufficient snow."/>
  <problem priority="Primary" character="Storm Slab" trend="Increasing" likelihood="4" size="2" allDay="true"
           aspectsHighAlpine="n,ne,e,se,s,sw,w,nw" aspectsAlpine="n,ne,e,se,s">200cm of new snow has fallen...</problem>
  <problem priority="Secondary" character="Loose Wet" likelihood="3" size="2" allDay="false" start="11:00" end="16:00" .../>
  <reason>We are uncertain due to a limited number of field observations.</reason>
  <info title="Recent Avalanche Activity">Limits observations in the last week due storm conditions...</info>
</avalanche>
```

| Part | Meaning |
| --- | --- |
| `version` | `1`. The plugin shows a notice for any other value, and does not guess |
| `level` | The highest rating of the region, 0 when it has none. It is the level of the marker |
| `issued`, `expires` | UTC. `expired` is whether the ETL saw the forecast past its end when it ran, and the tab also compares `expires` with the clock |
| `confidence` | `Low`, `Moderate` or `High`. Absent when the forecasters give none |
| `url` | The forecast on the website. The tab links to it only when it is on avalanche.net.nz |
| `summary` | The forecasters' summary, as plain text |
| `band` | From the highest down. `rating` is 1 to 5, 0 for no rating, -2 for insufficient snow and -3 for a centre that is closed. `min` and `max` are the limits in metres: the highest band has only a `min` and the lowest only a `max`. `name` is given when a region has the usual three bands |
| `problem` | In order of priority. `aspectsHighAlpine` and `aspectsAlpine` list the compass directions that are affected, from the north round. `allDay`, or `start` and `end` as `HH:MM`. The text is the forecasters' |
| `reason` | One reason for the confidence, as text |
| `info` | A section of the conditions, with its `title` |

All text is plain text: the ETL takes the markup out of what the forecasters write, and the tab shows text as text. A part that is missing is left out, and XML has no lists, so the plugin treats a single `problem`, `reason` or `info` as a list of one. The names of the forecasters are not part of the element.

## Requirements

The [TAK-NZ CloudTAK fork](https://github.com/TAK-NZ/CloudTAK). Without the pieces below the plugin still loads, and each missing piece means there is no tab to show. The times of a forecast (when it was issued and until when it is valid) are shown by the app's time formatter (`api.time`), in the time zone and on the clock of the user's settings, with the zone named; a CloudTAK without it shows them in the time zone of the device.

* **Marker tabs** (`cotTabs`) add the tab to a marker's page. A CloudTAK without them gets no tab.
* **The `avalanche` element reaches the browser** as `properties.extensions.avalanche`, which needs `avalanche` in the fork's `EXTENSION_ELEMENTS`. Without it no marker has a tab.
* **etl-avalanche** with the element. Markers made by an older version of the ETL have no forecast element and so no tab, until the next run replaces them.

## Install

The plugin is compiled into the CloudTAK web bundle when the CloudTAK image is built. List its URL in the `webPlugins` setting of the CDK context (several plugins can be separated by commas or spaces):

```json
"webPlugins": "https://github.com/TAK-NZ/cloudtak-plugin-avalanche.git"
```

The build clones the default branch (`main`) with `--depth 1`. A change to this repository alone does not change the image hash, so re-run the image build with `force_rebuild` or change a file under `api/` or `app/`. Users then choose **Settings → Refresh App**, because the service worker caches the old app.

## Development

Put a clone at `app/plugins/cloudtak-plugin-avalanche` inside a CloudTAK checkout of the fork (the folder is git-ignored by CloudTAK). The name must be `cloudtak-plugin-avalanche`. A symlink does not work with the tests, because Vitest does not follow it out of the app. The app's own ESLint, `vue-tsc` and Vitest configuration apply:

```bash
npm run lint
npm run check   # vue-tsc for the whole app
npm test
```

The scripts work only from inside `app/plugins/`. The same lint and type checks run when the CloudTAK image is built, so a plugin that fails them breaks the build.

`test/fixtures/` holds regions as the tab receives them: Aoraki/Mt Cook at High with two problems, and Tongariro with its forecasting centre closed and in the wet. They are the forecasts of the NZ Avalanche Advisory of 30 November, 1 December and 11 December 2026, passed through etl-avalanche and CloudTAK, with the forecasters' names left out.

## Licence

GNU Affero General Public License v3.0 only. See [LICENSE](LICENSE). This project is not affiliated with the NZ Avalanche Advisory, the Mountain Safety Council or the TAK Product Center; see [NOTICE](NOTICE).
