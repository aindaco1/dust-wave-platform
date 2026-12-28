# Animated charts on demand

**Ready to try · 28 December 2026.** Use the [standalone example](../examples/animated-chart/)
when a project needs a clip. It turns a two-column CSV into an eight-second
animated bar chart and a still. No product pilot, dashboard change, new
Platform package or deployment is needed.

## Run the example

Start in the Platform checkout with [supported Node.js](development.md),
FFmpeg with `libvpx-vp9` and FFprobe on your path. Use a separate working
folder for the optional Sharp installation, input data and generated media.

```sh
renderer="$PWD/examples/animated-chart/render.mjs"
mkdir -p "$HOME/Movies/chart-work"
cd "$HOME/Movies/chart-work"
npm install --ignore-scripts --save-exact sharp@0.35.5
node "$renderer"
```

The command uses [fictional gallery visits](../examples/animated-chart/sample.csv)
and prints a new directory under `chart-renders/`. Open `chart.webm` in
a VP9-capable browser and compare `chart.png` with the last frame. The
sample moves from January at 120 to December at 348. The WebM has a
transparent margin around the chart. Check transparency in the intended
editor. `render.json` contains the renderer's local verification results.

To use your own data, place `my-chart.csv` in the working folder and run
`node "$renderer" my-chart.csv` in the same shell. In a project with Platform
already pinned and Sharp installed, run this from the project root instead.

```sh
node shared/dust-wave-platform/examples/animated-chart/render.mjs my-chart.csv
```

## Prepare the CSV

```csv
Month,Gallery visits
Jan,120
Feb,163
Mar,151
```

- Use UTF-8, two headings and 2–60 observations in display order. The
  first heading names the category. The second is the chart title and
  should include the unit if needed. All bars get equal horizontal space.
- Keep headings within 30 characters, labels within 18 and values within
  10. Use nonnegative decimals with a point, without grouping or currency
  symbols. The reader trims outer whitespace. Limits count UTF-16 code units.
- Keep the file within 32 KiB and 8,192 characters. Blank values, incomplete
  quoted rows and exceeded limits stop the run. Clean gaps and decide units
  in the project. The example never guesses dates or fills missing values.
- Each highlight shows a source value on a fixed zero-to-maximum scale.
  Crowded charts label the endpoints and show the current category above
  the value. The last second holds the completed chart. Review dense labels
  and local fonts before use. Keep the source table and a plain-language
  summary available if publishing the animation.

## How it stays small

The [drawing code](../examples/animated-chart/chart.mjs) uses
[Document Core](../packages/document-core/README.md#csv-rows) for CSV,
Digest Core's existing text escaping and one frame-indexed SVG layout.
The [local command](../examples/animated-chart/render.mjs) loads Sharp
from the working project and gives numbered PNGs to
[Product Video Core](../packages/product-video-core/README.md) for guarded
output, VP9 encoding and verification. It runs offline after installation.
No browser capture, third-party scripts or application runtime are involved.

A successful run removes only its temporary frames. A failed render can
leave a partial directory with private data. Check the error, correct the
input or host tools and run again. Keep renders outside Platform and out
of source control. Older runs are never overwritten.

For other styles, an editor can open a cleared CSV manually in
[chart.video](https://chart.video/animated-bar-chart). Its
[documentation](https://chart.video/llms.txt) says there is no public chart
API. In a synthetic import test, Bars treated 39 labeled rows as 39
categories in one step. Review column roles and timing. The
[privacy guide](https://chart.video/privacy) covers browser persistence,
linked data sources and optional narration. The local example sends
nothing there.

## When a project needs it

1. **Use it unchanged first.** Adapt data and branding in the project.
   If it calls the example from a submodule, pin a full Platform commit
   containing the example. Check the exact Document Core, Digest Core and
   Product Video Core versions at that commit and lock Sharp locally.
2. **Verify the output.** Run `node --test scripts/animated-chart.test.mjs`
   and `npm test` in Platform. For the local video check, run the sample
   and use the following command from its printed output directory.
   Expect VP9, 1920 × 1080, 30 fps, 240 decoded frames and eight seconds.
   This local check requires the host tools and runs separately from unit tests.

   ```sh
   ffprobe -v error -count_frames -select_streams v:0 \
     -show_entries stream=codec_name,width,height,avg_frame_rate,nb_read_frames:format=duration chart.webm
   ```

3. **Stop when the project has the graphic it needs.** Add a chart type,
   delivery format or interactive view only for a concrete use case. If
   projects later duplicate substantive logic, characterize it in each
   consumer before extracting a shared module. Keep data access, policy,
   presentation, publication and rollback with each project. Follow the
   [video boundary](adr/0003-product-video-boundary.md) and
   [consumer adoption guide](consumer-adoption.md).
