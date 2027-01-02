import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { test } from 'node:test'

const TOLD_TO_RUN = ['tests/**/*.test.ts']

const THE_SUITE = [
  'tests/app/(app)/_shell/actions.test.ts',
  'tests/app/(app)/guide/actions.test.ts',
  'tests/app/(app)/search/preview/route.test.ts',
  'tests/app/(app)/settings/logs/actions.test.ts',
  'tests/app/(app)/settings/notifications/actions.test.ts',
  'tests/app/(app)/settings/segments/actions.test.ts',
  'tests/app/(app)/settings/storage/actions.test.ts',
  'tests/app/(app)/settings/viewing/actions.test.ts',
  'tests/app/a-fold-comes-with-the-page.test.ts',
  'tests/app/the-app-goes-on-the-home-screen.test.ts',
  'tests/app/the-curtain-comes-with-the-page.test.ts',
  'tests/app/the-focus-ring-survives-forced-colors.test.ts',
  'tests/app/the-frames-stay-on-vela.test.ts',
  'tests/app/the-system-theme-needs-no-script.test.ts',
  'tests/app/the-worker-is-read-afresh.test.ts',
  'tests/components/a-face-keeps-its-words-while-it-closes.test.ts',
  'tests/components/a-server-part-only-renders-client-parts.test.ts',
  'tests/components/a-tap-tooltip-owns-its-open-state.test.ts',
  'tests/components/data-broadcast/the-runtime-waits-until-it-opens.test.ts',
  'tests/components/every-weight-that-is-drawn-is-loaded.test.ts',
  'tests/components/library/the-same-line-for-every-chip.test.ts',
  'tests/components/library/what-the-library-put-away.test.ts',
  'tests/components/nothing-internal-and-one-way-to-wait.test.ts',
  'tests/components/one-shape-for-each-part.test.ts',
  'tests/components/one-way-to-know-fullscreen.test.ts',
  'tests/components/recordings/one-way-to-draw-an-action.test.ts',
  'tests/components/recordings/the-player-stays-while-the-page-refreshes.test.ts',
  'tests/components/say-it-in-full.test.ts',
  'tests/components/the-colour-of-an-action.test.ts',
  'tests/components/the-same-parts-on-every-screen.test.ts',
  'tests/components/the-way-a-screen-arrives.test.ts',
  'tests/components/the-width-of-a-fixed-thing.test.ts',
  'tests/components/vela/empty-state.test.ts',
  'tests/components/vela/marks.test.ts',
  'tests/components/vela/the-way-a-select-opens.test.ts',
  'tests/hooks/useFullscreen.test.ts',
  'tests/hooks/useHeldWhileClosing.test.ts',
  'tests/hooks/useKeptPosition.test.ts',
  'tests/hooks/useNow.test.ts',
  'tests/hooks/usePictureInPicture.test.ts',
  'tests/hooks/useReadAgain.test.ts',
  'tests/hooks/useSettled.test.ts',
  'tests/hooks/useStoredText.test.ts',
  'tests/lib/app-signals.test.ts',
  'tests/lib/arrival.test.ts',
  'tests/lib/bml/ait.test.ts',
  'tests/lib/bml/bml-runtime.test.ts',
  'tests/lib/bml/browser.test.ts',
  'tests/lib/bml/catalog.test.ts',
  'tests/lib/bml/clock.test.ts',
  'tests/lib/bml/document.test.ts',
  'tests/lib/bml/events.test.ts',
  'tests/lib/bml/integers.test.ts',
  'tests/lib/bml/keys.test.ts',
  'tests/lib/bml/memory.test.ts',
  'tests/lib/bml/messages.test.ts',
  'tests/lib/bml/mng-player.test.ts',
  'tests/lib/bml/mng.test.ts',
  'tests/lib/bml/npt.test.ts',
  'tests/lib/bml/palette.test.ts',
  'tests/lib/bml/paths.test.ts',
  'tests/lib/bml/realm.test.ts',
  'tests/lib/bml/receiver-info.test.ts',
  'tests/lib/bml/resources.test.ts',
  'tests/lib/bml/rom-sound.test.ts',
  'tests/lib/bml/runtime-document.test.ts',
  'tests/lib/bml/scripts.test.ts',
  'tests/lib/bml/style.test.ts',
  'tests/lib/bml/tables.test.ts',
  'tests/lib/browser-decodes.test.ts',
  'tests/lib/caption-layer.test.ts',
  'tests/lib/caption-palette.test.ts',
  'tests/lib/caption-pixels.test.ts',
  'tests/lib/caption-placement.test.ts',
  'tests/lib/caption-style.test.ts',
  'tests/lib/caption-surface.test.ts',
  'tests/lib/capture-name.test.ts',
  'tests/lib/clock.test.ts',
  'tests/lib/collection.test.ts',
  'tests/lib/conflict-line.test.ts',
  'tests/lib/curtain.test.ts',
  'tests/lib/data-broadcast-feed.test.ts',
  'tests/lib/data-broadcast-line-relay.test.ts',
  'tests/lib/data-broadcast-line.test.ts',
  'tests/lib/data-broadcast-residence.test.ts',
  'tests/lib/data-broadcast-sound.test.ts',
  'tests/lib/data-broadcast-view.test.ts',
  'tests/lib/destinations.test.ts',
  'tests/lib/device.test.ts',
  'tests/lib/dismiss.test.ts',
  'tests/lib/encode.test.ts',
  'tests/lib/external-player.test.ts',
  'tests/lib/format-answers.test.ts',
  'tests/lib/format.test.ts',
  'tests/lib/guide-cell.test.ts',
  'tests/lib/guide-day-read.test.ts',
  'tests/lib/guide-days.test.ts',
  'tests/lib/guide-scroll.test.ts',
  'tests/lib/guide.test.ts',
  'tests/lib/hybridcast/boundary.test.ts',
  'tests/lib/hybridcast/event-information.test.ts',
  'tests/lib/hybridcast/keys.test.ts',
  'tests/lib/hybridcast/location.test.ts',
  'tests/lib/hybridcast/messages.test.ts',
  'tests/lib/hybridcast/receiver.test.ts',
  'tests/lib/hybridcast/relay-guard.test.ts',
  'tests/lib/hybridcast/relay.test.ts',
  'tests/lib/hybridcast/rewrite.test.ts',
  'tests/lib/hybridcast/wrappers.test.ts',
  'tests/lib/in-full.test.ts',
  'tests/lib/library-days.test.ts',
  'tests/lib/library-picking.test.ts',
  'tests/lib/library-series.test.ts',
  'tests/lib/library-tiles.test.ts',
  'tests/lib/library-view.test.ts',
  'tests/lib/live-caption-drift.test.ts',
  'tests/lib/live-captions.test.ts',
  'tests/lib/live-carriage.test.ts',
  'tests/lib/live-choice.test.ts',
  'tests/lib/live-clock.test.ts',
  'tests/lib/live-feed.test.ts',
  'tests/lib/live-fold.test.ts',
  'tests/lib/live-latency.test.ts',
  'tests/lib/live-lineup.test.ts',
  'tests/lib/live-playlist.test.ts',
  'tests/lib/live-profiles.test.ts',
  'tests/lib/live-seat.test.ts',
  'tests/lib/live-session.test.ts',
  'tests/lib/live-start.test.ts',
  'tests/lib/live-startup.test.ts',
  'tests/lib/live-wire-ahead.test.ts',
  'tests/lib/live-wire.test.ts',
  'tests/lib/logs.test.ts',
  'tests/lib/motion.test.ts',
  'tests/lib/not-yet-in-this-build.test.ts',
  'tests/lib/notifications.test.ts',
  'tests/lib/packed-rows.test.ts',
  'tests/lib/path.test.ts',
  'tests/lib/phone-bar.test.ts',
  'tests/lib/playback-fault.test.ts',
  'tests/lib/playback-format.test.ts',
  'tests/lib/playback-resume.test.ts',
  'tests/lib/playback-sound.test.ts',
  'tests/lib/playback-source.test.ts',
  'tests/lib/player-chapters.test.ts',
  'tests/lib/player-fit.test.ts',
  'tests/lib/player-keys.test.ts',
  'tests/lib/player-taps.test.ts',
  'tests/lib/png-chunks.test.ts',
  'tests/lib/program-title.test.ts',
  'tests/lib/programme-extended.test.ts',
  'tests/lib/quality-trend.test.ts',
  'tests/lib/quality.test.ts',
  'tests/lib/recording-caption-timeline.test.ts',
  'tests/lib/recording-captions.test.ts',
  'tests/lib/recording-carriage.test.ts',
  'tests/lib/recording-data-broadcast-timeline.test.ts',
  'tests/lib/recording-data-broadcast.test.ts',
  'tests/lib/recording-playlist.test.ts',
  'tests/lib/recording-span.test.ts',
  'tests/lib/recording-stream.test.ts',
  'tests/lib/recordings.test.ts',
  'tests/lib/reservation-timeline.test.ts',
  'tests/lib/reservations.test.ts',
  'tests/lib/residence.test.ts',
  'tests/lib/rom-sounder.test.ts',
  'tests/lib/rule-entry.test.ts',
  'tests/lib/rules.test.ts',
  'tests/lib/search-condition.test.ts',
  'tests/lib/search-preview.test.ts',
  'tests/lib/search-sections.test.ts',
  'tests/lib/seek-events.test.ts',
  'tests/lib/segment-detection.test.ts',
  'tests/lib/send-seek-while-leaving.test.ts',
  'tests/lib/sentences.test.ts',
  'tests/lib/signed-out.test.ts',
  'tests/lib/skip-events.test.ts',
  'tests/lib/speech-models.test.ts',
  'tests/lib/state-terms.test.ts',
  'tests/lib/storage.test.ts',
  'tests/lib/stored-flag.test.ts',
  'tests/lib/subgenres.test.ts',
  'tests/lib/system-terms.test.ts',
  'tests/lib/tab-memory.test.ts',
  'tests/lib/theme.test.ts',
  'tests/lib/thumbnail-redraw.test.ts',
  'tests/lib/tuning-entry.test.ts',
  'tests/lib/utils.test.ts',
  'tests/lib/version.test.ts',
  'tests/lib/viewing.test.ts',
  'tests/lib/way-back.test.ts',
  'tests/lib/web-push.test.ts',
  'tests/lib/when-terms.test.ts',
  'tests/middleware.test.ts',
  'tests/public/sw.test.ts',
  'tests/repository/announced.test.ts',
  'tests/repository/auth.test.ts',
  'tests/repository/channel-ids.test.ts',
  'tests/repository/client/carina.test.ts',
  'tests/repository/collection.test.ts',
  'tests/repository/data-broadcast-settings.test.ts',
  'tests/repository/driver-capabilities.test.ts',
  'tests/repository/encode-terms.test.ts',
  'tests/repository/encode.test.ts',
  'tests/repository/guide-day.test.ts',
  'tests/repository/integrity.test.ts',
  'tests/repository/live-data-broadcast.test.ts',
  'tests/repository/live-paths.test.ts',
  'tests/repository/live-sessions.test.ts',
  'tests/repository/live-viewers.test.ts',
  'tests/repository/live.test.ts',
  'tests/repository/logs.test.ts',
  'tests/repository/migration.test.ts',
  'tests/repository/notifications.test.ts',
  'tests/repository/oidc.test.ts',
  'tests/repository/playback-sources.test.ts',
  'tests/repository/programs.test.ts',
  'tests/repository/quality.test.ts',
  'tests/repository/recording-seek-paths.test.ts',
  'tests/repository/recording-segments.test.ts',
  'tests/repository/recordings.test.ts',
  'tests/repository/reservations.test.ts',
  'tests/repository/residence.test.ts',
  'tests/repository/rules.test.ts',
  'tests/repository/said.test.ts',
  'tests/repository/scan-systems.test.ts',
  'tests/repository/search.test.ts',
  'tests/repository/segment-status.test.ts',
  'tests/repository/segments.test.ts',
  'tests/repository/services.test.ts',
  'tests/repository/sessions.test.ts',
  'tests/repository/sounds.test.ts',
  'tests/repository/speech-models.test.ts',
  'tests/repository/storage.test.ts',
  'tests/repository/system.test.ts',
  'tests/repository/tuners.test.ts',
  'tests/repository/tuning.test.ts',
  'tests/repository/video-captions.test.ts',
  'tests/repository/video-data-broadcast.test.ts',
  'tests/repository/video-paths.test.ts',
  'tests/repository/videos.test.ts',
  'tests/scripts/bml-runtime.test.ts',
  'tests/scripts/denpa-marks.test.ts',
  'tests/scripts/eslint-rules.test.ts',
  'tests/scripts/fetch-denpa-font.test.ts',
  'tests/scripts/no-comments.test.ts',
  'tests/storybook/a-file-sits-with-its-kind.test.ts',
  'tests/storybook/a-story-left-running-takes-nothing-with-it.test.ts',
  'tests/storybook/cursor-exempt.test.ts',
  'tests/storybook/every-icon-is-in-the-catalogue.test.ts',
  'tests/storybook/every-test-runs.test.ts',
  'tests/storybook/fields-nothing-fills.test.ts',
  'tests/storybook/fields-the-api-answers.test.ts',
  'tests/storybook/screen-main.test.ts',
  'tests/storybook/share-lines-the-api-keeps.test.ts',
  'tests/storybook/switches-over-the-api.test.ts',
  'tests/storybook/tables-keyed-by-the-api.test.ts',
  'tests/storybook/tap-exempt.test.ts',
  'tests/storybook/the-story-run-is-bounded.test.ts',
]

const ASKS_FOR_THE_RUNNER = "'node:test'"

const NOT_SOURCE = new Set([
  '.git',
  '.next',
  'node_modules',
  'storybook-static',
  'test-results',
])

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
)

async function sourceFiles(dir: string): Promise<string[]> {
  const found: string[] = []

  for (const entry of await readdir(path.join(ROOT, dir), {
    withFileTypes: true,
  })) {
    const relative = path.posix.join(dir, entry.name)

    if (entry.isDirectory()) {
      if (!NOT_SOURCE.has(entry.name)) {
        found.push(...(await sourceFiles(relative)))
      }
      continue
    }

    if (/\.(ts|tsx|mjs)$/.test(entry.name)) {
      found.push(relative)
    }
  }

  return found
}

function reached(file: string): boolean {
  return TOLD_TO_RUN.some((glob) => {
    const [dir, leaf] = glob.split('/**/')

    return file.startsWith(`${dir}/`) && file.endsWith(leaf.replace('*', ''))
  })
}

test('the globs the run is given are the ones this test knows about', async () => {
  const manifest = JSON.parse(
    await readFile(path.join(ROOT, 'package.json'), 'utf8'),
  ) as { scripts: Record<string, string> }
  const quoted = manifest.scripts.test.match(/"[^"]+"/g) ?? []

  assert.deepEqual(
    quoted.map((one) => one.slice(1, -1)),
    TOLD_TO_RUN,
    'yarn test names different files from the ones this test walks for, so ' +
      'what it says about the suite being whole no longer follows.',
  )
})

test('every test in the tree sits where the run will find it', async () => {
  const files = await sourceFiles('.')

  assert.ok(
    files.length > 100,
    `only ${files.length} source files were walked, so this test is reading the wrong tree`,
  )

  const tests: string[] = []
  for (const file of files) {
    const text = await readFile(path.join(ROOT, file), 'utf8')

    if (text.includes(ASKS_FOR_THE_RUNNER)) {
      tests.push(file.replace(/^\.\//, ''))
    }
  }

  assert.deepEqual(
    tests.sort(),
    [...THE_SUITE].sort(),
    'The tests in the tree are not the ones this repository knows it has. A ' +
      'file that has gone, or been renamed out of the suite, is not a failing ' +
      'test — it is no test at all, and CI is green without it. Add a new one ' +
      'to THE_SUITE, or put back what went.',
  )

  assert.deepEqual(
    tests.filter((file) => !reached(file)),
    [],
    'A test file is somewhere yarn test does not look, so it is not run and ' +
      'not reported — it is simply absent, and CI is green without it. Move ' +
      'it under one of the globs, or add its directory to both the script and ' +
      'TOLD_TO_RUN here.',
  )
})
